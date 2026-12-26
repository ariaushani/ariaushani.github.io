// The Earth as it is before anybody plays on it: land and sea, heights, countries, cities and what lies in the ground. Never changes, and is shared by everybody.
//
// Two pictures of the whole world carry it, rows from 90° north, columns from 180° west, values in the middle of the pixels:
// the coast (8192 x 4096, four bits a pixel: 0 sea to 15 land, the shore half way) decides what is land; heights (4096 x 2048 metres) follow it. Below zero is water and nothing else:
// the big low lakes and the Caspian were let down to the sea, with the land about them. High lakes (Titicaca) keep their height and are only `lakes`: nobody stands there.
import { json, picture, unzip } from './assets.js';
import { cellAt, cellPoint, neighbours, walk, heading, latOf, lonOf, clamp, FACES, KM } from './globe.js';

const { asin, atan2, floor, sqrt, min, max, PI } = Math, TAU = PI * 2;
export const LAND = 1, SEA = 2, COAST = 4, BRIDGE = 8, CANAL = 16;     // the bits of nav.flag. BRIDGE: land forces cross water here. CANAL: a waterway that belongs to somebody
const CW = 8192, CH = 4096, W = 4096, H = 2048, UP = 5000;             // UP: metres to a tile as drawn, five times steeper than life

const words = (b, n) => { const out = new Uint16Array(n); for (let i = 0; i < n; i++) out[i] = b[i] | b[n + i] << 8; return out; };
function heights(b) {                          // each was kept as the difference from the middle of its left and upper neighbour, and as a root
    const n = W * H, out = new Int16Array(n), code = words(b, n);
    for (let y = 0, i = 0; y < H; y++) for (let x = 0, left = 0; x < W; x++, i++) { const c = code[i], d = c >> 1 ^ -(c & 1); left = out[i] = d + (left + (y ? out[i - W] : 0) >> 1); }
    for (let i = 0; i < n; i++) { const q = out[i]; out[i] = q > 0 ? max(1, Math.round(q * q / 16)) : -Math.round(q * q * 4); }
    return out;
}

export async function loadWorld() {
    const [data, coast, lakes, high, land, nav] = await Promise.all([json('data/world.json'), unzip('data/coast.gz'), unzip('data/lakes.gz'), unzip('data/height.gz'), unzip('data/region.gz'), unzip('data/nav.gz')]);
    const world = { kind: 'earth', name: 'Earth', n: data.n, nations: data.nations, cities: data.cities, sites: data.sites, bridges: data.bridges, ties: data.ties, km: KM };
    ground(world, coast, lakes, heights(high), words(land, W * H)); world.nav = unpackNav(world, nav);
    return world;
}

