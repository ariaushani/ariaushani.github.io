// The great moments, shown in the living town before anybody is asked about them: light and hour, shadows, weather, what moves, where we look. It changes the picture only, never the state.
//
//   const v = createScenes({ px, light, folk, fx, ground, ways, solid, stage, trees, info, C, hold, halt, usual, houses, now: () => [s, T] })
//   v.can(name)   v.play(name, { event, still }, done)   v.stop(): the page goes on, the picture ends quietly behind it   v.clear(): all gone at once
//   v.busy   v.pace: how fast people move meanwhile, undefined when it is none of our business   v.dream: what a place looks like instead   v.at(t): holds a scene at one moment, for pictures and tests
//
// A scene of SCENES is { long, the seconds it lasts; fade, back: how long the light takes to it and home again; calm: the moment that is shown when things shall keep still; tail: what goes on behind the page; pace }
// with begin(b), once, and at(t, b, q), once a picture: `q` takes the wishes for the light (hour, year, snow, rain, snowing, low, ice, wind, still: the river as a mirror, veil: how far the day goes out, dark, star: a second sun, tint). Everything follows from t.
// While none is played nothing of this is reckoned or drawn: the light calls `mood.after` only as long as there is one.
import * as THREE from '../lib/three.js';
import { N } from '../sim/land.js';
import { hash } from '../sim/rng.js';
import { climate, hourAt } from './light.js';
import { WATER } from './ground.js';
import { Lot, has, model } from './stock.js';
import { clamp, mix, smooth } from './maths.js';

const HUB = N / 2, PI = Math.PI, { sin, cos, abs, min, max, floor, hypot, atan2 } = Math;
const DYE = [[.78, .30, .22], [.86, .74, .50], [.34, .46, .62], [.70, .52, .30], [.88, .84, .74], [.46, .52, .34]];

/* ---------- small lights, and haze: squares facing us, or lying on the water as a reflection does ---------- */

