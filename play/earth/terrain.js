// The ground, from orbit down to the grass. The six faces of the cube are cut into squares, and those into four again wherever the eye is near enough to want more.
//
// Each square is painted once, on the graphics card, into its own layer of a few big textures: first its heights (ground.js), then the slope and the colour of
// every spot, then what kind of ground it is. Drawing it is then cheap and is one call for them all. The sea is part of it (water.js).
import * as THREE from './lib/three.js';
import { FACES, R, clamp, dot, faceOf, facePoint } from './globe.js';
import { FACE_TILES, GROUND_GLSL, PADS, PADS_GLSL, createGround } from './ground.js';
import { SEA_BAKE_GLSL, SEA_GLSL, seaUniforms } from './water.js';
import { SHARED_GLSL, shared as common, withShared } from './shared.js';
import { picture } from './assets.js';

// By quality: colour texels along a square, how many squares are kept, how deep it goes, how many dots a square may span before it is split, squares painted a frame, squares of mesh along one.
const LEVELS = [
    { size: 129, keep: 110, deep: 8, split: 230, paint: 2, grid: 24, detail: 1 }, { size: 129, keep: 220, deep: 9, split: 170, paint: 3, grid: 32, detail: 1 },
    { size: 257, keep: 190, deep: 10, split: 290, paint: 3, grid: 32, detail: 2 }, { size: 257, keep: 300, deep: 10, split: 220, paint: 4, grid: 48, detail: 2 }
];
const EDGE = 8;                                              // heights are worked out this many texels past the square, for slopes and hollows at its rim

