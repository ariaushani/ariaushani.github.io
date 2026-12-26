// Buildings of the seventh age: white and glass, a garden on every ledge, clean machines. And the first base on the Moon.
// A model stands on y = 0 with its middle at 0, 0, fills the footprint in the content file and faces +z. `v` is 0, 1 or 2: three looks of the same thing.
// On other worlds `on` says which: moon (the default), mars, belt, europa. It gives the colour of the dust that is heaped against the walls.
//
// Shapes that others may use: oval, soft, tower, green, tree, flagpole, panel, glow.
import * as KIT from '../kit.js';
import { flames } from './age1.js';
import { S, animals, stone } from './nature.js';
const { BOB, FLAG, SPIN, STILL, SWAY } = KIT, TURN = KIT.TURN ?? STILL;

const T2 = Math.PI * 2, by = (n, m = 0) => { const s = Math.sin(n * 127.1 + m * 311.7 + 1.7) * 43758.5453; return s - Math.floor(s); };
export const ring = (n, fn, off = 0) => { for (let i = 0; i < n; i++) { const a = i / n * T2 + off; fn(Math.cos(a), Math.sin(a), i, a); } };
export const glow = (c, k = 1) => [c, 'plain', { glow: k }], TEAM = ['white', 'plain', { team: 1 }];
export const WHITE = ['white', 'panels'], ROWS = ['white', 'windows'], PANE = ['night', 'windows'], GLASS = [[128, 186, 204], 'cells'], LEAF = ['leaf', 'leaves'], FL = .4375; // the height of one row of windows
// Outlines for g.slab, against the clock seen from above: a round one, and one with soft corners (k steps to a corner).
export const oval = (rx, rz = rx, n = 16, x = 0, z = 0, off = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * T2 + off; return [x + Math.cos(a) * rx, z - Math.sin(a) * rz]; });
export const soft = (w, d, r = .2, x = 0, z = 0, k = 1) => { const out = []; for (let q = 0; q < 4; q++) for (let i = 0; i <= k; i++) { const a = (q + i / k) * Math.PI / 2; out.push([x + (q === 0 || q === 3 ? 1 : -1) * (w / 2 - r) + Math.cos(a) * r, z + (q < 2 ? -1 : 1) * (d / 2 - r) - Math.sin(a) * r]); } return out; };
// Plants in a trough, a small round tree, a flag on a white pole.
export const green = (g, x, y, z, w, h, d, c = 'leaf') => g.move(SWAY, [x, y, z], g => g.box(x, y, z, w, h, d, S([c, 'leaves'].flat().length > 2 ? [c, 'leaves'] : [c, 'leaves'])));
export const tree = (g, x, y, z, h = .8, c = 'leaf', seed = 1) => { g.tube(x, y, z, .05 * h, .5 * h, ['bark', 'bark'], { sides: 4, lid: false }); g.move(SWAY, [x, y + .3 * h, z], g => g.ball(x, y + .68 * h, z, .36 * h, .32 * h, .36 * h, [c, 'leaves'], { rough: .28, seed, across: 6, down: 3 })); };
export const flagpole = (g, x, y, z, h = 1.2, w = .36, c = null) => { g.beam([x, y, z], [x, y + h, z], .04, 'white'); g.move(FLAG, [x, y, z], g => g.quad([x, y + h - .26, z], [x + w, y + h - .24, z], [x + w, y + h - .02, z], [x, y + h, z], c ? [c, 'plain', { thin: 1 }] : ['white', 'plain', { team: 1, thin: 1 }])); };
// A tower: windows with a white ledge under every floor. `out` is how far the ledges stand out.
export const tower = (g, x, z, w, d, n, { r = .2, out = .14, y = 0, k = 1, skin = ROWS, edge = 'white', every = 1 } = {}) => { g.slab(soft(w, d, r, x, z, k), y, n * FL, skin); for (let i = every; i <= n; i += every) g.slab(soft(w + out * 2, d + out * 2, r + out * .6, x, z, k), y + i * FL - .05, .06, edge); return y + n * FL + .01; };
// A sheet of solar cells, tilted; it stands on one leg.
export const panel = (g, x, y, z, w, d, tilt = .5, { back = 'steel', leg = 1 } = {}) => { const h = Math.sin(tilt) * d / 2, q = Math.cos(tilt) * d / 2; if (leg) g.beam([x, 0, z], [x, y, z], .06, 'steel'); g.quad([x - w / 2, y - h, z + q], [x + w / 2, y - h, z + q], [x + w / 2, y + h, z - q], [x - w / 2, y + h, z - q], ['solar', 'cells']); g.quad([x + w / 2, y - h - .02, z + q], [x - w / 2, y - h - .02, z + q], [x - w / 2, y + h - .02, z - q], [x + w / 2, y + h - .02, z - q], back); };

