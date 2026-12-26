// First versions: simple models for whatever nobody has drawn yet, so that the picture never has a hole. As soon as a file in models/ has the same name, that one is used (see the table in stock.js).
import { FLAG, SWAY } from './kit.js';
const plank = ['wood', 'planks'], flag = (g, x, y, z, h = .8, w = .5) => { g.beam([x, y, z], [x, y + h, z], .045, 'wood'); g.move(FLAG, [x, y, z], g => g.quad([x, y + h - .34, z], [x + w, y + h - .3, z], [x + w, y + h - .06, z], [x, y + h, z], ['white', 'plain', { team: 1, thin: 1 }])); };

// A person: legs, arms, a tunic, hair. What they wear follows the age.

export const firsts = {
    // What builders bring: a pile of beams, blocks and a barrel.
    supplies(g) { for (let r = 0; r < 2; r++) for (let i = 0; i < 3 - r; i++) g.beam([-.5, .06 + r * .1, -.2 + (i + r * .5) * .12], [.35, .06 + r * .1, -.2 + (i + r * .5) * .12], .1, ['pale', 'planks']); for (const [x, y, z] of [[.1, 0, .3], [.34, 0, .32], [.2, .15, .3]]) g.box(x, y, z, .2, .15, .16, ['stone', 'plain']); g.tube(-.35, 0, .32, .1, .24, plank, { sides: 7 }); }
};

