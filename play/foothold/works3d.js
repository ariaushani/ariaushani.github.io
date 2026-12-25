// The working buildings: yard, tower, market, foundry, airfield and the Beacon, each drawn anew for every age.
import { Grid } from './voxel.js';
import { BUILDINGS } from './data.js';
import { hash } from './util.js';

const PER = 16;                                // cubes to a tile
const ROOT = 3;                                // cubes of footing below the ground, so no gap shows on a slope

// ---- Tools for building -------------------------------------------------------------------------------------------

// Joins the body and its moving parts. Everything is given in the body's own cubes and leaves here measured from the middle of the footprint.
const model = (g, { extra = [], lamps, smoke, muzzle } = {}) => {
    const mx = g.w / 2, mz = g.d / 2, floor = g.w * g.d, tiles = ([x, y, z]) => [(x - mx) / PER, y / PER, (z - mz) / PER];
    const body = new Grid(g.w, g.h + ROOT, g.d);
    for (let y = 0; y < ROOT; y++) body.data.set(g.data.subarray(0, floor), y * floor);
    body.data.set(g.data, ROOT * floor);
    const parts = [{ name: 'body', grid: body, pivot: [mx, ROOT, mz], at: [0, 0, 0] }, ...extra.map(p => ({ ...p, at: [p.at[0] - mx, p.at[1], p.at[2] - mz] }))];
    const top = p => { let i = p.grid.data.length; while (i-- && !p.grid.data[i]); return Math.floor(i / (p.grid.w * p.grid.d)) + 1 - p.pivot[1] + p.at[1]; };
    const out = { per: PER, parts, height: Math.max(...parts.map(top)) / PER };
    if (muzzle) out.muzzle = tiles(muzzle);
    if (smoke) out.smoke = smoke.map(tiles);
    // The ground is lit once: lamps that nearly touch count as one.
    if (lamps) out.lamps = lamps.map(tiles).filter((p, i, all) => !all.slice(0, i).some(q => Math.hypot(p[0] - q[0], p[2] - q[2]) < .8));
    return out;
};

// A box with its upright corners cut off.
const clip = (g, x0, y0, z0, x1, y1, z1, cut, paint) => g.fill(x0, y0, z0, x1, y1, z1, paint, (x, y, z) => Math.min(x - x0, x1 - x) + Math.min(z - z0, z1 - z) >= cut);
// Paint flat on a wall, or raised from it by `out`. side 'z' is a wall looking along z, 'x' along x; `at` is the layer of cubes it is made of.
const onto = (g, side, at) => (u0, y0, u1, y1, paint) => side === 'z' ? g.box(u0, y0, at, u1, y1, at, paint) : g.box(at, y0, u0, at, y1, u1, paint);
// The same with depth: d is counted outwards from the wall.
const deep = (g, side, at) => (u0, y0, d0, u1, y1, d1, paint) => side === 'z' ? g.box(u0, y0, at + d0, u1, y1, at + d1, paint) : g.box(at + d0, y0, u0, at + d1, y1, u1, paint);
// The same block on all four sides of the middle: from r0 to r1 cubes out, and from `from` to `half` cubes to either side of the line.
const star = (g, y0, y1, r0, r1, half, paint, from = 0) => {
    const c = g.w / 2, span = (s, a, b) => s > 0 ? [c + a, c + b - 1] : [c - b, c - a - 1];
    for (const s of [1, -1]) for (const o of [1, -1]) { const [a, b] = span(s, r0, r1), [p, q] = span(o, from, half); g.box(a, y0, p, b, y1, q, paint).box(p, y0, a, q, y1, b, paint); }
    return g;
};
// Counting in steps of two makes slanting and round edges a little coarser and much cheaper to draw.
const pair = v => Math.floor(v / 2) * 2;
// An eight-sided block round the middle, its slanting sides cut in steps of two.
const eight = (g, r, y0, y1, cut, paint) => { const c = g.w / 2, off = v => pair(Math.min(v - c + r, c + r - 1 - v)); return g.fill(c - r, y0, c - r, c + r - 1, y1, c + r - 1, paint, (x, y, z) => off(x) + off(z) >= cut); };
// A ring that floats: `lean` tips it over, so it sways as it turns; `skin(angle 0-1, height)` paints it, or leaves a gap.
const halo = (r, tall, lean, skin, at, rate) => {
    const n = 4 * Math.ceil((r + 1) / 2), c = n / 2, g = new Grid(n, tall + 2 * lean, n), q = v => v + .5 - c;
    const spot = (x, y, z) => { const a = Math.atan2(q(z), q(x)); return [a / Math.PI / 2 + .5, y - lean - Math.round(Math.sin(a) * lean)]; };
    g.fill(0, 0, 0, n - 1, g.h - 1, n - 1, (x, y, z) => skin(...spot(x, y, z)), (x, y, z) => { const d = Math.hypot(q(x), q(z)), h = spot(x, y, z)[1]; return d <= r && d > r - 2 && h >= 0 && h < tall; });
    return { name: 'spin', grid: g, pivot: [c, lean + tall / 2, c], at, rate };
};
// A small picture from rows of text, top row first: every letter in `inks` is a colour.
const stencil = (wall, u, y, rows, inks, flip) => rows.forEach((row, j) => [...row].forEach((c, i) => inks[c] && wall(u + (flip ? row.length - 1 - i : i), y + rows.length - 1 - j, u + (flip ? row.length - 1 - i : i), y + rows.length - 1 - j, inks[c])));
// Where along a wall a cube of a box lies: walls at z0 and z1 run along x, the others along z.
const along = (x, z, z0, z1) => z === z0 || z === z1 ? x : z;

// Stone or brick laid in blocks: a few blocks are of another shade, and corners may have their own stone.
const laid = (x0, z0, x1, z1, base, other, { len = 5, high = 3, odds = .22, quoin, s = 0 } = {}) => (x, y, z) => {
    const row = Math.floor(y / high), u = along(x, z, z0, z1), end = Math.min(x - x0, x1 - x) + Math.min(z - z0, z1 - z);
    if (quoin && end < (row & 1 ? 2 : 4) && (x === x0 || x === x1 || z === z0 || z === z1)) return quoin;
    return hash(Math.floor((u + (row & 1) * (len >> 1)) / len), row, s + (z === z0 ? 1 : z === z1 ? 2 : x === x0 ? 3 : 4)) < odds ? other : base;
};
// Timber framing: posts at the corners and every `bay`, rails at the foot, the head and at `mid`, plaster between.
const framed = (x0, y0, z0, x1, y1, z1, wall, beam, bay = 6, mid = -1) => (x, y, z) => {
    const ends = z === z0 || z === z1, u = ends ? x - x0 : z - z0, n = ends ? x1 - x0 : z1 - z0;
    return y === y0 || y === y1 || y === mid || u === 0 || u === n || u % bay === 0 && n - u > 1 ? beam : wall;
};

// A pitched roof in layers, its ridge along x or z. a is the direction of the ridge, b goes across it. `skin(layer, a)` colours the layers; `wall` fills the ends.
const pitched = (g, axis, a0, a1, b0, b1, y, { rise = 2, run = 2, over = 2, skin, wall }) => {
    const put = (p0, y0, q0, p1, y1, q1, c) => axis === 'x' ? g.box(p0, y0, q0, p1, y1, q1, c) : g.box(q0, y0, p0, q1, y1, p1, c), layers = Math.ceil((b1 - b0 + 1) / 2 / run);
    for (let i = 0; i < layers; i++) {
        const lo = b0 + i * run, hi = b1 - i * run, y0 = y + i * rise, y1 = y0 + rise - 1;
        if (lo + 1 < hi) put(a0 + over, y0, lo + 1, a1 - over, y1, hi - 1, wall);
        const c = (px, py, pz) => skin(i, axis === 'x' ? px : pz, py - y0);
        put(a0, y0, lo, a1, y1, Math.min(lo + run, hi), c); put(a0, y0, Math.max(hi - run, lo), a1, y1, hi, c);
    }
    return y + layers * rise;
};
// A roof that rises from all four sides.
const hipped = (g, x0, x1, z0, z1, y, skin, { rise = 2, run = 2, cut = 1, layers = 99 } = {}) => {
    let i = 0;
    for (; i < layers && x0 + i * run <= x1 - i * run && z0 + i * run <= z1 - i * run; i++) { const n = i; clip(g, x0 + i * run, y + i * rise, z0 + i * run, x1 - i * run, y + i * rise + rise - 1, z1 - i * run, x1 - x0 - 2 * i * run > 3 ? cut : 0, typeof skin === 'function' ? (x, yy, z) => skin(n, x, z, yy - y - n * rise) : skin); }
    return y + i * rise;
};

const crate = (g, x, y, z, s = 4, face = 'plank', edge = 'wood2') => g.box(x, y, z, x + s - 1, y + s - 1, z + s - 1, (a, b, c) => [a - x, b - y, c - z].filter(v => v === 0 || v === s - 1).length > 1 ? edge : face);
const barrel = (g, x, y, z, c = 'wood1', hoop = 'dark', top = 'wood3', h = 5) => g.box(x, y, z, x + 2, y + h - 1, z + 2, (a, b, d) => b === y + 1 || b === y + h - 2 ? hoop : b === y + h - 1 && a === x + 1 && d === z + 1 ? top : c);
const sack = (g, x, y, z, c = 'bone') => g.box(x, y, z, x + 2, y + 1, z + 2, c).box(x + 1, y + 2, z + 1, x + 1, y + 2, z + 1, 'leather');
// A post with a lamp hung on it, or standing on top when `arm` is 0.
const lamppost = (g, x, z, h, arm = 2, post = 'dark', y = 0) => { g.box(x, y, z, x, y + h, z, post); if (arm) g.box(Math.min(x, x + arm), y + h, z, Math.max(x, x + arm), y + h, z, post).box(x + arm, y + h - 2, z, x + arm, y + h - 1, z, 'lamp'); else g.box(x, y + h, z, x, y + h + 1, z, 'lamp').set(x, y + h + 2, z, post); return [x + arm + .5, y + h - .5, z + .5]; };
// A cloth on a wall with a dark hem and a cut tail, and the people's mark on it.
const MARK = ['..#..', '.###.', '##.##', '#...#'];
const banner = (wall, u, y, w, h, mark = 'teamDark') => {
    wall(u, y + 2, u + w - 1, y + h - 1, 'team'); wall(u, y + h - 1, u + w - 1, y + h - 1, 'teamDark');
    for (let i = 0; i < 2; i++) { wall(u + 1 - i, y + i, u + (w >> 1) - 2 + (w & 1), y + i, 'team'); wall(u + ((w + 1) >> 1) + 1 - (w & 1), y + i, u + w - 2 + i, y + i, 'team'); }
    if (mark && w >= 7) stencil(wall, u + ((w - 5) >> 1), y + h - 7, MARK, { '#': mark });
};
// A post and rail fence through a list of corners.
const fence = (g, points, { y = 0, h = 6, every = 6, post = 'wood3', rail = 'wood1' } = {}) => points.slice(1).forEach(([x1, z1], i) => {
    const [x0, z0] = points[i], n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)), steps = Math.max(1, Math.round(n / every));
    g.box(x0, y + 2, z0, x1, y + 2, z1, rail).box(x0, y + h - 2, z0, x1, y + h - 2, z1, rail);
    for (let k = 0; k <= steps; k++) { const x = Math.round(x0 + (x1 - x0) * k / steps), z = Math.round(z0 + (z1 - z0) * k / steps); g.box(x, y, z, x, y + h - 1, z, post); }
});
// A saddled horse standing along x, its head towards +x (or -x when `way` is -1). x is the middle of its back.
const horse = (g, x, y, z, way = 1, coat = 'horse1', mane = 'horse2') => {
    const b = (x0, y0, z0, x1, y1, z1, c) => g.box(x + way * x0, y + y0, z + z0, x + way * x1, y + y1, z + z1, c);
    for (const [lx, lz] of [[-5, 0], [-5, 3], [4, 0], [4, 3]]) b(lx, 0, lz, lx + 1, 4, lz, (a, h) => h === y ? 'night' : coat);
    b(-6, 5, 0, 5, 9, 3, coat); b(4, 8, 1, 7, 12, 2, coat); b(6, 11, 1, 10, 13, 2, a => Math.abs(a - x) > 9 ? 'fur' : coat); b(6, 14, 1, 6, 14, 2, mane); b(3, 10, 1, 4, 14, 2, mane); b(-7, 4, 1, -7, 9, 2, mane);
    b(-3, 6, -1, 2, 9, 4, 'team'); b(-3, 10, 0, 2, 10, 3, 'teamDark'); b(-2, 11, 1, 1, 11, 2, 'leather');
};
// A stall eight wide with a half door. Whoever is in looks out; with no coat given there is only hay.
const stall = (put, u, y, coat, nose, shift = 0) => {
    const m = u + 2 + shift;
    put(u, y + 5, -2, u + 7, y + 10, 0, 'empty'); put(u, y + 5, -3, u + 7, y + 10, -3, 'coal'); put(u, y, 0, u + 7, y + 4, 0, (a, b, c) => b === y + 4 || b === y ? 'wood2' : 'plank');
    if (!coat) return put(u, y + 5, -2, u + 7, y + 6, -1, 'thatch1');
    put(m, y + 5, -2, m + 2, y + 8, 0, coat); put(m, y + 7, 1, m + 2, y + 9, 4, coat); put(m, y + 7, 5, m + 2, y + 8, 5, nose); put(m, y + 10, 1, m, y + 10, 1, coat); put(m + 2, y + 10, 1, m + 2, y + 10, 1, coat); put(m + 1, y + 9, -1, m + 1, y + 10, 0, 'hair1');
};
// A market stall: counter at the front (+z), striped awning above, trays of `goods` side by side.
const booth = (g, x, y, z, w, d, c1, c2, goods, wood = 'wood2') => {
    const x1 = x + w - 1, z1 = z + d - 1, stripe = a => Math.floor((a - x + 1) / 3) & 1 ? c2 : c1;
    for (const a of [x + 1, x1 - 1]) g.box(a, y, z + 1, a, y + 14, z + 1, wood).box(a, y, z1 - 1, a, y + 10, z1 - 1, wood);
    g.box(x + 1, y, z1 - 5, x1 - 1, y + 5, z1 - 2, (a, b) => b === y + 5 ? 'plank' : b === y ? wood : 'wood1');
    goods.forEach((c, i) => { const a = x + 2 + i * 4; if (a + 2 < x1) g.box(a, y + 6, z1 - 5, a + 2, y + 6, z1 - 3, c).set(a + 1, y + 7, z1 - 4, c); });
    for (let i = 0, run = Math.ceil((d + 2) / 3); i < 3; i++) g.box(x - 1, y + 14 - i, z + i * run - 1, x1 + 1, y + 14 - i, Math.min(z + i * run + run, z1 + 2), stripe);
    g.box(x - 1, y + 11, z1 + 2, x1 + 1, y + 12, z1 + 2, stripe);
};
// Two poles' worth of lanterns on a sagging line.
const lanterns = (g, x0, y0, z0, x1, y1, z1, sag = 3, line = 'dark') => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0)), at = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t), z0 + (z1 - z0) * t].map(Math.round);
    for (let i = 0; i <= n; i++) { const [x, y, z] = at(i / n); g.set(x, y, z, line); if (i % 5 === 3) g.box(x, y - 2, z, x, y - 1, z, 'lamp'); }
};
const heap = (g, x, y, z, w, c, top = c) => g.box(x, y, z, x + w, y, z + w, c).box(x + 1, y + 1, z + 1, x + w - 1, y + 1, z + w - 1, top);
const pot = (g, x, y, z, c = 'copper') => g.box(x, y, z, x + 2, y + 2, z + 2, (a, b) => b === y + 1 ? 'brick2' : c).set(x + 1, y + 3, z + 1, 'dark');
// A spoked wheel in the plane of a cart's side, resting on y.
const wheel = (g, x, y, z, r, rim = 'wood3', fill = 'wood2', spoke = 'plank') => g.fill(x - r, y, z, x + r, y + 2 * r, z, (a, b) => Math.hypot(a - x, b - y - r) > r - .8 ? rim : a === x || b === y + r ? spoke : fill, (a, b) => Math.hypot(a - x, b - y - r) < r + .4);
// The nose of an armoured car, looking out along +z.
const car = (g, x, y, z) => {
    g.box(x, y + 2, z, x + 7, y + 6, z + 9, (a, b, c) => b === y + 4 && a > x && a < x + 7 ? 'teamDark' : 'team').box(x + 1, y + 7, z, x + 6, y + 9, z + 5, (a, b, c) => b === y + 8 && c === z + 5 ? 'screen' : 'team').box(x + 1, y + 3, z + 9, x + 6, y + 3, z + 9, 'gun').set(x + 1, y + 5, z + 9, 'fire').set(x + 6, y + 5, z + 9, 'fire');
    for (const a of [x, x + 6]) g.box(a, y, z + 5, a + 1, y + 3, z + 8, 'rubber');
};
const COATS = [['horse1', 'bone'], ['fur', 'hair1'], ['horse2', 'bone'], ['ash', 'dark']];
// Bales of hay, tied twice.
const bale = (g, x, y, z, w = 6, d = 4) => g.box(x, y, z, x + w - 1, y + 3, z + d - 1, a => a === x + 1 || a === x + w - 2 ? 'thatch2' : 'wheat1');

