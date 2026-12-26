// What cities, trees, roads and rivers are painted with. Walls come from a set of small drawn facades (no files), trees from pictures of grown trees
// taken from four heights of the eye (models/places-trees*.webp, see how they face the eye below), and everything stands in the shared air and light.
import * as THREE from './lib/three.js';
import { picture } from './assets.js';
import { bendMaterial } from './shared.js';

// Uniforms of our own. uSeason: how deep the northern winter is, -1 (July) to 1 (January), and how far into spring (+) or autumn (-).
export const mood = { uSeason: { value: new THREE.Vector2(1, 0) }, uReach: { value: 30 }, uLit: { value: .55 } };

// ---- Facades: 8 by 8 windows a layer. Red: how bright the wall is. Green: glass. Blue: trim (sills, slabs, frames). Alpha: how much light falls out at night.
export const FACE = { curtain: 0, ribbon: 1, grid: 2, sash: 3, plaster: 4, balcony: 5, panel: 6, small: 7, cottage: 8, hall: 9, fins: 10, shop: 11, tiles: 12, gravel: 13, seam: 14, blank: 15 };
function facades() {
    const S = 256, W = 32, n = 16, px = new Uint8Array(S * S * 4 * n); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const each = (l, fn) => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = (l * S * S + y * S + x) * 4, v = fn(x, y, x % W, y % W, x / W | 0, y / W | 0); px[o] = v[0]; px[o + 1] = v[1]; px[o + 2] = v[2]; px[o + 3] = v[3]; } };
    const grid = Array.from({ length: n * 64 }, rnd), of = (l, i, j) => grid[l * 64 + j * 8 + i], grain = new Float32Array(S * S).map(() => rnd() - .5), g = (x, y) => grain[(y & 255) * S + (x & 255)];
    const cloud = (x, y) => { let v = 0; for (const k of [4, 8, 16, 32]) { const a = x / k, b = y / k, i = a | 0, j = b | 0, u = a - i, w = b - j, m = S / k, c = (p, q) => grain[(q % m) * S + (p % m) + k * 7 % 64]; v += ((c(i, j) * (1 - u) + c(i + 1, j) * u) * (1 - w) + (c(i, j + 1) * (1 - u) + c(i + 1, j + 1) * u) * w) * k / 32; } return v; };
    const inside = (a, b, x0, x1, y0, y1) => a >= x0 && a < x1 && b >= y0 && b < y1;
    // y grows upwards: 0 is the floor, 31 the ceiling
    each(FACE.curtain, (x, y, a, b, i, j) => { const bar = a < 2 || (i % 2 === 0 && a < 3), sp = b < 5; return bar ? [118, 40, 150, 0] : sp ? [70 + of(0, i, j) * 10, 190, 0, 0] : [90, 255, 0, 200 + of(0, i, j) * 55]; });
    each(FACE.ribbon, (x, y, a, b, i, j) => { const gl = b >= 11 && b < 27; return gl ? (a < 2 ? [90, 90, 40, 90] : [90, 250, 0, 180 + of(1, i, j) * 70]) : [122 + g(x, y) * 14 + (b === 27 || b === 10 ? -34 : 0), 0, b >= 27 ? 40 : 0, 0]; });
    each(FACE.grid, (x, y, a, b, i, j) => { const gl = inside(a, b, 7, 25, 7, 27), rim = inside(a, b, 5, 27, 5, 29); return gl ? (a === 16 ? [90, 60, 90, 40] : [90, 240, 0, 170 + of(2, i, j) * 80]) : rim ? [86, 0, 0, 0] : [130 + g(x, y) * 16, 0, 0, 0]; });
    each(FACE.sash, (x, y, a, b, i, j) => { const gl = inside(a, b, 10, 22, 7, 25), frame = inside(a, b, 8, 24, 5, 28), brick = (y % 4 === 0 ? -14 : 0) + ((x + (y >> 2 & 1) * 4) % 8 === 0 ? -8 : 0); return gl ? (b === 16 || a === 16 ? [100, 40, 220, 60] : [90, 225, 0, 180 + of(3, i, j) * 70]) : frame ? [128, 0, b < 7 || b > 25 ? 230 : 150, 0] : [126 + brick + cloud(x, y) * 26 + g(x, y) * 14, 0, j % 8 === 7 && b > 28 ? 160 : 0, 0]; });
    each(FACE.plaster, (x, y, a, b, i, j) => { const gl = inside(a, b, 11, 21, 4, 25), shut = inside(a, b, 6, 11, 4, 25) || inside(a, b, 21, 26, 4, 25), rail = inside(a, b, 8, 24, 2, 9) && of(4, i, j) > .55; return rail ? (a % 2 ? [50, 60, 0, 30] : [44, 0, 0, 0]) : gl ? [90, 220, 0, 180 + of(4, i, j) * 60] : shut ? [70 + (b % 3 === 0 ? -20 : 0), 0, 0, 0] : [130 + cloud(x, y) * 34 + g(x, y) * 8, 0, b < 2 ? 90 : 0, 0]; });
    each(FACE.balcony, (x, y, a, b, i, j) => { const slab = b < 3, rail = b >= 3 && b < 11 && i % 4 !== 3, gl = b >= 3 && b < 26 && a > 3 && i % 4 !== 3, win = i % 4 === 3 && inside(a, b, 9, 23, 9, 25); return slab ? [128, 0, 200, 0] : rail ? [150, 60, 60, 50] : gl ? [70, 190, 0, 170 + of(5, i, j) * 80] : win ? [90, 235, 0, 190 + of(5, i, j) * 60] : [122 + g(x, y) * 10 - (b > 25 ? 40 : 0), 0, 0, 0]; });
    each(FACE.panel, (x, y, a, b, i, j) => { const gl = inside(a, b, 8, 24, 10, 25), seam = a === 0 || b === 0, loggia = i % 4 === 1; return seam ? [84, 0, 0, 0] : loggia && b < 12 && b > 1 ? [110 + of(6, i, j) * 40, 0, of(6, j, i) > .6 ? 90 : 0, 0] : gl ? (a === 15 ? [90, 60, 180, 40] : [90, 225, 0, 180 + of(6, i, j) * 70]) : [124 + cloud(x, y) * 40 + of(6, j, i) * 12 + g(x, y) * 8, 0, 0, 0]; });
    each(FACE.small, (x, y, a, b, i, j) => { const have = of(7, i, j) > .22, gl = have && inside(a, b, 11, 21, 10, 23), ac = !gl && of(7, j, i) > .7 && inside(a, b, 22, 28, 7, 12); return gl ? [90, 200, 0, 190] : ac ? [165, 0, 120, 0] : have && inside(a, b, 10, 22, 9, 24) ? [100, 0, 0, 0] : [128 + cloud(x, y) * 60 + g(x, y) * 12 - (b < 2 ? 10 : 0), 0, 0, 0]; });
    each(FACE.cottage, (x, y, a, b, i, j) => { const door = j === 0 && i % 4 === 1, gl = !door && i % 2 === 0 && inside(a, b, 4, 28, 9, 25), rim = !door && i % 2 === 0 && inside(a, b, 2, 30, 7, 27); return door && inside(a, b, 8, 24, 0, 26) ? [60, 0, 0, 0] : gl ? (a === 16 || b === 17 ? [100, 40, 230, 40] : [90, 215, 0, 220]) : rim ? [128, 0, 220, 0] : [128 + (b % 4 === 0 ? -14 : 0) + g(x, y) * 10, 0, 0, 0]; });
    each(FACE.hall, (x, y, a, b, i, j) => { const gate = j < 2 && i % 4 === 2, strip = j % 4 === 3 && b > 8 && b < 24; return gate ? [70 + (y % 6 === 0 ? 20 : 0), 0, 0, 0] : strip ? [110, 150, 0, 130] : [126 + (x % 5 < 2 ? -16 : 4) + cloud(x, y) * 26, 0, 0, 0]; });
    each(FACE.fins, (x, y, a, b, i, j) => { const fin = a % 16 < 4, sp = b < 3; return fin ? [135, 0, 170, 0] : sp ? [70, 120, 0, 0] : [90, 250, 0, 200 + of(10, i, j) * 55]; });
    each(FACE.shop, (x, y, a, b, i, j) => { const gl = a > 2 && b > 3 && b < 22, sign = b >= 23 && b < 29; return gl ? [90, 220, 0, 255] : sign ? [80 + of(11, i, j) * 120, 0, 60, 120 * (of(11, j, i) > .5)] : [105, 0, 60, 0]; });
    each(FACE.tiles, (x, y) => [126 + (y % 8 < 2 ? -34 : 0) + ((x + (y >> 3 & 1) * 3) % 6 === 0 ? -14 : 0) + cloud(x, y) * 60 + g(x, y) * 20, 0, 0, 0]);
    each(FACE.gravel, (x, y) => [126 + cloud(x, y) * 80 + g(x, y) * 24 - ((x % 64 === 0 || y % 64 === 0) ? 14 : 0), 0, 0, 0]);
    each(FACE.seam, (x, y) => [128 + (x % 16 < 2 ? 22 : x % 16 === 2 ? -30 : 0) + cloud(x, y) * 40, 0, 0, 0]);
    each(FACE.blank, (x, y) => [128 + cloud(x, y) * 40 + g(x, y) * 12, 0, 0, 0]);
    const t = new THREE.DataArrayTexture(px, S, S, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// uNight and uNear are declared by bendMaterial already.
const LIGHTS = 'uniform vec3 uSun, uKey, uSky, uGround, uHaze, uSunColor; uniform float uTime, uDay;';
// How the seasons fall on a place: x how wintry it is, 0 to 1, y how far into autumn. `cold` is the mean of the year in degrees.
export const SEASON_GLSL = /* glsl */`
uniform vec2 uSeason;
vec2 seasonAt(vec3 p) { float far = smoothstep(.40, .62, abs(p.y)), s = p.y < 0. ? -1. : 1.; return vec2(clamp(uSeason.x * s, -1., 1.) * far, max(-uSeason.y * s, 0.) * far); }
float snowAt(vec3 p, float cold) { float s = p.y < 0. ? -1. : 1.; float t = cold - uSeason.x * s * (4. + 14. * smoothstep(.3, .9, abs(p.y))); return smoothstep(0., -5., t); }
// Lamps go on before it is quite dark.
float duskAt(vec3 p) { return 1. - smoothstep(-.07, .13, dot(p, uSun)); }`;
const NOISE = 'float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\nfloat noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash1(i), hash1(i + vec2(1, 0)), f.x), mix(hash1(i + vec2(0, 1)), hash1(i + vec2(1, 1)), f.x), f.y); }';
// The sky as a pane of glass or still water throws it back: no picture, just its colours. `r` and `up` in the eye's space.
const MIRROR = 'vec3 skyIn(vec3 r, vec3 up) { float h = dot(r, up); vec3 sky = mix(uHaze * .95, uSky * .9, smoothstep(0., .55, h)); return mix(uGround * .7, sky, smoothstep(-.06, .05, h)); }';

// ---- Buildings. Attributes a copy: iForm (width, height, depth, and a random number on top of how cold it is there, in degrees over -40), iTint (wall colour,
// facade), iRoof (roof colour, how many windows are lit).
export const FLOOR = .016;
let faces = null;
export const freeFaces = () => { faces?.dispose(); };
export function buildingPaint() {
    const m = new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0 });
    m.onBeforeCompile = s => {
        Object.assign(s.uniforms, mood); faces ??= facades(); s.uniforms.uFaces = { value: faces }; const depth = !s.fragmentShader.includes('#include <opaque_fragment>');
        s.vertexShader = s.vertexShader.replace('#include <common>', () => `#include <common>
            attribute vec4 iForm, iTint, iRoof, skin; varying vec2 vBay; varying vec3 vSpot, vUpV, vWallC, vRoofC, vFlatN; varying vec4 vKind; varying vec3 vWhen;\n${SEASON_GLSL}`)
            .replace('#include <beginnormal_vertex>', () => 'vec3 objectNormal = normalize(normal / iForm.xyz);')
            .replace('#include <begin_vertex>', () => `vec3 transformed = position * iForm.xyz; if (position.y == 0. && normal.y < .5) transformed.y -= .07;
                ${depth ? '' : `float wide = length(skin.zw * iForm.xz), bay = iTint.w * 255. > 8.5 && iTint.w * 255. < 9.5 ? .03 : .0175; vBay = vec2(skin.y * max(1., floor(wide / bay + .5)), max(position.y, 0.) * iForm.y / ${FLOOR});
                vSpot = position * iForm.xyz; vFlatN = normal; vUpV = (viewMatrix * vec4(bUp, 0.)).xyz; vWallC = iTint.rgb * iTint.rgb; vRoofC = iRoof.rgb * iRoof.rgb; vKind = vec4(skin.x, floor(iTint.w * 255. + .5), fract(iForm.w), iRoof.w); vWhen = vec3(duskAt(iPlace), snowAt(iPlace, floor(iForm.w) - 40.), 0.);`}`);
        if (depth) return;
        s.fragmentShader = s.fragmentShader.replace('#include <common>', () => `#include <common>
            precision highp sampler2DArray; uniform sampler2DArray uFaces; uniform float uLit; varying vec2 vBay; varying vec3 vSpot, vUpV, vWallC, vRoofC, vFlatN; varying vec4 vKind; varying vec3 vWhen; ${LIGHTS} ${NOISE} ${MIRROR}
            vec3 bGlow = vec3(0.), bMirror = vec3(0.); float bGlass = 0., bRough = .85, bMetal = 0.;
            float litAt(vec2 c, float s, float share) { return step(hash1(c + s * 61.7), share) * (.45 + .9 * hash1(c.yx + s * 17.3)); }`)
            .replace('#include <map_fragment>', () => `
            float kind = floor(vKind.x + .5), layer = vKind.y, seed = vKind.z; vec3 paint = vWallC; float shade = mix(.62, 1., smoothstep(0., .055, vSpot.y));
            if (kind < .5) {
                float ground = step(vBay.y, 1.) * step(layer, 5.5) * step(.35, seed); vec2 bay = vBay + vec2(floor(seed * 64.), floor(seed * 512.));
                vec4 f = texture(uFaces, vec3(bay / 8., ground > .5 ? 11. : layer)); vec2 fw = fwidth(vBay); float fine = max(fw.x, fw.y); vec2 cell = floor(vBay);
                float tone = hash1(cell + seed * 9.) - .5; paint = mix(vWallC * f.r * 1.95, mix(vWallC, vec3(.62, .60, .57), .65), f.b); bGlass = f.g; bRough = mix(.88, .16, bGlass);
                paint = mix(paint, mix(vec3(.030, .042, .052), vWallC * .3, .5) * (1. + tone * 1.1 * smoothstep(1.2, .3, fine)), bGlass);
                float lod = max(log2(max(fine, 1e-4)) + 1., 0.), a = exp2(floor(lod)), share = vKind.w * uLit; vec2 q = floor(vBay / a);
                float near = lod < 1. ? litAt(q, seed, share) : share * (.5 + 3. * hash1(q + seed * 7.) * hash1(q.yx + seed)), next = share * (.5 + 3. * hash1(floor(q * .5) + seed * 7.) * hash1(floor(q * .5).yx + seed));
                float warm = hash1(q + seed * 3.); bGlow = mix(vec3(1., .62, .30), vec3(.86, .92, 1.), step(.72, warm + seed * .25 - .1)) * f.a * mix(near, next, fract(lod)) * vWhen.x * (ground > .5 ? 1.7 : 1.);
            } else if (kind < 1.5) { vec2 at = vSpot.xz * 9. + seed * 7.; float f = texture(uFaces, vec3(at, 13.)).r; paint = vRoofC * f * 2.; bRough = .95; shade = 1.; }
            else if (kind < 2.5) { vec2 at = vec2(abs(vFlatN.x) > abs(vFlatN.z) ? vSpot.z : vSpot.x, vSpot.y * 1.6 + abs(vFlatN.x) + .3) * vec2(9., 9.); float f = texture(uFaces, vec3(at, 12.)).r; paint = vRoofC * f * 2.; bRough = .8; shade = 1.; }
            else if (kind < 3.5) { paint = vWallC * texture(uFaces, vec3(vSpot.xy * 6. + vSpot.z * 6., 15.)).r * 1.95; }
            else if (kind < 4.5) { paint = mix(vec3(.34, .35, .36), vRoofC, .45) * texture(uFaces, vec3(vSpot.xz * 11. + vSpot.y * 7., 14.)).r * 2.; bRough = .5; bMetal = .35; shade = 1.; }
            else if (kind < 5.5) { paint = vec3(.03, .045, .055); bGlass = .9; bRough = .14; bGlow = vec3(1., .82, .6) * .22 * vWhen.x * vKind.w; }
            else if (kind < 6.5) { paint = vec3(.4, .05, .04); bGlow = vec3(1., .10, .05) * (.4 + 2.4 * smoothstep(.55, .75, sin(uTime * 2.2 + seed * 40.))) * vWhen.x; }
            else if (kind < 7.5) { paint = vRoofC * texture(uFaces, vec3(vSpot.xz * 8., 13.)).r * 2.; bGlow = vec3(1., .66, .36) * .045 * vWhen.x * (.3 + 2. * smoothstep(.35, .0, length(fract(vSpot.xz * 4.5) - .5))); }
            else if (kind < 8.5) { paint = vWallC * mix(.8, 1.1, texture(uFaces, vec3(vSpot.zy * 9., 15.)).r); bRough = .55; }
            else if (kind < 9.5) { vec3 c = floor(vSpot * vec3(22., 40., 26.) + .5 * vFlatN + seed * 17.); float h = hash1(c.xy + c.z * 7.3); paint = h < .22 ? vec3(.30, .045, .03) : h < .42 ? vec3(.035, .10, .22) : h < .55 ? vec3(.05, .17, .13) : h < .68 ? vec3(.42, .20, .04) : h < .84 ? vec3(.36, .36, .35) : vec3(.15, .07, .05); paint *= texture(uFaces, vec3((vSpot.xy + vSpot.z) * 20., 14.)).r * 1.9; bRough = .6; shade = 1.; }
            else if (kind < 10.5) { paint = vRoofC; bRough = .38; bMetal = .7; shade = 1.; }
            else if (kind < 11.5) { paint = vec3(.075, .17, .04) * (1. + .22 * sign(sin(vSpot.x * 90.))); shade = 1.; bGlow = paint * 2.5 * vWhen.x; }
            else paint = vec3(.045, .045, .05);
            float lies = smoothstep(.55, .85, vFlatN.y) * step(.5, kind) * vWhen.y; paint = mix(paint, vec3(.74, .78, .84), lies * .88); bRough = mix(bRough, .8, lies); bMetal *= 1. - lies;
            diffuseColor.rgb = paint * shade;`)
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = bRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = bMetal;')
            .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += bGlow * 3.;')
            .replace('#include <opaque_fragment>', () => `if (bGlass > .02) { vec3 v = normalize(vViewPosition), n = normalize(normal + (vec3(hash1(floor(vBay) + seed), hash1(floor(vBay).yx + seed), .5) - .5) * .05 * step(vKind.x, .5)); float fr = .20 + .70 * pow(1. - max(dot(n, v), 0.), 4.); outgoingLight += skyIn(reflect(-v, n), normalize(vUpV)) * fr * bGlass; }\n#include <opaque_fragment>`);
    };
    return bendMaterial(m, { place: 'instance' });
}

