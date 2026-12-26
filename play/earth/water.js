// The sea. It is painted by the ground's own shader where the land is under water (terrain.js), so a shore is as sharp as the land beside it:
// SEA_BAKE_GLSL gives its still colour, by depth; SEA_GLSL gives waves, glitter, foam and ice every frame. createWater() only keeps the numbers moving.
import * as THREE from './lib/three.js';

export const seaUniforms = { uWaves: { value: null }, uWind: { value: new THREE.Vector4(1, 0, 0, 1) } };   // where the wind has carried the waves, and how rough it is

export const SEA_BAKE_GLSL = /* glsl */`
// Still water: what comes back out of it, by depth (metres), latitude (sine) and a slow noise that stands for clear and cloudy water.
vec3 seaColour(float depth, float shore, float lat, float n, float fine) {
    float warm = 1. - smoothstep(.42, .66, abs(lat)), cold = smoothstep(.7, .92, abs(lat));
    vec3 deep = mix(vec3(.0040, .0165, .0430), vec3(.0050, .0190, .0360), cold), shelf = mix(vec3(.0105, .0430, .0560), vec3(.0075, .0500, .0800), warm), shoal = mix(vec3(.036, .078, .066), vec3(.040, .200, .210), warm);
    float d = max(depth, 0.) * (1. + .5 * n), near = smoothstep(-.95, -.05, shore) * (1. - .8 * smoothstep(.02, .10, fine));
    vec3 c = mix(deep, shelf, exp(-d / 420.) * (.75 + .5 * n)); c = mix(c, shoal, exp(-d / mix(16., 24., warm)) * (.62 + .38 * near));
    // Sand under a few metres of water, only drawn when we are near enough for it to be a strip and not a line.
    float sand = smoothstep(-.42, 0., shore) * (1. - smoothstep(.02, .08, fine)); return mix(c, mix(vec3(.060, .125, .110), vec3(.075, .300, .290), warm), sand * sand * .85 * (.8 + .3 * n));
}
`;

export const SEA_GLSL = /* glsl */`
uniform sampler2D uWaves; uniform vec4 uWind;
// How much of the sea is ice at a place on this day of the year: 0 to 1.
float iceAt(vec3 p, float n) {
    float cold = cos((uDay - 45.) * .0172142), edge = p.y > 0. ? .952 - .052 * cold : .915 + .045 * cold, west = p.y > 0. ? .030 * sin(atan(-p.z, p.x) * 2. + 2.6) + .018 * sin(atan(-p.z, p.x) * 3. - .6) : .012 * sin(atan(-p.z, p.x) * 3.);
    return smoothstep(-.012, .014, abs(p.y) - edge - west + n * .016);
}
vec2 waveAt(vec2 u, float rough) { return textureLod(uWaves, u, rough).xy * 2. - 1.; }
// Slope of the water at a spot, U in tiles, seen from \`l\` tiles away with \`px\` tiles in a pixel; and how much of the slope is too fine to be drawn.
vec2 seaSlope(vec2 U, float l, float px, out float lost) {
    vec2 w = uWind.xy, s = vec2(0); lost = 0.; float a = 1.;
    for (int i = 0; i < 4; i++) {                              // four sizes of sea, from long swell to ripples
        float size = i == 0 ? 5.3 : i == 1 ? 1.7 : i == 2 ? .47 : .15, lod = log2(max(px / size * 256., 1.)), keep = (1. - smoothstep(1.5, 4., lod)) * (i == 0 ? .5 : 1.) * (1. - smoothstep(.035, .10, px));
        float turn = float(i) * 1.13 + .4; mat2 m = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
        if (keep > 0.) s += a * keep * (waveAt(m * U / size + w * (.021 + .011 * float(i)) * (i % 2 == 0 ? 1. : -1.) * (1. / size), lod) * m + waveAt(m * U.yx / size * .81 - w.yx * .017 / size, lod) * m) * .5;
        lost += (1. - keep) * a * a; a *= .82;
    }
    return s * uWind.w;
}
`;

export function createWater() {
    // A square of sea that repeats: many small waves, all whole numbers of them across, running roughly one way.
    const n = 256, slope = new Float32Array(n * n * 2), data = new Uint8Array(n * n * 4), S = new Float32Array(n), C = new Float32Array(n); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { S[i] = Math.sin(i / n * Math.PI * 2); C[i] = Math.cos(i / n * Math.PI * 2); }
    for (let k = 0; k < 44; k++) {
        const len = 2 + Math.pow(rnd(), 1.6) * 26, a = (rnd() + rnd() - 1) * 1.7, x = Math.round(Math.cos(a) * len), y = Math.round(Math.sin(a) * len), l = Math.hypot(x, y) || 1, amp = .34 / Math.pow(l, .35), off = Math.floor(rnd() * n);
        for (let j = 0, i = 0; j < n; j++) for (let q = 0; q < n; q++, i += 2) { const t = q * x + j * y + off & 255, s = C[t] * amp * (1 + .55 * S[t]); slope[i] += s * x / l; slope[i + 1] += s * y / l; }   // sharper on top than below
    }
    for (let i = 0; i < n * n; i++) { data[i * 4] = Math.max(0, Math.min(255, 127.5 + slope[i * 2] * 62)); data[i * 4 + 1] = Math.max(0, Math.min(255, 127.5 + slope[i * 2 + 1] * 62)); data[i * 4 + 2] = 0; data[i * 4 + 3] = 255; }
    const t = new THREE.DataTexture(data, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    seaUniforms.uWaves.value = t; const w = seaUniforms.uWind.value;
    return { update(view) { const s = (view.now || 0) / 1000; w.x = s * .8; w.y = s * .3; }, dispose() { t.dispose(); } };
}
