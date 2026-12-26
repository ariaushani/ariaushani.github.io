// What is over the ground: the sun's round, the air from outside and from below, the clouds and their shade, the moon and the stars.
//
// createSky(parts) → { group, update(view), sun(lat, lon) }. update() works out the light at the spot we look at and puts it in the shared uniforms.
// The game's days fly by, one a second, so the sun does not follow them: it goes round once in DAY seconds and hurries over the night when the player is on the ground.
import * as THREE from './lib/three.js';
import { R, clamp, dot, lerp, place, smooth } from './globe.js';
import { FIRST, TICK, YEAR } from './data.js';
import { GROUND_GLSL } from './ground.js';
import { SHARED_GLSL, clear, shared as common, withShared } from './shared.js';
import { picture } from './assets.js';

const RAD = Math.PI / 180, DAY = 1500, SUN = 3.6, CLOUD = 1.9;                      // seconds of a turn; strength of the sun (as SUN in shared.js); height of the clouds in tiles
const AIR = [.052, .118, .262];

const CLOUD_GLSL = /* glsl */`
// How thick the cloud over a place is, 0 to 1. The picture gives the weather; noise gives the billows it is too coarse for. \`px\`: tiles in a dot of the screen.
float cloudAt(vec3 p, float px) {
    vec2 m = mapAt(p); m.x += uCloudAt.x; float s = textureLod(uClouds, m, max(log2(px / .52), 0.)).r - uCloudAt.z;
    float fine = 1. - smoothstep(.10, .50, px); if (fine > 0. && s > .02) {
        // Heaps upon heaps, each with a round top and a sharp cleft beside it.
        vec3 P = p * 256. + vec3(uTime * .012, 0, 0); vec4 a = noised(P * .21), b = noised(P * .72 + 7.); vec3 w = P + a.yzw * .30 + b.yzw * .10; float n = a.x * .50 + b.x * .55 - .27, amp = .46 * (1. + a.x * .8), f = 1.6;
        for (int i = 0; i < 4; i++) { float keep = 1. - smoothstep(.12, .38, px * f); vec4 v = keep > 0. ? noised(w * f + float(i) * 3.1) : vec4(0); n += amp * mix(.27, sqrt(v.x * v.x + .02) + v.x * .35, keep); f *= 2.13; amp *= .60; }
        s = mix(s, clamp((s - .20 + n * .60) * 1.28, 0., 1.) * smoothstep(.02, .2, s), fine);
    }
    s = clamp(s, 0., 1.); return s * s;
}
`;

