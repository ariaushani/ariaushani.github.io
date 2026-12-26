// What everything built by people is made of: one physically based material that knows every stuff in the table below.
//
//   const paint = createPaint({ renderer });          // a three material for every model; paint.ghost is the see-through one for placing things
//   const g = copies(model.levels[0], 64);            // the model 64 times over: an InstancedBufferGeometry with the attributes of COPY
//   const mesh = onPlanet(new THREE.Mesh(g, paint));  // (onPlanet from shared.js: shadows, no sorting out)
//   put(g, i, { place, way, up, alt, size, … }); g.instanceCount = n; done(g, n);
//
// What each copy carries (COPY has the sizes; all InstancedBufferAttributes of floats):
//   iPlace 3   where it stands, a unit vector                    iWay 3   forward, a unit vector (may point up or down a slope)
//   iUp    3   the way its roof points (slopes, banking)         iAlt 1   tiles above the sea      iSize 1   1 = as modelled
//   iTint  4   the country's colour (linear r, g, b), then the camouflage: SCHEMES.desert forest snow navy grey dark olive
//   iPose  4   turret (radians; + turns the gun towards the model's +x, so aim = atan2(x, z) in the model's space), gun lift (radians, + is up),
//              way rolled in tiles (wheels, tracks, steps), run 0..1 (rotors, dishes and propellers turn; for soldiers how much they stride)
//   iState 4   damage 0..1 (soot from .3 on, 1 = burnt out wreck), built 0..1 (1 = finished), seed 0..1 (any number of its own), lights 0..1 (1 = as the night needs them)
//              undercarriage (kind gear) is drawn only while run is 0, rotor blur (kind disc) only while run is .02 or more; cloth of a flag: spare byte = distance from the mast
//
// The table is read twice: here, and by the Blender kit that makes the models. So it stays plain JSON between the two marks, and a stuff keeps its place in the
// list for good: that place is the number stored in the model files. Columns: name, colour, roughness, metalness, look, scale, note.
// `look` picks what the shader draws on it, `scale` is the size of that pattern in tiles.
// The spare byte of a vertex: on looks "ground" and "rows" how solid it is (255 there, 0 gone: plates melt into the land); on "curtain", "windows" and "works" the
// height of a floor in 1/1000 tile; on container the colour; on flag how far from the mast; on "track" parts the way the belt runs there; on all others a small
// shade, 128 neutral.
import * as THREE from './lib/three.js';
import { bendMaterial } from './shared.js';
import { KINDS, PARTS } from './models.js';

