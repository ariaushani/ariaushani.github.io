// The shape of the land, finer than the map: what lies between two pixels of the real heights. The same sums stand here twice, for the machine that plays and
// for the card that draws (GROUND_GLSL), so a tank stands exactly on the hill that is seen. No DOM and no three in here.
//
// Real heights are 10 km apart. Between them the shore is bent a little, and hills, ridges and valleys are grown where the land is known to be rough.
import { FACES, R, clamp, faceOf } from './globe.js';

const { floor, abs, min, max, sqrt, atan2, asin, atan, imul, PI, cos, sin } = Math;
export const FACE_TILES = R * PI / 4;                        // half the width of a face of the cube, in tiles

// ---- Noise with its slope. Whole numbers are hashed with 32-bit sums, which come out alike everywhere.
const GX = [1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0, 1, -1, 0, 0], GY = [1, 1, -1, -1, 0, 0, 0, 0, 1, -1, 1, -1, 1, 1, -1, -1], GZ = [0, 0, 0, 0, 1, 1, -1, -1, 1, 1, -1, -1, 0, 0, 1, -1];
const hash3 = (x, y, z) => { let h = imul(x, 0x8da6b343) ^ imul(y, 0xd8163841) ^ imul(z, 0xcb1ab31f); h = imul(h ^ h >>> 15, 0x2c1b3c6d); h = imul(h ^ h >>> 12, 0x297a2d39); return (h ^ h >>> 15) >>> 0; };
export const hash01 = (x, y, z) => (hash3(x, y, z) >>> 8) / 16777216;
let nv = 0, dx = 0, dy = 0, dz = 0;                            // the last noise and its slope
function noise(x, y, z) {
    const X = floor(x), Y = floor(y), Z = floor(z), a = x - X, b = y - Y, c = z - Z, a1 = a - 1, b1 = b - 1, c1 = c - 1;
    const u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10), w = c * c * c * (c * (c * 6 - 15) + 10);
    const du = 30 * a * a * (a * (a - 2) + 1), dv = 30 * b * b * (b * (b - 2) + 1), dw = 30 * c * c * (c * (c - 2) + 1);
    const h0 = hash3(X, Y, Z) & 15, h1 = hash3(X + 1, Y, Z) & 15, h2 = hash3(X, Y + 1, Z) & 15, h3 = hash3(X + 1, Y + 1, Z) & 15, h4 = hash3(X, Y, Z + 1) & 15, h5 = hash3(X + 1, Y, Z + 1) & 15, h6 = hash3(X, Y + 1, Z + 1) & 15, h7 = hash3(X + 1, Y + 1, Z + 1) & 15;
    const n0 = GX[h0] * a + GY[h0] * b + GZ[h0] * c, n1 = GX[h1] * a1 + GY[h1] * b + GZ[h1] * c, n2 = GX[h2] * a + GY[h2] * b1 + GZ[h2] * c, n3 = GX[h3] * a1 + GY[h3] * b1 + GZ[h3] * c;
    const n4 = GX[h4] * a + GY[h4] * b + GZ[h4] * c1, n5 = GX[h5] * a1 + GY[h5] * b + GZ[h5] * c1, n6 = GX[h6] * a + GY[h6] * b1 + GZ[h6] * c1, n7 = GX[h7] * a1 + GY[h7] * b1 + GZ[h7] * c1;
    const k1 = n1 - n0, k2 = n2 - n0, k3 = n4 - n0, k4 = n0 - n1 - n2 + n3, k5 = n0 - n2 - n4 + n6, k6 = n0 - n1 - n4 + n5, k7 = n1 + n2 + n4 + n7 - n0 - n3 - n5 - n6, uv = u * v, vw = v * w, wu = w * u, uvw = uv * w;
    nv = n0 + u * k1 + v * k2 + w * k3 + uv * k4 + vw * k5 + wu * k6 + uvw * k7;
    const w1 = u - uv - wu + uvw, w2 = v - uv - vw + uvw, w4 = w - vw - wu + uvw, w3 = uv - uvw, w5 = wu - uvw, w6 = vw - uvw, w0 = 1 - w1 - w2 - w3 - w4 - w5 - w6 - uvw;
    dx = w0 * GX[h0] + w1 * GX[h1] + w2 * GX[h2] + w3 * GX[h3] + w4 * GX[h4] + w5 * GX[h5] + w6 * GX[h6] + uvw * GX[h7] + du * (k1 + v * k4 + w * k6 + vw * k7);
    dy = w0 * GY[h0] + w1 * GY[h1] + w2 * GY[h2] + w3 * GY[h3] + w4 * GY[h4] + w5 * GY[h5] + w6 * GY[h6] + uvw * GY[h7] + dv * (k2 + u * k4 + w * k5 + wu * k7);
    dz = w0 * GZ[h0] + w1 * GZ[h1] + w2 * GZ[h2] + w3 * GZ[h3] + w4 * GZ[h4] + w5 * GZ[h5] + w6 * GZ[h6] + uvw * GZ[h7] + dw * (k3 + v * k5 + u * k6 + uv * k7);
    return nv;
}
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---- A picture of the world read between its pixels, smoothly. `data` runs from the north pole at 180° west.
function reader({ data, w, h }, step = 1, at = 0) {
    return (u, v) => {
        const x = u * w - .5, y = clamp(v * h - .5, 1, h - 3), X = floor(x), Y = floor(y), a = x - X, b = y - Y;
        const a2 = a * a, a3 = a2 * a, b2 = b * b, b3 = b2 * b, p0 = (1 - a) ** 3 / 6, p1 = (3 * a3 - 6 * a2 + 4) / 6, p2 = (-3 * a3 + 3 * a2 + 3 * a + 1) / 6, p3 = a3 / 6, q0 = (1 - b) ** 3 / 6, q1 = (3 * b3 - 6 * b2 + 4) / 6, q2 = (-3 * b3 + 3 * b2 + 3 * b + 1) / 6, q3 = b3 / 6;
        const i0 = ((X - 1) % w + w) % w * step + at, i1 = (X % w + w) % w * step + at, i2 = ((X + 1) % w + w) % w * step + at, i3 = ((X + 2) % w + w) % w * step + at;
        const line = r => p0 * data[r + i0] + p1 * data[r + i1] + p2 * data[r + i2] + p3 * data[r + i3], r = (Y - 1) * w * step, l = w * step;
        return q0 * line(r) + q1 * line(r + l) + q2 * line(r + 2 * l) + q3 * line(r + 3 * l);
    };
}

