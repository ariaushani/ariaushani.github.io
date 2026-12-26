// Boats, carts and what pulls them. Same format as the buildings: `name(g, { v, … })`, middle at 0, 0, going towards +z. Boats float: y = 0 is the water, and what is below it is hidden.
// Wheels are ROLL, legs LEGL LEGR, oars and paddles move with the legs, all driven by `stride`. Sails are FLAG. The sail and the shields take the people's colour.
//
// load: a good of data/goods.js that lies on it (none if left out, 'any' for mixed goods)     crew: 0 leaves it empty (1 is the default)     age: how the crew is dressed
//
// canoe { v, crew: 0-2 }   raft { load, crew }   riverboat { load, crew }   tradeship { load, crew }   warship { crew }      boat: the same as canoe      ship { v, age }: what an age sends out to trade
// sled { load, pull: 'man' | 'dogs' | 0 }   packdonkey { v, load, lead: 1 }   oxcart { v, load, oxen: 2 | 1, crew }   chariot { v, crew }   ram { v }
// heap { load, v }: the same goods on the ground, one square, for yards and markets
//
// goods(g, x, y, z, w, d, good) puts a load of that size anywhere.
import { FLAG, LEGL } from '../kit.js';
import { S, animals, loft, spike, wheel } from './nature.js';
import { person, wear } from './folk.js';

