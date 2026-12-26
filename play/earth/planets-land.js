// The ground of an invented planet: plates that push up mountains, coasts, rivers that have cut their valleys, winds that carry rain, and what grows where.
//
// The same seed gives the same planet on every machine, so nothing here is decided by sin(), pow() and the like, which differ a little from browser to browser:
// only sums, products, roots and whole numbers. Maps are W x H, rows from 90° north, columns from 180° west, values in the middle of the pixels, as the Earth's.
export const W = 2048, H = 1024, TILE = 256 * Math.PI / H;      // TILE: tiles from one row to the next
const { sqrt, floor, abs, min, max, imul, fround, PI } = Math;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ramp = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Random numbers out of a seed, and one that belongs to a spot.
export function dice(seed) {
    let s = seed | 0; const next = () => { s = s + 0x6d2b79f5 | 0; let t = imul(s ^ s >>> 15, 1 | s); t = t + imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    next.in = (a, b) => a + (b - a) * next(); next.int = (a, b) => a + floor(next() * (b - a + 1)); next.of = list => list[floor(next() * list.length)];
    next.way = () => { for (;;) { const x = next() * 2 - 1, y = next() * 2 - 1, z = next() * 2 - 1, l = x * x + y * y + z * z; if (l > .05 && l < 1) { const k = 1 / sqrt(l); return [x * k, y * k, z * k]; } } };
    return next;
}
export const speck = (i, s) => { let h = imul(i ^ imul(s, 0x9e3779b1), 0x2c1b3c6d); h = imul(h ^ h >>> 15, 0x297a2d39); return ((h ^ h >>> 14) >>> 0) / 4294967296; };

// Soft noise in space, about -1 to 1.
export function noiseOf(seed) {
    const rnd = dice(seed), P = new Uint8Array(512), X = new Float32Array(256), Y = new Float32Array(256), Z = new Float32Array(256); for (let i = 0; i < 256; i++) P[i] = i;
    for (let i = 255; i > 0; i--) { const j = floor(rnd() * (i + 1)), t = P[i]; P[i] = P[j]; P[j] = t; } P.copyWithin(256, 0, 256);
    for (let i = 0; i < 256; i++) { const [x, y, z] = rnd.way(); X[i] = x * 1.55; Y[i] = y * 1.55; Z[i] = z * 1.55; }
    return (x, y, z) => {
        const i = floor(x), j = floor(y), k = floor(z), a = x - i, b = y - j, c = z - k, a1 = a - 1, b1 = b - 1, c1 = c - 1, I = i & 255, J = j & 255, K = k & 255;
        const u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10), w = c * c * c * (c * (c * 6 - 15) + 10), A = P[I] + J, B = P[I + 1] + J, AA = P[A & 255] + K, AB = P[A + 1 & 255] + K, BA = P[B & 255] + K, BB = P[B + 1 & 255] + K;
        let q = P[AA & 255]; const n0 = X[q] * a + Y[q] * b + Z[q] * c; q = P[BA & 255]; const n1 = X[q] * a1 + Y[q] * b + Z[q] * c; q = P[AB & 255]; const n2 = X[q] * a + Y[q] * b1 + Z[q] * c; q = P[BB & 255]; const n3 = X[q] * a1 + Y[q] * b1 + Z[q] * c;
        q = P[AA + 1 & 255]; const n4 = X[q] * a + Y[q] * b + Z[q] * c1; q = P[BA + 1 & 255]; const n5 = X[q] * a1 + Y[q] * b + Z[q] * c1; q = P[AB + 1 & 255]; const n6 = X[q] * a + Y[q] * b1 + Z[q] * c1; q = P[BB + 1 & 255]; const n7 = X[q] * a1 + Y[q] * b1 + Z[q] * c1;
        const e = n0 + u * (n1 - n0), f = n2 + u * (n3 - n2), g = n4 + u * (n5 - n4), h = n6 + u * (n7 - n6), m = e + v * (f - e); return m + w * (g + v * (h - g) - m);
    };
}

