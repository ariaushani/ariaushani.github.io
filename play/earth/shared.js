// What everything that is drawn has in common: where the sun stands, how thick the air is, how the planet is unrolled (see createBend in globe.js).
//
// bendMaterial() makes a three material put its geometry on the planet and stand in the same air and light as the ground:
//   place 'vertex': the attribute `position` holds the place of each vertex (a unit vector) and `alt` its height in tiles over the sea.
//   place 'instance': a model in tiles, +z forward and +y up, with one of `iPlace` (vec3), `iWay` (vec3, forward), `iAlt` and `iSize` (floats) for each copy.
// The sky keeps the uniforms up to date (sky.js); only `uFocus` and `uCurve` come from the view.
import * as THREE from './lib/three.js';
import { BEND_GLSL } from './globe.js';

const v3 = (x, y, z) => ({ value: new THREE.Vector3(x, y, z) }), rgb = (r, g, b) => ({ value: new THREE.Color(r, g, b) });
export const clear = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); clear.needsUpdate = true;

export const shared = {
    uFocus: v3(1, 0, 0), uCurve: { value: 1 },
    uSun: v3(1, 0, 0), uKey: v3(1, 0, 0),                          // to the sun; to the light that throws the shadows (the sun, or the moon at night by the ground)
    uSunColor: rgb(3.2, 3.1, 2.9), uSky: rgb(.5, .62, .85), uGround: rgb(.22, .2, .17),
    uHaze: rgb(.55, .7, .9), uHazeAt: { value: .15 },
    uTime: { value: 0 }, uDay: { value: 180 }, uEye: v3(0, 0, 600), uNear: { value: 0 },
    uNight: { value: 0 }, uMoon: { value: new THREE.Vector4(0, 1, 0, 0) },   // how dark it is at the focus, 0 to 1; to the moon, and how brightly it shines (0 from space)
    uShadowSpan: { value: 40 },                                    // how far from the focus shadows are cast, in tiles
    uClouds: { value: clear }, uCloudAt: { value: new THREE.Vector4(0, 0, 0, 0) }   // how far the clouds have drifted (turns), how much shade they throw, how much of them is held back, how soft the edge of their shade is
};
// For a ShaderMaterial: its own uniforms and the shared ones (the very same objects, so they follow).
export const withShared = uniforms => ({ ...shared, ...uniforms });

