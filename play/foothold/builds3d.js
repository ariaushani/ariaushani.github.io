// Every building you see, as little cubes: 16 to a tile, five looks for five ages. Pure data, no page needed.
// x runs left to right, y up, z towards you (doors face +z). The same look is always the same object, so its triangles can be kept.
import { BUILDINGS } from './data.js';
import { hash } from './util.js';
import { Grid } from './voxel.js';
import { workModel } from './works3d.js';
export { natureModel, clutter } from './nature3d.js';

const UNDER = 1;                               // each model goes on this far below the ground, so there is never a gap; the renderer lets this lowest layer down to the land on a slope
class Plot {
    constructor(type, h) { this.n = BUILDINGS[type].size * 16; this.g = new Grid(this.n, h, this.n); this.parts = []; this.lamps = []; this.smoke = []; }
    // Points are given in this plot's own cubes and kept in tiles from the middle.
    spot(x, y, z) { return [(x - this.n / 2) / 16, y / 16, (z - this.n / 2) / 16]; }
    // Lamps nearer to each other than a tile light the land as one, so only the first counts.
    lamp(x, y, z) { const p = this.spot(x + .5, y + .5, z + .5); if (this.lamps.every(q => Math.hypot(p[0] - q[0], p[2] - q[2]) >= 1)) this.lamps.push(p); return this; }
    puff(x, y, z) { this.smoke.push(this.spot(x + .5, y + 1, z + .5)); return this; }
    // A moving part: `px, py, pz` is the point of its grid it turns about, and that point stands at x, y, z. `rate` is how fast it spins, in radians a second.
    part(name, grid, [px, py, pz], [x, y, z], rate) {
        this.parts.push({ name, grid, pivot: [px, py, pz], at: [x - this.n / 2, y, z - this.n / 2], ...(rate && { rate }) }); return this;
    }
    // The same building the other way round. Moving parts only change places: a flag always streams towards +x from its pole.
    mirror() {
        const { g, n } = this, flip = p => { p[0] = -p[0]; };
        for (let i = 0; i < g.data.length; i += n) g.data.subarray(i, i + n).reverse();
        for (const p of this.parts) p.at[0] = (p.pivot[0] ? 0 : 1) - p.at[0];
        [...this.lamps, ...this.smoke, ...(this.muzzle ? [this.muzzle] : [])].forEach(flip);
    }
    finish() {
        const { g, n } = this, layer = n * n;
        let top = g.h - 1;
        while (top > 0 && !g.data.subarray(top * layer, (top + 1) * layer).some(c => c)) top--;
        const body = new Grid(n, top + 1 + UNDER, n);
        body.data.set(g.data.subarray(0, (top + 1) * layer), UNDER * layer);
        for (let y = 0; y < UNDER; y++) body.data.set(g.data.subarray(0, layer), y * layer);
        const parts = [{ name: 'body', grid: body, pivot: [n / 2, UNDER, n / 2], at: [0, 0, 0] }, ...this.parts];
        const model = { per: 16, parts, height: Math.max(...parts.map(p => p.at[1] - p.pivot[1] + p.grid.h)) / 16 };
        if (this.muzzle) model.muzzle = this.muzzle;
        if (this.smoke.length) model.smoke = this.smoke;
        if (this.lamps.length) model.lamps = this.lamps;
        return model;
    }
}

// ---------- Patterns: colours by place. They lie flat on a wall, because every ledge costs triangles and a painted line doesn't. ----------
const rows = (h, ...names) => (x, y) => names[Math.floor(y / h) % names.length];
const strips = (w, ...names) => (x, y, z) => names[Math.floor((x + z) / w) % names.length];
const blocks = (w, h, ...names) => (x, y, z) => {
    const r = Math.floor(y / h), q = Math.floor((x + z + (r % 2) * (w >> 1)) / w); return names[Math.floor(hash(q, r, 3) * names.length)];
};
const STONE = blocks(7, 4, 'stone1', 'stone1', 'stone1', 'stone2'), RUBBLE = blocks(5, 3, 'stone2', 'stone2', 'stone1', 'stone3'), BRICK = rows(2, 'brick1', 'brick1', 'brick2');

// ---------- Walls ----------
// Drawing on one side of a wall: u runs along it, y up, and d comes out of it (0 is the wall itself, 1 stands proud, -1 is cut in).
const face = (g, side, k) => (u0, y0, u1, y1, c, d0 = 0, d1 = d0) => side === 'f' ? g.box(u0, y0, k + d0, u1, y1, k + d1, c) : side === 'b' ? g.box(u0, y0, k - d0, u1, y1, k - d1, c)
    : side === 'r' ? g.box(k + d0, y0, u0, k + d1, y1, u1, c) : g.box(k - d0, y0, u0, k - d1, y1, u1, c);
// A window: the frame stands proud of the wall, the light sits in it.
const pane = (F, u, y, w, h, { light = 'lamp', frame = 'wood3', bars = true, sill = frame, arch, out = 1 } = {}) => {
    F(u - 1, y - 1, u + w, y - 1, sill, 0, out); F(u - 1, y + h, u + w, y + h, frame, 0, out);
    for (const k of [u - 1, u + w]) F(k, y, k, y + h - 1, frame, 0, out);
    F(u, y, u + w - 1, y + h - 1, light);
    if (arch) for (const k of [u, u + w - 1]) F(k, y + h - 1, k, y + h - 1, frame, 0, out);
    if (bars && w > 2) F(u + (w >> 1), y, u + (w >> 1), y + h - 1, frame);
    if (bars && h > 4) F(u, y + (h >> 1), u + w - 1, y + (h >> 1), frame);
};
const door = (F, u, w, h, leaf = 'wood2', frame = 'wood3', y = 0) => {
    F(u - 1, y, u + w, y + h, frame, 0, 1); F(u, y, u + w - 1, y + h - 1, 'empty', 1); F(u, y, u + w - 1, y + h - 1, leaf);
    F(u + (w >> 1), y, u + (w >> 1), y + h - 1, frame); F(u + (w >> 1) + 1, y + (h >> 1), u + (w >> 1) + 1, y + (h >> 1), 'brass');
};
// A box framed in beams, set flush.
const timber = (g, x0, y0, z0, x1, y1, z1, fill, beam, step = 6, braces = true) => {
    g.box(x0, y0, z0, x1, y1, z1, fill);
    for (const [side, k, a, b] of [['f', z1, x0, x1], ['b', z0, x0, x1], ['r', x1, z0, z1], ['l', x0, z0, z1]]) {
        const F = face(g, side, k), n = Math.max(1, Math.round((b - a) / step)), at = i => Math.round(a + (b - a) * i / n), mid = (y0 + y1) >> 1;
        F(a, y0, b, y0, beam); F(a, y1, b, y1, beam); F(a, mid, b, mid, beam);
        for (let i = 0; i <= n; i++) F(at(i), y0, at(i), y1, beam);
        if (braces) for (let i = 0; i < y1 - mid; i++) { F(a + i, mid + i, a + i, mid + i, beam); F(b - i, mid + i, b - i, mid + i, beam); }
    }
};
// A box with its upright corners taken off.
const slab = (g, x0, y0, z0, x1, y1, z1, r, c) => g.fill(x0, y0, z0, x1, y1, z1, c, (x, y, z) => Math.min(x - x0, x1 - x) + Math.min(z - z0, z1 - z) >= r);

// ---------- Roofs ----------
// The colours of a roof: the lowest row of each course is darker, as if it were in shadow. `band` courses are in the owner's colour.
const laid = (main, lip, ...band) => (i, row) => band.includes(i) ? (row ? 'team' : 'teamDark') : row ? main : lip;
const THATCH = laid('thatch1', 'thatch2'), SLATE = laid('tile1', 'tile2'), HIDE = i => i % 2 ? 'fur' : 'leather';
// Pitched, in courses, laid solid. The ridge runs `along` x or z; a is the way along it, b across. The end walls are set in by `over`.
const gable = (g, along, a0, b0, a1, b1, y, { rise = 3, run = 2, courses = THATCH, over = 2, end = 'plaster', beam, ridge, stop = 99, fringe }) => {
    const put = (a, p, b, a2, p2, b2, c) => along === 'x' ? g.box(a, p, b, a2, p2, b2, c) : g.box(b, p, a, b2, p2, a2, c);
    let i = 0, top = y;
    for (; i < stop && b0 + i * run <= b1 - i * run; i++) {
        const lo = b0 + i * run, hi = b1 - i * run, p = y + i * rise;
        for (let r = 0; r < rise; r++) {
            const cut = Math.floor(r * run / rise); if (lo + cut <= hi - cut) { put(a0, p + r, lo + cut, a1, p + r, hi - cut, courses(i, r)); top = p + r; }
        }
        if (fringe && !i) for (let a = a0; a <= a1; a++) if (hash(a, b0, 1) > .45) for (const b of [b0, b1]) put(a, y - 1, b, a, y - 1, b, courses(0, 0));
        const s = lo + run + 1, e = hi - run - 1;
        if (s > e || !over) continue;
        put(a0, p, s, a0 + over - 1, p + rise - 1, e, 'empty'); put(a1 - over + 1, p, s, a1, p + rise - 1, e, 'empty');
        for (const a of [a0 + over, a1 - over]) {
            put(a, p, s, a, p + rise - 1, e, end);
            if (beam) { const m = (b0 + b1) >> 1; put(a, p, m, a, p + rise - 1, m + (b0 + b1) % 2, beam); if (i % 2) put(a, p, s, a, p, e, beam); }
        }
    }
    if (ridge) { const lo = (b0 + b1) >> 1, hi = (b0 + b1 + 1) >> 1; put(a0 - 1, top + 1, lo, a1 + 1, top + 1, hi, ridge); top++; }
    return top;
};
// Sloping on all four sides.
const hip = (g, x0, z0, x1, z1, y, { rise = 3, run = 2, courses = SLATE, stop = 99 }) => {
    let i = 0;
    for (; i < stop && x0 + i * run <= x1 - i * run && z0 + i * run <= z1 - i * run; i++) for (let r = 0; r < rise; r++) {
        const k = i * run + Math.floor(r * run / rise); g.box(x0 + k, y + i * rise + r, z0 + k, x1 - k, y + i * rise + r, z1 - k, courses(i, r));
    }
    return y + i * rise - 1;
};
// Round, layer by layer: `radius` goes from 0 at the bottom to 1 at the top.
const round = (g, cx, cz, y0, y1, radius, paint, fat = 1) => {
    for (let y = y0; y <= y1; y++) {
        const r = radius((y - y0) / Math.max(1, y1 - y0)), at = (v, c) => (Math.floor((v - c) / fat) + .5) * fat;
        g.fill(cx - r, y, cz - r, cx + r, y, cz + r, paint, (x, _, z) => at(x, cx) ** 2 + at(z, cz) ** 2 <= r * r);
    }
};
const dome = r => t => Math.round(r * Math.sqrt(Math.max(0, 1 - t * t * .96)) * 2) / 2;
const drum = r => () => r;

// ---------- Things that stand about ----------
const chimney = (b, x, z, y0, y1, w, paint, cap = 'stone3') => {
    b.g.box(x, y0, z, x + w - 1, y1, z + w - 1, paint); b.g.box(x - 1, y1 - 1, z - 1, x + w, y1 - 1, z + w, cap);
    b.g.box(x + 1, y1, z + 1, x + w - 2, y1, z + w - 2, 'ember');
    b.puff(x + w / 2 - .5, y1, z + w / 2 - .5);
};
const barrel = (g, x, z, y = 0, c = 'wood1') => {
    slab(g, x, y, z, x + 3, y + 4, z + 3, 1, c); slab(g, x, y + 1, z, x + 3, y + 1, z + 3, 1, 'iron'); slab(g, x, y + 3, z, x + 3, y + 3, z + 3, 1, 'iron');
};
const crate = (g, x, z, s = 5, y = 0, c = 'plank', edge = 'wood2') => g.box(x, y, z, x + s - 1, y + s - 1, z + s - 1, (i, j, k) => [i - x, j - y, k - z].filter(v => v === 0 || v === s - 1).length > 1 ? edge : c);
const post = (b, x, z, h, metal = 'iron') => {
    b.g.box(x, 0, z, x, h - 1, z, metal); b.g.box(x - 1, h, z - 1, x + 1, h + 1, z + 1, 'lamp'); b.g.box(x - 1, h + 2, z - 1, x + 1, h + 2, z + 1, metal);
    b.lamp(x, h, z);
};
// Round logs lying along x or z, piled `high` rows up.
const logs = (g, along, a, b, len, wide, high, bark = 'bark1') => {
    for (let r = 0; r < high; r++) for (let i = 0; i < wide - r; i++) {
        const u = b + i * 4 + r * 2, y = r * 3, c = (i + r) % 3 ? bark : 'wood2', o = hash(i, r, 7) > .5 ? 1 : 0;
        const put = (p, q, s, t, v, w, k) => along === 'x' ? g.box(p, q, s, t, v, w, k) : g.box(s, q, p, w, v, t, k);
        put(a + o, y + 1, u, a + o + len - 1, y + 2, u + 3, c); put(a + o, y, u + 1, a + o + len - 1, y + 3, u + 2, c);
        for (const e of [a + o, a + o + len - 1]) {
            put(e, y + 1, u, e, y + 2, u + 3, 'plank'); put(e, y, u + 1, e, y + 3, u + 2, 'plank'); put(e, y + 1, u + 1, e, y + 2, u + 2, 'wood1');
        }
    }
};
const fence = (g, along, a0, a1, k, { h = 5, every = 5, wood = 'wood2', rail = 'wood1', rails = [2, 4] } = {}) => {
    const put = (a, y, a2, y2, c) => along === 'x' ? g.box(a, y, k, a2, y2, k, c) : g.box(k, y, a, k, y2, a2, c);
    for (const y of rails) put(a0, y, a1, y, rail);
    for (let a = a0; a <= a1; a += every) put(a, 0, a, h, wood);
};
// Twigs woven between stakes.
const wattle = (g, along, a0, a1, k, h = 3, cap = 'wood3') => {
    const put = (a, y, a2, y2, c) => along === 'x' ? g.box(a, y, k, a2, y2, k, c) : g.box(k, y, a, k, y2, a2, c);
    for (let y = 0; y <= h; y++) put(a0, y, a1, y, y % 2 ? 'wood1' : 'wood2');
    for (let a = a0; a <= a1; a += 7) { put(a, 0, Math.min(a + 1, a1), h + 1, 'wood3'); put(a, h + 2, Math.min(a + 1, a1), h + 2, cap); }
};
// Sharpened stakes side by side, three cubes to a stake.
const stakes = (g, along, a0, a1, k, h, colours = ['wood1', 'wood2', 'plank']) => {
    for (let a = a0, i = 0; a + 2 <= a1; a += 3, i++) {
        const top = h + (hash(i, k, 9) > .5 ? 1 : 0), c = colours[Math.floor(hash(i, k, 4) * colours.length)];
        const put = (p, y, q, p2, y2, q2) => along === 'x' ? g.box(p, y, q, p2, y2, q2, c) : g.box(q, y, p, q2, y2, p2, c);
        put(a, 0, k, a + 2, top, k + 1); put(a + 1, top + 1, k, a + 1, top + 2, k + 1);
    }
};
// Tongues of flame: the brightest cubes are low in the middle.
const flames = (g, cx, y, cz, r, h, s = 0) => g.fill(cx - r, y, cz - r, cx + r, y + h, cz + r, (x, p, z) => {
    const d = Math.hypot(x + .5 - cx, z + .5 - cz) / r, top = h * (1 - d) ** .8 * (.55 + .6 * hash(x, z, s));
    return p - y > top ? null : p - y < top * .55 ? 'fire' : 'ember';
}, (x, p, z) => Math.hypot(x + .5 - cx, z + .5 - cz) <= r);
// A ring of stones laid round a fire. It stands in front of the Hearth in every age.
const ring = (g, cx, cz, r, h = 2, c = ['stone1', 'stone2']) => {
    const n = Math.round(r * 1.7);
    for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, x = Math.round(cx + Math.sin(a) * r - 1), z = Math.round(cz + Math.cos(a) * r - 1);
        g.box(x, 0, z, x + 2, h - (i % 3 ? 0 : 1), z + (i % 2 ? 2 : 1), c[i % c.length]);
    }
};
// Cloth on a pole, as a part of its own so it can wave.
const flag = (b, x, y, z, w = 10, h = 7, tail = 2) => {
    const g = new Grid(w, h, 1);
    g.fill(0, 0, 0, w - 1, h - 1, 0, (i, j) => j === 0 || j === h - 1 ? 'teamDark' : 'team', (i, j) => i < w - tail || Math.abs(j - (h - 1) / 2) > (i - (w - tail)) * .9);
    b.part('flag', g, [0, h, .5], [x + 1, y, z + .5]);
};

