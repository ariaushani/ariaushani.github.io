// Getting about: finding the way, keeping apart, sliding along what blocks, and lining up a group round the place it was sent to.
import { RALLY, SHALLOW, TICK } from './data.js';
import { angle, clamp, dist, hypot, lerp, random, turn } from './util.js';
import { flies, unitStats } from './sim-rules.js';
import { around, body, gap, inside, live, midX, midZ, onMap, openNear, regionOf, regions, tileAt } from './sim-world.js';

export const GOING = 0, THERE = 1, JAM = 2, LOST = 3;
const WADE = .6;                               // speed left in shallow water
const JAM_STEPS = 24, JAM_REACH = .45;         // not getting this far in this many steps while trying means something is in the way
const SIGHTLINE = 20;                          // tiles within which a unit looks for a straight way to its own spot
const ROOM = .22;                              // tiles kept between a unit's middle and what blocks (never more than its body)

const wading = (state, u) => !flies(u) && state.map.ground[tileAt(state, u.x, u.z)] === SHALLOW;
export const pace = (state, u) => unitStats(state, u.p, u.line).speed / TICK * (u.rally > state.t ? RALLY.speed : 1) * (wading(state, u) ? WADE : 1);
export const setAnim = (state, u, name) => { if (u.anim !== name) { u.anim = name; u.animAt = state.t; } };
export const rested = (state, u) => { u.jx = u.x; u.jz = u.z; u.jt = state.t; u.jams = 0; };
// Find the way again from here.
export const rethink = (state, u) => { u.goal = null; rested(state, u); };
// Forget every order.
export const forgetOrders = u => { u.task = null; u.queue = []; u.goal = null; u.target = 0; };
export const face = (u, x, z) => { u.face = turn(u.face, angle(x - u.x, z - u.z), TURN[u.line] ?? TURN.other); };
const TURN = { siege: .14, fast: .32, air: .22, other: .5 };       // radians a step
const EASE = { siege: .16, fast: .22, air: .12, other: .45 };      // how quickly a unit takes up a new speed

// Ask unit number i to walk to (x, z). `slow` below 1 holds it back so a group stays together. When it can't walk there straight it makes for (viaX, viaZ), a place
// near by that others are making for too, so that they share the finding of the way.
export function travel(state, L, u, i, x, z, stop = .1, slow = 1, viaX = x, viaZ = z) {
    const { t } = state, d = hypot(x - u.x, z - u.z);
    if (d <= stop) return THERE;
    let dx = (x - u.x) / d, dz = (z - u.z) / d;
    if (!flies(u)) {
        const direct = (viaX === x && viaZ === z) || d < 3 || (d < SIGHTLINE && L.paths.clear(u.x, u.z, x, z)), way = L.paths.toward(u, direct ? x : viaX, direct ? z : viaZ, L.way);
        if (way.stuck) return LOST;
        if (!way.there) { dx = way.dx; dz = way.dz; }
    }
    if (hypot(u.x - u.jx, u.z - u.jz) > JAM_REACH) { u.jx = u.x; u.jz = u.z; u.jt = t; u.jams = Math.max(0, u.jams - .25); }
    let jam = GOING;
    if (t - u.jt > JAM_STEPS) {
        // Step to one side for a moment: it frees most knots of people.
        u.jx = u.x; u.jz = u.z; u.jt = t; u.jams++; jam = JAM;
        u.veer = (random(state) < .5 ? -1 : 1) * (.7 + random(state) * .9); u.veerTo = t + 8;
    }
    if (u.veerTo > t && d > .6) { const s = Math.sin(u.veer), c = Math.cos(u.veer), v = dx * c - dz * s; dz = dx * s + dz * c; dx = v; }
    const v = Math.min(pace(state, u) * slow, d);
    L.wx[i] = dx * v; L.wz[i] = dz * v;
    return jam;
}

// Aeroplanes can't stand still in the air as the later machines do: with nowhere to go they fly round a point.
const WINGS = 3;                               // the age whose aircraft have wings
export const winged = (state, u) => flies(u) && state.players[u.p].age === WINGS;
export function circle(state, L, u, i, x, z, r = 1.7) {
    const a = angle(u.x - x, u.z - z) + (u.id % 2 ? .6 : -.6), dx = x + Math.sin(a) * r - u.x, dz = z + Math.cos(a) * r - u.z, d = hypot(dx, dz) || 1, v = pace(state, u) * .6;
    L.wx[i] = dx / d * v; L.wz[i] = dz / d * v;
}

