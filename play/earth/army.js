// Everything the game owns, as it stands on the ground: brigades as groups of vehicles and soldiers, squadrons, ships, buildings, and the wrecks they leave.
//
//   const army = createArmy({ world, state, shared, terrain, models, paint, quality });
//   army.see(state) after each step, army.update(view) before each picture
//   army.pick(x, y) → id under the pointer or 0      army.inside(x0, y0, x1, y1, filter?) → ids       army.place(id) → where it is drawn (a Vector3, used again)
//   army.sign and army.mates are put in by marks.js: the unit whose symbol lies under a point, and everybody who shares that symbol
//   For the effects: army.muzzle(id, i, out), army.body(id, i, out), army.strong(id), and the lists `sources` (what smokes, drives, sails) and `bursts` (what was just lost).
//
// Only what is in view is worked on. Every figure (one tank, one soldier, one ship) follows its own spot in the group, so columns bend round corners and lines form up.
import * as THREE from './lib/three.js';
import { BUILDINGS, GROUND, TICK, UNITS } from './data.js';
import { R, cellAt, heading } from './globe.js';
import { onPlanet } from './shared.js';
import { COPY, SCHEMES, copies } from './paint.js';
import { seen } from './sim-world.js';

const { abs, atan2, cos, exp, floor, hypot, max, min, sin, sqrt, PI } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const FOOT = 0, CAR = 1, HELI = 2, JET = 3, SHIP = 4;
// How many are drawn for a brigade at full strength, how they move, how far apart they stand, how much a gun lifts when it has a target, and how high they fly.
const FIGS = {
    infantry: { n: 9, how: FOOT, gap: .17, lift: 0 }, special: { n: 5, how: FOOT, gap: .19, lift: 0 }, mech: { n: 4, how: CAR, gap: .42, lift: .05 }, tank: { n: 4, how: CAR, gap: .44, lift: .03 },
    artillery: { n: 4, how: CAR, gap: .48, lift: .75 }, rockets: { n: 3, how: CAR, gap: .55, lift: .7 }, sam: { n: 3, how: CAR, gap: .58, lift: .9 }, heli: { n: 3, how: HELI, gap: .72, lift: 0, alt: .62 },
    fighter: { n: 4, how: JET, gap: .72, lift: 0, alt: 1.55 }, strike: { n: 3, how: JET, gap: .78, lift: 0, alt: 1.4 }, bomber: { n: 2, how: JET, gap: 1.2, lift: 0, alt: 1.8 }, uav: { n: 3, how: JET, gap: .7, lift: 0, alt: 1.15 },
    corvette: { n: 2, how: SHIP, gap: 1.15, lift: .15 }, destroyer: { n: 1, how: SHIP, gap: 0, lift: .15 }, submarine: { n: 1, how: SHIP, gap: 0, lift: 0 }, carrier: { n: 1, how: SHIP, gap: 0, lift: 0 }, landing: { n: 2, how: SHIP, gap: 1.05, lift: 0 }
};
// Where the figures stand: to the right and ahead of the middle, in gaps.
const LINE = {
    [FOOT]: [[-1.1, .9], [.1, 1.15], [1.15, .8], [-1.45, -.2], [-.25, .1], [1.3, -.15], [-.9, -1.15], [.35, -.95], [1.45, -1.2]], [CAR]: [[-.5, .45], [.55, .3], [-1.45, -.35], [1.5, -.45]],
    [HELI]: [[0, .5], [-1, -.45], [1.05, -.6]], [JET]: [[0, .6], [-1, -.25], [1, -.3], [2, -1.15]], [SHIP]: [[0, 0], [.9, -.75]]
};
const SMOKES = { b_coalplant: 1.1, b_steelworks: 1, b_refinery: .5, b_gasplant: .35, b_nuclear: 1.5, b_works: .35, b_fab: .2, b_lab: .1, b_rig: .3, b_gasfield: .15, b_port: .2, b_well: .15 };
export const DUST = 0, CHIMNEY = 1, STEAM = 2, FIRE = 3, SMOULDER = 4, WASH = 5, VAPOUR = 6, FLARE = 7, WAKE = 8;       // kinds of source
export const SOURCE = 11;                                                                                                // numbers a source: kind, place 3, height, speed 3, strength, key, ground
const X = 0, Y = 1, Z = 2, HX = 3, HY = 4, HZ = 5, ALT = 6, SF = 7, SR = 8, TUR = 9, BAR = 10, WAY = 11, RUN = 12, SEED = 13, BANK = 14, SPEED = 15, LIFT = 16, REST = 17, TH = 18, TF = 19, TR = 20, KEEP = 21;
const COARSE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches, COPIES = Object.entries(COPY), SOILS = Object.keys(GROUND);

