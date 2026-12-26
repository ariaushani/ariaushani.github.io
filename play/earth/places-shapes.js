// The shapes of everything people have put up: towers, blocks, houses, sheds, churches, cranes. Each fits a box one wide, one high and one deep (the ground is y = 0),
// and each copy of it is pulled to its own width, height and depth. What a wall is made of is not in the shape: `skin` only says wall, roof, metal, lamp.
import * as THREE from './lib/three.js';

export const SKIN = { wall: 0, flat: 1, tiles: 2, plain: 3, metal: 4, glass: 5, lamp: 6, paving: 7, paint: 8, boxes: 9, dome: 10, grass: 11, dark: 12 };
const { wall, flat, tiles, plain, metal, glass, lamp, paving, paint, boxes, dome, grass, dark } = SKIN, { sin, cos, PI, hypot } = Math;

function sketch() {
    const at = [], way = [], skin = [], index = [];
    const s = {
        // Four corners, seen from outside against the clock, the first two along the foot of the wall.
        quad(a, b, c, d, kind, from = 0, to = 1) {
            const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...n);
            if (l < 1e-9) { const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; l = hypot(...n) || 1; }
            const i = at.length / 3; for (const [p, k] of [[a, from], [b, to], [c, to], [d, from]]) { at.push(...p); way.push(n[0] / l, n[1] / l, n[2] / l); skin.push(kind, k, u[0], u[2]); }
            index.push(i, i + 1, i + 2, i, i + 2, i + 3); return s;
        },
        tri(a, b, c, kind) { s.quad(a, b, c, c, kind); index.length -= 3; return s; },
        box(x0, x1, y0, y1, z0, z1, side = wall, top = flat) {
            s.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], side).quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], side).quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], side).quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], side);
            if (top >= 0) s.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top); return s;
        },
        mid(x, z, w, d, y0, y1, side, top) { return s.box(x - w / 2, x + w / 2, y0, y1, z - d / 2, z + d / 2, side, top); },
        // A box with a rim round its roof.
        rimmed(x0, x1, y0, y1, z0, z1, rim, thick, side = wall, top = flat) {
            const a = x0 + thick, b = x1 - thick, c = z0 + thick, d = z1 - thick, y = y1 - rim; s.box(x0, x1, y0, y1, z0, z1, side, -1);
            s.quad([x0, y1, z1], [x1, y1, z1], [b, y1, d], [a, y1, d], plain).quad([x1, y1, z1], [x1, y1, z0], [b, y1, c], [b, y1, d], plain).quad([x1, y1, z0], [x0, y1, z0], [a, y1, c], [b, y1, c], plain).quad([x0, y1, z0], [x0, y1, z1], [a, y1, d], [a, y1, c], plain);
            s.quad([b, y, d], [a, y, d], [a, y1, d], [b, y1, d], plain).quad([b, y, c], [b, y, d], [b, y1, d], [b, y1, c], plain).quad([a, y, c], [b, y, c], [b, y1, c], [a, y1, c], plain).quad([a, y, d], [a, y, c], [a, y1, c], [a, y1, d], plain);
            return s.quad([a, y, d], [b, y, d], [b, y, c], [a, y, c], top);
        },
        // Corners go round against the clock seen from above. `k` is how wide the top is against the foot, `turn` how far it is twisted.
        prism(points, y0, y1, side = wall, top = flat, k = 1, turn = 0, cx = 0, cz = 0) {
            const c = cos(turn), t = sin(turn), up = points.map(([x, z]) => [cx + ((x - cx) * c - (z - cz) * t) * k, cz + ((x - cx) * t + (z - cz) * c) * k]);
            for (let i = 0; i < points.length; i++) { const j = (i + 1) % points.length, a = points[i], b = points[j]; s.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [up[j][0], y1, up[j][1]], [up[i][0], y1, up[i][1]], side); }
            if (top >= 0 && k > .01) for (let i = 1; i + 1 < up.length; i++) s.tri([up[0][0], y1, up[0][1]], [up[i][0], y1, up[i][1]], [up[i + 1][0], y1, up[i + 1][1]], top);
            return s;
        },
        // A roof with its ridge along x. `over` hangs past the walls, `hip` takes the ends in.
        roof(x0, x1, z0, z1, y0, y1, { kind = tiles, over = .02, hip = 0, ends = wall } = {}) {
            const m = (z0 + z1) / 2, drop = (y1 - y0) * over / ((z1 - z0) / 2), y = y0 - drop, a = x0 - over, b = x1 + over, c = z0 - over, d = z1 + over, e = hip ? a + hip : a, f = hip ? b - hip : b;
            s.quad([a, y, d], [b, y, d], [f, y1, m], [e, y1, m], kind).quad([b, y, c], [a, y, c], [e, y1, m], [f, y1, m], kind);
            if (hip) s.tri([b, y, d], [b, y, c], [f, y1, m], kind).tri([a, y, c], [a, y, d], [e, y1, m], kind);
            else if (ends >= 0) s.tri([x1, y0, z1], [x1, y0, z0], [x1, y1, m], ends).tri([x0, y0, z0], [x0, y0, z1], [x0, y1, m], ends);
            return s;
        },
        // Turned on a lathe: [radius, height] from the foot up.
        lathe(x, z, line, sides, kind) {
            for (let i = 0; i + 1 < line.length; i++) for (let j = 0; j < sides; j++) {
                const a = j / sides * 2 * PI, b = (j + 1) / sides * 2 * PI, [r, y] = line[i], [q, w] = line[i + 1], p = (t, r, y) => [x + sin(t) * r, y, z + cos(t) * r];
                if (q < 1e-4) s.tri(p(a, r, y), p(b, r, y), p(a, 0, w), kind); else if (r < 1e-4) s.tri(p(a, 0, y), p(b, q, w), p(a, q, w), kind); else s.quad(p(a, r, y), p(b, r, y), p(b, q, w), p(a, q, w), kind);
            }
            return s;
        },
        // A beam between two points.
        bar(a, b, w, kind = paint) {
            const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...d), t = d.map(v => v / l), h = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let x = [t[1] * h[2] - t[2] * h[1], t[2] * h[0] - t[0] * h[2], t[0] * h[1] - t[1] * h[0]]; const m = hypot(...x); x = x.map(v => v / m * w / 2);
            const y = [x[1] * t[2] - x[2] * t[1], x[2] * t[0] - x[0] * t[2], x[0] * t[1] - x[1] * t[0]], c = (p, i, j) => [p[0] + x[0] * i + y[0] * j, p[1] + x[1] * i + y[1] * j, p[2] + x[2] * i + y[2] * j], r = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
            for (let i = 0; i < 4; i++) { const [p, q] = r[i], [u, v] = r[(i + 1) % 4]; s.quad(c(a, u, v), c(a, p, q), c(b, p, q), c(b, u, v), kind); } return s;
        },
        done() {
            const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(way.map(v => Math.round(v * 127))), 3, true));
            g.setAttribute('skin', new THREE.BufferAttribute(new Float32Array(skin), 4)); g.setIndex(at.length / 3 > 65535 ? index : new THREE.BufferAttribute(new Uint16Array(index), 1)); return g;
        }
    };
    return s;
}
const ring = (n, r = .5, turn = 0) => Array.from({ length: n }, (_, i) => { const a = turn - i / n * 2 * PI; return [cos(a) * r, sin(a) * r]; });
const chamfer = (r, c) => [[r, c], [r, -c], [c, -r], [-c, -r], [-r, -c], [-r, c], [-c, r], [c, r]].map(p => p);
const plant = (s, x, z, w, d, y, h) => s.mid(x, z, w, d, y, y + h, metal, metal);