// Where the pixels of a map w wide lie. Rounded, so that the last digits of sin() don't matter.
const maps = new Map();
export function globe(w) {
    let g = maps.get(w); if (g) return g; const h = w / 2, up = new Float32Array(h), flat = new Float32Array(h), cx = new Float32Array(w), cz = new Float32Array(w);
    for (let y = 0; y < h; y++) { up[y] = fround(Math.cos(PI * (y + .5) / h)); flat[y] = fround(Math.sin(PI * (y + .5) / h)); } for (let x = 0; x < w; x++) { const a = (x + .5) / w * 2 * PI - PI; cx[x] = fround(Math.cos(a)); cz[x] = fround(-Math.sin(a)); }
    maps.set(w, g = { w, h, up, flat, cx, cz, at: i => { const x = i % w, y = (i - x) / w; return [flat[y] * cx[x], up[y], flat[y] * cz[x]]; } }); return g;
}
// The pixel of a map w wide that a place lies in.
export const pixel = (w, p) => { const h = w / 2, y = min(h - 1, floor((.5 - Math.asin(clamp(p[1], -1, 1)) / PI) * h)), x = floor((Math.atan2(-p[2], p[0]) / (2 * PI) + .5) * w) & w - 1; return y * w + x; };
// fn(x, y, z, index, up) for every pixel.
export function each(w, fn) { const { h, up, flat, cx, cz } = globe(w); for (let y = 0, i = 0; y < h; y++) { const Y = up[y], f = flat[y]; for (let x = 0; x < w; x++, i++) fn(cx[x] * f, Y, cz[x] * f, i, y); } }