export function createArmy({ world, state: first, shared, terrain, models, paint, quality = 2 }) {
    const group = new THREE.Group(); group.name = 'army';
    let state = first, look = null, units = null, count = -1, builds = null, countB = -1, turnNo = 0;
    const things = new Map(), recs = new Map(), sites = new Map(), spot = [0, 0, 0], v3 = new THREE.Vector3();
    const tints = world.nations.map(n => { const c = new THREE.Color(n.color || '#888'); return [c.r, c.g, c.b]; }), schemes = world.nations.map(schemeOf);
    const ground = (x, y, z) => { spot[0] = x; spot[1] = y; spot[2] = z; return terrain.heightAt(spot) || 0; };

    // What a country paints its vehicles in, from the land its cities lie in.
    function schemeOf(n, at) {
        let dry = 0, cold = 0; for (const i of n.cities) { const c = world.cities[i]; if (SOILS[world.nav.ground[c.cell ?? cellAt(world.n, c.x, c.y, c.z)]] === 'desert' || aridAround(c)) dry++; if (abs(c.y) > .88) cold++; }
        return cold > n.cities.length * .6 ? SCHEMES.snow : dry > n.cities.length * .4 ? SCHEMES.desert : (n.i ?? at) % 3 === 1 ? SCHEMES.olive : SCHEMES.forest;
    }
    function aridAround(c) { let n = 0; for (let i = 0; i < 6; i++) { const a = i * 1.047, e = .02; if (SOILS[world.nav.ground[cellAt(world.n, c.x + cos(a) * e, c.y + sin(a) * e, c.z + cos(a * 2) * e)]] === 'desert') n++; } return n > 2; }

    // ---- Where a place is drawn: the same as bend.point in globe.js, without making anything new.
    let ox = 0, oy = 0, oz = 0, ux = 0, uy = 1, uz = 0;
    function drawn(x, y, z, alt) {
        const { f, k } = look.bend, c = x * f[0] + y * f[1] + z * f[2], sx = x - f[0] * c, sy = y - f[1] * c, sz = z - f[2] * c, l = sqrt(sx * sx + sy * sy + sz * sz), a = atan2(l, c) * k, q = l > 1e-9 ? sin(a) / l : k, h = sin(a / 2), drop = -2 * h * h, far = R / k;
        ux = f[0] * (1 + drop) + sx * q; uy = f[1] * (1 + drop) + sy * q; uz = f[2] * (1 + drop) + sz * q;
        ox = sx * q * far + f[0] * drop * far + ux * alt; oy = sy * q * far + f[1] * drop * far + uy * alt; oz = sz * q * far + f[2] * drop * far + uz * alt;
    }
    // How far off the last drawn() is, or 0 when it can't be seen.
    let pixels = 1, m = null, pw = 1, ph = 1;
    function inView(size) {
        const { eye } = look, dx = eye.x - ox, dy = eye.y - oy, dz = eye.z - oz; if (dx * ux + dy * uy + dz * uz < -size) return 0;
        const deep = -(m[2] * ox + m[6] * oy + m[10] * oz + m[14]); if (deep < -size) return 0; const d = max(deep, .05), x = m[0] * ox + m[4] * oy + m[8] * oz + m[12], y = m[1] * ox + m[5] * oy + m[9] * oz + m[13];
        return abs(x) * pw > d + size * pw * 1.2 || abs(y) * ph > d + size * ph * 1.2 ? 0 : sqrt(dx * dx + dy * dy + dz * dz);
    }

    // ---- The models, many copies at a time: one batch for each model at each level of detail.
    const batches = [], shelves = new Map(), LEVELS = [[9e9, 90], [150, 40], [100, 28], [70, 20]][quality] || [100, 28], ALLOWED = [80e3, 220e3, 420e3, 900e3][quality] || 420e3;
    // In a crowd everything gets a little coarser, so that the triangles stay within what is allowed. It changes slowly, and rests in between, or things would flicker.
    let crowded = 1;
    function weigh(dt) { let sum = 0; for (const b of batches) sum += b.n * b.tris; if (sum > ALLOWED) crowded = min(6, crowded * (1 + min(dt, .05) * 2.5 * min(2, sum / ALLOWED))); else if (sum < ALLOWED * .55 && crowded > 1) crowded = max(1, crowded * (1 - min(dt, .05) * .5)); }
    function shelf(name) {
        let s = shelves.get(name); if (s !== undefined) return s;
        const model = models?.get(name) || null; s = model && { name, model, size: max(model.size[0], model.size[1], model.size[2]), batch: [null, null, null] }; shelves.set(name, s); return s;
    }
    function batchOf(s, level) {
        let b = s.batch[level]; if (b) return b; const at = min(level, s.model.levels.length - 1), room = level === 2 ? 64 : 16, g = copies(s.model.levels[at], room), mesh = onPlanet(new THREE.Mesh(g, paint), { cast: quality > 2 || level < 2, receive: quality > 0 });
        mesh.name = s.name + level; mesh.visible = false; group.add(mesh); b = s.batch[level] = { s, at, room, mesh, g, n: 0, tris: (g.index ? g.index.count : g.attributes.position.count) / 3 }; batches.push(b); return b;
    }
    function grow(b) {
        const g = copies(b.s.model.levels[b.at], b.room * 2); for (const [k] of COPIES) g.attributes[k].array.set(b.g.attributes[k].array); b.g.dispose(); b.g = b.mesh.geometry = g; b.room *= 2;
    }
    // One more copy. p, w, u: place, forward and roof.
    function add(s, far, px, py, pz, wx, wy, wz, vx, vy, vz, alt, size, tint, scheme, turret, barrel, rolled, run, damage, built, seed) {
        const wide = s.size * size * pixels / far / crowded, level = wide > LEVELS[0] ? 0 : wide > LEVELS[1] ? 1 : 2, b = batchOf(s, level); if (b.n >= b.room) grow(b);
        const a = b.g.attributes, i = b.n++, t = i * 3, q = i * 4; let r = a.iPlace.array; r[t] = px; r[t + 1] = py; r[t + 2] = pz; r = a.iWay.array; r[t] = wx; r[t + 1] = wy; r[t + 2] = wz; r = a.iUp.array; r[t] = vx; r[t + 1] = vy; r[t + 2] = vz;
        a.iAlt.array[i] = alt; a.iSize.array[i] = size; r = a.iTint.array; r[q] = tint[0]; r[q + 1] = tint[1]; r[q + 2] = tint[2]; r[q + 3] = scheme; r = a.iPose.array; r[q] = turret; r[q + 1] = barrel; r[q + 2] = rolled; r[q + 3] = run;
        r = a.iState.array; r[q] = damage; r[q + 1] = built; r[q + 2] = seed; r[q + 3] = 1;
    }
    // What can be pointed at: both ends of each thing as drawn, how thick it is, whose it is.
    let hits = new Float32Array(512 * 8), hitId = new Int32Array(512), hitN = 0;
    function target(id, kind, wx, wy, wz, half, thick, x, y, z) {
        if (hitN >= hitId.length) { const a = new Float32Array(hits.length * 2), b = new Int32Array(hitId.length * 2); a.set(hits); b.set(hitId); hits = a; hitId = b; }
        const o = hitN * 8; hits[o] = x - wx * half; hits[o + 1] = y - wy * half; hits[o + 2] = z - wz * half; hits[o + 3] = x + wx * half; hits[o + 4] = y + wy * half; hits[o + 5] = z + wz * half; hits[o + 6] = thick; hits[o + 7] = kind; hitId[hitN++] = id;
    }

    // And the ground each force covers as a whole, for clicks that fall between its figures: middle, upright, how wide, whether it is parked.
    let crews = new Float32Array(256 * 8), crewId = new Int32Array(256), crewN = 0;
    function crew(id, x, y, z, a, b, c, wide, parked) {
        if (crewN >= crewId.length) { const m1 = new Float32Array(crews.length * 2), m2 = new Int32Array(crewId.length * 2); m1.set(crews); m2.set(crewId); crews = m1; crewId = m2; }
        const o = crewN * 8; crews[o] = x; crews[o + 1] = y; crews[o + 2] = z; crews[o + 3] = a; crews[o + 4] = b; crews[o + 5] = c; crews[o + 6] = wide; crews[o + 7] = parked; crewId[crewN++] = id;
    }

    // ---- What the effects want to know
    const sources = { data: new Float64Array(600 * SOURCE), count: 0 }, bursts = [];
    function source(kind, x, y, z, alt, a, b, c, strength, key = 0, floor1 = alt) {
        if (sources.count >= 600) return; const o = sources.count++ * SOURCE, d = sources.data; d[o] = kind; d[o + 1] = x; d[o + 2] = y; d[o + 3] = z; d[o + 4] = alt; d[o + 5] = a; d[o + 6] = b; d[o + 7] = c; d[o + 8] = strength; d[o + 9] = key; d[o + 10] = floor1;
    }

    // ---- One brigade
    function recOf(u, line) {
        let r = recs.get(u.id); const how = FIGS[line]; if (r && r.line === line) return r;
        r = { id: u.id, line, how, f: new Float64Array(how.n * KEEP), shown: how.n, at: -99, fresh: true, trail: new Float64Array(24 * 3), trailN: 0, march: 0, circle: 0, phase: (u.id * .618 % 1) * 6.28, air: u.up ? 1 : 0, stand: u.id % 8, x: u.x, y: u.y, z: u.z, high: 0 };
        for (let i = 0; i < how.n; i++) { r.f[i * KEEP + SEED] = (u.id * .37 + i * .271) % 1; r.f[i * KEEP + WAY] = (u.id * 1.7 + i * .43) % 3; } recs.set(u.id, r); return r;
    }
    const lineOf = u => u.afloat && UNITS[u.line].kind === 'land' ? 'landing' : u.line, modelOf = (line, i) => line === 'sam' && i === 2 && shelf('radarcar') || shelf(line);
    // A point of a figure, given in the model's own axes, as a place and a height.
    function onFigure(r, i, x, y, z, out) {
        const o = i * KEEP, f = r.f, px = f[o + X], py = f[o + Y], pz = f[o + Z], hx = f[o + HX], hy = f[o + HY], hz = f[o + HZ], rx = hy * pz - hz * py, ry = hz * px - hx * pz, rz = hx * py - hy * px;
        const e = z / R, g = -x / R; out.x = px + hx * e + rx * g; out.y = py + hy * e + ry * g; out.z = pz + hz * e + rz * g; const l = hypot(out.x, out.y, out.z); out.x /= l; out.y /= l; out.z /= l;
        out.alt = f[o + ALT] + y + f[o + SF] * z - f[o + SR] * x; out.wx = hx; out.wy = hy; out.wz = hz; return out;
    }
    const stand = { x: 0, y: 0, z: 0, alt: 0, hx: 0, hy: 0, hz: 0 }, runA = { ...stand }, runB = { ...stand };
    // A point of a base or a carrier where aircraft stand, or an end of its runway.
    function onBase(home, name, i, out) {
        const list = home.model?.spots?.[name], p = list?.length ? list[i % list.length] : null; if (!p && name !== 'stand') return false;
        const x = p ? p[0] : ((i % 4) - 1.5) * .2, y = p ? p[1] : .01, z = p ? p[2] : (i >> 2) * .3 - .2, { hx, hy, hz } = home, rx = hy * home.z - hz * home.y, ry = hz * home.x - hx * home.z, rz = hx * home.y - hy * home.x;
        out.x = home.x + (hx * z - rx * x) / R; out.y = home.y + (hy * z - ry * x) / R; out.z = home.z + (hz * z - rz * x) / R; const l = hypot(out.x, out.y, out.z); out.x /= l; out.y /= l; out.z /= l; out.alt = home.alt + y; out.hx = hx; out.hy = hy; out.hz = hz; return true;
    }
    const ship = { model: null, x: 0, y: 0, z: 0, alt: 0, hx: 0, hy: 0, hz: 0 };
    function homeOf(u) {
        const o = things.get(u.home); if (!o) return null; if (o.type) return siteOf(o);
        const r = recs.get(o.id), s = shelf('carrier'); ship.model = s?.model || null; if (r && r.at >= turnNo - 1) { ship.x = r.f[X]; ship.y = r.f[Y]; ship.z = r.f[Z]; ship.hx = r.f[HX]; ship.hy = r.f[HY]; ship.hz = r.f[HZ]; ship.alt = r.f[ALT]; } else { ship.x = o.x; ship.y = o.y; ship.z = o.z; ship.hx = o.hx; ship.hy = o.hy; ship.hz = o.hz; ship.alt = 0; } return ship;
    }

    function moveUnit(u, r, dt, k, near) {
        const { how, f, line } = r, kind = how.how, gap = how.gap, x0 = u.px ?? u.x, y0 = u.py ?? u.y, z0 = u.pz ?? u.z; let bx = x0 + (u.x - x0) * k, by = y0 + (u.y - y0) * k, bz = z0 + (u.z - z0) * k; const l0 = hypot(bx, by, bz); bx /= l0; by /= l0; bz /= l0;
        const step = hypot(u.x - x0, u.y - y0, u.z - z0) * R * TICK, goes = step > .02, foe = u.target ? things.get(u.target) : null, snap = r.fresh || r.at < turnNo - 30; r.x = bx; r.y = by; r.z = bz;
        let hx = u.hx, hy = u.hy, hz = u.hz; { const d = hx * bx + hy * by + hz * bz; hx -= bx * d; hy -= by * d; hz -= bz * d; const l = hypot(hx, hy, hz) || 1; hx /= l; hy /= l; hz /= l; }
        const rx = hy * bz - hz * by, ry = hz * bx - hx * bz, rz = hx * by - hy * bx, live = max(1, Math.ceil(how.n * clamp(u.hp / (u.max || 1), 0, 1) - .001)), spots = LINE[kind], air = kind === HELI || kind === JET;
        // Some have been lost since the last picture, or have come back.
        while (r.shown > live) { r.shown--; if (!snap) lose(u, r, r.shown); } while (r.shown < live) set(r, r.shown++, bx, by, bz, hx, hy, hz);
        if (snap) { r.trailN = 0; for (let i = 0; i < how.n; i++) set(r, i, bx + (rx * spots[i][0] + hx * spots[i][1]) * gap / R, by + (ry * spots[i][0] + hy * spots[i][1]) * gap / R, bz + (rz * spots[i][0] + hz * spots[i][1]) * gap / R, hx, hy, hz); r.march = goes && !foe ? 1 : 0; r.circle = goes ? 0 : 1; r.air = u.up ? 1 : 0; }
        r.march += ((goes && !foe && kind <= CAR ? 1 : 0) - r.march) * (1 - exp(-dt * (goes ? 1.6 : .9)));
        if (kind <= CAR) {
            // The way it came, for those behind to follow.
            const t = r.trail, last = r.trailN ? (r.trailN - 1) % 24 * 3 : -1; if (last < 0 || hypot(bx - t[last], by - t[last + 1], bz - t[last + 2]) * R > .12) { const o = r.trailN++ % 24 * 3; t[o] = bx; t[o + 1] = by; t[o + 2] = bz; }
        }
        if (air) flyUnit(u, r, dt, bx, by, bz, hx, hy, hz, rx, ry, rz, goes, snap);
        else for (let i = 0; i < r.shown; i++) {
            const o = i * KEEP, s = spots[i]; let tx = bx + (rx * s[0] + hx * s[1]) * gap / R, ty = by + (ry * s[0] + hy * s[1]) * gap / R, tz = bz + (rz * s[0] + hz * s[1]) * gap / R;
            if (r.march > .01 && r.trailN > 1) {
                // On the march: vehicles one behind the other, soldiers in two files.
                const file = kind === FOOT ? i & 1 ? 1 : -1 : 0, back = kind === FOOT ? (i >> 1) * .17 + (i & 1) * .05 : i * gap * .92, at = r.trailN - 1 - back / .12, a = floor(at), w = at - a, oldest = max(r.trailN - 24, 0), p = max(a, oldest) % 24 * 3, q = max(min(a + 1, r.trailN - 1), oldest) % 24 * 3, t = r.trail, m1 = ease(r.march), side = file * .075 / R;
                tx += (t[p] + (t[q] - t[p]) * w + rx * side - tx) * m1; ty += (t[p + 1] + (t[q + 1] - t[p + 1]) * w + ry * side - ty) * m1; tz += (t[p + 2] + (t[q + 2] - t[p + 2]) * w + rz * side - tz) * m1;
            }
            let x = f[o + X], y = f[o + Y], z = f[o + Z], ax = f[o + HX], ay = f[o + HY], az = f[o + HZ];
            const dx = (tx - x) * R, dy = (ty - y) * R, dz = (tz - z) * R, away = hypot(dx, dy, dz);
            if (kind === SHIP) {
                const c = 1 - exp(-dt * (i ? 1.2 : 14)); x += dx / R * c; y += dy / R * c; z += dz / R * c; f[o + SPEED] += (step - f[o + SPEED]) * (1 - exp(-dt * 2));
                const was = ax * rx + ay * ry + az * rz, c1 = 1 - exp(-dt * 1.3); ax += (hx - ax) * c1; ay += (hy - ay) * c1; az += (hz - az) * c1; const now = ax * rx + ay * ry + az * rz; f[o + BANK] += (clamp(dt > 0 ? -(now - was) / dt * .14 : 0, -.12, .12) - f[o + BANK]) * (1 - exp(-dt * 1.5));
                const t = shared.uTime.value, q = f[o + SEED] * 40, small = line === 'carrier' ? .3 : line === 'destroyer' ? .6 : 1; f[o + SF] = sin(t * .8 + q) * .018 * small + min(f[o + SPEED], 2.5) * .004; f[o + SR] = sin(t * .62 + q * 1.7) * .03 * small + f[o + BANK]; f[o + ALT] = sin(t * .7 + q * .6) * .006 * small - (line === 'submarine' ? .012 : 0);
            } else {
                // Drive: turn towards where to be, go as straight as the turn allows.
                if (away < .04) f[o + REST] = 1; else if (goes || away > .34) f[o + REST] = 0;
                const want = f[o + REST] && !goes ? 0 : min(away * (goes ? 2.6 : 1.7), step * 1.7 + .55), turn = kind === FOOT ? 6 : 3.1; let v = f[o + SPEED];
                if (want > .01) {
                    const nx = dx / away, ny = dy / away, nz = dz / away, c1 = 1 - exp(-dt * turn), along = nx * ax + ny * ay + nz * az; if (along < -.97) { ax += rx * .05; ay += ry * .05; az += rz * .05; }
                    ax += (nx - ax) * c1; ay += (ny - ay) * c1; az += (nz - az) * c1; v += (want * clamp(.35 + along, .12, 1) - v) * (1 - exp(-dt * 5));
                    const go = v * dt / R, slip = min(1, dt * 1.2), d = dx * ax + dy * ay + dz * az; x += ax * go + (dx - ax * d) / R * slip; y += ay * go + (dy - ay * d) / R * slip; z += az * go + (dz - az * d) / R * slip;
                } else {
                    v *= exp(-dt * 7); let fx = hx, fy = hy, fz = hz; if (foe && kind === FOOT) { fx = foe.x - x; fy = foe.y - y; fz = foe.z - z; const l = hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l; }
                    const c1 = 1 - exp(-dt * (kind === FOOT ? 3 : .6)); ax += (fx - ax) * c1; ay += (fy - ay) * c1; az += (fz - az) * c1;
                }
                f[o + SPEED] = v; f[o + WAY] += v * dt; f[o + RUN] += (clamp(v / (kind === FOOT ? .5 : .1), 0, 1) - f[o + RUN]) * (1 - exp(-dt * 8));
            }
            let l = hypot(x, y, z); x /= l; y /= l; z /= l; l = ax * x + ay * y + az * z; ax -= x * l; ay -= y * l; az -= z * l; l = hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l;
            f[o + X] = x; f[o + Y] = y; f[o + Z] = z; f[o + HX] = ax; f[o + HY] = ay; f[o + HZ] = az;
            // Reading the land is dear, so they take turns at it, and settle onto what they last read.
            if (kind !== SHIP) { const moves = f[o + SPEED] > .01, read = snap || (turnNo + i + u.id) % (moves ? near ? 3 : 8 : 24) === 0; if (moves || read) lay(f, o, kind, snap ? 1 : 1 - exp(-dt * 12), near, read); }
            if (kind !== FOOT) aim(f, o, foe, how.lift, dt, kind === SHIP ? 1.1 : 1.9);
            if (near && kind !== SHIP) crowd(f, o, kind === FOOT ? .045 : .19);
        }
        r.fresh = false; r.at = turnNo;
    }
    // Those who stand in each other's way: found in a grid of half a tile, and moved apart a little each time.
    const CROWD = 700, GRID = 1024, who = new Array(CROWD), where = new Int32Array(CROWD), wide = new Float32Array(CROWD), chain = new Int16Array(CROWD), cells = new Int16Array(GRID); let many = 0;
    function crowd(f, o, r) { if (many < CROWD) { who[many] = f; where[many] = o; wide[many++] = r; } }
    const cellFor = (a, b, c) => (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & GRID - 1;
    function spread(dt) {
        if (turnNo & 1) { many = 0; return; } dt *= 2;       // every other picture will do
        cells.fill(-1); const g = R / .4, c = min(1, dt * 4) * .5; for (let i = 0; i < many; i++) {
            const f = who[i], o = where[i], a = floor(f[o + X] * g), b = floor(f[o + Y] * g), d = floor(f[o + Z] * g);
            for (let q = 0; q < 27; q++) for (let j = cells[cellFor(a + q % 3 - 1, b + floor(q / 3) % 3 - 1, d + floor(q / 9) - 1)]; j >= 0; j = chain[j]) {
                const e = who[j], p = where[j], x = e[p + X] - f[o + X], y = e[p + Y] - f[o + Y], z = e[p + Z] - f[o + Z], l = hypot(x, y, z) * R, need = wide[i] + wide[j]; if (l >= need || l < 1e-5) continue; const k = (need - l) / l * c, s = wide[i] / need, t = wide[j] / need;
                f[o + X] -= x * k * t * 2; f[o + Y] -= y * k * t * 2; f[o + Z] -= z * k * t * 2; e[p + X] += x * k * s * 2; e[p + Y] += y * k * s * 2; e[p + Z] += z * k * s * 2;
            }
            const h = cellFor(a, b, d); chain[i] = cells[h]; cells[h] = i;
        }
        many = 0;
    }
    // Onto the land, leaning with the slope.
    function lay(f, o, kind, c, near, read) {
        if (read) {
            const x = f[o + X], y = f[o + Y], z = f[o + Z], h = max(ground(x, y, z), 0); f[o + TH] = h; f[o + TF] = f[o + TR] = 0;
            if (kind !== FOOT && near) {
                const d = .11, e = d / R, ax = f[o + HX], ay = f[o + HY], az = f[o + HZ], rx = (ay * z - az * y) * e * .7, ry = (az * x - ax * z) * e * .7, rz = (ax * y - ay * x) * e * .7;
                const a = max(ground(x + ax * e, y + ay * e, z + az * e), 0), b = max(ground(x - ax * e, y - ay * e, z - az * e), 0), p = max(ground(x + rx, y + ry, z + rz), 0), q = max(ground(x - rx, y - ry, z - rz), 0);
                f[o + TF] = clamp((a - b) / (2 * d), -.8, .8); f[o + TR] = clamp((p - q) / (1.4 * d), -.7, .7); f[o + TH] = (h + (a + b + p + q) / 4) / 2;
            }
        }
        f[o + ALT] += (f[o + TH] - f[o + ALT]) * c; f[o + SF] += (f[o + TF] - f[o + SF]) * c; f[o + SR] += (f[o + TR] - f[o + SR]) * c;
    }
    function aim(f, o, foe, lift, dt, rate) {
        let want = 0, up = 0; if (foe) {
            const x = foe.x - f[o + X], y = foe.y - f[o + Y], z = foe.z - f[o + Z], ax = f[o + HX], ay = f[o + HY], az = f[o + HZ], rx = ay * f[o + Z] - az * f[o + Y], ry = az * f[o + X] - ax * f[o + Z], rz = ax * f[o + Y] - ay * f[o + X];
            want = atan2(-(x * rx + y * ry + z * rz), x * ax + y * ay + z * az); up = lift + (foe.up ? .25 : 0);
        }
        let d = want - f[o + TUR]; d -= floor(d / (2 * PI) + .5) * 2 * PI; f[o + TUR] += clamp(d, -rate * dt, rate * dt); f[o + BAR] += clamp(up - f[o + BAR], -dt * .7, dt * .7);
    }
    function set(r, i, x, y, z, hx, hy, hz) {
        const o = i * KEEP, f = r.f, l = hypot(x, y, z); f[o + X] = x / l; f[o + Y] = y / l; f[o + Z] = z / l; f[o + HX] = hx; f[o + HY] = hy; f[o + HZ] = hz; f[o + SPEED] = f[o + BANK] = f[o + RUN] = f[o + TUR] = f[o + BAR] = f[o + ALT] = 0;
        if (r.how.how <= CAR) lay(f, o, r.how.how, 1, true, true);
    }
    // Aircraft: in the air they keep formation or circle, and they leave and come home by the runway.
    function flyUnit(u, r, dt, bx, by, bz, hx, hy, hz, rx, ry, rz, goes, snap) {
        const { how, f } = r, jet = how.how === JET, home = u.home ? homeOf(u) : null; r.air = clamp(r.air + (u.up ? dt / 2.4 : -dt / 2.8), 0, 1); r.circle += ((goes ? 0 : 1) - r.circle) * (1 - exp(-dt * 1.4)); r.phase += dt * (jet ? 2.3 : .5);
        let high = how.alt; if (home && u.up && !u.target && goes && hypot(home.x - bx, home.y - by, home.z - bz) * R < 3.5 && (home.x - bx) * hx + (home.y - by) * hy + (home.z - bz) * hz > 0) high *= .25 + .75 * ease(hypot(home.x - bx, home.y - by, home.z - bz) * R / 3.5);
        high += max(ground(bx, by, bz), 0); r.high = snap ? high : r.high + (high - r.high) * (1 - exp(-dt * 1.1));
        const ways = home && jet && onBase(home, 'runway', 0, runA) && onBase(home, 'runway', 1, runB), spots = LINE[how.how], cs = cos(r.phase / 1.25), sn = sin(r.phase / 1.25), c = ease(r.circle);
        for (let i = 0; i < r.shown; i++) {
            const o = i * KEEP, s = spots[i], q = clamp(r.air * (1 + i * .16) - i * .16, 0, 1); let x = bx, y = by, z = bz, alt = r.high + i * .07, ax = f[o + HX], ay = f[o + HY], az = f[o + HZ];
            // In formation, or round and round where there is nothing to do.
            const a = i * 2.1, ca = cs * cos(a) - sn * sin(a), sa = sn * cos(a) + cs * sin(a), wide = jet ? 1.25 + i * .12 : .5, fr = s[0] * how.gap * (1 - c) + ca * wide * c, fh = s[1] * how.gap * (1 - c) + sa * wide * c;
            x += (rx * fr + hx * fh) / R; y += (ry * fr + hy * fh) / R; z += (rz * fr + hz * fh) / R;
            if (q < 1 && home) {
                onBase(home, 'stand', r.stand + (jet ? 0 : i), stand);
                if (ways) {
                    const t = clamp((q - .06) / .4, 0, 1), t2 = t * t, e = ease((q - .46) / .54), g = ease(q / .06); let gx = runA.x + (runB.x - runA.x) * t2, gy = runA.y + (runB.y - runA.y) * t2, gz = runA.z + (runB.z - runA.z) * t2; const ga = runA.alt;
                    gx = stand.x + (gx - stand.x) * g; gy = stand.y + (gy - stand.y) * g; gz = stand.z + (gz - stand.z) * g; x = gx + (x - gx) * e; y = gy + (y - gy) * e; z = gz + (z - gz) * e; alt = ga + (alt - ga) * ease((q - .4) / .6);
                } else { const e = ease(q); x = stand.x + (x - stand.x) * e; y = stand.y + (y - stand.y) * e; z = stand.z + (z - stand.z) * e; alt = stand.alt + (alt - stand.alt) * ease(q * 1.5 - (jet ? .4 : 0)); }
            }
            // The rules move it in short straight lines; a pilot doesn't.
            if (!snap && q > .5) { const c2 = 1 - exp(-dt * (jet ? 7 : 5)); x = f[o + X] + (x - f[o + X]) * c2; y = f[o + Y] + (y - f[o + Y]) * c2; z = f[o + Z] + (z - f[o + Z]) * c2; }
            let l = hypot(x, y, z); x /= l; y /= l; z /= l;
            const vx = x - f[o + X], vy = y - f[o + Y], vz = z - f[o + Z], v = hypot(vx, vy, vz), speed = dt > 0 ? v * R / dt : 0; f[o + SPEED] += (min(speed, 14) - f[o + SPEED]) * (1 - exp(-dt * 4));
            if (q <= .02 && home) { ax = stand.hx; ay = stand.hy; az = stand.hz; f[o + BANK] = 0; }
            else if (snap) { ax = hx; ay = hy; az = hz; }
            else if (speed > .25) {
                const nx = vx / v, ny = vy / v, nz = vz / v, sx = ay * z - az * y, sy = az * x - ax * z, sz = ax * y - ay * x, c1 = 1 - exp(-dt * (jet ? 7 : 4)); let way = nx * sx + ny * sy + nz * sz; const ahead = nx * ax + ny * ay + nz * az; if (ahead < 0) way = way < 0 ? -1 : 1;
                const bank = clamp(way * (jet ? 3.2 : 1.1), jet ? -1.15 : -.4, jet ? 1.15 : .4) * ease(q * 2 - 1); f[o + BANK] += (bank - f[o + BANK]) * (1 - exp(-dt * 3.4)); if (ahead < -.6) { ax += sx * .2; ay += sy * .2; az += sz * .2; } ax += (nx - ax) * c1; ay += (ny - ay) * c1; az += (nz - az) * c1;
            } else f[o + BANK] *= exp(-dt * 2);
            const climb = dt > 0 && !snap ? clamp((alt - f[o + ALT]) / max(v * R, .02), -.5, .6) : 0; f[o + SF] += ((jet ? climb * .8 : -clamp(f[o + SPEED] * .075, 0, .3) * ease(q * 2)) - f[o + SF]) * (1 - exp(-dt * 4));
            l = ax * x + ay * y + az * z; ax -= x * l; ay -= y * l; az -= z * l; l = hypot(ax, ay, az) || 1; f[o + X] = x; f[o + Y] = y; f[o + Z] = z; f[o + HX] = ax / l; f[o + HY] = ay / l; f[o + HZ] = az / l;
            f[o + ALT] = alt + (jet ? 0 : sin(shared.uTime.value * 1.3 + i * 2) * .012 * q); f[o + SR] = -Math.tan(clamp(f[o + BANK], -1.3, 1.3)); f[o + LIFT] = q; f[o + RUN] = u.up ? 1 : ease(q * 5);
        }
    }

    // ---- Wrecks. Vehicles burn out where they stand, aircraft fall, ships go down.
    const MOST = quality > 1 ? 160 : 70, fallen = []; let nextFallen = 0;
    const schemeFor = (p, line) => FIGS[line]?.how === SHIP ? SCHEMES.navy : line === 'bomber' ? SCHEMES.dark : FIGS[line]?.how === JET ? SCHEMES.grey : line === 'heli' || line === 'special' ? SCHEMES.olive : schemes[p];
    function lose(u, r, i) {
        const s = modelOf(r.line, i); if (!s) return; const o = i * KEEP, f = r.f, w = fallen[nextFallen] ||= { p: new Float64Array(13) }; nextFallen = (nextFallen + 1) % MOST; const kind = r.how.how === SHIP ? 2 : u.up && r.how.how >= HELI ? 1 : r.how.how === FOOT ? 3 : 0;
        for (let j = 0; j <= BAR; j++) w.p[j] = f[o + j]; w.p[11] = f[o + SPEED]; w.p[12] = f[o + SEED]; w.s = s; w.kind = kind; w.age = 0; w.lasts = kind === 3 ? 9 : kind === 2 ? 15 : 26; w.tint = tints[u.p] || tints[0]; w.scheme = schemeFor(u.p, r.line); w.fall = 0; w.down = kind !== 1; w.wet = false; w.high = s.model.high[1]; w.long = s.model.size[2]; w.on = true;
        bursts.push({ x: w.p[X], y: w.p[Y], z: w.p[Z], alt: w.p[ALT], size: s.size, kind, line: r.line, wet: kind === 2, dx: w.p[HX] * w.p[11], dy: w.p[HY] * w.p[11], dz: w.p[HZ] * w.p[11] });
    }
    function wrecks(dt) {
        for (const w of fallen) {
            if (!w?.on) continue; w.age += dt; if (w.age > w.lasts) { w.on = false; continue; } const p = w.p; let x = p[X], y = p[Y], z = p[Z], alt = p[ALT], sf = p[SF], sr = p[SR]; const hx = p[HX], hy = p[HY], hz = p[HZ];
            if (!w.down) {
                // Falling: keeps some of its speed, rolls over, trails smoke.
                w.fall += dt * 1.5; const v = min(p[11], 5) * exp(-w.age * .5), go = v * dt / R; x += hx * go; y += hy * go; z += hz * go; const l = hypot(x, y, z); p[X] = x /= l; p[Y] = y /= l; p[Z] = z /= l; alt = p[ALT] -= w.fall * dt; p[SF] = sf = max(sf - dt * .7, -1.4); p[SR] = sr = clamp(p[SR] + dt * (p[12] > .5 ? 2.6 : -2.2) * (1 + abs(p[SR]) * .4), -4, 4);
                const g = ground(x, y, z); if (alt <= max(g, 0) + .02) { w.down = true; w.wet = g <= 0; w.age = 0; w.lasts = w.wet ? 5 : 22; p[ALT] = max(g, 0) - .01; p[SF] = -.12; p[SR] = .3 * (p[12] - .5); bursts.push({ x, y, z, alt: p[ALT], size: w.s.size, kind: 4, wet: w.wet, line: '', dx: 0, dy: 0, dz: 0 }); }
                source(FIRE, x, y, z, alt, hx * v, hy * v, hz * v, .45, 0, alt - 9);
            } else if (w.kind === 2 || w.wet) {
                // Sinking: heels over, one end first.
                const q = ease(w.age / w.lasts), heel = ease(w.age / w.lasts * 1.8); sr += (p[12] > .5 ? 1 : -1) * heel * 1.15; sf += (p[12] > .3 ? -1 : 1) * q * .32; alt -= q * (w.high * .9 + w.long * .16) + (w.kind !== 2 ? q * .2 : 0);
                if (w.kind === 2 && q < .75) source(FIRE, x, y, z, max(alt, 0) + w.high * .35 * (1 - q), 0, 0, 0, (.5 + w.long * .45) * (1 - q), 0, 0);
            } else {
                const late = ease((w.age - w.lasts + 4) / 4); alt -= late * w.high * 1.1; if (w.kind === 3) { sf = 0; sr = ease(w.age * 3) * 9; }
                else source(w.age < 9 ? FIRE : SMOULDER, x, y, z, alt + w.high * .5, 0, 0, 0, (w.age < 9 ? .55 - w.age * .035 : .5 * (1 - w.age / w.lasts)) * min(1.4, w.s.size / .34), 0, alt);
            }
            drawn(x, y, z, alt); const far = inView(w.s.size + .5); if (!far || w.s.size * pixels / far < 2) continue;
            const rx = hy * z - hz * y, ry = hz * x - hx * z, rz = hx * y - hy * x, k = 1 / hypot(1, sf), k2 = 1 / hypot(1, sf, sr); add(w.s, far, x, y, z, (hx + x * sf) * k, (hy + y * sf) * k, (hz + z * sf) * k, (x - hx * sf - rx * sr) * k2, (y - hy * sf - ry * sr) * k2, (z - hz * sf - rz * sr) * k2, alt, 1, w.tint, w.scheme, p[TUR], w.kind === 0 ? -.05 : 0, 0, 0, w.kind === 3 ? .2 : w.kind === 1 && !w.down ? .7 : 1, 1, p[12]);
        }
    }

    // ---- Buildings
    const MINES = { coal: 'b_mine_coal', iron: 'b_mine_iron' }, shape = b => b.type === 'mine' ? MINES[world.sites?.[b.site]?.res] || 'b_mine_deep' : b.type === 'well' && (world.sites?.[b.site]?.sea || ground(b.x, b.y, b.z) < 0) ? 'b_rig' : 'b_' + b.type;
    function siteOf(b) {
        let q = sites.get(b.id); if (q) return q; const name = shape(b), s = shelf(name) || shelf('b_' + b.type), p = [b.x, b.y, b.z], w = heading(p, b.a || 0), size = BUILDINGS[b.type]?.size || .6;
        q = { id: b.id, name, s, model: s?.model || null, x: b.x, y: b.y, z: b.z, hx: w[0], hy: w[1], hz: w[2], size, alt: 0, sf: 0, sr: 0, tur: 0, bar: .1, seed: abs(b.id * .618 % 1) }; sites.set(b.id, q); seat(q, b.id >= 0); return q;
    }
    // Onto the land: a little proud of it, or its yards and roads would be under the grass. On a levelled site it stands level, elsewhere it leans a little with the slope.
    // A port and a rig keep level with the sea.
    const PROUD = .016, afloat = q => q.name === 'b_rig' || q.name === 'b_port';
    function seat(q, levelled) {
        if (afloat(q)) return; const { x, y, z, hx, hy, hz } = q, mid = ground(x, y, z); if (levelled && terrain.level) { q.alt = max(mid, 0) + PROUD; q.sf = q.sr = 0; return; }
        const e = q.size * .55 / R, rx = (hy * z - hz * y) * e, ry = (hz * x - hx * z) * e, rz = (hx * y - hy * x) * e, a = ground(x + hx * e, y + hy * e, z + hz * e), c = ground(x - hx * e, y - hy * e, z - hz * e), g = ground(x + rx, y + ry, z + rz), h = ground(x - rx, y - ry, z - rz);
        q.alt = max((mid * 2 + a + c + g + h) / 6, 0) + PROUD; q.sf = clamp((a - c) / (2 * e * R), -.12, .12); q.sr = clamp((g - h) / (2 * e * R), -.12, .12);
    }
    // The land is made level under every building, and stays so under a ruin while it lies there. Told anew only when a building comes or goes.
    let padsOld = true, padSum = -1;
    function pads() {
        padsOld = false; if (!terrain.level) return; const list = [], pad = q => { if (!afloat(q)) list.push({ x: q.x, y: q.y, z: q.z, r: q.size / 2 }); };
        for (const b of builds) if (b.hp > 0) pad(siteOf(b)); for (const w of ruins) pad(w.q); terrain.level(list); for (const q of sites.values()) seat(q, true); for (const w of ruins) seat(w.q, true);
    }
    const spotOut = { x: 0, y: 0, z: 0, alt: 0 };
    function onSite(q, p, out) { const x = p[0], z = p[2], { hx, hy, hz } = q, rx = hy * q.z - hz * q.y, ry = hz * q.x - hx * q.z, rz = hx * q.y - hy * q.x; out.x = q.x + (hx * z - rx * x) / R; out.y = q.y + (hy * z - ry * x) / R; out.z = q.z + (hz * z - rz * x) / R; const l = hypot(out.x, out.y, out.z); out.x /= l; out.y /= l; out.z /= l; out.alt = q.alt + p[1] + q.sf * z - q.sr * x; return out; }
    function building(b, dt) {
        const size = BUILDINGS[b.type]?.size || .6; drawn(b.x, b.y, b.z, 0); const near = inView(size * 1.6); if (!near || size * 1.6 * pixels / near < 3) return;
        const q = siteOf(b), s = q.s; if (!s) return; drawn(q.x, q.y, q.z, q.alt); const far = inView(size * 1.6) || near, { x, y, z, hx, hy, hz, sf, sr } = q, rx = hy * z - hz * y, ry = hz * x - hx * z, rz = hx * y - hy * x, k = 1 / hypot(1, sf), k2 = 1 / hypot(1, sf, sr), px = size * 2 * pixels / far, tall = s.model.high[1];
        const hurt = 1 - clamp(b.hp / (b.max || 1), 0, 1), done = clamp(b.done ?? 1, 0, 1), run = done < 1 || b.off ? 0 : clamp(b.works ?? 1, 0, 1), foe = b.target ? things.get(b.target) : null;
        if (foe) { const dx = foe.x - x, dy = foe.y - y, dz = foe.z - z; let d = atan2(-(dx * rx + dy * ry + dz * rz), dx * hx + dy * hy + dz * hz) - q.tur; d -= floor(d / (2 * PI) + .5) * 2 * PI; q.tur += clamp(d, -dt * 1.6, dt * 1.6); q.bar += clamp((b.type === 'battery' ? .9 : .05) - q.bar, -dt, dt); }
        const wx = (hx + x * sf) * k, wy = (hy + y * sf) * k, wz = (hz + z * sf) * k, vx = (x - hx * sf - rx * sr) * k2, vy = (y - hy * sf - ry * sr) * k2, vz = (z - hz * sf - rz * sr) * k2, tint = tints[b.p] || tints[0], scheme = schemes[b.p] ?? SCHEMES.olive;
        add(s, far, x, y, z, wx, wy, wz, vx, vy, vz, q.alt, 1, tint, scheme, q.tur, q.bar, shared.uTime.value * run, run, min(hurt * .85, .92), done < 1 ? max(done, .03) : 1, q.seed);
        target(b.id, 1, ux, uy, uz, tall * .4, size * .8, ox + ux * tall * .4, oy + uy * tall * .4, oz + uz * tall * .4);
        if (done < .985 && px > 14) { const c = shelf('scaffold'); if (c) add(c, far, x, y, z, wx, wy, wz, vx, vy, vz, q.alt, size / .65, tint, scheme, 0, 0, 0, 1, 0, 1, q.seed); if (px > 30 && Math.random() < dt * 1.3) source(DUST, x + (Math.random() - .5) * size / R, y + (Math.random() - .5) * size / R, z + (Math.random() - .5) * size / R, q.alt, 0, 0, 0, 5, 0, q.alt); }
        if (px < 18) return; const { smoke, flare } = s.model.spots, puff = SMOKES[q.name] || 0;
        if (run > .08 && puff && smoke) for (let i = 0; i < smoke.length && i < 4; i++) { const o = onSite(q, smoke[i], spotOut); source(q.name === 'b_nuclear' ? STEAM : CHIMNEY, o.x, o.y, o.z, o.alt, 0, 0, 0, puff * run / sqrt(min(smoke.length, 4)), b.id * 8 + i, q.alt); }
        if (run > .05 && flare) for (let i = 0; i < flare.length && i < 3; i++) { const o = onSite(q, flare[i], spotOut); source(FLARE, o.x, o.y, o.z, o.alt, 0, 0, 0, .6 + run * .5, b.id * 8 + 4 + i, q.alt); }
        // Fires: the more it has suffered, the more of them.
        if (hurt > .28 && done > .3) { const fires = 1 + floor((hurt - .28) * 5); for (let i = 0; i < fires; i++) { const a = (q.seed + i * .382) * 6.283, g = size * (.18 + .42 * ((q.seed * 7 + i * .27) % 1)) / R, ca = cos(a) * g, sa = sin(a) * g; source(FIRE, x + rx * ca + hx * sa, y + ry * ca + hy * sa, z + rz * ca + hz * sa, q.alt + tall * .22, 0, 0, 0, .55 + hurt * .9, 0, q.alt); } }
    }
    const ruins = [];
    // A building that falls: it sinks into its own dust, and rubble is left for a while.
    function ruin(e) { const q = sites.get(e.id); if (!q) return; sites.delete(e.id); if (e.why === 'sold') return; ruins.push({ q, s: shelf('rubble'), age: 0, tint: tints[e.p] || tints[0], scheme: schemes[e.p] ?? 0 }); if (ruins.length > 60) ruins.shift(); padsOld = true; }
    function rubble(dt) {
        for (let i = ruins.length - 1; i >= 0; i--) {
            const r = ruins[i], q = r.q; r.age += dt; if (r.age > 75) { ruins.splice(i, 1); padsOld = true; continue; } drawn(q.x, q.y, q.z, q.alt); const far = inView(q.size * 1.6); if (!far || q.size * 2 * pixels / far < 4) continue;
            const { x, y, z, hx, hy, hz } = q, high = q.model?.high[1] || .3, sink = ease(r.age / 1.6), late = ease((r.age - 68) / 7);
            if (q.s && sink < 1) add(q.s, far, x, y, z, hx, hy, hz, x + hx * sink * .1, y + hy * sink * .1, z + hz * sink * .1, q.alt - sink * high * .95, 1, r.tint, r.scheme, q.tur, q.bar, 0, 0, 1, 1, q.seed);
            if (r.s) add(r.s, far, x, y, z, hx, hy, hz, x, y, z, q.alt - (1 - sink) * .2 - late * .3, q.size / .65, r.tint, r.scheme, 0, 0, 0, 0, .8, 1, q.seed);
            if (r.age < 34) for (let j = 0; j < 3; j++) { const a = (q.seed + j * .37) * 6.283, g = q.size * .4 / R; source(r.age < 12 ? FIRE : SMOULDER, x + (cos(a) * hx + sin(a) * (hy * z - hz * y)) * g, y + (cos(a) * hy + sin(a) * (hz * x - hx * z)) * g, z + (cos(a) * hz + sin(a) * (hx * y - hy * x)) * g, q.alt + .06, 0, 0, 0, .9 * (1 - r.age / 40), 0, q.alt); }
        }
    }

    // ---- The building in hand, before it is placed
    let ghost = null; const FINE = [.75, .86, 1], BAD = [.85, .16, .10];
    function showGhost(g) {
        const at = g?.place, b = at && { id: -1, type: g.type, x: at[0], y: at[1], z: at[2], a: g.a || 0, site: g.site ?? -1, done: 1 }; if (!b || !paint.ghost) { if (ghost) ghost.mesh.visible = false; return; }
        sites.delete(-1); const q = siteOf(b); sites.delete(-1); if (!q.s) return; if (!ghost || ghost.name !== q.name) { if (ghost) { group.remove(ghost.mesh); ghost.mesh.geometry.dispose(); } ghost = { name: q.name, mesh: onPlanet(new THREE.Mesh(copies(q.s.model.levels[min(1, q.s.model.levels.length - 1)], 1), paint.ghost), { cast: false }) }; ghost.mesh.renderOrder = 30; group.add(ghost.mesh); }
        const a = ghost.mesh.geometry.attributes, c = g.ok ? FINE : BAD, fill = (k, ...v) => { a[k].array.set(v); a[k].clearUpdateRanges(); a[k].needsUpdate = true; }; fill('iPlace', q.x, q.y, q.z); fill('iWay', q.hx, q.hy, q.hz); fill('iUp', q.x, q.y, q.z); fill('iAlt', q.alt + .01); fill('iSize', 1); fill('iTint', c[0], c[1], c[2], 6); fill('iPose', 0, .2, 0, 1); fill('iState', 0, 1, .5, 0); ghost.mesh.geometry.instanceCount = 1; ghost.mesh.visible = true;
    }

    function reindex() {
        things.clear(); for (const u of state.units) things.set(u.id, u); for (const b of state.buildings) things.set(b.id, b); units = state.units; count = units.length; builds = state.buildings; countB = builds.length;
        for (const id of recs.keys()) if (!things.has(id)) recs.delete(id); for (const id of sites.keys()) if (!things.has(id)) sites.delete(id);
        let sum = countB; for (const b of builds) if (b.hp > 0) sum = (sum * 31 + b.id) | 0; if (sum !== padSum) { padSum = sum; padsOld = true; }
    }
    const A = [0, 0, 0], B = [0, 0, 0], screen = (x, y, z, out) => { const e = look.camera.matrixWorldInverse.elements, w = -(e[2] * x + e[6] * y + e[10] * z + e[14]); out[0] = (1 + (e[0] * x + e[4] * y + e[8] * z + e[12]) * pw / w) / 2 * look.width; out[1] = (1 - (e[1] * x + e[5] * y + e[9] * z + e[13]) * ph / w) / 2 * look.height; out[2] = w; return w > .01; };

    // Whose ground is this? A force covers the ring round its figures as it lies on the ground, and eight pixels more. The nearest middle wins.
    function crewAt(x, y, least, own) {
        const e = look.camera.matrixWorldInverse.elements; let best = 0, close = 1e9; for (let i = 0; i < crewN; i++) {
            const o = i * 8, id = crewId[i]; if ((things.get(id)?.p === look.me) !== own || !screen(crews[o], crews[o + 1], crews[o + 2], A)) continue; const a = crews[o + 3], b = crews[o + 4], c = crews[o + 5], sx = e[0] * a + e[4] * b + e[8] * c, sy = -(e[1] * a + e[5] * b + e[9] * c), l = hypot(sx, sy), flat = abs(e[2] * a + e[6] * b + e[10] * c), tile = pixels / A[2];
            // Aircraft parked on a base take little room, or the base could not be chosen.
            const long = crews[o + 7] ? clamp(tile * .22, 12, least) : max(crews[o + 6] * tile + 8, least), tall = crews[o + 7] ? long : max(crews[o + 6] * tile * flat + 8, least), dx = x - A[0], dy = y - A[1], d = hypot(dx, dy), up = l > 1e-3 ? (dx * sx + dy * sy) / l : 0, side = l > 1e-3 ? (dx * sy - dy * sx) / l : d;
            if ((up / tall) ** 2 + (side / long) ** 2 < 1 && d < close) { close = d; best = id; }
        }
        return best;
    }
    function show(u, r) {
        const { f, how, line } = r, kind = how.how, hurt = 1 - clamp(u.hp / (u.max || 1), 0, 1), tint = tints[u.p] || tints[0], scheme = schemeFor(u.p, line), air = kind === HELI || kind === JET;
        drawn(r.x, r.y, r.z, 0); const cx = ox, cy = oy, cz = oz, qx = ux, qy = uy, qz = uz; let mx = 0, my = 0, mz = 0, mn = 0, reach = 0;
        for (let i = 0; i < r.shown; i++) {
            const o = i * KEEP; if (air && !u.up && i && f[o + LIFT] <= .02) continue; const s = modelOf(line, i); if (!s) continue;
            const x = f[o + X], y = f[o + Y], z = f[o + Z], hx = f[o + HX], hy = f[o + HY], hz = f[o + HZ], alt = f[o + ALT], sf = f[o + SF], sr = f[o + SR], rx = hy * z - hz * y, ry = hz * x - hx * z, rz = hx * y - hy * x, [wide, high, long] = s.model.size;
            // So near the middle of the group the turn of the ground doesn't matter.
            if (hypot(x - r.x, y - r.y, z - r.z) * R > 4) drawn(x, y, z, alt); else { ox = cx + (x - r.x) * R + qx * alt; oy = cy + (y - r.y) * R + qy * alt; oz = cz + (z - r.z) * R + qz * alt; ux = qx; uy = qy; uz = qz; }
            const size = s.size, far = inView(size); if (!far) continue; const px = size * pixels / far, k = 1 / hypot(1, sf), k2 = 1 / hypot(1, sf, sr), v = f[o + SPEED], back = -long * .45 / R, id = u.id * 16 + i;
            add(s, far, x, y, z, (hx + x * sf) * k, (hy + y * sf) * k, (hz + z * sf) * k, (x - hx * sf - rx * sr) * k2, (y - hy * sf - ry * sr) * k2, (z - hz * sf - rz * sr) * k2, alt, 1, tint, scheme, f[o + TUR], f[o + BAR], f[o + WAY], kind === SHIP || kind === CAR ? 1 : f[o + RUN], min(hurt * .75, .7), 1, f[o + SEED]);
            mx += ox; my += oy; mz += oz; mn++; reach = max(reach, hypot(ox - mx / mn, oy - my / mn, oz - mz / mn) + size * .5);
            target(u.id, 0, hx, hy, hz, long * .42, max(wide * .35, high * .4), ox + ux * high * .4, oy + uy * high * .4, oz + uz * high * .4);
            // What it stirs up.
            if (kind === CAR && v > .12 && px > 9) source(DUST, x + hx * back, y + hy * back, z + hz * back, alt, hx * v * .35, hy * v * .35, hz * v * .35, min(1.6, v) * size / .34, id, alt);
            else if (kind === SHIP && v > .1) source(WAKE, x + hx * back * .9, y + hy * back * .9, z + hz * back * .9, .004, hx, hy, hz, v, id, wide);
            else if (kind === JET && u.up && v > 4.5 && f[o + LIFT] > .95 && line !== 'uav' && line !== 'bomber') source(VAPOUR, x + hx * back, y + hy * back, z + hz * back, alt, hx, hy, hz, clamp((v - 4) / 5, .15, 1), id, 0);
            else if (kind === HELI && px > 20 && f[o + LIFT] > .1 && f[o + LIFT] < .9) source(WASH, x, y, z, max(ground(x, y, z), 0), 0, 0, 0, 1, id, 0);
            if (hurt > .6 && kind !== FOOT && px > 12 && i === 0) source(SMOULDER, x, y, z, alt + high * .6, hx * v * .5, hy * v * .5, hz * v * .5, (hurt - .4) * .8 * min(2.4, size / .34), 0, alt - 5);
        }
        if (mn) crew(u.id, mx / mn, my / mn, mz / mn, qx, qy, qz, reach, air && !u.up ? 1 : 0);
    }
    const shows = u => u.p === look.me || look.me < 0 || seen(state, look.me, u);

    const army = {
        group, sources, bursts, ground, tints, schemes, get state() { return state; },
        see(now) {
            state = now; for (const e of now.events) if (e.kind === 'die') {
                if (e.what === 'building') { ruin(e); continue; } const r = recs.get(e.id); if (!r || r.at < turnNo - 40) continue;
                for (let i = r.shown - 1; i >= 0; i--) if (!(r.how.how >= HELI && r.how.how <= JET && !e.up && i)) lose(e, r, i); recs.delete(e.id);
            }
            if (now.units !== units || now.units.length !== count || now.buildings !== builds || now.buildings.length !== countB) reindex();
        },
        update(view) {
            look = view; state = view.state || state; if (state.units !== units || state.units.length !== count || state.buildings !== builds || state.buildings.length !== countB) reindex();
            turnNo++; if (padsOld) pads(); const dt = clamp(view.dt || 0, 0, .1), p = view.camera.projectionMatrix.elements; m = view.camera.matrixWorldInverse.elements; pw = p[0]; ph = p[5]; pixels = ph * view.height / 2; hitN = crewN = 0; sources.count = 0; for (const b of batches) b.n = 0;
            for (let i = 0; i < count; i++) {
                const u = units[i]; if (u.hp <= 0) continue; drawn(u.x, u.y, u.z, 0); const guess = inView(3.4); if (!guess || !shows(u)) continue;
                const line = lineOf(u), s = modelOf(line, 0); if (!s || s.size * pixels / guess < 2.2) continue; const r = recOf(u, line); moveUnit(u, r, dt, view.k ?? 1, s.size * pixels / guess > 14); show(u, r);
            }
            for (let i = 0; i < countB; i++) if (builds[i].hp > 0) building(builds[i], dt);
            for (const w of fallen) if (w?.on && w.down && w.kind === 0 && w.s.size * pixels / view.dist > 14) crowd(w.p, 0, .15); spread(dt);
            wrecks(dt); rubble(dt); showGhost(view.ghost); weigh(dt);
            for (const b of batches) { b.g.instanceCount = b.n; b.mesh.visible = b.n > 0; if (b.n) for (let i = 0; i < COPIES.length; i++) { const a = b.g.attributes[COPIES[i][0]]; a.clearUpdateRanges(); a.addUpdateRange(0, b.n * COPIES[i][1]); a.needsUpdate = true; } }
        },
        // The unit or building under a point of the screen. First whatever stands right there (small things are easy to hit), then your own force whose ground this is,
        // then a building, then anybody else's force. `finger` makes everything easier to hit.
        pick(x, y, finger = COARSE) {
            if (!look) return 0; const sign = army.sign?.(x, y) || 0; if (sign) return sign; const reach = finger ? 18 : 13, least = finger ? 30 : 22; let unit = 0, site = 0, near = 1, near2 = 1;
            for (let i = 0; i < hitN; i++) {
                const o = i * 8; if (!screen(hits[o], hits[o + 1], hits[o + 2], A) || !screen(hits[o + 3], hits[o + 4], hits[o + 5], B)) continue; const dx = B[0] - A[0], dy = B[1] - A[1], l = dx * dx + dy * dy, t = l > 0 ? clamp(((x - A[0]) * dx + (y - A[1]) * dy) / l, 0, 1) : 0, d = hypot(x - A[0] - dx * t, y - A[1] - dy * t), wide = hits[o + 6] * pixels / A[2];
                if (hits[o + 7] > 0) { const q = d / max(wide * .9, finger ? 14 : 8); if (q < near2) { near2 = q; site = hitId[i]; } } else { const q = d / max(wide * 1.15, reach); if (q < near) { near = q; unit = hitId[i]; } }
            }
            // Right on top of a building, and only beside a force: it is the building that is meant.
            if (unit && !(site && near > .75 && near2 < .5)) return unit; const mine = crewAt(x, y, least, true); return mine || site || crewAt(x, y, least, false);
        },
        // The units drawn inside a box on the screen; `filter` may leave some out.
        inside(x0, y0, x1, y1, filter = null) {
            const ids = [], a = min(x0, x1), b = max(x0, x1), c = min(y0, y1), d = max(y0, y1); if (!look) return ids;
            for (const u of state.units) { if (u.hp <= 0 || filter && !filter(u) || !shows(u)) continue; const v = army.place(u.id); if (!v || (look.eye.x - ox) * ux + (look.eye.y - oy) * uy + (look.eye.z - oz) * uz < 0 || !screen(ox, oy, oz, A)) continue; if (A[0] >= a && A[0] <= b && A[1] >= c && A[1] <= d) ids.push(u.id); }
            return ids;
        },
        place(id) { const w = army.where(id, spotOut); if (!w || !look) return null; drawn(w.x, w.y, w.z, w.alt); return v3.set(ox, oy, oz); },
        // The middle of a unit or building as a place and a height above the sea.
        where(id, out) {
            const o = things.get(id); if (!o) return null; if (o.type) { const q = sites.get(id); out.x = o.x; out.y = o.y; out.z = o.z; out.alt = q ? q.alt : max(ground(o.x, o.y, o.z), 0); return out; }
            const r = recs.get(id), k = look?.k ?? 1; if (r && r.at >= turnNo - 1) { const parked = o.home && !o.up && (r.how.how === JET || r.how.how === HELI); out.x = parked ? r.f[X] : r.x; out.y = parked ? r.f[Y] : r.y; out.z = parked ? r.f[Z] : r.z; out.alt = r.how.how === SHIP ? 0 : r.f[ALT]; return out; }
            const px = o.px ?? o.x, py = o.py ?? o.y, pz = o.pz ?? o.z; out.x = px + (o.x - px) * k; out.y = py + (o.y - py) * k; out.z = pz + (o.z - pz) * k; const l = hypot(out.x, out.y, out.z); out.x /= l; out.y /= l; out.z /= l; const g = max(ground(out.x, out.y, out.z), 0); out.alt = o.up ? FIGS[o.line].alt + g : UNITS[o.line].kind === 'sea' || o.afloat ? 0 : g; return out;
        },
        // The same for any place: out gets x, y, z in the picture, ux, uy, uz the upright there and `faces`, whether that side of the planet is towards us.
        drawn(x, y, z, alt, out) { drawn(x, y, z, alt); out.x = ox; out.y = oy; out.z = oz; out.ux = ux; out.uy = uy; out.uz = uz; const { eye } = look, a = eye.x - ox, b = eye.y - oy, c = eye.z - oz, l = hypot(a, b, c) || 1; out.far = l; out.faces = (a * ux + b * uy + c * uz) / l; return out; },
        // The ring round a group as it stands now: its middle, how wide it is, and how high it reaches.
        hull(id, out) {
            const o = things.get(id); if (!o || !army.where(id, out)) return null; if (o.type) { const q = sites.get(id); out.wide = (BUILDINGS[o.type]?.size || .6) * 1.08; out.high = q?.model?.high[1] || .3; return out; }
            const r = recs.get(id), s = shelf(lineOf(o)); out.wide = .5; out.high = (s?.model.high[1] || .2) + (o.up ? .1 : 0); if (!r || r.at < turnNo - 1) return out; const f = r.f, n = r.shown, half = max(s?.model.size[0] || .1, s?.model.size[2] || .1) * .5; let x = 0, y = 0, z = 0, a = 0;
            for (let i = 0; i < n; i++) { const c = i * KEEP; x += f[c + X]; y += f[c + Y]; z += f[c + Z]; a += f[c + ALT]; } const l = hypot(x, y, z) || 1; x /= l; y /= l; z /= l; let wide = 0; for (let i = 0; i < n; i++) { const c = i * KEEP; wide = max(wide, hypot(f[c + X] - x, f[c + Y] - y, f[c + Z] - z) * R); }
            out.x = x; out.y = y; out.z = z; out.alt = a / n; out.wide = wide + half * 1.15 + .03; return out;
        },
        thing: id => things.get(id) || null, shows: u => !!look && shows(u), drawnNow(id) { const r = recs.get(id); return !!r && r.at >= turnNo - 1; },
        strong(id) { const r = recs.get(id); return r && r.at >= turnNo - 40 ? r.shown : 0; }, figs: line => FIGS[line],
        // Where figure i (any number will do) shoots from, and the way its gun points.
        muzzle(id, i, out) {
            const o = things.get(id); if (!o) return null;
            if (o.type) { const q = sites.get(id), s = q?.s, list = s?.model.spots.muzzle || s?.model.spots.launch; out.wx = q?.hx || 0; out.wy = q?.hy || 0; out.wz = q?.hz || 0; if (!list?.length) { army.where(id, out); out.alt += .12; return out; } return onSite(q, s.model.at(s.model.spots.muzzle ? 'muzzle' : 'launch', i, { turret: q.tur, barrel: q.bar }, []), out); }
            const r = recs.get(id); if (!r || r.at < turnNo - 40 || !r.shown) { army.where(id, out); out.wx = o.hx || 0; out.wy = o.hy || 0; out.wz = o.hz || 0; return out; }
            const j = i % r.shown, s = modelOf(r.line, j), f = r.f, c = j * KEEP, p = s?.model.at('muzzle', floor(i / r.shown), { turret: f[c + TUR], barrel: f[c + BAR] }, []); onFigure(r, j, p ? p[0] : 0, p ? p[1] : s ? s.model.high[1] * .6 : .05, p ? p[2] : s ? s.model.size[2] * .3 : 0, out);
            const a = f[c + TUR], hx = f[c + HX], hy = f[c + HY], hz = f[c + HZ], px = f[c + X], py = f[c + Y], pz = f[c + Z]; out.wx = hx * cos(a) - (hy * pz - hz * py) * sin(a); out.wy = hy * cos(a) - (hz * px - hx * pz) * sin(a); out.wz = hz * cos(a) - (hx * py - hy * px) * sin(a); return out;
        },
        // The middle of figure i, or somewhere on a building.
        body(id, i, out) {
            const o = things.get(id); if (!o) return null; if (o.type) { const q = siteOf(o), a = i * 2.4 + q.seed * 6, d = q.size * (.15 + .4 * ((i * .37) % 1)) / R, rx = q.hy * q.z - q.hz * q.y, ry = q.hz * q.x - q.hx * q.z, rz = q.hx * q.y - q.hy * q.x; out.x = q.x + (q.hx * cos(a) + rx * sin(a)) * d; out.y = q.y + (q.hy * cos(a) + ry * sin(a)) * d; out.z = q.z + (q.hz * cos(a) + rz * sin(a)) * d; out.alt = q.alt + (q.model?.high[1] || .2) * .25; return out; }
            const r = recs.get(id); if (!r || r.at < turnNo - 40 || !r.shown) return army.where(id, out); const j = i % r.shown, s = modelOf(r.line, j); return onFigure(r, j, 0, s ? s.model.high[1] * .45 : .05, 0, out);
        },
        dispose() { for (const b of batches) b.g.dispose(); ghost?.mesh.geometry.dispose(); ghost = null; batches.length = ruins.length = sources.count = bursts.length = 0; group.clear(); shelves.clear(); recs.clear(); sites.clear(); things.clear(); terrain.level?.([]); }
    };
    reindex(); return army;
}
