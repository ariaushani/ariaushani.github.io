// People. Same format as the buildings: `name(g, { v, … })`, standing on y = 0, looking to +z, .67 high. Arms and legs are ARML ARMR LEGL LEGR with their pivots at shoulder and hip.
//
// man woman child old   { v: 0-5 (skin, hair, clothes; child and old: even = male, odd = female), age: 1-8, hold: a tool, carry: a good, dye: 1, still: 1, sit: 1 }
// trader priest scribe leader   { v, age, … }
// soldier   { role: 'line' | 'shot' | 'fast' | 'heavy', age, grade: 0 plain, 1 the better arms of the age, v }        UNIT_LOOK: which model a unit of data/units.js is
//
// hold      basket axe spear (upright) lance (level, for the hunt) pick hoe hammer sickle bow rod crook staff stick club torch scroll tablet paddle jar (on the head)   — in the right hand, so that it works when the arms do
// carry     any good of data/goods.js: a log on the shoulder, a jar on the head, stone in both arms …  (the arms that hold it stay up)
// dye: 1    the main cloth takes the colour of the instance (iTint), so one shape gives a crowd in many colours; DYES[age] has good ones. Without it the clothes have colours of their own. Soldiers always wear the people's colour.
// still: 1  nothing moves (for people on a cart or a boat); sit: 1 sits, legs forward, the seat at y = 0
//
// WORK_TOOL[line of the building] → what to hold there.
// To dress a new age: add its line to CLOTHES. What is missing there is taken from the age before; a new cut goes into CUTS, a new hat into HATS.
import { ARML, ARMR, COLORS, FIRE, LEGL, LEGR } from '../kit.js';
import { S, dot, loft, spike } from './nature.js';

const SKINS = ['skin2', 'skin3', 'skin1', 'skin4', [168, 112, 76], [226, 176, 132]], HAIRS = ['hair1', 'hair1', 'hair2', 'hair1', [58, 38, 34], 'hair3'], soft = c => [c, 'leaves'];
// Walls that lean and go round, and a lid: a skirt, a tunic, a cloak. z0 and z1 push the lower and the upper edge forward.
const AROUND = [[-.5, 1], [.5, 1], [1, .5], [1, -.5], [.5, -1], [-.5, -1], [-1, -.5], [-1, .5]];
const cut = (g, y0, y1, w0, d0, w1, d1, skin, { z0 = 0, z1 = 0, lid = true } = {}) => {
    const P = (w, d, y, z) => AROUND.map(([p, q]) => [p * w / 2, y, z + q * d / 2]), a = P(w0, d0, y0, z0), b = P(w1, d1, y1, z1), s = S(skin), N = AROUND.map(([p, q]) => [p, (w0 - w1) / (y1 - y0) / 2, q]), h = y1 - y0;
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, u = a[i][0] + 1; g.face([a[i], a[j], b[j], b[i]], s, [[u, 0], [u + a[j][0] - a[i][0] || .06, 0], [u + a[j][0] - a[i][0] || .06, h], [u, h]], [N[i], N[j], N[j], N[i]]); } if (lid) g.face(b, s);
};