// ---------- House: room for eight, two tiles across. Three looks for each age. ----------
const smallFire = (b, x, z, r = 2) => { ring(b.g, x, z, r + 1.5, 1); flames(b.g, x, 0, z, r, r * 3 + 1); b.lamp(x, 4, z); };
const pots = (g, x, z, c = 'berry') => {
    g.box(x, 0, z, x + 2, 1, z + 1, 'copper'); g.box(x, 2, z, x + 2, 2, z + 1, 'leaf3'); g.set(x + 1, 3, z, c); g.set(x + 1, 3, z + 1, c);
};
const house = [
    (b, look) => {
        const g = b.g;
        if (look === 0) {
            // A tall tent of hides over long poles.
            const cx = 16, cz = 14, skin = (x, y, z) => {
                const a = Math.floor((Math.atan2(x + .5 - cx, z + .5 - cz) + Math.PI) / Math.PI * 3);
                return y > 8 && y < 13 ? 'team' : (a + (y > 12)) % 3 ? 'leather' : 'fur';
            };
            round(g, cx, cz, 0, 24, t => [12, 11, 10, 9, 7.5, 6, 4.5, 3, 2][Math.floor(t * 8.9)], skin);
            for (const [i, k] of [[-3, -2], [2, -3], [3, 1], [-2, 3]]) for (let y = 0; y < 8; y++) g.set(cx - 1 + Math.round(i * (y - 1) / 4), 24 + y, cz - 1 + Math.round(k * (y - 1) / 4), y > 6 ? 'bone' : 'wood1');
            g.box(cx - 2, 24, cz - 2, cx + 1, 24, cz + 1, 'bone');
            g.fill(11, 0, 19, 20, 11, 26, 'empty', (x, y) => Math.abs(x - 15.5) < 4.6 - y * .4);
            g.fill(12, 0, 18, 19, 10, 19, (x, y) => y < 5 ? 'fire' : 'ember', (x, y) => Math.abs(x - 15.5) < 4.2 - y * .4);
            g.line(10, 0, 26, 15, 13, 21, 'bone', .9); g.line(21, 0, 26, 16, 13, 21, 'bone', .9);
            smallFire(b, 26, 26); b.lamp(15, 4, 24).puff(16, 24, 14);
            // A hide stretched to dry.
            for (const z of [20, 29]) g.box(2, 0, z, 2, 12, z, 'wood2');
            g.box(2, 11, 19, 2, 11, 30, 'wood1'); g.fill(2, 2, 21, 2, 10, 28, 'fur', (x, y, z) => Math.abs(z - 24.5) < 3.6 - Math.abs(y - 6) * .3);
            g.box(2, 5, 23, 2, 7, 26, 'team'); g.box(2, 4, 24, 2, 8, 25, 'team');
            logs(g, 'x', 20, 2, 8, 2, 2);
        } else if (look === 1) {
            // A round thatched hut with a tusk door.
            round(g, 16, 14, 0, 5, drum(10), strips(3, 'wood2', 'wood1'));
            round(g, 16, 14, 6, 25, t => [13.4, 13, 12, 10.5, 8.5, 5.5, 2][Math.floor(t * 6.9)], (x, y) => y > 22 ? 'wood2' : y > 17 ? 'team' : y === 17 ? 'teamDark' : [6, 9, 12, 15].includes(y) ? 'thatch2' : 'thatch1');
            g.box(12, 0, 22, 19, 9, 28, 'empty'); g.box(12, 0, 21, 19, 8, 21, 'ember'); g.box(13, 0, 21, 18, 5, 21, 'fire'); g.box(11, 10, 23, 20, 12, 28, 'thatch1');
            g.box(12, 13, 23, 19, 13, 27, 'thatch2');
            for (const s of [-1, 1]) { const x = 15.5 + s * 5; g.line(x, 0, 29, x + s, 7, 30, 'bone', .9); g.line(x + s, 8, 30, x - s * 2, 14, 29, 'bone', .8); }
            b.lamp(15, 4, 25).puff(16, 25, 14);
            // Fish on a rack, and a cooking pot.
            for (const x of [22, 29]) { g.line(x, 0, 25, x, 10, 27, 'wood2'); g.line(x, 0, 29, x, 10, 27, 'wood2'); } g.box(21, 10, 27, 30, 10, 27, 'wood1');
            for (const [x, c] of [[24, 'ash'], [26, 'copper'], [28, 'ash']]) { g.box(x, 5, 27, x, 9, 27, c); g.box(x - (x < 28 ? 0 : 1), 4, 27, x + 1, 4, 27, c); }
            slab(g, 2, 0, 24, 6, 3, 28, 1, 'copper'); slab(g, 3, 4, 25, 5, 4, 27, 1, 'coal');
        } else {
            // A long low lodge with a woven runner over its back.
            gable(g, 'z', 3, 4, 27, 27, 0, { courses: HIDE, over: 3, end: 'thatch2' });
            const over = (z0, z1, c) => g.fill(3, 0, z0, 28, 24, z1, c, (x, y, z) => g.get(x, y, z) > 0);
            over(11, 18, 'team'); over(10, 10, 'bone'); over(19, 19, 'bone');
            for (const z of [2, 28]) { g.line(3, 0, z, 18, 24, z, 'wood1'); g.line(28, 0, z, 13, 24, z, 'wood1'); }
            g.box(15, 18, 1, 16, 18, 29, 'wood2'); g.box(12, 9, 24, 19, 9, 24, 'wood2');
            g.box(12, 0, 24, 19, 8, 24, 'ember'); g.box(13, 0, 24, 18, 6, 24, 'fire'); b.lamp(15, 5, 26).puff(16, 18, 7);
            g.box(14, 11, 25, 17, 14, 27, 'bone'); g.box(15, 10, 27, 16, 10, 27, 'bone'); g.set(14, 12, 27, 'night').set(17, 12, 27, 'night');
            g.line(13, 13, 26, 10, 16, 27, 'bone'); g.line(18, 13, 26, 21, 16, 27, 'bone');
            for (const [x, z] of [[1, 6], [1, 20], [28, 7], [28, 18]]) slab(g, x, 0, z, x + 2, 2, z + 3, 1, 'stone1');
            smallFire(b, 26, 26, 1.5); g.box(2, 0, 28, 5, 2, 30, 'thatch1'); g.box(3, 3, 28, 4, 3, 30, 'berry');
        }
    },
    (b, look) => {
        const g = b.g, beam = 'wood3', roof = { courses: laid('thatch1', 'thatch2', 0), beam, ridge: 'team', fringe: true };
        const walls = (x0, z0, x1, z1, h) => { timber(g, x0, 3, z0, x1, h, z1, 'plaster', beam, 7); g.box(x0, 0, z0, x1, 2, z1, RUBBLE); };
        if (look === 0) {
            // The cottage: ridge across, chimney at one end, a kitchen garden in front.
            walls(5, 6, 25, 21, 12);
            gable(g, 'x', 3, 3, 27, 24, 12, roof);
            const F = face(g, 'f', 21); door(F, 13, 5, 9, 'team', beam); pane(F, 7, 5, 3, 4, { sill: 'plank' }); pane(F, 21, 5, 3, 4, { sill: 'plank' });
            b.lamp(8, 7, 23);
            g.box(11, 0, 22, 20, 0, 24, 'stone1'); g.box(13, 0, 25, 17, 0, 29, 'stone2'); g.box(12, 11, 22, 19, 11, 25, 'wood2');
            pane(face(g, 'l', 5), 12, 5, 4, 4); for (const u of [8, 18]) pane(face(g, 'b', 6), u, 5, 4, 4); chimney(b, 25, 12, 0, 33, 5, RUBBLE);
            fence(g, 'x', 2, 12, 30, { every: 5 }); fence(g, 'z', 25, 30, 2, { every: 5 });
            for (const z of [25, 27]) for (let x = 4; x < 12; x += 2) g.box(x, 0, z, x, 1 + (x & 2) / 2, z, z === 25 ? 'leaf3' : x & 2 ? 'berry' : 'leaf2');
            barrel(g, 21, 23); logs(g, 'x', 20, 27, 8, 1, 1); g.box(27, 0, 21, 29, 4, 22, 'thatch2');
        } else if (look === 1) {
            // Gable to the front, with a lean-to for the goat and a well.
            walls(4, 4, 20, 24, 12);
            gable(g, 'z', 2, 2, 27, 22, 12, roof);
            const F = face(g, 'f', 24); door(F, 10, 5, 9, 'team', beam); pane(F, 5, 5, 3, 4, { sill: 'plank' }); pane(F, 17, 5, 3, 4, { sill: 'plank' });
            pane(face(g, 'f', 25), 10, 16, 5, 4); b.lamp(12, 11, 27); g.box(12, 12, 25, 12, 12, 27, 'iron'); g.box(12, 10, 27, 12, 11, 27, 'lamp');
            for (const z of [6, 20]) g.box(28, 0, z, 28, 6, z, 'wood2');
            for (let i = 0; i < 5; i++) g.box(20 + i * 2, 11 - i, 4, 22 + i * 2, 11 - i, 22, i % 2 ? 'wood1' : 'plank');
            g.box(21, 0, 5, 26, 3, 9, 'thatch1'); g.box(22, 4, 5, 25, 5, 8, 'thatch2'); logs(g, 'x', 21, 12, 6, 2, 1);
            for (const u of [6, 15]) pane(face(g, 'b', 4), u, 5, 4, 4); chimney(b, 6, 6, 12, 32, 4, RUBBLE);
            round(g, 26, 27, 0, 3, drum(3.6), RUBBLE); round(g, 26, 27, 3, 3, drum(2.4), 'glass'); for (const x of [22, 29]) g.box(x, 0, 27, x, 9, 27, 'wood2');
            g.box(21, 10, 25, 30, 10, 28, 'thatch2'); g.box(21, 11, 26, 30, 11, 27, 'thatch1'); g.box(26, 6, 27, 26, 9, 27, 'plank');
            g.box(25, 5, 26, 27, 6, 28, 'wood1');
            g.box(9, 0, 25, 15, 0, 29, 'stone1'); barrel(g, 3, 26);
        } else {
            // Two wings round a small yard.
            walls(3, 4, 27, 16, 11); walls(4, 15, 14, 25, 11);
            gable(g, 'x', 2, 1, 29, 19, 11, roof); gable(g, 'z', 9, 1, 27, 17, 11, { ...roof, ridge: null }); g.box(9, 23, 12, 9, 23, 28, 'team');
            const F = face(g, 'f', 25); pane(F, 7, 5, 5, 4, { sill: 'plank' }); pane(face(g, 'f', 25), 8, 13, 3, 3); door(face(g, 'f', 16), 19, 5, 8, 'team', beam);
            pane(face(g, 'r', 14), 19, 5, 4, 4); b.lamp(17, 6, 21);
            chimney(b, 22, 6, 11, 31, 4, RUBBLE);
            g.box(17, 0, 17, 26, 0, 24, 'stone2'); barrel(g, 25, 18); crate(g, 24, 24, 5); crate(g, 25, 25, 3, 5, 'thatch1', 'thatch2');
            fence(g, 'x', 16, 29, 30, { every: 4 }); pots(g, 5, 27); pots(g, 11, 27, 'wheat1');
            pane(face(g, 'r', 27), 8, 5, 4, 4); for (const u of [6, 13, 20]) pane(face(g, 'b', 4), u, 5, 4, 4);
        }
    },
    (b, look) => {
        const g = b.g;
        if (look === 0) {
            // Brick below, timber above, each floor stepping out over the street.
            g.box(6, 0, 7, 25, 10, 23, BRICK); g.box(6, 0, 7, 25, 1, 23, 'stone2');
            timber(g, 4, 11, 5, 27, 20, 25, 'plaster', 'wood3', 6); g.box(5, 10, 6, 26, 10, 24, 'wood3');
            gable(g, 'z', 2, 2, 28, 29, 21, { rise: 2, courses: laid('tile1', 'tile2', 1), beam: 'wood3', ridge: 'team' });
            const F = face(g, 'f', 23), U = face(g, 'f', 25); door(F, 8, 5, 8, 'team', 'stone1', 1); g.box(7, 0, 24, 13, 0, 26, 'stone1');
            pane(F, 17, 3, 6, 5, { frame: 'bone' });
            for (const u of [8, 14, 20]) pane(U, u, 13, 4, 5, { frame: 'wood3', sill: 'bone' }); pane(face(g, 'f', 26), 14, 23, 4, 4, { arch: true });
            for (const s of ['l', 'r']) {
                const W = face(g, s, s === 'l' ? 4 : 27); pane(W, 9, 13, 4, 5); pane(W, 18, 13, 4, 5);
                pane(face(g, s, s === 'l' ? 6 : 25), 14, 4, 4, 4, { frame: 'bone' });
            }
            for (const u of [8, 19]) { pane(face(g, 'b', 5), u, 13, 4, 5); pane(face(g, 'b', 7), u, 4, 4, 4, { frame: 'bone' }); }
            chimney(b, 20, 6, 21, 39, 4, BRICK); b.lamp(15, 7, 27); g.box(15, 9, 24, 15, 9, 27, 'dark'); g.box(15, 7, 27, 15, 8, 27, 'lamp');
            g.box(26, 7, 24, 26, 9, 29, 'dark'); g.box(26, 3, 25, 26, 8, 29, 'team'); barrel(g, 2, 25); crate(g, 1, 20, 4); pots(g, 17, 25);
        } else if (look === 1) {
            // A merchant's house with a stepped brick front.
            g.box(5, 0, 5, 26, 19, 25, BRICK); g.box(5, 0, 5, 26, 1, 25, 'stone2');
            gable(g, 'z', 4, 3, 24, 28, 19, { courses: laid('tile1', 'tile2', 1, 2), over: 1, end: 'brick2', ridge: 'copper' });
            for (let i = 0; i < 6; i++) {
                const x0 = 4 + i * 2, x1 = 27 - i * 2, y = 18 + i * 3; g.box(x0, i ? y : 0, 25, x1, y + 2, 26, BRICK); g.box(x0, y + 3, 25, x0 + 1, y + 3, 26, 'ink');
                g.box(x1 - 1, y + 3, 25, x1, y + 3, 26, 'ink');
            }
            g.box(14, 36, 25, 17, 37, 26, 'ink');
            const F = face(g, 'f', 26); F(4, 9, 27, 9, 'stone1'); F(4, 18, 27, 18, 'stone1'); door(F, 13, 6, 7, 'team', 'bone'); g.box(11, 0, 27, 20, 0, 29, 'stone1');
            for (const u of [6, 21]) pane(F, u, 3, 4, 4, { frame: 'bone' }); for (const u of [7, 14, 21]) pane(F, u, 11, 4, 5, { frame: 'bone', arch: true });
            for (const u of [11, 17]) pane(F, u, 20, 4, 5, { frame: 'bone', arch: true }); pane(F, 14, 28, 4, 4, { frame: 'bone', arch: true });
            for (const s of ['l', 'r']) {
                const W = face(g, s, s === 'l' ? 5 : 26); for (const u of [8, 17]) { pane(W, u, 4, 4, 4, { frame: 'bone' }); pane(W, u, 12, 4, 4, { frame: 'bone' }); }
            }
            for (const u of [9, 19]) for (const y of [4, 12]) pane(face(g, 'b', 5), u, y, 4, 4, { frame: 'bone' });
            chimney(b, 20, 6, 22, 37, 4, BRICK); post(b, 28, 28, 10, 'dark'); barrel(g, 1, 22); barrel(g, 1, 26); pots(g, 6, 28);
        } else {
            // Two neighbours sharing a wall: one plastered and tall, one brick and low.
            timber(g, 3, 2, 6, 16, 20, 24, 'plaster', 'wood3', 6, false); g.box(3, 0, 6, 16, 1, 24, 'stone2');
            hip(g, 1, 4, 18, 26, 21, { courses: laid('tile1', 'tile2', 1) });
            g.box(17, 0, 8, 28, 13, 23, BRICK); g.box(17, 0, 8, 28, 1, 23, 'stone2');
            gable(g, 'x', 17, 6, 29, 25, 14, { rise: 2, courses: SLATE, over: 1, end: 'brick2', ridge: 'team' });
            const A = face(g, 'f', 24), B = face(g, 'f', 23); door(A, 5, 4, 8, 'team', 'wood3'); pane(A, 11, 3, 4, 5); pane(A, 5, 13, 3, 5, { sill: 'bone' });
            pane(A, 11, 13, 4, 5, { sill: 'bone' }); door(B, 19, 4, 8, 'wood1', 'bone'); pane(B, 25, 3, 3, 4, { frame: 'bone' });
            pane(B, 19, 10, 3, 3, { frame: 'bone' }); pane(B, 25, 10, 3, 3, { frame: 'bone' });
            pane(face(g, 'l', 3), 9, 12, 4, 5); pane(face(g, 'l', 3), 17, 12, 4, 5); pane(face(g, 'r', 28), 14, 5, 4, 5, { frame: 'bone' });
            pane(face(g, 'r', 29), 14, 16, 3, 3, { frame: 'bone' });
            for (const y of [4, 12]) pane(face(g, 'b', 6), 7, y, 5, 5); pane(face(g, 'b', 8), 21, 5, 4, 5, { frame: 'bone' });
            chimney(b, 17, 9, 14, 35, 4, BRICK); g.box(4, 0, 25, 9, 0, 27, 'stone1'); g.box(18, 0, 24, 23, 0, 26, 'stone1'); b.lamp(10, 10, 26);
            g.box(10, 9, 25, 10, 10, 26, 'lamp');
            fence(g, 'x', 11, 29, 29, { h: 3, rails: [2], wood: 'dark', rail: 'dark', every: 3 }); g.box(12, 0, 26, 16, 1, 27, 'leaf2');
            g.box(25, 0, 25, 28, 2, 26, 'leaf3');
        }
    },
    (b, look) => {
        const g = b.g, W = { frame: 'bone', sill: 'stone1' }, dark = u => (u * 7 + 3) % 5 === 0 ? 'glass' : 'lamp';
        if (look === 0) {
            // A brick terrace: two front doors, bay windows, chimney pots along the ridge.
            g.box(2, 0, 7, 29, 19, 23, BRICK); g.box(2, 0, 7, 29, 1, 23, 'stone3'); g.box(2, 18, 7, 29, 19, 23, 'concrete1');
            gable(g, 'x', 2, 6, 29, 24, 20, { rise: 1, run: 1, courses: i => Math.floor(i / 2) % 2 ? 'tile1' : 'slate', over: 0 });
            for (const x of [2, 15, 28]) {
                gable(g, 'x', x, 5, x + 1, 25, 20, { rise: 1, run: 1, courses: () => 'team', over: 0 });
                chimney(b, x === 2 ? 2 : x === 28 ? 26 : 14, 13, 20, 36, 4, BRICK);
            }
            const F = face(g, 'f', 23), B = face(g, 'b', 7);
            for (const x of [4, 17]) {
                door(F, x, 4, 8, 'team', 'bone', 1); F(x - 1, 10, x + 4, 11, 'lamp'); g.box(x - 1, 0, 24, x + 4, 0, 27, 'stone1');
                g.box(x - 1, 12, 24, x + 4, 12, 25, 'concrete1');
                g.box(x + 6, 0, 24, x + 10, 9, 25, 'brick2'); g.box(x + 6, 3, 24, x + 10, 8, 25, 'lamp'); g.box(x + 6, 9, 24, x + 10, 9, 25, 'ink');
                for (const u of [x + 6, x + 8, x + 10]) g.box(u, 3, 25, u, 8, 25, 'ink'); g.box(x + 6, 2, 24, x + 10, 2, 25, 'ink');
                pane(F, x, 13, 3, 4, W); pane(F, x + 7, 13, 3, 4, W);
                for (const u of [x, x + 6]) { pane(B, u, 13, 3, 4, { frame: 'bone' }); pane(B, u, 4, 3, 4, { frame: 'bone', light: dark(u) }); }
                b.lamp(x + 1, 10, 26);
            }
            for (const s of ['l', 'r']) { const S = face(g, s, s === 'l' ? 2 : 29); pane(S, 13, 5, 4, 5, { frame: 'bone' }); }
            fence(g, 'x', 9, 15, 29, { h: 4, rails: [3], wood: 'dark', rail: 'dark', every: 2 });
            fence(g, 'x', 22, 30, 29, { h: 4, rails: [3], wood: 'dark', rail: 'dark', every: 2 });
            // Washing in the back yard.
            g.box(3, 0, 2, 3, 9, 2, 'wood3'); g.box(27, 0, 2, 27, 9, 2, 'wood3'); g.box(3, 9, 2, 27, 9, 2, 'bone'); g.box(6, 5, 2, 9, 8, 2, 'white');
            g.box(12, 4, 2, 14, 8, 2, 'team'); g.box(17, 5, 2, 21, 8, 2, 'glass');
        } else if (look === 1) {
            // A tenement with a shop below, a fire escape and a water tank.
            g.box(5, 0, 5, 26, 28, 24, BRICK); g.box(4, 27, 4, 27, 28, 25, 'concrete1'); g.box(6, 28, 6, 25, 28, 23, 'slate'); g.box(5, 0, 5, 26, 1, 24, 'stone3');
            const F = face(g, 'f', 24), R = face(g, 'r', 26);
            door(F, 20, 4, 8, 'team', 'bone'); g.box(6, 2, 24, 17, 7, 24, 'lamp'); F(5, 8, 18, 8, 'ink'); F(5, 1, 18, 1, 'ink');
            for (const u of [5, 9, 14, 18]) F(u, 1, u, 8, 'ink');
            for (let i = 0; i < 3; i++) g.box(5, 10 - i, 25 + i, 18, 10 - i, 25 + i, strips(2, 'team', 'bone'));
            for (const y of [13, 21]) for (const u of [7, 14, 21]) pane(F, u, y, 4, 4, { ...W, light: dark(u + y) });
            for (const y of [4, 13, 21]) for (const u of [8, 17]) {
                pane(face(g, 'l', 5), u, y, 4, 4, { frame: 'bone', light: dark(u + y + 1) }); pane(R, u, y, 4, 4, { frame: 'bone', light: dark(u + y + 2) });
            }
            for (const u of [8, 19]) for (const y of [13, 21]) pane(face(g, 'b', 5), u, y, 4, 4, { frame: 'bone' });
            for (const y of [11, 19]) {
                g.box(27, y, 7, 29, y, 21, 'dark'); g.box(29, y + 3, 7, 29, y + 3, 21, 'iron'); for (const z of [7, 14, 21]) g.box(29, y, z, 29, y + 3, z, 'iron');
            }
            for (let i = 0; i < 8; i++) { g.box(28, 11 + i, 8 + i, 29, 11 + i, 9 + i, 'iron'); g.box(28, 3 + i, 20 - i, 29, 3 + i, 21 - i, 'iron'); }
            for (const [x, z] of [[8, 8], [13, 8], [8, 13], [13, 13]]) g.box(x, 29, z, x, 31, z, 'dark');
            round(g, 11, 11, 32, 38, drum(4), (x, y) => y === 33 || y === 37 ? 'iron' : 'wood1'); round(g, 11, 11, 39, 40, t => 4 - t * 2, 'team');
            chimney(b, 21, 7, 28, 36, 3, BRICK); g.box(17, 29, 15, 23, 30, 20, 'team'); g.box(18, 30, 16, 22, 30, 19, 'lamp'); b.lamp(11, 7, 27).lamp(20, 31, 17);
            crate(g, 1, 24, 4); barrel(g, 1, 19, 0, 'gun');
        } else {
            // A corner house under a steep mansard roof.
            g.box(5, 0, 5, 26, 17, 25, BRICK); g.box(5, 0, 5, 26, 1, 25, 'stone3'); g.box(4, 17, 4, 27, 17, 26, 'concrete1');
            g.box(5, 18, 5, 26, 26, 25, rows(3, 'slate', 'tile1')); g.box(6, 24, 6, 25, 28, 24, 'slate'); g.box(5, 27, 5, 26, 27, 25, 'copper');
            g.box(8, 28, 8, 23, 29, 22, 'team');
            const F = face(g, 'f', 25), R = face(g, 'r', 26), L = face(g, 'l', 5), B = face(g, 'b', 5);
            g.box(13, 0, 25, 18, 9, 25, 'ink'); door(F, 14, 4, 8, 'team', 'bone', 1); F(14, 9, 17, 10, 'lamp'); g.box(12, 0, 26, 19, 0, 28, 'stone1');
            for (const u of [6, 21]) pane(F, u, 4, 4, 5, W); for (const u of [6, 13, 21]) pane(F, u, 12, 4, 4, W);
            for (const S of [R, L, B]) for (const y of [4, 12]) for (const u of [8, 18]) pane(S, u, y, 4, y === 4 ? 5 : 4, { frame: 'bone', light: dark(u + y) });
            for (const x of [7, 14, 21]) {
                g.box(x - 1, 19, 24, x + 3, 24, 27, 'ink'); g.box(x, 20, 27, x + 2, 23, 27, 'lamp'); g.box(x - 1, 25, 24, x + 3, 25, 27, 'copper');
            }
            for (const z of [9, 18]) for (const s of [3, 27]) {
                g.box(s, 19, z - 1, s + 1, 24, z + 3, 'ink'); g.box(s === 3 ? 3 : 28, 20, z, s === 3 ? 3 : 28, 23, z + 2, 'lamp');
                g.box(s, 25, z - 1, s + 1, 25, z + 3, 'copper');
            }
            chimney(b, 7, 9, 28, 36, 4, BRICK); chimney(b, 20, 9, 28, 34, 4, BRICK); post(b, 28, 29, 11, 'dark');
            fence(g, 'x', 3, 11, 29, { h: 4, rails: [3], wood: 'dark', rail: 'dark', every: 2 }); g.box(5, 0, 27, 10, 2, 27, 'leaf2');
        }
    },
    (b, look) => {
        const g = b.g;
        if (look === 0) {
            // Two modules, one set across the other, with a lit seam between.
            slab(g, 5, 0, 7, 26, 0, 25, 3, 'dark'); slab(g, 3, 1, 5, 28, 12, 27, 3, 'ash'); slab(g, 3, 10, 5, 28, 10, 27, 3, 'dark');
            slab(g, 3, 2, 5, 28, 2, 27, 3, 'teamGlow');
            slab(g, 5, 13, 7, 26, 13, 25, 3, 'teamGlow'); slab(g, 7, 14, 2, 22, 25, 24, 3, 'ink'); slab(g, 7, 14, 2, 22, 14, 24, 3, 'dark');
            slab(g, 7, 23, 2, 22, 23, 24, 3, 'dark');
            const F = face(g, 'f', 27), U = face(g, 'f', 24), R = face(g, 'r', 28), L = face(g, 'l', 3);
            F(7, 3, 12, 9, 'dark'); F(8, 3, 11, 8, 'team'); F(9, 9, 10, 9, 'teamGlow'); F(15, 4, 24, 8, 'dark'); F(16, 5, 23, 7, 'lamp');
            g.box(6, 0, 28, 13, 0, 30, 'steel'); g.box(6, 0, 28, 6, 0, 30, 'teamGlow'); g.box(13, 0, 28, 13, 0, 30, 'teamGlow');
            U(10, 16, 19, 21, 'dark'); U(11, 17, 18, 20, 'lamp'); for (const S of [R, L, face(g, 'b', 5)]) { S(9, 4, 23, 8, 'dark'); S(10, 5, 22, 7, 'lamp'); }
            for (const [s, k] of [['r', 22], ['l', 7]]) { const S = face(g, s, k); S(6, 16, 19, 21, 'dark'); S(7, 17, 12, 20, 'lamp'); S(14, 17, 18, 20, 'screen'); }
            // Sun panels on the roof, a garden on the step.
            for (const z of [5, 12]) { g.box(9, 26, z, 20, 26, z + 5, 'dark'); g.box(10, 27, z, 19, 27, z + 4, 'glass'); g.box(10, 27, z + 2, 19, 27, z + 2, 'screen'); }
            g.box(9, 26, 19, 20, 26, 22, 'team');
            g.box(23, 13, 8, 27, 13, 24, 'soil1'); for (let z = 9; z < 24; z += 3) g.box(24, 14, z, 26, 14 + z % 2, z + 1, z % 2 ? 'leaf3' : 'leaf2');
            g.box(21, 26, 3, 21, 33, 3, 'steel'); g.set(21, 34, 3, 'teamGlow');
            b.lamp(20, 6, 29).lamp(15, 19, 26).lamp(9, 6, 29);
        } else if (look === 1) {
            // A dome that lets the evening in.
            round(g, 16, 14, 0, 1, drum(12.4), 'dark'); round(g, 16, 14, 2, 8, drum(13), (x, y) => y === 4 ? 'teamGlow' : y > 6 ? 'steel' : 'ash');
            round(g, 16, 14, 9, 20, t => [12, 12, 11, 10, 8.5, 6.5, 4][Math.floor(t * 6.9)], (x, y, z) => { const a = Math.floor((Math.atan2(x + .5 - 16, z + .5 - 14) + Math.PI) / Math.PI * 6 + .5); return y > 17 ? 'team' : a % 2 ? 'ink' : y > 15 ? 'dark' : 'glass'; });
            g.box(11, 0, 24, 20, 9, 29, 'steel'); g.box(10, 10, 23, 21, 10, 29, 'dark'); g.box(12, 11, 23, 19, 11, 28, 'team'); const F = face(g, 'f', 29);
            F(13, 0, 18, 8, 'dark'); F(14, 0, 17, 7, 'lamp'); F(13, 0, 13, 8, 'teamGlow'); F(18, 0, 18, 8, 'teamGlow');
            for (const x of [2, 26]) {
                g.box(x + 1, 0, 23, x + 1, 5, 23, 'steel');
                for (let i = 0; i < 5; i++) {
                    g.box(x - 1, 5 + i, 25 - i * 2, x + 4, 5 + i, 26 - i * 2, 'glass'); g.box(x + 1, 5 + i, 25 - i * 2, x + 1, 5 + i, 26 - i * 2, 'steel');
                }
                g.box(x - 1, 5, 26, x + 4, 5, 26, 'screen'); g.box(x - 1, 9, 17, x + 4, 9, 17, 'screen');
            }
            g.box(15, 21, 13, 16, 27, 14, 'steel'); g.box(14, 28, 12, 17, 29, 15, 'teamGlow'); b.lamp(16, 28, 14).lamp(16, 5, 30).lamp(16, 10, 14);
        } else {
            // Three pods round a mast.
            slab(g, 6, 0, 5, 25, 1, 24, 3, 'dark'); g.box(13, 0, 12, 18, 37, 17, 'gun'); for (const y of [2, 14, 26]) g.box(12, y, 11, 19, y, 18, 'teamGlow');
            const pod = (x0, y, z0, x1, z1, shell) => {
                slab(g, x0, y, z0, x1, y + 9, z1, 3, shell); slab(g, x0 + 1, y + 10, z0 + 1, x1 - 1, y + 10, z1 - 1, 3, 'team'); slab(g, x0, y, z0, x1, y, z1, 3, 'dark');
                for (const [s, k, a, c] of [['f', z1, x0, x1], ['b', z0, x0, x1], ['r', x1, z0, z1], ['l', x0, z0, z1]]) {
                    const S = face(g, s, k); S(a + 3, y + 3, c - 3, y + 7, 'dark'); S(a + 4, y + 4, c - 4, y + 6, s === 'b' ? 'screen' : 'lamp');
                }
            };
            pod(3, 3, 8, 22, 27, 'ash'); pod(12, 15, 3, 28, 19, 'ink'); pod(6, 27, 6, 21, 21, 'ash');
            g.box(8, 0, 28, 15, 0, 30, 'steel'); face(g, 'f', 27)(9, 3, 14, 10, 'dark'); face(g, 'f', 27)(10, 3, 13, 9, 'team'); g.box(9, 1, 28, 14, 1, 29, 'steel');
            g.box(9, 2, 28, 14, 2, 28, 'steel');
            g.box(23, 13, 22, 28, 13, 28, 'steel'); g.box(25, 0, 25, 26, 12, 26, 'gun'); g.box(24, 14, 23, 27, 14, 27, 'leaf2'); g.box(24, 15, 24, 26, 16, 26, 'leaf3');
            g.box(25, 13, 28, 25, 13, 28, 'teamGlow');
            g.box(13, 38, 13, 13, 43, 13, 'steel'); g.set(13, 44, 13, 'teamGlow'); g.box(15, 38, 10, 19, 38, 17, 'glass');
            b.lamp(12, 8, 29).lamp(20, 20, 21).lamp(13, 32, 23);
        }
    }
];