// The questions about a place. `p` is a unit vector. The Earth's coast and lakes come with two pixels in a byte; those of an invented planet (planets.js) are `whole` bytes, 4096 wide, 17 times as much.
export function ground(world, coast, lakes, high, land, whole = false) {
    // One of the pictures at (u, v), both from 0 to 1, straight between the four nearest pixels.
    const reader = (pic, w, h) => {
        const at = whole ? k => pic[k] / 17 : k => k & 1 ? pic[k >> 1] & 15 : pic[k >> 1] >> 4;
        return (u, v) => {
            let x = u * w - .5, y = v * h - .5; y = y < 0 ? 0 : y > h - 1.001 ? h - 1.001 : y;
            const i = floor(x), j = floor(y), a = x - i, b = y - j, l = i & w - 1, r = i + 1 & w - 1, t = j * w, d = t + w, up = at(t + l), dn = at(d + l); return (up + (at(t + r) - up) * a) * (1 - b) + (dn + (at(d + r) - dn) * a) * b;
        };
    }, onLand = whole ? reader(coast, W, H) : reader(coast, CW, CH), inLake = reader(lakes, W, H);
    const U = p => atan2(-p[2], p[0]) / TAU + .5, V = p => .5 - asin(p[1] > 1 ? 1 : p[1] < -1 ? -1 : p[1]) / PI;
    const cubic = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    const row = [0, 0, 0, 0];
    // 0 far out at sea, 7.5 on the shore, 15 inland.
    world.coastAt = p => onLand(U(p), V(p));
    world.wet = p => onLand(U(p), V(p)) < 7.5;
    world.dry = p => { const u = U(p), v = V(p); return onLand(u, v) >= 7.5 && inLake(u, v) < 7.5; };
    world.rise = m => m / UP;
    world.height = p => {
        const u = U(p), v = V(p), x = u * W - .5, y = min(H - 1.001, max(0, v * H - .5)), i = floor(x), j = floor(y), a = x - i, b = y - j;
        for (let k = 0; k < 4; k++) { const t = min(H - 1, max(0, j + k - 1)) * W; row[k] = cubic(high[t + (i - 1 & W - 1)], high[t + (i & W - 1)], high[t + (i + 1 & W - 1)], high[t + (i + 2 & W - 1)], a); }
        const h = cubic(row[0], row[1], row[2], row[3], b), c = (onLand(u, v) - 7.5) / 7.5;
        return c >= 0 ? max(h, c * 6) : min(h, c * 6);
    };
    // The region is spread a little over the sea in the picture; ask for the ground first.
    world.regionNear = p => land[min(H - 1, floor(V(p) * H)) * W + (floor(U(p) * W) & W - 1)] - 1;
    world.regionAt = p => world.dry(p) ? world.regionNear(p) : -1;
    // Tiles to the nearest shore, more than 0 on land. Looks no further than 12 tiles.
    let away = null;                           // cells to the nearest one with both land and water in it, so that nobody searches where there is nothing to find
    world.shore = p => {
        const on = !world.wet(p); away ||= inland(world.nav); let last = (away[cellAt(world.n, p[0], p[1], p[2])] - 1) * 1.45; if (last > 12) return on ? 12 : -12;
        for (const r of [.1, .2, .3, .45, .6, .8, 1, 1.3, 1.6, 2, 2.5, 3, 4, 5, 6.5, 8, 10, 12]) {
            if (r <= last) continue; const n = min(48, 12 + floor(r * 8)); let hit = null;
            for (let k = 0; k < n && !hit; k++) { const way = heading(p, k / n * TAU); if (world.wet(walk(p, way, r)) === on) hit = way; }
            if (hit) { let a = last, b = r; for (let k = 0; k < 5; k++) { const m = (a + b) / 2; if (world.wet(walk(p, hit, m)) === on) b = m; else a = m; } return on ? b : -b; }
            last = r;
        }
        return on ? 12 : -12;
    };
    if (!whole) world.pictures = { coast, lakes, high, land };
}