export const models = {
    // The hall of all peoples: a glass drum between white fins, a ring of flags, and the old fire in the middle of the square.
    worldassembly(g) {
        g.slab(soft(3.9, 3.9, .7, 0, 0, 2), 0, .1, ['marble', 'blocks']); g.slab(oval(1.62, 1.62, 16, 0, -.45), .1, .1, ['marble', 'blocks']); g.slab(oval(1.3, 1.3, 16, 0, -.45), .2, .875, PANE);
        ring(16, (x, z, i, a) => g.at(x * 1.42, .2, z * 1.42 - .45, -a / T2 * 4, 1, g => g.quad([.09, 0, .035], [.09, 0, -.035], [.16, .95, -.035], [.16, .95, .035], 'white') && g.box(0, 0, 0, .16, .95, .07, 'white')), T2 / 32);
        g.tube(0, 1.08, -.45, 1.66, .13, WHITE, { sides: 24 }); g.tube(0, 1.21, -.45, 1.48, .42, WHITE, { sides: 24, top: .86, lid: false }); g.tube(0, 1.21, -.45, 1.49, .07, TEAM, { sides: 24, top: 1.41, lid: false }); g.ball(0, 1.6, -.45, .84, .5, .84, GLASS, { cut: .5, across: 16, down: 3 }); g.tube(0, 2.08, -.45, .05, .5, 'white', { sides: 5 }); g.box(0, 2.58, -.45, .1, .1, .1, glow('lamp'));
        g.box(0, .2, .86, .74, .62, .24, WHITE); g.box(0, .2, .985, .5, .46, .02, PANE); g.box(0, .82, .92, .9, .06, .36, 'white'); for (let i = 0; i < 2; i++) g.box(0, .1, 1.2 - i * .1 + .06, .9 + .2 * (1 - i), .05 + i * .05, .12, 'marble');
        const F = ['red', 'yellow', 'teal', 'orange', 'blue', 'green', 'purple', 'white']; for (let i = 0; i < 8; i++) { const a = (i < 4 ? i * .17 + .1 : Math.PI - (i - 4) * .17 - .1); flagpole(g, Math.cos(a) * 1.82, .1, Math.sin(a) * 1.82 - .02, 1.05, .3, i === 1 ? null : F[i]); }
        g.tube(0, .1, 1.5, .36, .1, ['marble', 'blocks'], { sides: 12, cap: 'stone3' }); g.tube(0, .2, 1.5, .1, .16, 'bronze', { top: .2, sides: 8 }); flames(g, 0, .34, 1.5, .75);
        for (const s of [-1, 1]) { tree(g, s * 1.62, .1, -1.62, .9, 'leaf', s + 3); tree(g, s * 1.66, .1, 1.45, .62, 'leaf3', s + 5); g.box(s * 1.15, .1, 1.72, .7, .12, .16, LEAF); } g.spot('hub', 0, 0, 2.2); g.spot('lamp', 0, 1.0, .9, { r: 5 }); g.spot('lamp', 0, 2.3, -.45, { r: 3 });
    },
    // Homes with a garden on every floor. 0: floors pushed this way and that; 1: round, the green winds up like a stair; 2: a tall one and a short one, joined by a garden in the air.
    ecotower(g, { v }) {
        g.slab(soft(1.92, 1.92, .3), 0, .07, ['concrete', 'blocks']);
        if (v === 0) {
            for (let i = 0; i < 7; i++) { const y = .07 + i * .49, s = i % 2 ? .1 : -.1, q = i % 3 === 1 ? .1 : -.08; g.slab(soft(1.2, 1.2, .16, s, q), y, FL, ROWS); g.slab(soft(1.6, 1.6, .24, s, q), y + FL, .06, 'white'); const h = y + FL + .06; if (i < 6) { green(g, s + (i % 2 ? -.3 : .24), h, q + .71, .82, .13, .13, i % 2 ? 'leaf' : 'leaf3'); green(g, s + .71, h, q + (i % 2 ? .1 : -.3), .13, .15, .7, i % 3 ? 'leaf' : 'leaf2'); green(g, s - .72, h, q - .2, .12, .14, .8, 'leaf'); } }
            const y = 3.5; g.box(-.32, y, -.3, .5, .3, .5, WHITE); tree(g, .42, y, .3, .62, 'leaf', 2); tree(g, .3, y, -.42, .5, 'leaf3', 4); green(g, -.3, y, .5, .7, .12, .2, 'leaf'); panel(g, -.32, y + .4, -.3, .62, .6, .35, { leg: 0 }); g.spot('door', -.1, 0, .72);
        } else if (v === 1) {
            for (let i = 0; i < 8; i++) { const y = .07 + i * FL, a = i * .7; g.tube(0, y, 0, .66, FL, ROWS, { sides: 11, lid: false, turn: i * .1 }); g.tube(0, y + FL - .05, 0, .86, .06, 'white', { sides: 14 }); if (i < 7) for (let k = 0; k < 4; k++) { const b = a + k * .42, x = Math.cos(b) * .75, z = -Math.sin(b) * .75; g.move(SWAY, [x, y + FL, z], g => g.ball(x, y + FL + .03, z, .19, .19, .19, [['leaf', 'leaf3', 'leaf2', 'leaf'][(i + k) % 4], 'leaves'], { rough: .25, across: 5, down: 2, cut: .4, seed: i * 4 + k })); } }
            const y = .08 + 8 * FL; g.tube(0, y, 0, .5, .24, PANE, { sides: 10 }); g.tube(0, y + .24, 0, .6, .05, 'white', { sides: 14 }); tree(g, .12, y + .29, .1, .56, 'leaf', 3); g.beam([-.3, y + .29, -.2], [-.3, y + .95, -.2], .04, 'white'); g.move(TURN, [-.3, 3, -.2], g => { for (const s of [-1, 1]) g.box(-.3 + s * .13, y + .56, -.2, .04, .36, .1, 'white'); }); g.spot('door', 0, 0, .7);
        } else {
            const a = tower(g, -.42, -.2, .84, 1.0, 9, { r: .16, out: .09, y: .07 }), b = tower(g, .5, .3, .7, .9, 6, { r: .16, out: .09, y: .07 });
            for (const y of [1.36, 2.24]) { g.box(.1, y, .0, .5, .07, .62, 'white'); green(g, .1, y + .07, .22, .4, .16, .16, 'leaf'); green(g, .12, y + .07, -.14, .3, .22, .2, 'leaf3'); }
            for (let i = 1; i < 9; i++) { green(g, -.42 + (i % 2 ? .14 : -.16), .07 + i * FL, .36, .4, .12, .1, i % 3 ? 'leaf' : 'leaf3'); if (i < 6) green(g, .9, .07 + i * FL, .3 + (i % 2 ? .16 : -.14), .1, .12, .44, i % 2 ? 'leaf' : 'leaf2'); } g.box(-.42, 2.4, .315, .3, 1.3, .03, ['leaf3', 'leaves']);
            tree(g, .56, b, .4, .52, 'leaf', 6); green(g, .4, b, .06, .4, .14, .2, 'leaf2'); g.box(-.42, a, -.3, .5, .22, .5, WHITE); tree(g, -.28, a, .16, .46, 'leaf3', 8); g.beam([-.6, a, -.3], [-.6, a + .8, -.3], .04, 'white'); g.box(-.6, a + .8, -.3, .06, .06, .06, glow('red')); g.spot('door', .5, 0, .8);
        }
        g.box(v === 1 ? 0 : v ? .5 : -.1, .07, v === 1 ? .66 : v ? .76 : .55, .3, .3, .06, ['lamp', 'plain', { glow: .5 }]);
    },
    // 0: one long white wave; 1: two towers with a park between them; 2: a hill of homes, every roof somebody's garden.
    livingtower(g, { v }) {
        g.slab(soft(3.9, 1.92, .3), 0, .07, ['concrete', 'blocks']);
        if (v === 0) {
            [[-1.3, -.16, 5], [0, .1, 7], [1.3, -.16, 4]].forEach(([x, z, n], i) => { const y = tower(g, x, z, 1.16, 1.06, n, { r: .22, out: .1, y: .07 }); for (let k = 1; k < n; k++) { green(g, x + (by(i, k) - .5) * .5, .07 + k * FL, z + .56, .3 + by(k, i) * .3, .12, .1, ['leaf', 'leaf3', 'leaf2'][(i + k) % 3]); } if (i === 1) { g.box(-.2, y, 0, .5, .22, .5, PANE); g.box(-.2, y + .22, 0, .62, .05, .62, 'white'); panel(g, -.2, y + .42, 0, .66, .5, .3, { leg: 0 }); } else { tree(g, x - .16, y, z + .1, .6, i ? 'leaf3' : 'leaf', i + 2); tree(g, x + .22, y, z - .2, .5, 'leaf', i + 5); green(g, x, y, z + .4, .7, .1, .14, 'leaf2'); } if (i === 1) tree(g, .3, y, .2, .5, 'leaf3', 9); });
            for (const x of [-.65, .65]) g.box(x, .07, -.05, .3, 1.6, .8, PANE); for (const x of [-1.3, 0, 1.3]) g.box(x, .07, x ? .37 : .63, .34, .3, .06, glow('lamp', .5)); for (const x of [-1.75, -.65, .65, 1.75]) tree(g, x, .07, .76, .46, 'leaf', x * 7);
        } else if (v === 1) {
            for (const [x, n, i] of [[-1.28, 9, 0], [1.3, 7, 1]]) { const y = tower(g, x, -.1, 1.02, 1.2, n, { r: .36, k: 2, out: .1, y: .07, every: 1 }); for (let k = 1; k < n; k++) green(g, x + (k % 2 ? .12 : -.12), .07 + k * FL, .53, .44, .12, .1, ['leaf', 'leaf3', 'leaf2'][(k + i) % 3]); g.tube(x, y, -.1, .3, .2, PANE, { sides: 10 }); g.tube(x, y + .2, -.1, .38, .05, 'white', { sides: 12 }); tree(g, x + .2, y, .3, .4, 'leaf', k1(i)); }
            for (const [y, z] of [[1.38, -.1], [2.7, -.1]]) { g.box(0, y, z, 1.7, .1, .7, 'white'); g.box(0, y - .3, z, 1.6, .3, .4, PANE); for (let i = 0; i < 3; i++) tree(g, -.5 + i * .5, y + .1, z + (i % 2 ? .12 : -.08), .42, i % 2 ? 'leaf3' : 'leaf', i + y); green(g, 0, y + .1, z + .28, 1.4, .1, .1, 'leaf'); }
            g.slab(oval(.5, .34, 12, 0, .42), .07, .03, 'water'); g.slab(oval(.6, .44, 12, 0, .42), .07, .015, 'marble'); for (const x of [-.55, .5]) tree(g, x, .07, -.3, .7, 'leaf', x * 9); g.box(-1.28, .07, .5, .34, .3, .06, glow('lamp', .5)); g.box(1.3, .07, .5, .34, .3, .06, glow('lamp', .5));
        } else {
            for (let i = 0; i < 6; i++) { const x0 = -1.86 + i * .54, w = 1.86 - x0, y = .07 + i * .5, d = 1.6 - i * .1; g.box(x0 + w / 2, y, -.1, w, FL, d, ROWS); g.box(x0 + w / 2, y + FL, -.1, w + .06, .07, d + .14, 'white', { top: i < 5 ? LEAF : 'white' }); if (i < 5) { const h = y + .5; tree(g, x0 + .28, h - .02, -.1 + (by(i) - .5) * .8, .5 + by(i, 3) * .16, i % 2 ? 'leaf3' : 'leaf', i + 1); green(g, x0 + .3, h, .5 - i * .05, .36, .13, .14, 'leaf2'); g.box(x0 + .36, h, -.5, .24, .02, .3, i % 2 ? 'water' : 'pale'); } if (i) for (let k = 0; k < 3; k++) if (by(i, k) > .3) green(g, x0 + .7 + k * (w - .9) / 3, y, -.1 + d / 2 + .02, .3, .13, .08, k % 2 ? 'leaf' : 'leaf3'); }
            g.box(1.5, 3.07, -.3, .5, .26, .5, WHITE); panel(g, 1.4, 3.5, -.2, .8, .6, .35, { leg: 0 }); for (const x of [-1.2, .2, 1.3]) g.box(x, .07, .7, .3, .3, .04, glow('lamp', .5));
        } g.spot('door', 0, 0, .9);
    },
    // Fields on shelves, under rosy lamps.
    verticalfarm(g) {
        g.slab(soft(2.9, 2.9, .3), 0, .08, ['concrete', 'panels']); g.box(-.85, .08, -.75, .9, 3.75, 1.0, WHITE); g.box(-.85, .5, -.24, .3, 3.1, .03, ['white', 'plain', { team: 1 }]); g.box(-1.32, .3, -.75, .03, 3.2, .4, PANE); g.box(-.85, 3.83, -.75, 1.0, .06, 1.1, 'white'); g.box(.25, .08, -.1, 1.7, .42, 1.6, PANE);
        for (let i = 0; i < 6; i++) { const y = .5 + i * .56, w = 2.3 - i * .06, x = i % 2 ? .24 : .1, z = i % 2 ? .02 : .12; g.slab(soft(w, 2.1, .22, x, z), y, .09, 'white'); g.slab(soft(w - .16, 1.94, .18, x, z), y + .09, .13, [['leaf', 'leaf3', 'crop', 'leaf', 'leaf3', 'crop'][i], 'leaves', { glow: .16 }], { top: [['leaf3', 'crop', 'leaf3', 'leaf3', 'crop', 'leaf3'][i], 'rows', { glow: .16 }] }); if (i < 5) { g.box(x + .1, y + .22, z - .1, 1.5, .34, 1.3, [[70, 44, 66], 'cells']); g.box(x, y + .5, z + .92, w - .5, .035, .04, glow([255, 130, 210], .8)); g.box(x + w / 2 - .12, y + .5, z, .04, .035, 1.5, glow([255, 130, 210], .8)); } }
        for (const [x, z] of [[1.26, 1.1], [-.94, 1.1], [1.26, -.86]]) g.beam([x, .08, z], [x, 3.4, z], .06, 'white'); g.tube(.95, 3.52, -.55, .28, .36, 'steel', { sides: 10 }); g.tube(.95, 3.88, -.55, .28, .1, 'steel', { sides: 10, top: .08 }); g.beam([.67, 3.6, -.55], [-.4, 3.6, -.6], .05, 'steel');
        for (const [x, z, c] of [[-.95, .95, 'berry'], [-1.2, .62, 'yellow'], [-.95, .55, 'leaf3']]) g.box(x, .08, z, .26, .2, .26, 'pale', { top: S([c, 'leaves']) }); g.box(-.85, .08, -.23, .34, .4, .03, 'ink'); g.spot('door', -.8, 0, 1.2); g.spot('lamp', .4, 1.9, 1.5, { r: 4.5, pink: 1 });
    },
    // A white wave of a roof over a track in the air; the train goes on both ways.
    maglev(g) {
        g.slab(soft(3.94, 2.94, .3), 0, .07, ['concrete', 'panels']); for (const x of [-1.6, 0, 1.6]) { g.box(x, .07, -.55, .3, .55, .5, 'concrete'); g.box(x, .56, -.55, .44, .1, .8, 'concrete2'); } g.box(0, .64, -.55, 3.96, .12, .86, 'white'); for (const s of [-1, 1]) g.box(0, .76, -.55 + s * .36, 3.96, .08, .08, TEAM);
        bullet(g, 0, .84, -.55, 3.5); g.box(0, .07, .24, 2.7, .62, .62, WHITE, { top: ['marble', 'blocks'] }); g.box(0, .07, .72, 2.9, .56, .5, PANE); g.box(0, .63, .72, 3.0, .06, .62, 'white'); g.box(0, .07, .98, .5, .42, .04, glow('lamp', .55)); g.box(0, .69, .96, 1.3, .22, .05, ['night', 'plain']); for (let i = 0; i < 5; i++) g.box(-.5 + i * .25, .75, .99, .14, .09, .02, glow(i % 2 ? 'lamp' : 'screen', .9));
        // The roof: six bows, white at the back and glass over the platform.
        const P = [[-1.36, .07], [-1.34, .95], [-1.12, 1.5], [-.66, 1.88], [-.06, 1.98], [.56, 1.86], [1.12, 1.5]]; for (let i = 0; i < 6; i++) { const x = -1.35 + i * .45, up = 1 - Math.abs(i + .5 - 3) * .03, q = 1 - Math.abs(i - 3) * .03 + (i > 2 ? 0 : 0), a = X => P.map(([z, y]) => [X, y * (1 - Math.pow(Math.abs(X) / 1.35, 2) * .16) + (y > .5 ? .05 : 0), z * (1 - Math.pow(Math.abs(X) / 1.35, 2) * .06)]), A = a(x), B = a(x + .45); void up; void q; for (let k = 0; k < 6; k++) { const s = k < 1 || k > 4 ? ['white', 'plain', { thin: 1 }] : [k === 3 ? [150, 200, 214] : [120, 178, 198], 'cells', { thin: 1 }]; g.quad(A[k + 1], A[k], B[k], B[k + 1], s); } if (i) for (let k = 0; k < 6; k++) g.beam(A[k].map((v, n) => n === 1 ? v + .02 : v), A[k + 1].map((v, n) => n === 1 ? v + .02 : v), .05, 'white'); }
        for (const x of [-1.62, 1.62]) { tree(g, x, .07, 1.0, .66, 'leaf', x * 3); green(g, x, .07, .5, .4, .14, .5, 'leaf3'); } flagpole(g, -1.2, .69, .72, 1.0, .4); g.spot('door', 0, 0, 1.25); g.spot('lamp', 0, 1.4, .2, { r: 4.5, cool: 1 }); g.spot('lamp', 0, .5, 1.3, { r: 3 });
    },
    // Panels that follow the sun, and sheep that keep the grass short.
    solarfield(g) {
        for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) { if (r === 2 && i === 2) continue; const x = -.98 + i * .98, z = -.95 + r * .98; g.beam([x, 0, z], [x, .5, z], .08, 'white'); g.beam([x - .4, .5, z], [x + .4, .5, z], .05, 'steel'); panel(g, x, .56, z, .9, .82, .52, { leg: 0, back: 'panel' }); g.box(x, .19, z + .36, .9, .02, .01, 'white'); }
        g.box(.98, 0, .92, .84, .56, .6, WHITE); g.box(.98, .56, .92, .92, .06, .68, 'white', { top: 'panel' }); g.box(.98, .14, 1.23, .5, .26, .02, TEAM); for (const x of [.76, .98, 1.2]) g.box(x, .62, .92, .12, .12, .3, 'steel'); g.box(1.41, .1, .92, .02, .3, .3, 'gun'); g.beam([.62, 0, 1.3], [.62, 1.3, 1.3], .05, 'white'); g.box(.62, 1.3, 1.3, .08, .08, .08, glow('screen'));
        for (const [x, z, t, v] of [[-.45, 1.3, .8, 0], [.18, 1.3, 2.3, 1], [-1.3, .42, 1.3, 2]]) g.at(x, 0, z, t, .8, g => animals.sheep(g, { v, graze: v === 1 ? 1 : 0 })); g.spot('door', .9, 0, 1.4);
    },
    // Three of them, because the wind is never the same up there.
    windpark(g) {
        for (const [x, z, h, k] of [[-.75, -.85, 4.3, 1.45], [.85, -.35, 3.5, 1.2], [-.1, .95, 2.7, 1.0]]) {
            g.tube(x, 0, z, .2, .08, 'concrete', { sides: 10 }); g.tube(x, .08, z, .11, h, 'white', { sides: 8, top: .055 }); g.box(x, h + .06, z - .02, .17, .17, .42, 'white'); g.box(x, h + .1, z - .24, .1, .1, .03, 'red'); g.box(x, h + .23, z - .12, .05, .05, .05, glow('red'));
            g.move(SPIN, [x, h + .145, z + .22], g => { g.tube(x, h + .145 - .07, z + .24, .09, .14, 'panel', { sides: 6 }); for (let i = 0; i < 3; i++) { const a = i / 3 * T2 + h, c = Math.cos(a), s = Math.sin(a), y = h + .145, w = .085; g.quad([x - s * w * .7, y + c * w * .7, z + .27], [x + s * w * .5, y - c * w * .5, z + .25], [x + c * k * .5 + s * w, y + s * k * .5 - c * w, z + .25], [x + c * k * .4 - s * w, y + s * k * .4 + c * w, z + .27], ['white', 'plain', { thin: 1 }]); g.quad([x + c * k * .4 - s * w, y + s * k * .4 + c * w, z + .27], [x + c * k * .5 + s * w, y + s * k * .5 - c * w, z + .25], [x + c * k + s * .02, y + s * k - c * .02, z + .24], [x + c * k - s * .02, y + s * k + c * .02, z + .24], ['white', 'plain', { thin: 1 }]); g.quad([x + c * k * .84 - s * .035, y + s * k * .84 + c * .035, z + .275], [x + c * k * .84 + s * .035, y + s * k * .84 - c * .035, z + .275], [x + c * k * .92 + s * .03, y + s * k * .92 - c * .03, z + .275], [x + c * k * .92 - s * .03, y + s * k * .92 + c * .03, z + .275], ['red', 'plain', { thin: 1 }]); } });
        }
        g.box(.95, 0, .95, .7, .42, .5, WHITE); g.box(.95, .42, .95, .78, .06, .58, TEAM); g.box(.95, 0, 1.21, .2, .3, .02, 'ink'); for (const [x, z, s] of [[-1.2, .5, 1], [.45, 1.25, 2], [-1.25, 1.2, 3], [1.3, -1.2, 4], [.1, -1.2, 5]]) g.move(SWAY, [x, 0, z], g => g.ball(x, 0, z, .24, .2, .2, [s % 2 ? 'leaf' : 'leaf3', 'leaves'], { cut: .5, across: 6, down: 2, rough: .3, seed: s })); g.spot('door', .9, 0, 1.3);
    }
};
const k1 = i => i * 3 + 2;
// The train that floats. Its nose is at both ends.
export function bullet(g, x, y, z, long = 3.5, { skin = 'white' } = {}) {
    const L = long / 2, R = [[-L, .10, .02], [-L + .16, .20, .13], [-L + .42, .27, .26], [L - .42, .27, .26], [L - .16, .20, .13], [L, .10, .02]], sec = ([u, w, h]) => [[w, 0], [w, h * .55], [w * .68, h], [-w * .68, h], [-w, h * .55], [-w, 0]].map(([q, v]) => [x + u, y + v * 1.5, z + q]), P = R.map(sec);
    for (let k = 0; k < 5; k++) for (let i = 0; i < 5; i++) { const a = P[k][i], b = P[k + 1][i], c = P[k + 1][i + 1], d = P[k][i + 1]; g.face([a, b, c, d].map(p => p), k !== 2 && (i === 1 || i === 3) ? 'night' : skin, null); }
    for (const s of [-1, 1]) { g.box(x, y + .13, z + s * .272, long - 1.0, .1, .012, ['night', 'windows']); g.box(x, y + .02, z + s * .272, long - .9, .05, .012, TEAM); } for (const s of [-1, 1]) g.box(x + s * (L - .02), y + .03, z, .04, .05, .2, glow('lamp'));
}
