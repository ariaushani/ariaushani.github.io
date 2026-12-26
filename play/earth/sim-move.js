// Getting about on land and sea: finding the way, going it, taking ship and landing, running out of supplies, and what each force does by itself.
import { AFLOAT, BUILDINGS, CHASE, CITY, GROUND, MEND, NUKE, SUPPLY, TICK, UNITS } from './data.js';
import { R, chord, east, far, gap2, north, unit } from './globe.js';
import { sails, stats } from './sim-rules.js';
import { SOILS, buildingsNear, cellOf, citiesNear, face, find, helped, hostile, live, mayCross, mayEnter, put, seen, tell, unitsNear, xyz } from './sim-world.js';
import { bite, fire, kill, pick, reaches } from './sim-fight.js';
import { spend } from './sim-air.js';
import { clear, nearestDry, nearestSea, route, work } from './nav.js';
import { BRIDGE } from './world.js';

const { min, max, sqrt } = Math, near = [], built = [], towns = [], line = [], NEAR = chord(.4);
const ASKS = 2, WORK = 1500, MOST = 25000, SAME = 12;       // ways looked for in one step, and how many cells they may open before the rest has to wait; how close together a group must be to share one

// ---- The way there. Orders that need one wait in turn, so that a big move never holds up the game. A group finds it once.
export function seekWays(state) {
    line.length = 0; for (const u of state.units) if (u.task?.ask && u.hp > 0 && !u.boards) line.push(u); if (!line.length) return;
    // People don’t wait for the computers’ forces; otherwise it is first come, first served.
    const L = live(state), rank = u => (state.nations[u.p].brain ? 1e9 : 0) + u.task.asked; line.sort((a, b) => rank(a) - rank(b) || a.id - b.id); let asked = 0, done = 0;
    for (const u of line) {
        const t = u.task; if (!t.ask) continue; if (asked >= ASKS || done > WORK) return; asked++;
        const to = { x: t.x, y: t.y, z: t.z }, way = wayFor(state, u, to, t.kind === 'leave'); if (way?.length !== 1) done += tried;
        if (!way) { t.ask = false; t.lost = true; t.path = []; tell(state, 'lost', u, { id: u.id, p: u.p, tx: t.x, ty: t.y, tz: t.z }); continue; }
        give(state, u, t, way);
        // The rest of the group follow the same road, if they can get to it from where they stand.
        if (t.group) for (const v of unitsNear(state, u, SAME, near)) { const q = v.task; if (v !== u && v.p === u.p && q?.ask && q.group === t.group && sails(v) === sails(u) && v.afloat === u.afloat) { const from = way.length > 2 ? way.slice(join(v, way)) : way; if (clear(L.world, sails(v) || v.afloat ? 'sea' : 'land', v, from[0], sails(v) ? null : r => mayEnter(state, v.p, r))) give(state, v, q, from); } }
    }
}
// Where on the road to get on it: the first place that is not behind.
function join(u, way) { let k = 0; while (k < way.length - 2 && k < 4 && gap2(u, pt(way[k + 1])) < gap2(u, pt(way[k])) + chord(1)) k++; return k; }
// The first way asked for makes nav.js work out its tables, which takes a moment: better while the game loads.
export const warm = world => { const c = world.cities[world.nations[0].cities[0]]; route(world, 'land', c, c); };
const pt = p => ({ x: p[0], y: p[1], z: p[2] }), limit = { most: MOST }; let tried = 0;
// Null when nobody can get there, or not within CLOSE tiles. Finding that out can take a search of half the world, so it is remembered for a month.
const CLOSE = 3, MONTH = 30 * TICK;
export function wayFor(state, u, to, free = false) {
    const L = live(state), a = cellOf(L, u), b = cellOf(L, to), part = c => `${L.nav.region[c]}.${sails(u) ? 's' : L.nav.part[c]}`, key = `${u.p}:${u.afloat ? 's' : part(a)}:${part(b)}`, { blocked } = state; tried = 0;
    if (!free && blocked[key] > state.t) return null; const way = search(state, u, to, free); if (!way?.short || far(pt(way[way.length - 1]), to) <= CLOSE || free) return way;
    if (tried > WORK) { for (const k in blocked) if (blocked[k] <= state.t) delete blocked[k]; blocked[key] = state.t + MONTH; } return null;
}
function search(state, u, to, free) {
    const L = live(state), { world, nav } = L, p = u.p; if (sails(u)) { const way = route(world, 'sea', u, to, null, { ...limit, shut: r => r >= 0 && hostile(state, state.cities[r].owner, p) }); tried = work(world); return way; }
    const here = regionAt(L, u), may = free ? () => true : r => r === here || mayEnter(state, p, r), a = nav.part[cellOf(L, u)], b = nav.part[cellOf(L, to)];
    if (!u.afloat && a && a === b) { const way = route(world, 'land', u, to, may, limit); tried = work(world); if (way && !way.short) return way; } const way = route(world, 'both', u, to, may, limit); tried += work(world); return way;
}
function give(state, u, t, way) {
    const L = live(state), ox = t.ox || 0, oy = t.oy || 0, last = way.length - 1; t.ask = false; t.lost = false; t.leg = 0;
    // Everyone keeps their own place in the group on the way as well, wherever the ground lets them.
    t.path = way.map((p, i) => { if (i === last && !way.short) return [t.x, t.y, t.z, p[3] || 0]; if (!ox && !oy || i === 0 || t.stuck) return [p[0], p[1], p[2], p[3] || 0]; const q = shifted(p, ox * .7, oy * .7); if (!open(L, u, q, p)) return [p[0], p[1], p[2], p[3] || 0]; q[3] = p[3] || 0; return q; });
}
// Deep enough in the same sort of ground, of the same region, to go there instead.
function open(L, u, q, p) { const c = cellOf(L, pt(q)), f = L.nav.flag[c] & 3, wet = sails(u) || p[3] === 1; return f === (wet ? 2 : 1) && (wet || L.nav.region[c] === L.nav.region[cellOf(L, pt(p))]); }
const regionAt = (L, o) => L.world.regionNear([o.x, o.y, o.z]);
// A place moved so many tiles east and north.
export function shifted(p, e, n) { const E = east(p), N = north(p), x = p[0] + (E[0] * e + N[0] * n) / R, y = p[1] + (E[1] * e + N[1] * n) / R, z = p[2] + (E[2] * e + N[2] * n) / R, l = sqrt(x * x + y * y + z * z); return [x / l, y / l, z / l]; }
// Is this very spot the right sort of ground?
export const stands = (L, u, p) => { const f = L.nav.flag[cellOf(L, p)]; return sails(u) ? (f & 2) > 0 && (!(f & 1) || L.world.wet([p.x, p.y, p.z])) : (f & 1) > 0 && (!(f & 2) || (f & BRIDGE) > 0 || L.world.dry([p.x, p.y, p.z])); };
// Places for a group round a spot: in rings, each where its kind can stand.
export function spots(state, units, to) {
    const L = live(state), out = [], mid = xyz(to); let k = 0; const gap = units.some(sails) ? 1.5 : .8;
    for (const u of units) {
        let got = null; if (units.length === 1) got = { p: mid, e: 0, n: 0 };
        for (let tries = 0; !got && tries < 40; tries++) { const i = k++, ring = i ? Math.ceil((sqrt(12 * i + 9) - 3) / 6) : 0, a = ring ? (i - 3 * ring * (ring - 1) - 1) / (6 * ring) * 6.2832 : 0, e = Math.sin(a) * ring * gap, n = Math.cos(a) * ring * gap, p = i ? shifted(mid, e, n) : mid, o = pt(p); if (!i || UNITS[u.line].kind === 'air' || stands(L, u, o) && (sails(u) || mayEnter(state, u.p, regionAt(L, o)))) got = { p, e, n }; }
        out.push(got || { p: mid, e: 0, n: 0 });
    }
    return out;
}

