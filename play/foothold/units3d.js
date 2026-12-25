// The people of every age, cube by cube: workers, foot soldiers, archers and the commander. Riders, engines and aircraft are in machines3d.js.
// Everyone is drawn standing at the origin, facing +z, 24 cubes to a tile. Only a costume is written out here; how a person moves is in pose.js.
import { Grid } from './voxel.js';
import { machineModel } from './machines3d.js';
import { pose } from './pose.js';

const PER = 24, { min, max, floor, abs } = Math;

// Paper bigger than any part, with the model's own coordinates on it. `flip` draws the mirror image, so a right arm is written like a left one.
const SIZE = [56, 56, 72], MID = [28, 8, 30];
class Sketch {
    constructor(flip) { this.grid = new Grid(...SIZE); this.flip = flip; }
    fill(x0, y0, z0, x1, y1, z1, paint, inside) {
        const at = f => typeof f === 'function' ? (x, y, z) => f(this.flip ? MID[0] - 1 - x : x - MID[0], y - MID[1], z - MID[2]) : f;
        if (this.flip) [x0, x1] = [-1 - x1, -1 - x0];
        this.grid.fill(x0 + MID[0], y0 + MID[1], z0 + MID[2], x1 + MID[0], y1 + MID[1], z1 + MID[2], at(paint), inside && at(inside));
        return this;
    }
    box(x0, y0, z0, x1, y1, z1, paint) { return this.fill(x0, y0, z0, x1, y1, z1, paint); }
    // The same on both sides.
    pair(x0, y0, z0, x1, y1, z1, paint) { return this.box(x0, y0, z0, x1, y1, z1, paint).box(-1 - x1, y0, z0, -1 - x0, y1, z1, paint); }
    cut(x0, y0, z0, x1, y1, z1) { return this.box(x0, y0, z0, x1, y1, z1, 'empty'); }
    // A box with its upright edges taken off, and the edges of its top or bottom too, so it reads as round.
    soft(x0, y0, z0, x1, y1, z1, paint, top = 1, low = 0) { return this.fill(x0, y0, z0, x1, y1, z1, paint, (x, y, z) => (x === x0 || x === x1) + (z === z0 || z === z1) + (top && y === y1) + (low && y === y0) < 2); }
    // A shoulder plate: a box with its outer top edge taken off.
    pad(x0, y0, z0, x1, y1, z1, paint) { return this.box(x0, y0, z0, x1, y1, z1, paint).cut(x1, y1, z0, x1, y1, z1); }
    // Colour what is already there and leave the air alone.
    dye(x0, y0, z0, x1, y1, z1, paint) { return this.fill(x0, y0, z0, x1, y1, z1, paint, (x, y, z) => this.get(x, y, z) > 0); }
    get(x, y, z) { return this.grid.get((this.flip ? -1 - x : x) + MID[0], y + MID[1], z + MID[2]); }
    // Single cubes: x, y, z, x, y, z…
    dots(paint, ...at) { for (let i = 0; i < at.length; i += 3) this.box(at[i], at[i + 1], at[i + 2], at[i], at[i + 1], at[i + 2], paint); return this; }

}

// Draw a part and trim it to size. `at` is its joint in the model; things held in a hand are drawn round their own grip instead, given as `from`.
const part = (name, at, draw, { from = at, flip, ...rest } = {}) => {
    const sketch = new Sketch(flip), { data, w, h, d } = sketch.grid, lo = [w, h, d], hi = [0, 0, 0];
    draw(sketch);
    for (let i = 0; i < data.length; i++) if (data[i]) [i % w, floor(i / (w * d)), floor(i / w) % d].forEach((v, a) => { lo[a] = min(lo[a], v); hi[a] = max(hi[a], v); });
    const grid = new Grid(...hi.map((v, a) => v - lo[a] + 1));
    for (let y = 0; y < grid.h; y++) for (let z = 0; z < grid.d; z++) for (let x = 0; x < grid.w; x++) grid.data[x + grid.w * (z + grid.d * y)] = data[lo[0] + x + w * (lo[2] + z + d * (lo[1] + y))];
    return { name, grid, pivot: from.map((v, a) => v + MID[a] - lo[a]), at, ...rest };
};
// When in an attack a swung or thrown weapon gets to its mark (see the films in pose.js); a gun is levelled from the start.
const LANDS = { club: .12, axe: .12, sword: .12, spear: .12, sling: .1, throw: .1 };
// Where the joints are. A commander is a size larger.
const PLAIN = { hip: 8, neck: 15, half: 4, palm: 7 }, GRAND = { hip: 9, neck: 17, half: 5, palm: 8 };
// Put a person together. `look` draws the pieces: leg and arm are written for the left side and told which side they are; weapon is drawn round the grip, pointing +z.
const person = (F, hold, look) => {
    const { hip, neck, half, palm } = F, lefty = hold === 'bow', side = half + 1.5, held = { on: lefty ? 'armL' : 'armR', from: [.5, .5, .5] }, hand = [lefty ? side : -side, palm, .5], arm = { on: 'body', reach: neck - 1.5 - palm };
    const parts = [
        part('body', [0, hip, .5], look.body), part('head', [0, neck, .5], look.head, { on: 'body' }),
        part('legL', [half / 2 + .5, hip, .5], s => look.leg(s, true)), part('legR', [-half / 2 - .5, hip, .5], s => look.leg(s, false), { flip: true }),
        part('armL', [side, neck - 1.5, .5], s => look.arm(s, true), arm), part('armR', [-side, neck - 1.5, .5], s => look.arm(s, false), { ...arm, flip: true })
    ];
    if (look.weapon) parts.push(part('weapon', hand, look.weapon, { ...held, fore: look.fore }));
    if (look.cape) parts.push(part('cape', [0, neck - .5, look.capeAt || -2], look.cape, { on: 'body' }));
    parts.push(...(look.more ? look.more(hand, held) : []));
    const model = { per: PER, parts, hold, height: 0, muzzle: [0, (neck - 4) / PER, .6] }, box = parts.filter(p => p.name === 'head' || p.name === 'body').map(p => p.at[1] - p.pivot[1] + p.grid.h);
    model.height = max(...box) / PER;
    if (look.tip) {
        // Where the weapon's end is as the blow lands, the stone flies or the barrel is level: shots and sparks start there.
        const at = pose(model, { anim: 'attack', t: LANDS[hold] || .05 }), k = parts.findIndex(p => p.name === 'weapon') * 16, [x, y, z] = look.tip.map((v, i) => v + parts[k / 16].pivot[i]);
        model.muzzle = [0, 1, 2].map(i => at[k + i] * x + at[k + 4 + i] * y + at[k + 8 + i] * z + at[k + 12 + i]);
    }
    return model;
};

// ——— What everyone has ———

// A bare head on a neck at height y: eyes, nose and ears. Hair and hats go on afterwards.
const face = (s, y, skin, { ears = true, brow, chin } = {}) => {
    s.soft(-3, y, -2, 2, y + 5, 3, skin, 1, 1).box(-1, y + 1, 4, 0, y + 1, 4, skin).dots('night', -2, y + 2, 3, 1, y + 2, 3);
    if (brow) s.dye(-3, y + 3, 3, -2, y + 3, 3, brow).dye(1, y + 3, 3, 2, y + 3, 3, brow);
    if (chin) s.dye(-3, y, -1, 2, y, 3, chin).dye(-3, y + 1, 0, -3, y + 1, 2, chin).dye(2, y + 1, 0, 2, y + 1, 2, chin);
    if (ears) s.pair(3, y + 1, 0, 3, y + 2, 0, skin);
    return s;
};
// Hair over the top, back and sides, down to `low`, with a fringe.
const hair = (s, y, color, low = 1) => s.fill(-4, y + low, -3, 3, y + 6, 2, color, (x, h, z) => (x === -4 || x === 3) + (z === -3) + (h === y + 6) < 2 && (z < -1 || h > y + 2 || x === -4 || x === 3) && (z < 1 || h > y + 4)).box(-2, y + 5, 3, 1, y + 5, 3, color);
// A shell round the head that leaves the face open: a hood, or the bowl of a helmet if `low` is high.
const shell = (s, y, color, low = 0, front = 3) => s.fill(-4, y + low, -3, 3, y + 6, front, color, (x, h, z) => (x === -4 || x === 3) + (z === -3 || z === front) + (h === y + 6) < 2 && (x === -4 || x === 3 || z === -3 || h > y + 3));
// A leg and its shoe: `high` is how far up the shoe comes. The toe sticks out in front.
const leg = (s, F, cloth, shoe, { high = 2, sole, cuff } = {}) => {
    const w = F.half - 1;
    s.box(1, 0, -1, w, F.hip - 1, 1, cloth).box(1, 0, -1, w, high, 1, shoe).box(1, 0, 2, w, 1, 2, shoe);
    if (sole) s.dye(1, 0, -1, w, 0, 2, sole);
    return cuff ? s.dye(1, high, -1, w, high, 1, cuff) : s;
};
// An arm: sleeve down to `cuff` cubes above the hand, then bare or gloved, and a hand with a thumb.
const arm = (s, F, sleeve, skin, { cuff = 1, bare = skin } = {}) => {
    const x = F.half, y = F.palm, top = F.neck - 1;
    s.box(x, y + 1, -1, x + 2, top, 1, sleeve).cut(x + 2, top, -1, x + 2, top, 1);
    if (cuff) s.dye(x, y + 1, -1, x + 2, y + cuff, 1, bare);
    return s.box(x, y - 1, -1, x + 2, y, 1, skin).box(x, y, 2, x, y, 2, skin);
};
// A strap across chest and back, from the left shoulder (or the right) to the other hip.
const strap = (s, F, color, side = 1, low = F.hip + 1) => {
    const top = F.neck - 1, run = 2 * F.half - 1;
    for (let i = 0; i <= run; i++) { const x = side > 0 ? F.half - 1 - i : i - F.half, y = top - Math.round(i / run * (top - low)); s.dye(x, y - 1, 2, x, y, 2, color).dye(x, y - 1, -2, x, y, -2, color); }
    return s;
};

// ——— Workers ———

