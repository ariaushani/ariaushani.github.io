// The fire of rockets and what it leaves: jets, smoke in heaps, dust, sparks, fireballs, the glow of the air when something falls through it.
//
//   const f = createFire(px); scene.add(f.group)      everything in units of the scene; `shift(dx, dy, ax, ay)` when the middle of the scene moves: the first two for what is tied to the ground, the others for what hangs in the air
//   f.jets.begin(); f.jets.put(x, y, z, ax, ay, az, r, length, kind, thrust 0-1, air 0-1, share); f.jets.end()         a: which way the fire goes, one long
//   f.puff(x, y, z, u, v, w, size, grow, life, grey, heat, drag, up)      f.spark(x, y, z, u, v, w, life, size, r, g, b, fall)      f.step(dt, wind, floor)      f.clear()
//   JETS: kinds of fire with their colours, and how much smoke they leave
import * as THREE from '../lib/three.js';

const { abs, exp, floor, max, random } = Math;
// core, flame, edge (red, green, blue), smoke 0-1, light
export const JETS = {
    kero: { i: 0, core: [1.9, 1.5, .80], flame: [1.7, .72, .16], smoke: .75, light: [2.6, 1.35, .48] }, solid: { i: 1, core: [2.4, 2.1, 1.5], flame: [2.0, 1.05, .34], smoke: 1, light: [3.0, 1.75, .75] }, methane: { i: 2, core: [1.5, 1.35, 1.9], flame: [.85, .42, 1.25], smoke: .35, light: [1.7, 1.25, 2.1] },
    cold: { i: 3, core: [1.2, 1.35, 1.7], flame: [.28, .46, .95], smoke: .28, light: [1.3, 1.4, 1.9] }, vac: { i: 4, core: [1.6, 1.35, 1.1], flame: [.60, .46, .62], smoke: .1, light: [1.8, 1.3, .9] }, nuke: { i: 5, core: [1.5, 1.2, 2.0], flame: [.62, .30, 1.1], smoke: 0, light: [1.5, 1.0, 2.1] },
    ion: { i: 6, core: [.8, 1.6, 2.2], flame: [.12, .55, 1.3], smoke: 0, light: [.4, 1.0, 2.0] }, fusion: { i: 7, core: [2.3, 1.7, 2.4], flame: [1.5, .40, 1.4], smoke: 0, light: [2.2, 1.0, 2.3] }
};
const JET_V = /* glsl */`
in vec2 corner; in vec4 iP, iQ, iC, iF; uniform mat4 uView; out vec2 vUv; flat out vec4 vC, vF; flat out float vLen; // iP: x y z length; iQ: axis, radius; iC: kind, thrust, air, share; iF: flame colour, seed
void main() { vec3 fw = normalize(vec3(uView[0][2], uView[1][2], uView[2][2])), a = iQ.xyz, s = cross(a, fw); float l = length(s); s = l > .05 ? s / l : normalize(vec3(uView[0][0], uView[1][0], uView[2][0])); float wide = iC.x > 19.5 ? 2.6 : mix(7.5, 1.9, pow(iC.z, .35)); vUv = vec2(corner.x * wide, corner.y * .5 + .5); vec3 p = iP.xyz + a * (vUv.y * iP.w - iQ.w * .15) + s * corner.x * wide * iQ.w; gl_Position = uView * vec4(p, 1.); gl_Position.z -= .0025; vC = iC; vF = iF; vLen = iP.w / iQ.w; }`;
const JET_F = /* glsl */`
in vec2 vUv; flat in vec4 vC, vF; flat in float vLen; uniform vec3 uCore[8], uFlame[8]; uniform float uCalm; layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oEdge;
void main() {
    oEdge = vec4(0.); float t = floor(uTime * 18.) / 18. * (1. - uCalm), x = abs(vUv.x), y = vUv.y, thrust = vC.y, air = vC.z, seed = vF.w, b = bayer(gl_FragCoord.xy); vec3 c; float a;
    if (vC.x > 19.5) { // the air in front of a falling thing, and its wake
        float s = y * vLen, r = length(vec2(vUv.x, min(s - 1.15, 0.) * 1.25)), n = noise(vec2(vUv.x * 5. + seed * 9., s * .8 - t * 16.)), wake = exp(-max(s - 1.1, 0.) * .16) * smoothstep(1.45 + s * .05, .55, x + (n - .5) * .7), fade = smoothstep(4.6, .5, s + (n - .5) * 1.6), cap = smoothstep(.38 * (.35 + .65 * fade), .0, abs(r - 1.18 - max(s - 1.15, 0.) * .10)) * fade * fade; a = (cap * 1.5 + wake * .55 * smoothstep(.2, 1.2, s)) * thrust; a *= .75 + .5 * n; c = mix(vec3(1.5, .34, .10), vec3(2.0, 1.45, .95), clamp(cap + wake * .35 - .2, 0., 1.)); c = mix(c, vec3(1.3, .45, 1.1), smoothstep(.6, 0., cap) * (1. - air) * .4);
    } else {
        int k = int(vC.x + .5); float s = y * vLen, thin = 1. - pow(air, .35), n = noise(vec2(vUv.x * 2.2 + seed * 17., s * .55 - t * 26.)), n2 = noise(vec2(vUv.x * 5. + seed * 5., s * 1.7 - t * 34.));
        float open = mix(1. + .10 * s * exp(-s * .15), 1. + 1.5 * sqrt(max(s, 0.)) , thin), end = 1. - smoothstep(.30 + .3 * n, .95, y), w = x / (open * mix(mix(1., .30, y), 1., thin)); w += (n - .5) * .5 * smoothstep(.0, 5., s) * (1. - thin * .5);
        float body = smoothstep(1.05, .35, w), core = smoothstep(.62, .05, w * mix(1.0, 1.25, y)); float dia = air > .02 ? pow(.5 + .5 * cos(s * 2.4 / (1. + thin * 2.)), 3.) * exp(-s * .16) * core : 0.; float fall = mix(1., 1. / (1. + s * s * .10), thin);
        a = (body * .85 + core * 1.1 + dia * 1.3) * end * fall * (.72 + .5 * n2); a *= mix(1., .62, thin); if (k == 6) { a = smoothstep(1.2, .1, x / (1. + y * 1.6)) * (1. - y) * (.8 + .2 * n2); } if (k == 7) { a = (smoothstep(.7, .05, x / (1. + y * .5)) * 1.4 + pow(smoothstep(2.4, .1, x / (.5 + y * 1.3)), 2.) * .42 * (1. - y)) * (1. - smoothstep(.35, 1., y)) * (.85 + .3 * n2); }
        a *= smoothstep(0., .15, thrust); vec3 hot = uCore[k], fl = uFlame[k]; c = mix(fl, hot, clamp(core * fall * 1.2 + dia, 0., 1.)); if (k < 2) c = mix(c, vec3(1.3, .30, .06), smoothstep(.45, .9, y) * .6 * (1. - thin)); a *= vC.w;
    }
    a = floor(a * 7. + .5 + b * .95) / 7.; if (a <= 0.) discard; oColor = vec4(c * a, min(1., a * .9));
}`;
const PUFF_V = /* glsl */`
in vec2 corner; in vec4 iA, iB, iC; uniform mat4 uView; uniform vec2 uScreen; uniform float uDots; uniform vec3 uT; uniform vec4 uAway; out vec2 vUv; out vec3 vAt; flat out vec4 vA, vB, vC; // iA: x y z size; iB: kind (0 smoke, .3 dust: flat and thin, 1 spark, 2 scrap), solid, seed, heat; iC: colour, age
void main() { vec3 r = normalize(vec3(uView[0][0], uView[1][0], uView[2][0])), u = normalize(vec3(uView[0][1], uView[1][1], uView[2][1])); vUv = corner * 1.08; vA = iA; vB = iB; vC = iC; // seen by the same eye as the ground: what is far away is smaller
    vec3 at = iA.xyz - uT; float df = dot(at, uAway.xyz), far = uAway.w + df, k = far > uAway.w * .12 ? uAway.w / far : 0.; at = uT + (at - uAway.xyz * df) * k + uAway.xyz * min(df, 96.); vA.w *= k;
    if (iB.x > .5) { vec4 c = uView * vec4(at, 1.); float px1 = k > 0. ? max(ceil(vA.w * uDots), 1.) : 0.; gl_Position = vec4((floor((c.xy * .5 + .5) * uScreen) + corner * px1 * .5 + .5) / uScreen * 2. - 1., c.z, 1.); vAt = at; } else { vAt = at + (r * vUv.x * (iB.x > .2 ? 1.5 : 1.) + u * vUv.y * (iB.x > .2 ? .50 : 1.)) * vA.w; gl_Position = uView * vec4(vAt, 1.); } }`;
