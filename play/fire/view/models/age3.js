// Buildings of the third age: stone feet, timber frames, thatch and slate, banners. Same format as age1.js: `name(g, { v })` stands on y = 0 with its middle at 0, 0, fills its footprint and faces +z. `v` is 0, 1 or 2.
//
// The tools at the top are used by age4.js as well:
//   sides(x, y, z, w, d, fn, which)     gives fn the walls of a block, one after the other, as sheets to draw on: at(u, v, out) is the place u to the right of the middle (seen from outside), v above the foot, `out` in front of the wall
//   patch, arch, win, winRow, hang      flat things on such a sheet: 2 to 6 triangles instead of the 10 of a box
//   framed, chimney, dormer, merlons, crown, lantern, crate, cask, pot, bush, bale, cart …      what a street is made of
import { FLAG, SPIN, SWAY } from '../kit.js';
import { flames, logs, sack } from './age1.js';
import { banner } from './age2.js';
import { animals, models as nature, spike, wheel } from './nature.js';

/* ---------- tools ---------- */

const TAU = Math.PI * 2, L1 = .014;
export const TEAM = ['white', 'plain', { team: 1 }], TEAM2 = ['white', 'plain', { team: 1, thin: 1 }], NIGHT = ['night', 'windows'], BARK = ['bark', 'bark'], PLANK = ['wood', 'planks'], PALE = ['pale', 'planks'], GLOW = c => [c, 'plain', { glow: 1 }];
export const STONE = ['stone', 'blocks'], STONE2 = ['stone2', 'blocks'], WARM = [[178, 168, 148], 'blocks'], SHINGLE = [[122, 86, 62], 'slates'], SLATE = ['slate', 'slates'], THATCH = [[186, 152, 84], 'thatch'], LIME = ['plaster', 'plaster'], WHITE = [[240, 232, 212], 'plaster'], ROSE = [[222, 176, 140], 'plaster'], BUFF = [[226, 192, 124], 'plaster'], TILE = ['tile', 'tiles'], TILE2 = ['tile2', 'tiles'];
export const ring = (n, fn, off = 0) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + off; fn(Math.cos(a), Math.sin(a), i, a); } };

