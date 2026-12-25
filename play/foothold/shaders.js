// Every program the graphics card runs. The scene is painted twice as fine as it is shown, then settled into fine pixels.
// All patterns are anchored to places in the world, never to the screen, so nothing crawls when the view moves.

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DShadow;
`;

// What every program knows about this frame. render.js fills it in the same order.
const FRAME = `
layout(std140) uniform Frame {
    mat4 uBoth;                       // world to screen
    mat4 uBack;                       // and back again
    mat4 uLight;                      // world to shadow map
    vec4 uEye;                        // where we look from; w: how wide a fine pixel is one tile away
    vec4 uMoon;                       // which way the light comes from; w: how wide a texel of the shadow map is, in tiles
    vec4 uWorld;                      // tiles across, seconds, eyes view 0-1, how many small lights
    vec4 uMore;                       // one shadow texel as a share of the map, how strong the wind is, spare
    vec4 uSpots[24];                  // place and reach, then colour
    vec4 uSides[6];                   // the four sides' colours, then nobody's, then that of a building not placed yet
    vec4 uPal[96];                    // the cubes' colours; w: glow, plus 2, 4 or 6 for the three team paints
};
`;

const NOISE = `
uniform sampler2D tNoise;
uint scramble(uint h) { h ^= h >> 15; h *= 2246822519u; h ^= h >> 13; h *= 3266489917u; return h ^ (h >> 16); }
float hash(ivec3 p) { return float(scramble(uint(p.x) * 374761393u + uint(p.y) * 668265263u + uint(p.z) * 2654435761u + 77u) >> 8) / 16777216.; }
float soft(vec2 p) { return textureLod(tNoise, p / 128., 0.).r; }                       // smooth, one bump to a unit
float cloudy(vec2 p) { return soft(p) * .55 + textureLod(tNoise, p * 2.07 / 128. + .37, 0.).g * .3 + textureLod(tNoise, p * 4.3 / 128. + .71, 0.).b * .15; }
const vec3 NORMAL[6] = vec3[6](vec3(1, 0, 0), vec3(-1, 0, 0), vec3(0, 1, 0), vec3(0, -1, 0), vec3(0, 0, 1), vec3(0, 0, -1));
float grey(vec3 c) { return dot(c, vec3(.25, .6, .15)); }
`;

// Light: the moon and its shadow, the sky, a soft fill from the other side, lamps from a map seen from above, and up to twelve small lights.
const LIGHT = `
uniform sampler2DShadow tShadow;
uniform sampler2D tLamp, tSight;
float moonlit(vec3 p, vec3 n) {
    vec3 q = (uLight * vec4(p + n * uMoon.w * 1.6, 1.)).xyz;
    vec2 e = abs(q.xy - .5) * 2.;
    float far = max(e.x, e.y);
    if (far >= 1.) return 1.;
    float s = 0., r = uMore.x;
    q.z -= .0006;
#if TAPS == 9
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture(tShadow, vec3(q.xy + vec2(x, y) * r * 1.35, q.z)) * float((2 - abs(x)) * (2 - abs(y)));
    s /= 16.;
#elif TAPS == 4
    s = (texture(tShadow, vec3(q.xy + vec2(-.75, -.75) * r, q.z)) + texture(tShadow, vec3(q.xy + vec2(.75, -.75) * r, q.z)) + texture(tShadow, vec3(q.xy + vec2(-.75, .75) * r, q.z)) + texture(tShadow, vec3(q.xy + vec2(.75, .75) * r, q.z))) * .25;
#else
    s = texture(tShadow, q);
#endif
    return mix(s, 1., smoothstep(.86, 1., far));
}
// p is the middle of a cube's face, so each cube is lit as one. open: 0 deep in a nook, 1 in the open. ground: height of the land here.
vec3 lit(vec3 p, vec3 n, float open, float shine, float ground) {
    float d = max(0., dot(n, uMoon.xyz)), s = d > 0. ? moonlit(p, n) : 0.;
    vec3 sum = (mix(vec3(.090, .100, .120), vec3(.185, .245, .355), n.y * .5 + .5) + vec3(.12, .135, .17) * max(0., dot(n, vec3(.56, .1, .82)))) * open;
    sum += vec3(1.42, 1.54, 1.72) * d * s * mix(.65, 1., open);
    vec3 lamp = texture(tLamp, (p.xz + n.xz * .4) / uWorld.x).rgb;
    sum += lamp * exp(-max(0., p.y - ground - .7) * 1.1) * (.7 + .3 * n.y) * mix(.6, 1., open);
    int count = int(uWorld.w);
    for (int i = 0; i < count; i++) {
        vec3 to = uSpots[i * 2].xyz - p;
        float l = length(to), near = max(0., 1. - l / uSpots[i * 2].w);
        if (near > 0.) sum += uSpots[i * 2 + 1].rgb * near * near * (.25 + .75 * max(0., dot(n, to / max(l, .001)))) * mix(.5, 1., open);
    }
    if (shine > 0.) {
        vec3 half_ = normalize(uMoon.xyz + normalize(uEye.xyz - p));
        sum += vec3(1., 1.1, 1.25) * shine * s * pow(max(0., dot(n, half_)), 24.) * 3.;
    }
    return sum;
}
// Land seen before is cooler and darker than land in view.
vec3 remembered(vec3 c, float view) { return mix(mix(c, grey(c) * vec3(.62, .84, 1.15), .62) * .36, c, view); }
`;

const OUT = `
layout(location = 0) out vec4 oColor;  // rgb, glow
layout(location = 1) out vec4 oData;   // which way it faces, whose it is, whether it has been seen
vec2 fold(vec3 n) { n /= abs(n.x) + abs(n.y) + abs(n.z); return (n.y >= 0. ? n.xz : (1. - abs(n.zx)) * vec2(n.x >= 0. ? 1. : -1., n.z >= 0. ? 1. : -1.)) * .5 + .5; }
`;

const program = (vs, fs) => defines => { const top = HEAD + Object.entries(defines || {}).map(([k, v]) => `#define ${k} ${v}\n`).join(''); return [top + vs, top + fs]; };