// table:start
export const STUFF = [
    ["paint", "#7b7f63", 0.62, 0.15, "camo", 0.066, "painted armour in the country's camouflage: vehicles, aircraft, ship hulls"],
    ["paint_dark", "#565a47", 0.70, 0.15, "camo", 0.066, "the same, a shade darker: recesses, lower hull, hatches"],
    ["accent", "#4f7fd0", 0.45, 0.10, "accent", 0, "the country's own colour: stripes, tail bands, roofs, banners"],
    ["grey", "#8d9398", 0.55, 0.20, "plain", 0, "plain light grey paint, roof plant"],
    ["steel", "#8f9296", 0.38, 0.90, "metal", 0, "bare worked steel"],
    ["gun", "#2b2d30", 0.42, 0.80, "metal", 0, "dark gun steel"],
    ["rubber", "#1c1c1d", 0.92, 0.00, "plain", 0, "tyres, road wheel rims, hoses"],
    ["track", "#38342f", 0.70, 0.60, "metal", 0, "track links"],
    ["glass", "#10181d", 0.06, 0.20, "glass", 0, "dark window glass of vehicles and small buildings"],
    ["canopy", "#2a2410", 0.05, 0.35, "glass", 0, "gold tinted aircraft canopy"],
    ["cloth", "#6f6c50", 0.95, 0.00, "camo", 0.011, "uniform, camouflage in small spots"],
    ["skin", "#b98a68", 0.70, 0.00, "plain", 0, "faces and hands"],
    ["gear", "#54513c", 0.90, 0.00, "plain", 0, "webbing, packs, vests"],
    ["black", "#17181a", 0.80, 0.00, "plain", 0, "black plastic, boots, holes you look into"],
    ["white", "#d8d8d2", 0.55, 0.00, "plain", 0, "white paint: markings, deck lines"],
    ["yellow", "#d9a520", 0.55, 0.00, "plain", 0, "yellow paint: markings, machines"],
    ["red", "#9c2a20", 0.55, 0.00, "plain", 0, "red paint"],
    ["gap", "#141513", 0.95, 0.00, "plain", 0, "panel gaps and shadow lines"],
    ["grille", "#2a2b28", 0.75, 0.40, "slats", 0.007, "louvres: engine decks, vents, cooling units"],
    ["burnt", "#4a403a", 0.48, 0.85, "metal", 0, "exhausts and jet nozzles, heat stained"],
    ["lamp", "#fff1d6", 0.30, 0.00, "lamp", 3, "warm white lamp, shines at night"],
    ["lamp_red", "#ff3a22", 0.30, 0.00, "lamp", 3, "red warning lamp, blinks at night"],
    ["lamp_green", "#38e07c", 0.30, 0.00, "lamp", 2, "green navigation lamp"],
    ["lens", "#1a2738", 0.04, 0.60, "glass", 0, "sights and sensors, coated glass"],
    ["radome", "#a7a79c", 0.60, 0.00, "plain", 0, "radar covers: light composite"],
    ["blade", "#2e3133", 0.60, 0.10, "plain", 0, "rotor and propeller blades"],
    ["blur", "#30343a", 0.90, 0.00, "blur", 0, "the disc of a turning rotor, half seen through"],
    ["deck", "#3f4346", 0.93, 0.05, "grit", 0.02, "ship decks, non-slip"],
    ["hull_red", "#6d2c25", 0.75, 0.05, "plain", 0, "ship bottom paint"],
    ["round", "#c9c9c0", 0.45, 0.10, "plain", 0, "missile bodies"],
    ["wood", "#7a5a3c", 0.85, 0.00, "plain", 0, "planks, crates"],
    ["canvas", "#6b6a4e", 0.97, 0.00, "camo", 0.09, "truck covers, tents, nets"],
    ["flag", "#4f7fd0", 0.85, 0.00, "flag", 0, "a flag in the country's colour, moves in the wind"],
    ["concrete", "#a09d95", 0.88, 0.00, "concrete", 0.12, "poured concrete with joints and streaks"],
    ["concrete_dark", "#74726c", 0.92, 0.00, "concrete", 0.12, "old wet concrete, foundations"],
    ["brick", "#8a5140", 0.90, 0.00, "brick", 0.016, "brick walls"],
    ["facade", "#5f7f96", 0.08, 0.55, "curtain", 0.035, "glass curtain wall, lit at night"],
    ["windows", "#c2b8a4", 0.82, 0.00, "windows", 0.035, "plastered wall with rows of windows, lit at night"],
    ["windows_works", "#9b9d98", 0.75, 0.10, "works", 0.07, "factory wall with a few high window bands, lit at night"],
    ["shed", "#aeb4b6", 0.50, 0.55, "ribs", 0.012, "corrugated metal wall, light grey"],
    ["shed_blue", "#4d6a82", 0.52, 0.50, "ribs", 0.012, "corrugated metal, blue grey"],
    ["shed_beige", "#b9ab8b", 0.55, 0.40, "ribs", 0.012, "corrugated metal, beige"],
    ["shed_green", "#5a6b55", 0.55, 0.40, "ribs", 0.012, "corrugated metal, green"],
    ["shed_roof", "#7d8285", 0.55, 0.60, "ribs", 0.016, "corrugated roof with a few rust streaks"],
    ["shed_dark", "#45494c", 0.60, 0.50, "ribs", 0.016, "corrugated roof, dark"],
    ["roof", "#6c6a66", 0.95, 0.00, "grit", 0.03, "flat roof: gravel and tar"],
    ["tiles", "#8c4a34", 0.88, 0.00, "tiles", 0.012, "red roof tiles"],
    ["asphalt", "#3d3e40", 0.94, 0.00, "ground", 0.05, "roads and yards"],
    ["runway", "#4b4c4e", 0.92, 0.00, "ground", 0.16, "runway and apron"],
    ["slab", "#96938a", 0.90, 0.00, "ground", 0.14, "concrete yard in slabs"],
    ["gravel", "#8b8375", 0.97, 0.00, "ground", 0.03, "gravel yards"],
    ["soil", "#6d5640", 0.98, 0.00, "ground", 0.05, "bare earth, banks, pits"],
    ["mud", "#4a3b2c", 0.70, 0.00, "ground", 0.05, "wet earth"],
    ["grass", "#5d6f3a", 0.98, 0.00, "ground", 0.04, "mown grass inside fences"],
    ["sand", "#b99c6c", 0.98, 0.00, "ground", 0.02, "sand"],
    ["crop_green", "#58722d", 0.98, 0.00, "rows", 0.022, "green crop in rows"],
    ["crop_gold", "#b0924a", 0.98, 0.00, "rows", 0.018, "ripe grain in rows"],
    ["crop_soil", "#5d4833", 0.98, 0.00, "rows", 0.026, "ploughed field"],
    ["solar", "#131c38", 0.12, 0.40, "cells", 0.020, "solar panel faces"],
    ["pipe", "#b4b8ba", 0.36, 0.80, "metal", 0, "galvanised pipes, ducts, rails, lattice"],
    ["pipe_yellow", "#c99a2a", 0.50, 0.10, "plain", 0, "gas pipes"],
    ["tank_white", "#d4d3cb", 0.50, 0.05, "streaks", 0.05, "storage tanks, with rust runs"],
    ["tank_steel", "#a5a9ab", 0.32, 0.85, "bands", 0.05, "steel columns and silos, in rings"],
    ["dome", "#bdbab0", 0.85, 0.00, "concrete", 0.20, "reactor domes and cooling towers"],
    ["container", "#8a4a35", 0.60, 0.30, "ribs", 0.010, "shipping containers. spare picks the colour: 0 red, 50 blue, 100 green, 150 orange, 200 grey, 250 white"],
    ["hazard", "#d9a520", 0.60, 0.00, "hazard", 0.03, "yellow and black stripes"],
    ["hot", "#ff7a26", 0.60, 0.00, "hot", 5, "molten metal, furnace mouths, flares: always shines"],
    ["pond", "#29464c", 0.05, 0.00, "plain", 0, "still water in basins"],
    ["pond_leach", "#6f7f45", 0.08, 0.00, "plain", 0, "leaching basins, yellow green"],
    ["rust", "#7a4a30", 0.88, 0.40, "streaks", 0.05, "rusty steel, blast furnace, coke ovens"],
    ["iron_dark", "#3b312b", 0.85, 0.40, "streaks", 0.05, "dark sooty iron and firebrick"],
    ["fence", "#8b9092", 0.60, 0.60, "mesh", 0.012, "chain link fence: seen through"],
    ["lattice", "#9aa0a3", 0.50, 0.70, "truss", 0.05, "flat faces drawn as open steel lattice: far masts, booms, pylons"],
    ["coal", "#1b1b1c", 0.85, 0.05, "grit", 0.02, "coal heaps"],
    ["ore", "#7d4027", 0.96, 0.00, "grit", 0.03, "iron ore, tailings"],
    ["ore_pale", "#b7a988", 0.96, 0.00, "grit", 0.03, "pale spoil, uranium and rare earth heaps"],
    ["rock", "#77736c", 0.95, 0.00, "grit", 0.04, "grey rock and spoil"],
    ["sandbag", "#a08c62", 0.98, 0.00, "grit", 0.01, "sandbags"],
    ["leaf", "#40552a", 0.98, 0.00, "leafy", 0.03, "trees and hedges, dark"],
    ["leaf_light", "#6a7d3a", 0.98, 0.00, "leafy", 0.03, "trees and hedges, light"],
    ["trunk", "#5a4836", 0.95, 0.00, "plain", 0, "tree trunks"],
    ["net", "#5f6246", 0.98, 0.00, "net", 0.03, "camouflage net: full of holes, in the country's camouflage"],
    ["blue", "#2f5d8c", 0.50, 0.05, "plain", 0, "blue paint"],
    ["green", "#3f6b45", 0.55, 0.05, "plain", 0, "green paint"],
    ["navy", "#7f8a92", 0.58, 0.20, "streaks", 0.12, "haze grey of ships and naval buildings, always grey"],
    ["cream", "#d8ceb4", 0.75, 0.00, "plain", 0, "light plaster, plain"],
    ["hull_black", "#23262a", 0.72, 0.05, "streaks", 0.15, "rubber skin of submarines"]
];
// table:end

