// Lays out a city: main roads out from the middle, rings or a grid between them, blocks cut out of what is left, and on each block what belongs there: towers,
// rows of houses, flats, gardens, works, parks. Only numbers here, nothing is drawn, and the same city always comes out the same.
//
// Lengths are tiles, x to the east and y to the north of the middle. Angles are bearings (from north, clockwise). A city's parts are blown up like everything else
// you see from this height: a floor is .016, a house .05, a street .05, a tower up to 1.3.
const { sin, cos, PI, hypot, min, max, floor, sqrt, abs, exp, atan2, round } = Math, TAU = PI * 2;
export function dice(seed) { let a = seed * 2654435761 >>> 0 || 1; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; r.in = (a, b) => a + (b - a) * r(); r.of = list => list[floor(r() * list.length)]; r.odds = p => r() < p; return r; }
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 144665) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y, s = 0) { const i = floor(x), j = floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
const smooth = t => (t = min(max(t, 0), 1), t * t * (3 - 2 * t)), lerp = (a, b, t) => a + (b - a) * t;

// ---- How cities look in different parts of the world. Colours as #rgb-like numbers in ordinary screen colour. `face` numbers are the facades of places-paint.js.
const F = { curtain: 0, ribbon: 1, grid: 2, sash: 3, plaster: 4, balcony: 5, panel: 6, small: 7, cottage: 8, hall: 9, fins: 10 };
const BRICK = [0x8a5442, 0x7a4a3c, 0x9b6a50, 0xa8876c, 0x6e4a40], STONE = [0xc4b8a2, 0xb8ac98, 0xcfc4b0, 0xa89c8a, 0xd6ccba], CREAM = [0xd9c9a8, 0xe0d0b4, 0xd2b48c, 0xe2d8c4, 0xcfa888, 0xd8bc9c], PALE = [0xd8d6d0, 0xc9c7c1, 0xe4e2dc, 0xbdbcb8, 0xb0aca4], SAND = [0xcbb491, 0xbfa67f, 0xd6c3a2, 0xb59a74, 0xc9ad88, 0xa98f6e], BRIGHT = [0xd8a070, 0xc98a78, 0x9fb4b8, 0xd8c890, 0xb8c0a0, 0xc8a0a0, 0xd8d0c0, 0xe0dccc], TAR = [0x4a4a4c, 0x5a5955, 0x6c6a64, 0x7c7a74, 0x8c8a84], TILE = [0x8c5a46, 0x9a6650, 0x7e5040, 0xa27258, 0x865e50, 0x745448], SLATE = [0x4a4e56, 0x55585e, 0x3e4248, 0x625e5c], TIN = [0x8a8a88, 0x9c9890, 0x7a5a48, 0x6a7478, 0xa49c8c], GLASS = [0x7c909c, 0x6a8094, 0x8ea2a8, 0x5c7284, 0x9caaac, 0x86948c];
export const STYLES = {
    north: { grid: 1, tall: 1, towers: ['office', 'stepped', 'taper', 'pair', 'slant', 'office', 'round'], glassy: .6, mid: ['block', 'ell', 'office'], midFace: [F.grid, F.sash, F.ribbon], midWall: [...BRICK, ...STONE, ...PALE], homes: ['house', 'villa', 'house'], homeWall: [0xd8d4c8, 0xc8bca8, 0xb8b4a8, 0xa8a498, 0x9a7a64, 0xdad8d4], homeRoof: [0x5a5450, 0x6a625c, 0x4c4a4c, 0x7a6a5c], pitch: .098, trees: .75, park: .09, lots: .3, fill: 'homes' },
    europe: { grid: 0, tall: .55, towers: ['office', 'taper', 'pair', 'slant', 'round'], glassy: .7, mid: ['mansard', 'row', 'hall', 'row', 'block'], midFace: [F.sash, F.sash, F.plaster], midWall: [...STONE, ...CREAM, ...BRICK.slice(0, 3)], midRoof: [...SLATE, ...TILE.slice(0, 2)], homes: ['house', 'row', 'house', 'hall'], homeWall: [...STONE, 0xd8d4cc, 0xe0dcd0, ...BRICK.slice(0, 3)], homeRoof: [...TILE, ...SLATE.slice(0, 2)], pitch: .078, trees: .7, park: .11, lots: .06, fill: 'ring', church: 1 },
    south: { grid: .25, tall: .35, towers: ['office', 'block', 'pair'], glassy: .4, mid: ['hall', 'row', 'block', 'row'], midFace: [F.plaster, F.plaster, F.balcony, F.sash], midWall: CREAM, midRoof: TILE, homes: ['hall', 'villa', 'row', 'cube'], homeWall: [...CREAM, 0xe8e2d4, 0xe4dcc8], homeRoof: TILE, pitch: .072, trees: .45, park: .07, lots: .05, fill: 'ring', church: 1 },
    east: { grid: .2, tall: .7, towers: ['stepped', 'office', 'slant', 'taper', 'round'], glassy: .5, mid: ['mansard', 'block', 'hall', 'slab'], midFace: [F.sash, F.plaster, F.grid], midWall: [...CREAM, ...STONE], midRoof: [0x5e6a5c, 0x7a5a4c, 0x6a6864, ...SLATE.slice(0, 2)], homes: ['house', 'row', 'house'], homeWall: [0xb8a88c, 0xa89878, 0x8a9a8c, 0xc8c0ac, 0x9a7458], homeRoof: [0x6a4a40, 0x5c6458, 0x707070, 0x7c4a3c], pitch: .092, trees: .8, park: .13, lots: .07, slabs: .62, fill: 'ring', church: 1, sacred: 'onion' },
    arab: { grid: .3, tall: .5, towers: ['office', 'pair', 'taper', 'round', 'block'], glassy: .5, mid: ['block', 'cube', 'ell', 'block'], midFace: [F.small, F.balcony, F.grid], midWall: SAND, homes: ['cube', 'cube', 'block'], homeWall: SAND, homeRoof: [0xa8987e, 0xb8a88c, 0x988a74], pitch: .062, trees: .16, park: .035, lots: .05, fill: 'packed', sacred: 'mosque', palms: 1 },
    asia: { grid: .7, tall: 1.05, towers: ['flats', 'office', 'taper', 'round', 'pair', 'slant', 'office'], glassy: .55, mid: ['flats', 'block', 'slab', 'ell'], midFace: [F.balcony, F.grid, F.ribbon, F.panel], midWall: PALE, homes: ['row', 'cube', 'hall', 'row'], homeWall: [0xc8c4bc, 0xb4b0a8, 0xd4d0c4, 0xa8a49c], homeRoof: [0x5a5c62, 0x6a6864, 0x4c5a68, 0x7c5648], pitch: .066, trees: .5, park: .08, lots: .04, slabs: .55, talls: .5, fill: 'packed', sacred: 'pagoda' },
    tropic: { grid: .35, tall: .9, towers: ['flats', 'office', 'round', 'taper', 'pair', 'slant'], glassy: .55, mid: ['block', 'flats', 'row', 'ell'], midFace: [F.balcony, F.balcony, F.grid, F.small], midWall: [...PALE, ...BRIGHT.slice(0, 5)], homes: ['hall', 'house', 'row', 'cube'], homeWall: [...BRIGHT, 0xe0dcd0], homeRoof: [...TILE, ...TIN.slice(0, 3)], pitch: .072, trees: .95, park: .12, lots: .05, slabs: .3, fill: 'packed', sacred: 'mosque', palms: .5 },
    india: { grid: .15, tall: .5, towers: ['flats', 'office', 'pair', 'block'], glassy: .35, mid: ['block', 'cube', 'ell'], midFace: [F.small, F.balcony, F.grid], midWall: [...CREAM, ...BRIGHT], homes: ['cube', 'cube', 'cube', 'row'], homeWall: [...BRIGHT, ...CREAM, ...SAND.slice(0, 3)], homeRoof: [0x9a948a, 0x8a8278, 0xa89c8a, 0x7c6a5c], pitch: .058, trees: .5, park: .05, lots: .02, fill: 'packed', sacred: 'mosque', palms: .3 },
    latin: { grid: .85, tall: .65, towers: ['office', 'flats', 'pair', 'office', 'block'], glassy: .4, mid: ['block', 'ell', 'block', 'hall'], midFace: [F.balcony, F.plaster, F.grid, F.small], midWall: [...BRIGHT, ...CREAM, ...PALE.slice(0, 2)], homes: ['cube', 'hall', 'cube', 'row'], homeWall: [...BRIGHT, 0xb07a5c, 0xa87054], homeRoof: [...TILE.slice(0, 3), 0x9a8c7c, 0x8c8478], pitch: .066, trees: .55, park: .06, lots: .05, fill: 'packed', church: 1, palms: .35 },
    africa: { grid: .4, tall: .32, towers: ['office', 'block', 'pair'], glassy: .3, mid: ['block', 'ell', 'cube'], midFace: [F.small, F.balcony, F.grid], midWall: [...CREAM, ...SAND.slice(0, 3)], homes: ['hall', 'cube', 'shed', 'house'], homeWall: [...SAND, 0xb88a64, 0xa8785a, 0xd0c0a0], homeRoof: [...TIN, 0x8a4a38, 0x9a6048], pitch: .076, trees: .5, park: .05, lots: .03, fill: 'loose', church: 1, palms: .3 }
};
STYLES.britain = { ...STYLES.europe, tall: .6, midRoof: [...SLATE, 0x6a5a50], midWall: [...STONE, ...BRICK, ...PALE.slice(0, 2)], homes: ['row', 'row', 'house', 'row'], homeWall: [...BRICK, 0xc8bca8, 0xd8d4cc], homeRoof: [...SLATE, 0x6c4c40, 0x7a5444, 0x5e5650] };
const WHERE = {
    north: 'us ca au nz', britain: 'gb ie', europe: 'fr de nl be lu ch at dk se no fi is cz pl sk hu si lt lv ee', south: 'es pt it gr mt cy al mk ba rs me bg ro hr tr il lb xk ge am', east: 'ru ua by md kz kg uz tm tj az mn', arab: 'eg ly tn dz ma eh sa ye iq ir sy jo om af pk ps sd mr ml ne td ae qa kw bh dj er so', asia: 'cn kr kp jp tw hk',
    tropic: 'sg th vn my id ph mm kh la bn tl pg fj', india: 'in bd lk np bt', latin: 'mx gt bz hn sv ni cr pa cu ht do jm pr tt co ve gy sr gf ec pe br bo py uy ar cl bs bb'
};
const STYLE_OF = Object.fromEntries(Object.entries(WHERE).flatMap(([k, v]) => v.split(' ').map(c => [c, k])));
export const styleOf = nation => STYLE_OF[(nation?.iso2 || '').toLowerCase()] || 'africa';
// How high the middle of a city reaches against others of its size and wealth, where the world knows better.
const SKYLINE = { 'New York': 1.55, Chicago: 1.3, Toronto: 1.15, Houston: 1.1, Dubai: 1.6, 'Abu Dhabi': 1.25, Doha: 1.25, Riyadh: 1.05, 'Kuwait City': 1.15, 'Hong Kong': 1.5, Shanghai: 1.45, Shenzhen: 1.45, Guangzhou: 1.3, Chongqing: 1.25, Beijing: .95, Tokyo: 1.05, Seoul: 1.05, Singapore: 1.25, 'Kuala Lumpur': 1.4, Bangkok: 1.1, Jakarta: 1.1, Manila: 1.05, Mumbai: .95, London: .85, Paris: .55, Frankfurt: 1, Moscow: 1, Istanbul: .7, Rome: .15, Athens: .15, Madrid: .5, Berlin: .45, Vienna: .45, Cairo: .4, Panama: 1.2, 'Panama City': 1.2, 'São Paulo': 1, 'Buenos Aires': .75, Sydney: 1.05, Melbourne: 1.1, Washington: .22, 'Washington, D.C.': .22, 'Los Angeles': .95 };
export const radiusOf = city => [1.5, 1.5, 2.1, 2.9, 3.8, 4.9][city.size] || 2;

// ---- Shapes on the plan. A piece of land is its corners `p`, against the clock, and `w`, for each side half the width of the street along it.
const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };
const middle = p => { let x = 0, y = 0; for (const q of p) { x += q[0]; y += q[1]; } return [x / p.length, y / p.length]; };
const holds = (p, x, y, by = 0) => { for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1; if ((dx * (y - a[1]) - dy * (x - a[0])) / l < by) return false; } return true; };
// Keep what lies left of the line through (x, y) along (dx, dy); the cut gets a street half `w` wide.
function cut(land, x, y, dx, dy, w) {
    const p = [], ws = [], n = land.p.length, side = q => dx * (q[1] - y) - dy * (q[0] - x);
    for (let i = 0; i < n; i++) {
        const a = land.p[i], b = land.p[(i + 1) % n], s = side(a), t = side(b);
        if (s >= 0) { p.push(a); ws.push(land.w[i]); if (t < 0) { const k = s / (s - t); p.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); ws.push(w); } }
        else if (t >= 0) { const k = s / (s - t); p.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); ws.push(land.w[i]); }
    }
    return p.length > 2 ? { p, w: ws } : null;
}
// The narrowest box round a piece: its middle, the bearing-free direction of its long side, and half its sides.
function boxOf(p) {
    let best = null, size = Infinity;
    for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length], l = hypot(b[0] - a[0], b[1] - a[1]); if (l < .01) continue; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const q of p) { const s = q[0] * ux + q[1] * uy, t = -q[0] * uy + q[1] * ux; x0 = min(x0, s); x1 = max(x1, s); y0 = min(y0, t); y1 = max(y1, t); }
        const A = (x1 - x0) * (y1 - y0); if (A < size) { size = A; const m = (x0 + x1) / 2, n = (y0 + y1) / 2, h = (x1 - x0) / 2, k = (y1 - y0) / 2, c = [m * ux - n * uy, m * uy + n * ux]; best = h >= k ? { c, ux, uy, h, k } : { c, ux: -uy, uy: ux, h: k, k: h }; }
    }
    return best;
}
const shrink = (land, by = w => w) => { let l = land; for (let i = 0; i < land.p.length && l; i++) { const a = land.p[i], b = land.p[(i + 1) % land.p.length], len = hypot(b[0] - a[0], b[1] - a[1]); if (len < 1e-6) continue; const dx = (b[0] - a[0]) / len, dy = (b[1] - a[1]) / len, w = by(land.w[i]); l = cut(l, a[0] - dy * w, a[1] + dx * w, dx, dy, land.w[i]); } return l; };
function* carve(land, rnd, want, street, wild, deep = 0) {
    const A = area(land.p), b = boxOf(land.p); if (!b || A < .004) return;
    if (deep > 9 || (A < want(land.p) && b.h < b.k * 2.3) || b.h < .06) { yield land; return; }
    const at = b.h * wild * rnd.in(-1, 1), x = b.c[0] + b.ux * at, y = b.c[1] + b.uy * at, tilt = wild * rnd.in(-.16, .16), dx = -b.uy + b.ux * tilt, dy = b.ux + b.uy * tilt, l = hypot(dx, dy), w = street(A);
    for (const s of [1, -1]) { const half = cut(land, x, y, dx / l * s, dy / l * s, w); if (half) yield* carve(half, rnd, want, street, wild, deep + 1); }
}
// The biggest box on the same bearing that fits: [x, y, ux, uy, half along, half across].
function fit(p, share = .94) { const b = boxOf(p); if (!b) return null; const [x, y] = middle(p); for (let k = share; k > .3; k -= .08) { const h = b.h * k, d = b.k * k; if ([[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([i, j]) => holds(p, x + b.ux * h * i - b.uy * d * j, y + b.uy * h * i + b.ux * d * j))) return { x, y, ux: b.ux, uy: b.uy, h, d }; } return null; }

// ---- The city. `ground(x, y)` gives { dry, steep, alt }; `ways` are the main roads as lines of [x, y] from the middle out; `rivers` are { line: [[x, y]…], half };
// `style` is one of STYLES, `famous` lets a city on Earth have its landmark and skyline; `others` are neighbours { x, y, r }; `port` is { x, y, nx, ny }: a spot on the shore and the way out to sea.
export function* planCity({ city, nation, seed, radius: R, ground, ways = [], rivers = [], others = [], port = null, style = '', famous = true }) {
    const rnd = dice(seed + 11), name = style || styleOf(nation), S = STYLES[name], known = famous ? city.name : '', rich = min(max(Math.log((nation?.gdp || 100) / (nation?.pop || 20) / 1.2) / Math.log(60), 0), 1), size = city.size || 2;     // gdp in billions, people in millions: thousands of dollars a head
    const lift = SKYLINE[known] ?? S.tall * (.35 + .16 * size) * (.55 + .6 * rich) * rnd.in(.85, 1.15), plan = { R, name, blocks: [], roads: [], things: [], trees: [], lift, port: null, bridges: [] }, gridded = rnd() < S.grid, turn0 = rnd.in(-.7, .7);
    const wet = (x, y, by) => { for (const r of rivers) for (let i = 1; i < r.line.length; i++) { const a = r.line[i - 1], b = r.line[i], dx = b[0] - a[0], dy = b[1] - a[1], t = min(max(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0), 1); if (hypot(x - a[0] - dx * t, y - a[1] - dy * t) < r.half + by) return true; } return false; };
    const mine = (x, y) => { const d = hypot(x, y) / R; for (const o of others) if (hypot(x - o.x, y - o.y) / o.r < d) return false; return true; };
    // Main roads. Those that come from other cities first, then more until the city has enough of them.
    const spokes = ways.map(line => ({ line, a: atan2(line[min(2, line.length - 1)][0], line[min(2, line.length - 1)][1]) })), want = R < 2 ? 4 : R < 3.4 ? 6 : 8;
    if (gridded) for (const s of spokes) { const k = s.line.findIndex(q => hypot(...q) > R * .9); if (k > 0) s.line = [[0, 0], ...s.line.slice(k)]; }     // over a grid they run straight in
    while (!gridded && spokes.length < want) {
        const as = spokes.map(s => (s.a % TAU + TAU) % TAU).sort((a, b) => a - b); let at = rnd() * TAU, gap = TAU; if (as.length) { gap = 0; as.forEach((a, i) => { const g = (as[(i + 1) % as.length] - a + TAU) % TAU || TAU; if (g > gap) { gap = g; at = a + g * rnd.in(.42, .58); } }); }
        if (gap < .5) break; const wob = rnd.in(-.16, .16), f = rnd.in(1, 2), line = []; for (let r = 0; r <= R * 1.02; r += .25) line.push([sin(at + wob * sin(r * f)) * r, cos(at + wob * sin(r * f)) * r]); spokes.push({ line, a: at, own: true });
    }
    spokes.sort((a, b) => (a.a % TAU + TAU) % TAU - (b.a % TAU + TAU) % TAU);
    const along = (s, r) => { const l = s.line; for (let i = 1; i < l.length; i++) { const a = hypot(...l[i - 1]), b = hypot(...l[i]); if (b >= r) { const t = (r - a) / (b - a || 1); return [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t]; } } const e = l[l.length - 1], k = r / (hypot(...e) || 1); return [e[0] * k, e[1] * k]; };
    const lands = [];
    if (gridded) {
        const c = cos(turn0), s = sin(turn0), step = rnd.in(.78, .98), n = Math.ceil(R / step) + 1, xs = [], ys = []; for (let i = -n; i <= n; i++) { xs.push(i * step + rnd.in(-.08, .08)); ys.push(i * step + rnd.in(-.08, .08)); }
        const at = (i, j) => [xs[i] * c - ys[j] * s, xs[i] * s + ys[j] * c], w = i => i % 3 === 0 ? .046 : .034;
        for (let j = 0; j < 2 * n; j++) for (let i = 0; i < 2 * n; i++) { const p = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], m = middle(p); if (hypot(...m) < R + .3) lands.push({ p, w: [w(j), w(i + 1), w(j + 1), w(i)] }); }
        for (const s of spokes) { const [x, y] = s.line[1], l = hypot(x, y); for (let i = lands.length - 1; i >= 0; i--) { const m = middle(lands[i].p); if ((m[0] * x + m[1] * y) / l < -.2 || abs(m[0] * y - m[1] * x) / l > step) continue; const parts = [1, -1].map(q => cut(lands[i], 0, 0, x / l * q, y / l * q, .046)).filter(Boolean); lands.splice(i, 1, ...parts); } }
        for (let i = 0; i <= 2 * n; i += 3) { plan.roads.push({ line: Array.from({ length: 2 * n + 1 }, (_, j) => at(i, j)), half: .042, main: false }); plan.roads.push({ line: Array.from({ length: 2 * n + 1 }, (_, j) => at(j, i)), half: .042, main: false }); }
    } else {
        const rings = [.42]; for (let r = .42, g = .55; r < R; g *= 1.13) rings.push(r += g); const n = spokes.length, wob = a => 1 + .13 * (noise(cos(a) * 1.3 + 5, sin(a) * 1.3 + 5, seed) - .5) * 2, on = (i, j, t) => { const a = along(spokes[i % n], rings[j]), b = along(spokes[(i + 1) % n], rings[j]); if (t === 0) return a; if (t === 1) return b; const aa = atan2(...a), d = ((atan2(...b) - aa) % TAU + TAU) % TAU, an = aa + d * t, r = rings[j] * wob(an) ; return [sin(an) * r, cos(an) * r]; };
        lands.push({ p: spokes.map((_, i) => on(i, 0, 0)).reverse(), w: spokes.map(() => .034) });
        for (let i = 0; i < n; i++) for (let j = 0; j + 1 < rings.length; j++) { const p = [on(i, j, 0), on(i, j + 1, 0), on(i, j + 1, .33), on(i, j + 1, .67), on(i, j + 1, 1), on(i, j, 1), on(i, j, .5)].reverse(); if (area(p) > .01) lands.push({ p, w: [.034, .044, .034, .034, .034, .044, .034].reverse() }); }
        for (let j = 1; j < rings.length - 1; j += 2) { const line = []; for (let i = 0; i <= n * 3; i++) line.push(on(floor(i / 3) % n, j, i % 3 / 3)); plan.roads.push({ line, half: .034, main: false }); }
    }
    for (const s of spokes) plan.roads.push({ line: s.line.filter(q => hypot(...q) < R * 1.04), half: .044, main: true, out: !s.own });
    yield;

    // A harbour: a straight quay on the shore, cranes on it, ships beside it, boxes and sheds behind.
    let quay = null;
    const put = (k, x, y, a, w, h, d, face, wall, roof, lit = .4, more = {}) => { const t = { k, x, y, a, w, h, d, face, wall, roof, lit, ...more }; plan.things.push(t); return t; };
    if (port) {
        const { nx, ny } = port, tx = ny, ty = -nx, len = port.len || .55 + .2 * size, up = port.up || .05, a = atan2(nx, ny); quay = { x: port.x - nx * .22, y: port.y - ny * .22, tx, ty, nx, ny, h: len + .12, d: .42 }; plan.port = { ...port, len };
        put('quay', port.x - nx * .1, port.y - ny * .1, a, len * 2, up, .62, 15, 0x7c7a74, 0x6c6a66, 0, { sea: true });
        const n = 1 + size, deck = { sea: true, up }; for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * len * 1.75 / n; put('crane', port.x + tx * s + nx * .1, port.y + ty * s + ny * .1, a, .3, .46, .42, 15, rnd.of([0x3a6a9a, 0xb04a34, 0x3a6a9a, 0xc8a040]), 0x888888, .5, deck); }
        for (let i = 0; i < n * 2; i++) for (const back of [.13, .3]) if (rnd.odds(.85)) { const s = (i - n + .5) * len * .92 / n; put('stack', port.x + tx * s - nx * back, port.y + ty * s - ny * back, a + PI / 2, .11, .075, len * .8 / n, 15, 0x888888, 0x888888, 0, deck); }
        for (let i = 0; i < (size > 2 ? 2 : 1); i++) { const s = (i ? -1 : 1) * len * (size > 2 ? .5 : 0); put('ship', port.x + tx * s + nx * .36, port.y + ty * s + ny * .36, a + (i ? 0 : PI), .74, .17, .125, 15, rnd.of([0x2c4a6a, 0x7a2c24, 0x2a4a3a, 0x3a3a40]), 0xdddddd, .5, { sea: true, up: 0 }); }
    }
    // The blocks.
    const wishes = p => { const [x, y] = middle(p), q = hypot(x, y) / R; return lerp(.062, S.fill === 'homes' ? .24 : .15, smooth((q - .08) / .5)); }, street = A => A > .9 ? .034 : A > .3 ? .027 : .022;
    const works = rnd() * TAU, tallAt = (x, y) => { const d = hypot(x, y) / min(R, 3.4); return exp(-d * d * 14) + .22 * exp(-(((x - R * .42 * sin(works + 2)) ** 2 + (y - R * .42 * cos(works + 2)) ** 2) * 6)) * (size > 3); };
    // Where the city ends: a soft line that runs out along the main roads. The blocks it crosses are cut by it, so that no edge is made of steps.
    const END = .30, rimAt = (x, y) => { const r = hypot(x, y), near = spokes.reduce((m, s) => { const o = along(s, r); return min(m, hypot(o[0] - x, o[1] - y)); }, 9); return (1 - r / R) * 1.9 + .34 * exp(-near * 3) + (noise(x * 1.1, y * 1.1, seed) - .5) * .95 + (noise(x * 3.3 + 7, y * 3.3, seed + 1) - .5) * .34; };
    let n = 0, parks = 0, stadium = size >= 3, sacred = size >= 2 ? 2 + size : 1, landmark = LANDMARKS[known];
    for (const land of lands) {
        for (let block of carve(land, rnd, wishes, street, gridded ? .1 : .34)) {
            if (++n % 6 === 0) yield;
            let [x, y] = middle(block.p), q = hypot(x, y) / R, outer = 0; if (q > 1.12 || !mine(x, y)) continue;
if (q > .3) {
                const e = rimAt(x, y), gx = (rimAt(x + .05, y) - rimAt(x - .05, y)) / .1, gy = (rimAt(x, y + .05) - rimAt(x, y - .05)) / .1, g = max(hypot(gx, gy), .15), d = (e - END) / g, far = max(...block.p.map(c => hypot(c[0] - x, c[1] - y))); if (d < -far) continue;
                if (d < far) { block = cut(block, x - gx / g * d, y - gy / g * d, gy / g, -gx / g, .008); if (!block || area(block.p) < .012) continue; [x, y] = middle(block.p); q = hypot(x, y) / R; } outer = 1 - smooth(min(max(d / .5, 0), 1));
            }
            if (quay) { const dx = x - quay.x, dy = y - quay.y; if (abs(dx * quay.tx + dy * quay.ty) < quay.h + .1 && abs(dx * quay.nx + dy * quay.ny) < quay.d) continue; }
            const g = ground(x, y); if (!g.dry || g.steep > .55 || wet(x, y, -.02)) { if (!g.dry && !block.p.some(c => ground(c[0], c[1]).dry)) continue; if (g.steep > .55) continue; }
            const inner = shrink(block); if (!inner || area(inner.p) < .006) continue; const yard = shrink(inner, () => .009) || inner, a = area(inner.p), by = hypot(x - R * .62 * sin(works), y - R * .62 * cos(works));
            let use; const luck = rnd(), h = tallAt(x, y);
            if (landmark && q > (landmark.far || 0) && a > .05 && !block.done) { use = 'landmark'; }
            else if (q > .12 && a > .05 && (luck < S.park * (q < .5 ? 1 : .7) || (size > 3 && parks < 3 && q > .2 && q < .5 && a > .09))) { use = 'park'; parks++; }
            else if (stadium && q > .3 && q < .7 && a > .1) { use = 'stadium'; stadium = false; }
            else if (h * lift > .115 + .05 * luck) use = 'core';
            else if (by < R * .24 && q > .35 || port && hypot(x - port.x, y - port.y) < .75 + .1 * size && q > .25) use = luck < .85 ? 'works' : 'mid';
            else if (q < .26 + .16 * noise(x * 1.7 + 9, y * 1.7, seed) + .02 * size) use = 'mid';
            else if (S.slabs && q < .85 && rnd.odds(S.slabs * (1.05 - q)) && a > .055) use = 'slabs';
            else if (q < .62) use = S.fill === 'ring' ? 'rows' : S.fill === 'packed' ? 'packed' : S.fill === 'loose' ? 'loose' : 'homes';
            else use = S.fill === 'packed' && q < .8 ? 'packed' : S.fill === 'loose' ? 'loose' : 'homes';
            const b = { p: block.p, w: block.w, inner: inner.p, use, q, x, y, seed: rnd() }; plan.blocks.push(b);
            const spare = []; const free = (x, y, r) => { if (!holds(yard.p, x, y, 0) || wet(x, y, r + .02)) return false; const g = ground(x, y); return g.dry && g.steep < .5; };
            const clash = (x, y, h, d, ux, uy) => { for (const o of spare) { const dx = x - o.x, dy = y - o.y; if (dx * dx + dy * dy > (h + d + o.h + o.d) ** 2) continue; const c = abs(ux * o.ux + uy * o.uy), s = abs(ux * o.uy - uy * o.ux); if (abs(dx * ux + dy * uy) < h + o.h * c + o.d * s && abs(-dx * uy + dy * ux) < d + o.h * s + o.d * c && abs(dx * o.ux + dy * o.uy) < o.h + h * c + d * s && abs(-dx * o.uy + dy * o.ux) < o.d + h * s + d * c) return true; } return false; };
            // Lots along the streets, fronts to the street.
            const line = (pitch, deep, back, build, gap = 0) => {
                for (let i = 0; i < yard.p.length; i++) {
                    const a = yard.p[i], c = yard.p[(i + 1) % yard.p.length], l = hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / l, uy = (c[1] - a[1]) / l; let s = back * .6;
                    while (s < l - pitch * .55) {
                        const w = min(pitch * rnd.in(.82, 1.25), l - s), d = deep * rnd.in(.86, 1.12), m = s + w / 2, x = a[0] + ux * m - uy * (back + d / 2), y = a[1] + uy * m + ux * (back + d / 2); s += w;
                        const hw = (w - gap) / 2, ok = hw > pitch * .28 && free(x, y, .02) && holds(yard.p, x - uy * d * .55, y + ux * d * .55) && !clash(x, y, hw * .96, d * .48, ux, uy); if (!ok) continue;
                        spare.push({ x, y, h: hw, d: d / 2, ux, uy }); build(x, y, atan2(uy, -ux), hw * 2, d);      // facing out over the street
                    }
                }
            };
            const lots = (small, build) => { for (const l of carve({ p: yard.p, w: yard.p.map(() => 0) }, rnd, () => small, () => 0, .16)) { const f = fit(l.p); if (f && f.d > .012 && free(f.x, f.y, .02)) build(f); } };
            const tree = (x, y, s = 1) => plan.trees.push({ x, y, s: s * rnd.in(.75, 1.2), r: rnd() }), green = (k, by = .012) => { const box = boxOf(yard.p); for (let i = 0; i < k; i++) { const u = rnd.in(-1, 1) * box.h, v = rnd.in(-1, 1) * box.k, x = box.c[0] + box.ux * u - box.uy * v, y = box.c[1] + box.uy * u + box.ux * v; if (free(x, y, .01) && !clash(x, y, by, by, 1, 0)) tree(x, y); } };
            const kerb = gap => { if (rnd() > S.trees * 1.1) return; for (let i = 0; i < inner.p.length; i++) { const a = inner.p[i], c = inner.p[(i + 1) % inner.p.length], l = hypot(c[0] - a[0], c[1] - a[1]); if (l > .16) for (let s = gap; s < l - gap * .5; s += gap) { const x = a[0] + (c[0] - a[0]) * s / l, y = a[1] + (c[1] - a[1]) * s / l; if (rnd.odds(.8) && !wet(x, y, .02) && ground(x, y).dry) tree(x, y, .72); } } };
            const wall = list => rnd.of(list);
            if (use === 'landmark') {
                landmark = null; const f = fit(inner.p, .9), s = LANDMARKS[known]; if (f) { b.use = s.k === 'pyramid' ? 'sand' : 'square'; if (s.k === 'pyramid') for (const [i, k] of [[-1, .62], [0, .6], [.8, .34]].entries()) put('pyramid', f.x + k[0] * .55, f.y + k[0] * .5, 0, k[1], k[1] * .64, k[1], 15, 0xc8a878, 0xc8a878, 0, { alone: true }); else { const m = min(f.h, f.d) * 1.7; put(s.k, f.x, f.y, atan2(f.uy, -f.ux), min(m, s.w), s.h, min(m, s.w), 15, s.wall, s.roof, .5); green(26); } }
            } else if (use === 'core') {
                lots(rnd.in(.022, .05), f => {
                    const up = lift * tallAt(f.x, f.y) * (.32 + 1.05 * rnd() ** 1.7), big = min(f.d, f.h), high = max(up, .10 + rnd() * .07) * (big < .045 ? .7 : 1); if (rnd.odds(.05)) { green(5); return; }
                    if (high < .24) { const k = rnd.of(S.mid); put(k, f.x, f.y, atan2(-f.uy, f.ux), f.h * 1.84, high, f.d * 1.84, rnd.of(S.midFace), wall(S.midWall), wall(S.midRoof && k !== 'block' ? S.midRoof : TAR), .5); return; }
                    const k = high > .75 && rnd.odds(.35) ? rnd.of(['taper', 'stepped', 'round', 'pair']) : rnd.of(S.towers), glass = rnd() < S.glassy, w = min(f.h * 1.7, .2), d = min(f.d * 1.75, .19), slim = min(w, d) / max(w, d) < .62 && (k === 'round' || k === 'taper') ? 'office' : k;
                    if (w > .11 && rnd.odds(.5)) { put('block', f.x, f.y, atan2(-f.uy, f.ux), f.h * 1.9, rnd.in(.04, .075), f.d * 1.9, F.ribbon, wall(STONE), wall(TAR), .8); }
                    put(slim, f.x, f.y, atan2(-f.uy, f.ux), w * rnd.in(.72, .95), high, d * rnd.in(.8, 1), slim === 'flats' ? F.balcony : glass ? rnd.of([F.curtain, F.curtain, F.fins, F.ribbon]) : rnd.of([F.grid, F.grid, F.ribbon, F.sash]), glass ? wall(GLASS) : wall([...STONE, ...PALE, ...BRICK.slice(2, 4)]), wall(TAR), rnd.in(.25, .75));
                }); kerb(.07);
            } else if (use === 'mid') {
                const tops = .085 + .06 * lift + .02 * rnd(), church = sacred > 0 && a > .05 && q > .1 && rnd.odds(.3);
                if (church) { sacred--; b.use = 'square'; const f = fit(yard.p, .8) || fit(yard.p, .5) || { x, y, h: .06, d: .06, ux: 1, uy: 0 }, k = S.sacred && rnd.odds(name === 'arab' || name === 'east' ? .9 : S.church ? .4 : .6) ? S.sacred : 'church', m = min(f.h * 1.5, .3); put(k, f.x, f.y, atan2(f.uy, -f.ux), m, k === 'pagoda' ? .22 : k === 'mosque' ? .34 : .28, k === 'church' ? m * .75 : m * .95, k === 'church' ? F.sash : 15, k === 'onion' ? wall([0xe8e4dc, 0x9c5a48, 0xd8d0b0]) : wall([0xd8ccb0, 0xc8bca0, 0xb8a88c]), k === 'church' ? wall(SLATE) : wall([0xb08a30, 0x4a7a68, 0x3a6a8a, 0xb8a060]), .3); green(16); }
                else if (S.fill === 'ring' || rnd.odds(.35)) { line(.105, .085, .004, (x, y, a, w, d) => { const k = rnd.of(S.mid), h = tops * rnd.in(.85, 1.15); put(k, x, y, a, w, k === 'block' ? h : h * 1.18, d, rnd.of(S.midFace), wall(S.midWall), wall(k === 'block' || k === 'ell' ? TAR : S.midRoof || TAR), .45); }); green(a * 60); }
                else lots(rnd.in(.014, .024), f => { const k = rnd.of(S.mid), h = tops * rnd.in(.7, 1.7); put(k, f.x, f.y, atan2(-f.uy, f.ux), f.h * 1.8, h, f.d * 1.8, rnd.of(S.midFace), wall(S.midWall), wall(TAR), .45); });
                kerb(.075);
            } else if (use === 'rows') {
                line(.082, .068, .006, (x, y, a, w, d) => { const k = rnd.of(S.homes.concat(S.mid.slice(0, 2))), low = S.homes.includes(k), h = low ? rnd.in(.05, .066) : rnd.in(.075, .1); put(k, x, y, a, w, h, d * (low ? .9 : 1), low ? (rnd.odds(.5) ? F.cottage : F.plaster) : rnd.of(S.midFace), wall(low ? S.homeWall : S.midWall), wall(S.midRoof && !low ? S.midRoof : S.homeRoof), .4); }, .004); green(a * 95 * S.trees); kerb(.1);
            } else if (use === 'packed') {
                lots(S.pitch * S.pitch * 1.15, f => { if (rnd.odds(.07 + .3 * outer)) { if (rnd.odds(S.trees)) tree(f.x, f.y); return; } const k = rnd.odds(.13 * (1.2 - q)) ? 'block' : rnd.of(S.homes), h = k === 'block' ? rnd.in(.07, .13) : rnd.in(.036, .062) * (k === 'cube' ? 1.15 : 1); put(k, f.x, f.y, atan2(-f.uy, f.ux), f.h * 1.88, h, f.d * 1.88, k === 'block' ? rnd.of(S.midFace) : F.small, wall(S.homeWall), wall(S.homeRoof), .35); }); green(a * 60 * S.trees); kerb(.12);
            } else if (use === 'loose') { line(S.pitch, .055, .01, (x, y, a, w, d) => { if (rnd.odds(.2 + .4 * outer)) return; const k = rnd.of(S.homes); put(k, x, y, a + rnd.in(-.12, .12), w * .8, rnd.in(.034, .048), d, F.small, wall(S.homeWall), wall(S.homeRoof), .25); }, .012); green(a * 70 * S.trees); }
            else if (use === 'homes') { const pitch = S.pitch * rnd.in(.92, 1.15); line(pitch, .052, .02, (x, y, a, w, d) => { if (rnd.odds(.06 + .42 * outer)) return; const k = rnd.of(S.homes); put(k, x, y, a, min(w * .72, .075), rnd.in(.040, .052), d * rnd.in(.9, 1.15), F.cottage, wall(S.homeWall), wall(S.homeRoof), .4); }, .008); green(a * 120 * S.trees); kerb(.11); }
            else if (use === 'slabs') {
                const f = fit(yard.p, .92); if (f) { const tall = S.talls && rnd.odds(S.talls * (.4 + .6 * rich)), deep = tall ? .075 : .05, gap = deep + (tall ? .11 : .1), rows = max(1, floor(f.d * 2 / gap)), cols = max(1, round(f.h * 2 / (tall ? .13 : .3))), h = tall ? rnd.in(.26, .46) : rnd.in(.09, .17), col = wall(S.name === 'asia' ? PALE : [0xc8c4bc, 0xb8b4aa, 0xd0ccc0, 0xbcae98, 0xa8b0b4]), up = atan2(-f.uy, f.ux);
                    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const u = (i + .5 - cols / 2) * f.h * 2 / cols, v = (j + .5 - rows / 2) * f.d * 2 / rows, x = f.x + f.ux * u - f.uy * v, y = f.y + f.uy * u + f.ux * v, w = tall ? .085 : f.h * 2 / cols * .8; if (!free(x, y, .02) || rnd.odds(.06)) continue; spare.push({ x, y, h: w / 2, d: deep / 2, ux: f.ux, uy: f.uy }); put(tall ? 'flats' : 'slab', x, y, up, w, h * rnd.in(.9, 1.1), deep, tall ? F.balcony : F.panel, col, wall(TAR), .5); } }
                green(a * 150 * S.trees); kerb(.09);
            } else if (use === 'works') {
                lots(rnd.in(.045, .1), f => { const l = rnd(); if (l < .12) { for (let i = -1; i < 2; i++) for (let j = 0; j < 2; j++) { const r = min(f.d * .42, .05); put('tank', f.x + f.ux * i * r * 2.3 - f.uy * (j - .5) * r * 2.3, f.y + f.uy * i * r * 2.3 + f.ux * (j - .5) * r * 2.3, 0, r * 2, .05, r * 2, 15, 0xb8b6ae, 0xb4b2aa, 0); } return; }
                    const k = l < .3 ? 'saw' : 'shed'; put(k, f.x, f.y, atan2(-f.uy, f.ux), f.h * 1.7, rnd.in(.05, .075), f.d * 1.6, F.hall, wall([0xa8b0b4, 0x98a4ac, 0xc8c4b8, 0x8c9a94, 0xb8a890, 0x9a5a48]), wall([0x9a9c9c, 0x84888c, 0xb0aca0, 0x7a8890]), .3); if (l > .9) put('chimney', f.x + f.ux * f.h * 1.02, f.y + f.uy * f.h * 1.02, 0, .032, rnd.in(.2, .34), .032, 15, wall([0xb0a898, 0xa86a54, 0xc8c4bc]), 0x555555, 0); }); green(8);
            } else if (use === 'park') green(a * 170); else if (use === 'stadium') { const f = fit(inner.p, .95), m = f ? min(f.h, f.d) * 1.9 : 0; if (m > .1) { put('bowl', f.x, f.y, atan2(f.uy, -f.ux), min(m * 1.3, f.h * 2), .1, m, 15, 0xd0ccc4, 0xd0ccc4, .9); spare.push({ x: f.x, y: f.y, h: m * .65, d: m / 2, ux: f.ux, uy: f.uy }); } green(20); }
        }
    }
    // Lanes that run on from the last streets into the fields, with a house here and there.
    plan.lanes = []; for (let i = 0, m = round(R * 7); i < m; i++) {
        const a = (i + rnd()) / m * TAU, sx = sin(a), sy = cos(a); let r = R * 1.1; while (r > R * .4 && rimAt(sx * r, sy * r) < END) r -= .05; if (r <= R * .4 || !mine(sx * r, sy * r)) continue; let way = a + rnd.in(-.4, .4); if (gridded) way = -turn0 + round((a + turn0) / (PI / 2)) * PI / 2;
        const line = [], bend = rnd.in(-.5, .5), long = rnd.in(.3, .85); let x = sx * (r - .14), y = sy * (r - .14); for (let l = 0; l < long; l += .06) { const g = ground(x, y); if (!g.dry || g.steep > .5 || wet(x, y, .02) || hypot(x, y) > R * 1.05 + .16 || quay && hypot(x - quay.x, y - quay.y) < quay.h) break; line.push([x, y]); const w = way + bend * l; x += sin(w) * .06; y += cos(w) * .06; }
        if (line.length < 5) continue; plan.lanes.push(line); if (i % 5 === 0) yield;
        for (let q = 3; q + 1 < line.length; q++) for (const s of [1, -1]) { if (!rnd.odds(.62 - .45 * q / line.length)) continue; const [x0, y0] = line[q], ux = (line[q + 1][0] - x0) / .06, uy = (line[q + 1][1] - y0) / .06, off = rnd.in(.048, .062), hx = x0 - uy * s * off, hy = y0 + ux * s * off, g = ground(hx, hy); if (!g.dry || g.steep > .4 || wet(hx, hy, .04)) continue; const k = rnd.of(S.homes); put(k, hx, hy, atan2(uy * s, -ux * s), rnd.in(.044, .058), rnd.in(.036, .048), rnd.in(.04, .05), k === 'cube' ? F.small : F.cottage, rnd.of(S.homeWall), rnd.of(S.homeRoof), .4, { lane: true }); if (rnd.odds(S.trees)) plan.trees.push({ x: hx - uy * s * .05, y: hy + ux * s * .05, s: rnd.in(.8, 1.2), r: rnd() }); }
    }
    if (size >= 4 && lift > .4 && rnd.odds(.8)) { const b = plan.blocks.filter(b => b.use === 'park' && b.q > .15).sort((a, b) => a.q - b.q)[0]; if (b && !LANDMARKS[known]) put('mast', b.x, b.y, 0, .2, .6 + .35 * lift, .2, 15, 0xc8c4bc, 0xb0563c, .5); }
    plan.trees = plan.trees.filter(t => { return ground(t.x, t.y).dry; });
    return plan;
}
export const LANDMARKS = { Paris: { k: 'lattice', w: .42, h: .95, wall: 0x6a5a48, roof: 0x6a5a48, far: .16 }, Cairo: { k: 'pyramid', far: .74 }, Tokyo: { k: 'lattice', w: .3, h: .85, wall: 0xc85030, roof: 0xb04028, far: .2 }, Moscow: { k: 'onion', w: .36, h: .42, wall: 0x9c5444, roof: 0xb08a30, far: 0 }, Istanbul: { k: 'mosque', w: .42, h: .42, wall: 0xc8c0b0, roof: 0x7a8890, far: .1 } };
