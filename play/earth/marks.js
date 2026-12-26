// What is drawn over the world so that it can be read: a symbol for every force from afar, rings on the ground round what is chosen, health, routes, ranges, targets,
// cities under attack, missiles on their way, and the answer to a click.
//
//   const marks = createMarks({ world, state, shared, terrain, army, quality });
//   marks.update(view) before each picture (after army.update)      marks.mark(place, kind) shows that an order was heard
//   It gives army two things more: army.sign(x, y) → the unit whose symbol is there, or 0     army.mates(id) → the ids of all who share its symbol
//
// Three draw calls: `signs` (always as big on the screen, never hidden), `rings` (follow the ground) and `lines` (follow the ground or an arc in the air).
import * as THREE from './lib/three.js';
import { BUILDINGS, CITY, MISSILES, NUKE, TICK, UNITS } from './data.js';
import { R } from './globe.js';
import { SHARED_GLSL, withShared } from './shared.js';
import { archOf } from './fx.js';
import { hostile } from './sim-world.js';

const { abs, acos, atan2, ceil, cos, exp, floor, hypot, max, min, sin, PI } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const WHITE = [.95, .95, .92], FOE = [.86, .27, .20], AMBER = [.90, .66, .28], GOOD = [.52, .74, .46], COOL = [.62, .76, .88];
const LINES = [...Object.keys(UNITS), 'landing'], KIND = LINES.map(l => l === 'landing' ? 2 : ['land', 'air', 'sea'].indexOf(UNITS[l].kind)), WORTH = LINES.map(l => l === 'landing' ? 1 : UNITS[l].cost.money);

