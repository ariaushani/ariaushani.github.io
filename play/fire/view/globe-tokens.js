// The small things that stand and move on the globe: towns of every age, traders, scouts, armies. Coarse on purpose: they are seen at 5 to 13 dots a unit.
//
//   const crowd = createCrowd(px, earth);          earth: the uniforms of the ground, for its heights and its daylight
//   crowd.begin(); crowd.put(name, dir, { turn, size, seed, walk, tint, lit, alt }) …; crowd.end()      all of them every time; the buffers are used again
import * as THREE from '../lib/three.js';
import { ARML, ARMR, BOB, FIRE, FLAG, LEGL, LEGR, SPIN, kit } from './kit.js';
import { EARTH } from './globe-ground.js';

const T = { team: 1 };
const flag = (g, x, z, h = 1.9, w = .62) => { g.box(x, 0, z, .09, h, .09, 'dark'); g.move(FLAG, [x, h - .4, z], g => g.quad([x + .04, h - .44, z], [x + w, h - .44, z], [x + w, h, z], [x + .04, h, z], ['white', 'plain', { ...T, thin: 1 }])); };
const house = (g, x, z, w, h, d, wall, roof, rise = .5, axis = 'x') => { g.box(x, 0, z, w, h, d, wall); g.roof(x, h, z, w, rise, d, roof, { over: .1, axis, gable: wall }); };
const person = (g, x, z, coat, { hat, pole, shield, pack } = {}) => {
    g.move(LEGL, [x + .06, .3, z], g => g.box(x + .07, 0, z, .1, .3, .12, 'dark')); g.move(LEGR, [x - .06, .3, z], g => g.box(x - .07, 0, z, .1, .3, .12, 'dark')); g.box(x, .24, z, .32, .42, .22, coat); g.box(x, .66, z, .21, .2, .2, 'skin2'); g.box(x, .82, z - .01, .25, .1, .25, hat || 'hair1');
    if (pole) g.box(x + .22, 0, z + .05, .06, pole, .06, 'wood'); if (shield) g.box(x - .1, .24, z + .16, .3, .36, .07, shield); if (pack) g.box(x, .36, z - .2, .3, .32, .2, pack);
};
const beast = (g, x, z, coat, { load, rider, neck = .3, high = .5 } = {}) => { g.move(LEGL, [x, .4, z], g => { g.box(x - .1, 0, z + .28, .1, .42, .1, coat); g.box(x + .1, 0, z - .28, .1, .42, .1, coat); }); g.move(LEGR, [x, .4, z], g => { g.box(x + .1, 0, z + .28, .1, .42, .1, coat); g.box(x - .1, 0, z - .28, .1, .42, .1, coat); }); g.box(x, .38, z, .32, .34, .8, coat); g.box(x, high, z + .46, .16, neck, .18, coat); g.box(x, high + neck - .06, z + .56, .18, .18, .34, coat); if (load) { g.box(x - .24, .4, z, .2, .36, .44, load); g.box(x + .24, .4, z, .2, .36, .44, load); } if (rider) { g.box(x, .72, z - .04, .28, .4, .2, rider); g.box(x, 1.12, z - .04, .2, .2, .2, 'skin2'); g.box(x, 1.28, z - .04, .24, .1, .24, 'iron'); } };
const wheel = (g, x, y, z, r) => g.at(x, y, z, 1, 1, g => { g.tube(0, -r, 0, .001, .001, 'dark'); g.beam([0, 0, -.05], [0, 0, .05], r * 1.7, 'dark'); });