// A map twice as fine, bent smoothly between the old values.
export function twice(a, w, Kind = Float32Array) {
    const h = w / 2, w2 = w * 2, m = w - 1, half = new Float32Array(w2 * h), out = new Kind(w2 * h * 2);
    for (let y = 0; y < h; y++) { const r = y * w; for (let x = 0, o = y * w2; x < w; x++) { const p = a[r + (x - 2 & m)], q = a[r + (x - 1 & m)], s = a[r + x], t = a[r + (x + 1 & m)], u = a[r + (x + 2 & m)]; half[o++] = -.0234375 * p + .2265625 * q + .8671875 * s - .0703125 * t; half[o++] = -.0703125 * q + .8671875 * s + .2265625 * t - .0234375 * u; } }
    for (let y = 0; y < h; y++) { const r = k => clamp(y + k, 0, h - 1) * w2, p = r(-2), q = r(-1), s = r(0), t = r(1), u = r(2), o = y * 2 * w2; for (let x = 0; x < w2; x++) { const Q = half[q + x], S = half[s + x], T = half[t + x]; out[o + x] = -.0234375 * half[p + x] + .2265625 * Q + .8671875 * S - .0703125 * T; out[o + w2 + x] = -.0703125 * Q + .8671875 * S + .2265625 * T - .0234375 * half[u + x]; } }
    return out;
}
export function half(a, w, Kind = Float32Array) { const h = w / 2, W2 = w / 2, out = new Kind(W2 * h / 2); for (let y = 0, k = 0; y < h; y += 2) for (let x = 0, i = y * w; x < w; x += 2, i += 2) out[k++] = (a[i] + a[i + 1] + a[i + w] + a[i + w + 1]) / 4; return out; }
// Softened over `r` tiles or so, a few times.
export function soften(a, w, r, times = 2) {
    const { h, flat } = globe(w), unit = 256 * PI / h, tmp = new Float32Array(a.length), ry = max(1, floor(r / unit + .5)), m = w - 1;
    for (let k = 0; k < times; k++) {
        for (let y = 0; y < h; y++) { const rx = min(w / 4, max(1, floor(r / unit / max(flat[y], .02) + .5))), o = y * w; let s = 0; for (let x = -rx; x <= rx; x++) s += a[o + (x & m)]; for (let x = 0; x < w; x++) { tmp[o + x] = s / (2 * rx + 1); s += a[o + (x + rx + 1 & m)] - a[o + (x - rx & m)]; } }
        const s = new Float64Array(w); for (let y = -ry; y <= ry; y++) { const o = clamp(y, 0, h - 1) * w; for (let x = 0; x < w; x++) s[x] += tmp[o + x]; }
        for (let y = 0; y < h; y++) { const o = y * w, add = min(h - 1, y + ry + 1) * w, off = max(0, y - ry) * w; for (let x = 0; x < w; x++) { a[o + x] = s[x] / (2 * ry + 1); s[x] += tmp[add + x] - tmp[off + x]; } }
    }
    return a;
}
// Tiles from each pixel to the nearest one where `is` holds.
export function away(is, w) {
    const { h, flat } = globe(w), m = w - 1, d = new Float32Array(w * h).fill(1e6), dy = 256 * PI / h; for (let i = 0; i < d.length; i++) if (is[i]) d[i] = 0;
    for (let pass = 0; pass < 2; pass++) {
        for (let y = 0; y < h; y++) { const o = y * w, dx = dy * flat[y], dd = sqrt(dx * dx + dy * dy), u = y ? o - w : -1; for (let k = 0; k < (pass ? 1 : 2); k++) for (let x = 0; x < w; x++) { let v = d[o + x], l = x - 1 & m; v = min(v, d[o + l] + dx); if (u >= 0) v = min(v, d[u + x] + dy, d[u + l] + dd, d[u + (x + 1 & m)] + dd); d[o + x] = v; } }
        for (let y = h - 1; y >= 0; y--) { const o = y * w, dx = dy * flat[y], dd = sqrt(dx * dx + dy * dy), u = y < h - 1 ? o + w : -1; for (let k = 0; k < (pass ? 1 : 2); k++) for (let x = w - 1; x >= 0; x--) { let v = d[o + x], l = x + 1 & m; v = min(v, d[o + l] + dx); if (u >= 0) v = min(v, d[u + x] + dy, d[u + l] + dd, d[u + (x - 1 & m)] + dd); d[o + x] = v; } }
    }
    return d;
}
// Pieces that hang together: their number for each pixel, and how many square tiles each covers. `diagonal`: corners count as touching.
export function parts(is, w, diagonal = false) {
    const { h, flat } = globe(w), id = new Int32Array(w * h), todo = new Int32Array(w * h), size = [0], first = [-1], m = w - 1, unit = 256 * PI / h; let n = 0;
    for (let s = 0; s < id.length; s++) {
        if (id[s] || !is[s]) continue; let a = 0, b = 0, area = 0; todo[b++] = s; id[s] = ++n; first.push(s); const put = o => { if (!id[o] && is[o]) { id[o] = n; todo[b++] = o; } };
        while (a < b) { const c = todo[a++], x = c & m, r = c - x, l = r + (x - 1 & m), q = r + (x + 1 & m); area += flat[r / w]; put(l); put(q); if (r) { put(c - w); if (diagonal) { put(l - w); put(q - w); } } if (r < (h - 1) * w) { put(c + w); if (diagonal) { put(l + w); put(q + w); } } }
        size.push(area * unit * unit);
    }
    return { id, size, first, n };
}

// ---- Plates: twelve or more pieces of crust, each turning round an axis of its own. Where two meet mountains rise, where they part the ground sinks.
function plates(seed, count) {
    const w = 512, rnd = dice(seed), warp = noiseOf(seed + 1), all = Array.from({ length: count }, () => ({ c: rnd.way(), t: rnd.way(), v: rnd.in(.35, 1) })), push = new Float32Array(w * w / 2), rift = new Float32Array(w * w / 2);
    each(w, (x, y, z, i) => {
        const q = 1.9, a = x + warp(x * q, y * q, z * q) * .22 + warp(x * 5.3, y * 5.3, z * 5.3) * .06, b = y + warp(x * q + 9, y * q, z * q) * .22 + warp(x * 5.3 + 9, y * 5.3, z * 5.3) * .06, c = z + warp(x * q, y * q + 9, z * q) * .22 + warp(x * 5.3, y * 5.3 + 9, z * 5.3) * .06;
        let A = null, B = null, da = -9, db = -9; for (const p of all) { const d = p.c[0] * a + p.c[1] * b + p.c[2] * c; if (d > da) { db = da; B = A; da = d; A = p; } else if (d > db) { db = d; B = p; } }
        const nx = B.c[0] - A.c[0], ny = B.c[1] - A.c[1], nz = B.c[2] - A.c[2], l = sqrt(nx * nx + ny * ny + nz * nz), gap = (da - db) / l, T = [0, 1, 2].map(k => A.t[k] * A.v - B.t[k] * B.v), close = ((T[1] * z - T[2] * y) * nx + (T[2] * x - T[0] * z) * ny + (T[0] * y - T[1] * x) * nz) / l;
        if (close > 0) push[i] = close / (1 + (gap / .055) * (gap / .055)) * ramp(.36, .16, gap); else rift[i] = -close / (1 + (gap / .03) * (gap / .03)) * ramp(.25, .1, gap);
    });
    return { push: soften(push, w, 3.4), rift: soften(rift, w, 3) };
}

