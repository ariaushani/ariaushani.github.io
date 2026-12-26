// The ball itself: one large triangle over the whole picture; for every dot the shader finds what is there. Stars, thin air, clouds over the unknown, sea, ground and borders.
import * as THREE from '../lib/three.js';
import { R, landTexture, picture, puffs } from './globe-map.js';

export const OWNERS = 32;
// For every shader of the globe: where a direction lies on the map, how high the ground is drawn there, and how light the day is.
export const EARTH = /* glsl */`
#define R ${R}.
#define PI 3.14159265
uniform sampler2D uShape; uniform float uRelief, uLod, uStill; uniform vec3 uDay;
vec2 mapOf(vec3 d) { return vec2(atan(-d.z, d.x) / (2. * PI) + .5, .5 - asin(clamp(d.y, -1., 1.)) / PI); }
float riseOf(vec4 s) { float n = max(0., s.g - .3804) / .6196; return n * n * (.55 + .45 * n) * uRelief; }
float dayAt(vec3 d) { return smoothstep(-.16, .22, dot(d, uDay)); }
`;
const FRAG = /* glsl */`
layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oEdge;
${EARTH}
uniform mat4 uView; uniform sampler2D uPaint, uGrow, uVeil, uPuff; uniform highp sampler2D uIds; uniform sampler2D uState;
uniform vec2 uSize, uIdsSize; uniform float uFall, uFall2, uZoom, uTree, uSteps, uWinter, uClouds, uMix, uMark, uMarked, uNear, uStand, uCloudTop, uBumps; uniform vec3 uOwner[${OWNERS}], uEye;
vec3 RT, UP, FW; vec3 east, north;
float bay; 
float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 a = mod(i.xy, 211.) + mod(i.z, 61.) * vec2(17., 31.), b = mod(i.xy, 211.) + mod(i.z + 1., 61.) * vec2(17., 31.); vec4 l = vec4(hash(a), hash(a + vec2(1, 0)), hash(a + vec2(0, 1)), hash(a + vec2(1, 1))), h = vec4(hash(b), hash(b + vec2(1, 0)), hash(b + vec2(0, 1)), hash(b + vec2(1, 1))); vec4 m = mix(l, h, f.z); return mix(mix(m.x, m.y, f.x), mix(m.z, m.w, f.x), f.y); }
float stair(float v, float n, float soft) { return floor(v * n + .5 + bay * soft) / n; }
vec4 shapeAt(vec2 q) { return textureLod(uShape, q, uLod); }
// The clouds over the unknown. x: how thick they are at their edge, 0 to 1; y: how far it is to anything we know, 0 to 1.
vec2 fogAt(vec2 q, vec3 d) { vec2 f = textureLod(uVeil, q, 0.).rg; float v = mix(f.r, f.g, uMix); return vec2(clamp(v * 2.02, 0., 1.), clamp(v * 2. - 1., 0., 1.)); }
float ballsAt(vec3 d, float size) { vec3 w = d * d; w *= w; w /= w.x + w.y + w.z; vec3 p = d * R / size; float l = max(0., uLod - 1. - log2(size / 16.)); vec3 h = vec3(textureLod(uPuff, p.zy, l).r, textureLod(uPuff, p.xz + .37, l).r, textureLod(uPuff, p.xy + .71, l).r); h *= smoothstep(.02, .30, w); return max(h.x, max(h.y, h.z)); }
float swellAt(vec3 d) { vec3 w = vec3(noise3(d * 3. + 9.), noise3(d * 3. + 31.), noise3(d * 3. + 57.)) - .5; return noise3(vec3(d.x * 5., d.y * 13., d.z * 5.) + w * 7.) * .65 + noise3(d * 19. + w * 4.) * .35; }
float puffAt(vec3 d) { return ballsAt(d, 52.) * .72 + ballsAt(d, 15.) * .28; }
float wallAt(vec3 d, vec2 q) { vec2 f = fogAt(q, d); if (f.x < .02) return -1.; float h = ballsAt(d, 52.) * .72 + .15, e = f.x + ((h - .5) * .7 + (noise3(d * 46.) - .5) * .5) * (1. - f.x); e = smoothstep(.30, .92, e); return e <= 0. ? -1. : uCloudTop * (e * .45 + h * (.15 + .85 * e)); }
int idAt(vec2 q) { ivec2 s = ivec2(uIdsSize), p = ivec2(floor(q * uIdsSize)); p.x = (p.x % s.x + s.x) % s.x; p.y = clamp(p.y, 0, s.y - 1); vec2 v = texelFetch(uIds, p, 0).rg * 255.; return int(v.x + .5) + int(v.y + .5) * 256; }
vec4 stateAt(int id) { return texelFetch(uState, ivec2(id & 511, 0), 0); }
vec3 stars(vec2 f) {
    vec2 s = (f - uSize * .5) / uSize.y; vec3 v = normalize(FW + (RT * s.x + UP * s.y) * 1.25), c = vec3(0.); float dotsize = 1.25 / uSize.y;
    float band = noise3(v * 3. + 4.) * smoothstep(.42, .0, abs(dot(v, normalize(vec3(.35, .8, .48))) + (noise3(v * 5.) - .5) * .25)); c += vec3(.016, .020, .034) * stair(band, 5., .9);
    for (int k = 0; k < 2; k++) { float n = k == 0 ? 46. : 90.; vec3 g = v * n, i = floor(g); float h = hash3(i + float(k) * 7.); if (h > (k == 0 ? .978 : .965 - band * .06)) { vec3 at = i + .3 + .4 * vec3(hash3(i + 3.), hash3(i + 5.), hash3(i + 9.)), d = normalize(at) - v; vec2 o = abs(vec2(dot(d, RT), dot(d, UP))) / dotsize; float b = fract(h * 733.), tw = uStill > .5 ? 1. : .75 + .25 * step(.4, hash(vec2(floor(uTime * 3. + b * 40.), b))); vec3 t = mix(vec3(.55, .68, 1.), vec3(1., .82, .58), step(.66, fract(b * 7.))); float big = k == 0 && b > .84 ? 1. : 0.;
        if (max(o.x, o.y) < .5) c += t * (k == 0 ? .35 + b * .9 : .10 + b * .16) * tw; else if (big > 0. && min(o.x, o.y) < .5 && max(o.x, o.y) < 1.5) c += t * .22 * tw; } }
    return c;
}
// Little trees, drawn flat with their tops to the north. Gives a colour and whether there is one.
vec4 trees(vec3 d, vec2 q, float many, float kind) {
    float c = uTree, lat = (.5 - q.y) * PI, lon = q.x * 2. * PI, row = c * .66; vec4 o = vec4(0.); float cl = max(cos(lat), .05);
    for (int j = 1; j >= -1; j--) { // the ones to the south stand in front
        float r = floor(lat / row) - float(j) * 1.; float la = (r + .5) * row, n = max(1., floor(2. * PI * max(cos(la), .05) / c)), u = lon / (2. * PI) * n, i0 = floor(u + mod(r, 2.) * .5);
        for (int i = -1; i <= 1; i += 1) {
            vec2 id = vec2(mod(i0 + float(i), n), r); float h = hash(id * 1.37 + 5.1); if (h > many) continue; float h2 = hash(id + 91.7), h3 = hash(id + 33.1), size = .78 + .34 * h3;
            float x = (u - (i0 + float(i) + .5 - mod(r, 2.) * .5 + (h2 - .5) * .5)) * (2. * PI * cl / n) / c / size, y = (lat - (la - row * .5 + (h3 - .5) * row * .4)) / c * uStand / size;
            float in1 = 0., side = 0., up = y; bool fir = kind + (h2 - .5) * .7 < .28;
            if (fir) { float w = .40 * (1. - y / 1.35); in1 = step(0., y) * step(abs(x), w); side = x / .4 + (y - .5) * -.9; } else { vec2 v = vec2(x / .47, (y - .48) / .46); in1 = step(dot(v, v), 1.); side = v.x * .75 - v.y * .85; }
            if (in1 > 0.) { vec3 a = fir ? mix(vec3(.050, .150, .095), vec3(.075, .185, .105), h2) : kind > .8 ? mix(vec3(.050, .185, .050), vec3(.085, .225, .060), h2) : mix(vec3(.110, .230, .060), vec3(.165, .270, .070), h2); float k = side < -.35 ? 1.75 : side < .25 ? 1.12 : .62; o = vec4(a * k, 1.); } else if (o.a < .5 && x > -.2 && x < .75 && y > -.22 && y < .16) o = vec4(0., 0., 0., .4);
        }
    }
    return o;
}
void main() {
    vec2 F = gl_FragCoord.xy; bay = bayer(F); vec3 r0 = vec3(uView[0][0], uView[1][0], uView[2][0]), r1 = vec3(uView[0][1], uView[1][1], uView[2][1]), r2 = vec3(uView[0][2], uView[1][2], uView[2][2]); RT = normalize(r0); UP = normalize(r1); FW = normalize(r2);
    vec2 ndc = F / uSize * 2. - 1.; vec3 p0 = RT * (ndc.x - uView[3][0]) / length(r0) + UP * (ndc.y - uView[3][1]) / length(r1); float d2 = dot(p0, p0), dotR = 1. / uZoom, glow = 0., weight = 0.; vec3 col, nor = -FW, hit = vec3(0.); gl_FragDepth = 1.;
    float top = R + uCloudTop * 1.6; int what = 0; vec3 dir; vec2 q; vec4 shape;
    if (d2 < top * top) {
        // The clouds over the unknown stand up like a wall: go down through them step by step, then through the hills.
        float s0 = -sqrt(top * top - d2), s1 = d2 < R * R ? -sqrt(R * R - d2) : 0.; vec3 a = p0 + FW * s0, b = p0 + FW * s1; vec2 qa = mapOf(normalize(a)), qb = mapOf(normalize(b)); if (qb.x - qa.x > .5) qb.x -= 1.; else if (qa.x - qb.x > .5) qb.x += 1.; bool direct = max(abs(dot(normalize(a), vec3(0, 1, 0))), 0.) > .985;
        float seeA = textureLod(uVeil, qa, 0.).g + textureLod(uVeil, qa, 0.).r, seeB = textureLod(uVeil, qb, 0.).g + textureLod(uVeil, qb, 0.).r;
        if (seeA + seeB + textureLod(uVeil, (qa + qb) * .5, 0.).g > .05) {
            float n = uSteps, t0 = 0., t1 = -1.; for (float i = 1.; i <= n; i++) { float t = i / n; vec3 p = mix(a, b, t); float l = length(p); vec3 dd = p / l; vec2 qq = direct ? mapOf(dd) : mix(qa, qb, t); if (l - R < wallAt(dd, qq)) { t1 = t; break; } t0 = t; }
            if (t1 > 0.) { for (int i = 0; i < 4; i++) { float t = (t0 + t1) * .5; vec3 p = mix(a, b, t); float l = length(p); if (l - R < wallAt(p / l, direct ? mapOf(p / l) : mix(qa, qb, t))) t1 = t; else t0 = t; } hit = mix(a, b, t1); what = 2; }
        }
        if (what == 0) {
            float hi = R + uRelief; if (uSteps > 7. && d2 < hi * hi) {
                s0 = -sqrt(hi * hi - d2); a = p0 + FW * s0; qa = mapOf(normalize(a)); qb = mapOf(normalize(b)); if (qb.x - qa.x > .5) qb.x -= 1.; else if (qa.x - qb.x > .5) qb.x += 1.; float n = uSteps, t0 = 0., t1 = -1.;
                for (float i = 1.; i <= n; i++) { float t = i / n; vec3 p = mix(a, b, t); float l = length(p); vec2 qq = direct ? mapOf(p / l) : mix(qa, qb, t); if (l - R < riseOf(shapeAt(qq))) { t1 = t; break; } t0 = t; }
                if (t1 > 0.) { for (int i = 0; i < 4; i++) { float t = (t0 + t1) * .5; vec3 p = mix(a, b, t); float l = length(p); if (l - R < riseOf(shapeAt(direct ? mapOf(p / l) : mix(qa, qb, t)))) t1 = t; else t0 = t; } hit = mix(a, b, t1); what = 1; }
            }
            if (what == 0 && d2 < R * R) { hit = b; what = 1; }
        }
    }
    if (what > 0) {
        dir = normalize(hit); q = mapOf(dir); north = normalize(vec3(0., 1., 0.) - dir * dir.y + vec3(1e-5, 0., 0.)); east = cross(north, dir); float light = dayAt(dir), face = -dot(dir, FW), cl = max(length(dir.xz), .04);
        // One dot on the screen, as a step over the ground and on the map.
        vec3 gx = RT - FW * dot(RT, dir) / min(-.18, dot(FW, dir)), gy = UP - FW * dot(UP, dir) / min(-.18, dot(FW, dir)); vec2 J = vec2(1. / (cl * 2. * PI), -1. / PI) * dotR / R, mx = vec2(dot(gx, east), dot(gx, north)) * J, my = vec2(dot(gy, east), dot(gy, north)) * J;
        vec3 sun = normalize(uDay * .9 + normalize(UP * .55 - RT * .75 - FW * .42) * (.75 + .5 * (1. - light))); // the sun, helped by a light from the top left so that hills always show
        if (what == 2) {
            float e = max(dotR, .04) * 1.3, h0 = puffAt(dir), hx = puffAt(normalize(dir + gx * e / R)), hy = puffAt(normalize(dir + gy * e / R)); vec2 f = fogAt(q, dir); float swell = swellAt(dir); nor = normalize(dir - (gx * (hx - h0) + gy * (hy - h0)) * uCloudTop / e * mix(1.9, 1.25, uNear));
            float k = max(0., dot(nor, sun)) * .62 + smoothstep(.12, .80, h0) * .30 + (swell - .5) * .85 - .14 - f.y * .10; k = stair(clamp(k, 0., 1.), 7., .5);
            vec3 base = k < .5 ? mix(vec3(.022, .036, .074), vec3(.070, .100, .172), k * 2.) : mix(vec3(.070, .100, .172), vec3(.30, .35, .43), k * 2. - 1.); base *= mix(1.25, .66, stair(f.y, 6., .9));
            col = base * mix(vec3(.30, .36, .62), vec3(1.10, 1.06, 1.), stair(light, 5., .9)); weight = .5; float rim = stair(smoothstep(.45, .0, face), 5., .9); col = mix(col, vec3(.16, .30, .56) * (.12 + light), rim * .6);
        } else {
            shape = shapeAt(q); vec2 dx = mx * max(1., 0.), dy = my; float grain = hash(floor(vec2(q.x * cl * 2., q.y) * uZoom * R * PI * .5)), w1 = noise3(dir * 90.), w2 = noise3(dir * 310.), rough = (w1 - .5) * .10 + (w2 - .5) * .12 * uNear; bool land = shape.r + rough * .6 > .5;
            vec4 st = vec4(0.); vec2 wob = (vec2(noise3(dir * 200.), noise3(dir * 200. + 40.)) - .5) * 1.3 / vec2(2048., 1024.); int id = idAt(q + wob); st = stateAt(id); float own = st.r * 255.;
            // Hills: the slope from the heights round the dot.
            float reach = max(1.2 / 4096. * 2. * PI, dotR / R), ex = 1.; vec2 px1 = vec2(reach / (2. * PI * cl), 0.), py1 = vec2(0., reach / PI); float hE = riseOf(shapeAt(q + px1)), hW = riseOf(shapeAt(q - px1)), hN = riseOf(shapeAt(q - py1)), hS = riseOf(shapeAt(q + py1)); vec2 slope = vec2(hE - hW, hN - hS) / (2. * reach * R) * uBumps;
            nor = normalize(dir - (east * slope.x + north * slope.y)); float steep = length(slope), flatk = max(0., dot(dir, sun));
            if (!land) {
                nor = dir; float deep = clamp((.3765 - shape.g) / .3765, 0., 1.), near = smoothstep(.0, .5, shape.r); float t = uStill > .5 ? 0. : floor(uTime * 5.) / 5.; vec2 s = vec2(q.x * cl * 2., q.y) * PI * R; float cells = pow(2., floor(log2(uZoom) + .5 + bay * .3)); vec2 z = floor(s * cells) / cells * (cells / 14.); float w = noise(vec2(z.x * 1.3 + z.y * .4, z.y * 4. - t * .4)) + .5 * noise(vec2(z.x * 2.6 - t * .3, z.y * 8.));
                float d = stair(clamp(deep * 1.25 + (w - .75) * .16, 0., 1.), 6., .7); col = mix(vec3(.075, .245, .330), vec3(.016, .058, .140), smoothstep(0., .75, d)); col = mix(col, vec3(.16, .40, .43), stair(smoothstep(.12, .42, shape.r + (w - .7) * .15), 3., .6) * .8); col = mix(col, col * 1.45 + .015, step(1.02, w)); col = mix(col, vec3(.42, .60, .68), step(1.26, w) * (.45 + .4 * uNear));
                if (shape.r > .36 + .06 * sin(t * 1.3 + w1 * 20.)) col = mix(col, vec3(.55, .72, .74), .55 * uNear + .12);
                vec3 hv = normalize(uDay - FW); float gl = pow(max(0., dot(dir, hv)), 60.) * light; if (w > .86) col += vec3(.9, .74, .5) * stair(gl, 4., .7) * .22; float cool = dir.y > 0. ? uWinter : 1. - uWinter, ice = smoothstep(.42, .58, (abs(dir.y) - mix(.985, .925, cool)) * 9. + .5 + (w1 - .5) * .9); if (ice > .5) col = mix(vec3(.55, .68, .78), vec3(.74, .82, .90), step(.45, w2));
                col *= .30 + .78 * stair(flatk, 5., .8);
            } else {
                vec4 paint = textureLod(uPaint, q + wob * .8, max(0., uLod - 1.)), grow = textureLod(uGrow, q + wob, max(0., uLod - 1.)); col = paint.rgb * paint.rgb; float h = max(0., shape.g - .3804) / .6196, metres = h * h * 7500., v = noise3(dir * 150.) * .6 + w2 * .4;
                col *= .86 + .30 * step(.5, v + (grain - .5) * .35) - .10 * step(.66, w1 + (grain - .5) * .2); col *= grain > .90 ? 1.16 : grain < .08 ? .84 : 1.;
                float rock = smoothstep(.32, .62, h + steep * .18 + (v - .5) * .16) * (1. - grow.b * .5); col = mix(col, mix(vec3(.30, .27, .24), vec3(.42, .39, .36), step(.5, v)), stair(rock, 3., .8) * .85);
                if (grow.b > .4) { float dune = sin((q.x * cl * 2. + q.y * .35 + noise3(dir * 60.) * .012) * R * PI * 2.6 * pow(2., floor(log2(uZoom)) - 3.)); col *= dune > .45 ? 1.14 : dune < -.5 ? .86 : 1.; }
                // Fields round the towns, once people sow.
                if (paint.a > .5 && own > .5 && st.b > 0. && uNear > .15) { vec2 g = vec2(q.x * cl * 2., q.y) * PI / (uTree * 1.5); vec2 c = floor(vec2(g.x + floor(g.y) * .37, g.y)), f = fract(vec2(g.x + floor(g.y) * .37, g.y)); float a = hash(c + 3.); if (a < st.b * 1.1) { float b = hash(c + 17.); col = b < .4 ? vec3(.62, .49, .17) : b < .75 ? vec3(.30, .41, .12) : vec3(.36, .25, .14); col *= fract((b > .5 ? g.x : g.y) * 6.) < .4 ? .84 : 1.05; if (min(f.x, f.y) < .16) col = vec3(.20, .27, .10); grow.r = 0.; } }
                float cold = grow.a, w = dir.y > 0. ? uWinter : 1. - uWinter; float line = mix(.93, .42, w), sn = cold + h * h * .26 * smoothstep(.3, .9, cold + abs(dir.y) * .8) + (v - .5) * .16 + (grain - .5) * .10; bool snow = sn > line;
                float many = grow.r * (1. - smoothstep(.40, .55, h)) * (1. - step(.9, cold)); 
                float shade = clamp(dot(nor, sun), 0., 1.); shade = clamp(shade + (shape.a - .502) * .9, 0., 1.);
                if (snow) col = mix(vec3(.66, .75, .88), vec3(.86, .91, .97), step(.42, v + (grain - .5) * .3));
                if (many > .06) { vec4 t = trees(dir, q, many * (uNear < .3 ? .92 : .9), grow.g); if (t.a > .5) { float autumn = grow.g > .25 && grow.g < .75 && abs(dir.y) > .5 ? (dir.y > 0. ? uFall : uFall2) : 0.; if (autumn > 0.) { vec3 tree = floor(dir / uTree * .62 + .5); float r = hash(tree.xy + tree.z * 17.); if (r < autumn * .72) t.rgb = t.g * (r < autumn * .3 ? vec3(1.62, .66, .16) : vec3(1.55, 1.02, .22)); } col = snow ? mix(t.rgb, vec3(.70, .78, .88), t.g > .24 ? .75 : .22) : t.rgb; } else if (t.a > .1) col *= .62; }
                // Rivers: a dot or two wide, whatever the zoom.
                float wide = clamp(dotR / R * 4096. / (2. * PI) * .62, .30, 1.15); if (shape.b * 2.55 < wide + .12 && uLod < 2.4) col = snow ? vec3(.50, .64, .78) : mix(vec3(.10, .28, .38), vec3(.16, .38, .46), step(.6, w2));
                col *= .22 + 1.06 * stair(shade, 5., .75); col = max(vec3(0.), mix(vec3(dot(col, vec3(.3, .55, .15))), col, 1.18));
            }
            // Night, with the last light in a warm band. From close by it is a bright moon, for the map must be read at any hour.
            float L = stair(light, 6., .9); vec3 dark = mix(vec3(.165, .215, .40), vec3(.44, .50, .72), uNear); col *= mix(dark, vec3(1.12, 1.07, 1.), L); col += col * vec3(.55, .16, -.12) * stair(max(0., 1. - abs(light - .42) * 3.2), 4., .9);
            // Borders: everybody's own colour along the inside of the edge, one solid line and a few thinner ones.
            if (uNear > -1.) {
                float edge = 0., band = 0., seenEdge = 0.; float me = own; vec2 m2 = mx * 1.; if (land) {
                    for (int i = 0; i < 4; i++) { vec2 o = i == 0 ? mx : i == 1 ? -mx : i == 2 ? my : -my; int j = idAt(q + wob + o); vec4 s = stateAt(j); if (j != id && s.r != st.r) edge = 1.; else if (j != id && i % 2 == 0) seenEdge = 1.;
                        for (int k = 2; k <= 4; k += 2) { vec4 z = stateAt(idAt(q + wob + o * float(k))); if (z.r != st.r) band = max(band, k == 2 ? .62 : .34); } }
                    if (own > .5) { vec3 oc = uOwner[int(own + .5) % ${OWNERS}]; float bright = .55 + .45 * L; float tint = .13 + .10 * (1. - uNear); col = mix(col, oc * (.25 + dot(col, vec3(.5))) * bright, tint); if (edge > .5) { col = oc * 1.15 * bright; glow = .0; } else if (band > 0. && bay + .5 < band) col = mix(col, oc * bright, .72); }
                    else if (edge > .5 && uNear > .25) col *= .82; if (seenEdge > .5 && uNear > .3 && edge < .5) col *= own > .5 ? .70 : .80;
                }
                if (uMarked > .5) { bool in1 = float(id) == uMarked && land; float ring = 0.; for (int i = 0; i < 8; i++) { float k = i < 4 ? 1. : 2.; int j = i % 4; vec2 o = (j == 0 ? mx : j == 1 ? -mx : j == 2 ? my : -my) * k; vec2 z = q + wob + o; bool n = float(idAt(z)) == uMarked && shapeAt(z).r > .47; if (n != in1) ring = max(ring, i < 4 ? 1. : .6); } if (in1) col = mix(col, vec3(.60, .95, .10), .07 + .05 * uMark); if (ring > .9 || ring > .5 && in1 && bay > -.1) { col = vec3(.58, 1.02, .06) * (.8 + .35 * uMark); glow = .25; } }
            }
            // Thin clouds over what is known, with their shade on the ground.
            if (uClouds > 0.) { vec3 drift = vec3(uTime * .003, uTime * .0006, uTime * .002), up = normalize(hit - FW * 1.2), sh = normalize(hit + normalize(uDay + dir * .6) * 1.1 - FW * .2); float lim = .70 + (1. - uClouds) * .27, c1 = swellAt(up + drift), c2 = swellAt(sh + drift);
                if (c2 > lim - .06) c2 += (ballsAt(sh, 15.) - .5) * .20; if (c1 > lim - .12) { float b = ballsAt(up, 15.), b2 = ballsAt(normalize(up + (UP * .5 - RT * .6) * .5 / R), 15.); c1 += (b - .5) * .24; if (c1 > lim) { float k = stair(clamp(.30 + (b - b2) * 2.6 + min(.35, (c1 - lim) * 1.6), 0., 1.), 4., .8); vec3 cc = mix(vec3(.27, .34, .48), vec3(.80, .83, .87), k) * mix(vec3(.17, .21, .36), vec3(1.), L); col = mix(col, cc, c1 > lim + .03 || bay > 0. ? .92 : 0.); glow = 0.; c2 = 0.; } }
                if (c2 > lim) col *= .72; }
            // The air is thicker towards the rim.
            float rim = stair(pow(1. - clamp(face, 0., 1.), 2.6), 7., .9); col = mix(col, vec3(.17, .36, .74) * (.10 + light * 1.05), rim * .82); weight = uSteps > 7. ? .5 * smoothstep(.05, .4, steep) : 0.;
        }
        vec4 clip = uView * vec4(hit, 1.); gl_FragDepth = clamp(clip.z * .5 + .5, 0., .99999);
    } else {
        col = stars(F); float l = sqrt(d2), out1 = (l - R) / R; vec3 at = p0 / max(l, .001); float day = smoothstep(-.45, .40, dot(at, uDay) + dot(-FW, uDay) * .25), a = exp(-max(0., out1) * 26.) * .85 + exp(-max(0., out1) * 7.) * .16; a = stair(a, 14., .95); col = col * (1. - min(1., a * 1.3)) + mix(vec3(.10, .24, .62), vec3(.30, .55, .95), a) * a * (.07 + day * .95); col += vec3(.50, .20, .05) * stair(exp(-max(0., out1) * 34.) * max(0., 1. - abs(day - .45) * 2.6), 6., .9) * .5; nor = -FW;
    }
    oColor = vec4(max(col, 0.), glow); oEdge = vec4(nor * .5 + .5, weight);
}`;

