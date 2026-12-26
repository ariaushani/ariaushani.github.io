// The planet as numbers: directions, distances, the grid laid over it, and the way it is drawn.
//
// A place is a direction from the middle of the planet: a unit vector [x, y, z]. North is +y, longitude 0 is +x, 90° east is -z.
// Lengths are in tiles. The planet is R tiles from middle to surface, so on Earth one tile is about 25 km.
export const R = 256, KM = 6371 / R, TAU = Math.PI * 2;
const { sin, cos, sqrt, abs, min, max, atan2, asin, tan, floor, PI } = Math, RAD = PI / 180;

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = a => { const l = sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export const place = (lat, lon) => { const c = cos(lat * RAD); return [c * cos(lon * RAD), sin(lat * RAD), -c * sin(lon * RAD)]; };
export const latOf = p => asin(clamp(p[1], -1, 1)) / RAD, lonOf = p => atan2(-p[2], p[0]) / RAD;
// Where a place lies on a flat picture of the world, both from 0 to 1; the top left is the north pole at 180° west.
export const mapU = p => lonOf(p) / 360 + .5, mapV = p => .5 - latOf(p) / 180;

// Things of the game carry their place as x, y, z. How far apart two of them are, over the ground, in tiles.
export const far = (a, b) => { const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z, c = sqrt(dx * dx + dy * dy + dz * dz) / 2; return 2 * R * asin(c > 1 ? 1 : c); };
// The same without the arc, for "is it nearer than r?": compare with chord(r).
export const gap2 = (a, b) => { const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z; return dx * dx + dy * dy + dz * dz; };
export const chord = r => { const c = 2 * sin(min(r / R, PI) / 2); return c * c; };
export const arc = (a, b) => far({ x: a[0], y: a[1], z: a[2] }, { x: b[0], y: b[1], z: b[2] });

// The way along the ground from one place towards another: a unit vector lying on the surface at `a`. Null when they are the same or opposite.
export function toward(a, b) {
    const d = dot(a, b), v = [b[0] - a[0] * d, b[1] - a[1] * d, b[2] - a[2] * d], l = sqrt(dot(v, v));
    return l < 1e-9 ? null : [v[0] / l, v[1] / l, v[2] / l];
}
// `len` tiles from `a` along `way` (a unit vector on the surface there).
export const walk = (a, way, len) => { const t = len / R, c = cos(t), s = sin(t); return unit([a[0] * c + way[0] * s, a[1] * c + way[1] * s, a[2] * c + way[2] * s]); };
export const north = p => { const v = [-p[0] * p[1], 1 - p[1] * p[1], -p[2] * p[1]], l = sqrt(dot(v, v)); return l < 1e-6 ? [1, 0, 0] : [v[0] / l, v[1] / l, v[2] / l]; };
export const east = p => cross(north(p), p);
// A compass bearing (radians, clockwise from north) as a way along the ground, and back.
export const heading = (p, a) => { const n = north(p), e = east(p), c = cos(a), s = sin(a); return [n[0] * c + e[0] * s, n[1] * c + e[1] * s, n[2] * c + e[2] * s]; };
export const bearing = (p, way) => atan2(dot(way, east(p)), dot(way, north(p)));
// Turn a way round the upright at `p`, clockwise seen from above.
export const turn = (p, way, a) => { const c = cos(a), s = sin(a), r = cross(way, p); return [way[0] * c + r[0] * s, way[1] * c + r[1] * s, way[2] * c + r[2] * s]; };
// Part of the way between two places, along the shortest path.
export function between(a, b, t) {
    const d = clamp(dot(a, b), -1, 1), w = Math.acos(d); if (w < 1e-6) return b;
    const s = sin(w), p = sin((1 - t) * w) / s, q = sin(t * w) / s; return unit([a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q]);
}

// ---- The grid: six faces of a cube blown up to a ball, each n by n cells. Cell = face * n * n + j * n + i.
// For each face: its middle, the way i grows and the way j grows.
export const FACES = [[[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[-1, 0, 0], [0, 0, 1], [0, -1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0], [0, -1, 0]], [[0, 0, -1], [-1, 0, 0], [0, -1, 0]]];
// The direction at (u, v) of a face, both from -1 to 1. The tangent keeps cells nearly the same size.
export function facePoint(f, u, v) {
    const [m, a, b] = FACES[f], s = tan(u * PI / 4), t = tan(v * PI / 4), k = 1 / sqrt(1 + s * s + t * t);
    return [(m[0] + a[0] * s + b[0] * t) * k, (m[1] + a[1] * s + b[1] * t) * k, (m[2] + a[2] * s + b[2] * t) * k];
}
export const faceOf = (x, y, z) => { const X = abs(x), Y = abs(y), Z = abs(z); return X >= Y && X >= Z ? x > 0 ? 0 : 1 : Y >= Z ? y > 0 ? 2 : 3 : z > 0 ? 4 : 5; };
export function cellAt(n, x, y, z) {
    const f = faceOf(x, y, z), [m, a, b] = FACES[f], w = m[0] * x + m[1] * y + m[2] * z;
    const u = Math.atan((a[0] * x + a[1] * y + a[2] * z) / w) * 4 / PI, v = Math.atan((b[0] * x + b[1] * y + b[2] * z) / w) * 4 / PI;
    return f * n * n + clamp(floor((v + 1) / 2 * n), 0, n - 1) * n + clamp(floor((u + 1) / 2 * n), 0, n - 1);
}
export const cellPoint = (n, c) => { const f = floor(c / (n * n)), r = c - f * n * n, j = floor(r / n), i = r - j * n; return facePoint(f, (i + .5) / n * 2 - 1, (j + .5) / n * 2 - 1); };
// The up to eight cells round each cell, eight places a cell, -1 where a corner of the cube has only seven.
export function neighbours(n) {
    const all = new Int32Array(6 * n * n * 8).fill(-1);
    for (let c = 0; c < 6 * n * n; c++) {
        const f = floor(c / (n * n)), r = c - f * n * n, j = floor(r / n), i = r - j * n; let k = c * 8;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            if (!di && !dj) continue;
            const a = i + di, b = j + dj; let o;
            if (a >= 0 && b >= 0 && a < n && b < n) o = f * n * n + b * n + a;
            else { if ((a < 0 || a >= n) && (b < 0 || b >= n)) continue; const p = facePoint(f, (a + .5) / n * 2 - 1, (b + .5) / n * 2 - 1); o = cellAt(n, p[0], p[1], p[2]); }
            all[k++] = o;
        }
    }
    return all;
}

// ---- How it is drawn. From far off the planet is the ball it is. Close to the ground it would look like a toy, since a tank is as long as a county, so
// it is unrolled a little round the spot we look at: `k` is how much of the curve is left, 1 from space and small by the ground. Lengths and ways as seen from
// that spot stay true. Everything is drawn from the spot itself: (0, 0, 0) is sea level under the middle of the screen, and the axes are the planet's own.
export function createBend() {
    const bend = {
        f: [1, 0, 0], k: 1,
        set(f, k) { bend.f = f; bend.k = k; },
        // Where a place, `alt` tiles above the sea, is drawn. `out` gets x, y, z; the return value is the upright there.
        point(p, alt = 0, out = {}) {
            const { f, k } = bend, c = dot(p, f), s = [p[0] - f[0] * c, p[1] - f[1] * c, p[2] - f[2] * c], l = sqrt(dot(s, s)), a = atan2(l, c) * k, q = l > 1e-9 ? sin(a) / l : k, w = cos(a), r = R / k + alt;
            const up = [f[0] * w + s[0] * q, f[1] * w + s[1] * q, f[2] * w + s[2] * q];
            out.x = up[0] * r - f[0] * R / k; out.y = up[1] * r - f[1] * R / k; out.z = up[2] * r - f[2] * R / k; return up;
        },
        // The place under a drawn point, and its height above the sea.
        back(x, y, z) {
            const { f, k } = bend, q = R / k, v = [x + f[0] * q, y + f[1] * q, z + f[2] * q], r = sqrt(dot(v, v)), c = clamp(dot(v, f) / r, -1, 1), a = Math.acos(c) / k;
            const s = [v[0] / r - f[0] * c, v[1] / r - f[1] * c, v[2] / r - f[2] * c], l = sqrt(dot(s, s)); if (l < 1e-9) return { p: [...f], alt: r - q };
            const w = sin(a) / l; return { p: unit([f[0] * cos(a) + s[0] * w, f[1] * cos(a) + s[1] * w, f[2] * cos(a) + s[2] * w]), alt: r - q };
        }
    };
    return bend;
}
// The same for shaders. `bendAt(p, alt, up)` is point(); `bendWay(p, way, up)` turns a way along the ground at p into the drawn one. Uniforms: uFocus, uCurve.
export const BEND_GLSL = /* glsl */`
uniform vec3 uFocus; uniform float uCurve;
const float PLANET = ${R}.0;
vec3 bendAt(vec3 p, float alt, out vec3 up) {
    float c = dot(p, uFocus); vec3 s = p - uFocus * c; float l = length(s), a = atan(l, c) * uCurve, q = l > 1e-6 ? sin(a) / l : uCurve;
    vec3 side = s * q; float drop = sin(a * .5); drop = -2. * drop * drop;
    up = uFocus * (1. + drop) + side;
    return side * (PLANET / uCurve) + uFocus * (drop * PLANET / uCurve) + up * alt;
}
vec3 bendWay(vec3 p, vec3 way, vec3 up) {
    float c = dot(p, uFocus); vec3 s = p - uFocus * c; float l = length(s); if (l < 1e-4) return way;
    vec3 out1 = s / l, a = normalize(out1 * c - uFocus * l), b = cross(p, a), a2 = normalize(out1 * dot(up, uFocus) - uFocus * dot(up, out1));
    return a2 * dot(way, a) + b * dot(way, b);
}
`;