// The flag at the top of a pole: it hangs from x = 0 and streams towards +x.
const flag = (x, y, z, w = 11, h = 7) => {
    const g = new Grid(w, h, 1);
    g.fill(0, 0, 0, w - 1, h - 1, 0, (a, b) => b === 0 || b === h - 1 ? 'teamDark' : 'team', (a, b) => a < w - 3 || Math.abs(b - (h - 1) / 2) > a - (w - 3));
    return { name: 'flag', grid: g, pivot: [0, 0, .5], at: [x + 1, y - h, z + .5] };
};
// A turning fan, seen from above.
const fan = (x, y, z, r, blade = 'steel', hub = 'dark') => {
    const n = 2 * r + 1, g = new Grid(n, 1, n);
    g.fill(0, 0, 0, n - 1, 0, n - 1, blade, (a, b, c) => { const p = a - r, q = c - r, d = Math.hypot(p, q); return d <= r + .2 && (Math.sin(Math.atan2(q, p) * 4 + d * .35) > .25 || d < 1.5); }).box(r, 0, r, r, 0, r, hub);
    return { name: 'spin', grid: g, pivot: [r + .5, 0, r + .5], at: [x + .5, y, z + .5], rate: 3 };
};

// ---- Tower --------------------------------------------------------------------------------------------------------

const tower = [
    // Iron: a timber watchtower on leaning legs, a fire at one corner.
    () => {
        const g = new Grid(32, 76, 32), lean = y => Math.floor(y / 13), ends = [0, 1];
        for (const a of ends) for (const b of ends) {
            const px = i => a ? 31 - i : i, pz = i => b ? 31 - i : i;
            g.box(px(3), 0, pz(3), px(7), 2, pz(7), (x, y) => y > 1 ? 'ash' : 'stone1');
            for (let y = 3; y < 40; y++) g.box(px(4 + lean(y)), y, pz(4 + lean(y)), px(5 + lean(y)), y, pz(5 + lean(y)), y % 13 === 12 ? 'dark' : 'wood2');
            g.box(px(7), 42, pz(7), px(8), 53, pz(8), 'wood2');
        }
        for (const s of ends) {
            const at = i => s ? 31 - i : i;
            g.line(6, 4, at(5), 25, 18, at(5), 'wood1').line(at(5), 4, 6, at(5), 18, 25, 'wood1');
            if (s) g.line(25, 4, at(5), 6, 18, at(5), 'wood1');
            g.box(5, 20, at(5), 26, 21, at(5), 'wood3').box(at(5), 20, 5, at(5), 21, 26, 'wood3');
            g.line(at(7), 24, 23, at(7), 37, 8, 'wood1');
        }
        g.line(8, 24, 7, 23, 37, 7, 'wood1');
        // the platform, boards running front to back, and a parapet of shields with gaps to shoot through
        g.box(3, 40, 3, 28, 41, 28, (x, y) => y === 40 ? 'wood3' : x % 4 === 3 ? 'wood2' : 'plank');
        for (const u of [3, 9, 18, 24]) for (const s of ends) {
            const at = s ? 28 : 3, c = (x, y) => y === 46 ? 'wood3' : u === 3 || u === 24 ? 'team' : 'plank';
            g.box(u, 42, at, u + 4, 46, at, c).box(at, 42, u, at, 46, u + 4, c);
        }
        const top = hipped(g, 5, 26, 5, 26, 54, (i, x, z, dy) => i > 2 ? 'team' : i === 2 && dy ? 'teamDark' : dy ? 'thatch1' : 'thatch2');
        g.box(15, top, 15, 15, top + 8, 15, 'wood3');
        // the ladder, up to the gap in the parapet
        for (const z of [14, 17]) g.box(29, 0, z, 29, 44, z, 'wood1');
        for (let y = 2; y < 42; y += 4) g.box(29, y, 15, 29, y, 16, 'plank');
        g.box(26, 20, 14, 28, 20, 17, 'wood3');
        // a fire basket on the front corner
        g.box(26, 47, 26, 28, 47, 28, 'gun').box(25, 48, 25, 29, 49, 29, 'gun').box(26, 49, 26, 28, 50, 28, 'ember').box(27, 51, 27, 27, 52, 27, 'fire');
        g.box(9, 38, 29, 21, 38, 29, 'wood3'); for (const x of [10, 20]) g.box(x, 39, 28, x, 39, 29, 'dark'); banner(onto(g, 'z', 29), 11, 22, 9, 16);
        // stores between the legs, arrows above
        crate(g, 15, 0, 9, 5); crate(g, 16, 5, 10, 3, 'wood1', 'wood3'); barrel(g, 10, 0, 11); sack(g, 13, 0, 17);
        g.box(10, 42, 20, 12, 45, 22, 'leather').box(10, 46, 21, 12, 47, 21, 'bone');
        return model(g, { extra: [flag(15, top + 9, 15)], lamps: [[27.5, 51.5, 27.5]], muzzle: [16, 45, 30] });
    },
    // Powder: a stone tower with battlements, a stair turret and a gun.
    () => {
        const g = new Grid(32, 78, 32);
        clip(g, 3, 0, 3, 28, 4, 28, 1, laid(3, 3, 28, 28, 'stone2', 'moss', { len: 6, high: 2, odds: .18 }));
        clip(g, 5, 5, 5, 26, 39, 26, 1, laid(5, 5, 26, 26, 'stone1', 'stone2', { len: 6, high: 4, odds: .2, quoin: 'ash' }));
        for (const [side, at] of [['z', 26], ['z', 5], ['x', 5], ['x', 26]]) { const w = onto(g, side, at); w(7, 22, 24, 22, 'ash'); w(14, 26, 17, 34, 'ash'); w(15, 27, 16, 33, 'lamp'); w(15, 30, 16, 30, 'dark'); }
        // brackets carry the fighting deck out over the wall
        for (const u of [6, 12, 18, 24]) for (const s of [0, 1]) g.box(u, 38, s ? 27 : 3, u + 1, 41, s ? 28 : 4, 'stone3').box(s ? 27 : 3, 38, u, s ? 28 : 4, 41, u + 1, 'stone3');
        g.box(5, 40, 5, 26, 41, 26, 'stone3').box(3, 42, 3, 28, 47, 28, (x, y, z) => y === 42 || y === 47 ? 'ash' : Math.min(x - 3, 28 - x) + Math.min(z - 3, 28 - z) < 2 ? 'ash' : 'team');
        g.box(5, 45, 5, 26, 47, 26, 'empty').box(5, 44, 5, 26, 44, 26, x => x % 4 ? 'plank' : 'wood2');
        for (const u of [3, 10, 17, 24]) for (const s of [0, 1]) g.box(u, 48, s ? 27 : 3, u + 4, 50, s ? 28 : 4, 'ash').box(s ? 27 : 3, 48, u, s ? 28 : 4, 50, u + 4, 'ash');
        // the stair turret on the back corner, roofed in the colour of its people
        clip(g, 4, 45, 4, 14, 59, 14, 1, laid(4, 4, 14, 14, 'stone1', 'stone2', { quoin: 'ash' }));
        onto(g, 'z', 14)(8, 45, 10, 50, 'wood3'); onto(g, 'z', 14)(8, 54, 10, 57, 'lamp'); onto(g, 'x', 14)(8, 54, 10, 57, 'lamp');
        const top = hipped(g, 3, 15, 3, 15, 60, (i, x, z, dy) => dy ? 'team' : 'teamDark', { rise: 3 });
        g.box(9, top, 9, 9, top + 7, 9, 'brass');
        // a bronze gun looking out over the front
        g.box(18, 45, 15, 22, 46, 23, 'wood2').rod('z', 15, 30, 20.5, 48.5, 1.6, 'brass').rod('z', 16, 18, 20.5, 48.5, 2.2, 'brass').box(20, 48, 30, 20, 48, 30, 'night');
        for (const x of [17, 23]) g.box(x, 45, 18, x, 48, 21, 'wood3');
        // door, step, lanterns and shot
        g.box(12, 0, 27, 19, 14, 28, 'stone3').box(13, 15, 27, 18, 15, 28, 'ash').box(13, 1, 28, 18, 12, 28, 'empty').box(13, 1, 27, 18, 12, 27, (x, y) => y === 4 || y === 9 ? 'dark' : x === 15 ? 'wood3' : 'wood1').box(11, 0, 28, 20, 0, 29, 'stone1');
        for (const x of [9, 22]) g.box(x, 11, 27, x, 13, 27, 'lamp').box(x, 14, 27, x, 14, 27, 'dark');
        banner(onto(g, 'x', 27), 11, 9, 9, 24);
        for (const [x, y, z] of [[23, 5, 27], [25, 5, 27], [24, 7, 27]]) g.box(x, y, z, x + 1, y + 1, z + 1, 'gun');
        return model(g, { extra: [flag(9, top + 8, 9)], lamps: [[9.5, 12, 28], [22.5, 12, 28], [15, 56, 9.5]], muzzle: [20.5, 48.5, 31] });
    },
    // Engine: a concrete gun tower with a sweeping searchlight.
    () => {
        const g = new Grid(32, 76, 32);
        clip(g, 3, 0, 3, 28, 1, 28, 1, 'concrete2');
        clip(g, 5, 2, 5, 26, 13, 26, 2, (x, y) => y === 13 ? 'ink' : y === 7 ? 'concrete2' : 'ash');
        clip(g, 8, 14, 8, 23, 43, 23, 1, (x, y) => y % 10 === 3 ? 'concrete2' : 'ash');
        for (const [side, a, b] of [['z', 23, 26], ['z', 8, 5], ['x', 23, 26], ['x', 8, 5]]) {
            const w = onto(g, side, a), low = onto(g, side, b); w(12, 16, 19, 41, 'concrete1');
            for (const y of [18, 28, 38]) { w(14, y, 17, y + 2, 'lamp'); w(13, y + 3, 18, y + 3, 'gun'); }
            low(8, 9, 23, 10, 'night');
        }
        // the gun deck: a wide slab on brackets, armoured all round
        for (const u of [10, 20]) for (const s of [0, 1]) g.box(u, 40, s ? 24 : 5, u + 1, 43, s ? 26 : 7, 'gun').box(s ? 24 : 5, 40, u, s ? 26 : 7, 43, u + 1, 'gun');
        const rim = (x, z) => Math.min(x - 3, 28 - x) + Math.min(z - 3, 28 - z), wall = (x, y, z) => { const c = rim(x, z); return c === 2 || c > 2 && (x === 3 || x === 28 || z === 3 || z === 28); };
        clip(g, 3, 44, 3, 28, 45, 28, 2, (x, y, z) => x === 3 || x === 28 || z === 3 || z === 28 ? 'ink' : 'concrete1');
        g.fill(3, 46, 3, 28, 50, 28, (x, y, z) => y === 50 ? 'steel' : [9, 22].includes(z === 3 || z === 28 ? x : z) ? 'dark' : 'team', wall);
        // twin guns in a shielded mount, high enough to clear the wall
        g.box(10, 46, 16, 21, 49, 25, 'gun').box(9, 50, 16, 22, 55, 23, (x, y) => y === 55 ? 'team' : y === 50 ? 'gun' : 'steel');
        for (const x of [11, 19]) g.box(x, 52, 24, x + 1, 53, 29, 'gun').box(x, 52, 28, x + 1, 53, 29, 'night');
        g.box(14, 52, 23, 17, 53, 23, 'screen').box(13, 56, 18, 18, 56, 21, 'teamDark');
        // the control room behind, with an aerial
        g.box(8, 46, 4, 23, 58, 13, (x, y, z) => y > 52 && y < 56 && (along(x, z, 4, 13) - 8) % 4 ? 'lamp' : y < 48 || y > 56 ? 'slate' : 'ash').box(7, 59, 3, 24, 59, 14, 'team').box(8, 60, 4, 23, 60, 13, 'teamDark');
        g.box(10, 61, 6, 10, 71, 6, 'steel').box(10, 65, 6, 13, 65, 6, 'steel').box(7, 68, 6, 10, 68, 6, 'steel').set(10, 72, 6, 'ember');
        g.box(16, 61, 7, 19, 61, 10, 'dark');
        const light = new Grid(9, 8, 9);
        light.box(3, 0, 3, 5, 0, 5, 'gun').box(0, 1, 3, 8, 5, 5, 'gun').rod('z', 1, 7, 4.5, 4.5, 3.3, (x, y, z) => z === 7 ? 'fire' : z === 6 ? 'steel' : 'slate');
        // armoured door, lamp and sandbags
        g.box(11, 2, 27, 20, 12, 27, (x, y) => y % 4 < 2 ? 'brass' : 'dark').box(13, 2, 27, 18, 10, 27, 'empty').box(13, 2, 26, 18, 10, 26, (x, y) => x === 15 && y === 6 ? 'lamp' : 'gun').box(14, 13, 27, 17, 13, 28, 'dark').box(15, 12, 28, 16, 12, 28, 'lamp');
        for (const [a, b] of [[4, 9], [22, 27]]) for (const y of [2, 4]) g.box(a, y, 28, b, y + 1, 28, x => (x + y) % 4 ? 'bone' : 'cloth');
        for (let y = 15; y < 44; y += 4) g.box(7, y, 9, 7, y, 10, 'gun');
        return model(g, { extra: [{ name: 'spin', grid: light, pivot: [4.5, 0, 4.5], at: [18, 62, 9], rate: .7 }], lamps: [[16, 11, 28], [16, 55, 14], [18, 66, 12]], muzzle: [16, 53, 30] });
    },
    // Signal: a slim sentinel with a floating eye.
    () => {
        const g = new Grid(32, 80, 32), eye = new Grid(9, 9, 9), ring = new Grid(27, 2, 27);
        clip(g, 3, 0, 3, 28, 1, 28, 7, 'slate');
        g.fill(5, 1, 5, 26, 1, 26, 'teamGlow', (x, y, z) => { const c = Math.min(x - 5, 26 - x) + Math.min(z - 5, 26 - z); return c === 6 || c > 6 && (x === 5 || x === 26 || z === 5 || z === 26); });
        clip(g, 10, 2, 10, 21, 5, 21, 2, 'ash');
        clip(g, 12, 6, 12, 19, 45, 19, 1, (x, y) => y % 12 < 2 ? 'teamGlow' : 'slate');
        // four fins sweep up from the ground, close on the shaft and open again as claws
        const reach = y => y < 34 ? 5 + 7 * Math.exp(-(y - 2) / 7) : y < 58 ? 5 + 5 * ((y - 34) / 24) ** 2 : 10 - 2 * ((y - 58) / 12) ** 2;
        for (let y = 2; y < 72; y++) { const r = Math.round(reach(y)); star(g, y, y, y < 46 ? 3 : r - 2 - (y < 50 ? 50 - y : 0), r, 1, y > 57 && y < 66 || y > 7 && y < 24 ? 'team' : y > 69 ? 'teamGlow' : 'ink'); }
        eye.ball(4.5, 4.5, 4.5, 4.3, 4.3, 4.3, (x, y) => y === 4 ? 'slate' : 'teamGlow');
        ring.fill(0, 0, 0, 26, 1, 26, (x, y, z) => Math.abs(Math.abs(x - 13) - Math.abs(z - 13)) < 2 ? 'teamGlow' : 'ink', (x, y, z) => { const r = Math.hypot(x - 13, z - 13), a = Math.atan2(z - 13, x - 13); return r > 11.2 && r < 13.4 && Math.cos(a * 2 + .8) > -.75; });
        return model(g, { extra: [{ name: 'spin', grid: ring, pivot: [13.5, 1, 13.5], at: [16, 56, 16], rate: 1.2 }, { name: 'glow', grid: eye, pivot: [4.5, 4.5, 4.5], at: [16, 62.5, 16] }], lamps: [[16, 62, 16], [16, 3, 16]], muzzle: [16, 62, 16] });
    }
];