// ---- Buildings, by age. Each a function of g, x, z and a number for variety.
const B = {
    tent(g, x, z, v) { g.tube(x, 0, z, .52, 1.0, [['hide', 'hide2', 'bone'][v % 3], 'hide'], { top: .06, sides: 7, turn: v }); g.box(x + .1, 0, z + .42, .2, .42, .12, 'dark'); },
    mud(g, x, z, v) { const c = ['mud', 'plaster', 'ochre'][v % 3], h = .62 + (v % 2) * .22; g.box(x, 0, z, .92, h, .84, [c, 'plaster'], { top: ['sand', 'plaster'] }); if (v % 3 === 1) g.box(x - .18, h, z - .14, .48, .36, .46, [c, 'plaster'], { top: 'sand' }); g.box(x + .1, 0, z + .42, .2, .36, .04, 'dark'); },
    zig(g, x, z) { for (let i = 0; i < 4; i++) g.box(x, i * .34, z, 1.9 - i * .44, .34, 1.9 - i * .44, ['sand', 'brick'], { top: 'mud' }); g.box(x, 1.36, z, .4, .36, .4, 'blue', { top: 'gold' }); g.box(x, 0, z + .9, .36, .9, .5, 'plaster'); },
    timber(g, x, z, v) { house(g, x, z, .95, .5, .8, ['plaster', 'cloth', 'mud'][v % 3], [['thatch', 'tile2', 'slate'][v % 3], v % 3 ? 'tiles' : 'thatch'], .6, v % 2 ? 'x' : 'z'); },
    keep(g, x, z) { g.box(x, 0, z, 1.05, 1.5, 1.05, ['stone', 'blocks'], { top: 'stone3' }); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.tube(x + a * .56, 0, z + b * .56, .27, 1.85, ['stone', 'blocks'], { sides: 6 }); g.tube(x + a * .56, 1.85, z + b * .56, .34, .5, ['slate', 'slates'], { top: 0, sides: 6 }); } },
    chapel(g, x, z) { house(g, x, z, .8, .8, 1.3, ['stone', 'blocks'], ['slate', 'slates'], .6, 'z'); g.box(x, 0, z + .72, .5, 1.5, .46, ['stone', 'blocks']); g.tube(x, 1.5, z + .72, .4, .95, ['tile2', 'slates'], { top: 0, sides: 4, turn: Math.PI / 4 }); },
    town(g, x, z, v) { const c = ['brick', 'plaster', 'ochre', 'linen'][v % 4], h = .8 + (v % 3) * .16; house(g, x, z, .72, h, .86, [c, 'windows'], [v % 2 ? 'tile' : 'slate', 'tiles'], .52, 'z'); g.box(x + .2, h + .1, z - .2, .14, .5, .14, 'brick2'); },
    dome(g, x, z) { g.box(x, 0, z, 1.5, .8, 1.5, ['marble', 'windows'], { top: 'marble' }); g.tube(x, .8, z, .56, .34, ['marble', 'stripes'], { sides: 9 }); g.ball(x, 1.1, z, .58, .62, .58, ['verdigris', 'panels'], { cut: .5, across: 9, down: 3 }); g.box(x, 1.66, z, .1, .34, .1, 'gold'); },
    works(g, x, z, v) { g.box(x, 0, z, 1.5, .72, 1.0, ['brick', 'windows'], { top: 'slate' }); for (let i = 0; i < 3; i++) g.roof(x - .5 + i * .5, .72, z, .5, .26, 1.0, ['slate', 'plain'], { over: 0, axis: 'z' }); g.tube(x + .5, 0, z - .66, .17, 2.3, ['brick2', 'brick'], { top: .12, sides: 7, cap: 'dark' }); g.move(BOB, [0, 0, 0], g => { g.ball(x + .6, 2.6, z - .7, .3, .24, .3, 'smoke', { rough: .3, across: 6, down: 3 }); g.ball(x + .95, 2.95, z - .8, .38, .3, .38, 'smoke', { rough: .3, across: 6, down: 3, seed: 3 }); }); },
    rows(g, x, z, v) { house(g, x, z, 1.2, .8, .7, [v % 2 ? 'brick' : 'brick2', 'windows'], ['slate', 'slates'], .4, 'x'); },
    iron(g, x, z) { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beam([x + a * .5, 0, z + b * .5], [x + a * .16, 1.5, z + b * .16], .15, 'iron'); g.beam([x + a * .16, 1.5, z + b * .16], [x, 3.2, z], .1, 'iron'); } g.box(x, .66, z, .86, .1, .86, 'iron'); g.box(x, 1.45, z, .46, .1, .46, 'iron'); },
    block(g, x, z, v) { const h = 1.3 + (v * 7 % 5) * .34; g.box(x, 0, z, .74, h, .74, [['concrete', 'linen', 'glass'][v % 3], 'windows'], { top: 'concrete2' }); g.box(x - .1, h, z, .3, .16, .3, 'concrete2'); },
    sky(g, x, z, v) { const h = 2.7 + (v % 3) * .5; g.box(x, 0, z, .86, h * .62, .86, ['glass', 'windows'], { top: 'steel' }); g.box(x, h * .62, z, .6, h * .38, .6, ['glass', 'windows'], { top: 'steel' }); g.box(x, h, z, .07, .7, .07, 'steel'); g.box(x, h + .7, z, .1, .1, .1, ['red', 'plain', { glow: .8 }]); },
    green(g, x, z, v) { const h = 1.6 + (v % 3) * .5; for (let y = 0; y < h; y += .55) { g.tube(x, y, z, .48, .4, ['panel', 'windows'], { sides: 8 }); g.tube(x, y + .4, z, .56, .15, ['leaf', 'leaves'], { sides: 8 }); } },
    mill(g, x, z) { g.tube(x, 0, z, .09, 2.5, 'white', { top: .05, sides: 5 }); g.move(SPIN, [x, 2.5, z + .12], g => { for (let i = 0; i < 3; i++) { const a = i * 2.094; g.beam([x, 2.5, z + .12], [x + Math.cos(a) * 1.0, 2.5 + Math.sin(a) * 1.0, z + .12], .09, 'white'); } }); },
    spire(g, x, z, v) { const h = 3 + (v % 3) * .6; g.tube(x, 0, z, .46, h * .7, ['white', 'windows'], { top: .3, sides: 8 }); g.tube(x, h * .7, z, .3, h * .5, 'panel', { top: .03, sides: 8 }); g.tube(x, h * .52, z, .62, .1, ['screen', 'plain', { glow: .3 }], { sides: 10 }); },
    bubble(g, x, z) { g.tube(x, 0, z, .8, .2, 'panel', { sides: 10 }); g.ball(x, .2, z, .74, .7, .74, ['glass', 'cells'], { cut: .5, across: 9, down: 3 }); g.ball(x, .2, z, .4, .4, .4, ['leaf', 'leaves'], { cut: .5, across: 6, down: 3 }); }
};
// What a town of an age is made of: ordinary houses, and what is added from level 3 and level 5.
const KINDS = [[['tent'], null, null], [['mud'], null, 'zig'], [['timber'], 'chapel', 'keep'], [['town'], 'chapel', 'dome'], [['rows', 'town'], 'works', 'iron'], [['block'], 'sky', 'sky'], [['green', 'block'], 'mill', 'sky'], [['spire', 'green'], 'bubble', 'spire']];
const SPOTS = [[-.75, .35], [.8, .5], [-.1, 1.15], [.95, -.6], [-1.0, -.65], [1.55, 1.15], [-1.55, 1.05], [1.8, .1], [-1.85, .15], [.45, -1.35], [-.5, -1.5]];
function town(g, age, level, home, v) {
    const [plain, third, fifth] = KINDS[age - 1], n = Math.min(SPOTS.length, [1, 3, 4, 6, 8, 10][level]), wide = age > 5 ? .92 : 1; const big = level >= 5 && fifth, mid = level >= 3 && third;
    if (big) B[big](g, 0, -.2, v); else if (level > 1 || !home) B[plain[0]](g, 0, -.25, v); if (home) { g.box(.1, 0, 1.0, .5, .08, .5, 'stone2'); g.move(FIRE, [.1, .08, 1.0], g => { g.tube(.1, .08, 1.0, .24, .85, ['fire', 'plain', { glow: 1 }], { top: 0, sides: 5 }); }); }
    const push = big ? 1.35 : 1.08; for (let i = 0, k = 0; k < n && i < SPOTS.length; i++) { if (home && i === 2) continue; const [x, z] = SPOTS[i]; B[mid && k === 1 ? mid : plain[(k + v) % plain.length]](g, x * push * wide, z * push * wide - .1, i * 5 + v); k++; }
    if (age === 3 && level >= 4) for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, r = 2.35 * push; if (i === 4) continue; g.at(Math.cos(a) * r, 0, Math.sin(a) * r * .8, 1 - a / 1.5708, 1, g => g.box(0, 0, 0, 1.02 * push, .42, .2, ['stone', 'blocks'], { top: 'stone3' })); }
    flag(g, big ? -.9 : -.35, big ? 1.35 : .62, big ? 2.2 : 1.9);
}
// ---- What moves, by the way it takes and its age.
const MOVERS = {
    scout(g) { person(g, 0, 0, ['white', 'plain', T], { pole: 1.25, pack: 'hide' }); g.move(FLAG, [.24, 1.05, .05], g => g.quad([.26, 1.02, .05], [.66, 1.02, .05], [.66, 1.3, .05], [.26, 1.3, .05], ['white', 'plain', { ...T, thin: 1 }])); },
    porter(g) { person(g, 0, .45, 'cloth', { pack: 'reed' }); person(g, 0, -.4, 'ochre', { pack: 'hide' }); },
    donkey(g) { person(g, 0, .95, 'cloth', { pole: .9 }); beast(g, 0, 0, 'ash', { load: 'cloth' }); beast(g, 0, -1.25, 'bark', { load: 'reed' }); },
    camel(g) { beast(g, 0, .6, 'pale', { load: 'red', neck: .55, high: .55, rider: 'linen' }); beast(g, 0, -.75, 'hide', { load: 'teal', neck: .55, high: .55 }); },
    wagon(g) { beast(g, 0, 1.0, 'hide2'); g.box(0, .3, -.35, .8, .2, 1.3, 'plank'); g.roof(0, .5, -.35, .8, .5, 1.3, 'linen', { over: .02, axis: 'z', gable: 'linen' }); for (const x of [-.44, .44]) for (const z of [.1, -.8]) g.box(x, .02, z, .1, .44, .44, 'dark'); },
    train(g, { age }) { const c = age > 6 ? 'panel' : age > 5 ? 'navy' : 'ink'; g.box(0, .16, 1.2, .56, .5, 1.1, c); if (age < 6) { g.tube(0, .6, 1.45, .12, .5, 'ink', { sides: 6 }); g.box(0, .6, .85, .6, .4, .5, c); g.move(BOB, [0, 0, 0], g => { g.ball(0, 1.5, 1.1, .3, .24, .34, 'white', { rough: .3, across: 6, down: 3 }); g.ball(.05, 1.75, .55, .36, .28, .4, 'smoke', { rough: .3, across: 6, down: 3, seed: 4 }); }); } else g.box(0, .6, 1.05, .5, .16, .7, 'glass'); for (let i = 0; i < 2; i++) { const z = -.05 - i * 1.25; g.box(0, .18, z, .54, .5, 1.1, i || age > 5 ? ['white', 'plain', T] : 'rust', { top: 'slate' }); } g.box(0, .02, .1, .4, .16, 3.4, 'dark'); },
    canoe(g) { g.slab([[0, 1.0], [.26, .3], [.26, -.5], [0, -1.1], [-.26, -.5], [-.26, .3]].reverse(), 0, .24, 'plank', { top: 'dark' }); g.box(0, .2, -.35, .26, .4, .2, 'cloth'); g.box(0, .6, -.35, .19, .18, .18, 'skin2'); g.box(0, .2, .3, .32, .2, .34, 'reed'); },
    galley(g) { g.slab([[0, 1.25], [.4, .5], [.4, -.8], [.2, -1.15], [-.2, -1.15], [-.4, -.8], [-.4, .5]].reverse(), 0, .36, 'plank', { top: 'pale' }); g.box(0, .34, 0, .09, 1.7, .09, 'dark'); g.quad([-.62, .8, .06], [.62, .8, .06], [.62, 1.85, .06], [-.62, 1.85, .06], ['white', 'plain', { ...T, thin: 1 }]); g.box(0, .36, -.8, .5, .3, .4, 'wood'); },
    ship(g) { g.slab([[0, 1.6], [.42, .8], [.46, -1.0], [.3, -1.3], [-.3, -1.3], [-.46, -1.0], [-.42, .8]].reverse(), 0, .46, 'wood', { top: 'pale' }); g.box(0, .46, -.95, .74, .32, .6, 'plank'); for (const [z, h] of [[.8, 1.9], [-.05, 2.3], [-.85, 1.8]]) { g.box(0, .4, z, .08, h, .08, 'dark'); g.quad([-.56, .8, z + .07], [.56, .8, z + .07], [.44, h * .62, z + .07], [-.44, h * .62, z + .07], ['linen', 'plain', { thin: 1 }]); g.quad([-.42, h * .68, z + .07], [.42, h * .68, z + .07], [.32, h + .2, z + .07], [-.32, h + .2, z + .07], [z === -.05 ? 'white' : 'linen', 'plain', { ...(z === -.05 ? T : {}), thin: 1 }]); } },
    steamer(g) { g.slab([[0, 1.8], [.42, 1.1], [.46, -1.3], [.28, -1.6], [-.28, -1.6], [-.46, -1.3], [-.42, 1.1]].reverse(), 0, .5, 'ink', { top: 'plank' }); g.box(0, .5, -.2, .6, .36, 1.6, ['white', 'windows'], { top: 'linen' }); for (const z of [.2, -.5]) g.tube(0, .8, z, .15, .75, ['white', 'plain', T], { sides: 7, cap: 'ink' }); g.move(BOB, [0, 0, 0], g => { g.ball(0, 1.8, -.1, .3, .22, .34, 'smoke', { rough: .3, across: 6, down: 3 }); g.ball(0, 2.05, -.8, .4, .28, .46, 'ash', { rough: .3, across: 6, down: 3, seed: 5 }); }); },
    freighter(g) { g.slab([[0, 2.0], [.46, 1.3], [.5, -1.7], [.4, -1.9], [-.4, -1.9], [-.5, -1.7], [-.46, 1.3]].reverse(), 0, .46, 'navy', { top: 'rust' }); const c = ['red', 'teal', 'ochre', 'blue', 'white', 'green']; for (let i = 0; i < 4; i++) for (const x of [-.22, .22]) g.box(x, .46, 1.0 - i * .6, .4, .3 + (i * 3 + (x > 0 ? 1 : 0)) % 3 * .22, .52, [c[(i * 2 + (x > 0 ? 1 : 0)) % 6], 'stripes']); g.box(0, .46, -1.45, .8, .95, .36, ['white', 'windows']); },
    biplane(g) { g.box(0, 0, 0, .2, .24, 1.3, 'ochre'); g.box(0, .3, .25, 1.9, .06, .36, ['white', 'plain', T]); g.box(0, -.06, .25, 1.7, .06, .34, ['white', 'plain', T]); g.box(0, .1, -.6, .7, .05, .24, 'ochre'); g.box(0, .1, -.6, .05, .4, .24, 'red'); },
    jet(g) { g.tube(0, 0, 0, .01, .01, 'white'); g.box(0, 0, 0, .26, .26, 2.0, 'white'); g.box(0, .04, 1.08, .18, .18, .3, 'white'); for (const m of [-1, 1]) g.slab(m > 0 ? [[.1, .45], [.1, -.2], [1.35, -.5], [1.35, -.25]].reverse() : [[-.1, -.2], [-.1, .45], [-1.35, -.25], [-1.35, -.5]].reverse(), .06, .06, 'panel'); for (const m of [-1, 1]) g.box(m * .5, -.06, .12, .15, .14, .34, 'steel'); g.box(0, .2, -.86, .06, .46, .3, ['white', 'plain', T]); g.box(0, .14, -.86, .8, .05, .24, 'panel'); },
    truck(g) { g.box(0, .16, .62, .5, .56, .42, ['white', 'plain', T]); g.box(0, .5, .84, .44, .2, .04, 'glass'); g.box(0, .2, -.3, .56, .7, 1.3, 'panel'); for (const x of [-.27, .27]) for (const z of [.6, -.1, -.65]) g.box(x, 0, z, .1, .24, .26, 'ink'); },
    envoy(g) { beast(g, 0, 0, 'white', { rider: ['white', 'plain', T] }); g.box(.2, .8, 0, .05, 1.0, .05, 'wood'); g.move(FLAG, [.22, 1.5, 0], g => g.quad([.24, 1.44, 0], [.7, 1.44, 0], [.7, 1.76, 0], [.24, 1.76, 0], ['white', 'plain', { thin: 1 }])); },
    army1(g) { person(g, -.5, .2, 'hide', { pole: 1.3 }); person(g, .5, .25, 'hide2', { pole: 1.3 }); person(g, 0, -.5, 'cloth', { pole: 1.2 }); flag(g, 0, .45, 1.8); },
    army2(g) { for (const [x, z] of [[-.65, .5], [0, .6], [.65, .5], [-.35, -.4], [.4, -.4]]) person(g, x, z, 'cloth', { hat: 'bronze', pole: 1.35, shield: ['white', 'plain', T] }); flag(g, 0, 0, 2.1, .7); },
    army3(g) { beast(g, 0, .7, 'bark', { rider: ['white', 'plain', T] }); g.box(.2, .7, .9, .05, 1.2, .05, 'wood'); for (const [x, z] of [[-.75, 0], [.75, 0], [-.4, -.7], [.4, -.7]]) person(g, x, z, 'iron', { hat: 'steel', shield: ['white', 'plain', T] }); flag(g, 0, -.2, 2.2, .75); },
    army4(g) { for (const [x, z] of [[-.7, .4], [0, .5], [.7, .4], [-.35, -.35], [.35, -.35]]) person(g, x, z, ['white', 'plain', T], { hat: 'ink', pole: 1.1 }); g.box(0, .22, -1.1, .2, .2, .9, 'gun'); g.box(-.24, .02, -1.2, .08, .44, .44, 'dark'); g.box(.24, .02, -1.2, .08, .44, .44, 'dark'); flag(g, 0, .05, 2.1, .75); },
    army5(g) { for (const x of [-.55, .55]) { g.box(x, .1, .1, .7, .4, 1.3, ['moss', 'sheet']); g.box(x, .5, 0, .44, .26, .56, 'moss'); g.box(x, .56, .6, .09, .09, .8, 'gun'); g.box(x - .3, 0, .1, .16, .3, 1.36, 'ink'); g.box(x + .3, 0, .1, .16, .3, 1.36, 'ink'); } flag(g, 0, -.7, 2.0, .75); },
    raiders(g) { for (const [x, z] of [[-.5, .3], [.45, .45], [0, -.4]]) person(g, x, z, 'leather', { hat: 'red', pole: 1.1 }); }
};
const make = (name, v = 0) => {
    const g = kit(), [kind, a, l, h] = name.split(':'); if (kind === 'town') town(g, +a, +l, h === 'home', v); else MOVERS[kind](g, { age: +a || 1 }); return g.done();
};
export const armyOf = age => age > 4 ? 'army5' : `army${age}`;
export const moverOf = (way, age, dry) => way === 'air' ? age > 5 ? 'jet' : 'biplane' : way === 'rail' ? `train:${age}` : way === 'sea' ? ['canoe', 'galley', 'galley', 'ship', 'steamer', 'freighter', 'freighter', 'freighter'][age - 1] : way === 'river' ? age > 4 ? 'steamer' : age > 1 ? 'galley' : 'canoe' : age > 5 ? 'truck' : age > 3 ? 'wagon' : age > 1 ? dry ? 'camel' : age > 2 ? 'wagon' : 'donkey' : 'porter';