// ---- Land and sea. `plan` (planets.js) says roughly where: heaps of land `rises` and places kept open `cuts`, each { at, r (as a chord), h }; how much of the globe is `land`;
// how ragged the coast is; and lands at the poles.
function outline(plan, seed, { push }) {
    let w = 512; const warp = noiseOf(seed + 11), coast = noiseOf(seed + 12), fine = noiseOf(seed + 13), { rises, cuts, sea = 0, ragged = .5, grain = 2.2, arcs = .3, bend = 1 } = plan;
    let F = new Float32Array(w * w / 2); each(w, (x, y, z, i) => {
        const q = 1.9, t = 4.7, a = x + (warp(x * q, y * q, z * q) * .17 + warp(x * t, y * t, z * t) * .07) * bend, b = y + (warp(x * q + 7, y * q, z * q) * .17 + warp(x * t + 7, y * t, z * t) * .07) * bend, c = z + (warp(x * q, y * q + 7, z * q) * .17 + warp(x * t, y * t + 7, z * t) * .07) * bend; let v = sea ? 1 : -1;
        for (const { at, r, h } of rises) { const e = a - at[0], f = b - at[1], g = c - at[2], u = h * (1 - (e * e + f * f + g * g) / (r * r)); if (u > v) v = u; }
        v += push[i] * arcs; for (const { at, r, h } of cuts) { const e = a - at[0], f = b - at[1], g = c - at[2], u = h * ((e * e + f * f + g * g) / (r * r) - 1); if (u < v) v = u; }
        F[i] = v;
    });
    const rough = (from, to, size) => each(w, (x, y, z, i, row) => { const v = F[i]; if (v > size * 2.6 + .5 || v < -size * 2.6 - .8) return; const cold = 1 + 1.1 * ramp(.78, .92, abs(y)); let s = 0, a = size, f = from; while (f < to) { s += (f > 30 ? fine : coast)(x * f + f, y * f, z * f) * a * (f > 9 ? cold : 1); f *= 2.03; a *= .58; } F[i] = v + s; });
    F = twice(F, w); w = 1024; rough(grain, 60, ragged);
    // The sea rises or falls until the land has the share it should have.
    const { flat } = globe(w), count = new Float64Array(4096); let all = 0; for (let i = 0; i < F.length; i++) { const a = flat[i >> 10]; count[clamp(floor((F[i] + 2) * 1024), 0, 4095)] += a; all += a; }
    let level = 4095, sum = 0; while (level > 0 && sum + count[level] < all * plan.land) sum += count[level--]; const lift = clamp(-((level + .5) / 1024 - 2), -plan.slack || -.4, plan.slack || .4); for (let i = 0; i < F.length; i++) F[i] += lift;
    F = twice(F, w); w = W; rough(74, 160, ragged * .035); return F;
}
// Takes away islands too small to stand on and ponds too small to sail on. What is left of the water apart from the ocean are great lakes, let down to the sea.
function tidy(F, { crumbs = 9, lakes = 160 }) {
    const land = new Uint8Array(F.length), wash = () => { for (let i = 0; i < F.length; i++) land[i] = F[i] > 0 ? 1 : 0; }; wash();
    const water = land.map(v => 1 - v), a = parts(water, W); for (let i = 0; i < F.length; i++) if (!land[i] && a.size[a.id[i]] < lakes) F[i] = .09; wash();
    const b = parts(land, W); for (let i = 0; i < F.length; i++) if (land[i] && b.size[b.id[i]] < crumbs) F[i] = -.09; wash(); return land;
}

