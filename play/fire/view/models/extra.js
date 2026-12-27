// Pieces that belong to age1.js and age2.js and some for building; to be merged there. Same format: `name(g, { v, … })`, middle at 0, 0, door side to +z.
//
// paintedcave            age 1 wonder [4, 3]
// fence_wall { v: 0-2 } fence_tower { v } fence_gate     age 1 ring wall: one unit long along x, outside to +z, like wall_mud in age2.js; the gate is 2.7 wide like gate_mud
// cartyard { v }         age 2 [3, 2]
// scaffold { w, d, h }   round a building of that footprint and height, open at the front
// bridge { v }           one unit long along z, 1 wide, the way at y = 0.05: 0 logs, 1 planks with rails, 2 stone
//
// paint(g, rows, colours, at): a picture made of dots on a flat wall, for cave paintings, signs and murals. at(u, v) gives the place on the wall, u and v in units from the lower left corner.
import { FLAG } from '../kit.js';
import { flames } from './age1.js';
import { S, animals, spike, stone, wheel } from './nature.js';
import { goods } from './vehicles.js';
import { models as lands } from './lands.js';

const DOT = .0625, TEAM = ['white', 'plain', { team: 1 }], bark = ['bark', 'bark'], plank = ['wood', 'planks'], thin = c => [c, 'leaves'];
export function paint(g, rows, colours, at, size = DOT) {
    rows.forEach((row, j) => { for (let i = 0; i < row.length;) { const c = row[i]; let k = i; while (row[k] === c) k++; if (colours[c]) { const u0 = i * size, u1 = k * size, v0 = (rows.length - 1 - j) * size, v1 = v0 + size; g.quad(at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1), S(colours[c])); } i = k; } });
}
export const HERD = {
    bison: ['......####......', '....#########...', 'o.############..', 'oo#############.', '.##############o', '.############..o', '..#oo#####.##...', '...#..#...#.#...', '...o..o...o.o...'],
    horse: ['..oo...........', '.oo##..........', '####oo.........', '.####oo........', '...##########..', '...###########o', '....#########.o', '....##.....##.o', '....#.#...#.#..', '....o..o..o..o.'],
    deer: ['o..o.o......', 'oo.oo.......', '..oo........', '.###........', '####........', '..##........', '..########o.', '..#########.', '...#######..', '...#.#..#.#.', '...#.#..#.#.'],
    man: ['.oooooooo', '..##.#...', '..##.#...', '######...', '#.##.....', '..##.....', '.#..#....', '.#..#....', '##..##...'],
    hand: ['#.#.#', '#.#.#', '#####', '.###.', '.###.']
};
const T = 6.2832, by = (a, b = 0) => { const q = Math.sin(a * 91.7 + b * 47.3 + 1.7) * 9301.5; return q - Math.floor(q); };

