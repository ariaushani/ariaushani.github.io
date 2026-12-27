// The valley: a river, green banks, sand beyond. And the plan of the town on it, the same in every game: each part of society has its own quarter, and the people across the river have the same town as in a mirror.
//
//   valley() → what ground.js and ways.js of the older game call a land      forest(ground) → [{ x, z, y, name, v, low, luck, size, turn, far }]
//   planOf(side, era)   side 0 ours, 1 theirs → { hub, slots, wall, gate, spots, posts, sites }
import { KIND, N } from '../../fire/sim/land.js';
import { cloud, hash, noise } from '../../fire/sim/rng.js';

export const HUB = [38, 36], RIVER = 28;                    // our fire; where the middle of the river is. Their fire is as far from it as ours
const flip = x => RIVER * 2 - x;
export const middle = z => RIVER + Math.sin((z - 36) * .13 + .7) * (.45 + Math.min(2.2, Math.max(0, Math.abs(z - 36) - 14) * .16));

let made = null; export function valley() {
    if (made) return made; const n = N, y = new Float32Array((n + 1) ** 2), kind = new Uint8Array(n * n), tree = new Uint8Array(n * n), seed = 5;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const r = Math.abs(i - middle(j)), out = Math.max(0, Math.min(1, (r - 25) / 12)), k = Math.min(1, Math.max(0, (r - .5) / 3)), up = Math.min(1, Math.max(0, (r + (noise(i * .2, j * .2, 9) - .5) * 1.6 - 7.4) / 1.6)), h = .07 + up * .27 + cloud(i * .16, j * .16, seed + 5, 2) * (.04 + up * .14) + Math.max(0, cloud(i * .07, j * .07, seed) - .40) * 9 * out; y[j * (n + 1) + i] = h * k - (1 - k) * .95; }
    const at = (i, j) => y[j * (n + 1) + i], mean = (i, j) => (at(i, j) + at(i + 1, j) + at(i, j + 1) + at(i + 1, j + 1)) / 4, steep = (i, j) => { const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); return Math.max(a, b, c, d) - Math.min(a, b, c, d); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const h = mean(i, j), r = Math.abs(i + .5 - middle(j + .5)), dry = (r - 13) / 10 + (noise(i * .16, j * .16, seed + 40) - .5) * 1.5; kind[j * n + i] = h < -.62 ? KIND.water : h < -.24 ? KIND.water : h < .02 ? KIND.shore : steep(i, j) > .8 ? KIND.rock : dry > .62 ? KIND.sand : dry > .30 ? KIND.dry : KIND.grass; }
    return made = { n, y, kind, tree, spots: [], steep, mean, river: true, coast: false };
}
// Low ground by the river, which a flood takes, and higher ground behind it, which stays dry.
export const wet = (x, z) => { const L = valley(), i = Math.floor(x), j = Math.floor(z); return i >= 0 && j >= 0 && i < N && j < N && L.kind[j * N + i] === KIND.water; };

// Palms where their feet are wet, acacias and thorn further out, reeds in the shallows. `luck` says which go first when wood is cut.
export function forest(ground) {
    const L = valley(), out = [], back = i => i < 0 ? -1 - i : i >= N ? 2 * N - 1 - i : i; for (let j = -18; j < N + 18; j++) for (let i = -18; i < N + 18; i++) {
        const far = i < 0 || j < 0 || i >= N || j >= N, k = L.kind[back(j) * N + back(i)], r = hash(i, j, 81), x = i + .16 + hash(i, j, 82) * .68, z = j + .16 + hash(i, j, 83) * .68, d = Math.abs((i < 0 ? back(i) : i) + .5 - middle(j)), add = (name, low, size, v = Math.floor(hash(i, j, 88) * 3)) => out.push({ x, z, y: ground.y(x, z), name, v, low, far, size, turn: hash(i, j, 84) * 6.28, luck: hash(i, j, 85), gone: 0, k: 1 }); if (far && ground.y(x, z) < .03) continue;
        const h = ground.y(x, z); if (k === KIND.water || k === KIND.shore) { if (!far && h < 0 && h > -.42 && r < (Math.abs(j - 36) > 13 ? .5 : .2)) add('reeds', 1, .8 + r); continue; }
        const grove = cloud(i * .13, j * .13, 62, 2); if (k === KIND.grass && grove + (r - .5) * .3 > (d < 9 ? .60 : .65)) add(d < 10 || hash(i, j, 87) < .4 ? 'palmtree' : hash(i, j, 87) < .72 ? 'acacia' : 'tamarisk', 0, .85 + hash(i, j, 89) * .45); else if (k === KIND.dry && r < .07) add(hash(i, j, 87) < .5 ? 'acacia' : 'tamarisk', 0, .75 + hash(i, j, 89) * .4); else if (k === KIND.sand && r < .012) add('deadtree', 0, .8); else if (k === KIND.rock && r < .16 || r > .988) add('rock', 1, .6 + hash(i, j, 92) * .6); else if (k <= KIND.dry && r > .90) add(k === KIND.grass ? 'tallgrass' : 'thornbush', 1, .75 + hash(i, j, 92) * .5);
    } return out;
}