// ---- Rivers cut the land. Every spot sends its water to the lowest neighbour; the more water passes, the flatter the river, and between push and wear a steady shape is found:
// that is what gives ridges, valleys and plains their real look. `lift`: how hard the ground is pushed up. `rain`: how much falls. `h`: the heights from a coarser round, or zeros;
// they come out finer, together with who drains where.
export function carve(w, land, lift, rain, h, rounds) {
    const { h: rows, flat } = globe(w), size = land.length, M = w - 1, big = W / w, to = new Int32Array(size).fill(-1), flow = new Float32Array(size), order = new Int32Array(size), first = new Int32Array(size + 1), donors = new Int32Array(size); let n = 0;
    {                                          // to begin with every spot finds a way down to the coast through the lowest ground there is
        const cost = new Float32Array(size).fill(1e9), rings = [[]]; for (let i = 0; i < size; i++) if (!land[i]) cost[i] = 0;
        for (let i = 0; i < size; i++) if (!land[i]) { const x = i & M, r = i - x; if (land[r + (x + 1 & M)] || land[r + (x - 1 & M)] || land[i - w] || land[i + w]) rings[0].push(i); }
        for (let k = 0; k < rings.length; k++) {
            const q = rings[k]; if (!q) continue; rings[k] = null;
            for (let e = 0; e < q.length; e++) { const c = q[e], g = cost[c]; if (floor(g / 5) !== k) continue; const x = c & M, r = c - x, y = r / w, f = max(flat[y], .05); for (let j = -1; j <= 1; j++) { if (y + j < 0 || y + j >= rows) continue; for (let i = -1; i <= 1; i++) { const o = r + j * w + (x + i & M); if (!land[o]) continue; const v = fround(max(g, h[o]) + sqrt(i * i * f * f + j * j) * (2 + 7 * speck(o, 5))); if (v < cost[o]) { cost[o] = v; to[o] = c; const s = floor(v / 5); if (s === k) q.push(o); else (rings[s] ||= []).push(o); } } } }
        }
    }
    const last = () => {                       // from the mouths up to the springs
        first.fill(0); for (let i = 0; i < size; i++) if (land[i]) first[to[i] + 1]++; for (let i = 0; i < size; i++) first[i + 1] += first[i]; const put = first.slice(0, size); for (let i = 0; i < size; i++) if (land[i]) donors[put[to[i]]++] = i;
        n = 0; for (let i = 0; i < size; i++) if (!land[i]) for (let k = first[i]; k < first[i + 1]; k++) order[n++] = donors[k]; for (let e = 0; e < n; e++) { const c = order[e]; for (let k = first[c]; k < first[c + 1]; k++) order[n++] = donors[k]; }
    };
    const pour = () => { for (let i = 0; i < size; i++) flow[i] = land[i] ? flat[(i - (i & M)) / w] * (rain ? rain[i] : 1) * big * big : 0; for (let e = n - 1; e >= 0; e--) { const c = order[e]; flow[to[c]] += flow[c]; } };
    for (let round = 0; round < rounds; round++) {
        last(); pour();
        for (let e = 0; e < n; e++) { const c = order[e], d = to[c], x = c & M, y = (c - x) / w, i = x === (d & M) ? 0 : 1, j = (d - (d & M)) / w === y ? 0 : 1, f = max(flat[y], .05), run = sqrt(i * f * f + j) * big, wear = sqrt(flow[c]) * (.7 + .6 * speck(c, 9)) + .15; h[c] = max(0, h[d]) + run * min(900, lift[c] / wear); }
        for (let y = 0; y < rows; y++) {
            const f = 1 / max(flat[y], .05), g = 1 / sqrt(1 + 1 / (f * f)), r = y * w, u = y ? r - w : r, d = y < rows - 1 ? r + w : r;
            for (let x = 0; x < w; x++) {
                const c = r + x; if (!land[c]) continue; const l = x - 1 & M, q = x + 1 & M, z = h[c]; let best = -1, s = 0, v = (z - h[r + l]) * f; if (v > s) { s = v; best = r + l; } v = (z - h[r + q]) * f; if (v > s) { s = v; best = r + q; }
                v = z - h[u + x]; if (v > s) { s = v; best = u + x; } v = z - h[d + x]; if (v > s) { s = v; best = d + x; } v = (z - h[u + l]) * g; if (v > s) { s = v; best = u + l; } v = (z - h[u + q]) * g; if (v > s) { s = v; best = u + q; } v = (z - h[d + l]) * g; if (v > s) { s = v; best = d + l; } v = (z - h[d + q]) * g; if (v > s) { s = v; best = d + q; }
                if (best >= 0) to[c] = best;
            }
        }
    }
    last(); pour(); return { to, flow, order, n, first, donors };
}