// Tools, drawn round the grip with the working end towards +z and the striking side down.
const AGE_METAL = ['stone1', 'iron', 'iron', 'steel', 'teamGlow'], AGE_SHAFT = ['wood2', 'wood1', 'wood1', 'plank', 'ash'], AGE_EDGE = ['bone', 'steel', 'steel', 'ink', 'teamGlow'];
const TOOLS = {
    axe: (s, a) => s.box(0, 0, -4, 0, 0, 8, AGE_SHAFT[a]).box(0, -2, 6, 0, 1, 8, a === 4 ? 'dark' : AGE_METAL[a]).box(0, -3, 5, 0, -3, 9, AGE_EDGE[a]),
    pick: (s, a) => s.box(0, 0, -4, 0, 0, 8, AGE_SHAFT[a]).box(0, -2, 8, 0, 2, 9, a === 4 ? 'dark' : AGE_METAL[a]).box(0, 3, 7, 0, 4, 8, AGE_EDGE[a]).box(0, -4, 7, 0, -3, 8, AGE_EDGE[a]),
    hoe: (s, a) => s.box(0, 0, -5, 0, 0, 10, AGE_SHAFT[a]).box(-1, -3, 10, 1, -1, 10, a === 4 ? 'steel' : AGE_METAL[a]).box(-1, -4, 10, 1, -4, 10, AGE_EDGE[a]),
    hammer: (s, a) => s.box(0, 0, -2, 0, 0, 5, AGE_SHAFT[a]).box(-1, -2, 5, 1, 2, 7, a === 4 ? 'dark' : AGE_METAL[a]).box(-1, -3, 5, 1, -3, 7, AGE_EDGE[a]),
    // A clay tablet, a scroll, a book, a clipboard, and a pane of light. It lies between two hands.
    book: (s, a) => {
        const [cover, page, mark] = [['stone2', 'stone1', 'bone'], ['wood1', 'plaster', 'wood3'], ['brick1', 'ink', 'ash'], ['wood2', 'ink', 'slate'], ['dark', 'screen', 'ink']][a];
        s.box(0, 0, -1, 7, 0, 4, cover).dye(1, 0, 0, 6, 0, 3, page).dye(2, 0, 2, 5, 0, 2, mark).dye(2, 0, 0, 4, 0, 0, mark);
        if (a === 1) s.box(0, 1, -1, 0, 1, 4, cover).box(7, 1, -1, 7, 1, 4, cover);
        if (a === 2) s.dye(3, 1, 0, 4, 1, 3, 'wood3');
        if (a === 3) s.dye(3, 0, 4, 4, 0, 4, 'steel');
    }
};
const FORE = { axe: [0, 0, -3.5], pick: [0, 0, -3.5], hoe: [0, 0, -4.5] };
// What a worker can carry, held against the chest; logs go on the right shoulder.
const LOADS = {
    food: (s, a) => {
        const [side, rim, crop] = [['thatch2', 'thatch1', 'berry'], ['thatch2', 'thatch1', 'wheat1'], ['wood2', 'plank', 'berry'], ['wood1', 'steel', 'wheat1'], ['ash', 'teamDark', 'berry']][a];
        s.box(-3, 8, 3, 2, 10, 7, side).dye(-3, 10, 3, 2, 10, 7, rim).box(-2, 11, 4, 1, 11, 6, crop).dye(-2, 11, 6, -2, 11, 6, 'leaf3').dye(1, 11, 4, 1, 11, 4, 'leaf3');
    },
    wood: (s, a) => s.box(-8, 15, -6, -5, 16, 6, a < 2 ? 'bark1' : 'plank').box(-7, 17, -6, -6, 18, 6, a < 2 ? 'bark1' : 'plank').dye(-8, 15, -6, -5, 18, -6, 'wood1').dye(-8, 15, 6, -5, 18, 6, 'wood1'),
    metal: (s, a) => a < 2 ? s.box(-3, 8, 3, 2, 10, 6, 'ore1').box(-2, 11, 4, 0, 11, 5, 'ore1').dye(-3, 9, 5, -2, 10, 6, 'ore2').dye(1, 8, 6, 2, 9, 6, 'ore2').dye(1, 10, 3, 2, 10, 4, 'ore2')
        : s.box(-3, 8, 3, 2, 10, 6, 'copper').dye(0, 8, 3, 2, 10, 6, 'steel').dye(-3, 8, 3, 2, 8, 6, a > 3 ? 'dark' : 'wood2').box(-2, 11, 4, 1, 12, 5, 'steel'),
    insight: (s, a) => s.box(-3, 8, 3, 2, 8, 6, a < 3 ? 'wood2' : 'dark').box(-2, 9, 4, -1, 12, 5, 'crystal1').box(0, 9, 4, 1, 10, 5, 'crystal2')
};
const worker = (age, look) => {
    const model = person(PLAIN, 'none', { ...look, more: (hand, held) => [
        ...(look.more ? look.more(hand, held) : []),
        ...Object.keys(TOOLS).map(t => part(t, hand, s => TOOLS[t](s, age), { ...held, fore: FORE[t] })), ...Object.keys(LOADS).map(l => part(l, [0, 8, 3], s => LOADS[l](s, age), { on: 'body' }))
    ] });
    model.load = Object.fromEntries(Object.keys(LOADS).map(l => [l, l]));
    return model;
};