// ---- Everybody moves at once
const push = (L, i, x, z) => { L.sx[i] += x; L.sz[i] += z; };
function apart(state, L, i, j) {
    const a = state.units[i], b = state.units[j];
    if (flies(a) !== flies(b)) return;
    let dx = b.x - a.x, dz = b.z - a.z;
    const friends = a.p === b.p, near = (body(a) + body(b)) * (friends && a.line === 'worker' && b.line === 'worker' ? .82 : .94), dd = dx * dx + dz * dz;
    if (dd >= near * near) return;
    let d = Math.sqrt(dd);
    if (d < 1e-4) { const w = (a.id * 2.4) % 6.283; dx = Math.sin(w); dz = Math.cos(w); d = 1; }
    const over = near - (dd < 1e-8 ? 0 : d), nx = dx / d, nz = dz / d, wa = L.firm[i], wb = L.firm[j];
    if (over < .015) return;
    const force = Math.min(over, .3) * .34, all = wa + wb;
    push(L, i, -nx * force * wa / all * 2, -nz * force * wa / all * 2);
    push(L, j, nx * force * wb / all * 2, nz * force * wb / all * 2);
    // Slip past each other: whoever is walking leans to the side it is already on, and whoever is in the way leans to the other.
    const ma = L.wx[i] * L.wx[i] + L.wz[i] * L.wz[i], mb = L.wx[j] * L.wx[j] + L.wz[j] * L.wz[j], first = ma >= mb, m = first ? i : j, fast = Math.sqrt(first ? ma : mb);
    if (fast < 1e-3) return;
    const ox = first ? nx : -nx, oz = first ? nz : -nz, wx = L.wx[m] / fast, wz = L.wz[m] / fast;
    if (wx * ox + wz * oz <= 0) return;
    const cross = wx * oz - wz * ox, side = Math.abs(cross) < .1 ? 1 : Math.sign(cross), slip = side * force * .8 / all, o = first ? j : i;       // dead ahead, everyone keeps to the same hand, so two that meet part
    push(L, m, oz * slip * L.firm[m], -ox * slip * L.firm[m]);
    push(L, o, -oz * slip * L.firm[o], ox * slip * L.firm[o]);
}
function crowd(state, L) {
    const { cells, head, next } = L;
    for (let c = 0; c < head.length; c++) {
        if (head[c] < 0) continue;
        const cx = c % cells, right = cx < cells - 1, down = c + cells < head.length;
        for (let i = head[c]; i >= 0; i = next[i]) {
            for (let j = next[i]; j >= 0; j = next[j]) apart(state, L, i, j);
            if (right) for (let j = head[c + 1]; j >= 0; j = next[j]) apart(state, L, i, j);
            if (!down) continue;
            if (cx) for (let j = head[c + cells - 1]; j >= 0; j = next[j]) apart(state, L, i, j);
            for (let j = head[c + cells]; j >= 0; j = next[j]) apart(state, L, i, j);
            if (right) for (let j = head[c + cells + 1]; j >= 0; j = next[j]) apart(state, L, i, j);
        }
    }
}
const spot = { x: 0, z: 0 };
// Keep a round body out of blocked tiles on its way from u to (x, z). Losing only the part of a step that runs into something is what makes it slide along walls.
function slide(state, L, u, x, z, r) {
    const { size } = state, shut = (i, j) => i < 0 || j < 0 || i >= size || j >= size || L.block[j * size + i] === 1;
    if (shut(Math.floor(x), Math.floor(z))) { if (!shut(Math.floor(x), Math.floor(u.z))) z = u.z; else if (!shut(Math.floor(u.x), Math.floor(z))) x = u.x; else { x = u.x; z = u.z; } }
    const i = Math.floor(x), j = Math.floor(z), w = shut(i - 1, j), e = shut(i + 1, j), n = shut(i, j - 1), s = shut(i, j + 1);
    if (w) x = Math.max(x, i + r);
    if (e) x = Math.min(x, i + 1 - r);
    if (n) z = Math.max(z, j + r);
    if (s) z = Math.min(z, j + 1 - r);
    // Round a corner that sticks out.
    for (const [a, b, side, end] of CORNERS) {
        if ((a ? e : w) || (b ? s : n) || !shut(i + side, j + end)) continue;
        const dx = x - i - a, dz = z - j - b, d = hypot(dx, dz);
        if (d < r && d > 1e-6) { x = i + a + dx / d * r; z = j + b + dz / d * r; }
    }
    spot.x = onMap(state, x); spot.z = onMap(state, z);
    return spot;
}
const CORNERS = [[0, 0, -1, -1], [1, 0, 1, -1], [0, 1, -1, 1], [1, 1, 1, 1]];
const DASH = .4;                               // tiles a step for someone standing where a building is going up
export function moveAll(state, L) {
    const { units, t } = state, n = L.count;
    for (let i = 0; i < n; i++) {
        const u = units[i], moving = L.wx[i] || L.wz[i];
        L.sx[i] = L.sz[i] = 0;
        // How easily somebody is pushed aside: those at work or in a fight stand firm, those with nothing to do give way.
        L.firm[i] = u.drive ? .06 : moving ? .5 : u.anim === 'gather' || u.anim === 'build' ? .12 : u.anim === 'attack' ? .2 : 1;
    }
    crowd(state, L);
    for (let i = 0; i < n; i++) {
        const u = units[i];
        if (u.hp <= 0) continue;
        const wx = L.wx[i], wz = L.wz[i], ease = u.drive ? .5 : EASE[u.line] ?? EASE.other, wants = wx !== 0 || wz !== 0;
        u.vx = lerp(u.vx, wx, ease) + 0; u.vz = lerp(u.vz, wz, ease) + 0;
        if (!wants && u.vx * u.vx + u.vz * u.vz < 1e-6) u.vx = u.vz = 0;
        const force = hypot(L.sx[i], L.sz[i]), most = force > .14 ? .14 / force : 1;
        let x = u.x + u.vx + L.sx[i] * most, z = u.z + u.vz + L.sz[i] * most;
        if (flies(u)) { x = onMap(state, x); z = onMap(state, z); }
        else if (inside(state, u)) {
            const out = openNear(state, u.x, u.z), d = out ? dist(out, u) : 0, k = d ? Math.min(1, DASH / d) : 0;
            if (out) { x = u.x + (out.x - u.x) * k; z = u.z + (out.z - u.z) * k; }
        } else {
            ({ x, z } = slide(state, L, u, x, z, Math.min(ROOM, body(u))));
        }
        const went = hypot(x - u.x, z - u.z);
        u.x = x; u.z = z;
        if (u.drive) { if (u.want) u.face = u.want.face; }
        else if (wants) u.face = turn(u.face, angle(wx, wz), TURN[u.line] ?? TURN.other);
        // Feet move only when the ground does: someone held up in a crowd stands and waits.
        u.slow = !wants ? 0 : went < .25 * hypot(wx, wz) ? Math.min(u.slow + 1, 20) : Math.max(0, u.slow - 2);
        if (wants && u.slow < 8 && !(u.anim === 'attack' && t - u.animAt < 6)) setAnim(state, u, 'walk');
        else if ((wants && u.slow >= 8 && u.anim === 'walk') || (!wants && u.anim === 'walk')) setAnim(state, u, 'idle');
    }
}

