// The real Earth as pictures for the globe's shader: coasts, heights, sea floor, rivers, what grows, snow, and which land each dot is.
//
// Sources (see Credits): Natural Earth (coasts, lakes, rivers), NOAA ETOPO 2022 (heights), MODIS land cover 2024 by Louis Marelle, Zenodo 21263737, CC BY 4.0
// (what grows; farmland was given back to the forest and grass round it), NASA Blue Marble (snow and green). All made smaller and coarser.
// Every picture is the whole world, 360° by 180°, the north on top, 180° west on the left.
import * as THREE from '../lib/three.js';

export const R = 64, KM = 6371 / R, RAD = Math.PI / 180, TAU = Math.PI * 2;
const { sin, cos, sqrt, abs, min, max, floor, round } = Math;
export const place = (lat, lon, o = [0, 0, 0]) => { const c = cos(lat * RAD); o[0] = c * cos(lon * RAD); o[1] = sin(lat * RAD); o[2] = -c * sin(lon * RAD); return o; };
export const latOf = p => Math.asin(max(-1, min(1, p[1]))) / RAD, lonOf = p => Math.atan2(-p[2], p[0]) / RAD;
export const CREDITS = [
    ['Coasts, lakes and rivers', 'Natural Earth', 'https://www.naturalearthdata.com/', 'public domain'],
    ['Heights and the sea floor', 'NOAA ETOPO 2022', 'https://www.ncei.noaa.gov/products/etopo-global-relief-model'],
    ['What grows where', 'Louis Marelle, Zenodo record 21263737', 'https://zenodo.org/records/21263737', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', 'Based on MODIS MCD12C1.061 and Natural Earth. Changed: made smaller, and farmland drawn as the forest and grass that would grow there.'],
    ['Snow and green of the seasons', 'NASA Blue Marble', 'https://science.nasa.gov/earth/earth-observatory/']
];

const base = new URL('../data/earth/', import.meta.url);
export async function unzip(name) { const r = await fetch(new URL(name, base)); if (!r.ok) throw new Error(`${name}: ${r.status}`); return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
// The work is cut into small pieces. Asked for quietly (while the player is in the town) each waits for a moment with nothing to do; once somebody is looking at the globe they follow each other at once.
let quiet = true, since = 0; const late = () => performance.now() - since > (quiet ? 6 : 20), breathe = async () => { await new Promise(f => quiet && globalThis.requestIdleCallback ? requestIdleCallback(f, { timeout: 120 }) : setTimeout(f)); since = performance.now(); };
// Each number was told by its left, upper and upper left neighbours.
async function untell(a, w, h) {
    for (let y = 0; y < h; y++) { let q = y * w, left = 0, corner = 0; for (let x = 0; x < w; x++, q++) { const up = y ? a[q - w] : 0, m = a[q], hi = left > up ? left : up, lo = left > up ? up : left, p = corner >= hi ? lo : corner <= lo ? hi : left + up - corner; corner = up; left = a[q] = p + (m >> 1 ^ -(m & 1)); } if (late()) await breathe(); }
    return a;
}
const picture = (data, w, h, format, { smooth = true, mips = false, type = THREE.UnsignedByteType } = {}) => { const t = new THREE.DataTexture(data, w, h, format, type); t.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : t.magFilter; t.generateMipmaps = mips; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };

// What grows, by the number in globe-cover.gz: the ground when dry and when green (linear light), how many trees, what kind (0 fir, .5 oak, 1 jungle), how sandy.
const GROWS = [
    [[.30, .30, .20], [.24, .33, .14], 0, .5, 0],            // water or nothing
    [[.17, .22, .11], [.13, .22, .10], .95, 0, 0],           // fir forest
    [[.27, .31, .11], [.17, .30, .09], .82, .5, 0],          // leaf forest
    [[.12, .25, .08], [.08, .23, .06], 1, 1, 0],             // jungle
    [[.36, .36, .14], [.24, .33, .11], .42, .5, 0],          // open woods
    [[.50, .41, .17], [.36, .39, .13], .14, .62, 0],         // savanna
    [[.45, .42, .19], [.25, .38, .11], .05, .5, 0],          // grass
    [[.47, .36, .20], [.36, .34, .16], .04, .5, .25],        // scrub
    [[.68, .51, .28], [.62, .49, .26], 0, .5, 1],            // sand
    [[.34, .32, .24], [.27, .31, .19], .02, 0, 0],           // tundra
    [[.22, .30, .18], [.16, .30, .14], .12, .5, 0],          // marsh
    [[.80, .87, .95], [.80, .87, .95], 0, 0, 0],             // ice
    [[.44, .31, .20], [.42, .31, .20], 0, .5, .4]            // bare rock
];
// The order in the file: water and tidy classes start at conifer = 0; see the table there.
const ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// → { shape, paint, grow, lands, coarse, … }: textures, and a small map (512 × 256) for finding ways over land and water.
const maps = {};
// The map is made once for the fine globe and once for the coarse one. Asked for early and quietly, it is there when the globe is first opened.
export function loadMap({ quality = 2, early = false } = {}) { if (!early) quiet = false; const k = quality > 0 ? 'fine' : 'coarse'; return maps[k] ||= make(quality).catch(e => { delete maps[k]; throw e; }); }
async function make(quality) {
    const [coast, high, deep, cover, farm, green, snow, rivers] = await Promise.all(['coast', 'height', 'depth', 'cover', 'farm', 'green', 'snow', 'rivers'].map(n => unzip(`globe-${n}.gz`)));
    const W = 4096, H = 2048; await untell(high, W, H); await untell(deep, 1024, 512); await untell(cover, 2048, 1024); await untell(green, 1024, 512); await untell(snow, 1024, 512);
    // Shape: how much of the dot is land, height (0–96 under water, 97–255 over it), how far to a river (0 to 2.5 dots), how much lower than what is round it.
    const w = quality > 0 ? W : W / 2, h = w / 2, step = W / w, shape = new Uint8Array(w * h * 4), wet = (x, y) => { const c = coast[y * (W / 2) + (x >> 1)]; return x & 1 ? c & 15 : c >> 4; };
    for (let y = 0; y < h; y++) {
        const Y = y * step, dy = min(510, Y / 4), y0 = floor(dy), fy = dy - y0;
        for (let x = 0; x < w; x++) {
            const X = x * step, q = (y * w + x) * 4; let c = wet(X, Y), g = high[Y * W + X]; if (step > 1) { c = (c + wet(X + 1, Y) + wet(X, Y + 1) + wet(X + 1, Y + 1)) / 4; g = (g + high[Y * W + X + 1] + high[Y * W + W + X] + high[Y * W + W + X + 1]) / 4; }
            const dx = X / 4, x0 = floor(dx), fx = dx - x0, x1 = (x0 + 1) & 1023, a = y0 * 1024, b = a + 1024, d = (deep[a + x0] * (1 - fx) + deep[a + x1] * fx) * (1 - fy) + (deep[b + x0] * (1 - fx) + deep[b + x1] * fx) * fy;
            shape[q] = round(c * 17); shape[q + 1] = g > 0 ? 97 + round(g * 158 / 60) : max(0, 96 - round(d * 6.4)); shape[q + 2] = 255; shape[q + 3] = 128;
        }
        if (late()) await breathe();
    }
    // Valleys darker, ridges lighter: how a dot stands against the ground a few dots away.
    const G = 3 * (w / 2048 | 0 || 1); for (let y = G; y < h - G; y++) { for (let x = G; x < w - G; x++) { const q = (y * w + x) * 4 + 1; if (shape[q] < 98) continue; const n = shape[q] * 4 - shape[q - G * 4] - shape[q + G * 4] - shape[q - G * w * 4] - shape[q + G * w * 4]; shape[q + 2] = max(0, min(255, 128 + n * 1.6)); } if (late()) await breathe(); }
    await stampRivers(rivers, shape, w, h);
    const pw = 2048, ph = 1024, paint = new Uint8Array(pw * ph * 4), grow = new Uint8Array(pw * ph * 4);
    for (let y = 0; y < ph; y++) { if (late()) await breathe(); for (let x = 0; x < pw; x++) {
        const q = y * pw + x, k = q * 4, s = (y >> 1) * 1024 + (x >> 1), r = min(511, (y >> 1) + (y & 1)) * 1024 + ((x >> 1) + (x & 1) & 1023), g = (green[s] + green[r]) / 30, G = GROWS[ORDER[cover[q]] ?? 0], t = max(0, min(1, g * 1.35 - .2));
        for (let i = 0; i < 3; i++) paint[k + i] = round(sqrt(G[0][i] + (G[1][i] - G[0][i]) * t) * 255); paint[k + 3] = farm[q >> 3] >> (7 - (q & 7)) & 1 ? 255 : 0;
        grow[k] = G[2] * 255 * (.55 + .45 * min(1, g * 1.6)); grow[k + 1] = G[3] * 255; grow[k + 2] = G[4] * 255; grow[k + 3] = (snow[s] + snow[r]) / 30 * 255;
    } }
    await breathe();
    // The small map: 0 water, 1 land, 2 both (a coast, a strait); and how hard the ground is to walk.
    const cw = 512, ch = 256, kind = new Uint8Array(cw * ch), hard = new Uint8Array(cw * ch);
    for (let y = 0; y < ch; y++) { if (late()) await breathe(); for (let x = 0; x < cw; x++) { let n = 0, wetter = 0, up = 0; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const c = wet(x * 8 + i, y * 8 + j); if (c > 7) { n++; up += high[(y * 8 + j) * W + x * 8 + i]; } else wetter++; } const q = y * cw + x, c = cover[(y * 4 + 2) * pw + x * 4 + 2]; kind[q] = n > 57 ? 1 : n < 7 ? 0 : 2; const m = n ? up / n / 60 : 0; hard[q] = min(40, 4 + m * m * 60 + (c === 7 || c === 11 ? 4 : 0) + (c === 2 ? 5 : 0) + (c === 10 ? 20 : 0)); } }
   
    return {
        shape: picture(shape, w, h, THREE.RGBAFormat, { mips: true }), paint: picture(paint, pw, ph, THREE.RGBAFormat, { mips: true }), grow: picture(grow, pw, ph, THREE.RGBAFormat, { mips: true }), coarse: { w: cw, h: ch, kind, hard }, w,
        // Is there land at this place? For tapping.
        isLand: (lat, lon) => { const x = min(W - 1, floor((lon / 360 + .5) * W)) & W - 1, y = max(0, min(H - 1, floor((.5 - lat / 180) * H))); return wet(x, y) > 7; }
    };
}
async function stampRivers(b, shape, w, h) {
    const v = new DataView(b.buffer, b.byteOffset), n = v.getUint32(0, true), m = v.getUint32(4, true), dx = new Int8Array(b.buffer, b.byteOffset + 8 + n * 8, m), dy = new Int8Array(b.buffer, b.byteOffset + 8 + n * 8 + m, m), kx = w / 18000, ky = h / 9000; let at = 0;
    for (let i = 0; i < n; i++) { if (late()) await breathe();
        const o = 8 + i * 8, rank = v.getInt16(o, true), len = v.getInt16(o + 2, true); let X = v.getInt16(o + 4, true), Y = v.getInt16(o + 6, true); const thin = rank < 3 ? 0 : rank < 5 ? .28 : .55;
        for (let j = 1; j < len; j++, at++) {
            const x0 = (X + 9000) * kx - .5, y0 = (4500 - Y) * ky - .5; X += dx[at]; Y += dy[at]; const x1 = (X + 9000) * kx - .5, y1 = (4500 - Y) * ky - .5, ex = x1 - x0, ey = y1 - y0, l = ex * ex + ey * ey || 1;
            for (let y = max(0, floor(min(y0, y1) - 2)); y <= min(h - 1, max(y0, y1) + 3); y++) for (let x = max(0, floor(min(x0, x1) - 2)); x <= min(w - 1, max(x0, x1) + 3); x++) { const t = max(0, min(1, ((x - x0) * ex + (y - y0) * ey) / l)), d = Math.hypot(x - x0 - ex * t, y - y0 - ey * t) + thin, q = (y * w + x) * 4 + 2, s = d * 100; if (s < shape[q]) shape[q] = s; }
        }
    }
}

// Which land each dot is. Takes a map of numbers (0 none) of any size, lets every land run a little over the water, and gives back a texture (two numbers a dot) and `at(lat, lon)`.
export function landTexture(ids, w, h) {
    const t = new Uint8Array(w * h * 2); for (let i = 0; i < w * h; i++) { t[i * 2] = ids[i] & 255; t[i * 2 + 1] = ids[i] >> 8; } return picture(t, w, h, THREE.RGFormat, { smooth: false });
}
// Every dot of a small map gets the nearest land, with how far that is (in dots of the map).
export function nearest(ids, w, h) {
    const own = new Uint16Array(w * h), far = new Uint8Array(w * h).fill(255); let list = []; for (let i = 0; i < w * h; i++) if (ids[i]) { own[i] = ids[i]; far[i] = 0; list.push(i); }
    for (let d = 1; list.length && d < 255; d++) { const next = []; for (const q of list) { const y = floor(q / w), x = q - y * w, put = n => { if (far[n] === 255) { far[n] = d; own[n] = own[q]; next.push(n); } }; put(y * w + (x + 1) % w); put(y * w + (x + w - 1) % w); if (y) put(q - w); if (y < h - 1) put(q + w); if (d % 2) { const l = (x + w - 1) % w, r = (x + 1) % w; if (y) { put((y - 1) * w + l); put((y - 1) * w + r); } if (y < h - 1) { put((y + 1) * w + l); put((y + 1) * w + r); } } } list = next; }
    return { own, far };
}
// A tile of cloud tops, 512 dots, for the parts of the world nobody has seen: heaps of round puffs, the lower ones between the higher ones.
export function puffs(n = 512) {
    const a = new Float32Array(n * n), tone = new Uint8Array(n * n); let q = 7; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647, unit = n / 16;
    const put = (x, y, r, up) => { const c = 90 + rnd() * 165; for (let j = -floor(r); j <= r; j++) for (let i = -floor(r); i <= r; i++) { const d = r * r - i * i - j * j; if (d <= 0) continue; const X = (floor(x) + i + n) % n, Y = (floor(y) + j + n) % n, z = up + sqrt(d) / unit * .8; if (z > a[Y * n + X]) { a[Y * n + X] = z; tone[Y * n + X] = c; } } };
    for (let i = 0; i < 230; i++) put(rnd() * n, rnd() * n, (.8 + rnd() * .8) * unit, rnd() * .25); for (let i = 0; i < 420; i++) put(rnd() * n, rnd() * n, (.35 + rnd() * .45) * unit, .55 + rnd() * .45); for (let i = 0; i < 60; i++) put(rnd() * n, rnd() * n, (1.1 + rnd() * .7) * unit, .35 + rnd() * .2);
    const out = new Uint8Array(n * n * 2); for (let i = 0; i < n * n; i++) { out[i * 2] = min(255, a[i] / 2 * 255); out[i * 2 + 1] = tone[i]; } const t = picture(out, n, n, THREE.RGFormat, { mips: true }); t.wrapT = THREE.RepeatWrapping; return t;
}
export { picture };