const workers = [
    // Forager: a hide off one shoulder, a dyed sash, and a woven basket on the back.
    () => worker(0, {
        leg: (s, left) => leg(s, PLAIN, 'skin1', 'leather', { high: 1, sole: 'wood3' }).dye(1, 2, -1, 3, left ? 3 : 2, 1, 'thatch1'),
        body: s => {
            s.soft(-4, 8, -2, 3, 14, 2, 'fur', 0).box(-4, 6, -2, -1, 8, 2, 'fur').box(0, 5, -2, 3, 8, 2, 'fur').dye(-4, 12, -2, -2, 14, 2, 'skin1').dye(-3, 11, -2, -3, 11, 2, 'skin1').dye(-4, 9, -2, 3, 9, 2, 'thatch1');
            strap(s, PLAIN, 'team').box(-1, 14, 3, 0, 14, 3, 'bone').dots('bone', -3, 13, 3, 2, 13, 3);
            // The basket: three weaves, a dyed rim, and the morning's finds.
            s.box(-3, 7, -7, 2, 14, -3, 'thatch2').dye(-3, 9, -7, 2, 9, -3, 'thatch1').dye(-3, 11, -7, 2, 11, -3, 'thatch1').dye(-3, 14, -7, 2, 14, -3, 'team').box(-2, 14, -6, 1, 14, -4, 'wood3').dots('leaf3', -1, 14, -5, -2, 15, -6, 0, 15, -4).dots('berry', 1, 15, -5, 0, 14, -6);
        },
        head: s => { hair(face(s, 15, 'skin1'), 15, 'hair2', 0).dye(-4, 19, -3, 3, 19, 3, 'team').box(-1, 22, -2, 0, 23, -1, 'hair2').box(-3, 22, -2, 2, 22, -2, 'bone').box(3, 20, -2, 3, 23, -2, 'ink').dots('team', 3, 22, -2); },
        arm: (s, left) => arm(s, PLAIN, 'skin1', 'skin1').dye(4, 8, -1, 6, left ? 9 : 8, 1, 'leather').dye(4, 12, -1, 6, 12, 1, left ? 'skin1' : 'bone')
    }),
    // Builder: a dyed hood, a leather apron with a pocket, and a coil of rope.
    () => worker(1, {
        leg: s => leg(s, PLAIN, 'clothDark', 'leather', { sole: 'wood3', cuff: 'wood1' }),
        body: s => {
            s.soft(-4, 8, -2, 3, 14, 2, 'sand', 0).box(-4, 5, -2, 3, 8, 2, 'sand').dye(-4, 5, -2, 3, 5, 2, 'wheat2').dye(-4, 9, -2, 3, 9, 2, 'wood3');
            s.box(-3, 5, 3, 2, 12, 3, 'leather').dye(-3, 9, 3, 2, 9, 3, 'wood3').dye(-2, 6, 3, 1, 7, 3, 'wood1').dye(-1, 9, 3, 0, 9, 3, 'brass').dye(1, 7, 3, 1, 8, 3, 'steel');
            s.soft(-5, 13, -3, 4, 15, 3, 'team', 0).dye(-5, 13, -3, 4, 13, 3, 'teamDark');
            s.box(-3, 6, -4, 2, 11, -3, 'thatch1').cut(-3, 6, -4, -3, 6, -3).cut(2, 6, -4, 2, 6, -3).cut(-1, 8, -4, 0, 9, -3).dye(-3, 9, -4, 2, 9, -4, 'thatch2').dye(-3, 7, -4, 2, 7, -4, 'thatch2');
        },
        head: s => { face(shell(s, 15, 'team').dye(-4, 15, 3, 3, 21, 3, 'teamDark'), 15, 'skin2', { ears: false, chin: 'hair1' }).box(-1, 17, -5, 0, 20, -4, 'team').box(-1, 15, -6, 0, 17, -5, 'team'); },
        arm: s => arm(s, PLAIN, 'sand', 'skin2', { cuff: 3 }).dye(4, 11, -1, 6, 11, 1, 'plaster').dye(4, 13, -1, 6, 14, 1, 'team')
    }),
    // Craftsman: waistcoat, rolled sleeves, a broad hat, and plans rolled up on the back.
    () => worker(2, {
        leg: s => leg(s, PLAIN, 'clothDark', 'leather', { high: 1, sole: 'wood3' }).dye(1, 2, -1, 3, 4, 1, 'plaster').dots('brass', 2, 1, 3),
        body: s => {
            s.soft(-4, 8, -2, 3, 14, 2, 'team', 0).box(-4, 7, -2, 3, 9, 2, 'clothDark').dye(-1, 9, 2, 0, 14, 2, 'ink').dye(-4, 14, -2, 3, 14, 2, 'ink').dots('brass', -2, 11, 3, -2, 13, 3);
            s.box(-3, 5, 3, 2, 9, 3, 'leather').dye(-4, 9, -2, 3, 9, 3, 'wood3').box(1, 10, 3, 1, 11, 3, 'steel').dye(-2, 6, 3, 0, 7, 3, 'wood1').box(-2, 13, 3, 1, 14, 3, 'brick1').dots('brick1', 0, 12, 3);
            s.box(-3, 8, -5, 1, 12, -3, 'leather').dye(-3, 11, -5, 1, 12, -5, 'wood1').dye(-1, 10, -5, -1, 10, -5, 'brass').box(-1, 13, -4, 0, 17, -4, 'plaster').dye(-1, 15, -4, 0, 15, -4, 'brick1').box(1, 13, -4, 1, 15, -4, 'ink');
        },
        head: s => {
            face(s, 15, 'skin3', { chin: 'hair1' }).pair(3, 17, -3, 3, 19, 0, 'hair1').box(-3, 15, -3, 2, 19, -3, 'hair1');
            s.soft(-5, 20, -4, 4, 20, 5, 'wood1', 0).box(-3, 21, -2, 2, 23, 3, 'wood1').dye(-3, 21, -2, 2, 21, 3, 'team').cut(-3, 23, -2, 2, 23, -2).box(3, 21, -1, 3, 24, -1, 'ink').box(3, 23, -2, 3, 25, -2, 'ink');
        },
        arm: s => arm(s, PLAIN, 'ink', 'skin3', { cuff: 2 }).dye(4, 10, -1, 6, 10, 1, 'plaster').dye(4, 12, -1, 6, 12, 1, 'team')
    }),
    // Mechanic: overalls, a painted hard hat with a lamp, and a toolbox on the back.
    () => worker(3, {
        leg: s => leg(s, PLAIN, 'glass', 'leather', { sole: 'dark', cuff: 'slate' }).dye(1, 5, 1, 3, 6, 1, 'slate'),
        body: s => {
            s.soft(-4, 8, -2, 3, 14, 2, 'plaster', 0).dye(-4, 8, -2, 3, 11, 2, 'glass').dye(-3, 12, 2, 2, 13, 2, 'glass').dye(-3, 14, -2, -3, 14, 2, 'glass').dye(2, 14, -2, 2, 14, 2, 'glass').dye(-3, 12, -2, 2, 13, -2, 'glass').dots('brass', -3, 13, 3, 2, 13, 3);
            s.dye(-1, 11, 2, 1, 12, 2, 'slate').dye(1, 12, 2, 1, 12, 2, 'ink').dye(-4, 9, -2, 3, 9, 2, 'leather').box(-4, 7, 3, -3, 9, 3, 'leather').box(-4, 10, 3, -4, 11, 3, 'steel').box(2, 8, 3, 3, 9, 3, 'leather').dots('brick1', 3, 10, 3);
            s.box(-3, 9, -6, 2, 13, -3, 'iron').dye(-3, 11, -6, 2, 11, -3, 'team').box(-1, 14, -5, 0, 14, -4, 'steel').dye(-2, 12, -6, -2, 12, -6, 'brass').dye(1, 12, -6, 1, 12, -6, 'brass').dye(-3, 13, -6, 2, 13, -3, 'steel');
        },
        head: s => {
            face(s, 15, 'skin1', { ears: false }).dye(-2, 16, 3, 1, 16, 3, 'hair2').box(-3, 16, -3, 2, 18, -3, 'hair2');
            s.soft(-4, 19, -3, 3, 22, 3, 'team').box(-3, 19, 4, 2, 19, 5, 'team').box(-1, 22, -3, 0, 22, 3, 'teamDark').box(-1, 20, 4, 0, 21, 4, 'lamp');
            s.pair(3, 16, -1, 3, 18, 0, 'dark');
        },
        arm: s => arm(s, PLAIN, 'plaster', 'leather', { cuff: 2 }).dye(4, 10, -1, 6, 10, 1, 'ash').dye(4, 12, -1, 6, 12, 1, 'team')
    }),
    // Fabricator: a pale suit in a powered frame, big gripping arms, and a lamp on a boom.
    () => worker(4, {
        leg: s => leg(s, PLAIN, 'slate', 'ink', { high: 3, sole: 'dark' }).dye(1, 5, 1, 3, 6, 1, 'ink').dye(3, 2, 0, 3, 7, 0, 'steel').dye(3, 5, 0, 3, 5, 0, 'teamGlow'),
        body: s => {
            s.box(-4, 8, -2, 3, 14, 2, 'slate').box(-3, 11, 3, 2, 14, 3, 'ink').dye(-1, 12, 3, 0, 13, 3, 'teamGlow').dye(-4, 8, -2, 3, 9, 2, 'dark').dye(-1, 9, 2, 0, 9, 2, 'teamGlow').dye(-4, 13, -2, 3, 14, 2, 'ink');
            s.box(-4, 8, -6, 3, 14, -3, 'ink').cut(-4, 14, -6, 3, 14, -6).dye(-1, 8, -6, 0, 13, -6, 'team').dye(-3, 10, -6, -3, 12, -6, 'teamGlow').dye(2, 10, -6, 2, 12, -6, 'teamGlow').dye(-1, 14, -5, 0, 14, -3, 'team');
            s.box(3, 15, -4, 3, 22, -4, 'steel').box(3, 22, -3, 3, 22, 1, 'steel').box(3, 21, 0, 3, 21, 2, 'dark').dye(3, 21, 2, 3, 21, 2, 'screen').dye(3, 18, -4, 3, 18, -4, 'team');
        },
        head: s => s.soft(-4, 15, -3, 3, 21, 3, 'ink').dye(-1, 21, -2, 0, 21, 2, 'team').box(-1, 19, 4, 0, 20, 4, 'team').dye(-3, 17, 3, 2, 18, 3, 'teamGlow').dye(-4, 17, 1, 3, 18, 2, 'dark').dye(-2, 15, 3, 1, 16, 3, 'ash').pair(4, 16, -1, 4, 18, 0, 'ash'),
        arm: s => s.box(4, 11, -1, 6, 14, 1, 'slate').box(4, 7, -2, 7, 10, 2, 'ink').dye(7, 7, -1, 7, 10, 1, 'team').dye(4, 7, -2, 7, 7, 2, 'ash').dye(5, 9, 2, 5, 9, 2, 'teamGlow').pad(4, 13, -2, 7, 15, 2, 'ink').dye(4, 13, -2, 7, 13, 2, 'team').box(4, 6, -1, 6, 6, 1, 'dark').box(4, 5, 1, 4, 6, 2, 'steel').box(6, 5, 1, 6, 6, 2, 'steel')
    })
];