// ---------- Land ----------
export const land = program(`${FRAME}
layout(location = 0) in vec4 aAt;      // x, y, z in eighths of a tile, then side and corner
out vec3 vAt;
flat out int vSide;
const vec3 AXIS[3] = vec3[3](vec3(1, 0, 0), vec3(0, 1, 0), vec3(0, 0, 1));
void main() {
    int bits = int(aAt.w);
    vSide = bits & 7;
    vec3 a = AXIS[vSide >> 1];
    vAt = aAt.xyz / 8.;
    // Rectangles overlap by a hair, so no light shows through where three of them meet.
    vec3 p = vAt + (a.zxy * ((bits & 8) > 0 ? 1. : -1.) + a.yzx * ((bits & 16) > 0 ? 1. : -1.)) * .0012;
#ifdef SHADOW
    gl_Position = uLight * vec4(p, 1.);
    gl_Position.xyz = gl_Position.xyz * 2. - 1.;
#else
    gl_Position = uBoth * vec4(p, 1.);
#endif
}`, `
#ifdef SHADOW
void main() {}
#else
${FRAME}${NOISE}${LIGHT}${OUT}
uniform sampler2D tFloor, tShape, tGround, tOwner, tWear;
uniform float uBorder;                 // how many sixteenths of a tile the line along a border is wide
in vec3 vAt;
flat in int vSide;

float floorOf(ivec2 c) { return texelFetch(tFloor, clamp(c, ivec2(0), textureSize(tFloor, 0) - 1), 0).r * 255. - 64.; }
int kindAt(vec2 p) { return int(texelFetch(tGround, ivec2(clamp(p, vec2(0.), vec2(uWorld.x - .01))), 0).r * 255. + .5); }

vec3 grass(ivec3 c, vec2 p, float vis, float wide, out float lift) {
    float patchy = cloudy(p * .55), dry = smoothstep(.56, .78, cloudy(p * .16 + 9.));
    vec3 a = mix(vec3(.030, .076, .058), vec3(.060, .126, .076), smoothstep(.3, .72, patchy));
    a = mix(a, vec3(.120, .138, .066), dry * .6);
    a = mix(a, vec3(.026, .066, .058), smoothstep(.62, .8, soft(p * .31 + 40.)) * .7);
    // Blades: short upright streaks, a few cubes long, each column starting where it likes.
    float col = hash(ivec3(c.x, 3, 0)), blade = hash(ivec3(c.x, (c.z + int(col * 7.)) / 3, 5)), speck = hash(ivec3(c.x, c.z, 6));
    lift = (blade > .76 ? .42 : blade < .2 ? -.26 : 0.) + (speck - .5) * .3;
    a *= 1. + lift * vis * 1.1;
    // Here and there a flower.
    float bloom = hash(ivec3(c.x, c.z, 11));
    if (bloom > .9965 && patchy > .5 && dry < .5) a = mix(a, soft(p * .2 + 70.) > .5 ? vec3(.55, .60, .62) : vec3(.44, .32, .62), .85 * vis);
    return a;
}
vec3 dirt(ivec3 c, vec2 p, float vis) {
    vec3 a = mix(vec3(.062, .046, .036), vec3(.108, .080, .058), cloudy(p * .8 + 20.));
    float s = hash(ivec3(c.x, c.z, 21)), big = hash(ivec3(c.x >> 1, c.z >> 1, 22 + (c.y >> 1)));
    a *= 1. + (s - .5) * .5 * vis;
    if (big > .982) a = mix(a, vec3(.150, .148, .146) * ((c.x & 1) + (c.z & 1) == 0 ? 1.25 : (c.x & 1) + (c.z & 1) == 2 ? .7 : 1.), .8 * vis);
    else if (s > .985) a *= .5;
    return a;
}
vec3 sand(ivec3 c, vec2 p, float vis) {
    vec3 a = mix(vec3(.158, .130, .088), vec3(.236, .198, .138), cloudy(p * .5 + 31.));
    float w = sin(dot(p, vec2(2.1, 7.4)) + (soft(p * .9 + 3.) + soft(p * 1.9)) * 4.4);
    a *= 1. + (smoothstep(.55, .95, w) * .22 - smoothstep(-.5, -.95, w) * .14) * vis + (hash(ivec3(c.x, c.z, 31)) - .5) * .16 * vis;
    if (hash(ivec3(c.x, c.z, 33 + c.y)) > .994) a = mix(a, vec3(.25, .25, .245), vis);
    return a;
}
vec3 stone(ivec3 c, vec3 q, vec3 n, float vis) {
    // Flat it's broken slabs; upright it's layers, some pale and some dark, cut by cracks.
    vec3 a;
    float s = hash(ivec3(c.x, c.y * 3 + c.z, 41));
    if (n.y > .5) {
        vec2 w = q.xz * 1.7 + (vec2(soft(q.xz * 1.3 + 5.), soft(q.xz * 1.3 + 55.)) - .5) * 1.6;
        ivec2 b = ivec2(floor(w)); vec2 f = fract(w);
        float tone = hash(ivec3(b, 42)), edge = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y));
        a = mix(vec3(.064, .076, .084), vec3(.118, .132, .140), tone * .6 + cloudy(q.xz * .7) * .4);
        a *= mix(1., smoothstep(.0, .07, edge) * .34 + .66, vis);
        a = mix(a, vec3(.055, .098, .066), step(.68, cloudy(q.xz * .9 + 60.) + s * .16) * .75);
    } else {
        float along = abs(n.x) > .5 ? q.z : q.x, wave = (soft(vec2(along * .45, 7.)) - .5) * .7, y = q.y + wave;
        float layer = floor(y * 5.3), band = hash(ivec3(int(layer), 43, 0)), in_ = fract(y * 5.3);
        a = mix(vec3(.062, .071, .082), vec3(.158, .162, .166), band * .75 + soft(vec2(along * 1.2, y * 3.)) * .3);
        a = mix(a, vec3(.165, .125, .098), step(.74, hash(ivec3(int(layer), 44, 0))) * .6);
        a *= mix(1., in_ > .82 ? 1.24 : in_ < .16 ? .66 : 1., vis);
        float crack = abs(soft(vec2(along * 1.9, y * .6 + 11.)) - .5);
        a *= mix(1., .55 + .45 * smoothstep(.012, .05, crack), vis);
    }
    return a * (1. + (s - .5) * .24 * vis);
}

// Whose land, softened over nine tiles so borders run in curves. Gives the owner here and how far off the border is, in tiles.
float border(vec2 p, out int own) {
    ivec2 at = ivec2(floor(p));
    int most = int(uWorld.x) - 1;
    vec2 mid = texelFetch(tOwner, clamp(at, ivec2(0), ivec2(most)), 0).rg * 255.;
    own = int(mid.x + .5);
    if (mid.y < .5) return 9.;
    vec2 f = p - vec2(at) - .5;
    vec3 wx = vec3(.5 * (.5 - f.x) * (.5 - f.x), .75 - f.x * f.x, .5 * (.5 + f.x) * (.5 + f.x)), wz = vec3(.5 * (.5 - f.y) * (.5 - f.y), .75 - f.y * f.y, .5 * (.5 + f.y) * (.5 + f.y));
    vec3 gx = vec3(f.x - .5, -2. * f.x, f.x + .5), gz = vec3(f.y - .5, -2. * f.y, f.y + .5);
    vec3 sum[5] = vec3[5](vec3(0.), vec3(0.), vec3(0.), vec3(0.), vec3(0.));
    for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) {
        int o = min(4, int(texelFetch(tOwner, clamp(at + ivec2(i - 1, j - 1), ivec2(0), ivec2(most)), 0).r * 255. + .5));
        sum[o] += vec3(wx[i] * wz[j], gx[i] * wz[j], wx[i] * gz[j]);
    }
    int a = 0, b = 1;
    for (int i = 1; i < 5; i++) if (sum[i].x > sum[a].x) { b = a; a = i; } else if (i != b && sum[i].x > sum[b].x) b = i;
    if (a == b) b = a == 0 ? 1 : 0;
    own = a;
    return (sum[a].x - sum[b].x) / max(.25, length(sum[a].yz - sum[b].yz));
}

void main() {
    vec3 n = NORMAL[vSide];
    ivec3 c = ivec3(floor((vAt - n * .004) * 16.));                     // which little cube
    vec3 q = (vec3(c) + .5) / 16., face = q + n / 32.;                  // its middle, and the middle of the side we see
    float far = distance(uEye.xyz, vAt), wide = .0625 / (far * uEye.w), vis = smoothstep(.3, 1.25, wide);
    bool top = vSide == 2;
    float h = hash(ivec3(c.x, c.z, c.y)), h2 = hash(ivec3(c.x, c.z, 91));
    ivec2 cell = c.xz >> 1;
    float up = floorOf(cell);                                           // the land's height here, in eighths
    vec4 shape = texture(tShape, q.xz / uWorld.x);                      // r: steps to the shore, g: how open, ba: the way the land leans
    float shore = (shape.r * 255. - 128.) * .5;                         // in quarters of a tile, above 0 on land

    // Which kind of ground. The place asked about is nudged, so one kind breaks up into the next.
    vec2 nudge = vec2(cloudy(q.xz * 1.4), cloudy(q.xz * 1.4 + 50.)) - .5 + (vec2(h2, hash(ivec3(c.x, c.z, 92))) - .5) * .34;
    int kind = kindAt(q.xz), other = kindAt(q.xz + nudge * 1.5);
    if (kind != 6 && other != 6) kind = other;
    float wear = texture(tWear, q.xz / uWorld.x).r;
    bool worn = wear > .16 + h2 * .3 + cloudy(q.xz * 2.2) * .34;
    bool under = up < 0., beach = !under && shore < 1.4 + (cloudy(q.xz * .7 + 14.) - .4) * 4. && kind != 6 && kind != 3;

    vec3 a; float lift = 0., shine = 0.;
    float foot = top ? up / 8. : floorOf(cell + ivec2(n.xz)) / 8.;       // and at the bottom of this side
    float deep = up / 8. - q.y;                                  // how far below the lip this side is
    float drop = up / 8. - foot;                                         // how high this side is in all
    bool low = !top && drop < .26 && kind != 3 && kind != 6;
    if (top || low || deep < .0626 * (1. + step(.55, h2) + step(.9, h2))) {
        if (kind == 3 || kind == 6) a = stone(c, q, n, vis);
        else if (under) { a = mix(sand(c, q.xz, vis) * .62, dirt(c, q.xz, vis) * .7, smoothstep(.45, .6, cloudy(q.xz * .9 + 77.))); if (hash(ivec3(c.xz >> 1, 93)) > .9) a *= 1.5; }
        else if (kind == 2 || beach) a = sand(c, q.xz, vis);
        else if (kind == 1 || worn) a = dirt(c, q.xz, vis);
        else a = grass(c, q.xz, vis, wide, lift);
        if (!top) a *= low ? 1.12 : .86;
    } else if (kind == 3 || kind == 6 || deep > .55) a = stone(c, q, n, vis);
    else {
        a = dirt(c, vec2(abs(n.x) > .5 ? q.z : q.x, q.y * 2.) + 7., vis) * (kind == 2 || beach ? 1.9 : 1.);
        if (h > .93) a = mix(a, vec3(.17, .17, .18), .8);
    }
    // Wet along the water.
    if (!under && shore < 1.6) { float wet = 1. - smoothstep(.2, 1.6, shore + h2 * .5); a *= 1. - .5 * wet; shine = .5 * wet; }

    // How open to the sky: broad hollows from the baked shape, and the corners right beside a step.
    float open = mix(.5, 1.12, shape.g);
    if (top) {
        vec2 side = vec2((c.x & 1) == 0 ? -1. : 1., (c.z & 1) == 0 ? -1. : 1.);
        float ex = floorOf(cell + ivec2(side.x, 0)) - up, ez = floorOf(cell + ivec2(0, side.y)) - up, most = max(ex, ez), least = min(ex, ez);
        if (most > 0.) open *= mix(1., .62, min(1., most * .5 - .3 * (1. - smoothstep(1.8, 5., wide))));
        if (least < 0. && most <= 0.) a *= 1. + .20 * vis;              // the lit lip of a step
    } else open *= mix(drop < .26 ? 1. : .6, 1., smoothstep(0., .22, q.y - foot));
    // Slopes catch the moon as slopes, though they are made of steps.
    vec3 lean = normalize(vec3(shape.b * 2. - 1., 1., shape.a * 2. - 1.));
    float relief = clamp(dot(lean, uMoon.xyz) / uMoon.y, .55, 1.4);
    // From far off a small step is only a slight change of light: neither its side nor the sliver of shadow at its foot may draw a dark line over the land.
    float near = smoothstep(1.8, 5., wide);
    vec3 bent = low ? normalize(n + vec3(0, mix(2.6, .25, near), 0)) : n, spot = vec3(face.x, mix((top || low ? up / 8. : face.y) + .14, face.y, near), face.z);
    vec3 col = a * lit(spot, bent, open, shine, face.y) * (top ? mix(1., relief, .85) : 1.);

    vec2 sight = texture(tSight, q.xz / uWorld.x).rg;
    float seen = step(.5, sight.r + (h2 - .5) * .75), view = smoothstep(.1, .9, sight.g + (hash(ivec3(c.xz >> 1, 94)) - .5) * .16);
    col = remembered(col, view);
    // The border: a line of glowing pixels just inside the edge, and a faint tint behind it.
    float glow = 0.;
    if (!under) {
        int own; float w = uBorder / 16.;
        ivec2 dot_ = ivec2(floor(q.xz / w));
        float edge = border((vec2(dot_) + .5) * w, own);
        if (own < 4) {
            vec3 s = uSides[own].rgb;
            col += s * (.012 + .05 * (1. - smoothstep(0., 2.2, edge))) * mix(.4, 1., view);
            bool on = ((dot_.x + 2 * dot_.y) & 3) < 2;
            if (edge > w * .3 && edge < w * 1.4 && on) { glow = mix(.15, .55, view); col = mix(col, s * mix(.42, 1.15, view), top ? .95 : .6); }
        }
    }

    // Land never seen: from above it's the page's own dots; from the ground it's a dark shape with dots on it.
    float rim = min(min(q.x, q.z), min(uWorld.x - q.x, uWorld.x - q.z));
    float edge_ = step(h2 * .9, rim * 1.1);
    if (uWorld.z > 0. && seen < .5) {
        ivec2 g = c.xz & 7;
        vec3 dark = vec3(.0035, .0052, .008) * (top ? 1.6 : 1.) * mix(.7, 1.4, shape.g);
        if (top && g.x == 0 && g.y == 0) dark = vec3(.05, .065, .08);
        col = dark; glow = 0.;
        seen = step(h2, uWorld.z);
    }
    seen *= max(edge_, uWorld.z);
    oColor = vec4(col, glow);
    oData = vec4(fold(n), 0., seen);
}
#endif`);