const TEAM = ['white', 'plain', { team: 1 }], bark = ['bark', 'bark'], plank = ['wood', 'planks'];
const sack = (g, x, y, z, c = 'cloth', r = .12) => g.ball(x, y + r * .8, z, r, r, r * .9, S(c), { across: 5, down: 3 });
const jar = (g, x, y, z, k = 1, c = 'clay') => { g.tube(x, y, z, .055 * k, .13 * k, S(c), { top: .10 * k, sides: 6, lid: false }); g.tube(x, y + .13 * k, z, .10 * k, .09 * k, S(c), { top: .045 * k, sides: 6 }); };
export function goods(g, x, y, z, w, d, good = 'any') {
    const L = w * .5, D = d * .5; const rows = (n, m, fn) => { for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) fn(x - L + (i + .5) * w / n, z - D + (j + .5) * d / m, i + j * n); }, many = (k, size) => Math.max(1, Math.round(k / size));
    if (good === 'wood') { const n = many(w, .15); for (let r = 0; r < 2; r++) for (let i = 0; i < n - r; i++) g.beam([x + (i - (n - 1 - r) / 2) * .145, y + .07 + r * .12, z - D * .96], [x + (i - (n - 1 - r) / 2) * .145, y + .07 + r * .12, z + D * .96], .135, bark); }
    else if (good === 'stone') rows(many(w, .30), many(d, .34), (a, b, i) => { g.box(a, y, b, .24, .16 + (i % 2) * .05, .26, ['stone', 'rubble']); }); else if (good === 'hides') for (let i = 0; i < 4; i++) g.box(x + (i % 2 ? .02 : -.02), y + i * .055, z, w * (.95 - i * .06), .055, d * (.9 - i * .04), [i % 2 ? 'hide' : 'hide2', 'hide']);
    else if (good === 'bricks') { g.box(x, y, z, w * .92, .17, d * .92, ['clay', 'brick']); g.box(x, y + .17, z - d * .08, w * .72, .12, d * .6, ['clay', 'brick']); } else if (good === 'bronze' || good === 'iron') rows(many(w, .17), many(d, .30), (a, b, i) => { g.box(a, y, b, .13, .07, .25, good === 'iron' ? 'iron' : 'bronze'); if (i % 2) g.box(a, y + .07, b, .12, .06, .22, good === 'iron' ? 'iron' : 'gold'); });
    else if (good === 'cloth' || good === 'luxury') { const c = good === 'cloth' ? ['red', 'linen', 'teal', 'yellow', 'blue'] : ['purple', 'pink', 'gold', 'teal', 'purple'], n = many(w, .16); for (let i = 0; i < n; i++) g.beam([x + (i - (n - 1) / 2) * .16, y + .08, z - D * .92], [x + (i - (n - 1) / 2) * .16, y + .08, z + D * .92], .15, [c[i % 5], 'stripes']); for (let i = 0; i < n - 1; i++) g.beam([x + (i - (n - 2) / 2) * .16, y + .21, z - D * .8], [x + (i - (n - 2) / 2) * .16, y + .21, z + D * .8], .14, [c[(i + 2) % 5], 'stripes']); }
    else if (good === 'coin') { g.box(x, y, z, w * .6, .18, d * .4, plank); g.box(x, y + .18, z, w * .5, .04, d * .3, 'gold'); jar(g, x - L * .5, y, z + D * .7, 1); jar(g, x + L * .5, y, z + D * .7, 1, 'ochre'); }
    else if (good === 'food') rows(many(w, .24), many(d, .26), (a, b, i) => i % 3 === 1 ? jar(g, a, y, b, 1.05) : sack(g, a, y, b, i % 2 ? 'cloth' : 'wheat', .125)); else rows(many(w, .26), many(d, .28), (a, b, i) => i % 3 === 0 ? g.box(a, y, b, .21, .20, .21, plank) : i % 3 === 1 ? sack(g, a, y, b) : jar(g, a, y, b, 1.1, i % 2 ? 'clay' : 'ochre'));
}
// A hull: rings from stern to bow [z, half width above, y above, half width at the water, y below], a dark inside and a floor.
const hull = (g, rings, skin, { inside = 'dark', floor = 'pale', rim = 'plank', deck = .5, wide = .045 } = {}) => {
    const s = S(skin), i2 = S(inside), r2 = S(rim); for (let k = 0; k < rings.length - 1; k++) {
        const [z0, w0, t0, b0, y0] = rings[k], [z1, w1, t1, b1, y1] = rings[k + 1], v0 = Math.max(0, w0 - wide), v1 = Math.max(0, w1 - wide), f0 = y0 + (t0 - y0) * deck, f1 = y1 + (t1 - y1) * deck, m0 = b0 + (v0 - b0) * deck, m1 = b1 + (v1 - b1) * deck;
        g.quad([b1, y1, z1], [b0, y0, z0], [w0, t0, z0], [w1, t1, z1], s); g.quad([-b0, y0, z0], [-b1, y1, z1], [-w1, t1, z1], [-w0, t0, z0], s);
        g.quad([m0, f0, z0], [m1, f1, z1], [v1, t1, z1], [v0, t0, z0], i2); g.quad([-m1, f1, z1], [-m0, f0, z0], [-v0, t0, z0], [-v1, t1, z1], i2);
        g.quad([v1, t1, z1], [w1, t1, z1], [w0, t0, z0], [v0, t0, z0], r2); g.quad([-w1, t1, z1], [-v1, t1, z1], [-v0, t0, z0], [-w0, t0, z0], r2); g.quad([-m1, f1, z1], [m1, f1, z1], [m0, f0, z0], [-m0, f0, z0], S(floor));
    } const [z, w, t, b, y] = rings[0]; if (w > .03) g.quad([-w, t, z], [w, t, z], [b, y, z], [-b, y, z], s);
};
// A square sail full of wind, with its mast, yard and ropes.
const sail = (g, z, y0, y1, w0, w1, top, skin = ['white', 'stripes', { team: 1 }]) => {
    g.beam([0, 0, z], [0, top, z], .065, bark); g.beam([-w1 - .06, y1 + .02, z + .03], [w1 + .06, y1 + .02, z + .03], .05, 'bark'); const n = 4, P = (u, q) => { const w = w0 + (w1 - w0) * q; return [w * (u * 2 - 1), y0 + (y1 - y0) * q, z + .05 + .22 * Math.sin(Math.PI * Math.min(1, .25 + u * .5)) * (1 - (u * 2 - 1) ** 2) * (1 - (q * 1.2 - .5) ** 2)]; };
    g.move(FLAG, [0, y0, z], g => { for (let q = 0; q < 2; q++) for (let i = 0; i < n; i++) g.quad(P(i / n, q / 2), P((i + 1) / n, q / 2), P((i + 1) / n, (q + 1) / 2), P(i / n, (q + 1) / 2), [skin[0], skin[1], { ...skin[2], thin: 1 }]); }); for (const s of [-1, 1]) g.quad([s * w0 * .8, y0 - .2, z - .5], [s * w0 * .8 + .02, y0 - .2, z - .5], [.012, top - .04, z], [-.012, top - .04, z], ['reed', 'leaves', { thin: 1 }]);
};
const oar = (g, s, z, x, y, l, part) => { const q = (g) => { g.beam([s * x, y, z], [s * (x + l), y - l * .62, z], .035, 'pale'); g.box(s * (x + l), y - l * .62 - .05, z, .05, .10, .07, 'pale'); }; if (part) g.move(part, [s * x, y, z], q); else q(g); };
const steer = (g, s, z, x, y) => { g.beam([s * x, y + .22, z + .06], [s * (x + .16), y - .42, z - .22], .045, 'wood'); g.box(s * (x + .17), y - .52, z - .25, .04, .20, .12, 'pale'); };
const crewman = (g, x, y, z, turn, o) => g.at(x, y, z, turn, 1, g => person(g, { age: 2, ...o }));

