// Names and small signs on the globe, in dots like everything else. A letter is 5 by 7 dots, with a dark edge so that it can be read on snow and on forest.
//
//   const sheet = createLetters(px, earth);
//   sheet.name(text, style)   → a piece of the sheet { u, v, w, h }; style 0 plain, 1 wide capitals
//   sheet.sign(id, colour)    → the same for a sign of 9 by 9 dots
//   sheet.begin(); sheet.put(piece, dir, ox, oy, [r, g, b], seen); sheet.end()       ox, oy: where its middle is, in dots from the place
import * as THREE from '../lib/three.js';
import { EARTH } from './globe-ground.js';

const FONT = 'A7C1211127C|B7F49494936|C3E41414122|D7F4141413E|E7F49494941|F7F09090901|G3E41415173|H7F0808087F|I00417F4100|J2040413F01|K7F08142241|L7F40404040|M7F021C027F|N7F0408107F|O3E4141413E|P7F09090906|Q3E4151215E|R7F09192946|S2649494932|T03017F0103|U3F4040403F|V1F2040201F|W3F4038403F|X6314081463|Y0304780403|Z6159494D43|a2054547840|b7F28444438|c3844444428|d384444287F|e3854545418|f00087E0902|g18A4A49C78|h7F08040478|i00447D4000|j2040403D00|k7F10284400|l00417F4000|m7C04780478|n7C08040478|o3844444438|pFC18242418|q18242418FC|r7C08040408|s4854545424|t04043F4424|u3C4040207C|v1C2040201C|w3C4030403C|x4428102844|y4C9090907C|z4464544C44|03E5149453E|100427F4000|27249494946|32141494D33|41814127F10|52745454539|63C4A494931|74121110907|83649494936|94649492 91E|-0808080808|.0000606000|,0080703000|\'0008070300|?0201590906|(001C224100|)0041221C00|&3649562050|!00005F0000|/2010080402|+08083E0808'.replace(' ', '');
const GLYPH = {}; for (const s of FONT.split('|')) { const c = [], ch = s[0]; for (let i = 1; i < s.length; i += 2) c.push(parseInt(s.slice(i, i + 2), 16)); while (c.length > 1 && !c[0]) c.shift(); while (c.length > 1 && !c[c.length - 1]) c.pop(); GLYPH[ch] = c; } GLYPH[' '] = [0, 0, 0];
const plain = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘]/g, "'").replace(/[–—]/g, '-');
// Signs of what lies in a land: 9 by 9, '.' nothing, 'o' the colour of the good, 'x' the same darker, '+' lighter.
const SIGNS = {
    ore: '..+oo....|.+oooo...|+oooooo..|oooxoooo.|ooxxooooo|oxooooxoo|xoooooxxo|.xoooxxx.|..xxxx...', gem: '.........|..+ooo...|.+o+oox..|+oo+ooox.|.ooooox..|..oooxx..|...oxx...|....x....|.........', plant: '....o....|..o.o.o..|.ooo+ooo.|..oo+oo..|o..o+o..o|oo.o+o.oo|.ooo+ooo.|...o+o...|....x....', drop: '....o....|...oo....|...ooo...|..+ooox..|.+ooooox.|.+ooooox.|.oooooxx.|..ooxxx..|...xxx...',
    beast: '.o.....o.|.oo...oo.|..ooooo..|.oxoooxo.|.ooooooo.|..ooooo..|...o+o...|...ooo...|....x....', fish: '.........|...ooo..o|.+ooooooo|+oxooooo.|ooooooooo|.xooooxoo|...xxx..x|.........|.........', horse: '..oo.....|.ooooo...|ooxoooo..|oooooooo.|.o.ooooo.|...ooooo.|..oooooo.|..ooooox.|.oooooxx.', salt: '....+....|...+++...|..+++++..|...+++...|.+..+..+.|+++...+++|.+++.+++.|..+++++..|.........', stone: '.........|..ooooo..|.+oooooo.|+ooooooox|oooooxoox|ooxoooxxx|.xxooxxx.|.........|.........',
    sun: '....o....|.o.....o.|...+++...|..+ooo+..|o.+o+o+.o|..+ooo+..|...+++...|.o.....o.|....o....', cloth: '.........|.oooooo..|o+++++oo.|o+ooo+oo.|oo+++ooox|.ooooooxx|.xoooxxx.|..xxxxx..|.........', atom: '..o...o..|.o..o..o.|o..ooo..o|o.oo+oo.o|.oo+++oo.|o.oo+oo.o|o..ooo..o|.o..o..o.|..o...o..', swords: 'o.......o|oo.....oo|.oo...oo.|..oo.oo..|...ooo...|..oo.oo..|xoo...oox|.x.....x.|x.x...x.x', flag: '.x.......|.xoooo...|.xoooooo.|.xoooooo.|.xoooo...|.x.......|.x.......|.x.......|xxx......', star: '....o....|....o....|...ooo...|ooooooooo|.ooooooo.|..ooooo..|.ooo.ooo.|.oo...oo.|o.......o', ask: '..ooooo..|.oo...oo.|.oo...oo.|.....oo..|....oo...|....oo...|.........|....oo...|....oo...'
};
const LIKE = { copper: 'ore', tin: 'ore', iron: 'ore', coal: 'stone', gold: 'ore', silver: 'ore', bauxite: 'ore', uranium: 'atom', oil: 'drop', gas: 'drop', amber: 'gem', gems: 'gem', jade: 'gem', diamonds: 'gem', pearls: 'gem', marble: 'stone', obsidian: 'stone', flint: 'stone', salt: 'salt', saltpetre: 'salt', sulphur: 'salt', horses: 'horse', camels: 'horse', furs: 'beast', cattle: 'beast', sheep: 'beast', ivory: 'beast', game: 'beast', fish: 'fish', whales: 'fish', silk: 'cloth', cotton: 'cloth', wool: 'cloth', dyes: 'cloth', flax: 'cloth', wonder: 'star', helium: 'drop' };
export const signFor = (id, good) => SIGNS[id] ? id : LIKE[id] || LIKE[good] || 'plant';