export const models = {
    paintedcave(g) {
        const rock = [[168, 148, 120], 'rubble'], face = [[216, 190, 148], 'plaster'], dark = [[62, 48, 44], 'plain'], moss = ['leaf', 'earth'];
        // The rock: a front of three flat walls with a mouth in the middle, a ragged edge above, and a back that slopes down into the ground.
        const X = [-1.92, -1.62, -1.05, -.46, 0, .46, 1.05, 1.62, 1.92], H = [.62, 1.46, 1.80, 2.12, 2.06, 2.24, 1.76, 1.40, .56], F = [.36, .74, .84, .94, .94, .94, .84, .74, .36], lean = .15, P = (i, y) => [X[i], y, F[i] - y * lean];
        const mouth = .98; for (let i = 0; i < 8; i++) { const s = i === 0 || i === 7 ? rock : face; if (i === 3 || i === 4) g.quad(P(i, mouth), P(i + 1, mouth), P(i + 1, H[i + 1]), P(i, H[i]), s); else g.quad(P(i, 0), P(i + 1, 0), P(i + 1, H[i + 1]), P(i, H[i]), s); }
        const R = [H.map((h, i) => P(i, h)), H.map((h, i) => [X[i] * 1.0, h * (.90 + by(i, 1) * .16), .12 + by(i, 2) * .16]), H.map((h, i) => [X[i] * .98, h * (.52 + by(i, 3) * .22), -.62 - by(i, 4) * .16]), H.map((h, i) => [X[i] * .90, 0, -1.22 - by(i, 5) * .16])];
        for (let k = 0; k < 3; k++) for (let i = 0; i < 8; i++) g.quad(R[k][i], R[k][i + 1], R[k + 1][i + 1], R[k + 1][i], k < 2 ? i === 3 && k ? rock : moss : i % 3 === 1 ? moss : rock); for (const [i, q] of [[0, 0], [8, 1]]) { const pts = [[X[i], 0, F[i]], R[0][i], R[1][i], R[2][i], R[3][i]]; g.face(q ? pts.reverse() : pts, S(rock)); }
        // The mouth, with the light of a fire deep inside.
        const b = -.10, w = .46, z = F[3]; g.quad([-w, 0, b], [w, 0, b], [w, mouth, b], [-w, mouth, b], [[150, 78, 44], 'plaster', { glow: .5 }]); g.quad([-w, 0, z], [-w, 0, b], [-w, mouth, b], [-w, mouth, z - mouth * lean], dark); g.quad([w, 0, b], [w, 0, z], [w, mouth, z - mouth * lean], [w, mouth, b], dark); g.quad([-w, .02, z], [w, .02, z], [w, .02, b], [-w, .02, b], [[112, 82, 60], 'earth']);
        paint(g, HERD.hand, { '#': [[250, 226, 170], 'plain', { glow: .5 }] }, (u, v) => [-.36 + u, .42 + v, b + .012]); paint(g, HERD.hand, { '#': [[60, 26, 20], 'plain'] }, (u, v) => [.04 + u, .50 + v, b + .012]);
        for (const [x, h] of [[-.46, .72], [.46, .66]]) stone(g, x * 1.12, 0, z - .02, .34, h, .30, rock, { seed: x > 0 ? 5 : 8, top: .55 }); stone(g, 0, mouth - .06, z - .16, 1.10, .22, .26, rock, { seed: 12, top: .7 });
        for (const [x, y, z, w, h, d, q] of [[-1.60, 1.24, .58, .62, .34, .50, 31], [-.98, 1.66, .56, .70, .30, .46, 32], [.62, 2.02, .52, .74, .30, .46, 33], [1.42, 1.44, .52, .66, .32, .50, 34], [-.20, 2.00, .46, .60, .20, .40, 35]]) stone(g, x, y, z, w, h, d, rock, { seed: q, top: .62 });
        // The paintings: every hunt, every name.
        const red = [[150, 48, 34], 'plain'], black = [[52, 34, 32], 'plain'], ochre = [[206, 128, 40], 'plain'], on = (side, x0, y0) => { const i = side < 0 ? 1 : 5, i2 = side < 0 ? 3 : 7, m = (F[i2] - F[i]) / (X[i2] - X[i]); return (u, v) => { const x = x0 + u, y = y0 + v; return [x, y, F[i] + (x - X[i]) * m - y * lean + .014]; }; };
        paint(g, HERD.bison, { '#': red, o: black }, on(-1, -1.52, .68)); paint(g, HERD.horse, { '#': ochre, o: black }, on(-1, -1.58, .02)); paint(g, HERD.deer, { '#': red, o: black }, on(1, .74, 1.0)); paint(g, HERD.man, { '#': black, o: red }, on(1, .64, .22)); paint(g, HERD.hand, { '#': red }, on(-1, -.84, 1.22)); paint(g, HERD.hand, { '#': ochre }, on(1, .56, 1.62)); paint(g, HERD.hand, { '#': black }, on(1, 1.30, .84), .055);
        // In front of it: torches, tusks, gifts and pots of colour.
        for (const s of [-1, 1]) { g.beam([s * 1.80, 0, 1.10], [s * 1.80, .62, 1.10], .07, bark); flames(g, s * 1.80, .60, 1.10, .36); spike(g, [s * .50, 0, 1.0], [s * .56, .70, 1.10], .10, S('bone'), 4); spike(g, [s * .56, .68, 1.10], [s * .16, 1.22, 1.0], .085, S('bone'), 4); } flames(g, 0, .03, .46, .62); for (const s of [-1, 1]) g.beam([s * .16, .05, .32], [-s * .16, .05, .60], .06, bark);
        g.slab([[-.5, 1.42], [.5, 1.42], [.42, .92], [-.42, .92]], 0, .05, ['stone2', 'blocks']); for (const [x, c] of [[-.92, 'red'], [-1.12, 'ochre'], [1.02, 'ink']]) { g.tube(x, 0, 1.14, .08, .12, S('clay'), { sides: 6, top: .11, cap: S(c) }); } g.box(1.34, 0, 1.16, .34, .12, .26, ['hide', 'hide']); g.box(1.34, .12, 1.16, .12, .09, .12, 'bone');
        stone(g, -1.72, 0, .98, .50, .36, .42, rock, { seed: 3 }); stone(g, 1.78, 0, .80, .44, .46, .40, rock, { seed: 9 }); stone(g, -1.66, 0, -.86, .56, .5, .5, rock, { seed: 21 }); g.ball(1.50, .10, -.86, .30, .28, .26, ['leaf2', 'leaves'], { cut: .3, down: 3, across: 6, rough: .3, seed: 4 }); g.ball(-.52, 1.96, .10, .26, .20, .22, ['leaf', 'leaves'], { cut: .3, down: 3, across: 6, rough: .3, seed: 7 });
        g.beam([0, 1.9, .20], [0, 2.86, .20], .06, bark); g.move(FLAG, [0, 2.8, .20], g => { g.quad([0, 2.44, .20], [.46, 2.50, .20], [.46, 2.72, .20], [0, 2.80, .20], [...TEAM.slice(0, 2), { team: 1, thin: 1 }]); });
    },

    fence_wall(g, { v = 0 }) {
        const wood = i => i % 3 ? bark : ['wood', 'bark']; for (let i = 0; i < 6; i++) { const x = -.42 + i * .168, h = .74 + by(i, v + 3) * .22; g.tube(x, 0, 0, .058, h, wood(i + v), { sides: 4, lid: false }); g.tube(x, h, 0, .058, .13, S('pale'), { sides: 4, top: 0 }); } g.beam([-.51, .46, .07], [.51, .46, .07], .05, 'reed');
        for (let i = 0; i < 3; i++) { const x = -.33 + i * .33 + by(i, v) * .06; spike(g, [x, .06, .02], [x + .04, .62, .52], .075, bark, 3); } // sharp stakes against whoever comes
        for (let i = 0; i < 2; i++) g.ball(-.25 + i * .5, .12, .24, .30, .20 + by(i, v + 7) * .06, .17, [i ? [122, 104, 66] : [104, 98, 58], 'leaves'], { rough: .5, seed: i + v * 3 + 1, across: 6, down: 3, cut: .25 }); for (let i = 0; i < 7; i++) { const x = -.46 + i * .15, a = by(i, v + 11); spike(g, [x, .18, .24], [x + (a - .5) * .3, .36 + a * .16, .30 + by(i, v + 13) * .2], .035, thin([86, 66, 46])); }
    },
    fence_tower(g, { v = 0 }) {
        for (const [x, z] of [[-.36, -.36], [.36, -.36], [-.36, .36], [.36, .36]]) g.beam([x * 1.15, 0, z * 1.15], [x * .88, 2.02, z * .88], .085, bark); g.beam([-.42, .16, .42], [.38, 1.06, .38], .05, 'wood'); g.beam([.42, .16, .42], [.38, 1.06, -.38], .05, 'wood');
        g.box(0, 1.08, 0, 1.02, .07, 1.02, ['wood', 'logs']); for (const s of [-1, 1]) { g.quad([-.48 * s, 1.15, .48 * s], [.48 * s, 1.15, .48 * s], [.48 * s, 1.44, .48 * s], [-.48 * s, 1.44, .48 * s], [v === 1 ? 'hide2' : 'reed', v === 1 ? 'hide' : 'lattice', { thin: 1 }]); g.quad([.48 * s, 1.15, .48 * s], [.48 * s, 1.15, -.48 * s], [.48 * s, 1.44, -.48 * s], [.48 * s, 1.44, .48 * s], [v === 1 ? 'hide2' : 'reed', v === 1 ? 'hide' : 'lattice', { thin: 1 }]); }
        g.roof(0, 1.98, 0, .84, .44, .84, [v === 1 ? 'reed' : 'thatch', 'thatch'], { over: .16, hip: .9 }); g.beam([0, 2.3, 0], [0, 2.92, 0], .05, bark); g.move(FLAG, [0, 2.9, 0], g => g.quad([0, 2.58, 0], [.44, 2.64, 0], [.44, 2.82, 0], [0, 2.90, 0], ['white', 'plain', { team: 1, thin: 1 }]));
        for (let i = 0; i < 5; i++) g.beam([-.62, .16 + i * .2, -.10], [-.62, .16 + i * .2, .10], .035, 'wood'); for (const z of [-.11, .11]) g.beam([-.66, 0, z], [-.54, 1.14, z], .04, 'wood'); g.ball(0, .10, .52, .42, .18, .16, [[112, 100, 60], 'leaves'], { rough: .5, seed: 5 + v, across: 7, down: 3, cut: .25 });
    },
    fence_gate(g) {
        for (const s of [-1, 1]) {
            g.at(s * 1.06, 0, 0, 0, 1, g => { for (let i = 0; i < 4; i++) { const x = -.22 + i * .15, h = .86 + by(i, s + 5) * .2; g.tube(x, 0, 0, .062, h, bark, { sides: 4, lid: false }); g.tube(x, h, 0, .062, .13, S('pale'), { sides: 4, top: 0 }); } g.beam([-.3, .5, .08], [.3, .5, .08], .05, 'reed'); });
            g.beam([s * .72, 0, 0], [s * .72, 1.52, 0], .15, bark); spike(g, [s * .74, 0, .28], [s * .86, .92, .42], .12, S('bone'), 4); spike(g, [s * .86, .90, .42], [s * .34, 1.66, .26], .10, S('bone'), 4); // tusks
            g.at(s * .70, 0, .06, s * .42, 1, g => { for (let i = 0; i < 3; i++) g.beam([-s * (.08 + i * .22), .10, 0], [-s * (.08 + i * .22), .90, 0], .05, 'wood'); for (const y of [.24, .56, .82]) g.beam([0, y, .02], [-s * .58, y, .02], .055, 'reed'); });
            g.ball(s * 1.12, .12, .30, .26, .22, .17, [[112, 100, 60], 'leaves'], { rough: .5, seed: s + 6, across: 6, down: 3, cut: .25 }); g.beam([s * .98, 0, .34], [s * .98, .78, .34], .06, 'wood'); flames(g, s * .98, .76, .34, .34);
        }
        g.beam([-1.0, 1.52, 0], [1.0, 1.52, 0], .13, bark); g.box(0, 1.50, .10, .24, .20, .16, 'bone'); for (const s of [-1, 1]) { spike(g, [s * .10, 1.66, .10], [s * .36, 1.86, .12], .06, S('bone'), 4); g.quad([s * .05 - .03, 1.60, .184], [s * .05 + .03, 1.60, .184], [s * .05 + .03, 1.66, .184], [s * .05 - .03, 1.66, .184], 'ink'); } for (const x of [-.48, .48]) g.move(FLAG, [x, 1.46, .02], g => g.quad([x - .14, 1.08, .02], [x + .14, 1.08, .02], [x + .14, 1.46, .02], [x - .14, 1.46, .02], ['white', 'plain', { team: 1, thin: 1 }]));
    },

    cartyard(g, { v = 0 }) {
        const m = v === 1 ? -1 : 1; g.box(0, 0, 0, 2.92, .02, 1.92, [[190, 158, 112], 'earth']);
        for (const x of [-1.42, -.71, 0, .71, 1.42]) g.box(x, 0, -.92, .08, .52, .08, 'bark'); for (const y of [.24, .44]) g.beam([-1.42, y, -.92], [1.42, y, -.92], .05, 'wood'); for (const z of [-.30, .30, .90]) g.box(m * 1.42, 0, z, .08, .52, .08, 'bark'); for (const y of [.24, .44]) g.beam([m * 1.42, y, -.92], [m * 1.42, y, .92], .05, 'wood');
        // the wheelwright's shed
        const X = -m * .86; for (const [x, z] of [[-.50, -.76], [.50, -.76], [-.50, .02], [.50, .02]]) g.box(X + x, 0, z, .09, z < -.5 ? 1.24 : .96, .09, 'bark'); g.box(X, 0, -.78, 1.0, 1.0, .06, plank); const y0 = .98, y1 = 1.30, a = [X - .66, y0, .20], b = [X + .66, y0, .20], c = [X + .66, y1, -.90], d = [X - .66, y1, -.90]; g.quad(a, b, c, d, [v === 2 ? 'reed' : 'thatch', 'thatch']); g.quad([a[0], y0 - .09, .20], [b[0], y0 - .09, .20], b, a, ['straw', 'thatch']); for (const s of [-1, 1]) { const q = [[X + s * .66, y0 - .09, .20], [X + s * .66, y1 - .09, -.90], [X + s * .66, y1, -.90], [X + s * .66, y0, .20]]; g.quad(...(s > 0 ? q : q.reverse()), ['straw', 'thatch']); } g.quad([d[0], y1 - .5, -.90], d, c, [c[0], y1 - .5, -.90], ['bark', 'planks', { thin: 1 }]);
        g.box(X + .06, 0, -.24, .62, .30, .30, plank); g.at(X + .06, .30, -.24, 0, 1, g => { g.tube(0, 0, 0, .23, .06, S('pale'), { sides: 9 }); g.tube(0, .06, 0, .06, .05, 'dark', { sides: 5 }); });
        const lean = (x, z, r, k, spokes) => g.at(x, 0, z, 1, 1, g => wheel(g, 0, r, 0, r, { out: k, spokes, skin: spokes ? 'gold' : plank, rim: spokes ? 'red' : 'dark', wide: .07, sides: 8 })); lean(X - .30, .34, .25, -1, 0); lean(X + .30, .30, .23, -1, 3);
        // a cart that waits, its pole on the ground
        g.at(m * .42, 0, -.34, m * -.10, 1, g => { for (const s of [-1, 1]) { wheel(g, s * .40, .27, 0, .27, { out: s, wide: .08, sides: 9 }); g.box(s * .31, .30, 0, .04, .22, .80, plank); } g.box(0, .27, 0, .60, .05, .82, ['pale', 'planks']); g.box(0, .30, -.39, .60, .18, .04, plank); g.beam([0, .30, .40], [0, .05, 1.06], .06, bark); if (v) goods(g, 0, .32, -.04, .52, .62, v === 1 ? 'food' : 'cloth'); });
        // oxen at the trough, hay, a sign with a wheel on it
        g.at(m * 1.02, 0, .42, m * .08, .98, g => animals.cattle(g, { v: 1, yoke: 1 })); g.at(m * -.18, 0, .66, m * 1.06, .94, g => animals.cattle(g, { v: 2 })); g.box(m * 1.10, 0, -.62, .56, .20, .24, plank); g.box(m * 1.10, .19, -.62, .48, .015, .16, [[120, 176, 190], 'plain', { glow: .12 }]); g.ball(X - m * .44, .02, .66, .30, .34, .26, ['straw', 'thatch'], { cut: .3, down: 3, across: 7, rough: .16, seed: 3 });
        g.box(-m * 1.38, 0, .86, .08, 1.12, .08, 'bark'); g.beam([-m * 1.38, 1.06, .86], [-m * .92, 1.06, .86], .06, 'bark'); g.move(FLAG, [-m * 1.38, 1.04, .86], g => { const x = -m * 1.14; g.quad([x - .17, .66, .86], [x + .17, .66, .86], [x + .17, 1.02, .86], [x - .17, 1.02, .86], ['white', 'plain', { team: 1, thin: 1 }]); for (let i = 0; i < 6; i++) { const p = k => [x + Math.cos(k / 6 * T) * .135, .84 + Math.sin(k / 6 * T) * .135, .868], q = k => [x + Math.cos(k / 6 * T) * .08, .84 + Math.sin(k / 6 * T) * .08, .868]; g.quad(p(i), p(i + 1), q(i + 1), q(i), 'bone'); } g.box(x, .815, .87, .05, .05, .01, 'bone'); });
    },

    scaffold(g, { w = 2, d = 2, h = 1.4 }) {
        const W = w / 2 + .12, D = d / 2 + .12, floors = Math.max(1, Math.round(h / .85)), step = h / floors, col = (n, L) => Array.from({ length: n + 1 }, (_, i) => -L + 2 * L * i / n), nx = Math.max(1, Math.round(w / 1.4)), nz = Math.max(1, Math.round(d / 1.4)), top = h + .28;
        for (const x of col(nx, W)) { g.beam([x, 0, -D], [x, top, -D], .055, 'wood'); if (Math.abs(x) > W - .01) g.beam([x, 0, D], [x, top, D], .055, 'wood'); } for (const z of col(nz, D).slice(1, -1)) for (const s of [-1, 1]) g.beam([s * W, 0, z], [s * W, top, z], .055, 'wood');
        for (let f = 1; f <= floors; f++) { const y = f * step - .10; g.beam([-W - .08, y, -D], [W + .08, y, -D], .05, 'wood'); for (const s of [-1, 1]) g.beam([s * W, y, -D - .08], [s * W, y, D + .08], .05, 'wood'); if (f === floors) { g.box(0, y + .025, -D - .02, 2 * W, .035, .24, ['pale', 'planks']); g.box(W + .02, y + .025, 0, .24, .035, 2 * D, ['pale', 'planks']); } else g.box(-W - .02, y + .025, 0, .24, .035, 2 * D, ['pale', 'planks']); } g.beam([W, .05, D], [W, step - .1, -D], .04, 'reed');
        for (const s of [-.09, .09]) g.beam([W + .40, 0, D * .3 + s], [W + .10, h + .12, D * .3 + s], .035, 'pale'); for (let i = 1; i < h / .2; i++) { const k = i * .2 / (h + .12); g.quad([W + .40 - .30 * k, i * .2, D * .3 + .09], [W + .40 - .30 * k, i * .2, D * .3 - .09], [W + .37 - .30 * k, i * .2 + .035, D * .3 - .09], [W + .37 - .30 * k, i * .2 + .035, D * .3 + .09], 'pale'); }
    },
    bridge(g, { v = 0 }) {
        if (v === 2) { g.box(0, -.06, 0, 1.0, .11, 1.0, ['stone', 'blocks']); for (const s of [-1, 1]) { g.box(s * .47, .05, 0, .10, .20, 1.0, ['stone2', 'blocks']); g.box(s * .47, .25, 0, .14, .05, 1.0, ['stone', 'blocks']); g.box(s * .42, -.60, .5, .16, .55, .20, ['stone2', 'blocks']); g.box(s * .42, -.60, -.5, .16, .55, .20, ['stone2', 'blocks']); } return; }
        for (const s of [-1, 1]) { g.beam([s * .34, -.06, -.5], [s * .34, -.06, .5], .10, bark); for (const z of [-.44, .06]) g.beam([s * .42, -.62, z], [s * .42, v ? .42 : .02, z], .075, bark); if (v) g.beam([s * .42, .38, -.5], [s * .42, .38, .5], .05, 'wood'); }
        if (v) g.box(0, -.01, 0, .94, .06, 1.0, ['pale', 'planks']); else for (let i = 0; i < 7; i++) g.beam([-.48 - by(i) * .05, .0, -.43 + i * .143], [.48 + by(i, 2) * .05, .0, -.43 + i * .143], .115, i % 3 === 1 ? ['wood', 'bark'] : bark);
    }
};
for (const k of ['bankmark', 'reedhall', 'postring']) models[k] = lands[k]; // the landmarks are buildings of the first age like the others