const SHEET = { f: (x, y, z, w, d) => (u, v, o = L1) => [x + u, y + v, z + d / 2 + o], r: (x, y, z, w) => (u, v, o = L1) => [x + w / 2 + o, y + v, z - u], b: (x, y, z, w, d) => (u, v, o = L1) => [x - u, y + v, z - d / 2 - o], l: (x, y, z, w) => (u, v, o = L1) => [x - w / 2 - o, y + v, z + u] };
export function sheet(which, x, y, z, w, d) { const at = SHEET[which](x, y, z, w, d); at.wide = which === 'f' || which === 'b' ? w : d; at.side = which; return at; }
export const sides = (x, y, z, w, d, fn, which = 'frbl') => { for (const s of which) fn(sheet(s, x, y, z, w, d), s); };
export const patch = (g, at, u, v, w, h, skin, o) => g.quad(at(u - w / 2, v, o), at(u + w / 2, v, o), at(u + w / 2, v + h, o), at(u - w / 2, v + h, o), skin);
export const arch = (g, at, u, v, w, h, skin, o, round = 0) => { const p = round ? [[-.5, 0], [.5, 0], [.5, 1 - .5 * w / h], [.32, 1 - .13 * w / h], [0, 1], [-.32, 1 - .13 * w / h], [-.5, 1 - .5 * w / h]] : [[-.5, 0], [.5, 0], [.5, 1 - .8 * w / h], [0, 1], [-.5, 1 - .8 * w / h]]; g.face(p.map(([a, b]) => at(u + a * w, v + b * h, o)), skin, p.map(([a, b]) => [a * w + 2, b * h])); };
// A window with its frame; tall ones are pointed or round.
export const win = (g, at, u, v, w = .2, h = .25, { frame = 'dark', shape = 0, pane = NIGHT, f = .055, sill = 0 } = {}) => { if (shape) { if (frame) arch(g, at, u, v - f, w + f * 2, h + f * 2, frame, L1, shape > 1); arch(g, at, u, v, w, h, pane, L1 + .01, shape > 1); } else { if (frame) patch(g, at, u, v - f, w + f * 2, h + f * 2, frame, L1); patch(g, at, u, v, w, h, pane, L1 + .01); } if (sill) { const a = at(u, v - f * 1.5, .03), q = at.side === 'f' || at.side === 'b'; g.box(a[0], a[1], a[2], q ? w + .14 : .07, .05, q ? .07 : w + .14, sill); } };
export const winRow = (g, at, v, n, w, h, o = {}) => { for (let i = 0; i < n; i++) if (!o.skip?.(i)) win(g, at, (o.u || 0) + (i - (n - 1) / 2) * (o.gap || (at.wide - .1) / n), v, w, h, o); };
// A long banner on a wall.
export const hang = (g, at, u, v, w, h, skin = TEAM, o = .03) => g.face([at(u - w / 2, v - h * .82, o), at(u, v - h, o), at(u + w / 2, v - h * .82, o), at(u + w / 2, v, o), at(u - w / 2, v, o)], skin);
const stick = (g, at, u0, v0, u1, v1, t, skin, o) => g.quad(at(u0 - t / 2, v0, o), at(u0 + t / 2, v0, o), at(u1 + t / 2, v1, o), at(u1 - t / 2, v1, o), skin);
// The timber of one wall: rails, posts, braces that lean outward.
export function timber(g, at, h, { cols = 2, c = 'dark', t = .075, brace = 1, mid = 0, foot = 0 } = {}) {
    const w = at.wide, x = i => -w / 2 + t / 2 + i * (w - t) / cols; patch(g, at, 0, foot, w, t, c, L1); patch(g, at, 0, h - t, w, t, c, L1); if (mid) patch(g, at, 0, mid, w, t * .9, c, L1); for (let i = 0; i <= cols; i++) patch(g, at, x(i), foot + t, t, h - t * 2 - foot, c, L1 + .006);
    if (brace) { const q = Math.min((w - t) / cols, h * .7); stick(g, at, x(0) + q, foot + t, x(0), h * .78, t * .9, c, L1 + .003); stick(g, at, x(cols) - q, foot + t, x(cols), h * .78, t * .9, c, L1 + .003); }
}
// A block of plaster with its timber on all four sides.
export const framed = (g, x, y, z, w, h, d, { wall = LIME, cols = 2, deep = 2, c = 'dark', brace = 1, mid = 0, t } = {}) => { g.box(x, y, z, w, h, d, wall); sides(x, y, z, w, d, at => timber(g, at, h, { cols: at.side === 'f' || at.side === 'b' ? cols : deep, c, brace, mid, t })); };
export const chimney = (g, x, y, z, h, { s = .2, skin = ['brick2', 'brick'], smoke = 1, cap = 'stone3' } = {}) => { g.box(x, y, z, s, h, s, skin); g.box(x, y + h, z, s + .07, .06, s + .07, cap); g.box(x, y + h + .06, z, s * .55, .07, s * .55, 'clay'); if (smoke) g.spot('smoke', x, y + h + .16, z, smoke === 1 ? { small: 1 } : {}); };
// A window that looks out of a roof; `turn` as in g.at.
export const dormer = (g, x, y, z, { w = .34, h = .24, d = .5, wall = LIME, roof = SLATE, turn = 0, up = .24, frame = 'dark', pane = NIGHT } = {}) => g.at(x, y, z, turn, 1, g => { g.box(0, 0, -d / 2, w, h, d, wall); g.roof(0, h, -d / 2, w, up, d, roof, { axis: 'z', over: .05, gable: wall }); win(g, sheet('f', 0, 0, -d / 2, w, d), 0, h * .2, w * .5, h * .75, { frame, pane, f: .035 }); });
export function merlons(g, x, y, z, w, d, { n = 4, m = n, s = .16, h = .18, t = .12, skin = STONE } = {}) {
    for (const q of [-1, 1]) { for (let i = 0; i < n; i++) g.box(x + (i / (n - 1) - .5) * (w - s), y, z + q * (d - t) / 2, s, h, t, skin); for (let i = 1; i < m - 1; i++) g.box(x + q * (w - t) / 2, y, z + (i / (m - 1) - .5) * (d - s), t, h, s, skin); }
}
export const crown = (g, x, y, z, r, n = 7, { s = .17, h = .17, t = .1, skin = STONE, off = .3 } = {}) => ring(n, (c, q, i, a) => g.at(x + c * (r - t / 2), y, z + q * (r - t / 2), -a / 1.5708 + 1, 1, g => g.box(0, 0, 0, s, h, t, skin)), off);
export const lantern = (g, x, y, z, { h = .8, r = 2.8, post = 'bark', arm = 0 } = {}) => { if (h) g.beam([x, y, z], [x, y + h, z], .05, post); g.box(x + arm, y + h, z, .12, .14, .12, GLOW('lamp')); g.box(x + arm, y + h + .14, z, .16, .04, .16, post === 'bark' ? 'dark' : post); g.spot('lamp', x + arm, y + h + .05, z + .1, { r }); };
export const crate = (g, x, y, z, s = .24, skin = PLANK, turn = 0) => g.at(x, y, z, turn, 1, g => { g.box(0, 0, 0, s, s * .9, s, skin); g.box(0, s * .9, 0, s * .5, .02, s * .5, 'pale'); });
export const cask = (g, x, y, z, k = 1, skin = PLANK) => { g.tube(x, y, z, .10 * k, .15 * k, skin, { top: .125 * k, sides: 7, lid: false }); g.tube(x, y + .15 * k, z, .125 * k, .13 * k, skin, { top: .10 * k, sides: 7, cap: 'pale' }); };
export const bush = (g, x, y, z, r = .16, skin = 'leaf', seed = 1, tall = .85) => g.ball(x, y + r * tall * .7, z, r, r * tall, r, [skin, 'leaves'], { rough: .25, across: 6, down: 3, seed });
export const tree = (g, x, y, z, h = .9, r = .36, skin = 'leaf', seed = 2) => { g.tube(x, y, z, .05, h * .6, BARK, { sides: 5, lid: false }); g.move(SWAY, [x, y + h * .3, z], g => g.ball(x, y + h, z, r, r * .95, r, [skin, 'leaves'], { rough: .3, across: 7, down: 4, seed })); };
export const cypress = (g, x, y, z, h = 1, r = .15, skin = 'leaf2') => g.move(SWAY, [x, y, z], g => g.ball(x, y + h * .5, z, r, h * .52, r, [skin, 'leaves'], { rough: .12, across: 6, down: 5, seed: 3 }));
export const bale = (g, x, y, z, w = .3, h = .2, d = .24, c = 'cloth', band = 'leather') => { g.box(x, y, z, w, h, d, [c, 'hide']); g.box(x, y - .005, z, .05, h + .015, d + .02, band); };
export const steps = (g, x, z, w, n, rise, run, skin = STONE, y = 0) => { for (let i = 0; i < n; i++) g.box(x, y, z + (n - 1 - i) * run - (n - 1) * run / 2, w, rise * (i + 1), run, skin); };
export const fence = (g, pts, h = .34, c = 'wood', gap = .4, y = 0) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = pts[i], [p, q] = pts[i + 1], l = Math.hypot(p - a, q - b), n = Math.max(1, Math.round(l / gap)); for (const k of [.45, .85]) g.beam([a, y + h * k, b], [p, y + h * k, q], .04, c); for (let j = i ? 1 : 0; j <= n; j++) g.box(a + (p - a) * j / n, y, b + (q - b) * j / n, .06, h, .06, 'bark'); } };
// A sign that hangs out over the street, square to the wall.
export const sign = (g, at, u, v, skin = TEAM, w = .26, h = .22) => { const a = at(u, v, 0), b = at(u, v, w + .08), m = at(u, v, .08 + w / 2); g.beam(a, b, .04, 'dark'); g.move(SWAY, [m[0], v - 1, m[2]], g => { const p = at(u, v - .04 - h, .07), q = at(u, v - .04 - h, .07 + w), r = at(u, v - .04, .07 + w), s = at(u, v - .04, .07); g.quad(p, q, r, s, Array.isArray(skin) ? [skin[0], skin[1], { ...skin[2], thin: 1 }] : [skin, 'plain', { thin: 1 }]); }); };
// Sails of a mill, their middle at x, y, z, looking to +z.
export const millsails = (g, x, y, z, r, { cloth = 'linen', arm = 'wood', wide = .25, n = 4 } = {}) => g.move(SPIN, [x, y, z], g => { for (let i = 0; i < n; i++) { const a = i / n * TAU + .5, c = Math.cos(a), s = Math.sin(a), P = (k, w, o = 0) => [x + c * k - s * w, y + s * k + c * w, z + o]; g.beam(P(0, 0), P(r, 0), .06, arm); g.quad(P(r * .24, .02, .035), P(r * .97, .02, .035), P(r * .97, wide, .035), P(r * .24, wide, .035), [cloth, 'stripes', { thin: 1 }]); g.beam(P(r * .24, wide), P(r * .97, wide), .035, arm); } g.box(x, y - .09, z + .05, .18, .18, .16, 'dark'); });
export const wheelbarrow = (g, x, z, turn, load = 'stone') => g.at(x, 0, z, turn, 1, g => { g.box(0, .14, 0, .28, .14, .36, PLANK, { top: [load, 'rubble'] }); for (const s of [-1, 1]) g.beam([s * .13, .15, -.1], [s * .16, .2, -.42], .035, 'pale'); wheel(g, .02, .1, .24, .1, { sides: 7, wide: .05 }); });
// A wagon with four wheels that stands with its pole on the ground; `tilt` is the colour of its cover.
export const wagon = (g, x, z, turn, { load, tilt, k = 1, skin = PLANK, rim = 'dark' } = {}) => g.at(x, 0, z, turn, k, g => { for (const s of [-1, 1]) { wheel(g, s * .30, .19, -.32, .19, { out: s, sides: 8, wide: .06, rim }); wheel(g, s * .30, .16, .30, .16, { out: s, sides: 8, wide: .06, rim }); } g.box(0, .24, 0, .48, .2, .98, skin, { top: ['pale', 'planks'] }); g.beam([0, .22, .48], [0, .04, .92], .05, 'bark'); if (tilt) hood(g, 0, .44, 0, .5, .36, .94, tilt); else if (load) load(g); });
// A round cover of cloth over hoops, along z.
export const hood = (g, x, y, z, w, h, d, skin) => { const n = 5, P = i => [Math.cos(i / n * Math.PI), Math.sin(i / n * Math.PI)], s = Array.isArray(skin) ? skin : [skin, 'stripes']; for (let i = 0; i < n; i++) { const [a, b] = P(i), [c, e] = P(i + 1); g.quad([x + a * w / 2, y + b * h, z + d / 2], [x + a * w / 2, y + b * h, z - d / 2], [x + c * w / 2, y + e * h, z - d / 2], [x + c * w / 2, y + e * h, z + d / 2], s); } for (const q of [1, -1]) { const pts = Array.from({ length: n + 1 }, (_, i) => { const [a, b] = P(i); return [x + a * w / 2, y + b * h, z + q * (d / 2 - .06)]; }); g.face(q > 0 ? pts : pts.reverse(), 'dark'); } };