// Cuts of clothes. `c` main cloth, `t` trim, `k` skin, `n` how far the shoulders lean forward.
export const CUTS = {
    tunic(g, { c, t, n }) { cut(g, .17, .49, .26, .18, .235, .145, c, { z1: n }); cut(g, .30, .335, .262, .18, .258, .175, t, { z0: n * .4, z1: n * .5, lid: false }); },
    kilt(g, { c, t, k, n }) { cut(g, .30, .49, .19, .13, .225, .14, k, { z0: n * .5, z1: n }); cut(g, .15, .33, .27, .19, .21, .15, c, { z1: n * .5 }); cut(g, .30, .335, .226, .166, .22, .16, t, { z1: n * .5, lid: false }); },
    wrap(g, { c, t, k, n }) { cut(g, .15, .49, .27, .19, .23, .145, c, { z1: n }); g.quad([-.118, .36, .098 + n * .6], [-.02, .49, .080 + n], [-.118, .49, .080 + n], [-.118, .42, .085 + n], S(k)); cut(g, .30, .33, .262, .186, .258, .18, t, { z0: n * .4, z1: n * .5, lid: false }); },
    dress(g, { c, t, n }) { cut(g, .07, .33, .30, .22, .19, .14, c, { z1: n * .5, lid: false }); cut(g, .33, .49, .19, .14, .215, .135, c, { z0: n * .5, z1: n }); cut(g, .07, .115, .305, .225, .287, .212, t, { lid: false }); cut(g, .315, .35, .20, .15, .20, .15, t, { z0: n * .5, z1: n * .5, lid: false }); },
    robe(g, { c, t, n }) { cut(g, .03, .49, .31, .23, .23, .15, c, { z1: n }); cut(g, .03, .075, .315, .235, .305, .228, t, { lid: false }); g.quad([-.035, .075, .117], [.035, .075, .117], [.025, .485, .078 + n], [-.025, .485, .078 + n], S(t)); },
    shift(g, { c, n }) { cut(g, .14, .49, .28, .20, .22, .14, c, { z1: n }); }
};
// Hats sit on a head whose top is at y = .655. `c` and `t` as above.
export const HATS = {
    band(g, c) { cut(g, .60, .632, .166, .162, .166, .162, c, { lid: false }); },
    feather(g, c, t) { HATS.band(g, c); spike(g, [.06, .62, -.07], [.10, .84, -.12], .035, soft(t)); },
    plumes(g, c, t) { HATS.band(g, c); for (let i = -2; i < 3; i++) spike(g, [i * .035, .62, -.075], [i * .085, .86 - Math.abs(i) * .04, -.10], .036, soft(i % 2 ? t : 'white')); },
    antlers(g, c) { cut(g, .60, .69, .175, .17, .14, .14, c, { z0: -.01 }); for (const s of [-1, 1]) { spike(g, [s * .05, .67, 0], [s * .17, .87, -.04], .032, soft([222, 196, 150]), 4); spike(g, [s * .11, .77, -.02], [s * .22, .80, .05], .024, soft([222, 196, 150])); } },
    cloth(g, c, t) { cut(g, .595, .68, .178, .175, .15, .15, c, { z0: -.008, z1: -.008 }); g.quad([-.088, .42, -.10], [-.088, .62, -.092], [.088, .62, -.092], [.088, .42, -.10], [Array.isArray(c) ? c[0] : c, 'plain', { thin: 1 }]); cut(g, .597, .625, .182, .18, .18, .178, t, { z0: -.008, z1: -.008, lid: false }); },
    straw(g, c) { g.tube(0, .625, 0, .185, .10, [c, 'thatch'], { sides: 7, top: .03 }); },
    cap(g, c, t) { g.tube(0, .625, -.005, .100, .10, S(c), { sides: 7, top: .055 }); g.tube(0, .612, -.005, .108, .03, S(t), { sides: 7, lid: false }); },
    hood(g, c) { cut(g, .50, .69, .20, .17, .15, .13, c, { z0: -.035, z1: -.03 }); },
    bear(g, c) { cut(g, .56, .71, .21, .19, .17, .19, c, { z0: -.02, z1: 0 }); for (const s of [-1, 1]) dot(g, s * .07, .70, -.02, .07, c); g.box(0, .635, .10, .08, .05, .06, 'ink'); },
    helmet(g, c, t) { g.tube(0, .60, 0, .108, .075, S(c), { sides: 7, lid: false }); g.tube(0, .675, 0, .108, .075, S(c), { sides: 7, top: .015 }); if (t) g.box(0, .70, -.01, .035, .10, .17, t); },
    crown(g, c, t) { g.tube(0, .60, 0, .115, .065, S(c), { sides: 6, top: .125, lid: false }); for (let i = 0; i < 6; i += 1) { const a = i / 6 * 6.283; dot(g, Math.cos(a) * .115, .66, Math.sin(a) * .115, .05, i % 2 ? c : t); } },
    tall(g, c, t) { cut(g, .60, .80, .165, .16, .12, .10, c); cut(g, .60, .64, .172, .168, .168, .162, t, { lid: false }); }
};