const LOOKS = [...new Set(STUFF.map(s => s[4]))], look = name => LOOKS.indexOf(name) + '';
export const stuffId = name => STUFF.findIndex(s => s[0] === name);
export const SCHEMES = { desert: 0, forest: 1, snow: 2, navy: 3, grey: 4, dark: 5, olive: 6 };
// Three colours each: the ground tone, the first and the second set of patches.
const CAMO = [['#a8946d', '#8b7350', '#bdae8a'], ['#59613f', '#45402c', '#2f322a'], ['#c9cdcb', '#8f9691', '#e2e4e2'], ['#7d8890', '#75818a', '#87929a'], ['#8b959d', '#76818b', '#969fa7'], ['#3b3e43', '#33363b', '#42454b'], ['#60634a', '#575a42', '#696c52']];
const DUST = ['#b7a27c', '#6f5d45', '#dfe3e4', '#7d8890', '#8b959d', '#3b3e43', '#8a7a5c'];
const lin = c => { const k = new THREE.Color(c); return `vec3(${k.r.toFixed(4)}, ${k.g.toFixed(4)}, ${k.b.toFixed(4)})`; };

// ---- Copies of a model
export const COPY = { iPlace: 3, iWay: 3, iUp: 3, iAlt: 1, iSize: 1, iTint: 4, iPose: 4, iState: 4 };
export function copies(level, count) {
    const g = new THREE.InstancedBufferGeometry(); g.name = level.name; g.setIndex(level.index);
    for (const k in level.attributes) g.setAttribute(k, level.attributes[k]);
    for (const k in COPY) { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * COPY[k]), COPY[k]); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    g.getAttribute('iSize').array.fill(1); g.instanceCount = 0; g.boundingSphere = level.boundingSphere; return g;
}
const grey = [.25, .25, .25];
export function put(g, i, { place, way, up = place, alt = 0, size = 1, tint = grey, scheme = 6, turret = 0, barrel = 0, rolled = 0, run = 0, damage = 0, built = 1, seed = 0, lights = 1 }) {
    const a = g.attributes, three = (at, v) => { const o = i * 3, r = at.array; r[o] = v[0]; r[o + 1] = v[1]; r[o + 2] = v[2]; }, four = (at, x, y, z, w) => { const o = i * 4, r = at.array; r[o] = x; r[o + 1] = y; r[o + 2] = z; r[o + 3] = w; };
    three(a.iPlace, place); three(a.iWay, way); three(a.iUp, up); a.iAlt.array[i] = alt; a.iSize.array[i] = size;
    four(a.iTint, tint.r ?? tint[0], tint.g ?? tint[1], tint.b ?? tint[2], scheme); four(a.iPose, turret, barrel, rolled, run); four(a.iState, damage, built, seed, lights);
}
export function done(g, count) { g.instanceCount = count; for (const k in COPY) { const a = g.attributes[k]; a.clearUpdateRanges(); if (count) { a.addUpdateRange(0, count * COPY[k]); a.needsUpdate = true; } } }

// ---- Small tables the shader looks things up in
function tables() {
    const n = STUFF.length, a = new Float32Array(n * 8), c = new THREE.Color();
    STUFF.forEach(([, colour, rough, metal, kind, scale], i) => { c.set(colour); a.set([c.r, c.g, c.b, LOOKS.indexOf(kind), rough, metal, scale, 0], i * 8); });
    const stuff = new THREE.DataTexture(a, 2, n, THREE.RGBAFormat, THREE.FloatType); stuff.minFilter = stuff.magFilter = THREE.NearestFilter; stuff.needsUpdate = true;
    // Noise in three directions out of one flat picture: the second channel is the first, moved by what one step up means.
    const s = 256, d = new Uint8Array(s * s * 4); let r = 1234567; const next = () => (r = Math.imul(r ^ r >>> 15, 2246822519) + 0x9e3779b9 | 0, (r ^ r >>> 13) >>> 24);
    for (let i = 0; i < s * s; i++) d[i * 4] = next();
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) d[(y * s + x) * 4 + 1] = d[((y + s - 17) % s * s + (x + s - 37) % s) * 4];
    const noise = new THREE.DataTexture(d, s, s, THREE.RGBAFormat); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.minFilter = noise.magFilter = THREE.LinearFilter; noise.needsUpdate = true;
    return { uStuff: { value: stuff }, uNoise: { value: noise }, uParts: PARTS };
}