/* ---------- the plan ---------- */

// [part of society, x, z, w, d, what stands there as a village, a town, a city, from which state on (0 to 100), turn]: x and z count from the fire, x towards the desert, z down the river.
const S = [
    ['economy', -6, -6, 3, 3, 'field', 'field', 'field', 12], ['economy', -6, 8, 3, 3, 'field', 'field', 'field', 28], ['economy', -6, -9, 3, 3, 'field', 'field', 'field', 44], ['economy', -3, 10, 3, 3, '', 'field', 'field', 36], ['economy', -6, -12, 3, 3, '', 'field', 'field', 60], ['economy', -6, 11, 3, 3, 'field', 'field', 'field', 70],
    ['economy', -5, -2, 2, 2, 'pit', 'granary', 'granary', 8], ['economy', -6, 5, 2, 2, 'pit', 'store', 'store', 34], ['economy', -8, 1, 2, 3, 'landing', 'dock', 'dock', 22, 3], ['economy', -3, 3, 3, 3, 'rack', 'market', 'market', 18], ['economy', -3, 7, 2, 2, '', 'kiln', 'kiln', 48], ['economy', -8, -4, 2, 3, '', '', 'dock', 62, 3],
    ['belief', 1, -8, 3, 3, 'circle', 'temple', 'temple', 10], ['belief', -2, -13, 4, 4, 'mound', 'mastaba', 'steps', 38], ['belief', 5, -8, 3, 3, '', 'school', 'school', 28], ['belief', -1, -5, 1, 1, 'shrine', 'shrine', 'shrine', 22],
    ['military', 8, -1, 3, 3, 'spears', 'barracks', 'barracks', 14], ['military', 12, 1, 2, 2, 'lookout', 'watch', 'watch', 30], ['military', 9, -5, 2, 2, '', '', 'watch', 62],
    ['people', 0, 7, 2, 2, 'healer', 'healer', 'healer', 30], ['people', 3, -1, 2, 2, 'well', 'well', 'bath', 14],
    ['people', 3, 3, 2, 2, 'house', 'house', 'house', 1], ['people', 6, 3, 4, 2, 'long', 'yard', 'yard', 4], ['people', 3, 6, 2, 2, 'house', 'house', 'house', 2], ['people', 6, 6, 2, 2, 'house', 'house', 'house', 3], ['people', 3, -4, 4, 2, '', 'yard', 'yard', 5], ['people', 9, 6, 2, 2, 'house', 'house', 'house', 6], ['people', 3, 9, 2, 2, 'house', 'house', 'house', 7],
    ['people', 6, 9, 4, 2, '', 'yard', 'yard', 8], ['people', 12, 5, 2, 2, '', 'house', 'house', 9], ['people', 11, 9, 2, 2, '', 'house', 'house', 10], ['people', 2, 12, 2, 2, '', 'house', 'house', 11], ['people', 5, 12, 2, 2, '', 'house', 'house', 12], ['people', 8, 12, 2, 2, '', 'house', 'house', 13],
    ['people', 11, 12, 2, 2, '', '', 'house', 14], ['people', -1, 14, 2, 2, '', '', 'house', 15], ['people', 12, -2, 2, 2, '', '', 'house', 16], ['people', 4, -12, 2, 2, '', '', 'house', 17], ['people', 7, -11, 2, 2, '', '', 'house', 18], ['people', 2, 15, 2, 2, '', '', 'house', 19], ['people', 5, 15, 2, 2, '', '', 'house', 20], ['people', 8, 15, 2, 2, '', '', 'house', 21]
];
// Where the wall runs, round the village and later round the town: from the river to the river.
const WALLS = [[[-9, -12.6], [-2.6, -14.8], [3.6, -13], [8.5, -8.6], [11.5, -3], [14.5, .5], [14.8, 5], [12.2, 9.4], [6, 12.6], [0, 15], [-8.6, 15.4]], [[-9, -14.2], [-3, -14.8], [3.5, -14.4], [9, -12.4], [12, -7.8], [14.6, -3.4], [15.4, 1], [15.4, 7], [14.6, 13], [11.8, 16.6], [5, 18.2], [-2, 17.4], [-9.4, 15.2]]], GATE = [15, 4];
const SPOTS = { fields: [-4.5, -4.5, .6], stores: [-4, -1, 1.2], market: [-1.5, 4.5, 1], wells: [4, 0, 1.2], houses: [7, 7, 1.7], healers: [1, 8, 1.6], gate: [15, 4, 2.4], watch: [13, 2, 3.1], court: [0, 0, 1.6], temple: [2.5, -6.5, 2.6], school: [6.5, -6.5, 1.8], boats: [-7, 2.5, 1.4], economy: [-2.6, 2.6, 1.2], military: [10.6, 1.4, 2.4], people: [6, 6, 1.8], belief: [2.5, -6.5, 2.6], fire: [0, 0, 1.2] };
// What stays for good finds its place here, the first that is free (the ruins: the last); a statue somebody wished for has its own; and the law stones stand round the fire.
const SITES = [[2.8, 1.6], [-2.9, 1.9], [2.7, -2.9], [-2.6, -3.4], [.4, 5.9], [5.3, 2.2], [.3, -9.4], [8.4, 8.4], [5.2, -5.2], [-2.4, 6.4], [1.4, 10.8], [11.6, 4.2], [-1.2, -7], [10, -6.8], [3.2, -9.2], [8.2, 5.4], [-2.6, 14.4]], HERO = [-4.6, 2.8];
const STONES = [[0, 2.55], [-1, 2.55], [1, 2.55], [-2, 2.55], [2, 2.55], [2.75, 1.6], [-2.9, 1.7], [2.8, -2.3]];

