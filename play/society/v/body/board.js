// The board under the town: twelve places, the paths between them, and what one night does to them. Plain functions without chance: what they say is what will happen.
//   x.v[p]  -3 to 2: marks of trouble below nothing, strength above it      x.k[p] what kind of trouble      x.paths['a b'] 1 open, 0 shut      x.ruin[p] hands it takes to raise it again
import { WANDER } from './words.js';

export const ORDER = ['fields', 'stores', 'market', 'wells', 'houses', 'healers', 'gate', 'watch', 'boats', 'temple', 'school', 'court'];
export const DOM = { fields: 'economy', stores: 'economy', market: 'economy', wells: 'people', houses: 'people', healers: 'people', gate: 'military', watch: 'military', boats: 'military', temple: 'belief', school: 'belief', court: 'belief' };
export const HELPER = { hunger: 'stores', sick: 'healers', fear: 'watch', anger: 'court', doubt: 'temple', broken: 'market' };
export const START = ['fields stores', 'court stores', 'boats stores', 'boats market', 'court market', 'healers market', 'healers houses', 'houses wells', 'court wells', 'court temple', 'school temple', 'school watch', 'gate watch', 'gate houses', 'fields temple'];
const WHERE = { fields: [-4.5, -4.5], stores: [-4, -1], market: [-1.5, 4.5], wells: [4, 0], houses: [7, 7], healers: [1, 8], gate: [15, 4], watch: [13, 2], court: [0, 0], temple: [2.5, -6.5], school: [6.5, -6.5], boats: [-7, 2.5] };
const LOW = ['boats', 'fields', 'stores', 'market', 'healers', 'court'], EDGE = ['boats', 'fields', 'gate', 'watch', 'stores'], SLEEP = ['wells', 'houses', 'market', 'healers', 'school', 'court', 'gate', 'temple', 'stores', 'watch', 'boats', 'fields'];
export const ENTRY = { lowriver: 'fields', strangers: 'gate', fever: 'boats', thief: 'stores', raiders: 'boats', strike: 'court', fire: 'houses', highriver: 'boats' };
export const TIMES = { lowriver: 3, strangers: 2, fever: 3, thief: 2, raiders: 2, strike: 3, fire: 3, highriver: 3 };

export const key = (a, b) => a < b ? `${a} ${b}` : `${b} ${a}`;
export const far = (a, b) => Math.hypot(WHERE[a][0] - WHERE[b][0], WHERE[a][1] - WHERE[b][1]);
export const alive = (x, p) => !x.ruin[p];
export const joined = (x, p) => { const out = []; for (const k in x.paths) { const [a, b] = k.split(' '), o = a === p ? b : b === p ? a : null; if (o && alive(x, o)) out.push({ to: o, open: x.paths[k] === 1, k }); } return alive(x, p) ? out.sort((a, b) => ORDER.indexOf(a.to) - ORDER.indexOf(b.to)) : []; };
export const near = (x, p) => joined(x, p).filter(o => o.open).map(o => o.to);
export function reach(x, from, max = 99) { const seen = new Map([[from, 0]]), q = [from]; while (q.length) { const p = q.shift(), n = seen.get(p); if (n >= max) continue; for (const o of near(x, p)) if (!seen.has(o)) { seen.set(o, n + 1); q.push(o); } } return seen; }
// Who can help with the trouble at p, and why not: ok, busy (in trouble itself), away (no path of two steps), self
export function helper(x, p, k = x.k[p]) { const h = HELPER[k]; if (!h) return null; if (h === p) return { h, is: 'self' }; if (!alive(x, h)) return { h, is: 'gone' }; if (x.v[h] < 0) return { h, is: 'busy' }; return { h, is: reach(x, p, 1).has(h) ? 'ok' : 'away' }; }
export const cap = () => 2;