// ---------- Water ----------
export const water = program(`${FRAME}
layout(location = 0) in vec2 aAt;
uniform float uLevel;
out vec3 vAt;
void main() { vAt = vec3(aAt.x, uLevel, aAt.y); gl_Position = uBoth * vec4(vAt, 1.); }`, `
${FRAME}${NOISE}${LIGHT}
uniform sampler2D tFloor, tShape;
in vec3 vAt;
layout(location = 0) out vec4 oColor;
void main() {
    vec3 to = normalize(uEye.xyz - vAt);
    ivec2 c = ivec2(floor(vAt.xz * 16.));
    vec2 p = (vec2(c) + .5) / 16.;
    float far = distance(uEye.xyz, vAt), wide = .0625 / (far * uEye.w), vis = smoothstep(.25, 1.1, wide), t = uWorld.y;
    // The bed below, a little further on because water bends the view.
    vec2 low = p - to.xz * .12;
    float bed = textureLod(tFloor, low / uWorld.x, 0.).r * 255. - 64.;
    float deep = max(0., vAt.y - bed / 8.);
    vec4 shape = texture(tShape, p / uWorld.x);
    float off = max(0., (128. - shape.r * 255.) * .5) + .001;            // quarters of a tile from the shore
    vec2 sight = texture(tSight, p / uWorld.x).rg;

    float swell = soft(p * .7 + vec2(t * .15, t * .10)) + soft(p * 1.5 - vec2(t * .19, -t * .12)) - 1.;
    vec3 n = normalize(vec3(swell * .16 + (soft(p * 5. + t * .3) - .5) * .13, 1., (soft(p * 4.1 - t * .26) - .5) * .22));
    float shade = moonlit(vec3(p.x, vAt.y, p.y), vec3(0, 1, 0)), fresnel = pow(1. - max(0., dot(n, to)), 4.);
    vec3 col = mix(vec3(.018, .070, .078), vec3(.0035, .0140, .0270), smoothstep(.05, .95, deep + swell * .08)) * mix(.6, 1.2, shade);
    // Ripples: long low lines, only a little lighter than the water.
    float ripple = soft(vec2(p.x * 1.1 + t * .12, p.y * 4.6 - t * .34 + soft(p * .6) * 3.));
    col *= 1. + (step(.62, ripple) * .34 - step(ripple, .34) * .20) * vis;
    col += mix(vec3(.010, .016, .026), vec3(.030, .046, .080), uWorld.z) * (.4 + fresnel * 2.);
    // Glints: single bright cubes where two drifting patterns meet, gathered in lanes as under a low moon.
    float lane = smoothstep(.46, .70, cloudy(p * .16 + vec2(t * .010, -t * .006))), spark = soft(p * vec2(6.1, 15.7) + vec2(t * .62, t * .35)) * soft(p * vec2(7.9, 19.3) - vec2(t * .47, -t * .41));
    float road = pow(max(0., dot(normalize(uMoon.xyz + to), n)), 60.) * uWorld.z;
    float glint = step(.72 - lane * .17 - road * .3, spark + (hash(ivec3(c, 3)) - .5) * .14) * vis;
    col += vec3(.60, .78, 1.) * (glint * (.10 + lane * .34 + road * 1.6) + road * .12) * mix(.3, 1., shade);
    // Lamps and small lights lie on the water too.
    col += texture(tLamp, p / uWorld.x).rgb * (.03 + glint * .5);
    for (int i = 0; i < int(uWorld.w); i++) { float k = max(0., 1. - distance(uSpots[i * 2].xyz, vAt) / uSpots[i * 2].w); col += uSpots[i * 2 + 1].rgb * k * k * (.05 + glint * .6); }
    // Foam: a ragged edge that breathes, and lines that come in and break up.
    float ragged = soft(p * 2.3 + 8.) * 1.2 + hash(ivec3(c, 4)) * .6, wave = fract(off * .22 + t * .09 + soft(p * .35) * 1.3);
    float foam = step(off, .10 + ragged * .34 + .20 * sin(t * .8 + soft(p * .5) * 9.)) * .75 + step(.93, wave) * step(ragged, .95) * smoothstep(5., 1.2, off) * .42;
    float alpha = mix(.58, .97, smoothstep(.0, .75, deep));
    col = mix(col, vec3(.30, .39, .44) * mix(.4, 1., shade), foam * .8); alpha = max(alpha, foam * .85);
    float view = smoothstep(.1, .9, sight.g);
    col = remembered(col, view);
    oColor = vec4(col * alpha, alpha);
}`);