// ---- Going
const paceOf = (state, L, u, s) => {
    let v = u.afloat ? AFLOAT.speed / TICK : s.step; if (!sails(u) && !u.afloat) v /= GROUND[SOILS[L.nav.ground[cellOf(L, u)]]].slow;
    if (u.supply < SUPPLY.low && !u.afloat) v *= SUPPLY.slow; if (state.nations[u.p].stock.fuel <= 0 && UNITS[u.line].burn > .02) v *= .35; return v;
};
// Go straight for a place. On a way that was looked for only the borders can have changed; without one the ground has to be right as well. True when it moved.
function go(state, L, u, to, len, way = false, free = false) {
    const d = u.x * to.x + u.y * to.y + u.z * to.z; let wx = to.x - u.x * d, wy = to.y - u.y * d, wz = to.z - u.z * d; const l = sqrt(wx * wx + wy * wy + wz * wz); if (l < 1e-9) return true; wx /= l; wy /= l; wz /= l;
    const t = min(len / R, l); let x = u.x + wx * t, y = u.y + wy * t, z = u.z + wz * t; const k = sqrt(x * x + y * y + z * z); x /= k; y /= k; z /= k; if (!way && !stands(L, u, { x, y, z })) return false;
    if (!sails(u) && !u.afloat && !free && (!way || (state.t + u.id) % 4 === 0)) { const r = L.world.regionNear([x, y, z]); if (r >= 0 && !mayCross(state, u.p, L.owner[r + 1]) && r !== regionAt(L, u)) return false; }
    u.x = x; u.y = y; u.z = z; const q = wx * x + wy * y + wz * z; u.hx = wx - x * q; u.hy = wy - y * q; u.hz = wz - z * q; const h = sqrt(u.hx * u.hx + u.hy * u.hy + u.hz * u.hz) || 1; u.hx /= h; u.hy /= h; u.hz /= h; spend(state, u, t * R); return true;
}
// One step along the way of the present task. 'there', 'going' or 'lost'. Where a border stops them they ask again, and what they are told then they follow to the next corner: it may cut a border by a hair.
function travel(state, L, u, s) {
    const t = u.task; if (t.ask) return 'going'; if (t.lost) return 'lost'; let left = paceOf(state, L, u, s);
    while (left > 1e-6) {
        const p = t.path[t.leg]; if (!p) return 'there'; const to = pt(p), d = far(u, to), len = min(left, d);
        // Taking ship and landing happen at the water's edge. They take time, and whoever is caught at it is in trouble.
        if (!sails(u) && (p[3] === 1) !== u.afloat && (stands(L, u, u) === u.afloat || d < .05)) { u.boards = AFLOAT.boards * TICK; return 'going'; }
        if (d > 1e-6 && !go(state, L, u, to, len, true, t.kind === 'leave' || t.stuck > 0)) { t.stuck = 1; t.ask = true; t.asked = state.t; return 'going'; }
        left -= max(len, 1e-3); if (d <= len + 1e-6) { t.leg++; t.stuck = 0; } else return 'going';
    }
    return t.path[t.leg] ? 'going' : 'there';
}
export const next = (state, u) => { u.task = u.queue.shift() || null; if (!u.task) u.post = [u.x, u.y, u.z]; else if (u.task.path === undefined && UNITS[u.line].kind !== 'air') ask(state, u.task); };
export const ask = (state, t) => { t.ask = true; t.asked = state.t; t.lost = false; t.path = null; t.leg = 0; t.stuck = 0; };

