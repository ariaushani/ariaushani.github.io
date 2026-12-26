// The look: a real 3D scene with real light, drawn small and enlarged to exact squares.
//
// const px = createPixels(canvas, { quality });
//   px.solid({ instanced })   the one material all models share       px.ground, px.water made by their own files with px.common(glsl)
//   px.cam: { x, z, y, turn (quarter turns), pitch, zoom (picture dots to a square of the grid) }   px.light: { sun, colour, … } (see `light`)
//   px.render(scene)   px.resize()   px.screen(x, y, z) → { x, y } in css pixels   px.ray(x, y) → { from, to }   px.dot: css pixels to one dot of the picture
//   px.scale: how many dots now stand where the design has one; zooms and lengths in dots go up with it   px.sharpen(yes): fine dots, or those of the design
//   px.setQuality(0 | 1 | 2)   px.auto = true: chooses the quality by itself from how long frames take; px.stats says what it found
//   px.picture(scene, { w, h, x, y, z, turn, pitch, zoom }) → ImageData: a small picture with nothing behind it, for menus
//
// For whoever sets the light: uCloud (x, y where the clouds are, z how dark their shadow, 0 none), uReach (x, z the middle, half the width, how many units the edge takes to sink into uFog; 0 none).
// An instance's iTint.a: 0-1 the share of its windows that are lit, -2 something alive or moving that snow does not settle on.
// Its iLook.y (built): 1 whole, below 0 only up to that height (-1.5 shows the lowest 1.5 units), above 1 only what is higher than that minus 1. Its iLook.w (stride): above 0 walks, below 0 works with its hands, below -10 sits.
import * as THREE from '../lib/three.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const LAMPS = 32;
// Shared by every shader that draws something solid: light in steps, the shadow of the sun, the light of fires and lamps.
const LIGHT = /* glsl */`
uniform vec3 uSun, uSunColor, uSky, uGroundLight, uFog, uCloud; uniform vec4 uReach; uniform float uTime, uDots, uNight, uSnow, uWet; uniform highp sampler2D uShade; uniform mat4 uShadeAt; uniform vec4 uLamps[${LAMPS}]; uniform vec3 uLampColor[${LAMPS}]; uniform int uLampCount;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hash3(vec3 p) { return hash(p.xy + p.z * 17.13); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float bayer(vec2 p) { ivec2 q = ivec2(mod(p, 4.)); const int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); return (float(m[q.x + q.y * 4]) + .5) / 16. - .5; }
float shadeAt(vec3 p, vec3 n) { vec4 q = uShadeAt * vec4(p + n * .05, 1.); vec3 s = q.xyz * .5 + .5; if (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1. || s.z > 1.) return 1.; return texture(uShade, s.xy).r < s.z - .0012 ? 0. : 1.; }
float cloudAt(vec3 p) { if (uCloud.z <= 0.) return 1.; vec2 q = p.xz * .05 + uCloud.xy; return 1. - uCloud.z * smoothstep(.53, .60, noise(q) * .62 + noise(q * 2.6 + 7.) * .38); }
// Darker steps lean towards blue, brighter ones towards the sun.
vec3 lit(vec3 c, vec3 p, vec3 n, float glow, float soft) {
    float d = max(dot(n, uSun), 0.), s = d > 0. ? shadeAt(p, n) : 0., k = s > 0. ? d * s * cloudAt(p) : 0., steps = 7., between = bayer(gl_FragCoord.xy); k = floor(k * steps + .5 + between * soft) / steps;
    vec3 sky = mix(uGroundLight, uSky, n.y * .5 + .5), l = sky + uSunColor * k;
    for (int i = 0; i < uLampCount; i++) { vec3 v = uLamps[i].xyz - p; float r = uLamps[i].w, f = 1. - length(v) / r; if (f > 0.) { f *= .45 + .55 * max(dot(normalize(v), n), 0.); f = floor(f * 11. + .5 + between * .9) / 11.; l += uLampColor[i] * f; } }
    vec3 o = mix(c * l, c * 1.25, glow); if (uReach.w > 0.) { float e = max(abs(p.x - uReach.x), abs(p.z - uReach.y)) - uReach.z; if (e > 0.) o = mix(o, uFog, floor(min(e / uReach.w, 1.) * 9. + .5 + between) / 9.); }
    return o;
}`;
const SOLID_V = /* glsl */`
in vec3 position, normal, pivot; in vec2 uv; in vec4 paint, how;
#ifdef INSTANCED
in vec4 iAt, iLook; in vec4 iTint; // iAt: x, y, z, turn; iLook: size, built 0-1, seed, stride; iTint: team colour, light 0-1
#endif
uniform mat4 uView; uniform float uTime, uWind; uniform vec4 uPlace, uLook, uTint; out vec3 vAt, vN, vColor, vOwn; out vec2 vUv; flat out vec4 vHow; flat out float vSeed, vLit; out float vBuilt;
vec2 spin(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, -s * p.x + c * p.y); }
void main() {
#ifdef INSTANCED
    vec4 A = iAt, L = iLook, T = iTint;
#else
    vec4 A = uPlace, L = uLook, T = uTint;
#endif
    vec3 p = position, n = normal; int part = int(how.y + .5); float seed = L.z, t = floor(uTime * 10.) / 10., walk = sin(abs(L.w) * 6.2832), w = t * 1.7 + A.x * .7 + A.z * .5 + seed * 6.28;
    if (part == 1) { float k = max(p.y - pivot.y, 0.); p.x += (sin(w) + .5 * sin(w * 2.3)) * .022 * k * (.4 + uWind); p.z += cos(w * .8) * .014 * k * (.4 + uWind); }
    else if (part == 2) { float a = L.w != 0. ? -L.w * 6.2832 : t * 1.6 * (.5 + uWind) + seed * 6.; vec2 q = spin(p.xy - pivot.xy, a); p.xy = q + pivot.xy; n.xy = spin(n.xy, a); }
    else if (part == 3 || part == 4 || part == 5 || part == 6) { bool leg = part < 5; float a = L.w < -9. ? (leg ? -1.45 : -.5) : L.w < 0. ? (leg ? 0. : -1.0 + walk * .55) : walk * (part == 3 || part == 6 ? .7 : -.7); vec2 q = spin(p.zy - pivot.zy, a); p.zy = q + pivot.zy; }
    else if (part == 8) { float k = abs(p.x - pivot.x); p.z += sin(t * 5. - k * 5. + seed * 6.) * .09 * k * (.6 + uWind); p.y += sin(t * 3.4 - k * 3.) * .03 * k; }
    else if (part == 9) p.y += sin(t * 1.4 + seed * 6.28) * .03;
    else if (part == 11) { float a = L.w * 6.2832; vec2 q = spin(p.zy - pivot.zy, -a); p.zy = q + pivot.zy; n.zy = spin(n.zy, -a); } /* wheels, on an axle along x */
    else if (part == 12) p.y += sin(floor(uTime * 14.) / 14. * 9. + seed * 6.28) * abs(p.x - pivot.x) * .75; /* wings */
    else if (part == 13) { float a = t * .35 * pivot.y + seed * 6.28; p.xz = spin(p.xz - pivot.xz, a) + pivot.xz; n.xz = spin(n.xz, a); } /* round an upright axis; the height of the pivot is the speed */
    else if (part == 14) p += pivot * (.5 - .5 * cos(t * .2 + seed * 6.28)); /* to and fro along the pivot */
    else if (part == 15) { vec2 q = spin(p.xy - pivot.xy, sin(t * 1.3 + seed * 6.28) * .26); p.xy = q + pivot.xy; } /* the beam of a pump */
    else if (part == 16) { float a = t * .16 + seed * 6.28; p.xy = spin(p.xy - pivot.xy, a) + pivot.xy; n.xy = spin(n.xy, a); } /* a great wheel, once round in forty seconds */
    else if (part == 10) { float k = p.y - pivot.y, f = floor(uTime * 9.), far = k > 0. ? k : k * -.35; p.x += (hash11(f + seed * 9. + floor(p.y * 7.)) - .5) * .22 * far; p.z += (hash11(f * 1.7 + seed * 5. + floor(p.y * 7.)) - .5) * .22 * far; /* flames point up, and those of a rocket down */ p.y = pivot.y + k * (.75 + .5 * hash11(f + 3. + seed)); }
    if (L.w > 0. && part != 2) p.y += abs(walk) * .03;
    p *= L.x; vOwn = p; p.xz = spin(p.xz, A.w); n.xz = spin(n.xz, A.w); p += A.xyz;
    vAt = p; vN = n; vUv = uv; vColor = mix(paint.rgb, paint.rgb * T.rgb * 1.15, how.z > .5 ? 1. : 0.); vHow = vec4(how.x, float(part), how.z, paint.a); vSeed = seed; vLit = T.a; vBuilt = L.y; gl_Position = uView * vec4(p, 1.);
}`.replace('void main', 'float hash11(float p) { p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }\nvoid main');
const SOLID_F = /* glsl */`
in vec3 vAt, vN, vColor, vOwn; in vec2 vUv; flat in vec4 vHow; flat in float vSeed, vLit; in float vBuilt; layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oEdge;
uniform float uGhost; uniform vec3 uGhostColor;
void main() {
    vec3 c = vColor * vColor, n = normalize(vN); float bend = dot(fwidth(vN), vec3(1.)); if (!gl_FrontFacing) n = -n; vec3 face = n; float glow = vHow.w; int m = int(vHow.x + .5); float T = FINE ? 32. : 16.; vec2 cell = floor(vUv * T), u = cell / T; float k = 0., r = hash(cell + vSeed * 31.), part = vHow.y;
    // The fine drawing: each pattern moves the colour a step lighter or darker.
    if (m == 1) { float b = floor(u.x * 5.), own = hash(vec2(b, 3. + vSeed)), f = fract(u.x * 5.); k = (own - .5) * .30 + (hash(vec2(cell.x, floor(vUv.y * 2.6 + own * 9.))) - .5) * .20; if (f < .19) k -= .30; else if (f > .82) k += .08; if (fract(u.y * .8 + own) < 1.6 / T) k -= .24; if (r > .97) k -= .16; }
    else if (m == 2) { float b = fract(u.y * 5.333); k = b < .32 ? -.30 : b > .7 ? .14 : 0.; k += (hash(vec2(floor(u.y * 5.333), floor(u.x * 2.))) - .5) * .12 + (hash(vec2(floor(vUv.x * 5. + b * 2.), cell.y)) - .5) * .18; }
    else if (m == 3) { float straw = hash(vec2(cell.x, 7. + vSeed)), f = fract(vUv.y * 2.667 + (straw - .5) * .30); k = (hash(vec2(cell.x, floor(vUv.y * 5. + straw * 3.))) - .5) * .40; if (f < .15) k -= .30; else if (f > .80) k += .12; if (r > .96) k += .18; }
    else if (m == 4) { float row = floor(u.y * 8.), x = u.x * 4. + mod(row, 2.) * .5; float one = hash(vec2(floor(x), row)), f = fract(vUv.y * 8.); k = (one - .5) * .34; if (f < .22 || fract(x) < .10) k -= .24; else if (f > .74) k += .09; if (one > .94) k -= .16; if (r > .95) k -= .12; }
    else if (m == 5) { float row = floor(u.y * 4.), x = u.x * 2. + mod(row, 2.) * .5; vec2 f = vec2(fract(x), fract(u.y * 4.)); k = (hash(vec2(floor(x), row)) - .5) * .24 + (noise(vUv * 9. + vSeed * 5.) - .5) * .14; if (f.y < .14 || f.x < .07) k -= .30; else if (f.y > .80 || f.x > .92) k += .12; if (abs(noise(vUv * 3.1 + vSeed * 3.) - .5) < .016) k -= .16; if (r > .97) k -= .14; }
    else if (m == 6) { vec2 q = vUv * vec2(4.2, 5.2); q.x += .5 * mod(floor(q.y), 2.) + .3 * noise(q * 2.); k = (hash(floor(q)) - .5) * .42; vec2 f = fract(q); if (f.y < .16 || f.x < .13) k -= .30; else if (f.y > .74 && f.x > .2) k += .13; if (r > .93) k -= .12; }
    else if (m == 7) { float row = floor(u.y * 5.333), x = u.x * 5.333 + mod(row, 2.) * .5; float f = fract(vUv.y * 5.333); k = (hash(vec2(floor(x), row)) - .5) * .28; if (f < .20) k -= .32; else if (fract(x) < .22) k -= .16; else if (f > .72 && fract(x) > .4) k += .12; }
    else if (m == 8) { float row = floor(u.y * 5.333), x = u.x * 4. + mod(row, 2.) * .5; k = (hash(vec2(floor(x), row)) - .5) * .30; if (fract(vUv.y * 5.333) < .2) k -= .24; if (fract(x) < .10) k -= .16; }
    else if (m == 9) { // plaster over mud bricks: a few cracks, and here and there a piece has come off
        float off = noise(vUv * 1.7 + vSeed * 17.) * .75 + noise(vUv * 5.3 + vSeed * 5.) * .25; k = (noise(vUv * 3.3 + vSeed * 9.) - .5) * .18; if (r > .94) k -= .09; else if (r < .03) k += .08;
        if (off > .69) { float row = floor(u.y * 8.), x = u.x * 4. + mod(row, 2.) * .5; c *= vec3(.80, .68, .58); k = (hash(vec2(floor(x), row)) - .5) * .30; if (fract(vUv.y * 8.) < .24 || fract(x) < .11) k -= .22; } else if (off > .672) k -= .22; else if (abs(noise(vUv * 1.9 + vSeed * 7.) - .5) < .008) k -= .16; if (vUv.y < .12) k -= .10; }
    else if (m == 10) { k = (noise(vUv * 4.7 + vSeed * 7.) - .5) * .5; k = floor(k * 5.) / 5. * .7; if (r > .96) k -= .2; else if (r < .05) k += .10; float s = abs(fract(vUv.x * 1.15 + vSeed) - .5); if (s < .7 / T) k -= .20; else if (s < 2.6 / T && fract(vUv.y * 7.) < .3) k += .22; } // hides, sewn together
    else if (m == 11) { // leaves hang in bunches, and each bunch is round to the light
        vec3 q = vOwn * 4.2 + vSeed * 9.; q.y += .5 * mod(floor(q.x) + floor(q.z), 2.) + .8 * sin(q.x * 1.3 + q.z * 1.7); q.x += .37 * floor(q.y); vec3 b = floor(q), d = fract(q) - .5; float leaf = hash3(floor(vAt * T * .72) + vSeed), bunch = hash3(b); n = normalize(n + (d + .35 * (vec3(bunch, fract(bunch * 7.3), fract(bunch * 13.1)) - .5)) * 1.5); k = (bunch - .5) * .22 + (leaf - .5) * .40 + d.y * .20; if (leaf > .90) k += .20; else if (leaf < .12) k -= .24; }
    else if (m == 12) { vec2 q = vec2(u.x * 2.667, u.y * 2.286), f = fract(q); bool alone = dot(c, vec3(1.)) < .13, pane = alone || f.x > .26 && f.x < .78 && f.y > .28 && f.y < .82; if (pane) { float on = step(1. - vLit * .8, hash((alone ? floor(vOwn.xy * 1.7) + 5. : floor(q)) + vSeed * 13. + floor(uTime * .02 + vSeed))); c = mix(vec3(.10, .15, .22) + .10 * step(.5, f.x + f.y - .6), vec3(1.30, .70, .20), on * uNight); glow = max(glow, on * uNight); } else k = (hash(floor(q)) - .5) * .06; }
    else if (m == 13) { k = fract(u.x * 8.) < .5 ? -.12 : .10; if (fract(u.y * 1.) < .07) k -= .16; if (noise(vUv * 2.) > .72) c = mix(c, vec3(.32, .13, .07), .35); }
    else if (m == 14) { if (fract(u.x * 1.) < .07 || fract(u.y * 1.) < .07) k -= .22; k += (noise(vUv * 2.3 + vSeed) - .5) * .10; }
    else if (m == 15) { float x = fract(u.x * 4.); k = x < .3 ? -.34 : (hash(floor(vUv * vec2(4., 12.))) - .4) * .4; }
    else if (m == 16) { k = (noise(vAt.xz * 5.) - .5) * .28 + (r > .94 ? -.16 : r < .045 ? .20 : 0.); if (abs(noise(vAt.xz * 1.7 + 9.) - .5) < .012) k -= .16; }
    else if (m == 17) { k = (hash(vec2(cell.x, floor(vUv.y * 4. + hash(vec2(cell.x, 2.)) * 3.))) - .5) * .46; if (r > .97) k -= .2; }
    else if (m == 18) { vec2 f = fract(u * 4.); k = (f.x < .26 || f.y < .26) ? .35 : (u.x + u.y) * .1; }
    else if (m == 19) { vec2 f = fract(vUv * 2.); if (!(f.x < .16 || f.y < .16 || abs(f.x - f.y) < .1 || abs(1. - f.x - f.y) < .1)) discard; }
    else if (m == 20) { k = fract(u.x * 2.) < .5 ? -.26 : .16; }
    else if (m == 21) { if (fract(u.x * 4.) < .26 || fract(u.y * 4.) < .26) k += .22; }
    else if (r > .965) k -= .07;
    if (part == 10.) { float f = hash(vec2(cell.x, cell.y - floor(uTime * 11.))); if (f < vUv.y * 1.5 - .42) discard; k = f > .78 ? .35 : f < .25 ? -.25 : 0.; c = mix(c, c * vec3(1.1, .55, .4), clamp(vUv.y * 1.3 - .25, 0., 1.)); } // flames tear apart as they rise
    k = floor(k * 9. + .5) / 9.; c *= 1. + k; if (part == 0. && vLit > -1.5 && n.y < .5 && m != 11 && m != 12 && glow < .1 && vOwn.y < .27) { float low = vOwn.y + (noise(vec2(vOwn.x + vOwn.z, vOwn.y) * 6. + vSeed) - .5) * .22; if (low < .16) c = mix(c, vec3(.20, .14, .08), low < .07 ? .42 : .24); } // earth splashes up on whatever stands on it
    if (uSnow > 0. && part != 10. && face.y > .35 && glow < .1 && vLit > -1.5) { float s = smoothstep(.0, .5, uSnow + (noise(vAt.xz * 3.1) - .5) * .5 + (r - .5) * (m == 11 ? .05 : .12) - (1. - face.y) * (m == 11 ? .5 : 1.9)); c = mix(c, vec3(.80, .86, .95), step(.5, s)); }
    // A thing being built rises out of its scaffold, with a bright line where the work is.
    if (vBuilt != 1.) { float top = vBuilt < 0. ? -vBuilt : vBuilt < 1. ? vBuilt * 2.6 : vBuilt - 1., over = vOwn.y - top - (hash(floor(vOwn.xz * 6.)) - .5) * .25; if (vBuilt > 1. ? over < 0. : over > 0.) discard; if (abs(vOwn.y - top) < .12) c = mix(c, vec3(.9, .6, .25), .5); }
    vec3 o = lit(c, vAt, n, glow, m == 11 ? 1.4 : bend > .004 ? .55 : 0.); if (uGhost > 0.) { if (bayer(gl_FragCoord.xy) > (uGhost > 1.5 ? .0 : .34)) discard; o = mix(o, uGhostColor, uGhost > 1.5 ? .7 : .42); }
    oColor = vec4(o, glow); oEdge = vec4(face * .5 + .5, part == 10. ? 0. : m == 11 ? .35 : 1.);
}`;
const SHADE_F = 'in vec3 vAt, vN, vColor, vOwn; in vec2 vUv; flat in vec4 vHow; in float vBuilt; out vec4 o; void main() { if (abs(vHow.y - 10.) < .5 || vBuilt < 0. && vOwn.y > -vBuilt || vBuilt >= 0. && vBuilt < 1. && vOwn.y > vBuilt * 2.6) discard; if (int(vHow.x + .5) == 19) { vec2 f = fract(vUv * 2.); if (!(f.x < .2 || f.y < .2 || abs(f.x - f.y) < .12)) discard; } o = vec4(1.); }';
const FULL_V = 'in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
// Outlines: a dark dot where something ends in front of something further off, a light one along the edges that face us.
const INK_F = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D uColor, uEdge; uniform highp sampler2D uDepth; uniform vec2 uSize; uniform float uSpan, uNight, uTime, uRain, uSnowing, uInk, uRush; uniform vec3 uFog, uRight, uUp, uFront; uniform vec4 uGrade; uniform float uDots; uniform vec2 uFrom;
float dep(ivec2 p) { return texelFetch(uDepth, clamp(p, ivec2(0), ivec2(uSize) - 1), 0).r * uSpan; } vec4 edge(ivec2 p) { return texelFetch(uEdge, clamp(p, ivec2(0), ivec2(uSize) - 1), 0); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
    ivec2 p = ivec2(gl_FragCoord.xy); vec4 e = edge(p); vec2 at = gl_FragCoord.xy + uFrom; float luck = hash(at);
    // Leaves have no smooth outline: every dot of a crown, and every dot beside one, looks a dot or two to the side.
    { float far = FINE ? 2.4 : 1.4; ivec2 q = p + ivec2(floor((vec2(luck, hash(at + 57.)) - .5) * 2. * far + .5)); vec4 f = edge(q); if (abs(e.w - .35) < .05 || abs(f.w - .35) < .05) { p = q; e = f; } }
    vec4 c = texelFetch(uColor, clamp(p, ivec2(0), ivec2(uSize) - 1), 0); float d = dep(p); vec3 n = e.xyz * 2. - 1.; float out1 = 0., in1 = 0.; ivec2 S[4] = ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
    for (int i = 0; i < 4; i++) { float q = dep(p + S[i]); vec4 f = edge(p + S[i]); out1 = max(out1, step(.34, q - d) * e.w); vec3 m = f.xyz * 2. - 1.; float bend = 1. - dot(n, m); if (abs(q - d) < .3 && bend > .25 && f.w > .5) in1 = max(in1, step(0., dot(n - m, vec3(.35, 1., .5))) * step(.5, e.w)); }
    vec3 col = c.rgb; float g = c.a; col = mix(col, col * vec3(.42, .40, .52), out1 * uInk * (1. - g)); col += col * in1 * (1. - out1) * .30 * (1. - g);
    // Where things stand close together less of the sky reaches them. What rises out of the plane of this dot, a third of a square and two thirds away, takes a part of it.
    if (uInk > .5 && c.a < .5 && uDots > 9.) {
        float nf = min(dot(n, uFront), -.2), nr = dot(n, uRight), nu = dot(n, uUp), sum = 0.; vec2 way = vec2(cos(luck * 1.5708), sin(luck * 1.5708));
        for (int i = 0; i < 8; i++) { ivec2 s = ivec2(floor(way * ((i & 1) == 0 ? .28 : .62) * uDots + .5)); way = vec2(way.x - way.y, way.x + way.y) * .70710678; vec2 w = vec2(s) / uDots; float rise = d - (nr * w.x + nu * w.y) / nf - dep(p + s); sum += smoothstep(.05, .22, rise) * (1. - smoothstep(.9, 2.2, rise)); }
        col *= mix(vec3(1.), vec3(.46, .44, .60), floor(min(sum / 6., 1.) * 5. + .5) / 5.);
    }
    if (uRain > 0.) for (int i = 0; i < 2; i++) { // two curtains of rain: the near one in long bright streaks, the far one short and faint
        float near = float(1 - i), len = 7. + 9. * near, fall = floor(uTime * 24. * uRush) * (6. + 5. * near), col0 = floor(float(p.x) + float(p.y) * .22 + near * 31.), y = float(p.y) + fall + hash(vec2(col0, near * 5. + 3.)) * 97.;
        if (hash(vec2(col0, floor(y / (len * 3.)))) > 1. - (.05 + .05 * near) * uRain && mod(y, len * 3.) < len) col = mix(col, vec3(.70, .80, .92) * (1. - uNight * .35), .20 + .22 * near);
    }
    if (uSnowing > 0.) for (int i = 0; i < 3; i++) { float z = float(i) * 1.7 + 1., t = floor(uTime * 12. * uRush) / 12.; vec2 q = vec2(p) + vec2(sin(t * .7 + z) * 9. + t * 6. * z, t * 13. * z); if (hash(floor(q) + z * 91.) > 1. - .0021 * uSnowing) col = mix(col, vec3(.95, .97, 1.) * (1. - uNight * .5), .8); }
    o = vec4(col, g);
}`;
const GLOW_F = 'in vec2 vUv; out vec4 o; uniform sampler2D uColor; uniform vec2 uStep; uniform float uFirst; void main() { vec3 s = vec3(0.); float w = 0.; for (int i = -4; i <= 4; i++) { vec4 c = texture(uColor, vUv + uStep * float(i)); float k = exp(-float(i * i) * .12); s += (uFirst > .5 ? c.rgb * c.a : c.rgb) * k; w += k; } o = vec4(s / w, 1.); }';
const SHOW_F = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D uColor, uGlow; uniform highp sampler2D uDepth; uniform vec2 uSize, uShift; uniform float uBig, uGlowing, uFade, uCut; uniform vec4 uGrade; uniform vec2 uScreen;
vec3 tone(vec3 x) { x *= uGrade.w; return clamp((x * (2.4 * x + .06)) / (x * (2.3 * x + .62) + .13), 0., 1.); }
void main() { vec2 q = gl_FragCoord.xy / uBig + uShift; ivec2 p = ivec2(floor(q)); vec3 c = texelFetch(uColor, clamp(p, ivec2(0), ivec2(uSize) - 1), 0).rgb; vec2 u = (vec2(p) + .5) / uSize; c += texture(uGlow, u).rgb * uGlowing; c = tone(c); vec2 v = u - .5; if (uCut < .5) c *= 1. - dot(v, v) * .42; else if (texelFetch(uDepth, clamp(p, ivec2(0), ivec2(uSize) - 1), 0).r > .9999) { o = vec4(0.); return; } c = mix(c, c * uGrade.rgb, .6); o = vec4(pow(c, vec3(1. / 2.05)) * uFade, 1.); }`;