// ---- Things to walk up to
const near = [];
// The closest free tile beside a building or a node. Places others have picked count as further away, and so does `not`, the one that didn't work out.
export function beside(state, L, u, o, not = null) {
    const w = o.size || 1, { size } = state, map = flies(u) ? null : regions(state, L), home = map ? regionOf(state, u) : 0;
    let best = null, least = Infinity;
    around(state, L, midX(o), midZ(o), w / 2 + 2, near);
    for (let j = o.z - 1; j <= o.z + w; j++) for (let i = o.x - 1; i <= o.x + w; i++) {
        if (i < 0 || j < 0 || i >= size || j >= size || (i >= o.x && i < o.x + w && j >= o.z && j < o.z + w)) continue;
        if (map && map[j * size + i] !== home) continue;
        const x = clamp(clamp(u.x, o.x + .1, o.x + w - .1), i + .3, i + .7), z = clamp(clamp(u.z, o.z + .1, o.z + w - .1), j + .3, j + .7);
        let d = hypot(x - u.x, z - u.z);
        for (const v of near) if (v !== u && v.p === u.p && v.goal && v.goal.id === o.id && Math.abs(v.goal.x - x) < .6 && Math.abs(v.goal.z - z) < .6) d += 1.1;
        if (not && Math.floor(not.x) === i && Math.floor(not.z) === j) d += 4;
        if (d < least) { least = d; best = { id: o.id, x, z, here: false }; }
    }
    return best;
}
// Walk up to a building or a node and stay there. `reach` is how much bare ground may be left between.
export function approach(state, L, u, i, o, reach = .55) {
    if (!u.goal || u.goal.id !== o.id) { u.goal = beside(state, L, u, o); rested(state, u); if (!u.goal) return LOST; }
    const g = u.goal, d = gap(u, o);
    if (g.here && d <= reach + .25) return THERE;
    if (d <= reach && (u.slow > 5 || hypot(g.x - u.x, g.z - u.z) < .15)) { g.here = true; return THERE; }
    g.here = false;
    const how = d > 1.5 ? travel(state, L, u, i, g.x, g.z, .1, 1, midX(o), midZ(o)) : travel(state, L, u, i, g.x, g.z);
    if (how === THERE) { g.here = true; return THERE; }
    if (how === JAM) { if (d <= reach) { g.here = true; return THERE; } u.goal = beside(state, L, u, o, g) || g; }
    return how;
}