// The air. Its colour and thickness are worked out from the length of air a look goes through, so the ground from orbit, a tank at your feet and the edge
// of the planet all agree. AIR is how thick it is in tiles: a little more than life, or it would be a hair's breadth from space.
// By moonlight the eye sees little colour, and what it sees is blue. Only near the ground: from space night is simply dark.
const NIGHT = `vec3 nightEye(vec3 c) { float l = dot(c, vec3(.25, .6, .15)); return mix(c, l * vec3(.62, .86, 1.45), .72 * uNight * min(uNear * 2., 1.) * (1. - smoothstep(.25, 1.2, l))); }
`;
export const AIR_GLSL = /* glsl */`
uniform vec3 uSun, uKey, uSunColor, uSky, uGround, uHaze, uEye; uniform float uHazeAt, uTime, uDay, uNear, uNight; uniform vec4 uCloudAt, uMoon; uniform sampler2D uClouds;
#define SUN (3.6 * mix(1., 1.75, uNear))
const float AIR = 1.5;
const vec3 SCATTER = vec3(.052, .118, .262);
// How bright the day is at a place: 1 in full sun, 0 at night, through a long dusk.
float dayAt(vec3 p) { return smoothstep(-.12, .16, dot(p, uSun)); }
float nightAt(vec3 p) { return 1. - smoothstep(-.16, .04, dot(p, uSun)); }
// The colour of sunlight that has come down through the air to a place.
vec3 sunAt(vec3 p) { float h = max(dot(p, uSun), 0.); return exp(-SCATTER * vec3(.9, 1., 1.05) * min(1. / (h + .06), 14.) * .55) * smoothstep(-.02, .1, dot(p, uSun)); }
// Air between here and space, for a look with this slope: 1 straight up, many times that along the ground.
float airMass(float c) { return 2. / (c + sqrt(c * c + 8. * AIR * uCurve / (3.14159 * PLANET))); }
// Light the air throws at the eye over a place, for a look coming from \`to\` (from the place to the eye).
vec3 airLight(vec3 p, vec3 to) {
    float h = dot(p, uSun), day = smoothstep(-.2, .22, h), low = 1. - smoothstep(-.02, .34, h), c = -dot(to, uSun);
    vec3 far = mix(vec3(.36, .56, .92), vec3(.80, .50, .34), low * .75) * day * (.62 + .38 * c * c + .25 * low * pow(max(c, 0.), 6.));
    return mix(far * 1.1, uHaze, uNear);
}
// What reaches the eye of a colour at \`at\` (drawn), over the place p with the upright \`up\`: x' = x * thin + glow.
void airTo(vec3 at, vec3 p, vec3 up, out vec3 thin, out vec3 glow) {
    vec3 to = uEye - at; float l = length(to); to /= max(l, 1e-4);
    float alt = max(dot(at + uFocus * (PLANET / uCurve), up) - PLANET / uCurve, 0.), q = AIR * airMass(abs(dot(to, up)));
    float len = l * q / sqrt(l * l + q * q) * exp(-alt / AIR) * uHazeAt;
    thin = exp(-SCATTER * len - .012 * len); glow = airLight(p, to) * (1. - thin);
}
${NIGHT}// Where a place lies on a picture of the world (north at 0), and how much sun the clouds let through.
vec2 mapAt(vec3 p) { return vec2(atan(-p.z, p.x) * .15915494 + .5, .5 - asin(clamp(p.y, -1., 1.)) * .31830989); }
float cloudShade(vec3 p) {
    if (uCloudAt.y <= 0.) return 1.;
    vec3 q = normalize(p + (uKey - p * dot(uKey, p)) * (.0075 / max(dot(uKey, p), .25)));
    vec2 m = mapAt(q); m.x += uCloudAt.x;
    return 1. - uCloudAt.y * smoothstep(.15, 1., textureLod(uClouds, m, uCloudAt.w).r - uCloudAt.z * .5);
}
`;
export const SHARED_GLSL = BEND_GLSL + AIR_GLSL;