export const models = {
    canoe(g, { v = 0, crew = 1, age = 1, load = 0 }) {
        const c = [['wood', 'bark'], ['hide2', 'hide'], ['reed', 'thatch']][v]; hull(g, [[-.78, .015, .24, .01, .06], [-.50, .13, .13, .09, -.10], [0, .19, .10, .13, -.12], [.50, .13, .13, .09, -.10], [.80, .015, .27, .01, .06]], c, { inside: 'dark', floor: 'dark', rim: v ? 'pale' : 'plank', deck: .25, wide: .03 });
        for (const z of [-.32, .32]) g.box(0, .05, z, .26, .03, .08, 'pale'); if (crew) crewman(g, 0, .06, -.34, 0, { v: v * 2, age, sit: 1, hold: 'paddle' }); if (crew > 1) crewman(g, 0, .06, .30, 0, { v: v + 1, age, sit: 1, hold: 'paddle', who: 'woman' }); if (load) goods(g, 0, .0, .10, .22, .34, load);
    },
    raft(g, { crew = 1, age = 1, load = 0, v = 0 }) { for (let i = 0; i < 6; i++) { const x = (i - 2.5) * .165, l = .70 + (i * 7 % 3) * .05; g.beam([x, .02, -l], [x, .02, l], .165, bark); g.box(x, -.04, l + .003, .12, .12, .01, 'pale'); } for (const z of [-.46, .46]) g.beam([-.50, .11, z], [.50, .11, z], .06, 'wood'); if (load) goods(g, 0, .12, .16, .62, .52, load); if (crew) { crewman(g, .10, .10, -.50, 0, { v, age, still: 1, hold: undefined }); g.beam([-.06, .98, -.40], [-.34, -.30, -.62], .04, 'pale'); } },
    riverboat(g, { crew = 1, age = 2, load = 0, v = 0 }) {
        hull(g, [[-1.22, .03, .62, .02, .40], [-.92, .15, .30, .08, .02], [-.50, .30, .17, .20, -.14], [.10, .33, .14, .22, -.16], [.62, .24, .20, .14, -.10], [1.0, .09, .42, .05, .10], [1.16, .02, .66, .01, .46]], ['straw', 'thatch'], { inside: 'reed', floor: 'plank', rim: 'reed', deck: .45 }); for (const z of [-.72, .78]) g.box(0, .20, z, .36, .05, .06, 'red'); sail(g, .18, .42, 1.42, .50, .44, 1.62); if (load) goods(g, 0, .02, -.30, .40, .56, load); else { g.box(0, .02, -.30, .36, .24, .44, ['reed', 'thatch']); g.roof(0, .26, -.30, .38, .12, .46, ['straw', 'thatch'], { axis: 'z', over: .03 }); } steer(g, 1, -.86, .14, .34); if (crew) { crewman(g, 0, .08, -.80, 0, { v: 1 + v, age, still: 1 }); crewman(g, 0, .02, .66, 0, { v: 3 + v, age, still: 1, hold: 'stick' }); }
    },
    tradeship(g, { crew = 1, age = 2, load = 'any', v = 0 }) {
        hull(g, [[-1.62, .10, .82, .03, .30], [-1.30, .30, .58, .16, -.08], [-.70, .46, .40, .32, -.20], [.10, .50, .36, .36, -.22], [.85, .40, .42, .24, -.18], [1.36, .18, .62, .08, -.02], [1.58, .04, .86, .02, .34]], ['wood', 'planks'], { inside: 'bark', floor: plank, rim: 'pale', deck: .62, wide: .05 });
        loft(g, [{ y: .78, z: -1.60, w: .06, h: .06 }, { y: 1.08, z: -1.72, w: .045, h: .05 }, { y: 1.20, z: -1.58, w: .03, h: .035 }], 'red', { sides: 4 }); loft(g, [{ y: .78, z: 1.54, w: .05, h: .06 }, { y: 1.14, z: 1.70, w: .05, h: .06 }, { y: 1.18, z: 1.86, w: .035, h: .04 }], 'red', { sides: 4 }); for (const s of [-1, 1]) { g.quad([s * .285, .30, 1.10 + .10 * s], [s * .285, .30, 1.10 - .10 * s], [s * .325, .44, 1.10 - .10 * s], [s * .325, .44, 1.10 + .10 * s], 'white'); g.quad([s * .30, .33, 1.10 + .04 * s], [s * .30, .33, 1.10 - .04 * s], [s * .328, .42, 1.10 - .04 * s], [s * .328, .42, 1.10 + .04 * s], 'ink'); steer(g, s, -1.20, .32, .58); for (let i = 0; i < 6; i++) g.box(s * .47, .36, -.80 + i * .28, .03, .16, .03, 'pale'); g.beam([s * .47, .53, -.84], [s * .47, .53, .64], .035, 'pale'); }
        sail(g, .16, .72, 2.02, .86, .74, 2.34); if (load) { goods(g, 0, .14, -.46, .66, .62, load); goods(g, 0, .14, .66, .52, .42, load); } if (crew) { crewman(g, .05, .30, -1.24, 0, { v: 2 + v, age, still: 1 }); crewman(g, 0, .22, 1.12, 0, { v: 1 + v, age, still: 1 }); crewman(g, -.30, .14, .02, 3, { v: 4, age, still: 1 }); }
    },
    warship(g, { crew = 1, age = 2, v = 0 }) {
        hull(g, [[-1.78, .06, .92, .02, .46], [-1.46, .20, .52, .09, .0], [-.90, .34, .34, .22, -.16], [.20, .37, .32, .25, -.18], [1.0, .30, .34, .17, -.14], [1.50, .15, .46, .06, -.08], [1.66, .05, .62, .03, .06]], ['dark', 'planks'], { inside: 'bark', floor: plank, rim: 'red', deck: .55 });
        loft(g, [{ y: .02, z: 1.42, w: .10, h: .10 }, { y: .02, z: 1.80, w: .07, h: .07 }, { y: .02, z: 2.04, w: .02, h: .05 }], 'bronze', { sides: 4 }); loft(g, [{ y: .88, z: -1.76, w: .05, h: .06 }, { y: 1.24, z: -1.80, w: .06, h: .07 }, { y: 1.34, z: -1.56, w: .03, h: .05 }], TEAM, { sides: 4 }); loft(g, [{ y: .56, z: 1.62, w: .05, h: .05 }, { y: .98, z: 1.66, w: .035, h: .05 }], 'red', { sides: 4 });
        for (const s of [-1, 1]) { g.quad([s * .215, .20, 1.26 + .09 * s], [s * .215, .20, 1.26 - .09 * s], [s * .255, .34, 1.26 - .09 * s], [s * .255, .34, 1.26 + .09 * s], 'white'); g.quad([s * .235, .23, 1.26 + .035 * s], [s * .235, .23, 1.26 - .035 * s], [s * .26, .32, 1.26 - .035 * s], [s * .26, .32, 1.26 + .035 * s], 'ink'); for (let i = 0; i < 7; i++) { const z = -.98 + i * .29; oar(g, s, z, .34, .28, .52, LEGL); g.box(s * .385, .27, z + .145, .03, .19, .19, i % 2 ? 'bronze' : TEAM); } steer(g, s, -1.34, .22, .56); }
        sail(g, .10, .84, 1.66, .66, .60, 1.88); if (crew) { crewman(g, 0, .28, -1.28, 0, { v: 2 + v, age, still: 1, look: wear(age, 'leader'), hold: undefined }); for (const [x, z, q] of [[-.14, .74, 1], [.14, .98, 2], [.12, -.62, 0]]) crewman(g, x, .16, z, 0, { v: q, age, still: 1, look: wear(age, 'line', 1), hold: 'spear' }); }
    },
    chariot(g, { v = 0, crew = 1, age = 2 }) {
        const z = -.58; for (const s of [-1, 1]) wheel(g, s * .36, .27, z, .27, { out: s, wide: .06, spokes: 3, skin: 'gold', rim: 'red' }); g.beam([-.36, .27, z], [.36, .27, z], .05, 'dark'); g.box(0, .27, z + .04, .56, .04, .44, plank); const P = [[-.29, -.14], [-.27, .16], [-.13, .27], [.13, .27], [.27, .16], [.29, -.14]]; for (let i = 0; i < 5; i++) { const [a, b] = P[i], [c, d] = P[i + 1], h = [.24, .36, .40, .36, .24][i]; g.quad([a, .30, z + b], [c, .30, z + d], [c, .30 + h, z + d], [a, .30 + h, z + b], ['white', 'plain', { team: 1, thin: 1 }]); g.beam([a, .30 + h, z + b], [c, .30 + h, z + d], .035, 'gold'); }
        g.beam([0, .30, z + .2], [0, .62, .52], .05, 'bark'); g.beam([-.30, .66, .56], [.30, .66, .56], .05, 'gold'); for (const s of [-1, 1]) g.at(s * .18, 0, .42, 0, 1, g => { animals.horse(g, { v: v === 1 ? 2 : s > 0 ? 0 : v }); spike(g, [0, .92, .40], [0, 1.12, .34], .05, ['white', 'leaves', { team: 1 }], 4); }); for (const s of [-1, 1]) g.quad([s * .05 - .008, .80, z + .28], [s * .05 + .008, .80, z + .28], [s * .16 + .008, .82, .82], [s * .16 - .008, .82, .82], ['leather', 'leaves', { thin: 1 }]);
        if (crew) { crewman(g, -.12, .31, z + .06, 0, { v: 1, age, still: 1, look: wear(age, 'fast'), carry: 'none' }); crewman(g, .14, .31, z - .04, 0, { v: 0, age, still: 1, look: { ...wear(age, 'line', 1), body: 'kilt', main: 'linen' }, aim: archer }); }
    },
    ram(g, { v = 0, crew = 1, age = 2 }) {
        for (const s of [-1, 1]) for (const z of [-.62, .62]) wheel(g, s * .52, .22, z, .22, { out: s, wide: .09, sides: 9 }); for (const s of [-1, 1]) { g.beam([s * .42, .26, -1.0], [s * .42, .26, 1.0], .10, 'wood'); for (const z of [-.84, 0, .84]) g.beam([s * .42, .26, z], [s * .30, 1.02, z], .07, 'wood'); } for (const z of [-.94, .94]) g.beam([-.42, .30, z], [.42, .30, z], .08, 'wood');
        g.roof(0, .92, 0, .80, .42, 1.80, [v === 1 ? 'cloth' : 'hide2', 'hide'], { axis: 'z', over: .12, gable: plank }); for (const z of [-.5, .5]) for (const s of [-1, 1]) g.quad([s * .13 - .015, .56, z], [s * .13 + .015, .56, z], [s * .13 + .015, 1.0, z], [s * .13 - .015, 1.0, z], ['reed', 'plain', { thin: 1 }]); loft(g, [{ y: .56, z: -1.05, w: .12, h: .12 }, { y: .56, z: 1.12, w: .13, h: .13 }], bark); loft(g, [{ y: .56, z: 1.08, w: .16, h: .16 }, { y: .56, z: 1.30, w: .16, h: .16 }, { y: .57, z: 1.46, w: .07, h: .09 }], 'bronze'); g.move(FLAG, [0, 1.5, -.9], g => g.quad([0, 1.42, -.9], [.40, 1.46, -.9], [.40, 1.64, -.9], [0, 1.68, -.9], ['white', 'plain', { team: 1, thin: 1 }])); g.beam([0, 1.3, -.9], [0, 1.72, -.9], .04, 'bark');
        if (crew) for (const [x, z, q] of [[-.66, -.30, 0], [.66, -.30, 1], [-.66, .30, 3], [.66, .30, 2]]) g.at(x, 0, z, 0, 1, g => person(g, { v: q, age, look: wear(age, 'line', 0) }));
    }
};
const archer = g => { g.beam([.13, .30, .28], [.13, .56, .28], .038, ['dark', 'leaves']); spike(g, [.13, .31, .29], [.13, .08, .15], .024, ['dark', 'leaves'], 4); spike(g, [.13, .55, .29], [.13, .78, .15], .024, ['dark', 'leaves'], 4); };
models.boat = models.canoe;
// What an age sends out to trade over the water: v = 0-2.
models.ship = (g, { v = 0, age = 2, ...o }) => age < 2 ? v === 1 ? models.raft(g, { v, age, load: 'hides', ...o }) : models.canoe(g, { v, age, load: v ? 'stone' : 'hides', ...o }) : v === 1 ? models.riverboat(g, { v, age, load: 'food', ...o }) : models.tradeship(g, { v, age, load: v ? 'cloth' : 'any', ...o });
