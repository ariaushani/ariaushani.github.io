// What grows and lies on the land: trees, berries, ore, crystal, ruins, and the small things between them. 16 cubes to a tile.
// Hundreds stand on screen at once, so shapes are made of big plain faces and big patches of one colour, which become few triangles.
// Everything is laid out once and drawn two ways: plain blocks for the distance, and `fine`, with its corners taken off, for close by.
import { hash } from './util.js';
import { C, Grid } from './voxel.js';

const SINK = 3;                                // roots and rock go on this far under the ground, so nothing floats where the land steps down

// ---------- Drawing ----------
// A canvas wide enough for anything here. Points are given from the middle, with y 0 at the ground.
const WIDE = 49, MID = 24;
class Plot {
    constructor(h, fine) { this.g = new Grid(WIDE, h + SINK, WIDE); this.fine = fine; }
    get(x, y, z) { return this.g.get(x + MID, y + SINK, z + MID); }
    set(x, y, z, c) { this.g.set(x + MID, y + SINK, z + MID, c); return this; }
    box(x0, y0, z0, x1, y1, z1, c) { this.g.box(x0 + MID, y0 + SINK, z0 + MID, x1 + MID, y1 + SINK, z1 + MID, c); return this; }
    // Recolour what is already there.
    tint(x0, y0, z0, x1, y1, z1, c) { this.g.fill(x0 + MID, y0 + SINK, z0 + MID, x1 + MID, y1 + SINK, z1 + MID, c, (x, y, z) => this.g.get(x, y, z) > 0); return this; }
    rod(axis, a, b, u, v, r, c) { this.g.rod(axis, a + MID, b + MID, axis === 'x' ? u + SINK : u + MID, axis === 'x' ? v + MID : v + SINK, r, c); return this; }
    // A block by the middle of its foot and its size.
    block(x, y, z, w, h, d, c) { const a = Math.round(x - w / 2), b = Math.round(z - d / 2); return this.box(a, y, b, a + w - 1, y + h - 1, b + d - 1, c); }
    // A block with its upright corners taken off.
    slab(x, y, z, w, h, d, c, cut) { return this.block(x, y, z, w - cut * 2, h, d, c).block(x, y, z, w, h, d - cut * 2, c); }
    // A clump of leaves or a boulder: upright corners taken off by `cut`, the rim of its top by `rim`.
    lump(x, y, z, w, h, d, c, cut = 3, rim = 2) {
        if (!this.fine) return this.block(x, y, z, w - 1, h - 1, d - 1, c);
        const a = Math.round(x - w / 2) + MID, b = Math.round(z - d / 2) + MID, e = y + SINK;
        this.g.fill(a, e, b, a + w - 1, e + h - 1, b + d - 1, c, (i, j, k) => {
            const u = Math.min(i - a, a + w - 1 - i), v = e + h - 1 - j, s = Math.min(k - b, b + d - 1 - k);
            return !(u < cut && s < cut) && !(v < rim && (u < rim || s < rim));
        });
        return this;
    }
    model() {
        // Only as big as what is in it.
        const { g } = this, lo = [g.w, g.h, g.d], hi = [0, 0, 0];
        for (let y = 0; y < g.h; y++) for (let z = 0; z < g.d; z++) for (let x = 0; x < g.w; x++) if (g.get(x, y, z)) [x, y, z].forEach((v, a) => { lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v); });
        const out = new Grid(hi[0] - lo[0] + 1, hi[1] - lo[1] + 1, hi[2] - lo[2] + 1);
        for (let y = 0; y < out.h; y++) for (let z = 0; z < out.d; z++) for (let x = 0; x < out.w; x++) out.set(x, y, z, g.get(x + lo[0], y + lo[1], z + lo[2]));
        return { per: 16, parts: [{ name: 'body', grid: out, pivot: [MID + .5 - lo[0], SINK - lo[1], MID + .5 - lo[2]], at: [0, 0, 0] }], height: (hi[1] + 1 - SINK) / 16 };
    }
}