const OCHRE = [146, 66, 48]; // hide rubbed with red earth
// What the people of an age wear. Each list goes with `v`. body: a cut; main, trim: cloth; over: a cloak; fur: a collar; sleeves, legs: covered in this; hat: [name, colour, colour]; hair: short long bun braids bald; beard.
export const CLOTHES = {
    1: {
        man: [{ body: 'wrap', main: ['fur', 'hide'], trim: 'bone', beard: 1 }, { body: 'kilt', main: ['pale', 'hide'], trim: 'red' }, { body: 'tunic', main: ['hide2', 'hide'], trim: 'bone', fur: 'fur', beard: 1 }, { body: 'kilt', main: ['straw', 'thatch'], trim: 'red', hat: ['band', 'bone'] }, { body: 'wrap', main: ['cloth', 'hide'], trim: 'leather' }, { body: 'tunic', main: [OCHRE, 'hide'], trim: 'dark', hair: 'long', beard: 1 }],
        woman: [{ body: 'dress', main: [OCHRE, 'hide'], trim: 'bone', hair: 'long' }, { body: 'shift', main: ['cloth', 'hide'], trim: 'bone', hair: 'bun' }, { body: 'dress', main: ['hide2', 'hide'], trim: 'pale', hair: 'braids' }, { body: 'shift', main: ['straw', 'thatch'], trim: 'red', hair: 'bun', hat: ['band', 'red'] }, { body: 'dress', main: ['bone', 'hide'], trim: 'leather', hair: 'long', fur: 'fur' }, { body: 'dress', main: ['fur', 'hide'], trim: 'teal', hair: 'braids' }],
        child: [{ body: 'shift', main: ['fur', 'hide'] }, { body: 'shift', main: ['cloth', 'hide'], hair: 'long' }, { body: 'shift', main: ['hide2', 'hide'] }],
        old: [{ body: 'robe', main: ['fur', 'hide'], trim: 'pale', fur: 'pale', beard: 1 }, { body: 'dress', main: ['hide2', 'hide'], trim: 'bone', hair: 'long', over: ['hide', 'hide'] }],
        trader: [{ body: 'tunic', main: ['ochre', 'hide'], trim: 'leather', hat: ['feather', 'leather', 'teal'], over: ['fur', 'hide'], beard: 1 }], priest: [{ body: 'robe', main: ['bone', 'hide'], trim: 'red', hat: ['antlers', 'fur'], beard: 1 }], scribe: [{ body: 'wrap', main: ['cloth', 'hide'], trim: 'red', hat: ['band', 'red'] }], leader: [{ body: 'robe', main: ['hide2', 'hide'], trim: 'bone', fur: 'bone', hat: ['plumes', 'red', 'orange'], beard: 1 }],
        line: [{ body: 'tunic', main: [OCHRE, 'hide'], trim: 'bone', fur: 'fur', beard: 1 }], shot: [{ body: 'wrap', main: ['cloth', 'hide'], trim: 'dark', hat: ['feather', 'leather', 'white'] }], fast: [{ body: 'kilt', main: ['fur', 'hide'], trim: 'red', hat: ['band', 'red'], hair: 'long' }], heavy: [{ body: 'tunic', main: ['fur', 'hide'], trim: 'dark', over: ['fur', 'hide'], hat: ['bear', 'fur'], hair: 'bald', beard: 1 }]
    },
    2: {
        man: [{ body: 'tunic', main: 'linen', trim: 'red' }, { body: 'kilt', main: 'white', trim: 'ochre' }, { body: 'wrap', main: 'ochre', trim: 'leather', beard: 1 }, { body: 'kilt', main: ['linen', 'stripes'], trim: 'blue' }, { body: 'tunic', main: 'teal', trim: 'linen', hat: ['cloth', 'linen', 'red'] }, { body: 'wrap', main: 'red', trim: 'gold', beard: 1 }],
        woman: [{ body: 'dress', main: 'linen', trim: 'blue', hair: 'long' }, { body: 'dress', main: 'red', trim: 'gold', hair: 'bun' }, { body: 'dress', main: 'teal', trim: 'white', hair: 'braids' }, { body: 'dress', main: 'yellow', trim: 'purple', hair: 'bun', hat: ['band', 'gold'] }, { body: 'dress', main: 'blue', trim: 'linen', hat: ['cloth', 'linen', 'ochre'] }, { body: 'dress', main: 'purple', trim: 'yellow', hair: 'long' }],
        child: [{ body: 'shift', main: 'linen' }, { body: 'shift', main: 'orange', hair: 'long' }, { body: 'shift', main: 'cloth' }],
        old: [{ body: 'robe', main: 'cloth', trim: 'leather', beard: 1 }, { body: 'dress', main: 'navy', trim: 'linen', hat: ['cloth', 'cloth', 'navy'] }],
        trader: [{ body: 'robe', main: ['teal', 'stripes'], trim: 'gold', hat: ['cap', 'red', 'gold'], beard: 1 }], priest: [{ body: 'robe', main: 'white', trim: 'gold', hair: 'bald', over: 'blue' }], scribe: [{ body: 'kilt', main: 'white', trim: 'red', hair: 'long' }], leader: [{ body: 'robe', main: 'purple', trim: 'gold', hat: ['crown', 'gold', 'red'], over: 'red', beard: 1 }],
        line: [{ body: 'tunic', main: 'linen', trim: 'leather', hat: ['cap', 'cloth', 'leather'] }, { body: 'tunic', main: ['bronze', 'tiles'], trim: 'leather', hat: ['helmet', 'bronze', 0], hair: 'bald', beard: 1 }], shot: [{ body: 'kilt', main: 'linen', trim: 'leather', hat: ['band', 0] }], fast: [{ body: 'kilt', main: 'cloth', trim: 'red', hat: ['band', 0], hair: 'long' }], heavy: [{ body: 'tunic', main: ['bronze', 'tiles'], trim: 'dark', hat: ['helmet', 'bronze', 0], hair: 'bald', beard: 1 }]
    }
    // 3 Kingdoms, 4 Sail and science, 5 Industry, 6 Modern world, 7 Space, 8 Many planets: a later wave. Copy the shape of age 2: man woman child old trader priest scribe leader line shot fast heavy.
};
export function wear(age, who, v = 0) { for (let a = age; a > 0; a--) { const l = CLOTHES[a]?.[who]; if (l) return l[v % l.length]; } return CLOTHES[1].man[0]; }
const shade = c => COLORS[c].map(x => x / 278); // the shader makes a dyed cloth 1.15 times brighter
export const DYES = { 1: ['pale', 'hide2', 'cloth', 'fur', 'ochre', 'bone'].map(shade), 2: ['linen', 'ochre', 'red', 'blue', 'teal', 'white', 'yellow', 'orange', 'purple'].map(shade) };