// ---------- Depot: where everything gathered ends up. A roof at the back, goods in the open, something to lift them with. ----------
// A heap of rough lumps, with a few that shine.
const heap = (g, cx, cz, r, h, a = 'ore1', shine = 'ore2') => g.fill(cx - r, 0, cz - r, cx + r - 1, h + 1, cz + r - 1, (x, y, z) => {
    const i = x >> 1, k = z >> 1, d = Math.hypot(i * 2 + 1 - cx, k * 2 + 1 - cz) / r, top = Math.round(h * (1 - d) + 1.6 * hash(i, k, 2));
    return d > 1 || y > top ? null : y === top && hash(i, k, 8) > .68 ? shine : a;
});
const sack = (g, x, z, y = 0, c = 'cloth') => { slab(g, x, y, z, x + 3, y + 2, z + 2, 1, c); g.box(x + 1, y + 3, z + 1, x + 2, y + 3, z + 1, 'leather'); };
const basket = (g, x, z, full = 'berry', y = 0) => {
    slab(g, x, y, z, x + 4, y + 2, z + 4, 1, 'thatch2'); g.box(x + 1, y + 3, z + 1, x + 3, y + 3, z + 3, full); g.set(x + 2, y + 4, z + 2, full);
};
const depot = [
    b => {
        // A leaning roof of hides, a drying line, and a tripod for hauling.
        const g = b.g;
        for (const [x, z, h] of [[3, 4, 12], [18, 4, 12], [3, 15, 21], [18, 15, 21]]) g.box(x, 0, z, x + 1, h, z + 1, 'wood2');
        for (let i = 0; i < 7; i++) g.box(2, 12 + Math.floor(i * 1.5), 2 + i * 2, 20, 13 + Math.floor(i * 1.5), 4 + i * 2, x => x > 8 && x < 14 ? 'team' : x === 8 || x === 14 ? 'bone' : i % 2 ? 'fur' : 'leather');
        g.box(2, 20, 15, 20, 20, 15, 'wood1');
        for (const x of [5, 9, 13, 16]) { g.box(x, 14, 15, x, 19, 15, 'bone'); g.box(x - 1, 11, 15, x + 1, 15, 15, x % 2 ? 'skin2' : 'brick1'); }
        basket(g, 5, 6); basket(g, 11, 5, 'wheat1'); basket(g, 11, 11, 'leaf3'); sack(g, 5, 12); g.box(16, 0, 6, 17, 8, 8, 'thatch2');
        logs(g, 'z', 3, 22, 15, 2, 2); logs(g, 'z', 5, 24, 13, 1, 1);
        g.box(22, 0, 1, 22, 9, 1, 'wood2'); g.box(29, 0, 1, 29, 9, 1, 'wood2');
        heap(g, 9, 25, 6, 5); heap(g, 19, 27, 3, 3, 'stone2', 'stone1');
        // The tripod, its rope, and what hangs from it.
        for (const [x, z] of [[23, 21], [30, 23], [25, 30]]) for (let y = 0; y < 26; y++) g.set(x + (26.5 - x) * y / 23, y, z + (24.5 - z) * y / 23, 'wood1');
        g.box(25, 21, 24, 27, 22, 25, 'thatch1'); g.box(26, 10, 24, 26, 20, 24, 'bone'); slab(g, 24, 5, 22, 28, 9, 26, 1, 'thatch2');
        slab(g, 25, 10, 23, 27, 10, 25, 1, 'crystal2'); g.set(26, 10, 24, 'bone');
        flag(b, 11, 31, 15, 9, 6); g.box(11, 21, 15, 11, 31, 15, 'wood1'); post(b, 15, 29, 7, 'wood3');
    },
    b => {
        // An open barn, a mast crane, and a cart waiting to be filled.
        const g = b.g;
        g.box(3, 0, 4, 21, 1, 17, RUBBLE); for (const x of [4, 12, 20]) for (const z of [5, 16]) g.box(x, 2, z, x + 1, 14, z, 'wood3');
        g.box(4, 2, 5, 20, 7, 5, strips(3, 'wood1', 'wood2')); g.box(4, 2, 5, 4, 5, 16, strips(3, 'wood1', 'wood2')); g.box(4, 14, 5, 21, 14, 5, 'wood3');
        g.box(4, 14, 16, 21, 14, 16, 'wood3');
        gable(g, 'x', 2, 2, 24, 19, 14, { rise: 2, courses: laid('thatch1', 'thatch2', 1), end: 'wood1', beam: 'wood3', ridge: 'team' });
        crate(g, 6, 7, 5, 2); crate(g, 6, 7, 4, 7); sack(g, 13, 7, 2); sack(g, 17, 8, 2, 'plaster'); sack(g, 15, 8, 5); barrel(g, 14, 12, 2);
        g.box(5, 2, 13, 9, 5, 15, 'thatch1'); g.box(11, 11, 17, 12, 13, 17, 'lamp'); g.box(11, 13, 17, 12, 13, 17, 'iron'); b.lamp(12, 10, 19);
        // Crane: a braced mast with a long arm, a log on its rope.
        g.box(24, 0, 20, 30, 1, 26, 'wood2'); g.box(26, 2, 22, 28, 30, 24, 'wood1'); g.box(26, 9, 22, 28, 10, 24, 'iron'); g.box(26, 20, 22, 28, 21, 24, 'iron');
        for (let i = 0; i < 7; i++) { g.set(27, 2 + i, 26 - Math.floor(i / 2), 'wood3'); g.set(27, 22 + i, 21 - i, 'wood3'); }
        g.box(27, 29, 6, 27, 30, 29, 'wood2'); g.box(26, 27, 26, 28, 30, 29, 'stone2'); g.box(27, 17, 7, 27, 28, 7, 'bone'); g.box(23, 13, 6, 30, 16, 8, 'bark1');
        g.box(27, 13, 6, 27, 16, 8, 'bone'); g.box(23, 14, 7, 23, 15, 7, 'plank'); g.box(30, 14, 7, 30, 15, 7, 'plank');
        logs(g, 'x', 22, 10, 8, 2, 2); logs(g, 'x', 2, 27, 13, 1, 1); heap(g, 7, 24, 5, 5);
        // The cart.
        g.box(13, 3, 21, 20, 3, 27, 'plank'); for (const z of [21, 27]) g.box(13, 4, z, 20, 5, z, 'team'); g.box(13, 4, 21, 13, 5, 27, 'team');
        g.box(14, 4, 22, 19, 5, 26, 'thatch2'); g.box(15, 6, 23, 18, 6, 25, 'thatch1');
        for (const z of [20, 28]) g.fill(14, 0, z, 18, 4, z, 'wood3', (x, y) => Math.hypot(x - 16, y - 2) < 2.5 && (x !== 16 || y !== 2));
        for (const z of [22, 26]) g.box(20, 3, z, 24, 3, z, 'wood2');
    },
    b => {
        // A brick warehouse with a hoist over its great door.
        const g = b.g;
        g.box(3, 0, 3, 24, 17, 20, BRICK); g.box(3, 0, 3, 24, 1, 20, 'stone2'); g.box(3, 9, 3, 24, 9, 20, 'stone1');
        gable(g, 'z', 2, 1, 22, 26, 18, { rise: 2, courses: laid('tile1', 'tile2', 1), over: 1, end: 'brick2', ridge: 'copper' });
        const F = face(g, 'f', 20); g.box(8, 2, 20, 19, 13, 20, 'wood3'); g.box(10, 2, 19, 17, 12, 20, 'empty'); g.box(10, 2, 18, 17, 12, 18, 'lamp');
        F(8, 14, 19, 14, 'bone', 0, 1); F(10, 2, 11, 12, 'team'); F(16, 2, 17, 12, 'team'); crate(g, 12, 18, 4, 2);
        pane(face(g, 'f', 21), 12, 20, 4, 4, { frame: 'bone', arch: true });
        for (const s of ['l', 'r']) for (const u of [6, 13]) pane(face(g, s, s === 'l' ? 3 : 24), u, 11, 4, 4, { frame: 'bone' });
        for (const u of [6, 17]) pane(face(g, 'b', 3), u, 11, 4, 4, { frame: 'bone' });
        g.box(13, 28, 18, 14, 29, 28, 'wood2'); g.box(13, 27, 23, 14, 27, 25, 'iron'); g.box(13, 17, 27, 13, 27, 27, 'bone'); crate(g, 11, 25, 5, 12);
        g.box(13, 12, 25, 13, 17, 29, 'bone');
        g.box(5, 0, 21, 22, 1, 24, 'wood1'); g.box(5, 1, 24, 22, 1, 24, 'wood3'); barrel(g, 5, 21, 2); barrel(g, 19, 21, 2, 'team'); b.lamp(14, 10, 24);
        logs(g, 'z', 4, 26, 14, 1, 2); logs(g, 'z', 3, 26, 12, 1, 1); heap(g, 6, 28, 3, 4); heap(g, 27, 25, 4, 5, 'ore1', 'crystal2'); crate(g, 16, 26, 4);
        g.box(3, 0, 25, 9, 1, 25, 'wood2'); g.box(22, 0, 29, 30, 1, 30, 'wood2'); post(b, 11, 29, 9, 'dark');
    },
    b => {
        // A round-roofed iron shed, a grain silo, a steel crane and freight boxes.
        const g = b.g, tin = strips(1, 'steel', 'iron');
        g.box(2, 0, 3, 19, 5, 21, tin);
        g.fill(2, 6, 3, 19, 14, 21, (x, y, z) => z > 9 && z < 15 ? 'team' : z % 3 ? 'steel' : 'iron', (x, y) => ((x + .5 - 11) / 9) ** 2 + ((y + .5 - 6) / 9) ** 2 <= 1);
        g.box(2, 0, 3, 19, 0, 21, 'concrete2');
        const F = face(g, 'f', 21); F(5, 0, 16, 10, 'dark'); g.box(6, 0, 19, 15, 9, 21, 'empty'); g.box(6, 0, 18, 15, 9, 18, 'lamp'); F(6, 8, 15, 9, 'team', -1);
        crate(g, 7, 17, 4, 0); g.box(12, 0, 18, 14, 5, 20, 'gun'); g.box(10, 12, 22, 11, 12, 23, 'dark'); g.box(10, 11, 23, 11, 11, 23, 'lamp'); b.lamp(10, 8, 24);
        round(g, 26, 8, 0, 21, drum(4.6), (x, y) => y % 6 === 5 ? 'iron' : y > 6 && y < 11 ? 'team' : 'ash'); round(g, 26, 8, 22, 25, t => 4.6 - t * 3.4, 'steel');
        g.box(26, 26, 7, 26, 27, 8, 'iron'); for (let y = 1; y < 22; y += 2) g.box(25, y, 13, 27, y, 13, 'iron'); g.box(24, 0, 13, 24, 23, 13, 'dark');
        g.box(28, 0, 13, 28, 23, 13, 'dark');
        for (const [x, y, z, c, d] of [[2, 0, 24, 'team', 'teamDark'], [2, 6, 25, 'copper', 'brick2']]) g.box(x, y, z, x + 10, y + 5, z + 5, (i, j) => j === y || j === y + 5 || i === x || i === x + 10 ? d : i % 2 ? c : d);
        // Crane: a lattice mast and jib, with a weight behind.
        g.box(23, 0, 21, 29, 1, 27, 'concrete1'); const lattice = (i, on) => on || i % 4 === 0 ? 'brass' : 'empty';
        g.fill(25, 2, 23, 27, 32, 25, (x, y, z) => lattice(y, x !== 26 && z !== 24)); g.box(24, 30, 26, 28, 33, 30, 'concrete2'); g.box(24, 27, 22, 28, 29, 26, 'team');
        g.box(25, 28, 22, 27, 28, 22, 'lamp');
        for (let z = 2; z < 23; z++) {
            g.box(25, 31, z, 27, 31, z, z % 4 ? x => x === 26 ? 'empty' : 'brass' : 'brass'); g.set(26, 33, z, 'brass'); if (z % 4 === 0) g.set(26, 32, z, 'brass');
        }
        g.box(26, 32, 23, 26, 36, 24, 'brass'); g.set(26, 37, 24, 'ember'); g.box(26, 28, 3, 26, 30, 3, 'dark');
        for (const [x, z] of [[18, 23], [20, 27], [16, 27]]) barrel(g, x, z, 0, 'gun'); heap(g, 21, 24, 2, 3, 'coal', 'dark');
    },
    b => {
        // Sealed boxes in a rack, a tank of light, and an arm that never sleeps.
        const g = b.g;
        slab(g, 1, 0, 1, 30, 0, 30, 3, 'gun'); g.box(3, 0, 27, 28, 0, 27, 'teamGlow'); g.box(27, 0, 4, 27, 0, 26, 'teamGlow');
        const boxes = [[2, 1, 2, 'ash'], [2, 9, 2, 'team'], [2, 1, 11, 'team'], [3, 9, 11, 'ink'], [2, 17, 5, 'ash']];
        for (const [x, y, z, c] of boxes) {
            slab(g, x, y, z, x + 15, y + 6, z + 7, 1, c); g.box(x + 1, y + 7, z + 1, x + 14, y + 7, z + 6, y === 17 ? 'team' : 'slate');
            if (y === 17) g.box(x + 6, y + 7, z + 1, x + 9, y + 7, z + 6, 'teamGlow'); const F = face(g, 'f', z + 7), R = face(g, 'r', x + 15);
            F(x + 3, y + 2, x + 12, y + 4, 'dark'); F(x + 4, y + 3, x + 8, y + 3, 'screen'); F(x + 11, y + 3, x + 11, y + 3, 'teamGlow');
            R(z + 2, y + 2, z + 5, y + 4, 'dark'); R(z + 3, y + 3, z + 4, y + 3, 'lamp');
        }
        // The tank: glass, with the level showing.
        round(g, 24, 8, 1, 3, drum(5.5), 'dark'); round(g, 24, 8, 4, 19, drum(4.5), (x, y) => y < 13 ? 'crystal1' : y === 13 ? 'ink' : 'glass');
        for (const [x, z] of [[19, 7], [28, 7], [23, 3], [23, 12]]) g.box(x, 4, z, x + (z === 7 ? 0 : 1), 19, z + (z === 7 ? 1 : 0), 'ink');
        round(g, 24, 8, 20, 22, drum(5.5), (x, y) => y === 21 ? 'teamGlow' : 'ash'); round(g, 24, 8, 23, 24, drum(3.4), 'team');
        // The arm.
        round(g, 24, 22, 1, 3, drum(4), 'ash'); round(g, 24, 22, 4, 4, drum(3), 'teamGlow'); g.box(22, 5, 20, 25, 20, 23, 'ink'); g.box(22, 11, 20, 25, 12, 23, 'dark');
        g.box(21, 20, 19, 26, 25, 24, 'team'); g.box(10, 21, 20, 20, 24, 23, 'ash'); g.box(10, 22, 23, 20, 22, 23, 'teamGlow'); g.box(8, 19, 19, 11, 26, 24, 'dark');
        g.box(9, 15, 21, 10, 18, 22, 'steel'); g.box(7, 14, 19, 12, 14, 24, 'dark');
        crate(g, 7, 19, 6, 8, 'ink', 'steel'); g.box(8, 14, 20, 11, 14, 23, 'dark'); g.box(9, 10, 24, 10, 11, 24, 'teamGlow'); slab(g, 5, 1, 20, 14, 1, 27, 2, 'dark');
        g.box(7, 1, 21, 12, 1, 26, 'screen'); for (const [x, z] of [[16, 24], [19, 28]]) crate(g, x, z - 3, 4, 1, 'ash', 'dark');
        b.lamp(24, 10, 14).lamp(10, 6, 25).lamp(10, 12, 21);
    }
];