// ---- What each one does in a step
export function think(state, L, u) {
    if (u.cool > 0) u.cool--; const turn = (state.t + u.id) % 120, war = L.foes[u.p].length > 0;
    // Most forces stand where they belong and have nobody to shoot at. They look round now and then, and once in some days somebody looks after them.
    if (u.still) { if (u.task || u.boards || u.target) u.still = false; else if (!(war && turn % 8 === 0) && (turn % 10 || turn % 30 && u.supply >= 1 && u.hp >= u.max)) return; }
    u.px = u.x; u.py = u.y; u.pz = u.z; const s = stats(state, u.p, u.line); if (turn % 10 === 0) { live2(state, L, u, s); if (u.hp <= 0) return; }
    if (u.boards > 0) { if (--u.boards === 0) { u.afloat = !u.afloat; if (u.afloat) u.target = 0; else u.post = [u.x, u.y, u.z]; } return; }
    const t = u.task, look = (state.t + u.id) % (u.target ? 5 : 8) === 0; let foe = null;
    if (war && !u.afloat) {
        foe = u.target ? find(state, u.target) : null; if (foe && (!hostile(state, u.p, foe.p) || !seen(state, u.p, foe) || !bite(s, foe))) foe = null;
        if (t?.kind !== 'attack' && (!foe || look)) { const eager = !t && u.stance === 'free' && !s.least || t?.kind === 'charge' || t?.kind === 'patrol'; if (foe && !reaches(s, u, foe, eager ? CHASE : 0)) foe = null; if (look) foe = pick(state, u, s, s.range + (eager ? CHASE : 0), !t && u.post ? { from: pt(u.post), leash: s.range + CHASE } : undefined) || foe; }
    }
    u.target = foe ? foe.id : 0; const ready = foe && u.cool <= 0 && reaches(s, u, foe);
    if (!t) return idle(state, L, u, s, foe, ready);
    if (t.kind === 'attack') return assault(state, L, u, s, t);
    if (t.kind === 'strike') return shell(state, L, u, s, t);
    if (ready && !(s.least && t.kind === 'move')) fire(state, u, s, foe);
    if (foe && (t.kind === 'charge' || t.kind === 'patrol')) {
        // Meet them: stand and fight in range, else go for them.
        if (reaches(s, u, foe)) { face(u, foe); return; } if (!s.least && go(state, L, u, foe, paceOf(state, L, u, s))) { t.off = true; return; }
    }
    if (t.off && !t.ask) { t.off = false; if (t.path && t.leg < t.path.length && far(u, pt(t.path[t.leg])) > 3) { t.ask = true; t.asked = state.t; } }
    const how = travel(state, L, u, s); if (how === 'going') return;
    if (how === 'lost' || t.kind === 'leave' && how === 'there' && far(u, t) > 1) { if (t.kind === 'leave') return sentHome(state, L, u, t); next(state, u); return; }
    if (t.kind === 'patrol' && far(pt(t.from), t) > 1) return turnBack(t);
    next(state, u);
}
// To and fro on the same way. The 4th number of each place says how the leg to it is gone, so it moves on by one.
function turnBack(t) {
    const back = t.from, all = [back, ...t.path]; t.from = [t.x, t.y, t.z]; [t.x, t.y, t.z] = back; t.leg = 0; t.stuck = 0; t.path = [];
    for (let k = all.length - 1; k > 0; k--) { const [x, y, z] = all[k - 1]; t.path.push([x, y, z, all[k][3] || 0]); }
}
function idle(state, L, u, s, foe, ready) {
    if (ready) { face(u, foe); fire(state, u, s, foe); return; } u.post ||= [u.x, u.y, u.z]; const home = pt(u.post);
    if (foe && u.stance === 'free' && !s.least && !reaches(s, u, foe) && gap2(home, foe) < chord(s.range + CHASE)) { go(state, L, u, foe, paceOf(state, L, u, s)); return; }
    if (foe) return; const d = gap2(home, u); if (d > NEAR) { if (!go(state, L, u, home, paceOf(state, L, u, s))) u.post = [u.x, u.y, u.z]; return; }
    if ((state.t + u.id) % 12 === 0) { apart(state, L, u); u.still = u.x === u.px && u.z === u.pz && !u.target; }
}
// Nobody stands on somebody else's feet.
function apart(state, L, u) {
    const r = sails(u) ? 1.2 : .55; let ex = 0, ey = 0, ez = 0;
    for (const v of unitsNear(state, u, r, near)) { if (v === u || UNITS[v.line].kind !== UNITS[u.line].kind || v.task) continue; const d = sqrt(gap2(u, v)) * R, k = d < .02 ? 0 : (1 - d / r) / max(.05, d); if (!k) { const a = u.id * 2.4, E = east(xyz(u)), N = north(xyz(u)); ex += (E[0] * Math.cos(a) + N[0] * Math.sin(a)); ey += (E[1] * Math.cos(a) + N[1] * Math.sin(a)); ez += (E[2] * Math.cos(a) + N[2] * Math.sin(a)); } else { ex += (u.x - v.x) * R * k; ey += (u.y - v.y) * R * k; ez += (u.z - v.z) * R * k; } }
    const l = sqrt(ex * ex + ey * ey + ez * ez); if (l < .03) return; const m = min(.12, l * .3) / R / l, q = [u.x + ex * m, u.y + ey * m, u.z + ez * m], k = sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2]), p = pt([q[0] / k, q[1] / k, q[2] / k]);
    if (!stands(L, u, p) || !sails(u) && !mayEnter(state, u.p, regionAt(L, p))) return; put(u, p.x, p.y, p.z); if (!u.target) u.post = [p.x, p.y, p.z];
}
// Sent after one of them: until it is gone or out of sight.
function assault(state, L, u, s, t) {
    const foe = find(state, t.id); if (!foe || !hostile(state, u.p, foe.p) || !bite(s, foe) || !seen(state, u.p, foe)) { u.target = 0; return next(state, u); } u.target = foe.id;
    if (reaches(s, u, foe) && !u.afloat) { face(u, foe); if (u.cool <= 0) fire(state, u, s, foe); return; }
    if (s.least && gap2(u, foe) < chord(s.least)) { if (u.cool <= 0) { const other = pick(state, u, s, s.range); if (other) fire(state, u, s, other); } return; }
    const d = far(u, foe); if (d < s.range + 1.5 && !u.afloat) { if (go(state, L, u, foe, paceOf(state, L, u, s))) return; }
    const moved = t.path || t.ask ? far(foe, t) : Infinity; if (!t.ask && (!t.path || t.leg >= t.path.length || moved > 1.5 + d * .15)) { if ((t.again || 0) > state.t) return; t.x = foe.x; t.y = foe.y; t.z = foe.z; t.again = state.t + 25; aimNear(L, u, t); ask(state, t); }
    if (travel(state, L, u, s) === 'lost') next(state, u);
}
// Something on land that ships go for, or afloat that tanks go for: get as near as they can stand.
function aimNear(L, u, t) { if (stands(L, u, t)) return; const p = sails(u) ? nearestSea(L.world, t) : nearestDry(L.world, t); if (p) [t.x, t.y, t.z] = xyz(p); }
// Guns that were told to fire at a place.
function shell(state, L, u, s, t) {
    if (!u.afloat && far(u, t.at ? pt(t.at) : t) <= s.range) { const to = t.at ? pt(t.at) : t; face(u, to); if (u.cool <= 0) { const foe = pick(state, u, s, s.range, { from: to, leash: 1.5 }); fire(state, u, s, foe, foe || to); if (--t.left <= 0) next(state, u); } return; }
    if (travel(state, L, u, s) !== 'going') next(state, u);
}
// No way out on foot or by sea: they are let through, and turn up at home.
function sentHome(state, L, u, t) { put(u, ...unit([t.x, t.y, t.z])); u.afloat = false; u.boards = 0; next(state, u); }