// ——— Foot soldiers ———
const foot = [
    // Clubman: painted face and chest, a dyed pelt over the shoulders, and a club set with flint.
    () => person(PLAIN, 'club', {
        leg: s => leg(s, PLAIN, 'skin2', 'fur', { high: 3, sole: 'leather' }).dye(1, 2, -1, 3, 2, 1, 'thatch1'),
        body: s => {
            s.soft(-4, 8, -2, 3, 14, 2, 'skin2', 0).box(-4, 6, -2, 3, 9, 2, 'fur').box(-4, 5, -2, -3, 5, 2, 'fur').box(1, 5, -2, 2, 5, 2, 'fur').box(-1, 4, 3, 0, 9, 3, 'team').dye(-4, 9, -2, 3, 9, 2, 'leather').dots('bone', -1, 9, 3);
            s.dye(-3, 11, 2, -2, 11, 2, 'team').dye(1, 11, 2, 2, 11, 2, 'team');
            s.box(-4, 5, -4, 3, 12, -3, 'team').box(-4, 4, -4, -2, 4, -3, 'team').box(1, 4, -4, 2, 4, -3, 'team').dye(-1, 7, -4, 0, 11, -4, 'bone').box(-5, 13, -4, 4, 15, 0, 'fur').cut(-5, 15, -4, 4, 15, -4).dots('bone', -3, 12, 3, -1, 11, 3, 0, 11, 3, 2, 12, 3);
        },
        head: s => { hair(face(s, 15, 'skin2', { ears: false, chin: 'copper' }), 15, 'copper', 0).box(-2, 14, 3, 1, 15, 4, 'copper').dye(-3, 17, 3, -3, 18, 3, 'team').dye(2, 17, 3, 2, 18, 3, 'team').box(-1, 21, -3, 0, 24, -2, 'copper').dye(-1, 22, -3, 0, 22, -2, 'bone'); },
        arm: s => arm(s, PLAIN, 'skin2', 'skin2').dye(4, 8, -1, 6, 9, 1, 'fur').pad(4, 12, -2, 7, 15, 2, 'fur').dye(4, 12, -2, 7, 12, 2, 'team'),
        weapon: s => s.box(0, 0, -3, 0, 0, 4, 'wood1').dye(0, 0, -1, 0, 0, 1, 'leather').box(-1, 0, 5, 1, 0, 8, 'wood1').box(0, -1, 5, 0, 1, 8, 'wood1').box(-1, -1, 9, 1, 1, 13, 'wood1').box(-1, -1, 7, 1, 1, 7, 'team').dots('bone', 0, 2, 11, 0, -2, 11, 2, 0, 11, -2, 0, 11), tip: [0, 0, 12]
    }),
    // Spearman: scales over a dyed tunic, a crested helmet, a round shield and a long spear.
    () => person(PLAIN, 'spear', {
        leg: s => leg(s, PLAIN, 'skin1', 'leather', { high: 1, sole: 'wood3' }).dye(1, 3, 0, 3, 5, 1, 'iron').dye(1, 6, 0, 3, 6, 1, 'steel'),
        body: s => {
            s.soft(-4, 9, -2, 3, 14, 2, 'iron', 0).box(-4, 5, -2, 3, 8, 2, 'team').dye(-4, 11, -2, 3, 11, 2, 'steel').dye(-4, 13, -2, 3, 13, 2, 'steel').dye(-4, 9, -2, 3, 9, 2, 'leather').box(-1, 8, 3, 0, 9, 3, 'brass');
            s.dye(-4, 5, -2, 3, 5, 2, 'teamDark').box(-3, 6, 3, -3, 8, 3, 'leather').box(2, 6, 3, 2, 8, 3, 'leather').box(-3, 6, -3, -3, 8, -3, 'leather').box(2, 6, -3, 2, 8, -3, 'leather').box(-3, 14, -2, 2, 15, 3, 'team');
        },
        head: s => {
            face(s, 15, 'skin1', { ears: false, chin: 'hair2' }).box(-3, 15, -3, 2, 17, -3, 'hair2');
            shell(s, 15, 'steel', 3).dye(-4, 18, -3, 3, 18, 3, 'brass').pair(3, 15, 0, 3, 17, 2, 'steel').box(-1, 17, 4, 0, 19, 4, 'brass').pair(3, 17, -3, 3, 17, -1, 'steel');
            s.box(-1, 22, -3, 0, 24, 3, 'team').dye(-1, 22, -3, 0, 22, 3, 'iron').box(-1, 25, -4, 0, 25, 1, 'team').box(-1, 18, -5, 0, 24, -4, 'team');
        },
        arm: s => arm(s, PLAIN, 'skin1', 'skin1').dye(4, 8, -1, 6, 9, 1, 'leather').dye(4, 11, -1, 6, 12, 1, 'team').pad(4, 13, -2, 7, 15, 2, 'iron').dye(4, 13, -2, 7, 13, 2, 'steel'),
        weapon: s => s.box(0, 0, -9, 0, 0, 15, 'wood1').dye(0, 0, -9, 0, 0, -9, 'iron').dye(0, 0, -1, 0, 0, 1, 'leather').box(0, -1, 13, 0, 1, 14, 'team').box(-1, 0, 13, 1, 0, 14, 'team').box(-1, 0, 16, 1, 0, 18, 'steel').box(0, 0, 19, 0, 0, 21, 'ink'), tip: [0, 0, 20],
        more: hand => [part('shield', [5.5, 7, .5], s => {
            // Bronze boss, pale cross, painted field, iron rim.
            const far = (x, y) => Math.hypot(x - .5, y - .5);
            s.fill(-5, -5, 1, 6, 6, 1, (x, y) => far(x, y) > 4.6 ? 'steel' : x === 0 || x === 1 || y === 0 || y === 1 ? 'ink' : 'team', (x, y) => far(x, y) < 5.6).box(-1, -1, 2, 2, 2, 2, 'steel').box(0, 0, 3, 1, 1, 3, 'brass');
        }, { on: 'armL', from: [.5, .5, .5] })]
    }),
    // Musketeer: a long coat with bright facings, white belts, a three-cornered hat and a blanket roll.
    () => person(PLAIN, 'musket', {
        leg: s => leg(s, PLAIN, 'ink', 'dark', { high: 4, sole: 'coal' }).dye(1, 4, -1, 3, 4, 1, 'leather'),
        body: s => {
            s.soft(-4, 8, -2, 3, 14, 2, 'teamDark', 0).box(-4, 4, -2, 3, 8, 1, 'teamDark').cut(-1, 4, -2, 0, 6, -2).dye(-4, 4, -2, 3, 4, 1, 'team').dye(-2, 8, 2, 1, 14, 2, 'ink').dye(-3, 10, 2, -3, 14, 2, 'team').dye(2, 10, 2, 2, 14, 2, 'team').box(-2, 7, 2, 1, 9, 2, 'ink');
            strap(strap(s, PLAIN, 'bone'), PLAIN, 'bone', -1).box(-1, 11, 3, 0, 12, 3, 'brass').box(-3, 15, -2, 2, 15, 2, 'team').box(-1, 14, 3, 0, 14, 3, 'ink');
            s.box(-3, 9, -5, 2, 13, -3, 'fur').dye(-3, 12, -5, 2, 12, -5, 'leather').dye(-2, 11, -5, -2, 11, -5, 'brass').dye(1, 11, -5, 1, 11, -5, 'brass').box(-5, 14, -6, 4, 15, -3, 'team').dye(-3, 14, -6, -3, 15, -3, 'leather').dye(2, 14, -6, 2, 15, -3, 'leather').box(-4, 6, -4, -2, 8, -3, 'leather').dye(-3, 7, -4, -3, 7, -4, 'brass');
        },
        head: s => {
            face(s, 15, 'skin3', { ears: false }).pair(3, 16, -3, 3, 19, 0, 'ash').box(-3, 16, -3, 2, 19, -3, 'ash').box(-1, 12, -4, 0, 17, -4, 'ash').dye(-1, 15, -4, 0, 15, -4, 'team');
            // Three corners: two behind, one in front, with a pale edge turned up.
            const wide = z => z < -2 ? 7 : z < 1 ? 6 : z < 4 ? 5 : z < 6 ? 3 : 1;
            s.fill(-7, 20, -4, 6, 21, 7, (x, y) => y === 21 ? 'ink' : 'slate', (x, y, z) => abs(x + .5) < wide(z) && (y === 20 || abs(x + .5) > wide(z + 1) - 1 || z === -4)).box(-3, 21, -2, 2, 22, 3, 'slate').dye(-1, 22, -2, 0, 22, 3, 'team').box(3, 21, 1, 3, 24, 1, 'team').box(3, 24, 0, 3, 25, 0, 'team');
        },
        arm: s => arm(s, PLAIN, 'teamDark', 'skin3').dye(4, 8, -1, 6, 10, 1, 'team').dye(6, 9, 0, 6, 9, 0, 'brass').dye(4, 13, -1, 6, 14, 1, 'team').dye(4, 12, -1, 6, 12, 1, 'ink'),
        weapon: s => s.box(0, -2, -8, 0, 0, -6, 'wood1').box(0, -1, -5, 0, 0, -3, 'wood1').box(0, -1, -2, 0, -1, 11, 'wood1').box(0, 0, -2, 0, 0, 14, 'steel').dye(0, -1, 3, 0, 0, 3, 'brass').dye(0, -1, 8, 0, 0, 8, 'brass').box(-1, 0, -1, -1, 1, 0, 'brass').dots('brass', 0, -2, -1).box(0, -1, 14, 0, -1, 19, 'ink'), fore: [0, -1.4, 5.5], tip: [0, 0, 14]
    }),
    // Rifleman: steel helmet with a painted ridge, a dyed scarf, webbing with pouches, and a full pack.
    () => person(PLAIN, 'rifle', {
        leg: s => leg(s, PLAIN, 'cloth', 'leather', { sole: 'dark' }).dye(1, 3, -1, 3, 5, 1, 'sand').dye(1, 4, -1, 3, 4, 1, 'wheat2'),
        body: s => {
            s.soft(-4, 8, -2, 3, 14, 2, 'cloth', 0).box(-4, 6, -2, 3, 8, 2, 'cloth').dye(-4, 9, -2, 3, 9, 2, 'sand').dye(-3, 10, -2, -3, 14, 2, 'sand').dye(2, 10, -2, 2, 14, 2, 'sand').box(-4, 8, 3, -2, 10, 3, 'sand').box(1, 8, 3, 3, 10, 3, 'sand').dye(-4, 10, 3, 3, 10, 3, 'wheat2').dye(-1, 9, 2, 0, 9, 2, 'steel');
            s.box(-4, 15, -2, 3, 15, 4, 'team').box(-3, 14, 3, 2, 14, 4, 'team').box(1, 11, 3, 2, 13, 3, 'team');
            s.box(-3, 8, -6, 2, 13, -3, 'moss').dye(-3, 11, -6, 2, 11, -3, 'sand').dye(-1, 9, -6, 0, 10, -6, 'sand').box(-5, 14, -7, 4, 16, -4, 'team').cut(-5, 16, -7, 4, 16, -7).dye(-3, 14, -7, -3, 16, -4, 'sand').dye(2, 14, -7, 2, 16, -4, 'sand').box(3, 8, -5, 3, 13, -5, 'wood1').box(3, 5, -6, 3, 7, -4, 'iron');
        },
        head: s => {
            face(s, 15, 'skin2', { ears: false }).box(-3, 16, -3, 2, 18, -3, 'hair1').dye(-3, 15, 1, -3, 18, 1, 'leather').dye(2, 15, 1, 2, 18, 1, 'leather');
            s.soft(-5, 19, -4, 4, 19, 5, 'moss', 0).soft(-4, 20, -3, 3, 22, 3, 'moss').dye(-1, 20, -3, 0, 22, 3, 'team');
        },
        arm: (s, left) => arm(s, PLAIN, 'cloth', 'skin2').dye(4, 9, -1, 6, 9, 1, 'sand').dye(left ? 6 : 4, 11, -1, 6, 12, 1, left ? 'team' : 'cloth').box(4, 14, -1, 6, 14, 1, 'team'),
        weapon: s => s.box(0, -2, -7, 0, 0, -5, 'wood1').box(0, -1, -4, 0, 0, -2, 'wood1').box(0, -1, -1, 0, 1, 2, 'gun').box(0, -1, 3, 0, -1, 9, 'wood1').box(0, 0, 3, 0, 0, 14, 'gun').box(0, -4, 1, 0, -2, 2, 'iron').dots('steel', 0, 1, 13, 0, 2, 0, 1, 1, 0).dye(0, -1, 9, 0, 0, 9, 'steel').box(0, 0, 13, 0, 0, 14, 'steel'), fore: [0, -1.4, 5.5], tip: [0, 0, 14]
    }),
    // Sentinel: pale plates over a dark suit, broad painted shoulders, and light in every seam.
    () => person(PLAIN, 'rifle', {
        leg: s => leg(s, PLAIN, 'slate', 'ink', { high: 5, sole: 'dark' }).dye(1, 2, -1, 3, 2, 1, 'ash').dye(3, 3, 0, 3, 7, 0, 'teamGlow'),
        body: s => {
            s.box(-4, 8, -2, 3, 14, 2, 'slate').box(-4, 11, 3, 3, 14, 3, 'ink').dye(-4, 11, 3, -4, 11, 3, 'slate').dye(3, 11, 3, 3, 11, 3, 'slate').dye(-4, 12, -2, 3, 14, 2, 'ink').dye(-1, 11, 3, 0, 14, 3, 'teamGlow').dye(-2, 14, 3, 1, 14, 3, 'teamGlow').dye(-4, 9, -2, 3, 9, 2, 'ash').dye(-1, 9, 2, 0, 9, 2, 'teamGlow');
            s.box(-4, 6, -1, -3, 8, 3, 'ink').box(2, 6, -1, 3, 8, 3, 'ink').box(-1, 6, 2, 0, 8, 2, 'team').box(-4, 15, -4, 3, 16, -2, 'ink').dye(-4, 16, -4, 3, 16, -2, 'ash');
            s.box(-3, 8, -5, 2, 14, -3, 'ash').dye(-1, 8, -5, 0, 14, -4, 'team').dye(-3, 8, -5, -2, 9, -4, 'teamGlow').dye(1, 8, -5, 2, 9, -4, 'teamGlow');
        },
        head: s => s.soft(-4, 15, -3, 3, 21, 3, 'ink').dye(-3, 17, 3, 2, 18, 3, 'teamGlow').dye(-1, 15, 3, 0, 17, 3, 'dark').dye(-3, 19, 3, 2, 19, 3, 'ash').dye(-4, 17, 1, 3, 18, 2, 'dark').box(-1, 21, -4, 0, 22, 3, 'team').box(-1, 18, -4, 0, 20, -4, 'team').pair(4, 16, -1, 4, 18, 0, 'ash'),
        arm: s => arm(s, PLAIN, 'slate', 'dark').pad(4, 12, -2, 7, 16, 2, 'team').dye(4, 12, -2, 7, 12, 2, 'ink').dye(4, 14, -2, 7, 14, 2, 'teamGlow').box(4, 8, -1, 6, 10, 2, 'ink').dye(6, 9, 0, 6, 9, 1, 'teamGlow'),
        weapon: s => s.box(0, -2, -6, 0, 1, -4, 'slate').box(-1, -1, -3, 1, 1, 4, 'ink').dye(-1, 0, -2, 1, 0, 3, 'ash').box(0, 1, 5, 0, 1, 14, 'steel').box(0, -1, 5, 0, -1, 14, 'steel').box(0, 0, 5, 0, 0, 13, 'teamGlow').dye(0, -1, 9, 0, 1, 9, 'ink').box(0, 2, -1, 0, 2, 2, 'dark').dye(0, 2, 2, 0, 2, 2, 'screen').dye(-1, -1, 3, 1, 1, 3, 'team'), fore: [0, -1.4, 5], tip: [0, 0, 14]
    })
];