// ---- Yard ---------------------------------------------------------------------------------------------------------

const yard = [
    // Iron: a thatched stable with horses in the stalls, and a fenced ring.
    v => {
        const g = new Grid(48, 48, 48);
        clip(g, 2, 0, 17, 45, 0, 45, 1, (x, y, z) => x > 4 && x < 28 && z > 26 && z < 44 ? x > 9 && x < 23 && z > 31 && z < 39 ? 'wheat2' : 'sand' : 'soil1');
        g.box(4, 0, 5, 43, 14, 18, (x, y, z) => y < 3 ? laid(4, 5, 43, 18, 'stone1', 'stone2', { len: 6 })(x, y, z) : framed(4, 3, 5, 43, 14, 18, 'plaster', 'wood2', 6, 9)(x, y, z));
        g.box(4, 3, 18, 43, 14, 18, 'wood3');
        for (let i = 0; i < 4; i++) stall(deep(g, 'z', 18), 5 + i * 10, 3, ...(i === (v + 2) % 4 ? [] : COATS[(i + v) % 4]), i & 1);
        // deep thatch, with the colours of the house laid over it
        const top = pitched(g, 'x', 2, 45, 1, 22, 15, { rise: 3, run: 3, skin: (i, x, dy) => x > 17 && x < 30 ? x === 18 || x === 29 ? 'teamDark' : 'team' : dy ? 'thatch1' : 'thatch2', wall: 'plank' });
        g.box(2, top, 10, 45, top, 13, x => x > 17 && x < 30 ? 'teamDark' : 'wood3').box(6, top + 1, 11, 6, top + 14, 11, 'wood3');
        g.box(43, 17, 9, 43, 22, 14, (x, y, z) => y === 17 || y === 22 || z === 9 || z === 14 ? 'wood3' : 'wheat1').box(44, 24, 11, 47, 24, 11, 'wood3').box(46, 19, 11, 46, 23, 11, 'bone').box(45, 16, 10, 47, 18, 12, 'wheat1');
        // the ring, with a horse out for a walk and a post to ride at
        fence(g, [[4, 26], [28, 26], [28, 44], [4, 44], [4, 26]], { every: 8 });
        horse(g, 15, 1, 30, v & 1 ? 1 : -1, v & 2 ? 'fur' : 'horse1');
        g.box(20, 1, 40, 20, 6, 40, 'wood2').box(16, 7, 40, 24, 7, 40, 'wood1').box(19, 6, 39, 21, 11, 41, (x, y) => y > 9 ? 'bone' : 'wheat2').box(16, 5, 41, 18, 8, 41, 'team');
        // trough, hay cart and lamp
        g.box(33, 1, 22, 42, 3, 25, (x, y, z) => y === 3 && x > 33 && x < 42 && z > 22 && z < 25 ? 'glass' : 'wood2');
        g.box(33, 4, 34, 43, 5, 40, 'wood1').box(34, 6, 34, 42, 8, 40, 'wheat1').box(35, 9, 35, 41, 10, 39, 'wheat1').box(30, 4, 37, 32, 4, 37, 'wood2').line(39, 11, 38, 41, 16, 37, 'wood3');
        for (const z of [33, 41]) wheel(g, 38, 1, z, 3);
        return model(g, { extra: [flag(6, top + 14, 11, 12, 8)], lamps: [lamppost(g, 31, 29, 11, 2, 'wood3')] });
    },
    // Powder: a cavalry yard round a cobbled court, with a clock over the gate.
    v => {
        const g = new Grid(48, 60, 48);
        clip(g, 2, 0, 2, 45, 0, 45, 1, (x, y, z) => x > 19 && x < 28 || z > 29 && z < 34 && x > 14 ? 'stone1' : x === 2 || x === 45 || z === 45 ? 'ash' : 'stone2');
        const block = (x0, z0, x1, z1, y1) => g.box(x0, 0, z0, x1, y1, z1, (x, y, z) => y < 3 ? 'brick1' : y === 11 && y1 > 14 ? 'ash' : laid(x0, z0, x1, z1, 'plaster', 'plaster', { quoin: 'ash' })(x, y, z));
        const tiles = (i, x, dy) => dy ? 'tile1' : 'tile2';
        block(3, 4, 44, 17, 19); block(3, 18, 13, 43, 12);
        const front = onto(g, 'z', 17), back = onto(g, 'z', 4), court = deep(g, 'x', 13);
        for (const x of [16, 31, 39]) for (const w of x > 16 ? [front, back] : [back]) { w(x - 1, 13, x + 2, 17, 'wood2'); w(x, 14, x + 1, 17, 'lamp'); }
        for (const x of [31, 38]) { front(x, 1, x + 5, 9, 'wood3'); front(x + 1, 1, x + 4, 8, (a, y) => y === 7 || y === 2 ? 'dark' : 'wood1'); }
        for (let i = 0; i < 2; i++) stall(court, 22 + i * 11, 1, ...(i === (v & 1) ? COATS[v] : COATS[(v + 2) % 4]), i);
        const over = pitched(g, 'x', 2, 45, 2, 19, 20, { rise: 3, run: 3, skin: tiles, wall: 'plaster' });
        g.box(2, over, 10, 45, over, 11, 'bone');
        const wing = pitched(g, 'z', 20, 45, 2, 14, 13, { rise: 3, run: 3, skin: (i, z, dy) => z > 27 && z < 38 ? z === 28 || z === 37 ? 'teamDark' : 'team' : tiles(i, z, dy), wall: 'plaster' });
        g.box(8, wing, 20, 8, wing, 45, 'bone'); onto(g, 'z', 43)(6, 1, 10, 8, 'wood3'); onto(g, 'z', 43)(7, 1, 9, 7, 'wood1'); onto(g, 'z', 43)(7, 14, 9, 16, 'lamp');
        // the gate tower: doors in the colours of the house, a clock, a pointed roof
        g.box(18, 0, 6, 29, 33, 19, laid(18, 6, 29, 19, 'plaster', 'plaster', { quoin: 'ash' })).box(18, 0, 19, 29, 2, 19, 'brick1').box(18, 21, 6, 29, 21, 19, 'ash');
        const gate = onto(g, 'z', 19); gate(19, 0, 28, 13, 'ash'); gate(21, 14, 26, 14, 'ash'); gate(20, 1, 27, 12, (x, y) => x === 23 || y === 12 || y === 1 ? 'teamDark' : 'team'); gate(22, 13, 25, 13, 'teamDark'); g.set(22, 6, 19, 'brass').set(24, 6, 19, 'brass');
        g.fill(20, 23, 20, 27, 30, 20, (x, y) => (x - 23.5) ** 2 + (y - 26.5) ** 2 > 11 ? 'brass' : 'bone', (x, y) => (x - 23.5) ** 2 + (y - 26.5) ** 2 < 18).box(23, 26, 20, 23, 29, 20, 'night').box(23, 26, 20, 25, 26, 20, 'night');
        for (const x of [18, 29]) onto(g, 'x', x)(11, 25, 14, 30, (a, y) => y === 25 ? 'ash' : 'lamp');
        const tip = hipped(g, 16, 31, 5, 20, 34, (i, x, z, dy) => dy ? 'team' : 'teamDark', { rise: 3 });
        g.box(23, tip, 12, 23, tip + 8, 12, 'brass');
        // low wall and gate posts, two jumps, and a rider's horse waiting by the trough
        g.box(44, 1, 18, 44, 4, 44, 'plaster').box(31, 1, 44, 44, 4, 44, 'plaster').box(44, 5, 18, 44, 5, 44, 'ash').box(31, 5, 44, 44, 5, 44, 'ash');
        for (const x of [17, 29]) g.box(x, 1, 43, x + 2, 8, 45, 'ash').box(x, 9, 43, x + 2, 11, 45, (a, y, z) => a === x + 1 || z === 44 ? 'lamp' : 'dark').box(x, 12, 43, x + 2, 12, 45, 'dark');
        for (const z of [36, 40]) { const h = z > 38 ? 4 : 6; for (const y of [2, h]) g.box(34, y, z, 41, y, z, x => (x - 34 >> 1) & 1 ? 'team' : 'white'); for (const x of [33, 42]) g.box(x, 1, z, x, h + 1, z, 'wood2'); }
        horse(g, 31, 1, 25, v & 1 ? 1 : -1, v & 2 ? 'horse2' : 'horse1', 'hair1');
        g.box(32, 1, 20, 41, 3, 22, (x, y, z) => y === 3 && x > 32 && x < 41 && z === 21 ? 'glass' : 'stone1'); bale(g, 38, 1, 26); bale(g, 38, 1, 30); bale(g, 38, 5, 28);
        return model(g, { extra: [flag(23, tip + 9, 12)], lamps: [[18.5, 10.5, 44.5], [30.5, 10.5, 44.5], [24, 17, 21]] });
    },
    // Engine: a motor yard with three bays under a saw-tooth roof, a fuel tank and a loading ramp.
    v => {
        const g = new Grid(48, 56, 48), front = onto(g, 'z', 23);
        clip(g, 2, 0, 2, 45, 0, 45, 1, (x, y, z) => z > 24 && z < 42 && (x === 16 || x === 29) ? 'bone' : z > 42 ? (x >> 1) % 3 ? 'brass' : 'dark' : z > 23 && z < 26 ? 'concrete2' : 'concrete1');
        g.box(3, 0, 4, 44, 17, 23, (x, y, z) => y < 2 ? 'dark' : y > 15 ? 'ink' : laid(3, 4, 44, 23, 'brick1', 'brick2', { quoin: 'ash', high: 4, len: 6 })(x, y, z));
        // the bays: one shut, one open with a car coming out, one half up
        [5, 18, 31].forEach((x, i) => {
            const lift = (i + v) % 3 === 0 ? 0 : (i + v) % 3 === 1 ? 12 : 6;
            front(x - 1, 1, x + 10, 14, 'ash'); front(x, 1, x + 9, 13, (a, y) => y & 1 ? 'steel' : 'iron');
            front(x + 1, 15, x + 8, 15, 'dark'); front(x + 4, 15, x + 5, 15, 'lamp');
            if (lift) g.box(x, 1, 18, x + 9, lift, 23, 'empty').box(x, 1, 17, x + 9, lift, 17, 'gun').box(x + 1, lift - 1, 17, x + 8, lift - 1, 17, 'lamp').box(x, 0, 18, x + 9, 0, 23, 'dark');
            if (lift === 12) car(g, x + 1, 1, 18);
        });
        const side = onto(g, 'x', 44), rear = onto(g, 'z', 4); side(9, 6, 18, 12, 'ash'); for (const u of [10, 15]) { side(u, 7, u + 2, 11, 'lamp'); side(u, 9, u + 2, 9, 'gun'); }
        for (const u of [7, 20, 33]) { rear(u - 1, 7, u + 8, 13, 'ash'); rear(u, 8, u + 7, 12, x => (x - u) % 3 === 2 ? 'gun' : 'lamp'); }
        // saw-tooth lights, and a flat roof with an air vent and the sign of the yard
        for (const z of [4, 14]) for (let i = 0; i < 3; i++) g.box(3, 18 + i * 2, z + i * 3, 30, 19 + i * 2, z + 9, (x, y, c) => c === z + 9 ? (x - 3) % 7 === 0 || y === 23 ? 'gun' : 'lamp' : x > 11 && x < 22 ? 'team' : x === 11 || x === 22 ? 'ink' : 'slate');
        g.box(31, 18, 4, 44, 18, 23, (x, y, z) => x === 31 || x === 44 || z === 4 || z === 23 ? 'ink' : 'concrete2');
        g.box(33, 19, 10, 41, 21, 18, (x, y) => y === 21 ? 'team' : 'steel').box(34, 21, 11, 40, 21, 17, 'night').rod('y', 18, 33, 41.5, 7.5, 1.2, (x, y) => y > 30 ? 'dark' : y === 26 ? 'brass' : 'iron');
        g.box(32, 19, 23, 43, 29, 23, (x, y) => x === 32 || x === 43 || y === 19 || y === 29 ? 'team' : 'night');
        stencil(onto(g, 'z', 23), 34, 20, ['..####..', '.#....#.', '#..##..#', '#.#..#.#', '#.#..#.#', '#..##..#', '.#....#.', '..####..'], { '#': 'teamGlow' });
        for (const x of [34, 41]) g.line(x, 27, 22, x, 19, 20, 'gun');
        // a fuel tank on cradles, its pipe, and a pump under a lamp
        for (const z of [29, 38]) g.box(35, 1, z, 43, 4, z + 1, 'concrete2');
        g.fill(35, 3, 26, 43, 11, 41, (x, y, z) => z > 31 && z < 36 ? 'team' : z === 26 || z === 41 ? 'steel' : 'ink', (x, y) => Math.abs(x - 39) + Math.abs(y - 7) < 7).box(38, 12, 29, 40, 12, 31, 'gun').box(39, 1, 42, 39, 7, 42, 'copper').set(39, 7, 42, 'ember');
        g.box(29, 1, 33, 31, 7, 35, (x, y, z) => y === 5 && z !== 33 ? 'screen' : y > 5 ? 'teamDark' : 'team').box(32, 2, 34, 34, 2, 34, 'rubber').box(28, 0, 32, 32, 0, 36, 'ash');
        // the ramp up to the loading deck, dark where the wheels go
        for (let i = 0; i < 5; i++) g.box(4, 1 + i, 25, 13, 1 + i, 43 - i * 2, x => x === 4 || x === 13 ? 'brass' : x === 6 || x === 7 || x === 10 || x === 11 ? 'dark' : 'concrete2');
        crate(g, 5, 6, 25, 5); crate(g, 6, 11, 26, 3, 'team', 'teamDark'); barrel(g, 11, 6, 25, 'gun', 'brass', 'dark'); barrel(g, 5, 6, 31, 'copper', 'dark', 'dark');
        // tyres in stacks, one left lying
        for (const [x, z, n] of [[18, 26, 3], [23, 40, 1]]) for (let i = 0; i < n; i++) clip(g, x, 1 + i * 2, z, x + 4, 2 + i * 2, z + 4, 1, (a, y, c) => a === x + 2 && c === z + 2 ? 'steel' : y & 1 ? 'dark' : 'rubber');
        const lamps = [lamppost(g, 16, 42, 15, 3), lamppost(g, 44, 44, 15, -3)];
        return model(g, { extra: [fan(37, 22, 14, 3)], lamps: [...lamps, [38, 24, 25]], smoke: [[42, 34, 8]] });
    },
    // Signal: a hover yard. A white shell for a hangar, two lit pads, a lancer waiting on one.
    v => {
        const g = new Grid(48, 56, 48), m = 23.5, ring = new Grid(17, 2, 17), pads = v & 1 ? [35, 12] : [12, 35];
        clip(g, 2, 0, 2, 45, 0, 45, 6, (x, y, z) => Math.abs(x - m) < 1 && z > 20 || z === 22 && x > 5 && x < 42 ? 'teamGlow' : Math.abs(x - m) < 5 && z > 22 ? 'slate' : 'concrete2');
        // the shell: a flat arch, ribbed, open to the front, with a broad band in the colours of its people
        const rise = x => 22 * (1 - (Math.abs(x - m) / 20.5) ** 2.6) ** (1 / 2.6), rib = z => z === 3 || z === 20;
        g.fill(4, 0, 3, 43, 22, 20, (x, y, z) => rib(z) ? 'slate' : z > 7 && z < 15 ? z === 8 || z === 14 ? 'teamDark' : 'team' : 'ink', (x, y) => y < rise(x));
        g.fill(8, 1, 10, 39, 17, 20, 'empty', (x, y) => y < rise(x) - 4).fill(8, 1, 9, 39, 17, 9, (x, y) => y === 9 ? 'screen' : Math.abs(x - m) % 8 < 1 ? 'dark' : 'slate', (x, y) => y < rise(x) - 4);
        g.fill(7, 1, 20, 40, 18, 20, 'teamGlow', (x, y) => y < rise(x) - 3 && y >= rise(x) - 4).box(8, 0, 10, 39, 0, 20, (x, y, z) => Math.abs(x - m) < 1 ? 'teamGlow' : z === 20 ? 'ink' : 'concrete2');
        g.box(10, 1, 10, 15, 4, 13, 'ash').box(11, 5, 10, 14, 5, 13, 'screen').box(31, 1, 10, 37, 6, 12, 'ash').box(32, 3, 13, 36, 5, 13, 'screen');
        g.box(20, 22, 6, 27, 23, 17, 'slate').box(21, 24, 7, 26, 24, 9, 'teamGlow').box(21, 24, 14, 26, 24, 16, 'teamGlow');
        const rear = onto(g, 'z', 3); rear(12, 1, 35, 13, 'ash'); rear(14, 2, 33, 9, (x, y) => x % 4 === 1 ? 'dark' : y % 3 ? 'gun' : 'steel'); rear(14, 11, 33, 11, 'teamGlow'); rear(20, 15, 27, 17, 'team');
        // the pads
        for (const cx of pads) {
            clip(g, cx - 8, 1, 26, cx + 8, 2, 42, 5, (x, y, z) => { const d = Math.hypot(x - cx, z - 34); return y < 2 ? 'dark' : d > 6 && d < 7.2 ? Math.min(Math.abs(x - cx), Math.abs(z - 34)) > 2 ? 'teamGlow' : 'slate' : d > 7.2 ? 'ink' : d < 1.5 ? 'team' : 'slate'; });
            for (const [dx, dz] of [[-8, 0], [8, 0]]) g.box(cx + dx, 1, 33, cx + dx, 5, 35, 'ink').box(cx + dx, 6, 34, cx + dx, 6, 34, 'teamGlow');
        }
        // the lancer on the first pad, held up by its own field; a scanning ring over the other
        const [px, qx] = pads;
        g.box(px - 1, 3, 32, px + 1, 5, 36, 'teamGlow').box(px - 2, 6, 27, px + 2, 8, 40, (x, y, z) => z === 40 ? 'gun' : y === 8 ? 'team' : 'ink').box(px - 1, 9, 29, px + 1, 10, 34, (x, y, z) => z === 34 ? 'screen' : 'team').box(px, 7, 41, px, 7, 45, 'steel');
        for (const s of [-1, 1]) g.box(px + s * 3, 6, 28, px + s * 5, 7, 33, (x, y, z) => z === 28 ? 'teamGlow' : 'ink').box(px + s * 3, 6, 37, px + s * 4, 7, 39, 'teamDark');
        ring.fill(0, 0, 0, 16, 1, 16, (x, y, z) => x === 8 || z === 8 ? 'ink' : 'teamGlow', (x, y, z) => { const r = Math.hypot(x - 8, z - 8); return r > 6.6 && r < 8.4 && (y === 0 || Math.min(Math.abs(x - 8), Math.abs(z - 8)) < 2); });
        // a slim mast by the hangar and lights along the way out
        g.box(41, 1, 24, 42, 34, 25, (x, y) => y > 30 ? 'teamGlow' : y % 9 === 8 ? 'slate' : 'ink').box(39, 27, 24, 44, 28, 25, 'team');
        for (const z of [28, 35, 42]) for (const x of [m - 5.5, m + 5.5]) g.box(x, 1, z, x, 2, z, 'lamp');
        return model(g, { extra: [{ name: 'spin', grid: ring, pivot: [8.5, 0, 8.5], at: [qx + .5, 9, 34.5], rate: 1 }], lamps: [[px, 5, 34], [24, 10, 18]] });
    }
];