export function createGround(px) {
    const none = (v, n = 4) => picture(new Uint8Array(v), 1, 1, n === 2 ? THREE.RGFormat : THREE.RGBAFormat, {}), state = new Uint8Array(512 * 4), stateMap = picture(state, 512, 1, THREE.RGBAFormat, { smooth: false }), fog = new Uint8Array(512 * 256 * 2).fill(255), fogMap = picture(fog, 512, 256, THREE.RGFormat, {});
    const u = {
        uShape: { value: none([0, 80, 255, 128]) }, uPaint: { value: none([90, 120, 60, 0]) }, uGrow: { value: none([0, 0, 0, 0]) }, uVeil: { value: fogMap }, uPuff: { value: puffs(512) }, uIds: { value: none([0, 0], 2) }, uState: { value: stateMap }, uIdsSize: { value: new THREE.Vector2(1, 1) }, uSize: { value: px.ink.uSize.value },
        uRelief: { value: 1 }, uLod: { value: 0 }, uStill: { value: 0 }, uDay: { value: new THREE.Vector3(1, 0, 0) }, uZoom: { value: 1 }, uTree: { value: .01 }, uSteps: { value: 12 }, uWinter: { value: 0 }, uFall: { value: 0 }, uFall2: { value: 0 }, uClouds: { value: 1 }, uMix: { value: 1 }, uMark: { value: 0 }, uMarked: { value: 0 }, uNear: { value: 0 }, uStand: { value: 1 }, uCloudTop: { value: 1.7 }, uBumps: { value: 1 }, uOwner: { value: Array.from({ length: OWNERS }, () => new THREE.Vector3(.5, .5, .5)) }, uEye: { value: new THREE.Vector3() }
    };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mesh = new THREE.Mesh(g, px.common('in vec3 position; void main() { gl_Position = vec4(position.xy, 0., 1.); }', FRAG, u)); mesh.frustumCulled = false; mesh.renderOrder = 0;
    return { mesh, u, state, stateMap, fog, fogMap, setMap(m) { u.uShape.value = m.shape; u.uPaint.value = m.paint; u.uGrow.value = m.grow; }, setLands(ids, w, h) { u.uIds.value = landTexture(ids, w, h); u.uIdsSize.value.set(w, h); }, dispose() { for (const k in u) u[k].value?.isTexture && u[k].value.dispose(); g.dispose(); mesh.material.dispose(); } };
}
