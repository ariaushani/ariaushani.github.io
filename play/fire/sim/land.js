// The ground a town stands on: made from the game's seed and the place chosen, the same every time, so it never has to be saved.
//
// land(town) → { n, y: Float32Array((n + 1)²) heights at the corners, kind: Uint8Array(n²) of KIND, tree: Uint8Array(n²) 0 none 1 leaf 2 pine 3 palm 4 dry, spots: [{ kind, x, z }] }
// Cells go from 0 to n - 1; x to the east, z to the south. A building of [w, d] at x, z covers cells x … x + w - 1, z … z + d - 1.
import { cloud, hash, noise } from './rng.js';
export const N = 72, MID = 36;
export const KIND = { grass: 0, dry: 1, sand: 2, rock: 3, water: 4, deep: 5, shore: 6, snow: 7, dust: 8, crater: 9 };
const CLIMATE = { // how much grows, how many trees, which trees
    cold: { green: .8, trees: .42, kind: [2, 2, 2, 1] }, mild: { green: 1, trees: .36, kind: [1, 1, 1, 2] }, dry: { green: .35, trees: .12, kind: [4, 4, 1] }, hot: { green: .55, trees: .2, kind: [3, 4, 1] }, wet: { green: 1, trees: .5, kind: [1, 3, 1] }, desert: { green: .16, trees: .07, kind: [3, 3, 4] }
};
// What every start must have within reach, so that nobody can be dealt a hopeless place: [spot, how many, distance from the fire, ground it wants].
const EARTH = [['berries', 1, 7, 10, 'soft'], ['woods', 1, 8, 11, 'soft'], ['stones', 1, 9, 13, 'any'], ['fishing', 1, 6, 20, 'bank'], ['berries', 2, 12, 24, 'soft'], ['woods', 3, 13, 28, 'soft'], ['herd', 2, 14, 26, 'soft'], ['stones', 1, 18, 28, 'any'], ['fishing', 1, 14, 34, 'bank'], ['clay', 1, 9, 24, 'bank'], ['copper', 1, 15, 30, 'any'], ['iron', 1, 15, 32, 'any'], ['coal', 1, 15, 33, 'any'], ['oilseep', 1, 15, 33, 'any']];
const FAR = [['icefield', 2, 8, 20, 'any'], ['orefield', 3, 9, 24, 'any'], ['heliumfield', 1, 12, 26, 'any'], ['lavatube', 1, 9, 22, 'any']];
const made = new Map();