const FULL = 'void main() { gl_Position = vec4(position.xy, 0., 1.); }';
// The square being painted: where it lies and how to get from a texel to a place. tan() is too coarse on some cards for small squares, so those use a curve through three points.
const SQUARE = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec3 uM, uA, uB, uS, uT; uniform vec4 uAt; uniform float uSize, uTexel, uBase, uPer, uDay; uniform int uFace;   // uAt: corner u, v, width, 0
vec2 squareST(vec2 x) { return uAt.z > .13 ? tan((uAt.xy + x * uAt.z) * .785398163) : vec2(uS.x + x.x * (uS.y + x.x * uS.z), uT.x + x.y * (uT.y + x.y * uT.z)); }
vec3 squarePlace(vec2 x) { vec2 s = squareST(x); return normalize(uM + uA * s.x + uB * s.y); }
`;
const MAPS = /* glsl */`
uniform sampler2D uHeight, uCoast, uCover, uLakes; uniform vec4 uLod;
`;
const HEIGHT = SQUARE + MAPS + GROUND_GLSL + PADS_GLSL + /* glsl */`
out vec4 o;
// Gullies: water runs straight down a slope, so waves are laid across it, in cells that each follow the slope at their own spot. \`d\`: the way across. x the height, yz its slope.
vec3 gully(vec2 u, vec2 d, int k) {
    ivec2 c = ivec2(floor(u)); vec2 t = u - vec2(c); vec3 v = vec3(0); float sum = .001;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        uint h = hash3(ivec3(c + ivec2(i, j), uFace * 8 + k)); vec2 r = t - vec2(i, j) - .25 - .5 * vec2(float(h >> 16), float(h & 65535u)) / 65535.; float w = max(1. - dot(r, r) / 1.56, 0.), m = dot(r, d) * 6.2832; w *= w * w;
        v += w * vec3(cos(m), -sin(m) * 6.2832 * d); sum += w;
    }
    return v / sum;
}
float broad(vec2 x) { vec3 P = squarePlace(x) * ${R}.; vec2 m = mapOf(bent(P)); float r = max(smoothRead(uCover, m, uLod.z).a, 0.) * 1020.; return landAlt(P, smoothRead(uHeight, m, uLod.x).r, 1., r, uPer, .17); }
void main() {
    vec2 x = (gl_FragCoord.xy - ${EDGE}.5) / (uSize - 1.); vec3 p = squarePlace(x), P = p * ${R}., q = bent(P); vec2 m = mapOf(q);
    float metres = smoothRead(uHeight, m, uLod.x).r, shore = (smoothRead(uCoast, m, uLod.y).r * 255. - 127.5) / 127.5; vec4 cover = smoothRead(uCover, m, uLod.z);
    if (uTexel < .2 && abs(shore) < .98) shore = (smoothRead(uCoast, mapOf(normalize(q * 256. + coves(P))), uLod.y).r * 255. - 127.5) / 127.5;
    shore = clamp(shore, -1., 1.); float relief = max(cover.a, 0.) * 1020., alt = landAlt(P, metres, shore, relief, uPer, uTexel), skin = 0.;
    // Things too small to stand on but not to see: tree tops, dunes. They go into the slope only.
    if (shore > 0.) {
        float tops = cover.r * (1. - smoothstep(.012, .035, uTexel)), sand = smoothstep(.35, .8, cover.b) * (1. - smoothstep(40., 170., relief)) * (1. - smoothstep(.03, .09, uTexel));
        if (tops > .01) { float a = noised(P * 17.).x, b = noised(P * 39. + 5.).x; skin += tops * (.026 * min(abs(a), .5) + .013 * min(abs(b), .5)); }
        if (sand > .01) { vec4 w = noised(P * .9 + 11.); float a = noised(P * vec3(2.6, 2.6, 2.6) + w.yzw * .8).x, b = noised(P * 7.5 + w.yzw * 1.6).x; skin += sand * (.034 * pow(1. - abs(a), 3.) + .010 * pow(1. - abs(b), 3.)); }
        float wild = smoothstep(70., 260., relief) * (1. - smoothstep(.10, .22, uTexel));
        if (wild > .01) {
            float e = .10 / (uAt.z * ${FACE_TILES}); vec2 U = vec2(atan(squareST(x).x), atan(squareST(x).y)) * ${R}., g = (vec2(broad(x + vec2(e, 0)), broad(x + vec2(0, e))) - vec2(broad(x - vec2(e, 0)), broad(x - vec2(0, e)))) / .20, h = g; float f = 2.3, a = .046 * wild * smoothstep(.10, .75, length(g)), down = 0.;
            for (int k = 0; k < 4; k++) { float keep = 1. - smoothstep(.16, .40, uTexel * f); if (keep <= 0.) break; vec3 n = gully(U * f, vec2(-h.y, h.x) / (length(h) + .25), k); down += keep * a * n.x; h += a * f * n.yz * .8; f *= 2.05; a *= .50; }
            skin += down;
        }
        skin *= smoothstep(0., .5, shore);
    }
    if (uPadN > 0 && shore > 0.) { vec2 site = pads(P, shore); alt = mix(alt, site.y, site.x); skin *= 1. - site.x; }
    o = vec4(alt - uBase, skin, shore, metres);
}`;
// Slopes, as so much along each axis of the face, laid on the ground there.
const SLOPE = SQUARE + /* glsl */`
uniform sampler2D uWork; out vec4 o;
vec4 W(ivec2 i) { return texelFetch(uWork, i, 0); }
void main() {
    vec2 x = (gl_FragCoord.xy - .5) / (uSize - 1.), s = squareST(x); ivec2 i = ivec2(gl_FragCoord.xy) + ${EDGE}; vec3 r = uM + uA * s.x + uB * s.y; float len = length(r); vec3 p = r / len;
    vec4 a = W(i - ivec2(1, 0)), b = W(i + ivec2(1, 0)), c = W(i - ivec2(0, 1)), d = W(i + ivec2(0, 1)); vec2 h = vec2(b.x + b.y - a.x - a.y, d.x + d.y - c.x - c.y) * .5;
    vec2 step2 = (1. + s * s) * .785398163 * uAt.z / (uSize - 1.) * ${R}. / len; vec3 A = uA - p * dot(uA, p), B = uB - p * dot(uB, p); float la = length(A), lb = length(B); A /= la; B /= lb;
    h /= step2 * vec2(la, lb); float k = dot(A, B), q = 1. / max(1. - k * k, .05); o = vec4((h.x - k * h.y) * q, (h.y - k * h.x) * q, 0., 0.);
}`;
const GRID = SQUARE + /* glsl */`
uniform sampler2D uWork; uniform float uGrid; out vec4 o;
float H(vec2 g) { g = clamp(g, 0., uGrid); return texelFetch(uWork, ivec2(g * (uSize - 1.) / uGrid + .5) + ${EDGE}, 0).x; }
void main() {                                               // the height of a corner of the mesh, and what it is in the coarser mesh one step up
    vec2 g = gl_FragCoord.xy - .5, e = mod(g, 2.); float h = H(g); o = vec4(h, e.x + e.y < .5 ? h : (H(g - e) + H(g + e)) * .5, 0., 0.);
}`;
// What the ground looks like: the photograph, made sharp again with what the heights and the kind of land say must be there.
const LOOK = SQUARE + MAPS + GROUND_GLSL + PADS_GLSL + SEA_BAKE_GLSL + /* glsl */`
uniform sampler2D uWork, uDayMap, uWinter; uniform float uHasLakes; out vec4 o;
float N1(vec3 x) { return noised(x).x; }
vec3 linear(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
void main() {
    float every = (uSize - 1.) / (OUT - 1.); ivec2 i = ivec2((gl_FragCoord.xy - .5) * every + .5) + ${EDGE}; vec2 x = (gl_FragCoord.xy - .5) / (OUT - 1.); float fine = uTexel * every;
    vec4 w = texelFetch(uWork, i, 0); vec3 p = squarePlace(x), P = p * ${R}., q = bent(P); vec2 m = mapOf(q); vec4 cover = clamp(smoothRead(uCover, m, uLod.z), 0., 1.);
    float shore = w.z, metres = w.w, relief = cover.a * 1020., alt = w.x + uBase, high = alt / uPer, lat = p.y;
    #define H(d) dot(texelFetch(uWork, i + (d), 0).xy, vec2(1, deepen))
    float wildness = smoothstep(70., 260., relief), deepen = wildness, here = w.x + w.y * deepen, hl = H(ivec2(-1, 0)), hr = H(ivec2(1, 0)), hd = H(ivec2(0, -1)), hu = H(ivec2(0, 1));
    float slope = length(vec2(hr - hl, hu - hd)) / (2. * uTexel);
    // How far a spot stands over, or lies under, the ground round it: near by, and in the wider valley.
    float c1 = 0., c2 = 0.; for (int k = 0; k < 8; k++) { float a = float(k) * .785398; vec2 d = vec2(cos(a), sin(a)); c1 += H(ivec2(d * 3.)); c2 += H(ivec2(d * 7.9)); }
    float bump = (here - c1 / 8.) / (3. * uTexel), hollow = (here - c2 / 8.) / (8. * uTexel);
    float big = N1(P * .33 + 40.), mid = N1(P * 1.7 + 9.), small = fine < .12 ? N1(P * 6.1) : 0., tiny = fine < .03 ? N1(P * 23.) : 0.;

    // The season: 1 in mid January, 0 in mid July.
    float cold = .5 + .5 * cos((uDay - 15.) * .0172142); vec3 base, summer = linear(smoothRead(uDayMap, m, uLod.w).rgb), winter = linear(smoothRead(uWinter, m, uLod.w).rgb);
    // Winter comes and goes in patches: a white field is white or it is not, only the green between fades.
    float deep = smoothstep(.34, .92, cold), snowy = smoothstep(.30, .55, min(winter.r, winter.b)) * (1. - smoothstep(.30, .55, min(summer.r, summer.b))); base = mix(summer, winter, mix(deep, smoothstep(-.14, .14, deep - .5 + big * .28 + mid * .26 + small * .12), snowy));
    base = max(base, vec3(.003)); float lum = dot(base, vec3(.25, .6, .15)); base = max(mix(vec3(lum), base, mix(.92, 1.10, smoothstep(.01, .10, fine))), 0.) * mix(2.5, 1.12, smoothstep(0., .30, lum)); lum = dot(base, vec3(.25, .6, .15));
    float white = smoothstep(.40, .66, min(base.r, base.b)), rough = smoothstep(60., 320., relief);
    float forest = cover.r, farm = cover.g * (1. - rough * .7) * (1. - white), bare = cover.b;

    // Snow lies where it is cold and high (the lowest snow by latitude and season, higher in dry lands), less on what is steep, more in what is hollow.
    float wane = .5 + .5 * (lat > 0. ? 1. : -1.) * (2. * cold - 1.), al = abs(lat), deg = degrees(asin(al));      // wane: 1 in the winter of this half of the world
    float line = mix(5000., 5900., smoothstep(4., 27., deg)) - (clamp(deg, 29., 60.) - 29.) * 142. - max(deg - 60., 0.) * 60. - 1500. * wane * smoothstep(24., 44., deg) + 500. * bare;
    float lean = slope + small * .14 + tiny * .10, over = clamp((alt - max(metres, 0.) * uPer) / clamp(relief * .00056, .02, .36), -.6, 1.2);       // over: a ridge stands out of the ground round it, a valley lies under it
    float snow = smoothstep(-420., 520., high + (mid * 620. + small * 420. + tiny * 160.) * (.35 + rough) - line) * smoothstep(.40, .70, al + high / 9000.);
    float real = smoothstep(.40, .60, white + (over * .34 + mid * .26 + small * .22 + tiny * .12) * rough * (1. - .6 * smoothstep(.75, .95, white) * (1. - rough))); snow = max(snow * smoothstep(1500., 2600., high + al * 2600.), mix(white, real, rough));
    float steep = smoothstep(.38, .82, lean); snow *= 1. - smoothstep(.55, 1.05, lean - hollow * .7) * .94 * smoothstep(.0, .25, rough); snow = clamp(snow, 0., 1.);
    float rock = clamp(steep * (.25 + .75 * rough) + rough * smoothstep(.04, .14, bump) * .4, 0., 1.) * (1. - snow);
    // Real snow in the picture that ours has melted must go too, and the other way round.
    vec3 green = mix(vec3(.060, .080, .034), vec3(.10, .095, .06), smoothstep(1400., 3400., high)); vec3 soil = mix(base, green, white * (1. - snow));

    // Building sites: trodden earth where it was levelled, bare rock where the slope was cut.
    float site = uPadN > 0 && shore > 0. ? pads(P, shore).x : 0., cut = site * (1. - site) * 4. * smoothstep(.42, .80, slope); rock = max(rock * (1. - site), cut * .9); snow *= 1. - cut;

    // Rock takes its colour from the land it is part of.
    float soilLum = dot(soil, vec3(.3, .6, .1)); vec3 stone = mix(vec3(.165, .150, .135), soil / max(soilLum, .02) * .15, .45) * (1. + bare * .9) * (1. + .30 * N1(vec3(high * .012, big * 3., mid)) + .25 * small);
    vec3 c = soil;
    // Valleys are greener and darker, ridges paler and drier.
    float relax = 1. - smoothstep(.0, .5, white); c *= 1. + clamp(bump * 1.3 + hollow * .9, -.42, .5) * mix(.35, 1., rough) * relax; c = mix(c, c * vec3(.86, 1.02, .80), clamp(-hollow * 3., 0., 1.) * (1. - bare) * rough * .7);
    c *= 1. + (mid * .16 + small * .20 + tiny * .16) * (1. - .5 * bare) + big * .08; c = mix(c, c * vec3(1.10, .99, .84), clamp(mid * .9 + small * .5, 0., 1.) * .5);
    // Woods: dark tree tops with darker gaps.
    float tops = forest * (1. - smoothstep(.03, .10, fine)) * (1. - snow * .6), woods = smoothstep(-.18, .16, forest - .42 + mid * .55 + small * .30) * (1. - rock) * (1. - site) * (1. - farm * .6) * (1. - smoothstep(.10, .30, fine));
    c = mix(c, vec3(.030, .047, .018) * (.7 + 1.0 * clamp(lum * 9., .3, 1.4)) * (1. + .35 * big + .45 * mid + .40 * small) * (1. + vec3(.35, .10, -.10) * (mid + small)), woods * .62 * (1. - white)); if (tops > .02 && woods > .02) c *= 1. + woods * min(tops * 1.5, 1.) * .44 * clamp(abs(N1(P * 17.)) * 2.9 + abs(N1(P * 39. + 5.)) * 1.7 - 1.05 + tiny * .5, -1., 1.);

    // Farmland: one field after another, each with its own crop, lanes between them; rounds of watered green in dry land.
    float fields = smoothstep(.10, .22, farm) * (1. - woods) * (1. - rock) * (1. - snow) * (1. - site) * (1. - smoothstep(.035, .11, fine)) * smoothstep(.55, .28, slope);
    if (fields > .01) {
        vec2 inside, span, U = vec2(atan(squareST(x).x), atan(squareST(x).y)) * ${R}.; vec4 f = fieldsAt(uFace, U, inside, span); float r = f.z, s = fract(r * 7.31); fields *= smoothstep(-.03, .03, farm - .16 - .34 * fract(r * 13.7)); float grow = 1. - cold; if (lat < 0.) grow = cold;
        vec3 crop = r < .22 ? mix(vec3(.55, .52, .50), vec3(1.42, 1.27, .90), grow) : r < .40 ? vec3(.62, .84, .52) : r < .56 ? mix(vec3(1.15, .98, .86), vec3(.80, 1.12, .60), grow) : r < .70 ? vec3(1.28, 1.02, .82) : r < .86 ? vec3(.78, .92, .66) : vec3(1.34, 1.30, 1.00);
        crop = mix(vec3(1), crop, .78) * (.86 + .28 * s); float dry = smoothstep(.10, .20, lum) * smoothstep(.22, .50, bare) * (1. - forest);
        if (s < dry * .85 && min(span.x, span.y) > .24) { float d = length(inside - span * .5) - min(span.x, span.y) * .47; float edge = smoothstep(fine, -fine, d); crop = mix(vec3(1.02), mix(vec3(.20, .42, .16), vec3(.45, .52, .22), step(.6, fract(r * 31.))), edge); }
        if (fine < .02) crop *= 1. + .10 * sin(f.w * 340. * (.7 + .6 * s)) * (1. - smoothstep(.003, .009, fine));                 // rows
        float hedge = 1. - smoothstep(.010, .010 + max(fine, .006), f.x), lane = 1. - smoothstep(.012, .012 + max(fine, .006), f.y);
        crop = mix(crop, vec3(.50, .62, .42), hedge * .75 * (1. - smoothstep(.02, .08, fine))); crop = mix(crop, vec3(1.5, 1.35, 1.15), lane * (1. - smoothstep(.03, .10, fine)));
        c *= mix(vec3(1), crop, fields);
    }
    // Sand: long dunes catch the light on one side.
    float sand = smoothstep(.35, .8, bare) * (1. - smoothstep(40., 170., relief)) * (1. - snow); c *= 1. + sand * clamp(w.y * 5. - .07, -.2, .25) * vec3(1., .96, .85);
    if (site > 0.) c = mix(c, mix(vec3(.190, .160, .118), c * 1.5, .40) * (1. + .22 * small + .20 * tiny), smoothstep(.15, .95, site + small * .25) * .72 * (1. - snow * .8));
    c = mix(c, stone, rock * .78); float ice = smoothstep(.55, .9, white) * (1. - rock);
    c = mix(c, mix(vec3(.70, .74, .80), vec3(.86, .88, .90), clamp(.5 + hollow * 3. + small * .5, 0., 1.)) * (1. - .22 * clamp(-hollow * 4., 0., 1.)), snow * .94);
    // The shore: a strip of beach, wet by the water.
    float beach = (1. - smoothstep(.10, .34, shore + small * .10)) * (1. - steep * .8) * (1. - snow) * (1. - smoothstep(.62, .86, al)) * (1. - smoothstep(.02, .06, fine)) * smoothstep(-.35, .3, mid + small * .5 + .15); c = mix(c, mix(vec3(.30, .25, .18), c * 1.6, .35) * (.45 + .55 * smoothstep(.0, .12, shore)), beach * .75);
    if (uHasLakes > .5) { float lake = smoothstep(.45, .62, smoothRead(uLakes, m, uLod.y).r); c = mix(c, vec3(.010, .034, .052), lake * (1. - snow * .7)); rock *= 1. - lake; snow *= 1. - lake * .5; }
#ifdef KIND
    float open = 1. - max(rock, snow); o = vec4(rock, snow, max(bare, site * .5) * open, clamp(.5 + .5 * (fields - max(woods, forest * .5)), 0., 1.));
    if (shore < 0.) o.g = smoothstep(.78, .92, textureLod(uCoast, m, log2(float(textureSize(uCoast, 0).x) / 512.)).r);      // on water: how much of a pond it is, for no surf beats there
#else
    if (shore < 0.) { float n = big * .8 + mid * .3; vec3 s = seaColour(-metres, shore, lat, n, fine); c = mix(s, c, smoothstep(-.06, 0., shore)); }
    o = vec4(sqrt(clamp(c, 0., 1.)), .5 + .5 * shore);
#endif
}`;
// Which region a spot belongs to, which is the next one, and how clearly the first wins: from that a smooth line can be drawn between two countries.
const REGION = SQUARE + GROUND_GLSL + /* glsl */`
precision highp usampler2D; uniform usampler2D uRegion; out uvec4 o;
void main() {
    vec2 x = (gl_FragCoord.xy - .5) / (OUT - 1.); vec2 s = vec2(textureSize(uRegion, 0)), t = mapOf(bent(squarePlace(x) * ${R}.)) * s - .5, i = floor(t), f = t - i, f2 = f * f, f3 = f2 * f; ivec2 S = ivec2(s);
    vec4 wx = vec4((1. - f.x) * (1. - f.x) * (1. - f.x), 3. * f3.x - 6. * f2.x + 4., -3. * f3.x + 3. * f2.x + 3. * f.x + 1., f3.x) / 6., wy = vec4((1. - f.y) * (1. - f.y) * (1. - f.y), 3. * f3.y - 6. * f2.y + 4., -3. * f3.y + 3. * f2.y + 3. * f.y + 1., f3.y) / 6.;
    uint id[16]; float v[16]; int n = 0;
    for (int b = 0; b < 4; b++) for (int a = 0; a < 4; a++) {
        ivec2 c = ivec2(i) + ivec2(a, b) - 1; c.x = (c.x + S.x) % S.x; c.y = clamp(c.y, 0, S.y - 1); uint r = texelFetch(uRegion, c, 0).r; float w = wx[a] * wy[b]; int k = 0;
        for (; k < n; k++) if (id[k] == r) { v[k] += w; break; } if (k == n) { id[n] = r; v[n] = w; n++; }
    }
    uint A = 0u, B = 0u; float va = -1., vb = -1.; for (int k = 0; k < n; k++) if (v[k] > va) { vb = va; B = A; va = v[k]; A = id[k]; } else if (v[k] > vb) { vb = v[k]; B = id[k]; } if (n == 1) B = A;
    o = uvec4(A & 255u, B & 255u, A >> 8 | B >> 8 << 4, uint(clamp((va - max(vb, 0.)) * 255., 0., 255.)));
}`;

const VERTEX = SHARED_GLSL + /* glsl */`
in vec3 iS, iT; in vec4 iTile, iMorph; in float iLayer; uniform highp sampler2DArray uMesh; uniform vec3 uAxes[18]; uniform float uGrid;   // iTile: u, v, width, face; iMorph: height the layer counts from, near, far, skirt
out vec3 vPlace, vDrawn, vUp, vThin, vGlow; out vec2 vAt, vTiles; flat out float vLayer; flat out vec3 vA, vB; flat out float vWide;
#include <common>
#include <shadowmap_pars_vertex>
void main() {
    int f = int(iTile.w) * 3; vec2 g = position.xy, x = g / uGrid, s = iTile.z > .13 ? tan((iTile.xy + x * iTile.z) * .785398163) : vec2(iS.x + x.x * (iS.y + x.x * iS.z), iT.x + x.y * (iT.y + x.y * iT.z));
    vec3 p = normalize(uAxes[f] + uAxes[f + 1] * s.x + uAxes[f + 2] * s.y), up; vec2 h = texelFetch(uMesh, ivec3(ivec2(g), int(iLayer)), 0).xy + iMorph.x; float l = distance(bendAt(p, h.x, up), uEye);
    float alt = mix(h.x, h.y, smoothstep(iMorph.y, iMorph.z, l)) - position.z * iMorph.w; vec3 at = bendAt(p, alt, up);
    vPlace = p; vDrawn = at; vUp = up; vAt = x; vTiles = (iTile.xy + x * iTile.z) * ${FACE_TILES}; vLayer = iLayer; vA = uAxes[f + 1]; vB = uAxes[f + 2]; vWide = iTile.z * ${FACE_TILES};
    vec4 worldPosition = vec4(at, 1.), mvPosition = viewMatrix * worldPosition; gl_Position = projectionMatrix * mvPosition;
#ifndef SHADOW
    airTo(at, p, up, vThin, vGlow); vec3 transformedNormal = normalize((viewMatrix * vec4(up, 0.)).xyz);
    #include <shadowmap_vertex>
#endif
}`;
const FRAGMENT = SHARED_GLSL + GROUND_GLSL + SEA_GLSL + /* glsl */`
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
precision highp usampler2DArray;
in vec3 vPlace, vDrawn, vUp, vThin, vGlow; in vec2 vAt, vTiles; flat in float vLayer; flat in vec3 vA, vB; flat in float vWide; out vec4 outColour;
uniform highp sampler2DArray uColour, uSlope, uKind, uDetail, uDents; uniform usampler2DArray uRegions; uniform sampler2D uLights, uOwners; uniform vec4 uMap; uniform float uSize, uKindSize, uRegionSize; uniform vec3 uCast;
#define gl_FragColor outColour
vec2 texel(float n) { return (vAt * (n - 1.) + .5) / n; }
// One kind of ground close by: two sizes of the same picture laid across each other, so that neither is seen to repeat. xyz colour (1 on average), w how high it stands.
vec4 ground(int k, vec2 u, vec2 dx, vec2 dy, inout vec2 dent, float w, float far) {
    float fk = float(k); vec4 a = textureGrad(uDetail, vec3(u, fk), dx, dy); vec2 r = mat2(.788, .616, -.616, .788) * u * .213 + .37; vec4 b = textureGrad(uDetail, vec3(r, fk), dx * .213, dy * .213);
    vec3 A = a.rgb * a.rgb * 4.4, B = b.rgb * b.rgb * 4.4; vec3 c = mix(A, vec3(1), far) * mix(vec3(1), B, .62);
#if DETAIL > 1
    dent += w * ((textureGrad(uDents, vec3(u, fk), dx, dy).xy * 2. - 1.) * (1. - far) + (textureGrad(uDents, vec3(r, fk), dx * .213, dy * .213).xy * 2. - 1.) * .7);
#endif
    return vec4(c, dot(c, vec3(.33)));
}
// Whose land a corner of the region layer is, and how surely: + for \`mine\`, - for another's.
float side(ivec2 i, float mine, out float who) { uvec4 r = texelFetch(uRegions, ivec3(i, int(vLayer)), 0); uint A = r.x | (r.z & 15u) << 8, B = r.y | (r.z >> 4) << 8; float a = texelFetch(uOwners, ivec2(int(A), 0), 0).a, b = texelFetch(uOwners, ivec2(int(B), 0), 0).a, d = a == b ? 1. : float(r.w) / 255.; who = a; return a == mine ? d : -d; }
void main() {
    vec3 p = normalize(vPlace), V = uEye - vDrawn; float l = length(V); V /= l; vec2 st = texel(uSize); vec4 c = texture(uColour, vec3(st, vLayer)); vec2 g = texture(uSlope, vec3(st, vLayer)).xy; vec3 base = c.rgb * c.rgb;
    vec2 tx = dFdx(vTiles), ty = dFdy(vTiles); float px = sqrt(max(dot(tx, tx), dot(ty, ty))), shore = c.a * 2. - 1., soft = max(fwidth(c.a) * 1.2, .004), land = smoothstep(-soft, soft, shore);
    vec3 A = normalize(vA - p * dot(vA, p)), B = normalize(vB - p * dot(vB, p)); vec4 kind = texture(uKind, vec3(texel(uKindSize), vLayer)); float shine = 0.;
    float close = 1. - smoothstep(.012, .055, px);
    if (close > 0. && land > 0.) {                          // real ground: grass, leaves, soil, sand, rock, snow, ploughed land, stony heath
        float farm = max(kind.a * 2. - 1., 0.), wood = max(1. - kind.a * 2., 0.), left = max(1. - kind.r - kind.g - kind.b, 0.), wet = 1. - smoothstep(.05, .3, shore), lush = smoothstep(1.05, 1.5, base.g / max(base.r, .004)); float w[8];
        w[4] = kind.r; w[5] = kind.g; w[3] = kind.b * .75 + wet * left; w[2] = kind.b * .25 + left * (1. - lush) * .55 * (1. - farm); w[6] = left * farm * .8; w[1] = left * wood; w[7] = left * (1. - farm) * (1. - wood) * smoothstep(.12, .4, length(g)); w[0] = max(left * (1. - wood) * (1. - farm * .8) - w[7] - w[2], 0.) + .02;
        vec2 u = vTiles * 1.9, dx = tx * 1.9, dy = ty * 1.9, dent = vec2(0); float far = smoothstep(.0035, .016, px), top = 0., sum = 0.; vec3 t = vec3(0); vec4 s[8];
        for (int k = 0; k < 8; k++) if (w[k] > .06) { vec2 d = vec2(0); s[k] = ground(k, u + float(k) * .31, dx, dy, d, 1., far); s[k].w = w[k] * (.35 + s[k].w); top = max(top, s[k].w); dent += d * w[k]; }
        for (int k = 0; k < 8; k++) if (w[k] > .06) { float q = max(s[k].w - top * .55, 0.); t += s[k].rgb * q; sum += q; }
        base *= mix(vec3(1), t / max(sum, 1e-3), close * land * .92); g -= dent * close * (.55 + .35 * kind.r); g += 0.;
    }
    vec3 n = normalize(p - A * g.x - B * g.y);
    float shade = cloudShade(p), day = dayAt(p), shadow = 1.;
#ifdef USE_SHADOWMAP
    { float edge = 1. - smoothstep(.75, .98, length(vDrawn) / uCast.x); if (edge > 0.) shadow = mix(1., getShadowMask(), edge * uCast.y); }
#endif
    bool moonKey = uMoon.w > 0. && dot(uKey, uMoon.xyz) > .999; vec3 sun = sunAt(p) * SUN * shade * (moonKey ? 1. : shadow), moon = vec3(.55, .70, 1.) * uMoon.w * shade * (moonKey ? shadow : 1.);
    float open = .5 + .5 * dot(n, p), tilt = clamp(dot(n, p), 0., 1.); vec3 amb = mix(mix(vec3(.30, .40, .60) * day * 1.15, uSky, uNear), uGround, .30 * (1. - open)) * mix(.45, 1., tilt);
    float nl = dot(n, uSun), nm = dot(n, uMoon.xyz); vec3 lit = sun * max(nl, 0.) + moon * max(nm, 0.) + amb; vec3 col = base * RECIPROCAL_PI * lit;
    // Snow and wet sand shine a little.
    { vec3 H = normalize(V + uSun); col += sun * kind.g * land * pow(max(dot(n, H), 0.), 24.) * .05 * max(nl, 0.); }

    if (land < 1.) {
        float lost, icy = iceAt(p, noised(p * 60.).x + noised(p * 220.).x * .5 + (px < .4 ? noised(p * 900.).x * .4 : 0.)), nearShore = 1. - smoothstep(.02, .62, -shore); vec2 s = seaSlope(vTiles, l, px, lost) * mix(1., .45, nearShore);
        vec3 N = normalize(p - A * s.x * .20 - B * s.y * .20), Rf = reflect(-V, N), H = normalize(V + uSun); float nv = max(dot(N, V), .02), f = .02 + .98 * pow(1. - nv, 5.) * mix(1., .55, clamp(lost, 0., 1.)), rough = mix(.10, .47, clamp(lost * .45, 0., 1.));
        float a2 = rough * rough * rough * rough, nh = max(dot(N, H), 0.), dd = nh * nh * (a2 - 1.) + 1., D = a2 / (3.1416 * dd * dd), ndl = max(dot(N, uSun), 0.), glint = min(D * .25 / max(nv * .7 + .3, .1), 6.) * (.02 + .98 * pow(1. - max(dot(V, H), 0.), 5.));
        vec3 sky = mix(airLight(p, -Rf) * .55, uSky * .55, uNear) * mix(1.15, .55, clamp(dot(Rf, p), 0., 1.)), body = c.rgb * c.rgb;
        vec3 sea = body * RECIPROCAL_PI * (sun * max(dot(p, uSun), 0.) + moon * max(dot(p, uMoon.xyz), 0.) + amb) * (1.12 + s.x * .5 * (1. - lost * .2)) + sky * f + sun * ndl * glint;
        if (uMoon.w > 0.) { vec3 M = normalize(V + uMoon.xyz); sea += moon * pow(max(dot(N, M), 0.), 220.) * 1.6; }
        // Surf: one soft, uneven band of foam that comes up the shore and dies away again, never the same twice along it.
        if (px < .03 && shore > -.5) {
            float k = (1. - smoothstep(.008, .03, px)) * (1. - smoothstep(.05, .4, kind.g)), q = noised(p * 256. * 2.3).x, r = noised(p * 256. * 19. + vec3(uTime * .10)).x + .6 * (px < .008 ? noised(p * 256. * 53. - vec3(uTime * .16)).x : 0.), beat = .5 + .5 * sin(uTime * .55 + q * 9.);
            float reach = (.035 + .11 * beat * smoothstep(-.35, .4, q)), foam = smoothstep(reach, reach * .25, -shore) * smoothstep(-.30, .32, r + .35 * (1. - beat)) * mix(1., .35, smoothstep(.75, 0., beat));
            float back = smoothstep(reach * 2.6, reach * 1.2, -shore) * smoothstep(.12, .48, r) * .45; sea = mix(sea, vec3(.74, .78, .78) * RECIPROCAL_PI * (sun * max(nl, 0.) + moon * max(nm, 0.) + amb), clamp(foam * .8 + back, 0., .85) * k);
        }
        // Sea ice: floes with dark leads between them.
        if (icy > 0.) { float crack = mix(smoothstep(.02, .10, abs(noised(p * 420.).x)), .88, smoothstep(.03, .09, px)); if (px < .10) crack *= mix(smoothstep(.02, .12, abs(noised(p * 1500.).x)), .92, .4 + .6 * smoothstep(.02, .08, px)); crack *= .86 + .28 * noised(p * 38.).x + .16 * noised(p * 110.).x; vec3 floe = vec3(.62, .70, .78) * RECIPROCAL_PI * (sun * max(dot(p, uSun), 0.) + moon * max(dot(p, uMoon.xyz), 0.) + amb); sea = mix(sea, floe, icy * mix(.35, .96, crack)); }
        col = mix(sea, col, land);
    }
    // Cities by night: the real lights, broken up into sparks when one comes nearer than the picture goes.
    float dark = nightAt(p); vec3 lamps = vec3(0);
    if (dark > 0.) {
        float close = smoothstep(.31, .63, uNear);              // from here in the streets and houses carry their own light
        vec2 m = mapAt(p); float s = textureLod(uLights, m, 0.).r; s *= s; float fineness = 1. - smoothstep(.05, .5, px), spark = 1.; if (fineness > 0. && s > .002) { float a = noised(p * 256. * 7.).x, b = noised(p * 256. * 21.).x; spark = mix(1., pow(clamp(.55 + a * .9 + b * .8, 0., 2.2), 2.4), fineness); }
        lamps = mix(vec3(1., .55, .22), vec3(1., .82, .58), clamp(s * 1.6, 0., 1.)) * s * mix(spark, 1., close) * dark * mix(2.1, .05, close) * land;
    }
    // Countries.
    if (uMap.x + uMap.y > 0.) {
        vec2 t = vAt * (uRegionSize - 1.), i = floor(t), f = t - i; ivec2 I = ivec2(i), J = ivec2(uRegionSize) - 1; float me, who, v0, v1, v2, v3; ivec2 near = min(I + ivec2(step(.5, f)), J); side(near, -1., me);
        v0 = side(min(I, J), me, who); v1 = side(min(I + ivec2(1, 0), J), me, who); v2 = side(min(I + ivec2(0, 1), J), me, who); v3 = side(min(I + ivec2(1, 1), J), me, who); float v = mix(mix(v0, v1, f.x), mix(v2, v3, f.x), f.y);
        uvec4 r = texelFetch(uRegions, ivec3(near, int(vLayer)), 0); vec4 own = texelFetch(uOwners, ivec2(int(r.x | (r.z & 15u) << 8), 0), 0); float d = abs(v) * uMap.z, on = land * step(.002, own.a);
        float lineW = clamp(px * mix(1.3, .95, uNear), .008, .17), line = 1. - smoothstep(lineW * .6, lineW * 1.5, d), glow = exp(-d / clamp(px * 9., .22, .40)) * (1. - smoothstep(.12, .35, px)); vec3 tint = pow(own.rgb, vec3(2.2)), light = (sun * .6 + amb + .5) * RECIPROCAL_PI;
        col = mix(col, tint * light * 1.7 * (.55 + 1.3 * dot(col, vec3(.4)) / max(dot(light, vec3(.33)), .05)), on * uMap.x * mix(.40, .85, glow)); col = mix(col, mix(vec3(.90, .92, .88), tint * 1.3, .45 * uNear) * light * 1.2, on * line * uMap.y);
    }
    outColour = vec4((nightEye(col) + lamps) * vThin + vGlow, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;

const data = (array, w, h, format, type, filter, mips) => { const t = new THREE.DataTexture(array, w, h, format, type); t.magFilter = filter; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : filter; t.generateMipmaps = !!mips; t.wrapS = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
const image = (bitmap, mips = true, grey = false) => { const t = new THREE.Texture(bitmap); if (grey) t.format = THREE.RedFormat; t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mips; t.needsUpdate = true; return t; };

// The eight kinds of ground, one under the other in two pictures.
async function details(size) {
    const [a, b] = await Promise.all([picture('tex/ground.webp', { resizeWidth: size, resizeHeight: size * 8 }), picture('tex/bumps.webp', { resizeWidth: size * 2, resizeHeight: size * 8 })]);
    const read = (p, w, h) => { const c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); c.drawImage(p, 0, 0); p.close(); return c.getImageData(0, 0, w, h).data; }, A = read(a, size, size * 8), B = read(b, size * 2, size * 8), C = new Uint8Array(size * size * 8 * 4);
    for (let y = 0, o = 0; y < size * 8; y++) for (let x = 0; x < size; x++, o += 4) { C[o] = B[(y * size * 2 + x) * 4]; C[o + 1] = 255 - B[(y * size * 2 + x + size) * 4]; C[o + 3] = 255; }
    return [A, C].map(d => { const t = new THREE.DataArrayTexture(new Uint8Array(d.buffer, d.byteOffset, d.length), size, size, 8); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; });
}

export async function createTerrain({ world, look, shared = common, quality = 2, renderer, bend }) {
    const Q = LEVELS[clamp(quality, 0, 3)], T = Q.size, K = (T - 1) / 4 + 1, G = (T - 1) / 2 + 1, rise = m => world.rise(m), group = new THREE.Group();
    // ---- The maps the ground is made from.
    const half = new Uint16Array(look.height.w * look.height.h); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(look.height.data[i]);
    const coverTex = image(look.cover), maps = {
        uHeight: { value: data(half, look.height.w, look.height.h, THREE.RedFormat, THREE.HalfFloatType, THREE.LinearFilter, true) }, uCoast: { value: data(look.coast.data, look.coast.w, look.coast.h, THREE.RedFormat, THREE.UnsignedByteType, THREE.LinearFilter, true) },
        uCover: { value: coverTex }, uLakes: { value: look.lakes ? data(look.lakes.data, look.lakes.w, look.lakes.h, THREE.RedFormat, THREE.UnsignedByteType, THREE.LinearFilter, true) : null }, uHasLakes: { value: look.lakes ? 1 : 0 }, uLod: { value: new THREE.Vector4() },
        uDayMap: { value: image(look.day) }, uWinter: { value: image(look.winter || look.day) }, uRegion: { value: data(look.region.data, look.region.w, look.region.h, THREE.RedIntegerFormat, THREE.UnsignedShortType, THREE.NearestFilter) }
    };
    maps.uRegion.value.internalFormat = 'R16UI';
    const [detail, dents] = await details(quality < 1 ? 256 : 512);

    // ---- A layer for every square that is kept.
    const layers = (n, format, type, filter, extra = {}) => new THREE.WebGLArrayRenderTarget(n, n, Q.keep, { format, type, magFilter: filter, minFilter: filter, generateMipmaps: false, depthBuffer: false, ...extra });
    const { RGBAFormat, RGFormat, UnsignedByteType, HalfFloatType, FloatType, LinearFilter, NearestFilter } = THREE, full = renderer.extensions.has('EXT_color_buffer_float');
    const colour = layers(T, RGBAFormat, UnsignedByteType, LinearFilter), slopes = layers(T, RGFormat, HalfFloatType, LinearFilter), kinds = layers(K, RGBAFormat, UnsignedByteType, LinearFilter);
    const mesh = layers(Q.grid + 1, full ? RGFormat : RGBAFormat, full ? FloatType : HalfFloatType, NearestFilter), regions = layers(G, THREE.RGBAIntegerFormat, UnsignedByteType, NearestFilter, { internalFormat: 'RGBA8UI' });
    const work = new THREE.WebGLRenderTarget(T + EDGE * 2, T + EDGE * 2, { format: RGBAFormat, type: full ? FloatType : HalfFloatType, magFilter: NearestFilter, minFilter: NearestFilter, depthBuffer: false, generateMipmaps: false });

    // ---- The painters.
    const square = { uM: { value: new THREE.Vector3() }, uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uS: { value: new THREE.Vector3() }, uT: { value: new THREE.Vector3() }, uAt: { value: new THREE.Vector4() }, uSize: { value: T }, uTexel: { value: 1 }, uBase: { value: 0 }, uPer: { value: rise(1000) / 1000 }, uDay: { value: 0 }, uFace: { value: 0 }, uGrid: { value: Q.grid }, uWork: { value: work.texture }, uPads: { value: Array.from({ length: PADS }, () => new THREE.Vector4()) }, uPadH: { value: new Array(PADS).fill(0) }, uPadN: { value: 0 } };
    const painter = (fragmentShader, defines = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'in vec3 position; ' + FULL, fragmentShader, defines: { SKIP: look.height.w > 6000 ? 1 : 0, ...defines }, uniforms: { ...maps, ...square }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
    const paintHeight = painter(HEIGHT), paintSlope = painter(SLOPE), paintGrid = painter(GRID), paintLook = painter(LOOK, { OUT: T + '.' }), paintKind = painter(LOOK, { OUT: K + '.', KIND: 1 }), paintRegion = painter(REGION, { OUT: G + '.' });
    const sheet = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), paintHeight), stage = new THREE.Scene(), eye = new THREE.Camera(); sheet.frustumCulled = false; stage.add(sheet);
    const paint = (material, target, layer = 0) => { sheet.material = material; renderer.setRenderTarget(target, layer); renderer.render(stage, eye); };
    const lod = (w, tiles) => Math.max(0, Math.log2(tiles / (R * 2 * Math.PI / w)));

    // ---- Heights on this side, for standing things on, from the very same numbers. The picture of the cover is read back from the card, since a canvas would spoil it.
    const back = new THREE.WebGLRenderTarget(look.cover.width, look.cover.height, { depthBuffer: false }), coverData = new Uint8Array(look.cover.width * look.cover.height * 4);
    paint(new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'in vec3 position; ' + FULL, fragmentShader: 'precision highp float; uniform sampler2D t; out vec4 o; void main() { o = texelFetch(t, ivec2(gl_FragCoord.xy), 0); }', uniforms: { t: maps.uCover }, blending: THREE.NoBlending, depthTest: false, toneMapped: false }), back);
    renderer.readRenderTargetPixels(back, 0, 0, look.cover.width, look.cover.height, coverData); renderer.setRenderTarget(null); back.dispose();
    const ground = createGround({ rise, height: look.height, coast: look.coast, cover: { w: look.cover.width, h: look.cover.height, data: coverData } });

    // ---- One square of mesh with a skirt round it that hangs down and hides the seams.
    const n = Q.grid, row = n + 3, spots = [], index = []; for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++) spots.push(clamp(i, 0, n), clamp(j, 0, n), i < 0 || j < 0 || i > n || j > n ? 1 : 0);
    for (let j = 0; j < row - 1; j++) for (let i = 0; i < row - 1; i++) { const a = j * row + i; index.push(a, a + row + 1, a + 1, a, a + row, a + row + 1); }
    const geometry = new THREE.InstancedBufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); geometry.setIndex(index);
    const MOST = Q.keep, field = (name, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * size), size); a.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, a); return a; }, iS = field('iS', 3), iT = field('iT', 3), iTile = field('iTile', 4), iMorph = field('iMorph', 4), iLayer = field('iLayer', 1); geometry.instanceCount = 0;
    const owners = data(new Uint8Array(4096 * 4), 4096, 1, RGBAFormat, UnsignedByteType, NearestFilter), uMap = { value: new THREE.Vector4(0, 0, .39, 0) }, span = { value: new THREE.Vector3(1, 1, 0) };
    const uniforms = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...withShared(seaUniforms), uMesh: { value: mesh.texture }, uColour: { value: colour.texture }, uSlope: { value: slopes.texture }, uKind: { value: kinds.texture }, uRegions: { value: regions.texture }, uDetail: { value: detail }, uDents: { value: dents }, uLights: { value: image(look.night, true, true) }, uOwners: { value: owners }, uMap, uCast: span, uAxes: { value: FACES.flat().map(a => new THREE.Vector3(...a)) }, uGrid: { value: n }, uSize: { value: T }, uKindSize: { value: K }, uRegionSize: { value: G } };
    const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, lights: true, defines: { DETAIL: Q.detail, HAS_NORMAL: 1, SKIP: 0 } });
    const flat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader: VERTEX, fragmentShader: 'out vec4 o; void main() { o = vec4(1.); }', defines: { SHADOW: 1 }, side: THREE.DoubleSide });
    const land = new THREE.Mesh(geometry, material); land.frustumCulled = false; land.receiveShadow = quality > 0; land.customDepthMaterial = flat; land.renderOrder = -1; group.add(land);

    // ---- Which squares there are, and which are wanted. A square is known by one number: face, level, column, row.
    const kept = new Map(), free = Array.from({ length: Q.keep }, (_, i) => Q.keep - 1 - i); let tick = 0, painted = 0, spent = 0, stale = 0;
    const nameOf = (f, L, i, j) => ((f * 16 + L) * 4096 + i) * 4096 + j, info = new Map();
    function describe(f, L, i, j) {                         // what never changes about a square
        const id = nameOf(f, L, i, j); let q = info.get(id); if (q) return q; if (info.size > 6000) info.clear();
        const w = 2 / (1 << L), u = -1 + i * w, v = -1 + j * w, tan = Math.tan, k = Math.PI / 4, curve = u => { const a = tan(u * k), b = tan((u + w / 2) * k), c = tan((u + w) * k); return [a, 4 * b - 3 * a - c, 2 * a + 2 * c - 4 * b]; };
        const mid = facePoint(f, u + w / 2, v + w / 2), corners = [[0, 0], [1, 0], [0, 1], [1, 1], [.5, 0], [0, .5], [1, .5], [.5, 1]].map(([a, b]) => facePoint(f, u + a * w, v + b * w));
        q = { id, f, L, i, j, w, u, v, s: curve(u), t: curve(v), mid, corners, size: w * FACE_TILES, base: 0, top: 0, layer: -1, used: -1, day: -1, dug: true, c: {}, r: 0, l: 0 }; info.set(id, q); return q;
    }
    // Whether a building site shows in a square: it reaches into it, and is more than a dot there.
    const touches = (q, o) => { const t = q.size / (T - 1), a = q.mid, d = Math.hypot(a[0] * R - o.X, a[1] * R - o.Y, a[2] * R - o.Z); return o.r > t && d < q.size * .78 + o.r * 1.5 + t * EDGE; };
    let dug = [];                                              // squares whose ground has changed since they were painted
    function make(q) {
        const t0 = performance.now(), U = square, day = shared.uDay.value; let layer = q.layer;
        if (layer < 0) { if (!free.length) { let old = null; for (const o of kept.values()) if (o.used < tick - 1 && o.L > 1 && (!old || o.used < old.used)) old = o; if (!old) return false; kept.delete(old.id); free.push(old.layer); old.layer = -1; } layer = free.pop(); }
        q.base = full ? 0 : ground.height(q.mid); const [m, a, b] = FACES[q.f]; U.uM.value.set(...m); U.uA.value.set(...a); U.uB.value.set(...b); U.uS.value.set(...q.s); U.uT.value.set(...q.t); U.uAt.value.set(q.u, q.v, q.w, 0); U.uFace.value = q.f; U.uBase.value = q.base; U.uDay.value = day;
        const texel = U.uTexel.value = q.size / (T - 1); maps.uLod.value.set(lod(look.height.w, texel), lod(look.coast.w, texel), lod(look.cover.width, texel), lod(look.day.width, texel)); for (const k of 'xyzw') maps.uLod.value[k] = Math.floor(maps.uLod.value[k] + .35);
        let n = 0; if (ground.pads.size) for (const o of ground.pads.values()) if (n < PADS && touches(q, o)) { U.uPads.value[n].set(o.X, o.Y, o.Z, o.r); U.uPadH.value[n++] = o.h; } U.uPadN.value = n;
        paint(paintHeight, work); paint(paintLook, colour, layer); paint(paintKind, kinds, layer);
        if (q.layer < 0 || q.dug) { paint(paintSlope, slopes, layer); paint(paintGrid, mesh, layer); } if (q.layer < 0) paint(paintRegion, regions, layer); q.dug = false;
        q.layer = layer; q.day = day; kept.set(q.id, q); painted++; spent += performance.now() - t0; return true;
    }

    // ---- Every frame: walk down from the faces, keep what is seen, split what is near.
    const frustum = new THREE.Frustum(), matrix = new THREE.Matrix4(), ball = new THREE.Sphere(), spot = {}, wanted = [], shown = []; let split = 1, eyeAt = [0, 0, 600], horizon = 0, cos = 1, eyeUp = [1, 0, 0], eyeAlt = 600, touched = 0, strain = 1;
    const settle = q => {                                   // where a square is drawn just now, and how far from the eye
        const up = bend.point(q.mid, .4, q.c); let r = 0; for (const p of q.corners) { bend.point(p, .4, spot); r = Math.max(r, Math.hypot(spot.x - q.c.x, spot.y - q.c.y, spot.z - q.c.z)); }
        q.r = r * 1.02 + 1.1; q.l = Math.max(Math.hypot(q.c.x - eyeAt.x, q.c.y - eyeAt.y, q.c.z - eyeAt.z) - r, .01);
        // Ground seen at a slant fills less of the screen and needs less in it.
        const x = eyeAt.x - q.c.x, y = eyeAt.y - q.c.y, z = eyeAt.z - q.c.z, slant = (x * up[0] + y * up[1] + z * up[2]) / (Math.hypot(x, y, z) || 1); q.need = .7 + .3 * Math.sqrt(clamp(slant, 0, 1));
    };
    const seen = q => { ball.center.set(q.c.x, q.c.y, q.c.z); ball.radius = q.r; if (!frustum.intersectsSphere(ball)) return false; const c = clamp(dot(q.mid, eyeUp), -1, 1); return Math.acos(c) * bend.k - q.size * .75 / R * (bend.k + .15) < horizon; };
    const splits = q => q.L < Q.deep && q.l < q.size * split * q.need;
    function walk(q) {
        settle(q); if (!seen(q)) return; q.used = tick; touched++;
        if (splits(q)) {
            const kids = []; let ready = true; for (let k = 0; k < 4; k++) { const o = describe(q.f, q.L + 1, q.i * 2 + (k & 1), q.j * 2 + (k >> 1)); settle(o); if (!seen(o)) continue; o.used = tick; if (o.layer < 0) { ready = false; wanted.push(o); } kids.push(o); }
            if (ready) { for (const o of kids) walk(o); return; } touched += kids.length;
        }
        if (q.layer >= 0) shown.push(q); else wanted.push(q);
    }
    const flush = () => {
        shown.sort((a, b) => a.l - b.l); const k = Math.min(shown.length, MOST);
        for (let i = 0; i < k; i++) { const q = shown[i], far = q.size * 2 * split; iS.setXYZ(i, ...q.s); iT.setXYZ(i, ...q.t); iTile.setXYZW(i, q.u, q.v, q.w, q.f); iMorph.setXYZW(i, q.base, far * .72, far * .98, q.size * .035 + .004); iLayer.setX(i, q.layer); }
        for (const a of [iS, iT, iTile, iMorph, iLayer]) { a.clearUpdateRanges(); a.addUpdateRange(0, k * a.itemSize); a.needsUpdate = true; } geometry.instanceCount = k;
    };
    // Works out what to show from here, and paints up to `most` missing squares. Returns how many are still missing.
    function look2(camera, height, most) {
        tick++; touched = 0; wanted.length = shown.length = 0; camera.updateMatrixWorld(); matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(matrix); eyeAt = camera.position;
        const under = bend.back(eyeAt.x, eyeAt.y, eyeAt.z), q = R / bend.k; eyeUp = under.p; eyeAlt = Math.max(under.alt, .01); horizon = Math.acos(clamp(q / (q + eyeAlt), -1, 1)) + Math.acos(q / (q + 1.8));
        split = height / (2 * Math.tan(camera.fov * Math.PI / 360)) / Q.split * strain; for (let f = 0; f < 6; f++) walk(describe(f, 0, 0, 0));
        // More squares in sight than there are layers for: make do with coarser ones until it eases.
        if (touched > Q.keep * .92) strain = Math.max(.35, strain * .94); else if (touched < Q.keep * .7 && strain < 1) strain = Math.min(1, strain * (touched < Q.keep * .4 ? 1.12 : 1.03));
        let left = wanted.length;
        if (dug.length && most) {                              // all that are in sight at once, so that no crack opens between them; the rest when they are seen again
            const now = dug.filter(q => q.used === tick && q.layer >= 0).slice(0, 48); if (now.length) { const target = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false; now.forEach(make); renderer.setRenderTarget(target); renderer.autoClear = auto; }
            dug = dug.filter(q => q.dug && q.layer >= 0);
        }
        if (left && most) {
            const target = renderer.getRenderTarget(), auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate, was = renderer.shadowMap.enabled; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; wanted.sort((a, b) => a.L - b.L || a.l - b.l);
            for (const o of wanted) { if (!most) break; if (o.layer < 0 && make(o)) { most--; left--; } } renderer.setRenderTarget(target); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = shadows; renderer.shadowMap.enabled = was;
        } else if (!left && most) {                          // nothing missing: give a square that was painted long ago its new season
            const day = shared.uDay.value, late = o => { const d = Math.abs(o.day - day); return Math.min(d, 365 - d); }, old = shown.filter(o => late(o) > (quality < 1 ? 14 : 6)).sort((a, b) => late(b) - late(a)); stale = old.length;
            if (stale) { const target = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false; for (const o of old.slice(0, late(old[0]) > 25 ? most : 1)) make(o); renderer.setRenderTarget(target); renderer.autoClear = auto; }
        }
        flush(); return left;
    }

    // ---- The map laid over the ground follows the war by itself, until somebody sets it by hand. From afar countries are tinted; near the ground only their borders stay.
    let byHand = false, asked = -1e9, asWas = ''; const WARMTH = ['#e86046', '#ce8054', '#7a848e', '#6096d0', '#54aaff'], MINE = '#ffc470';
    function follow({ state, map, me, dist, now }) {
        if (!state) { uMap.value.x = uMap.value.y = 0; asWas = ''; return; }
        const far = smoothstep01(Math.log((dist || 1) / 70) / Math.log(260 / 70)), mode = map && map !== 'none' ? map : 'auto', firm = mode === 'countries' || mode === 'opinion'; uMap.value.x = firm ? .62 : mode === 'goods' ? 0 : .30 * far; uMap.value.y = firm ? .9 : .34 + .36 * far;
        if (now - asked < 700 && now >= asked) return; asked = now; const n = world.nations.length, feel = p => WARMTH[clamp(Math.floor(((state.opinion?.[p * n + me] ?? 0) + 100) / 40), 0, 4)], as = mode + me + state.cities.map(c => c.owner).join() + (mode === 'opinion' ? world.nations.map((_, p) => feel(p)).join('') : ''); if (as === asWas) return; asWas = as;
        colour1(state.cities.map(c => c.owner), world.nations.map((o, p) => mode === 'opinion' ? p === me ? MINE : feel(p) : o.color));
    }
    const colour1 = (owner, colours) => {
        const o = owners.image.data; o.fill(0); for (let i = 0; i < owner.length; i++) { const c = owner[i]; if (!(c >= 0)) continue; const k = colours[c], v = typeof k === 'string' ? [1, 3, 5].map(s => parseInt(k.slice(s, s + 2), 16)) : k || [128, 128, 128], at = (i + 1) * 4; o[at] = v[0]; o[at + 1] = v[1]; o[at + 2] = v[2]; o[at + 3] = c % 254 + 1; } owners.needsUpdate = true;
    };
    const ears = new Set(), terrain = {
        group, ground, material,
        update(view) {
            if (view.state !== undefined && !byHand) follow(view);
            const camera = view.camera, near = view.near ?? shared.uNear.value; look2(camera, view.height || 720, Q.paint); land.castShadow = quality > 0 && near > .25; terrain.missing = wanted.length;
            span.value.set(shared.uShadowSpan?.value || 40, smoothstep01((near - .25) / .3), 0);
        },
        missing: 0,
        // The building sites, [{ x, y, z, r }]: the whole list each time; nothing is done if it is the same as before. The ground is flat inside r and runs out into the slope by 1.5 r, for
        // heightAt, pick and shadows alike. Whoever stands things on the ground can `listen(sites => …)` for the places that changed.
        level(list) {
            const changed = ground.level(list); if (!changed.length) return changed;
            for (const q of kept.values()) if (!q.dug && changed.some(o => touches(q, o))) { q.dug = true; dug.push(q); } for (const f of ears) f(changed); return changed;
        },
        listen(f) { ears.add(f); return () => ears.delete(f); }, siteAt: p => ground.site(p),
        heightAt: p => ground.height(p), slopeAt: p => ground.slope(p), coverAt: p => ground.cover(p), woodsAt: p => ground.woods(p), dry: p => ground.dry(p),
        // The painted field at a place: { edge, road: tiles to its nearest border and to the nearest country road, way: along that border, id: 0..1 }, or null off farmland.
        fieldAt(p) { const c = ground.cover(p); return c.farm < .3 || ground.pads.size && ground.site(p) > .5 ? null : ground.field(p); },
        // Where a ray in drawn space meets the ground: a place, or null for the sky.
        pick(ray) {
            const o = ray.origin, d = ray.direction, q = R / bend.k, f = bend.f, cx = o.x + f[0] * q, cy = o.y + f[1] * q, cz = o.z + f[2] * q, b = cx * d.x + cy * d.y + cz * d.z, out = Math.hypot(cx, cy, cz);
            const hit = alt => { const r = q + alt, s = b * b - (out - r) * (out + r); return s < 0 ? null : -b - Math.sqrt(s); }, sea = hit(0), roof = out > q + 1.9 ? hit(1.9) : 0; if (roof === null) return null;
            const end = sea !== null && sea > 0 ? sea : roof + 60, over = t => { const e = bend.back(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t); return { p: e.p, gap: e.alt - ground.height(e.p) }; };
            let t0 = Math.max(roof, 0), last = t0; const steps = 48; for (let i = 1; i <= steps; i++) { const t = t0 + (end - t0) * i / steps; if (over(t).gap <= .0005) { let a = last, c = t; for (let k = 0; k < 14; k++) { const m = (a + c) / 2; if (over(m).gap > 0) a = m; else c = m; } return over(c).p; } last = t; }
            return sea !== null && sea > 0 ? bend.back(o.x + d.x * sea, o.y + d.y * sea, o.z + d.z * sea).p : null;
        },
        // Paints everything seen from where the eye stands now, a few squares at a time. `share` gets 0..1.
        async warm(share, camera = terrain.camera, height = 720) { let left = 1, most = 0; for (let i = 0; i < 400 && left && camera; i++) { left = look2(camera, height, Q.paint * 2); most = Math.max(most, left); share?.(most ? 1 - left / most : 1); await new Promise(go => setTimeout(go)); } },
        // By hand: owner[i] is the country of region i (-1 nobody), colours[c] its colour ('#rrggbb' or [r, g, b] 0..255). Without these two calls the map follows view.state, view.map and view.me.
        setOwners(owner, colours) { byHand = true; colour1(owner, colours); },
        // How much of the map is laid over the ground: fill 0..1 and border lines 0..1.
        setMap({ mode = 'none', strength = .55, lines = mode === 'none' ? 0 : .9 } = {}) { byHand = true; uMap.value.x = mode === 'none' ? 0 : strength; uMap.value.y = lines; },
        stats: () => ({ kept: kept.size, strain, touched, shown: geometry.instanceCount, triangles: geometry.instanceCount * index.length / 3, painted, each: painted ? spent / painted : 0, missing: wanted.length, stale, levels: shown.reduce((a, q) => (a[q.L] = (a[q.L] || 0) + 1, a), {}) }),
        peek: () => ({ colour, slopes, kinds, mesh, regions, kept }),   // for tests
        dispose() {
            for (const t of [colour, slopes, kinds, mesh, regions, work, detail, dents, owners, uniforms.uLights.value, ...Object.values(maps).map(u => u.value).filter(v => v?.isTexture)]) t.dispose();
            for (const m of [paintHeight, paintSlope, paintGrid, paintLook, paintKind, paintRegion, material, flat]) m.dispose(); sheet.geometry.dispose(); geometry.dispose(); kept.clear(); info.clear(); ears.clear(); dug = []; terrain.camera = null;
        }
    };
    return terrain;
}
const smoothstep01 = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