// ---- The symbols: filled shapes in a box of 64 by 40 round (0, 0). Ground forces and ships from the side, jets from above.
const wheel = (r, y, ...xs) => xs.map(x => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`).join(''), TRACKS = 'M-19 8h38a5.5 5.5 0 0 1 0 11h-38a5.5 5.5 0 0 1 0-11z', TRUCK = 'M-28 7h33V-3h13l9 7v7h-55z' + wheel(4.6, 13.5, -19, -8, 17);
const SHAPES = {
    infantry: 'M-10.5-6.5a10.5 9.5 0 0 1 21 0h2.5v3.4h-26v-3.4zM-7.5-1.2h15v2.4a7.5 7 0 0 1-15 0zM-19 19.5c0-8 5-11 11-12.2l8 4.2 8-4.2c6 1.200 11 4.200 11 12.200z',
    special: 'M-10.5-7.500a10.500 9.500 0 0 1 21 0v1h-21zM-12.500-4.700h25v6h-10l-2.500-2.200-2.500 2.200h-10zM-7 3.200h14a7.500 6 0 0 1-14 0zM-19 19.500c0-7 5-10 10-11l9 4 9-4c5 1 10 4 10 11z',
    mech: 'M-28 1l5-7h36l15 9v5h-56zM-9-15h15l4 7.500h-22zM5-13.500h19v2.600h-19z' + wheel(4.700, 13, -20, -7.500, 5, 17.500),
    tank: TRACKS + 'M-25 6l4-7h40l6 7zM-14-13h20l8 10.500h-32zM9-9.500h23v3.300h-21z', artillery: TRACKS + 'M-24 6v-16h22l9 7 1 9zM-6-5l34-14.500 1.600 3.600-33 15z', rockets: TRUCK + 'M-29 1l5-16 26 8.500-4.500 9.500z', sam: TRUCK + 'M-24 3L-9-19.500l5 3.300L-17 5zM-13 4L1-16.500l5 3.300L-6 5z',
    heli: 'M-24-15.500h46v2.600h-46zM-3-13h4v5h-4zM-22 0c0-6 7-9 13-9H5l6 5.500h17l2-5h3v11.500l-22 .7C9 9 5 11 0 11h-9c-8 0-13-5-13-11zM-15 15.500h24v2.600h-24zM-9 11h2.600v5h-2.600zM2 11h2.600v5H2z',
    fighter: 'M0-20c2 3 3 7 3.200 11l2 6L21 9v4L6 9.500 5 14l5 4v2.500L0 18l-10 2.500V18l5-4-1-4.500L-21 13V9L-5.200-3l2-6C-3-13-2-17 0-20z', strike: 'M0-20c2.500 3 3.500 6 3.700 10L22 4v5H16v5h-3V9.500L5 9v4l6 4.500v2.500L0 18l-11 2v-2.500L-5 13V9l-8 .5V14h-3V9h-6V4L-3.700-10C-3.500-14-2.500-17 0-20z',
    bomber: 'M0-13L31 9l-7 4-8-5-7 6-9-6-9 6-7-6-8 5-7-4z', uav: 'M0-19c2.400 0 3.200 3 3.200 7v5L31-4.500v3.700L3 0 2 11l8 6v2.500L0 17.500l-10 2V17l8-6L-3 0l-28-.8v-3.700L-3.200-7v-5c0-4 .800-7 3.200-7z',
    corvette: 'M-27 6h55l-7 11h-42zM-13-3h22l3 7h-25zM-6-11h9l3 6h-12zM-3-19h2.600v8H-3zM15 0h11v2.600H15z', destroyer: 'M-31 5h63l-8 12h-49zM-22-3H16l3 6h-41zM-13-10H3l4 5h-20zM-6-20h3v10h-3zM-11-16.500h13v2.400h-13zM19-1h11v2.800H19z', submarine: 'M-31 4c4-6 8-7 14-7H15c8 0 13 3 16 7-3 5-8 8-16 8h-32c-6 0-10-3-14-8zM-6-13H6l3 9H-9zM-1-19h3v7h-3zM-31-6h3.600v20h-3.600z',
    carrier: 'M-32 0h64l-4 5-6 11h-44l-8-9zM5-11h12l2 9H5zM9-19h2.800v8H9zM-25-3l7-4.500h11l3 4.500z', landing: 'M-31 5h50V-6l5-1 6 12-6 12h-46zM-25-9h17V3h-17zM-20-16h4v7h-4z'
};
const CELL = 128, ACROSS = 8, DOWN = 6, PILLS = LINES.length, PLATES = [
    c => c.roundRect(-52, -39, 104, 78, 17),                                                          // on land: a plate
    c => { c.moveTo(-50, 37); c.lineTo(-50, -2); c.bezierCurveTo(-50, -33, -26, -46, 0, -46); c.bezierCurveTo(26, -46, 50, -33, 50, -2); c.lineTo(50, 37); c.quadraticCurveTo(50, 42, 44, 42); c.lineTo(-44, 42); c.quadraticCurveTo(-50, 42, -50, 37); c.closePath(); },   // in the air: a dome
    c => { c.moveTo(-54, -33); c.quadraticCurveTo(-54, -38, -48, -38); c.lineTo(48, -38); c.quadraticCurveTo(54, -38, 54, -33); c.bezierCurveTo(54, 14, 30, 43, 0, 43); c.bezierCurveTo(-30, 43, -54, 14, -54, -33); c.closePath(); }      // at sea: a hull
];
// The atlas keeps masks, not colours: red the plate, green the shape on it, blue the plate a little wider (its rim), and how soft a shadow falls round it.
function drawAtlas() {
    const page = Object.assign(document.createElement('canvas'), { width: CELL * ACROSS, height: CELL * DOWN }), c = page.getContext('2d', { willReadFrequently: true }), w = page.width, h = page.height, out = new Uint8Array(w * h * 4);
    const pass = (at, paint) => { c.fillStyle = '#000'; c.setTransform(1, 0, 0, 1, 0, 0); c.filter = 'none'; c.fillRect(0, 0, w, h); c.fillStyle = c.strokeStyle = '#fff'; c.lineJoin = 'round'; for (let i = 0; i < PILLS + 25; i++) { c.setTransform(1, 0, 0, 1, (i % ACROSS + .5) * CELL, (floor(i / ACROSS) + .5) * CELL); paint(i); } const px = c.getImageData(0, 0, w, h).data; for (let i = 0; i < px.length; i += 4) out[i + at] = px[i]; };
    const plate = i => { c.beginPath(); if (i < PILLS) PLATES[KIND[i]](c); else { const wide = i - PILLS + 2 > 9 ? 40 : 30; c.roundRect(-wide, -30, wide * 2, 60, 24); } };
    pass(0, i => { plate(i); c.fill(); });
    pass(1, i => { if (i < PILLS) { const k = KIND[i], s = k === 1 ? 1.42 : 1.36; c.translate(0, k === 1 ? 4 : k === 2 ? -4 : 0); c.scale(s, s); c.fill(new Path2D(SHAPES[LINES[i]])); } else { const n = i - PILLS + 2; c.font = '700 50px "Inter", "Segoe UI", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n > 25 ? '25+' : String(n), 0, 3, 74); } });
    pass(2, i => { plate(i); c.lineWidth = 13; c.stroke(); c.fill(); });
    pass(3, i => { for (let j = 0; j < 6; j++) { c.globalAlpha = .16; plate(i); c.lineWidth = 8 + j * 4; c.stroke(); } c.globalAlpha = 1; plate(i); c.fill(); });
    const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 2; t.needsUpdate = true; return t;
}

function copies(base, most, names) {
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); const at = {};
    for (const [name, size] of Object.entries(names)) { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); at[name] = a; } g.instanceCount = 0; return { g, at };
}
const flat = (pos, index) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(index); return g; };
function layer(base, most, names, uniforms, vertexShader, fragmentShader, order, depth) {
    const { g, at } = copies(base, most, names), m = new THREE.ShaderMaterial({ uniforms: withShared(uniforms), vertexShader, fragmentShader, transparent: true, depthWrite: false, depthTest: depth, toneMapped: false, side: THREE.DoubleSide }), mesh = new THREE.Mesh(g, m), list = Object.values(at);
    mesh.frustumCulled = false; mesh.renderOrder = order; mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.castShadow = mesh.receiveShadow = false;
    return { mesh, at, most, n: 0, uniforms: m.uniforms, send() { const n = this.n; g.instanceCount = n; mesh.visible = n > 0; if (n) for (const a of list) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } }, dispose() { g.dispose(); m.dispose(); } };
}
const VERT = 'precision highp float; precision highp int;\n' + SHARED_GLSL + /* glsl */`
uniform vec2 uScreen;
// A point of a line on the screen, pushed aside by so many pixels, and pulled a little towards the eye so that the ground doesn't swallow it.
vec4 aside(vec3 at, vec3 before, vec3 after, float px, float pull) {
    mat4 m = projectionMatrix * viewMatrix; vec4 p = m * vec4(at, 1.), a = m * vec4(before, 1.), b = m * vec4(after, 1.);
    vec2 way = b.xy / max(b.w, .02) - a.xy / max(a.w, .02); way *= uScreen; way = length(way) > 1e-6 ? normalize(way) : vec2(1., 0.);
    vec3 to = uEye - at; float far = length(to); vec4 near = m * vec4(at + to * min(pull, .5 * far) / far, 1.);
    p.xy += vec2(-way.y, way.x) * px * 2. / uScreen * p.w; if (near.w > .02) p.z = near.z / near.w * p.w; return p;
}
float facing(vec3 at, vec3 up) { return smoothstep(-.02, .10, dot(normalize(uEye - at), up)); }
`;

export function createMarks({ world, state: first, terrain, army, quality = 2 }) {
    const group = new THREE.Group(); group.name = 'marks'; const uScreen = { value: new THREE.Vector2(1, 1) }, atlas = drawAtlas();
    const signs = layer(flat([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3]), 2600, { aAt: 4, aBox: 4, aCell: 4, aTint: 4 }, { uAtlas: { value: atlas }, uScreen }, /* glsl */`
        attribute vec4 aAt, aBox, aCell, aTint;     // place in the picture, how clearly; offset and half size in pixels; cell, kind, value, alarm; colour, rim
        uniform vec2 uScreen; varying vec2 vUv, vAt; flat varying vec4 vCell, vTint; flat varying vec2 vHalf; flat varying float vA;
        void main() { vAt = position.xy; vHalf = aBox.zw; vCell = aCell; vTint = aTint; vA = aAt.w; float c = aCell.x; vUv = (vec2(mod(c, ${ACROSS}.), floor(c / ${ACROSS}.)) + vec2(position.x, -position.y) * .5 + .5) / vec2(${ACROSS}., ${DOWN}.);
            vec4 p = projectionMatrix * viewMatrix * vec4(aAt.xyz, 1.); vec2 mid = floor((p.xy / p.w * .5 + .5) * uScreen + aBox.xy + .5); p.xy = (mid + position.xy * aBox.zw) / uScreen * 2. - 1.; gl_Position = p.w > .02 ? vec4(p.xy, 0., 1.) : vec4(2., 2., 2., 1.); }`, /* glsl */`precision highp float;
        uniform sampler2D uAtlas; varying vec2 vUv, vAt; flat varying vec4 vCell, vTint; flat varying vec2 vHalf; flat varying float vA;
        void main() {
            float kind = vCell.y; vec4 o = vec4(0.); vec2 px = vAt * vHalf;
            if (kind < 1.5) {                                                                              // 0 a symbol, 1 a number
                vec4 t = texture2D(uAtlas, vUv, -.35); vec3 body = mix(vTint.rgb, vec3(.80, .16, .10), vCell.w * .8) * (1.05 + .16 * vAt.y), rim = vTint.a > 2.5 ? vec3(1., .97, .88) : vTint.a > 1.5 ? vec3(.86, .20, .14) : vTint.a > .5 ? vec3(.93) : vec3(.05, .06, .07);
                if (kind > .5) { body = vec3(.07, .08, .09); rim = vec3(.72); }
                vec3 col = mix(vec3(0.), rim, t.b); col = mix(col, body, t.r); col = mix(col, vec3(.97), t.g); o = vec4(col, max(max(t.b, t.r), t.a * .38));
            } else if (kind < 2.5) {                                                                       // 2 a bar
                vec2 d = abs(px) - vHalf + 1.; float box = 1. - smoothstep(0., 1., max(d.x, d.y)), in1 = 1. - smoothstep(-1., 0., max(d.x, d.y)); float x = vAt.x * .5 + .5, on = 1. - smoothstep(vCell.z - .5 / vHalf.x, vCell.z + .5 / vHalf.x, x);
                vec3 col = mix(vec3(.10, .11, .12), vTint.rgb * (1. + .22 * vAt.y), on); o = vec4(mix(vec3(.03), col, in1), box * .92);
            } else if (kind < 3.5) {                                                                       // 3 a clock hand filling a disc
                float r = length(px), R1 = vHalf.x - 1., a = atan(px.x, px.y) / 6.2831853; a = a < 0. ? a + 1. : a; float disc = 1. - smoothstep(R1 - 1., R1, r), ring = smoothstep(R1 - 3.2, R1 - 2.2, r), on = step(a, vCell.z);
                o = vec4(mix(mix(vec3(.08, .09, .10), vTint.rgb, on), vec3(.93), ring), disc * .95);
            } else if (kind < 4.5) {                                                                       // 4 a small dot, square for a building
                float r = vTint.a > .5 ? max(abs(px.x), abs(px.y)) : length(px), R1 = vHalf.x - .5; o = vec4(mix(vTint.rgb, vCell.w > .5 ? vec3(.96) : vec3(.04), smoothstep(R1 - 1.7, R1 - .9, r)), 1. - smoothstep(R1 - .6, R1 + .4, r));
            } else {                                                                                       // 5 a missile: a dart that points where it goes
                float c = cos(vCell.z), s = sin(vCell.z); vec2 q = vec2(px.x * c + px.y * s, -px.x * s + px.y * c) / vHalf.x; float d = max(abs(q.y) * 1.9 + q.x * .9 - .55, -q.x - .62 + abs(q.y) * -.55), w = 1.6 / vHalf.x;
                float on = 1. - smoothstep(0., w, d), rim = 1. - smoothstep(0., w, d - .17); o = vec4(mix(vec3(.04), vTint.rgb, on), rim);
            }
            o.a *= vA; if (o.a < .004) discard; gl_FragColor = o;
        }`, 95, false);
    const TURNS = 72, strip = [], links = []; for (let i = 0; i <= TURNS; i++) { strip.push(i / TURNS, -1, 0, i / TURNS, 1, 0); if (i < TURNS) links.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
    const rings = layer(flat(strip, links), 420, { aPlace: 4, aInk: 4, aHow: 4, aH0: 4, aH1: 4, aH2: 4 }, { uScreen }, VERT + /* glsl */`
        attribute vec4 aPlace, aInk, aHow, aH0, aH1, aH2;         // place, how wide; colour; width in pixels, kind, value, turn; the ground at twelve points round it, from east by north
        varying float vSide, vTurn, vPx, vA; flat varying vec4 vInk, vHow;
        float ground(float t) { float a = fract(t) * 12., i = floor(a), f = a - i; f = f * f * (3. - 2. * f); int j = int(i) % 12, k = (j + 1) % 12; float p = j < 4 ? aH0[j] : j < 8 ? aH1[j - 4] : aH2[j - 8], q = k < 4 ? aH0[k] : k < 8 ? aH1[k - 4] : aH2[k - 8]; return mix(p, q, f); }
        vec3 spot(float t, out vec3 up) { vec3 p = aPlace.xyz, n = normalize(vec3(-p.x * p.y, 1. - p.y * p.y, -p.z * p.y)), e = cross(n, p); float a = t * 6.2831853, w = aPlace.w / PLANET; return bendAt(normalize(p * cos(w) + (e * cos(a) + n * sin(a)) * sin(w)), ground(t) + .012, up); }
        void main() {
            float t = position.x; vec3 up, u2, at = spot(t, up), a = spot(t - .006, u2), b = spot(t + .006, u2); float px = aHow.x * .5 + 1.; vSide = position.y * px; vTurn = t; vInk = aInk; vHow = aHow; vA = facing(at, up);
            vec4 q = projectionMatrix * viewMatrix * vec4(at, 1.); vPx = aPlace.w * 6.2831853 * projectionMatrix[1][1] * uScreen.y * .5 / max(q.w, .1); gl_Position = q.w < .05 ? vec4(2., 2., 2., 1.) : aside(at, a, b, position.y * px, .16 + length(uEye - at) * .02);
        }`, /* glsl */`precision highp float; varying float vSide, vTurn, vPx, vA; flat varying vec4 vInk, vHow;
        float dashes(float n, float on, float turn) { float f = fract(vTurn * n + turn), w = n / max(vPx, 1.); return smoothstep(0., w, f) * (1. - smoothstep(on, on + w, f)); }
        void main() {
            float px = vHow.x * .5, core = 1. - smoothstep(px - .7, px + .3, abs(vSide)), edge = 1. - smoothstep(px, px + 1., abs(vSide)), k = vHow.y, on = 1., less = 0.;
            if (k > 3.5) on = 1.; else if (k > 2.5) { on = step(fract(vTurn * -1. + 1.25), vHow.z); less = .25; } else if (k > 1.5) on = dashes(4., .5, vHow.w); else if (k > .5) on = dashes(max(floor(vPx / 14.), 6.), .55, vHow.w);
            float a = mix(less, 1., on) * vInk.a * vA; gl_FragColor = vec4(vInk.rgb * mix(.12, 1., core), a * max(core, edge * .55)); if (gl_FragColor.a < .004) discard;
        }`, 50, true);
    const lines = layer(flat([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], [0, 1, 2, 0, 2, 3]), quality > 1 ? 5200 : 2600, { aA: 4, aB: 4, aInk: 4, aHow: 4 }, { uScreen, uFlow: { value: 0 } }, VERT + /* glsl */`
        attribute vec4 aA, aB, aInk, aHow;                        // both ends, place and height; colour; width in pixels, how far along at both ends, length of a dash and its gap (0: none), all in tiles
        varying float vSide, vAlong, vA; flat varying vec4 vInk, vHow;
        void main() {
            vec3 ua, ub, a = bendAt(aA.xyz, aA.w, ua), b = bendAt(aB.xyz, aB.w, ub), at = position.x < .5 ? a : b, up = position.x < .5 ? ua : ub; float t = position.x;
            vec3 look = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); float da = dot(a - uEye, look), db = dot(b - uEye, look); const float near = .06;
            if (da < near && db < near) { gl_Position = vec4(2., 2., 2., 1.); return; } if (position.x < .5 && da < near) { t = (near - da) / (db - da); at = mix(a, b, t); } if (position.x > .5 && db < near) { t = (near - da) / (db - da); at = mix(a, b, t); }
            float px = aHow.x * .5 + 1.; vSide = position.y * px; vAlong = mix(aHow.y, aHow.z, t); vInk = aInk; vHow = aHow; vA = facing(at, up);
            vec3 way = (b - a) * .02; gl_Position = aside(at, at - way, at + way, position.y * px, .16 + length(uEye - at) * .02);
        }`, /* glsl */`precision highp float; varying float vSide, vAlong, vA; flat varying vec4 vInk, vHow; uniform float uFlow;
        void main() { float px = vHow.x * .5, core = 1. - smoothstep(px - .7, px + .3, abs(vSide)), edge = 1. - smoothstep(px, px + 1., abs(vSide)), on = 1.; if (vHow.w > 0.) { float x = vAlong / vHow.w - uFlow, f = fract(x), w = fwidth(x); on = w > .6 ? .55 : smoothstep(0., w, f) * (1. - smoothstep(.58, .58 + w, f)); }
            float a = vInk.a * vA * on; gl_FragColor = vec4(vInk.rgb * mix(.10, 1., core), a * max(core, edge * .5)); if (gl_FragColor.a < .004) discard; }`, 48, true);
    group.add(lines.mesh, rings.mesh, signs.mesh);

    // The colour of each country as it is on the screen, dark enough for a white shape on it.
    const tints = world.nations.map(n => { const c = new THREE.Color(n.color || '#888').convertLinearToSRGB(), l = .3 * c.r + .59 * c.g + .11 * c.b, k = l > .52 ? .52 / l : 1; return [c.r * k * .96, c.g * k * .96, c.b * k * .96]; });
    let state = first, look = null, turnNo = 0, perTile = 1, time = 0; const o1 = { x: 0, y: 0, z: 0, alt: 0 }, d1 = { x: 0, y: 0, z: 0, far: 0, faces: 0 }, spot = [0, 0, 0], ground = (x, y, z) => { spot[0] = x; spot[1] = y; spot[2] = z; return max(terrain.heightAt(spot) || 0, 0); };

    function sign(x, y, z, a, ox, oy, w, h, cell, kind, value, alarm, tint, rim) {
        if (signs.n >= signs.most) return; const i = signs.n++ * 4, { aAt, aBox, aCell, aTint } = signs.at; let r = aAt.array; r[i] = x; r[i + 1] = y; r[i + 2] = z; r[i + 3] = a; r = aBox.array; r[i] = ox; r[i + 1] = oy; r[i + 2] = w; r[i + 3] = h; r = aCell.array; r[i] = cell; r[i + 1] = kind; r[i + 2] = value; r[i + 3] = alarm; r = aTint.array; r[i] = tint[0]; r[i + 1] = tint[1]; r[i + 2] = tint[2]; r[i + 3] = rim;
    }
    // A ring on the ground. `heights` (a Float32Array of 12) is worked out again only when `fresh`.
    const RIM = 12, rim = new Float32Array(RIM);
    function measure(x, y, z, wide, h, sea = false) {
        let nx = -x * y, ny = 1 - y * y, nz = -z * y; const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const ex = ny * z - nz * y, ey = nz * x - nx * z, ez = nx * y - ny * x, w = wide / R;
        for (let i = 0; i < RIM; i++) { const c = cos(i * PI / 6) * w, s = sin(i * PI / 6) * w; h[i] = sea ? 0 : ground(x + ex * c + nx * s, y + ey * c + ny * s, z + ez * c + nz * s); } return h;
    }
    function ring(x, y, z, wide, h, px, kind, value, turn, ink, a) {
        if (rings.n >= rings.most || a <= .01) return; const i = rings.n++ * 4, { aPlace, aInk, aHow, aH0, aH1, aH2 } = rings.at; let r = aPlace.array; r[i] = x; r[i + 1] = y; r[i + 2] = z; r[i + 3] = wide; r = aInk.array; r[i] = ink[0]; r[i + 1] = ink[1]; r[i + 2] = ink[2]; r[i + 3] = a; r = aHow.array; r[i] = px; r[i + 1] = kind; r[i + 2] = value; r[i + 3] = turn;
        for (let j = 0; j < 4; j++) { aH0.array[i + j] = h[j]; aH1.array[i + j] = h[j + 4]; aH2.array[i + j] = h[j + 8]; }
    }
    function line(ax, ay, az, ah, bx, by, bz, bh, px, s0, s1, dash, ink, a) {
        if (lines.n >= lines.most) return; const i = lines.n++ * 4, { aA, aB, aInk, aHow } = lines.at; let r = aA.array; r[i] = ax; r[i + 1] = ay; r[i + 2] = az; r[i + 3] = ah; r = aB.array; r[i] = bx; r[i + 1] = by; r[i + 2] = bz; r[i + 3] = bh; r = aInk.array; r[i] = ink[0]; r[i + 1] = ink[1]; r[i + 2] = ink[2]; r[i + 3] = a; r = aHow.array; r[i] = px; r[i + 1] = s0; r[i + 2] = s1; r[i + 3] = dash;
    }
    // From one place to another along the ground (lift 0), at a height, or over an arch. Gives back how far along it got.
    function way(ax, ay, az, bx, by, bz, lift, arch, from, px, dash, ink, a, q0 = 0, q1 = 1) {
        const c = clamp(ax * bx + ay * by + az * bz, -1, 1), w = acos(c), sw = sin(w), long = w * R; if (long < .01 || long > R * 3.1) return from; const step = clamp(look.dist * .03, .25, 7), n = clamp(ceil(long * (q1 - q0) / step), 1, arch ? 64 : 90); let x0 = 0, y0 = 0, z0 = 0, h0 = 0, s0 = 0;
        for (let i = 0; i <= n; i++) {
            const q = q0 + (q1 - q0) * i / n, p = sin((1 - q) * w) / sw, r = sin(q * w) / sw, x = ax * p + bx * r, y = ay * p + by * r, z = az * p + bz * r, h = arch ? arch * 4 * q * (1 - q) + .02 : lift ? lift : ground(x, y, z) + .02, s = from + long * q;
            if (i) line(x0, y0, z0, h0, x, y, z, h, px, s0, s, dash, ink, a); x0 = x; y0 = y; z0 = z; h0 = h; s0 = s;
        }
        return from + long;
    }
    function circle(x, y, z, wide, px, dash, ink, a, lift = 0) {
        let nx = -x * y, ny = 1 - y * y, nz = -z * y; const l = hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const ex = ny * z - nz * y, ey = nz * x - nx * z, ez = nx * y - ny * x, w = wide / R, cw = cos(w), sw = sin(w), n = wide > 30 ? 128 : 84; let x0 = 0, y0 = 0, z0 = 0, h0 = 0;
        for (let i = 0; i <= n; i++) { const t = i / n * PI * 2, c = cos(t) * sw, s = sin(t) * sw, px1 = x * cw + ex * c + nx * s, py1 = y * cw + ey * c + ny * s, pz1 = z * cw + ez * c + nz * s, h = lift || ground(px1, py1, pz1) + .02; if (i) line(x0, y0, z0, h0, px1, py1, pz1, h, px, (i - 1) / n * 2 * PI * wide, i / n * 2 * PI * wide, dash, ink, a); x0 = px1; y0 = py1; z0 = pz1; h0 = h; }
    }

    // ---- Symbols. Units of one country and kind that would cover each other share one; who shares with whom is worked out a few times a second, and what changes fades.
    const MOST = 2048, HASH = 4096, heads = new Int32Array(HASH), nextOf = new Int32Array(MOST), of = new Int16Array(MOST), C = { n: 0, x: new Float64Array(MOST), y: new Float64Array(MOST), z: new Float64Array(MOST), p: new Int16Array(MOST), kind: new Int8Array(MOST), lead: new Int32Array(MOST), count: new Int16Array(MOST), hp: new Float32Array(MOST), full: new Float32Array(MOST), mix: new Float32Array(MOST * LINES.length), sel: new Uint8Array(MOST), hit: new Float32Array(MOST), sum: new Float64Array(MOST * 3), up: new Uint8Array(MOST) };
    const shown = new Map(), spare = []; let listed = null, listedN = -1, listedDist = 0, sorted = -99, listedSel = -1; const LINE_AT = new Map(LINES.map((l, i) => [l, i])), lineAt = u => u.afloat && UNITS[u.line].kind === 'land' ? LINES.length - 1 : LINE_AT.get(u.line);
    const key = (a, b, c) => (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & HASH - 1;
    function sort(view, reach) {
        const { units } = state, r = reach / R, r2 = r * r; heads.fill(-1); C.n = 0; const f = view.bend.f, horizon = view.dist > 60 ? -.05 : cos(min(3, view.dist * 1.8 / R + .06));
        for (let i = 0; i < units.length && i < MOST; i++) {
            const u = units[i]; of[i] = -1; if (u.hp <= 0 || u.x * f[0] + u.y * f[1] + u.z * f[2] < horizon || UNITS[u.line].kind === 'air' && !u.up && u.p !== view.me || !army.shows(u)) continue;
            const l = lineAt(u), kind = KIND[l], a = floor(u.x / r), b = floor(u.y / r), c = floor(u.z / r); let best = -1, least = r2;
            for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) for (let dc = -1; dc <= 1; dc++) for (let j = heads[key(a + da, b + db, c + dc)]; j >= 0; j = nextOf[j]) { if (C.p[j] !== u.p || C.kind[j] !== kind) continue; const dx = C.x[j] - u.x, dy = C.y[j] - u.y, dz = C.z[j] - u.z, d = dx * dx + dy * dy + dz * dz; if (d < least) { least = d; best = j; } }
            if (best < 0) { best = C.n++; C.x[best] = u.x; C.y[best] = u.y; C.z[best] = u.z; C.p[best] = u.p; C.kind[best] = kind; C.lead[best] = u.id; C.count[best] = 0; C.hp[best] = C.full[best] = C.hit[best] = 0; C.sel[best] = 0; const h = key(a, b, c); nextOf[best] = heads[h]; heads[h] = best; for (let j = 0; j < LINES.length; j++) C.mix[best * LINES.length + j] = 0; }
            of[i] = best; C.count[best]++; C.mix[best * LINES.length + l] += WORTH[l] + .01;
        }
        for (const s of shown.values()) s.at = -1;
        for (let c = 0; c < C.n; c++) {
            let s = shown.get(C.lead[c]); if (!s) { s = spare.pop() || {}; s.id = C.lead[c]; s.a = 0; s.x = C.x[c]; s.y = C.y[c]; s.z = C.z[c]; s.ox = s.oy = s.wx = s.wy = 0; s.sx = s.sy = -999; s.size = 0; shown.set(s.id, s); }
            let top = 0; for (let j = 1; j < LINES.length; j++) if (C.mix[c * LINES.length + j] > C.mix[c * LINES.length + top]) top = j; s.at = c; s.line = top; s.p = C.p[c]; s.n = C.count[c]; s.kind = C.kind[c]; const foe = view.me >= 0 && s.p !== view.me && hostile(state, view.me, s.p); s.rank = s.p === view.me ? 1 : foe ? 2 : 0;
        }
        listed = units; listedN = units.length; listedDist = view.dist; sorted = turnNo; listedSel = view.sel.size;
    }
    // Symbols of different owners in one place move aside for each other.
    const row = []; function part() {
        row.length = 0; for (const s of shown.values()) if (s.at >= 0 && s.sx > -99) row.push(s); row.sort(bySide); for (const s of row) { s.wx *= .8; s.wy *= .8; }
        for (let turn = 0; turn < 6; turn++) for (let i = 0; i < row.length; i++) { const a = row[i]; for (let j = i + 1; j < row.length && row[j].sx - a.sx < 60; j++) { const b = row[j], dx = b.sx + b.wx - a.sx - a.wx, dy = b.sy + b.wy - a.sy - a.wy, need = (a.size + b.size) * .86, d = hypot(dx, dy); if (d >= need) continue; const push = (need - d) * .5, ux = d > .5 ? dx / d : (a.id & 1 ? 1 : -1), uy = d > .5 ? dy / d : .4; a.wx = clamp(a.wx - ux * push, -32, 32); a.wy = clamp(a.wy - uy * push, -32, 32); b.wx = clamp(b.wx + ux * push, -32, 32); b.wy = clamp(b.wy + uy * push, -32, 32); } }
    }
    const bySide = (a, b) => a.sx - b.sx;
    let clear = 0;
    function symbols(view, dt) {
        // They take over where the forces themselves get too small to tell apart.
        const want = clamp((44 - perTile) / 16, 0, 1); clear = want; if (want <= .01) { if (shown.size) { for (const s of shown.values()) spare.push(s); shown.clear(); } return; }
        const { units } = state, k = view.k ?? 1, far = clamp((view.dist - 110) / 120, 0, 1), big = 17 - far * 2.5; if (listed !== units || listedN !== units.length || turnNo - sorted > 11 || abs(Math.log(view.dist / listedDist)) > .09 || listedSel !== view.sel.size) { sort(view, big * 1.45 / perTile); part(); }
        C.sum.fill(0, 0, C.n * 3); for (let c = 0; c < C.n; c++) { C.hp[c] = C.full[c] = C.hit[c] = 0; C.sel[c] = 0; C.up[c] = 0; }
        for (let i = 0; i < units.length && i < MOST; i++) { const c = of[i]; if (c < 0) continue; const u = units[i], px = u.px ?? u.x, py = u.py ?? u.y, pz = u.pz ?? u.z; C.sum[c * 3] += px + (u.x - px) * k; C.sum[c * 3 + 1] += py + (u.y - py) * k; C.sum[c * 3 + 2] += pz + (u.z - pz) * k; C.hp[c] += u.hp; C.full[c] += u.max; if (view.sel.has(u.id)) C.sel[c] = 2; else if (view.hover === u.id && !C.sel[c]) C.sel[c] = 1; const since = state.t - (u.hurtAt ?? -9999); if (since < 7) C.hit[c] = max(C.hit[c], 1 - since / 7); }
        const e = view.camera.matrixWorldInverse.elements, p = view.camera.projectionMatrix.elements, soft = 1 - exp(-dt * 9), soft2 = 1 - exp(-dt * 7);
        for (const s of shown.values()) {
            const c = s.at; if (c >= 0) { let x = C.sum[c * 3], y = C.sum[c * 3 + 1], z = C.sum[c * 3 + 2]; const l = hypot(x, y, z) || 1; x /= l; y /= l; z /= l; if (s.a <= 0) { s.x = x; s.y = y; s.z = z; } const g = (x - s.x) ** 2 + (y - s.y) ** 2 + (z - s.z) ** 2 < 1e-7 && s.settled ? 1 : soft; s.settled = g === 1 || (x - s.x) ** 2 + (y - s.y) ** 2 + (z - s.z) ** 2 < 1e-9; s.x += (x - s.x) * g; s.y += (y - s.y) * g; s.z += (z - s.z) * g; }
            s.a = clamp(s.a + (c >= 0 ? dt * 6 : -dt * 7), 0, 1); if (c < 0 && s.a <= 0) { shown.delete(s.id); spare.push(s); continue; }
            army.drawn(s.x, s.y, s.z, .15, d1); const w = -(e[2] * d1.x + e[6] * d1.y + e[10] * d1.z + e[14]), clearly = s.a * want * clamp((d1.faces - .02) * 9, 0, 1); if (w < .05 || clearly < .01) { s.sx = -999; continue; }
            s.sx = (1 + (e[0] * d1.x + e[4] * d1.y + e[8] * d1.z + e[12]) * p[0] / w) / 2 * view.width; s.sy = (1 + (e[1] * d1.x + e[5] * d1.y + e[9] * d1.z + e[13]) * p[5] / w) / 2 * view.height; s.ox += (s.wx - s.ox) * soft2; s.oy += (s.wy - s.oy) * soft2; if (s.sx < -40 || s.sy < -40 || s.sx > view.width + 40 || s.sy > view.height + 40) continue;
            const sel = c >= 0 ? C.sel[c] : 0, small = s.rank === 0 && !sel ? 1 - .2 * clamp((view.dist - 40) / 60, 0, 1) : 1, hit = c >= 0 ? C.hit[c] : 0; s.size = big * small * (sel === 2 ? 1.12 : 1);
            // Countries that have nothing to do with you are only dots from space.
            if (s.rank === 0 && !sel && far > .35) { s.size = 5.5; sign(d1.x, d1.y, d1.z, clearly * .9, s.ox * .3, s.oy * .3, 4 + min(s.n, 9) * .22, 4 + min(s.n, 9) * .22, 0, 4, 0, 0, tints[s.p], 0); continue; }
            sign(d1.x, d1.y, d1.z, clearly, s.ox, s.oy, s.size, s.size, s.line, 0, 0, hit * (.5 + .5 * sin(time * 9)), tints[s.p], sel ? 3 : s.rank); if (s.n > 1) sign(d1.x, d1.y, d1.z, clearly, s.ox + s.size * .72, s.oy - s.size * .62, s.size * .52, s.size * .52, PILLS + min(s.n, 26) - 2, 1, 0, 0, tints[s.p], 0);
            const well = c >= 0 ? C.hp[c] / (C.full[c] || 1) : 1; if (well < .97 && (sel || s.rank)) sign(d1.x, d1.y, d1.z, clearly, s.ox - (s.n > 1 ? 1 : 0), s.oy - s.size * .86, s.size * .62, 2.5, 0, 2, well, 0, well > .6 ? GOOD : well > .3 ? AMBER : FOE, 0);
        }
    }

    // ---- What is chosen, and what lies under the pointer
    const chosen = new Map();
    function around(id, ink, a, kind, px, dt, turn = 0) {
        const o = army.thing(id); if (!o || o.hp <= 0 || !army.hull(id, o1)) return; let c = chosen.get(id); if (!c) { c = { h: new Float32Array(RIM), wide: o1.wide, at: -99, used: 0, x: 0, y: 0, z: 0 }; chosen.set(id, c); } c.used = turnNo; c.wide += (o1.wide - c.wide) * (1 - exp(-dt * 6));
        const sea = o.afloat || UNITS[o.line]?.kind === 'sea', moved = (c.x - o1.x) ** 2 + (c.y - o1.y) ** 2 + (c.z - o1.z) ** 2 > 1e-8; if (c.at < 0 || moved && (turnNo + id) % 4 === 0 || turnNo - c.at > 90) { measure(o1.x, o1.y, o1.z, c.wide, c.h, sea); c.at = turnNo; c.x = o1.x; c.y = o1.y; c.z = o1.z; } ring(o1.x, o1.y, o1.z, c.wide, c.h, px, kind, 0, turn, ink, a);
    }
    // Strength, over the head of a force or a building.
    function bar(o, a) {
        if (!army.hull(o.id, o1)) return; const well = clamp(o.hp / (o.max || 1), 0, 1), up = !!o.type && o.done < 1; army.drawn(o1.x, o1.y, o1.z, o1.alt + o1.high * 1.15 + .06, d1); if (d1.faces < .02) return; const wide = o.type ? 24 : 18;
        sign(d1.x, d1.y, d1.z, a, 0, 9, wide, 3, 0, 2, up ? o.done : well, 0, up ? COOL : well > .6 ? GOOD : well > .3 ? AMBER : FOE, 0); sign(d1.x, d1.y, d1.z, a, -wide - 5, 9, 4, 4, 0, 4, 0, 0, tints[o.p] || WHITE, 1); if (!o.type && o.supply < .35) sign(d1.x, d1.y, d1.z, a, wide + 5, 9, 3.5, 3.5, 0, 4, 0, 0, AMBER, 0);
    }
    function route(u, a) {
        const list = u.task ? 1 + (u.queue?.length || 0) : 0; if (!list || !army.where(u.id, o1)) return; const air = UNITS[u.line].kind === 'air'; if (air && !u.up && u.task.auto) return; let x = o1.x, y = o1.y, z = o1.z, along = 0; const dash = 11 / perTile, px = 2;
        for (let i = 0; i < list; i++) {
            const t = i ? u.queue[i - 1] : u.task, foe = t.id ? army.thing(t.id) : null, ink = t.kind === 'attack' || t.kind === 'strike' || t.kind === 'charge' ? FOE : WHITE, thin = i ? .55 : 1; let ex = t.x, ey = t.y, ez = t.z; if (foe && (foe.type || army.shows(foe))) { ex = foe.x; ey = foe.y; ez = foe.z; } if (ex === undefined) continue;
            if (!i && t.path && !air) { for (let j = t.leg || 0; j < t.path.length; j++) { const p = t.path[j]; along = way(x, y, z, p[0], p[1], p[2], 0, 0, along, px, dash, ink, a * .75 * thin); x = p[0]; y = p[1]; z = p[2]; } } else { along = way(x, y, z, ex, ey, ez, air ? .5 : 0, 0, along, px, dash, ink, a * .75 * thin); x = ex; y = ey; z = ez; }
            if (!foe) ends(x, y, z, ink, a * thin);
        }
    }
    const marked = new Float64Array(64 * 3); let markedN = 0;
    function ends(x, y, z, ink, a) { for (let i = 0; i < markedN; i++) if (hypot(marked[i * 3] - x, marked[i * 3 + 1] - y, marked[i * 3 + 2] - z) * R * perTile < 9) return; if (markedN < 64) { marked[markedN * 3] = x; marked[markedN * 3 + 1] = y; marked[markedN++ * 3 + 2] = z; } const wide = 5 / perTile; ring(x, y, z, wide, measure(x, y, z, wide, rim), 2, 0, 0, 0, ink, a); }
    function reachOf(o) { const d = o.type ? BUILDINGS[o.type] : UNITS[o.line]; return d ? d.range || 0 : 0; }
    function ranges(o, a) {
        if (!army.where(o.id, o1)) return; const { x, y, z } = o1, d = o.type ? BUILDINGS[o.type] : UNITS[o.line], dash = 9 / perTile, far = reachOf(o); if (o.type && o.done < 1 && a >= .5) return;
        if (far * perTile > 14) circle(x, y, z, far, 1.6, 0, WHITE, a * .55); if (d.least && d.least * perTile > 10) circle(x, y, z, d.least, 1.4, dash, WHITE, a * .35); if (d.supply && d.supply * perTile > 14) circle(x, y, z, d.supply, 1.6, dash * 1.4, GOOD, a * .5); if (o.type === 'radar') circle(x, y, z, d.sight, 1.6, dash * 1.4, COOL, a * .5);
        if (d.reach && UNITS[o.line]?.kind === 'air') { const h = o.home && army.where(o.home, o1); if (h) circle(h.x, h.y, h.z, d.reach, 1.6, dash * 1.6, COOL, a * .45, .3); }
    }

    // ---- Orders that were just given
    const pings = Array.from({ length: 12 }, () => ({ t: 9, x: 0, y: 0, z: 0, ink: WHITE, h: new Float32Array(RIM), wide: 1 })); let pingAt = 0;
    const PING = { attack: FOE, charge: FOE, strike: FOE, aim: FOE, launch: FOE, rally: AMBER };

    let count = 0; const lined = { lines: 0, at: -99, key: 0 };
    const marks = {
        group, signs, rings, lines,
        mark(place, kind = 'move') { if (!place) return; const p = pings[pingAt++ % pings.length]; p.t = 0; [p.x, p.y, p.z] = place; p.ink = PING[kind] || WHITE; p.hard = p.ink === FOE; p.wide = 0; },
        update(view) {
            look = view; state = view.state || state; turnNo++; const dt = clamp(view.dt || 0, 0, .1); time += dt; uScreen.value.set(view.width, view.height); perTile = view.camera.projectionMatrix.elements[5] * view.height / 2 / view.dist; signs.n = 0; rings.n = 0; const { sel } = view, me = view.me; count = sel.size;
            const near = clamp((perTile - 13) / 12, 0, 1);
            // Lines are worked out again ten times a second or when something else is chosen; in between the card keeps them.
            let sum = count * 7919 + (view.hover | 0) * 31 + (view.ghost ? 1 : 0); for (const id of sel) sum = sum * 31 + id | 0; if (turnNo - lined.at > 5 || sum !== lined.key || view.ghost) {
                lined.at = turnNo; lined.key = sum; lines.n = 0; markedN = 0; const before = rings.n; let routes = 0, some = 0;
                for (const id of sel) { const o = army.thing(id); if (!o || o.hp <= 0) continue; if (o.line && o.p === me && routes++ < 28) route(o, count > 12 ? .55 : .9); if (count <= 5 && some++ < 5) ranges(o, .9); if (o.type && o.rally && o.p === me) { const r = o.rally, rx = r.x ?? r[0], ry = r.y ?? r[1], rz = r.z ?? r[2]; if (rx !== undefined) { way(o.x, o.y, o.z, rx, ry, rz, 0, 0, 0, 1.8, 9 / perTile, AMBER, .6); ends(rx, ry, rz, AMBER, .9); } } }
                const over = view.hover && !sel.has(view.hover) ? army.thing(view.hover) : null; if (over && reachOf(over) && count < 2) ranges(over, .5);
                if (view.ghost?.place) { const g = view.ghost, [x, y, z] = g.place, d = BUILDINGS[g.type] || {}; if (d.range) circle(x, y, z, d.range, 1.8, 0, WHITE, .6); if (d.supply) circle(x, y, z, d.supply, 1.8, 13 / perTile, GOOD, .6); if (d.sight > 10) circle(x, y, z, d.sight, 1.6, 13 / perTile, COOL, .5); }
                for (const s of state.shots) if (MISSILES[s.line] && (s.line !== 'cruise' || s.p === me)) { const w = acos(clamp(s.sx * s.tx + s.sy * s.ty + s.sz * s.tz, -1, 1)) * R; way(s.sx, s.sy, s.sz, s.tx, s.ty, s.tz, 0, archOf(s.line, w), 0, s.line === 'nuke' ? 2.4 : 1.8, 9 / perTile, s.line === 'nuke' ? FOE : AMBER, .7, clamp(s.t / s.need, 0, .98), 1); }
                if (state.nukes) for (const n of state.nukes) if (state.t - n.t < NUKE.waste * TICK && NUKE.near * perTile > 10) circle(n.x, n.y, n.z, NUKE.near, 1.8, 12 / perTile, AMBER, .55 * (1 - .6 * (state.t - n.t) / (NUKE.waste * TICK)));
                kept.n = rings.n - before; for (const k of ['aPlace', 'aInk', 'aHow', 'aH0', 'aH1', 'aH2']) (kept[k] ||= new Float32Array(rings.most * 4)).set(rings.at[k].array.subarray(before * 4, rings.n * 4));
            } else if (kept.n) { for (const k of ['aPlace', 'aInk', 'aHow', 'aH0', 'aH1', 'aH2']) rings.at[k].array.set(kept[k].subarray(0, kept.n * 4), 0); rings.n = kept.n; }
            lines.uniforms.uFlow.value = time * 1.1 % 1000;
            // Rings round what is chosen, what it aims at, and what lies under the pointer.
            if (near > 0 || count) { let n = 0; for (const id of sel) { const o = army.thing(id); if (!o || n++ > 140) continue; if (near > 0) around(id, o.p === me ? WHITE : hostile(state, max(me, 0), o.p) ? FOE : COOL, near * .95, 0, 2.4, dt); } }
            if (near > 0 && view.hover && !sel.has(view.hover)) { const o = army.thing(view.hover); if (o) around(o.id, o.p === me ? WHITE : me >= 0 && hostile(state, me, o.p) ? FOE : COOL, near * .6, 0, 1.8, dt); }
            if (near > 0 && count) { let n = 0; for (const id of sel) { const o = army.thing(id), foe = o && o.target && !sel.has(o.target) ? army.thing(o.target) : null; if (foe && n++ < 24 && (foe.type || army.shows(foe)) && chosen.get(foe.id)?.used !== turnNo) around(foe.id, FOE, near * .9, 2, 2.8, dt, time * .12); } }
            if (turnNo % 120 === 0) for (const [id, c] of chosen) if (turnNo - c.used > 120) chosen.delete(id);
            // Strength: of what is chosen or pointed at, and of whatever was hurt a short while ago.
            if (near > .2) {
                const lately = 25; for (const u of state.units) { if (u.hp <= 0 || !army.drawnNow(u.id)) continue; const s = sel.has(u.id) || view.hover === u.id; if (s || u.hp < u.max * .995 && state.t - (u.hurtAt ?? -9999) < lately) bar(u, near * (s ? 1 : .9)); }
                for (const b of state.buildings) { if (b.hp <= 0) continue; const s = sel.has(b.id) || view.hover === b.id; if (!(s || b.done < 1 && b.p === me || b.hp < b.max * .995 && state.t - (b.hurtAt ?? -9999) < lately)) continue; army.drawn(b.x, b.y, b.z, 0, d1); if (d1.faces > .02 && d1.far < view.dist * 3) bar(b, near); }
            }
            // Your buildings are small squares when they are too small to see.
            const dots = clamp((15 - perTile) / 4, 0, 1) * clamp((perTile - 2.6) / 1.2, 0, 1); if (dots > .02 && me >= 0) for (const b of state.buildings) { if (b.p !== me && !sel.has(b.id) || b.hp <= 0) continue; army.drawn(b.x, b.y, b.z, .05, d1); if (d1.faces > .05) sign(d1.x, d1.y, d1.z, dots * .9, 0, 0, 3.8, 3.8, 0, 4, 0, sel.has(b.id) ? 1 : 0, tints[b.p], 1); }
            symbols(view, dt);
            // Cities that are being taken: how far it has come, in the colour of who takes them.
            for (const c of state.cities) {
                if (!(c.by >= 0) || c.hp === undefined) continue; army.drawn(c.x, c.y, c.z, .5, d1); if (d1.faces < .04) continue; const got = clamp(1 - c.hp / CITY.hold, 0, 1), ink = tints[c.by] || FOE; if (near > 0 && d1.far < view.dist * 3) ring(c.x, c.y, c.z, CITY.ring, measure(c.x, c.y, c.z, CITY.ring, rim), 3.4, 3, got, 0, bright(ink), near * .95);
                const mine = c.owner === me || c.by === me; if (perTile > 3 || mine) sign(d1.x, d1.y, d1.z, mine ? .98 : .8, 0, near > .5 ? 26 : 22, mine ? 9 : 7, mine ? 9 : 7, 0, 3, got, 0, ink, 0);
            }
            for (const s of state.shots) {
                if (!MISSILES[s.line] || s.line === 'cruise' && perTile > 30) continue; const need = max(s.need, 1), q = clamp((s.t - 1 + (view.k ?? 1)) / need, 0, 1), w = acos(clamp(s.sx * s.tx + s.sy * s.ty + s.sz * s.tz, -1, 1)), sw = sin(w) || 1, at = (q1, out) => { const a = sin((1 - q1) * w) / sw, b = sin(q1 * w) / sw; return army.drawn(s.sx * a + s.tx * b, s.sy * a + s.ty * b, s.sz * a + s.tz * b, archOf(s.line, w * R) * 4 * q1 * (1 - q1) + .05, out); };
                at(min(q + .02, 1), o1); at(q, d1); if (d1.faces < 0 || perTile > 60) continue; const e = view.camera.matrixWorldInverse.elements, dx = (o1.x - d1.x), dy = (o1.y - d1.y), dz = (o1.z - d1.z), sx = e[0] * dx + e[4] * dy + e[8] * dz, sy = e[1] * dx + e[5] * dy + e[9] * dz; sign(d1.x, d1.y, d1.z, 1, 0, 0, s.line === 'nuke' ? 11 : 8, s.line === 'nuke' ? 11 : 8, 0, 5, atan2(sy, sx), 0, s.line === 'nuke' ? FOE : AMBER, 0);
            }
            for (const p of pings) { if (p.t > 1.1) continue; p.t += dt; const t = p.t / 1.1, wide = (26 - 17 * ease(t * 1.4)) / perTile; if (!p.wide || (turnNo & 3) === 0) { measure(p.x, p.y, p.z, wide, p.h); p.wide = 1; } ring(p.x, p.y, p.z, wide, p.h, 3, p.hard ? 2 : 4, 0, p.t * .3, p.ink, 1 - t * t); if (!p.hard) ring(p.x, p.y, p.z, wide * .45, p.h, 2.4, 4, 0, 0, p.ink, (1 - t) * .8); }
            if (view.ghost?.place) { const g = view.ghost, [x, y, z] = g.place, wide = (BUILDINGS[g.type]?.size || .6) * 1.1; ring(x, y, z, wide, measure(x, y, z, wide, rim), 2.6, g.ok ? 0 : 1, 0, time * .2, g.ok ? WHITE : FOE, .95); }
            signs.send(); rings.send(); if (lined.at === turnNo) lines.send();
        },
        dispose() { for (const l of [signs, rings, lines]) l.dispose(); atlas.dispose(); shown.clear(); chosen.clear(); if (army.sign === signAt) army.sign = army.mates = null; }
    };
    const kept = { n: 0 }, bright = c => { const l = max(c[0], c[1], c[2], .01), k = min(1.5, .92 / l); bright.out[0] = c[0] * k; bright.out[1] = c[1] * k; bright.out[2] = c[2] * k; return bright.out; }; bright.out = [0, 0, 0];
    function signAt(x, y) { if (clear < .35) return 0; let best = 0, least = 1; const h = look.height; for (const s of shown.values()) { if (s.a < .4 || s.sx < -99) continue; const d = hypot(x - s.sx - s.ox, h - y - s.sy - s.oy) / (max(s.size, 7) * .98 + 3); if (d < least) { least = d; best = s.id; } } return best; }
    army.sign = signAt;
    army.mates = id => { const i = state.units.findIndex(u => u.id === id), c = clear > .35 && i >= 0 && i < MOST && listed === state.units ? of[i] : -1; if (c < 0) return [id]; const ids = []; for (let j = 0; j < state.units.length && j < MOST; j++) if (of[j] === c) ids.push(state.units[j].id); return ids; };
    return marks;
}
