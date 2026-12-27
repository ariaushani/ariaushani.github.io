// The ground of a town: hills, banks, water, worn paths, and what is drawn on it for the player (cells, a mark).
//
//   const g = createGround(px); g.set(L, T)   takes land(town); beyond the edge of the map the land goes on as in a mirror and sinks into mist
//   g.level(list)            makes the ground flat under buildings: [{ x0, z0, x1, z1, y }]
//   g.y(x, z)                height at any point        g.lay(d, o)  the same, written into a Lot        g.wet(x, z) → true in the water
//   for (const i of g.wear(fn)) …   paints where people walk: function* fn(dab) with dab(x, z, r, k), and dab.shade(x, z, r, k) under trees; it wears in slowly
//   g.cells(array | null)    72 × 72: 0 nothing, 1 allowed, 2 not; shown round g.at(x, z)       g.mark({ x0, z0, x1, z1 } | null)
//   g.step(dt, now)          once a picture; `now` from light.js
import * as THREE from '../lib/three.js';
import { KIND, N } from '../sim/land.js';

export const OUT = 36, WATER = -.2;                       // how far the land goes on beyond the map; the height of the water
const S = N + OUT * 2, FINE = N * 2, W = 288, PER = W / N; // cells drawn; half cells of the map; dots of the wear, and how many to a cell
const GROUND = /* glsl */`
in vec3 vAt, vN; layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oEdge; uniform sampler2D uMap, uWorn, uCells; uniform vec4 uKind, uMark, uGrid, uRing; uniform vec3 uGrassA, uGrassB; uniform float uBloom;
float crack(vec2 q, float k) { vec2 u = q * k; float a = noise(u), x = noise(u + vec2(.05, 0.)) - a, y = noise(u + vec2(0., .05)) - a; return abs(a - .5) / max(length(vec2(x, y)) * 20., .16) / k; } // how far it is to the next of a few long winding lines
vec2 pit(vec2 q, float s, float many) { // a crater in some squares of s: how the ground leans there, for the light alone; one random number a square is enough
    vec2 i = floor(q / s); float h = hash(i + s); if (h > many) return vec2(0.); h /= many; float k = fract(h * 13.7), r = .10 + .30 * k * k; vec2 d = fract(q / s) - .5 - (vec2(fract(h * 57.3), fract(h * 91.9)) - .5) * (.94 - 2.3 * r); float l = length(d) / r;
    return l > 1.35 ? vec2(0.) : d / max(length(d), .001) * (l < 1. ? -.62 * l : .55 * (1.35 - l) / .35);
}
float patches(vec2 q) { return noise(q * .35) * .6 + noise(q * 1.3) * .4; }
void main() {
    vec3 n = normalize(vN), p = vAt, c; float fine = FINE ? 24. : 16.; vec2 g16 = floor(p.xz * fine), q = g16 / fine; float r = hash(g16), blade = hash(vec2(g16.x, floor(p.z * 5.))); vec4 m = texture(uMap, (q + ${OUT}.) / ${S}.); vec2 inside = step(vec2(0.), p.xz) * step(p.xz, vec2(${N}.)); vec2 wear = texture(uWorn, q / ${N}.).rg * inside.x * inside.y; float w = wear.r; bool path = w + (r - .5) * .35 > .5, white = false;
    // What lies on top is known first, and only that is painted: most of the noise below is costly.
    if (uSnow > 0.) { float s = uSnow - w * .52; white = s > .68 || s > -.18 && s + (noise(q * 1.1) * .6 + noise(q * 3.3 + 2.) * .28 + noise(q * 8.) * .12 - .5) * .8 + (r - .5) * .06 > .25; }
    if (white) c = mix(vec3(.72, .79, .90), vec3(.85, .90, .97), step(.4, r)) * (w > .3 ? .90 : 1.);
    else if (n.y < .80) { float k = step(.5, noise(vec2(p.x + p.z, p.y * 6.) * 1.7)); c = uKind.x == 1. ? mix(vec3(.24, .09, .05), vec3(.33, .13, .07), k) : uKind.x > 3.5 ? mix(vec3(.36, .48, .60), vec3(.52, .62, .72), k) : uKind.x > 2.5 ? mix(vec3(.06, .056, .06), vec3(.10, .095, .095), k) : mix(vec3(.24, .23, .23), vec3(.33, .32, .31), k); }
    else if (path) { // earth with ruts and small stones, then cobbles, then slabs, then asphalt
        float k = uKind.y; vec2 b = p.xz * (k < 1.5 ? 4. : 2.); b.x += .5 * mod(floor(b.y), 2.); float stone = hash(floor(b)); vec2 f = fract(b);
        c = uKind.x > 3.5 ? mix(vec3(.40, .44, .49), vec3(.47, .51, .56), step(.5, r)) : uKind.x > 2.5 ? mix(vec3(.165, .158, .155), vec3(.20, .19, .185), step(.5, r)) : uKind.x > 1.5 ? mix(vec3(.19), vec3(.23), step(.5, r)) : uKind.x > .5 ? mix(vec3(.24, .09, .05), vec3(.29, .11, .06), step(.5, r)) : k < .5 ? mix(vec3(.36, .265, .145), vec3(.47, .36, .21), floor((noise(q * 2.1) * .6 + noise(q * 6.) * .4) * 3. + r) / 3.) * (hash(floor(g16 * .5) + 7.) > .975 ? 1.28 : 1.) : k < 2.5 ? mix(vec3(.27, .25, .22), vec3(.40, .37, .32), stone) * (f.x < .16 || f.y < .16 ? .62 : 1.) : mix(vec3(.105, .11, .125), vec3(.13, .135, .15), step(.5, r));
    } else if (uKind.x < .5) {
        float lush = clamp((noise(q * .35) * .5 + noise(q * 1.1 + 5.) * .3 + noise(q * 3.7) * .2 - .30) * 2.6, 0., 1.); c = mix(uGrassA, uGrassB, floor(lush * 5. + r) / 5.); c = mix(c, uGrassB * vec3(1.2, .97, 1.2), step(.80, noise(q * .8 + 11.) + (r - .5) * .3) * .6);
        { vec2 s = q * 2.6 + 3., i = floor(s); float h = hash(i); if (h < .42) { vec2 d = fract(s) - .5 - (vec2(fract(h * 91.7), fract(h * 47.3)) - .5) * .5; float up = -(d.x + d.y) * .7071, side = (d.x - d.y) * .7071, fan = abs(side) - max(up + .10, 0.) * .5; if (up > -.10 && up < .16 + .10 * fract(side * 7.) && fan < .05) c *= up < -.02 ? .62 : 1.34; else if (up < -.06 && up > -.17 && abs(side) < .13) c *= .72; } } // tufts
        c = mix(c, mix(uGrassA * vec3(.92, .70, .72), uGrassA * vec3(1.15, .82, .72), step(.55, r)), step(.5, wear.g + (r - .5) * .5) * .75); // the floor of the wood
        if (m.r > .10) c = mix(c, mix(vec3(.46, .38, .19), vec3(.54, .45, .24), step(.5, r)), step(.5, m.r + (noise(q * .7 + 7.) - .5) * .62 + (r - .5) * .16)); c *= 1. + (blade > .86 ? .22 : blade < .10 ? -.22 : 0.);
        if (m.g > .16) c = mix(c, mix(vec3(.56, .44, .25), vec3(.64, .52, .31), step(.5, r + patches(q) * .3)), step(.5, m.g + (noise(q * .9) - .5) * .5 + (r - .5) * .16));
        if (m.b > .18) c = mix(c, mix(vec3(.24, .23, .22), vec3(.33, .32, .30), step(.5, noise(vec2(p.x + p.z * .6, p.z * 3.) * 1.4) + (r - .5) * .3)), step(.5, m.b + (noise(q * 1.1 + 3.) - .5) * .5 + (r - .5) * .12));
        if (m.r < .5 && hash(floor(g16 * .5) + 3.) > .9975) c = mix(vec3(.42, .41, .39), vec3(.56, .55, .52), step(.5, r)); // a pebble
        if (r > .9972 - uBloom * .009 && w < .3 && m.r < .6 && patches(q) > .43) { float f = hash(g16 + 9.); c = f < .4 ? vec3(.78, .64, .22) : f < .7 ? vec3(.78, .76, .70) : f < .87 ? vec3(.62, .22, .34) : vec3(.40, .28, .62); }
    } else if (uKind.x < 1.5) { c = mix(vec3(.34, .13, .06), vec3(.43, .18, .08), step(.5, patches(q) + (r - .5) * .3)); c = mix(c, vec3(.27, .10, .055), step(.68, noise(q * .8) + (r - .5) * .2)); if (r > .985) c *= .7; }
    else if (uKind.x > 3.5) { // Europa: bright old ice, and long rust-red cracks where the sea has come up
        c = mix(vec3(.56, .62, .68), vec3(.68, .74, .79), step(.5, patches(q) + (r - .5) * .3)); c = mix(c, vec3(.44, .52, .60), step(.68, noise(q * .8) + (r - .5) * .2)); if (r > .99) c *= 1.2;
        float k = min(crack(q, .09) , crack(vec2(q.x * .5 + q.y, q.y * .3 - q.x * .1) + 40., .12)) + (r - .5) * .16; if (k < .22) c = mix(vec3(.36, .22, .15), vec3(.46, .30, .21), step(.5, r)); else if (k < .62) c = mix(c, vec3(.58, .49, .43), .55);
    } else if (uKind.x > 2.5) { c = mix(vec3(.098, .092, .094), vec3(.142, .134, .134), step(.5, patches(q) + (r - .5) * .4)); c = mix(c, vec3(.068, .064, .070), step(.64, noise(q * .8) + (r - .5) * .2)); if (r > .993) c = vec3(.42, .38, .34); else if (r > .975) c *= .6; } // a small world in the belt: coal and a few grains of metal
    else { c = mix(vec3(.27, .265, .26), vec3(.35, .345, .335), step(.5, patches(q) + (r - .5) * .4)); c = mix(c, vec3(.21, .205, .21), step(.66, noise(q * .8) + (r - .5) * .2)); if (r > .988) c *= .7; }
    if (!white && n.y >= .80 && uKind.x < .5 && p.y < .03 && p.y < -.02 + (noise(q * 2.) - .5) * .1) c = mix(vec3(.50, .40, .22), vec3(.58, .48, .28), step(.55, r)) * (p.y < -.13 ? .72 : 1.);
    if (uWet > .02 && !white) { c *= 1. - .22 * uWet; if (path && noise(q * 1.7) > .62) c = mix(c, vec3(.20, .26, .33), .55 * uWet); if (hash(g16 * .5 + floor(uTime * 7.)) > 1. - .004 * uWet) c *= 1.7; }
    vec3 nn = n; if (uKind.x > .5 && !path) { bool soft = uKind.x == 1. || uKind.x > 3.5; vec2 k = pit(q, 7., .62) * (soft ? .55 : 1.); if (!soft) k += pit(q + 31., 2.7, .5) * .8; if (dot(k, k) > .0001) { nn = normalize(n + vec3(k.x, 0., k.y)); c *= .84; } }
    vec3 o = lit(c, p, nn, 0., .3);
    if (uGrid.z > 0. && inside.x * inside.y > .5) { // where the thing in hand may stand
        float t = texelFetch(uCells, ivec2(floor(p.xz)), 0).r * 255., near = 1. - smoothstep(uGrid.z * .55, uGrid.z, distance(floor(p.xz) + .5, uGrid.xy)); vec2 f = fract(p.xz), e = min(f, 1. - f); float corner = step(min(e.x, e.y), .07) * step(max(e.x, e.y), .26);
        if (near > .02) { if (t > 1.5) o = mix(o, vec3(.72, .13, .09), near * (fract((g16.x + g16.y) / 6.) < .34 ? .62 : .16)); else if (t > .5) o = mix(o, vec3(.60, .98, .14), near * max(corner * .95, uGrid.z > 99. ? .42 : .20)); }
    }
    if (uRing.z > 0.) { vec2 d = p.xz - uRing.xy; float r = length(d), run = atan(d.y, d.x) * uRing.z; if (r < uRing.z) o = mix(o, vec3(.96, .70, .34), .13); if (abs(r - uRing.z) < .075 || abs(r - uRing.z) < .19 && fract(run * .8) < .22) o = vec3(1.0, .74, .34); } // how far a building reaches
    if (uMark.z > uMark.x) { vec2 h = (uMark.zw - uMark.xy) * .5, d = abs(p.xz - uMark.xy - h) - h; float s = max(d.x, d.y), run = d.x > d.y ? p.z : p.x; if (s > .10 && s < .235) { bool near = min(abs(d.x), abs(d.y)) < .24 + .55 && d.x > -.55 && d.y > -.55; if (near || fract(run * 1.25 + uTime * uKind.w) < .5) o = vec3(.60, 1.02, .10); } else if (s <= .10) o = mix(o, vec3(.60, 1.02, .10), .10); }
    oColor = vec4(o, 0.); oEdge = vec4(n * .5 + .5, .0);
}`;
const WAVES = /* glsl */`
in vec3 vAt; layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oEdge; uniform sampler2D uDeep; uniform vec4 uKind; uniform float uLow, uCalm;
void main() {
    vec3 p = vAt; float t = floor(uTime * 6.) / 6.; vec2 q = floor(p.xz * 14.) / 14.; float w = noise(vec2(q.x * 1.5 + q.y * .3, q.y * 4.2 - t * .5)) + .5 * noise(vec2(q.x * 3., q.y * 9. + t * .9)) - uCalm * .5, d = ${WATER.toFixed(2)} - uLow - (texture(uDeep, (q + ${OUT}.) / ${S}.).r * 1.2 - 1.), wob = noise(q * 1.7 + vec2(t * .22, -t * .16));
    vec3 c = mix(vec3(.07, .20, .29), vec3(.12, .31, .40), step(.72, w)); c = mix(c, vec3(.19, .40, .43), step(d, .26 + (w - .7) * .16) * .55); c = mix(c, vec3(.45, .66, .74), step(1.12, w)); c = mix(c, vec3(.9), step(1.30, w));
    float beat = .15 + .07 * sin(t * .8 + wob * 9.); if (d < (.035 + wob * .06) * (1. - uLow * 1.7)) c = vec3(.74, .84, .86); else if (abs(d - beat) < .014 && noise(q * 3.1) > .42) c = vec3(.55, .72, .77);
    if (uKind.z > 0. && uSnow > .3) { float ice = d - (uSnow - .3) * uKind.z * (.30 + .5 * noise(q * .7)); if (ice < 0.) { c = mix(vec3(.58, .71, .82), vec3(.70, .82, .92), step(.55, noise(q * 2.3))); if (abs(noise(q * 1.4 + 5.) - .5) < .02 || ice > -.02) c = vec3(.88, .94, 1.); } }
    oColor = vec4(lit(c, p, vec3(0, 1, 0), 0., .6), 0.); oEdge = vec4(.5, 1., .5, 0.);
}`;
const data = (w, h, format, soft) => { const t = new THREE.DataTexture(new Uint8Array(w * h * (format === THREE.RGBAFormat ? 4 : format === THREE.RGFormat ? 2 : 1)), w, h, format); t.minFilter = t.magFilter = soft ? THREE.LinearFilter : THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };

export function createGround(px) {
    const wide = new Float32Array((S + 1) ** 2), smooth = new Float32Array((FINE + 1) ** 2), fine = new Float32Array((FINE + 1) ** 2), aim = new Float32Array(W * W), floor = new Float32Array(W * W), aim2 = new Float32Array(W * W), floor2 = new Float32Array(W * W), now = new Float32Array(W * W), under = new Float32Array(W * W);
    const map = data(S, S, THREE.RGBAFormat, true), worn = data(W, W, THREE.RGFormat, true), cells = data(N, N, THREE.RedFormat, false), deep = data(S * 2 + 1, S * 2 + 1, THREE.RedFormat, true); let L = null, moving = false, slow = 0, frost = 0;
    const own = { uMap: { value: map }, uWorn: { value: worn }, uCells: { value: cells }, uDeep: { value: deep }, uKind: { value: new THREE.Vector4(0, 0, 0, .6) }, uMark: { value: new THREE.Vector4(0, 0, -1, -1) }, uRing: { value: new THREE.Vector4(0, 0, 0, 0) }, uGrid: { value: new THREE.Vector4(0, 0, 0, 0) }, uGrassA: { value: new THREE.Vector3() }, uGrassB: { value: new THREE.Vector3() }, uBloom: { value: 0 }, uLow: { value: 0 }, uCalm: { value: 0 } };
    // The map itself in half cells, everything beyond in whole ones.
    const a1 = FINE + 1, inner = a1 * a1, a2 = S + 1, at = new Float32Array((inner + a2 * a2) * 3), no = new Int8Array((inner + a2 * a2) * 4), idx = []; for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) { const a = j * a1 + i, b = a + 1, c = a + a1, d = c + 1; if (i + j & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { if (i >= OUT && i < OUT + N && j >= OUT && j < OUT + N) continue; const a = inner + j * a2 + i, b = a + 1, c = a + a2, d = c + 1; idx.push(a, c, b, b, c, d); }
    const shape = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(at, 3), nor = new THREE.BufferAttribute(no, 4, true); shape.setAttribute('position', pos); shape.setAttribute('normal', nor); shape.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    const mesh = new THREE.Mesh(shape, px.common('in vec3 position; in vec4 normal; uniform mat4 uView; out vec3 vAt, vN; void main() { vAt = position; vN = normal.xyz; gl_Position = uView * vec4(position, 1.); }', GROUND, own)), sea = new THREE.PlaneGeometry(S, S); sea.rotateX(-Math.PI / 2); sea.translate(N / 2, WATER, N / 2);
    const water = new THREE.Mesh(sea, px.common('in vec3 position; uniform mat4 uView; uniform float uLow; out vec3 vAt; void main() { vAt = position - vec3(0., uLow, 0.); gl_Position = uView * vec4(vAt, 1.); }', WAVES, own)); const mist = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2).translate(N / 2, -3, N / 2), px.common('in vec3 position; uniform mat4 uView; void main() { gl_Position = uView * vec4(position, 1.); }', 'layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oEdge; void main() { oColor = vec4(uFog, 0.); oEdge = vec4(.5, 1., .5, 0.); }')); mesh.add(mist); // the last of the land sinks into this
    for (const o of [mesh, water, mist]) { o.frustumCulled = false; o.matrixAutoUpdate = false; }

    // Beyond the edge the map is seen as in a mirror; only the line of the coast goes on the way it was going.
    const back = i => i < 0 ? -i : i > N ? 2 * N - i : i, cell = i => i < 0 ? -1 - i : i >= N ? 2 * N - 1 - i : i, coast = new Float32Array(N + 1); let slope = 0;
    function shoreline() { let a = -1, b = -1; for (let i = 0; i <= N; i++) { coast[i] = -99; if (L.y[i] > -.5) continue; let j = 0; while (j < N && L.y[j * (N + 1) + i] < -.5) j++; coast[i] = j; if (a < 0) a = i; b = i; } slope = b > a ? (coast[b] - coast[a]) / (b - a) : 0; if (a < 0) { coast.fill(-9); return; } for (let i = a - 1; i >= 0; i--) coast[i] = Math.min(-.5, coast[i + 1] - slope); for (let i = b + 1; i <= N; i++) coast[i] = Math.min(-.5, coast[i - 1] + slope); }
    const inland = (i, j) => j - (i < 0 ? coast[0] + slope * i : i > N ? coast[N] + slope * (i - N) : coast[i]); // how far south of the coast
    const high = (i, j) => { const y = L.y[back(j) * (N + 1) + back(i)]; if (!L.coast || i >= 0 && j >= 0 && i <= N && j <= N) return y; const k = Math.max(0, Math.min(1, (inland(i, j) + 3.2) / 4.6)); return Math.max(y, back(j) < 26 ? .12 : -9) * k - (1 - k) * 1.5; };
    const kindAt = (i, j) => { const k = L.kind[cell(j) * N + cell(i)]; if (!L.coast || i >= 0 && j >= 0 && i < N && j < N) return k; const d = inland(i, j); return d < 0 ? KIND.deep : d < 1.6 ? KIND.shore : k === KIND.deep || k === KIND.water && back(j) < 26 ? KIND.grass : k; };
    function set(land, T) {
        L = land; if (L.coast) shoreline(); const v = map.image.data, k = own.uKind.value; k.x = { earth: 0, mars: 1, belt: 3, europa: 4 }[T.body] ?? 2; k.z = frost = T.site?.climate === 'cold' ? 1 : T.site?.climate === 'mild' ? .35 : 0; water.visible = T.body === 'earth' && (L.river || L.coast);
        for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) wide[j * a2 + i] = high(i - OUT, j - OUT);
        for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const q = (j * S + i) * 4, K = kindAt(i - OUT, j - OUT); v[q] = K === KIND.dry ? 255 : 0; v[q + 1] = K === KIND.sand ? 255 : K === KIND.shore ? 90 : 0; v[q + 2] = K === KIND.rock ? 255 : 0; } map.needsUpdate = true;
        // Half cells, rounded so that hills and banks have no corners.
        const h = (i, j) => wide[(j + OUT) * a2 + i + OUT]; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const q = j * 2 * a1 + i * 2, rim = j === 0 || j === N, side = i === 0 || i === N; smooth[q] = h(i, j); if (i < N) smooth[q + 1] = rim ? (h(i, j) + h(i + 1, j)) / 2 : (9 * (h(i, j) + h(i + 1, j)) - h(i - 1, j) - h(i + 2, j)) / 16; if (j < N) smooth[q + a1] = side ? (h(i, j) + h(i, j + 1)) / 2 : (9 * (h(i, j) + h(i, j + 1)) - h(i, j - 1) - h(i, j + 2)) / 16; }
        for (let j = 1; j < FINE; j += 2) for (let i = 1; i < FINE; i += 2) { const q = j * a1 + i; smooth[q] = (smooth[q - 1] + smooth[q + 1] + smooth[q - a1] + smooth[q + a1]) / 4; }
        const D = deep.image.data, n = S * 2 + 1; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / 2 - OUT, z = j / 2 - OUT, y = x >= 0 && z >= 0 && x <= N && z <= N ? smooth[z * 2 * a1 + x * 2] : far(x, z); D[j * n + i] = Math.max(0, Math.min(255, Math.round((y + 1) / 1.2 * 255))); } deep.needsUpdate = true;
        for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) { const q = inner + j * a2 + i, o = q * 3, e = q * 4, x = i - OUT, z = j - OUT; at[o] = x; at[o + 1] = wide[j * a2 + i]; at[o + 2] = z; normal(e, wide[j * a2 + Math.max(0, i - 1)] - wide[j * a2 + Math.min(S, i + 1)], wide[Math.max(0, j - 1) * a2 + i] - wide[Math.min(S, j + 1) * a2 + i], 2); }
        now.fill(0); under.fill(0); level([]);
    }
    function normal(e, dx, dz, run) { const l = 127 / Math.sqrt(dx * dx + dz * dz + run * run); no[e] = dx * l; no[e + 1] = run * l; no[e + 2] = dz * l; }
    const far = (x, z) => { const u = Math.max(0, Math.min(S - .001, x + OUT)), v = Math.max(0, Math.min(S - .001, z + OUT)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, q = j * a2 + i; return (wide[q] * (1 - f) + wide[q + 1] * f) * (1 - g) + (wide[q + a2] * (1 - f) + wide[q + a2 + 1] * f) * g; };
    // The same for a thing in a Lot: reads x and z at d[o] and d[o + 2] and writes the height between them.
    function lay(d, o) { d[o + 1] = y(d[o], d[o + 2]); }
    function y(x, z) { if (x < 0 || z < 0 || x >= N || z >= N) return far(x, z); const u = x * 2, v = z * 2, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, q = j * a1 + i; return (fine[q] * (1 - f) + fine[q + 1] * f) * (1 - g) + (fine[q + a1] * (1 - f) + fine[q + a1 + 1] * f) * g; }
    const before = (x, z) => { const i = Math.max(0, Math.min(FINE, Math.round(x * 2))), j = Math.max(0, Math.min(FINE, Math.round(z * 2))); return smooth[j * a1 + i]; };
    function level(list) {
        fine.set(smooth); for (const p of list) { const reach = 1.4, i0 = Math.max(1, Math.floor((p.x0 - reach) * 2)), i1 = Math.min(FINE - 1, Math.ceil((p.x1 + reach) * 2)), j0 = Math.max(1, Math.floor((p.z0 - reach) * 2)), j1 = Math.min(FINE - 1, Math.ceil((p.z1 + reach) * 2)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * a1 + i; if (smooth[q] < -.02) continue; const dx = Math.max(p.x0 - i / 2, 0, i / 2 - p.x1), dz = Math.max(p.z0 - j / 2, 0, j / 2 - p.z1), d = Math.sqrt(dx * dx + dz * dz), k = d <= .15 ? 1 : d >= reach ? 0 : 1 - (d - .15) / (reach - .15); if (k > 0) fine[q] += (p.y - fine[q]) * k * k * (3 - 2 * k); } }
        for (let j = 0; j <= FINE; j++) for (let i = 0; i <= FINE; i++) { const q = j * a1 + i, o = q * 3; at[o] = i / 2; at[o + 1] = fine[q]; at[o + 2] = j / 2; const l = i ? fine[q - 1] : far(-.5, j / 2), r = i < FINE ? fine[q + 1] : far(N + .5, j / 2), u = j ? fine[q - a1] : far(i / 2, -.5), d = j < FINE ? fine[q + a1] : far(i / 2, N + .5); normal(q * 4, l - r, u - d, 1); } pos.needsUpdate = nor.needsUpdate = true;
    }
    const blot = (to, x, z, r, k) => { const X = x * PER, Z = z * PER, R = r * PER; for (let j = Math.max(0, Math.floor(Z - R)); j <= Math.min(W - 1, Z + R); j++) for (let i = Math.max(0, Math.floor(X - R)); i <= Math.min(W - 1, X + R); i++) { const d = Math.hypot(i + .5 - X, j + .5 - Z) / R; if (d >= 1) continue; const v = k * (d < .35 ? 1 : 1 - (d - .35) / .65); const q = j * W + i; if (v > to[q]) to[q] = v; } };
    const dab = (x, z, r, k) => blot(aim2, x, z, r, k); dab.shade = (x, z, r, k) => { const X = x * PER, Z = z * PER, R = r * PER; for (let j = Math.max(0, Math.floor(Z - R)); j <= Math.min(W - 1, Z + R); j++) for (let i = Math.max(0, Math.floor(X - R)); i <= Math.min(W - 1, X + R); i++) { const d = Math.hypot(i + .5 - X, j + .5 - Z) / R; if (d < 1) floor2[j * W + i] = Math.min(1, floor2[j * W + i] + k * (1 - d)); } };
    function* wear(fn, atOnce) { aim2.fill(0); floor2.fill(0); yield* fn(dab); aim.set(aim2); floor.set(floor2); moving = true; if (atOnce) { now.set(aim); under.set(floor); paint(); moving = false; } }
    function paint() { const v = worn.image.data; for (let i = 0; i < W * W; i++) { v[i * 2] = now[i] * 255; v[i * 2 + 1] = under[i] * 255; } worn.needsUpdate = true; }
    // New paths take half a minute to show, old ones go more slowly.
    function step(dt, light) {
        const g = light.grass, thirst = (light.low || 0) * .75, dry = (a, b) => a + (b - a) * thirst; own.uGrassA.value.set(dry(g[0], .31), dry(g[1], .25), dry(g[2], .11)); own.uGrassB.value.set(dry(g[3], .43), dry(g[4], .36), dry(g[5], .17)); own.uLow.value = (light.low || 0) * .48; own.uKind.value.z = Math.max(frost, (light.ice || 0) * 2.1); own.uBloom.value = light.season === 0 ? Math.sin(Math.min(1, light.part * 1.4) * Math.PI) : light.season === 1 ? .12 : 0; own.uKind.value.w = light.still ? 0 : .6; if (!moving) return; slow += dt; if (slow < .4) return;
        let still = true; const up = slow * .06, down = slow * .022; slow = 0; for (let i = 0; i < W * W; i++) { const a = aim[i] - now[i], b = floor[i] - under[i]; if (a > .004 || a < -.004) { now[i] += a > up ? up : a < -down ? -down : a; still = false; } if (b > .004 || b < -.004) { under[i] += b > up ? up : b < -up ? -up : b; still = false; } } paint(); if (still) moving = false;
    }
    return {
        mesh, water, uniforms: own, set, level, y, lay, before, wear, step, wet: (x, z) => (x < 0 || z < 0 || x > N || z > N ? far(x, z) : before(x, z)) < WATER - .02, pave(k) { own.uKind.value.y = k; },
        cells(a) { if (!a) { own.uGrid.value.z = 0; return; } cells.image.data.set(a); cells.needsUpdate = true; own.uGrid.value.z = 11; }, at(x, z) { own.uGrid.value.x = x; own.uGrid.value.y = z; }, mark(b) { if (b) own.uMark.value.set(b.x0, b.z0, b.x1, b.z1); else own.uMark.value.set(0, 0, -1, -1); }, ring(x, z, r) { own.uRing.value.set(x, z, r, 0); },
        dispose() { for (const o of [mesh, water, mist]) { o.geometry.dispose(); o.material.dispose(); } for (const t of [map, worn, cells, deep]) t.dispose(); }
    };
}