// ---------- Models: anything made of cubes ----------
export const model = program(`${FRAME}
layout(location = 0) in vec4 aAt;      // x, y, z in cubes, side
layout(location = 1) in vec4 aTone;    // colour, how open the corner is, part, corner and sort of part
layout(location = 2) in vec4 aWho;     // first matrix, owner, flash, fade
layout(location = 3) in vec4 aHow;     // share built, share lost, seed, glow
layout(location = 4) in vec4 aMore;    // sway, sort (0 nature, 1 unit, 2 building, 3 ghost, 4 thing, 5 hands), height of the land, height of the model
uniform sampler2D tMat;
float grey(vec3 c) { return dot(c, vec3(.25, .6, .15)); }
const vec3 AXIS[3] = vec3[3](vec3(1, 0, 0), vec3(0, 1, 0), vec3(0, 0, 1));
out vec3 vAt, vLocal;
out float vOpen;
flat out vec3 vN;
flat out int vSide;
flat out vec4 vTint, vWho, vHow, vMore;
flat out vec2 vCube;                   // how big a cube is in tiles, first matrix
flat out int vRow;                     // where this part's matrix lies
void main() {
    int side = int(aAt.w), bits = int(aTone.w), base = (int(aWho.x) + int(aTone.z)) * 3, sort = bits >> 2;
    ivec2 at = ivec2(base % 1536, base / 1536);
    vec4 r0 = texelFetch(tMat, at, 0), r1 = texelFetch(tMat, at + ivec2(1, 0), 0), r2 = texelFetch(tMat, at + ivec2(2, 0), 0);
    vec3 a = AXIS[side >> 1], n = a * ((side & 1) == 0 ? 1. : -1.);
    vLocal = aAt.xyz;
    vec3 p = aAt.xyz + (a.zxy * ((bits & 1) > 0 ? 1. : -1.) + a.yzx * ((bits & 2) > 0 ? 1. : -1.)) * .014;
    float t = uWorld.y;
    if (sort == 1) { float k = p.x * .55; p.z += sin(k - t * 5.2 + aHow.z * 40.) * min(1.6, p.x * .16) * uMore.y; p.y += sin(k * .7 - t * 4.1) * min(.8, p.x * .06) * uMore.y; }   // cloth in the wind
    vec3 w = vec3(dot(r0, vec4(p, 1.)), dot(r1, vec4(p, 1.)), dot(r2, vec4(p, 1.)));
    if (aMore.y == 2. && aAt.y < .5 && aTone.z < .5) w.y = min(w.y, aMore.z);                                          // footings reach down to the land
    float high = max(0., w.y - aMore.z);
    if (aMore.x > 0.) w.xz += vec2(sin(t * 1.25 + aHow.z * 50. + aMore.z), cos(t * 1.05 + aHow.z * 90.)) * aMore.x * high * high * uMore.y;
    vAt = w;
#ifdef SHADOW
    gl_Position = uLight * vec4(w, 1.);
    gl_Position.xyz = gl_Position.xyz * 2. - 1.;
#else
#ifdef SILHOUETTE
    w += normalize(uEye.xyz - w) * .75;                                                                                // only what is well behind something counts as hidden
#endif
    gl_Position = uBoth * vec4(w, 1.);
#endif
    vN = normalize(vec3(dot(r0.xyz, n), dot(r1.xyz, n), dot(r2.xyz, n)));
    vSide = side; vOpen = aTone.y / 3.;
    vec4 c = uPal[int(aTone.x)];
    vec3 s = uSides[int(aWho.y)].rgb;
    float kind = floor(c.w * .5 + .01), shine = c.w - 2. * kind;
    if (kind >= 3.) { c.rgb = s * .78; shine = .46; } else if (kind >= 2.) { c.rgb = mix(vec3(grey(s)), s, .92) * .13; shine = 0.; } else if (kind >= 1.) { c.rgb = mix(vec3(grey(s)), s, .94) * .44; shine = 0.; }
    vTint = vec4(c.rgb, sort == 2 ? max(shine, shine * (.75 + .25 * sin(t * 2.4 + aHow.z * 30.))) : shine);
    vWho = aWho; vHow = aHow; vMore = aMore;
    vCube = vec2(length(vec3(r0.x, r1.x, r2.x)), aWho.x); vRow = base;
#if defined(SHADOW) || defined(SILHOUETTE)
    if (aMore.y == 3. || aMore.y == 5.) gl_Position = vec4(2., 2., 2., 1.);                                            // neither a ghost nor the hands before your eyes cast a shadow
#else
    if (aMore.y == 5.) gl_Position.z = gl_Position.z * .02 - gl_Position.w * .98;                                      // hands never sink into a wall
#endif
}`, `
${FRAME}${NOISE}
uniform sampler2D tMat;
flat in int vRow;
in vec3 vAt, vLocal;
in float vOpen;
flat in vec3 vN;
flat in int vSide;
flat in vec4 vTint, vWho, vHow, vMore;
flat in vec2 vCube;
// How many cubes below the top of the work this is. Buildings go up a cube at a time, a little unevenly.
float work(ivec3 c) { return (vHow.x * (vMore.w + .1) - (floor((vAt.y - vMore.z) * 16.) + .5) / 16.) * 16. + (hash(c + 7) - .5) * 3.4; }
#ifdef SHADOW
void main() {
    ivec3 c = ivec3(floor(vLocal - NORMAL[vSide] * .02));
    if (vWho.w < 1. && hash(c + 9) > vWho.w) discard;
    if (vHow.x < 1. && work(c) < 0.) discard;
}
#elif defined(SILHOUETTE)
layout(location = 0) out vec4 oColor;
uniform sampler2D tSight;
void main() {
    ivec2 g = ivec2(gl_FragCoord.xy) >> GRID;
    if (vWho.w < 1. || (g.x & 1) == 1 || (g.y & 1) == 1) discard;
    oColor = vec4(uSides[int(vWho.y)].rgb * .52, .08);
}
#else
${LIGHT}${OUT}
void main() {
    vec3 ln = NORMAL[vSide], n = vN;
    ivec3 c = ivec3(floor(vLocal - ln * .02));
    int salt = int(vHow.z * 977.);
    float h = hash(c + salt), far = distance(uEye.xyz, vAt), wide = vCube.x / (far * uEye.w), vis = smoothstep(.3, 1.1, wide), t = uWorld.y;
    if (vWho.w < 1. && hash(c + 9) > vWho.w) discard;
    vec3 side = uSides[int(vWho.y)].rgb, a = vTint.rgb;
    bool person = vMore.y == 1. || vMore.y == 5.;
    float glow = vTint.w, ground = vMore.z, open = mix(.40, 1., vOpen * (.55 + .45 * vOpen)), shine = 0.;

    // The middle of this cube's face, so the whole cube takes one light.
    vec3 mid = vAt;
    if (wide > 1.2) {
        vec3 off = vec3(c) + .5 - vLocal; off -= ln * dot(off, ln);
        ivec2 m = ivec2(vRow % 1536, vRow / 1536);
        mid += vec3(dot(texelFetch(tMat, m, 0).xyz, off), dot(texelFetch(tMat, m + ivec2(1, 0), 0).xyz, off), dot(texelFetch(tMat, m + ivec2(2, 0), 0).xyz, off));
    }

    if (!gl_FrontFacing) {
        // Inside something half built: the bare frame.
        n = -n; a = vec3(.02, .024, .03); glow = 0.;
        if ((c.x + c.z) % 5 == 0 || c.y % 6 == 0) a = vec3(.10, .085, .065);
        open *= .6;
    }
    if (vMore.y > 1.5 && vMore.y < 2.5) {
        if (vHow.x < 1.) {
            float left = work(c);
            if (left < 0.) discard;
            float edge = smoothstep(3.2, 0., left);
            a = mix(a, side * .5, edge * .7);
            glow = max(glow * step(3., left), edge * (.35 + .65 * step(.35, fract(h * 7. + t * 1.4))));
            if (edge > 0.) a = mix(a, side, edge * .6);
        }
        if (vHow.y > .02) {
            // Hurt: soot spreads and cracks open, and near the end they glow.
            vec3 k = vec3(c) + float(salt);
            float w = soft(k.xy * .13 + k.z * .11) + soft(k.zy * .13 + k.x * .09 + 30.), soot = smoothstep(1.55 - vHow.y * .9, 1.8 - vHow.y * .9, w + h * .3);
            float line = abs(soft(k.xy * .17 + k.z * .13 + 9.) - .5) + abs(soft(k.zy * .15 + k.x * .07 + 60.) - .5) * .4;
            a = mix(a, a * .22 + .003, soot * .8);
            glow *= 1. - soot * .8;
            if (line < vHow.y * .10) { a *= .18; glow = 0.; if (vHow.y > .55 && h > .72) { a = vec3(1., .30, .06); glow = (vHow.y - .5) * 1.6 * (.6 + .4 * sin(t * 3. + h * 40.)); } }
        }
    }
    if (vMore.y > 2.5 && vMore.y < 3.5) {
        // A building not placed yet: every other fine pixel, lit from within, with a band of light climbing it.
        ivec2 g = ivec2(gl_FragCoord.xy) >> GRID;
        if (((g.x + g.y) & 1) == 1) discard;
        float k = .10 + sqrt(grey(a)) * 1.3 + glow * .5, band = smoothstep(.86, 1., fract((vAt.y - ground) * .5 - t * .5));
        oColor = vec4(side * k * open * (n.y > .5 ? 1.15 : abs(n.x) > abs(n.z) ? .45 : .75) * (1. + band * .8), .12 + band * .2);
        oData = vec4(fold(n), .02, 1.);
        return;
    }
    // No two cubes are quite the same shade, and up close each has a lit edge and a dark one.
    a *= 1. + (h - .5) * .26 * vis;
    if (vMore.y < .5) {
        // What grows is made of few big blocks, so leaves, bark and moss are dappled here: clumps, single leaves, and no two plants quite the same green.
        float clump = hash((c + ivec3(c.y / 2, 0, c.y / 3)) / ivec3(3, 2, 3) + salt);
        a *= 1. + (clump - .5) * .34 + (h > .86 ? .30 : h < .16 ? -.26 : 0.) * vis;
        a *= mix(vec3(.88, 1., 1.08), vec3(1.16, 1.02, .82), vHow.z);
        if (vHow.w < -.7) a = mix(vec3(grey(a)), a, .78) * .85;           // small growth stays quiet beside what matters
    }
    float close = smoothstep(4., 9., wide);
    if (close > 0.) {
        vec3 f = fract(vLocal);
        vec2 e = vSide < 2 ? f.zy : vSide < 4 ? vec2(f.x, 1. - f.z) : f.xy;
        float px = 1.1 / wide;
        if (e.y > 1. - px || e.x < px) a *= 1. + .16 * close; else if (e.y < px || e.x > 1. - px) a *= 1. - .2 * close;
    }
    if (vMore.y > .5) open *= mix(.72, 1., smoothstep(0., .5, vAt.y - ground));
    if (person) shine = .22; else if (vMore.y > .5) shine = .1;
    float life = vMore.y == 5. ? .72 : person ? 1.16 : 1.05;
    vec3 col = a * lit(mid, n, open, shine, ground) * life;
    // A rim of sky light, so shapes stand out from the land behind them.
    float rim = pow(1. - max(0., dot(n, normalize(uEye.xyz - vAt))), 3.);
    col += (a * .8 + .012) * vec3(.42, .56, .80) * rim * (person ? .9 : .45) * open;
    // On people a glow is a trim, not a lamp, or a crowd of them would melt into one blur; and a window right before your eyes would drown the street.
    float power = glow * (1. + vHow.w) * (person ? .38 : mix(1., .42, uWorld.z));
    col = mix(col, vTint.rgb * (person || vHow.w < 0. ? .72 + .5 * h : mix(1.7, 1.15, uWorld.z) * (1. + (h - .5) * .16 * vis)), min(1., glow));
    if (vHow.x < 1. || vHow.y > .55) col = mix(col, a * 1.7, min(1., glow));
    col = mix(col, vec3(1.7, 1.45, 1.35), vWho.z * .75);

    vec2 q = (floor(mid.xz * 16.) + .5) / 16., sight = texture(tSight, q / uWorld.x).rg;
    float view = person ? 1. : smoothstep(.1, .9, sight.g);
    float seen = person || vMore.y == 4. ? 1. : max(uWorld.z, step(.5, sight.r + (hash(ivec3(ivec2(floor(mid.xz * 16.)), c.y)) - .5) * .7));
    col = remembered(col, view);
    oColor = vec4(col, power * mix(.35, 1., view));
    oData = vec4(fold(n), .02 + .97 * fract(vHow.z * 13.7 + vCube.y * .137), seen);
}
#endif`);