// ---- Weather: how warm it is in January and in July, and how much rain falls. Winds blow from the east in the tropics and near the poles and from the west between.
function weather(share, high, far, seed, damp) {
    const w = 512, { up, flat } = globe(w), n = w * w / 2, M = w - 1, rain = new Float32Array(n), air = noiseOf(seed + 31);
    for (const east of [true, false]) {
        const vapour = new Float32Array(n).fill(.7), falls = new Float32Array(n), step = east ? -1 : 1;
        for (let turn = 0; turn < 4; turn++) {
            for (let y = 0; y < w / 2; y++) {
                const s = up[y], a = abs(s), from = clamp(y + (east === s > 0 ? -1 : 1), 0, w / 2 - 1), warm = 1 - .72 * a * a, slant = .3 * min(1, a * 6), r = y * w, q = from * w;
                // Air rises by the equator and in the storm belts, and sinks, dry, in between.
                const rise = .30 + 1.15 * ramp(.27, .03, a) + .85 * ramp(.54, .74, a) - .17 * ramp(.24, .36, a) * ramp(.62, .5, a); let x = east ? w - 1 : 0, was = high[r + (x - step & M)];
                for (let k = 0; k < w; k++, x += step) {
                    const i = r + x, b = x - step & M, v = vapour[r + b] * (1 - slant) + vapour[q + b] * slant, l = share[i], climb = max(0, high[i] - was); was = was * .55 + high[i] * .45; const sea = v + (warm - v) * .13, part = min(.5, .030 * rise + climb * .0004 + .004), wet = v * part;
                    falls[i] = wet * 34 * l + (1 - l) * rise * warm; vapour[i] = sea * (1 - l) + (v - wet * .58) * l;
                }
            }
            soften(vapour, w, 5, 1);
        }
        for (let y = 0, i = 0; y < w / 2; y++) { const a = abs(up[y]), k = max(ramp(.6, .4, a), ramp(.86, .97, a)), t = east ? k : 1 - k; for (let x = 0; x < w; x++, i++) rain[i] += falls[i] * t; }
    }
    soften(rain, w, 5, 2); const jan = new Float32Array(n), jul = new Float32Array(n), moist = new Float32Array(n);
    each(w, (x, y, z, i) => {
        const a = abs(y), t = 29 - 40 * a * a * (.4 + .6 * a), deep = far[i] / (far[i] + 26), swing = 2.5 + 21 * a * a * (.42 + .95 * deep) * (share[i] > .1 ? 1 : .6), k = y > 0 ? -1 : 1, wave = air(x * 3, y * 3, z * 3) * 1.6; jan[i] = t + swing * k + wave; jul[i] = t - swing * k + wave;
        const thirst = .22 + max(0, t + 4) * .026; moist[i] = rain[i] * damp / thirst * (1 + .30 * air(x * 4 + 5, y * 4, z * 4) + .18 * air(x * 11 + 5, y * 11, z * 11));
    });
    return { jan, jul, moist };
}