// ---------- Trees ----------
// `cut` is how far the axe has got: 0 not begun, 1 a notch, 2 nearly through and stripped of its low branches, 3 a stump.
// A trunk `w` thick with roots running into the ground; `roots` are boxes [x0, z0, x1, z1, height].
function trunk(p, w, top, cut, bark, roots) {
    const a = -(w >> 1), b = a + w - 1;
    p.box(a, -SINK, a, b, cut > 2 ? 4 : top, b, bark);
    for (const [x0, z0, x1, z1, y] of p.fine ? roots : roots.slice(0, 1)) p.box(x0, -SINK, z0, x1, y, z1, bark);
    if (cut > 2) {
        // A stump: pale wood with a ring in it, and the splinter where it tore.
        p.box(a, 4, a, b, 4, b, 'plank').box(a, 5, a, a, 6, a + 1, bark);
        if (w > 4) p.box(a + 1, 4, a + 1, b - 1, 4, b - 1, 'wood1').box(0, 4, 0, 0, 4, 0, 'plank');
    } else if (cut) {
        const deep = b - (cut > 1 ? w - 2 : w >> 1);
        p.box(a, 3, deep + 1, b, 5, b, 'empty').tint(a, 2, deep, b, 6, b, 'plank').tint(a, 3, deep, b, 5, deep, 'plank');
        // Chips on the ground.
        p.box(-3, 0, b + 4, -2, 0, b + 4, 'plank').set(2, 0, b + 5, 'plank');
        if (cut > 1) p.box(4, 0, b + 2, 4, 0, b + 3, 'plank').set(-5, 0, b + 2, 'plank');
    }
}
// A pine between two heights: `n` skirts of needles with shoulders set back between them, each a little off the last so no two sides match.
const LEAN = [[0, 0], [1, 0], [0, -1], [-1, 1], [0, 1], [1, 0]];
function pine(p, y0, top, wide, n, tones, cut, ox = 0, oz = 0) {
    if (!p.fine && n > 4) n--;
    const tall = (top - y0) / (n + .5);
    for (let i = Math.min(cut, n - 2); i < n; i++) {
        const k = i / (n - .35), w = Math.round((wide - 4) * (1 - k) + 4) | 1, y = Math.round(y0 + i * tall), end = Math.round(y0 + (i + 1) * tall), c = tones[Math.floor(i / n * tones.length)];
        const [x, z] = i < n - 2 ? LEAN[i % 6] : LEAN[0], in_ = Math.max(3, Math.round(w * .68)) | 1, long = Math.round(w * .66) | 1;
        if (p.fine) p.slab(ox + x, y, oz + z, w, 2, w, c, Math.round(w * .24)).block(ox + x, y + 2, oz + z, in_, end - y - 2, in_, c);
        // Far off, boughs that lie long one way and then the other give the same ragged outline.
        else p.block(ox, y, oz, i & 1 ? long : w, end - y, i & 1 ? w : long, c);
    }
    const y = Math.round(y0 + n * tall), c = tones[tones.length - 1];
    p.block(ox, y, oz, 3, 3, 3, c).block(ox, y + 3, oz, 1, 2, 1, c);
}
// Clumps of leaves, lowest first, so the axe takes those first.
const leaves = (p, cut, list) => { for (const [x, y, z, w, h, d, c, k] of list.slice(p.fine ? cut : Math.max(cut, list.length - 4))) p.lump(x, y, z, w, h, d, c, k); };

