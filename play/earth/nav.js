// Finds the way over the globe: A* over the cells of the world, then the corners are cut wherever the ground really allows it.
//
// route(world, kind, from, to, may, opts) -> [[x, y, z], ...] without the start, or null.
//   kind: 'land', 'sea', or 'both' for land forces that may take ship (on such a way a place has a 4th number: 1 if the leg to it goes by sea, 0 by land).
//   may(region) -> bool: whose land may be entered (city index). It says nothing about the sea. opts.shut(region) -> bool: a canal on that land is closed to these ships.
//   opts.most: cells it may open (90,000). opts.exact: null if the very place can't be reached; otherwise the way to the nearest that can be, with `short` set on the array.
// The answer depends only on what is asked, never on the clock or on what was asked before.
import { GROUND } from './data.js';
import { R, cellAt, cross, dot, heading, unit } from './globe.js';
import { BRIDGE, CANAL, LAND, SEA } from './world.js';

const { asin, sqrt, min, floor, PI } = Math, SLOW = Object.values(GROUND).map(g => g.slow), BOARD = 6, EAGER = { land: 1.12, sea: 1.28, both: 1.15 }, OVER = .19;   // BOARD: what taking ship or landing costs, in tiles. OVER: half the width of a bridge
const xyz = p => Array.isArray(p) ? p : [p.x, p.y, p.z], len = (a, b) => { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2], c = sqrt(x * x + y * y + z * z) / 2; return 2 * R * asin(c > 1 ? 1 : c); };

// What is worked out once for a world: patches (one country's region that hangs together), and room to search in. Cells count twice, on land and (+ cells) afloat.
const kept = new WeakMap();
function tools(world) {
    let t = kept.get(world); if (t) return t;
    const { nav } = world, cells = nav.flag.length, patch = new Int32Array(cells), todo = new Int32Array(cells), of = [-1], beside = [null]; let n = 0;
    for (let s = 0; s < cells; s++) {
        if (patch[s] || !(nav.flag[s] & LAND)) continue; let a = 0, b = 0; todo[b++] = s; patch[s] = ++n; of.push(nav.region[s] - 1); beside.push(new Set());
        while (a < b) { const c = todo[a++]; for (let k = 0; k < 8; k++) if (nav.byLand[c] & 1 << k) { const o = nav.next[c * 8 + k]; if (!patch[o] && nav.region[o] === nav.region[s]) { patch[o] = n; todo[b++] = o; } } }
    }
    for (let c = 0; c < cells; c++) if (patch[c]) for (let k = 0; k < 8; k++) if (nav.byLand[c] & 1 << k) { const o = patch[nav.next[c * 8 + k]]; if (o !== patch[c]) { beside[patch[c]].add(o); beside[o].add(patch[c]); } }
    const size = {}; for (const p of nav.pool) if (p) size[p] = (size[p] || 0) + 1;
    // Where people can board and land: the waters each patch touches, and the patches round each water.
    const waters = of.map(() => new Set()), shores = new Map(); for (let c = 0; c < cells; c++) if ((nav.flag[c] & 3) === 3 && patch[c] && nav.pool[c]) { waters[patch[c]].add(nav.pool[c]); let l = shores.get(nav.pool[c]); if (!l) shores.set(nav.pool[c], l = new Set()); l.add(patch[c]); }
    // The length of every step, once: a tenth of a thousandth of a tile is plenty.
    const step = (at, by) => { const out = new Float32Array(cells * 8); for (let c = 0; c < cells; c++) for (let k = 0; k < 8; k++) if (by[c] & 1 << k) { const a = c * 3, b = nav.next[c * 8 + k] * 3, x = at[a] - at[b], y = at[a + 1] - at[b + 1], z = at[a + 2] - at[b + 2]; out[c * 8 + k] = sqrt(x * x + y * y + z * z) * R; } return out; };
    const cold = Float32Array.from(nav.ice, v => 1 + v / 25);
    const spans = world.bridges.map(b => { const mid = unit([b.a[0] + b.b[0], b.a[1] + b.b[1], b.a[2] + b.b[2]]), side = unit(cross(b.a, b.b)); return { mid, side, half: dot(mid, b.a) }; });
    kept.set(world, t = { cells, patch, of, beside: beside.map(s => s && [...s]), waters: waters.map(s => [...s]), shores, size, spans, cold, landStep: step(nav.land, nav.byLand), seaStep: step(nav.sea, nav.bySea),
        g: new Float32Array(cells * 2), from: new Int32Array(cells * 2), mark: new Uint32Array(cells * 2), run: 0, keys: new Float32Array(cells * 4), ids: new Int32Array(cells * 4), todo });
    return t;
}
const onBridge = (t, p) => { for (const s of t.spans) if (dot(p, s.mid) > s.half && Math.abs(dot(p, s.side)) * R < OVER) return true; return false; };