// ---------- Sparks, dust and chips: loose cubes ----------
export const loose = program(`${FRAME}
layout(location = 0) in vec4 aAt;      // middle and size
layout(location = 1) in vec4 aTint;    // colour and glow
out vec3 vAt;
flat out vec3 vN;
flat out vec4 vTint;
void main() {
    int side = gl_VertexID / 6, k = int[6](0, 1, 2, 0, 2, 3)[gl_VertexID % 6];
    vec3 a = side < 2 ? vec3(1, 0, 0) : side < 4 ? vec3(0, 1, 0) : vec3(0, 0, 1);
    float s = (side & 1) == 0 ? 1. : -1.;
    vec2 e = (vec2[4](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, 1))[k]) * vec2(s, 1.);
    vAt = aAt.xyz + (a * s + a.zxy * e.x + a.yzx * e.y) * aAt.w * .5;
    vN = a * s; vTint = aTint;
    gl_Position = uBoth * vec4(vAt, 1.);
}`, `
${FRAME}${NOISE}${LIGHT}${OUT}
in vec3 vAt;
flat in vec3 vN;
flat in vec4 vTint;
void main() {
    vec3 col = vTint.rgb * mix(lit(vAt, vN, 1., 0., vAt.y), vec3(2.), min(1., vTint.w));
    oColor = vec4(col, vTint.w);
    oData = vec4(fold(vN), .008, 1.);
}`);