// How rough ground of a certain unrest (metres) is drawn, in tiles: about as steep as life, not five times as steep like the great heights.
const BUMP = .00056, BUMP_MOST = .36, BUMP_LEAST = .006;
export const OCTAVES = 7, FIRST = 1.25;                        // the widest hills, in tiles; each next is half as wide

// ---- Fields. A country road runs round each block; inside it the land has been parted again and again.
const BLOCK = 1.6;
function fields(f, U, V) {                                     // U, V: tiles along the face
    // Blocks lie at an angle of their own in each district.
    const dX = floor(U / 9 + .5), dY = floor(V / 9 + .5); let best = 1e9, bx = 0, by = 0, second = 1e9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const x = dX + i, y = dY + j, ax = (x + hash01(x, y, f * 7 + 1) * .7 - .35) * 9 - U, ay = (y + hash01(x, y, f * 7 + 2) * .7 - .35) * 9 - V, d = ax * ax + ay * ay; if (d < best) { second = best; best = d; bx = x; by = y; } else if (d < second) second = d; }
    const turn = (hash01(bx, by, f * 7 + 3) - .5) * 1.5, c = cos(turn), s = sin(turn), lane = (sqrt(second) - sqrt(best)) * .5, x = U * c - V * s, y = U * s + V * c, X = floor(x / BLOCK), Y = floor(y / BLOCK);
    let x0 = X * BLOCK, y0 = Y * BLOCK, x1 = x0 + BLOCK, y1 = y0 + BLOCK, id = hash3(X * 131 + bx * 7, Y * 137 + by * 11, f); const road = min(x - x0, x1 - x, y - y0, y1 - y, lane);
    for (let k = 0; k < 4; k++) {
        const cut = .32 + .36 * (id >>> 8) / 16777216, wide = x1 - x0 > (y1 - y0) * (.75 + .5 * ((id & 255) / 255)); let side;
        if (k > 1 && (id >>> 4 & 7) < 3) break;
        if (wide) { const m = x0 + (x1 - x0) * cut; side = x > m ? 1 : 0; if (side) x0 = m; else x1 = m; } else { const m = y0 + (y1 - y0) * cut; side = y > m ? 1 : 0; if (side) y0 = m; else y1 = m; }
        id = hash3(id | 0, side, k);
    }
    const ex = min(x - x0, x1 - x), ey = min(y - y0, y1 - y);                                   // the nearest edge runs up or across
    return { edge: min(ex, ey, lane), road, id: (id >>> 8) / 16777216, a: ex < ey ? [s, c] : [c, -s] };
}
const crossed = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// look: { height, coast } and `cover` as { w, h, data: Uint8Array RGBA } (forest, farm, bare, relief).
export function createGround({ rise, height, coast, cover }) {
    const skip = height.w > 6000 ? 1 : 0;                  // finer heights need no widest hills of ours
    const coastOf = reader(coast), heightOf = reader(height), reliefOf = reader(cover, 4, 3), kinds = [0, 1, 2].map(i => reader(cover, 4, i)), per = rise(1000) / 1000, out = { alt: 0, shore: 0, relief: 0, metres: 0, u: 0, v: 0 };
    let u = 0, v = 0, bx = 0, by = 0, bz = 0;
    // Bends the place a little, so that no edge on the ground follows the pixels of a map.
    function bend(x, y, z) {
        noise(x * 1.15 + 3.1, y * 1.15, z * 1.15); let a = dx * .042, b = dy * .042, c = dz * .042;
        noise(x * 3.3, y * 3.3 + 5.7, z * 3.3); a += dx * .016; b += dy * .016; c += dz * .016;
        spot(x + a, y + b, z + c); bx = x + a; by = y + b; bz = z + c;
    }
    const spot = (X, Y, Z) => { const l = sqrt(X * X + Y * Y + Z * Z); u = atan2(-Z, X) / (2 * PI) + .5; v = .5 - asin(clamp(Y / l, -1, 1)) / PI; };
    // Coves and points too small for the map, along the shore only.
    function coves(x, y, z) {
        noise(x * 8.7 + 1.3, y * 8.7, z * 8.7); let a = dx * .0075, b = dy * .0075, c = dz * .0075; noise(x * 24.1, y * 24.1, z * 24.1 + 8.2); a += dx * .0024; b += dy * .0024; c += dz * .0024; spot(bx + a, by + b, bz + c);
    }
    // Hills, about -.5 to 1: smooth where the land is gentle, ridges with valleys running down between them where it is wild.
    function hills(x, y, z, wild) {
        let f = (1 + skip) / FIRST, amp = skip ? .36 : .5, sum = 0, soft = 0, ax = 0, ay = 0, az = 0, w = 1, k = skip ? .3 : .5;
        for (let i = skip; i < OCTAVES; i++) {
            const n = noise((x + ax) * f + i * 17.3, (y + ay) * f - i * 9.1, (z + az) * f + i * 4.7), r = 1 - abs(n) * 1.6, m = (n < 0 ? 1 : -1) * amp * .06 * r / f * wild;
            sum += amp * w * (r > 0 ? r * r * 1.7 - .72 : -.72); soft += k * n; w = clamp(r * 1.25 + .15, 0, 1) * (.35 + .65 * w);
            ax += dx * m; ay += dy * m; az += dz * m; f *= 2; amp *= .52; k *= .42;
        }
        return soft + (sum - soft) * wild;
    }
    function at(p) {
        const x = p[0] * R, y = p[1] * R, z = p[2] * R; bend(x, y, z);
        const m = heightOf(u, v); let c = (coastOf(u, v) - 127.5) / 127.5; if (c > -.98 && c < .98) { coves(x, y, z); c = (coastOf(u, v) - 127.5) / 127.5; } c = clamp(c, -1, 1); const rel = max(reliefOf(u, v), 0) * 4;
        out.shore = c; out.relief = rel; out.metres = m; out.u = u; out.v = v;
        if (c <= 0) { out.alt = 0; return out; }
        const base = max(m, 0) * per, big = clamp(rel * BUMP, BUMP_LEAST, BUMP_MOST);
        out.alt = max(base + big * hills(x, y, z, ss(45, 260, rel)) + .012, .012 + .1 * base) * ss(0, .9, c); return out;
    }
    // ---- Building sites, levelled. Each is flat out to `r` at the mean height of the ground it was cut from, and runs out into the slope by 1.5 r. They lie in boxes of
    // BIN tiles, so that a look at one place asks only the few near it. The sums stand once more in PADS_GLSL.
    const BIN = 4, pads = new Map(), boxes = new Map(), boxOf = (x, y, z) => (floor(x / BIN) + 128) * 65536 + (floor(y / BIN) + 128) * 256 + floor(z / BIN) + 128;
    let share = 0;                                             // how much of the last place belongs to a site
    function pressed(x, y, z, alt, shore) {
        share = 0; const near = pads.size ? boxes.get(boxOf(x, y, z)) : null; if (!near) return alt; let left = 1, sum = 0, h = 0;
        for (const o of near) { const a = x - o.X, b = y - o.Y, c = z - o.Z, d = sqrt(a * a + b * b + c * c) / o.r; if (d >= 1.5) continue; const w = 1 - ss(1, 1.5, d), k = w / (1.02 - w); left *= 1 - w; sum += k; h += k * o.h; }
        if (!sum) return alt; share = (1 - left) * ss(0, .15, shore); return alt + (h / sum - alt) * share;
    }
    const height1 = p => { const o = at(p); share = 0; return o.shore > 0 ? pressed(p[0] * R, p[1] * R, p[2] * R, o.alt, o.shore) : 0; };
    function dig(o) {                                          // a new site: the mean of the ground under it, where that is land
        const p = norm([o.x, o.y, o.z]), a = norm(crossed(abs(p[1]) < .9 ? [0, 1, 0] : [1, 0, 0], p)), b = crossed(p, a); let sum = 0, n = 0;
        for (let i = 0; i < 21; i++) { const d = i ? (i < 9 ? .5 : 1) * o.r / R : 0, t = i < 9 ? i * PI / 4 : i * PI / 6, c = cos(t) * d, e = sin(t) * d, q = at(norm([p[0] + a[0] * c + b[0] * e, p[1] + a[1] * c + b[1] * e, p[2] + a[2] * c + b[2] * e])); if (q.shore > 0) { sum += q.alt; n++; } }
        return { x: o.x, y: o.y, z: o.z, r: o.r, p, X: p[0] * R, Y: p[1] * R, Z: p[2] * R, h: max(n ? sum / n : 0, .02) };
    }
    return {
        pads,
        // Takes the whole list of sites, [{ x, y, z, r }], and gives back those that are new or gone.
        level(list) {
            const keep = new Set(), changed = [];
            for (const o of list) { const id = `${o.x} ${o.y} ${o.z} ${o.r}`; keep.add(id); if (!pads.has(id)) { const pad = dig(o); pads.set(id, pad); changed.push(pad); } }
            if (pads.size > keep.size) for (const [id, pad] of pads) if (!keep.has(id)) { pads.delete(id); changed.push(pad); }
            if (changed.length) {
                boxes.clear(); for (const o of pads.values()) { const w = o.r * 1.5, lo = [o.X - w, o.Y - w, o.Z - w].map(v => floor(v / BIN)), hi = [o.X + w, o.Y + w, o.Z + w].map(v => floor(v / BIN)); for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) { const id = boxOf(i * BIN, j * BIN, k * BIN), l = boxes.get(id); if (l) l.push(o); else boxes.set(id, [o]); } }
            }
            return changed;
        },
        // 0 on wild ground to 1 on a levelled site.
        site(p) { height1(p); return share; },
        at, height: height1, dry: p => at(p).shore > 0,
        // Tiles up for a tile along, across the steepest way.
        slope(p) {
            const q = .02 / R, h = height1(p), a = norm(crossed(abs(p[1]) < .9 ? [0, 1, 0] : [1, 0, 0], p)), b = crossed(p, a), off = w => height1(norm([p[0] + w[0] * q, p[1] + w[1] * q, p[2] + w[2] * q])) - h;
            return Math.hypot(off(a), off(b)) / .02;
        },
        // Shares of what covers the ground, 0 to 1.
        cover(p) { at(p); const [a, b, c] = kinds.map(k => clamp(k(u, v) / 255, 0, 1)); return { forest: a, farm: b, bare: c }; },
        // Where trees stand, 0 to 1: the same sum that paints the dark woodland on the ground, without the rock and the snow.
        woods(p) {
            const x = p[0] * R, y = p[1] * R, z = p[2] * R; if (pads.size && boxes.has(boxOf(x, y, z))) { height1(p); if (share > .5) return 0; } bend(x, y, z); const forest = clamp(kinds[0](u, v) / 255, 0, 1); if (forest < .02) return 0;
            const farm = clamp(kinds[1](u, v) / 255, 0, 1) * (1 - ss(60, 320, max(reliefOf(u, v), 0) * 4) * .7), mid = noise(x * 1.7 + 9, y * 1.7 + 9, z * 1.7 + 9);
            return ss(-.18, .16, forest - .42 + mid * .55 + noise(x * 6.1, y * 6.1, z * 6.1) * .30) * (1 - farm * .6);
        },
        field(p) {
            const f = faceOf(...p), [m, a, b] = FACES[f], w = m[0] * p[0] + m[1] * p[1] + m[2] * p[2], s = (a[0] * p[0] + a[1] * p[1] + a[2] * p[2]) / w, t = (b[0] * p[0] + b[1] * p[1] + b[2] * p[2]) / w;
            const o = fields(f, atan(s) * R, atan(t) * R), S = o.a[0] * (1 + s * s), T = o.a[1] * (1 + t * t), way = [0, 1, 2].map(i => a[i] * S + b[i] * T), d = way[0] * p[0] + way[1] * p[1] + way[2] * p[2];
            return { edge: o.edge, road: o.road, id: o.id, way: norm([way[0] - p[0] * d, way[1] - p[1] * d, way[2] - p[2] * d]) };
        }
    };
}

