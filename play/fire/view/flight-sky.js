// What is behind a rocket: ground, sea, clouds, air, the curve of the planet, stars, the Sun. One large triangle; for every dot the shader finds what is there.
//
// The things in front (rocket, pad, smoke) are drawn without perspective like everything else in the game; this picture is seen by a real eye that stands `far` units behind the point the camera looks at, so that there is a horizon.
//   const sky = createSky(px);  sky.mesh   sky.body('earth' | 'moon' | 'mars' | 'belt' | 'europa' | 'jupiter')
//   sky.u: uFocal (dots to a unit of the angle's tangent), uFar (how far behind the eye stands), uTall (height of the eye over the ground, in radii of the planet), uEyeG (where the eye is over the ground, units from the pad),
//          uGeo (from here to the map of the planet), uSunAt, uSunShine, uSite (1 the launch place is there), uCloudy, uShow (1 the ground near by may be a relief), uBall … (another world in the sky)
//   sky.sunOn(mu, h, out)  the colour of the Sun after the air, in numbers: mu = height of the Sun (sine), h in radii
import * as THREE from '../lib/three.js';
import { BODIES } from '../data/bodies.js';
import { BALL, planetsOf } from './planets.js';

// The air: how much it scatters (red, green, blue), its height (radii), dust: how much, its colour. Ground: which tile, how light, how rough.
const WORLD = {
    earth: { face: 'earth', beta: [.050, .118, .290], H: .00125, dust: .030, tint: [1, .94, .86], tile: 'rock', shine: 1 },
    moon: { face: 'moon', beta: [0, 0, 0], H: .001, dust: 0, tint: [1, 1, 1], tile: 'moon', rock: [.44, .43, .41], shine: 1.12, relief: 1 },
    mars: { face: 'mars', beta: [.016, .012, .012], H: .0033, dust: .32, tint: [1.0, .60, .36], tile: 'mars', rock: [.60, .27, .125], shine: .82, relief: .8 },
    belt: { face: 'ceres', beta: [0, 0, 0], H: .001, dust: 0, tint: [1, 1, 1], tile: 'rock', rock: [.27, .26, .25], shine: .74, relief: 1.3 },
    europa: { face: 'europa', beta: [0, 0, 0], H: .001, dust: 0, tint: [1, 1, 1], tile: 'ice', rock: [.80, .90, 1.0], shine: .72, relief: .9 },
    jupiter: { face: 'jupiter', beta: [.010, .008, .006], H: .0008, dust: .02, tint: [1, .8, .6], tile: 'rock', shine: .62, gas: 1 }
};
const FRAG = /* glsl */`
layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oEdge;
${BALL}
uniform mat4 uView; uniform mat3 uGeo, uBallGeo; uniform vec2 uSize, uEyeG; uniform vec3 uTarget, uBeta, uTint, uSunAt, uSunShine, uRock, uGrassA, uGrassB, uFlash; uniform vec4 uBall; uniform float uFocal, uFar, uZoom, uRound, uTall, uH, uDust, uCloudy, uSite, uStill, uRelief, uMetre, uRough, uFine, uGas, uBallKind, uSunSize, uCoast, uSeed, uDusk, uFlatK; uniform vec2 uFlat;
uniform sampler2D uFace, uClouds, uTile, uBallFace;
vec3 RT, UP, FW; float bay;
float stair(float v, float n, float soft) { return floor(v * n + .5 + bay * soft) / n; }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 a = mod(i.xy, 211.) + mod(i.z, 61.) * vec2(17., 31.), b = mod(i.xy, 211.) + mod(i.z + 1., 61.) * vec2(17., 31.); vec4 l = vec4(hash(a), hash(a + vec2(1, 0)), hash(a + vec2(0, 1)), hash(a + vec2(1, 1))), h = vec4(hash(b), hash(b + vec2(1, 0)), hash(b + vec2(0, 1)), hash(b + vec2(1, 1))); vec4 m = mix(l, h, f.z); return mix(mix(m.x, m.y, f.x), mix(m.z, m.w, f.x), f.y); }
float fbm2(vec2 p, int n) { float a = .5, s = 0., w = 0.; for (int i = 0; i < n; i++) { s += a * noise(p); w += a; a *= .5; p = p * 2.03 + 17.3; } return s / w; }
// How much air lies along a way that begins at height h (radii) and goes up with the sine mu; 1 = straight up from the ground.
float airTo(float h, float mu) { float X = (1. + h) / uH, c = sqrt(1.5708 * X), here = min(h / uH, 60.); if (mu >= 0.) return exp(-here) * c / ((c - 1.) * mu + 1.); float x0 = X * sqrt(max(1. - mu * mu, 0.)), c0 = sqrt(1.5708 * x0); return min(2. * c0 * exp(clamp(X - x0 - h / uH, -60., 12.)) - exp(-here) * c / (1. - (c - 1.) * mu), 1e6); }
vec3 sunOn(float h, float mu) { return exp(-(uBeta * 1.05 + uDust * .8) * min(airTo(h, mu), 900.)); }
vec3 stars(vec3 v) {
    vec3 w = uGeo * v, c = vec3(0.); float one = 1. / uFocal, band = n3(w * 3. + 4.) * smoothstep(.42, .0, abs(dot(w, normalize(vec3(.35, .8, .48))) + (n3(w * 5.) - .5) * .25)); c += vec3(.020, .024, .040) * stair(band, 6., .9);
    for (int k = 0; k < 2; k++) { float n = k == 0 ? 38. : 84.; vec3 g = w * n, i = floor(g); float h = hash3(i + float(k) * 7.); if (h > (k == 0 ? .972 : .955 - band * .08)) { vec3 at = normalize(i + .3 + .4 * vec3(hash3(i + 3.), hash3(i + 5.), hash3(i + 9.))), d = (at - w) * uGeo; vec2 o = abs(vec2(dot(d, RT), dot(d, UP))) / one; float b = fract(h * 733.); vec3 t = mix(vec3(.58, .70, 1.), vec3(1., .82, .60), step(.66, fract(b * 7.))); if (max(o.x, o.y) < .5) c += t * (k == 0 ? .4 + b * 1.1 : .10 + b * .20); else if (k == 0 && b > .86 && min(o.x, o.y) < .5 && max(o.x, o.y) < 1.5) c += t * .25; } }
    return c;
}
// Heaps of cloud, two or three kilometres up. p in kilometres, w the size of a dot there.
float heap(vec2 p, float w) { p += uTime * .004; float a = noise(p * .16 + 3.) * .55 + noise(p * .41) * .45, s = a * .62; s += .20 * noise(p * 1.1 + 9.) + (w < .5 ? .11 * noise(p * 2.7) : .055) + (w < .18 ? .07 * noise(p * 6.9) : .035); return s; }
vec4 cloudAt2(vec3 g, vec2 km, float w, float low) { // how thick, how lit from the side of the Sun
    float a = 0., k = 0.; vec3 s = normalize(uSunAt); if (low > 0.) { float lim = .60 - uCloudy * .13, h = heap(km, w), h2 = heap(km + normalize(s.xz + 1e-4) * .45, w); a = smoothstep(lim, lim + .035, h); k = clamp(.55 + (h - h2) * 7. + (h - lim) * 1.2, 0., 1.); }
    if (low < 1.) { vec2 q = mapOf(g); float L = clamp(log2(w * 1024. / 40000.), 0., 7.); vec4 t = textureLod(uClouds, q, L), t2 = textureLod(uClouds, mapOf(normalize(g + (uGeo * s) * .006)), L); float d = 0.; if (w < 14.) d += (n3(g * 420.) - .5) * .30; if (w < 5.) d += (n3(g * 1300.) - .5) * .20; if (w < 1.6) d += (n3(g * 3900.) - .5) * .13; float c = t.r + d * (.35 + t.r); float a2 = smoothstep(.20, .62, c), k2 = clamp(.62 + (t.r - t2.r) * 2.4 + d * 1.1, 0., 1.); a = mix(a2, a, low); k = mix(k2, k, low); }
    return vec4(a, k, 0., 0.);
}
// The country round the launch place: fields, woods, a coast, the concrete. G in units from the pad, w the size of a dot there.
vec4 country(vec2 G, float w, vec3 map) {
    vec2 m = G / uMetre; float mw = w / uMetre, r = length(G), a = fbm2(m * .012 + uSeed, 3), b = mw < 6. ? noise(m * .11) : .5, c = mw < 1.4 ? noise(m * .55) : .5, d = mw < .25 ? hash(floor(G * 11.)) : .5; vec3 col = mix(uGrassA, uGrassB, stair(clamp((a - .32) * 1.9 + (b - .5) * .45 + (c - .5) * .35, 0., 1.), 5., .5)); col *= .90 + .20 * d;
    float wood = smoothstep(.56, .60, fbm2(m * .0045 + 7. + uSeed, 3)) * smoothstep(260., 420., length(m)); if (wood > .5) { float k = mw < 9. ? noise(m * .16) : .5; col = mix(vec3(.050, .125, .060), vec3(.095, .190, .070), step(.5, k + (d - .5) * .3)); if (mw < 5. && noise(m * .16 + vec2(.5, -.6)) > k + .12) col *= .6; }
    else if (length(m) > 620.) { vec2 f = m * mat2(.96, .28, -.28, .96) / vec2(190., 130.); f.x += floor(f.y) * .37; vec2 i = floor(f), q = fract(f); float h = hash(i + 3.); if (h < .62) { vec3 k = h < .18 ? vec3(.52, .42, .16) : h < .40 ? vec3(.27, .38, .11) : vec3(.33, .24, .14); if (mw < 5.) k *= fract(q.x * 14.) < .4 ? .86 : 1.06; if (min(q.x, q.y) < .06) k = vec3(.14, .21, .08); col = mix(col, k, .8); } }
    // The sea: beyond the coast, a bay on one side.
    float shore = (-m.y - uCoast) + (fbm2(m * .0011 + 3., 4) - .5) * 900. + (noise(m * .02) - .5) * 24. + max(0., m.x - 900.) * .55, wet = 0.; if (shore > 0.) { wet = 1.; float t = uStill > .5 ? 0. : floor(uTime * 4.) / 4., v = mw < 30. ? noise(vec2(m.x * .012, m.y * .05 + t * .3)) : .5, dp = stair(clamp(shore / 900., 0., 1.), 5., .7); col = mix(vec3(.050, .190, .235), vec3(.014, .052, .125), dp); col *= .86 + .34 * step(.62, v); if (shore < 16. + 8. * sin(t + m.x * .02)) col = vec3(.62, .74, .76); } else if (shore > -46. && uSite > .5) col = mix(vec3(.62, .52, .34), vec3(.70, .60, .40), step(.5, c));
    // Concrete, the way from the hall, lines on it, the marks of older fires.
    vec2 p = G; float apron = max(abs(p.x) - 7.4, abs(p.y) - 6.6), ang = .93, tx = p.x * cos(ang) - p.y * sin(ang), ty = p.x * sin(ang) + p.y * cos(ang); float road = max(abs(ty) - 1.5, max(tx, -tx - 200.)), path = max(abs(p.x - 7. - sin(p.y * .05) * 3. + 3.) - .42, -p.y + 5.); float edge = min(apron, road);
    if (edge < 0. && wet < .5) { col = vec3(.47, .47, .455) * (.93 + .14 * d); if (w < .12) { vec2 q = fract(p / 1.85); if (min(q.x, q.y) < .035) col *= .74; if (road < 0. && apron > 0. && abs(ty) < .06 && fract(tx * .5) < .6) col = vec3(.72, .62, .24); if (apron < 0. && apron > -.30 && fract((p.x + p.y) * 1.1) < .5) col = vec3(.80, .62, .14); } float burn = smoothstep(5.2, .8, length(p * vec2(1., 1.25)) + (noise(p * 2.) - .5) * 1.6); col *= 1. - .62 * stair(burn, 5., .9); } else if (path < 0. && wet < .5) col = vec3(.40, .34, .26) * (.9 + .2 * d); else if (edge < .5 && edge > 0. && wet < .5) col = mix(col, vec3(.46, .38, .27), .6);
    return vec4(mix(col, map, smoothstep(26000., 70000., length(m))), wet * (1. - smoothstep(26000., 70000., length(m))));
}
// Bare ground: heights from a tile, large forms and small ones.
float flatAt(vec2 G) { return mix(1., smoothstep(2.5, 22., length(G - uFlat)), uFlatK); }
float highAt(vec2 G, float w) { float L = log2(max(w, 1e-4) * 1024.); float k = flatAt(G); float h = (textureLod(uTile, G / 46., clamp(L - log2(46.), 0., 9.)).r - .5) * 5.2 * mix(.12, 1., k); h += (textureLod(uTile, G.yx / 410. + .37, clamp(L - log2(410.), 0., 9.)).r - .5) * 42. * mix(1., smoothstep(8., 130., length(G - uFlat)), uFlatK); return h * uRough; }
void main() {
    vec2 F = gl_FragCoord.xy; bay = bayer(F); vec3 r0 = vec3(uView[0][0], uView[1][0], uView[2][0]), r1 = vec3(uView[0][1], uView[1][1], uView[2][1]), r2 = vec3(uView[0][2], uView[1][2], uView[2][2]); RT = normalize(r0); UP = normalize(r1); FW = normalize(r2);
    vec2 ndc = F / uSize * 2. - 1.; vec2 at = vec2((ndc.x - uView[3][0]) / length(r0) - dot(uTarget, RT), (ndc.y - uView[3][1]) / length(r1) - dot(uTarget, UP)); vec3 d = normalize(FW * uFar + RT * at.x + UP * at.y), eye = uTarget - FW * uFar; float hc = uTall, dot1 = 1. / uFocal;
    vec3 col = vec3(0.), T = vec3(1.), nor = -FW, Pd = vec3(0.); float glow = 0., wt = 0., t = -1., b = d.y * (1. + hc), c = hc * (2. + hc), disc = b * b - c; gl_FragDepth = 1.; vec3 S = normalize(uSunAt);
    bool ground = b < 0. && disc >= 0.; if (ground) t = c / (-b + sqrt(disc)); vec3 n = vec3(0., 1., 0.), g = n; float air = 0.;
    // Bare ground close by is a relief: go down the ray step by step.
    float U = uRound; vec3 P = eye + d * t * U; vec2 G = uEyeG + d.xz * t * U; float w = dot1 * t * U; bool near = false; vec3 slope = vec3(0., 1., 0.); float hh = 0.;
    if (uRelief > .5 && uTall * U < 110.) {
        float top = 9. * uRough, y0 = uTall * U, ta = d.y < 0. ? max(0., (y0 - top) / -d.y) : 0., tb = d.y < -.002 ? min((y0 + 7. * uRough) / -d.y, 1500.) : y0 < top ? 1500. : -1.; if (ground) tb = min(tb, t * U * 1.3 + 40.);
        if (tb > ta && (d.y < 0.05)) { float t0 = ta, t1 = -1., N = uFine > 1.5 ? 44. : uFine > .5 ? 30. : 18.; for (float i = 1.; i <= N; i++) { float k = i / N, q = mix(ta, tb, k * k * .8 + k * .2); vec3 p = eye + d * q; vec2 e = uEyeG + d.xz * q; float curve = q * q / (2. * U); if (y0 + d.y * q + curve < highAt(e, dot1 * q)) { t1 = q; break; } t0 = q; }
            if (t1 > 0.) { for (int i = 0; i < 6; i++) { float q = (t0 + t1) * .5; vec2 e = uEyeG + d.xz * q; if (y0 + d.y * q + q * q / (2. * U) < highAt(e, dot1 * q)) t1 = q; else t0 = q; } t = t1 / U; ground = true; near = true; G = uEyeG + d.xz * t1; P = eye + d * t1; w = dot1 * t1; float e = max(w * 1.4, .05); hh = highAt(G, w); slope = normalize(vec3(-(highAt(G + vec2(e, 0.), w) - highAt(G - vec2(e, 0.), w)) / (2. * e), 1., -(highAt(G + vec2(0., e), w) - highAt(G - vec2(0., e), w)) / (2. * e))); } }
    }
    if (ground) {
        n = normalize(vec3(d.x * t, 1. + hc + d.y * t, d.z * t)); g = uGeo * n; vec2 q = mapOf(g); float muS = dot(n, S), face = max(.02, -dot(n, d)), foot = w / face; vec4 map = textureLod(uFace, q, clamp(log2(max(dot1 * t / face, 1e-7) * 2048. / 6.2832), 0., 8.)); vec3 alb = map.rgb * map.rgb; float wet = 0., shade = 1., lift = 1.;
        if (uRelief > .5) { // Moon, Mars, ice, rock
            float km = foot / uMetre / 1000., mixed = near ? 1. : 0.; vec3 far = alb; vec2 e = vec2(1. / 1024., 0.); float r1 = clamp(1.5 - km * .06, 0., 1.);
            float hx = textureLod(uFace, q + e.xy, 1.).a - textureLod(uFace, q - e.xy, 1.).a, hy = textureLod(uFace, q - e.yx, 1.).a - textureLod(uFace, q + e.yx, 1.).a; vec3 no = normalize(vec3(0., 1., 0.) - g * g.y + vec3(1e-5, 0., 0.)), ea = cross(no, g); vec3 big = normalize(g - (ea * hx + no * hy) * 2.6) * uGeo; float br = dot(far, vec3(.33));
            // From high above, tiles laid along the map bring the small craters.
            { float fm = sqrt(w * foot) / uMetre, l = log2(max(fm, .01)), n0 = floor(l), fr = l - n0, br2 = 0.; vec2 M = G / uMetre, sl = vec2(0.);
                for (int i = 0; i < 3; i++) { float n = n0 + float(i), T1 = 760. * exp2(n), lod = max(l - log2(T1 / 1024.), 0.), wt1 = i == 0 ? 1. - fr : i == 1 ? 1. : fr; vec2 z = vec2(1. / 1024. * exp2(lod), 0.), p1 = (mod(n, 2.) < .5 ? M : vec2(M.y, -M.x)) / T1 + n * .371; float hx1 = textureLod(uTile, p1 + z.xy, lod).r - textureLod(uTile, p1 - z.xy, lod).r, hy1 = textureLod(uTile, p1 + z.yx, lod).r - textureLod(uTile, p1 - z.yx, lod).r; vec2 g1 = vec2(hx1, hy1) / (z.x * 2.) * .085; sl += wt1 * (mod(n, 2.) < .5 ? g1 : vec2(-g1.y, g1.x)); br2 += wt1 * (textureLod(uTile, p1, lod).b - .5); }
                big = normalize(big - vec3(sl.x, 0., sl.y) * uRough); alb *= clamp(1. + br2 * .55, .5, 1.6); nor = big; }
            float up1 = smoothstep(45., 105., uTall * U); vec3 farA = alb; if (near) { vec4 t1 = textureLod(uTile, G / 46., max(0., log2(w * 1024. / 46.))), t2 = textureLod(uTile, G.yx / 410. + .37, max(0., log2(w * 1024. / 410.))); float gr = hash(floor(G * 9.)), sm = w < .2 ? noise(G * 2.3) : .5; alb = uRock * mix(vec3(1.), far / max(br, .02) , .35) * (.42 + .62 * t1.b + .52 * t2.b) * (.90 + .20 * step(.5, sm)) * (gr > .93 ? 1.14 : gr < .07 ? .82 : 1.);
                float hs = highAt(G * 1., w), rock = 0.; nor = slope; if (w < .16) { vec2 c2 = floor(G * 1.7), f2 = fract(G * 1.7); float hq = hash(c2 + 3.); if (hq > .80 && length(G) > 3.) { vec2 o = f2 - (.3 + .4 * vec2(hash(c2 + 7.), hash(c2 + 13.))); float R = .06 + .20 * fract(hq * 91.) * fract(hq * 57.), l = length(o); if (l < R) { nor = normalize(vec3(o.x / R, 1.1 - l / R * .8, o.y / R)); alb *= 1.12; } else { vec2 so = o + normalize(S.xz + 1e-4) * R * 1.3; if (length(so) < R * 1.1) alb *= .45; } } }
                nor = normalize(mix(nor, big, up1)); alb = mix(alb, farA, up1);
                // Long shadows of hills and craters' rims.
                float sh = 1., sy = P.y; vec2 dirS = S.xz; float sl = max(length(dirS), 1e-3); float reach = 60. * uRough; int NS = uFine > 1.5 ? 16 : uFine > .5 ? 10 : 5; float gy = highAt(G, w), step1 = max(w * 2., .22), tt = step1; for (int i = 0; i < NS; i++) { float hy2 = highAt(G + dirS / sl * tt, w + tt * .02), ray = gy + .04 + S.y / sl * tt; if (hy2 > ray) { sh = 0.; break; } tt *= uFine > 1.5 ? 1.38 : 1.62; if (tt > reach) break; } shade *= mix(sh, 1., up1 * .8); }
            muS = dot(nor, S); if (dot(n, S) < -.02) shade = 0.;
        } else if (uGas > .5) nor = n;
        else { // The Earth
            float km = foot / uMetre / 1000.; wet = smoothstep(.45, .55, map.a); nor = n; float d1 = km < 9. ? n3(g * 900.) : .5, d2 = km < 2.5 ? n3(g * 3100.) : .5; alb *= .82 + .24 * stair(d1, 4., .5) + .16 * d2; if (length(G / uMetre) < 90000. && uSite > .01) { vec4 k = country(G, w / max(face, .12), alb); alb = mix(alb, k.rgb, uSite); wet = mix(wet, mix(k.a, wet, smoothstep(26000., 70000., length(G / uMetre))), uSite); near = w < .5; }
            if (wet > .5) { vec3 H2 = normalize(S - d); float gl = pow(max(0., dot(n, H2)), 220.) * .9 + pow(max(0., dot(n, H2)), 30.) * .13; float v = n3(g * 5200. + uTime * .1); alb += vec3(.9, .8, .6) * stair(gl * (.6 + .8 * v), 7., .9) * smoothstep(-.02, .1, muS) * 1.6; }
        }
        vec3 PS = P; float ks = 1.; if (near && dot(S, n) > 0.) ks = shadeAt(PS, vec3(0., 1., 0.)); vec3 warm = sunOn(0., max(dot(n, S), -.06)); float e = max(muS, 0.) * shade * ks; if (uRelief > .5) e = pow(e, .75) * .9; e = stair(e, uRelief > .5 ? 12. : 6., .7);
        // Shadow of the clouds on what lies under them.
        float cs = 1.; if (uCloudy > 0. && uRelief < .5 && uGas < .5) { float lowk = 1. - smoothstep(.004, .012, hc); vec2 kk = (G / uMetre) / 1000. + S.xz / max(S.y, .15) * 2.4; cs = 1. - .55 * cloudAt2(normalize(g + uGeo * S * .0012), kk, foot / uMetre / 1000., lowk).x; }
        vec3 amb = mix(vec3(.018, .026, .050), uRelief > .5 ? mix(vec3(.030, .032, .038), uTint * .20, step(.1, uDust)) : vec3(.20, .27, .40), smoothstep(-.12, .30, dot(n, S))), L = uSunShine * warm * e * cs * smoothstep(-.04, .02, dot(n, S)) + amb * (nor.y * .3 + .7); if (uGas > .5) L = uSunShine * smoothstep(-.10, .9, dot(n, S)) * vec3(1., .96, .9);
        if (near) for (int i = 0; i < uLampCount; i++) { vec3 v = uLamps[i].xyz - PS; float R2 = uLamps[i].w, f = 1. - length(v) / R2; if (f > 0.) { f *= .45 + .55 * max(dot(normalize(v), nor), 0.); f = floor(f * 6. + .5 + bay * .9) / 6.; L += uLampColor[i] * f; } }
        col = alb * L; if (uRelief < .5 && uGas < .5) { float nt = smoothstep(.04, -.10, dot(n, S)); if (nt > 0. && wet < .5) { float far = smoothstep(18000., 60000., length(G / uMetre)), town = smoothstep(.16, .34, map.a), k = foot / uMetre / 1000., v = n3(g * 210.) * .5 + n3(g * 640.) * .35 + (k < 3. ? n3(g * 2400.) * .3 : .15); float l = smoothstep(.60, .78, v) * town * max(far, uSite > .5 ? 0. : 1.); l *= k < 6. ? step(.35, hash(floor(g.xy * 9000. + g.z * 3000.))) : .6; col += vec3(1.5, .82, .32) * stair(l, 4., .9) * nt * .75; glow = l * nt * .5; } }
        air = airTo(0., max(-dot(n, d), .0002)) - airTo(hc, -d.y); float flatAir = t / uH * exp(-hc * .5 / uH); air = mix(flatAir, max(air, 0.), smoothstep(.6, 3., t / uH)) * mix(1., .24, smoothstep(6., 40., hc / uH) * smoothstep(.0, .22, -dot(n, d))); T = exp(-(uBeta + uDust) * max(air, 0.));
        vec4 clip = uView * vec4(P, 1.); gl_FragDepth = clamp(clip.z * .5 + .5, 0., .99998); wt = near && uRelief > .5 ? .0 : 0.;
    } else {
        air = airTo(hc, d.y); T = exp(-(uBeta + uDust) * air); col = stars(d) * (1. - uDusk);
        // Another world in the sky.
        if (uBall.w > 0.) { vec3 bd = uBall.xyz; float cb = dot(d, bd), sb = uBall.w; vec3 off = d - bd * cb; float l = length(off) / sb; if (cb > 0. && l < 1.) { vec3 bn = normalize(off / sb - bd * sqrt(1. - l * l)), bg = uBallGeo * bn; vec4 m = textureLod(uBallFace, mapOf(bg), clamp(log2(1024. / 6.2832 / max(sb * uFocal, 1.)), 0., 6.)); vec3 a = m.rgb * m.rgb; float li = stair(smoothstep(-.10, .75, dot(bn, S)), 6., .8); if (uBallKind > 1.5) { float cl = textureLod(uClouds, mapOf(bg), 1.).r; a = mix(a * 1.15, vec3(.86), smoothstep(.25, .6, cl)); a = mix(a, vec3(.30, .55, 1.), pow(l, 5.) * .7); } col = a * (li * 1.9 + .012); T = T * .999; } else if (cb > 0. && uBallKind > 1.5 && l < 1.12) col += vec3(.15, .35, .9) * smoothstep(1.12, 1., l) * smoothstep(-.3, .6, dot(normalize(off), S)) * .8; }
        float sd = length(d - S) * uFocal, R0 = uSunSize; if (dot(d, S) > 0.) { if (sd < R0) { col += vec3(6., 5.4, 4.4); glow = 1.; } else { float k = R0 / sd; vec2 o = abs(vec2(dot(d - S, RT), dot(d - S, UP))) * uFocal; col += vec3(1., .90, .72) * (stair(k * k * .8, 10., .9) + .42 * exp(-min(o.x, o.y) * .9) * exp(-max(o.x, o.y) / (R0 * 5.)) * (1. - .6 * step(.5, uStill))); glow = k * k * .6; } }
    }
    // Light in the air itself: seen against the dark, coloured by the way the sunshine has come.
    vec3 sky = vec3(0.); if (uBeta.z + uDust > .001) {
        // Where most of that light comes from: from high above it is the lowest part of the way, just over the ground.
        float low1 = ground ? t - min(t * .45, uH * 1.1 / max(-dot(normalize(vec3(d.x * t, 1. + hc + d.y * t, d.z * t)), d), .028)) : 0., s1 = ground ? mix(t * .55, low1, smoothstep(.5, 4., hc / uH)) : max(-b, 0.) + (hc < uH * 8. ? uH * min(airTo(0., max(d.y, .012)), 24.) * .42 * exp(-hc / uH * .4) : 0.); vec3 q = vec3(d.x * s1, 1. + hc + d.y * s1, d.z * s1); float hq = max(length(q) - 1., 0.), mq = dot(normalize(q), S); vec3 Ts = sunOn(min(hq, uH * 9.), mq), aB = 1. - exp(-uBeta * max(air, 0.)); float co = dot(d, S), aD = 1. - exp(-uDust * max(air, 0.)), ph = .75 * (1. + co * co), hg = pow(max(0., .5 + .5 * co), 34.) * 2.2 + pow(max(0., .5 + .5 * co), 6.) * .55, day = smoothstep(-.16, .22, mq);
        sky = aB * uSunShine * (Ts * ph * .66 + vec3(.10, .15, .26) * day); vec3 dc = uTint; if (uDust > .1) dc = mix(uTint, vec3(.55, .72, 1.), smoothstep(.93, 1., co) * (1. - smoothstep(.1, .5, S.y)) * .8); sky += aD * dc * uSunShine * (Ts * (.26 + hg) + .16 * day) * (uDust > .1 ? .82 : 1.); sky += (1. - exp(-uBeta * min(air, 12.))) * vec3(.016, .030, .075);
    }
    // The layer of clouds, from below or from above.
    if (uCloudy > 0. && uRelief < .5 && uGas < .5) {
        float hk = .00046, c2 = (hc - hk) * (2. + hc + hk), di = b * b - c2, tc = -1.; if (c2 < 0.) tc = b > 0. ? -c2 / (b + sqrt(di)) : -b + sqrt(di); else if (b < 0. && di > 0.) tc = c2 / (-b + sqrt(di)); if (ground && tc > t) tc = -1.;
        if (tc > 0. && tc < .35) { vec3 m = normalize(vec3(d.x * tc, 1. + hc + d.y * tc, d.z * tc)); float fc = max(abs(dot(m, d)), .03), kmw = dot1 * tc * U / uMetre / 1000. / fc, lowk = 1. - smoothstep(.004, .012, hc); vec2 kk = (uEyeG + d.xz * tc * U) / uMetre / 1000.; vec4 k = cloudAt2(uGeo * m, kk, kmw, lowk); float mu = dot(m, S), fade = c2 < 0. ? smoothstep(.10, .02, tc) : 1., a = k.x * fade; if (a > 0.) {
            vec3 Ls = uSunShine * sunOn(hk, max(mu, -.05)) * smoothstep(-.06, .03, mu); float up2 = c2 < 0. ? .46 + .50 * k.y : .34 + .66 * k.y; vec3 cc = Ls * stair(up2, 5., .8) * (c2 < 0. ? .62 : .40 + .42 * max(mu, 0.)) + mix(vec3(.020, .028, .050), vec3(.24, .31, .43), smoothstep(-.12, .3, mu)) * (c2 < 0. ? 1. : .8); cc += uFlash * .5 * exp(-length(kk - uEyeG / uMetre / 1000.) * .5);
            float fl = tc / uH * .8, aa = c2 < 0. ? min(fl, 40.) : min(fl, max(airTo(hk, max(-dot(m, d), .0002)) - airTo(hc, -d.y), 0.) * mix(1., .24, smoothstep(6., 40., hc / uH) * smoothstep(.0, .22, -dot(m, d)))); vec3 Tc = exp(-(uBeta + uDust) * aa); float cover = stair(a, 4., 1.); col = mix(col, cc * (ground ? Tc / max(T, .02) : Tc / max(T, .02)), cover * (ground ? 1. : 1.)); if (cover > .5) glow *= 1. - cover; } }
    }
    col = col * T + sky; col += uFlash * .05 * T;
    col = max(col, 0.); vec3 st = sqrt(col); float Q = ground && near ? 64. : 30.; st = floor(st * Q + .5 + bay * .95) / Q; col = st * st; oColor = vec4(col, clamp(glow, 0., 1.)); oEdge = vec4(nor * .5 + .5, wt);
}`;