// Once a day: supplies, repairs, and whether they may be where they are.
function live2(state, L, u, s) {
    const n = state.nations[u.p], sea = sails(u); let fed = 0, home = 0;
    for (const c of citiesNear(state, u, CITY.supply, towns)) if (helped(state, c.owner, u.p)) { fed = 1; if (gap2(u, c) < chord(CITY.ring) && c.by < 0) home = max(home, sea ? 0 : MEND.base); break; }
    for (const b of buildingsNear(state, u, 10, built)) {
        const def = BUILDINGS[b.type]; if (!def.supply || b.done < 1 || b.hp < b.max * .25 || !helped(state, b.p, u.p)) continue; const d = gap2(u, b); if (d > chord(def.supply)) continue; fed = 1;
        if (d < chord(2.5)) { if (!sea && b.type !== 'port') home = max(home, MEND.base); if (sea && b.type === 'port') home = max(home, MEND.port * max(.3, b.works)); }
    }
    u.supply = fed && !n.short.money ? min(1, u.supply + SUPPLY.back) : max(0, u.supply - SUPPLY.out * (sea ? .3 : u.afloat ? .5 : 1));
    if (u.supply <= 0 && u.hp > u.max * SUPPLY.least) u.hp = max(u.max * SUPPLY.least, u.hp - u.max * SUPPLY.loss);
    if (u.hp < u.max && u.supply > SUPPLY.low && state.t - u.hurtAt > MEND.wait * TICK) u.hp = min(u.max, u.hp + u.max * (home || (sea ? MEND.field * .4 : MEND.field)) * (n.short.money ? .3 : 1));
    if (state.waste > state.t) for (const c of citiesNear(state, u, NUKE.near, towns)) if (c.waste > state.t && u.hp > u.max * .2) { u.hp -= u.max * .01; break; }
    // Where they have no business any more they go home, by the shortest way.
    if (!sea && !u.afloat && !u.boards) {
        const lord = L.owner[regionAt(L, u) + 1]; if (lord < 0 || mayCross(state, u.p, lord)) { if (u.task?.kind === 'leave') next(state, u); return; }
        // On their way to somewhere they may be, they can cut a corner; and those already leaving are left alone.
        const t = u.task; if (t?.kind === 'leave' || t?.path && !t.lost && t.x !== undefined && mayEnter(state, u.p, regionAt(L, t))) return;
        let best = null, least = Infinity; for (const c of state.cities) if (mayEnter(state, u.p, c.i) && (c.owner === u.p || !best)) { const d = gap2(c, u) + (c.owner === u.p ? 0 : 1); if (d < least) { least = d; best = c; } } if (!best) return kill(state, u, 0, -1, 'fell');
        u.queue = []; u.task = { kind: 'leave', x: best.x, y: best.y, z: best.z }; ask(state, u.task);
    }
}