export function land(town) {
    const key = `${town.seed}|${town.body}|${JSON.stringify(town.site)}`; if (made.has(key)) return made.get(key);
    const { seed, body, site } = town, n = N, y = new Float32Array((n + 1) ** 2), kind = new Uint8Array(n * n), tree = new Uint8Array(n * n), spots = [], C = CLIMATE[site.climate] || CLIMATE.mild, wild = body !== 'earth', bend = hash(seed, 7) * 6.28, side = hash(seed, 8) < .5 ? -1 : 1, off = 8.5 + hash(seed, 9) * 3;
    // The river passes near the fire and never through it; a coast takes the far side.
    const river = (x, z) => { const u = x - MID, v = z - MID; return Math.abs(u * side + off + Math.sin(v * .14 + bend) * 2.6 + Math.sin(v * .31 + bend * 2) * .9); }, coast = (x, z) => (z - MID) * .92 + (x - MID) * .3 * side + Math.sin(x * .17 + bend) * 2.2 + 23.5, rough = site.land === 'mountains' ? 1.5 : site.land === 'hills' ? 1 : .55;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const far = Math.hypot(i - MID, j - MID), flat = Math.min(1, Math.max(0, (far - 11) / 14)); let h = Math.max(0, cloud(i * .055, j * .055, seed) - .44) * 9 * rough * flat + cloud(i * .16, j * .16, seed + 5, 2) * .35;
        if (wild) { h = cloud(i * .07, j * .07, seed) * 1.6 * (.4 + flat) * rough; for (let c = 0; c < 14; c++) { const a = hash(seed, c, 1) * n, b = hash(seed, c, 2) * n, r = 2 + hash(seed, c, 3) * 5, d = Math.hypot(i - a, j - b) / r; if (Math.hypot(a - MID, b - MID) > r + 9 && d < 1.35) h += d < 1 ? (d * d - 1) * r * .22 + .12 * r : (1.35 - d) * r * .34; } }
        else { if (site.river !== false) { const r = river(i, j), k = Math.min(1, Math.max(0, (r - 1.5) / 2.6)); h = h * k - (1 - k) * .75; } if (site.coast) { const c = coast(i, j), k = Math.min(1, Math.max(0, c / 5)); h = h * k - (1 - k) * 1.5; } }
        y[j * (n + 1) + i] = h;
    }
    const at = (i, j) => y[j * (n + 1) + i], mean = (i, j) => (at(i, j) + at(i + 1, j) + at(i, j + 1) + at(i + 1, j + 1)) / 4, steep = (i, j) => { const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); return Math.max(a, b, c, d) - Math.min(a, b, c, d); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const h = mean(i, j), s = steep(i, j), q = j * n + i; let k = KIND.grass;
        if (wild) k = s > .85 ? KIND.rock : h < -.4 ? KIND.crater : KIND.dust;
        else if (h < -.62) k = site.coast && coast(i, j) < 1 ? KIND.deep : KIND.water; else if (h < -.24) k = KIND.water; else if (h < .02) k = KIND.shore; else if (s > .8) k = KIND.rock; else if (noise(i * .13, j * .13, seed + 40) > C.green * .9 + .12) k = site.climate === 'desert' ? KIND.sand : KIND.dry;
        kind[q] = k;
        if (!wild && k <= KIND.dry && Math.hypot(i - MID, j - MID) > 6.5) { const w = cloud(i * .1, j * .1, seed + 60, 2), r = hash(i, j, seed + 61); if (w + (r - .5) * .22 > 1 - C.trees) tree[q] = C.kind[Math.floor(hash(i, j, seed + 62) * C.kind.length)]; }
    }
    const K = (i, j) => i < 0 || j < 0 || i >= n || j >= n ? KIND.deep : kind[j * n + i], wet = k => k === KIND.water || k === KIND.deep, taken = [];
    // Look round and round from the wished distance outwards until the ground suits.
    const suits = (want, x, z) => { let dry = 0, water = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const k = K(x + i, z + j); if (wet(k)) water++; else dry++; } if (want === 'bank') { if (water) return false; let near = false; for (let j = -1; j < 3; j++) for (let i = -1; i < 3; i++) if (wet(K(x + i, z + j))) near = true; return near; } return !water; };
    let no = 0; for (const [what, many, from, to, want] of wild ? FAR : EARTH) for (let m = 0; m < many; m++) {
        no++; let best = null; for (let t = 0; t < 420 && !best; t++) { const a = hash(seed, no, t) * 6.2832, r = from + (to - from) * (t < 260 ? hash(seed, no, t + 1000) : hash(seed, no, t + 1000) * 1.4), x = Math.round(MID + Math.cos(a) * r), z = Math.round(MID + Math.sin(a) * r); if (x < 3 || z < 3 || x > n - 6 || z > n - 6 || taken.some(p => Math.hypot(p.x - x, p.z - z) < (t < 260 ? 5 : 3))) continue; if (suits(t > 380 && want === 'bank' && site.river === false && !site.coast ? 'any' : want, x, z)) best = { kind: what, x, z }; }
        if (best) { spots.push(best); taken.push(best); }
    }
    for (const p of spots) { const woods = p.kind === 'woods'; for (let j = -3; j < 5; j++) for (let i = -3; i < 5; i++) { const x = p.x + i, z = p.z + j, q = z * n + x, d = Math.hypot(i - .5, j - .5); if (x < 0 || z < 0 || x >= n || z >= n) continue; if (woods && d < 3.6 && d > .9 && kind[q] <= KIND.dry && hash(x, z, seed + 70) < .8) tree[q] ||= C.kind[Math.floor(hash(x, z, seed + 62) * C.kind.length)]; else if (!woods && d < 1.9) tree[q] = 0; } }
    const out = { n, y, kind, tree, spots, steep, mean, river: site.river !== false, coast: !!site.coast }; made.set(key, out); if (made.size > 8) made.delete(made.keys().next().value); return out;
}
// Height of the ground at any point.
export function height(L, x, z) { const n = L.n, i = Math.min(n - 1, Math.max(0, Math.floor(x))), j = Math.min(n - 1, Math.max(0, Math.floor(z))), f = Math.min(1, Math.max(0, x - i)), g = Math.min(1, Math.max(0, z - j)), w = n + 1, a = L.y[j * w + i], b = L.y[j * w + i + 1], c = L.y[(j + 1) * w + i], d = L.y[(j + 1) * w + i + 1]; return (a * (1 - f) + b * f) * (1 - g) + (c * (1 - f) + d * f) * g; }