const PUFF_F = /* glsl */`
uniform sampler2D uHeaps; // red: the height of heaps, green and blue: which way they fall
in vec2 vUv; in vec3 vAt; flat in vec4 vA, vB, vC; uniform mat4 uView; uniform float uSunk; layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oEdge;
void main() {
    oEdge = vec4(.5, 1., .5, 0.); gl_FragDepth = gl_FragCoord.z; if (vB.x > .5) { oColor = vB.x < 1.5 ? vec4(vC.rgb, min(1., vB.w)) : vec4(lit(vC.rgb, vAt, vec3(0., 1., 0.), 0., .5), 0.); return; }
    if (vB.x > .2) { vec2 q = floor(vUv * max(vA.w * uDots, 2.) + .5) / max(vA.w * uDots, 2.); float n = noise(vec2(q.x * 2.1 + vB.z * 71., q.y * 3.4 + vB.z * 33. - vC.w)), a = (1. - length(q) - (n - .5) * .7) * vB.y * 1.5; if (a < hash(gl_FragCoord.xy + vB.z * 57.) * .55 + bayer(gl_FragCoord.xy) * .35 + .25) discard; oColor = vec4(lit(vC.rgb * (.94 + n * .16), vAt, normalize(vec3(0., 1., 0.) + uSun * .6), 0., .5), 0.); return; }
    float R = max(vA.w * uDots, 2.); vec2 v = floor(vUv * R + .5) / R, w = v * (1. + .25 * min(vA.w, 3.)); // heaps on heaps, like a cauliflower: every round thing carries smaller round things
    vec3 h1 = texture(uHeaps, (w * 1.5 + vB.z * 53. + vC.w * .10) / 8.).rgb, h2 = R > 7. ? texture(uHeaps, (w * 3.7 + vB.z * 91. - vC.w * .13) / 8.).rgb : vec3(.5), h3 = R > 18. ? texture(uHeaps, (w * 8.3 + vB.z * 37.) / 8.).rgb : vec3(.5); float n = h1.r, n2 = h2.r, n3 = h3.r, e = (n - .5) * .85 + (n2 - .5) * .42 + (n3 - .5) * .22, d = dot(v, v), rr = sqrt(d) - e * .50; if (rr > .86) discard; if (1. - (n * .5 + n2 * .3 + n3 * .2) > vB.y * 1.25 - .10 + bayer(gl_FragCoord.xy) * .14) discard;
    vec3 r = normalize(vec3(uView[0][0], uView[1][0], uView[2][0])), u = normalize(vec3(uView[0][1], uView[1][1], uView[2][1])), f = normalize(cross(u, r)); float z = sqrt(max(0., 1. - min(rr * rr, 1.))); vec2 sl = (h1.gb - .5) * 1.9 + (h2.gb - .5) * 1.25 + (h3.gb - .5) * .6; vec3 N = normalize(r * (v.x * .9 - sl.x) + u * (v.y * .9 - sl.y) - f * (z * .8 + .15)); vec3 P = vAt - f * z * vA.w * .8; if (P.y < uSunk) discard; gl_FragDepth = gl_FragCoord.z - z * vA.w * .8 / 200.;
    float h = vB.w * (1.15 - rr * .55 + e * .5); vec3 hot = mix(mix(vec3(.55, .07, .01), vec3(1.7, .52, .08), smoothstep(.12, .45, h)), vec3(2.4, 1.9, 1.1), smoothstep(.45, .95, h)); float g = smoothstep(.10, .42, h); g = floor(g * 4. + .5 + bayer(gl_FragCoord.xy) * .9) / 4.; oColor = vec4(mix(lit(vC.rgb * (.90 + e * .55), P, N, 0., .6), hot, g), g * .8);
}`;