export async function createSky({ shared = common, quality = 2 }) {
    const group = new THREE.Group(), art = await picture('tex/clouds.webp', quality < 2 ? { resizeWidth: 2048, resizeHeight: 1024, resizeQuality: 'high' } : {}), clouds = new THREE.Texture(art);
    clouds.format = THREE.RedFormat; clouds.flipY = false; clouds.premultiplyAlpha = false; clouds.colorSpace = THREE.NoColorSpace; clouds.wrapS = THREE.RepeatWrapping; clouds.minFilter = THREE.LinearMipmapLinearFilter; clouds.needsUpdate = true; shared.uClouds.value = clouds;

    // ---- Behind everything: space, or the blue sky, on one big triangle.
    const back = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: withShared({ uEyeAlt: { value: 1 }, uEyeUp: { value: new THREE.Vector3() }, uUnproject: { value: new THREE.Matrix4() }, uMoonAt: { value: new THREE.Vector3(0, .3, 1).normalize() }, uStars: { value: 1 } }),
        vertexShader: 'uniform mat4 uUnproject; out vec3 vRay; void main() { vec4 a = uUnproject * vec4(position.xy, 1., 1.); vRay = a.xyz / a.w - cameraPosition; gl_Position = vec4(position.xy, 1., 1.); }',
        fragmentShader: SHARED_GLSL + GROUND_GLSL + CLOUD_GLSL + /* glsl */`
in vec3 vRay; out vec4 outColour; uniform float uEyeAlt, uStars; uniform vec3 uEyeUp, uMoonAt;
#define gl_FragColor outColour
#include <common>
vec3 stars(vec3 d) {                                        // points in a grid on a cube round us, three sizes of grid
    vec3 a = abs(d), c = vec3(0); int f = a.x > a.y && a.x > a.z ? 0 : a.y > a.z ? 1 : 2; vec2 u = f == 0 ? d.yz / a.x : f == 1 ? d.xz / a.y : d.xy / a.z; f += (f == 0 ? d.x : f == 1 ? d.y : d.z) < 0. ? 3 : 0;
    for (int k = 0; k < 3; k++) {
        float n = k == 0 ? 26. : k == 1 ? 70. : 150.; vec2 g = u * n, i = floor(g); ivec3 at = ivec3(ivec2(i), f * 5 + k); float h = hash01(at); if (h > (k == 0 ? .30 : k == 1 ? .16 : .10)) continue;
        vec2 o = vec2(hash01(at + 91), hash01(at + 37)) * .7 + .15; float r = length(g - i - o) / n, s = pow(hash01(at + 11), 6.) * (k == 0 ? 1.6 : k == 1 ? .7 : .3) + .03, w = max(length(fwidth(d)) * .5, .0004); float t = hash01(at + 53);
        c += s * exp(-r * r / (w * w)) * mix(vec3(1., .82, .62), vec3(.72, .84, 1.), t);
    }
    float band = dot(d, normalize(vec3(.42, .55, -.72))), way = exp(-band * band * 16.); if (way > .02) { float n = noised(d * 5.).x + noised(d * 13.).x * .5 + noised(d * 34.).x * .25; c += way * vec3(.030, .032, .042) * max(.5 + n, 0.); }
    return c;
}
void main() {
    vec3 d = normalize(vRay), C = uEyeUp * (PLANET / uCurve + uEyeAlt); float r = PLANET / uCurve, b = dot(C, d), low = sqrt(max((length(C) - abs(b)) * (length(C) + abs(b)), 0.)), alt = b < 0. ? low - r : uEyeAlt, here = exp(-uEyeAlt / AIR);
    // The place under the point where this look comes closest to the ground.
    vec3 n = normalize(C - d * min(b, 0.)); { float c = dot(n, uFocus); vec3 s = n - uFocus * c; float l = length(s), a = atan(l, c) / uCurve; if (l > 1e-5) n = uFocus * cos(min(a, 3.14)) + s / l * sin(min(a, 3.14)); }
    float slope = b / length(C), air = b < 0. ? 2. * AIR * airMass(0.) * exp(-max(alt, 0.) / AIR) - AIR * here * airMass(-slope) : AIR * here * airMass(slope); air = max(air, 0.);
    vec3 thin = exp(-SCATTER * air - .010 * air), glow = airLight(n, -d) * (1. - thin); float s = dot(d, uSun), low2 = 1. - smoothstep(0., .4, dot(n, uSun));
    glow += (1. - thin) * uSunColor * (pow(max(s, 0.), 8.) * .05 + pow(max(s, 0.), 90.) * .16) * uNear * vec3(1., .8 - .2 * low2, .62 - .35 * low2) * (1. - uNight);
    vec3 col = vec3(0); float shine = smoothstep(.0, .06, dot(glow, vec3(.33)));
    if (uStars > 0.) col += stars(d) * (1. - shine) * uStars;
    if (alt > -.6 || b > 0.) {
        float disc = smoothstep(.99995, .99997, s); col += vec3(1., .96, .88) * (disc * 60. + pow(max(s, 0.), 5000.) * 5. + pow(max(s, 0.), 380.) * .30 + pow(max(s, 0.), 40.) * .022 * (1. - uNear));
        vec3 M = uMoon.w > .001 ? uMoon.xyz : uMoonAt; float m = dot(d, M); if (m > .9995) { vec3 e = normalize(cross(M, vec3(0, 1, 0))), g = cross(e, M); vec2 q = vec2(dot(d, e), dot(d, g)) / .0165; float z = 1. - dot(q, q); if (z > 0.) { vec3 N = normalize(e * q.x + g * q.y - M * sqrt(z)); float lit = uMoon.w > .001 ? .9 : max(dot(N, uSun), 0.); float sea = noised(N * 2.1 + 3.).x + .5 * noised(N * 5.).x; col = mix(col, vec3(.52, .50, .47) * lit * (.85 + .5 * sea), smoothstep(0., .08, z)); } }
        col += vec3(.35, .45, .7) * pow(max(m, 0.), 900.) * .3 * uMoon.w;
    }
    col = col * thin + glow;
    // From below, the same clouds that throw the shade, thinning out towards the horizon.
    if (uNear > .35 && slope > .012 && uEyeAlt < 3.) {
        float t = (3.4 - uEyeAlt) / slope; vec3 at = uEye + d * t, q = normalize(uFocus * PLANET + (at - uFocus * dot(at, uFocus))); float k = cloudAt(q, max(t * .0016, .05)), a = (1. - exp(-k * 3.)) * smoothstep(.35, .7, uNear) * exp(-t * .012);
        float k2 = cloudAt(normalize(q + uKey * .0016), .2); vec3 lit = uSunColor * (.30 + .22 * exp(-k2 * 3.)) * (1. + .9 * pow(max(dot(d, uKey), 0.), 12.)) + uSky * .75; col = mix(col, lit * mix(vec3(1), thin, .7) * .62 + glow * .25, a);
    }
    outColour = vec4(col, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}` });
    const far = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), back); far.frustumCulled = false; far.renderOrder = -10; group.add(far);

    // ---- The clouds from above: a shell round the planet that opens as we come down through it.
    const ball = new THREE.SphereGeometry(1, quality < 2 ? 128 : 224, quality < 2 ? 64 : 112), fade = { value: 1 }, shell = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, uniforms: withShared({ uFade: fade }),
        vertexShader: SHARED_GLSL + `out vec3 vPlace, vAt, vThin, vGlow; void main() { vec3 p = normalize(position), up; vPlace = p; vAt = bendAt(p, ${CLOUD}, up); airTo(vAt, p, up, vThin, vGlow); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.); }`,
        fragmentShader: SHARED_GLSL + GROUND_GLSL + CLOUD_GLSL + /* glsl */`
in vec3 vPlace, vAt, vThin, vGlow; out vec4 outColour; uniform float uFade;
#define gl_FragColor outColour
#include <common>
void main() {
    vec3 p = normalize(vPlace), V = normalize(uEye - vAt), dx = dFdx(vPlace), dy = dFdy(vPlace); float px = sqrt(max(dot(dx, dx), dot(dy, dy))) * 256., k = cloudAt(p, px); if (k < .004) discard;
    // Light falls through from the sun's side: thicker cloud that way means shade on this one.
    vec3 side = uSun - p * dot(uSun, p); float reach = max(px * 2., .42) / 256.; float k1 = cloudAt(normalize(p + side * reach), px), k2 = cloudAt(normalize(p + side * reach * 3.5), px * 2.);
    float h = dot(p, uSun), day = smoothstep(-.10, .22, h), cut = clamp((k1 - k) * 2.6 + (k2 - k) * 1.5, -.6, 1.) * mix(1., .55, clamp(h, 0., 1.)), thick = 1. - exp(-k * 4.2);
    vec3 sun = sunAt(p) * SUN * (.34 + .66 * smoothstep(-.05, .8, h)) * (1. - .62 * max(cut, 0.) - .22 * k * k) * (1. - .18 * min(cut, 0.)); float ahead = pow(max(dot(-V, uSun), 0.), 6.);
    vec3 amb = vec3(.30, .40, .60) * day * .8 + uSky * uNear * .4 + vec3(.004, .006, .011) + vec3(.5, .6, .9) * uMoon.w * .5; vec3 col = (sun * (1. + ahead * .8 * (1. - k)) + amb) * .25 * mix(vec3(.96, .98, 1.), vec3(1), thick);
    outColour = vec4(col * vThin + vGlow, clamp(thick * 1.04, 0., .97) * uFade * mix(.55, 1., day));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}` });
    const veil = new THREE.Mesh(ball, shell); veil.frustumCulled = false; veil.renderOrder = 5; group.add(veil);

    // ---- The clock.
    let turn = null, fixed = null, last = 0; const sunV = new THREE.Vector3();
    const sunAt = h => { const t = Math.min(1 / (Math.max(h, 0) + .06), 14) * .55, g = smooth((h + .02) / .12); return [Math.exp(-AIR[0] * .9 * t) * g, Math.exp(-AIR[1] * t) * g, Math.exp(-AIR[2] * 1.05 * t) * g]; };
    const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), sky = {
        group, clouds,
        // Holds the sun over a place (degrees), or lets it go again.
        sun(lat, lon) { fixed = lat === undefined || lat === null ? null : place(lat, lon); },
        // Turns the sun so that it stands `hours` from noon over a longitude: 0 is noon there, 6 the evening.
        noon(lon, hours = 0) { turn = lon - hours * 15; },
        update(view) {
            const f = shared.uFocus.value, F = [f.x, f.y, f.z], near = shared.uNear.value, now = (view.now ?? 0) / 1000, dt = clamp(now - last, 0, 1); last = now;
            shared.uTime.value = now % 86400; shared.uDay.value = view.day ?? (view.state ? (FIRST + view.state.t / TICK) % YEAR + 1 : 118);
            if (turn === null) turn = -Math.atan2(F[2], F[0]) / RAD - 32;                                 // the first look: a morning sun, and evening at the edge
            const tiltOf = 23.4 * Math.sin((shared.uDay.value - 81) / 365 * Math.PI * 2); let S = fixed || place(tiltOf, turn), h = dot(F, S);
            if (!fixed) { const hurry = 1 + 2.4 * near * smooth((-h + .02) / .2); turn -= 360 / DAY * dt * hurry; S = place(tiltOf, turn); h = dot(F, S); }
            shared.uSun.value.set(...S); sunV.set(...S);
            const night = smooth((.04 - h) / .2), day = smooth((h + .2) / .42), low = (1 - smooth((h + .02) / .36)) * day; shared.uNight.value = night;
            // By the ground, night belongs to the moon, high and away from where the sun went down.
            const away = [F[0] * h - S[0], F[1] * h - S[1], F[2] * h - S[2]], l = Math.hypot(...away) || 1, M = away.map((v, i) => v / l * .56 + F[i] * .83), seen = Math.min(1, near * 2), moon = seen * smooth((-.02 - h) / .14) * 1.25; shared.uMoon.value.set(M[0], M[1], M[2], moon);
            const s = sunAt(h).map(v => v * SUN * lerp(1, 1.75, near)), m = [.55 * moon, .70 * moon, moon], byMoon = moon > .0005; shared.uKey.value.set(...(byMoon ? M : S)); shared.uSunColor.value.setRGB(...(byMoon ? m : s));
            const dayLight = mix3([.36, .47, .70], [.42, .34, .40], low * .8).map(v => v * day * lerp(1.3, 1.75, near)), dark = [.12, .165, .27].map(v => v * night * seen * 1.7 * (1 + 2.2 * (seen - near))); shared.uSky.value.setRGB(...dayLight.map((v, i) => v + dark[i])); shared.uGround.value.setRGB(...[.30, .27, .22].map((v, i) => v * day * lerp(.95, 1.5, near) + dark[i] * .5));
            const haze = mix3([.46, .64, .92], [.95, .56, .34], low * .72).map(v => v * day * lerp(1, .8, low)); shared.uHaze.value.setRGB(...haze.map((v, i) => v + [.012, .020, .042][i] * night)); shared.uHazeAt.value = Math.exp(lerp(Math.log(.32), Math.log(.055), near));
            const open = smooth((Math.log(view.dist || 600) - Math.log(58)) / Math.log(470 / 58)) * (view.map && view.map !== 'none' ? .55 : 1); shared.uCloudAt.value.set((-now / 26000) % 1, lerp(.60, .16, near), (1 - open) * .9 + (view.map && view.map !== 'none' ? .05 : 0), near * 2.6); fade.value = smooth(open * 5); veil.visible = fade.value > .003;
            const cam = view.camera, U = back.uniforms, at = view.bend.back(cam.position.x, cam.position.y, cam.position.z), k = view.bend.k, q = R / k; cam.updateMatrixWorld(); U.uUnproject.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
            U.uEyeUp.value.set(cam.position.x + F[0] * q, cam.position.y + F[1] * q, cam.position.z + F[2] * q).normalize(); U.uEyeAlt.value = Math.max(at.alt, .002); U.uStars.value = lerp(.55, 1.1, near);
        },
        dispose() { clouds.dispose(); if (shared.uClouds.value === clouds) shared.uClouds.value = clear; art.close?.(); ball.dispose(); shell.dispose(); back.dispose(); far.geometry.dispose(); }
    };
    return sky;
}