// Tools hang from the right hand (x = -.15, y = .25) and point forward and a little down: when the arm goes up to work, they strike.
const hx = -.15, hy = .25, rod = (g, a, b, w, c, t = .042) => g.beam([hx, hy - a * .34, .03 + a * .94], [hx, hy - b * .34, .03 + b * .94], t, c), out = (k, up = 0) => [hx, hy - k * .34 + up * .94, .03 + k * .94 + up * .34];
const stoneAge = age => age < 2 ? 'stone3' : 'bronze', tip = age => age < 2 ? 'bone' : 'bronze';
export const TOOLS = {
    basket(g, { fill = 'berry' }) { g.tube(hx - .02, .09, .03, .065, .13, ['reed', 'thatch'], { sides: 6, top: .10, cap: S(fill) }); },
    axe(g, { age }) { rod(g, -.12, .34, 0, 'wood'); const p = out(.29), q = out(.29, -.14); g.box(hx, (p[1] + q[1]) / 2 - .05, (p[2] + q[2]) / 2, .045, .13, .11, stoneAge(age)); },
    pick(g, { age }) { rod(g, -.12, .36, 0, 'wood'); spike(g, out(.34), out(.26, -.20), .045, stoneAge(age), 4); spike(g, out(.34), out(.30, .17), .045, stoneAge(age), 4); },
    hoe(g, { age }) { rod(g, -.20, .46, 0, 'wood'); const p = out(.44, -.05); g.box(hx, p[1] - .09, p[2], .11, .11, .035, stoneAge(age)); },
    hammer(g, { age }) { rod(g, -.05, .24, 0, 'wood'); const p = out(.23); g.box(hx, p[1] - .05, p[2], .08, .11, .08, age < 2 ? 'stone' : 'bronze'); },
    sickle(g, { age }) { rod(g, -.05, .10, 0, 'wood'); spike(g, out(.08), out(.26, .06), .04, stoneAge(age), 4); spike(g, out(.24, .05), out(.26, -.14), .035, stoneAge(age), 4); },
    spear(g, { age }) { g.beam([hx - .03, 0, .14], [hx - .03, .88, .14], .036, 'wood'); spike(g, [hx - .03, .87, .14], [hx - .03, 1.04, .14], .045, soft(tip(age)), 4); },
    lance(g, { age }) { rod(g, -.36, .52, 0, 'wood', .036); spike(g, out(.50), out(.68), .045, soft(tip(age)), 4); },
    rod(g) { spike(g, out(-.1), out(.62, .62), .026, 'reed', 4); const p = out(.62, .62); g.quad([hx - .008, 0, p[2] + .02], [hx + .008, 0, p[2] + .02], [hx + .008, p[1], p[2]], [hx - .008, p[1], p[2]], ['white', 'leaves', { thin: 1 }]); },
    crook(g) { g.beam([hx - .03, 0, .14], [hx - .03, .74, .14], .036, 'wood'); g.beam([hx - .03, .74, .14], [hx - .03, .82, .22], .036, 'wood'); spike(g, [hx - .03, .82, .21], [hx - .03, .70, .28], .03, 'wood'); },
    staff(g, { age }) { g.beam([hx - .03, 0, .14], [hx - .03, .80, .14], .036, 'wood'); if (age < 2) { g.box(hx - .03, .80, .14, .09, .08, .08, 'bone'); spike(g, [hx - .03, .80, .14], [hx - .12, .68, .13], .03, soft('teal')); } else g.tube(hx - .03, .80, .14, .065, .08, 'gold', { sides: 6, top: .03 }); },
    stick(g) { g.beam([hx - .01, 0, .13], [hx - .01, .32, .06], .034, 'wood'); },
    club(g) { const P = (k, r) => ({ y: out(k)[1], z: out(k)[2], w: r, h: r }); loft(g, [P(-.10, .022), P(.16, .030), P(.36, .070), P(.44, .040)], ['wood', 'bark'], { sides: 4, x: hx }); for (const [k, u] of [[.33, .06], [.38, -.06]]) spike(g, out(k, u * .8), out(k + .02, u * 2.3), .03, soft('bone')); },
    torch(g) { g.beam([hx - .02, .24, .13], [hx - .02, .54, .16], .042, 'wood'); g.move(FIRE, [hx - .02, .54, .16], g => g.tube(hx - .02, .52, .16, .055, .20, [[255, 160, 60], 'plain', { glow: 1 }], { sides: 5, top: 0 })); g.spot('fire', hx, .7, .3, { r: 3 }); },
    scroll(g) { g.box(-.02, .30, .155, .20, .015, .13, 'linen'); for (const s of [-1, 1]) g.box(-.02 + s * .10, .285, .155, .035, .045, .15, 'pale'); },
    tablet(g) { g.box(-.03, .29, .145, .13, .03, .16, 'clay'); g.beam([.05, .33, .13], [.10, .42, .10], .024, 'reed'); },
    paddle(g) { g.beam([hx + .02, .52, .04], [hx - .10, .10, .16], .034, 'wood'); g.box(hx - .115, -.05, .18, .035, .18, .09, 'pale'); },
    jar(g) { jarOn(g, 'clay'); }
};
const UPRIGHT = new Set(['spear', 'staff', 'crook', 'torch']); // these stand on the ground beside their owner and do not swing
const jarOn = (g, c) => { g.tube(0, .655, 0, .055, .10, S(c), { sides: 7, top: .105, lid: false }); g.tube(0, .755, 0, .105, .07, S(c), { sides: 7, top: .045 }); };
const pan = (g, fill, c = ['reed', 'thatch']) => { g.tube(0, .655, 0, .09, .085, c, { sides: 7, top: .145, cap: S(fill) }); for (let i = 0; i < 4; i++) dot(g, Math.cos(i * 1.6) * .07, .735, Math.sin(i * 1.6) * .07, .075, fill); };
// How a good is carried: [where, how it is drawn]. head: one arm up; front: both arms forward; shoulder: right arm up; back: arms free.
const FRONT = (skin, h = .13) => ['front', g => g.box(0, .32, .19, .24, h, .15, skin)];
export const CARRY = {
    food: ['head', g => pan(g, ['wheat', 'plain'])], wood: ['shoulder', g => { for (const [y, x] of [[.53, -.16], [.53, -.07], [.61, -.12]]) g.beam([x, y, -.34], [x, y, .34], .085, ['bark', 'bark']); }], stone: ['front', g => g.box(0, .30, .19, .22, .15, .17, ['stone', 'rubble'])],
    hides: ['front', g => { g.box(0, .31, .19, .26, .06, .18, ['hide2', 'hide']); g.box(0, .37, .19, .25, .06, .17, ['hide', 'hide']); }], bricks: ['head', g => { g.box(0, .655, 0, .30, .03, .20, 'wood'); g.box(0, .685, 0, .26, .13, .17, ['clay', 'brick']); }], bronze: ['front', g => { for (const [x, y] of [[-.06, .31], [.06, .31], [0, .37]]) g.box(x, y, .19, .10, .055, .18, 'bronze'); }],
    cloth: ['shoulder', g => { g.beam([-.14, .55, -.22], [-.14, .55, .24], .13, ['red', 'stripes']); g.beam([-.05, .58, -.20], [-.05, .58, .22], .09, 'linen'); }], coin: ['front', g => { g.box(0, .31, .18, .20, .10, .13, ['wood', 'planks']); g.box(0, .41, .18, .16, .03, .09, 'gold'); }], iron: FRONT(['iron', 'panels'], .10), tools: FRONT(['wood', 'planks']), luxury: FRONT(['purple', 'stripes']), books: FRONT(['purple', 'planks']),
    any: ['back', g => { g.ball(0, .42, -.15, .15, .17, .11, ['cloth', 'hide'], { across: 6, down: 4 }); g.quad([-.10, .30, .085], [-.07, .30, .085], [-.06, .492, .07], [-.09, .492, .07], 'leather'); }]
};
export const WORK_TOOL = { forage: 'basket', wood: 'axe', stone: 'pick', hunt: 'lance', fish: 'rod', farm: 'hoe', herds: 'crook', kiln: 'hoe', metal: 'pick', tools: 'hammer', weave: 'basket', learn: 'tablet', health: 'basket', faith: 'staff', market: 'basket', harbour: 'rod', carts: 'crook', build: 'hammer', harvest: 'sickle', watch: 'spear', guard: 'spear' };