const VERTEX = /* glsl */`
attribute vec4 aStuff, iTint, iPose, iState; attribute vec2 aPart;
uniform highp sampler2D uParts, uStuff;
varying vec3 vBody, vBodyN, vUp; varying vec4 vSpec; flat varying vec4 vBase; flat varying vec3 vMade; flat varying vec4 vTint, vState; flat varying vec3 vWhere; varying float vTall; varying vec3 vLook;
vec3 spin(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c); }
// Turns whatever is on a turret, a barrel, an axle: its own turn first, then the one of the part it hangs on.
void moves(inout vec3 p, inout vec3 n) {
    int i = int(floor(aPart.x + .5));
    for (int j = 0; j < 4; j++) {
        if (i < 0) return;
        vec4 a = texelFetch(uParts, ivec2(0, i), 0), b = texelFetch(uParts, ivec2(1, i), 0), c = texelFetch(uParts, ivec2(2, i), 0); int kind = int(a.w + .5); float t = 0.;
        if (kind == ${KINDS.turret}) t = iPose.x;
        else if (kind == ${KINDS.barrel}) t = iState.x > .97 ? .14 : -iPose.y;
        else if (kind == ${KINDS.wheel}) t = mod(iPose.z / b.w, 6.2831853);
        else if (kind == ${KINDS.rotor} || kind == ${KINDS.dish}) t = (iPose.w > .01 ? fract(uTime * b.w + iState.z + c.y) : fract(iState.z + c.y)) * 6.2831853;
        else if (kind == ${KINDS.track}) { float w = aStuff.w / 255. * 6.2831853; p -= vec3(0., sin(w), cos(w)) * (fract(iPose.z / b.w) - .5) * b.w; }
        else if (kind == ${KINDS.leg}) t = -c.w - b.w * iPose.w * sin((iPose.z / c.z + c.y) * 6.2831853);
        else if (kind == ${KINDS.knee}) t = c.w + b.w * iPose.w * (.5 + .5 * sin((iPose.z / c.z + c.y) * 6.2831853));
        else if (kind == ${KINDS.swing}) t = b.w * sin((c.z * uTime * step(.01, iPose.w) + c.y + iState.z) * 6.2831853);
        else if (kind == ${KINDS.gear}) { if (iPose.w > .01) p = a.xyz; }
        else if (kind == ${KINDS.disc}) { if (iPose.w < .02) p = a.xyz; }
        if (t != 0.) { p = a.xyz + spin(p - a.xyz, b.xyz, t); n = spin(n, b.xyz, t); }
        i = int(floor(c.x + .5));
    }
}
`;
const PLACE = /* glsl */`
    vec4 sA = texelFetch(uStuff, ivec2(0, int(aStuff.x + .5)), 0), sB = texelFetch(uStuff, ivec2(1, int(aStuff.x + .5)), 0);
    vBody = position; vBodyN = normal; vBase = sA; vMade = sB.xyz; vSpec = vec4(aStuff.yz / 255., aStuff.w, 0.); vTint = iTint; vState = iState; vTall = aPart.y * .001;
    vUp = (viewMatrix * vec4(bUp, 0.)).xyz; vWhere = vec3(nightAt(iPlace), iPose.w, iSize); vLook = transpose(bTurn) * (uEye - bBase) / iSize - position;
    if (int(sA.w + .5) == ${look('blur')}) { int i = int(floor(aPart.x + .5)); vec3 c = texelFetch(uParts, ivec2(0, i), 0).xyz, k = texelFetch(uParts, ivec2(1, i), 0).xyz, a = abs(k.y) > .5 ? vec3(1., 0., 0.) : vec3(0., 1., 0.), b = cross(k, a); vBody = vec3(dot(position - c, a), 0., dot(position - c, b)); }
    if (int(sA.w + .5) == ${look('flag')}) { float d = aStuff.w / 255., w = uTime * 5. + iState.z * 40. - d * 7.; mP += normal * sin(w) * d * .012; mP.y -= d * d * .006 * (1. + sin(w * .7)); mN = normalize(mN + vec3(0., 0., cos(w) * d * .8)); }
`;
const HEAD = /* glsl */`
varying vec3 vBody, vBodyN, vUp; varying vec4 vSpec; flat varying vec4 vBase; flat varying vec3 vMade; flat varying vec4 vTint, vState; flat varying vec3 vWhere; varying float vTall; varying vec3 vLook;
uniform sampler2D uNoise; uniform float uTime; uniform vec3 uSky, uGround;
float n3(vec3 x) { vec3 p = floor(x), f = x - p; f = f * f * (3. - 2. * f); vec2 g = textureLod(uNoise, (p.xy + vec2(37., 17.) * p.z + f.xy + .5) / 256., 0.).yx; return mix(g.x, g.y, f.z); }
float fuzz(vec3 x) { return n3(x) * .6 + n3(x * 2.3 + 7.) * .4; }
float rnd(vec2 p) { return textureLod(uNoise, (floor(mod(p, 251.)) + .5) / 256., 0.).x; }
float fine() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); }     // an even spread of dots, for things half seen through
// Where on a wall: along it, and up. Flat tops use the model's own axes.
vec2 wall(vec3 n) { return abs(n.y) > .9 ? vBody.xz : vec2(dot(vBody, normalize(vec3(n.z, 0., -n.x))), vBody.y); }
float edge(float d, float w, float px) { return 1. - smoothstep(w - px, w + px, abs(d)); }
float cover(float px, float s) { return clamp(1.6 - 4. * px / s, 0., 1.); }                                // how much of a pattern this size can still be seen
float px, solid = 1.;
// Holes: nets, fences, lattice, rotor discs, the crumbling rim of a yard, and whatever is not built yet.
void holes() {
    int kind = int(vBase.w + .5); float s = vMade.z, keep = 1.; px = max(length(fwidth(vBody)) * .5, 1e-5);
    if (kind == ${look('mesh')}) { vec2 q = wall(normalize(vBodyN)); q = vec2(q.x + q.y, q.x - q.y) / s; vec2 d = abs(fract(q) - .5); keep = mix(.3, step(.40, max(d.x, d.y)), cover(px, s)); }
    else if (kind == ${look('truss')}) { vec2 q = wall(normalize(vBodyN)) / s; vec2 d = abs(fract(vec2(q.x + q.y, q.x - q.y)) - .5); keep = mix(.45, step(.38, max(d.x, d.y)), cover(px, s)); }
    else if (kind == ${look('net')}) keep = mix(.7, step(.36, fuzz(vBody / s * 5.)), cover(px, s * .4));
    else if (kind == ${look('blur')}) { float a = atan(vBody.z, vBody.x); keep = vWhere.y * (.22 + .14 * sin(a * 4. - uTime * 31.)); }
    else if (kind == ${look('leafy')}) { float rim = 1. - abs(dot(normalize(vBodyN), normalize(vLook))), k = cover(px, .012); keep = mix(1. - rim * .3, smoothstep(-.12, .12, n3(vBody / .0065) * .6 + n3(vBody / .016) * .4 - .20 - .42 * rim * rim), k); }
    else if (kind == ${look('ground')} || kind == ${look('rows')}) { float g = vSpec.z / 255.; if (g < .99) { float n = fuzz(vBody / .05) * .22 + n3(vBody / .012) * .22 + n3(vBody / .0045) * .16 + .2; keep = smoothstep(-.34, .34, g * 1.7 - .35 - n); } }
#ifdef BLEND
    solid = keep < 1. ? keep + (fine() - .5) * .25 : 1.; if (solid < .06) discard;
#else
    if (keep < 1. && keep <= fine()) discard;
#endif
    if (vState.y < 1.) {                                    // going up: finished below, poles and planks at the top of it, nothing above
        float line = vState.y * (vTall + .02), up = vBody.y - line + (n3(vBody / .05) - .5) * .02, pole = min(vTall * .2 + .03, .12);
        if (up > 0.) { vec3 q = abs(fract(vBody / .034) - .5); float n = float(q.x > .43) + float(q.y > .44) + float(q.z > .43); if (up > pole || n < 1.) discard; }
    }
}
`;
const LOOK = /* glsl */`
const vec3 WARM = vec3(1., .72, .42);
struct Stuff { vec3 c; float r, m, h, occ; vec3 glow; };
vec3 camo(int k, int j) {
${CAMO.map((c, i) => `    if (k == ${i}) return j == 0 ? ${lin(c[0])} : j == 1 ? ${lin(c[1])} : ${lin(c[2])};`).join('\n')}
    return vec3(.12);
}
vec3 dustOf(int k) { ${DUST.map((c, i) => `if (k == ${i}) return ${lin(c)};`).join(' ')} return vec3(.2); }
Stuff stuffAt() {
    int kind = int(vBase.w + .5), scheme = int(vTint.w + .5); float s = max(vMade.z, 1e-4), far, occ = vSpec.x, shade = (vSpec.z - 128.) / 128., night = vWhere.x * vState.w, seed = vState.z;
    vec3 n = normalize(vBodyN), p = vBody; vec2 w = wall(n); Stuff o; o.c = vBase.rgb; o.r = vMade.x; o.m = vMade.y; o.h = 0.; o.glow = vec3(0.); o.occ = occ;
    bool car = vTall < .3 && scheme != 3 && scheme != 4 && scheme != 5; float grain = n3(p / .011), blot = fuzz(p / .055 + seed * 31.);
    if (kind == ${look('camo')}) {
        float tone = dot(o.c, vec3(.33)) / .189; vec3 q = p / s + seed * 57.; float a = n3(q) * .62 + n3(q * 2.1 + 9.) * .38, b = n3(q * .9 + 31.) * .62 + n3(q * 2.3 + 40.) * .38, e = .012 + px / s;
        o.c = camo(scheme, 0); o.c = mix(o.c, camo(scheme, 1), smoothstep(.535 - e, .535 + e, a)); o.c = mix(o.c, camo(scheme, 2), smoothstep(.595 - e, .595 + e, b)); o.c *= tone;
        if (s < .05) { float fold = n3(p * vec3(1., 1.7, 1.) / .010 + 3.) * .7 + n3(p / .0045) * .3; o.h = fold * .0022 * cover(px, .010); o.c *= mix(1., .72 + .56 * fold, cover(px, .010)) * 1.25; }     // cloth
    }
    else if (kind == ${look('accent')}) o.c = mix(vec3(dot(vTint.rgb, vec3(.3, .5, .2))), vTint.rgb, .86) * .82;
    else if (kind == ${look('flag')}) { o.c = vTint.rgb * .9; shade = 0.; }
    else if (kind == ${look('glass')}) { o.c *= .7 + .6 * blot; o.glow = scheme == 3 || vTall > .3 ? night * WARM * .05 : vec3(0.); }     // no lamp burns in a cab or a cockpit
    else if (kind == ${look('metal')}) { o.c *= .78 + .44 * blot; o.r = clamp(o.r + (grain - .5) * .22, .1, 1.); }
    else if (kind == ${look('ribs')}) {
        far = cover(px, s); float t = fract(w.x / s), rib = smoothstep(.0, .22, t) * (1. - smoothstep(.5, .72, t));
        if (vBase.r > .24 && vBase.r < .27 && vBase.g < .08) { float k = vSpec.z; o.c = k < 25. ? vec3(.27, .055, .035) : k < 75. ? vec3(.035, .10, .23) : k < 125. ? vec3(.05, .15, .08) : k < 175. ? vec3(.45, .15, .03) : k < 225. ? vec3(.27, .29, .30) : vec3(.55, .56, .54); shade = 0.; }
        o.h = rib * s * .22 * far; o.c *= mix(.9, .8 + .25 * rib, far); float run = n3(vec3(w.x / .012, w.y / .16, seed * 9.)); o.c = mix(o.c, vec3(.16, .075, .035), smoothstep(.72, .95, run) * .5 * smoothstep(.35, .8, blot + .1)); o.m *= 1. - .5 * smoothstep(.7, .9, run);
    }
    else if (kind == ${look('brick')}) {
        far = cover(px, s * .5); vec2 b = vec2(w.x / s, w.y / s * 2.); b.x += mod(floor(b.y), 2.) * .5; vec2 f = fract(b); float mortar = max(step(.94, f.x), step(.86, f.y)); vec3 lone = o.c * (.7 + .6 * rnd(floor(b)));
        o.c = mix(o.c, mix(lone, vec3(.33, .30, .26), mortar), far); o.h = -mortar * s * .06 * far;
    }
    else if (kind == ${look('concrete')}) {
        far = cover(px, s * .25); vec2 f = abs(fract(w / s + .5) - .5); float joint = 1. - smoothstep(.006, .016 + px / s, min(f.x, f.y)); o.c *= .82 + .36 * blot; o.c *= 1. - .35 * joint * far; o.h = -joint * .002 * far;
        if (abs(n.y) < .6) o.c *= 1. - .30 * smoothstep(.5, .95, n3(vec3(w.x / .014, w.y / .22, 3.))) * smoothstep(.2, .8, blot);
    }
    else if (kind == ${look('curtain')} || kind == ${look('windows')} || kind == ${look('works')}) {
        if (abs(n.y) > .6) { o.c = vec3(.15, .145, .14) * (.8 + .4 * blot); o.r = .95; o.m = 0.; }
        else {
            bool all = kind == ${look('curtain')}, band = kind == ${look('works')}; float f = vSpec.z > 4. ? vSpec.z * .001 : s, bay = f * (band ? .55 : all ? .62 : .9); far = cover(px, f); vec2 q = vec2(w.x / bay + .5, w.y / f), id = floor(q), t = fract(q); float a = px / f * 1.2;
            float win = all ? smoothstep(.02, .05 + a, t.x) * smoothstep(.98, .95 - a, t.x) * smoothstep(.10, .13 + a, t.y) : band ? smoothstep(.06, .09 + a, t.x) * smoothstep(.94, .91 - a, t.x) * smoothstep(.52, .55 + a, t.y) * smoothstep(.86, .83 - a, t.y) : smoothstep(.22, .25 + a, t.x) * smoothstep(.78, .75 - a, t.x) * smoothstep(.28, .32 + a, t.y) * smoothstep(.84, .80 - a, t.y);
            win = mix(all ? .84 : band ? .26 : .30, win, far); float who = rnd(id + floor(seed * 60.) + floor(n.x * 3. + n.z * 5. + 9.) * 17.), on = step(who, all ? .5 : .38) * (.55 + .9 * fract(who * 17.)); on = mix(all ? .45 : .3, on, far);
            vec3 pane = all ? o.c * (.42 + .3 * fract(who * 7.)) : vec3(.028, .04, .052) * (.7 + .7 * fract(who * 7.)); vec3 body = all ? vec3(.25, .27, .29) : o.c * (.84 + .3 * blot);
            if (!all && !band) body *= 1. - .16 * smoothstep(.2, .28, t.x) * smoothstep(.8, .72, t.x) * smoothstep(.12, .2, t.y) * smoothstep(.29, .25, t.y) * far;
            o.c = mix(body, pane, win); o.r = mix(.8, .08, win); o.m = mix(0., all ? .5 : .1, win); o.h = -win * f * .05 * far; o.glow = win * on * night * mix(WARM, vec3(.8, .9, 1.), step(.75, fract(who * 5.))) * .85;
        }
    }
    else if (kind == ${look('grit')}) { o.c *= .72 + .3 * grain * cover(px, .011) + .3 * blot + .15 * n3(p / .004) * cover(px, .004); o.h = grain * .0018 * cover(px, .011); }
    else if (kind == ${look('leafy')}) { o.c *= (.55 + .5 * n3(p / .006) + .45 * blot) * (.75 + .35 * smoothstep(-.6, .8, n.y)); o.h = n3(p / .008) * .004 * cover(px, .008); }
    else if (kind == ${look('ground')}) {
        float a = fuzz(p / .16), b = n3(p / .004); far = cover(px, .004); o.c *= .74 + .30 * a + .22 * grain * cover(px, .011) + .2 * b * far; o.h = (grain * .0014 + b * .0007 * far) * (vMade.x > .95 ? 1.4 : .5);
        if (s > .13) { vec2 f = abs(fract(w / s + .5) - .5); float joint = 1. - smoothstep(.005, .012 + px / s, min(f.x, f.y)); o.c *= (1. - .4 * joint * cover(px, s * .25)) * (.92 + .16 * rnd(floor(w / s + .5))); }
        else if (vMade.x < .95) { float crack = abs(n3(p / .07) - .5); o.c *= 1. - .35 * (1. - smoothstep(.004, .012 + px * 4., crack)) * cover(px, .03); }
    }
    else if (kind == ${look('rows')}) {      // drills close together, and the wheel tracks of the sprayer every 24 m
        s *= .38; far = cover(px, s); float t = .5 + .5 * sin(p.x / s * 6.2831853), tram = smoothstep(.45, .47, abs(fract(p.x / .092) - .5)) * cover(px, .014);
        o.c *= (.80 + .24 * mix(.5, t, far)) * (.62 + .76 * fuzz(p / .13)) * (.9 + .2 * n3(p / .03)) * (1. - .26 * tram); o.h = t * s * .16 * far;
    }
    else if (kind == ${look('cells')}) { far = cover(px, s); vec2 f = abs(fract(w / s) - .5), g = abs(fract(w / s * 4.) - .5); float line = max(smoothstep(.47, .49, f.x), smoothstep(.47, .49, f.y)); o.c = mix(o.c * (.8 + .5 * rnd(floor(w / s))), vec3(.35, .37, .40), mix(.07, line + .25 * step(.46, g.x) * cover(px, s * .25), far)); o.r = mix(.12, .4, line * far); }
    else if (kind == ${look('hazard')}) { float t = fract((w.x + w.y) / s), a = px / s; o.c = mix(o.c, vec3(.02), mix(.5, smoothstep(.5 - a, .5 + a, t) * smoothstep(1., 1. - a * 2., t), cover(px, s))); }
    else if (kind == ${look('streaks')}) { float run = n3(vec3(w.x / .010, w.y / (s * 5.), 5.)) * .6 + n3(vec3(w.x / .028, w.y / (s * 3.), 8.)) * .4; o.c *= .86 + .28 * blot; if (abs(n.y) < .7) o.c = mix(o.c, o.c * vec3(.62, .48, .38), smoothstep(.62, .92, run) * .55); }
    else if (kind == ${look('bands')}) { far = cover(px, s); float t = fract(p.y / s); o.c *= .82 + .3 * blot + .1 * rnd(vec2(floor(p.y / s), 3.)); o.c *= 1. - .3 * smoothstep(.95, .98, t) * far; o.h = smoothstep(.9, 1., t) * .003 * far; }
    else if (kind == ${look('tiles')}) { far = cover(px, s); vec2 q = vec2(w.x / s, dot(p, normalize(vec3(n.x, -.001, n.z))) / s); q.x += mod(floor(q.y), 2.) * .5; vec2 f = fract(q); o.c *= mix(1., (.72 + .5 * rnd(floor(q))) * (.7 + .4 * f.y), far); o.h = (f.y + abs(f.x - .5)) * s * .12 * far; }
    else if (kind == ${look('slats')}) { far = cover(px, s); float t = fract((abs(n.y) > .5 ? p.z : p.y) / s), slat = smoothstep(.1, .5, t) * (1. - smoothstep(.8, .95, t)); o.c = mix(vec3(.02), o.c * 2.2, mix(.45, slat, far)); o.h = slat * s * .3 * far; o.occ *= mix(1., .5 + .5 * slat, far); }
    else if (kind == ${look('lamp')}) { bool red = o.c.g < .2 && o.c.r > .5; float on = red ? .35 + .65 * smoothstep(.3, .5, abs(fract(uTime * .45 + seed) - .5) * 2. * .55 + .1) : 1.; o.glow = o.c * s * (.10 + .9 * night) * on * step(.01, vState.w); }
    else if (kind == ${look('hot')}) { o.glow = o.c * s * (.7 + .5 * n3(vec3(p.xy / .03, uTime * 1.5))); }
    else if (kind == ${look('net')}) { o.c = camo(min(scheme, 2), int(floor(n3(p / .025) * 2.99))) * .8; }
    else o.c *= .86 + .28 * blot;
    // Use and weather: chipped edges, dirt in corners, dust from the road on the lower half.
    o.c *= 1. + shade * .22;
    bool made = kind != ${look('ground')} && kind != ${look('rows')} && kind != ${look('glass')} && kind != ${look('lamp')} && kind != ${look('hot')} && kind != ${look('flag')} && kind != ${look('curtain')};
    if (made) {
        float chip = vSpec.y * (.25 + .75 * smoothstep(.45, .7, n3(p / .016) * .6 + blot * .4)); o.c = mix(o.c, o.c * 1.35 + .018, chip * .75); o.r = mix(o.r, .45, chip * .4);
        o.c *= mix(.62, 1., smoothstep(.0, .75, occ + (blot - .5) * .3)); o.c *= .93 + .14 * grain * cover(px, .011);
        if (car) { float low = smoothstep(.055, .0, p.y) * .75 + .12 + .22 * max(n.y, 0.); float d = clamp(low * (.4 + 1.1 * blot), 0., .8) * (kind == ${look('metal')} ? .6 : 1.); o.c = mix(o.c, dustOf(scheme) * .75, d * .62); o.r = mix(o.r, .95, d * .8); o.m *= 1. - d * .7; }
    }
    if (vState.x > .25) {                                   // soot, and at last a burnt out shell
        float t = (vState.x - .25) / .75, b = smoothstep(1.05 - t * 1.15, 1.25 - t * 1.05, blot * .7 + grain * .3 + (1. - occ) * .15); vec3 ash = mix(vec3(.016, .015, .014), vec3(.10, .055, .035), smoothstep(.55, .8, n3(p / .03 + 5.)) * .6);
        o.c = mix(o.c, ash, b * .94); o.r = mix(o.r, .97, b); o.m *= 1. - b * .8; o.glow *= 1. - step(.6, vState.x);
    }
    if (vState.y < 1.) { float line = vState.y * (vTall + .02), up = p.y - line; if (up > -.004) { o.c = vec3(.33, .25, .13) * (.7 + .5 * grain); o.r = .9; o.m = 0.; } else { float raw = smoothstep(-.10, -.0, up); o.c = mix(o.c, vec3(.30, .29, .27), raw * .7); o.glow *= step(.98, vState.y); } }
    return o;
}
vec3 bump(vec3 n, float h) {
    vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, n), r2 = cross(n, dx); float d = dot(dx, r1), hx = dFdx(h) * vWhere.z, hy = dFdy(h) * vWhere.z; if (abs(d) < 1e-20) return n;
    vec3 g = sign(d) * (hx * r1 + hy * r2); return normalize(abs(d) * n - clamp(g, -abs(d) * 1.2, abs(d) * 1.2));
}
`;
// What the sky and the land around mirror in a surface: there is no picture of the surroundings, so a clear sky over a plain has to do.
const MIRROR = /* glsl */`
    {
        vec3 to = normalize(vViewPosition), r = reflect(-to, normal); float e = dot(r, normalize(vUp)), k = material.roughness, nv = clamp(dot(normal, to), 0., 1.);
        vec3 land = uGround * 1.1, low = uSky * 1.5, high = uSky * .8, sky = mix(low, high, smoothstep(.0, .7, e)), all = mix(land, sky, smoothstep(-.05 - k * .5, .05 + k * .5, e));
        vec4 c = k * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a = min(c.x * c.x, exp2(-9.28 * nv)) * c.x + c.y; vec2 ab = vec2(-1.04, 1.04) * a + c.zw;
        reflectedLight.indirectSpecular += all * (material.specularColorBlended * ab.x + ab.y) * min(1., made.occ * 1.2);
        reflectedLight.indirectDiffuse *= made.occ; reflectedLight.directDiffuse *= mix(.45, 1., smoothstep(0., .55, made.occ)); reflectedLight.directSpecular *= smoothstep(.0, .5, made.occ);
    }
`;