// ——— Archers, throwers and gunners ———
const bow = [
    // Slinger: a dyed poncho with a pale fringe, a long braid, and a bag of river stones.
    () => person(PLAIN, 'sling', {
        leg: (s, left) => leg(s, PLAIN, 'skin3', 'leather', { high: 1, sole: 'wood3' }).dye(1, 3, -1, 3, left ? 5 : 3, 1, 'plaster'),
        body: s => {
            s.soft(-4, 8, -2, 3, 14, 2, 'leather', 0).box(-3, 5, -2, 2, 8, 2, 'fur').dye(-4, 9, -2, 3, 9, 2, 'thatch1').box(-1, 4, 3, 0, 8, 3, 'plaster').dye(-1, 6, 3, 0, 6, 3, 'team');
            s.box(-5, 12, -4, 4, 15, 3, 'team').cut(-5, 15, -4, 4, 15, -4).box(-3, 11, 3, 2, 11, 3, 'team').box(-1, 10, 3, 0, 10, 3, 'team').box(-3, 11, -4, 2, 11, -4, 'team').box(-1, 10, -4, 0, 10, -4, 'team').dye(-5, 12, -4, -4, 12, 3, 'bone').dye(3, 12, -4, 4, 12, 3, 'bone').dye(-5, 14, -4, 4, 14, 3, 'teamDark');
            s.box(2, 6, 3, 4, 8, 4, 'fur').box(2, 9, 3, 4, 9, 4, 'stone1').dots('bone', 3, 8, 5);
        },
        head: s => { hair(face(s, 15, 'skin3'), 15, 'hair1', 0).dye(-4, 19, -3, 3, 19, 3, 'plaster').dye(-1, 19, -3, 0, 19, 3, 'team').box(-1, 10, -5, 0, 18, -4, 'hair1').dye(-1, 11, -5, 0, 11, -4, 'team').dye(-1, 14, -5, 0, 14, -4, 'bone').box(-4, 19, -4, -4, 23, -4, 'ink').box(-3, 19, -4, -3, 22, -4, 'team').dye(-2, 16, 3, -2, 16, 3, 'plaster').dye(1, 16, 3, 1, 16, 3, 'plaster'); },
        arm: (s, left) => arm(s, PLAIN, 'skin3', 'skin3').dye(4, 8, -1, 6, 9, 1, left ? 'leather' : 'thatch1').box(4, 13, -1, 6, 14, 1, 'team').dye(4, 12, -1, 6, 12, 1, 'bone'),
        weapon: s => s.box(-1, 0, 1, -1, 0, 5, 'thatch1').box(1, 0, 1, 1, 0, 5, 'thatch1').box(-1, -1, 6, 1, -1, 8, 'leather').box(-1, 0, 6, -1, 0, 8, 'leather').box(1, 0, 6, 1, 0, 8, 'leather'), tip: [0, 0, 7],
        more: (hand, held) => [part('shot', hand, s => s.box(-1, 0, 6, 1, 1, 8, 'stone1'), held)]
    }),
    // Archer: a pointed cap with a long feather, a dyed cloak, and a full quiver.
    () => person(PLAIN, 'bow', {
        leg: s => leg(s, PLAIN, 'clothDark', 'leather', { high: 4, sole: 'wood3', cuff: 'wood1' }),
        body: s => {
            s.soft(-4, 8, -2, 3, 14, 2, 'wood1', 0).box(-4, 5, -2, 3, 8, 2, 'sand').dye(-4, 5, -2, 3, 5, 2, 'team').dye(-4, 9, -2, 3, 9, 2, 'wood3').dots('brass', -1, 9, 3, 0, 9, 3).dye(-1, 10, 2, 0, 13, 2, 'sand').box(-3, 6, 3, -2, 8, 3, 'leather');
            strap(s, PLAIN, 'leather', -1).soft(-4, 14, -3, 3, 15, 3, 'team', 0).box(1, 14, 4, 2, 14, 4, 'brass');
            s.box(-4, 8, -6, -2, 16, -4, 'leather').dye(-4, 15, -6, -2, 15, -4, 'brass').dye(-4, 10, -6, -2, 10, -4, 'wood3').box(-4, 17, -6, -4, 19, -6, 'ink').box(-2, 17, -6, -2, 20, -6, 'team').box(-3, 17, -4, -3, 20, -4, 'ink').box(-4, 17, -4, -4, 18, -4, 'team');
        },
        head: s => {
            hair(face(s, 15, 'skin1'), 15, 'hair2', 0).box(-3, 13, -3, 2, 14, -3, 'hair2');
            s.soft(-4, 20, -3, 3, 21, 3, 'moss', 0).soft(-3, 22, -3, 2, 22, 2, 'moss').box(-2, 20, 4, 1, 20, 4, 'moss').box(-1, 20, 5, 0, 20, 6, 'moss').dye(-4, 20, -3, 3, 20, 3, 'wood3').box(3, 21, -1, 3, 22, 0, 'team').box(3, 22, -5, 3, 23, -2, 'team').box(3, 24, -8, 3, 24, -4, 'team').box(3, 23, -7, 3, 23, -6, 'teamDark');
        },
        arm: (s, left) => arm(s, PLAIN, 'sand', 'skin1').dye(4, 8, -1, 6, left ? 11 : 9, 1, 'leather').box(4, 13, -2, 6, 14, 2, 'team').cut(6, 14, -2, 6, 14, 2),
        cape: s => s.box(-4, 9, -3, 3, 14, -3, 'team').box(-5, 4, -4, 4, 8, -4, 'team').dye(-5, 4, -4, 4, 4, -4, 'teamDark').cut(-5, 8, -4, -5, 8, -4).cut(4, 8, -4, 4, 8, -4), capeAt: -2.5,
        weapon: s => { for (const e of [1, -1]) s.box(0, e, 0, 0, 3 * e, 1, 'wood1').box(0, 4 * e, 0, 0, 6 * e, 0, 'wood1').box(0, 7 * e, -1, 0, 8 * e, -1, 'wood1').box(0, 9 * e, -2, 0, 9 * e, -2, 'bone'); s.box(0, -1, 0, 0, 1, 1, 'leather'); }, fore: [0, 0, -2], tip: [0, 0, 3],
        more: (hand, held) => [
            part('shot', hand, s => s.box(0, 0, -2, 0, 0, 10, 'wood1').box(0, 0, 11, 0, 0, 12, 'ink').box(0, -1, -2, 0, 1, 0, 'team'), held),
            ...[1, -1].map(e => part(e > 0 ? 'cordA' : 'cordB', [hand[0], hand[1] + 9 * e, hand[2] - 2], s => s.box(0, -9, 0, 0, -1, 0, 'ink'), { on: 'armL', from: [.5, 0, .5], reach: 9 }))
        ]
    }),
    // Grenadier: a tall cap with a painted plate, a pale coat, and a bag of iron eggs.
    () => person(PLAIN, 'throw', {
        leg: s => leg(s, PLAIN, 'slate', 'leather', { high: 4, sole: 'wood3', cuff: 'brass' }),
        body: s => {
            s.soft(-4, 8, -2, 3, 14, 2, 'plaster', 0).box(-4, 5, -2, 3, 8, 1, 'plaster').dye(-4, 5, -2, 3, 5, 1, 'team').dye(-3, 10, 2, -2, 14, 2, 'team').dye(1, 10, 2, 2, 14, 2, 'team').dye(-1, 10, 2, 0, 14, 2, 'ink').dye(-4, 8, -2, 3, 9, 2, 'team').box(-4, 5, 2, -3, 8, 2, 'team').box(-3, 14, -2, 2, 15, 2, 'team');
            strap(s, PLAIN, 'leather', -1).box(-1, 11, 3, 0, 12, 3, 'brass');
            s.box(1, 5, 2, 4, 8, 5, 'leather').dye(1, 8, 2, 4, 8, 5, 'wood3').box(1, 9, 3, 2, 10, 4, 'iron').box(3, 9, 3, 4, 9, 4, 'iron').dye(2, 6, 5, 3, 7, 5, 'brass');
            // A short gun slung across the back.
            s.box(-2, 4, -4, -2, 9, -3, 'wood1').dye(-2, 4, -4, -2, 4, -3, 'brass').box(-2, 10, -4, -2, 18, -4, 'steel').dye(-2, 12, -4, -2, 12, -4, 'brass');
        },
        head: s => {
            face(s, 15, 'skin2').dye(-3, 16, 3, -2, 16, 3, 'hair1').dye(1, 16, 3, 2, 16, 3, 'hair1').box(-2, 15, 4, 1, 15, 4, 'hair1').box(-3, 15, -3, 2, 18, -3, 'hair1');
            s.box(-4, 19, -3, 3, 22, 2, 'wood3').box(-3, 23, -2, 2, 25, 2, 'wood3').box(-1, 26, 0, 0, 27, 1, 'team');
            s.fill(-4, 19, 3, 3, 27, 3, (x, y) => y === 19 || abs(x + .5) + (y > 22) + (y > 25) > 3 ? 'brass' : 'team', (x, y) => abs(x + .5) + (y > 22) + (y > 25) < 4).dye(-1, 21, 3, 0, 23, 3, 'brass');
        },
        arm: s => arm(s, PLAIN, 'plaster', 'skin2').dye(4, 8, -1, 6, 10, 1, 'team').dye(6, 9, 0, 6, 9, 0, 'brass').dye(4, 13, -1, 6, 14, 1, 'team').dye(4, 12, -1, 6, 12, 1, 'brass'),
        weapon: s => s.box(0, 0, 0, 0, 0, 0, 'skin2'), tip: [0, 0, 2],
        more: (hand, held) => [part('shot', hand, s => s.box(-1, -2, 0, 1, 0, 2, 'iron').dye(-1, -1, 0, 1, -1, 2, 'gun').box(0, 1, 1, 0, 1, 1, 'brass').dots('ember', 0, 2, 1), held)]
    }),
    // Machine gunner: a heavy coat with a fur collar, brass belts, and an ammunition case on the back.
    () => person(PLAIN, 'auto', {
        leg: s => leg(s, PLAIN, 'clothDark', 'leather', { high: 4, sole: 'dark' }),
        body: s => {
            s.soft(-4, 8, -2, 3, 14, 2, 'slate', 0).box(-4, 4, -2, 3, 8, 2, 'slate').cut(-1, 4, 2, 0, 6, 2).dye(-4, 9, -2, 3, 9, 2, 'leather').box(-1, 9, 3, 0, 9, 3, 'brass').dye(-1, 10, 2, 0, 14, 2, 'dark').soft(-4, 14, -3, 3, 15, 3, 'fur', 0).cut(-1, 14, 3, 0, 14, 3);
            strap(s, PLAIN, 'brass').dots('copper', 3, 13, 2, 1, 12, 2, -1, 11, 2, -3, 10, 2);
            s.box(-4, 8, -7, 3, 13, -3, 'moss').dye(-4, 10, -7, 3, 11, -3, 'team').dye(-4, 13, -7, 3, 13, -3, 'iron').dye(-2, 13, -6, 1, 13, -5, 'team').dye(-3, 9, -7, -2, 9, -7, 'sand').dye(1, 9, -7, 2, 9, -7, 'sand').box(4, 10, -5, 4, 12, -4, 'brass');
        },
        head: s => {
            face(s, 15, 'skin1', { ears: false, chin: 'hair2' }).box(-3, 16, -3, 2, 17, -3, 'hair2');
            s.soft(-5, 18, -4, 4, 18, 3, 'iron', 0).soft(-4, 19, -3, 3, 22, 3, 'iron').box(-3, 19, 4, 2, 19, 4, 'iron').dye(-4, 20, -3, 3, 20, 3, 'team').dye(-1, 21, -3, 0, 22, 3, 'team').box(-3, 20, 4, 2, 21, 4, 'rubber').box(-3, 20, 5, -2, 21, 5, 'glass').box(1, 20, 5, 2, 21, 5, 'glass');
        },
        arm: (s, left) => { arm(s, PLAIN, 'slate', 'leather', { cuff: 2 }).dye(4, 10, -1, 6, 10, 1, 'fur').box(4, 14, -1, 6, 14, 1, 'team'); if (left) s.box(4, 11, -1, 6, 13, 1, 'team').dye(4, 12, -1, 6, 12, 1, 'ink'); },
        weapon: s => s.box(-1, -1, -3, 1, 1, 4, 'gun').box(0, -2, -8, 0, 0, -4, 'wood1').box(-1, -1, 5, 1, 1, 12, 'iron').dye(-1, -1, 7, 1, 1, 7, 'dark').dye(-1, -1, 9, 1, 1, 9, 'dark').dye(-1, -1, 11, 1, 1, 12, 'team').box(0, 0, 13, 0, 0, 16, 'steel').box(-1, -4, 0, 1, -2, 3, 'brass').dye(-1, -4, 1, 1, -4, 2, 'copper').box(0, 2, 0, 0, 2, 3, 'wood1'), fore: [0, 1.5, 2.6], tip: [0, 0, 16]
    }),
    // Railgunner: one bright eye, half a cape, charged coils on the back, and a gun as long as they are.
    () => person(PLAIN, 'rail', {
        leg: (s, left) => { leg(s, PLAIN, 'dark', 'ash', { high: 4, sole: 'slate' }).dye(1, 2, -1, 3, 2, 1, 'dark'); if (left) s.box(1, 5, 2, 3, 6, 2, 'ink'); else s.dye(1, 5, -1, 3, 6, 1, 'team'); },
        body: s => {
            s.box(-4, 8, -2, 3, 14, 2, 'dark').dye(-4, 12, -2, 3, 14, 2, 'ash').box(-4, 11, 3, 0, 14, 3, 'ink').dye(-4, 9, -2, 3, 9, 2, 'ash').box(-4, 6, -1, -3, 8, 2, 'ash').box(2, 6, -1, 3, 8, 2, 'ash').dye(-1, 9, 2, 0, 9, 2, 'teamGlow').dye(-3, 12, 3, -2, 13, 3, 'teamGlow').box(-4, 15, -2, 3, 15, 3, 'team');
            // Two coils that hum.
            for (const x of [-4, -1]) for (let y = 7; y < 17; y++) s.box(x, y, -5, x + 1, y, -4, y % 3 === 1 ? 'teamGlow' : 'steel');
            s.box(-2, 9, -5, -2, 14, -4, 'dark').box(-4, 17, -5, 0, 17, -4, 'ink');
        },
        head: s => {
            s.soft(-4, 15, -3, 3, 21, 3, 'ash', 1, 1).box(-3, 21, -2, 2, 21, 2, 'ink').dye(-4, 18, 1, 3, 18, 3, 'dark').dye(-3, 17, 3, 2, 18, 3, 'dark').dye(-2, 15, 3, 1, 16, 3, 'ink').box(-3, 17, 4, -1, 19, 5, 'dark').box(-2, 18, 6, -2, 18, 6, 'teamGlow').box(-3, 18, 5, -1, 18, 5, 'teamGlow').dots('teamGlow', 1, 18, 3);
            s.dye(1, 19, -3, 2, 21, 3, 'team').box(4, 17, -1, 4, 19, 1, 'dark').box(4, 20, 0, 4, 25, 0, 'steel').dots('teamGlow', 4, 26, 0);
        },
        arm: (s, left) => { arm(s, PLAIN, 'dark', 'slate').box(4, 8, -1, 6, 10, 2, 'ash'); if (left) s.box(4, 13, -2, 7, 15, 2, 'team').cut(7, 15, -2, 7, 15, 2); else s.soft(4, 12, -2, 7, 15, 2, 'ink').dye(4, 12, -2, 7, 12, 2, 'team'); },
        cape: s => s.box(-1, 9, -3, 3, 14, -3, 'team').box(0, 3, -4, 4, 8, -4, 'team').dye(0, 4, -4, 4, 4, -4, 'teamGlow'), capeAt: -2.5,
        weapon: s => {
            s.box(-1, -1, -3, 1, 1, 3, 'ink').box(0, -2, -7, 0, 1, -4, 'slate').dye(-1, -1, 0, 1, 1, 0, 'team').box(0, 2, -1, 0, 2, 3, 'dark').dye(0, 2, 3, 0, 2, 3, 'screen').box(0, 1, 4, 0, 1, 20, 'steel').box(0, -1, 4, 0, -1, 20, 'steel').box(0, 0, 4, 0, 0, 18, 'teamGlow');
            for (const z of [6, 12]) s.box(-1, -1, z, 1, 1, z + 1, 'ash');
        }, fore: [0, -1.4, 5.5], tip: [0, 0, 20]
    })
];

