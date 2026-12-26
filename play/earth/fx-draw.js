// What the effects are drawn with: soft clouds (smoke, dust, fire), bright things (sparks, tracers, flashes), bands (missile trails, contrails, wakes) and
// marks on the ground (scorched earth, the glow of a fire, rings of dust, shadows of smoke). One draw call each. fx.js says what goes where and when.
//
// The clouds come from three films made with a small fluid simulation (tex/fx-*.webp): 36 frames each, and for every spot how thick it is, how much light gets there
// from the right, the left, above and below, and how hot it is. So smoke is lit by the real sun, and turns with it.
import * as THREE from './lib/three.js';
import { R } from './globe.js';
import { picture } from './assets.js';
import { SHARED_GLSL, withShared } from './shared.js';

const FRAMES = 36, PX = 128, BOOKS = ['smoke', 'blast', 'flame'];
let films = null;
// Reads the films once. The effects can be made before that; clouds show up as soon as the films are there.
export function loadFx() {
    return films ||= (async () => {
        const sheet = 6 * PX, light = new Uint8Array(PX * PX * 4 * FRAMES * BOOKS.length), body = new Uint8Array(PX * PX * 2 * FRAMES * BOOKS.length);
        for (let b = 0; b < BOOKS.length; b++) {
            const pic = await picture(`tex/fx-${BOOKS[b]}.webp`), w = pic.width, h = pic.height, page = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
            const ink = page.getContext('2d', { willReadFrequently: true }); ink.drawImage(pic, 0, 0); pic.close?.(); const px = ink.getImageData(0, 0, w, h).data;
            for (let f = 0; f < FRAMES; f++) for (let y = 0; y < PX; y++) {
                const X = f % 6 * PX, Y = (f / 6 | 0) * PX + y, across = sheet * 4, down = sheet * w * 4; let o = ((b * FRAMES + f) * PX + (PX - 1 - y)) * PX, i = (Y * w + X) * 4;
                for (let x = 0; x < PX; x++, o++, i += 4) { body[o * 2] = px[i]; light[o * 4] = px[i + across]; light[o * 4 + 1] = px[i + down]; light[o * 4 + 2] = px[i + down + across]; light[o * 4 + 3] = px[i + down * 2]; body[o * 2 + 1] = px[i + down * 2 + across]; }
            }
            await new Promise(go => setTimeout(go));
        }
        const make = (data, format) => { const t = new THREE.DataArrayTexture(data, PX, PX, FRAMES * BOOKS.length); t.format = format; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
        return { light: make(light, THREE.RGBAFormat), body: make(body, THREE.RGFormat) };
    })();
}

// ---- Shared pieces of shader.
const VERT = /* glsl */`precision highp float; precision highp int;\n` + SHARED_GLSL + /* glsl */`
vec3 bendAny(vec3 p, vec3 v, vec3 up) { float h = dot(v, p); return up * h + bendWay(p, v - p * h, up); }
// The light a soft thing in the air stands in: from the sun (or moon) and from the sky.
vec3 keyLight(vec3 p) { return uSunColor * .3183 * mix(dayAt(p), 1., uNear) * mix(1., cloudShade(p), .8); }
vec3 skyLight(vec3 p) { return uSky * .42 * mix(.12 + .88 * dayAt(p), 1., uNear); }
`;
const NOISE = /* glsl */`
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * .5 + noise(p * 2.03 + 7.1) * .25 + noise(p * 4.1 + 3.7) * .15 + noise(p * 8.3 + 1.9) * .1; }
`;
// Colour is worked out in full light, then put through the same film as everything else, and only then thinned by how much of it there is.
const END = /* glsl */`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
const FIRE = /* glsl */`vec3 fire(float e) { return (vec3(1.) - exp(-e * vec3(3.4, .82, .13))) * (1.1 + 2.1 * min(e, 1.)); }`;
const material = (uniforms, vertexShader, fragmentShader) => new THREE.ShaderMaterial({ uniforms: withShared(uniforms), vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide });
function copies(base, most, names) {
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    const at = {}; for (const [name, size] of Object.entries(names)) { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); at[name] = a; }
    g.instanceCount = 0; return { g, at };
}
const mesh = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.matrixAutoUpdate = false; return o; };
const quad = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

// ---- Clouds. They are moved here (every place follows from where it began, so nothing has to be stepped), sorted from far to near, and sent to the card.
const W = 40, X = 0, ALT = 3, VX = 4, TX = 8, LIFE = 13, S0 = 14, S1 = 15, DRAG = 16, FALL = 17, ROLL = 18, SPIN = 19, BOOK = 20, F0 = 21, F1 = 22, CR = 23, SEE = 26, HEAT = 27, UNDER = 28, FLOOR = 29, IN = 30, OUT = 31, COOL = 32, C1 = 33, PULL = 36, LOOP = 37;
const BUCKETS = 2048, AWAY = 65535, roll = (a, b) => a + (b - a) * Math.random();
export function createClouds({ most, rich }) {
    const { g, at } = copies(quad(), most, { aAt: 4, aLook: 4, aTint: 4, aMore: 4 }), uniforms = { uLight: { value: null }, uBody: { value: null } };
    const all = new Float32Array(most * W), born = new Float64Array(most), keys = new Uint16Array(most), where = new Float32Array(most * 5), sums = new Int32Array(BUCKETS + 1);
    const m = material(uniforms, VERT + /* glsl */`
        attribute vec4 aAt, aLook, aTint, aMore;        // place and height; size, roll, frame, strength; colour and heat; ground below, light from below, last frame, how far it is pulled towards us
        varying vec2 vUv; varying vec4 vTint; varying vec3 vKey, vAmb, vLow, vThin, vGlow, vDir, vUnder; varying float vA, vSoft; flat varying vec2 vPage; varying float vMix;
        void main() {
            vec3 p = normalize(aAt.xyz), up, at = bendAt(p, aAt.w, up); vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), high = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
            float c = cos(aLook.y), s = sin(aLook.y); vec3 x = right * c + high * s, y = high * c - right * s, z = uEye - at; float far = length(z); z /= max(far, 1e-4);
            vec3 way = (x * position.x + y * position.y) * aLook.x, key = bendAny(p, uKey, up); vDir = vec3(dot(key, x), dot(key, y), dot(key, z));
            vUv = position.xy * .5 + .5; vTint = aTint; vA = aLook.w * smoothstep(.12, 1., far / max(aLook.x, 1e-4) * .5);
            float page = floor(aLook.z); vPage = vec2(page, min(page + 1., aMore.z)); vMix = aLook.z - page;
            vKey = keyLight(p); vAmb = skyLight(p); vAmb = mix(vAmb, vec3(dot(vAmb, vec3(.35, .5, .15))), .6); vLow = uGround * vAmb * 1.4; vUnder = vec3(1.9, .62, .13) * aMore.y;
            airTo(at, p, up, vThin, vGlow);
            float rise = dot(way, up); vSoft = (aAt.w + rise - aMore.x) / max(aLook.x * .55, .01);
            gl_Position = projectionMatrix * viewMatrix * vec4(at + way, 1.);
            vec4 near = projectionMatrix * viewMatrix * vec4(at + way + z * min(aLook.x * aMore.w, far * .6), 1.); gl_Position.z = near.z / near.w * gl_Position.w;
            if (vA < .004) gl_Position = vec4(2., 2., 2., 1.);
        }`, /* glsl */`precision highp float; precision highp sampler2DArray;
        uniform sampler2DArray uLight, uBody; varying vec2 vUv; varying vec4 vTint; varying vec3 vKey, vAmb, vLow, vThin, vGlow, vDir, vUnder; varying float vA, vSoft; flat varying vec2 vPage; varying float vMix;
        ${FIRE}
        void main() {
            ${rich ? 'vec4 l = mix(texture(uLight, vec3(vUv, vPage.x)), texture(uLight, vec3(vUv, vPage.y)), vMix); vec2 b = mix(texture(uBody, vec3(vUv, vPage.x)).rg, texture(uBody, vec3(vUv, vPage.y)).rg, vMix);' : 'vec4 l = texture(uLight, vec3(vUv, vPage.x)); vec2 b = texture(uBody, vec3(vUv, vPage.x)).rg;'}
            // The thin parts go first, so a cloud frays instead of fading like a picture.
            float worn = (1. - vA) * .42, a = clamp((b.r - worn) / (1.02 - worn), 0., 1.); a = min(a * 1.12, 1.) * min(vA * 1.35, 1.) * smoothstep(0., 1., vSoft);
            if (a < .003) discard;
            vec3 q = vDir * vDir; float mean = dot(l, vec4(.25)), side = vDir.x > 0. ? l.r : l.g, high = vDir.y > 0. ? l.b : l.a, face = vDir.z > 0. ? .30 + .85 * mean : .16 + .34 * mean + .55 * (1. - b.r);
            float lit = (q.x * side + q.y * high + q.z * face) * 1.12;
            vec3 col = vTint.rgb * (vKey * lit + vAmb * (.26 + .82 * l.b) + vLow * (.15 + .8 * l.a)) + vUnder * vTint.rgb * (.25 + 1.5 * l.a * l.a);
            float e = b.g * b.g * vTint.w; vec3 burn = fire(e) * step(.002, e); float glow = min(e * 1.6, 1.), firm = smoothstep(0., .5, vSoft);
            float body = max(a, glow * firm); col = (col * a * (1. - glow * .7) + burn * firm) / max(body, 1e-3);
            gl_FragColor = vec4(col * vThin + vGlow, 1.);
            ${END}
            gl_FragColor.rgb *= body; gl_FragColor.a = body;
        }`);
    const o = mesh(g, m, 60); let alive = 0, live = false; o.visible = false;
    loadFx().then(f => { uniforms.uLight.value = m.uniforms.uLight.value = f.light; uniforms.uBody.value = m.uniforms.uBody.value = f.body; live = true; }).catch(e => console.warn('fx', e));
    return {
        mesh: o, get count() { return alive; }, get room() { return 1 - alive / most; }, clear() { alive = 0; g.instanceCount = 0; o.visible = false; },
        // One puff. x, y, z is a place, `alt` its height over the sea; vx, vy, vz is how it is thrown, in tiles a second and the planet's axes; `floor` the ground there.
        put(k, now, x, y, z, alt, vx, vy, vz, floor, wind, big = 1, see = 1) {
            if (alive >= most) return -1;
            const i = alive++, o = i * W; born[i] = now;
            all[o] = x; all[o + 1] = y; all[o + 2] = z; all[o + ALT] = alt; all[o + VX] = vx; all[o + VX + 1] = vy; all[o + VX + 2] = vz;
            const up = k.rise * roll(.8, 1.2), blow = k.wind * roll(.8, 1.2); all[o + TX] = wind.x * blow + x * up; all[o + TX + 1] = wind.y * blow + y * up; all[o + TX + 2] = wind.z * blow + z * up;
            all[o + LIFE] = roll(k.life[0], k.life[1]); const s = roll(.85, 1.15) * big; all[o + S0] = k.size[0] * s; all[o + S1] = k.size[1] * s; all[o + DRAG] = k.drag; all[o + FALL] = k.fall;
            all[o + ROLL] = k.turns ? roll(-Math.PI, Math.PI) : roll(-.12, .12); all[o + SPIN] = k.turns ? roll(-k.turns, k.turns) : 0; all[o + BOOK] = k.book * FRAMES; all[o + F0] = k.loop ? roll(0, 35) : k.film[0]; all[o + F1] = k.film[1];
            const shade = roll(.88, 1.12); for (let c = 0; c < 3; c++) { all[o + CR + c] = k.color[c] * shade; all[o + C1 + c] = k.last[c] * shade; }
            all[o + SEE] = k.see * see; all[o + HEAT] = k.heat; all[o + COOL] = k.cool; all[o + UNDER] = k.under; all[o + FLOOR] = floor; all[o + IN] = k.fade[0]; all[o + OUT] = k.fade[1]; all[o + PULL] = k.pull; all[o + LOOP] = k.loop;
            return o;
        },
        // Changes to a puff that was just put: `o` is what put() gave back.
        dye(o, r, g, b) { if (o < 0) return; all[o + CR] *= r; all[o + CR + 1] *= g; all[o + CR + 2] *= b; all[o + C1] *= r; all[o + C1 + 1] *= g; all[o + C1 + 2] *= b; },
        lasting(o, by) { if (o >= 0) all[o + LIFE] *= by; }, warm(o, under) { if (o >= 0) all[o + UNDER] = under; },
        update(now, view) {
            if (!live) return;
            const e = view.camera.matrixWorld.elements, fx = -e[8], fy = -e[9], fz = -e[10], ex = view.eye.x, ey = view.eye.y, ez = view.eye.z, f = view.bend.f, wide = 1.35 * Math.tan(view.camera.fov * Math.PI / 360) * Math.hypot(1, view.camera.aspect), tiny = .0011, range = BUCKETS / Math.max(6, view.dist * 5);
            let shown = 0; sums.fill(0);
            for (let i = 0; i < alive; i++) {
                const o = i * W, t = now - born[i];
                if (t >= all[o + LIFE]) { alive--; if (i < alive) { all.copyWithin(o, alive * W, alive * W + W); born[i] = born[alive]; } i--; continue; }
                if (t < 0) { keys[i] = AWAY; continue; }
                const k = all[o + DRAG], q = (1 - Math.exp(-k * t)) / k, s = t - q; let x = all[o + X], y = all[o + X + 1], z = all[o + X + 2];
                const ox = all[o + VX] * q + all[o + TX] * s, oy = all[o + VX + 1] * q + all[o + TX + 1] * s, oz = all[o + VX + 2] * q + all[o + TX + 2] * s, h = ox * x + oy * y + oz * z; let alt = all[o + ALT] + h - all[o + FALL] * .5 * t * t;
                if (alt < all[o + FLOOR]) alt = all[o + FLOOR];
                x += (ox - x * h) / R; y += (oy - y * h) / R; z += (oz - z * h) / R;
                const n = i * 5; where[n] = x; where[n + 1] = y; where[n + 2] = z; where[n + 3] = alt;
                // Nearly where it will be drawn: good enough to leave out what is behind us and to put them in order.
                const rx = (x - f[0]) * R + x * alt - ex, ry = (y - f[1]) * R + y * alt - ey, rz = (z - f[2]) * R + z * alt - ez, deep = rx * fx + ry * fy + rz * fz, a = t / all[o + LIFE], grow = 1 - (1 - a) * (1 - a), size = all[o + S0] + (all[o + S1] - all[o + S0]) * grow; where[n + 4] = size;
                if (deep < -size || size < deep * tiny || (deep < 60 && Math.sqrt(Math.max(0, rx * rx + ry * ry + rz * rz - deep * deep)) > deep * wide + size * 2)) { keys[i] = AWAY; continue; }
                const b = Math.max(0, Math.min(BUCKETS - 1, (deep * range) | 0)); keys[i] = b; sums[b]++; shown++;
            }
            // Farthest first.
            let run = 0; for (let b = BUCKETS - 1; b >= 0; b--) { const c = sums[b]; sums[b] = run; run += c; }
            const A = at.aAt.array, L = at.aLook.array, T = at.aTint.array, M = at.aMore.array;
            for (let i = 0; i < alive; i++) {
                const b = keys[i]; if (b === AWAY) continue; const n = sums[b]++ * 4, o = i * W, w = i * 5, t = now - born[i], a = t / all[o + LIFE];
                A[n] = where[w]; A[n + 1] = where[w + 1]; A[n + 2] = where[w + 2]; A[n + 3] = where[w + 3];
                const fin = Math.min(1, a / all[o + IN]), out = a > all[o + OUT] ? 1 - (a - all[o + OUT]) / (1 - all[o + OUT]) : 1, loop = all[o + LOOP];
                L[n] = where[w + 4]; L[n + 1] = all[o + ROLL] + all[o + SPIN] * t; L[n + 2] = all[o + BOOK] + (loop > 0 ? (all[o + F0] + t * loop) % FRAMES : all[o + F0] + (all[o + F1] - all[o + F0]) * Math.pow(a, .8)); L[n + 3] = all[o + SEE] * fin * out * (2 - out);
                const c = Math.min(1, a * 1.6); for (let j = 0; j < 3; j++) T[n + j] = all[o + CR + j] + (all[o + C1 + j] - all[o + CR + j]) * c;
                T[n + 3] = all[o + HEAT] * Math.max(0, 1 - a * all[o + COOL]) * fin * (loop > 0 ? out : 1); M[n] = all[o + FLOOR]; M[n + 1] = all[o + UNDER] * Math.max(0, 1 - a * 1.5); M[n + 2] = all[o + BOOK] + FRAMES - 1; M[n + 3] = all[o + PULL];
            }
            g.instanceCount = shown; o.visible = shown > 0;
            if (shown) for (const k in at) { const a = at[k]; a.clearUpdateRanges(); a.addUpdateRange(0, shown * 4); a.needsUpdate = true; }
        },
        dispose() { g.dispose(); m.dispose(); }
    };
}

// ---- A ring of copies the card moves by itself: written once when they begin, and never touched again.
function ringOf(base, most, names, m, order) {
    const { g, at } = copies(base, most, names), list = Object.values(at), o = mesh(g, m, order); let next = 0, top = 0, low = 1e9, high = -1, until = -1; o.visible = false;
    return {
        g, at, mesh: o, clear() { for (const a of list) a.array.fill(0); top = next = 0; low = 1e9; high = -1; o.visible = false; g.instanceCount = 0; until = -1; },
        take(ends) { const i = next; next = (next + 1) % most; if (i >= top) top = i + 1; if (i < low) low = i; if (i > high) high = i; if (ends > until) until = ends; return i; },
        touch(i, ends) { if (i < low) low = i; if (i > high) high = i; if (i >= top) top = i + 1; if (ends > until) until = ends; },
        update(now) {
            if (high >= low) { for (const a of list) { a.clearUpdateRanges(); a.addUpdateRange(low * a.itemSize, (high - low + 1) * a.itemSize); a.needsUpdate = true; } low = 1e9; high = -1; }
            g.instanceCount = top; o.visible = top > 0 && now <= until;
        },
        dispose() { g.dispose(); m.dispose(); }
    };
}
// Time runs from when the effects were made, so 32 bits are enough to tell frames apart.
export const clock = { value: 0 };

// ---- Bright things: a streak between where it is and where it was a moment ago, or a round glow.
export const STREAK = 0, GLOW = 1, STAR = 2;
export function createSparks({ most }) {
    const m = material({ uNow: clock, uPixel: { value: .001 } }, VERT + /* glsl */`
        attribute vec4 aAt, aVel, aCol, aHow, aEnd;     // place and height; speed and birth; colour and life; size, streak (seconds), fall, drag; kind, ground below, how it dies, twinkle
        uniform float uNow, uPixel; varying vec2 vUv; varying vec3 vCol; flat varying float vKind, vTurn;
        vec3 spot(float t, out vec3 up) {
            vec3 p = normalize(aAt.xyz); float h = dot(aVel.xyz, p), k = max(aHow.w, 1e-3), q = (1. - exp(-k * t)) / k; vec3 side = aVel.xyz - p * h;
            float alt = max(aAt.w + h * q - .5 * aHow.z * t * t, aEnd.y); return bendAt(normalize(p + side * q / PLANET), alt, up);
        }
        void main() {
            float t = uNow - aVel.w, a = t / aCol.w; vUv = position.xy; vKind = aEnd.x; vTurn = fract(aVel.w * 97.13 + aAt.x * 431.7) * 6.283; vCol = vec3(0.);
            if (aCol.w <= 0. || t < 0. || a >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
            vec3 up, upB, A = spot(t, up); float far = distance(A, uEye), dim = pow(1. - a, max(aEnd.z, .01)); dim *= 1. - aEnd.w * fract(sin(dot(vec2(floor(uNow * 28.), aAt.x * 9e3), vec2(12.9898, 78.233))) * 43758.5453);
            vec3 thin, glow; airTo(A, normalize(aAt.xyz), up, thin, glow); vCol = aCol.rgb * dim * thin * (abs(aEnd.x - 1.) < .5 ? .26 + .74 * uNight : 1.);
            float size = aHow.x, least = far * uPixel * 1.1; if (size < least) { vCol *= size / least; size = least; }
            vec4 a4 = projectionMatrix * viewMatrix * vec4(A, 1.);
            if (aEnd.x < .5) {
                vec4 b4 = projectionMatrix * viewMatrix * vec4(spot(max(t - aHow.y, 0.), upB), 1.); float asp = projectionMatrix[1][1] / projectionMatrix[0][0];
                if (a4.w < .02 || b4.w < .02) { gl_Position = vec4(2., 2., 2., 1.); return; }
                vec2 d = a4.xy / a4.w - b4.xy / b4.w; d.x *= asp; float l = length(d); d = l > 1e-5 ? d / l : vec2(0., 1.); vec2 n = vec2(-d.y, d.x);
                vec4 c = position.y > 0. ? a4 : b4; float w = size * projectionMatrix[1][1] / c.w; vec2 off = n * position.x * w + d * position.y * w; off.x /= asp; gl_Position = c; gl_Position.xy += off * c.w;
            } else {
                gl_Position = a4; gl_Position.xy += vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * position.xy * size * (aEnd.x > 1.5 ? 1. : .8 + .4 * a);
                vec4 near = projectionMatrix * viewMatrix * vec4(A + (uEye - A) / far * min(size * .7, far * .5), 1.); gl_Position.z = near.z / near.w * gl_Position.w;
            }
        }`, /* glsl */`precision highp float; varying vec2 vUv; varying vec3 vCol; flat varying float vKind, vTurn;
        void main() {
            float r = length(vUv), v;
            if (vKind < .5) v = exp(-vUv.x * vUv.x * 5.) * smoothstep(1., .6, abs(vUv.y)) * (.35 + .65 * smoothstep(-1., .9, vUv.y));
            else if (vKind < 1.5) { v = max(1. - r, 0.); v = v * v * (.25 + .75 * v * v); }
            else { float a = atan(vUv.y, vUv.x), w = .62 + .10 * sin(a * 3. + vTurn) + .08 * sin(a * 7. - vTurn * 2.3) + .07 * sin(a * 13. + vTurn * 5.1); v = exp(-r * 6.5) * 1.6 + pow(max(1. - r / w, 0.), 2.) * .7; v *= smoothstep(1., .6, r); }
            vec3 c = vCol * v; if (max(c.r, max(c.g, c.b)) < .004) discard;
            gl_FragColor = vec4(c, 1.);
            ${END}
            gl_FragColor.a = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));
        }`); m.blendDst = THREE.OneMinusSrcColorFactor;        // light upon light comes nearer to white, and never darkens
    const ring = ringOf(quad(), most, { aAt: 4, aVel: 4, aCol: 4, aHow: 4, aEnd: 4 }, m, 62);
    return Object.assign(ring, {
        // `born` may lie ahead: it waits. `ease`: how fast it dims, `flick`: how much it twinkles.
        put(kind, born, x, y, z, alt, vx, vy, vz, r, g, b, life, size, streak = 0, fall = 0, drag = .01, floor = -9, ease = 1, flick = 0) {
            const i = ring.take(born + life) * 4, { aAt, aVel, aCol, aHow, aEnd } = ring.at; let a = aAt.array; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = alt; a = aVel.array; a[i] = vx; a[i + 1] = vy; a[i + 2] = vz; a[i + 3] = born;
            a = aCol.array; a[i] = r; a[i + 1] = g; a[i + 2] = b; a[i + 3] = life; a = aHow.array; a[i] = size; a[i + 1] = streak; a[i + 2] = fall; a[i + 3] = drag; a = aEnd.array; a[i] = kind; a[i + 1] = floor; a[i + 2] = ease; a[i + 3] = flick;
        },
        look(view) { m.uniforms.uPixel.value = 1 / (view.camera.projectionMatrix.elements[5] * view.height * .5); }
    });
}

// ---- Bands: pieces of a trail left in the air or on the water. They widen, drift and thin by themselves.
export const SMOKE = 0, VAPOUR = 1, WAKE = 2, SOOT = 3;
export function createBands({ most, heads }) {
    const base = new THREE.BufferGeometry(), cut = 3, P = [], I = []; for (let j = 0; j <= cut; j++) P.push(-1, j / cut, 0, 1, j / cut, 0); for (let j = 0; j < cut; j++) I.push(j * 2, j * 2 + 1, j * 2 + 3, j * 2, j * 2 + 3, j * 2 + 2);
    base.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); base.setIndex(I);
    const m = material({ uNow: clock, uPixel: { value: .001 } }, VERT + /* glsl */`
        attribute vec4 aA, aB, aWayA, aWayB, aHow, aAir;  // both ends: place and height, way and birth; first width, growth, life, kind; drift and distance run
        uniform float uNow, uPixel; varying vec2 vUv; varying vec3 vKey, vAmb, vThin, vGlow, vDir; varying float vOld, vRun, vSee; flat varying float vKind;
        void main() {
            float t = position.y, born = mix(aWayA.w, aWayB.w, t), age = max(uNow - born, 0.); vKind = aHow.w; vUv = vec2(position.x, t); bool flat1 = vKind > 1.5 && vKind < 2.5;
            if (aHow.z <= 0. || uNow - max(aWayA.w, aWayB.w) > aHow.z) { gl_Position = vec4(2., 2., 2., 1.); return; }
            vOld = age / aHow.z; vec3 pa = normalize(aA.xyz), pb = normalize(aB.xyz), p = normalize(mix(pa, pb, t)), way = normalize(mix(aWayA.xyz, aWayB.xyz, t)); float alt = mix(aA.w, aB.w, t);
            // A smooth line through both ends, not a corner at each.
            float len = distance(pa, pb), h = t * (1. - t); p = normalize(p + ((aWayA.xyz - p * dot(aWayA.xyz, p)) * (1. - t) - (aWayB.xyz - p * dot(aWayB.xyz, p)) * t) * h * len * .5);
            p = normalize(p + aAir.xyz * age / PLANET * (1. - exp(-age * .8)));
            vec3 up, at = bendAt(p, alt, up), to = uEye - at; float far = length(to); to /= far; way = bendAny(p, way, up);
            float wide = aHow.x + aHow.y * (flat1 ? age : sqrt(age)), least = far * uPixel * .8; vSee = 1.; if (wide < least) { vSee = wide / least; wide = least; }
            vec3 side = flat1 ? normalize(cross(up, way)) : normalize(cross(way, to) + 1e-5 * up);
            at += side * position.x * wide; vec3 key = bendAny(p, uKey, up); vDir = vec3(dot(key, side), dot(key, up), dot(key, to));
            vKey = keyLight(p); vAmb = skyLight(p); airTo(at, p, up, vThin, vGlow); vRun = aAir.w + t * len * PLANET;
            gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.);
            vec4 near = projectionMatrix * viewMatrix * vec4(at + to * min(flat1 ? .05 + far * .004 : wide, far * .5), 1.); gl_Position.z = near.z / near.w * gl_Position.w;
        }`, /* glsl */`precision highp float; varying vec2 vUv; varying vec3 vKey, vAmb, vThin, vGlow, vDir; varying float vOld, vRun, vSee; flat varying float vKind; ${NOISE} ${FIRE}
        void main() {
            float x = vUv.x, a, lit = 1.; vec3 c; if (vOld > 1.) discard; bool air = vKind > .5 && vKind < 1.5;
            if (vKind > 1.5 && vKind < 2.5) {
                // A wake: churned water in the middle, and two crests running off to the sides.
                float n = fbm(vec2(x * 5., vRun * 9.)), m = fbm(vec2(x * 9. + 3., vRun * 16.)), mid = smoothstep(.62 * (.35 + .65 * exp(-vOld * 3.)), .0, abs(x)) * exp(-vOld * 3.2) * smoothstep(.22 + vOld * .5, .75, n + .25);
                float arm = exp(-pow((abs(x) - .78) / .15, 2.)) * smoothstep(.36, .85, m * .6 + n * .5) * exp(-vOld * 2.6) * .5, inner = exp(-pow((abs(x) - .6) / .1, 2.)) * smoothstep(.45, .8, n) * exp(-vOld * 3.) * .35;
                a = clamp(mid + arm + inner, 0., 1.) * smoothstep(1., .45, vOld) * smoothstep(.05, .9, vRun); c = vec3(.86, .9, .92) * (vKey * max(vDir.y, .12) + vAmb * .9);
            } else {
                float n = fbm(vec2(x * 1.6 + 5., vRun * (air ? 1.6 : 5.) + x * .4)), edge = 1. - x * x; edge *= edge;
                a = edge * mix(1., smoothstep(.18 + vOld * .4, .62 + vOld * .3, n), air ? .55 : .85) * (1. - vOld) * (air ? .3 : .92);
                float round1 = sqrt(max(1. - x * x, 0.)); lit = .42 + .58 * clamp(vDir.x * x + vDir.y * .55 + vDir.z * round1 * .6 + .15 + (n - .5) * .7, 0., 1.);
                vec3 tint = vKind < .5 ? vec3(.80, .79, .77) : air ? vec3(.95) : vec3(.42, .41, .40); c = tint * (vKey * lit * 1.15 + vAmb * .75);
                float hot = vKind < .5 ? exp(-vOld * 60.) * edge : 0.; c += fire(hot * 2.) * step(.01, hot);
            }
            a *= vSee; if (a < .004) discard;
            gl_FragColor = vec4(c * vThin + vGlow, 1.);
            ${END}
            gl_FragColor.rgb *= a; gl_FragColor.a = a;
        }`);
    const ring = ringOf(base, most, { aA: 4, aB: 4, aWayA: 4, aWayB: 4, aHow: 4, aAir: 4 }, m, 58), { aA, aB, aWayA, aWayB, aHow, aAir } = ring.at, list = Object.values(ring.at);
    // The first `heads` pieces are the ones that still grow: one for each thing that leaves a trail just now.
    const slots = new Map(), free = [], state = new Float64Array(heads * 9), seen = new Uint32Array(heads); let turn = 1, next = heads;
    const reset = () => { slots.clear(); free.length = 0; for (let i = heads - 1; i >= 0; i--) free.push(i); next = heads; }; reset();
    const write = (i, s, now, x, y, z, alt, wx, wy, wz, w0, grow, life, kind, dx, dy, dz) => {
        const n = i * 4, o = s * 9; let a = aA.array; a[n] = state[o]; a[n + 1] = state[o + 1]; a[n + 2] = state[o + 2]; a[n + 3] = state[o + 3]; a = aB.array; a[n] = x; a[n + 1] = y; a[n + 2] = z; a[n + 3] = alt;
        a = aWayA.array; a[n] = state[o + 4]; a[n + 1] = state[o + 5]; a[n + 2] = state[o + 6]; a[n + 3] = state[o + 7]; a = aWayB.array; a[n] = wx; a[n + 1] = wy; a[n + 2] = wz; a[n + 3] = now;
        a = aHow.array; a[n] = w0; a[n + 1] = grow; a[n + 2] = life; a[n + 3] = kind; a = aAir.array; a[n] = dx; a[n + 1] = dy; a[n + 2] = dz; a[n + 3] = state[o + 8]; ring.touch(i, now + life);
    };
    const begin = (s, now, x, y, z, alt, wx, wy, wz) => { const o = s * 9; state[o] = x; state[o + 1] = y; state[o + 2] = z; state[o + 3] = alt; state[o + 4] = wx; state[o + 5] = wy; state[o + 6] = wz; state[o + 7] = now; };
    const after = () => { const i = next++; if (next >= most) next = heads; return i; }, wipe = ring.clear;
    const end = (s, key) => {
        if (seen[s] === turn) return; const n = s * 4;
        if (aHow.array[n + 2] > 0) { const i = after(); for (const a of list) a.array.copyWithin(i * 4, n, n + 4); ring.touch(i, aWayB.array[n + 3] + aHow.array[n + 2]); }
        aHow.array[n + 2] = 0; ring.touch(s, 0); slots.delete(key); free.push(s);
    };
    return Object.assign(ring, {
        clear() { wipe(); reset(); },
        // Go on with the trail `key` (a number): it now reaches to this place, heading this way. `step` is how long a piece gets before the next begins, in tiles.
        pull(key, kind, now, x, y, z, alt, wx, wy, wz, step, w0, grow, life, dx = 0, dy = 0, dz = 0) {
            let s = slots.get(key); if (s === undefined) { if (!free.length) return; s = free.pop(); slots.set(key, s); begin(s, now, x, y, z, alt, wx, wy, wz); state[s * 9 + 8] = 0; }
            seen[s] = turn; const o = s * 9, gone = Math.hypot((x - state[o]) * R, (y - state[o + 1]) * R, (z - state[o + 2]) * R, alt - state[o + 3]);
            if (gone > step * 30) { begin(s, now, x, y, z, alt, wx, wy, wz); return; }
            if (gone < 1e-4) return;
            if (gone < step) { write(s, s, now, x, y, z, alt, wx, wy, wz, w0, grow, life, kind, dx, dy, dz); return; }
            write(after(), s, now, x, y, z, alt, wx, wy, wz, w0, grow, life, kind, dx, dy, dz); state[o + 8] += gone; begin(s, now, x, y, z, alt, wx, wy, wz); aHow.array[s * 4 + 2] = 0; ring.touch(s, 0);
        },
        // Trails nobody went on with since the last call have ended: their last piece is laid down like the others.
        settle() { slots.forEach(end); turn++; },
        look(view) { m.uniforms.uPixel.value = 1 / (view.camera.projectionMatrix.elements[5] * view.height * .5); }
    });
}

// ---- Marks on the ground: a disc that follows the land, from the height in its middle and at eight points of its rim.
export const SCORCH = 0, POOL = 1, WAVE = 2, SHADE = 3, FOAM = 4, SCAR = 5;
export function createStains({ most }) {
    const base = new THREE.BufferGeometry(), P = [0, 0, 0], I = [], round = 24, rings = [.3, .65, 1];
    rings.forEach((r, j) => { for (let i = 0; i < round; i++) { P.push(Math.cos(i / round * Math.PI * 2) * r, Math.sin(i / round * Math.PI * 2) * r, 0); const a = 1 + j * round + i, b = 1 + j * round + (i + 1) % round; if (j) I.push(a - round, a, b, a - round, b, b - round); else I.push(0, a, b); } });
    base.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); base.setIndex(I);
    const m = material({ uNow: clock }, VERT + /* glsl */`
        attribute vec4 aAt, aH0, aH1, aHow, aCol, aEnd;  // place and height; heights round the rim; size, last size, birth, life; colour and strength; kind, turn, fade in, twinkle
        uniform float uNow; varying vec2 vUv; varying vec4 vCol; varying vec3 vThin, vGlow, vKey, vAmb; varying float vOld, vSeed; flat varying float vKind;
        float rim(float i) { return i < 3.5 ? aH0[int(i + .5)] : aH1[int(i + .5) - 4]; }
        void main() {
            float t = uNow - aHow.z, a = t / aHow.w; vKind = aEnd.x; vOld = a; vUv = position.xy; vSeed = aEnd.y * 17.;
            if (aHow.w <= 0. || t < 0. || a >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
            float s = mix(aHow.x, aHow.y, 1. - pow(1. - a, 2.4)), most = max(aHow.x, aHow.y), r = length(position.xy), q = r > 0. ? mod(atan(position.y, position.x) / 6.2831853 * 8. + 8., 8.) : 0., i = floor(q);
            vec3 p = normalize(aAt.xyz), n = normalize(vec3(0., 1., 0.) - p * p.y), e = cross(n, p); float h = mix(aAt.w, mix(rim(i), rim(mod(i + 1., 8.)), q - i), r * s / max(most, 1e-4));
            vec3 up, at = bendAt(normalize(p + (e * position.x + n * position.y) * s / PLANET), h, up), to = uEye - at; float far = length(to); to /= far;
            vCol = aCol; vCol.a *= min(1., t / max(aEnd.z, .001)) * (1. - aEnd.w * fract(sin(dot(vec2(floor(uNow * 14.), aAt.x * 9e3), vec2(12.9898, 78.233))) * 43758.5453));
            airTo(at, p, up, vThin, vGlow); vKey = keyLight(p) * max(dot(bendAny(p, uKey, up), up), 0.); vAmb = skyLight(p);
            gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); vec4 near = projectionMatrix * viewMatrix * vec4(at + to * min(.06 + s * .12 + far * .004, far * .5), 1.); gl_Position.z = near.z / near.w * gl_Position.w;
        }`, /* glsl */`precision highp float; varying vec2 vUv; varying vec4 vCol; varying vec3 vThin, vGlow, vKey, vAmb; varying float vOld, vSeed; flat varying float vKind; uniform float uNight; ${NOISE}
        void main() {
            float r = length(vUv), a = 0.; vec3 c = vec3(0.); vec2 q = vUv * 2.6 + vSeed;
            if (vKind < .5) { float ang = atan(vUv.y, vUv.x), ray = noise(vec2(ang * 3. + vSeed, r * 2.5)), n = fbm(q * 2.2); a = smoothstep(1., .2, r + (ray - .5) * .28 + (n - .5) * .75) * (.55 + .45 * n) * vCol.a * smoothstep(1., .7, vOld); c = vCol.rgb * (vKey + vAmb * .6); }
            else if (vKind < 1.5) { float d = max(1. - r, 0.); vec3 l = vCol.rgb * d * d * (.4 + .6 * d) * vCol.a * pow(1. - vOld, 1.5) * vThin; if (max(l.r, l.g) < .003) discard; l *= .16 + .84 * uNight; gl_FragColor = vec4(l, 1.); ${END} gl_FragColor.a = min(gl_FragColor.r, min(gl_FragColor.g, gl_FragColor.b)); return; }
            else if (vKind < 2.5) { float n = fbm(q * 3.), w = (r - .84 + (n - .5) * .10) / .11; a = exp(-w * w) * (.4 + .6 * n) * vCol.a * pow(1. - vOld, 1.3); a += smoothstep(1., .3, r) * .10 * vCol.a * (1. - vOld) * n; c = vCol.rgb * (vKey + vAmb); }
            else if (vKind < 3.5) { float d = max(1. - r, 0.); a = d * d * (3. - 2. * d) * vCol.a * smoothstep(1., .6, vOld) * (.7 + .5 * fbm(q)); c = vAmb * .02; }
            else if (vKind < 4.5) { float n = fbm(q * 4.), w = (r - .8) / .12; a = (exp(-w * w) * .8 + smoothstep(.8, .1, r) * smoothstep(.35, .7, n) * (1. - vOld)) * (.35 + .65 * n) * vCol.a * pow(1. - vOld, 1.2); c = vCol.rgb * (vKey + vAmb); }
            else { float n = fbm(q * 1.2), k = fbm(q * 5.); a = smoothstep(1., .55, r + (n - .5) * .6) * vCol.a * (.75 + .25 * k) * smoothstep(1., .85, vOld); c = vCol.rgb * (.5 + .8 * k) * (vKey + vAmb * .6); }
            if (a < .004) discard; a = min(a, 1.);
            gl_FragColor = vec4(c * vThin + vGlow, 1.);
            ${END}
            gl_FragColor.rgb *= a; gl_FragColor.a = a;
        }`);
    const ring = ringOf(base, most, { aAt: 4, aH0: 4, aH1: 4, aHow: 4, aCol: 4, aEnd: 4 }, m, 40);
    return Object.assign(ring, {
        // `rim` holds the heights at eight points round it, as far out as it will ever reach, counted from east towards north.
        put(kind, born, x, y, z, alt, rim, s0, s1, life, r, g, b, see, rise = .01, flick = 0) {
            const i = ring.take(born + life) * 4, { aAt, aH0, aH1, aHow, aCol, aEnd } = ring.at; let a = aAt.array; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = alt; a = aH0.array; for (let j = 0; j < 4; j++) a[i + j] = rim[j]; a = aH1.array; for (let j = 0; j < 4; j++) a[i + j] = rim[j + 4];
            a = aHow.array; a[i] = s0; a[i + 1] = s1; a[i + 2] = born; a[i + 3] = life; a = aCol.array; a[i] = r; a[i + 1] = g; a[i + 2] = b; a[i + 3] = see; a = aEnd.array; a[i] = kind; a[i + 1] = Math.random(); a[i + 2] = rise; a[i + 3] = flick;
        }
    });
}