export function createLetters(px, earth, W = 1024, H = 1024) {
    const data = new Uint8Array(W * H * 4), map = new THREE.DataTexture(data, W, H, THREE.RGBAFormat); map.magFilter = map.minFilter = THREE.NearestFilter; map.generateMipmaps = false; const kept = new Map(), row = 13; let X = 0, Y = 0, most = 160, n = 0;
    const room = w => { if (X + w > W) { X = 0; Y += row; } if (Y + row > H) { kept.clear(); X = Y = 0; data.fill(0); } const at = { u: X, v: Y, w, h: row }; X += w; map.needsUpdate = true; return at; };
    // Red: 255 the letter, 0 its edge. Alpha: there is something. For signs red, green and blue are the colour itself and alpha is 128 or more.
    const edge = (p, on) => { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { if (on[y * p.w + x]) continue; let near = false; for (let j = -1; j <= 1 && !near; j++) for (let i = -1; i <= 1; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < p.w && b < p.h && on[b * p.w + a]) { near = true; break; } } if (near) { const q = ((p.v + y) * W + p.u + x) * 4; data[q] = data[q + 1] = data[q + 2] = 0; data[q + 3] = 200; } } };
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); let b, a;
    function hold(cap) { const old = a; a = new Float32Array(cap * 16); if (old) a.set(old); most = cap; b = new THREE.InstancedInterleavedBuffer(a, 16); b.setUsage(THREE.DynamicDrawUsage); ['iWhere', 'iBox', 'iSheet', 'iTint'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); } hold(most);
    const mat = px.common(`in vec3 position; in vec4 iWhere, iBox, iSheet, iTint; uniform mat4 uView; uniform vec2 uPicture; out vec2 vUv; flat out vec4 vTint; ${EARTH} void main() { vec3 D = iWhere.xyz; vec4 c = uView * vec4(D * (R + riseOf(textureLod(uShape, mapOf(D), max(uLod, 1.)))), 1.); vec2 at = floor((c.xy * .5 + .5) * uPicture + iBox.xy - iBox.zw * .5 + .5), p = at + position.xy * iBox.zw; gl_Position = vec4(p / uPicture * 2. - 1., -.98 + iWhere.w * .001, 1.); vUv = iSheet.xy + vec2(position.x, 1. - position.y) * iBox.zw; vTint = iTint; }`,
        `in vec2 vUv; flat in vec4 vTint; uniform sampler2D uSheet; layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oEdge; void main() { vec4 c = texelFetch(uSheet, ivec2(floor(vUv)), 0); if (c.a < .1 || bayer(gl_FragCoord.xy) + .5 > vTint.a) discard; vec3 o = c.a > .9 ? c.r > .99 && c.g > .99 ? vTint.rgb : c.rgb * c.rgb * 1.25 : vec3(.006, .009, .014); oColor = vec4(o, 0.); oEdge = vec4(.5, .5, 1., 0.); }`,
        { uSheet: { value: map }, uPicture: { value: px.ink.uSize.value }, uShape: earth.uShape, uRelief: earth.uRelief, uLod: earth.uLod, uStill: earth.uStill, uDay: earth.uDay }, { depthTest: false, depthWrite: false }), mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 9;
    const sheet = {
        mesh,
        name(text, style = 0) {
            const key = style + text; let p = kept.get(key); if (p) return p; const s = [...plain(style ? text.toUpperCase() : text)].map(c => GLYPH[c] || GLYPH['?']), gap = style ? 3 : 1, fat = style ? 1 : 0, w = s.reduce((n, c) => n + c.length + gap + fat, -gap) + 2; p = room(w); const on = new Uint8Array(w * row); let x = 1;
            for (const c of s) { c.forEach((bits, i) => { for (let y = 0; y < 8; y++) if (bits >> y & 1) for (let f = 0; f <= fat; f++) { on[(y + 2) * w + x + i + f] = 1; const q = ((p.v + y + 2) * W + p.u + x + i + f) * 4; data[q] = data[q + 1] = data[q + 2] = data[q + 3] = 255; } }); x += c.length + gap + fat; }
            edge(p, on); kept.set(key, p); return p;
        },
        sign(id, colour, shape = id) {
            const key = '*' + id + colour; let p = kept.get(key); if (p) return p; const w = 11; p = room(w); const on = new Uint8Array(w * row), c = parseInt((colour || '#cccccc').slice(1), 16), rgb = [c >> 16 & 255, c >> 8 & 255, c & 255], art = (SIGNS[shape] || SIGNS.gem).split('|');
            art.forEach((l, y) => { for (let x = 0; x < 9; x++) { const k = { o: 1, x: .62, '+': 1.35 }[l[x]]; if (!k) continue; on[(y + 2) * w + x + 1] = 1; const q = ((p.v + y + 2) * W + p.u + x + 1) * 4; for (let i = 0; i < 3; i++) data[q + i] = Math.min(250, rgb[i] * k + (k > 1 ? 24 : 0)); data[q + 3] = 255; } }); edge(p, on); kept.set(key, p); return p;
        },
        begin() { n = 0; }, put(p, d, ox, oy, r, g1, b1, seen, order = 0) { if (n >= most) hold(most * 2); let i = n++ * 16; a[i++] = d[0]; a[i++] = d[1]; a[i++] = d[2]; a[i++] = order; a[i++] = ox; a[i++] = oy; a[i++] = p.w; a[i++] = p.h; a[i++] = p.u; a[i++] = p.v; a[i++] = 0; a[i++] = 0; a[i++] = r; a[i++] = g1; a[i++] = b1; a[i] = seen; },
        end() { mesh.visible = n > 0; g.instanceCount = n; b.clearUpdateRanges(); b.addUpdateRange(0, n * 16); b.needsUpdate = true; }, get count() { return n; }, dispose() { g.dispose(); mat.dispose(); map.dispose(); }
    };
    return sheet;
}