// Woods are planted from looks 0 to 3 or from 4 to 7, so each four belong together.
const PINE = ['pine1', 'pine2', 'leaf2'];
const TREES = [
    (p, cut) => { trunk(p, 5, 12 + cut * 8, cut, 'bark1', [[-5, -1, 4, 2, 0], [-1, -4, 2, 5, 1]]); if (cut < 3) pine(p, 7, 53, 23, 6, PINE, cut); },
    (p, cut) => { trunk(p, 4, 12 + cut * 7, cut, 'bark1', [[-4, -1, 3, 1, 0]]); if (cut < 3) pine(p, 5, 41, 19, 5, PINE, cut); },
    (p, cut) => { trunk(p, 3, 10 + cut * 6, cut, 'bark1', [[-3, -1, 2, 1, 0]]); if (cut < 3) pine(p, 4, 31, 15, 4, ['pine1', 'pine2', 'leaf2', 'leaf2'], cut); },
    // A dead snag, bleached and broken off, with a hollow in it and a young pine at its foot.
    (p, cut) => {
        const wood = 'cloth', dim = 'clothDark';
        trunk(p, 5, 16, cut, dim, [[-5, -2, 4, 1, 1], [-1, -5, 2, 4, 0]]);
        if (cut > 2) return;
        // The stem narrows as it climbs, and its branches are crooked and all different.
        p.box(-1, 17, -2, 2, 28, 1, wood).box(0, 29, -2, 2, 37, 0, wood).box(1, 38, -2, 2, 41, -2, wood);
        p.box(-6, 20, -1, -2, 21, 0, wood).box(-10, 22, -1, -6, 23, 0, wood).box(-11, 24, -1, -10, 28, -1, wood);
        p.box(3, 30, -2, 7, 31, -1, wood).box(7, 32, -2, 9, 33, -2, wood);
        if (p.fine) {
            p.box(-8, 24, -1, -8, 25, -1, wood).box(5, 28, -2, 5, 29, -2, wood).box(-1, 9, 2, 1, 13, 2, 'night').box(-2, -SINK, 3, 1, 2, 4, 'moss');
            if (cut < 2) p.box(0, 25, 2, 1, 26, 5, wood).box(0, 27, 5, 0, 28, 8, wood);
        }
        pine(p, 2, 19, 9, p.fine ? 3 : 2, ['pine2', 'leaf2'], 0, 8, 6); p.box(8, -SINK, 6, 8, 2, 6, 'bark1');
    },
    // An old broad-leaved tree, wide in the crown.
    (p, cut) => {
        trunk(p, 5, 18, cut, 'bark2', [[-5, -2, 5, 1, 1], [-1, -5, 2, 5, 0]]);
        if (cut < 3) leaves(p, cut, [[-7, 13, 4, 12, 9, 12, 'leaf4'], [7, 15, 5, 12, 10, 11, 'leaf1'], [0, 18, -2, 22, 12, 18, 'leaf1', 4], [6, 23, -4, 13, 10, 13, 'leaf2'], [-3, 26, 0, 15, 10, 14, 'leaf2', 4]]);
    },
    // A taller one with its crown in two storeys.
    (p, cut) => {
        trunk(p, 4, 30, cut, 'bark1', [[-4, -1, 4, 1, 1], [-1, -4, 1, 3, 0]]);
        if (cut < 3) leaves(p, cut, [[5, 14, 3, 12, 8, 12, 'leaf4'], [-5, 17, -2, 14, 10, 15, 'leaf1', 3], [2, 24, 1, 17, 11, 15, 'leaf2', 4], [-1, 34, 0, 12, 9, 11, 'leaf3', 3]]);
    },
    // A birch: a pale stem with dark bands, and light, loose leaves.
    (p, cut) => {
        trunk(p, 3, 42, cut, 'bone', [[-3, -1, 2, 0, 0]]);
        for (const [y, x0, x1] of [[8, -1, 0], [13, 0, 1], [19, -1, 0], [26, 0, 1]]) if (cut < 3) p.tint(x0, y, -1, x1, y, 1, 'dark');
        if (cut < 3) leaves(p, cut, [[5, 14, -2, 9, 6, 9, 'leaf2', 2], [-4, 20, 2, 12, 8, 11, 'leaf2'], [3, 29, -1, 13, 9, 12, 'leaf3', 3], [-1, 37, 1, 9, 8, 9, 'leaf3', 2]]);
    },
    // Bent by a wind that never stops: the stem leans, and the leaves stream away from it.
    (p, cut) => {
        trunk(p, 4, 7, cut, 'bark2', [[-5, -1, 2, 1, 1], [-1, -3, 1, 4, 0]]);
        if (cut > 2) return;
        p.box(-1, 8, -2, 2, 13, 1, 'bark2').box(1, 13, -2, 4, 18, 1, 'bark2').box(3, 18, -1, 6, 24, 1, 'bark2').box(-4, 15, -1, 1, 16, 0, 'bark2');
        leaves(p, cut, [[-5, 16, 0, 9, 5, 9, 'leaf4', 2], [12, 18, 3, 15, 6, 11, 'leaf1'], [6, 23, -1, 20, 7, 15, 'leaf1', 4], [9, 29, -2, 15, 6, 11, 'leaf2']]);
    }
];