// One triangle that covers the whole picture.
export const screenful = () => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
export function createPixels(canvas, { quality = 2 } = {}) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false, depth: false }); renderer.autoClear = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false;
    const uniforms = { uView: { value: new THREE.Matrix4() }, uTime: { value: 0 }, uWind: { value: .4 }, uSun: { value: V(.5, .8, .3).normalize() }, uSunColor: { value: V(1.5, 1.35, 1.1) }, uSky: { value: V(.55, .65, .85) }, uGroundLight: { value: V(.32, .3, .3) }, uFog: { value: V(.6, .7, .8) }, uCloud: { value: V(0, 0, 0) }, uReach: { value: new THREE.Vector4(0, 0, 0, 0) }, uDots: { value: 16 }, uScreen: { value: new THREE.Vector2(4, 4) }, uNight: { value: 0 }, uSnow: { value: 0 }, uWet: { value: 0 }, uShade: { value: null }, uShadeAt: { value: new THREE.Matrix4() }, uLamps: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4()) }, uLampColor: { value: Array.from({ length: LAMPS }, () => V()) }, uLampCount: { value: 0 } };
    // FINE in a shader: near enough for the finest grain.
    const raw = (vertexShader, fragmentShader, own = {}, more = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'precision highp float; precision highp int;\n' + vertexShader, fragmentShader: 'precision highp float; precision highp int;\n#define FINE (uDots > 19.)\n' + fragmentShader, uniforms: own, ...more });
    const shared = own => ({ ...uniforms, ...own });
    const quad = new THREE.Mesh(screenful()); quad.frustumCulled = false; const stage = new THREE.Scene(), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000); stage.add(quad);
    const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }, soft = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, type: THREE.HalfFloatType, depthBuffer: false };
    // Everything one picture is painted on; the screen has a set of its own, and so have the small pictures for menus.
    const easel = out => { const main = new THREE.WebGLRenderTarget(4, 4, { ...near, count: 2, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(4, 4) }); main.textures[1].type = THREE.UnsignedByteType; return { W: 4, H: 4, big: 1, main, inked: new THREE.WebGLRenderTarget(4, 4, { ...near, type: THREE.HalfFloatType, depthBuffer: false }), glow1: new THREE.WebGLRenderTarget(4, 4, soft), glow2: new THREE.WebGLRenderTarget(4, 4, soft), out: out ? new THREE.WebGLRenderTarget(4, 4, { ...near, depthBuffer: false }) : null }; };
    const fit = (e, w, h, big) => { e.W = w; e.H = h; e.big = big; e.main.setSize(w, h); e.inked.setSize(w, h); e.glow1.setSize(w >> 1, h >> 1); e.glow2.setSize(w >> 1, h >> 1); e.out?.setSize(w, h); };
    const screen = easel(false); let small = null, on = screen, span = quality > 1 ? 2048 : 1024; const shade = new THREE.WebGLRenderTarget(span, span, { ...near, depthTexture: new THREE.DepthTexture(span, span, THREE.UnsignedIntType) }); uniforms.uShade.value = shade.depthTexture;
    const ink = raw(FULL_V, INK_F, { uColor: { value: null }, uEdge: { value: null }, uDepth: { value: null }, uSize: { value: new THREE.Vector2() }, uSpan: { value: 200 }, uNight: uniforms.uNight, uTime: uniforms.uTime, uRain: { value: 0 }, uSnowing: { value: 0 }, uInk: { value: 1 }, uRush: { value: 1 }, uFog: uniforms.uFog, uDots: uniforms.uDots, uFrom: { value: new THREE.Vector2() }, uRight: { value: V() }, uUp: { value: V() }, uFront: { value: V() }, uGrade: { value: new THREE.Vector4(1, 1, 1, 1) } }, { depthTest: false, depthWrite: false });
    const blur = raw(FULL_V, GLOW_F, { uColor: { value: null }, uStep: { value: new THREE.Vector2() }, uFirst: { value: 1 } }, { depthTest: false, depthWrite: false });
    const show = raw(FULL_V, SHOW_F, { uColor: { value: null }, uGlow: { value: null }, uDepth: ink.uniforms.uDepth, uSize: ink.uniforms.uSize, uShift: { value: new THREE.Vector2() }, uBig: { value: 2 }, uGlowing: { value: .55 }, uFade: { value: 1 }, uCut: { value: 0 }, uGrade: ink.uniforms.uGrade, uScreen: { value: new THREE.Vector2() } }, { depthTest: false, depthWrite: false });
    const cam = { x: 0, y: 0, z: 0, turn: .5, pitch: .5236, zoom: 16 }, basis = { r: V(), u: V(), f: V() }; let cssW = 1, cssH = 1, ratio = 1, fine = 1, sharp = true, scale = 1, fx = 0, fy = 0; const depth = 200, casts = [], own = [], rest = [], up = V(0, 1, 0), sr = V(), su = V();
    let shadeAge = 99, shadeKey = 0, last = 0, seen = 0, sum = 0, calm = 0, bad = 0, falls = 0, fell = 0; const coarse = !!globalThis.matchMedia?.('(pointer: coarse)').matches, sort = o => { if (!o.isMesh) return; const s = o.material.userData.shade; if (s) { casts.push(o); own.push(o.material); } else rest.push(o); };
    const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(stage, eye); }, along = v => cam.x * v.x + cam.y * v.y + cam.z * v.z;
    const px = {
        renderer, uniforms, cam, basis, ink: ink.uniforms, show: show.uniforms, stats: { calls: 0, triangles: 0, ms: 0, cpu: 0 }, auto: false, get quality() { return quality; }, get width() { return on.W; }, get height() { return on.H; }, get big() { return screen.big; }, get dot() { return screen.big / ratio; }, get scale() { return on === screen ? scale : 1; }, get cssWidth() { return cssW; }, get cssHeight() { return cssH; },
        // Anything else that is solid: give it a vertex and a fragment shader that write oColor (with the glow) and oEdge (normal, how strongly it is outlined).
        common: (vertex, fragment, own, more) => raw(vertex, LIGHT + fragment, shared(own), more),
        solid({ instanced = true, ghost = false } = {}) {
            const def = instanced ? '#define INSTANCED\n' : '', own = { uPlace: { value: new THREE.Vector4() }, uLook: { value: new THREE.Vector4(1, 1, 0, 0) }, uTint: { value: new THREE.Vector4(1, 1, 1, 1) }, uGhost: { value: ghost ? 1 : 0 }, uGhostColor: { value: V(.3, .9, .6) } }, m = raw(def + SOLID_V, LIGHT + SOLID_F, shared(own));
            m.userData.shade = raw(def + SOLID_V, SHADE_F, { ...shared(own), uView: uniforms.uShadeAt }, { colorWrite: false, side: THREE.DoubleSide }); return m;
        },
        resize(w = canvas.clientWidth, h = canvas.clientHeight, dpr = globalThis.devicePixelRatio || 1, size = fine) {
            cssW = Math.max(1, w); cssH = Math.max(1, h); ratio = Math.min(dpr, 3); fine = size; renderer.setPixelRatio(1); const cw = Math.round(cssW * ratio), ch = Math.round(cssH * ratio); renderer.setSize(cw, ch, false); let big = Math.max(2, Math.round(ratio * [1.6, 1.35, sharp ? 1 : 1.35][quality] * fine)); while (cw * ch / big / big > 2.2e6) big++; scale = Math.max(2, Math.round(ratio * 1.35)) / big; fit(screen, Math.ceil(cw / big) + 1, Math.ceil(ch / big) + 1, big);
        },
        // The town and what happens in it are drawn with finer dots than the maps, whose letters and signs are so many dots high.
        sharpen(yes) { if (yes === sharp) return; sharp = yes; px.resize(cssW, cssH, ratio); },
        // 2: everything. 1: shadows half as fine and drawn every other frame. 0: shadows now and then, larger dots, no glow of its own.
        setQuality(q) { q = Math.max(0, Math.min(2, q)); if (q === quality) return; quality = q; span = q > 1 ? 2048 : 1024; shade.setSize(span, span); shadeAge = 99; px.resize(cssW, cssH, ratio); },
        // Where we look, held to whole dots so that nothing shimmers; what is left over is given back when the picture is enlarged.
        aim() {
            const a = cam.turn * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch); basis.r.set(c, 0, -s); basis.f.set(-s * cp, -sp, -c * cp); basis.u.set(-s * sp, cp, -c * sp);
            const k = cam.zoom, X = along(basis.r) * k, Y = along(basis.u) * k, gx = Math.floor(X), gy = Math.floor(Y); fx = X - gx; fy = Y - gy; show.uniforms.uShift.value.set(on === screen ? fx : 0, on === screen ? fy : 0); { const I = ink.uniforms; I.uFrom.value.set(gx % 4096, gy % 4096); I.uRight.value.copy(basis.r); I.uUp.value.copy(basis.u); I.uFront.value.copy(basis.f); }
            const Z = along(basis.f), sx = 2 * k / on.W, sy = 2 * k / on.H, m = uniforms.uView.value; m.set(basis.r.x * sx, basis.r.y * sx, basis.r.z * sx, -gx * 2 / on.W, basis.u.x * sy, basis.u.y * sy, basis.u.z * sy, -gy * 2 / on.H, basis.f.x * 2 / depth, basis.f.y * 2 / depth, basis.f.z * 2 / depth, -Z * 2 / depth, 0, 0, 0, 1); uniforms.uDots.value = k; uniforms.uScreen.value.set(on.W, on.H);
        },
        light() {
            const S = uniforms.uSun.value, reach = Math.min(70, Math.max(on.W, on.H * 1.9) / cam.zoom * .62 + 4), r = sr.crossVectors(up, S).normalize(), u = su.crossVectors(S, r), k = span / 2 / reach, X = Math.round(along(r) * k) / k, Y = Math.round(along(u) * k) / k, Z = along(S);
            uniforms.uShadeAt.value.set(r.x / reach, r.y / reach, r.z / reach, -X / reach, u.x / reach, u.y / reach, u.z / reach, -Y / reach, -S.x / 60, -S.y / 60, -S.z / 60, Z / 60, 0, 0, 0, 1);
            const key = X * 7.3 + Y * 131.7 + reach * 17.9 + S.x * 911 + S.y * 377, moved = key !== shadeKey; shadeKey = key; return moved;
        },
        render(scene) {
            const t0 = performance.now(), info = renderer.info; info.reset(); renderer.sortObjects = scene.userData.sort ?? true; ink.uniforms.uSize.value.set(on.W, on.H); px.aim(); const moved = px.light(), every = quality > 1 ? 1 : quality ? 2 : 5;
            if (moved || ++shadeAge >= every || on !== screen) {
                shadeAge = on === screen ? 0 : 99; casts.length = own.length = rest.length = 0; scene.traverseVisible(sort); for (const o of casts) o.material = o.material.userData.shade; for (const o of rest) o.visible = false;
                renderer.setRenderTarget(shade); renderer.clear(true, true, false); renderer.render(scene, eye); for (const o of rest) o.visible = true; for (let i = 0; i < casts.length; i++) casts[i].material = own[i];
            }
            renderer.setRenderTarget(on.main); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, false); renderer.render(scene, eye); const { W, H } = on;
            ink.uniforms.uColor.value = on.main.textures[0]; ink.uniforms.uEdge.value = on.main.textures[1]; ink.uniforms.uDepth.value = on.main.depthTexture; show.uniforms.uBig.value = on.big; show.uniforms.uColor.value = on.inked.texture; show.uniforms.uGlow.value = on.glow2.texture;
            pass(ink, on.inked); blur.uniforms.uColor.value = on.inked.texture; blur.uniforms.uFirst.value = 1; blur.uniforms.uStep.value.set(2 / W, 0); pass(blur, on.glow1); blur.uniforms.uColor.value = on.glow1.texture; blur.uniforms.uFirst.value = 0; blur.uniforms.uStep.value.set(0, 2 / H); pass(blur, on.glow2); pass(show, on.out);
            if (on !== screen) return; const now = performance.now(), gap = now - last, st = px.stats; last = now; st.calls = info.render.calls; st.triangles = info.render.triangles; st.cpu += (now - t0 - st.cpu) * .1; if (gap < 250) { st.ms += (gap - st.ms) * .1; if (px.auto) judge(gap); }
        },
        picture: (scene, { w = 48, h = w, ...look }) => px.shoot(w, h, () => { Object.assign(cam, look); px.render(scene); }, { cut: 1, glowing: .3 }),
        // What `draw` renders goes into a picture of its own (ImageData, w × h dots), and the screen stays as it is.
        shoot(w, h, draw, { cut = 0, glowing = show.uniforms.uGlowing.value } = {}) {
            small ||= easel(true); if (small.W !== w || small.H !== h) fit(small, w, h, 1); const keep = { ...cam }, glow = show.uniforms.uGlowing.value, fade = show.uniforms.uFade.value; on = small; show.uniforms.uCut.value = cut; show.uniforms.uFade.value = 1; show.uniforms.uGlowing.value = glowing;
            try { draw(); const data = new Uint8Array(w * h * 4), out = new ImageData(w, h); renderer.readRenderTargetPixels(small.out, 0, 0, w, h, data); /* it comes from the bottom up */ for (let j = 0; j < h; j++) out.data.set(data.subarray((h - 1 - j) * w * 4, (h - j) * w * 4), j * w * 4); return out; } finally { on = screen; Object.assign(cam, keep); show.uniforms.uCut.value = 0; show.uniforms.uFade.value = fade; show.uniforms.uGlowing.value = glow; shadeAge = 99; px.aim(); }
        },
        screen(x, y, z) { const e = uniforms.uView.value.elements, X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], dx = (X * .5 + .5) * screen.W - fx, dy = (Y * .5 + .5) * screen.H - fy; return { x: dx * screen.big / ratio, y: cssH - dy * screen.big / ratio }; },
        ray(x, y, to = { from: V(), to: V() }) { const dx = x * ratio / screen.big + fx, dy = (cssH - y) * ratio / screen.big + fy, k = cam.zoom, X = (dx - screen.W / 2 + Math.floor(along(basis.r) * k)) / k, Y = (dy - screen.H / 2 + Math.floor(along(basis.u) * k)) / k; to.from.set(0, 0, 0).addScaledVector(basis.r, X).addScaledVector(basis.u, Y).addScaledVector(basis.f, along(basis.f) - depth / 2); to.to.copy(basis.f); return to; },
        dispose() { for (const e of [screen, small]) if (e) for (const t of [e.main, e.inked, e.glow1, e.glow2, e.out]) t?.dispose(); shade.dispose(); renderer.dispose(); }
    };
    // Slow frames twice in a row, a few seconds: one step down. Half a minute of quick ones: one step up, but never again once that has failed twice. If even the lowest step is no quicker, something else holds the frames back (a saving mode, say) and the middle one is kept.
    function judge(gap) {
        sum += gap; if (++seen < 60 && sum < 2000) return; const mean = sum / seen, slow = coarse ? 37 : 25; seen = sum = 0;
        bad = mean > slow ? bad + 1 : 0; if (bad === 1) return;
        if (bad) { calm = bad = 0; if (quality > 0) { falls++; if (!fell) fell = mean; px.setQuality(quality - 1); } else if (fell && mean > fell * .92 && fell < 40) { px.auto = false; px.setQuality(1); } } else if (mean < 19) { if (++calm > 30 && quality < 2 && falls < 2) { calm = 0; px.setQuality(quality + 1); } } else calm = 0;
    }
    return px;
}