/* ---------- houses ---------- */

// A house of this age: a stone foot, one floor of stone or plaster, one of timber that juts out a little, a steep roof along `axis`. Gives back the height of its eaves.
function house(g, x, z, w, d, { low = .52, up = .56, out = .07, axis = 'x', roof = THATCH, pitch = .62, wall = LIME, base = STONE, cols = 2, deep = 2, over = .12, hip = 0, y = 0, c = 'dark', brace = 1 } = {}) {
    g.box(x, y, z, w, low, d, base); const top = y + low + up; if (up) framed(g, x, y + low, z, w + out * 2, up, d + out * 2, { wall, cols, deep, c, brace }); const W = up ? w + out * 2 : w, D = up ? d + out * 2 : d, span = axis === 'x' ? D : W, h = span * pitch; g.roof(x, top, z, W, h, D, roof, { axis, over, hip, gable: up ? wall : base, lift: .045 });
    // A post and a beam in the gables, and a small window where the hay or the children sleep.
    if (up && !hip) for (const s of axis === 'x' ? 'rl' : 'fb') { const at = sheet(s, x, top, z, W, D); patch(g, at, 0, 0, .075, h * .9, c, L1); patch(g, at, 0, h * .42, span * .56, .07, c, L1 + .006); win(g, at, 0, h * .12, .15, h * .22, { f: .04, frame: c }); }
    return { top, ridge: top + h, W, D };
}