const f1 = x => { const s = String(x); return /[.e]/.test(s) ? s : s + '.'; };
export const GROUND_GLSL = /* glsl */`
#ifndef SKIP
#define SKIP 0
#endif
uint hash3(ivec3 i) { uint h = uint(i.x) * 0x8da6b343u ^ uint(i.y) * 0xd8163841u ^ uint(i.z) * 0xcb1ab31fu; h = (h ^ h >> 15) * 0x2c1b3c6du; h = (h ^ h >> 12) * 0x297a2d39u; return h ^ h >> 15; }
float hash01(ivec3 i) { return float(hash3(i) >> 8) / 16777216.; }
vec3 lean(uint h) { h &= 15u; float a = (h & 1u) == 0u ? 1. : -1., b = (h & 2u) == 0u ? 1. : -1.; return h < 4u ? vec3(a, b, 0) : h < 8u ? vec3(a, 0, b) : h < 12u ? vec3(0, a, b) : h == 12u ? vec3(1, 1, 0) : h == 13u ? vec3(-1, 1, 0) : h == 14u ? vec3(0, -1, 1) : vec3(0, -1, -1); }
// Noise and its slope: x the value, yzw the slope.
vec4 noised(vec3 x) {
    vec3 F = floor(x), f = x - F, u = f * f * f * (f * (f * 6. - 15.) + 10.), d = 30. * f * f * (f * (f - 2.) + 1.); ivec3 i = ivec3(F);
    vec3 g0 = lean(hash3(i)), g1 = lean(hash3(i + ivec3(1, 0, 0))), g2 = lean(hash3(i + ivec3(0, 1, 0))), g3 = lean(hash3(i + ivec3(1, 1, 0)));
    vec3 g4 = lean(hash3(i + ivec3(0, 0, 1))), g5 = lean(hash3(i + ivec3(1, 0, 1))), g6 = lean(hash3(i + ivec3(0, 1, 1))), g7 = lean(hash3(i + ivec3(1, 1, 1)));
    float n0 = dot(g0, f), n1 = dot(g1, f - vec3(1, 0, 0)), n2 = dot(g2, f - vec3(0, 1, 0)), n3 = dot(g3, f - vec3(1, 1, 0)), n4 = dot(g4, f - vec3(0, 0, 1)), n5 = dot(g5, f - vec3(1, 0, 1)), n6 = dot(g6, f - vec3(0, 1, 1)), n7 = dot(g7, f - vec3(1));
    float k1 = n1 - n0, k2 = n2 - n0, k3 = n4 - n0, k4 = n0 - n1 - n2 + n3, k5 = n0 - n2 - n4 + n6, k6 = n0 - n1 - n4 + n5, k7 = n1 + n2 + n4 + n7 - n0 - n3 - n5 - n6;
    vec3 g = g0 + u.x * (g1 - g0) + u.y * (g2 - g0) + u.z * (g4 - g0) + u.x * u.y * (g0 - g1 - g2 + g3) + u.y * u.z * (g0 - g2 - g4 + g6) + u.z * u.x * (g0 - g1 - g4 + g5) + u.x * u.y * u.z * (g1 + g2 + g4 + g7 - g0 - g3 - g5 - g6);
    return vec4(n0 + u.x * k1 + u.y * k2 + u.z * k3 + u.x * u.y * k4 + u.y * u.z * k5 + u.z * u.x * k6 + u.x * u.y * u.z * k7,
        g + d * vec3(k1 + u.y * k4 + u.z * k6 + u.y * u.z * k7, k2 + u.x * k4 + u.z * k5 + u.x * u.z * k7, k3 + u.y * k5 + u.x * k6 + u.x * u.y * k7));
}
// The place in tiles, bent by the same two noises; and a place as a spot on the maps.
vec3 coves(vec3 P) { return noised(P * 8.7 + vec3(1.3, 0, 0)).yzw * .0075 + noised(P * 24.1 + vec3(0, 0, 8.2)).yzw * .0024; }
vec3 bent(vec3 P) { return normalize(P + noised(P * 1.15 + vec3(3.1, 0, 0)).yzw * .042 + noised(P * 3.3 + vec3(0, 5.7, 0)).yzw * .016); }
vec2 mapOf(vec3 q) { return vec2(atan(-q.z, q.x) * .15915494 + .5, .5 - asin(clamp(q.y, -1., 1.)) * .31830989); }
// A smooth look at a map: four soft reads that make one of sixteen pixels.
vec4 smoothRead(sampler2D t, vec2 m, float lod) {
    vec2 s = vec2(textureSize(t, int(lod))), x = m * s - .5, i = floor(x), f = x - i, f2 = f * f, f3 = f2 * f;
    vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (3. * f3 - 6. * f2 + 4.) / 6., w2 = (-3. * f3 + 3. * f2 + 3. * f + 1.) / 6., w3 = f3 / 6., g0 = w0 + w1, g1 = w2 + w3, a = (i - .5 + w1 / g0) / s, b = (i + 1.5 + w3 / g1) / s;
    return g0.y * (g0.x * textureLod(t, a, lod) + g1.x * textureLod(t, vec2(b.x, a.y), lod)) + g1.y * (g0.x * textureLod(t, vec2(a.x, b.y), lod) + g1.x * textureLod(t, b, lod));
}
// \`fine\`: the smallest thing worth drawing here, in tiles.
float hills(vec3 P, float wild, float fine) {
    float f = float(1 + SKIP) * ${f1(1 / FIRST)}, amp = SKIP == 1 ? .36 : .5, sum = 0., soft = 0., w = 1., k = SKIP == 1 ? .3 : .5; vec3 a = vec3(0);
    for (int i = SKIP; i < ${OCTAVES}; i++) {
        float keep = 1. - smoothstep(.25, .6, fine * f); if (keep <= 0.) break; float j = float(i);
        vec4 n = noised((P + a) * f + vec3(17.3, -9.1, 4.7) * j); float r = 1. - abs(n.x) * 1.6, m = (n.x < 0. ? 1. : -1.) * amp * .06 * r / f * wild;
        sum += keep * amp * w * (r > 0. ? r * r * 1.7 - .72 : -.72); soft += keep * k * n.x; w = clamp(r * 1.25 + .15, 0., 1.) * (.35 + .65 * w);
        a += n.yzw * m; f *= 2.; amp *= .52; k *= .42;
    }
    return mix(soft, sum, wild);
}
// The height over the sea in tiles, from the real metres, how far on land it is (0 the shore, 1 well inland) and how restless the land is (metres).
float landAlt(vec3 P, float metres, float shore, float relief, float per, float fine) {
    if (shore <= 0.) return 0.;
    float base = max(metres, 0.) * per, big = clamp(relief * ${BUMP}, ${BUMP_LEAST}, ${f1(BUMP_MOST)});
    return max(base + big * hills(P, smoothstep(45., 260., relief), fine) + .012, .012 + .1 * base) * smoothstep(0., .9, shore);
}
// Fields: the same pattern as fields() in ground.js. x: to the nearest edge, y: to the nearest road, z: a number of its own, w: across the rows. \`inside\`: where in the field.
vec4 fieldsAt(int f, vec2 U, out vec2 inside, out vec2 span) {
    ivec2 D = ivec2(floor(U / 9. + .5)), B = D; float best = 1e9, second = 1e9;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { ivec2 c = D + ivec2(i, j); vec2 a = (vec2(c) + vec2(hash01(ivec3(c, f * 7 + 1)), hash01(ivec3(c, f * 7 + 2))) * .7 - .35) * 9. - U; float d = dot(a, a); if (d < best) { second = best; best = d; B = c; } else if (d < second) second = d; }
    float t = (hash01(ivec3(B, f * 7 + 3)) - .5) * 1.5, c = cos(t), s = sin(t), lane = (sqrt(second) - sqrt(best)) * .5; vec2 x = vec2(U.x * c - U.y * s, U.x * s + U.y * c), C = floor(x / ${f1(BLOCK)}), lo = C * ${f1(BLOCK)}, hi = lo + ${f1(BLOCK)};
    uint id = hash3(ivec3(ivec2(C) * ivec2(131, 137) + B * ivec2(7, 11), f)); vec2 e = min(x - lo, hi - x); float road = min(min(e.x, e.y), lane);
    for (int k = 0; k < 4; k++) {
        float cut = .32 + .36 * float(id >> 8) / 16777216.; bool wide = hi.x - lo.x > (hi.y - lo.y) * (.75 + .5 * (float(id & 255u) / 255.)); int side; if (k > 1 && ((id >> 4) & 7u) < 3u) break;
        if (wide) { float m = lo.x + (hi.x - lo.x) * cut; side = x.x > m ? 1 : 0; if (side == 1) lo.x = m; else hi.x = m; } else { float m = lo.y + (hi.y - lo.y) * cut; side = x.y > m ? 1 : 0; if (side == 1) lo.y = m; else hi.y = m; }
        id = hash3(ivec3(int(id), side, k));
    }
    e = min(x - lo, hi - x); span = hi - lo; inside = x - lo; return vec4(min(min(e.x, e.y), lane), road, float(id >> 8) / 16777216., span.x > span.y ? x.y : x.x);
}
`;
// Building sites near the square being painted: how much of a place is levelled, and to what height.
export const PADS = 24, PADS_GLSL = /* glsl */`
uniform vec4 uPads[${PADS}]; uniform float uPadH[${PADS}]; uniform int uPadN;
vec2 pads(vec3 P, float shore) {
    float left = 1., sum = 0., h = 0.; for (int i = 0; i < uPadN; i++) { float w = 1. - smoothstep(1., 1.5, distance(P, uPads[i].xyz) / uPads[i].w), k = w / (1.02 - w); left *= 1. - w; sum += k; h += k * uPadH[i]; }
    return sum > 0. ? vec2((1. - left) * smoothstep(0., .15, shore), h / sum) : vec2(0);
}
`;
