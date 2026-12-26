// Where every idea of an age stands in the tree, and how the lines between them run. Only numbers: no page and no state, so that it can be tested on its own.
// Ideas stand in columns (what comes first is further left) and in five bands, one for each branch. Lines run in lanes between them and never through a box.
export const BRANCHES = [['might', 'Might'], ['craft', 'Craft'], ['land', 'Land'], ['people', 'People'], ['mind', 'Mind']];
// Which roll of the dice gives the clearest picture of each age (found by trying many; any other works as well).
export const SEEDS = { 1: 240, 2: 2110, 3: 1141, 4: 149, 5: 264, 6: 219, 7: 93, 8: 206 };
export const W = 156, H = 48, DY = 66, GAP = 16, TOP = 8, GUT = 30, GUEST = [140, 28];
const LANE = 6, BAND = Object.fromEntries(BRANCHES.map(([id], i) => [id, i]));

// A small random number maker: the same age always gets the same picture.
const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// How many rows a band needs so that everything fits with some air: 2, or 3 for a very full branch.
export function rowsFor(ages) { return BRANCHES.map(([b]) => Math.max(2, ...ages.map(list => { const mine = list.filter(t => t.branch === b).length, deep = Math.max(1, ...depths(list).values()) + 1; return Math.ceil(mine / (deep + 1) / .72); }))); }
function depths(list) {
    const by = new Map(list.map(t => [t.id, t])), out = new Map(), go = (id, trail) => { if (out.has(id)) return out.get(id); if (trail.has(id)) return 0; trail.add(id); const t = by.get(id), pair = by.get(t.not), needs = [...t.needs, ...(pair ? pair.needs : [])].filter(n => by.has(n) && n !== id && n !== t.not); const d = needs.length ? 1 + Math.max(...needs.map(n => go(n, trail))) : 0; trail.delete(id); out.set(id, d); if (pair) out.set(pair.id, d); return d; };
    for (const t of list) go(t.id, new Set()); return out;
}