// Near by. Heights are shares of the whole, so things on a roof grow with the building; that is about right for real ones too.
export const NEAR = {
    office: s => { s.rimmed(-.5, .5, 0, .965, -.5, .5, .012, .035); s.mid(.02, -.05, .56, .5, .953, 1, plain, flat); plant(s, -.3, .28, .2, .16, .953, .016); plant(s, .3, .3, .16, .2, .953, .013); plant(s, .1, -.05, .2, .2, 1, .012); s.bar([-.15, 1, -.1], [-.15, 1.09, -.1], .012, metal); s.mid(-.15, -.1, .022, .022, 1.09, 1.095, lamp, lamp); },
    stepped: s => {
        s.rimmed(-.5, .5, 0, .34, -.5, .5, .008, .02).rimmed(-.4, .4, .33, .62, -.42, .42, .008, .02).rimmed(-.31, .31, .61, .86, -.33, .33, .008, .02).rimmed(-.2, .2, .85, .945, -.22, .22, .008, .02);
        s.prism([[.12, .12], [.12, -.12], [-.12, -.12], [-.12, .12]], .935, .985, metal, metal, .45); s.bar([0, .98, 0], [0, 1.13, 0], .018, metal); s.mid(0, 0, .03, .03, 1.13, 1.136, lamp, lamp); plant(s, .4, .43, .1, .08, .332, .015); plant(s, -.36, .36, .06, .1, .612, .015);
    },
    round: s => { s.prism(ring(20), 0, .95, wall, -1).prism(ring(20, .47), .95, .985, glass, -1).prism(ring(20, .47), .955, .956, wall, flat); s.prism(ring(12, .26), .95, 1, plain, flat); plant(s, .3, 0, .12, .16, .955, .015); s.bar([0, 1, 0], [0, 1.1, 0], .015, metal); s.mid(0, 0, .025, .025, 1.1, 1.106, lamp, lamp); },
    taper: s => { const c = chamfer(.5, .34); s.prism(c, 0, .55, wall, -1, .9).prism(c.map(p => p.map(v => v * .9)), .55, .93, wall, flat, .78); s.prism(c.map(p => p.map(v => v * .66)), .93, 1, glass, flat, .8); s.bar([0, 1, 0], [0, 1.16, 0], .02, metal); s.mid(0, 0, .03, .03, 1.16, 1.166, lamp, lamp); },
    slant: s => { s.box(-.5, .5, 0, .82, -.5, .5, wall, -1); s.quad([-.5, .82, .5], [.5, .82, .5], [.5, 1, -.5], [-.5, 1, -.5], glass); s.quad([.5, .82, -.5], [-.5, .82, -.5], [-.5, 1, -.5], [.5, 1, -.5], wall); s.tri([.5, .82, .5], [.5, .82, -.5], [.5, 1, -.5], wall).tri([-.5, .82, -.5], [-.5, .82, .5], [-.5, 1, -.5], wall); },
    pair: s => { s.rimmed(-.5, .12, 0, 1, -.34, .5, .012, .03).rimmed(.0, .5, 0, .8, -.5, .3, .012, .03).box(-.12, .2, 0, .9, -.42, .36, plain, flat); plant(s, -.2, .1, .3, .3, .988, .025); plant(s, .28, -.12, .22, .25, .788, .02); s.mid(-.45, .45, .02, .02, 1, 1.006, lamp, lamp); },
    flats: s => {  // homes, a cross in plan
        const p = [[.5, .2], [.5, -.2], [.2, -.2], [.2, -.5], [-.2, -.5], [-.2, -.2], [-.5, -.2], [-.5, .2], [-.2, .2], [-.2, .5], [.2, .5], [.2, .2]];
        for (let i = 0; i < 12; i++) { const a = p[i], b = p[(i + 1) % 12]; s.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], .965, b[1]], [a[0], .965, a[1]], wall); }
        s.quad([-.5, .95, .2], [.5, .95, .2], [.5, .95, -.2], [-.5, .95, -.2], flat).quad([-.2, .9501, .5], [.2, .9501, .5], [.2, .9501, -.5], [-.2, .9501, -.5], flat); s.mid(0, 0, .3, .3, .95, 1, plain, flat); plant(s, .36, 0, .12, .2, .95, .014); plant(s, -.36, .05, .14, .16, .95, .014); s.mid(0, .08, .1, .1, 1, 1.015, metal, metal); s.mid(.1, -.1, .02, .02, 1, 1.03, lamp, lamp);
    },
    block: s => { s.rimmed(-.5, .5, 0, .92, -.5, .5, .05, .025); s.mid(-.24, .1, .16, .3, .87, 1, plain, flat); plant(s, .1, .18, .14, .18, .87, .08); plant(s, .3, -.2, .16, .14, .87, .07); plant(s, .1, -.25, .1, .1, .87, .05); },
    ell: s => { s.rimmed(-.5, .5, 0, .92, .02, .5, .05, .025).rimmed(-.5, -.04, 0, .92, -.5, .045, .05, .025); s.mid(-.25, .25, .16, .2, .87, 1, plain, flat); plant(s, .22, .26, .16, .16, .87, .08); plant(s, -.27, -.26, .16, .14, .87, .07); },
    slab: s => { s.rimmed(-.5, .5, 0, .95, -.5, .5, .02, .012); for (const x of [-.36, 0, .36]) s.mid(x, -.05, .07, .5, .93, 1, plain, flat); for (const x of [-.18, .2]) plant(s, x, .1, .04, .2, .93, .03); },
    row: s => { s.box(-.5, .5, 0, .72, -.5, .5, wall, -1).roof(-.5, .5, -.5, .5, .72, .97, { over: .03, ends: plain }); s.mid(.36, .08, .12, .16, .8, 1.04, plain, dark); for (const x of [-.24, .14]) { s.box(x - .09, x + .09, .76, .87, .2, .44, wall, metal); } },
    mansard: s => {
        s.box(-.5, .5, 0, .74, -.5, .5, wall, -1); s.prism([[.52, .52], [.52, -.52], [-.52, -.52], [-.52, .52]], .74, .95, tiles, metal, .8); s.mid(-.38, 0, .07, .3, .9, 1.04, plain, dark).mid(.38, 0, .07, .3, .9, 1.04, plain, dark);
        for (const x of [-.3, 0, .3]) for (const z of [-1, 1]) s.box(x - .07, x + .07, .77, .9, z > 0 ? .4 : -.5, z > 0 ? .5 : -.4, wall, metal);
    },
    hall: s => { s.box(-.5, .5, 0, .78, -.5, .5, wall, -1).roof(-.5, .5, -.5, .5, .78, 1, { over: .03, hip: .34 }); s.mid(-.2, .1, .06, .12, .85, 1.08, plain, dark).mid(.24, -.1, .06, .12, .85, 1.08, plain, dark); },
    house: s => { s.box(-.5, .5, 0, .52, -.42, .3, wall, -1).roof(-.5, .5, -.42, .3, .52, 1, { over: .05 }); s.box(-.42, .02, 0, .5, .3, .5, wall, -1); s.quad([.06, .5, .54], [.06, .5, .1], [-.2, .8, .02], [-.2, .8, .54], tiles).quad([-.46, .5, .1], [-.46, .5, .54], [-.2, .8, .54], [-.2, .8, .02], tiles).tri([-.42, .5, .5], [.02, .5, .5], [-.2, .77, .5], wall); s.mid(.33, -.12, .1, .12, .7, 1.12, plain, dark); },
    villa: s => { s.box(-.5, .22, 0, .56, -.45, .4, wall, -1).roof(-.5, .22, -.45, .4, .56, 1, { over: .06, hip: .36 }); s.box(.22, .5, 0, .36, -.4, .2, wall, -1).roof(.2, .5, -.4, .2, .36, .62, { over: .05, hip: .2 }); s.mid(-.36, -.1, .09, .1, .7, 1.1, plain, dark); s.box(-.3, .05, 0, .3, .4, .5, plain, flat); },
    cube: s => { s.rimmed(-.5, .5, 0, .8, -.5, .5, .08, .04); s.box(-.46, -.14, .72, 1, -.46, -.1, wall, flat); s.lathe(.25, -.22, [[.09, .72], [.09, .92], [0, .96]], 7, dark); s.mid(.2, .26, .24, .12, .72, .78, metal, metal); },
    shed: s => { s.box(-.5, .5, 0, .74, -.5, .5, wall, -1).roof(-.5, .5, -.5, .5, .74, 1, { kind: metal, over: .015 }); for (const x of [-.36, -.12, .12, .36]) s.quad([x - .03, .755, .495], [x + .03, .755, .495], [x + .03, .985, .05], [x - .03, .985, .05], glass); for (const x of [-.25, .25]) s.mid(x, 0, .06, .06, .97, 1.1, metal, metal); },
    saw: s => { s.box(-.5, .5, 0, .66, -.5, .5, wall, -1); for (let i = 0; i < 5; i++) { const a = -.5 + i * .2, b = a + .2; s.quad([-.5, .66, b], [.5, .66, b], [.5, 1, b], [-.5, 1, b], glass).quad([.5, .66, a], [-.5, .66, a], [-.5, 1, b], [.5, 1, b], metal).tri([.5, .66, b], [.5, .66, a], [.5, 1, b], wall).tri([-.5, .66, a], [-.5, .66, b], [-.5, 1, b], wall); } s.lathe(.38, -.3, [[.045, .6], [.03, 1.9]], 8, plain); },
    church: s => { s.box(-.5, .28, 0, .34, -.2, .2, wall, -1).roof(-.5, .28, -.2, .2, .34, .56, { over: .02 }); s.box(-.3, -.06, 0, .32, -.4, .4, wall, -1); s.quad([-.04, .32, .42], [-.04, .32, -.42], [-.18, .5, -.42], [-.18, .5, .42], tiles).quad([-.32, .32, -.42], [-.32, .32, .42], [-.18, .5, .42], [-.18, .5, -.42], tiles).tri([-.3, .32, .4], [-.06, .32, .4], [-.18, .48, .4], wall).tri([-.06, .32, -.4], [-.3, .32, -.4], [-.18, .48, -.4], wall); s.box(.26, .5, 0, .62, -.13, .13, wall, plain).prism([[.51, .14], [.51, -.14], [.25, -.14], [.25, .14]], .62, 1, tiles, -1, .02, 0, .38, 0); s.bar([.38, .98, 0], [.38, 1.05, 0], .012, metal); },
    onion: s => { s.box(-.4, .4, 0, .4, -.32, .32, wall, metal); const bulb = (x, z, r, y, h) => s.lathe(x, z, [[r * .7, y - h * .7], [r * .7, y], [r * 1.02, y + h * .16], [r, y + h * .3], [r * .55, y + h * .55], [r * .16, y + h * .78], [0, y + h]], 12, dome); s.lathe(0, 0, [[.15, .4], [.15, .6]], 12, plain); bulb(0, 0, .19, .6, .34); for (const x of [-.27, .27]) for (const z of [-.2, .2]) { s.lathe(x, z, [[.075, .4], [.075, .5]], 8, plain); bulb(x, z, .1, .5, .2); } s.bar([0, .93, 0], [0, 1, 0], .014, metal); },
    mosque: s => { s.rimmed(-.42, .42, 0, .26, -.4, .4, .02, .03); s.lathe(0, 0, [[.27, .24], [.27, .32]], 16, plain).lathe(0, 0, [[.27, .32], [.262, .4], [.215, .48], [.13, .545], [0, .575]], 16, dome); for (const [x, z] of [[-.28, -.27], [.28, -.27], [-.28, .27], [.28, .27]]) s.lathe(x, z, [[.09, .24], [.085, .29], [.05, .335], [0, .35]], 8, dome); for (const [x, z] of [[-.46, -.44], [.46, .44]]) s.lathe(x, z, [[.035, 0], [.03, .66], [.046, .67], [.046, .7], [.024, .71], [.022, .84], [0, 1]], 8, plain); s.bar([0, .57, 0], [0, .63, 0], .012, metal); },
    bowl: s => { const oval = (r, y) => [r, y]; s.lathe(0, 0, [oval(.44, 0), oval(.5, .85), oval(.5, 1), oval(.4, .92)], 28, plain); s.lathe(0, 0, [[.4, .92], [.27, .12]], 28, paving); s.prism(ring(28, .275), .1, .12, dark, grass); },
    barn: s => { s.box(-.5, .16, 0, .5, -.4, .4, wall, -1).roof(-.5, .16, -.4, .4, .5, .86, { over: .03 }); for (const [x, z] of [[.3, -.22], [.3, .06]]) s.lathe(x, z, [[.12, 0], [.12, .84], [.08, .95], [0, 1]], 10, metal); },
    chimney: s => { s.lathe(0, 0, [[.5, 0], [.36, .5], [.3, 1]], 12, paint).prism(ring(12, .3), .985, 1, paint, dark); s.mid(.3, 0, .1, .1, .98, 1.01, lamp, lamp); },
    tank: s => { s.lathe(0, 0, [[.5, 0], [.5, .92], [0, 1]], 18, plain); s.bar([.36, .92, .36], [.5, 0, .1], .03, metal); },
    crane: s => { // a ship-to-shore crane, its boom over the water (+z)
        for (const x of [-.3, .3]) { for (const z of [-.32, .02]) s.bar([x, 0, z], [x, .62, z], .055); s.bar([x, .3, -.32], [x, .3, .02], .04).bar([x, .3, -.32], [x, .6, .02], .025).bar([x, .62, -.36], [x, .62, .06], .05).bar([x * .35, 1, -.06], [x, .62, .02], .035).bar([x * .35, 1, -.06], [x, .62, -.32], .03); }
        for (const y of [.12, .62]) for (const z of [-.32, .02]) s.bar([-.32, y, z], [.32, y, z], .045); for (const x of [-.09, .09]) s.bar([x, .64, -.5], [x, .64, .98], .04); for (let i = 0; i < 8; i++) s.bar([-.09, .64, -.45 + i * .19], [.09, .64, -.45 + i * .19], .025);
        s.bar([0, 1, -.06], [0, .66, .62], .018, metal).bar([0, 1, -.06], [0, .66, .95], .018, metal).bar([0, 1, -.06], [0, .66, -.45], .018, metal).bar([-.12, 1, -.06], [.12, 1, -.06], .04); s.mid(0, -.4, .3, .18, .66, .76, metal, metal).mid(0, .36, .14, .1, .58, .64, metal, metal).mid(0, -.06, .03, .03, 1.02, 1.04, lamp, lamp);
    },
    stack: s => { // containers in rows, two to four high
        const h = [3, 4, 2, 4, 3, 1, 4, 3, 4, 2, 3, 4, 4, 3, 2, 4, 1, 3]; for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) { const x = -.5 + i * .34, z = -.5 + j * .17, k = h[i * 6 + j]; for (let y = 0; y < k; y++) s.box(x, x + .315, y * .25, y * .25 + .245, z, z + .15, boxes, y === k - 1 ? boxes : -1); }
    },
    ship: s => { // a container ship lying in the water, bow at +x
        const hull = [[.5, 0], [.4, -.3], [.3, -.46], [-.47, -.5], [-.5, -.42], [-.5, .42], [-.47, .5], [.3, .46], [.4, .3]], low = hull.map(([x, z]) => [x * .95, z * .8]);
        s.prism(low, -.12, .06, dark, -1, 1.02).prism(hull, .05, .38, paint, paving); s.box(-.44, -.33, .38, .95, -.4, .4, plain, metal).box(-.43, -.34, .95, 1.02, -.5, .5, glass, metal).mid(-.47, 0, .05, .24, .38, .9, paint, dark).bar([-.38, 1, 0], [-.38, 1.2, 0], .012, metal);
        for (let i = 0; i < 8; i++) { const x = -.3 + i * .084, w = i > 6 ? .27 : i > 5 ? .36 : .44, h = [.72, .8, .8, .72, .8, .72, .62, .52][i]; for (let j = 0; j < 4; j++) s.box(x, x + .078, .38, h + (j + i) % 3 * .035, -w + j * w / 2, -w + (j + .92) * w / 2, boxes, boxes); }
    },
    mast: s => { s.lathe(0, 0, [[.16, 0], [.07, .16], [.045, .5], [.04, .64]], 12, plain).lathe(0, 0, [[.04, .62], [.15, .655], [.17, .68], [.15, .71], [.06, .73]], 16, glass).lathe(0, 0, [[.035, .72], [.03, .8], [.012, .81], [.01, 1]], 8, paint); s.mid(0, 0, .03, .03, 1, 1.006, lamp, lamp); },
    lattice: s => { const f = y => .5 * Math.exp(-3.1 * y) + .016; for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let i = 0; i < 7; i++) { const a = i / 7 * .92, b = (i + 1) / 7 * .92; s.bar([x * f(a), a, z * f(a)], [x * f(b), b, z * f(b)], .085 * (1 - a) ** 2 + .016, metal); } for (const y of [.2, .4]) s.mid(0, 0, f(y) * 2.4, f(y) * 2.4, y - .008, y + .012, metal, metal); for (let i = 0; i < 6; i++) { const a = .03 + i * .11, b = a + .11, p = f(a), q = f(b); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { s.bar([x * p - z * p, a, z * p + x * p], [x * q + z * q, b, z * q - x * q], .02, metal); s.bar([x * p + z * p, a, z * p - x * p], [x * q - z * q, b, z * q + x * q], .02, metal); } } s.bar([0, .9, 0], [0, 1, 0], .012, metal); s.mid(0, 0, .02, .02, 1, 1.008, lamp, lamp); },
    pyramid: s => { for (let i = 0; i < 12; i++) { const a = .5 * (1 - i / 12), b = i / 12, c = (i + 1) / 12; s.box(-a, a, b, c, -a, a, plain, plain); } },
    pagoda: s => { for (let i = 0; i < 5; i++) { const w = .34 - i * .045, y = i * .17; s.box(-w, w, y, y + .11, -w, w, wall, -1); s.prism([[w + .13, w + .13], [w + .13, -w - .13], [-w - .13, -w - .13], [-w - .13, w + .13]], y + .1, y + .19, tiles, -1, (w - .03) / (w + .13)); } s.bar([0, .84, 0], [0, 1, 0], .03, dome); },
    quay: s => { s.box(-.5, .5, -6, 1, -.5, .5, plain, paving); for (let i = 0; i < 9; i++) s.mid(-.48 + i * .12, .485, .012, .02, 1, 1.25, dark, dark); },
    span: s => { // a piece of bridge, the road along z
        s.box(-.5, .5, .72, 1, -.5, .5, plain, flat); for (const x of [-.475, .475]) s.box(x - .02, x + .02, 1, 1.18, -.5, .5, plain, plain); for (const z of [-.25, .25]) s.box(-.4, .4, -1.2, .75, z - .06, z + .06, plain, -1);
    },
    jet: s => { s.lathe(0, 0, [[0, 0], [0, 0]], 3, plain); s.box(-.05, .05, .25, .6, -.5, .42, plain, plain).prism([[.05, .42], [-.05, .42], [0, .5]], .3, .5, plain, plain).quad([.05, .34, .1], [.5, .38, -.14], [.5, .38, -.22], [.05, .34, -.1], plain).quad([-.5, .38, -.14], [-.05, .34, .1], [-.05, .34, -.1], [-.5, .38, -.22], plain).box(-.012, .012, .5, 1, -.5, -.36, paint, paint).quad([.02, .58, -.38], [.2, .6, -.46], [.2, .6, -.5], [.02, .58, -.5], plain).quad([-.2, .6, -.46], [-.02, .58, -.38], [-.02, .58, -.5], [-.2, .6, -.5], plain); }
};
// Far off: a handful of plain shapes stand in for all of them. The number is how much of the full height the shape is.
export const FAR = {
    box: s => { s.box(-.5, .5, 0, 1, -.5, .5); },
    steps: s => { s.box(-.5, .5, 0, .34, -.5, .5).box(-.4, .4, .34, .62, -.42, .42).box(-.3, .3, .62, .93, -.32, .32); s.bar([0, .93, 0], [0, 1.1, 0], .05, metal); },
    drum: s => { s.prism(ring(10), 0, .97, wall, flat, .95); },
    gable: s => { s.box(-.5, .5, 0, .62, -.5, .5, wall, -1).roof(-.5, .5, -.5, .5, .62, 1, { over: 0 }); },
    dome: s => { s.box(-.42, .42, 0, .28, -.4, .4).lathe(0, 0, [[.27, .28], [.22, .46], [0, .57]], 8, dome); s.bar([-.44, 0, -.42], [-.44, .96, -.42], .06, plain).bar([.44, 0, .42], [.44, .96, .42], .06, plain); }
};
export const STANDS = { office: ['box', .97], stepped: ['steps', 1], round: ['drum', 1], taper: ['drum', 1], slant: ['box', .92], pair: ['box', .92], flats: ['box', .96], block: ['box', .93], ell: ['box', .93], slab: ['box', .95], row: ['gable', 1], mansard: ['gable', .96], hall: ['gable', 1], house: ['gable', 1], villa: ['gable', .95], cube: ['box', .84], shed: ['gable', 1], saw: ['box', .85], church: ['steps', .8], onion: ['dome', 1], mosque: ['dome', 1], bowl: ['drum', 1], barn: ['gable', .9], chimney: ['drum', 1], tank: ['drum', .95], stack: ['cargo', 1], pyramid: ['pyramid', 1], pagoda: ['steps', 1] };
FAR.cargo = s => { s.box(-.5, .5, 0, .78, -.5, .5, boxes, boxes).box(-.5, -.18, .78, 1, -.5, .1, boxes, boxes).box(.18, .5, .78, 1, -.1, .5, boxes, boxes); };
FAR.pyramid = s => { s.prism([[.5, .5], [.5, -.5], [-.5, -.5], [-.5, .5]], 0, 1, plain, -1, .001); };

const made = {};
export function shape(name, far = false) {
    const key = (far ? 'far ' : '') + name; if (!made[key]) { const s = sketch(); (far ? FAR : NEAR)[name](s); made[key] = s.done(); } return made[key];
}