// ---- Ground under a straight line
// Is every spot of the shortest way from a to b good? What it costs, or -1. Out of sight of any shore whole cells are passed at once.
function line(world, t, land, a, b, may) {
    const { nav, n } = world, all = len(a, b); if (all < 1e-3) return 0;
    const w = all / R, s = Math.sin(w), other = land ? SEA : LAND; let at = 0, cost = 0, cell = -1;
    for (let d = 0; d < all;) {
        const q = d / all, u = Math.sin((1 - q) * w) / s, v = Math.sin(q * w) / s, p = [a[0] * u + b[0] * v, a[1] * u + b[1] * v, a[2] * u + b[2] * v], c = cellAt(n, p[0], p[1], p[2]), f = nav.flag[c], plain = !(f & other) && f & (land ? LAND : SEA);
        if (!plain && d > 0) { if (land ? !(world.dry(p) || f & BRIDGE && onBridge(t, p)) : !world.wet(p)) return -1; }
        if (land && may && c !== cell) { const r = world.regionNear(p); if (r >= 0 && !may(r)) return -1; }
        cell = c; const go = min(all - d, plain ? .7 : .14); cost += go * (land ? SLOW[nav.ground[c]] : t.cold[c]); d += go; if (++at > 4000) return -1;
    }
    return cost;
}
export const clear = (world, kind, a, b, may) => line(world, tools(world), kind !== 'sea', xyz(a), xyz(b), may) >= 0;
// Corners that lead from a to b round what is in the way of a short step, or none. First with one, then feeling the way over a net of spots a seventh of a tile apart.
function round(world, t, land, a, b) {
    const all = len(a, b), on = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), side = unit(cross(unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]), on)), at = (x, y) => unit([0, 1, 2].map(k => a[k] + (on[k] * x + side[k] * y) / R)), free = (p, q) => line(world, t, land, p, q, null) >= 0;
    for (const off of [.12, .25, .4, .6, .85, 1.15]) for (const along of [.5, .75, .25]) for (const s of [1, -1]) { const m = at(along * all, s * off); if (free(a, m) && free(m, b)) return [m]; }
    const STEP = .14, OUT = 9, w = min(60, Math.round(all / STEP)) + 1 + OUT * 2, h = 25, back = new Int32Array(w * h).fill(-2), start = 12 * w + OUT, goal = 12 * w + w - 1 - OUT, todo = [start], spot = c => c === start ? a : c === goal ? b : at((c % w - OUT) * STEP, (floor(c / w) - 12) * STEP); back[start] = -1;
    const good = c => { if (c === goal) return true; const p = spot(c); return land ? world.dry(p) || nearBridge(world, t, p) : world.wet(p); };
    for (let q = 0; q < todo.length && back[goal] === -2; q++) { const c = todo[q], x = c % w, y = (c - x) / w; for (const [dx, dy] of NET) { const u = x + dx, v = y + dy, o = v * w + u; if (u < 0 || v < 0 || u >= w || v >= h || back[o] !== -2) continue; if (!good(o)) { back[o] = -3; continue; } back[o] = c; todo.push(o); } }
    if (back[goal] < 0) return []; const way = []; for (let c = goal; c >= 0; c = back[c]) way.push(spot(c)); way.reverse();
    const out = []; for (let i = 0; i < way.length - 1;) { let j = way.length - 1; while (j > i + 1 && !free(way[i], way[j])) j--; if (j < way.length - 1) out.push(way[j]); i = j; } return out;
}
const NET = [[1, 0], [0, 1], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const nearBridge = (world, t, p) => (world.nav.flag[cellAt(world.n, p[0], p[1], p[2])] & BRIDGE) > 0 && onBridge(t, p);

// ---- The search
function cellFor(world, t, bit, p, ok, by) {       // the cell to start or end in: the one it lies in, or the nearest with a place for it
    const { nav, n } = world, at = bit === LAND ? nav.land : nav.sea, c0 = cellAt(n, p[0], p[1], p[2]); let best = -1, gap = 1e9;
    if (nav.flag[c0] & bit && ok(c0)) { const o = c0 * 3, m = [at[o], at[o + 1], at[o + 2]]; if (by || line(world, t, bit === LAND, p, m, null) >= 0) return c0; }
    const seen = new Set([c0]); let ring = [c0];
    for (let r = 0; r < 60 && ring.length; r++) {
        for (const c of ring) if (nav.flag[c] & bit && ok(c)) { const o = c * 3, d = len(p, [at[o], at[o + 1], at[o + 2]]); if (d < gap) { gap = d; best = c; } }
        if (best >= 0 && gap < r * 1.9) break; const more = []; for (const c of ring) for (let k = 0; k < 8; k++) { const o = nav.next[c * 8 + k]; if (o >= 0 && !seen.has(o)) { seen.add(o); more.push(o); } } ring = more;
    }
    return best;
}

export function route(world, kind, from, to, may = null, opts = {}) {
    const t = tools(world), { nav } = world, N = t.cells, a = xyz(from), b = xyz(to), most = opts.most || 90000, land = kind !== 'sea', both = kind === 'both', shut = opts.shut;
    const memo = new Int8Array(world.cities.length), let1 = r => r < 0 ? false : !may || (memo[r] || (memo[r] = may(r) ? 1 : -1)) > 0;
    let short = false, onSea = !land || both && !world.dry(a), goalSea = !land;
    if (land && !onSea && world.dry(b) && let1(world.regionNear(b)) && len(a, b) < 40 && line(world, t, true, a, b, let1) >= 0 && line(world, t, true, a, b, let1) < len(a, b) * 1.12) return [both ? [...b, 0] : [...b]];
    if (!land && world.wet(b)) { const c = line(world, t, false, a, b); if (c >= 0 && c < len(a, b) * 1.03) return [[...b]]; }

    // Which patches of land can be reached at all: asked of the countries first, so that a way that does not exist costs next to nothing.
    const start = cellFor(world, t, onSea ? SEA : LAND, a, () => true); if (start < 0) return null; let open = null;
    if (land) {
        open = new Uint8Array(t.of.length); const go = [], sailed = new Set(), visit = o => { if (!open[o] && let1(t.of[o])) { open[o] = 1; go.push(o); } }, sail = w => { if (!both || sailed.has(w)) return; sailed.add(w); for (const o of t.shores.get(w) || []) visit(o); };
        if (onSea) sail(nav.pool[start]); else { open[t.patch[start]] = 1; go.push(t.patch[start]); }
        while (go.length) { const p = go.pop(); for (const o of t.beside[p]) visit(o); for (const w of t.waters[p]) sail(w); }
    }
    const pool = land ? 0 : nav.pool[start];
    const ok = land ? c => open[t.patch[c]] === 1 : c => nav.pool[c] === pool;
    const c0 = cellAt(world.n, b[0], b[1], b[2]); let goal = -1; const there = both ? world.dry(b) || !world.wet(b) : land; goalSea = !there;
    if (nav.flag[c0] & (goalSea ? SEA : LAND) && (goalSea && both || ok(c0))) goal = c0; else { goal = cellFor(world, t, goalSea ? SEA : LAND, b, goalSea && both ? () => true : ok, true); short = true; }
    if (goal < 0) return null; if (!goalSea && land && short === false && !world.dry(b)) short = true;
    if (short) { const o = goal * 3, at = goalSea ? nav.sea : nav.land, m = [at[o], at[o + 1], at[o + 2]]; if (len(m, b) < 3.2 && (land ? world.dry(b) && let1(world.regionNear(b)) : world.wet(b)) && line(world, t, land, m, b, land ? let1 : null) >= 0) short = false; }
    if (short && opts.exact) return null;

    const { g, from: back, mark, keys, ids } = t; if (++t.run >= 4e9) { mark.fill(0); t.run = 1; }
    const run = t.run, go = goal * 3, at = goalSea ? nav.sea : nav.land, gx = at[go], gy = at[go + 1], gz = at[go + 2], w = EAGER[kind] || 1.12, aim = goal + (goalSea ? N : 0), first = start + (onSea ? N : 0);
    let size = 0, done = 0, near = first, nearest = 1e9;
    const guess = (o, spots) => { const x = spots[o] - gx, y = spots[o + 1] - gy, z = spots[o + 2] - gz, c = sqrt(x * x + y * y + z * z) / 2; return 2 * R * asin(c > 1 ? 1 : c); };
    const push = (id, key) => { let i = size++; while (i) { const p = i - 1 >> 1; if (keys[p] <= key) break; keys[i] = keys[p]; ids[i] = ids[p]; i = p; } keys[i] = key; ids[i] = id; };
    const pop = () => { const top = ids[0], key = keys[--size], id = ids[size]; let i = 0; for (;;) { let k = i * 2 + 1; if (k >= size) break; if (k + 1 < size && keys[k + 1] < keys[k]) k++; if (keys[k] >= key) break; keys[i] = keys[k]; ids[i] = ids[k]; i = k; } keys[i] = key; ids[i] = id; return top; };
    const ease = (id, cost, prev, h) => { if (size >= keys.length) return; if (mark[id] === run && g[id] <= cost) return; mark[id] = run; g[id] = cost; back[id] = prev; push(id, cost + h * w); };
    ease(first, 0, -1, 0); const settled = t.settled || (t.settled = new Uint32Array(N * 2)); if (run === 1) settled.fill(0);
    while (size) {
        const id = pop(); if (settled[id] === run) continue; settled[id] = run; if (id === aim) { near = id; break; }
        const sea = id >= N, c = sea ? id - N : id, cost = g[id], spots = sea ? nav.sea : nav.land, h = guess(c * 3, spots); if ((!both || sea === goalSea) && h < nearest) { nearest = h; near = id; } if (++done > most) break;
        const by = sea ? nav.bySea[c] : nav.byLand[c], step = sea ? t.seaStep : t.landStep, plus = sea ? N : 0, slow = (sea ? t.cold[c] : SLOW[nav.ground[c]]) / 2;
        for (let k = 0; k < 8; k++) {
            if (!(by & 1 << k)) continue; const o = nav.next[c * 8 + k], q = o + plus; if (settled[q] === run) continue;
            if (sea) { if (shut && nav.flag[o] & CANAL) { const r = world.regionNear([nav.sea[o * 3], nav.sea[o * 3 + 1], nav.sea[o * 3 + 2]]); if (r >= 0 && shut(r)) continue; } } else if (!let1(nav.region[o] - 1)) continue;
            ease(q, cost + step[c * 8 + k] * (slow + (sea ? t.cold[o] : SLOW[nav.ground[o]]) / 2), id, guess(o * 3, spots));
        }
        if (both && (nav.flag[c] & 3) === 3 && settled[sea ? c : c + N] !== run && (!sea || let1(nav.region[c] - 1))) { const o = c * 3, other = sea ? nav.land : nav.sea, x = other[o] - spots[o], y = other[o + 1] - spots[o + 1], z = other[o + 2] - spots[o + 2]; ease(sea ? c : c + N, cost + BOARD + sqrt(x * x + y * y + z * z) * R, id, guess(o, other)); }
    }
    t.opened = done; if (near !== aim) { if (opts.exact) return null; short = true; }

    // ---- From cells to a line, leg by leg, then straightened
    const chain = []; for (let id = near; id >= 0; id = back[id]) chain.push(id); chain.reverse();
    const out = []; let here = a, i = 0;
    while (i < chain.length) {
        const sea = chain[i] >= N, spots = sea ? nav.sea : nav.land, pts = [here]; let j = i;
        for (; j < chain.length && chain[j] >= N === sea; j++) { const o = (chain[j] - (sea ? N : 0)) * 3; pts.push([spots[o], spots[o + 1], spots[o + 2]]); }
        if (j === chain.length && !short) pts.push(b);
        const flat = tight(world, t, !sea, pts, sea ? null : let1, i === 0); for (let k = 1; k < flat.length; k++) out.push(both ? [...flat[k], sea ? 1 : 0] : flat[k]);
        here = flat[flat.length - 1]; i = j;
    }
    if (!out.length) return null; if (short) out.short = true; return out;
}
// Pulls a string along the corners: from each, on to the furthest that can be seen from it and is no dearer that way.
function tight(world, t, land, pts, may) {
    const n = pts.length; if (n < 3) return n === 2 ? mend(world, t, land, pts) : pts;
    const sum = new Float64Array(n), { nav } = world; for (let i = 1; i < n; i++) { const c = cellAt(world.n, ...pts[i]), d = cellAt(world.n, ...pts[i - 1]); sum[i] = sum[i - 1] + len(pts[i - 1], pts[i]) * (land ? SLOW[nav.ground[c]] + SLOW[nav.ground[d]] : t.cold[c] + t.cold[d]) / 2; }
    const out = [pts[0]]; let i = 0;
    while (i < n - 1) {
        let good = i + 1, step = 1, bad = n;                     // reach out twice as far each time, then feel for the edge
        const see = j => { const c = line(world, t, land, pts[i], pts[j], may); return c >= 0 && c <= (sum[j] - sum[i]) * 1.03 + .05; };
        while (good + step < n && good + step < bad) { if (see(good + step)) { good += step; step *= 2; } else bad = good + step; }
        for (let k = 0; k < 7 && bad - good > 1; k++) { const m = min(bad, n) + good >> 1; if (m <= good) break; if (see(m)) good = m; else bad = m; }
        if (good < n - 1 && good + 1 < n && see(n - 1)) good = n - 1;
        out.push(pts[good]); i = good;
    }
    return mend(world, t, land, out);
}
// Where a step still crosses a corner of the wrong ground, go round it.
function mend(world, t, land, pts) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (len(a, b) < 8 && line(world, t, land, a, b, null) < 0) out.push(...round(world, t, land, a, b)); out.push(b); }
    return out;
}
export const wayLength = (from, path) => { let d = 0, a = xyz(from); for (const p of path) { d += len(a, p); a = p; } return d; };
// How much work the last search was: cells opened. For tests, and for sharing work out over steps.
export const work = world => tools(world).opened || 0;