// ---- Market -------------------------------------------------------------------------------------------------------

const FRUIT = ['berry', 'leaf3', 'wheat1', 'copper', 'crystal2', 'bone'];
const pick = (v, n) => Array.from({ length: n }, (_, i) => FRUIT[(i * 2 + v + (i >> 1)) % FRUIT.length]);

const market = [
    // Iron: a market day. A shingled hall, a striped tent, stalls, a well and a string of lanterns.
    v => {
        const g = new Grid(48, 52, 48);
        clip(g, 2, 0, 2, 45, 0, 45, 1, (x, y, z) => z > 19 && z < 27 || x > 18 && x < 25 && z > 19 ? 'sand' : 'soil1');
        // the hall, open along the front
        g.box(3, 1, 3, 27, 13, 16, (x, y, z) => y < 3 ? laid(3, 3, 27, 16, 'stone1', 'stone2', { len: 6 })(x, y, z) : framed(3, 3, 3, 27, 13, 16, 'plaster', 'wood2', 6)(x, y, z));
        for (const x of [4, 12, 20]) { const c = pick(v + x, 2); g.box(x, 3, 13, x + 6, 11, 16, 'empty').box(x, 4, 12, x + 6, 11, 12, 'wood3').box(x, 9, 13, x + 6, 9, 13, 'lamp').box(x, 3, 14, x + 6, 5, 16, (a, y) => y === 5 ? 'plank' : 'wood1').box(x, 6, 14, x + 2, 6, 16, c[0]).box(x + 4, 6, 14, x + 6, 6, 16, c[1]); }
        const top = pitched(g, 'x', 2, 28, 1, 18, 14, { rise: 3, run: 3, skin: (i, x, dy) => x > 11 && x < 19 ? x === 12 || x === 18 ? 'teamDark' : 'team' : dy ? 'wood1' : 'wood2', wall: 'plank' });
        g.box(2, top, 9, 28, top, 10, 'wood3').box(4, top + 1, 9, 4, top + 13, 9, 'wood3');
        // the tent
        for (const a of [31, 43]) for (const b of [5, 17]) g.box(a, 1, b, a, 13, b, 'wood3');
        g.box(31, 1, 5, 43, 13, 6, (x, y) => (x - 30 >> 1) & 1 ? 'team' : 'bone');
        hipped(g, 30, 44, 4, 18, 13, (i, x, z, dy) => i > 3 ? 'teamDark' : (Math.abs(x - 37) > Math.abs(z - 11) ? z - 4 : x - 30) % 6 < 3 ? 'team' : 'bone', { rise: 2, run: 1, layers: 3 });
        hipped(g, 33, 41, 7, 15, 19, (i, x, z) => (Math.abs(x - 37) > Math.abs(z - 11) ? z - 4 : x - 30) % 6 < 3 ? 'team' : 'bone', { rise: 3 });
        g.box(34, 1, 10, 40, 4, 13, (x, y) => y === 4 ? 'teamDark' : 'team').box(35, 5, 11, 36, 6, 12, 'brass').box(38, 5, 11, 39, 5, 12, 'crystal2');
        // two stalls at the front, each with its own wares
        booth(g, 5, 1, 29, 14, 10, 'team', 'bone', pick(v, 3)); booth(g, 26, 1, 28, 14, 10, v & 1 ? 'copper' : 'ash', 'bone', pick(v + 3, 3));
        // the well, wares on a rug, and things waiting to be carried home
        g.box(40, 1, 39, 45, 4, 44, (x, y) => y === 4 ? 'ash' : 'stone1').box(41, 2, 40, 44, 4, 43, 'empty').box(41, 1, 40, 44, 2, 43, 'glass').box(40, 5, 41, 40, 11, 42, 'wood2').box(45, 5, 41, 45, 11, 42, 'wood2').box(39, 12, 40, 46, 12, 43, 'wood1').box(39, 13, 41, 46, 13, 42, 'wood3').box(41, 9, 41, 44, 9, 42, 'wood3').box(42, 5, 41, 42, 8, 41, 'bone');
        g.box(22, 1, 41, 35, 1, 45, (x, y, z) => x === 22 || x === 35 || z === 41 || z === 45 ? 'teamDark' : 'team'); pot(g, 24, 2, 42); pot(g, 28, 2, 42, 'brass'); heap(g, 31, 2, 42, 2, FRUIT[v]);
        barrel(g, 4, 1, 42); barrel(g, 8, 1, 43); crate(g, 13, 1, 42, 4); sack(g, 42, 1, 32); heap(g, 37, 1, 21, 3, 'leaf3', 'leaf2');
        g.box(23, 1, 27, 23, 17, 27, 'wood3'); lanterns(g, 23, 17, 27, 43, 14, 19);
        return model(g, { extra: [flag(4, top + 13, 9)], lamps: [[33, 11, 23], [16, 9, 17], [25, 13, 23]] });
    },
    // Powder: a covered hall on stone columns under a two-storey roof.
    v => {
        const g = new Grid(48, 60, 48), cols = [5, 14, 23, 32, 41], rows = [7, 17, 27, 37];
        g.box(2, 0, 2, 45, 0, 45, 'stone2').box(3, 1, 5, 44, 2, 40, (x, y, z) => y < 2 ? 'ash' : z % 10 === 4 ? 'stone1' : 'plaster');
        for (const x of cols) for (const z of rows) if (x === 5 || x === 41 || z === 7 || z === 37) g.box(x, 3, z, x + 2, 15, z + 2, (a, y) => y < 5 || y > 13 ? 'ash' : 'bone');
        // lintels with small brackets, so each bay reads as an arch
        for (const s of [0, 1]) {
            g.box(5, 14, s ? 38 : 8, 43, 17, s ? 38 : 8, (x, y) => y === 17 ? 'wood3' : 'wood2').box(s ? 42 : 6, 14, 8, s ? 42 : 6, 17, 38, (x, y) => y === 17 ? 'wood3' : 'wood2');
            if (s) for (const x of cols) for (const d of [-1, 3]) if (x + d > 5 && x + d < 43) g.box(x + d, 12, 38, x + d, 13, 38, 'wood2');
        }
        g.box(7, 17, 9, 41, 17, 37, 'wood3');
        // the roof: a skirt, a band of windows, and a high roof in the colours of its people
        const tile = (i, x, z, dy) => Math.min(x - 2, 45 - x) - i * 3 < 2 && Math.min(z - 4, 41 - z) - i * 3 < 2 ? 'ash' : dy ? 'tile1' : 'tile2', skirt = hipped(g, 2, 45, 4, 41, 18, tile, { rise: 2, run: 3, layers: 3 });
        g.box(12, skirt, 14, 35, skirt + 5, 31, (x, y, z) => { const u = along(x, z, 14, 31) - (z === 14 || z === 31 ? 12 : 14); return y > skirt + 4 ? 'wood3' : y === skirt || u % 5 === 0 || x === 35 || z === 31 && x === 12 ? 'ash' : 'lamp'; });
        const top = pitched(g, 'x', 9, 38, 11, 34, skirt + 6, { rise: 3, run: 3, skin: (i, x, dy) => x > 14 && x < 33 ? dy ? 'team' : 'teamDark' : dy ? 'tile1' : 'tile2', wall: 'plaster' });
        g.box(9, top, 22, 38, top, 23, 'bone');
        for (const x of [11, 36]) g.box(x, skirt + 8, 21, x, skirt + 11, 24, 'lamp');
        g.box(21, top, 20, 26, top + 5, 25, (x, y, z) => (x === 21 || x === 26) && (z === 20 || z === 25) || y > top + 4 ? 'bone' : y === top ? 'ash' : 'brass'); const tip = hipped(g, 20, 27, 19, 26, top + 6, 'teamDark', { rise: 2 }); g.box(23, tip, 22, 23, tip + 7, 22, 'brass');
        // wares between the columns
        [[8, 34], [17, 34], [26, 34], [35, 34]].forEach(([x, z], i) => { const c = pick(v + i, 2); if (i === (v + 1) % 4) return barrel(g, x, 3, z) && barrel(g, x + 3, 3, z - 1, 'wood2'); g.box(x, 3, z, x + 5, 6, z + 3, (a, y) => y === 6 ? 'plank' : i & 1 ? 'team' : 'wood1').box(x, 7, z, x + 2, 7, z + 2, c[0]).box(x + 3, 7, z + 1, x + 5, 7, z + 3, c[1]).box(x + 1, 8, z + 1, x + 1, 8, z + 1, c[0]); });
        g.box(38, 3, 21, 41, 6, 26, (x, y) => y === 6 ? 'plank' : 'wood1').box(38, 7, 21, 40, 7, 23, FRUIT[(v + 3) % 6]).box(39, 7, 24, 41, 7, 26, FRUIT[(v + 5) % 6]);
        for (const x of [10, 19, 28, 37]) g.box(x, 12, 38, x, 13, 38, 'dark').box(x, 10, 38, x, 11, 38, 'lamp').box(x, 14, 38, x, 14, 38, 'wood2');
        // steps, a barrow, sacks and lamps in front
        g.box(19, 1, 41, 28, 1, 42, 'ash'); g.box(32, 3, 42, 39, 5, 45, 'wood1').box(33, 6, 42, 38, 6, 45, FRUIT[v]).box(34, 7, 43, 37, 7, 44, FRUIT[v]).box(29, 4, 42, 31, 4, 42, 'wood3').box(29, 4, 45, 31, 4, 45, 'wood3').box(36, 1, 41, 38, 3, 41, 'wood3').box(36, 1, 45, 38, 3, 45, 'wood3').box(33, 1, 43, 33, 2, 44, 'wood3');
        crate(g, 5, 1, 42, 4); crate(g, 10, 1, 41, 4, 'wood1'); sack(g, 15, 1, 42); sack(g, 5, 5, 42, 'cloth');
        return model(g, { extra: [flag(23, tip + 8, 22)], lamps: [lamppost(g, 43, 43, 12, -2), lamppost(g, 3, 43, 12, 2), [24, 27, 33]] });
    },
    // Engine: an arcade. A glass vault between two blocks of shops, lit signs over the pavement.
    v => {
        const g = new Grid(48, 60, 48), front = onto(g, 'z', 37), m = 23.5;
        g.box(2, 0, 2, 45, 0, 45, (x, y, z) => z > 43 ? 'ash' : Math.abs(x - m) < 5 ? (z & 3) < 2 ? 'ink' : 'slate' : 'concrete1');
        for (const [x0, x1, h] of [[3, 16, 22], [31, 44, 27]]) {
            const wall = laid(x0, 4, x1, 37, 'brick1', 'brick2', { quoin: 'bone', high: 4, len: 6, odds: .15 }), out = x0 < 9 ? x0 : x1;
            g.box(x0, 1, 4, x1, h, 37, (x, y, z) => y < 3 ? 'dark' : y === 13 || y > h - 2 ? 'bone' : wall(x, y, z)).box(x0 + 1, h, 5, x1 - 1, h, 36, 'empty').box(x0 + 1, h - 1, 5, x1 - 1, h - 1, 36, 'slate');
            // a shop window under a striped awning, and lit rooms above
            front(x0 + 1, 2, x1 - 1, 11, 'dark'); front(x0 + 2, 3, x0 + 8, 10, 'lamp'); front(x0 + 5, 3, x0 + 5, 10, 'dark'); front(x0 + 10, 1, x1 - 2, 9, 'team'); front(x0 + 10, 5, x1 - 2, 8, 'lamp');
            g.box(x0 + 2, 3, 36, x0 + 8, 4, 37, 'empty').box(x0 + 2, 3, 36, x0 + 4, 4, 36, FRUIT[v]).box(x0 + 6, 3, 36, x0 + 8, 4, 36, FRUIT[(v + 2) % 6]);
            for (let i = 0; i < 2; i++) g.box(x0, 13 - i, 38 + i * 2, x1, 13 - i, 40 + i * 2, x => Math.floor((x - x0) / 2) & 1 ? 'ink' : x0 < 9 ? 'team' : 'copper');
            g.box(x0, 11, 41, x1, 11, 41, x => Math.floor((x - x0) / 2) & 1 ? 'ink' : x0 < 9 ? 'team' : 'copper');
            for (let y = 15; y + 4 < h; y += 6) { for (const x of [x0 + 2, x0 + 6, x0 + 10]) { front(x, y, x + 1, y + 3, 'lamp'); front(x - 1, y - 1, x + 2, y - 1, 'bone'); } for (const z of [8, 15, 22, 29]) { onto(g, 'x', out)(z, y, z + 2, y + 3, z % 4 ? 'lamp' : 'glass'); onto(g, 'x', out)(z - 1, y - 1, z + 3, y - 1, 'bone'); } }
            for (const x of [x0 + 2, x0 + 8]) { onto(g, 'z', 4)(x, 5, x + 3, 9, 'glass'); onto(g, 'z', 4)(x, 15, x + 3, 18, 'lamp'); }
        }
        // the vault: iron ribs and glass, lit in every other bay
        const rise = x => 16 + 13 * Math.sqrt(Math.max(0, 1 - ((x - m) / 7.6) ** 2));
        g.fill(17, 1, 5, 30, 29, 36, (x, y, z) => (z - 5) % 6 < 1 || y < 14 ? 'gun' : Math.abs(x - m) < 1 ? 'steel' : (z - 5) % 12 < 6 ? 'glass' : 'lamp', (x, y) => y <= rise(x));
        g.fill(17, 1, 37, 30, 30, 38, (x, y) => y > rise(x) - 1.2 || y === 14 || x === 17 || x === 30 ? 'steel' : y > 14 ? (x - 17) % 4 === 0 ? 'steel' : 'screen' : 'lamp', (x, y) => y <= rise(x) + .6).box(19, 1, 34, 28, 12, 38, 'empty').box(19, 1, 33, 28, 12, 33, (x, y) => x === 23 || x === 24 || y > 10 ? 'gun' : 'lamp');
        g.fill(19, 1, 5, 28, 27, 5, (x, y) => y < 12 ? (x === 23 || x === 24 ? 'dark' : 'teamDark') : (x - 19) % 3 === 0 || y === 12 || y === 19 ? 'gun' : 'lamp', (x, y) => y < rise(x) - 1.5);
        g.box(18, 14, 39, 29, 18, 39, (x, y) => y === 14 || y === 18 || x === 18 || x === 29 ? 'team' : 'night'); stencil(onto(g, 'z', 39), 19, 15, ['.#...##...', '###..##.#.', '.#...##.##'], { '#': 'teamGlow' });
        // blade signs on the corners
        for (const [x, y] of [[4, 15], [43, 16]]) { g.box(x, y, 38, x, y + 12, 43, (a, b, c) => b === y || b === y + 12 || c === 38 || c === 43 ? 'team' : 'night'); for (const q of [2, 6]) g.box(x, y + q, 40, x, y + q + 2, 41, 'teamGlow').box(x, y + q + 1, 39, x, y + q + 1, 42, 'teamGlow'); }
        // roofs: a painted deck and a fan on one, a water tank and a skylight on the other
        g.box(5, 22, 7, 14, 22, 20, (x, y, z) => x === 5 || x === 14 || z === 7 || z === 20 ? 'teamDark' : 'team').box(6, 22, 24, 14, 24, 32, (x, y) => y === 24 ? 'gun' : 'steel').box(7, 24, 25, 13, 24, 31, 'night');
        for (const [a, b] of [[34, 8], [40, 8], [34, 14], [40, 14]]) g.box(a, 27, b, a, 30, b, 'dark');
        clip(g, 33, 31, 7, 41, 38, 15, 2, (x, y) => y === 33 || y === 36 ? 'dark' : 'wood1'); hipped(g, 33, 41, 7, 15, 39, 'teamDark', { rise: 1, run: 2, cut: 2 });
        g.box(34, 27, 21, 41, 28, 32, (x, y, z) => x === 34 || x === 41 || z === 21 || z === 32 || z === 26 ? 'steel' : z < 26 ? 'glass' : 'lamp');
        // a news stand, parcels and street lamps
        g.box(19, 1, 41, 23, 5, 44, (x, y) => y === 5 ? 'teamDark' : y === 3 ? 'bone' : 'team'); crate(g, 38, 1, 42, 3); crate(g, 41, 1, 41, 4, 'plank', 'team'); crate(g, 39, 4, 42, 2, 'bone', 'cloth');
        return model(g, { extra: [fan(10, 25, 28, 3)], lamps: [lamppost(g, 27, 44, 14, 2), lamppost(g, 7, 44, 13, 2), [23, 8, 39], [24, 25, 20]] });
    },
    // Signal: the exchange. Prices turn in the air over a white rotunda.
    v => {
        const g = new Grid(48, 60, 48), c = 24, r = (x, z) => Math.hypot(x + .5 - c, z + .5 - c), beam = (x, z) => Math.min(Math.abs(x + .5 - c), Math.abs(z + .5 - c));
        clip(g, 2, 0, 2, 45, 0, 45, 7, (x, y, z) => beam(x, z) < 1 && (x + z) % 6 < 3 ? 'teamGlow' : beam(x, z) < 4 ? 'slate' : 'concrete1');
        // the rotunda: eight glass bays between white piers, under a wide brim edged with light
        const drum = (y0, y1, q, paint) => g.fill(2, y0, 2, 45, y1, 45, paint, (x, y, z) => r(x, z) < q);
        const bay = (x, z) => { const a = (Math.atan2(z + .5 - c, x + .5 - c) / Math.PI * 4 + 8.5) % 1; return Math.abs(a - .5) < .32; };
        drum(1, 12, 13.6, (x, y, z) => y < 3 ? 'slate' : bay(x, z) ? y === 8 ? 'slate' : 'screen' : 'ink');
        drum(13, 13, 17, 'teamGlow'); drum(14, 15, 17.6, (x, y, z) => beam(x, z) < 3 ? 'team' : 'ink'); drum(16, 18, 11.6, (x, y, z) => beam(x, z) < 3 ? 'team' : y > 17 && r(x, z) < 9 ? 'glass' : 'slate');
        for (const s of [1, 0]) g.box(20, 1, s ? 36 : 9, 27, 11, s ? 39 : 12, (x, y) => x < 22 || x > 25 || y > 9 ? 'team' : 'slate').box(22, 1, s ? 37 : 9, 25, 9, s ? 39 : 11, 'empty');
        g.box(22, 1, 36, 25, 9, 36, 'lamp').box(22, 1, 12, 25, 9, 12, 'lamp');
        // four masts round the square
        for (const a of [7, 40]) for (const b of [7, 40]) g.box(a, 1, b, a + 1, 23, b + 1, (x, y) => y > 20 ? 'teamGlow' : y < 4 ? 'team' : y === 12 ? 'slate' : 'ink');
        // the tape: a ring of prices that turns over the roof
        const band = new Grid(33, 2, 33), tape = '##..#.###.#..##.#..###.#.##..#.#.';
        band.fill(0, 0, 0, 32, 1, 32, (x, y, z) => y ? 'ink' : tape[Math.floor((Math.atan2(z - 16, x - 16) / Math.PI + 1) * 34) % tape.length] === '#' ? 'teamGlow' : 'dark', (x, y, z) => { const d = Math.hypot(x - 16, z - 16); return d > 14.6 && d < 16.3; });
        // what is up, what is steady and what is down, in tall signs of light
        const signs = new Grid(27, 11, 2), show = (x, rows, ink) => stencil((a, b, p, q, k) => signs.box(a, b, 0, p, q, 1, k), x, 0, rows, { '#': ink });
        show(0, ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..'], 'teamGlow');
        for (const [x, h] of [[9, 4], [12, 7], [15, 10]]) signs.box(x, 0, 0, x + 1, h, 1, 'screen');
        show(20, ['..###..', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..', '#######', '.#####.', '..###..', '...#...'], 'ember');
        // stands along the way in, each with its own light
        for (const [x, z, k] of [[14, 40, FRUIT[v]], [30, 40, FRUIT[(v + 2) % 6]], [40, 29, FRUIT[(v + 4) % 6]]]) g.box(x, 1, z, x + 3, 3, z + 3, 'ink').box(x, 4, z, x + 3, 4, z + 3, 'team').box(x + 1, 5, z + 1, x + 2, 6, z + 2, k);
        return model(g, { extra: [{ name: 'spin', grid: band, pivot: [16.5, 0, 16.5], at: [24, 19, 24], rate: .35 }, { name: 'glow', grid: signs, pivot: [13.5, 0, 1], at: [24, 25, 24] }], lamps: [[24, 7, 40]] });
    }
];

// ---- Foundry ------------------------------------------------------------------------------------------------------

// A chimney that narrows once, with bands round it and a dark mouth.
const stack = (g, x, z, w, y0, y1, c, band, lip = 'dark') => { const mid = y0 + Math.round((y1 - y0) * .4); g.box(x, y0, z, x + w - 1, mid, z + w - 1, (a, y) => y === mid ? band : c).box(x + 1, mid + 1, z + 1, x + w - 2, y1, z + w - 2, (a, y) => y > y1 - 2 ? lip : y > y1 - 6 && y < y1 - 3 ? band : c).box(x + 2, y1, z + 2, x + w - 3, y1, z + w - 3, 'ember'); return [x + w / 2, y1 + 1, z + w / 2]; };

const foundry = [
    // Iron: a stone furnace with bellows, a smithy, and a ram half built in the yard.
    v => {
        const g = new Grid(48, 60, 48);
        g.box(2, 0, 2, 45, 0, 45, (x, y, z) => x > 35 && x < 38 && z > 17 && z < 27 || x > 30 && x < 43 && (z === 27 || z === 29) ? 'ember' : x > 29 && x < 44 && z > 17 && z < 32 ? 'stone3' : 'soil1');
        // the furnace, its fire showing, molten metal running out to the moulds
        g.box(29, 1, 3, 44, 9, 17, laid(29, 3, 44, 17, 'stone1', 'stone2', { len: 5, quoin: 'ash' })).box(31, 10, 4, 42, 17, 15, laid(31, 4, 42, 15, 'stone1', 'stone2', { len: 5, s: 4 }));
        const mouth = stack(g, 33, 5, 8, 18, 38, 'stone1', 'ash', 'stone3');
        const face = onto(g, 'z', 17); face(33, 1, 40, 8, 'ash'); face(34, 1, 39, 7, 'dark'); g.box(34, 1, 15, 39, 6, 17, 'empty').box(34, 1, 14, 39, 6, 14, (x, y) => y > 4 || x === 34 || x === 39 ? 'ember' : 'fire').box(34, 0, 15, 39, 0, 17, 'ember'); onto(g, 'z', 15)(36, 11, 37, 13, 'ember');
        // the smithy: open to the front, shingles with a band in the colours of the house
        for (const x of [4, 14, 25]) for (const z of [4, 18]) g.box(x, 1, z, x + 1, 12, z + 1, 'wood2');
        g.box(4, 1, 3, 26, 12, 4, (x, y) => y === 7 || y === 12 || (x - 4) % 7 === 0 ? 'wood2' : 'plank');
        const top = pitched(g, 'x', 2, 28, 1, 21, 13, { rise: 3, run: 3, skin: (i, x, dy) => x > 7 && x < 17 ? x === 8 || x === 16 ? 'teamDark' : 'team' : dy ? 'wood1' : 'wood2', wall: 'plank' });
        g.box(2, top, 9, 28, top + 1, 13, x => x > 7 && x < 17 ? 'teamDark' : 'wood3').box(5, top + 2, 11, 5, top + 14, 11, 'wood3');
        g.box(6, 1, 9, 12, 5, 12, (x, y) => y === 5 ? 'plank' : 'wood3').box(7, 6, 10, 8, 6, 11, 'steel').box(10, 6, 10, 11, 6, 11, 'ember');
        for (const [x, c] of [[17, 'steel'], [19, 'iron'], [21, 'brass'], [23, 'steel']]) g.box(x, 5, 5, x, 9, 5, c);
        // bellows on a frame, pointing at the fire
        g.box(23, 1, 13, 24, 5, 16, 'wood3').box(22, 6, 12, 27, 6, 17, 'wood1').box(22, 7, 13, 26, 8, 16, 'leather').box(21, 9, 12, 26, 9, 17, 'wood1').box(28, 6, 14, 29, 7, 15, 'iron');
        // anvil on its stump, a tub to cool the iron in
        g.box(19, 1, 21, 22, 3, 24, 'wood1').box(20, 4, 22, 21, 4, 23, 'dark').box(18, 5, 22, 23, 6, 23, 'steel').box(24, 6, 22, 24, 6, 23, 'steel').box(18, 7, 23, 20, 7, 23, 'ember'); barrel(g, 25, 1, 21, 'wood1', 'dark', 'glass'); g.box(25, 5, 21, 27, 5, 23, (x, y, z) => x === 26 && z === 22 ? 'glass' : 'wood2');
        // the ram: ribs still bare at one end, hides and colours over the other
        for (const x of [8, 22]) for (const z of [29, 41]) wheel(g, x, 1, z, 3);
        g.box(5, 5, 30, 25, 6, 31, 'wood2').box(5, 5, 39, 25, 6, 40, 'wood2').box(7, 5, 32, 8, 5, 38, 'wood3').box(22, 5, 32, 23, 5, 38, 'wood3');
        for (let i = 0; i < 3; i++) for (const z of [30 + i * 2, 39 - i * 2]) { for (const x of [5, 9]) g.box(x, 7 + i * 3, z, x + 1, 9 + i * 3, z + 1, 'wood1'); g.box(13, 7 + i * 3, z, 25, 9 + i * 3, z + 1, x => x === 13 || x === 19 || x === 25 ? 'teamDark' : 'team'); }
        g.box(4, 16, 35, 26, 17, 35, 'wood2');
        g.box(3, 7, 34, 26, 9, 36, 'wood1').box(27, 6, 33, 30, 10, 37, 'iron').box(31, 7, 34, 31, 9, 36, 'steel'); for (const x of [7, 20]) g.box(x, 10, 35, x, 15, 35, 'bone');
        // ore, charcoal, logs
        const [ore, coal] = v & 1 ? [40, 34] : [34, 40]; heap(g, 39, 1, ore, 5, 'ore1'); g.box(41, 3, ore + 2, 42, 3, ore + 3, 'ore2').set(40, 2, ore + 4, 'ore2').set(43, 2, ore + 2, 'ore2'); heap(g, 38, 1, coal, 5, 'coal', 'dark');
        for (const [x, y, z] of v & 2 ? [[14, 1, 43]] : [[12, 1, 43], [14, 3, 43]]) g.box(x, y, z, x + 20, y + 1, z + (y > 1 ? 1 : 2), a => a === x || a === x + 20 ? 'plank' : (a - x) % 7 === 3 ? 'bark2' : 'bark1');
        return model(g, { extra: [flag(5, top + 14, 11)], smoke: [mouth], lamps: [[37, 4, 18], [37, 1, 27], mouth] });
    },
    // Powder: a brick casting works, a tall chimney, and a glowing crucible on a crane.
    v => {
        const g = new Grid(48, 72, 48), front = onto(g, 'z', 22), side = onto(g, 'x', 30);
        g.box(2, 0, 2, 45, 0, 45, (x, y, z) => x > 4 && x < 24 && z > 28 && z < 43 ? 'sand' : 'stone2');
        g.box(3, 1, 4, 30, 17, 22, (x, y, z) => y < 3 ? 'stone1' : y === 16 ? 'bone' : laid(3, 4, 30, 22, 'brick1', 'brick2', { quoin: 'bone', high: 4, len: 6, odds: .12 })(x, y, z));
        // tall round-headed windows with the fire behind them, and the great doors
        const arched = (w, u, y) => { w(u - 1, y - 1, u + 4, y - 1, 'bone'); w(u, y, u + 3, y + 6, 'ember'); w(u + 1, y + 7, u + 2, y + 7, 'ember'); w(u, y + 3, u + 3, y + 3, 'dark'); w(u + 1, y, u + 1, y + 7, 'dark'); };
        arched(front, 5, 5); arched(front, 25, 5); for (const u of [7, 15]) arched(side, u, 5); for (const u of [6, 14, 22]) arched(onto(g, 'z', 4), u, 5); for (const u of [7, 15]) arched(onto(g, 'x', 3), u, 5);
        front(11, 1, 22, 13, 'bone'); front(12, 1, 21, 12, (x, y) => x === 16 || x === 17 || y === 4 || y === 9 ? 'teamDark' : 'team'); front(15, 1, 18, 9, 'ember'); g.box(15, 1, 20, 18, 9, 22, 'empty').box(15, 1, 19, 18, 9, 19, (x, y) => y < 6 ? 'fire' : 'ember');
        const top = pitched(g, 'x', 2, 31, 2, 24, 18, { rise: 3, run: 3, skin: (i, x, dy) => x > 11 && x < 22 ? dy ? 'team' : 'teamDark' : dy ? 'slate' : 'dark', wall: 'brick1' });
        // a raised vent along the ridge lets the glow out
        g.box(6, top - 2, 10, 27, top + 2, 16, (x, y, z) => y === top + 2 || y === top - 2 || (along(x, z, 10, 16) - 6) % 5 === 0 ? 'brick2' : 'ember').box(5, top + 3, 9, 28, top + 3, 17, 'slate').box(6, top + 4, 11, 27, top + 4, 15, x => x > 11 && x < 22 ? 'team' : 'slate');
        const mouth = stack(g, 34, 5, 10, 1, 54, 'brick1', 'bone', 'brick2'); g.box(33, 1, 4, 44, 4, 15, 'stone1').box(31, 3, 8, 33, 8, 12, 'brick2').box(35, 40, 6, 42, 44, 13, 'team');
        // the crane swings the crucible over a mould
        for (const x of [5, 23]) g.box(x, 1, 35, x + 1, 22, 36, 'wood2').box(x, 1, 32, x + 1, 2, 39, 'wood3').line(x, 3, 32, x, 11, 35, 'wood1').line(x, 3, 39, x, 11, 36, 'wood1');
        g.box(3, 23, 35, 26, 24, 36, 'wood1').box(12, 25, 34, 16, 26, 37, 'iron').box(12, 17, 35, 12, 22, 35, 'dark').box(16, 17, 35, 16, 22, 35, 'dark');
        g.box(11, 11, 33, 17, 16, 38, (x, y) => y === 13 ? 'iron' : 'gun').box(12, 16, 34, 16, 16, 37, 'fire').box(13, 10, 34, 15, 10, 37, 'gun').box(13, 14, 39, 15, 15, 40, 'gun').box(14, 16, 38, 14, 16, 40, 'fire').box(14, 5, 41, 14, 16, 41, 'fire');
        g.box(8, 1, 39, 20, 4, 44, (x, y) => y === 4 ? 'stone3' : 'stone1').box(10, 4, 41, 18, 4, 42, 'fire').box(10, 4, 40, 10, 4, 43, 'fire').box(18, 4, 40, 18, 4, 43, 'fire');
        // finished work: a gun on its carriage, barrels on a rack, shot in a pile
        g.box(31, 4, 27, 34, 5, 38, 'wood1').rod('z', 24, 40, 33, 7.5, 1.6, 'brass').rod('z', 25, 27, 33, 7.5, 2.2, 'brass').box(32, 7, 40, 32, 7, 40, 'night').box(32, 1, 40, 33, 4, 42, 'wood2'); for (const x of [30, 35]) g.fill(x, 1, 27, x, 7, 33, (a, y, z) => Math.hypot(y - 4, z - 30) > 2.2 ? 'dark' : 'team', (a, y, z) => Math.hypot(y - 4, z - 30) < 3.4);
        for (const z of [22, 30]) g.box(38, 1, z, 45, 2, z, 'wood3'); for (const x of [39, 43]) g.rod('z', 19, 32, x + .5, 4.5, 1.3, v & 1 ? 'brass' : 'gun'); g.rod('z', 19, 32, 41.5, 7, 1.3, 'brass');
        for (const [y, n] of [[1, 3], [3, 2], [5, 1]]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g.box(38 + (3 - n) + i * 2, y, 37 + (3 - n) + j * 2, 39 + (3 - n) + i * 2, y + 1, 38 + (3 - n) + j * 2, (i + j) & 1 ? 'gun' : 'dark');
        return model(g, { smoke: [mouth], lamps: [[14.5, 17, 36], [14, 6, 42], [17, 5, 23], lamppost(g, 27, 43, 13, 2)] });
    },
    // Engine: a steel works. Three stacks, glowing billets on the cooling beds, a tank taking shape under the crane.
    v => {
        const g = new Grid(48, 72, 48), front = onto(g, 'z', 21), W = [3, 4, 29, 21];
        g.box(2, 0, 2, 45, 0, 45, (x, y, z) => (z === 25 || z === 43) && x < 44 && x > 3 ? 'steel' : z > 26 && z < 42 && x > 28 && x < 44 ? 'gun' : z === 45 ? (x >> 1) % 3 ? 'brass' : 'dark' : 'concrete2');
        // the rolling hall: steel sheet on a concrete foot, glass the length of it
        g.box(W[0], 1, W[1], W[2], 20, W[3], (x, y, z) => { const u = along(x, z, W[1], W[3]); return y < 5 ? 'concrete1' : y === 5 || y > 18 ? 'ash' : y > 11 && y < 17 ? (u - 3) % 6 === 0 ? 'gun' : y === 14 ? 'gun' : 'lamp' : u % 3 ? 'iron' : 'gun'; });
        front(8, 1, 21, 10, 'ash'); front(9, 1, 20, 9, 'night'); g.box(9, 1, 15, 20, 9, 21, 'empty').box(9, 1, 14, 20, 9, 14, (x, y) => y < 5 ? 'fire' : y < 8 ? 'ember' : 'gun').box(9, 0, 15, 20, 0, 21, x => x > 11 && x < 18 ? 'ember' : 'dark');
        const top = pitched(g, 'x', 2, 30, 2, 23, 21, { rise: 2, run: 3, skin: (i, x, dy) => x > 8 && x < 24 ? dy ? 'team' : 'teamDark' : dy ? 'slate' : 'gun', wall: 'iron' });
        g.box(5, top - 1, 9, 27, top + 2, 16, (x, y, z) => y === top + 2 ? 'slate' : (along(x, z, 9, 16) - 5) % 4 === 0 ? 'gun' : 'ember').box(4, top + 3, 8, 28, top + 3, 17, x => x > 8 && x < 24 ? 'team' : 'slate');
        // three stacks of different height, joined by a flue
        const mouths = [[33, 4, 48], [39, 9, 42], [33, 15, 36]].map(([x, z, h]) => { g.box(x - 1, 1, z - 1, x + 6, 6, z + 6, 'concrete1'); const m = stack(g, x, z, 6, 7, h, 'ash', 'team', 'dark'); g.box(x + 1, h - 12, z + 1, x + 4, h - 10, z + 4, 'team'); return m; });
        g.box(30, 9, 9, 34, 11, 11, 'copper').box(36, 9, 7, 37, 11, 15, 'copper').box(38, 9, 12, 39, 11, 13, 'copper').box(30, 13, 17, 32, 15, 18, 'steel');
        // cooling beds with billets still hot
        for (let i = 0; i < 4; i++) g.box(30, 1, 28 + i * 3, 42, 1, 29 + i * 3, (i + v) % 4 === 3 ? 'gun' : i === v % 4 ? 'fire' : 'ember'); for (const x of [29, 36, 43]) g.box(x, 1, 27, x, 2, 41, 'iron');
        // the crane, painted yellow, lowering a turret on to the hull of a tank
        for (const z of [25, 43]) { for (const x of [5, 23]) g.box(x, 1, z, x + 1, 20, z, 'brass').box(x - 1, 1, z, x + 2, 2, z, 'dark'); g.box(3, 21, z - 1, 26, 22, z, x => x % 6 < 3 ? 'brass' : 'dark'); }
        g.box(12, 23, 23, 16, 24, 44, (x, y, z) => x === 14 ? 'dark' : 'brass').box(11, 25, 26, 17, 28, 31, (x, y) => y === 28 ? 'teamDark' : 'team').box(13, 26, 32, 15, 27, 32, 'lamp').box(14, 19, 33, 14, 22, 33, 'rubber').box(14, 19, 36, 14, 22, 36, 'rubber');
        clip(g, 10, 15, 31, 18, 18, 38, 2, (x, y) => y === 18 ? 'team' : 'teamDark').box(13, 16, 39, 15, 17, 45, 'gun').box(13, 16, 44, 15, 17, 45, 'dark');
        g.box(9, 6, 27, 19, 10, 40, (x, y, z) => y === 10 ? 'ash' : z > 38 && y < 8 ? 'dark' : 'steel').box(12, 10, 32, 16, 10, 37, 'dark'); for (const x of [6, 20]) g.box(x, 1, 26, x + 2, 6, 41, (a, y, z) => y === 6 ? 'iron' : y === 1 || y === 5 ? 'gun' : z % 4 === 1 ? 'steel' : 'rubber');
        heap(g, 39, 1, 18, 4, 'coal', 'dark');
        return model(g, { smoke: mouths, lamps: [[15, 6, 22], [36, 3, 34], [15, 28, 38], [17, top, 18]] });
    },
    // Signal: a fabrication bay. Two arms weld a walker together under a white frame.
    v => {
        const g = new Grid(48, 60, 48), c = 23.5;
        clip(g, 2, 0, 2, 45, 0, 45, 5, (x, y, z) => { const d = Math.max(Math.abs(x - c), Math.abs(z - 31)); return d > 12 && d < 14 ? 'teamGlow' : d < 12 ? 'slate' : 'concrete2'; });
        // the block behind: white panels, a run of reactors, vents on the roof
        g.box(4, 1, 4, 43, 19, 15, (x, y, z) => y < 3 || y === 11 ? 'slate' : (along(x, z, 4, 15) - 4) % 10 === 9 ? 'ash' : 'ink').box(3, 20, 3, 44, 21, 16, (x, y) => y === 20 ? 'slate' : Math.abs(x - c) < 9 ? 'team' : 'ink');
        for (const x of [6, 13, 31, 38]) g.box(x, 3, 15, x + 3, 17, 16, (a, y) => y < 5 || y > 15 ? 'slate' : y === 10 ? 'ash' : 'screen');
        g.box(18, 1, 15, 29, 15, 16, (x, y) => x < 20 || x > 27 || y > 13 ? 'team' : 'dark').box(20, 1, 13, 27, 13, 16, 'empty').box(20, 1, 12, 27, 13, 12, (x, y) => y % 4 === 0 ? 'screen' : 'gun');
        for (const x of [7, 34]) g.box(x, 22, 5, x + 7, 24, 13, (a, y, z) => y === 24 ? z % 2 ? 'dark' : 'steel' : 'ash');
        const rear = onto(g, 'z', 4); for (const u of [7, 27]) { rear(u, 4, u + 13, 9, (x, y) => y % 2 ? 'gun' : 'steel'); rear(u, 13, u + 13, 14, 'screen'); } rear(22, 3, 25, 17, 'team');
        // a white arch over the bay, with two rails of light reaching out from it
        const arch = (r0, r1, y0, y1, p) => { for (const s of [0, 1]) g.box(s ? 24 + r0 : 23 - r1, y0, 19, s ? 24 + r1 : 23 - r0, y1, 21, p); };
        arch(18, 20, 1, 21, (x, y) => y < 4 ? 'team' : y === 12 ? 'teamGlow' : 'ink'); arch(16, 19, 22, 24, 'ink'); arch(13, 17, 25, 27, 'ink'); arch(0, 14, 27, 29, 'ink'); arch(3, 10, 30, 30, 'team');
        arch(9, 10, 27, 28, 'ash'); for (const x of [13, 33]) g.box(x, 27, 22, x + 1, 28, 34, 'ash').box(x, 26, 24, x + 1, 26, 34, 'lamp').box(x, 27, 35, x + 1, 28, 35, 'team');
        // the walker: legs standing, hull half skinned
        clip(g, 15, 1, 26, 32, 1, 38, 2, 'ash');
        for (const x of [17, 27]) g.box(x, 2, 28, x + 3, 3, 36, 'gun').box(x + 1, 4, 30, x + 2, 9, 32, 'steel').box(x, 8, 31, x + 3, 11, 35, 'ash').box(x + 1, 11, 29, x + 2, 14, 32, 'steel');
        g.box(17, 14, 26, 30, 16, 37, x => x > 24 ? 'iron' : 'ash').box(17, 17, 26, 24, 21, 37, (x, y, z) => z === 37 && y > 17 && y < 21 ? 'screen' : 'team').box(18, 22, 28, 23, 22, 34, 'teamDark').box(25, 17, 27, 29, 18, 36, (x, y, z) => z % 3 ? 'copper' : 'iron').box(26, 19, 29, 28, 20, 33, 'teamGlow').box(14, 15, 31, 16, 18, 39, 'iron').box(14, 16, 40, 15, 17, 44, 'steel');
        // the arms, each on a turntable, tools lit
        for (const [x, s] of [[8, 1], [37, -1]]) {
            const b = (a0, y0, z0, a1, y1, z1, p) => g.box(x + (s > 0 ? a0 : 2 - a0), y0, z0, x + (s > 0 ? a1 : 2 - a1), y1, z1, p);
            b(-2, 1, 29, 4, 2, 35, 'slate'); b(0, 3, 31, 2, 6, 33, 'ink'); b(0, 7, 31, 2, 9, 33, 'team');
            if (s > 0) { for (let i = 0; i < 4; i++) b(i, 10 + i * 3, 31, i + 1, 12 + i * 3, 33, 'ink'); b(3, 22, 31, 6, 24, 33, 'team'); b(7, 22, 32, 10, 23, 32, 'ink'); b(11, 21, 31, 12, 23, 33, 'slate'); b(11, 20, 32, 11, 20, 32, 'fire'); }
            else { for (let i = 0; i < 3; i++) b(i, 10 + i * 3, 31, i + 1, 12 + i * 3, 33, 'ink'); b(2, 19, 31, 5, 21, 33, 'team'); b(5, 19, 32, 7, 20, 32, 'ink'); b(7, 18, 32, 7, 18, 32, 'fire'); }
        }
        // parts on the way in, and the plan of the walker hanging over a table
        g.box(4, 1, 38, 10, 3, 42, 'ink').box(5, 4, 39, 9, 4, 41, 'teamGlow'); crate(g, 38, 1, 40, 5, 'ash', 'team'); if (v & 1) crate(g, 34, 1, 41, 3, 'ink', 'slate'); else crate(g, 39, 6, 41, 3, 'ink', 'slate');
        const plan = new Grid(11, 11, 1); plan.fill(0, 0, 0, 10, 10, 0, 'screen', (x, y) => x % 10 === 0 && y % 10 < 3 || y % 10 === 0 && x % 10 < 3 || x === 10 && y > 7 || y === 10 && x > 7 || x === 0 && y > 7).fill(2, 2, 0, 8, 8, 0, 'teamGlow', (x, y) => y > 5 && x > 2 && x < 8 || y > 1 && y < 6 && (x === 3 || x === 7) || y === 2 && x !== 5);
        return model(g, { extra: [{ name: 'glow', grid: plan, pivot: [5.5, 0, .5], at: [7.5, 9, 40.5] }], lamps: [[24, 24, 33]] });
    }
];

// ---- Airfield -----------------------------------------------------------------------------------------------------

const airfield = [
    // Engine: a runway with lamps, a round-roofed hangar, a control tower and a wind sock.
    v => {
        const g = new Grid(64, 72, 64), M = 19.5;
        g.box(2, 0, 2, 61, 0, 61, (x, y, z) => {
            if (z > 43 && z < 60) { if (z === 44 || z === 59) return 'bone'; if (z > 50 && z < 53 && x > 13 && x < 52) return x % 8 < 5 ? 'bone' : 'gun'; if ((x > 4 && x < 11 || x > 52 && x < 59) && z % 3) return 'bone'; return 'gun'; }
            return x > 5 && x < 34 && z > 37 || Math.abs(x - 40) < 3 && z > 20 ? 'concrete2' : z > 40 || z < 4 || x > 58 ? 'grass1' : 'concrete1';
        });
        // the hangar: corrugated steel over ribs, its people's colours painted right across the roof
        const rise = x => 21 * (1 - (Math.abs(x - M) / 16.6) ** 2.5) ** (1 / 2.5);
        g.fill(3, 0, 4, 36, 22, 36, (x, y, z) => z === 4 || z === 36 ? 'gun' : z > 11 && z < 26 ? z === 12 || z === 25 ? 'ink' : 'team' : z % 8 === 4 ? 'iron' : 'steel', (x, y) => y < rise(x));
        g.fill(6, 1, 22, 33, 18, 36, 'empty', (x, y) => y < rise(x) - 3 && y < 16).fill(6, 1, 21, 33, 16, 21, (x, y) => y > 12 ? 'lamp' : (x - 6) % 7 === 0 ? 'dark' : 'slate', (x, y) => y < rise(x) - 3 && y < 16);
        g.fill(5, 16, 37, 34, 21, 37, (x, y) => y === 16 ? 'gun' : 'slate', (x, y) => y < rise(x)); stencil(onto(g, 'z', 37), 13, 16, ['#...##...#', '.########.', '....##....', '....##....'].map(r => r.padEnd(14, '.')), { '#': 'lamp' });
        for (const s of [0, 1]) g.box(s ? 32 : 5, 1, 37, s ? 36 : 3, 13, 37, (x, y) => y % 4 === 1 ? 'dark' : 'teamDark');
        g.box(18, 21, 8, 21, 22, 30, 'gun');
        // a biplane looking out of the doors
        g.box(18, 5, 26, 21, 9, 41, (x, y, z) => y > 8 && z > 33 && z < 37 ? 'dark' : z > 38 ? 'steel' : 'team').box(9, 4, 34, 30, 4, 38, x => x < 12 || x > 27 ? 'ink' : 'teamDark').box(8, 11, 34, 31, 11, 38, x => x < 12 || x > 27 ? 'ink' : 'team').box(19, 6, 42, 20, 7, 42, 'brass').box(19, 2, 43, 20, 11, 43, 'wood1');
        for (const x of [11, 28]) g.box(x, 5, 35, x, 10, 35, 'dark').box(x, 5, 37, x, 10, 37, 'dark'); for (const x of [18, 21]) g.box(x, 10, 35, x, 10, 37, 'dark'); for (const x of [16, 22]) g.box(x, 1, 36, x + 1, 3, 38, 'rubber');
        // the control tower
        g.box(43, 1, 5, 56, 8, 18, (x, y, z) => y < 3 ? 'concrete2' : y > 4 && y < 8 && (along(x, z, 5, 18) - (z === 5 || z === 18 ? 43 : 5)) % 5 > 1 ? 'lamp' : 'ink').box(42, 9, 4, 57, 9, 19, 'team');
        g.box(46, 10, 8, 53, 30, 15, (x, y, z) => y % 7 === 3 ? 'concrete2' : (x === 49 || x === 50) && z === 15 && y % 7 > 4 ? 'lamp' : 'ink');
        clip(g, 43, 31, 5, 56, 32, 18, 2, 'team'); clip(g, 44, 33, 6, 55, 39, 17, 2, (x, y, z) => y < 34 || y > 38 ? 'gun' : (x + z) % 4 === 0 ? 'gun' : 'screen'); clip(g, 42, 40, 4, 57, 41, 19, 3, (x, y) => y === 40 ? 'ink' : 'teamDark');
        g.box(44, 42, 6, 44, 55, 6, 'steel').box(41, 49, 6, 44, 49, 6, 'steel').box(44, 52, 6, 47, 52, 6, 'steel').set(44, 56, 6, 'ember').box(50, 42, 11, 51, 43, 12, 'gun');
        const dish = new Grid(15, 7, 5); dish.fill(0, 1, 0, 14, 6, 4, x => x % 4 === 3 ? 'ash' : 'ink', (x, y, z) => z === Math.round(((x - 7) / 4) ** 2 * .9)).box(6, 0, 0, 8, 3, 1, 'gun').box(7, 3, 1, 7, 3, 4, 'gun').set(7, 3, 4, 'ember');
        // a fuel truck, drums, and the wind sock on its mast
        g.box(45, 3, 28, 52, 8, 38, (x, y, z) => z > 34 ? y > 5 && y < 8 ? 'screen' : 'team' : y === 8 && x > 46 && x < 51 ? 'gun' : z % 5 === 3 ? 'ash' : 'ink').box(45, 7, 35, 52, 8, 38, 'team').box(46, 6, 39, 51, 7, 39, 'screen').box(45, 1, 27, 52, 2, 39, 'dark'); for (const z of [28, 36]) for (const x of [44, 53]) g.box(x, 1, z, x, 3, z + 2, 'rubber'); g.set(46, 4, 39, 'fire').set(51, 4, 39, 'fire');
        for (const [x, z] of [[56, 24], [56, 28], [53, 23]]) barrel(g, x, 1, z, v & 1 ? 'copper' : 'team', 'dark', 'dark');
        g.box(47, 1, 41, 47, 20, 41, (x, y) => y >> 2 & 1 ? 'ink' : 'ember');
        const sock = new Grid(11, 5, 5); sock.fill(0, 0, 0, 10, 4, 4, x => Math.floor(x / 2) & 1 ? 'ink' : 'team', (x, y, z) => Math.hypot(y - 2, z - 2) < 2.6 - x * .13);
        // lamps down both sides of the runway
        for (let x = 6; x < 60; x += 8) for (const z of [43, 60]) g.box(x, 1, z, x, 1, z, 'dark').set(x, 2, z, 'lamp');
        return model(g, { extra: [{ name: 'spin', grid: dish, pivot: [7.5, 0, 1.5], at: [51, 44, 12], rate: .9 }, { name: 'flag', grid: sock, pivot: [0, 2.5, 2.5], at: [48, 18.5, 41.5] }], lamps: [[19, 13, 34], [50, 7, 19]] });
    },
    // Signal: drone pads round a control mast, and a rail of light to launch along.
    v => {
        const g = new Grid(64, 72, 64), c = 31.5;
        eight(g, 30, 0, 0, 16, (x, y, z) => { const a = Math.abs(x - c); return z > 30 && a < 5 ? a > 3.6 ? 'ink' : (z + pair(a)) % 7 < 2 ? 'teamGlow' : 'slate' : z === 32 && a > 5 && a < 26 ? 'teamGlow' : 'concrete2'; });
        // the core: a white block with a lit storey, and the mast that sees everything
        clip(g, 21, 1, 9, 42, 13, 28, 2, (x, y, z) => y < 3 ? 'slate' : y > 7 && y < 11 ? (x + z) % 7 ? 'screen' : 'gun' : 'ink'); clip(g, 20, 14, 8, 43, 15, 29, 2, (x, y) => y === 14 ? 'slate' : 'team'); clip(g, 24, 16, 12, 39, 16, 25, 2, 'teamDark');
        g.box(27, 1, 27, 36, 9, 29, (x, y) => x < 29 || x > 34 || y > 7 ? 'team' : 'dark').box(29, 1, 28, 34, 7, 29, 'empty').box(29, 1, 27, 34, 7, 27, 'lamp');
        clip(g, 28, 17, 15, 35, 40, 22, 2, (x, y, z) => Math.abs(x - c) < 1 || Math.abs(z - 18.5) < 1 ? 'teamGlow' : y % 8 === 0 ? 'slate' : 'ink');
        clip(g, 26, 41, 13, 37, 42, 24, 3, 'team'); clip(g, 26, 43, 13, 37, 46, 24, 3, (x, y, z) => (x + z) % 5 ? 'screen' : 'gun'); clip(g, 25, 47, 12, 38, 48, 25, 3, (x, y) => y === 47 ? 'slate' : 'ink'); g.box(30, 49, 17, 33, 50, 20, 'slate').box(31, 51, 18, 32, 60, 19, 'ink').box(31, 61, 18, 32, 63, 19, 'teamGlow');
        // four pads, the back ones on stalks and joined to the core
        const pad = (x, z, r, y) => {
            if (y > 6) { g.box(x - 2, 1, z - 2, x + 1, y - 1, z + 1, (a, b) => b % 6 === 5 ? 'slate' : 'ink').box(x - 3, 1, z - 3, x + 2, 2, z + 2, 'slate'); g.box(Math.min(x, 32), y - 1, z - 2, Math.max(x, 32), y, z + 1, 'ash'); } else g.box(x - 6, 1, z - 6, x + 5, y - 1, z + 5, 'slate');
            const far = (a, d) => { const p = Math.abs(pair(a - x) + 1), q = Math.abs(pair(d - z) + 1); return Math.max(p, q, (p + q) * .72); };
            g.fill(x - r, y, z - r, x + r - 1, y + 1, z + r - 1, (a, b, d) => { const m = far(a, d); return b === y ? 'ash' : m > r - 2 ? 'ink' : m > r - 4 && Math.abs(a + .5 - x) > 4 === Math.abs(d + .5 - z) > 4 ? 'teamGlow' : m < 2 ? 'team' : 'slate'; }, (a, b, d) => far(a, d) < r);
        };
        pad(14, 44, 10, 4); pad(50, 44, 10, 4); pad(12, 17, 8, 13); pad(52, 17, 8, 13);
        // the wings: two at rest, one just off the ground on its light
        const wing = (x, y, z) => {
            for (let i = 0; i < 8; i++) for (const s of [0, 1]) { const a = s ? x + i : x - 1 - i; g.box(a, y + 1, z - 5, a, y + 1, z + 5 - pair(i), (q, b, d) => i === 7 ? 'teamGlow' : d < z - 3 ? 'team' : 'ink'); }
            g.box(x - 2, y, z - 6, x + 1, y + 2, z + 5, (a, b, d) => d === z - 6 ? 'teamGlow' : b === y + 2 && d > z ? 'screen' : 'team').box(x - 1, y + 1, z + 6, x, y + 1, z + 7, 'gun');
        };
        wing(14, 9 - (v & 1) * 3, 44); wing(50, 6 + (v & 1) * 3, 44); if (v & 2) wing(12, 15, 17); else wing(52, 15, 17);
        const lit = v & 1 ? 50 : 14; g.box(lit - 2, 6, 42, lit + 1, 8, 45, 'teamGlow');
        // charging posts, battery blocks, lights at the corners of the field
        for (const x of [25, 37]) for (const z of [40, 52]) g.box(x, 1, z, x + 1, 3, z + 1, (a, y) => y === 3 ? 'teamGlow' : 'ink');
        for (const x of [23, 38]) g.box(x, 1, 31, x + 3, 5, 34, (a, y) => y === 5 ? 'team' : y === 3 ? 'screen' : 'ash');
        const ring = halo(11, 2, 1, a => a * 8 % 1 < .12 ? null : a * 4 % 1 < .5 ? 'teamGlow' : 'ink', [32, 54, 19], 1.1);
        return model(g, { extra: [ring], lamps: [[32, 5, 31]] });
    }
];

// ---- The Beacon ---------------------------------------------------------------------------------------------------

const beacon = [
    // A spire of light held between eight white ribs. Rings turn round it, a crystal hangs at its head, and light runs in from every side.
    () => {
        const g = new Grid(64, 132, 64), c = 32, mid = v => Math.abs(v + .5 - c);
        // the base: three square terraces with notched corners, edged in white, a line of light up the middle of each side
        [[30, 0, 3, 9, 'slate'], [22, 4, 7, 6, 'team'], [14, 8, 11, 0, 'slate']].forEach(([r, y0, y1, n, floor]) => g.fill(c - r, y0, c - r, c + r - 1, y1, c + r - 1, (x, y, z) => {
            const a = mid(x), b = mid(z), lo = Math.min(a, b), hi = Math.max(a, b);
            return lo < 1 && (y === y1 || hi > r - 1) ? 'teamGlow' : y < y1 ? 'ash' : lo < 7 ? 'ash' : hi > r - 2 || hi > r - n - 2 && lo > r - n - 2 ? 'ink' : floor;
        }, (x, y, z) => Math.min(mid(x), mid(z)) < r - n));
        // an obelisk in every corner, colours on its sides and a light at its tip
        for (const x of [3, 54]) for (const z of [3, 54]) { g.box(x, 0, z, x + 6, 3, z + 6, (a, y) => y === 3 ? 'ink' : 'slate').box(x + 1, 4, z + 1, x + 5, 16, z + 5, (a, y, b) => y < 16 && (a > x + 1 && a < x + 5 || b > z + 1 && b < z + 5) ? 'team' : 'ink').box(x + 2, 17, z + 2, x + 4, 24, z + 4, 'ink').box(x + 2, 25, z + 2, x + 4, 27, z + 4, 'teamGlow'); }
        // the light itself, banded, and the collars that bind the ribs to it
        clip(g, 28, 12, 28, 35, 92, 35, 1, (x, y) => y % 6 === 5 ? 'white' : 'teamGlow');
        for (const y of [32, 58, 86]) star(g, y, y + 2, 4, 6, 3, (x, yy) => yy === y + 1 ? 'team' : 'slate');
        // a buttress on every side, the light climbing its back; above the first collar it parts into two ribs, which open into a crown
        const reach = y => Math.round(y < 60 ? 7 + 21 * Math.exp(-(y - 4) / 13) : y < 96 ? 7 + 8 * ((y - 60) / 36) ** 2.4 : 15 - 2 * ((y - 96) / 10) ** 2);
        for (let y = 4; y < 106; y++) {
            const r = reach(y), inner = y < 32 ? 3 : y < 88 ? Math.max(4, Math.min(r - 4, reach(y + 2) - 2)) : r - 4;
            star(g, y, y, inner, r, 5, y > 103 ? 'teamGlow' : y > 62 && y < 82 || y > 11 && y < 27 ? 'team' : 'ink', 3);
            if (y < 32) star(g, y, y, inner, r, 3, (x, yy, z) => Math.min(mid(x), mid(z)) < 1 ? 'teamGlow' : 'slate');
        }
        // rings: the lowest broad and level, the others tipped so that they sway as they turn
        const parts = [
            halo(23, 4, 0, (a, y) => { const u = a * 6 % 1; return u < .08 ? null : y === 0 || y === 3 || u < .38 || u > .7 ? 'ink' : 'teamGlow'; }, [32, 42, 32], .22),
            halo(15, 3, 4, (a, y) => { const u = a * 4 % 1; return u < .06 ? null : u > .5 ? y === 1 ? 'teamGlow' : 'team' : 'ink'; }, [32, 73, 32], -.45),
            halo(21, 2, 4, a => { const u = a * 4 % 1; return u < .07 ? null : u > .42 && u < .66 ? 'teamGlow' : 'ink'; }, [32, 97, 32], .7)
        ];
        // the crystal, and the beam that everyone will see
        const heart = new Grid(16, 29, 16);
        for (let y = 0; y < 23; y++) { const r = y < 7 ? y + 1 : y < 9 ? 7 : 7 - Math.floor((y - 7) / 2); if (r > 0) clip(heart, 8 - r, y, 8 - r, 7 + r, y, 7 + r, r > 4 ? 2 : r > 1 ? 1 : 0, (x, yy, z) => { const p = Math.abs(x - 7.5), q = Math.abs(z - 7.5); return r === 7 ? 'white' : r < 3 || Math.abs(p - q) < 2 ? 'teamGlow' : 'team'; }); }
        heart.box(7, 21, 7, 8, 28, 8, 'teamGlow').box(6, 24, 6, 9, 24, 9, 'white');
        // streams of sparks climbing from the obelisks to the crown
        const sparks = new Grid(64, 72, 64);
        for (let i = 0; i < 13; i++) { const t = i / 13, r = 17 * (1 - t) ** 1.7 + 9, y = Math.round(3 + 64 * t), s = i < 5 ? 1 : 0; for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = Math.round(c - .5 + a * r), z = Math.round(c - .5 + b * r); sparks.box(x, y, z, x + s, y + 1 + s, z + s, 'teamGlow'); } }
        return model(g, { extra: [...parts, { name: 'glow', grid: heart, pivot: [8, 8, 8], at: [32, 107, 32] }, { name: 'glow', grid: sparks, pivot: [32, 0, 32], at: [32, 28, 32] }], lamps: [[32, 107, 32]] });
    }
];

// ---- What the game asks for ---------------------------------------------------------------------------------------

const MAKERS = { yard, tower, market, foundry, airfield, beacon };

// The model of a working building, or null for a kind that is made elsewhere. Four seeds in a row give its four variations, where it has them.
export function workModel(type, age, seed = 0) {
    const looks = MAKERS[type];
    if (!looks) return null;
    const step = Math.max(0, age - BUILDINGS[type].age), whole = Number.isInteger(seed) ? seed : Math.floor(seed * 997);
    return looks[Math.min(step, looks.length - 1)](Math.abs(whole) % 4);
}