const HEAD = /* glsl */`in vec4 iWhere; uniform mat3 uLean; uniform float uToken; uniform vec3 uFront; ${EARTH}
`, PLACE = /* glsl */`{ vec3 D = iWhere.xyz; float up1 = R + riseOf(textureLod(uShape, mapOf(D), max(uLod, 1.))) + iWhere.w, see = -dot(D, uFront), day = dayAt(D); vec3 at = D * up1 + uLean * (p * uToken * smoothstep(.02, .22, see)); gl_Position = uView * vec4(at, 1.); gl_Position.z -= .0045 * min(1., uToken * 3.); if (see < .02) gl_Position = vec4(2., 2., 2., 1.);
    vLit = T.a * (1. - smoothstep(.25, .6, day)); vColor *= sqrt(mix(vec3(.30, .36, .60), vec3(1.05, 1., .95), day)); }`;
export function createCrowd(px, earth) {
    const base = px.solid({ instanced: true }), group = new THREE.Group(), kinds = new Map(), u = { uLean: { value: new THREE.Matrix3() }, uToken: { value: .3 }, uFront: { value: new THREE.Vector3() }, uShape: earth.uShape, uRelief: earth.uRelief, uLod: earth.uLod, uStill: earth.uStill, uDay: earth.uDay };
    let v = base.vertexShader.replace(/gl_Position\s*=\s*uView\s*\*\s*vec4\(p,\s*1\.\);/, PLACE); if (v === base.vertexShader) console.warn('globe: the shader of pixel.js has changed, the small things of the globe cannot stand on it'); v = v.replace('in vec3 position', HEAD + 'in vec3 position');
    const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: base.fragmentShader, uniforms: { ...base.uniforms, ...u } }); base.dispose(); base.userData.shade?.dispose();
    const kindOf = name => { let k = kinds.get(name); if (k) return k; const m = make(name), cap = 8; k = { name, m, n: 0, cap: 0, data: null, mesh: null }; kinds.set(name, k); grow(k, cap); return k; };
    function grow(k, cap) {
        const data = new Float32Array(cap * 16); if (k.data) data.set(k.data); k.data = data; k.cap = cap; const q = new THREE.InstancedBufferGeometry(), b = new THREE.InstancedInterleavedBuffer(data, 16); b.setUsage(THREE.DynamicDrawUsage); for (const a in k.m.geometry.attributes) q.setAttribute(a, k.m.geometry.attributes[a]); q.setIndex(k.m.geometry.index); ['iAt', 'iLook', 'iTint', 'iWhere'].forEach((n, i) => q.setAttribute(n, new THREE.InterleavedBufferAttribute(b, 4, i * 4)));
        if (k.mesh) { k.mesh.geometry.dispose(); k.mesh.geometry = q; } else { k.mesh = new THREE.Mesh(q, mat); k.mesh.frustumCulled = false; k.mesh.renderOrder = 2; group.add(k.mesh); } k.buffer = b;
    }
    const crowd = {
        group, u, begin() { for (const k of kinds.values()) k.n = 0; },
        put(name, x, y, z, turn, size, seed, walk, r, g, b, lit, alt) { const k = kindOf(name); if (k.n >= k.cap) grow(k, k.cap * 2); const d = k.data; let i = k.n++ * 16; d[i++] = 0; d[i++] = 0; d[i++] = 0; d[i++] = turn; d[i++] = size; d[i++] = 1; d[i++] = seed; d[i++] = walk; d[i++] = r; d[i++] = g; d[i++] = b; d[i++] = lit; d[i++] = x; d[i++] = y; d[i++] = z; d[i] = alt; },
        end() { for (const k of kinds.values()) { k.mesh.visible = k.n > 0; if (k.n) { k.mesh.geometry.instanceCount = k.n; k.buffer.clearUpdateRanges(); k.buffer.addUpdateRange(0, k.n * 16); k.buffer.needsUpdate = true; } } },
        dispose() { for (const k of kinds.values()) { k.mesh.geometry.dispose(); k.m.geometry.dispose(); } mat.dispose(); }
    };
    return crowd;
}