// ---- All of it, one after the other. `rest` lets the page breathe between the steps.
export async function makeLand(plan, seed, rest) {
    await rest(.02, 'Moving the plates'); const crust = plates(seed + 100, plan.plates || 15); await rest(.05, 'Drawing the coasts'); const F = outline(plan, seed + 200, crust), land = tidy(F, plan); plan.dig?.(F, land);
    await rest(.14, 'Raising the mountains'); const sea = land.map(v => 1 - v), inland = away(sea, W), offshore = away(land, W), N = land.length, fine = a => twice(twice(a, 512), 1024), push = fine(crust.push), rift = fine(crust.rift), hill = noiseOf(seed + 21), old = noiseOf(seed + 22), lift = new Float32Array(N), basin = new Float32Array(N);
    each(W, (x, y, z, i) => {
        const b = hill(x * 3.1 + 4, y * 3.1, z * 3.1); basin[i] = b; if (!land[i]) return; const m = old(x * 6.3, y * 6.3, z * 6.3) + .5 * old(x * 13, y * 13, z * 13 + 3), belt = ramp(.02, .32, hill(x * 2.2, y * 2.2 + 8, z * 2.2)), rough = 1 + .8 * hill(x * 34, y * 34, z * 34), near = ramp(0, 5, inland[i]);
        lift[i] = (22 + 90 * ramp(-.1, .75, m) + 420 * belt * ramp(.3, .02, abs(m)) + 1900 * ramp(.12, .75, push[i] * (1 + .6 * m)) + 200 * ramp(.15, .5, rift[i])) * rough * (.35 + .65 * near);
    });
    // First the great watersheds on a coarse map, then the weather they make, then the valleys, twice as fine each time.
    await rest(.2, 'Raising the mountains'); const small = (a, w = W) => half(a, w), l1 = small(land), l2 = small(l1, 1024), p1 = small(lift), p2 = small(p1, 1024), on = a => Uint8Array.from(a, v => v >= .5 ? 1 : 0); let h = new Float32Array(l2.length); carve(512, on(l2), p2, null, h, 22);
    await rest(.28, 'Letting it rain'); const sky = weather(l2, h, small(small(inland), 1024), seed + 300, plan.damp ?? 1), drops = sky.moist.map(v => clamp(v, .08, 2.2)), d1 = twice(drops, 512); await rest(.32, 'Cutting the valleys'); h = twice(h, 512); { const o = on(l1); for (let i = 0; i < o.length; i++) if (!o[i]) h[i] = 0; carve(1024, o, p1, d1, h, 6); }
    await rest(.38, 'Cutting the valleys'); h = twice(h, 1024); for (let i = 0; i < N; i++) if (!land[i]) h[i] = 0; const run = carve(W, land, lift, twice(d1, 1024), h, 4); for (const k in sky) sky[k] = fine(sky[k]);
    // Under the sea: a shelf round the land, then a slope down to the deep, with ridges where the crust parts and trenches where it goes under.
    await rest(.46, 'Filling the seas'); each(W, (x, y, z, i) => {
        if (land[i]) { const t = h[i]; if (t > 4000) h[i] = 4000 + (t - 4000) / (1 + (t - 4000) / 4200); h[i] = max(2, h[i]); return; }
        const d = offshore[i], b = basin[i], shelf = 5 + 13 * ramp(-.35, .5, b) * (1 - .8 * ramp(.1, .5, push[i])), n = hill(x * 9, y * 9, z * 9) + .5 * hill(x * 23, y * 23, z * 23), s = d / shelf; h[i] = s < 1 ? -6 - 150 * s * s * (1 + .4 * n) : -156 - 3900 * ramp(1, 1 + 12 / shelf, s) - 700 * ramp(12, 60, d) + n * 420 * ramp(1, 1 + 14 / shelf, s) + 1700 * ramp(.05, .5, rift[i]) * ramp(1.5, 1 + 14 / shelf, s) - 3000 * ramp(.22, .6, push[i]) * ramp(3, 12, d);
    });
    return { F, land, h, inland, offshore, push, rift, basin, lift, ...sky, ...run };
}