// ---------- Farm: nearly flat, with lanes between the beds where three people can work. ----------
// Ploughed earth: ridges and furrows, painted flat.
const soil = (g, x0, z0, x1, z1, r = 3) => slab(g, x0, 0, z0, x1, 0, z1, r, x => Math.floor(x / 3) % 2 ? 'soil1' : 'soil2');
// A bed of corn along z, standing in blocks of slightly different height.
const corn = (g, x0, x1, z0, z1, h, s = 0) => {
    for (let z = z0, i = 0, d = x1 - x0 > 3 ? 3 : 2; z <= z1; z += d, i++) {
        const top = Math.round(h + 1.6 * Math.sin(z * .2 + s * 2.1)), mid = (x0 + x1) >> 1, e = Math.min(z + d - 1, z1);
        g.box(x0, 1, z, x1, top - 3, e, i % 2 ? 'wheat2' : 'leaf3'); g.box(x0, top - 2, z, x1, top - 1, e, 'wheat1');
        g.box(i % 2 ? x0 : mid + 1, top, z, i % 2 ? mid : x1, top, e, 'wheat1');
    }
};
// Plants on their own: a leafy head with something in the middle.
const plants = (g, x, z0, z1, step, leaf, head, h = 2) => {
    for (let z = z0, i = 0; z + 2 <= z1; z += step, i++) {
        const k = h - (hash(x, i, 6) > .7 ? 1 : 0); g.box(x, 1, z + 1, x + 2, k, z + 1, leaf); g.box(x + 1, 1, z, x + 1, k, z + 2, leaf);
        g.set(x + 1, k + 1, z + 1, head);
    }
};
const scarecrow = (g, x, z, hat = 'thatch1') => {
    g.box(x, 0, z, x, 12, z, 'wood2'); g.box(x - 4, 8, z, x + 4, 8, z, 'wood1'); g.box(x - 2, 4, z - 1, x + 2, 9, z + 1, 'team');
    g.box(x - 2, 5, z - 1, x + 2, 5, z + 1, 'leather'); for (const s of [-4, 3]) g.box(x + s, 7, z, x + s + 1, 8, z, 'thatch1');
    g.box(x - 1, 10, z - 1, x + 1, 12, z + 1, 'thatch2'); g.box(x - 2, 13, z - 2, x + 2, 13, z + 2, hat); g.box(x - 1, 14, z - 1, x + 1, 14, z + 1, hat);
};
const farm = [
    (b, look) => {
        // The first garden: whatever took root, inside a ring of sticks and bones.
        const g = b.g;
        soil(g, 5, 6, 41, 41, 8);
        plants(g, 9, 13, 37, 5, 'leaf3', look ? 'berry' : 'wheat1', 3); plants(g, 15, 9, 38, 5, 'leaf2', 'leaf3', 2); corn(g, 21, 23, 10, 24, 6, 1);
        corn(g, 26, 28, 14, 33, 7, 2); plants(g, 21, 28, 40, 4, 'leaf3', 'berry', 3); plants(g, 33, 10, 37, 5, 'leaf2', 'copper', 2);
        for (let i = 0; i < 26; i++) {
            const a = i / 26 * Math.PI * 2, x = Math.round(23.5 + Math.sin(a) * 20.4), z = Math.round(24 + Math.cos(a) * 20.4);
            if (i > 1 && i < 25) { g.box(x, 0, z, x, 4 + i % 3, z, i % 4 ? 'wood2' : 'bone'); if (i % 4 === 2) g.box(x, 4, z, x, 6, z, 'team'); }
        }
        // A painted stone keeps watch, beside a rack of drying grain.
        g.box(40, 0, 4, 44, 13, 7, 'stone2'); g.box(41, 14, 4, 43, 14, 7, 'stone1'); g.box(41, 9, 8, 43, 9, 8, 'team', 0); face(g, 'f', 7)(41, 5, 43, 11, 'team');
        face(g, 'f', 7)(42, 7, 42, 9, 'stone2'); g.box(41, 15, 5, 43, 15, 6, 'team');
        g.box(3, 0, 4, 3, 10, 4, 'wood2'); g.box(14, 0, 4, 14, 10, 4, 'wood2'); g.box(2, 9, 4, 15, 9, 4, 'wood1');
        for (const x of [5, 8, 11]) { g.box(x, 5, 3, x + 1, 8, 5, 'wheat1'); g.box(x, 8, 3, x + 1, 8, 5, 'leather'); }
        basket(g, 38, 38, 'wheat1'); basket(g, 32, 42); g.line(13, 0, 42, 17, 9, 42, 'wood1'); g.box(17, 9, 41, 19, 10, 42, 'stone1');
    },
    (b, look) => {
        // Ploughed strips behind a woven fence, a scarecrow, a stack of straw.
        const g = b.g;
        soil(g, 3, 5, 44, 42, 1);
        corn(g, 6, 9, 9, 39, 7, 1); corn(g, 12, 15, 9, 26, 8, 2); plants(g, 12, 30, 40, 4, 'leaf3', 'berry', 3); plants(g, 19, 8, 40, 5, 'leaf2', 'leaf3', 2);
        corn(g, 31, 34, 9, 39, 7, 4); plants(g, 38, 20, 40, 4, 'leaf3', look ? 'copper' : 'ink', 2);
        scarecrow(g, 26, 22);
        for (const [along, a0, a1, k] of [['x', 2, 45, 3], ['z', 3, 44, 2], ['z', 3, 44, 45], ['x', 2, 17, 44], ['x', 30, 45, 44]]) wattle(g, along, a0, a1, k, 3, 'team');
        round(g, 41, 11, 0, 11, t => t < .6 ? 4 : 4 - (t - .6) * 8, (x, y) => y % 4 === 3 ? 'thatch2' : 'thatch1'); g.box(41, 12, 11, 41, 15, 11, 'wood2');
        // The plough, left where the day ended.
        g.box(22, 2, 36, 23, 3, 41, 'wood1'); g.box(22, 0, 34, 23, 2, 35, 'iron'); g.line(22, 3, 41, 21, 7, 44, 'wood2'); g.line(23, 3, 41, 25, 7, 44, 'wood2');
        basket(g, 25, 35, 'wheat1'); post(b, 29, 44, 7, 'wood3');
    },
    (b, look) => {
        // Hedges and a stone wall, water let in through a sluice, and a tool shed.
        const g = b.g;
        soil(g, 3, 3, 44, 44, 1);
        g.box(24, 0, 3, 26, 0, 44, 'glass'); g.box(23, 0, 3, 23, 1, 44, 'stone2'); g.box(27, 0, 3, 27, 1, 44, 'stone2'); g.box(22, 0, 24, 28, 2, 27, 'plank');
        g.box(22, 1, 5, 28, 5, 5, 'wood2'); g.box(24, 1, 5, 26, 4, 5, 'iron'); g.box(25, 5, 5, 25, 9, 5, 'wood3'); g.box(24, 9, 5, 26, 9, 5, 'iron');
        corn(g, 6, 9, 20, 41, 8, 1); corn(g, 12, 15, 20, 41, 7, 2); plants(g, 18, 20, 42, 4, 'leaf3', 'leaf3', 2);
        plants(g, 30, 6, 42, 5, 'leaf2', look ? 'wheat1' : 'berry', 3);
        // Vines on wires.
        for (const x of [36, 41]) {
            for (const z of [7, 18, 29, 40]) g.box(x, 0, z, x, 7, z, 'wood2'); g.box(x, 7, 7, x, 7, 40, 'iron');
            for (let z = 8; z < 40; z += 4) if ((z - 8) % 11 !== 10) {
                g.box(x, 3, z, x + 1, 6, z + 2, z % 8 ? 'leaf3' : 'leaf2'); g.set(x + 1, 3, z + 1, 'berry').set(x + 1, 4, z + 2, 'berry');
            }
        }
        for (const [a, b0, c, d] of [[2, 2, 45, 2], [2, 2, 2, 45], [45, 2, 45, 45], [2, 45, 18, 45], [31, 45, 45, 45]]) {
            g.box(a, 0, b0, c, 2, d, STONE); g.box(a, 3, b0, c, 3, d, 'moss');
        }
        g.box(5, 0, 5, 16, 9, 14, strips(2, 'wood1', 'wood2')); g.box(5, 0, 5, 16, 1, 14, 'stone2');
        gable(g, 'x', 3, 3, 18, 16, 10, { rise: 1, courses: laid('team', 'team'), over: 1, end: 'wood1', ridge: 'teamDark' });
        door(face(g, 'f', 14), 7, 4, 7, 'wood3', 'ink'); pane(face(g, 'f', 14), 13, 4, 2, 3, { frame: 'ink' }); pane(face(g, 'r', 16), 8, 4, 3, 3, { frame: 'ink' });
        b.lamp(13, 6, 17);
        // Beehives.
        for (const x of [32, 38]) { slab(g, x, 1, 41, x + 3, 4, 43, 1, 'thatch1'); g.box(x + 1, 5, 42, x + 2, 5, 42, 'thatch2'); g.set(x + 1, 2, 43, 'night'); }
        basket(g, 19, 14, 'copper'); post(b, 29, 45, 8, 'dark');
    },
    (b, look) => {
        // Wide even rows, a long sprinkler on wheels, a tractor and its tank.
        const g = b.g;
        soil(g, 2, 2, 45, 45, 1);
        corn(g, 4, 8, 4, 43, 7, 1); corn(g, 13, 17, 4, 43, 7, 2); corn(g, 22, 26, 4, 27, 7, 3); plants(g, 31, 4, 26, 4, 'leaf3', look ? 'wheat1' : 'berry', 3);
        plants(g, 31, 32, 44, 4, 'leaf3', look ? 'wheat1' : 'berry', 3);
        // The sprinkler strides across the beds.
        for (const x of [10, 20, 29]) {
            g.line(x, 0, 14, x, 13, 17, 'iron'); g.line(x, 0, 20, x, 13, 17, 'iron');
            for (const z of [14, 20]) g.fill(x - 0, 0, z - 2, x + 1, 4, z + 2, 'rubber', (_, y, k) => Math.hypot(y - 2, k - z) < 2.5);
        }
        g.box(2, 13, 17, 35, 14, 18, x => Math.floor(x / 6) % 2 ? 'steel' : 'ink');
        for (let x = 4; x < 35; x += 4) { g.box(x, 11, 17, x, 12, 17, 'dark'); g.set(x, 10, 17, 'screen'); }
        g.box(35, 9, 17, 38, 14, 18, 'team');
        // The tank.
        for (const [x, z] of [[37, 14], [43, 14], [37, 20], [43, 20]]) g.box(x, 0, z, x, 9, z, 'dark');
        round(g, 40.5, 17.5, 10, 18, drum(4.6), (x, y) => y > 12 && y < 16 ? 'team' : 'steel'); round(g, 40.5, 17.5, 19, 21, t => 4.6 - t * 3.6, 'ash');
        // The tractor, lights on.
        g.box(25, 2, 33, 28, 6, 42, 'team'); g.box(25, 5, 40, 28, 6, 42, 'teamDark'); g.box(24, 7, 32, 29, 12, 36, 'dark'); g.box(25, 8, 32, 28, 11, 37, 'glass');
        g.box(24, 13, 31, 29, 13, 37, 'team'); g.box(28, 7, 39, 28, 10, 39, 'iron'); g.box(25, 3, 43, 28, 5, 43, 'dark'); g.set(25, 4, 43, 'lamp').set(28, 4, 43, 'lamp');
        for (const x of [22, 29]) {
            g.fill(x, 0, 31, x + 2, 7, 38, 'rubber', (_, y, z) => Math.hypot(y - 3.5, z - 34.5) < 3.9);
            g.fill(x, 2, 33, x + 2, 5, 36, 'brass', (_, y, z) => Math.hypot(y - 3.5, z - 34.5) < 1.8);
            g.box(x === 22 ? 23 : 29, 0, 39, x === 22 ? 24 : 30, 3, 42, 'rubber');
        }
        g.box(23, 1, 28, 30, 2, 30, 'iron'); for (let x = 23; x < 31; x += 2) g.box(x, 0, 29, x, 0, 29, 'steel'); b.lamp(26, 4, 45);
        fence(g, 'x', 2, 45, 2, { h: 4, rails: [2, 4], every: 14, wood: 'ash', rail: 'ash' });
        g.box(37, 0, 32, 44, 5, 40, (x, y, z) => Math.floor((z - 32) / 3) % 2 ? 'thatch1' : 'wheat1');
        g.box(39, 6, 33, 43, 9, 38, (x, y, z) => Math.floor((z - 32) / 3) % 2 ? 'wheat1' : 'thatch1'); post(b, 43, 43, 9, 'dark');
    },
    (b, look) => {
        // Racks of green under their own light, fed by thin glowing pipes.
        const g = b.g;
        slab(g, 1, 0, 1, 46, 0, 46, 4, x => x % 12 === 0 ? 'dark' : 'gun'); g.box(4, 0, 23, 43, 0, 24, 'teamGlow');
        const greens = ['leaf3', 'leaf2', look ? 'wheat1' : 'berry'];
        for (const [x, i] of [[4, 0], [14, 1], [28, 2], [38, 3]]) for (const [z0, z1] of [[4, 20], [27, 43]]) {
            for (const z of [z0, z1]) for (const u of [x, x + 5]) g.box(u, 0, z, u, 9, z, 'ink');
            g.box(x, 1, z0, x + 5, 2, z1, 'ash'); g.box(x + 1, 2, z0 + 1, x + 4, 2, z1 - 1, 'crystal2');
            for (let z = z0 + 1, k = 0; z + 2 < z1; z += 4, k++) g.box(x + 1, 3, z, x + 4, 4 + (k + i) % 2, z + 2, greens[(k + i) % 3]);
            g.box(x + 2, 8, z0 + 1, x + 3, 9, z1 - 1, 'teamGlow');
            g.box(x, 9, z0, x + 5, 9, z0, 'ink'); g.box(x, 9, z1, x + 5, 9, z1, 'ink');
        }
        // The mast that watches them, and the machine that tends them.
        slab(g, 21, 0, 21, 26, 2, 26, 1, 'ash'); g.box(23, 3, 23, 24, 15, 24, 'ink'); g.box(21, 16, 21, 26, 17, 26, 'team'); g.box(22, 18, 22, 25, 18, 25, 'teamGlow');
        for (const [x, z] of [[22, 20], [22, 27]]) g.box(x, 12, z, x + 3, 14, z, 'screen'); g.box(23, 13, 21, 24, 13, 26, 'dark');
        for (const z of [2, 45]) { g.box(5, 1, z, 42, 1, z, 'crystal1'); } slab(g, 22, 0, 33, 26, 1, 39, 1, 'dark'); g.box(22, 2, 34, 26, 4, 38, 'team');
        g.box(23, 5, 35, 25, 6, 37, 'ash'); g.box(23, 3, 39, 25, 4, 39, 'screen'); g.box(21, 0, 34, 21, 2, 38, 'rubber'); g.box(27, 0, 34, 27, 2, 38, 'rubber');
        g.box(24, 7, 36, 24, 9, 36, 'steel'); g.set(24, 10, 36, 'teamGlow');
        g.box(22, 1, 7, 25, 8, 13, 'ink'); g.box(22, 9, 7, 25, 9, 13, 'team'); face(g, 'f', 13)(23, 3, 24, 7, 'screen');
        b.lamp(24, 12, 24).lamp(8, 8, 14).lamp(41, 8, 14).lamp(8, 8, 35).lamp(41, 8, 35);
    }
];