// ---- Trees. Each is one flat picture that always faces the eye, chosen by how high the eye stands over it, with the way every leaf faces kept in a second picture, so
// that sun, moon and shade fall on it as on the real thing. half: half the width of its frame, mid: the middle of the frame over the ground, for a tree one tall.
export const TREES = ['spruce', 'pine', 'oak', 'birch', 'poplar', 'palm', 'acacia', 'jungle', 'shrub', 'bare', 'spruces', 'broads', 'pines', 'jungles', 'bares', 'bushes'], T = Object.fromEntries(TREES.map((k, i) => [k, i]));
const FRAME = [[.541, .481], [.654, .519], [.788, .53], [.638, .513], [.544, .491], [.756, .498], [.738, .37], [.775, .514], [.737, .338], [.75, .463], ...Array(6).fill([1.16, .30])];      // from the tenth on: clumps of small trees, 1 from the middle to the edge
export async function treePaint(quality) {
    const opt = quality < 1 ? { resizeWidth: 1024, resizeHeight: 1024, resizeQuality: 'high' } : {}, tex = async (name, colour) => { const t = new THREE.Texture(await picture(name, { imageOrientation: 'none', ...opt })); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 2; t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t; };
    const [map, way] = await Promise.all([tex('models/places-trees.webp', true), tex('models/places-trees-way.webp', false)]);
    const m = new THREE.MeshStandardMaterial({ roughness: .92, metalness: 0, side: THREE.DoubleSide }); if (quality > 1) m.alphaToCoverage = true;
    m.onBeforeCompile = s => {
        const depth = !s.fragmentShader.includes('#include <opaque_fragment>'), blend = quality > 0 && !depth;
        Object.assign(s.uniforms, mood); s.uniforms.uTrees = { value: map }; s.uniforms.uTreeWay = { value: way }; s.uniforms.uFrame = { value: FRAME.map(f => new THREE.Vector2(...f)) };
        s.vertexShader = s.vertexShader.replace('#include <common>', () => `#include <common>
            attribute vec4 iTint, iRoof; uniform float uReach; uniform vec2 uFrame[16]; varying vec4 vFrames; varying vec3 vBlend; varying vec3 vLeaf; varying vec2 vSnow; ${depth ? '' : 'varying vec3 vR, vU, vD; varying float vLow;'}\n${SEASON_GLSL}`)
            .replace('#include <begin_vertex>', () => `
            float rank = iRoof.x, sort = floor(iTint.x * 255. + .5), pick = floor(iTint.y * 3.99); vec2 season = seasonAt(iPlace); float cold = iRoof.y * 60. - 25.;
            bool sheds = sort > 1.5 && sort < 4.5 || sort == 11., clump = sort > 9.5; float own = iRoof.z; if (sheds && season.x > .28 + own * .3) sort = clump ? 14. : 9.; bool bare = sort == 9. || sort == 14.;
            vec2 fr = uFrame[int(sort)]; bool flatEye = projectionMatrix[2][3] == 0.; vec3 eyeV = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), toEye = flatEye ? eyeV : cameraPosition - bBase; float away = length(toEye); toEye /= away;
            // Far off there are fewer trees, and each stands for more: none pops, they shrink away one by one.
            float gone = length(uEye - bBase), keep = clamp(uReach * uReach / (gone * gone), .06, 1.), here = 1. - smoothstep(keep * .8, keep * 1.02 + .002, rank * .985); float tall = here * min(pow(keep, -.42), 2.6);
            vec3 side = cross(bUp, toEye); float sl = length(side); side = sl > .05 ? side / sl : vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vec3 lift = normalize(cross(toEye, side));
            float deg = degrees(asin(clamp(dot(toEye, bUp), -1., 1.))), at = deg < 32. ? (deg - 8.) / 24. : deg < 58. ? 1. + (deg - 32.) / 26. : 2. + (deg - 58.) / 32.; at = clamp(at, 0., 3.);
            vec2 c = position.xy; float f0 = floor(at), f1 = min(f0 + 1., 3.), w = at - f0; w = smoothstep(.25, .75, w); ${blend ? '' : 'f0 = w > .5 ? f1 : f0; f1 = f0; w = 0.;'}
            float mirror = own > .5 ? -1. : 1.; vec2 cell = vec2(c.x * mirror * .5 + .5, .5 - c.y * .5) * vec2(1. / 16.) * .985 + .0075 / 16.;
            vFrames = vec4(cell + vec2(pick * 4. + f0, sort) / 16., cell + vec2(pick * 4. + f1, sort) / 16.); vBlend = vec3(w, mirror, 0.);
            float sway = sin(uTime * 1.3 + own * 40. + dot(iPlace, vec3(900., 700., 800.))) * .012 * c.y; vec3 spot = bUp * fr.y + (side * (c.x + sway) + lift * c.y) * fr.x + toEye * fr.x * (clump ? .95 : .35);
            vec3 transformed = (transpose(bTurn) * spot) * tall;
            float autumn = sheds ? smoothstep(.25, .75, season.y + own * .3 - .15) : 0.; vec3 fall = mix(vec3(1.9, 1.05, .35), vec3(2.6, .72, .28), fract(own * 7.3)); vLeaf = mix(vec3(1.), fall, autumn) * (clump ? .84 + .32 * iTint.z : .74 + .52 * iTint.z) * mix(vec3(1.), vec3(1.75, 1.38, .72), iTint.w);
            vLeaf *= sort == 3. || sort == 4. ? vec3(1., .92, .8) : sort == 7. || sort == 13. ? mix(vec3(1.05, 1.12, .82), vec3(1.45, 1.12, .66), own) : sort == 8. || sort == 15. ? mix(vec3(.66, .88, .50), vec3(1.2, 1.1, .8), min(iTint.w * 2.2, 1.)) : sort == 0. || sort == 10. ? vec3(1.3, 1., .84) : vec3(1.22, 1.08, .86);
            vSnow = vec2(snowAt(iPlace, cold), bare ? .4 : 1.); if (bare) vLeaf = vec3(.50, .51, .49) * (.84 + .34 * iTint.z);
            ${depth ? '' : 'vLow = dot(iPlace, uSun); vR = (viewMatrix * vec4(side * mirror, 0.)).xyz; vU = (viewMatrix * vec4(lift, 0.)).xyz; vD = (viewMatrix * vec4(toEye, 0.)).xyz;'}`)
            .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#if defined( USE_SHADOWMAP ) || defined ( USE_ENVMAP ) || defined ( DISTANCE )\nworldPosition.xyz += uKey * iSize * tall * .8;\n#endif');
        const take = `vec4 leaf = texture2D(uTrees, vFrames.xy); ${blend ? 'if (vBlend.x > .003) leaf = mix(leaf, texture2D(uTrees, vFrames.zw), vBlend.x);' : ''}`;
        s.fragmentShader = s.fragmentShader.replace('#include <common>', () => `#include <common>
            uniform sampler2D uTrees, uTreeWay; varying vec4 vFrames; varying vec3 vBlend, vLeaf; varying vec2 vSnow; ${depth ? '' : `varying vec3 vR, vU, vD; varying float vLow; ${LIGHTS}`}`);
        if (depth) s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', () => `${take} if (leaf.a < .4) discard;`);
        else s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', () => `${take}
            float sharp = max(fwidth(leaf.a), .08); leaf.a = clamp((leaf.a - .38) / sharp + .5, 0., 1.); ${quality > 1 ? 'if (leaf.a < .02) discard;' : 'if (leaf.a < .5) discard;'} diffuseColor.a = leaf.a;
            vec3 way = texture2D(uTreeWay, vFrames.xy).xyz; ${blend ? 'if (vBlend.x > .003) way = mix(way, texture2D(uTreeWay, vFrames.zw).xyz, vBlend.x);' : ''} float open = way.z; vec2 xy = way.xy * 2. - 1.; vec3 up = normalize(vU * .7 + vD * .3);
            vec3 leafN = normalize(vR * xy.x + vU * xy.y + vD * sqrt(max(1. - dot(xy, xy), .04))); diffuseColor.rgb = leaf.rgb * vLeaf * mix(${quality > 0 ? '.30, 1.2' : '.18, .9'}, smoothstep(.15, .95, open));
            float white = vSnow.x * smoothstep(.33, .92, dot(leafN, vU) * .75 + open * .5) * vSnow.y; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.70, .75, .82), white * .9);`)
            .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nfloat low = 1. - smoothstep(.10, .55, vLow); reflectedLight.indirectDiffuse *= 1.5 + 1.1 * low; reflectedLight.indirectDiffuse += diffuseColor.rgb * uSunColor * .05 * smoothstep(-.12, .12, vLow) * (.4 + low);')
            .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec3 keyV = (viewMatrix * vec4(uKey, 0.)).xyz; normal = normalize(leafN + vU * .22 + keyV * .22);');
    };
    bendMaterial(m, { place: 'instance' }); if (!m.userData.shadow.side) m.userData.shadow.side = THREE.DoubleSide; m.userData.free = () => { map.dispose(); way.dispose(); }; return m;
}

// ---- The ground of a city: a picture of its streets, yards and roofs laid over the land, and a second one that says where light falls at night.
export function groundPaint(map, light, cold) {
    const lamps = { value: light }, chill = { value: cold };
    const m = new THREE.MeshStandardMaterial({ map, roughness: .93, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
    m.onBeforeCompile = s => {
        Object.assign(s.uniforms, mood); s.uniforms.uLamps = lamps; s.uniforms.uCold = chill;
        s.vertexShader = s.vertexShader.replace('#include <common>', () => `#include <common>\nvarying vec3 vWhen; varying vec2 vTile; attribute vec2 local; uniform float uCold;\n${SEASON_GLSL}`)
            .replace('#include <begin_vertex>', () => '#include <begin_vertex>\nvTile = local; vWhen = vec3(duskAt(bPlace), snowAt(bPlace, uCold), 0.);');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', () => `#include <common>\nuniform sampler2D uLamps; varying vec3 vWhen; varying vec2 vTile; ${LIGHTS} ${NOISE}`)
            .replace('#include <map_fragment>', () => `#include <map_fragment>
            vec2 lampAt = texture2D(uLamps, vMapUv).rg; float grit = noise2(vTile * 90.) * .5 + noise2(vTile * 37.) * .5; diffuseColor.rgb *= .82 + .36 * grit; diffuseColor.a = smoothstep(.02, .8, lampAt.y + (grit - .5) * .5 * lampAt.y * (1. - lampAt.y) * 4.); { float afar = smoothstep(.015, .11, fwidth(vTile.x)); diffuseColor.rgb *= mix(vec3(1.), vec3(.66, .72, .60), afar); diffuseColor.a *= mix(1., smoothstep(.1, 1., lampAt.y) * .85, afar); }
            float dark = 1. - smoothstep(.02, .16, dot(diffuseColor.rgb, vec3(.33))); float white = vWhen.y * smoothstep(.15, .6, grit + .35) * (1. - dark * .75); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.70, .74, .80), white * .85);`)
            .replace('#include <emissivemap_fragment>', 'float lamps = lampAt.x; totalEmissiveRadiance += (mix(vec3(dot(diffuseColor.rgb, vec3(.33))), diffuseColor.rgb, .45) * 2.8 + .035) * mix(vec3(1., .50, .17), vec3(1., .74, .46), lamps) * pow(lamps, 1.5) * vWhen.x * (3. + 4. * smoothstep(.02, .12, fwidth(vTile.x)));');
    };
    m.userData.setLight = t => { lamps.value = t; }; return bendMaterial(m, { place: 'vertex' });
}