export const models = {
    // The great hall of a king or a council. The yard, the wings and the fire of the old court are still there.
    hall(g) {
        g.box(0, 0, 0, 3.92, .14, 3.92, STONE2, { top: ['stone', 'blocks'] }); const y = .14;
        // the hall itself
        g.box(0, y, -1.08, 3.3, 1.3, 1.4, WARM); g.roof(0, y + 1.3, -1.08, 3.3, 1.2, 1.4, SLATE, { over: .13, gable: WARM }); g.box(0, y, -1.08, 3.42, .16, 1.52, STONE2);
        for (const s of [-1, 1]) for (const z of [-.32, -1.84]) for (const x of [.86, 1.58]) { g.box(s * x, y, z, .15, 1.05, .16, STONE2); g.roof(s * x, y + 1.05, z, .15, .1, .16, 'slate', { axis: 'z', over: .02 }); }
        sides(0, y, -1.08, 3.3, 1.4, (at, s) => { if (s === 'f') for (const u of [-1.22, 1.22]) win(g, at, u, .42, .24, .62, { shape: 1, frame: 'marble' }); if (s === 'b') winRow(g, at, .42, 5, .24, .62, { shape: 1, frame: 'marble', gap: .62 }); if (s === 'r' || s === 'l') { win(g, at, 0, 1.12, .4, .82, { shape: 1, frame: 'marble' }); patch(g, at, 0, 1.12, .05, .6, 'marble', L1 + .02); hang(g, at, -.48, 1.1, .24, .72); hang(g, at, .48, 1.1, .24, .72); } });
        // the porch with the great door
        g.box(0, y, -.28, 1.18, 1.36, .46, WARM); g.roof(0, y + 1.36, -.34, 1.18, .86, .6, SLATE, { axis: 'z', over: .1, gable: WARM }); const p = sheet('f', 0, y, -.28, 1.18, .46); arch(g, p, 0, .1, .66, 1.02, 'marble', L1, 1); arch(g, p, 0, .1, .5, .92, ['dark', 'planks'], L1 + .01, 1); patch(g, p, 0, .1, .04, .8, 'gold', L1 + .02); for (const s of [-1, 1]) hang(g, p, s * .46, 1.22, .2, .84); g.face(Array.from({ length: 8 }, (_, i) => p(Math.cos(i / 8 * TAU) * .17, 1.58 + Math.sin(i / 8 * TAU) * .17)), 'gold'); steps(g, 0, .14, .9, 2, .06, .14, STONE2, y);
        // two wings of timber
        for (const s of [-1, 1]) { const x = s * 1.5, l = s > 0 ? 1.0 : 1.9, z = -.33 + l / 2; g.box(x, y, z, .72, .42, l, WARM); framed(g, x, y + .42, z, .82, .5, l + .08, { wall: WHITE, cols: 1, deep: s > 0 ? 2 : 4 }); g.roof(x, y + .92, z, .82, .62, l + .08, SLATE, { axis: 'z', over: .1, gable: WHITE, lift: .045 }); const f = sheet('f', x, y + .92, z, .82, l + .08); patch(g, f, 0, 0, .075, .5, 'dark'); win(g, f, 0, .12, .16, .18, { f: .04 }); sides(x, y, z, .72, l, at => { for (const u of s > 0 ? [-.2] : [-.55, .1]) win(g, at, u, .12, .2, .2); arch(g, at, s > 0 ? .24 : .62, .0, .28, .38, ['dark', 'planks'], L1, 1); }, s > 0 ? 'l' : 'r'); sides(x, y + .42, z, .82, l + .08, at => winRow(g, at, .16, s > 0 ? 2 : 4, .18, .2, { gap: .49 }), 'rl'); sides(x, y, z, .72, l, at => win(g, at, 0, .1, .3, .22), 'f'); }
        tree(g, 1.52, y, 1.3, .8, .34, 'leaf', 3);
        // a round tower for whoever keeps watch, and a small one that lets the smoke out
        g.tube(1.5, y, -1.5, .4, 2.6, WARM, { sides: 10, top: .37 }); g.tube(1.5, y + 2.5, -1.5, .45, .2, STONE2, { sides: 10 }); g.tube(1.5, y + 2.7, -1.5, .48, .95, SLATE, { sides: 10, top: 0 }); for (const [dy, a] of [[1.55, .5], [2.05, .5], [1.8, 0]]) { const c = Math.cos(a * 1.57), q = Math.sin(a * 1.57); g.box(1.5 + c * .37, y + dy, -1.5 + q * .37, .1, .26, .1, NIGHT); } banner(g, 1.5, y + 3.55, -1.5, .62, .5);
        g.box(-.62, y + 2.3, -1.08, .3, .34, .3, ['wood', 'planks']); g.roof(-.62, y + 2.64, -1.08, .3, .3, .3, SLATE, { hip: 1, over: .07 }); g.spot('smoke', -.62, y + 3.0, -1.08); for (const x of [-1.76, 1.0]) spike(g, [x, y + 2.42, -1.08], [x, y + 2.86, -1.08], .06, 'gold', 4);
        // the yard: the same fire as ever, and a gate that is always open
        g.tube(.1, y, .98, .46, .2, STONE2, { sides: 10, cap: 'coal' }); flames(g, .1, y + .16, .98, 1.15); for (const s of [-1, 1]) { g.box(s * .78, y, 1.78, .62, .38, .18, WARM); g.box(s * .78, y + .38, 1.78, .66, .06, .24, 'stone2'); g.box(s * .5, y, 1.78, .24, .78, .26, STONE2); g.box(s * .5, y + .78, 1.78, .3, .08, .32, 'stone'); banner(g, s * .5, y + .86, 1.78, .78, .46); } g.at(-.62, y, .95, 1.1, 1, g => { g.box(0, .16, 0, .5, .05, .2, 'plank'); for (const s of [-.2, .2]) g.box(s, 0, 0, .05, .16, .16, 'bark'); });
        cask(g, -1.0, y, -.2); cask(g, -.78, y, -.12, .9); g.spot('hub', 0, 0, 2.2); g.spot('lamp', 0, 1.3, .3, { r: 4.5 }); g.spot('lamp', 1.5, 2.9, -1.1, { r: 2.4 });
    },

    timberhouse(g, { v }) {
        if (v === 0) { // its gable to the street, a shed leaning on it
            const h = house(g, -.22, -.08, 1.08, 1.42, { axis: 'z', roof: THATCH, wall: WHITE, pitch: .74, over: .1 }); sides(-.22, 0, -.08, 1.08, 1.42, at => { arch(g, at, -.26, 0, .28, .46, 'dark'); arch(g, at, -.26, 0, .2, .4, PLANK, L1 + .01); win(g, at, .19, .16, .2, .2, { sill: 'wood' }); }, 'f'); sides(-.22, .52, -.08, 1.22, 1.56, (at, s) => winRow(g, at, .18, 2, .18, .22, { gap: s === 'f' ? .56 : .74 }));
            g.box(.62, 0, -.2, .52, .5, 1.0, PLANK); g.quad([.38, .92, .36], [.94, .5, .36], [.94, .5, -.76], [.38, .92, -.76], ['reed', 'thatch', { thin: 1 }]); sides(.62, 0, -.2, .52, 1.0, at => patch(g, at, 0, 0, .28, .4, 'ink'), 'f'); chimney(g, -.5, h.top + .1, -.34, .72, { skin: STONE2 }); logs(g, .62, .5, 0, 2); cask(g, -.92, 0, .5, .9); bush(g, -.02, 0, .8, .11, 'leaf3');
        } else if (v === 1) { // broad, under slate, with a garden in front
            const h = house(g, 0, -.24, 1.62, 1.02, { roof: SLATE, wall: BUFF, cols: 3, pitch: .72 }); sides(0, 0, -.24, 1.62, 1.02, (at, s) => { if (s === 'f') { arch(g, at, 0, 0, .3, .46, 'dark'); arch(g, at, 0, 0, .22, .4, PLANK, L1 + .01); for (const u of [-.52, .52]) win(g, at, u, .16, .24, .2, { sill: 'wood' }); } else win(g, at, 0, .16, .22, .2); }); sides(0, .52, -.24, 1.76, 1.16, (at, s) => winRow(g, at, .18, s === 'f' || s === 'b' ? 3 : 2, .18, .22, { gap: s === 'f' || s === 'b' ? .56 : .5 }));
            dormer(g, -.4, h.top + .14, .3, { wall: BUFF }); chimney(g, .52, h.top + .3, -.42, .66, { skin: STONE2 }); fence(g, [[-.88, .5], [-.88, .9], [-.2, .9]], .24, 'pale'); for (let i = 0; i < 3; i++) bush(g, -.68 + i * .2, 0, .7, .085, i % 2 ? 'leaf3' : 'crop', i + 2); fence(g, [[.2, .9], [.88, .9], [.88, .5]], .24, 'pale'); for (let i = 0; i < 3; i++) g.box(.36 + i * .18, .0, .7, .1, .16, .12, [['berry', 'flower', 'purple'][i], 'leaves']);
        } else { // two roofs at a corner
            const h = house(g, -.34, -.16, .96, 1.3, { axis: 'z', roof: SHINGLE, wall: ROSE, base: ['mud', 'rubble'], pitch: .78 }), k = house(g, .4, -.36, .84, .84, { up: 0, low: .74, roof: SHINGLE, base: LIME, pitch: .6, over: .08 }); sides(-.34, 0, -.16, .96, 1.3, at => { win(g, at, 0, .16, .3, .2, { sill: 'wood' }); }, 'f'); sides(-.34, .52, -.16, 1.1, 1.44, (at, s) => winRow(g, at, .18, s === 'f' ? 2 : 3, .18, .22, { gap: s === 'f' ? .46 : .44 }), 'flb'); sides(.4, 0, -.36, .84, .84, (at, s) => { if (s === 'f') { arch(g, at, .05, 0, .3, .52, 'dark'); arch(g, at, .05, 0, .22, .46, ['teal', 'planks'], L1 + .01); } else win(g, at, 0, .3, .2, .22); }, 'frb');
            timber(g, sheet('r', .4, 0, -.36, .84, .84), .74, { cols: 1, brace: 0 }); chimney(g, .52, k.top + .16, -.44, .62, { skin: STONE2 }); g.beam([.12, .72, .62], [.92, .66, .62], .03, 'reed'); g.beam([.92, 0, .62], [.92, .7, .62], .05, 'bark'); for (const [i, c] of ['linen', 'red', 'linen'].entries()) g.move(SWAY, [0, .7, 0], g => g.quad([.28 + i * .22, .36, .62], [.46 + i * .22, .36, .62], [.46 + i * .22, .7, .62], [.28 + i * .22, .7, .62], [c, 'hide', { thin: 1 }])); cask(g, .1, 0, .2, .9); void h;
        }
        g.spot('door', v === 0 ? -.48 : v === 1 ? 0 : .45, 0, v === 2 ? .3 : .95);
    },

    // A house for a whole clan: wide, with gables to the street.
    hallhouse(g, { v }) {
        const roof = [SLATE, THATCH, SHINGLE][v], wall = [WHITE, BUFF, ROSE][v];
        if (v === 0) {
            const h = house(g, 0, -.2, 2.0, 1.12, { roof, wall, cols: 4, pitch: .66 }); for (const s of [-1, 1]) { house(g, s * 1.28, -.02, .94, 1.5, { axis: 'z', roof, wall, pitch: .8, low: .56, up: .62 }); sides(s * 1.28, 0, -.02, .94, 1.5, at => win(g, at, 0, .16, .34, .22, { sill: 'wood' }), 'fb'); sides(s * 1.28, .56, -.02, 1.08, 1.64, (at, q) => winRow(g, at, .2, q === 'f' || q === 'b' ? 2 : 3, .18, .24, { gap: .46 }), s > 0 ? 'frb' : 'fbl'); } sides(0, 0, -.2, 2.0, 1.12, (at, s) => { if (s === 'f') { arch(g, at, 0, 0, .46, .52, 'dark'); arch(g, at, 0, 0, .36, .46, PLANK, L1 + .01); hang(g, at, 0, 1.08, .24, .5, TEAM, .11); } for (const u of [-.52, .52]) win(g, at, u, .16, .22, .2); }, 'fb'); sides(0, .52, -.2, 2.14, 1.26, at => { for (const u of [-.52, .52]) win(g, at, u, .18, .2, .22); }, 'fb'); chimney(g, .3, h.top + .4, -.34, .66, { skin: STONE2 }); bush(g, -.4, 0, .72, .13, 'leaf2', 2); bush(g, .4, 0, .72, .13, 'leaf2', 5); cask(g, 1.86, 0, .84, .8);
        } else if (v === 1) { // long, under one great roof, stairs up to a gallery
            const h = house(g, -.1, -.24, 3.3, 1.0, { roof, wall, cols: 6, pitch: .84, over: .14 }); sides(-.1, 0, -.24, 3.3, 1.0, (at, s) => { if (s === 'f') { arch(g, at, .3, 0, .46, .5, 'dark'); arch(g, at, .3, 0, .36, .44, PLANK, L1 + .01); for (const u of [-1.3, -.7, 1.0]) win(g, at, u, .16, .24, .2); } else if (s === 'b') winRow(g, at, .16, 5, .22, .2); else win(g, at, 0, .16, .24, .2); }); sides(-.1, .52, -.24, 3.44, 1.14, (at, s) => winRow(g, at, .18, s === 'f' || s === 'b' ? 6 : 2, .18, .22, { gap: .54 })); g.box(.55, .5, .52, 2.3, .05, .34, PALE); for (let i = 0; i < 6; i++) g.box(-.52 + i * .43, 0, .66, .05, i ? .78 : .78, .05, 'dark'); g.beam([-.55, .76, .66], [1.66, .76, .66], .045, 'dark'); for (let i = 0; i < 5; i++) g.box(-.7 - i * .13, 0, .54, .14, .5 - i * .1, .28, PLANK);
            dormer(g, .9, h.top + .3, .22, { wall, roof, up: .26 }); dormer(g, -1.0, h.top + .3, .22, { wall, roof, up: .26 }); chimney(g, -.1, h.top + .6, -.24, .6, { skin: STONE2 }); chimney(g, 1.76, 0, -.24, 1.95, { skin: STONE2, s: .24 }); logs(g, 1.3, .8, 0, 2); cask(g, .1, 0, .58, .85); cask(g, .3, 0, .62, .75);
        } else { // a yard between two wings, a stone tower at the corner
            const h = house(g, .1, -.42, 2.5, .8, { roof, wall, cols: 5, pitch: .8 }); house(g, 1.36, .02, .8, 1.44, { axis: 'z', roof, wall, pitch: .84 }); sides(1.36, 0, .02, .8, 1.44, at => win(g, at, 0, .16, .3, .22, { sill: 'wood' }), 'fb'); sides(1.36, .52, .02, .94, 1.58, (at, q) => winRow(g, at, .2, q === 'r' ? 3 : 2, .18, .22, { gap: q === 'r' ? .5 : .42 }), 'fr'); sides(.1, 0, -.42, 2.5, .8, (at, s) => { if (s === 'f') { arch(g, at, -.1, 0, .4, .52, 'dark'); arch(g, at, -.1, 0, .3, .46, PLANK, L1 + .01); win(g, at, .5, .16, .24, .2); win(g, at, -.62, .16, .24, .2); } else winRow(g, at, .16, 4, .22, .2); }, 'fb'); sides(.1, .52, -.42, 2.64, .94, (at, s) => winRow(g, at, .18, s === 'f' ? 4 : 5, .18, .22, { gap: .5, u: s === 'f' ? -.12 : 0 }), 'fb');
            g.tube(-1.36, 0, -.3, .52, 1.62, STONE, { sides: 9, top: .48 }); g.tube(-1.36, 1.62, -.3, .6, .86, roof, { sides: 9, top: 0 }); for (const y of [.4, 1.05]) { g.box(-1.36, y, .19, .13, .26, .06, NIGHT); g.box(-.89, y, -.3, .06, .26, .13, NIGHT); } banner(g, -1.36, 2.4, -.3, .5, .4); chimney(g, .7, h.top + .36, -.5, .7, { skin: STONE2 }); g.box(-.5, 0, .82, 1.5, .34, .12, STONE2); g.box(.52, 0, .82, .2, .34, .12, STONE2); tree(g, -.72, 0, .4, .72, .3, 'leaf', 4); g.tube(.36, 0, .34, .16, .2, STONE2, { sides: 7, cap: [[86, 140, 160], 'plain', { glow: .12 }] });
        }
        g.spot('door', v === 1 ? .2 : 0, 0, .95);
    },

    smithy(g, { v }) {
        const m = v === 1 ? -1 : 1, roof = [SLATE, SHINGLE, THATCH][v], h = house(g, m * -.42, -.22, .9, 1.26, { up: 0, low: .82, axis: 'z', roof, base: [STONE, LIME, WARM][v], pitch: .74 }); sides(m * -.42, 0, -.22, .9, 1.26, (at, s) => { if (s === 'f') { arch(g, at, 0, 0, .32, .56, 'dark'); arch(g, at, 0, 0, .24, .5, PLANK, L1 + .01); } else for (const u of [-.3, .3]) win(g, at, u, .34, .2, .22); }); if (v === 1) sides(-.42 * m, 0, -.22, .9, 1.26, at => timber(g, at, .82, { cols: 2, brace: 0 }), 'fr');
        // the open forge under its own roof
        for (const z of [-.72, .1]) g.box(m * .88, 0, z, .09, .8, .09, 'bark'); const a = [m * .0, 1.06, .2], b = [m * .98, .78, .2], c = [m * .98, .78, -.84], e = [m * .0, 1.06, -.84]; g.quad(...(m > 0 ? [a, b, c, e] : [b, a, e, c]), [...roof, { thin: 1 }]); g.box(m * .44, 0, -.7, .8, .74, .08, STONE2); g.box(m * .4, 0, .1, .6, .32, .44, STONE2); g.box(m * .4, .32, .12, .44, .05, .3, GLOW([255, 120, 40])); g.box(m * .4, .32, -.13, .6, .5, .08, STONE2); g.box(m * .3, .34, -.58, .44, 1.32, .26, STONE2, { top: 'coal' }); g.box(m * .3, 1.66, -.58, .5, .07, .32, 'stone3'); g.spot('smoke', m * .3, 1.82, -.58); g.spot('lamp', m * .4, .66, .3, { r: 3.6, warm: 1 });
        // anvil, water, iron, and what is ready
        g.tube(m * .4, 0, .62, .1, .17, BARK, { sides: 6 }); g.box(m * .4, .17, .62, .1, .06, .09, 'gun'); g.box(m * .4, .23, .62, .3, .07, .12, 'steel'); cask(g, m * .82, 0, .32, .85); for (let i = 0; i < 4; i++) g.box(m * (.74 + (i % 2) * .14), .0 + (i > 1 ? .07 : 0), .78, .1, .07, .24, i % 2 ? 'iron' : 'steel'); const f = sheet('f', m * -.42, 0, -.22, .9, 1.26); sign(g, f, m * .3, .82, 'steel', .22, .2); for (let i = 0; i < 3; i++) { g.beam([m * (-.84 + i * .13), 0, .62], [m * (-.84 + i * .13), .62, .48], .03, 'bark'); g.box(m * (-.84 + i * .13), .58, .48, .08, .13, .04, 'steel'); } wheel(g, m * -.92, .2, .2, .19, { out: -m, spokes: 3, sides: 8, skin: 'wood', rim: 'steel', wide: .05 }); g.spot('door', m * -.42, 0, .7); void h;
    },

    weavershall(g, { v }) {
        const wall = [WHITE, ROSE, BUFF][v], roof = [SHINGLE, SLATE, THATCH][v], C = [['red', 'yellow', 'teal'], ['blue', 'linen', 'berry'], ['purple', 'orange', 'green']][v]; const h = house(g, 0, -.38, 1.62, .84, { wall, roof, cols: 4, pitch: .86, low: .5, up: .54, over: .1 });
        sides(0, 0, -.38, 1.62, .84, (at, s) => { if (s === 'f') { arch(g, at, .56, 0, .3, .46, 'dark'); arch(g, at, .56, 0, .22, .4, PLANK, L1 + .01); for (const u of [-.5, -.02]) win(g, at, u, .12, .34, .24); } else win(g, at, 0, .14, .26, .22); }, 'frl'); sides(0, .5, -.38, 1.76, .98, (at, s) => winRow(g, at, .15, s === 'f' || s === 'b' ? 4 : 2, .28, .26, { gap: .42 })); dormer(g, -.4, h.top + .24, .02, { wall, roof }); chimney(g, .6, h.top + .42, -.5, .5, { skin: STONE2 });
        // cloth on its frames, fresh from the dye
        for (const [i, c] of C.entries()) { const z = .34 + i * .24, x = -.18; for (const s of [-1, 1]) g.beam([x + s * .7, 0, z], [x + s * .7, .52, z], .045, 'bark'); g.beam([x - .7, .5, z], [x + .7, .5, z], .035, 'wood'); g.move(SWAY, [0, .5, 0], g => g.quad([x - .66, .12, z], [x + .66, .12, z], [x + .66, .49, z], [x - .66, .49, z], [c, 'stripes', { thin: 1 }])); }
        g.tube(.8, 0, .4, .15, .22, PLANK, { sides: 7, cap: C[0] }); g.tube(.8, 0, .76, .15, .22, PLANK, { sides: 7, cap: C[2] }); sign(g, sheet('f', 0, .5, -.38, 1.76, .98), -.84, .5, C[0]); g.spot('door', .56, 0, .2); g.spot('lamp', .3, .7, .4, { r: 2.6 });
    },

    barn(g, { v }) {
        const wall = [PLANK, STONE, LIME][v], roof = [THATCH, SLATE, SHINGLE][v]; g.box(0, 0, 0, 1.8, .12, .76, STONE2); g.box(0, .12, 0, 1.72, .5, .7, wall); g.roof(0, .62, 0, 1.72, .68, .7, roof, { over: .1, lift: .03, gable: v === 1 ? STONE : PLANK, hip: v === 1 ? .35 : 0 }); if (v === 2) sides(0, .12, 0, 1.72, .72, at => timber(g, at, .5, { cols: at.wide > 1 ? 5 : 2, brace: 0 }));
        for (const s of [1, -1]) { g.box(0, .0, s * .38, .62, .66, .14, wall); g.roof(0, .66, s * .2, .62, .4, .46, roof, { axis: 'z', over: .05, gable: wall }); const at = sheet(s > 0 ? 'f' : 'b', 0, 0, 0, .62, .9); patch(g, at, 0, 0, .46, .58, 'dark'); if (s > 0) { patch(g, at, 0, 0, .36, .52, 'ink', L1 + .01); patch(g, at, -.12, 0, .13, .52, PALE, L1 + .02); g.ball(.08, .02, .45, .13, .13, .05, ['straw', 'thatch'], { across: 5, down: 3, cut: .3 }); } else patch(g, at, 0, 0, .38, .52, PALE, L1 + .01); }
        for (const x of [-.62, .62]) for (const s of [-1, 1]) { g.box(x, 0, s * .38, .12, .48, .1, v === 1 ? STONE2 : 'bark'); } sides(0, .12, 0, 1.72, .72, at => win(g, at, 0, .72, .14, .16, { f: .04 }), 'rl'); sack(g, -.42, .43); sack(g, -.78, .4, 'wheat'); g.spot('door', 0, 0, .5);
    },

    warehouse(g, { v }) {
        const roof = [SLATE, SHINGLE, SLATE][v], wall = [LIME, BUFF, ROSE][v], h = house(g, -.12, -.12, 1.4, 1.4, { axis: 'z', roof, wall, low: .7, up: .56, cols: 3, deep: 3, pitch: .6, over: .08, base: v === 1 ? WARM : STONE }); sides(-.12, 0, -.12, 1.4, 1.4, (at, s) => { if (s === 'f') { arch(g, at, 0, 0, .66, .66, 'dark', L1, 1); arch(g, at, 0, 0, .54, .6, PLANK, L1 + .01, 1); patch(g, at, 0, 0, .04, .56, 'dark', L1 + .02); } else for (const u of [-.4, .4]) win(g, at, u, .36, .22, .16); });
        const f = sheet('f', -.12, .7, -.12, 1.54, 1.54); patch(g, f, 0, .1, .4, .42, 'dark', L1 + .01); patch(g, f, 0, .12, .32, .36, 'ink', L1 + .02); for (const u of [-.52, .52]) win(g, f, u, .18, .18, .2); sides(-.12, .7, -.12, 1.54, 1.54, at => winRow(g, at, .18, 3, .18, .2, { gap: .5 }), 'rbl');
        // the beam that lifts the loads
        g.beam([-.12, h.top + .56, .5], [-.12, h.top + .56, .96], .07, 'bark'); g.beam([-.12, h.top + .54, .92], [-.12, .98, .92], .02, 'reed'); g.move(SWAY, [-.12, .5, .92], g => { v === 1 ? cask(g, -.12, .74, .88, .9) : bale(g, -.12, .74, .88, .24, .2, .2, 'cloth'); });
        crate(g, .82, 0, .56, .26); crate(g, .80, .234, .54, .2, PALE, .2); cask(g, .82, 0, .24); cask(g, .84, 0, -.02, .9); bale(g, .82, 0, -.34, .28, .18, .24, 'linen'); crate(g, -.86, 0, .8, .22, PALE); if (v === 2) sack(g, .55, .84); g.spot('door', -.12, 0, .75);
    },

    // Three kinds of mill: a wooden house on one post, a white tower, a tall one of boards.
    windmill(g, { v }) {
        const y = [1.5, 1.62, 1.8][v], z = .74; if (v === 0) {
            for (const s of [-1, 1]) { g.beam([s * .62, 0, 0], [0, .78, 0], .1, BARK); g.beam([0, 0, s * .62], [0, .78, 0], .1, BARK); g.box(s * .62, 0, 0, .22, .1, .22, STONE2); g.box(0, 0, s * .62, .22, .1, .22, STONE2); } g.tube(0, 0, 0, .1, .8, BARK, { sides: 6 }); g.box(0, .74, 0, .94, 1.0, 1.06, ['plank', 'planks']); g.roof(0, 1.74, 0, .94, .44, 1.06, SHINGLE, { axis: 'z', over: .08, gable: PLANK }); sides(0, .74, 0, .94, 1.06, (at, s) => { if (s !== 'f') win(g, at, 0, .5, .2, .22); patch(g, at, -at.wide / 2 + .04, 0, .08, 1.0, 'wood'); patch(g, at, at.wide / 2 - .04, 0, .08, 1.0, 'wood'); });
            for (const s of [-.13, .13]) g.beam([s, .02, -.94], [s, .78, -.52], .04, 'bark'); for (let i = 1; i < 6; i++) g.beam([-.13, i * .13, -.94 + i * .072], [.13, i * .13, -.94 + i * .072], .035, 'pale'); sack(g, .7, .62); sack(g, .52, .74, 'wheat');
        } else { const top = v === 1 ? 1.5 : 1.72, wall = v === 1 ? [[242, 236, 220], 'plaster'] : [[134, 92, 66], 'planks'], n = v === 1 ? 10 : 8; g.tube(0, 0, 0, .72, .22, STONE2, { sides: n }); g.tube(0, .2, 0, .66, top - .2, wall, { sides: n, top: .46 }); if (v === 1) g.tube(0, top, 0, .54, .6, THATCH, { sides: n, top: .06 }); else { g.tube(0, top, 0, .52, .1, 'dark', { sides: n }); g.ball(0, top + .1, 0, .48, .46, .48, SHINGLE, { cut: .5, across: n, down: 4 }); g.tube(0, .72, 0, .78, .06, PLANK, { sides: n }); ring(n, (c, s) => g.box(c * .74, .78, s * .74, .04, .18, .04, 'pale'), .39); }
            g.beam([0, y, 0], [0, y, z], .1, 'bark'); for (const [a, h] of [[0, .95], [1, 1.2], [2, .95], [3, 1.2]]) g.at(0, 0, 0, a, 1, g => { const r = .66 - .2 * (h - .2) / (top - .2); if (a) g.box(0, h, r - .02, .16, .22, .05, NIGHT); }); g.box(.0, .0, .62, .34, .54, .12, v === 1 ? 'marble' : 'dark'); g.box(0, 0, .67, .24, .46, .06, PLANK); sack(g, -.6, .6); sack(g, .62, .58, 'wheat'); }
        millsails(g, 0, y, z + .06, .94, { cloth: ['linen', 'red', 'linen'][v], wide: .24 }); g.spot('door', 0, 0, .95);
    }
};