// list: [{ id, branch, needs, not }] of one age; rows: rows of each band (rowsFor); → where everything is, in units of the drawing.
export function plan(list, rows = rowsFor([list]), seed = 7) {
    const by = new Map(list.map(t => [t.id, t])), deep = depths(list), first = []; let sum = 0; for (const r of rows) { first.push(sum); sum += r; } const total = sum;
    const bandOf = r => { let b = 0; while (b < rows.length - 1 && r >= first[b + 1]) b++; return b; }, Y = r => TOP + r * DY + DY / 2 + bandOf(Math.floor(r)) * GAP + GAP / 2;

    /* ---------- where the ideas stand ---------- */
    // Two ideas of which only one can be had stand one above the other and move as one.
    const blocks = [], of = new Map(); for (const t of list) { if (of.has(t.id)) continue; const o = by.get(t.not), two = o && o.branch === t.branch && !of.has(o.id), b = { i: blocks.length, ids: two ? [t.id, o.id] : [t.id], band: BAND[t.branch] ?? 0, h: two ? 2 : 1, min: deep.get(t.id), c: 0, r: 0 }; blocks.push(b); for (const id of b.ids) of.set(id, b); }
    const edges = []; for (const t of list) for (const n of new Set(t.needs)) if (by.has(n) && of.get(n) !== of.get(t.id)) edges.push([of.get(n), of.get(t.id), of.get(n).ids.indexOf(n), of.get(t.id).ids.indexOf(t.id)]);
    for (const b of blocks) { b.ins = edges.filter(e => e[1] === b); b.outs = edges.filter(e => e[0] === b); }
    let cols = Math.max(0, ...deep.values()) + 1; for (let b = 0; b < rows.length; b++) { const mine = blocks.filter(x => x.band === b); while (mine.reduce((n, x) => n + x.h, 0) > cols * rows[b] * .8) cols++; }
    const grid = new Map(), key = (c, r) => c * 100 + r, put = b => { for (let k = 0; k < b.h; k++) grid.set(key(b.c, b.r + k), b); }, lift = b => { for (let k = 0; k < b.h; k++) grid.delete(key(b.c, b.r + k)); };
    const fits = (b, c, r) => { if (r < first[b.band] || r + b.h > first[b.band] + rows[b.band] || c < 0) return false; for (let k = 0; k < b.h; k++) { const x = grid.get(key(c, r + k)); if (x && x !== b) return false; } return true; };
    for (const b of [...blocks].sort((x, y) => x.min - y.min || y.h - x.h || y.outs.length - x.outs.length)) { let c = Math.max(b.min, ...b.ins.map(e => e[0].c + 1)), done = false; for (; !done; c++) for (let r = first[b.band]; r < first[b.band] + rows[b.band]; r++) if (fits(b, c, r)) { b.c = c; b.r = r; put(b); done = true; break; } if (c > 40) break; }
    const yOf = (b, k) => { const r = b.r + k; return r + b.band * .25; };
    const price = () => {
        let n = 0; for (const e of edges) { const [a, b, i, j] = e, dx = b.c - a.c, y1 = yOf(a, i), y2 = yOf(b, j); e.x1 = a.c; e.x2 = b.c; e.y1 = y1; e.y2 = y2; const dy = Math.abs(y1 - y2); n += (dx - 1) * 1.7 + dy * .8 + (dy > .01 ? .4 : 0); for (let c = a.c + 1; c < b.c; c++) if (grid.has(key(c, a.r + i))) n += .7; }
        for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) { const a = edges[i], b = edges[j]; if (a[0] === b[0] && a[2] === b[2]) continue; const lo = Math.max(a.x1, b.x1), hi = Math.min(a.x2, b.x2); if (lo >= hi) continue; const at = (e, x) => x <= e.x2 - 1 ? e.y1 : e.y2, d1 = at(a, lo) - at(b, lo), d2 = at(a, hi) - at(b, hi); if (d1 * d2 < 0) n += 2.6; else if (d1 === 0 && d2 === 0 && a.x2 !== b.x2) n += .5; }
        for (const b of blocks) n += (b.c - b.min) * .35 + Math.max(0, b.c - cols + 1) * 6; return n;
    };
    const roll = dice(seed), pick = a => a[Math.floor(roll() * a.length)], least = b => Math.max(b.min, 0, ...b.ins.map(e => e[0].c + 1)), most = b => Math.min(cols - 1, ...b.outs.map(e => e[1].c - 1));
    let now = price(), best = now, keep = blocks.map(b => [b.c, b.r]); const turns = Math.min(5200, blocks.length * 60);
    for (let i = 0; i < turns; i++) {
        const heat = 2.2 * (1 - i / turns) ** 2 + .02, a = pick(blocks), b = roll() < .4 ? pick(blocks) : null, ids = [a, b].filter(Boolean).map(x => [x, x.c, x.r, x.ids]);
        if (b && b !== a && b.band === a.band && a.h === b.h) { lift(a); lift(b); [a.c, b.c] = [b.c, a.c]; [a.r, b.r] = [b.r, a.r]; if (a.c < least(a) || a.c > Math.max(a.min, most(a)) || b.c < least(b) || b.c > Math.max(b.min, most(b))) { [a.c, b.c] = [b.c, a.c]; [a.r, b.r] = [b.r, a.r]; put(a); put(b); continue; } put(a); put(b); }
        else if (a.h === 2 && roll() < .25) a.ids = [a.ids[1], a.ids[0]], a.ins.concat(a.outs).forEach(e => { if (e[0] === a) e[2] = 1 - e[2]; if (e[1] === a) e[3] = 1 - e[3]; });
        else { const lo = least(a), hi = Math.max(lo, most(a)), c = lo + Math.floor(roll() * (hi - lo + 1)), r = first[a.band] + Math.floor(roll() * (rows[a.band] - a.h + 1)); if (!fits(a, c, r)) continue; lift(a); a.c = c; a.r = r; put(a); }
        const next = price(); if (next <= now || roll() < Math.exp((now - next) / heat)) { now = next; if (now < best - 1e-9) { best = now; keep = blocks.map(b => [b.c, b.r, b.ids]); } }
        else { for (const [x] of ids) lift(x); for (const [x, c, r, was] of ids) { x.c = c; x.r = r; if (x.ids !== was) { x.ids = was; x.ins.concat(x.outs).forEach(e => { if (e[0] === x) e[2] = 1 - e[2]; if (e[1] === x) e[3] = 1 - e[3]; }); } } for (const [x] of ids) put(x); }
    }
    grid.clear(); blocks.forEach((b, i) => { [b.c, b.r] = keep[i]; if (keep[i][2]) b.ids = keep[i][2]; put(b); }); const wide = Math.max(...blocks.map(b => b.c), 0) + 1;

    /* ---------- the lines ---------- */
    // Ideas of older ages that are needed here come in from the left as small guests.
    const old = new Map(); for (const t of list) for (const n of t.needs) if (!by.has(n)) { if (!old.has(n)) old.set(n, []); old.get(n).push(t.id); }
    const spot = {}; for (const b of blocks) b.ids.forEach((id, k) => { spot[id] = { x: 0, y: Y(b.r + k), c: b.c, r: b.r + k }; });
    const guests = [], halves = new Set(); for (const [id, kids] of [...old].sort((a, b) => spot[a[1][0]].y - spot[b[1][0]].y)) { const want = kids.reduce((n, k) => n + spot[k].y, 0) / kids.length; let at = 0, far = 1e9; for (let h = 0; h < total * 2; h++) { const y = Y(Math.floor(h / 2)) + (h % 2 ? 1 : -1) * DY / 4; if (!halves.has(h) && Math.abs(y - want) < far) { far = Math.abs(y - want); at = h; } } halves.add(at); guests.push({ id, x: GUT, y: Y(Math.floor(at / 2)) + (at % 2 ? 1 : -1) * DY / 4 }); }
    const forks = blocks.filter(b => b.h === 2).map(b => { const [a, z] = b.ids, both = by.get(a).needs.filter(n => by.get(z).needs.includes(n)); return { a, b: z, both, x: 0, y: (spot[a].y + spot[z].y) / 2 }; });
    // Every need as a line from an idea to a port: the idea itself, or the fork in front of a pair.
    const ends = new Map(), port = (id, c, y) => { if (!ends.has(id)) ends.set(id, { id, c, y, from: [] }); return ends.get(id); }, nets = new Map(), net = (id, c, y) => { if (!nets.has(id)) nets.set(id, { id, c, y, to: new Set(), lane: new Map() }); return nets.get(id); };
    const source = n => by.has(n) ? net(n, spot[n].c, spot[n].y) : net(n, -1, guests.find(g => g.id === n).y);
    for (const f of forks) for (const n of f.both) { const p = port(`fork.${f.a}`, spot[f.a].c, f.y); p.from.push(n); source(n).to.add(p); }
    for (const t of list) { const f = forks.find(f => f.a === t.id || f.b === t.id), p = () => port(t.id, spot[t.id].c, spot[t.id].y); if (f) p().from.push('fork'); for (const n of new Set(t.needs)) if (!f?.both.includes(n) && n !== t.not) { p().from.push(n); source(n).to.add(p()); } }
    // Lanes past the columns in between: straight on where nothing stands, else between two rows.
    const taken = new Map(), beside = (c, y, id) => blocks.some(b => b.c === c - 1 && b.ids.some(i => i !== id && nets.has(i) && Math.abs(spot[i].y - y) < 4)) || [c - 1, c + 1].some(k => (taken.get(k) || []).some(v => v.id !== id && Math.abs(v.y - y) < 4)), free = (c, y) => !(taken.get(c) || []).some(v => Math.abs(v.y - y) < LANE - .5), busy = (c, r) => grid.has(key(c, r));
    const lanes = c => { const out = []; for (let r = 0; r < total; r++) { if (!busy(c, r)) for (const k of [0, 1, -1, 2, -2]) out.push(Y(r) + k * LANE); const next = r + 1 < total ? Y(r + 1) : Y(r) + DY, mid = (Y(r) + next) / 2, room = next - Y(r) - H; if (r + 1 < total && !(busy(c, r) && grid.get(key(c, r)) === grid.get(key(c, r + 1)))) for (let k = -Math.floor((room / 2 - 5) / LANE); k <= (room / 2 - 5) / LANE; k++) out.push(mid + k * LANE); if (r === 0) out.push(Y(0) - H / 2 - 7); } return out; };
    for (const n of [...nets.values()].sort((a, b) => Math.max(...[...b.to].map(p => p.c)) - b.c - (Math.max(...[...a.to].map(p => p.c)) - a.c))) { const far = Math.max(...[...n.to].map(p => p.c)); let y = n.y; for (let c = n.c + 1; c < far; c++) { const ahead = [...n.to].filter(p => p.c > c), aim = ahead.reduce((m, p) => m + p.y, 0) / ahead.length; let top = null, low = 1e9; for (const v of lanes(c)) { if (!free(c, v)) continue; const q = Math.abs(v - y) + Math.abs(v - aim) * .8 + (Math.abs(v - y) < .5 ? -14 : 0) + (beside(c, v, n.id) ? 16 : 0); if (q < low) { low = q; top = v; } } if (top === null) top = y; n.lane.set(c, top); if (!taken.has(c)) taken.set(c, []); taken.get(c).push({ y: top, id: n.id }); y = top; } }
    const enters = (n, c) => c - 1 === n.c ? n.y : n.lane.get(c - 1) ?? n.y;      // the height at which a net comes into the channel before column c
    for (const p of ends.values()) { p.from.sort((a, b) => (a === 'fork' ? forks.find(f => f.a === p.id || f.b === p.id).y : enters(nets.get(a), p.c)) - (b === 'fork' ? forks.find(f => f.a === p.id || f.b === p.id).y : enters(nets.get(b), p.c))); const k = p.from.length, step = Math.min(10, 30 / Math.max(1, k - 1)); p.at = Object.fromEntries(p.from.map((n, i) => [n, p.y + (i - (k - 1) / 2) * step])); }
    // In each channel every net has its own upright, in the order that crosses least. Two lines may never lie on each other: an upright that would do that goes further left, and if that does not help, the port moves a little.
    const track = new Map(), tracks = [], count = { crossings: 0 };
    for (let c = 0; c < wide; c++) for (let turn = 0; turn < 9; turn++) {
        const here = []; for (const n of nets.values()) { if (n.c >= c) continue; const outs = [...n.to].filter(p => p.c === c).map(p => ({ y: p.at[n.id], p })); if (n.lane.has(c)) outs.push({ y: n.lane.get(c), lane: true }); if (!outs.length) continue; const y = enters(n, c), lo = Math.min(y, ...outs.map(o => o.y)), hi = Math.max(y, ...outs.map(o => o.y)); here.push({ n, y, outs, lo, hi, flat: hi - lo < .5 }); }
        const up = here.filter(h => !h.flat), flat = here.filter(h => h.flat), edge = (v, y) => y > v.lo - 1 && y < v.hi + 1 ? Math.abs(y - v.lo) < 2 || Math.abs(y - v.hi) < 2 ? 1.4 : 1 : 0;
        const cross = order => { let k = 0; order.forEach((v, i) => { for (const f of flat) k += edge(v, f.y); order.forEach((h, j) => { if (i === j) return; if (j > i) k += edge(v, h.y); else for (const o of h.outs) k += edge(v, o.y); if (j < i) for (const o of h.outs) if (Math.abs(o.y - v.y) < 4) k += 40; }); }); return k; };
        let order = [...up].sort((a, b) => a.lo - b.lo), least = cross(order); if (up.length <= 6) { const go = (k, a) => { if (k === a.length) { const v = cross(a); if (v < least) { least = v; order = [...a]; } return; } for (let i = k; i < a.length; i++) { [a[k], a[i]] = [a[i], a[k]]; go(k + 1, a); [a[k], a[i]] = [a[i], a[k]]; } }; if (least) go(0, [...up]); } else for (let k = 0, better = true; better && k < 30; k++) { better = false; for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) { const t = [...order]; [t[i], t[j]] = [t[j], t[i]]; const v = cross(t); if (v < least) { least = v; order = t; better = true; } } }
        const clash = order.flatMap((v, i) => order.slice(0, i).flatMap(h => h.outs.filter(o => Math.abs(o.y - v.y) < 4).map(o => [o, h, v])))[0];
        if (clash && turn < 7) { const [o, h, v] = clash, p = o.p; if (!p) { const all = taken.get(c), me = all.find(k => k.id === h.n.id), to = lanes(c).filter(y => Math.abs(y - v.y) > 4 && !all.some(k => k !== me && Math.abs(k.y - y) < LANE - .5)).sort((a, b) => Math.abs(a - o.y) - Math.abs(b - o.y))[0]; if (to === undefined) { turn = 7; continue; } me.y = to; h.n.lane.set(c, to); continue; } const all = Object.values(p.at), dir = h.y < o.y ? -1 : 1, to = [dir * 7, -dir * 7, dir * 5, -dir * 5].map(d => o.y + d).find(y => Math.abs(y - p.y) < 19 && !all.some(k => k !== o.y && Math.abs(k - y) < 5)); if (v.n.id in p.at && turn < 2) { [p.at[h.n.id], p.at[v.n.id]] = [p.at[v.n.id], p.at[h.n.id]]; continue; } if (to) { p.at[h.n.id] = to; continue; } const by = turn % 2 ? -5 : 5; for (const k in p.at) p.at[k] += by; continue; }
        // Uprights that never meet may share a track.
        const lane = new Map(); order.forEach((v, i) => lane.set(v, Math.max(-1, ...order.slice(0, i).filter(h => h.lo < v.hi + 7 && v.lo < h.hi + 7).map(h => lane.get(h))) + 1)); const most = Math.max(0, ...lane.values());
        count.crossings += Math.floor(least % 40); for (const h of order) track.set(`${c} ${h.n.id}`, lane.get(h)); tracks[c] = most; break;
    }
    // A channel is as wide as its uprights need, and the columns follow from that.
    const at = [], open = []; let x = GUT + (old.size ? GUEST[0] : 0); for (let c = 0; c < wide; c++) { const fork = forks.some(f => spot[f.a].c === c) ? 26 : 0, w = Math.max(52, 24 + tracks[c] * 8 + fork); if (c || old.size) { open[c] = x + (w - fork - tracks[c] * 8) / 2; x += w; } at[c] = x; x += W; }
    for (const id in spot) spot[id].x = at[spot[id].c]; for (const f of forks) f.x = spot[f.a].x - 19; for (const p of ends.values()) p.x = p.id.startsWith('fork.') ? at[p.c] - 28 : at[p.c]; for (const n of nets.values()) n.x = n.c < 0 ? GUT + GUEST[0] : at[n.c] + W;
    const lines = []; for (const t of list) for (const n of new Set(t.needs)) {
        if (n === t.not) continue; const f = forks.find(f => (f.a === t.id || f.b === t.id) && f.both.includes(n)), p = ends.get(f ? `fork.${f.a}` : t.id), N = nets.get(n), pts = [[N.x, N.y]]; let y = N.y; const bend = (c, to) => { if (Math.abs(to - y) < .5) return; const x = open[c] + track.get(`${c} ${n}`) * 8; pts.push([x, y], [x, to]); y = to; };
        for (let c = N.c + 1; c < p.c; c++) bend(c, N.lane.get(c)); bend(p.c, p.at[n]); pts.push([p.x, y]); lines.push({ from: n, to: t.id, pts, d: soft(pts), end: f ? null : [p.x, y], fork: f ? f.a : null });
    }
    for (const f of forks) { f.arms = [f.a, f.b].map(id => { const y = ends.get(id)?.at.fork ?? spot[id].y; return { id, d: soft([[f.x, f.y], [f.x, y], [spot[id].x, y]]), end: [spot[id].x, y] }; }); }
    return { spot, lines, forks, guests, cols: wide, width: x + GUT + 26, height: TOP + total * DY + rows.length * GAP + TOP, bands: rows.map((n, i) => ({ id: BRANCHES[i][0], y: TOP + first[i] * DY + i * GAP, h: n * DY + GAP })), ...count };
}
// A line with its corners cut, as on a circuit board.
function soft(pts) { let d = `M${pts[0].map(v => +v.toFixed(1)).join(' ')}`; for (let i = 1; i < pts.length; i++) { const [x, y] = pts[i], next = pts[i + 1], [px, py] = pts[i - 1]; if (!next) { d += `L${+x.toFixed(1)} ${+y.toFixed(1)}`; break; } const a = Math.hypot(x - px, y - py), b = Math.hypot(next[0] - x, next[1] - y), c = Math.min(6, a / 2, b / 2); if (!a || !b) { d += `L${+x.toFixed(1)} ${+y.toFixed(1)}`; continue; } d += `L${+(x - (x - px) / a * c).toFixed(1)} ${+(y - (y - py) / a * c).toFixed(1)}L${+(x + (next[0] - x) / b * c).toFixed(1)} ${+(y + (next[1] - y) / b * c).toFixed(1)}`; } return d; }
export const emptyPlan = rows => ({ spot: {}, lines: [], forks: [], guests: [], cols: 0, width: 460, height: TOP * 2 + rows.reduce((a, b) => a + b, 0) * DY + rows.length * GAP, bands: [], crossings: 0 });