// ---------- Marks painted on the ground: rings, brackets, chevrons, dotted lines ----------
export const decal = program(`${FRAME}
layout(location = 0) in vec3 aBox;
layout(location = 1) in vec4 aAt;      // middle, turn
layout(location = 2) in vec4 aSize;    // half width, half depth, sort, how far along 0-1
layout(location = 3) in vec4 aTint;    // colour, strength
flat out vec4 vAt, vSize, vTint;
void main() {
    float s = sin(aAt.w), c = cos(aAt.w);
    vec2 p = aBox.xz * (aSize.xy + .1);
    vec3 w = aAt.xyz + vec3(p.x * c + p.y * s, aBox.y * 2.6 + .6, p.y * c - p.x * s);
    vAt = aAt; vSize = aSize; vTint = aTint;
    gl_Position = uBoth * vec4(w, 1.);
}`, `
${FRAME}
uniform sampler2D tDepth, tData;
uniform vec2 uScreen;
flat in vec4 vAt, vSize, vTint;
layout(location = 0) out vec4 oColor;
void main() {
    ivec2 at = ivec2(gl_FragCoord.xy);
    float d = texelFetch(tDepth, at, 0).r;
    if (d >= 1. || texelFetch(tData, at, 0).b > .004) discard;
    vec4 w = uBack * vec4(vec3(gl_FragCoord.xy / uScreen, d) * 2. - 1., 1.);
    vec3 p = w.xyz / w.w;
    int sort = int(vSize.z + .5);
    float k = 16., s = sin(vAt.w), c = cos(vAt.w), far = distance(uEye.xyz, p), px = far * uEye.w;
    if (px > .055) k = 8.;                                               // from high up, marks are drawn with bigger dots so they stay crisp
    vec2 q = (floor(p.xz * k) + .5) / k - vAt.xz;                        // the middle of this dot, seen from the mark
    vec2 l = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
    float one = 1. / k, on = 0., wash = 0.;
    if (sort == 0) {                                                     // a ring under a unit
        float r = length(q), R = vSize.x - one;
        on = step(abs(r - R), one * .5);
        wash = step(r, R) * .16;
    } else if (sort == 1) {                                              // corners round a building
        vec2 e = vSize.xy - abs(l);
        if (min(e.x, e.y) > 0.) { float reach = max(.45, min(vSize.x, vSize.y) * .34); on = step(min(e.x, e.y), one * 1.4) * step(max(e.x, e.y), reach); }
    } else if (sort == 2) {                                              // tiles under a building to be
        vec2 e = vSize.xy - abs(l), g = abs(fract(p.xz) - .5);
        if (min(e.x, e.y) > 0.) { on = max(step(min(e.x, e.y), one * 1.1), step(.5 - one * .6, max(g.x, g.y)) * .45); wash = .30; }
    } else if (sort == 3) {                                              // four arrows closing in on a point
        float r = vSize.x * (1. - vSize.w * .72);
        vec2 b = abs(l); if (b.y > b.x) b = b.yx;                         // the nearest of the four arms
        float tip = b.x - b.y - r;
        on = step(0., tip) * step(tip, one * 2.3) * step(b.y, vSize.x * .34);
        on = max(on, step(length(q), one * 1.1) * step(.5, vSize.w));
    } else if (sort == 4) {                                              // a dotted line, running
        float along = l.y + vSize.y;
        on = step(abs(l.x), one * .55) * step(fract(along * 2. - uWorld.y * .9), .36) * step(0., along) * step(along, vSize.y * 2.);
    } else if (sort == 5) {                                              // how far something reaches
        float r = length(q), a = atan(q.x, q.y) * vSize.x;
        on = step(abs(r - vSize.x), one * .5) * step(fract(a * 1.5), .55);
    } else {                                                             // a soft patch: shade or light under a thing
        float r = length((p.xz - vAt.xz) / vSize.xy);
        float m = max(0., 1. - r); oColor = vec4(vTint.rgb * m * m * vTint.a, vSize.w * m * m); return;
    }
    float a = max(on, wash) * vTint.a;
    if (a <= 0.) discard;
    oColor = vec4(vTint.rgb * a * (on > 0. ? 1.45 : .5), a * (on > 0. ? 1. : .35));
}`);

// ---------- Lamps, splatted on a map of the land seen from above ----------
export const lamp = program(`
layout(location = 0) in vec4 aAt;      // x, z, reach, strength
layout(location = 1) in vec4 aTint;
uniform float uSize;
out vec2 vP;
flat out vec4 vTint;
void main() {
    vP = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vTint = vec4(aTint.rgb, aAt.w);
    gl_Position = vec4((aAt.xy + vP * aAt.z) / uSize * 2. - 1., 0., 1.);
}`, `
in vec2 vP;
flat in vec4 vTint;
out vec4 oColor;
void main() { float k = max(0., 1. - length(vP)); oColor = vec4(vTint.rgb * vTint.a * k * k, 1.); }`);