const HEAD = { vertex: 'attribute float alt;', instance: 'attribute vec3 iPlace, iWay; attribute float iAlt, iSize;' };
// Turn a vector in the planet's axes at a place into the drawn one. For a way along the ground bendWay() alone will do; this one takes any.
const TURN = 'vec3 bendAny(vec3 p, vec3 v, vec3 up) { float h = dot(v, p); return up * h + bendWay(p, v - p * h, up); }';
const FRAME = {
    vertex: () => `vec3 bPlace = normalize(position), bUp, bBase = bendAt(bPlace, alt, bUp);`,
    instance: tilt => `vec3 bPlace = iPlace, bUp, bBase = bendAt(iPlace, iAlt, bUp); vec3 bZ = normalize(bendAny(iPlace, iWay, bUp)), bX = normalize(cross(${tilt ? 'bendAny(iPlace, iUp, bUp)' : 'bUp'}, bZ)); mat3 bTurn = mat3(bX, cross(bZ, bX), bZ);`
};
function patch(material, place, tilt, solid) {
    const before = material.onBeforeCompile, key = material.customProgramCacheKey?.bind(material), own = Object.prototype.hasOwnProperty.call(material, 'onBeforeCompile') ? before : null;
    material.onBeforeCompile = (shader, renderer) => {
        if (own) own.call(material, shader, renderer);
        Object.assign(shader.uniforms, shared);
        let v = shader.vertexShader, f = shader.fragmentShader; const air = solid && f.includes('#include <opaque_fragment>');
        const put = (s, mark, add, first) => s.includes(mark) ? s.replace(mark, () => first ? add + '\n' + mark : mark + '\n' + add) : s;
        v = put(v, '#include <common>', SHARED_GLSL + TURN + HEAD[place] + (tilt ? 'attribute vec3 iUp;' : '') + (air ? 'varying vec3 vThin, vGlow, vLit;' : ''));
        v = v.replace('void main() {', () => 'void main() {\n' + FRAME[place](tilt));
        // Models are turned after anything another patch did to `objectNormal` and `transformed`.
        if (place === 'instance') {
            v = put(v, '#include <defaultnormal_vertex>', 'objectNormal = bTurn * objectNormal;\n#ifdef USE_TANGENT\nobjectTangent = bTurn * objectTangent;\n#endif', true);
            v = put(v, '#include <project_vertex>', 'transformed = bBase + bTurn * transformed * iSize;', true);
        } else {
            v = put(v, '#include <defaultnormal_vertex>', 'objectNormal = bendAny(bPlace, objectNormal, bUp);', true);
            v = put(v, '#include <project_vertex>', 'transformed = bBase;', true);
        }
        if (air) {
            v = put(v, '#include <project_vertex>', `{ vec3 thin, glow; airTo(transformed, bPlace, bUp, thin, glow); vThin = thin; vGlow = glow;
                vLit = vec3(mix(dayAt(bPlace), 1., uNear) * mix(1., cloudShade(bPlace), .8)); }`);
            f = put(f, '#include <common>', 'varying vec3 vThin, vGlow, vLit; uniform float uNight, uNear;\n' + NIGHT);
            // What shines by itself (lamps, windows, fire) keeps its colour at night.
            const glows = f.includes('totalEmissiveRadiance'), basic = material.isMeshBasicMaterial;
            f = put(f, '#include <opaque_fragment>', (basic ? 'outgoingLight' : glows ? 'outgoingLight = nightEye((outgoingLight - totalEmissiveRadiance) * vLit) + totalEmissiveRadiance; outgoingLight' : 'outgoingLight = nightEye(outgoingLight * vLit); outgoingLight') + ' = outgoingLight * vThin + vGlow;', true);
        }
        shader.vertexShader = v; shader.fragmentShader = f;
    };
    material.customProgramCacheKey = () => `bend ${place} ${tilt ? 1 : 0} ${solid ? 1 : 0} ` + (key ? key() : '');
    return material;
}
// Makes `material` land on the planet. Options: `place`; `tilt: true` for models that lean (an extra attribute `iUp`, vec3, the way their roof points; without it
// they stand upright and `iWay` alone may still point up or down a slope); `air: false` for things that shine through haze.
// The material for its shadow, patched the same way, is in `material.userData.shadow`: put it in mesh.customDepthMaterial, or let onPlanet() do it.
// Another patch: set material.onBeforeCompile BEFORE this call. It runs first and may add lines after <begin_vertex> and <beginnormal_vertex>, which change
// `transformed` and `objectNormal` in the model's own space; it is used for the shadow as well (option `shape`: a patch just for both, run after the material's own).
export function bendMaterial(material, { place = 'instance', tilt = false, air = true, shape = null } = {}) {
    const mine = Object.prototype.hasOwnProperty.call(material, 'onBeforeCompile') ? material.onBeforeCompile : null;
    const both = mine || shape ? function (s, r) { mine?.call(this, s, r); shape?.(s, r); } : null;
    const depth = new THREE.MeshDepthMaterial({ side: material.side });
    if (material.alphaTest > 0) { depth.alphaTest = material.alphaTest; depth.map = material.map || null; depth.alphaMap = material.alphaMap || null; }
    if (both) { material.onBeforeCompile = both; depth.onBeforeCompile = both; const key = String(mine || '') + String(shape || ''); let h = 0; for (let i = 0; i < key.length; i++) h = h * 31 + key.charCodeAt(i) | 0; material.customProgramCacheKey = depth.customProgramCacheKey = () => material.type + h; }
    patch(material, place, tilt, air); patch(depth, place, tilt, false);
    material.userData.shadow = depth; return material;
}
// Sets a mesh up for a bent material: three can't know where it is drawn, so it must not sort it out itself.
export function onPlanet(mesh, { cast = true, receive = true } = {}) {
    mesh.frustumCulled = false; mesh.castShadow = cast; mesh.receiveShadow = receive;
    const m = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material; if (m.userData.shadow) mesh.customDepthMaterial = m.userData.shadow;
    return mesh;
}