const V = /* glsl */`
in vec2 corner; in vec4 iA, iB, iC; uniform mat4 uView; uniform vec2 uScreen; uniform float uDots; out vec2 vUv; out vec3 vAt; flat out vec4 vA, vB, vC; // iA: x y z size; iB: kind, turn, seed, 0 facing us 1 a reflection 2 flat on the ground; iC: colour, how strong
void main() {
    vA = iA; vB = iB; vC = iC; vUv = corner; float c = cos(iB.y), s = sin(iB.y); vec2 q = iB.x == 3. ? corner * vec2(1., .07) : corner; q = vec2(c * q.x - s * q.y, s * q.x + c * q.y) * iA.w;
    if (iB.w > .5) { vec3 r = normalize(vec3(uView[0][0], uView[1][0], uView[2][0])); vAt = iA.xyz + r * q.x + vec3(r.z, 0., -r.x) * q.y * (iB.w < 1.5 ? 2. : 1.); gl_Position = uView * vec4(vAt, 1.); } else { vAt = iA.xyz; vec4 p = uView * vec4(vAt, 1.); gl_Position = vec4(p.xy + q * uDots * 2. / uScreen, p.z - (iB.x < .5 ? iA.w * .014 : 0.), 1.); }
}`, LIGHTS = /* glsl */`
in vec2 vUv; in vec3 vAt; flat in vec4 vA, vB, vC; layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oEdge;
void main() {
    oEdge = vec4(0.); vec2 q = vUv; float t = floor(uTime * 8.) / 8., k = 0.; if (vB.w == 1.) { float row = floor((vAt.x + vAt.z) * 9.); q.x += (noise(vec2(row * .47 + vB.z * 31., t * 1.1)) - .5) * (vB.x == 2. ? .11 : .20); q.y += (noise(vec2(row * .9, t * .7 + 9.)) - .5) * .08; }
    float d = length(q); if (vB.x < .5) k = pow(max(1. - d, 0.), 2.4);
    else if (vB.x < 1.5) k = smoothstep(.16, .02, d) + pow(max(1. - d, 0.), 4.) * .30 + (max(0., 1. - abs(q.x) * 26.) * pow(max(0., 1. - abs(q.y)), 2.) + max(0., 1. - abs(q.y) * 26.) * pow(max(0., 1. - abs(q.x) * 1.4), 2.)) * .55;
    else if (vB.x < 2.5) { float w = .024 + .009 * vA.w, a = atan(q.y, q.x); k = smoothstep(w * 1.6, w * .4, abs(d - .60)) * (.80 + .20 * sin(a * 3. + vB.z)) + (d > .60 ? pow(max(0., 1. - (d - .60) / .40), 2.6) * .22 : 0.); }
    else { float w = q.x * .5 + .5; k = pow(w, 2.6) * smoothstep(w * .95 + .04, 0., abs(q.y)) * smoothstep(1., .985, w); }
    k = floor(k * vC.a * 14. + .5 + bayer(gl_FragCoord.xy) * .95) / 14.; if (k <= 0.) discard; oColor = vec4(vC.rgb * k, min(k, 1.) * (vB.x == 2. ? .30 : .75));
}`, HAZE = /* glsl */`
in vec2 vUv; in vec3 vAt; flat in vec4 vA, vB, vC; layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oEdge;
void main() {
    oEdge = vec4(0.); float d = length(vUv), k, e = noise(vUv * 1.7 + vB.z * 41.) * .65 + noise(vUv * 4.1 + vB.z * 17.) * .35;
    if (vB.x < .5) k = smoothstep(1., .1, d + (e - .5) * .9); // dust, mist
    else if (vB.x < 1.5) k = smoothstep(.22, .08, abs(d - .76)); // the ring round a drop
    else if (vB.x < 2.5) k = step(d + (e - .5) * .9, .72); // a piece of ice
    else k = step(d, .95) * step(.52, noise(vUv * 3.2 + vec2(vB.z * 50., floor(uTime * 7.) * .7))); // foam
    if (vB.x < 1.5) k = floor(k * vC.a * 9. + .5 + bayer(gl_FragCoord.xy)) / 9.; else k *= vC.a; if (k <= .02) discard; k = min(k, 1.); vec3 c = vC.rgb; if (vB.x > 1.5 && vB.x < 2.5 && d + (e - .5) * .9 > .62) c *= .72; oColor = vec4(lit(c, vAt, vec3(0., 1., 0.), 0., .6) * k, k);
}`;
const MANY = 360;
function sprites(px, frag, add) {
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); geo.setIndex([0, 1, 2, 0, 2, 3]); const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(MANY * 12), 12), part = { start: 0, count: 0 }; buf.setUsage(THREE.DynamicDrawUsage); buf.updateRanges.push(part); buf.clearUpdateRanges = () => {}; ['iA', 'iB', 'iC'].forEach((k, i) => geo.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
    // Lights are added to what is there; haze lies over it and does not touch the glow.
    const mesh = new THREE.Mesh(geo, px.common(V, frag, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: add ? THREE.OneFactor : THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); mesh.frustumCulled = mesh.matrixAutoUpdate = false; const d = buf.array; let m = 0;
    const api = { mesh, dim: 1, clear() { m = 0; }, put(kind, x, y, z, size, k, r, g, b, flat = 0, turn = 0, seed = 0) { k *= api.dim; if (m >= MANY * 12 || k < .01) return; d[m] = x; d[m + 1] = y; d[m + 2] = z; d[m + 3] = size; d[m + 4] = kind; d[m + 5] = turn; d[m + 6] = seed; d[m + 7] = flat; d[m + 8] = r; d[m + 9] = g; d[m + 10] = b; d[m + 11] = k; m += 12; }, send() { geo.instanceCount = m / 12; mesh.visible = m > 0; if (m) { part.count = m; buf.needsUpdate = true; } }, dispose() { geo.dispose(); mesh.material.dispose(); } }; return api;
}
// The same shape in other colours: fn(red, green, blue) → [red, green, blue], each 0 to 255.
const dyed = new Map(); function recolour(name, args, key, fn) {
    if (dyed.has(key)) return dyed.get(key); const m = model(name, args), g = new THREE.BufferGeometry(); for (const a in m.geometry.attributes) g.setAttribute(a, m.geometry.attributes[a]); g.setIndex(m.geometry.index); const old = m.geometry.attributes.paint.array, p = new Uint8Array(old); for (let i = 0; i < p.length; i += 4) { const c = fn(old[i], old[i + 1], old[i + 2]); p[i] = c[0]; p[i + 1] = c[1]; p[i + 2] = c[2]; }
    g.setAttribute('paint', new THREE.BufferAttribute(p, 4, true)); const out = { ...m, geometry: g }; dyed.set(key, out); return out;
}
const WHITE = (r, g, b) => { const l = (r + g + b) / 3; return l < 60 ? [58, 48, 50] : [226 + l * .1, 224 + l * .1, 216 + l * .12]; }, SAND = (r, g, b) => { const l = (r + g + b) / 3; return l < 60 || l > 200 ? [r, g, b] : [min(255, r * 1.12 + 18), min(255, g * 1.24 + 22), min(255, b * 1.35 + 22)]; };

// From one hour to another the short way round; most of the time goes to dusk and dawn, so that it never gets dark or light at a stroke.
export function race(a, z, k) {
    let f = ((z - a) % 24 + 24) % 24, sum = 0; if (f > 13) f -= 24; const n = 48, cost = i => { const h = ((a + f * (i + .5) / n) % 24 + 24) % 24; return h > 4.4 && h < 7.8 || h > 17.4 && h < 21.2 ? 1 : .08; }; for (let i = 0; i < n; i++) sum += cost(i); let left = k * sum;
    for (let i = 0; i < n; i++) { const c = cost(i); if (left <= c) return ((a + f * (i + left / c) / n) % 24 + 24) % 24; left -= c; } return z;
}

export function createScenes(K) {
    const G = K.ground.uniforms, { px, light, folk, fx, ground, ways, solid, stage, trees, info, C } = K, { force, mood, now } = light, U = px.uniforms, I = px.ink; let on = null, group = null, glow, haze, lots = new Map(), b = null; const q = {}, sun = new THREE.Vector3(), KEYS = ['snow', 'rain', 'snowing', 'low', 'ice', 'wind'];
    // Which way is right, and which way is away from us, on the ground.
    const R = [1, 0], A = [0, -1], P = [0, 0, 0]; function ways2() { const a = C.turn * PI / 2; R[0] = cos(a); R[1] = -sin(a); A[0] = -sin(a); A[1] = -cos(a); }
    const wide = () => px.width / px.scale / C.zoom / 2, high = () => px.height / px.scale / C.zoom / 2; // half of what can be seen, in squares
    const lotOf = (key, m) => { let l = lots.get(key); if (!l) { l = new Lot(m(), solid, 16); lots.set(key, l); group.add(l.mesh); } return l; }, put = (l, x, y, z, turn, size, seed, stride, c = DYE[4]) => l.add(x, y, z, turn, size, 1, seed, stride, c[0], c[1], c[2], -2);
    const near = (x, z, r) => { let n = 0; for (const t of trees) if (!t.low && t.gone !== 1 && abs(t.x - x) < r && abs(t.z - z) < r) n++; return n; }, built = (x, z, r) => { let n = 0; for (const p of info.values()) if (abs(p.x - x) < p.w / 2 + r && abs(p.z - z) < p.d / 2 + r) n++; for (const p of ways.bridges) if (hypot(p.x - x, p.z - z) < r + .8) n++; return n; };

    /* ---------- finding a place for it ---------- */

    // The bank of the river, or of the sea, on our side: [{ x, z, and u, v: the way to the water, w: how wide it is }], in order; null where it is dry.
    function shore() {
        let best = null; for (const [side, along] of [[1, 0], [-1, 0], [1, 1], [-1, 1]]) { const list = []; for (let k = 3; k < N - 3; k++) { for (let r = 3; r < 32; r += .5) { const x = along ? k : HUB + side * r, z = along ? HUB + side * r : k; if (x < 1 || z < 1 || x > N - 1 || z > N - 1) break; if (!ground.wet(x, z)) continue; let w = 0; const u = along ? 0 : side, v = along ? side : 0; while (w < 9 && ground.wet(x + u * (w + .5), z + v * (w + .5))) w += .5; if (w > 1) list.push({ x, z, u, v, w }); break; } } if (list.length > 12 && (!best || list.length > best.length + (along ? 20 : 0))) best = list; } return best;
    }
    // The stretch of water that can be seen best from here, near the fire.
    function mirror() { const line = shore(); if (!line) return null; let best = null, least = 1e9; for (const p of line) { const m = min(p.w / 2, 2.4), x = p.x + p.u * m, z = p.z + p.v * m, front = near(x - A[0] * 2.4, z - A[1] * 2.4, 2) + near(x - A[0] * 5, z - A[1] * 5, 1.5), d = hypot(x - HUB, z - HUB) + front * 1.6 + built(x, z, 2.4) * 5 + max(0, 3.4 - p.w) * 3; if (d < least) { least = d; best = { ...p, x, z, bx: p.x - p.u * .9, bz: p.z - p.v * .9 }; } } return best; }
    function polyline(pts) { const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { long: len.at(-1), at(d) { d = clamp(d, 0, len.at(-1) - .001); let i = 1; while (i < pts.length - 1 && len[i] < d) i++; const f = (d - len[i - 1]) / max(.001, len[i] - len[i - 1]), a = pts[i - 1], c = pts[i]; P[0] = mix(a[0], c[0], f); P[1] = mix(a[1], c[1], f); P[2] = atan2(c[0] - a[0], c[1] - a[1]); return P; } }; }
    // A line over the water with room for a herd: few trees, no houses, and near enough to be seen from the fire.
    function ford() {
        const line = shore(); let best = null, least = 1e9; if (line) for (let i = 1; i < line.length; i += 2) { const p = line[i], x = p.x + p.u * p.w / 2, z = p.z + p.v * p.w / 2, d = hypot(x - HUB, z - HUB); if (d > 24 || p.w > 7) continue; for (let e = -3; e < 4; e++) { const a = atan2(p.v, p.u) + e * .24, u = cos(a), v = sin(a); let bad = max(0, 8 - d) * 4 + d * 1.1 + abs(e); for (let k = -17; k < 18; k += 2) { const s = x + u * k, t = z + v * k; bad += near(s, t, 1.7) * (abs(k) < 10 ? 1.1 : .4) + built(s, t, 1.8) * (abs(k) < 14 ? 9 : 3); } if (bad < least) { least = bad; best = { x, z, u, v }; } } }
        if (best) return best; for (let e = 0; e < 40; e++) { const a = e * .7, r = 11 + e % 4 * 2, x = HUB + cos(a) * r, z = HUB + sin(a) * r, u = R[0], v = R[1]; let bad = 0; for (let k = -15; k < 16; k += 2) bad += near(x + u * k, z + v * k, 1.7) + built(x + u * k, z + v * k, 1.8) * 9; if (bad < least) { least = bad; best = { x, z, u, v }; } } return best;
    }
    // The edge of a wood with open ground before it, where the hunters go.
    function glade() {
        const den = [...info.values()].filter(p => p.kind === 'herd' || p.kind === 'lodge'); let best = null, least = 1e9; for (const t of trees) { if (t.low || t.far || t.gone) continue; const x = t.x - A[0] * 1.7, z = t.z - A[1] * 1.7, d = hypot(x - HUB, z - HUB); if (d > 27 || d < 6 || ground.wet(x, z) || ground.y(x, z) < .02 || built(x, z, 1.6)) continue; const fx1 = x - A[0] * 3.6, fz1 = z - A[1] * 3.6; if (ground.wet(fx1, fz1) || ground.y(fx1, fz1) < 0) continue; let far = 12; for (const p of den) far = min(far, hypot(p.x - x, p.z - z)); const bad = near(x - A[0] * 1.8, z - A[1] * 1.8, 1.3) * 5 + near(fx1, fz1, 1.4) * 3 + near(x - A[0] * 6, z - A[1] * 6, 1.5) * 1.5 - min(6, near(x + A[0] * 2.6, z + A[1] * 2.6, 2.4)) * 2.2 - min(3, near(x - R[0] * 2 + A[0], z - R[1] * 2 + A[1], 1.2)) + far * .5 + max(0, d - 16) * .5 + built(fx1, fz1, 1.2) * 4; if (bad < least) { least = bad; best = { x, z }; } } return best;
    }

    /* ---------- what they share ---------- */

    // Where we look: [[second, x, z, how near compared with usual]…], from where we are now.
    const path = list => { b.cam = [[0, b.was.x, b.was.z, b.was.zoom / K.usual()], ...list]; };
    const mid = () => { const f = [...info.values()].find(p => p.B.line === 'hearth'); return f ? [f.x, f.z, f.y] : [HUB, HUB, 0]; };
    const stars = many => { b.stars = []; const [x, z] = [b.water.x, b.water.z]; for (let i = 0; i < 400 && b.stars.length < many; i++) { const u = x + (hash(i, 1) - .5) * 30, v = z + (hash(i, 2) - .5) * 30; if (u > 0 && v > 0 && u < N && v < N && ground.before(u, v) < WATER - .16 && hypot(u - x, v - z) > 1.5) b.stars.push([u, v, .22 + hash(i, 3) ** 3 * .34, hash(i, 4)]); } };
    const sky = (t, k) => { if (b.stars) for (const [x, z, r, l] of b.stars) glow.put(1, x, WATER + .02, z, r, k * (.62 + .30 * sin(t * 1.1 + l * 40)), .62, .78, 1, 1, 0, l); };
    const crew = list => { b.crew = list.map(([who, x, z, v = 0, more = {}], i) => ({ x, z, v: i, y: max(ground.y(x, z), -.03), l: lotOf(`${who}${v}${JSON.stringify(more)}`, () => model(who, { v, age: min(2, K.now()[0].age), dye: 1, ...more })) })); }, stand = (at, k = 1) => { for (const p of b.crew) put(p.l, p.x, p.y, p.z, atan2(at[0] - p.x, at[1] - p.z), 1, hash(p.v, 6), p.v % 4 === 1 ? -.75 * k - .001 : 0, DYE[p.v % 6]); };
    // Birds in the shape of an arrow, away over the town or home again.
    const flock = (t, from, home) => { if (!has('bird') || t < from) return; const l = lotOf('bird', () => model('bird', { v: 1 })), far = high() + wide(), d = (t - from) * 6.6 - far * .9, dx = (R[0] * .55 + A[0] * .85) * (home ? -1 : 1), dz = (R[1] * .55 + A[1] * .85) * (home ? -1 : 1), m = hypot(dx, dz), a = dx / m, c = dz / m, x = C.x - R[0] * 2, z = C.z - R[1] * 2; if (d > far * 2) return; for (let i = 0; i < 15; i++) { const s = i % 2 ? 1 : -1, r = Math.ceil(i / 2), u = d - r * .95, w = s * r * .66 + sin(t * .8 + i) * .1; put(l, x + a * u - c * w, 6.5 + sin(t * 1.1 + i * 2) * .16, z + c * u + a * w, atan2(a, c), 1.25, i * .17 % 1, 0, DYE[4]); } };
    const dust = (t, k, r = .62, g = .48, c = .30) => { const w = wide() + 5, h = high() * 1.6 + 5; for (let i = 0; i < 34; i++) { const s = hash(i, 71), u = ((hash(i, 72) * 2 * w + t * (3.4 + s * 2.6)) % (2 * w)) - w, v = (hash(i, 73) * 2 - 1) * h, x = C.x + R[0] * u + A[0] * v, z = C.z + R[1] * u + A[1] * v; haze.put(0, x, max(0, ground.y(x, z)) + .5 + s * .8, z, 1.5 + s * 2.3, k * (.22 + .22 * hash(i, 74)) * smooth(w, w * .7, abs(u)), r, g, c, 0, 0, s); } };
    const dry = () => !climate(K.now()[1]).snow;

    /* ---------- the scenes ---------- */

    const SCENES = {
        // A light crosses the night, and every shadow turns with it.
        fallingstar: { long: 6.6, fade: 1.5, calm: 3.2, pace: 0, begin() { const m = mid(); b.water = mirror(); if (b.water) stars(26); path([[2, m[0], m[1], .98], [6.6, m[0], m[1], .92]]); }, at(t) {
            q.hour = 22.7; q.rain = q.snowing = 0; const u = (t - 2) / 2.7, k = smooth(0, .3, u) * (1 - smooth(.72, 1.06, u)), a = mix(-1.25, 1.25, clamp(u, 0, 1)), e = .42 + .34 * sin(clamp(u, 0, 1) * PI); sky(t, smooth(.8, 2, t) * (1 - k * .7));
            if (k > 0) q.star = { k, x: R[0] * sin(a) + A[0] * cos(a) * .8, y: e, z: R[1] * sin(a) + A[1] * cos(a) * .8, r: .42 + .20 * clamp(u, 0, 1), g: .56, b: .88 - .26 * clamp(u, 0, 1) }; q.dark = .45 * (1 - k); folk.gaze(t > 2.2 ? [C.x + R[0] * a * 9 + A[0] * 14, C.z + R[1] * a * 9 + A[1] * 14] : null);
            const W = wide(), H = high(), F = px.basis.f, B = px.basis, at = (w, out) => { const sx = mix(-W * 1.25, W * 1.3, w), sy = H * (.80 - .34 * w * w); out[0] = C.x + B.r.x * sx + B.u.x * sy - F.x * 30; out[1] = B.r.y * sx + B.u.y * sy - F.y * 30; out[2] = C.z + B.r.z * sx + B.u.z * sy - F.z * 30; }; if (u < -.05 || u > 1.5) return;
            const h = clamp(u, 0, 1), die = 1 - smooth(.86, 1.02, u), size = min(W, H) * .5; at(h, P); const [x, y, z] = P; at(h + .02, P); const turn = atan2((P[0] - x) * B.u.x + (P[1] - y) * B.u.y + (P[2] - z) * B.u.z, (P[0] - x) * B.r.x + (P[1] - y) * B.r.y + (P[2] - z) * B.r.z), ex = cos(turn), ey = sin(turn), L = size * 1.9;
            const tail = (len, k1, r, g, b1, wide1 = 1) => glow.put(3, x - (B.r.x * ex + B.u.x * ey) * len, y - (B.r.y * ex + B.u.y * ey) * len, z - (B.r.z * ex + B.u.z * ey) * len, len, k1 * die, r, g, b1, 0, turn, wide1); tail(L, .7, 1, .52, .24); tail(L * .62, .9, .82, .9, 1.1); glow.put(0, x, y, z, size * .34, .55 * die, .6, .8, 1.15); glow.put(1, x, y, z, size * .30, 1.25 * die, 1.1, 1.15, 1.2);
            for (let i = 0; i < 16; i++) { const g = hash(i, 8) * .9 + .05, s = u - g; if (s < 0 || s > .5) continue; at(g, P); glow.put(1, P[0] + (hash(i, 9) - .5) * .8, P[1] - s * 5 - hash(i, 10) * .8, P[2], size * .07, (1 - s * 2) * .8, 1.2, .7, .3); } if (b.water) glow.put(3, b.water.x + R[0] * mix(-7, 7, h), WATER + .03, b.water.z + R[1] * mix(-7, 7, h), 3.2, .85 * k, .75, .9, 1.1, 1, 0, .4);
        } },
        // A clear night, and one star too many. We look down, so we see it in the river.
        newstar: { long: 7, fade: 1.6, calm: 5, pace: 0, begin() {
            const m = mid(), w = b.water = mirror(); if (w) { stars(54); path([[3, mix(w.x, m[0], .26), mix(w.z, m[1], .26), 1.2], [7, mix(w.x, m[0], .16), mix(w.z, m[1], .16), 1.5]]); const s = [-w.v, w.u], g = (k, r) => [w.bx + s[0] * k - w.u * r, w.bz + s[1] * k - w.v * r]; crew([['old', ...g(-.5, .3), 0], ['child', ...g(.1, .1), 1], ['woman', ...g(.7, .5), 1], ['man', ...g(-1.3, .8), 0], ['child', ...g(1.6, .3), 2], ['man', ...g(2.4, 1.0), 2]].filter(p => !built(p[1], p[2], .1) && !ground.wet(p[1], p[2]))); } else { b.crew = []; path([[7, m[0], m[1], .9]]); }
        }, at(t) {
            q.hour = 23.4; q.rain = q.snowing = 0; q.wind = .12; const k = smooth(2.6, 4.6, t), beat = .92 + .08 * sin(t * 1.7), w = b.water; sky(t, smooth(1, 2.6, t)); folk.gaze([C.x + A[0] * 20, C.z + A[1] * 20]); stand([C.x + A[0] * 14, C.z + A[1] * 14]); q.dark = .42 - .16 * k; q.still = 1;
            if (w) { glow.put(0, w.x, WATER + .02, w.z, 1.7, .26 * k * beat, .45, .70, 1.1, 1); glow.put(1, w.x, WATER + .03, w.z, 1.25, 1.15 * k * beat, .95, 1.06, 1.2, 1, 0, .3); } else { const B = px.basis, s = high() * .68; glow.put(1, C.x + B.u.x * s - B.f.x * 30, B.u.y * s - B.f.y * 30, C.z + B.u.z * s - B.f.z * 30, 1.6, k * beat, .95, 1.06, 1.2); }
        } },
        // The day goes out at noon. What is left of the sun is a ring: in the river, and a hundred times under the leaves.
        noonnight: { long: 8, fade: 1.3, back: 6, late: true, calm: 7, pace: .35, begin() {
            const m = mid(), w = b.water = mirror(); if (w) stars(20); path(w ? [[2, m[0], m[1], 1], [8, mix(m[0], w.x, .42), mix(m[1], w.z, .42), 1.04]] : [[8, m[0], m[1], 1.1]]); b.rings = []; for (const t of trees) { if (t.low || t.far || t.gone || hypot(t.x - m[0], t.z - m[1]) > 22) continue; for (let i = 0; i < 3 && b.rings.length < 90; i++) { const x = t.x + (hash(t.luck * 99, i) - .5) * 2.4 - A[0] * .5, z = t.z + (hash(t.luck * 77, i) - .5) * 2.4 - A[1] * .5; if (!ground.wet(x, z)) b.rings.push([x, ground.y(x, z) + .05, z, .20 + hash(t.luck * 55, i) * .14]); } }
        }, at(t) {
            q.hour = 12.2; q.rain = q.snowing = 0; q.still = smooth(3, 5, t); const k = smooth(1.4, 4.9, t), r = smooth(4.9, 6.4, t), beat = .94 + .06 * sin(t * 1.3); q.veil = k * .965; if (t > 2.6) folk.gaze([C.x + A[0] * 20, C.z + A[1] * 20]); sky(t, k * .5);
            if (b.water) { glow.put(2, b.water.x, WATER + .03, b.water.z, 2.1, 1.1 * r * beat, 1.2, .96, .68, 1, 0, 2); } for (const [x, y, z, s] of b.rings) glow.put(2, x, y, z, s * 1.25, .62 * r, 1.15, .86, .55, 2, 0, x);
        } },
        // The great trial of the first age. Where snow falls: at noon, and it does not melt. Elsewhere the river goes.
        trialbegins: { long: 8, fade: 1.6, calm: 7, pace: .8, begin() { const m = mid(); b.dry = dry(); b.water = mirror(); if (b.dry && b.water) path([[2, m[0], m[1], 1.1], [8, mix(m[0], b.water.x, .78), mix(m[1], b.water.z, .78), 1.25]]); else path([[1.4, m[0], m[1], 1.45], [8, m[0], m[1], .80]]); }, at(t) {
            if (b.dry) { q.hour = 13.4; q.rain = q.snowing = 0; q.low = smooth(1.4, 6.6, t); q.wind = .4 + .6 * smooth(2, 5, t); q.tint = [1, .94, .80]; dust(t, smooth(2.6, 6, t)); flock(t, .6); return; }
            q.hour = 12.4; q.rain = 0; q.year = max(b.was.year, mix(b.was.year, 3.45, smooth(0, 3.4, t))); q.snowing = smooth(.8, 3, t); q.snow = max(b.was.snow, smooth(2, 7, t)); q.ice = smooth(4, 8, t); q.veil = .16 * smooth(.5, 3, t); q.wind = .5; flock(t, .1); folk.gaze(t > 1.2 && t < 4.6 ? [C.x + A[0] * 20, C.z + A[1] * 20] : null);
        } },
        // And its end: the ice breaks and it is green under the snow; or the first rain, and everybody runs out into it.
        firstdrop: { long: 8.6, fade: 1.4, calm: 6.4, pace: 1.3, begin() {
            const m = mid(), w = b.water = mirror(); b.dry = dry(); if (w && !b.dry) { path([[2.2, mix(w.x, m[0], .20), mix(w.z, m[1], .20), 1.45], [8.6, mix(w.x, m[0], .62), mix(w.z, m[1], .62), .92]]); b.floes = Array.from({ length: 84 }, (_, i) => [hash(i, 21), hash(i, 22), .22 + hash(i, 23) ** 2 * .75, hash(i, 24)]); b.line = shore(); } else path([[2.4, m[0], m[1] + .6, 1.8], [4.4, m[0], m[1] + .6, 1.7], [8.6, m[0], m[1], .98]]);
            b.drops = Array.from({ length: 90 }, (_, i) => [(hash(i, 31) - .5) * 2, (hash(i, 32) - .5) * 2, hash(i, 33)]);
        }, at(t) {
            const cheer = from => { const n = floor((t - from) / 1.4); if (n >= 0 && n !== b.cheered) { b.cheered = n; if (n === 0) folk.out(); else folk.cheer(C.x, C.z, 40); } };
            if (b.dry) {
                q.hour = 14.6; q.snowing = 0; q.low = 1 - smooth(4.6, 9.5, t) * .85; q.rain = smooth(3.4, 6, t) * .92; q.veil = .34 * smooth(.6, 3, t); q.wind = .3; dust(t, 1 - smooth(1.5, 3.4, t)); cheer(4.2); const W = wide(), H = high() * 1.8, k = smooth(1.9, 2.4, t);
                for (const [u, v, s] of b.drops) { const p = (t * 1.6 + s) % 1, live = t < 4 ? s < (t - 1.9) / 2.2 : true; if (!live) continue; const n = floor(t * 1.6 + s), x = C.x + R[0] * W * ((u + n * .37 + 9) % 2 - 1) + A[0] * H * ((v + n * .61 + 9) % 2 - 1), z = C.z + R[1] * W * ((u + n * .37 + 9) % 2 - 1) + A[1] * H * ((v + n * .61 + 9) % 2 - 1); const top = WATER - now.low * .48, y = ground.y(x, z); /* rings on the water, dark spots on the dust */ if (y < top) haze.put(1, x, top + .03, z, .08 + p * .24, k * (1 - p) * .8, 1.2, 1.3, 1.4, 2); else haze.put(0, x, y + .05, z, .20 + s * .16, k * (1 - p) * 1.3 * (1 - smooth(5.5, 8, t)), .07, .045, .02, 2, 0, s); } return;
            }
            q.hour = mix(8.2, 10.4, smooth(0, 8, t)); q.rain = q.snowing = 0; const melt = smooth(1.3, 6.4, t); q.snow = max(0, .98 - melt); q.ice = 1 - smooth(1, 4, t); q.year = mix(3.9, 4.62, smooth(1.4, 8, t)); q.tint = [1.04, 1, .93]; flock(t, 3.4, 1); cheer(4.6); if (!b.line) return;
            // Ice that has come loose goes down the river.
            const go = smooth(.9, 2.2, t) * (1 - smooth(6.6, 9.4, t)), n = b.line.length; for (const [u, v, s, l] of b.floes) { const i = (u * n + t * (1.3 + l * .8)) % n, p = b.line[floor(i)], o = b.line[min(n - 1, floor(i) + 1)], f = i % 1, w = .5 + (mix(p.w, o.w, f) - 1) * v; haze.put(2, mix(p.x, o.x, f) + p.u * w, WATER + .03 + l * .01, mix(p.z, o.z, f) + p.v * w, s, go, .74, .85, .95, 2, l * 6 + t * .12, l); }
        } },
        // A line of small lights in the dark, along the bank or over the ice.
        torches: { long: 7.4, fade: 1.6, calm: 5, pace: 0, begin() {
            const m = mid(), line = shore(), w = b.water = mirror(); b.ice = !!line && now.snow > .6 && ground.uniforms.uKind.value.z > 0; let pts = null, end = 0; if (line) { let i = 0, d = 1e9; line.forEach((p, k) => { const e = hypot(p.x - m[0], p.z - m[1]); if (e < d) { d = e; i = k; } }); const f = p => { const o = b.ice ? min(2, p.w / 2) : -1.1; return [p.x + p.u * o, p.z + p.v * o]; }, up = p => (p.x - HUB) * A[0] + (p.z - HUB) * A[1], first = up(line[0]) > up(line.at(-1)); pts = (first ? line.slice(0, max(6, i)) : line.slice(min(i + 1, line.length - 6)).reverse()).map(f); for (let k = 0; k < 3; k++) for (let j = 1; j < pts.length - 1; j++) pts[j] = [(pts[j - 1][0] + pts[j][0] * 2 + pts[j + 1][0]) / 4, (pts[j - 1][1] + pts[j][1] * 2 + pts[j + 1][1]) / 4]; }
            else { const e = ways.exits[0]; if (e !== undefined) { const out = new Int32Array(420), k = ways.route(e, ways.node(m[0], m[1] + 3), out); pts = Array.from(out.subarray(0, max(0, k - 5)), q1 => [ways.x[q1], ways.z[q1]]); } } if (!pts || pts.length < 4) pts = [[m[0] + A[0] * 20, m[1] + A[1] * 20], [m[0] + A[0] * 5, m[1] + A[1] * 5]];
            b.way = polyline(pts); end = b.way.long; b.from = max(0, end - 13); b.men = Array.from({ length: 13 }, (_, i) => [i * 1.05 + hash(i, 41) * .3, (hash(i, 42) - .5) * .5, lotOf(`torch${i % 4}`, () => model(i % 4 === 3 ? 'woman' : 'man', { v: i % 3, age: 1, dye: 1, hold: 'torch' })), hash(i, 43)]); const c = b.way.at(end - 6); path([[2.6, mix(c[0], m[0], .06), mix(c[1], m[1], .06), 1.2], [7.4, mix(c[0], m[0], .2), mix(c[1], m[1], .2), 1.42]]); b.lamps = []; if (w) stars(18);
        }, at(t) {
            q.hour = 22.9; q.dark = .52; q.still = .8; q.rain = q.snowing = 0; sky(t, .7 * smooth(1, 2.4, t)); const walked = min(t, 9.5) * 1.18, go = t < 9.5, out = b.phase === 'back' ? 1 - smooth(0, .22, b.gone) : 1; let n = 0; folk.gaze(b.way.at(b.from + walked).slice(0, 2)); if (out <= 0) { b.lamps.length = 0; return; }
            for (const [d, side, l, s] of b.men) { const at = b.from + walked - d; if (at < .02) continue; const [x0, z0, turn] = b.way.at(at), x = x0 + cos(turn) * side, z = z0 - sin(turn) * side, y = b.ice ? max(ground.y(x, z), WATER + .02) : max(ground.y(x, z), -.05), flick = .9 + .1 * sin(t * 9 + s * 40), hx = x + (cos(turn) * -.17 + sin(turn) * .16), hz = z + (sin(turn) * .17 + cos(turn) * .16); put(l, x, y, z, turn, 1, s, go ? (at * 1.05 + s) % 1 + .001 : 0, DYE[floor(s * 6)]); glow.put(0, hx, y + .66, hz, .9, .46 * flick * out, 1.25, .60, .16); glow.put(1, hx, y + .66, hz, .30, .95 * flick * out, 1.3, .85, .35); const p = b.ice || !b.water ? null : b.water; if (p) { const u = x + p.u * 2.1, v = z + p.v * 2.1; glow.put(0, u, WATER + .02, v, .44, .66 * flick * out, 1.3, .46, .02, 1, 0, s); }
                if (n % 2 === 0 && b.lamps.length <= n / 2 * 6 + 6) { const o = n / 2 * 6; b.lamps[o] = hx; b.lamps[o + 1] = y + .8; b.lamps[o + 2] = hz; b.lamps[o + 3] = 3.4 * out; b.lamps[o + 4] = 1; b.lamps[o + 5] = s; } n++; } b.lamps.length = Math.ceil(n / 2) * 6;
        } },
        // Hundreds of animals come to the river and go through it.
        crossing: { long: 9, fade: 1.6, calm: 6.4, tail: 18, pace: 1, begin() {
            const p = b.at0 = ford(), m = mid(), hot = dry() || climate(K.now()[1]).snow < .5, many = [120, 230, 330][px.quality]; const kinds = hot ? [0, 1, 2].map(v => lotOf(`gazelle${v}`, () => recolour('deer', { v }, `gazelle${v}`, SAND))) : [0, 1, 2].map(v => lotOf(`deer${v}`, () => model('deer', { v }))); if (hot && has('cattle')) kinds.push(lotOf('ox', () => model('cattle', { v: 1 })));
            // They come towards us and to the right, if they can.
            if ((p.u * R[0] + p.v * R[1]) - (p.u * A[0] + p.v * A[1]) < 0) { p.u = -p.u; p.v = -p.v; } b.trunks = []; for (const t of trees) { if (t.low || t.gone === 1) continue; const u = (t.x - p.x) * p.u + (t.z - p.z) * p.v, o = -(t.x - p.x) * p.v + (t.z - p.z) * p.u; if (abs(o) < 5 && abs(u) < 26) b.trunks.push([u, o]); } for (const h of info.values()) { const u = (h.x - p.x) * p.u + (h.z - p.z) * p.v, o = -(h.x - p.x) * p.v + (h.z - p.z) * p.u; if (abs(o) < 6 && abs(u) < 26 && !h.B.wild) b.trunks.push([u, o, max(h.w, h.d) / 2 + .5]); }
            b.herd = Array.from({ length: many }, (_, i) => { const lead = i / many, r = hash(i, 51), o = (hash(i, 52) + hash(i, 53) + hash(i, 54) - 1.5) * (1.6 + 1.5 * sin(lead * PI)) * 1.35, k = hash(i, 55); return [-lead * 36 - r * 1.6 - abs(o) * .5, o, kinds[hot && k > .86 && kinds[3] ? 3 : k < .16 ? 0 : k < .72 ? 1 : 2], hash(i, 56), .92 + hash(i, 57) * .16]; }); path([[2.4, mix(p.x - p.u * 2, m[0], .10), mix(p.z - p.v * 2, m[1], .10), 1.3], [9, mix(p.x + p.u * 1.5, m[0], .06), mix(p.z + p.v * 1.5, m[1], .06), 1.45]]);
        }, at(t) {
            q.hour = 16.9; q.rain = q.snowing = 0; const p = b.at0, heading = atan2(p.u, p.v), hop = now.still ? 0 : 1; folk.gaze(t < 9 ? [p.x, p.z] : null); let foam = 0;
            for (const [lead, o0, l, s, size] of b.herd) {
                const u = lead - 7.5 + t * 2.6 + sin(t * .9 + s * 30) * .22; if (u > 25 || u < -24) continue; let o = o0 * (1 - .28 * smooth(5, 0, abs(u))) + sin(u * .22) * .9; for (const [a, c, r = .75] of b.trunks) { const e = (u - a) / (r + 1.6); if (e > -1 && e < 1) { const f = o - c, w = 1 - e * e; if (abs(f) < r) o += (f < 0 ? -1 : 1) * (r - abs(f)) * w * w; } }
                const x = p.x + p.u * u - p.v * o, z = p.z + p.v * u + p.u * o; let y = ground.y(x, z); const wet = y < WATER - .10; if (wet) { y = max(y, WATER - .27); if (foam++ < 110) haze.put(3, x - p.u * .22, WATER + .02, z - p.v * .22, .42, 1, 1.1, 1.2, 1.25, 2, s * 6, s); } else y += abs(sin(t * 7 + s * 9)) * .07 * hop; put(l, x, y, z, heading + sin(u * .5 + s * 6) * .16, size * 1.12, s, (u * .72 + s * 7 + 40) % 1 + .001, DYE[4]);
                if (!wet && s < .09 && hop) haze.put(0, x - p.u * .5, y + .12, z - p.v * .5, .55, .16, .55, .44, .30, 0, 0, s);
            }
        } },
        // It comes out of the wood, and stands. Nothing else moves.
        whitedeer: { long: 6.6, fade: 1.7, calm: 5, pace: 0, begin() {
            const p = b.at0 = glade() || { x: HUB + 7, z: HUB + 7 }, f = (a, r) => [p.x - A[0] * a + R[0] * r, p.z - A[1] * a + R[1] * r]; path([[2.2, ...f(1.2, 0), 1.75], [6.6, ...f(1.0, .1), 2.1]]); crew([['man', ...f(3.6, -1.3), 0, { hold: 'spear' }], ['woman', ...f(4.1, -.5), 1, { hold: 'spear' }], ['man', ...f(3.9, 1.5), 2, { hold: 'spear' }]].filter(h => !ground.wet(h[1], h[2]))); b.deer = lotOf('white', () => recolour('deer', { v: 0 }, 'white', WHITE));
        }, at(t) {
            q.hour = 6.75; q.rain = q.snowing = 0; q.wind = .08; const p = b.at0, off = b.phase === 'back', k = off ? 1 - smooth(0, .75, b.gone) : smooth(1.3, 4.2, t), go = k > 0 && k < 1, d = 1 - k, x = p.x + (A[0] * 2.7 - R[0] * 1.5) * d, z = p.z + (A[1] * 2.7 - R[1] * 1.5) * d, side = atan2(R[0], R[1]), turn = side - (off ? 1.06 + PI : mix(1.06, .42, smooth(3.6, 4.8, t))); folk.gaze([x, z]); stand([x, z], 0); put(b.deer, x, max(0, ground.y(x, z)), z, turn, 1.18, .4, go ? (d * -3.1 * 1.35 + 9) % 1 + .001 : 0);
            for (let i = 0; i < 13; i++) { const s = hash(i, 61), u = (hash(i, 62) - .5) * 15 + sin(t * .12 + s * 9) * 1.4 + t * .12, v = (hash(i, 63) - .4) * 9, mx = p.x + R[0] * u + A[0] * v, mz = p.z + R[1] * u + A[1] * v; haze.put(0, mx, max(0, ground.y(mx, mz)) + .22, mz, 1.6 + s * 1.7, .24, .92, .86, .80, 0, 0, s); }
        } },
        // Two hundred years by one fire.
        longyears: { long: 13.6, fade: 1.4, calm: 10.1, pace: 3.2, back: 3, begin() {
            const m = mid(); path([[2, m[0], m[1], 1.28], [10.3, m[0], m[1], 1.36], [13.6, m[0], m[1], 2.5]]); const was = K.now()[1].grew || {}; b.homes = [...info.values()].filter(p => was[p.id]).sort((a, c) => hash(a.id, 3) - hash(c.id, 3)); b.made = 0; b.steps = [...b.homes.filter(p => was[p.id] === 'shelter').map(p => [p, 'tent']), ...b.homes.map(p => [p, p.p.kind])]; for (const p of b.homes) api.dream.set(p.id, K.look(was[p.id], p.v)); K.houses(); /* they are houses already: for a moment they look again as they did */ b.snowy = min(1, climate(K.now()[1]).snow * 1.3);
        }, at(t) {
            const go = max(0, t - .6), y = b.was.year + (go < 2 ? go * go * .34 : go * 1.36 - 1.36), part = y % 4 % 1, turn = (y + 5.05) % 4, n = floor(clamp((t - 2.2) / 8, 0, 1) * b.steps.length); /* a year takes three seconds: the snow comes and goes in more than half a second each */ q.year = y; const w = smooth(0, .75, turn) * (1 - smooth(1, 1.75, turn)); q.snow = b.snowy * w; q.snowing = b.snowy * w * .5; q.rain = b.snowy < .3 && floor(y) % 4 === 3 ? sin(part * PI) * .6 : 0;
            const night = smooth(10.4, 12.3, t); q.hour = mix(12 + 3.9 * sin((t - 1.4) * 1.15), 22.4, night); if (night) { q.hour = race(12 + 3.9 * sin((10.4 - 1.4) * 1.15), 22.4, night); q.dark = smooth(11.2, 12.8, t); } if (b.phase !== 'on') return;
            if (n > b.made) { for (; b.made < n; b.made++) { const [p, kind] = b.steps[b.made]; api.dream.set(p.id, K.look(kind, p.v)); for (let i = 0; i < 4; i++) fx.dust(p.x + (hash(i, p.id) - .5) * 1.6, p.y + .2, p.z + (hash(i, p.id + 9) - .5) * 1.6, 2); } K.houses(); }
        } }
    };

    /* ---------- running one ---------- */

    // The light has just been set for this picture. What a scene wishes is laid over it.
    function after() {
        if (!on) return; const t0 = performance.now(), dt = b.held ? 0 : min(.3, (t0 - b.clock) / 1000), [s, , clock] = K.now(); b.clock = t0; b.t += dt; if (b.still) b.t = on.calm; if (dt) b.real += dt;
        const over = b.told && (!b.event || s.story.event?.id !== b.event) ; if (over && b.phase === 'on') { b.phase = 'back'; b.gone = 0; b.x = C.x; b.z = C.z; b.k = C.zoom; if (api.dream.size) { api.dream.clear(); K.houses(); } if (!on.tail) folk.gaze(null); for (const k of KEYS) delete force[k]; delete force.season; delete force.part; }
        if (b.phase === 'back' && (b.gone = min(1, b.gone + dt / (on.back || 2.6))) >= 1 && (b.still || !on.tail || b.t >= on.long + on.tail)) return clear(); const back = b.phase === 'back', W = back ? 1 - smooth(0, on.late ? .5 : 1, b.gone) : b.still ? smooth(0, .7, b.real) : smooth(0, on.fade, b.t), home = hourAt(clock), H = back && on.late ? 1 - smooth(.5, 1, b.gone) : W; /* `late`: first the light, then the hour */ glow.dim = haze.dim = back && !on.tail ? W : 1;
        for (const k in q) delete q[k]; glow.clear(); haze.clear(); for (const l of lots.values()) l.clear(); ways2(); on.at(b.t, b, q);
        // Hour, season and weather: for this picture here, for the next one in `force`.
        if (q.hour !== undefined && H > 0) force.hour = H >= 1 ? q.hour : back ? race(q.hour, home, 1 - H) : race(home, q.hour, H); else delete force.hour; if (!back) { if (q.year !== undefined) { force.season = floor(q.year) % 4; force.part = q.year % 1; } for (const k of KEYS) if (q[k] !== undefined) force[k] = now[k] = mix(b.was[k], q[k], on === SCENES.longyears ? 1 : W); else delete force[k]; U.uSnow.value = now.snow; U.uWet.value = now.rain; I.uRain.value = now.rain < .04 ? 0 : now.rain * (now.still ? .5 : 1); I.uSnowing.value = now.snowing < .04 ? 0 : now.snowing; }
        if (q.year !== undefined && on === SCENES.longyears) light.reset(); const sc = U.uSunColor.value, sk = U.uSky.value, gl = U.uGroundLight.value;
        if (q.veil) { const v = q.veil * W, d = 1 - v, dusk = v * W; sc.multiplyScalar(d * d); sk.set(sk.x * d + .075 * v, sk.y * d + .090 * v, sk.z * d + .165 * v); gl.set(gl.x * d + .060 * v, gl.y * d + .048 * v, gl.z * d + .070 * v); now.night = U.uNight.value = max(now.night, dusk > .3 ? smooth(.3, .95, dusk) : 0); I.uGrade.value.w = mix(I.uGrade.value.w, 1, v * .9); U.uCloud.value.z *= d; U.uFog.value.multiplyScalar(mix(1, .5, v)); }
        G.uCalm.value = (q.still || 0) * W; if (q.dark) { const d = 1 - q.dark * W * .82; sc.multiplyScalar(d); sk.multiplyScalar(d); gl.multiplyScalar(d); }
        if (q.tint) { const e = W; for (const v of [sc, sk]) v.set(v.x * mix(1, q.tint[0], e), v.y * mix(1, q.tint[1], e), v.z * mix(1, q.tint[2], e)); }
        if (q.star) { if (!b.sun) { b.sun = true; sun.copy(U.uSun.value); } const o = q.star, k = o.k; U.uSun.value.set(o.x, o.y, o.z).normalize(); sc.set(mix(sc.x * (1 - k), o.r, k), mix(sc.y * (1 - k), o.g, k), mix(sc.z * (1 - k), o.b, k)); sk.set(sk.x + .01 * k, sk.y + .02 * k, sk.z + .06 * k); } else if (b.sun) { b.sun = false; U.uSun.value.copy(sun); }
        for (const l of lots.values()) l.all(); glow.send(); haze.send(); steer(back);
        if (!b.told && (b.still ? b.real >= 2.2 : b.t >= on.long)) { b.told = true; b.done?.(); }
    }
    // The hand on the picture has the word as soon as the page is back: whoever moves the map is not pulled away again.
    function steer(back) {
        if (b.told && !b.free && b.set && abs(C.x - b.set[0]) + abs(C.z - b.set[1]) + abs(C.zoom - b.set[2]) > .01) b.free = true; if (b.free) return; const list = b.cam, u = K.usual(); let x, z, k; if (back) { const f = smooth(0, .8, b.gone); x = mix(b.x, b.was.x, f); z = mix(b.z, b.was.z, f); k = mix(b.k, b.was.zoom, f); }
        else { const t = min(b.t, on.long); let i = 1; while (i < list.length - 1 && list[i][0] < t) i++; const a = list[i - 1], c = list[i], f = smooth(a[0], c[0], t); x = mix(a[1], c[1], f); z = mix(a[2], c[2], f); k = mix(a[3], c[3], f) * u; } C.x = x; C.z = z; C.zoom = k; K.halt(); K.hold(); b.set = [C.x, C.z, C.zoom];
    }
    function clear() {
        if (!on) return; const done = b.told ? null : b.done; if (b.sun) U.uSun.value.copy(sun); G.uCalm.value = 0; for (const k of [...KEYS, 'hour', 'season', 'part']) delete force[k]; Object.assign(force, b.forced); delete mood.after; if (b.patched) light.lamps = b.patched; folk.gaze(null); group.removeFromParent(); for (const l of lots.values()) l.dispose(); lots.clear(); if (api.dream.size) { api.dream.clear(); K.houses(); } on = b = null; done?.();
    }
    const api = {
        dream: new Map(), get busy() { return !!on; }, get pace() { return on && b.phase === 'on' ? b.still ? 0 : on.pace : undefined; }, can: name => !!SCENES[name] && K.now()[1]?.body === 'earth',
        play(name, { event = null, still = false } = {}, done) {
            if (!api.can(name)) return false; clear(); if (!group) { group = new THREE.Group(); glow = sprites(px, LIGHTS, true); haze = sprites(px, HAZE, false); group.add(haze.mesh, glow.mesh); } stage.add(group); K.halt(); ways2(); on = SCENES[name]; b = { t: 0, real: 0, clock: performance.now(), phase: 'on', event, still, done, forced: { ...force }, was: { x: C.x, z: C.z, zoom: C.zoom, year: now.year, snow: now.snow, rain: now.rain, snowing: now.snowing, low: now.low || 0, ice: now.ice || 0, wind: now.wind } };
            try { on.begin(b); } catch (e) { console.error(e); b.told = true; clear(); return false; } if (b.lamps) { const real = b.patched = light.lamps, more = b.lamps; light.lamps = (list, n, x, z) => { for (let i = 0; i < more.length; i++) list[n * 6 + i] = more[i]; real(list, n + more.length / 6, x, z); }; }
            mood.after = () => { try { after(); } catch (e) { console.error(e); clear(); } }; return true;
        },
        stop() { if (on) b.told = true; }, clear, step: after, at(t) { if (!on) return; b.held = t !== null; if (t !== null) { b.t = t; b.real = max(b.real, 1); } }, dispose() { clear(); glow?.dispose(); haze?.dispose(); }
    };
    return api;
}