const LOOK = [null, ['hide', 'hide', 'reed', 'thatch'], ['mud', 'plaster', 'mud', 'earth'], [['plaster', 'linen', 'ochre'], 'plaster', ['thatch', 'tile', 'tile2'], 'tiles'], [['plaster', 'brick', 'marble'], 'plaster', ['tile', 'slate', 'tile2'], 'tiles'], [['brick', 'brick2', 'brick'], 'brick', ['slate', 'slate', 'tile2'], 'slates'], [['concrete', 'plaster', 'brick2'], 'plaster', ['concrete2', 'ash', 'concrete'], 'panels'], [['panel', 'white', 'concrete'], 'panels', ['steel', 'solar', 'panel'], 'panels'], [['white', 'panel', 'glass'], 'panels', ['glass', 'solar', 'white'], 'cells']];
const FLOORS = [0, 1, 1, 1, 2, 2, 4, 5, 6];
// One house of its age, w by d, `more` floors higher than usual.
function house(g, w, d, age, v, more, x = 0, z = 0) {
    const L = LOOK[age], pick = a => Array.isArray(a) ? a[v % 3] : a, wall = pick(L[0]), roof = pick(L[2]), n = Math.max(1, FLOORS[age] + more - (v === 2 ? 1 : 0)), f = age > 5 ? .46 : .62, h = n * f + .12;
    g.box(x, 0, z, w, .08, d, ['stone2', 'blocks']); g.box(x, .08, z, w - .08, h, d - .08, [wall, L[1]]); if (age === 3) for (const s of [-1, 1]) { g.beam([x + s * (w / 2 - .06), .08, z + d / 2 - .03], [x + s * (w / 2 - .06), h + .08, z + d / 2 - .03], .06, 'dark'); g.beam([x, .08, z + d / 2 - .03], [x + s * (w / 2 - .06), h * .7, z + d / 2 - .03], .04, 'dark'); }
    for (let k = 0; k < n; k++) { const many = Math.max(1, Math.round(w / .5)), deep = Math.max(1, Math.round(d / .55)); for (let i = 0; i < many; i++) if (k || Math.abs(i - (many - 1) / 2) > .4 || many === 1 && k) g.box(x + (i - (many - 1) / 2) * w / many, .08 + k * f + f * .36, z + d / 2 - .035, .2, f * .42, .03, ['night', 'windows']); for (let i = 0; i < deep; i++) g.box(x + w / 2 - .035, .08 + k * f + f * .36, z + (i - (deep - 1) / 2) * d / deep, .03, f * .42, .2, ['night', 'windows']); }
    g.box(x, .08, z + d / 2 - .02, .24, .44, .05, ['dark', 'planks']); const y = h + .08;
    if (age < 6) { g.roof(x, y, z, w - .06, Math.min(.75, d * .5), d - .06, [roof, age === 3 && v === 0 ? 'thatch' : L[3]], { over: .12, hip: v === 1 ? .7 : 0, gable: [wall, L[1]], axis: v === 2 ? 'z' : 'x' }); g.box(x - w * .28, y + .1, z - d * .1, .16, .62, .16, ['brick2', 'brick']); g.spot('smoke', x - w * .28, y + .78, z - d * .1, { small: 1 }); }
    else { g.box(x, y, z, w, .08, d, [roof, L[3]]); g.box(x - w * .2, y + .08, z - d * .15, .3, .2, .26, 'ash'); if (age > 6) g.quad([x - .1, y + .12, z + .3], [x + w * .35, y + .12, z + .3], [x + w * .35, y + .34, z - .1], [x - .1, y + .34, z - .1], ['solar', 'cells', { thin: 1 }]); }
    return y;
}
// For a building without a model: the right size, the right age, its own banner, nothing it does not have.
export function standin(g, name, B, v = 0) {
    if (!B) { g.box(0, 0, 0, .5, .4, .5, plank); return; } const [w, d] = B.size, W = w - .3, D = d - .3, a = B.age, L = LOOK[a], line = B.line;
    if (line === 'farm' || line === 'herds') { g.box(0, 0, 0, w - .1, .05, d - .1, ['soil', 'rows']); g.move(SWAY, [0, 0, 0], g => { for (let i = 0; i < w * 3 - 1; i++) g.box(-w / 2 + .3 + i / 3, .05, .2, .12, .3, D - .7, [i % 2 ? 'crop' : 'wheat', 'leaves']); }); house(g, 1.1, .8, a, v, -1, -w / 2 + .75, -d / 2 + .55); flag(g, w / 2 - .25, 0, -d / 2 + .3, 1); return; }
    if (B.body && B.body !== 'earth') { g.tube(0, 0, 0, Math.min(W, D) / 2, .3, ['panel', 'panels'], { sides: 14 }); g.ball(0, .28, 0, Math.min(W, D) / 2 - .08, Math.min(W, D) * .36, Math.min(W, D) / 2 - .08, ['white', 'panels'], { cut: .5, across: 14, down: 4 }); g.box(0, .3, Math.min(W, D) / 2 - .1, .4, .4, .3, 'panel'); g.box(0, .34, Math.min(W, D) / 2 + .06, .24, .3, .02, ['lamp', 'plain', { glow: .7 }]); g.spot('lamp', 0, .7, D / 2, { r: 3.4 }); return; }
    const big = w * d >= 9, y = big ? house(g, W, D * .62, a, v, line === 'home' ? 0 : line === 'wonder' ? 2 : -1 + (a > 5 ? -1 : 0), 0, -D * .16) : house(g, W, D, a, v, 0); if (big) { g.box(0, 0, D * .3, W, .06, D * .4, ['stone', 'blocks']); house(g, W * .34, D * .34, a, (v + 1) % 3, -1, -W * .3, D * .28); g.tube(W * .28, 0, D * .3, .2, .34, ['stone2', 'blocks'], { sides: 8, cap: line === 'health' ? 'water' : 'stone' }); }
    if (line === 'wonder') { g.tube(0, y + .3, -D * .16, .5, 1.6, [Array.isArray(L[0]) ? L[0][2] : L[0], L[1]], { sides: 8, top: .4 }); g.tube(0, y + 1.9, -D * .16, .56, .9, 'gold', { sides: 8, top: 0 }); }
    if (a > 4 && 'chimney metal steel tools power goods kiln factory'.includes(line)) { g.tube(W * .3, 0, -D * .3, .16, y + 1.2, ['brick2', 'brick'], { sides: 8, top: .12, cap: 'ink' }); g.spot('smoke', W * .3, y + 1.3, -D * .3); }
    flag(g, -W / 2 + .1, y - .1, D * (big ? .1 : .4), 1); g.spot('lamp', 0, .8, D / 2 + .2, { r: 3.4 }); g.spot('door', 0, 0, D / 2 + .2);
}