// One person. `look` is an entry of CLOTHES; everything else as in the list at the top.
export function person(g, { v = 0, age = 2, who = 'man', look = wear(age, who, v), hold, carry, dye, still, sit, skin = SKINS[v % 6], hair = HAIRS[v % 6], build = 1, extra, aim } = {}) {
    const small = who === 'child', aged = who === 'old', n = aged ? .035 : 0, k = skin, load = carry ? CARRY[carry] || CARRY.any : hold === 'jar' ? ['head', g => TOOLS.jar(g)] : null, where = load?.[0] || (hold === 'scroll' || hold === 'tablet' ? 'front' : null), cloth = c => dye || look.team ? ['white', Array.isArray(c) && typeof c[0] === 'string' && c[1] !== 'tiles' ? c[1] : 'plain', { team: 1 }] : c;
    const pole = UPRIGHT.has(hold) && !where, mv = (part, at, fn) => still ? fn(g) : g.move(part, at, fn), sleeve = look.sleeves, leg = look.legs || k; if (aged) hair = 'hair4';
    g.at(0, sit ? -.22 : 0, 0, 0, build * (small ? .70 : aged ? .95 : 1), g => {
        for (const [s, part] of [[1, LEGL], [-1, LEGR]]) { if (sit) { g.box(s * .055, .20, .12, .08, .08, .26, S(leg)); g.box(s * .055, 0, .22, .07, .22, .08, S(leg)); } else mv(part, [s * .055, .26, 0], g => g.box(s * .055, 0, 0, .075, .27, .09, S(leg), { open: true })); }
        CUTS[look.body](g, { c: cloth(look.main), t: look.trim || 'leather', k, n });
        if (look.over) { const c = look.over; cut(g, .20, .50, .28, .035, .25, .03, c, { z0: -.13, z1: -.085 + n }); }
        if (look.fur) cut(g, .435, .505, .285, .195, .24, .16, [look.fur, 'hide'], { z0: n, z1: n });
        // arms: hanging free, or up with a load
        const arm = (s, part) => { if (s < 0 && pole) { g.beam([-.145, .46, n], [-.18, .33, .05], .068, S(sleeve || k)); g.beam([-.18, .33, .05], [-.175, .36, .13], .058, S(k)); TOOLS[hold](g, { age }); return; } const up = where === 'head' && s < 0 || where === 'shoulder' && s < 0, fwd = where === 'front' || aim && s > 0, x = s * .15, c = S(sleeve || k); if (up) { g.beam([s * .12, .46, 0], [s * .19, .60, .02], .07, c); g.beam([s * .19, .60, .02], [s * (where === 'head' ? .09 : .13), .74 - (where === 'shoulder' ? .16 : 0), .02], .06, S(k)); } else if (fwd && aim) { g.beam([.14, .455, 0], [.13, .42, .26], .062, c); aim(g); } else if (fwd) { g.beam([x, .46, 0], [x * .95, .33, .10], .072, c); g.beam([x * .95, .33, .10], [x * .72, .33, .20], .062, S(k)); } else mv(part, [s * .145, .47, n], g => { if (sleeve) { g.box(x, .30, n, .08, .19, .09, c); g.box(x, .24, n, .06, .06, .07, S(k), { open: true }); } else g.box(x, .24, n, .066, .245, .078, c); if (s < 0 && hold && TOOLS[hold] && hold !== 'jar' && where !== 'front') TOOLS[hold](g, { age }); if (extra) extra(g, s); }); };
        arm(1, ARML); arm(-1, ARMR); if (where === 'front' && !load) TOOLS[hold](g, { age });
        // head, a little big, as in all small pictures
        const h = small ? 1.18 : 1; g.at(0, .50 - .50 * h, n * 1.7, 0, h, g => {
            g.tube(0, .48, n * .4, .036, .05, S(k), { sides: 5, lid: false }); g.ball(0, .582, 0, .083, .096, .080, S(k), { across: 8, down: 5 }); for (const s of [-1, 1]) g.quad([s * .034 - .013, .556, .0765], [s * .034 + .013, .556, .0765], [s * .034 + .013, .592, .0765], [s * .034 - .013, .592, .0765], 'ink');
            const style = look.hair || 'short'; if (style !== 'bald') { g.ball(0, .598, -.014, .094, .088, .092, S(hair), { across: 8, down: 3, cut: .5 }); g.ball(0, .574, -.030, .090, style === 'long' ? .10 : .072, .072, S(hair), { across: 8, down: 4 }); if (style === 'long') cut(g, .37, .57, .15, .05, .165, .09, hair, { z0: -.082, z1: -.056, lid: false }); if (style === 'bun') g.ball(0, .655, -.105, .046, .046, .046, S(hair), { across: 6, down: 4 }); if (style === 'braids') for (const s of [-1, 1]) g.beam([s * .088, .60, 0], [s * .10, .38, .05], .042, S(hair)); }
            if (look.beard && who !== 'woman') cut(g, .455, .535, .09, .03, .152, .04, aged ? 'hair4' : hair, { z0: .075, z1: .066, lid: false });
            if (look.hat && where !== 'head') HATS[look.hat[0]](g, team(look.hat[1]), team(look.hat[2]));
        });
        if (load) load[1](g);
    });
}
const team = c => c === 0 ? ['white', 'plain', { team: 1 }] : c;