// Another game may bring a plan of its own: { slots, walls: [village, town], gate, spots, sites, hero, stones, clear: [x, z, x, z] where no tree stands }, in the same words as above. Set before the stage is made.
let OWN = null; export const usePlan = p => { OWN = p; };
export function planOf(side, era) {
    const slots0 = OWN?.slots || S, walls = OWN?.walls || WALLS, gate = OWN?.gate || GATE, spots0 = OWN?.spots || SPOTS;
    const m = side ? (x, w = 0) => flip(HUB[0] + x) - w : x => HUB[0] + x, hub = [m(0), HUB[1]], slots = slots0.map(([dom, x, z, w, d, a, b, c, need, turn], id) => { const X = m(x, w), Z = HUB[1] + z, dx = hub[0] - X - w / 2, dz = hub[1] - Z - d / 2, wide = w !== d; return { id, dom, need, kinds: [a, b, c], w, d, x: X + w / 2, z: Z + d / 2, turn: turn !== undefined ? side ? 4 - turn : turn : wide ? 0 : dx > 0 && dz > 0 ? dx > dz ? 1 : 0 : dx > 0 ? 1 : dz > 0 ? 0 : hash(x, z, 5) < .5 ? 1 : 0, seed: hash(id, 7, side), v: Math.floor(hash(id, 3, side) * 3) }; });
    const spot = o => ({ x: m(o[0]), z: HUB[1] + o[1], h: o[2] || 0 }), spots = {}; for (const k in spots0) spots[k] = spot(spots0[k]); if (era === 0 && !OWN) { spots.school = spot([-.5, -4.5, 1]); spots.temple = spots.belief = spot([2.5, -6.5, 1.2]); }
    return { side, era, hub, slots, spots, gate: [m(gate[0]), HUB[1] + gate[1]], wall: ring(walls[era ? 1 : 0].map(([x, z]) => [m(x), HUB[1] + z]), [m(OWN ? gate[0] : era ? 15.4 : 14.8), HUB[1] + gate[1]]), sites: (OWN?.sites || SITES).map(spot), hero: spot(OWN?.hero || HERO), stones: (OWN?.stones || STONES).map(spot), clear: OWN?.clear && [m(OWN.clear[0]), HUB[1] + OWN.clear[1], m(OWN.clear[2]), HUB[1] + OWN.clear[3]] };
}
// A soft line through the points, cut into pieces one square long, with a gate where the road goes through. what: 0 wall, 1 tower, 2 gate, -1 nothing, -2 beside the gate
function ring(P, gate) {
    const pts = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < 12; k++) { const t = k / 12, q = (e, f, g, h) => .5 * (2 * f + (g - e) * t + (2 * e - 5 * f + 4 * g - h) * t * t + (3 * f - e - 3 * g + h) * t * t * t); pts.push([q(a[0], b[0], c[0], d[0]), q(a[1], b[1], c[1], d[1])]); } } pts.push(P[P.length - 1]);
    const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const n = Math.round(len[len.length - 1]), step = len[len.length - 1] / n, out = []; let k = 0;
    for (let i = 0; i < n; i++) { const at = (i + .5) * step; while (len[k + 1] < at) k++; const f = (at - len[k]) / (len[k + 1] - len[k]), x = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, z = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f; out.push({ x, z, a: Math.atan2(pts[k + 1][1] - pts[k][1], -(pts[k + 1][0] - pts[k][0])), size: step, what: wet(x, z) ? -1 : 0 }); }
    let g = 0, least = 1e9; out.forEach((o, i) => { const d = Math.hypot(o.x - gate[0], o.z - gate[1]); if (d < least) { least = d; g = i; } }); out[g].what = 2; out[g].a = Math.round(out[g].a / Math.PI * 2) * Math.PI / 2; for (const i of [g - 1, g + 1]) if (out[i]) out[i].what = -2;
    for (let i = 0, run = 9; i < n; i++, run++) { const o = out[i]; if (o.what === 0 && (run > 8 && out[i + 1]?.what === 0 || out[i + 1]?.what === -1 || out[i - 1]?.what === -1)) { o.what = 1; run = 0; } else if (o.what === 2) run = 3; } return Object.assign(out, { gate: g });
}