function unpackNav(world, b) {
    const n = world.n, cells = 6 * n * n, take = k => b.subarray(k * cells, (k + 1) * cells);
    const nav = { flag: take(0).slice(), ground: take(1).slice(), region: new Uint16Array(cells), land: new Float32Array(cells * 3), sea: new Float32Array(cells * 3), next: neighbours(n), byLand: take(4).slice(), bySea: take(5).slice() };
    const lo = take(2), hi = take(3); for (let c = 0; c < cells; c++) nav.region[c] = lo[c] | hi[c] << 8;
    for (const [to, at] of [[nav.land, 6], [nav.sea, 8]]) {
        const i = take(at), j = take(at + 1);
        for (let c = 0; c < cells; c++) spot(to, c, n, i[c], j[c]);
    }
    nav.ice = new Uint8Array(cells); for (let c = 0; c < cells; c++) if (nav.flag[c] & SEA) nav.ice[c] = frozen(cellPoint(n, c));
    nav.part = pieces(nav, LAND, nav.byLand, cells); nav.pool = pieces(nav, SEA, nav.bySea, cells);
    return nav;
}
// How hard sea ice makes it for ships: 25 for each time as slow again, 140 along Siberia, up to 250 at the pole and between the Canadian islands. The edge of it lies further north where warm water comes in (longitude, latitude).
const EDGE = [[-180, 70.5], [-160, 71], [-140, 70], [-122, 68], [-85, 67.5], [-62, 70.5], [-45, 73], [-20, 74], [-5, 77.5], [40, 77], [58, 73], [72, 70.5], [180, 70.5]];
export function frozen(p) {
    const lat = latOf(p), lon = lonOf(p); if (lat < 0) return clamp((-lat - 64) / 4, 0, 1) * 150;
    let k = 1; while (EDGE[k][0] < lon) k++; const [a, b] = [EDGE[k - 1], EDGE[k]], t = clamp((lat - a[1] - (b[1] - a[1]) * (lon - a[0]) / (b[0] - a[0])) / 2.5, 0, 1);
    return t * (140 + 110 * (lon > -126 && lon < -72 ? 1 : clamp((lat - 79) / 4, 0, 1)));
}
function inland(nav) {
    const n = nav.flag.length, d = new Uint8Array(n).fill(250), todo = new Int32Array(n); let a = 0, b = 0; for (let c = 0; c < n; c++) if ((nav.flag[c] & 3) === 3 || !nav.flag[c]) { d[c] = 0; todo[b++] = c; }
    while (a < b) { const c = todo[a++]; if (d[c] > 12) break; for (let k = 0; k < 8; k++) { const o = nav.next[c * 8 + k]; if (o >= 0 && d[o] > d[c] + 1) { d[o] = d[c] + 1; todo[b++] = o; } } }
    return d;
}
// A place inside a cell, told in 256ths of it.
export function spot(out, c, n, i, j) {
    const f = floor(c / (n * n)), r = c - f * n * n, y = floor(r / n), x = r - y * n, s = Math.tan(((x + (i + .5) / 256) / n * 2 - 1) * PI / 4), t = Math.tan(((y + (j + .5) / 256) / n * 2 - 1) * PI / 4);
    const [m, a, b] = FACES[f], k = 1 / sqrt(1 + s * s + t * t), o = c * 3;
    for (let q = 0; q < 3; q++) out[o + q] = (m[q] + a[q] * s + b[q] * t) * k;
}
// Which cells hang together: 1, 2, 3 ... from the biggest down, 0 where there is nothing.
export function pieces(nav, bit, by, cells) {
    const id = new Int32Array(cells), size = [0], todo = new Int32Array(cells); let count = 0;
    for (let s = 0; s < cells; s++) {
        if (id[s] || !(nav.flag[s] & bit)) continue;
        let a = 0, b = 0; todo[b++] = s; id[s] = ++count;
        while (a < b) { const c = todo[a++], open = by[c]; for (let k = 0; k < 8; k++) if (open & 1 << k) { const o = nav.next[c * 8 + k]; if (o >= 0 && !id[o]) { id[o] = count; todo[b++] = o; } } }
        size.push(b);
    }
    const order = size.map((_, i) => i).slice(1).sort((a, b) => size[b] - size[a] || a - b), rank = new Uint16Array(count + 1); order.forEach((v, i) => rank[v] = i + 1);
    const out = new Uint16Array(cells); for (let c = 0; c < cells; c++) out[c] = rank[id[c]];
    return out;
}