// ---------- Berries ----------
// Bunches of two by two, standing a cube proud of the leaves wherever the bush is flat enough to hold one.
const SIDES = [[0, 1, 0], [0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]];
function bunches(p, seed, many) {
    const found = [], at = (x, y, z) => { const c = p.get(x, y, z); return c && c !== C.berry; };
    for (let n = 0; n < 400 && found.length < many; n++) {
        const [dx, dy, dz] = SIDES[n % 5], u = Math.floor(hash(n, seed, 1) * 22) - 11, v = dy ? Math.floor(hash(n, seed, 2) * 22) - 11 : 1 + Math.floor(hash(n, seed, 2) * 9);
        // Come in from outside until something is there.
        for (let k = 15; k > 0; k--) {
            const cell = (a, b, out) => dy ? [u + a, k + out, v + b] : dx ? [dx * (k + out), v + b, u + a] : [u + a, v + b, dz * (k + out)];
            const four = [[0, 0], [1, 0], [0, 1], [1, 1]], hit = four.filter(([a, b]) => p.get(...cell(a, b, 0)));
            if (!hit.length) continue;
            const q = cell(0, 0, 1);
            if (four.every(([a, b]) => at(...cell(a, b, 0))) && found.every(o => Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]) > 3.6)) found.push(Object.assign(q, { cells: four.map(([a, b]) => cell(a, b, p.fine ? 1 : 0)) }));
            break;
        }
    }
    for (const f of found) for (const c of f.cells) p.set(...c, 'berry');
}
const BUSHES = [
    [[0, 0, 15, 10, 13, 'leaf2'], [4, 4, 11, 7, 11, 'leaf3'], [-3, -2, 9, 13, 9, 'leaf3']],
    [[-3, 1, 12, 11, 13, 'leaf3'], [5, -1, 11, 8, 11, 'leaf2'], [1, 5, 9, 6, 8, 'leaf3']],
    [[1, -3, 14, 12, 10, 'leaf2'], [-4, 3, 11, 8, 11, 'leaf3'], [5, 4, 9, 6, 9, 'leaf2']],
    [[0, 0, 17, 8, 15, 'leaf2'], [-1, 1, 11, 12, 10, 'leaf3'], [6, -5, 7, 7, 7, 'leaf1']]
];
function berry(p, look, cut) {
    for (const [x, z, w, h, d, c] of BUSHES[look & 3]) p.lump(look > 3 ? z : x, -SINK, look > 3 ? -x : z, look > 3 ? d : w, h + SINK, look > 3 ? w : d, c, 3, 2);
    bunches(p, look, [16, 9, 4, 0][cut]);
}

// ---------- Ore ----------
// Rocks as [x, z, width, height, depth], the tallest first. The metal runs through all of them in one tilted seam, broken into steps, and stands out in lumps.
const ROCKS = [
    { rocks: [[-3, -2, 12, 18, 11], [5, 3, 11, 10, 11], [-6, 6, 8, 6, 7], [7, -6, 7, 7, 7]], seam: [1, 0, 9], lumps: [[2, 9, 4], [-8, 5, 7], [-4, 17, 1]] },
    { rocks: [[-6, 3, 9, 16, 9], [2, -3, 13, 13, 12], [4, 7, 10, 6, 6], [-5, -7, 7, 7, 6]], seam: [-1, 0, 8], lumps: [[5, 12, 0], [-9, 9, 5], [6, 5, 8]] },
    { rocks: [[0, 0, 11, 20, 10], [7, 1, 8, 12, 11], [-7, 3, 8, 10, 9], [1, 8, 9, 5, 6]], seam: [0, 1, 7], lumps: [[-2, 13, 4], [9, 11, 3], [-8, 9, 5]] },
    { rocks: [[-6, -4, 9, 15, 10], [3, 2, 14, 11, 14], [-7, 6, 8, 7, 7], [5, -8, 8, 8, 6]], seam: [1, 1, 10], lumps: [[2, 10, 6], [8, 6, 7], [-7, 14, -2]] }
];
function ore(p, look, cut) {
    const { rocks, seam: [u, v, from], lumps } = ROCKS[look & 3], share = [1, .68, .4, .2][cut], round = look > 3, turned = (x, z) => round ? [-z, x] : [x, z];
    rocks.slice(0, cut > 1 ? 3 : 4).forEach(([x, z, w, h, d], i) => {
        const thin = cut > 1 ? 2 : 0, [a, b] = turned(x, z), high = Math.max(3, Math.round(h * share));
        p.lump(a, -SINK, b, (round ? d : w) - thin, high + SINK, (round ? w : d) - thin, ['dark', 'stone3', 'dark', 'slate'][i], 2, i ? 1 : 2);
    });
    const step = p.fine ? 4 : 9, far = p.fine ? 9 : 11, [a, b] = turned(u, v);
    p.tint(-MID, -SINK, -MID, MID, 40, MID, (x, y, z) => ((y - 2 * Math.floor((a * x + b * z + 40) / step) - from) % far + far) % far < 2 ? 'ore2' : null);
    for (const [x, y, z] of lumps.slice(cut > 1 ? 1 : 0, p.fine ? 3 : 1)) {
        const [a, b] = turned(x, z), top = Math.round(y * share);
        p.box(a - 1, top - 2, b - 1, a + 1, top, b + 1, 'ore2');
        if (p.fine) p.set(a + 1, top + 1, b, 'ore2');
    }
    // What the picks have broken off.
    if (cut && cut < 3) p.box(9, -1, -3, 10, 0, -2, 'ore2').box(-10, -1, -4, -8, 0, -3, 'stone2').box(1, -1, 11, 2, 0, 12, 'stone1');
}