// ——— Commanders ———
// A size larger than everyone else, with something tall, something gold and something that shines.
const commander = [
    // Chieftain: a stag's skull and antlers, a great pelt, and a double axe of stone.
    () => person(GRAND, 'axe', {
        leg: s => leg(s, GRAND, 'skin1', 'fur', { high: 4, sole: 'leather' }).dye(1, 2, -1, 4, 2, 1, 'leather').dye(1, 4, -1, 4, 4, 1, 'bone'),
        body: s => {
            s.soft(-5, 9, -2, 4, 16, 2, 'skin1', 0).box(-5, 6, -2, 4, 10, 2, 'fur').box(-2, 4, 3, 1, 9, 3, 'team').dye(-2, 4, 3, 1, 4, 3, 'brass').dye(-5, 10, -2, 4, 10, 2, 'leather').box(-1, 10, 3, 0, 11, 3, 'brass').dye(-4, 13, 2, -2, 13, 2, 'team').dye(1, 13, 2, 3, 13, 2, 'team').dye(-4, 11, 2, -3, 12, 2, 'team').dye(2, 11, 2, 3, 12, 2, 'team');
            s.box(-3, 16, 3, 2, 16, 3, 'brass').dots('bone', -3, 15, 3, 2, 15, 3).dots('teamGlow', -5, 16, 3, 4, 16, 3);
        },
        head: s => {
            face(s, 17, 'skin1', { ears: false, chin: 'ash' }).pair(3, 16, -3, 3, 21, 1, 'ash').box(-3, 16, -3, 2, 21, -3, 'ash').box(-3, 13, 3, 2, 17, 4, 'ash').box(-2, 12, 3, 1, 12, 4, 'ash').dye(-1, 13, 4, 0, 13, 4, 'brass');
            // The skull sits on the brow with its muzzle forward; its eyes still burn.
            s.box(-4, 22, -3, 3, 22, 2, 'ash').soft(-3, 22, -2, 2, 24, 3, 'bone').box(-2, 22, 4, 1, 23, 6, 'bone').box(-1, 22, 7, 0, 22, 7, 'bone').box(-3, 23, 3, -3, 23, 3, 'teamGlow').box(2, 23, 3, 2, 23, 3, 'teamGlow');
            s.pair(3, 23, -1, 5, 23, 0, 'bone').pair(5, 24, -1, 5, 26, -1, 'bone').pair(6, 26, -1, 6, 28, -1, 'bone').pair(7, 28, -1, 7, 31, -1, 'bone').pair(6, 24, 0, 7, 24, 0, 'bone').pair(8, 24, 0, 8, 26, 0, 'bone').pair(5, 28, -1, 5, 30, -1, 'bone').pair(4, 20, 1, 4, 22, 1, 'team');
        },
        arm: s => arm(s, GRAND, 'skin1', 'skin1').dye(5, 9, -1, 7, 10, 1, 'leather').dye(5, 11, -1, 7, 11, 1, 'brass').pad(5, 14, -3, 9, 17, 3, 'fur').dye(5, 14, -3, 9, 14, 3, 'team'),
        cape: s => s.box(-6, 12, -5, 5, 17, -3, 'fur').cut(-6, 17, -5, 5, 17, -5).box(-6, 3, -4, 5, 11, -3, 'team').box(-6, 1, -4, -4, 2, -3, 'team').box(-1, 1, -4, 1, 2, -3, 'team').box(4, 2, -4, 5, 2, -3, 'team').dye(-6, 5, -4, 5, 5, -4, 'bone').dye(-6, 3, -4, 5, 3, -4, 'teamDark').dye(-1, 7, -4, 0, 10, -4, 'bone').dye(-3, 8, -4, 2, 8, -4, 'bone'), capeAt: -2.5,
        weapon: s => {
            s.box(0, 0, -8, 0, 0, 13, 'wood1').box(0, 0, -1, 0, 0, 1, 'leather').box(0, 0, 14, 0, 0, 15, 'bone').dots('brass', 0, 0, -9).box(-1, -1, 7, 1, 1, 7, 'team');
            for (const e of [1, -1]) s.box(0, e, 9, 0, 3 * e, 12, 'stone1').box(0, 4 * e, 8, 0, 5 * e, 13, 'stone1').box(0, 6 * e, 7, 0, 6 * e, 14, 'bone');
            s.box(-1, -2, 9, 1, 2, 12, 'brass').dye(-1, 0, 10, 1, 0, 11, 'teamGlow');
        }, fore: [0, 0, 4.5], tip: [0, 0, 14]
    }),
    // Warlord: closed helm with a gold crown, a tall crest, a bordered cape, and a great sword with a lit groove.
    () => person(GRAND, 'sword', {
        leg: s => leg(s, GRAND, 'iron', 'steel', { high: 4, sole: 'dark' }).dye(1, 2, -1, 4, 2, 1, 'iron').box(2, 5, 2, 3, 6, 2, 'brass'),
        body: s => {
            s.soft(-5, 9, -2, 4, 16, 2, 'steel', 0).box(-5, 5, -2, 4, 9, 2, 'iron').dye(-5, 5, -2, 4, 5, 2, 'brass').box(-2, 3, 3, 1, 14, 3, 'team').dye(-2, 3, 3, 1, 3, 3, 'brass').dye(-5, 10, -2, 4, 10, 3, 'leather').box(-1, 10, 4, 0, 10, 4, 'brass').dye(-1, 12, 3, 0, 13, 3, 'brass').dye(-5, 14, -2, -3, 14, 2, 'brass').dye(2, 14, -2, 4, 14, 2, 'brass');
            s.soft(-5, 16, -3, 4, 17, 3, 'brass', 0);
        },
        head: s => {
            s.soft(-4, 17, -3, 3, 23, 3, 'steel').dye(-3, 19, 3, 2, 19, 3, 'night').dots('teamGlow', -2, 19, 3, 1, 19, 3).box(-1, 17, 4, 0, 20, 4, 'brass').dye(-3, 17, 3, -2, 18, 3, 'iron').dye(1, 17, 3, 2, 18, 3, 'iron').soft(-5, 21, -4, 4, 21, 4, 'brass', 0).dots('brass', -4, 22, 4, 3, 22, 4, -5, 22, 0, 4, 22, 0).box(-1, 22, 4, 0, 23, 4, 'brass');
            // The crest climbs from the brow and falls down the back.
            s.box(-1, 24, -4, 0, 26, 3, 'team').box(-1, 27, -5, 0, 28, 1, 'team').box(-1, 18, -6, 0, 27, -5, 'team').dye(-1, 24, -4, 0, 24, 3, 'brass');
        },
        arm: s => arm(s, GRAND, 'iron', 'leather').dye(5, 9, -1, 7, 11, 1, 'steel').dye(5, 9, -1, 7, 9, 1, 'brass').pad(5, 14, -3, 9, 17, 3, 'steel').dye(5, 14, -3, 9, 14, 3, 'brass').dye(5, 17, -1, 9, 17, 1, 'team').dye(9, 14, -1, 9, 16, 1, 'team'),
        cape: s => s.box(-5, 11, -4, 4, 16, -3, 'team').box(-6, 2, -5, 5, 10, -4, 'team').dye(-6, 2, -5, 5, 2, -4, 'brass').dye(-6, 2, -5, -6, 10, -4, 'brass').dye(5, 2, -5, 5, 10, -4, 'brass').dye(-1, 6, -5, 0, 10, -5, 'brass').dye(-3, 8, -5, 2, 8, -5, 'brass'), capeAt: -2.5,
        weapon: s => s.box(0, 0, -4, 0, 0, 2, 'leather').box(-1, -1, -6, 1, 1, -5, 'brass').box(0, -4, 3, 0, 4, 3, 'brass').box(-1, -1, 3, 1, 1, 3, 'brass').box(0, -1, 4, 0, 1, 17, 'steel').box(0, 0, 18, 0, 0, 19, 'ink').box(0, 0, 4, 0, 0, 14, 'teamGlow').box(0, -1, 18, 0, -1, 18, 'steel'), fore: [0, 0, -3.5], tip: [0, 0, 19]
    }),
    // Marshal: a cocked hat edged in gold, a pale coat with a dyed sash, a fur-trimmed cloak, and a long pistol.
    () => person(GRAND, 'pistol', {
        leg: s => leg(s, GRAND, 'ink', 'wood3', { high: 5, sole: 'dark', cuff: 'leather' }).dots('brass', 2, 1, 3),
        body: s => {
            s.soft(-5, 9, -2, 4, 16, 2, 'plaster', 0).box(-5, 4, -2, 4, 9, 1, 'plaster').dye(-5, 4, -2, 4, 4, 1, 'brass').box(-5, 9, -3, 4, 10, 3, 'team').box(-3, 5, 3, -2, 8, 3, 'team').dye(-3, 5, 3, -2, 5, 3, 'brass');
            strap(s, GRAND, 'team', 1, 11).box(-3, 16, -2, 2, 17, 3, 'team').box(-1, 14, 3, 0, 15, 3, 'ink').dye(-4, 15, 2, -4, 15, 2, 'brass').dye(-4, 13, 2, -4, 13, 2, 'brass').box(2, 12, 3, 3, 13, 3, 'teamGlow').dye(2, 11, 2, 3, 14, 2, 'brass').dye(1, 12, 2, 4, 13, 2, 'brass');
            // A sheathed sabre at the left hip.
            for (let i = 0; i < 4; i++) s.box(5, 9 - i * 2, -i * 3, 5, 10 - i * 2, 2 - i * 3, i % 3 ? 'wood3' : 'brass');
            s.box(5, 10, 3, 5, 12, 4, 'brass').box(5, 11, 5, 5, 11, 5, 'leather');
        },
        head: s => {
            face(s, 17, 'skin3', { ears: false }).pair(3, 17, 0, 3, 20, 1, 'ash').box(-3, 18, -3, 2, 20, -3, 'ash').dye(-3, 18, 3, -2, 18, 3, 'ash').dye(1, 18, 3, 2, 18, 3, 'ash');
            // A half moon worn side to side: two leaves edged in gold that meet at the tips, with the crown between them.
            const top = x => [26, 26, 26, 26, 25, 25, 24, 22][floor(abs(x + .5))], deep = x => [3, 3, 3, 3, 2, 2, 1, 1][floor(abs(x + .5))];
            s.fill(-8, 21, -2, 7, 27, 3, (x, y) => y === top(x) ? 'brass' : 'slate', (x, y, z) => { const inside = deep(x) - abs(z - .5) - .5; return inside >= 0 && y <= top(x) - (inside > 0 ? 1 : 0); });
            s.box(1, 22, 4, 2, 25, 4, 'team').dye(1, 23, 4, 2, 23, 4, 'brass').box(-1, 26, 0, 0, 30, 1, 'team').box(-1, 29, -2, 0, 31, -1, 'team');
        },
        arm: s => arm(s, GRAND, 'plaster', 'ink').dye(5, 9, -1, 7, 11, 1, 'team').dye(5, 11, -1, 7, 11, 1, 'brass').pad(5, 14, -2, 8, 16, 2, 'brass').dye(5, 16, -1, 7, 16, 1, 'team'),
        cape: s => s.box(-2, 12, -4, 4, 16, -3, 'team').box(-3, 4, -5, 5, 11, -4, 'team').dye(-3, 3, -5, 5, 4, -4, 'fur').box(-3, 3, -5, 5, 3, -4, 'fur').dye(-3, 4, -5, -3, 11, -4, 'fur').box(-3, 16, -4, 5, 17, -3, 'fur'), capeAt: -2.5,
        weapon: s => s.box(0, -2, -2, 0, -1, -1, 'wood1').box(0, 0, -2, 0, 0, 1, 'wood1').dots('brass', 0, -3, -2, 0, -1, 1, 0, 1, -1).box(-1, 0, 0, -1, 1, 1, 'brass').box(0, 0, 2, 0, 0, 7, 'wood1').box(0, 1, 0, 0, 1, 10, 'steel').dye(0, 0, 4, 0, 1, 4, 'brass').box(0, 1, 10, 0, 1, 10, 'brass').dots('teamGlow', 1, 0, 0), tip: [0, 1, 10]
    }),
    // General: a greatcoat worn like a cloak, a peaked cap, a field radio with a pennant, and a pipe.
    () => person(GRAND, 'officer', {
        leg: s => leg(s, GRAND, 'cloth', 'leather', { high: 4, sole: 'dark', cuff: 'wood1' }).dye(4, 5, -1, 4, 8, 1, 'team'),
        body: s => {
            s.soft(-5, 9, -2, 4, 16, 2, 'cloth', 0).box(-5, 6, -2, 4, 9, 2, 'cloth').dye(-5, 10, -2, 4, 10, 2, 'leather').box(-1, 10, 3, 0, 10, 3, 'brass').dye(-1, 13, 2, 0, 16, 2, 'ink').dye(-1, 12, 2, 0, 15, 2, 'team').box(-4, 13, 3, -3, 14, 3, 'brass').box(1, 14, 3, 3, 14, 3, 'teamGlow').box(1, 13, 3, 3, 13, 3, 'brass').dots('brass', -2, 12, 3, -2, 8, 3, 1, 8, 3);
            strap(s, GRAND, 'leather', -1).box(2, 7, 3, 4, 9, 4, 'leather');
            // The radio, its lamp and its aerial.
            s.box(-4, 9, -8, 1, 14, -5, 'sand').dye(-4, 14, -8, 1, 14, -5, 'team').dye(-4, 9, -8, 1, 9, -5, 'wood2').dye(-3, 11, -8, -1, 12, -8, 'screen').dye(0, 12, -8, 0, 12, -8, 'teamGlow').box(-4, 15, -7, -4, 31, -7, 'steel').dots('teamGlow', -4, 32, -7);
        },
        head: s => {
            face(s, 17, 'skin1', { ears: false }).dye(-2, 18, 3, 1, 18, 3, 'ash').box(-3, 18, -3, 2, 20, -3, 'ash').pair(3, 18, -1, 3, 20, 0, 'ash');
            s.box(1, 17, 4, 1, 17, 5, 'wood1').box(1, 17, 6, 1, 18, 6, 'wood1').dots('ember', 1, 19, 6);
            s.soft(-4, 21, -3, 3, 22, 3, 'team', 0).box(-3, 20, 4, 2, 20, 5, 'dark').box(-3, 21, 4, 2, 21, 4, 'brass').soft(-5, 23, -4, 4, 24, 4, 'slate', 0).dye(-4, 24, -3, 3, 24, 3, 'team').box(-1, 22, 5, 0, 24, 5, 'brass').dye(-1, 23, 5, 0, 23, 5, 'teamGlow');
        },
        arm: (s, left) => { arm(s, GRAND, 'cloth', 'leather', { cuff: 2 }).pad(5, 14, -3, 9, 17, 3, 'slate').dye(5, 17, -1, 8, 17, 1, 'brass').dye(5, 14, -3, 9, 14, 3, 'team'); if (left) s.dye(5, 11, -1, 7, 13, 1, 'team').dye(5, 12, -1, 7, 12, 1, 'ink'); },
        cape: s => s.box(-6, 11, -4, 5, 16, -3, 'slate').box(-7, 2, -5, 6, 10, -4, 'slate').dye(-7, 2, -5, 6, 3, -4, 'team').dye(-7, 2, -5, -6, 10, -4, 'team').dye(5, 2, -5, 6, 10, -4, 'team').dye(-1, 2, -5, 0, 8, -5, 'dark').box(-5, 16, -4, 4, 18, -3, 'fur'), capeAt: -2.5,
        weapon: s => s.box(0, -2, -6, 0, 0, -1, 'wood1').box(-1, -1, 0, 1, 1, 4, 'gun').dye(-1, 0, 0, 1, 0, 3, 'brass').box(-1, -1, 5, 1, 1, 11, 'iron').dye(-1, -1, 7, 1, 1, 7, 'dark').dye(-1, -1, 9, 1, 1, 9, 'dark').box(0, 0, 12, 0, 0, 14, 'steel').box(-1, -5, 1, 1, -2, 4, 'gun').dye(-1, -4, 2, 1, -3, 3, 'brass').dots('teamGlow', 0, 2, 0), fore: [0, -1.4, 6], tip: [0, 0, 14],
        more: () => [part('flag', [-3.5, 28, -6.5], s => s.fill(-4, 25, -15, -4, 31, -8, (x, y, z) => y === 28 ? 'ink' : 'team', (x, y, z) => abs(y - 28) <= 3.4 - (-8 - z) * .4), { on: 'body' })]
    }),
    // Overseer: pale armour with gold lines, a cape lit along its edge, a ring of light overhead, and a lance.
    () => person(GRAND, 'staff', {
        leg: s => leg(s, GRAND, 'slate', 'ink', { high: 5, sole: 'brass' }).dye(1, 3, -1, 4, 3, 1, 'ash').dye(1, 6, 1, 4, 7, 1, 'brass').dye(4, 4, 0, 4, 8, 0, 'teamGlow'),
        body: s => {
            s.box(-5, 9, -2, 4, 16, 2, 'slate').box(-4, 12, 3, 3, 16, 3, 'ink').dye(-5, 13, -2, 4, 16, 2, 'ink').dye(-1, 12, 3, 0, 15, 3, 'teamGlow').dye(-2, 14, 3, 1, 14, 3, 'teamGlow').dye(-4, 12, 3, -2, 12, 3, 'brass').dye(1, 12, 3, 3, 12, 3, 'brass').dye(-5, 10, -2, 4, 10, 2, 'brass').box(-2, 3, 2, 1, 9, 3, 'team').dye(-2, 3, 2, 1, 3, 3, 'teamGlow').box(-5, 6, -1, -4, 9, 2, 'ink').box(3, 6, -1, 4, 9, 2, 'ink');
            s.box(-5, 17, -4, 4, 18, -3, 'ink').pair(4, 17, -2, 4, 18, 1, 'ink').dye(-5, 18, -4, 4, 18, 1, 'brass');
        },
        head: s => {
            s.soft(-4, 17, -3, 3, 23, 3, 'ink').dye(-4, 19, 0, 3, 20, 3, 'dark').dye(-3, 19, 3, 2, 20, 3, 'teamGlow').dye(-2, 17, 3, 1, 18, 3, 'brass').box(-1, 21, 4, 0, 24, 4, 'brass').box(-1, 24, -3, 0, 24, 3, 'brass').pair(4, 18, -1, 4, 23, -1, 'brass').pair(4, 23, -2, 4, 25, -2, 'ink').pair(4, 25, -3, 4, 27, -3, 'ink');
        },
        arm: s => arm(s, GRAND, 'slate', 'ash').dye(5, 9, -1, 7, 11, 1, 'ink').dye(5, 11, -1, 7, 11, 1, 'brass').dye(6, 10, 1, 6, 10, 1, 'teamGlow').box(5, 14, -3, 9, 16, 3, 'team').box(5, 17, -2, 7, 18, 2, 'ink').dye(5, 14, -3, 9, 14, 3, 'brass'),
        cape: s => s.box(-5, 11, -4, 4, 15, -3, 'team').box(-6, 3, -5, 5, 10, -4, 'team').box(-6, 1, -5, -3, 2, -4, 'team').box(2, 1, -5, 5, 2, -4, 'team').dye(-6, 1, -5, -6, 10, -4, 'teamGlow').dye(5, 1, -5, 5, 10, -4, 'teamGlow').dye(-1, 3, -5, 0, 10, -5, 'teamDark').dye(-6, 1, -5, 5, 1, -4, 'teamGlow').dye(-2, 3, -5, 1, 3, -4, 'teamGlow'), capeAt: -2.5,
        weapon: s => s.box(0, 0, -11, 0, 0, 12, 'ink').dye(0, 0, -1, 0, 0, 1, 'dark').dye(0, 0, -11, 0, 0, -10, 'brass').box(-1, -1, 10, 1, 1, 11, 'brass').box(0, 2, 11, 0, 3, 14, 'brass').box(0, -3, 11, 0, -2, 14, 'brass').box(0, 3, 15, 0, 3, 18, 'steel').box(0, -3, 15, 0, -3, 18, 'steel').box(-1, -1, 13, 1, 1, 15, 'teamGlow').dye(0, 0, 6, 0, 0, 6, 'teamGlow').dye(0, 0, -5, 0, 0, -5, 'teamGlow'), tip: [0, 0, 18],
        more: () => [part('halo', [0, 30, -.5], s => { const far = (x, z) => Math.hypot(x + .5, z + .5); s.fill(-6, 30, -6, 5, 30, 5, (x, y, z) => x === -1 || x === 0 ? 'brass' : 'teamGlow', (x, y, z) => far(x, z) < 6.1 && far(x, z) > 4.8); }, { on: 'head' })]
    })
];

const PEOPLE = { worker: workers, foot, bow, commander }, made = new Map();

// The model of a line of units in an age, drawn once and kept. A line that doesn't exist yet in that age gives null.
export function unitModel(line, age) {
    const key = line + age;
    if (!made.has(key)) made.set(key, PEOPLE[line] ? PEOPLE[line][age] ? PEOPLE[line][age]() : null : machineModel(line, age));
    return made.get(key);
}