// ---------- Barracks: quarters at the back, a yard to train in at the front. ----------
const target = (g, x, z, y = 5, stand = 'wood2') => {
    g.fill(x - 4, y - 4, z, x + 4, y + 4, z + 1, (i, j) => { const d = Math.hypot(i - x, j - y); return d < 1.5 ? 'berry' : d < 2.7 ? 'ink' : d < 3.7 ? 'team' : 'thatch1'; }, (i, j) => Math.hypot(i - x, j - y) < 4.6);
    for (const s of [-3, 3]) g.line(x + s, 0, z - 2, x + s, y - 2, z - 1, stand);
};
const shield = (F, u, y) => {
    F(u - 2, y - 1, u + 2, y + 1, 'teamDark', 1); F(u - 1, y - 2, u + 1, y + 2, 'teamDark', 1); F(u - 1, y - 1, u + 1, y + 1, 'team', 1); F(u, y, u, y, 'brass', 2);
};
// Weapons leaning in a rack.
const rack = (g, x0, x1, z, tip = 'steel', h = 10) => {
    for (const x of [x0, x1]) g.box(x, 0, z, x, 6, z, 'wood3'); g.box(x0, 5, z, x1, 5, z, 'wood3'); g.box(x0, 1, z, x1, 1, z + 1, 'wood3');
    for (let x = x0 + 2; x < x1; x += 2) { g.box(x, 1, z + 1, x, h - 2 + x % 3, z + 1, 'plank'); g.box(x, h - 1 + x % 3, z + 1, x, h + 1 + x % 3, z + 1, tip); }
};
const dummy = (g, x, z, head = 'thatch1') => {
    g.box(x, 0, z, x, 3, z, 'wood2'); g.box(x - 2, 3, z - 1, x + 2, 8, z + 1, 'thatch2'); g.box(x - 2, 5, z - 1, x + 2, 6, z + 1, 'team');
    g.box(x - 5, 7, z, x + 5, 7, z, 'wood1'); g.box(x - 1, 9, z - 1, x + 1, 11, z + 1, head);
};
const merlons = (g, x0, z0, x1, z1, y, c, w = 3, h = 2) => g.fill(x0, y, z0, x1, y + h - 1, z1, c, (x, _, z) => (x === x0 || x === x1 || z === z0 || z === z1) && ((x === x0 || x === x1 ? z - z0 : x - x0) % (w * 2) < w || ((x === x0 || x === x1) && (z === z0 || z === z1))));
const sandbags = (g, along, a0, a1, k, high = 2) => {
    for (let r = 0; r < high; r++) for (let a = a0 + r % 2 * 2, i = r; a + 3 <= a1; a += 4, i++) along === 'x' ? g.box(a, r * 2, k, a + 3, r * 2 + 1, k + 2, i % 2 ? 'sand' : 'cloth') : g.box(k, r * 2, a, k + 2, r * 2 + 1, a + 3, i % 2 ? 'sand' : 'cloth');
};
const barracks = [
    b => {
        // A long lodge behind a ring of sharpened stakes; a skull on a pole counts who comes home.
        const g = b.g;
        stakes(g, 'x', 4, 43, 3, 12, ['wood1', 'wood2', 'bark1']); stakes(g, 'z', 5, 30, 3, 10, ['wood1', 'wood2', 'bark1']);
        stakes(g, 'z', 5, 24, 43, 10, ['wood1', 'wood2', 'bark1']);
        gable(g, 'x', 8, 6, 39, 25, 3, { courses: HIDE, over: 3, end: 'thatch2' }); g.box(10, 0, 7, 37, 2, 24, RUBBLE);
        const over = (x0, x1, c) => g.fill(x0, 3, 5, x1, 24, 26, c, (x, y, z) => g.get(x, y, z) > 0);
        over(13, 17, 'team'); over(30, 34, 'team'); for (const x of [12, 18, 29, 35]) over(x, x, 'bone');
        g.box(7, 17, 15, 40, 18, 16, 'wood2'); for (const x of [8, 39]) { g.line(x, 3, 6, x, 23, 19, 'wood1'); g.line(x, 3, 25, x, 23, 12, 'wood1'); }
        g.box(20, 0, 24, 27, 11, 27, 'thatch2'); g.box(21, 0, 25, 26, 9, 27, 'empty'); g.box(21, 0, 24, 26, 9, 24, 'ember'); g.box(22, 0, 24, 25, 6, 24, 'fire');
        g.box(19, 12, 24, 28, 12, 28, 'leather'); b.lamp(23, 5, 27).puff(23, 18, 15);
        for (const s of [0, 1]) {
            const x = s ? 29 : 18, d = s ? 1 : -1; g.line(x, 0, 29, x + d, 7, 29, 'bone', .9); g.line(x + d, 7, 29, x - d * 2, 15, 28, 'bone', .8);
        }
        // The yard: a straw target, clubs in a rack, a post to hit, a fire.
        target(g, 39, 32, 6); rack(g, 6, 16, 31, 'stone1', 7); dummy(g, 12, 40); g.box(33, 0, 41, 34, 10, 42, 'bark1'); g.box(32, 4, 40, 35, 7, 43, 'leather');
        ring(g, 24, 38, 4, 2); flames(g, 24, 0, 38, 2.6, 8); b.lamp(24, 4, 38);
        g.box(42, 0, 41, 43, 20, 42, 'wood2'); g.box(40, 12, 41, 45, 13, 41, 'wood1'); g.box(41, 21, 40, 44, 24, 43, 'bone'); g.box(42, 20, 43, 43, 20, 43, 'bone');
        g.set(41, 22, 43, 'night').set(44, 22, 43, 'night');
        for (const [x, d] of [[40, -1], [45, 1]]) { g.set(x, 24, 41, 'bone').set(x + d, 25, 41, 'bone').set(x + d, 26, 41, 'bone'); }
        const hide = new Grid(6, 8, 1); hide.fill(0, 0, 0, 5, 7, 0, (x, y) => y > 5 ? 'teamDark' : 'team', (x, y) => y > 1 || x % 3 === 1 || (y > 0 && x % 3 !== 2));
        b.part('flag', hide, [3, 8, .5], [43, 12, 42.5]);
        for (const [x, z] of [[4, 34], [4, 38], [44, 28]]) g.box(x, 0, z, x + 1, 8, z + 1, 'wood1').box(x, 9, z, x + 1, 9, z + 1, 'team');
    },
    b => {
        // A palisade, a hall hung with shields, and a watch stand.
        const g = b.g;
        stakes(g, 'x', 2, 45, 2, 11); stakes(g, 'z', 4, 44, 2, 11); stakes(g, 'z', 16, 44, 44, 11); stakes(g, 'x', 4, 15, 43, 9); stakes(g, 'x', 33, 44, 43, 9);
        for (const x of [16, 31]) { g.box(x - 1, 0, 42, x + 1, 17, 44, 'wood3'); g.box(x - 1, 18, 42, x + 1, 19, 44, 'team'); } g.box(14, 14, 43, 33, 15, 43, 'wood3');
        g.box(20, 8, 43, 27, 13, 43, 'team'); g.fill(20, 8, 43, 27, 13, 43, 'ink', (x, y) => [y - 9, y - 10].includes(Math.floor(Math.abs(x - 23.5))));
        timber(g, 7, 3, 6, 31, 13, 20, 'plaster', 'wood3', 6); g.box(7, 0, 6, 31, 2, 20, RUBBLE);
        gable(g, 'x', 5, 3, 33, 23, 13, { courses: laid('thatch1', 'thatch2', 0, 1), beam: 'wood3', ridge: 'wood3', fringe: true });
        for (const x of [4, 34]) { g.line(x, 28, 12, x, 33, 8, 'wood3'); g.line(x, 28, 14, x, 33, 18, 'wood3'); }
        const F = face(g, 'f', 20); door(F, 17, 5, 9, 'wood2', 'wood3'); for (const u of [11, 27]) shield(F, u, 7); b.lamp(14, 9, 22).lamp(24, 9, 22);
        for (const u of [14, 24]) { F(u, 7, u, 8, 'iron', 1); F(u, 9, u, 10, 'fire', 1); } g.box(14, 0, 21, 24, 0, 24, 'stone1'); pane(face(g, 'l', 7), 11, 6, 4, 4);
        // The watch stand.
        for (const x of [35, 42]) for (const z of [5, 12]) g.box(x, 0, z, x + 1, 32, z + 1, 'wood2'); g.box(34, 19, 4, 44, 20, 14, 'wood1');
        for (const z of [4, 14]) g.box(34, 23, z, 44, 24, z, 'plank'); g.box(34, 23, 4, 34, 24, 14, 'plank'); g.box(44, 23, 4, 44, 24, 14, 'plank');
        g.box(36, 21, 4, 42, 22, 4, 'team'); g.box(36, 21, 14, 42, 22, 14, 'team');
        hip(g, 32, 2, 46, 16, 33, { rise: 2, run: 2, courses: laid('thatch1', 'thatch2', 1) }); g.box(39, 41, 9, 39, 51, 9, 'wood3'); flag(b, 39, 51, 9, 8, 6);
        for (const x of [37, 40]) g.box(x, 0, 16, x, 21, 16, 'wood3'); for (let y = 2; y < 20; y += 3) g.box(37, y, 16, 40, y, 16, 'plank');
        for (let i = 0; i < 8; i++) { g.set(37 + i % 6, 3 + i, 13, 'wood3'); g.set(41 - i % 6, 3 + i, 13, 'wood3'); } b.lamp(39, 23, 14);
        g.box(38, 25, 13, 40, 27, 14, 'lamp');
        // The yard.
        slab(g, 14, 0, 26, 33, 0, 40, 2, 'sand'); target(g, 38, 24, 7); target(g, 38, 34, 6); dummy(g, 19, 33, 'iron'); dummy(g, 29, 31, 'iron');
        rack(g, 5, 13, 30, 'iron', 11); barrel(g, 6, 36); barrel(g, 10, 37); crate(g, 5, 23, 5); basket(g, 34, 39, 'ink');
    },
    b => {
        // A stone keep over a walled yard, a cannon at its gate.
        const g = b.g;
        g.box(5, 0, 4, 29, 27, 22, STONE); g.box(4, 0, 3, 30, 2, 23, 'stone3'); g.box(4, 26, 3, 30, 28, 23, 'stone1'); merlons(g, 4, 3, 30, 23, 29, 'stone1');
        g.box(6, 28, 5, 28, 28, 21, 'slate');
        for (const [x, z] of [[4, 3], [30, 3], [4, 23], [30, 23]]) {
            const a = x === 4 ? 3 : 27, c = z === 3 ? 2 : 20; g.box(a, 0, c, a + 4, 31, c + 4, STONE); g.box(a - 1, 32, c - 1, a + 5, 33, c + 5, 'stone1');
            hip(g, a - 1, c - 1, a + 5, c + 5, 34, { rise: 3, run: 1, courses: laid('tile1', 'tile2', 1) });
        }
        const F = face(g, 'f', 22); g.box(13, 3, 23, 21, 13, 24, 'stone1'); g.box(14, 3, 24, 20, 12, 24, 'dark'); g.box(15, 3, 24, 19, 11, 24, 'team');
        g.box(17, 3, 24, 17, 11, 24, 'wood3'); for (let i = 0; i < 3; i++) g.box(13, 0, 25 + i, 21, 2 - i, 25 + i, 'stone2');
        for (const u of [9, 25]) {
            F(u - 1, 9, u + 1, 23, 'team', 1); F(u - 1, 8, u - 1, 8, 'team', 1); F(u + 1, 8, u + 1, 8, 'team', 1); F(u - 1, 14, u + 1, 16, 'ink', 1);
            F(u - 2, 24, u + 2, 24, 'brass', 1);
        }
        for (const u of [14, 19]) pane(F, u, 17, 2, 5, { frame: 'stone1', bars: false, arch: true });
        for (const s of ['l', 'r', 'b']) for (const u of s === 'b' ? [12, 21] : [9, 15]) for (const y of [8, 17]) pane(face(g, s, s === 'b' ? 4 : s === 'l' ? 5 : 29), u, y, 2, 5, { frame: 'stone1', bars: false });
        g.box(17, 29, 12, 17, 44, 12, 'dark'); flag(b, 17, 45, 12, 13, 8, 3); b.lamp(17, 10, 27).lamp(12, 9, 25).puff(24, 32, 8); g.box(23, 28, 7, 26, 33, 10, 'brick1');
        // A long shed for the men against the wall, then the yard wall.
        g.box(31, 0, 5, 44, 11, 20, BRICK); g.box(31, 0, 5, 44, 1, 20, 'stone3');
        gable(g, 'z', 3, 29, 22, 46, 12, { rise: 2, courses: laid('tile1', 'tile2', 0), over: 1, end: 'brick2', ridge: 'copper' });
        const S = face(g, 'f', 20), R = face(g, 'r', 44); door(S, 33, 4, 8, 'team', 'bone'); pane(S, 40, 5, 3, 4, { frame: 'bone' });
        for (const u of [8, 14]) pane(R, u, 4, 3, 5, { frame: 'bone' });
        for (const [x0, z0, x1, z1] of [[2, 24, 4, 45], [43, 22, 45, 45], [2, 43, 15, 45], [32, 43, 45, 45]]) {
            g.box(x0, 0, z0, x1, 7, z1, STONE); merlons(g, x0, z0, x1, z1, 8, 'stone1', 2, 2);
        }
        for (const x of [14, 31]) {
            g.box(x, 0, 41, x + 3, 12, 45, STONE); g.box(x - 1, 13, 40, x + 4, 14, 46, 'stone1'); g.box(x, 15, 41, x + 3, 15, 45, 'team');
            g.box(x + 1, 16, 42, x + 2, 18, 44, 'lamp'); g.box(x, 19, 41, x + 3, 19, 45, 'dark'); b.lamp(x + 1, 16, 46);
        }
        // The cannon, shot, targets.
        g.rod('z', 27, 38, 24, 5.5, 1.9, 'gun'); g.rod('z', 30, 31, 24, 5.5, 2.4, 'brass'); g.rod('z', 37, 38, 24, 5.5, 2.4, 'brass');
        g.box(22, 2, 25, 25, 3, 32, 'wood1');
        for (const x of [20, 26]) g.fill(x, 0, 28, x + 1, 6, 34, 'wood3', (_, y, z) => { const d = Math.hypot(y - 3, z - 31); return d < 3.4 && (d > 2.1 || y === 3 || z === 31); });
        for (const [x, z] of [[29, 34], [31, 34], [30, 36]]) g.box(x, 0, z, x + 1, 1, z + 1, 'coal'); g.box(30, 2, 35, 31, 3, 36, 'coal'); target(g, 38, 27, 6);
        dummy(g, 10, 33, 'iron'); rack(g, 33, 41, 38, 'steel', 9); barrel(g, 6, 39, 0, 'team'); barrel(g, 10, 39);
    },
    b => {
        // A brick casern, a bunker with a slit of light, a rifle range and the colours on a tall pole.
        const g = b.g;
        g.box(4, 0, 4, 43, 19, 18, BRICK); g.box(4, 0, 4, 43, 1, 18, 'stone3'); g.box(3, 10, 3, 44, 10, 19, 'concrete1'); g.box(3, 19, 3, 44, 20, 19, 'concrete1');
        gable(g, 'x', 3, 3, 44, 19, 21, { rise: 1, run: 1, courses: i => i > 1 && i < 4 ? 'team' : i % 3 ? 'slate' : 'dark', over: 0 });
        g.box(17, 0, 18, 30, 25, 21, BRICK); g.box(17, 0, 18, 30, 1, 21, 'stone3'); g.box(16, 26, 17, 31, 27, 22, 'concrete1');
        gable(g, 'z', 10, 16, 22, 31, 28, { rise: 1, run: 1, courses: i => i > 5 ? 'team' : i % 3 ? 'slate' : 'dark', over: 1, end: 'brick2' });
        g.box(16, 10, 18, 31, 10, 22, 'concrete1');
        const F = face(g, 'f', 18), M = face(g, 'f', 21), B = face(g, 'b', 4); door(M, 21, 6, 8, 'team', 'bone', 1); g.box(19, 0, 22, 28, 0, 25, 'stone1');
        M(21, 10, 26, 11, 'lamp'); pane(M, 19, 14, 3, 6, { frame: 'bone', arch: true }); pane(M, 26, 14, 3, 6, { frame: 'bone', arch: true });
        M(23, 15, 24, 24, 'team', 1); M(22, 18, 25, 21, 'team', 1); M(23, 19, 24, 20, 'ink', 2);
        for (const u of [6, 11, 33, 38]) for (const y of [4, 13]) pane(F, u, y, 3, 4, { frame: 'bone' });
        for (let u = 7; u < 42; u += 6) for (const y of [4, 13]) pane(B, u, y, 3, 4, { frame: 'bone', light: (u + y) % 5 ? 'lamp' : 'glass' });
        for (const s of ['l', 'r']) for (const y of [4, 13]) for (const u of [7, 12]) pane(face(g, s, s === 'l' ? 4 : 43), u, y, 3, 4, { frame: 'bone' });
        chimney(b, 8, 9, 20, 35, 4, BRICK); chimney(b, 36, 9, 20, 35, 4, BRICK); b.lamp(23, 11, 24);
        // The bunker.
        slab(g, 3, 0, 29, 18, 7, 42, 3, 'concrete1'); slab(g, 4, 8, 30, 17, 9, 41, 3, 'concrete2'); slab(g, 6, 10, 32, 15, 10, 39, 3, 'team');
        face(g, 'f', 42)(6, 5, 15, 6, 'dark', 0); face(g, 'f', 42)(7, 5, 14, 5, 'lamp', 0); face(g, 'r', 18)(33, 5, 38, 6, 'dark'); g.box(9, 5, 43, 9, 5, 45, 'gun');
        sandbags(g, 'x', 2, 18, 43, 2); b.lamp(11, 5, 45); g.box(8, 11, 34, 9, 12, 35, 'iron');
        // The pole, the range, the crates.
        slab(g, 22, 0, 31, 26, 1, 35, 1, 'concrete1'); g.box(24, 2, 33, 24, 40, 33, 'steel'); g.set(24, 41, 33, 'brass'); flag(b, 24, 40, 33, 11, 7, 0);
        sandbags(g, 'z', 25, 44, 42, 3);
        for (const z of [28, 34, 40]) {
            g.box(38, 1, z - 2, 38, 10, z + 2, (x, y, k) => Math.abs(k - z) > 1 && y > 8 ? 'empty' : y > 4 && y < 8 && Math.abs(k - z) < 2 ? 'team' : 'ink');
            g.box(39, 0, z, 39, 6, z, 'wood3');
        }
        sandbags(g, 'z', 27, 42, 28, 1);
        crate(g, 32, 24, 5, 0, 'moss', 'gun'); crate(g, 33, 24, 4, 5, 'moss', 'gun'); for (const x of [20, 29]) post(b, x, 44, 11, 'dark');
        g.box(5, 0, 22, 14, 6, 23, 'wood1'); g.box(5, 7, 22, 14, 7, 23, 'wood3');
    },
    b => {
        // The garrison: sloping plates round a lit gate, and targets made of light.
        const g = b.g;
        slab(g, 1, 0, 1, 46, 0, 46, 5, 'gun'); g.box(8, 0, 25, 39, 0, 25, 'teamGlow'); for (const x of [8, 39]) g.box(x, 0, 25, x, 0, 43, 'teamGlow');
        for (let i = 0; i < 22; i++) {
            const s = Math.floor(Math.max(0, i - 6) / 3);
            slab(g, 4 + s, 1 + i, 3 + s, 43 - s, 1 + i, 22 - s, 4, i === 6 ? 'dark' : i === 7 ? 'teamGlow' : i < 6 ? 'slate' : 'ash');
        }
        slab(g, 11, 23, 9, 36, 24, 15, 2, 'team'); slab(g, 13, 25, 10, 34, 25, 14, 1, 'dark');
        // Armoured fins.
        for (const x of [4, 12, 32, 40]) {
            for (let i = 0; i < 27; i++) { const s = Math.floor(i / 4); g.box(x, 1 + i, 22 - s, x + 3, 1 + i, 25 - s, i > 23 ? 'team' : 'ink'); }
            g.box(x + 1, 4, 25, x + 2, 4, 25, 'teamGlow');
        }
        for (const x of [4, 40]) for (let i = 0; i < 25; i++) { const s = Math.floor(i / 4); g.box(x, 1 + i, 1 + s, x + 3, 1 + i, 3 + s, 'ink'); }
        // The gate.
        g.box(17, 1, 20, 30, 15, 26, 'dark'); g.box(18, 16, 19, 29, 17, 26, 'ink'); g.box(19, 1, 24, 28, 13, 26, 'empty');
        g.box(19, 1, 23, 28, 13, 23, (x, y) => y % 4 === 1 ? 'team' : 'gun'); g.box(19, 1, 23, 28, 3, 23, 'lamp');
        for (const x of [18, 29]) g.box(x, 2, 26, x, 14, 26, 'teamGlow'); g.box(20, 16, 27, 27, 17, 27, 'team'); b.lamp(23, 5, 28);
        for (const [u, w] of [[6, 5], [17, 13], [36, 5]]) { g.box(u, 11, 2, u + w, 14, 5, 'dark'); g.box(u + 1, 12, 2, u + w - 1, 13, 2, 'lamp'); }
        // Screens to shoot at, blocks to hide behind, a rack that charges.
        for (const [x, z] of [[12, 40], [23, 43], [35, 40]]) {
            slab(g, x - 2, 1, z - 1, x + 2, 1, z + 1, 1, 'dark'); g.box(x, 2, z, x, 2, z, 'teamGlow');
            g.box(x - 2, 3, z, x + 2, 9, z, (i, y) => Math.max(Math.abs(i - x), Math.abs(y - 6)) === 1 ? 'teamGlow' : 'screen');
            g.box(x - 1, 10, z, x + 1, 12, z, 'screen');
        }
        for (const [x, z, h] of [[12, 31, 4], [28, 34, 6], [18, 35, 3]]) {
            slab(g, x, 1, z, x + 6, h, z + 3, 1, 'ash'); slab(g, x, h + 1, z, x + 6, h + 1, z + 3, 1, 'dark'); g.box(x + 1, 2, z + 3, x + 5, 2, z + 3, 'teamGlow');
        }
        g.box(41, 1, 28, 43, 8, 40, 'dark'); g.box(41, 9, 28, 43, 9, 40, 'team');
        for (let z = 29; z < 40; z += 3) { g.box(40, 2, z, 40, 7, z + 1, 'ink'); g.set(40, 5, z, 'teamGlow'); } b.lamp(39, 5, 34);
        // The emblem that turns above it all.
        round(g, 23.5, 12.5, 26, 27, drum(3), 'ink'); g.box(22, 28, 11, 24, 28, 13, 'teamGlow'); b.lamp(23, 33, 12);
        const sign = new Grid(11, 13, 3);
        sign.fill(0, 0, 0, 10, 12, 2, (x, y, z) => { const d = Math.max(Math.abs(x - 5), Math.abs(x - 5) + 6 - y); return d > 5 ? null : d > 4 || y === 12 ? 'teamGlow' : z !== 1 ? null : Math.abs(x - 5) < 1 || y === 7 ? 'teamGlow' : 'gun'; });
        b.part('spin', sign, [5.5, 0, 1.5], [23.5, 31, 12.5], .8);
    }
];

