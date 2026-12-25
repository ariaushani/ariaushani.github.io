// Small maths shared by every part of the game. Nothing here touches the page.
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const hypot = (x, z) => Math.sqrt(x * x + z * z);
export const dist = (a, b) => hypot(a.x - b.x, a.z - b.z);

// Angles: 0 looks along +z, a quarter turn looks along +x.
export const angle = (dx, dz) => Math.atan2(dx, dz);
export const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export const turn = (from, to, most) => { const d = wrap(to - from); return wrap(from + clamp(d, -most, most)); };
export const lerpAngle = (a, b, t) => a + wrap(b - a) * t;

// Random numbers that repeat for the same seed. The state is one integer, so a saved game goes on exactly as it would have.
export const random = holder => {
    let t = holder.rng = (holder.rng + 0x6D2B79F5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// A number from 0 to 1 that depends only on where you ask.
export const hash = (x, y, s = 0) => {
    let h = Math.imul(x * 374761 + y * 668265 + s * 9176 + 1, 2654435761);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
export const noise = (x, y, s = 0) => {
    const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
    return lerp(lerp(hash(i, j, s), hash(i + 1, j, s), u), lerp(hash(i, j + 1, s), hash(i + 1, j + 1, s), u), v);
};
export const fractal = (x, y, s = 0, layers = 4) => {
    let sum = 0, all = 0, a = 1;
    for (let k = 0; k < layers; k++) { sum += a * noise(x, y, s + k * 17); all += a; a *= .5; x *= 2; y *= 2; }
    return sum / all;
};

// Matrices are column by column, as WebGL reads them.
export const perspective = (fov, aspect, near, far) => {
    const f = 1 / Math.tan(fov / 2), m = new Float32Array(16);
    m[0] = f / aspect; m[5] = f; m[10] = (far + near) / (near - far); m[11] = -1; m[14] = 2 * far * near / (near - far);
    return m;
};
export const ortho = (l, r, b, t, n, f) => {
    const m = new Float32Array(16);
    m[0] = 2 / (r - l); m[5] = 2 / (t - b); m[10] = -2 / (f - n); m[12] = -(r + l) / (r - l); m[13] = -(t + b) / (t - b); m[14] = -(f + n) / (f - n); m[15] = 1;
    return m;
};
export const lookAt = (e, c, up = [0, 1, 0]) => {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2], l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx; l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
};
export const multiply = (a, b, out = new Float32Array(16)) => {
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return out;
};
export const invert = m => {
    const o = new Float32Array(16), [a, b, c, d, e, f, g, h, i, j, k, l, n, p, q, r] = m;
    const A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, E = b * h - d * f, F = c * h - d * g, G = i * p - j * n, H = i * q - k * n, I = i * r - l * n, J = j * q - k * p, K = j * r - l * p, L = k * r - l * q;
    let det = A * L - B * K + C * J + D * I - E * H + F * G;
    if (!det) return null;
    det = 1 / det;
    o[0] = (f * L - g * K + h * J) * det; o[1] = (c * K - b * L - d * J) * det; o[2] = (p * F - q * E + r * D) * det; o[3] = (k * E - j * F - l * D) * det;
    o[4] = (g * I - e * L - h * H) * det; o[5] = (a * L - c * I + d * H) * det; o[6] = (q * C - n * F - r * B) * det; o[7] = (i * F - k * C + l * B) * det;
    o[8] = (e * K - f * I + h * G) * det; o[9] = (b * I - a * K - d * G) * det; o[10] = (n * E - p * C + r * A) * det; o[11] = (j * C - i * E - l * A) * det;
    o[12] = (f * H - e * J - g * G) * det; o[13] = (a * J - b * H + c * G) * det; o[14] = (p * B - n * D - q * A) * det; o[15] = (i * D - j * B + k * A) * det;
    return o;
};