// ---- What only the drawing needs. All pictures: rows from 90° north, columns from 180° west, values in the middle of the pixels.
// size: 8192 the finest heights (mountains with real valleys), 4096 the usual, 2048 for weak machines.
// height { w, h, data: Int16Array metres }, coast { w, h, data: Uint8Array, 127.5 the shore }, lakes the same for high lakes that are only painted, region { w, h, data: Uint16Array city + 1, spread a little over the sea },
// day (July), winter (January), night (one channel, in all three): ImageBitmaps without the sea; cover ImageBitmap: R forest, G farmland, B bare ground, A how rough the land is (metres of spread / 4).
// rivers [{ name, wide: 1..5, lake: bool, line: Float32Array of x, y, z }]
export async function loadLook(world, { size = 4096 } = {}) {
    const { coast, lakes, high, land } = world.pictures, big = size >= 8192, small = size < 4096, fit = w => small && w > size ? { resizeWidth: size, resizeHeight: size / 2, resizeQuality: 'high' } : {};
    const [day, winter, night, cover, courses, ridges] = await Promise.all([picture('data/day.webp', fit(5400)), picture('data/winter.webp', fit(4096)), picture('data/night.webp', fit(5400)), picture('data/cover.webp'), unzip('data/rivers.gz'), big ? picture('data/ridges.webp') : null]);
    const open = (b, w, h) => { const out = new Uint8Array(w * h); for (let i = 0, k = 0; k < out.length; i++) { out[k++] = (b[i] >> 4) * 17; out[k++] = (b[i] & 15) * 17; } return out; };
    let shore = { w: CW, h: CH, data: open(coast, CW, CH) }; const height = big ? finer(high, shore.data, ridges) : { w: W, h: H, data: high };
    if (small) shore = half(shore); ridges?.close?.();
    return { size, height, coast: shore, lakes: { w: W, h: H, data: open(lakes, W, H) }, region: { w: W, h: H, data: land }, day, winter, night, cover, rivers: rivers(courses) };
}
function half({ w, h, data }) { const W2 = w / 2, H2 = h / 2, out = new Uint8Array(W2 * H2); for (let y = 0, k = 0; y < H2; y++) for (let x = 0, i = y * 2 * w; x < W2; x++, i += 2) out[k++] = data[i] + data[i + 1] + data[i + w] + data[i + w + 1] + 2 >> 2; return { w: W2, h: H2, data: out }; }
// Twice as fine heights: straight between the known ones, with the relief that was kept apart as a grey picture laid over.
function finer(high, coast, bitmap) {
    const out = new Int16Array(CW * CH), more = new Int16Array(256), ROWS = 256; for (let v = 0; v < 256; v++) { const d = (v - 128) / 5.2; more[v] = Math.round(d * Math.abs(d)); }
    const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(CW, ROWS) : Object.assign(document.createElement('canvas'), { width: CW, height: ROWS }), pen = canvas.getContext('2d', { willReadFrequently: true });
    for (let top = 0; top < CH; top += ROWS) {
        pen.drawImage(bitmap, 0, top, CW, ROWS, 0, 0, CW, ROWS); const grey = pen.getImageData(0, 0, CW, ROWS).data;
        for (let y = top, k = top * CW, g = 0; y < top + ROWS; y++) {
            const j = y - 1 >> 1, a = max(0, j) * W, b = min(H - 1, j + 1) * W, low = y & 1 ? 1 : 3;      // the row nearer to us counts three times
            for (let x = 0; x < CW; x++, k++, g += 4) {
                const i = x - 1 >> 1, l = i & W - 1, r = i + 1 & W - 1, right = x & 1 ? 1 : 3, h = ((high[a + l] * (4 - right) + high[a + r] * right) * (4 - low) + (high[b + l] * (4 - right) + high[b + r] * right) * low) / 16 + more[grey[g]], c = coast[k];
                out[k] = c > 127 ? max(h, 1 + (c - 127) / 25) : min(h, -1 - (127 - c) / 25);
            }
        }
    }
    return { w: CW, h: CH, data: out };
}
function rivers(b) {
    const view = new DataView(b.buffer, b.byteOffset, b.byteLength), head = view.getUint32(0, true), list = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + head))); let at = 4 + head;
    return list.map(([name, wide, n, lake]) => {
        const line = new Float32Array(n * 3); let x = 0, y = 0;
        for (let i = 0; i < n; i++) { x += view.getInt16(at, true); y += view.getInt16(at + 2, true); at += 4; const lon = x / 180 * PI / 180, lat = y / 180 * PI / 180, c = Math.cos(lat); line[i * 3] = c * Math.cos(lon); line[i * 3 + 1] = Math.sin(lat); line[i * 3 + 2] = -c * Math.sin(lon); }
        return { name, wide, lake: !!lake, line };
    });
}