const own = tables();
function patch(shader) {
    Object.assign(shader.uniforms, own);
    const add = (s, mark, text) => s.replace(mark, () => mark + '\n' + text), lit = shader.fragmentShader.includes('#include <lights_physical_fragment>'); let v = shader.vertexShader, f = shader.fragmentShader;
    v = add(v, '#include <common>', VERTEX);
    if (lit) { v = add(v, '#include <beginnormal_vertex>', 'vec3 mP = position, mN = objectNormal; moves(mP, mN);' + PLACE + 'objectNormal = mN;'); v = add(v, '#include <begin_vertex>', 'transformed = mP;'); }
    else v = add(v, '#include <begin_vertex>', 'vec3 mP = position, mN = normal; moves(mP, mN);' + PLACE + 'transformed = mP;');
    f = add(f, '#include <common>', HEAD + (lit ? LOOK : ''));
    if (lit) {
        f = add(f, '#include <color_fragment>', 'holes(); Stuff made = stuffAt(); diffuseColor.rgb = made.c;\n#ifdef BLEND\ndiffuseColor.a *= solid;\n#endif\n#ifdef GHOST\ndiffuseColor.rgb = mix(diffuseColor.rgb, vTint.rgb, .7);\n#endif');
        f = add(f, '#include <roughnessmap_fragment>', 'roughnessFactor = made.r;'); f = add(f, '#include <metalnessmap_fragment>', 'metalnessFactor = made.m;');
        f = add(f, '#include <normal_fragment_maps>', 'if (made.h != 0. || px < .01) normal = bump(normal, made.h);');
        f = add(f, '#include <emissivemap_fragment>', 'totalEmissiveRadiance += made.glow;\n#ifdef GHOST\ntotalEmissiveRadiance += vTint.rgb * (.25 + .15 * sin(uTime * 4.));\n#endif');
        f = add(f, '#include <lights_fragment_end>', MIRROR);
    } else f = add(f, '#include <map_fragment>', 'holes();');
    shader.vertexShader = v; shader.fragmentShader = f;
}
export function createPaint({ renderer = null } = {}) {
    const soft = !!renderer?.getContextAttributes?.()?.antialias;      // edges and holes can blend instead of being sown as dots
    const make = ghost => {
        const m = new THREE.MeshStandardMaterial({ name: ghost ? 'ghost' : 'paint', color: '#ffffff', roughness: 1, metalness: 0, transparent: !!ghost, opacity: ghost ? .55 : 1, depthWrite: !ghost });
        if (ghost) m.defines = { ...m.defines, GHOST: 1 };
        else if (soft) { m.alphaToCoverage = true; m.defines = { ...m.defines, BLEND: 1 }; }
        m.onBeforeCompile = patch; return bendMaterial(m, { place: 'instance', tilt: true });
    };
    const paint = make(false); paint.ghost = make(true); return paint;
}