// A round shield on the left arm, seen from the front.
const discs = (g, y, r, c, rim, boss) => { const n = 8, x = .075, z = .125, P = (q, d) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832 + .4; return [x + Math.cos(a) * q, y + Math.sin(a) * q, z + d]; }), A = P(r, 0), B = P(r * .80, .02), D = P(r, -.03); for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.quad(A[i], A[j], B[j], B[i], S(rim)); g.quad(D[i], D[j], A[j], A[i], S(rim)); } g.face(B, S(c)); g.face(Array.from({ length: 4 }, (_, i) => [x + Math.cos(i * 1.571) * .035, y + Math.sin(i * 1.571) * .035, z + .03]), S(boss)); };
const TEAM = ['white', 'plain', { team: 1 }];
export const models = {
    man(g, o) { person(g, { ...o, who: 'man' }); },
    woman(g, o) { person(g, { ...o, who: 'woman', build: .97 }); },
    child(g, o) { person(g, { ...o, who: 'child' }); },
    old(g, o) { person(g, { hold: 'stick', ...o, who: 'old' }); },
    trader(g, { v = 0, age = 2, carry = 'any', hold = 'stick', ...o }) { person(g, { ...o, v, age, look: wear(age, 'trader', v), carry, hold }); if (carry === 'any') g.box(0, .56, -.16, .26, .09, .12, ['red', 'stripes']); },
    priest(g, { v = 0, age = 2, hold = 'staff', ...o }) { person(g, { ...o, v, age, look: wear(age, 'priest', v), hold }); },
    scribe(g, { v = 0, age = 2, hold = age < 2 ? 'staff' : 'tablet', ...o }) { person(g, { ...o, v, age, look: wear(age, 'scribe', v), hold }); },
    leader(g, { v = 0, age = 2, hold = 'staff', ...o }) { person(g, { ...o, v, age, look: wear(age, 'leader', v), hold, build: 1.08 }); },
    soldier(g, { v = 0, age = 2, role = 'line', grade = 0, ...o }) {
        const look = wear(age, role, role === 'line' ? grade : v), arms = { line: 'spear', fast: 'lance', heavy: age < 2 ? 'club' : 'axe' }[role];
        person(g, { ...o, v, age, look, build: role === 'heavy' ? 1.14 : 1, hold: arms, extra: role === 'fast' && ((g, s) => { if (s > 0) for (const z of [.02, .08]) g.beam([.17, .20, z - .30], [.17, .30, z + .34], .028, soft('wood')); }),
            aim: role === 'shot' && (g => { const x = .13, c = soft(age < 2 ? 'dark' : 'leather'); g.beam([x, .30, .28], [x, .56, .28], .038, c); spike(g, [x, .31, .29], [x, .08, .15], .024, c, 4); spike(g, [x, .55, .29], [x, .78, .15], .024, c, 4); g.quad([x - .008, .09, .155], [x + .008, .09, .155], [x + .008, .77, .155], [x - .008, .77, .155], ['white', 'leaves', { thin: 1 }]); }) });
        const b = role === 'heavy' ? 1.14 : 1; if (role === 'line' && age >= 2 && grade) { g.quad([-.045, .12, .16], [.215, .12, .13], [.215, .53, .13], [-.045, .53, .16], TEAM); g.box(.085, .12, .125, .27, .42, .03, 'bronze'); g.box(.085, .29, .155, .08, .08, .03, 'gold'); } else if (role === 'line' || role === 'heavy' && age >= 2) discs(g, .33 * b, .15 * b, TEAM, age < 2 ? 'hide2' : 'bronze', age < 2 ? 'bone' : 'bronze');
        if (role === 'shot') { g.box(.03, .33, -.12, .09, .24, .08, ['leather', 'hide']); for (const x of [0, .03, .06]) spike(g, [x, .56, -.12], [x, .66, -.12], .02, soft('white')); }
        if (role === 'fast' || role === 'shot') cut(g, .36, .40, .245, .165, .24, .16, TEAM, { lid: false }); if (role === 'heavy') cut(g, .33 * b, .37 * b, .32, .225, .315, .22, TEAM, { lid: false });
    }
};
// Which picture belongs to a unit of data/units.js: [model, what to pass, how many of them stand for one unit]. chariot and ram are in vehicles.js.
export const UNIT_LOOK = { u_spears: ['soldier', { role: 'line', age: 2, grade: 0 }, 5], u_archers: ['soldier', { role: 'shot', age: 2 }, 5], u_spearline: ['soldier', { role: 'line', age: 2, grade: 1 }, 5], u_chariot: ['chariot', {}, 2], u_ram: ['ram', {}, 1],
    u_howitzer: ['howitzer', {}, 1], u_armouredcar: ['armouredcar', {}, 1], u_landship: ['landship', {}, 1], u_mechanised: ['troopcarrier', {}, 1], u_rocketgun: ['rocketgun', {}, 1], u_tank: ['tank', {}, 1],
    u_warship: ['warship', {}, 1], u_ironclad: ['ironclad', {}, 1], u_carrier: ['carrier', {}, 1] };