export function createSky(px) {
    const P = planetsOf(px), V3 = (...a) => new THREE.Vector3(...a), U = v => ({ value: v }), none = new THREE.DataTexture(new Uint8Array([90, 90, 90, 128]), 1, 1); none.needsUpdate = true;
    const u = {
        uGeo: U(new THREE.Matrix3()), uBallGeo: U(new THREE.Matrix3()), uSize: U(px.ink.uSize.value), uEyeG: U(new THREE.Vector2()), uTarget: U(V3()), uBeta: U(V3()), uTint: U(V3(1, 1, 1)), uSunAt: U(V3(.5, .5, .5)), uSunShine: U(V3(2, 1.9, 1.75)), uRock: U(V3(.4, .4, .4)), uGrassA: U(V3(.15, .27, .09)), uGrassB: U(V3(.30, .38, .11)), uFlash: U(V3()), uBall: U(new THREE.Vector4()),
        uFocal: U(900), uFar: U(40), uZoom: U(20), uRound: U(1e6), uTall: U(1e-5), uH: U(.00125), uDust: U(.03), uCloudy: U(.5), uSite: U(1), uStill: U(0), uRelief: U(0), uMetre: U(.25), uRough: U(1), uFine: U(2), uGas: U(0), uBallKind: U(0), uSunSize: U(5), uCoast: U(1500), uSeed: U(1), uDusk: U(0), uFlat: U(new THREE.Vector2()), uFlatK: U(0), uFace: U(none), uClouds: U(none), uTile: U(none), uBallFace: U(none)
    };
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const mat = px.common('in vec3 position; void main() { gl_Position = vec4(position.xy, 0., 1.); }', FRAG, u, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth }), mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = -10; mesh.matrixAutoUpdate = false;
    let W = WORLD.earth, name = '', R = 6.371e6; const size = () => px.quality ? 2048 : 1024;
    const airTo = (h, mu) => { const H = u.uH.value, X = (1 + h) / H, c = Math.sqrt(1.5708 * X), here = Math.min(h / H, 60); if (mu >= 0) return Math.exp(-here) * c / ((c - 1) * mu + 1); const x0 = X * Math.sqrt(Math.max(1 - mu * mu, 0)); return Math.min(2 * Math.sqrt(1.5708 * x0) * Math.exp(Math.max(-60, Math.min(X - x0 - h / H, 12))) - Math.exp(-here) * c / (1 - (c - 1) * mu), 1e6); };
    const sky = {
        mesh, u, get world() { return W; }, get R() { return R; }, planets: P, bodyName: () => name,
        body(id, seed = 1) {
            if (id === name) return; name = id; W = WORLD[id] || WORLD.moon; R = BODIES[id]?.R || 1.7e6; u.uBeta.value.set(...W.beta); u.uH.value = W.H; u.uDust.value = W.dust; u.uTint.value.set(...W.tint); u.uRelief.value = W.relief ? 1 : 0; u.uRough.value = W.relief || 1; u.uGas.value = W.gas || 0; u.uSunShine.value.set(2.05 * W.shine, 1.92 * W.shine, 1.74 * W.shine); if (W.rock) u.uRock.value.set(...W.rock); u.uSeed.value = seed % 97; u.uSunSize.value = { mars: 3.6, belt: 2.6, europa: 1.6, jupiter: 1.6 }[id] || 5;
            u.uFace.value = P.face(W.face, size()); u.uClouds.value = P.clouds(1, size()); if (W.relief) u.uTile.value = P.tile(W.tile); const ball = { moon: ['earth', 2], europa: ['jupiter', 1], earth: ['moon', 1] }[id]; u.uBallKind.value = ball?.[1] || 0; if (ball) u.uBallFace.value = P.face(ball[0], 1024); u.uBall.value.w = 0;
            if (id === 'earth' || ball?.[0] === 'earth') P.earth().then(() => { if (W.face === 'earth') u.uFace.value = P.face('earth', size()); if (u.uBallKind.value > 1.5) u.uBallFace.value = P.face('earth', 1024); sky.fresh = true; }).catch(() => { /* a made-up Earth has to do */ });
        },
        airTo, sunOn(mu, h, out) { const a = Math.min(airTo(h, mu), 900), b = u.uBeta.value, k = u.uDust.value * .8, s = u.uSunShine.value; return out.set(s.x * Math.exp(-(b.x * 1.05 + k) * a), s.y * Math.exp(-(b.y * 1.05 + k) * a), s.z * Math.exp(-(b.z * 1.05 + k) * a)); },
        fresh: false, dispose() { geo.dispose(); mat.dispose(); none.dispose(); }
    };
    return sky;
}