// ---------- Library: where people sit and think. ----------
const scrolls = (F, u, y, w, h) => {
    F(u - 1, y - 1, u + w, y + h, 'wood3');
    F(u, y, u + w - 1, y + h - 1, (x, j, z) => (j - y) % 3 === 2 ? 'wood3' : ['bone', 'team', 'copper', 'bone', 'glass'][Math.floor(hash(x + z, Math.floor((j - y) / 3), 4) * 5)]);
};
const bench = (g, x, z, w = 6) => {
    g.box(x, 2, z, x + w - 1, 2, z + 1, 'plank'); g.box(x, 0, z, x, 1, z + 1, 'wood3'); g.box(x + w - 1, 0, z, x + w - 1, 1, z + 1, 'wood3');
};
const column = (g, x, z, y0, y1, c = 'ink', foot = 'stone1') => {
    slab(g, x, y0, z, x + 3, y1, z + 3, 1, c); g.box(x, y0, z, x + 3, y0 + 1, z + 3, foot); g.box(x, y1 - 1, z, x + 3, y1, z + 3, foot);
};
const library = [
    b => {
        // Standing stones, each with something worth remembering painted on it.
        const g = b.g;
        round(g, 24, 24, 0, 0, drum(19), 'soil1'); round(g, 24, 24, 0, 0, drum(8), 'stone3');
        for (let i = 0; i < 8; i++) {
            const a = (i + .5) / 8 * Math.PI * 2, x = Math.round(24 + Math.sin(a) * 16), z = Math.round(23 + Math.cos(a) * 15), h = 17 + Math.round(hash(i, 1) * 9), w = 3;
            slab(g, x - w, 0, z - 2, x + w - 1, h, z + 1, 1, 'stone1'); slab(g, x - w + 1, h + 1, z - 2, x + w - 2, h + 2, z, 1, 'stone2');
            g.box(x - w, 0, z - 2, x + w - 1, 1, z + 1, 'moss');
            for (const F of [face(g, 'f', z + 1), face(g, 'b', z - 2)]) {
                if (i % 3 === 0) { F(x - 2, 8, x + 1, 13, 'team'); F(x - 1, 9, x, 12, 'stone1'); } else if (i % 3 === 1) { F(x - 1, 6, x, 14, 'team'); F(x - 2, 12, x + 1, 12, 'team'); F(x - 2, 9, x + 1, 9, 'team'); } else for (let k = 0; k < 4; k++) F(x - 2 + k % 2, 6 + k * 2, x + k % 2, 6 + k * 2, 'team');
            }
        }
        g.box(12, 24, 5, 36, 27, 9, 'stone2'); g.box(13, 28, 5, 35, 28, 8, 'moss');
        ring(g, 24, 24, 4.5, 2); flames(g, 24, 0, 24, 3, 11); for (const [x, z] of [[14, 24], [33, 25], [24, 34]]) slab(g, x, 0, z, x + 4, 2, z + 2, 1, 'wood2');
        b.lamp(24, 6, 24).puff(24, 10, 24);
        g.box(30, 1, 31, 33, 1, 34, 'fur'); basket(g, 16, 32, 'ember'); g.box(17, 1, 17, 18, 4, 18, 'bone');
    },
    b => {
        // A scriptorium: a tall hall, a covered walk, desks by the light and a bell.
        const g = b.g;
        timber(g, 7, 3, 6, 40, 15, 21, 'plaster', 'wood3', 7); g.box(6, 0, 5, 41, 2, 22, RUBBLE);
        gable(g, 'x', 4, 3, 43, 24, 16, { courses: laid('thatch1', 'thatch2', 0), beam: 'wood3', ridge: 'team', fringe: true });
        const F = face(g, 'f', 21), B = face(g, 'b', 6); for (const u of [10, 33]) pane(F, u, 5, 5, 7, { arch: true }); door(F, 21, 6, 9, 'team', 'wood3', 3);
        for (const u of [11, 22, 33]) pane(B, u, 6, 4, 6, { arch: true }); for (const s of ['l', 'r']) pane(face(g, s, s === 'l' ? 7 : 40), 11, 6, 5, 6, { arch: true });
        // A little tower with a bell.
        g.box(19, 16, 9, 28, 33, 18, 'plaster'); for (const [x, z] of [[19, 9], [28, 9], [19, 18], [28, 18]]) g.box(x, 16, z, x, 41, z, 'wood3');
        g.box(18, 33, 8, 29, 34, 19, 'wood3'); g.box(18, 41, 8, 29, 41, 19, 'wood3'); hip(g, 16, 6, 31, 21, 42, { courses: laid('thatch1', 'thatch2', 1) });
        g.fill(22, 35, 12, 25, 39, 15, 'brass', (x, y) => y < 37 || (x > 21 && x < 26)); g.box(23, 40, 13, 24, 40, 14, 'iron');
        pane(face(g, 'f', 18), 22, 25, 4, 6, { arch: true });
        // The walk, with scrolls along the wall and desks under lamps.
        for (const x of [5, 15, 31, 41]) { g.box(x, 0, 30, x + 1, 11, 31, 'wood2'); g.box(x - 1, 0, 29, x + 2, 1, 32, 'stone1'); }
        for (let i = 0; i < 9; i++) for (const [x0, x1] of [[4, 18], [29, 43]]) g.box(x0, 15 - Math.floor(i / 2), 23 + i, x1, 15 - Math.floor(i / 2), 23 + i, i > 6 ? 'team' : i % 2 ? 'thatch2' : 'thatch1');
        g.box(4, 0, 23, 43, 0, 32, 'stone2'); scrolls(F, 16, 4, 4, 8); scrolls(F, 28, 4, 4, 8);
        for (const x of [7, 33]) {
            g.box(x, 1, 26, x + 7, 4, 27, 'wood2'); g.box(x - 1, 5, 25, x + 8, 5, 28, 'plank'); g.box(x + 1, 6, 26, x + 3, 6, 27, 'ink');
            g.box(x + 6, 6, 26, x + 6, 7, 26, 'lamp'); b.lamp(x + 6, 8, 27);
        }
        // A herb garden, and a well-read stone.
        for (const [x, c] of [[6, 'leaf3'], [13, 'berry'], [32, 'crystal2'], [39, 'leaf2']]) {
            g.box(x, 0, 36, x + 4, 1, 43, 'soil1'); for (let z = 37; z < 43; z += 3) { g.box(x + 1, 2, z, x + 3, 2, z + 1, 'leaf2'); g.set(x + 2, 3, z, c); }
        }
        g.box(21, 0, 33, 26, 0, 45, 'stone1'); wattle(g, 'x', 4, 19, 45, 2); wattle(g, 'x', 29, 44, 45, 2); post(b, 20, 44, 8, 'wood3');
        bench(g, 20, 35, 1); g.box(27, 0, 37, 29, 6, 38, 'stone1'); g.box(27, 3, 39, 29, 5, 39, 'team');
    },
    b => {
        // A domed reading room behind tall white columns.
        const g = b.g;
        for (let i = 0; i < 3; i++) g.box(4 + i, i, 3 + i, 43 - i, i, 44 - i * 2, i % 2 ? 'stone1' : 'stone2');
        g.box(8, 3, 6, 39, 20, 28, 'plaster'); g.box(8, 3, 6, 39, 5, 28, 'stone1'); g.box(7, 20, 5, 40, 22, 29, 'ink'); g.box(8, 22, 6, 39, 22, 28, 'empty');
        g.box(8, 21, 6, 39, 21, 28, 'slate');
        round(g, 23.5, 17, 22, 27, drum(12), (x, y, z) => { const a = Math.floor((Math.atan2(x + .5 - 23.5, z + .5 - 17) + Math.PI) / Math.PI * 8); return y > 23 && y < 27 && a % 2 ? 'lamp' : 'plaster'; });
        round(g, 23.5, 17, 28, 28, drum(13), 'ink');
        round(g, 23.5, 17, 29, 41, t => 12.4 * Math.sqrt(1 - t * t * .93), (x, y, z) => { const a = (Math.atan2(x + .5 - 23.5, z + .5 - 17) + Math.PI) / Math.PI * 4; return Math.abs(a - Math.round(a)) < .12 ? 'brass' : 'team'; });
        slab(g, 21, 42, 15, 25, 46, 19, 1, 'lamp'); for (const [x, z] of [[21, 15], [25, 15], [21, 19], [25, 19]]) g.box(x, 42, z, x, 46, z, 'ink');
        g.box(20, 47, 14, 26, 47, 20, 'copper'); g.box(22, 48, 16, 24, 49, 18, 'copper'); g.box(23, 50, 17, 23, 53, 17, 'brass'); b.lamp(23, 44, 21);
        // The porch.
        g.box(11, 3, 29, 36, 3, 38, 'stone1'); for (const x of [11, 18, 26, 33]) column(g, x, 34, 3, 18); g.box(10, 19, 29, 37, 21, 38, 'ink');
        gable(g, 'z', 29, 8, 39, 39, 22, { rise: 1, run: 2, courses: laid('tile1', 'tile2'), over: 1, end: 'team' }); g.box(21, 23, 38, 26, 25, 38, 'brass');
        const F = face(g, 'f', 28); F(20, 4, 27, 15, 'wood3'); F(21, 4, 26, 14, 'lamp'); F(23, 4, 24, 14, 'wood3');
        for (const u of [13, 30]) pane(F, u, 8, 5, 8, { frame: 'stone1', arch: true });
        for (const s of ['l', 'r']) for (const u of [9, 16, 23]) pane(face(g, s, s === 'l' ? 8 : 39), u, 8, 4, 9, { frame: 'stone1', arch: true });
        for (const u of [12, 22, 32]) pane(face(g, 'b', 6), u, 8, 4, 9, { frame: 'stone1', arch: true });
        // Banners, lamps, hedges, and a telescope pointed at whatever comes next.
        for (const x of [9, 37]) { g.box(x, 7, 29, x + 1, 18, 29, 'team'); }
        for (const x of [8, 39]) {
            g.box(x - 1, 0, 41, x + 1, 3, 43, 'stone1'); g.box(x, 4, 42, x, 9, 42, 'dark'); g.box(x - 1, 10, 41, x + 1, 12, 43, 'lamp');
            g.box(x - 1, 13, 41, x + 1, 13, 43, 'dark'); b.lamp(x, 11, 42);
        }
        for (const x of [2, 42]) g.box(x, 0, 8, x + 2, 4, 30, 'leaf2'); g.box(40, 0, 33, 43, 4, 36, 'stone1');
        for (let i = 0; i < 9; i++) g.box(41, 5 + Math.floor(i * .7), 32 + i, 42, 7 + Math.floor(i * .7), 33 + i, i > 6 ? 'copper' : 'brass');
        g.box(4, 1, 33, 7, 5, 36, 'stone1'); g.box(5, 6, 34, 6, 10, 35, 'bone'); g.box(5, 11, 34, 6, 12, 35, 'bone'); b.lamp(24, 9, 31);
    },
    b => {
        // The university: two wings of brick, a tall hall between, and an observatory.
        const g = b.g, dark = i => i % 3 ? 'slate' : 'dark';
        for (const x of [3, 31]) {
            g.box(x, 0, 6, x + 13, 21, 30, BRICK); g.box(x, 0, 6, x + 13, 2, 30, 'stone2'); g.box(x - 1, 11, 5, x + 14, 11, 31, 'plaster');
            gable(g, 'z', 4, x - 2, 32, x + 15, 22, { rise: 1, run: 1, courses: i => i === 1 || i === 2 ? 'team' : dark(i), over: 2, end: 'brick2', ridge: 'copper' });
            const F = face(g, 'f', 30), S = face(g, x === 3 ? 'l' : 'r', x === 3 ? 3 : 44), B = face(g, 'b', 6);
            for (const y of [4, 13]) {
                for (const u of [x + 2, x + 8]) { pane(F, u, y, 4, 5, { frame: 'bone', arch: true }); pane(B, u, y, 4, 5, { frame: 'bone', arch: true, out: 0 }); }
                for (const u of [9, 16, 23]) pane(S, u, y, 4, 5, { frame: 'bone', arch: true, out: 0 });
            }
            F(x + 5, 24, x + 8, 27, 'lamp');
        }
        // The hall, and its one great window.
        g.box(16, 0, 9, 31, 28, 33, BRICK); g.box(16, 0, 9, 31, 2, 33, 'stone2');
        gable(g, 'z', 7, 14, 35, 33, 29, { rise: 2, run: 1, courses: i => i > 5 && i < 8 ? 'team' : dark(i), over: 2, end: 'brick1', ridge: 'copper' });
        const H = face(g, 'f', 33); H(18, 12, 29, 27, 'bone', 0, 1); H(19, 13, 28, 26, 'empty', 1); H(19, 13, 28, 26, 'lamp'); H(19, 26, 19, 26, 'bone', 0, 1);
        H(28, 26, 28, 26, 'bone', 0, 1); for (const u of [22, 25]) H(u, 13, u, 26, 'bone', 0); H(19, 18, 28, 18, 'bone', 0); H(19, 22, 28, 22, 'bone', 0);
        H(23, 19, 24, 21, 'team'); H(22, 33, 25, 36, 'lamp'); door(H, 21, 6, 8, 'team', 'bone', 1);
        for (const u of [18, 25]) pane(face(g, 'b', 9), u, 13, 5, 10, { frame: 'bone', arch: true }); g.box(18, 0, 34, 29, 0, 38, 'stone1');
        g.box(19, 1, 34, 28, 1, 36, 'stone1');
        for (const x of [15, 31]) { g.box(x, 0, 32, x + 1, 34, 36, 'plaster'); g.box(x, 35, 33, x + 1, 38, 35, 'plaster'); g.box(x, 39, 34, x + 1, 41, 34, 'copper'); }
        // The observatory on the east wing.
        round(g, 38, 14, 24, 33, drum(7.4), (x, y) => y > 30 ? 'copper' : 'plaster');
        round(g, 38, 14, 34, 41, t => 7.4 * Math.sqrt(1 - t * t * .9), (x, y, z) => z > 14 && (x === 37 || x === 38) ? 'lamp' : 'copper');
        for (let i = 0; i < 7; i++) g.box(37, 36 + i, 17 + i, 38, 37 + i, 18 + i, i > 5 ? 'glass' : 'steel'); chimney(b, 8, 9, 24, 40, 4, BRICK);
        // The green.
        for (const x of [3, 31]) { g.box(x, 0, 36, x + 13, 0, 45, 'grass1'); g.box(x, 0, 35, x + 13, 1, 35, 'leaf2'); g.box(x, 0, 45, x + 13, 1, 45, 'leaf2'); }
        round(g, 10, 40.5, 1, 6, drum(1.2), 'bark1'); round(g, 10, 40.5, 7, 14, t => [3, 4.4, 5, 4.6, 3.6, 2][Math.floor(t * 5.9)], (x, y) => y > 11 ? 'leaf3' : 'leaf2');
        bench(g, 34, 39, 7); post(b, 19, 43, 10, 'dark'); post(b, 28, 43, 10, 'dark'); b.lamp(23, 18, 37).lamp(23, 9, 36); g.box(39, 1, 40, 41, 3, 42, 'stone1');
        g.box(40, 4, 41, 40, 9, 41, 'copper');
    },
    b => {
        // The data hall: dark slabs in a pale shell, with light running through them.
        const g = b.g;
        slab(g, 1, 0, 1, 46, 1, 46, 5, 'gun'); slab(g, 3, 2, 3, 44, 2, 32, 4, 'teamGlow'); slab(g, 3, 3, 3, 44, 4, 32, 4, 'ash');
        const tall = [18, 26, 34, 26, 18];
        tall.forEach((h, i) => {
            const x = 5 + i * 8; slab(g, x, 5, 5, x + 5, h, 30, 1, 'slate'); slab(g, x, h + 1, 5, x + 5, h + 2, 30, 1, i === 2 ? 'team' : 'ink');
            g.box(x + 2, h + 3, 7, x + 3, h + 3, 28, 'teamGlow');
            for (const F of [face(g, 'f', 30), face(g, 'b', 5)]) {
                F(x + 1, 5, x + 4, h - 1, 'dark'); for (let y = 6; y < h - 1; y += 3) F(x + 1, y, x + 2 + Math.floor(hash(i, y) * 3), y, y % 2 ? 'screen' : 'crystal2');
            }
            if (i < 4) {
                g.box(x + 6, 5, 7, x + 7, Math.min(h, tall[i + 1]) - 4, 28, 'glass');
                for (let y = 8; y < Math.min(h, tall[i + 1]) - 4; y += 5) g.box(x + 6, y, 7, x + 7, y, 28, 'screen');
                g.box(x + 6, Math.min(h, tall[i + 1]) - 3, 7, x + 7, Math.min(h, tall[i + 1]) - 3, 28, 'ink');
            }
        });
        for (const s of ['l', 'r']) {
            const S = face(g, s, s === 'l' ? 5 : 42);
            for (const [u, y, w] of [[8, 13, 9], [14, 9, 13], [9, 6, 6]]) { S(u, y, u + w, y, 'screen'); S(u + w, y - 2, u + w, y, 'screen'); } S(8, 16, 27, 16, 'team');
        }
        // The way in.
        g.box(17, 2, 31, 30, 15, 37, 'ink'); g.box(16, 16, 30, 31, 17, 38, 'dark'); g.box(18, 18, 31, 29, 18, 37, 'team'); g.box(19, 2, 34, 28, 13, 37, 'empty');
        g.box(19, 2, 33, 28, 13, 33, 'lamp'); g.box(23, 2, 33, 24, 13, 33, 'dark'); for (const x of [18, 29]) g.box(x, 3, 37, x, 14, 37, 'teamGlow');
        g.box(19, 2, 34, 28, 2, 37, 'steel'); g.box(19, 1, 38, 28, 1, 45, 'steel'); for (const x of [18, 29]) g.box(x, 1, 38, x, 1, 45, 'teamGlow');
        // Reading pods, a tree under glass, and a small world turning in the light.
        for (const [x, z] of [[4, 36], [4, 41]]) {
            slab(g, x, 2, z, x + 8, 2, z + 3, 1, 'ash'); g.box(x, 3, z, x, 6, z + 3, 'ash'); g.box(x + 7, 3, z + 1, x + 7, 6, z + 2, 'screen');
        }
        slab(g, 34, 2, 35, 43, 3, 44, 2, 'ash'); slab(g, 35, 3, 36, 42, 3, 43, 2, 'soil1'); g.box(38, 4, 39, 39, 8, 40, 'bark1');
        round(g, 39, 40, 8, 14, t => [3, 4, 4, 3, 2][Math.floor(t * 4.9)], (x, y) => y > 12 ? 'leaf3' : 'leaf2');
        g.box(22, 37, 16, 25, 38, 19, 'dark'); g.box(23, 38, 17, 24, 40, 18, 'teamGlow'); b.lamp(23, 8, 39).lamp(23, 44, 18).lamp(8, 12, 32).lamp(39, 12, 32);
        const globe = new Grid(11, 11, 11);
        globe.fill(0, 0, 0, 10, 10, 10, (x, y, z) => { const d = Math.hypot(x - 5, y - 5, z - 5); return d > 5.4 ? null : hash(Math.floor((x + z) / 3), Math.floor(y / 2), 6) > .52 && y > 1 && y < 9 ? 'teamGlow' : y === 5 ? 'screen' : 'glass'; });
        b.part('spin', globe, [5.5, 0, 5.5], [24, 42, 18], .5);
    }
];