// Heaps, each a round cap, side by side without a seam.
function heaps() {
    const N = 128, C = 8, at = [], H = new Float32Array(N * N), d = new Uint8Array(N * N * 4); for (let i = 0; i < C * C; i++) at.push(.15 + .7 * random(), .15 + .7 * random());
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * C, v = y / N * C, i = floor(u), j = floor(v); let m = 9; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = ((j + b + C) % C * C + (i + a + C) % C) * 2, p = i + a + at[q] - u, r = j + b + at[q + 1] - v; m = Math.min(m, p * p + r * r); } H[y * N + x] = 1 - Math.sqrt(m) * .95; }
    const b = v => max(0, Math.min(255, v * 255)); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = (y * N + x) * 4, h = (a, c) => H[(c + N) % N * N + (a + N) % N]; d[q] = b(H[y * N + x]); d[q + 1] = b(.5 + (h(x + 1, y) - h(x - 1, y)) * 4); d[q + 2] = b(.5 + (h(x, y + 1) - h(x, y - 1)) * 4); d[q + 3] = 255; }
    const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export function createFire(px) {
    const group = new THREE.Group(), quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
    const feed = (g, n, names) => { const b = new THREE.InstancedInterleavedBuffer(new Float32Array(n * names.length * 4), names.length * 4), part = { start: 0, count: 0 }; b.setUsage(THREE.DynamicDrawUsage); names.forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); b.updateRanges.push(part); b.clearUpdateRanges = () => {}; return { a: b.array, send(m) { g.instanceCount = m; part.count = m * names.length * 4; if (m) b.needsUpdate = true; } }; };
    /* ---------- jets ---------- */
    const NJ = 64, jg = quad(), jb = feed(jg, NJ, ['iP', 'iQ', 'iC', 'iF']), kinds = Object.values(JETS), jm = px.common(JET_V, JET_F, { uCore: { value: kinds.map(k => new THREE.Vector3(...k.core)) }, uFlame: { value: kinds.map(k => new THREE.Vector3(...k.flame)) }, uCalm: { value: 0 } }, { depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor }), jetMesh = new THREE.Mesh(jg, jm); jetMesh.frustumCulled = false; jetMesh.matrixAutoUpdate = false; jetMesh.renderOrder = 5; group.add(jetMesh); let nj = 0;
    const jets = {
        begin() { nj = 0; }, end() { jetMesh.visible = nj > 0; jb.send(nj); }, get n() { return nj; },
        put(x, y, z, ax, ay, az, r, length, kind, thrust, air, share = 1) { if (nj >= NJ || thrust <= 0) return; const a = jb.a, i = nj * 16; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = length; a[i + 4] = ax; a[i + 5] = ay; a[i + 6] = az; a[i + 7] = r; a[i + 8] = kind === 'heat' ? 20 : (JETS[kind] || JETS.kero).i; a[i + 9] = thrust; a[i + 10] = air; a[i + 11] = share; a[i + 12] = 0; a[i + 13] = 0; a[i + 14] = 0; a[i + 15] = (nj * .37) % 1; nj++; }
    };
    /* ---------- smoke, dust, sparks ---------- */
    const MOST = 900, pg = quad(), pb = feed(pg, MOST, ['iA', 'iB', 'iC']), pm = px.common(PUFF_V, PUFF_F, { uSunk: { value: -1e9 }, uT: { value: new THREE.Vector3() }, uAway: { value: new THREE.Vector4(0, 0, -1, 60) }, uHeaps: { value: heaps() } }), mesh = new THREE.Mesh(pg, pm); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; group.add(mesh); let n = 0;
    const A = () => new Float32Array(MOST), X = A(), Y = A(), Z = A(), U = A(), V = A(), W = A(), age = A(), life = A(), size = A(), grow = A(), heat = A(), drag = A(), lift = A(), seed = A(), R = A(), G = A(), B = A(), kind = new Uint8Array(MOST), tied = new Uint8Array(MOST), all = [X, Y, Z, U, V, W, age, life, size, grow, heat, drag, lift, seed, R, G, B, kind, tied], room = () => px.quality > 1 ? 820 : px.quality ? 460 : 200;
    const put = (k, x, y, z, u, v, w, s, gr, l, r, g, b, h, dr, up) => { if (n >= room()) return; X[n] = x; Y[n] = y; Z[n] = z; U[n] = u; V[n] = v; W[n] = w; age[n] = 0; life[n] = l; size[n] = s; grow[n] = gr; heat[n] = h; drag[n] = dr; lift[n] = up; seed[n] = random(); R[n] = r; G[n] = g; B[n] = b; kind[n] = k; tied[n] = f.tied; n++; };
    let tr = 1, tg = 1, tb = 1; const f = {
        group, jets, tied: 1, get n() { return n; }, get room() { return room(); }, u: { sunk: pm.uniforms.uSunk, calm: jm.uniforms.uCalm, at: pm.uniforms.uT, away: pm.uniforms.uAway }, // tied: 1 what is made now stays where the ground is, 0 it hangs in the air that rushes past
        tint(r, g, b) { tr = r; tg = g; tb = b; }, // the colour of the dust here
        puff(x, y, z, u, v, w, s, gr, l, grey, h = 0, dr = .8, up = .2, dusty = 0) { put(dusty ? 3 : 0, x, y, z, u, v, w, s, gr, l, dusty ? tr * grey : grey, dusty ? tg * grey : grey, dusty ? tb * grey : grey * 1.01, h, dr, up); },
        spark(x, y, z, u, v, w, l, s, r, g, b, fall = 4) { put(1, x, y, z, u, v, w, s, 0, l, r, g, b, 1, .2, -fall); }, scrap(x, y, z, u, v, w, l, s, r, g, b, fall = 4) { put(2, x, y, z, u, v, w, s, 0, l, r, g, b, 0, .3, -fall); },
        shift(x, y, ax, ay) { for (let i = 0; i < n; i++) if (tied[i]) { X[i] += x; Y[i] += y; } else { X[i] += ax; Y[i] += ay; } },
        step(dt, wind = 0, ground = -1e9) {
            const d = pb.a; let m = 0; for (let i = 0; i < n; i++) {
                if ((age[i] += dt) >= life[i]) { n--; for (let j = 0; j < all.length; j++) all[j][i] = all[j][n]; i--; continue; } const a = age[i] / life[i], k = exp(-drag[i] * dt); U[i] = U[i] * k + wind * (1 - k); V[i] = V[i] * k + lift[i] * dt; W[i] *= k; X[i] += U[i] * dt; Y[i] += V[i] * dt; Z[i] += W[i] * dt; let s = size[i], solid = 1, h = 0; if (kind[i] === 0 || kind[i] === 3) { s += grow[i] * (1 - exp(-age[i] * 1.4)) / 1.4; const low = ground + s * .35; if (Y[i] < low) { Y[i] = low; if (V[i] < 0) V[i] = 0; } solid = a < .45 ? 1 : 1 - (a - .45) / .55; h = heat[i] * max(0, 1 - age[i] / (heat[i] > .9 ? life[i] * .42 : .55)); } else { if (Y[i] < ground + .03) { Y[i] = ground + .03; U[i] *= .5; W[i] *= .5; V[i] = abs(V[i]) * .3; } s *= 1 - a * .5; h = 1 - a * a; }
                d[m] = X[i]; d[m + 1] = Y[i]; d[m + 2] = Z[i]; d[m + 3] = s; d[m + 4] = kind[i] === 3 ? .3 : kind[i]; d[m + 5] = solid; d[m + 6] = seed[i]; d[m + 7] = h; const q = kind[i] === 1 ? 1 - a * .7 : 1; d[m + 8] = R[i] * q; d[m + 9] = G[i] * q; d[m + 10] = B[i] * q; d[m + 11] = age[i]; m += 12;
            }
            mesh.visible = m > 0; pb.send(m / 12);
        },
        clear() { n = 0; nj = 0; mesh.visible = jetMesh.visible = false; }, dispose() { jg.dispose(); pg.dispose(); jm.dispose(); pm.uniforms.uHeaps.value.dispose(); pm.dispose(); }
    };
    return f;
}