// ---------- The whole screen at once ----------
const FULL = `void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 1., 1.); }`;

export const sky = program(FULL, `
${FRAME}${NOISE}${OUT}
uniform vec2 uScreen;
void main() {
    vec4 w = uBack * vec4(gl_FragCoord.xy / uScreen * 2. - 1., 1., 1.);
    vec3 d = normalize(w.xyz / w.w - uEye.xyz);
    float yaw = atan(d.x, d.z), up = asin(clamp(d.y, -1., 1.)), t = uWorld.y;
    float e = max(0., d.y);
    vec3 c = mix(vec3(.030, .047, .078), vec3(.0045, .0075, .0170), smoothstep(0., .62, e));
    c += vec3(.034, .040, .046) * exp(-e * 13.);
    // The moon, and the light round it.
    float m = dot(d, uMoon.xyz), away = acos(clamp(m, -1., 1.));
    c += vec3(.075, .100, .145) * exp(-away * 5.) + vec3(.07, .09, .12) * exp(-away * 20.);
    float glow = 0.;
    // Stars sit in little boxes of sky; most boxes are empty.
    ivec2 g = ivec2(floor(vec2(yaw * cos(floor(up * 24.) / 24.), up) * 220.));
    float s = hash(ivec3(g, 7)), clear = smoothstep(.02, .30, d.y);
    if (s > .9965 && away > .09) { float b = pow(hash(ivec3(g, 8)), 3.) * (.75 + .25 * sin(t * (1. + s * 900. - 897.) + s * 5000.)); c += mix(vec3(.65, .80, 1.), vec3(1., .86, .66), hash(ivec3(g, 9))) * b * 1.1 * clear; }
    if (away < .062) {
        vec3 r = normalize(cross(uMoon.xyz, vec3(0, 1, 0))), u = cross(r, uMoon.xyz);
        vec2 p = floor(vec2(dot(d, r), dot(d, u)) * 420.) / 420.;
        float sea = cloudy(p * 90. + 12.);
        if (length(p) < .056) { c = vec3(.50, .54, .58) * mix(.34, 1., smoothstep(.40, .56, sea)) * (1. - .35 * dot(p, p) / .0031); glow = .10; }
    }
    // Slow clouds, in dots.
    if (d.y > .015) {
        vec2 p = d.xz / (d.y + .16) * 3.2 + t * vec2(.012, .006);
        vec2 cellAt = floor(vec2(yaw, up) * 300.);
        float k = cloudy(p) * .75 + cloudy(p * 2.7 + 9.) * .25, thick = smoothstep(.50, .74, k), dith = hash(ivec3(ivec2(cellAt), 5));
        float on = step(dith * .9 + .05, thick) * smoothstep(.015, .14, d.y);
        vec3 cl = mix(vec3(.030, .042, .064), vec3(.085, .110, .150), smoothstep(.5, .8, k) * (.5 + exp(-away * 2.2)));
        c = mix(c, cl, on * .8); glow *= 1. - on * .8;
    }
    // Far hills, one behind the other.
    for (int i = 0; i < 3; i++) {
        float f = float(i), x = floor(yaw * (170. - f * 20.)) / (170. - f * 20.);
        float hill = .012 + (.062 - f * .017) * (cloudy(vec2(cos(x), sin(x)) * (3.4 + f * 1.9) + f * 21.) * 1.7 - .42) + (soft(vec2(x * 38., f * 9.)) - .5) * .006;
        if (up < hill) { c = mix(vec3(.026, .040, .064), vec3(.0065, .0095, .0150), (f + 1.) / 3.); glow = 0.; }
    }
    // Below the horizon there is only haze and, faintly, the grid.
    if (d.y < 0.) {
        vec2 p = uEye.xz + d.xz * (uEye.y / -d.y);
        float far = length(p - uEye.xz);
        c = mix(vec3(.0035, .0050, .0078), c, smoothstep(20., 110., far));
        vec2 l = abs(fract(p * .5) - .5);
        if (max(l.x, l.y) < .035 + far * .0012 && far < 60.) c += vec3(.030, .040, .050) * (1. - far / 60.);
    }
    oColor = vec4(c, glow);
    oData = vec4(.5, .5, 0., uWorld.z);
}`);

const LENS = `
uniform vec3 uLens;                    // two numbers of the lens, samples to a fine pixel
float reach(float d) { return uLens.y / (d * 2. - 1. + uLens.x); }        // depth to tiles
`;

// Soft shade where surfaces crowd together. Sixteen directions shared out over 4 by 4 pixels, evened out in the next step.
export const shade = program(FULL, `
${LENS}
uniform sampler2D tDepth, tData;
uniform vec4 uView;                    // half width and height of the view one tile away, how far to look in tiles, most pixels
uniform vec2 uSize;
out vec4 oColor;
vec3 at(ivec2 p) { float z = reach(texelFetch(tDepth, p * int(uLens.z), 0).r); return vec3(((vec2(p) + .5) / uSize * 2. - 1.) * uView.xy, 1.) * z; }
void main() {
    ivec2 p = ivec2(gl_FragCoord.xy), most = ivec2(uSize) - 1;
    float d = texelFetch(tDepth, p * int(uLens.z), 0).r;
    if (d >= 1.) { oColor = vec4(1.); return; }
    vec3 c = at(p);
    vec3 r1 = at(p + ivec2(1, 0)) - c, l1 = c - at(p - ivec2(1, 0)), u1 = at(p + ivec2(0, 1)) - c, d1 = c - at(p - ivec2(0, 1));
    // Nothing is known past the edge of the picture, so there it only looks inwards.
    vec3 n = normalize(cross(p.x == 0 || p.x < most.x && abs(r1.z) < abs(l1.z) ? r1 : l1, p.y == 0 || p.y < most.y && abs(u1.z) < abs(d1.z) ? u1 : d1));
    float wide = clamp(uView.z / (c.z * uView.y) * uSize.y * .5, 2., uView.w);
    int k = (p.x & 3) * 4 + (p.y & 3);
    float turn = float((k * 7) & 15) / 16. * 6.2832, sum = 0.;
    for (int i = 0; i < STEPS; i++) {
        float f = (float(i) + .5) / float(STEPS), a = turn + float(i) * 2.39996;
        ivec2 o = ivec2(vec2(cos(a), sin(a)) * sqrt(f) * wide), q = p + o;
        vec3 v = at(clamp(p + ivec2(q.x < 0 || q.x > most.x ? -o.x : o.x, q.y < 0 || q.y > most.y ? -o.y : o.y), ivec2(0), most)) - c;
        float l = length(v);
        // n points away from us because z grows with distance.
        sum += max(0., dot(v, -n) / max(l, .001) - .12) * smoothstep(uView.z * 1.6, uView.z * .5, l);
    }
    oColor = vec4(max(0., 1. - sum / float(STEPS) * 2.6), 0., 0., 1.);
}`);
export const even = program(FULL, `
${LENS}
uniform sampler2D tFrom, tDepth;
out vec4 oColor;
void main() {
    ivec2 p = ivec2(gl_FragCoord.xy), most = textureSize(tFrom, 0) - 1;
    float c = reach(texelFetch(tDepth, p * int(uLens.z), 0).r), sum = 0., all = 0.;
    for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
        ivec2 q = clamp(p + ivec2(x, y), ivec2(0), most);
        float w = 1. / (.02 + abs(reach(texelFetch(tDepth, q * int(uLens.z), 0).r) - c) * 6. / max(1., c * .15));
        sum += texelFetch(tFrom, q, 0).r * w; all += w;
    }
    oColor = vec4(sum / all, 0., 0., 1.);
}`);