// ---------- Crystal ----------
// Shards as [x, z, thickness, height, lean x, lean z], the tallest first. Dark glass at the foot, light in the body, and one bright facet that reaches higher than the rest.
const SHARDS = [
    [[0, 0, 6, 32, 1, 0], [6, 3, 5, 18, 1, 1], [1, -6, 4, 23, 0, -1], [-6, 2, 4, 20, -1, 0], [2, 7, 3, 11, 0, 1], [-6, -5, 3, 9, -1, -1]],
    [[-3, -1, 6, 27, -1, 0], [3, -3, 5, 21, 0, -1], [5, 5, 4, 24, 1, 1], [-5, 6, 4, 13, -1, 1], [9, -2, 3, 9, 1, 0], [-9, -3, 3, 11, -1, 0]],
    [[-4, -4, 5, 30, -1, -1], [2, 1, 7, 24, 0, 1], [8, -3, 4, 15, 1, 0], [-7, 5, 4, 12, -1, 0], [4, 8, 3, 9, 1, 1], [3, -8, 3, 13, 0, -1]],
    [[3, 0, 6, 34, 0, 0], [-4, 3, 5, 19, -1, 1], [-2, -6, 4, 24, 0, -1], [8, 4, 4, 13, 1, 0], [-8, -2, 3, 10, -1, 0], [2, 7, 4, 8, 0, 1]]
];
function crystal(p, look, cut) {
    const turn = look > 3, share = [1, .72, .45, .15][cut];
    p.lump(0, -SINK, 0, 17, 5, 15, 'stone3', 3, 1).lump(turn ? -4 : 4, -SINK, 3, 11, 7, 11, 'stone2', 2, 1);
    SHARDS[look & 3].slice(0, [p.fine ? 6 : 4, 4, 3, 2][cut]).forEach(([a, b, w, h, u, v], i) => {
        const [x, z, lx, lz] = turn ? [-b, a, -v, u] : [a, b, u, v], high = Math.max(4, Math.round(h * share)), half = Math.round(high * .42), x0 = Math.round(x - w / 2), z0 = Math.round(z - w / 2), edge = w > 5 ? 2 : 1;
        // The bright facet stands on the left of one shard and on the right of the next.
        const shaft = (y0, y1, dx, dz, body, facet, drop) => {
            const a = x0 + dx, b = z0 + dz, f = i & 1 ? a + w - edge : a;
            p.box(a, y0, b, a + w - 1, y1 - drop, b + w - 1, body).box(f, y0, b, f + edge - 1, y1, b + w - 1, facet);
        };
        const drop = Math.ceil(w * .6);
        if (p.fine) { shaft(-1, half - 1, 0, 0, 'glass', 'glass', 0); shaft(half, high - 1, lx, lz, i ? 'glass' : 'crystal2', i ? 'crystal2' : 'crystal1', drop); } else shaft(-1, high - 1, 0, 0, 'glass', 'crystal2', drop);
    });
}