// ---- The nearest good spot. `may(region)` narrows the land down.
export function nearestDry(world, p, may = null) {
    p = xyz(p); const fine = q => { if (!world.dry(q)) return false; const r = world.regionNear(q); return r >= 0 && (!may || may(r)); }; if (fine(p)) return [...p];
    for (let r = .1; r < 3; r += r < .6 ? .1 : .25) for (let k = 0, n = 12 + floor(r * 8); k < n; k++) { const q = off(p, k / n * 2 * PI, r); if (fine(q)) { const deep = off(p, k / n * 2 * PI, r + .12); return fine(deep) ? deep : q; } }
    const c = cellFor(world, tools(world), LAND, p, c => !may || may(world.nav.region[c] - 1), true); return c < 0 ? null : [...world.nav.land.subarray(c * 3, c * 3 + 3)];
}
// The nearest water that ships can leave: any sea or lake of more than a few cells.
export function nearestSea(world, p, least = 12) {
    p = xyz(p); const t = tools(world), { nav, n } = world, big = c => t.size[nav.pool[c]] >= least;
    const fine = q => { if (!world.wet(q)) return false; const c = cellAt(n, q[0], q[1], q[2]); if (!(nav.flag[c] & SEA) || !big(c)) return false; return !(nav.flag[c] & LAND) || line(world, t, false, q, [nav.sea[c * 3], nav.sea[c * 3 + 1], nav.sea[c * 3 + 2]]) >= 0; };
    if (fine(p)) return [...p];
    for (let r = .1; r < 3; r += r < .6 ? .1 : .25) for (let k = 0, m = 12 + floor(r * 8); k < m; k++) { const q = off(p, k / m * 2 * PI, r); if (fine(q)) { const deep = off(p, k / m * 2 * PI, r + .25); return fine(deep) ? deep : q; } }
    const c = cellFor(world, t, SEA, p, big, true); return c < 0 ? null : [...nav.sea.subarray(c * 3, c * 3 + 3)];
}
const off = (p, a, r) => { const w = heading(p, a), c = Math.cos(r / R), s = Math.sin(r / R); return unit([p[0] * c + w[0] * s, p[1] * c + w[1] * s, p[2] * c + w[2] * s]); };