// ---- Roads: a ribbon with lanes, and the traffic on it. uv.x runs across (-1 to 1), uv.y along in tiles; `road` is half its width and how busy it is.
export function roadPaint() {
    const m = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -24 });
    m.onBeforeCompile = s => {
        Object.assign(s.uniforms, mood);
        s.vertexShader = s.vertexShader.replace('#include <common>', () => `#include <common>\nattribute vec2 run, road; attribute float cold; varying vec2 vRun, vRoad; varying vec2 vWhen;\n${SEASON_GLSL}`)
            .replace('#include <begin_vertex>', () => '#include <begin_vertex>\nvRun = run; vRoad = road; vWhen = vec2(duskAt(bPlace), snowAt(bPlace, cold));');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', () => `#include <common>\nvarying vec2 vRun, vRoad; varying vec2 vWhen; ${LIGHTS} ${NOISE} vec3 rGlow = vec3(0.);
            float box(float x, float a, float w, float s) { return clamp((w - abs(x - a)) / max(s, 1e-5) + .5, 0., 1.); }`)
            .replace('#include <map_fragment>', () => `
            float wide = vRoad.x, x = vRun.x * wide, px = max(fwidth(x), 1e-5), py = max(fwidth(vRun.y), 1e-5), big = step(.03, wide), half_ = wide * .78, edge = clamp((wide - abs(x)) / (px + wide * .16) , 0., 1.);
            float grit = noise2(vec2(x * 70., vRun.y * 9.)) * .6 + noise2(vec2(x, vRun.y) * 160.) * .4; vec3 tar = vec3(.105, .105, .11) * (.75 + .5 * grit); float town = step(1.5, vRoad.y), traffic = vRoad.y - 2. * town; vec3 verge = mix(vec3(.20, .18, .13), vec3(.30, .29, .26), town) * (.8 + .4 * grit);
            float on = clamp((half_ - abs(x)) / px + .5, 0., 1.); vec3 c = mix(verge, tar, on);
            float line = max(box(abs(x), half_ * .93, half_ * .022, px), big * box(abs(x), half_ * .07, half_ * .022, px)), dash = box(abs(x), big > .5 ? half_ * .5 : 0., half_ * .025, px) * step(.5, fract(vRun.y * 18.)); c = mix(c, vec3(.62), max(line, dash * smoothstep(.03, .008, py)) * .8);
            if (big > .5) c = mix(c, vec3(.10, .14, .05), box(x, 0., half_ * .05, px));
            c = mix(c, vec3(.66, .7, .76), vWhen.y * .75 * mix(1., .18, on)); float fade = edge * mix(1., .8, 0.);
            // Cars: each keeps its lane and its pace. Daylight shows the roof, night the lamps.
            float dir = x > 0. ? -1. : 1., lanes = big > .5 ? 2. : 1., lane = floor(abs(x) / half_ * lanes), mid = (lane + .5) / lanes * half_, pace = (.10 + .05 * lane) , run = vRun.y * dir - uTime * pace, gap = .16, cell = floor(run / gap), h = hash1(vec2(cell, lane * 7. + dir + 3.)), at = (fract(run / gap) - .5) * gap + (h - .5) * .08;
            float car = step(h, traffic) * on, len = h < traffic * .22 ? .024 : .0125, wd = len > .02 ? .0062 : .0052, body = box(at, 0., len, py) * box(abs(x), mid, wd, px) * car; float tint = hash1(vec2(h * 91., 3.)); vec3 coat = tint < .3 ? vec3(.62) : tint < .5 ? vec3(.03) : tint < .65 ? vec3(.22) : tint < .8 ? vec3(.28, .03, .02) : vec3(.04, .08, .2);
            float glass = box(at, len * .25, len * .16, py) + box(at, -len * .55, len * .12, py); c = mix(c, mix(coat, vec3(.02), clamp(glass, 0., 1.) * step(len, .02)), body);
            float soft = max(py * 1.2, .006), wx = max(px, .005); float front = exp(-pow((at - len) / soft, 2.)) * exp(-pow((abs(x) - mid) / wx, 2.)), back = exp(-pow((at + len) / soft, 2.)) * exp(-pow((abs(x) - mid) / wx, 2.)), beam = exp(-pow((at - len - .02) / .022, 2.)) * exp(-pow((abs(x) - mid) / .008, 2.));
            // Seen from far off a lamp fills a dot of the screen only in part.
            float part = pow(.006 / soft * .005 / wx, .62); rGlow = (vec3(1., .90, .72) * (front * 1.6 * part + beam * .22) + vec3(1., .07, .03) * back * .9 * part) * car * vWhen.x + c * vec3(1., .66, .34) * vWhen.x * (traffic * .5 + town * 1.4) * on;
            diffuseColor.rgb = c; diffuseColor.a = fade;`)
            .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += rGlow;');
    };
    return bendMaterial(m, { place: 'vertex' });
}

// ---- Rivers: `run` as for roads, `road.x` is half the width.
export function riverPaint() {
    const m = new THREE.MeshStandardMaterial({ roughness: .22, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -16 });
    m.onBeforeCompile = s => {
        Object.assign(s.uniforms, mood);
        s.vertexShader = s.vertexShader.replace('#include <common>', () => `#include <common>\nattribute vec2 run, road; attribute float cold; varying vec2 vRun, vRoad; varying vec3 vUpV; varying vec2 vWhen;\n${SEASON_GLSL}`)
            .replace('#include <begin_vertex>', () => '#include <begin_vertex>\nvRun = run; vRoad = road; vUpV = (viewMatrix * vec4(bUp, 0.)).xyz; vWhen = vec2(duskAt(bPlace), snowAt(bPlace, cold + 3.));');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', () => `#include <common>\nvarying vec2 vRun, vRoad; varying vec3 vUpV; varying vec2 vWhen; ${LIGHTS} ${NOISE} ${MIRROR} float wet = 1.; vec2 ripple = vec2(0.);`)
            .replace('#include <map_fragment>', () => `
            float x = vRun.x * vRoad.x, wob = (noise2(vec2(vRun.y * 5., vRun.x * .8 + 3.)) - .5) * .5 + (noise2(vec2(vRun.y * 17., vRun.x + 9.)) - .5) * .22, e = 1. - abs(vRun.x) + wob * .32; float px = fwidth(vRun.x);
            wet = smoothstep(.20 - px, .24 + px, e); float bank = smoothstep(.02, .12 + px, e), deep = smoothstep(.2, .75, e); vec2 q = vec2(x * 60., vRun.y * 60. - uTime * .5); float near = smoothstep(.05, .012, fwidth(vRun.y));
            ripple = (vec2(noise2(q), noise2(q + 31.)) + vec2(noise2(q * 2.3 + 5.), noise2(q * 2.3 + 77.)) * .5 - .75) * near; vec3 water = mix(vec3(.085, .10, .07), vec3(.022, .048, .05), deep);
            vec3 shore = mix(vec3(.21, .18, .12), vec3(.09, .12, .045), noise2(vRun * vec2(3., 30.))); diffuseColor.rgb = mix(shore, water, wet); float ice = vWhen.y * smoothstep(.25, .6, noise2(vRun * vec2(1.5, 9.)) * .6 + vWhen.y * .5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .68, .74), ice * .9); wet *= 1. - ice; diffuseColor.a = bank * mix(.75, 1., wet);`)
            .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + vec3(ripple * .10 * wet, 0.));').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.92, .2, wet);')
            .replace('#include <opaque_fragment>', () => '{ vec3 v = normalize(vViewPosition); float fr = .03 + .9 * pow(1. - max(dot(normal, v), 0.), 5.); outgoingLight += skyIn(reflect(-v, normal), normalize(vUpV)) * fr * wet; }\n#include <opaque_fragment>');
    };
    return bendMaterial(m, { place: 'vertex' });
}