// ---------- Ruins ----------
// Whoever built these had light in their stones, and a little of it is left.
const RUNE = 'crystal2';
const pillar = (p, x, z, w, h) => { p.block(x, -SINK, z, w + 4, 2 + SINK, w + 4, 'stone2').slab(x, 2, z, w, h, w, 'stone1', 1); };
const RUINS = [
    // Two pillars, one whole, one broken, and the drum that fell.
    p => {
        p.box(-11, -SINK, -8, 11, 0, 8, 'stone3');
        pillar(p, -6, -3, 6, 21); p.block(-6, 23, -3, 10, 2, 10, 'stone2').block(-6, 25, -3, 12, 2, 8, 'stone1');
        pillar(p, 6, -3, 6, 9); p.box(4, 11, -5, 6, 14, -3, 'stone1').tint(-7, 6, 0, -6, 17, 0, RUNE);
        p.rod('x', 0, 8, 4, 6, 3, 'stone1').box(-9, 1, 4, -6, 2, 8, 'moss');
    },
    // An arch sunk to its shoulders.
    p => {
        p.box(-12, -SINK, -3, -7, 12, 3, 'stone2').box(7, -SINK, -3, 12, 8, 3, 'stone2').box(-13, 9, -4, -6, 11, 4, 'stone1');
        p.box(-11, 12, -3, -5, 16, 3, 'stone1').box(-8, 16, -3, -1, 20, 3, 'stone1').box(-3, 18, -4, 3, 23, 4, 'stone2').box(3, 16, -3, 8, 20, 3, 'stone1');
        p.tint(-1, 18, 4, 1, 22, 4, RUNE).tint(-1, 18, -4, 1, 22, -4, RUNE);
        p.box(9, 0, 5, 14, 4, 10, 'stone1').box(-13, 12, -1, -10, 13, 3, 'moss').box(-6, -SINK, 4, -2, 1, 7, 'stone3');
    },
    // A great head, asleep in the ground.
    p => {
        p.lump(0, -SINK, -1, 17, 22, 15, 'stone1', 2, 2);
        p.box(-7, 12, 7, 7, 14, 8, 'stone2').box(-1, 4, 7, 1, 12, 9, 'stone1').box(-6, 8, 6, -3, 10, 6, 'stone3').box(3, 8, 6, 6, 10, 6, 'stone3').box(-5, 8, 6, -4, 9, 6, RUNE).box(4, 8, 6, 5, 9, 6, RUNE);
        p.box(-4, 1, 7, 4, 1, 7, 'stone3').box(-10, 5, -3, -9, 12, 1, 'stone2').box(9, 5, -3, 10, 12, 1, 'stone2').box(-6, 19, -6, 1, 19, 2, 'moss').box(2, 15, -8, 8, 18, -3, 'empty');
    },
    // A needle of stone, cracked, its writing still lit.
    p => {
        p.block(0, -SINK, 0, 17, 2 + SINK, 17, 'stone3').block(0, 2, 0, 12, 3, 12, 'stone2').block(0, 5, 0, 8, 17, 8, 'stone1').box(-3, 22, -3, 3, 27, 2, 'stone1').box(-2, 28, -2, 1, 30, 1, 'stone2');
        for (const [y, l] of [[7, 3], [10, 1], [13, 3], [16, 2], [19, 3]]) p.tint(-2, y, 3, l - 1, y + 1, 3, RUNE).tint(3, y, -2, 3, y + 1, l - 2, RUNE);
        p.box(6, 2, 5, 12, 5, 10, 'stone1').box(7, -SINK, 6, 11, 2, 9, 'stone1').box(-6, 2, 4, -3, 4, 6, 'moss');
    },
    // Standing stones with one lintel left.
    p => {
        p.box(-11, -SINK, -5, -7, 17, 0, 'stone1').box(1, -SINK, -6, 6, 16, -1, 'stone2').box(-12, 18, -6, 7, 21, 0, 'stone1').tint(-10, 19, 0, 5, 19, 0, RUNE);
        p.box(7, -SINK, 5, 11, 9, 9, 'stone2').box(-9, -SINK, 6, -5, 5, 10, 'stone1').box(-3, 0, 5, 4, 2, 9, 'stone3').box(-12, 22, -5, -7, 22, -1, 'moss');
    },
    // The corner of a hall, with a doorway.
    p => {
        p.box(-12, -SINK, -10, 12, 0, 8, 'stone3').box(-12, 1, -10, -9, 18, 6, 'stone1').box(-8, 1, -10, 3, 14, -7, 'stone1').box(-8, 15, -10, -3, 18, -7, 'stone1').box(4, 1, -10, 9, 6, -7, 'stone2');
        p.box(-12, 1, -3, -9, 10, 1, 'empty').box(-13, 11, -4, -8, 12, 2, 'stone2').tint(-8, 11, -3, -8, 12, 1, RUNE).tint(-6, 7, -7, 1, 8, -7, RUNE);
        p.box(4, 1, 1, 8, 4, 5, 'stone2').box(9, 1, 3, 11, 2, 7, 'stone1').box(-8, 1, -6, -4, 1, -3, 'moss');
    },
    // An open hand of stone, reaching out of the earth.
    p => {
        p.block(0, -SINK, 0, 10, 5 + SINK, 8, 'stone2').block(0, 5, 0, 15, 10, 7, 'stone1');
        [[-6, 11], [-2, 14], [2, 12], [6, 8]].forEach(([x, h], i) => p.block(x + .5, 15, -1, 3, h - 5, 5, 'stone1').block(x + .5, 10 + h, i === 1 ? 0 : 1, 3, 4, 4, 'stone2'));
        p.box(8, 6, 0, 10, 10, 4, 'stone1').box(10, 10, 1, 12, 16, 4, 'stone1').tint(-2, 8, 3, 2, 12, 3, RUNE).tint(-1, 9, 3, 1, 11, 3, 'stone1').box(-8, 15, -3, -5, 15, -1, 'moss');
        p.box(-12, -SINK, 4, -7, 2, 9, 'stone3').box(5, -SINK, 6, 10, 1, 10, 'stone2');
    },
    // A plinth: only the feet are left, and the name.
    p => {
        p.block(0, -SINK, 0, 21, 2 + SINK, 17, 'stone3').block(0, 2, 0, 17, 7, 13, 'stone1').block(0, 9, 0, 19, 2, 15, 'stone2');
        p.box(-6, 11, -4, -2, 18, 0, 'stone1').box(-6, 11, 1, -2, 13, 4, 'stone1').box(2, 11, -2, 6, 13, 6, 'stone1').box(2, 14, -2, 6, 15, 2, 'stone1');
        for (const [x, l] of [[-6, 2], [-3, 1], [-1, 3], [3, 1], [5, 1]]) p.tint(x, 5, 6, x + l - 1, 6, 6, RUNE);
        p.box(9, -SINK, 7, 13, 3, 11, 'stone1').box(-9, 11, -7, -7, 11, -2, 'moss');
    }
];