// Where the crisis goes next, as things are now. The page draws it, and it moves at once when a path is shut.
export function goes(x, w = x.w) {
    if (!w || !w.left) return []; const been = w.been, at = w.at; if (!at) { const e = ENTRY[w.id]; return [alive(x, e) ? e : ORDER.filter(p => alive(x, p)).sort((a, b) => far(e, a) - far(e, b))[0]]; }
    const fresh = p => alive(x, p) && !been.includes(p), best = (list, f) => list.length ? [list.map((p, i) => [f(p), i, p]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0][2]] : [], on = near(x, at).filter(fresh);
    switch (w.id) {
        case 'lowriver': return best(on, p => x.v[p]); case 'strangers': return best(on, p => -x.v[p]); case 'fever': return best(on, p => SLEEP.indexOf(p)); case 'fire': return best(on, p => far(at, p));
        case 'thief': return best(ORDER.filter(fresh), p => -near(x, p).length); case 'raiders': return best(EDGE.filter(fresh), p => x.v[p]); case 'strike': return best([...reach(x, at).keys()].filter(fresh), p => x.v[p]);
        case 'highriver': return [...new Set(been.flatMap(p => near(x, p)))].filter(p => fresh(p) && LOW.includes(p));
    } return [];
}
export const power = (w, era) => [[2, 1], [3, 2], [3, 2]][era][w.been.length ? 1 : 0];

// One night. strikes: whether the crisis moves tonight. → { v, k, ev, hits }
export function night(x, { era = 0, strikes = false } = {}) {
    const v = { ...x.v }, k = { ...x.k }, hits = {}, ev = [], law = l => x.laws.includes(l), hit = (p, kind, n, e) => { if (!alive(x, p)) return; (hits[p] ||= { n: 0, k: kind, e }).n += n; e.at = p; e.k = kind; e.n = n; e.held = x.v[p] >= n; ev.push(e); };
    if (strikes && x.w) { const to = goes(x); if (!to.length) ev.push({ t: 'off', from: x.w.at }); else for (const p of to) hit(p, WANDER[x.w.id].kind, power(x.w, era), { t: 'walk', from: x.w.at }); }
    for (const p of ORDER) if (alive(x, p) && x.v[p] <= -3) { let to = near(x, p); if (law('narrow')) to = to.sort((a, b) => x.v[a] - x.v[b]).slice(0, 1); for (const o of to) hit(o, x.k[p], 1, { t: 'spill', from: p }); if (to.length) v[p] = -2; }
    const ways = ['stores', 'wells'].filter(w => alive(x, w)).map(w => [w, reach(x, w)]); for (const p of ORDER) { const miss = alive(x, p) && ways.find(([, R]) => !R.has(p)); if (miss) hit(p, miss[0] === 'stores' ? 'hunger' : 'sick', 1, { t: 'cut', what: miss[0] }); }
    if (alive(x, 'gate') && alive(x, 'market') && joined(x, 'gate').some(o => !o.open)) hit('market', 'anger', 1, { t: 'gate' });
    const sick = ORDER.filter(p => alive(x, p) && x.v[p] < 0), worst = law('vigil') ? sick.slice().sort((a, b) => x.v[a] - x.v[b])[0] : null;
    for (const p of sick) if (!x.touched.includes(p) && !x.deep.includes(p) && p !== worst && x.v[p] > -3) { v[p]--; ev.push({ t: 'grow', at: p }); }
    for (const p in hits) { if (x.v[p] >= 0 && v[p] - hits[p].n < 0) k[p] = hits[p].k; v[p] = Math.max(-3, v[p] - hits[p].n); }
    // One place grows stronger by itself: the one with the most neighbours, if all of them are well. With an open town two, on a day of rest all that are well.
    const top = cap(x), tired = p => p === 'temple' && law('vigil'), can = ORDER.filter(p => alive(x, p) && x.v[p] >= 0 && !hits[p] && x.v[p] < top && !tired(p) && !law('all')), rest = law('rest') && x.r % 3 === 0, N = p => near(x, p);
    for (const p of rest ? can : can.filter(p => N(p).length > 1 && N(p).every(o => x.v[o] >= 0)).sort((a, b) => x.v[a] - x.v[b] || N(b).length - N(a).length || ORDER.indexOf(a) - ORDER.indexOf(b)).slice(0, law('open') ? 2 : 1)) { v[p] = Math.min(top, v[p] + 1); ev.push({ t: 'well', at: p }); }
    if (law('vigil') && alive(x, 'temple') && v.temple > 0) v.temple = 0; for (const p of ORDER) if (v[p] >= 0) delete k[p];
    return { v, k, ev, hits };
}