// ---- Groups
// A place for each of these units round (x, z): rows across the way they are heading, the ones who fight by hand in front, siege and workers behind.
const RANK = { fast: 0, foot: 1, commander: 2, bow: 3, worker: 4, siege: 5, air: 6 };
export function spots(state, units, x, z) {
    const n = units.length, L = live(state), walker = units.find(u => !flies(u)), home = walker ? regionOf(state, walker) : 0, aim = home ? openNear(state, x, z, home) : { x: onMap(state, x), z: onMap(state, z) };
    if (!aim) return units.map(u => ({ x: u.x, z: u.z }));
    if (n === 1) return [aim];
    let mx = 0, mz = 0;
    for (const u of units) { mx += u.x / n; mz += u.z / n; }
    const far = hypot(aim.x - mx, aim.z - mz) || 1, fx = far > .5 ? (aim.x - mx) / far : 0, fz = far > .5 ? (aim.z - mz) / far : 1;
    const order = units.map((u, k) => ({ u, k, rank: RANK[u.line], across: (u.x - mx) * fz - (u.z - mz) * fx })).sort((a, b) => a.rank - b.rank || a.across - b.across || a.u.id - b.u.id);
    const wide = Math.max(2, Math.sqrt(order.reduce((s, o) => s + (body(o.u) * 2 + .3) ** 2, 0) * 1.7)), rows = [];
    for (const o of order) {
        const w = body(o.u) * 2 + .3, last = rows[rows.length - 1];
        if (last && last.wide + w <= wide && last.air === flies(o.u)) { last.list.push(o); last.wide += w; last.deep = Math.max(last.deep, w); } else rows.push({ list: [o], wide: w, deep: w, air: flies(o.u) });
    }
    const deep = rows.reduce((s, r) => s + (r.air ? 0 : r.deep), 0), out = new Array(n), used = [], map = home ? regions(state, L) : null;
    // Ground that can be walked to from the middle without a long way round: nobody is sent to the far side of a wall or the foot of a cliff.
    const close = home ? flood(state, L, aim, n * 3 + 24) : null;
    let back = deep / 2;
    for (const r of rows) {
        r.list.sort((a, b) => a.across - b.across);
        let side = -r.wide / 2;
        const line = r.air ? 0 : back - r.deep / 2;
        if (!r.air) back -= r.deep;
        for (const o of r.list) {
            const w = body(o.u) * 2 + .3, a = side + w / 2;
            side += w;
            const px = aim.x + fz * a + fx * line, pz = aim.z - fx * a + fz * line;
            if (r.air) { out[o.k] = { x: onMap(state, x + px - aim.x), z: onMap(state, z + pz - aim.z) }; continue; }       // the sky has no walls: it goes where it was told
            const free = (qx, qz) => qx > .3 && qz > .3 && qx < state.size - .3 && qz < state.size - .3 && map[tileAt(state, qx, qz)] === home && close.has(tileAt(state, qx, qz)) && used.every(q => (q.x - qx) ** 2 + (q.z - qz) ** 2 >= ((q.b + body(o.u)) * .98) ** 2);
            let s = free(px, pz) ? { x: px, z: pz } : null;
            for (let ring = 1; !s && ring < 40; ring++) for (let k = 0, m = ring * 6; k < m && !s; k++) { const w2 = k / m * 6.2832, qx = px + Math.sin(w2) * ring * .4, qz = pz + Math.cos(w2) * ring * .4; if (free(qx, qz)) s = { x: qx, z: qz }; }
            s ||= { x: aim.x, z: aim.z };
            used.push({ ...s, b: body(o.u) });
            out[o.k] = s;
        }
    }
    return out;
}
function flood(state, L, from, most) {
    const { size } = state, got = new Set([tileAt(state, from.x, from.z)]);
    for (const c of got) {
        if (got.size >= most) break;
        const i = c % size;
        if (i > 0 && !L.block[c - 1]) got.add(c - 1);
        if (i < size - 1 && !L.block[c + 1]) got.add(c + 1);
        if (c >= size && !L.block[c - size]) got.add(c - size);
        if (c + size < size * size && !L.block[c + size]) got.add(c + size);
    }
    return got;
}