// Glow: what shines, made smaller and softer again and again, then added back up.
export const shrink = program(FULL, `
uniform sampler2D tFrom;
uniform vec2 uStep, uSize;             // one texel of the larger picture, and how big this one is
out vec4 oColor;
void main() {
    vec2 p = gl_FragCoord.xy / uSize;
    vec3 c = vec3(0.);
    for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
        vec4 s = textureLod(tFrom, p + (vec2(x, y) * 2. - 1.) * uStep, 0.);
#ifdef FIRST
        s.rgb = min(s.rgb, vec3(3.)) * min(s.a, 1.) + max(vec3(0.), s.rgb - 1.15) * .35;
#endif
        c += s.rgb;
    }
    oColor = vec4(c * .25, 1.);
}`);
export const swell = program(FULL, `
uniform sampler2D tFrom;
uniform vec2 uStep, uSize;
uniform float uGain;
out vec4 oColor;
void main() {
    vec2 p = gl_FragCoord.xy / uSize;
    vec3 c = textureLod(tFrom, p, 0.).rgb * 4.;
    for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708; vec2 o = vec2(cos(a), sin(a)); c += textureLod(tFrom, p + o * uStep, 0.).rgb * 2. + textureLod(tFrom, p + (o + o.yx * vec2(1., -1.)) * uStep, 0.).rgb; }
    oColor = vec4(c / 16. * uGain, 1.);
}`);

// Four samples become one fine pixel. Edges, shade, haze, glow and colour all go on here.
export const settle = program(FULL, `
${LENS}
uniform sampler2D tColor, tData, tDepth, tShade, tGlow;
uniform vec3 uGrid;                    // where the page's dots start, how far apart they are
uniform vec3 uHaze;                    // where it starts, how fast it thickens, how strong the vignette is
uniform vec3 uTone;                    // colour of the haze
uniform vec2 uSize;
out vec4 oColor;
void main() {
    ivec2 p = ivec2(gl_FragCoord.xy), s = p * SS, most = ivec2(uSize) * SS - 1;
    vec3 c = vec3(0.); float seen = 0.;
    for (int y = 0; y < SS; y++) for (int x = 0; x < SS; x++) { vec3 v = texelFetch(tColor, s + ivec2(x, y), 0).rgb; c += v / (1. + max(v.r, max(v.g, v.b)) * .25); seen += texelFetch(tData, s + ivec2(x, y), 0).a; }
    c /= float(SS * SS); seen /= float(SS * SS);
    c /= max(.2, 1. - max(c.r, max(c.g, c.b)) * .25);

    float d0 = texelFetch(tDepth, s, 0).r, z = reach(d0);
    vec4 me = texelFetch(tData, s, 0);
    // Edges: the pixel behind an edge goes darker, the pixel on top of one catches a little light.
    float dark = 0., light = 0.;
    if (d0 < 1.) for (int i = 0; i < 4; i++) {
        ivec2 o = i == 0 ? ivec2(1, 0) : i == 1 ? ivec2(-1, 0) : i == 2 ? ivec2(0, 1) : ivec2(0, -1);
        ivec2 q = clamp(s + o * SS, ivec2(0), most);
        float zn = reach(texelFetch(tDepth, q, 0).r), zo = reach(texelFetch(tDepth, clamp(s - o * SS, ivec2(0), most), 0).r);
        vec4 it = texelFetch(tData, q, 0);
        float gap = z - zn - (it.b < .012 && me.b < .012 ? .24 : 0.), bend = (zn + zo - 2. * z), far = .035 + z * .004;
        bool apart = abs(it.b - me.b) > .004;
        if (gap > far && (bend < -far || apart)) dark = max(dark, smoothstep(far, far * 5., gap) * (it.b > .012 ? 1. : .4));
        else if (apart && gap > .0 && it.b > .012) dark = max(dark, .45);
        if (o.y == 1 && -gap > far && bend > far && me.b > .012) light = max(light, smoothstep(far, far * 4., -gap));
    }
    c *= 1. - dark * .52;
    c *= 1. + light * .34;
#ifdef SHADE
    c *= mix(1., texelFetch(tShade, p, 0).r, .85);
#endif
    float hazy = d0 >= 1. ? 0. : (1. - exp(-max(0., z - uHaze.x) * uHaze.y));
    c = mix(c, uTone, hazy);
    c += texture(tGlow, (vec2(p) + .5) / uSize).rgb;

    // Grade: a soft shoulder, deep but not empty shadows, cool darks and slightly warm lights.
    c *= 1.32;
    c = c * (1. + c * .16) / (1. + c * .72);
    float l = dot(c, vec3(.25, .6, .15));
    c = mix(vec3(l), c, 1.14);
    c = max(c, 0.) + vec3(.0020, .0030, .0048) * (1. - smoothstep(0., .08, l));
    c *= mix(vec3(.96, 1., 1.06), vec3(1.03, 1., .97), smoothstep(.02, .4, l));
    c = pow(c, vec3(1. / 2.2));

    // The page shows through where nobody has been: near-black, with a dot now and then.
    vec2 g = mod(vec2(p.x, uSize.y - 1. - float(p.y)) + uGrid.xy, uGrid.z);
    vec3 page = vec3(7., 9., 12.) / 255.;
    if (g.x < 1. && g.y < 1.) page += vec3(.150, .160, .170);
    c = mix(page, c, clamp(seen, 0., 1.));
    vec2 e = (vec2(p) + .5) / uSize * 2. - 1.;
    c *= 1. - uHaze.z * smoothstep(.55, 1.9, dot(e, e));
    // A grain too small to see, so slow gradients don't show steps.
    c += (fract(sin(dot(vec2(p), vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
    oColor = vec4(c, 1.);
}`);

// Bars and pips, placed on whole fine pixels.
export const flat_ = program(`
layout(location = 0) in vec4 aBox;     // left, top, width, height in fine pixels
layout(location = 1) in vec4 aTint;
uniform vec2 uSize;
flat out vec4 vTint;
void main() { vec2 p = (aBox.xy + vec2(gl_VertexID & 1, gl_VertexID >> 1) * aBox.zw) / uSize * 2. - 1.; vTint = aTint; gl_Position = vec4(p.x, -p.y, 0., 1.); }`, `
flat in vec4 vTint;
out vec4 oColor;
void main() { oColor = vec4(vTint.rgb * vTint.a, vTint.a); }`);

// Each fine pixel becomes a whole square of the screen, with the thinnest of gaps, like a very sharp panel.
export const show = program(FULL, `
uniform sampler2D tFrom;
uniform ivec3 uPixel;                  // screen pixels to a fine one, height of the screen, rows of fine pixels
uniform vec2 uGap;                     // how dark the hairline is, how dark the whole picture
out vec4 oColor;
void main() {
    ivec2 p = ivec2(gl_FragCoord.x, uPixel.y - 1 - int(gl_FragCoord.y)), q = p / uPixel.x, r = p - q * uPixel.x;
    vec3 c = texelFetch(tFrom, ivec2(q.x, uPixel.z - 1 - q.y), 0).rgb;
    if (r.x == uPixel.x - 1 || r.y == uPixel.x - 1) c *= 1. - uGap.x;
    oColor = vec4(mix(c, vec3(.027, .035, .047), uGap.y), 1.);
}`);