// ---------- Hearth: the same fire, in the same ring of stones, burns before it in every age. ----------
const FIRE = [32, 48];
// The flame is a part of its own so it can flicker; embers under it stay. It has one tall tongue and four lesser ones.
const TONGUES = [[0, 0, 1, .85], [.45, .2, .62, .55], [-.4, .35, .72, .55], [-.3, -.45, .55, .55], [.3, -.42, .78, .5]];
const greatFire = (b, r, h, { y = 1, wood = true } = {}) => {
    const [x, z] = FIRE, g = b.g, f = new Grid(r * 2, h + 1, r * 2);
    ring(g, x, z, r + 3, 3, ['stone1', 'stone2']);
    if (wood) for (let i = 0; i < 5; i++) {
        const a = (i + .5) / 5 * Math.PI * 2;
        for (let k = 0; k <= r; k++) {
            const d = r - k, u = x + Math.round(Math.sin(a) * d), w = z + Math.round(Math.cos(a) * d); g.box(u - 1, y + k, w - 1, u, y + k + 1, w, 'bark1');
        }
    }
    round(g, x, z, 0, y, drum(r), 'ember');
    f.fill(0, 0, 0, r * 2 - 1, h, r * 2 - 1, (i, j, k) => {
        const u = (i + .5 - r) / r, w = (k + .5 - r) / r, top = u * u + w * w > 1 ? -1 : Math.max(1, ...TONGUES.map(([a, c, tall, wide]) => h * tall * Math.max(0, 1 - Math.hypot(u - a, w - c) / wide) ** .7));
        return j > top ? null : j < 2 + top * .42 ? 'fire' : 'ember';
    });
    b.part('glow', f, [r, 0, r], [x, y + 1, z]); b.lamp(x, y + 5, z);
};
const brazier = (b, x, z, y = 0, h = 7) => {
    const g = b.g; g.box(x - 2, y, z - 2, x + 2, y, z + 2, 'iron'); g.box(x, y + 1, z, x, y + h - 2, z, 'iron');
    slab(g, x - 2, y + h - 1, z - 2, x + 2, y + h, z + 2, 1, 'iron'); flames(g, x + .5, y + h + 1, z + .5, 2, 6); b.lamp(x, y + h + 3, z);
};
const banner = (F, u0, u1, y0, y1, d = 1, mark = 'ink') => {
    F(u0, y0 + 1, u1, y1, 'team', d); for (let u = u0; u <= u1; u += 2) F(u, y0, u, y0, 'team', d); F(u0 - 1, y1 + 1, u1 + 1, y1 + 1, 'brass', d);
    const m = (u0 + u1) >> 1, w = (u0 + u1) % 2, y = (y0 + y1) >> 1; F(m, y - 2, m + w, y + 2, mark, d); F(m - 1, y - 1, m + w + 1, y + 1, mark, d);
    F(m, y, m + w, y, 'team', d);
};
const hearth = [
    b => {
        // The great fire between the ribs of something enormous; a lodge behind, tents beside.
        const g = b.g;
        slab(g, 18, 0, 26, 45, 0, 61, 7, 'soil1'); greatFire(b, 6, 19);
        for (const s of [-1, 1]) for (const [z, r, h] of [[40, 14, 27], [55, 14, 21]]) {
            const bend = y => Math.round(r + Math.sin(y / h * 2.4) * 4 - (y / h) ** 2 * 11);
            for (let y = 0; y <= h; y++) {
                const t = y / h, w = t < .5 ? 3 : y < h ? 2 : 1, a = Math.min(bend(y), bend(y + 1)), e = Math.max(bend(y), a + w - 1);
                s > 0 ? g.box(32 + a, y, z, 32 + e, y, z + w - 1, 'bone') : g.box(31 - e, y, z, 31 - a, y, z + w - 1, 'bone');
            }
            for (const y of [6, 7]) { const a = bend(y); s > 0 ? g.box(32 + a, y, z, 34 + a, y, z + 2, 'team') : g.box(29 - a, y, z, 31 - a, y, z + 2, 'team'); }
        }
        // The lodge.
        g.box(9, 0, 6, 54, 3, 26, RUBBLE); for (let x = 9; x < 55; x += 5) g.box(x, 0, 27, x + 1, 5, 27, 'wood2');
        gable(g, 'x', 6, 3, 57, 29, 4, { courses: HIDE, over: 4, end: 'thatch2' }); g.box(4, 24, 15, 59, 25, 17, 'wood2');
        const drape = (x0, x1, c) => g.fill(x0, 3, 2, x1, 30, 30, c, (x, y, z) => g.get(x, y, z) > 0 && y > 3); drape(12, 17, 'team'); drape(46, 51, 'team');
        for (const x of [11, 18, 45, 52]) drape(x, x, 'bone');
        for (const x of [6, 57]) { g.line(x, 4, 3, x, 31, 19, 'wood1', .8); g.line(x, 4, 29, x, 31, 13, 'wood1', .8); }
        gable(g, 'z', 13, 20, 33, 43, 4, { courses: i => i % 2 ? 'leather' : 'fur', over: 3, end: 'thatch2' }); g.box(21, 0, 14, 42, 4, 30, 'thatch2');
        g.box(31, 21, 11, 32, 22, 35, 'wood2');
        g.box(26, 0, 26, 37, 13, 34, 'empty'); g.box(26, 0, 25, 37, 13, 25, 'ember'); g.box(28, 0, 25, 35, 10, 25, 'fire'); g.box(25, 0, 30, 25, 14, 30, 'wood3');
        g.box(38, 0, 30, 38, 14, 30, 'wood3'); g.box(25, 14, 30, 38, 15, 30, 'wood3');
        slab(g, 29, 17, 31, 34, 21, 34, 1, 'bone'); g.box(30, 15, 33, 33, 16, 34, 'bone'); g.box(29, 18, 34, 30, 19, 34, 'night'); g.box(33, 18, 34, 34, 19, 34, 'night');
        for (const s of [-1, 1]) g.line(31.5 + s * 4, 20, 33, 31.5 + s * 9, 27, 34, 'bone', .8);
        // Tents.
        for (const [cx, cz, r, n] of [[10, 45, 8, 17], [53, 46, 8, 18]]) {
            round(g, cx, cz, 0, n, t => [8, 7, 6, 4.5, 3.2, 2][Math.floor(t * 5.9)], (_, y) => y > 6 && y < 10 ? 'team' : y > 9 ? 'leather' : 'fur');
            for (const [i, k] of [[-2, 2], [2, 1], [1, -2]]) for (let y = 0; y < 6; y++) g.set(cx - .5 + i * (y - 1) / 3, n + 1 + y, cz - .5 + k * (y - 1) / 3, 'wood1');
            const s = cx < 32 ? 1 : -1; g.fill(cx - 3, 0, cz + r - 5, cx + 2, 7, cz + r, 'empty', (x, y) => Math.abs(x + .5 - cx) < 3.4 - y * .4);
            g.fill(cx - 3, 0, cz + r - 6, cx + 2, 7, cz + r - 6, 'ember', (x, y) => Math.abs(x + .5 - cx) < 3.4 - y * .4); b.lamp(cx, 3, cz + r);
            g.box(cx + s * 9, 0, cz + 6, cx + s * 9 + 1, 1, cz + 9, 'fur');
        }
        // A carved pole for the ones before us.
        g.box(56, 0, 31, 60, 33, 35, 'wood1');
        for (const [y, c] of [[4, 'wood2'], [13, 'team'], [22, 'wood2']]) {
            g.box(55, y, 30, 61, y + 6, 36, c); g.box(56, y + 4, 36, 57, y + 5, 36, 'ink'); g.box(59, y + 4, 36, 60, y + 5, 36, 'ink');
            g.box(57, y + 1, 36, 59, y + 1, 37, 'bone'); g.box(58, y + 2, 37, 58, y + 3, 37, 'copper');
        }
        g.box(50, 31, 33, 62, 33, 33, 'team'); g.box(51, 34, 33, 61, 34, 33, 'teamDark'); g.box(56, 34, 31, 60, 37, 35, 'bone');
        logs(g, 'x', 3, 54, 9, 2, 2); basket(g, 15, 56); basket(g, 44, 57, 'wheat1'); g.box(20, 0, 58, 23, 1, 60, 'bark1'); g.box(41, 0, 34, 43, 1, 37, 'bark1');
        b.puff(14, 25, 16).puff(50, 25, 16).lamp(32, 6, 33); b.muzzle = b.spot(32, 18, 48);
    },
    b => {
        // A great timbered hall under two tiers of thatch.
        const g = b.g, beam = 'wood3', roof = laid('thatch1', 'thatch2', 0);
        g.box(4, 0, 3, 59, 1, 37, 'stone2'); g.box(5, 2, 4, 58, 3, 36, STONE);
        timber(g, 8, 4, 7, 55, 17, 32, 'plaster', beam, 6); g.box(8, 4, 7, 55, 6, 32, RUBBLE);
        hip(g, 4, 3, 59, 36, 17, { courses: roof, stop: 3 }); timber(g, 12, 26, 11, 51, 31, 28, 'plaster', beam, 6, false);
        for (const k of ['f', 'b']) for (const u of [15, 21, 39, 45]) pane(face(g, k, k === 'f' ? 28 : 11), u, 27, 4, 3, { bars: false });
        const top = gable(g, 'x', 7, 8, 56, 31, 32, { courses: roof, over: 3, beam, ridge: 'team' });
        for (const x of [6, 57]) {
            const s = x < 32 ? -1 : 1; g.box(x, top - 2, 18, x, top + 3, 21, beam); g.box(x + s, top + 3, 19, x + s, top + 6, 20, beam);
            g.box(x + s * 2, top + 6, 19, x + s * 3, top + 7, 20, beam); g.box(x + s * 3, top + 5, 19, x + s * 4, top + 5, 20, 'brass');
            g.set(x + s * 2, top + 7, 19, 'ember');
        }
        // The porch on its carved posts.
        g.box(20, 2, 33, 43, 3, 42, STONE); for (let i = 0; i < 3; i++) g.box(24, 0, 43 + i, 39, 2 - i, 43 + i, 'stone1');
        for (const x of [21, 27, 35, 41]) {
            g.box(x, 4, 39, x + 1, 19, 40, 'wood2'); g.box(x - 1, 4, 38, x + 2, 5, 41, 'stone1'); g.box(x - 1, 17, 38, x + 2, 18, 41, 'wood1');
            g.box(x, 10, 38, x + 1, 13, 41, 'team');
        }
        g.box(19, 19, 33, 44, 20, 41, beam); gable(g, 'z', 26, 17, 43, 46, 21, { courses: roof, over: 3, end: 'plank', beam, ridge: 'team', fringe: true });
        g.line(31, 40, 44, 27, 47, 44, beam); g.line(32, 40, 44, 36, 47, 44, beam);
        const F = face(g, 'f', 32), P = face(g, 'f', 40); door(F, 27, 10, 13, 'team', beam, 4); F(26, 18, 37, 18, 'lamp'); shield(P, 27, 26); shield(P, 36, 26);
        shield(P, 32, 32); b.lamp(32, 14, 36);
        for (const u of [12, 47]) pane(F, u, 8, 5, 7, { arch: true });
        for (const s of ['l', 'r']) for (const u of [11, 19, 26]) pane(face(g, s, s === 'l' ? 8 : 55), u, 8, 4, 6, { arch: true });
        for (const u of [13, 23, 36, 46]) pane(face(g, 'b', 7), u, 8, 4, 6, { arch: true });
        // Long banners from the eaves, braziers on the steps, the old fire below.
        for (const x of [7, 53]) { g.box(x - 1, 21, 38, x + 4, 21, 38, 'brass'); banner(face(g, 'f', 38), x, x + 3, 6, 20, 0); g.box(x + 1, 0, 37, x + 2, 23, 37, beam); }
        brazier(b, 22, 47); brazier(b, 42, 47);
        slab(g, 20, 0, 38, 43, 0, 60, 5, 'stone3'); greatFire(b, 5, 14);
        chimney(b, 46, 13, 30, 56, 5, RUBBLE); for (const x of [6, 10]) barrel(g, x, 41); crate(g, 6, 46, 5); crate(g, 11, 46, 4); logs(g, 'x', 48, 43, 11, 2, 2);
        g.box(49, 0, 53, 57, 2, 54, 'wood1'); g.box(48, 3, 52, 58, 3, 55, 'plank');
        for (const [x, c] of [[50, 'brass'], [53, 'skin2'], [56, 'brass']]) g.box(x, 4, 53, x + 1, 5, 54, c);
        g.box(31, top + 1, 19, 32, 65, 20, beam); flag(b, 32, 65, 19, 14, 8, 3); wattle(g, 'z', 40, 58, 3, 2); b.muzzle = b.spot(32, 42, 44);
    },
    b => {
        // The town hall: brick and pale stone, an arcade, and a clock everyone can see.
        const g = b.g, slates = laid('tile1', 'tile2', 1), T = { frame: 'bone', arch: true };
        g.box(4, 0, 5, 59, 1, 34, 'stone2'); g.box(6, 2, 7, 57, 27, 30, BRICK); g.box(6, 2, 7, 57, 4, 30, 'stone1'); g.box(5, 15, 6, 58, 16, 31, 'plaster');
        g.box(5, 28, 6, 58, 29, 31, 'plaster');
        for (const x of [6, 55]) for (const z of [7, 28]) for (let y = 5; y < 28; y += 4) g.box(x, y, z, x + 2, y + 1, z + 2, 'plaster');
        hip(g, 4, 5, 59, 32, 30, { courses: slates, stop: 5 }); g.box(14, 45, 15, 49, 45, 22, 'copper'); for (const x of [14, 49]) g.box(x, 46, 18, x, 49, 18, 'brass');
        // Arcade.
        g.box(6, 2, 31, 57, 14, 34, 'plaster');
        for (const x of [8, 15, 42, 49]) {
            g.box(x, 2, 32, x + 5, 11, 34, 'empty'); g.box(x + 1, 12, 32, x + 4, 12, 34, 'empty'); g.box(x, 2, 31, x + 5, 11, 31, 'lamp');
            g.box(x + 1, 12, 31, x + 4, 12, 31, 'lamp'); g.box(x + 2, 2, 31, x + 3, 12, 31, 'wood3');
        }
        g.box(5, 15, 31, 58, 16, 35, 'ink'); for (let x = 6; x < 58; x += 3) if (x < 21 || x > 41) g.box(x, 17, 34, x, 19, 34, 'plaster');
        g.box(5, 20, 34, 21, 20, 34, 'ink'); g.box(42, 20, 34, 58, 20, 34, 'ink');
        const F = face(g, 'f', 30), B = face(g, 'b', 7); for (const u of [9, 16, 43, 50]) pane(F, u, 18, 4, 7, T);
        for (const u of [10, 18, 27, 36, 44, 51]) for (const y of [6, 19]) pane(B, u, y, 4, 6, { ...T, out: 0 });
        for (const s of ['l', 'r']) for (const y of [6, 19]) for (const u of [11, 18, 24]) pane(face(g, s, s === 'l' ? 6 : 57), u, y, 4, 6, T);
        // The tower.
        g.box(23, 2, 20, 40, 50, 37, BRICK);
        for (const x of [23, 38]) for (const z of [20, 35]) for (let y = 3; y < 50; y += 4) g.box(x, y, z, x + 2, y + 1, z + 2, 'plaster');
        g.box(22, 15, 19, 41, 16, 38, 'ink'); g.box(22, 29, 19, 41, 30, 38, 'plaster'); g.box(21, 49, 18, 42, 51, 39, 'plaster');
        const M = face(g, 'f', 37); door(M, 28, 8, 10, 'team', 'ink', 3); M(28, 13, 35, 14, 'lamp'); pane(M, 29, 19, 6, 8, T); b.lamp(32, 11, 40);
        for (const [s, k, m] of [['f', 37, 31.5], ['b', 20, 31.5], ['l', 23, 28.5], ['r', 40, 28.5]]) {
            const W = face(g, s, k), u = Math.floor(m);
            for (let y = -6; y <= 6; y++) for (let i = -6; i <= 6; i++) {
                const d = Math.hypot(i, y); if (d < 6.6) W(u + i, 40 + y, u + i, 40 + y, d > 5.4 ? 'brass' : 'lamp', 1);
            }
            W(u, 40, u, 44, 'night', 1); W(u, 40, u + 3, 40, 'night', 1);
            for (const [i, y] of [[0, 5], [5, 0], [0, -5], [-5, 0]]) W(u + i, 40 + y, u + i, 40 + y, 'dark', 1);
        }
        for (const [x, z] of [[23, 20], [38, 20], [23, 35], [38, 35]]) g.box(x, 52, z, x + 2, 60, z + 2, 'plaster'); g.box(24, 52, 21, 39, 52, 36, 'copper');
        g.box(22, 61, 19, 41, 62, 38, 'ink'); g.box(29, 55, 26, 34, 58, 31, 'brass'); g.box(28, 54, 25, 35, 54, 32, 'brass'); g.box(31, 59, 28, 32, 60, 29, 'iron');
        g.box(30, 53, 27, 33, 53, 30, 'lamp');
        hip(g, 21, 18, 42, 39, 63, { rise: 3, run: 2, courses: laid('tile1', 'tile2', 1), stop: 5 }); g.box(31, 76, 28, 32, 80, 29, 'brass');
        flag(b, 32, 83, 28, 12, 7, 3); g.box(32, 81, 28, 32, 83, 28, 'brass');
        for (const x of [24, 36]) banner(M, x, x + 3, 18, 28); for (const u of [12, 48]) banner(face(g, 'f', 34), u, u + 3, 7, 14, 1);
        // The square: steps, lamps, hedges, and the old fire on its plinth.
        for (let i = 0; i < 3; i++) g.box(26 - i, 0, 38 + i, 37 + i, 2 - i, 38 + i, 'stone1'); slab(g, 19, 0, 41, 44, 0, 60, 5, 'stone2');
        slab(g, 26, 0, 42, 37, 2, 53, 2, 'stone1'); greatFire(b, 4, 11, { y: 3, wood: false });
        for (const x of [10, 53]) {
            post(b, x, 41, 12, 'dark'); g.box(x - 5, 0, 45, x + 5, 2, 46, 'leaf2'); g.box(x - 5, 0, 56, x + 5, 2, 57, 'leaf2');
            g.box(x - 5, 0, 47, x + 5, 0, 55, 'grass1'); round(g, x + .5, 51.5, 1, 6, drum(1.2), 'bark1');
            round(g, x + .5, 51.5, 7, 15, t => [3, 4.4, 5, 4.4, 3, 1.5][Math.floor(t * 5.9)], (_, y) => y > 12 ? 'leaf3' : 'leaf2');
        }
        chimney(b, 12, 12, 34, 50, 4, BRICK); chimney(b, 48, 12, 34, 50, 4, BRICK); b.lamp(32, 40, 41).lamp(32, 56, 40); b.muzzle = b.spot(32, 57, 39);
    },
    b => {
        // The power house: the old fire now drives the turbines, and the whole town with them.
        const g = b.g, T = { frame: 'bone' };
        g.box(3, 0, 4, 46, 1, 34, 'concrete2'); g.box(5, 2, 6, 44, 24, 32, BRICK); g.box(5, 2, 6, 44, 4, 32, 'stone2'); g.box(4, 24, 5, 45, 26, 33, 'concrete1');
        for (const x of [5, 13, 21, 29, 37, 43]) { g.box(x, 5, 33, x + 1, 23, 33, 'brick2'); g.box(x, 5, 5, x + 1, 23, 5, 'brick2'); }
        // A vault of lit glass between iron ribs.
        g.fill(6, 27, 7, 43, 38, 31, (x, y, z) => (x - 6) % 6 < 1 || y === 27 ? 'dark' : z > 16 && z < 22 ? 'team' : (x - 6) % 3 === 0 || y === 31 ? 'iron' : 'lamp', (x, y, z) => ((z + .5 - 19.5) / 12.6) ** 2 + ((y - 26.5) / 11) ** 2 <= 1);
        g.box(6, 37, 17, 43, 38, 21, 'team'); for (const x of [13, 25, 37]) { g.box(x - 1, 38, 18, x + 1, 41, 20, 'steel'); g.box(x - 2, 42, 17, x + 2, 42, 21, 'iron'); }
        const F = face(g, 'f', 32), B = face(g, 'b', 6), L = face(g, 'l', 5);
        for (const u of [8, 16, 32, 38]) {
            const w = 5; F(u - 1, 6, u + w, 20, 'bone', 0, 1); F(u, 7, u + w - 1, 19, 'empty', 1); F(u, 7, u + w - 1, 19, 'lamp'); F(u + 2, 7, u + 2, 19, 'dark');
            for (const y of [10, 14, 17]) F(u, y, u + w - 1, y, 'dark'); F(u, 19, u, 19, 'bone', 0, 1); F(u + w - 1, 19, u + w - 1, 19, 'bone', 0, 1);
        }
        for (const u of [8, 16, 24, 32, 38]) pane(B, u, 8, 4, 10, T); for (const u of [9, 17, 25]) pane(L, u, 8, 4, 10, T);
        // The great door and a gear above it.
        g.box(23, 2, 33, 28, 13, 34, 'dark'); g.box(22, 14, 33, 29, 15, 36, 'concrete1'); g.box(24, 2, 34, 27, 12, 34, 'team'); g.box(22, 0, 35, 29, 1, 37, 'concrete1');
        g.fill(20, 15, 34, 31, 26, 35, 'brass', (x, y) => { const d = Math.hypot(x - 25.5, y - 20.5), a = Math.atan2(x - 25.5, y - 20.5); return d < 4.2 && d > 1.6 || d < 5.7 && d > 3 && Math.cos(a * 8) > .1; });
        g.box(25, 20, 34, 26, 21, 34, 'lamp'); b.lamp(25, 12, 38);
        // Chimneys.
        for (const [x, z, h] of [[53, 11, 66], [53, 26, 58]]) {
            slab(g, x - 6, 0, z - 6, x + 5, 5, z + 5, 1, 'concrete1');
            round(g, x, z, 6, h, t => t < .5 ? 5.6 : 4.6, (_, y) => y > h - 12 && y < h - 5 ? 'team' : y % 18 === 5 ? 'brick2' : 'brick1');
            round(g, x, z, h, h + 1, drum(4.8), 'stone3'); round(g, x, z, h + 1, h + 1, drum(2.6), 'ember'); b.puff(x - .5, h + 1, z - .5);
            g.box(x - 1, h - 3, z + 4, x, h - 2, z + 4, 'ember'); g.box(x - 1, 6, z + 6, x - 1, h - 13, z + 6, 'iron');
            g.box(x + 1, 6, z + 6, x + 1, h - 13, z + 6, 'iron'); for (let y = 8; y < h - 13; y += 4) g.box(x, y, z + 6, x, y, z + 6, 'iron');
        }
        // Pipes from the fire to the hall, a boiler, a transformer, coal.
        for (const x of [41, 45]) {
            g.rod('y', 0, 28, x, 37, 1.6, 'copper'); g.rod('z', 33, 37, x, 28, 1.6, 'copper'); g.box(x - 2, 8, 35, x + 1, 9, 38, 'iron');
            g.box(x - 2, 20, 35, x + 1, 21, 38, 'iron');
        }
        g.rod('x', 39, 45, 2, 45, 1.6, 'copper'); g.rod('z', 37, 45, 45, 2, 1.6, 'copper');
        g.box(48, 0, 39, 50, 3, 55, 'dark'); g.box(56, 0, 39, 58, 3, 55, 'dark');
        g.fill(47, 3, 38, 59, 15, 56, (x, y, z) => (z - 38) % 6 === 0 ? 'brass' : z < 44 ? 'team' : 'copper', (x, y) => Math.hypot(x - 53, y - 9) <= 6.3);
        g.fill(50, 6, 57, 56, 12, 57, 'dark', (x, y) => Math.hypot(x - 53, y - 9) < 3.6);
        g.fill(51, 7, 57, 55, 11, 57, 'fire', (x, y) => Math.hypot(x - 53, y - 9) < 2.4); g.box(52, 15, 46, 54, 20, 48, 'iron'); g.box(51, 21, 45, 55, 21, 49, 'dark');
        b.lamp(53, 9, 59).puff(53, 21, 47);
        heap(g, 11, 53, 7, 7, 'coal', 'dark'); g.box(4, 0, 45, 18, 2, 45, 'wood1'); g.box(4, 0, 46, 4, 2, 60, 'wood1');
        for (let i = 0; i < 12; i++) g.box(9, 4 + i, 48 - i, 12, 4 + i, 49 - i, i % 2 ? 'rubber' : 'gun'); g.box(8, 0, 38, 8, 14, 38, 'iron');
        g.box(13, 0, 38, 13, 14, 38, 'iron');
        slab(g, 20, 0, 38, 42, 0, 60, 4, 'concrete2'); greatFire(b, 5, 15, { wood: false });
        for (const x of [23, 39]) for (const z of [39, 55]) { g.box(x, 0, z, x + 1, 9, z + 1, 'dark'); g.box(x - 1, 10, z - 1, x + 2, 11, z + 2, 'team'); }
        for (const y of [4, 7]) { for (const x of [23, 40]) g.box(x, y, 41, x, y, 54, 'iron'); g.box(25, y, 56, 38, y, 56, 'iron'); }
        post(b, 20, 59, 11, 'dark'); post(b, 44, 60, 11, 'dark'); g.box(6, 39, 8, 6, 58, 8, 'dark'); g.box(6, 27, 8, 6, 39, 8, 'dark'); flag(b, 6, 58, 8, 14, 8, 0);
        b.lamp(12, 14, 36).lamp(35, 14, 36); b.muzzle = b.spot(25, 44, 20);
    },
    b => {
        // The spire. Everything here still runs on the one fire it was built around.
        const g = b.g, cx = 32, cz = 25;
        slab(g, 1, 0, 1, 62, 0, 62, 12, 'gun'); slab(g, 4, 1, 3, 59, 1, 44, 10, 'dark');
        for (const [x0, z0, x1, z1] of [[31, 45, 32, 60], [6, 24, 14, 25], [49, 24, 57, 25]]) g.box(x0, 1, z0, x1, 1, z1, 'teamGlow');
        // Four wings, stepping down from the tower.
        const wing = (x0, z0, x1, z1, h, s, u0, u1, k) => {
            slab(g, x0, 2, z0, x1, h, z1, 3, 'ash'); slab(g, x0, 2, z0, x1, 3, z1, 3, 'dark'); slab(g, x0, 4, z0, x1, 4, z1, 3, 'teamGlow');
            slab(g, x0 + 1, h + 1, z0 + 1, x1 - 1, h + 1, z1 - 1, 3, 'dark'); slab(g, x0 + 3, h + 2, z0 + 3, x1 - 3, h + 2, z1 - 3, 2, 'team'); const F = face(g, s, k);
            F(u0, 7, u1, 12, 'dark'); F(u0 + 1, 8, u1 - 1, 11, 'lamp'); for (let u = u0 + 5; u < u1; u += 5) F(u, 8, u, 11, 'dark');
        };
        wing(5, 13, 20, 36, 15, 'l', 16, 33, 5); wing(43, 13, 58, 36, 15, 'r', 16, 33, 58); wing(20, 4, 43, 14, 20, 'b', 23, 40, 4);
        for (const [x, u0, u1] of [[0, 8, 17], [0, 46, 55]]) { const F = face(g, 'f', 36); F(u0, 7, u1, 12, 'dark'); F(u0 + 1, 8, u1 - 1, 11, 'lamp'); }
        // The spire itself, narrowing in long steps, a seam of light up each face.
        const wide = y => y < 24 ? 11 : y < 40 ? 9 - (y - 24) / 16 : y < 58 ? 7 - (y - 40) / 12 : y < 74 ? 4.4 - (y - 58) / 9 : 1.4;
        for (let y = 2; y <= 82; y++) {
            const r = Math.round(wide(y)), c = [24, 25, 40, 41, 58].includes(y) ? 'dark' : y > 73 ? 'steel' : y > 41 ? 'ink' : 'ash';
            slab(g, cx - r, y, cz - r, cx + r - 1, y, cz + r - 1, Math.max(0, Math.round(r / 3)), c);
            if (y > 24 && y < 74) for (const [x, z] of [[-1, -r], [-1, r - 1]]) g.box(cx + x, y, cz + z, cx, y, cz + z, 'teamGlow').box(cx + z, y, cz + x, cx + z, y, cz, 'teamGlow');
        }
        // Fins at the corners.
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let y = 2; y < 46; y++) {
            const d = 13 - Math.floor(y / 5);
            g.box(cx + sx * d - (sx > 0 ? 1 : 0), y, cz + sz * d - (sz > 0 ? 1 : 0), cx + sx * (d - 3) - (sx > 0 ? 1 : 0), y, cz + sz * (d - 3) - (sz > 0 ? 1 : 0), y > 39 ? 'team' : 'ink');
        }
        // The open chamber at its foot.
        g.box(25, 2, 28, 38, 19, 38, 'ash'); g.box(24, 20, 28, 39, 21, 40, 'dark'); g.box(25, 22, 28, 38, 22, 39, 'team'); g.box(27, 2, 31, 36, 17, 38, 'empty');
        g.box(27, 2, 30, 36, 17, 30, 'lamp'); g.box(31, 2, 30, 32, 17, 30, 'dark'); for (const x of [26, 37]) g.box(x, 2, 38, x, 18, 38, 'teamGlow');
        g.box(27, 1, 31, 36, 1, 44, 'steel'); b.lamp(32, 8, 41);
        // The fire, in its old stones, inside a ring of light.
        slab(g, 20, 1, 38, 43, 1, 59, 6, 'ash'); g.box(27, 1, 38, 36, 1, 40, 'steel'); greatFire(b, 4, 13, { y: 2, wood: false });
        for (const [x, z] of [[22, 40], [41, 40], [22, 56], [41, 56]]) {
            g.box(x - 1, 1, z - 1, x + 1, 9, z + 1, 'ink'); g.box(x - 1, 10, z - 1, x + 1, 11, z + 1, 'team');
            g.box(x, 5, z + (z > 48 ? -1 : 1), x, 8, z + (z > 48 ? -1 : 1), 'teamGlow');
        }
        // Pads at the front corners.
        for (const x of [5, 47]) {
            slab(g, x, 1, 46, x + 11, 2, 57, 3, 'ash'); slab(g, x + 1, 2, 47, x + 10, 2, 56, 3, 'screen'); slab(g, x + 2, 2, 48, x + 9, 2, 55, 3, 'dark');
            g.box(x + 5, 2, 51, x + 6, 2, 52, 'teamGlow');
        }
        for (const [x, z] of [[4, 40], [58, 40]]) { g.box(x, 1, z, x + 1, 14, z + 1, 'steel'); g.box(x - 1, 15, z - 1, x + 2, 16, z + 2, 'screen'); b.lamp(x, 15, z); }
        // Two rings that turn without touching anything.
        const rings = new Grid(35, 24, 35);
        for (const [y, r, w] of [[0, 17, 3], [20, 12, 2.4]]) rings.fill(0, y, 0, 34, y + 2, 34, (x, j, z) => { const d = Math.hypot(x - 17, z - 17), a = Math.atan2(x - 17, z - 17); return d > r + .3 || d < r - w || Math.cos(a * 3) < -.86 ? null : j === y + 1 && d > r - .8 ? 'teamGlow' : Math.cos(a * 3) > .8 ? 'team' : 'ash'; });
        b.part('spin', rings, [17.5, 0, 17.5], [cx, 47, cz], .3); g.box(31, 83, 24, 32, 84, 25, 'teamGlow');
        b.lamp(32, 84, 25).lamp(32, 48, 44).lamp(9, 10, 39).lamp(54, 10, 39); b.muzzle = b.spot(32, 84, 25);
    }
];

const MAKERS = { house, depot, farm, barracks, library, hearth };
const HEIGHTS = { hearth: 100, house: 48, farm: 40, depot: 48, barracks: 60, library: 64 };
// How many looks each has in every age: `seed` picks one, in turn. The second look of those made here is the same building the other way round,
// except for houses, which have three of their own.
export const LOOKS = { hearth: 1, house: 3, farm: 2, depot: 2, barracks: 2, library: 2, yard: 2, market: 2, foundry: 2, tower: 1, airfield: 1, beacon: 1 };
const kept = new Map();
const build = (type, age, look) => {
    if (!MAKERS[type]) return workModel(type, age, look);
    const b = new Plot(type, HEIGHTS[type]);
    MAKERS[type][age](b, look);
    if (look && LOOKS[type] === 2) b.mirror();
    return b.finish();
};
export function buildingModel(type, age, seed = 0) {
    const look = Math.abs(Number.isInteger(seed) ? seed : Math.floor(seed * 997)) % LOOKS[type], key = `${type} ${age} ${look}`;
    if (!kept.has(key)) kept.set(key, build(type, age, look));
    return kept.get(key);
}