// ---------- Small things on the ground ----------
// Which ground each belongs on (0 grass, 1 dirt, 2 sand, 3 rock, 4 shallow water), and how common it is there.
export const CLUTTER = {
    tuft: { ground: [0, 1], often: 1 }, fern: { ground: [0], often: .12 }, flower: { ground: [0], often: .16 }, mushroom: { ground: [0], often: .04 }, log: { ground: [0, 1], often: .025 },
    pebble: { ground: [1, 2, 3], often: .5 }, boulder: { ground: [0, 1, 3], often: .04 }, bones: { ground: [1, 2, 3], often: .03 }, driftwood: { ground: [2], often: .1 }, reed: { ground: [4], often: .6 }, lily: { ground: [4], often: .35 }
};
// Blades of grass as [x, z, height, where the tip bends to in x, in z].
const BLADES = [[[0, 0, 7, 1, 0], [-2, 1, 5, -1, 0], [2, 2, 3, 0, 0]], [[-1, -1, 6, 0, -1], [1, 1, 5, 1, 0], [-2, 2, 3, 0, 0]], [[0, 1, 8, 0, 1], [2, -1, 5, 1, 0], [-2, 0, 4, 0, 0]], [[1, 0, 5, 0, 1], [-1, 1, 7, -1, 0], [0, -2, 3, 0, 0]]];
const GREEN = ['leaf2', 'leaf1', 'leaf3', 'grass1'], PETAL = ['bone', 'berry', 'wheat1', 'white'], CAP = ['berry', 'plaster', 'copper', 'crystal2'];
const blade = (p, x, z, h, dx, dz, c) => { const k = dx || dz ? h - 2 : h; p.box(x, -1, z, x, k - 1, z, c); if (k < h) p.box(x + dx, k, z + dz, x + dx, h - 1, z + dz, c); };
const LITTLE = {
    tuft(p, look) { BLADES[look].forEach((b, i) => blade(p, ...b, GREEN[(i + look) % 4])); },
    // Three fronds that rise together, arch over and hang down at the tip, and a young one in the middle.
    fern(p, look) {
        const c = look & 1 ? 'leaf1' : 'pine2', tip = look & 1 ? 'leaf3' : 'leaf2';
        [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([dx, dz], i) => {
            if (i === look) return p.box(0, -1, 0, 0, 4, 0, tip);
            const y = 2 + (i + look & 1), part = (a, b, from, to, k) => p.box(Math.min(dx * a, dx * b), from, Math.min(dz * a, dz * b), Math.max(dx * a, dx * b), to, Math.max(dz * a, dz * b), k);
            part(1, 1, -1, y, c); part(2, 3, y + 1, y + 1, c); part(4, 4, y - 1, y, tip);
        });
    },
    flower(p, look) {
        const c = PETAL[look], [x, z] = [[2, 1], [-2, 2], [2, -2], [-1, 2]][look];
        p.box(0, -1, 0, 0, 3, 0, 'leaf2').box(-1, 4, 0, 1, 4, 0, c).box(0, 4, -1, 0, 4, 1, c).box(x, -1, z, x, 1, z, 'leaf2').set(x, 2, z, c);
    },
    mushroom(p, look) {
        const c = CAP[look], tall = 2 + (look & 1);
        p.box(0, -1, 0, 0, tall - 1, 0, 'bone').box(-1, tall, -1, 1, tall, 1, c).box(3, -1, 2, 3, 0, 2, 'bone').box(3, 1, 2, 4, 1, 3, c);
        if (look & 1) p.set(-3, -1, 1, 'bone').set(-3, 0, 1, c);
    },
    // A fallen trunk, moss on its back, the pale ring showing at one end.
    log(p, look) {
        const long = 7 + look * 2, half = long >> 1;
        p.box(-half, -1, -2, half, 2, 1, look & 1 ? 'bark1' : 'clothDark').box(half + 1, 0, -1, half + 1, 1, 0, 'plank').box(-half + 1, 3, -2, look ? 1 : -1, 3, 0, 'moss');
    },
    pebble(p, look) {
        const c = ['stone1', 'stone2', 'stone3', 'sand'][look];
        p.block(0, -1, 0, 3, 2 + (look & 1), 2, c).block(3, -1, 2, 2, 2, 2, look ? 'stone2' : 'stone3');
        if (look > 1) p.set(-2, 0, 3, c);
    },
    boulder(p, look) {
        const w = 6 + (look >> 1), h = 3 + (look & 1) * 2, c = look & 1 ? 'stone2' : 'stone3';
        p.slab(0, -SINK, 0, w + 1, h + SINK, w, c, 2).block(look & 1 ? 1 : 0, h, 0, w - 3, 1, w - 2, look > 1 ? 'moss' : c);
        p.block(look & 1 ? -w / 2 - 2 : w / 2 + 2, -1, 1 - look, 3, 3, 3, 'stone2');
    },
    // Ribs, a skull, a long bone, or the curve of a tusk.
    bones(p, look) {
        const c = 'bone';
        if (look === 0) p.box(0, -1, -4, 0, 0, 4, c).box(-2, 0, -2, 2, 2, -2, c).box(-2, 0, 1, 2, 2, 1, c).box(-1, 0, -2, 1, 1, 1, 'empty');
        else if (look === 1) p.box(-2, -1, -1, 1, 2, 1, c).box(-2, -1, 2, 1, 0, 3, c).set(-2, 1, 1, 'coal').set(1, 1, 1, 'coal').box(4, -1, -1, 4, 0, 2, c);
        else if (look === 2) p.box(-3, 0, 0, 3, 0, 0, c).box(-4, 0, -1, -4, 0, 1, c).box(4, 0, -1, 4, 0, 1, c);
        else p.box(-3, -1, 0, -2, 2, 1, c).box(-2, 3, 0, 0, 4, 1, c).box(1, 4, 0, 3, 5, 0, c);
    },
    driftwood(p, look) {
        const c = look & 1 ? 'cloth' : 'plaster', l = 5 + look;
        p.box(-l, -1, 0, l - 2, 0, 1, c).box(l - 1, 0, 0, l + 1, 2, 0, c).box(-l + 2, 1, 0, -l + 2, 3, 1, c);
    },
    // Stalks with brown heads.
    reed(p, look) {
        [[0, 0, 11], [2, 1, 8], [-2, 2, 9], [1, -2, 6]].slice(0, look === 1 ? 3 : 4).forEach(([x, z, h], i) => {
            const a = look & 1 ? z : x, b = look & 1 ? -x : z, high = h + look - 1;
            p.box(a, -SINK, b, a, high, b, i & 1 ? 'leaf3' : 'leaf2');
            if (i < 2) p.tint(a, high - 3, b, a, high - 1, b, 'horse1');
        });
    },
    // Pads on the water, one with a flower.
    lily(p, look) {
        p.slab(0, 0, 0, 6, 1, 6, 'leaf2', 1).box(1, 0, 2, 2, 0, 2, 'empty').block(5, 0, 4 - look, 3, 1, 3, 'leaf3');
        if (look & 1) p.block(0, 1, 0, 2, 1, 2, look > 1 ? 'white' : 'crystal2'); else p.block(-4, 0, -4 + look, 3, 1, 2, 'leaf1');
    }
};

const kept = new Map(), keep = (key, make) => { let m = kept.get(key); if (!m) kept.set(key, m = make()); return m; };
const MADE = { tree: (p, look, cut) => TREES[look](p, cut), berry, ore, crystal, ruin: (p, look) => RUINS[look](p) };
// The model of something workers gather from, or a ruin. `left01` is how much of it is left; it changes at .66, .33 and 0. `fine` is for close by.
export function natureModel(kind, look, left01 = 1, fine = false) {
    if (!MADE[kind]) return null;
    const cut = kind === 'ruin' || left01 > .66 ? 0 : left01 > .33 ? 1 : left01 > 0 ? 2 : 3;
    return keep(`${kind} ${look & 7} ${cut} ${fine}`, () => { const p = new Plot(60, fine || kind === 'ruin'); MADE[kind](p, look & 7, cut); return p.model(); });
}
// The model of one small thing. Looks run from 0 to 3.
export function clutter(kind, look) {
    if (!LITTLE[kind]) return null;
    return keep(`${kind} ${look & 3}`, () => { const p = new Plot(20, true); LITTLE[kind](p, look & 3); return p.model(); });
}
