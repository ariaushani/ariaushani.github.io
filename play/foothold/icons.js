// Every small picture in the game, drawn in fine pixels and kept once drawn.
// Things you own are photographed from their real models; studies and stores from little models made here; orders are plain signs.
import { COLORS, NAMES, TEAM, C, Grid, mottle } from './voxel.js';
import { UNITS, BUILDINGS, SIDES } from './data.js';
import { hash } from './util.js';
import { unitModel } from './units3d.js';
import { buildingModel, natureModel } from './builds3d.js';

/* ---------- a camera for cubes ---------- */

// Put the parts of a model back together as one block of cubes, standing at rest. A worker's model carries every load and tool at once: the axe will do.
const AWAY = ['pick', 'hoe', 'hammer', 'book'];
const join = model => {
    const loads = Object.values(model.load || {}), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], spots = model.parts.filter(p => !AWAY.includes(p.name) && !loads.includes(p.name)).map(p => {
        const at = p.at.map((v, r) => Math.round(v - p.pivot[r])), g = p.grid;
        [g.w, g.h, g.d].forEach((n, r) => { lo[r] = Math.min(lo[r], at[r]); hi[r] = Math.max(hi[r], at[r] + n); });
        return [g, at];
    });
    const all = new Grid(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
    for (const [g, at] of spots) all.stamp(g, at[0] - lo[0], at[1] - lo[1], at[2] - lo[2]);
    return all;
};

const LIGHT = [-.42, .74, .52];              // from the left, above and a little in front, as the camera sees it
const RED = [], GREEN = [], BLUE = [], GLOW = [];
NAMES.forEach((n, i) => { const [r, g, b, glow = 0] = COLORS[n]; RED[i] = r; GREEN[i] = g; BLUE[i] = b; GLOW[i] = glow; });

// Photograph a block of cubes: one ray for each of nine points in every pixel.
// `from` and `to` choose how much of its height is in the picture, so a soldier can be shown from the belt up.
const photo = (grid, px, { yaw = 34, pitch = 26, from = 0, to = 1, side = 0, room = 1 } = {}) => {
    const { w, h, d, data } = grid, a = yaw * Math.PI / 180, b = pitch * Math.PI / 180;
    const eye = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], right = [Math.cos(a), 0, -Math.sin(a)];
    const up = [eye[1] * right[2] - eye[2] * right[1], eye[2] * right[0] - eye[0] * right[2], eye[0] * right[1] - eye[1] * right[0]];
    const yLow = Math.floor(from * h), yHigh = Math.ceil(to * h);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (let y = yLow; y < yHigh; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
        if (!data[x + w * (z + d * y)]) continue;
        const u = (x + .5) * right[0] + (z + .5) * right[2], v = (x + .5) * up[0] + (y + .5) * up[1] + (z + .5) * up[2];
        if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    const S = 3, n = px * S, reach = Math.max(u1 - u0, v1 - v0) + 1.6, step = reach / ((px - 2 * room) * S), um = (u0 + u1) / 2, vm = (v0 + v1) / 2, far = w + h + d;
    const dir = eye.map(v => Math.abs(v) < 1e-6 ? -1e-6 : -v), sign = dir.map(Math.sign), size = [w, h, d], jump = [1, w * d, w], gap = dir.map(v => Math.abs(1 / v));
    const lit = [0, 1, 2].map(r => { const o = -sign[r], s = LIGHT[0] * right[r] * o + LIGHT[1] * up[r] * o + LIGHT[2] * eye[r] * o; return .5 + .62 * Math.max(0, s); });
    const team = SIDES[side].color, out = new Float32Array(px * px * 5), next = [0, 0, 0], cell = [0, 0, 0];
    const solid = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < w && y < h && z < d && data[x + w * (z + d * y)] > 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const u = um + (i + .5 - n / 2) * step, v = vm - (j + .5 - n / 2) * step;
        const o = [0, 1, 2].map(r => u * right[r] + v * up[r] + far * eye[r]);
        // The part of the ray inside the box.
        let near = 0, end = 1e9, axis = 0;
        for (let r = 0; r < 3; r++) { const p = (0 - o[r]) / dir[r], q = (size[r] - o[r]) / dir[r], a0 = Math.min(p, q), a1 = Math.max(p, q); if (a0 > near) { near = a0; axis = r; } if (a1 < end) end = a1; }
        if (near >= end) continue;
        for (let r = 0; r < 3; r++) { const p = o[r] + dir[r] * (near + 1e-4); cell[r] = Math.max(0, Math.min(size[r] - 1, Math.floor(p))); next[r] = ((cell[r] + (sign[r] > 0 ? 1 : 0)) - o[r]) / dir[r]; }
        let at = cell[0] + w * (cell[2] + d * cell[1]), t = near, c = 0;
        for (;;) {
            if ((c = data[at])) break;
            axis = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : next[1] < next[2] ? 1 : 2;
            t = next[axis]; next[axis] += gap[axis]; cell[axis] += sign[axis];
            if (cell[axis] < 0 || cell[axis] >= size[axis]) break;
            at += sign[axis] * jump[axis];
        }
        if (!c) continue;
        // Corners and creases are a little darker.
        const f = cell.slice(); f[axis] -= sign[axis];
        const p = (axis + 1) % 3, q = (axis + 2) % 3; let shut = 0;
        for (let m = -1; m <= 1; m++) for (let k = -1; k <= 1; k++) if (m || k) { const e = f.slice(); e[p] += m; e[q] += k; if (solid(e[0], e[1], e[2])) shut++; }
        const kind = TEAM[c], tone = kind === 1 ? .86 : kind === 2 ? .42 : 1, glow = GLOW[c], bright = (glow + (1 - glow) * lit[axis] * (1 - shut * .055)) * (.95 + .1 * hash(cell[0] + cell[1] * 7, cell[2])) * tone;
        const k = ((j / S | 0) * px + (i / S | 0)) * 5;
        out[k] += (kind ? team[0] : RED[c]) * bright; out[k + 1] += (kind ? team[1] : GREEN[c]) * bright; out[k + 2] += (kind ? team[2] : BLUE[c]) * bright; out[k + 3]++; out[k + 4] += t;
    }
    return develop(out, px, reach / px * 3.2);
};
// Turn the light gathered into a crisp picture: whole pixels only, a dark line round it, and a thinner one where something stands in front of something else.
const develop = (out, px, edge) => {
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = px;
    const image = x.createImageData(px, px), D = image.data, full = k => k >= 0 && k < px * px && out[k * 5 + 3] >= 4, depth = k => out[k * 5 + 4] / out[k * 5 + 3];
    for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {
        const k = j * px + i, near = [i ? k - 1 : -1, i < px - 1 ? k + 1 : -1, k - px, k + px];
        if (!full(k)) { if (near.some(full)) { D.set([4, 6, 9, 170], k * 4); } continue; }
        const m = out[k * 5 + 3], z = depth(k); let v = 1;
        if (near.some(e => full(e) && z - depth(e) > edge)) v = .56;
        else if (!full(k - px)) v = 1.2;
        for (let r = 0; r < 3; r++) D[k * 4 + r] = 255 * Math.min(1, (out[k * 5 + r] / m / 255 * v) ** .84 * 1.06);
        D[k * 4 + 3] = 255;
    }
    x.putImageData(image, 0, 0);
    return c;
};

/* ---------- little models ---------- */

const blank = (w, h, d) => new Grid(w, h, d);
const wheel = (g, x0, x1, y, z, r, rim, hub) => {
    g.fill(x0, y - r, z - r, x1, y + r, z + r, rim, (x, b, c) => { const e = Math.hypot(b + .5 - y, c + .5 - z); return e <= r && e > r - 1.7; });
    g.line(x0, y, z - r + 1, x1, y, z + r - 1, rim).line(x0, y - r + 1, z, x1, y + r - 1, z, rim);
    return g.fill(x0, y - 1.5, z - 1.5, x1, y + 1.5, z + 1.5, hub);
};
const handle = (g, x0, y0, x1, y1, z, r = 1.2) => g.line(x0, y0, z, x1, y1, z, mottle('wood1', 'wood1', 'plank'), r);
const page = (g, x0, y0, x1, y1, z) => g.box(x0, y0, z, x1, y1, z, mottle('plaster', 'bone', 'bone'));

// Each entry: the model, and how to look at it if not the usual way.
const THINGS = {
    food: () => {
        const g = blank(20, 20, 14);
        g.ball(7, 6, 7, 5.6, 5.6, 5.6, 'berry').ball(14, 8, 6, 4.8, 4.8, 4.8, 'berry').ball(5, 8.5, 10, 1.4, 1.4, 1.4, 'skin1').ball(12.5, 10.5, 9.6, 1.2, 1.2, 1.2, 'skin1');
        g.line(7, 11, 7, 10, 17, 7, 'wood2').line(14, 12, 6, 11, 17, 7, 'wood2').ball(15, 17, 7, 4, 1.8, 3, 'leaf3').ball(7, 17.5, 7, 3, 1.4, 2.4, 'leaf2');
        return [g, { yaw: 14, pitch: 14 }];
    },
    wood: () => {
        const g = blank(22, 17, 20), end = (cx, cy) => (x, y, z) => z < 17 ? mottle('bark1', 'wood2', 'bark1', 'wood3')(x, y, z) : Math.hypot(x + .5 - cx, y + .5 - cy) > 3.7 ? 'bark1' : Math.hypot(x + .5 - cx, y + .5 - cy) > 2.2 ? 'plank' : Math.hypot(x + .5 - cx, y + .5 - cy) > 1 ? 'wood1' : 'plank';
        for (const [x, y] of [[5, 5], [16, 5], [10.5, 12]]) g.rod('z', 1, 18, x, y, 4.9, end(x, y));
        return [g, { yaw: -26, pitch: 24 }];
    },
    metal: () => {
        const g = blank(24, 15, 22), bar = (ox, oy, oz) => { for (let y = 0; y < 6; y++) { const s = y > 3 ? 1 : 0; g.box(ox + s, oy + y, oz + s, ox + 9 - s, oy + y, oz + 18 - s, y === 5 ? 'white' : y > 2 ? 'steel' : 'iron'); } };
        bar(1, 0, 1); bar(13, 0, 1); bar(7, 7, 2);
        return [g, { yaw: -32, pitch: 28 }];
    },
    insight: () => {
        // Six-sided stones: the side towards the light is almost white, the far side is deep.
        const g = blank(26, 30, 18), shard = (cx, cz, r, h, lean) => { for (let y = 0; y <= h; y++) { const m = cx + lean * y, s = Math.min(r, (h - y) * .62 + .4); g.fill(m - s, y, cz - s, m + s, y, cz + s, x => x + .5 < m - s * .38 ? 'white' : x + .5 < m + s * .3 ? 'crystal1' : 'crystal2', (x, b, z) => Math.abs(x + .5 - m) * .8 + Math.abs(z + .5 - cz) * .6 <= s * .92); } };
        shard(13, 8, 5.6, 29, 0); shard(8, 11, 3.8, 15, -.2); shard(18, 11, 4, 19, .22);
        return [g, { yaw: 0, pitch: 10 }];
    },

    axes: () => { const g = blank(24, 28, 7); handle(g, 4, 1, 13, 25, 3, 1.6); g.fill(9, 11, 1, 23, 27, 5, (x, y, z) => x > 20 ? 'white' : mottle('iron', 'steel')(x, y, z), (x, y, z) => { const u = x - 12, v = y - 21; return u > -1 && Math.abs(v) <= 2.8 + u * .5 && u * u + v * v < 126 && Math.abs(z - 3) <= Math.max(0, 2 - u * .2); }); return [g, { yaw: 18, pitch: 12 }]; },
    picks: () => { const g = blank(30, 28, 7); handle(g, 6, 1, 17, 25, 3, 1.6); g.fill(0, 8, 1, 29, 27, 5, (x, y, z) => x < 5 || x > 25 ? 'white' : mottle('iron', 'steel')(x, y, z), (x, y, z) => { const u = x - 16, top = 25 - u * u * .034 - u * .25; return Math.abs(y - top) <= 3 - Math.abs(u) * .13 && Math.abs(z - 3) <= 1.9 - Math.abs(u) * .08; }); return [g, { yaw: 16, pitch: 12 }]; },
    ploughs: () => {
        const g = blank(32, 20, 12); handle(g, 2, 7, 25, 9, 5, 1.5); handle(g, 2, 8, 0, 17, 2, 1); handle(g, 2, 8, 0, 17, 9, 1);
        g.fill(5, 0, 2, 18, 9, 9, (x, y, z) => y < 2 ? 'white' : mottle('steel', 'iron')(x, y, z), (x, y, z) => Math.abs(z - 5.5) <= (18 - x) * .28 && y <= 9 - (x - 5) * .62 && y >= (5 - x) * .3); wheel(g, 4 + 20, 6 + 20, 4, 5.5, 3.4, 'wood2', 'iron');
        return [g, { yaw: -34, pitch: 24 }];
    },
    carts: () => {
        const g = blank(17, 22, 34); g.box(3, 7, 4, 13, 8, 24, 'wood1').box(3, 9, 4, 3, 14, 24, mottle('plank', 'wood1')).box(13, 9, 4, 13, 14, 24, mottle('plank', 'wood1')).box(3, 9, 4, 13, 14, 4, 'wood1').box(3, 9, 24, 13, 13, 24, 'wood1');
        g.fill(4, 10, 5, 12, 18, 23, mottle('wheat1', 'wheat2', 'wheat1'), (x, y, z) => ((x - 8) / 5) ** 2 + ((z - 14) / 10) ** 2 + ((y - 9) / 8) ** 2 <= 1);
        wheel(g, 0, 1, 6, 13, 6, 'wood3', 'iron'); wheel(g, 15, 16, 6, 13, 6, 'wood3', 'iron'); g.box(4, 8, 24, 4, 8, 33, 'wood2').box(12, 8, 24, 12, 8, 33, 'wood2');
        return [g, { yaw: 58, pitch: 22 }];
    },
    sawmills: () => {
        const g = blank(28, 26, 12); g.fill(3, 1, 5, 25, 25, 6, (x, y, z) => Math.hypot(x - 14, y - 13) < 3 ? 'dark' : Math.hypot(x - 14, y - 13) > 9 ? 'white' : 'steel', (x, y) => { const r = Math.hypot(x - 14, y - 13), a = Math.atan2(y - 13, x - 14); return r <= 9.6 + 2 * (((a / (2 * Math.PI) * 14) % 1 + 1) % 1); });
        g.box(0, 5, 8, 27, 9, 11, mottle('plank', 'wood1', 'plank')).box(0, 5, 0, 27, 9, 3, mottle('plank', 'wood1', 'plank')); return [g, { yaw: 24, pitch: 26 }];
    },
    drills: () => {
        const g = blank(15, 32, 15); g.fill(0, 0, 0, 14, 17, 14, (x, y, z) => Math.sin(Math.atan2(z - 7, x - 7) + y * .95) > .1 ? 'steel' : 'dark', (x, y, z) => Math.hypot(x - 7, z - 7) <= y * .4 + .6);
        g.rod('y', 18, 20, 7.5, 7.5, 7.4, 'gun').rod('y', 21, 26, 7.5, 7.5, 5, mottle('ember', 'copper', 'copper')).rod('y', 27, 28, 7.5, 7.5, 6, 'brass').rod('y', 29, 31, 7.5, 7.5, 2.4, 'gun'); return [g, { yaw: 30, pitch: 14 }];
    },
    engines: () => {
        const g = blank(18, 24, 30); wheel(g, 0, 3, 8, 8, 8, 'rubber', 'wheat1'); wheel(g, 14, 17, 8, 8, 8, 'rubber', 'wheat1'); wheel(g, 1, 3, 4.5, 24, 4.4, 'rubber', 'wheat1'); wheel(g, 14, 16, 4.5, 24, 4.4, 'rubber', 'wheat1');
        g.box(5, 7, 10, 12, 14, 28, 'copper').box(5, 15, 11, 12, 15, 27, 'ember').box(4, 6, 3, 13, 11, 11, 'gun').box(5, 12, 3, 12, 13, 8, 'leather').box(5, 14, 3, 12, 18, 4, 'leather').box(8, 16, 22, 9, 22, 23, 'dark').box(6, 8, 29, 11, 13, 29, 'lamp'); return [g, { yaw: 48, pitch: 22 }];
    },
    script: () => {
        const g = blank(24, 28, 9); page(g, 4, 4, 19, 23, 5); g.rod('x', 2, 21, 25, 4.5, 2.9, mottle('bone', 'plaster')).rod('x', 2, 21, 3, 4.5, 2.9, mottle('bone', 'plaster'));
        for (const y of [3, 25]) g.rod('x', 0, 1, y, 4.5, 1.8, 'copper').rod('x', 22, 23, y, 4.5, 1.8, 'copper');
        [[6, 16], [6, 13], [6, 17], [6, 11], [6, 15]].forEach(([a, b], i) => g.box(a, 20 - i * 3, 6, b, 20 - i * 3, 6, 'coal')); return [g, { yaw: 20, pitch: 10 }];
    },
    masonry: () => {
        const g = blank(30, 22, 11), brick = (x, y, z) => { const row = Math.floor(y / 5), u = (x + (row % 2) * 5) % 10; return y % 5 === 4 || u === 9 ? 'stone3' : mottle('stone1', 'stone1', 'ash', 'stone2')(Math.floor((x + (row % 2) * 5) / 10) * 9, row, 0); };
        g.fill(0, 0, 0, 29, 21, 9, brick, (x, y) => y < 10 || x < 20 - (Math.floor(y / 5) - 2) * 5); return [g, { yaw: -26, pitch: 26 }];
    },
    maps: () => {
        const g = blank(33, 24, 7); g.fill(0, 1, 0, 32, 23, 6, (x, y, z) => { const p = Math.abs(((x % 16) + 16) % 16 - 8); if (y < 3 || y > 21) return 'plaster'; if (Math.abs(y - 12 - Math.sin(x * .32) * 5) < 1.2) return 'crystal2'; if ((x - 6) ** 2 + (y - 7) ** 2 < 6 || (x - 14) ** 2 + (y - 18) ** 2 < 5) return 'leaf3'; return p < 1 ? 'plaster' : 'bone'; }, (x, y, z) => z === Math.round(Math.abs(((x % 16) + 16) % 16 - 8) * .6));
        g.fill(24, 15, 1, 29, 20, 6, 'ember', (x, y, z) => g.get(x, y, z - 1) && Math.abs(Math.abs(x - 26.5) - Math.abs(y - 17.5)) < .9); return [g, { yaw: 14, pitch: 14 }];
    },
    medicine: () => {
        const g = blank(18, 28, 18); g.rod('y', 0, 17, 9, 9, 8, (x, y) => y > 12 ? 'glass' : 'crystal2').rod('y', 18, 19, 9, 9, 6, 'glass').rod('y', 20, 23, 9, 9, 3.4, 'glass').rod('y', 24, 27, 9, 9, 3.9, 'plank');
        g.fill(3, 3, 12, 14, 13, 17, (x, y) => (Math.abs(x - 8.5) < 1.6 && y > 4 && y < 12) || (Math.abs(y - 8) < 1.6 && x > 4 && x < 13) ? 'berry' : 'white', (x, y, z) => Math.hypot(x + .5 - 9, z + .5 - 9) <= 8.6 && Math.hypot(x + .5 - 9, z + .5 - 9) > 7.4); return [g, { yaw: 6, pitch: 16 }];
    },
    printing: () => {
        const g = blank(26, 28, 22); g.box(0, 0, 2, 25, 3, 19, 'wood2').box(1, 4, 8, 4, 24, 12, 'wood1').box(21, 4, 8, 24, 24, 12, 'wood1').box(0, 23, 7, 25, 27, 13, 'wood2').rod('y', 13, 22, 13, 10.5, 2.4, 'steel').box(6, 11, 4, 19, 13, 17, 'iron');
        g.box(5, 4, 2, 20, 5, 21, 'dark').box(6, 6, 3, 19, 6, 21, 'white'); for (const z of [19, 17]) g.box(8, 7, z, 17, 7, z, 'coal'); g.line(13, 18, 11, 24, 18, 21, 'brass', 1); return [g, { yaw: 28, pitch: 28 }];
    },
    frontier: () => {
        const g = blank(32, 26, 9); for (let k = 0; k < 5; k++) { const x = 3 + k * 6.4, h = 19 + (k % 2) * 3; g.rod('y', 0, h, x, 3.5, 2.8, mottle('wood1', 'wood2', 'wood1')); for (let y = 0; y < 5; y++) g.rod('y', h + y, h + y, x, 3.5, 2.6 - y * .55, y > 2 ? 'steel' : 'plank'); }
        g.box(0, 6, 6, 31, 7, 7, 'wood3').box(0, 14, 6, 31, 15, 7, 'wood3'); return [g, { yaw: -24, pitch: 16 }];
    },
    drafts: () => {
        const g = blank(26, 26, 22); g.rod('y', 0, 14, 11, 11, 10.4, (x, y, z) => y < 2 || y > 12 ? 'brass' : Math.abs(((Math.atan2(z - 11, x - 11) * 8 / Math.PI) % 2 + 2) % 2 - 1) < Math.abs(y - 7) / 6 ? 'bone' : 'berry').rod('y', 15, 15, 11, 11, 9.6, 'white');
        g.line(3, 17, 10, 23, 24, 6, 'plank', 1).line(6, 17, 15, 25, 21, 16, 'plank', 1).ball(4, 17.5, 10, 1.9, 1.9, 1.9, 'wood1').ball(7, 17.5, 15, 1.9, 1.9, 1.9, 'wood1'); return [g, { yaw: 14, pitch: 30 }];
    },
    network: () => {
        const g = blank(28, 28, 28), dots = [[14, 14, 14, 3.6], [4, 20, 16, 2.6], [23, 22, 12, 2.6], [22, 7, 20, 2.6], [7, 5, 10, 2.6], [13, 25, 5, 2], [25, 13, 4, 2]];
        for (const [x, y, z] of dots.slice(1)) g.line(14, 14, 14, x, y, z, 'steel'); g.line(4, 20, 16, 13, 25, 5, 'dark').line(23, 22, 12, 25, 13, 4, 'dark').line(22, 7, 20, 7, 5, 10, 'dark');
        dots.forEach(([x, y, z, r], i) => g.ball(x + .5, y + .5, z + .5, r, r, r, i ? 'screen' : 'white')); return [g, { yaw: 20, pitch: 16 }];
    },
    drill: () => {
        const g = blank(26, 30, 8); handle(g, 2, 1, 22, 26, 1, 1); g.fill(19, 23, 0, 25, 29, 2, 'white', (x, y) => Math.abs((x - y) + 4) <= 2 && x + y > 44);
        g.fill(2, 4, 3, 21, 24, 7, (x, y, z) => { const r = Math.hypot(x - 11.5, y - 14); return r < 2.6 ? 'brass' : r > 8 ? 'steel' : 'teamDark'; }, (x, y, z) => { const r = Math.hypot(x - 11.5, y - 14); return r <= 9.6 && z <= 6 - r * .28 + (r < 2.6 ? 1 : 0); }); g.fill(4, 6, 3, 19, 22, 7, 'team', (x, y, z) => g.get(x, y, z) === C.teamDark && (Math.abs(x - 11.5) < 2 || Math.abs(y - 14) < 2)); return [g, { yaw: 18, pitch: 12 }];
    },
    bodkins: () => {
        const g = blank(28, 28, 24); g.rod('z', 0, 3, 14, 14, 13, (x, y) => { const r = Math.hypot(x + .5 - 14, y + .5 - 14); return r < 2.6 ? 'berry' : r < 5.6 ? 'white' : r < 8.4 ? 'berry' : r < 11.2 ? 'white' : 'wood1'; });
        g.line(14, 14, 4, 18, 17, 23, 'plank', .9).fill(14, 13, 18, 23, 22, 23, 'ink', (x, y, z) => { const t = (z - 4) / 19, cx = 14 + 4 * t, cy = 14 + 3 * t; return z > 18 && (Math.abs(x - cx) < .8 && Math.abs(y - cy) < 3.4 || Math.abs(y - cy) < .8 && Math.abs(x - cx) < 3.4); }); return [g, { yaw: 34, pitch: 14 }];
    },
    marching: () => {
        const g = blank(24, 25, 24), boot = (ox, oz) => g.box(ox, 0, oz, ox + 8, 1, oz + 16, 'coal').box(ox, 2, oz, ox + 8, 6, oz + 8, 'leather').ball(ox + 4.5, 3.5, oz + 11, 4.5, 4, 5.6, 'leather').box(ox, 7, oz, ox + 8, 20, oz + 8, mottle('leather', 'leather', 'horse1')).box(ox, 21, oz, ox + 8, 23, oz + 8, 'fur').box(ox + 1, 24, oz + 1, ox + 7, 24, oz + 7, 'coal');
        boot(1, 1); boot(14, 6); return [g, { yaw: 48, pitch: 20 }];
    },
    rifling: () => {
        const g = blank(30, 28, 9), round = (x, h) => { g.rod('y', 1, h, x, 4.5, 3.8, 'brass').rod('y', 0, 0, x, 4.5, 4.2, 'copper').rod('y', h + 1, h + 1, x, 4.5, 3.4, 'dark'); for (let y = 0; y < 8; y++) g.rod('y', h + 2 + y, h + 2 + y, x, 4.5, 3.2 * Math.sqrt(1 - (y / 8) ** 2), 'copper'); };
        round(5, 14); round(15, 17); round(25, 14); return [g, { yaw: 16, pitch: 12 }];
    },
    saddles: () => {
        const g = blank(26, 28, 6); g.fill(0, 0, 1, 25, 27, 4, (x, y, z) => mottle('steel', 'iron', 'steel')(x, y, z), (x, y) => { const e = Math.hypot((x - 12.5) / 12.5, (y - 15) / 12.5), i = Math.hypot((x - 12.5) / 7.2, (y - 15.5) / 7.6); return y > 14 ? e <= 1 && i > 1 : Math.abs(Math.abs(x - 12.5) - (9.8 - (14 - y) * .16)) <= 2.8; });
        for (const [x, y] of [[4, 21], [21, 21], [2, 14], [23, 14], [3, 7], [22, 7]]) g.box(x - 1, y - 1, 4, x + 1, y + 1, 4, 'coal'); g.box(0, 0, 1, 6, 2, 5, 'iron').box(19, 0, 1, 25, 2, 5, 'iron'); return [g, { yaw: 22, pitch: 12 }];
    },
    fuel: () => {
        const g = blank(22, 28, 10); g.box(0, 0, 0, 21, 21, 9, (x, y, z) => x < 2 || x > 19 || y < 2 || y > 19 ? 'copper' : 'ember'); g.fill(2, 2, 9, 19, 19, 9, 'copper', (x, y) => Math.abs(Math.abs(x - 10.5) - Math.abs(y - 10.5)) < 1.3);
        g.box(3, 22, 3, 5, 25, 6, 'copper').box(12, 22, 3, 14, 25, 6, 'copper').box(3, 25, 3, 14, 26, 6, 'copper').rod('y', 22, 25, 18, 5, 2.6, 'gun').rod('y', 26, 27, 18, 5, 3.2, 'dark'); return [g, { yaw: 28, pitch: 18 }];
    },
    casting: () => {
        const g = blank(14, 22, 34); g.rod('z', 6, 33, 7, 14, 4.2, 'gun').rod('z', 2, 14, 7, 14, 5.4, 'gun').rod('z', 30, 33, 7, 14, 5.2, 'dark').rod('z', 31, 33, 7, 14, 2.6, 'empty').rod('z', 13, 15, 7, 14, 5.8, 'brass').rod('z', 23, 24, 7, 14, 4.8, 'brass').ball(7, 14, 1.6, 2.2, 2.2, 2.2, 'brass');
        g.box(1, 5, 3, 2, 9, 18, 'wood2').box(11, 5, 3, 12, 9, 18, 'wood2'); wheel(g, 0, 1, 6, 12, 6, 'wood1', 'brass'); wheel(g, 12, 13, 6, 12, 6, 'wood1', 'brass'); return [g, { yaw: 60, pitch: 20 }];
    },
    plating: () => {
        const g = blank(28, 28, 12), sheet = (ox, oy, oz, c) => { g.box(ox, oy, oz, ox + 17, oy + 17, oz + 2, c).box(ox + 1, oy + 17, oz, ox + 16, oy + 17, oz + 2, 'white'); for (const [x, y] of [[2, 2], [15, 2], [2, 15], [15, 15], [8, 2], [8, 15]]) g.box(ox + x, oy + y, oz + 3, ox + x + 1, oy + y + 1, oz + 3, 'white'); };
        sheet(10, 10, 0, 'gun'); sheet(5, 5, 4, 'iron'); sheet(0, 0, 8, 'steel'); return [g, { yaw: 24, pitch: 18 }];
    },
    engineering: () => {
        const g = blank(32, 32, 10); g.fill(0, 0, 3, 31, 31, 6, (x, y) => Math.hypot(x - 15.5, y - 15.5) > 13 ? 'ember' : 'steel', (x, y, z) => { const a = Math.atan2(y - 15.5, x - 15.5) + .5, r = Math.hypot(x - 15.5, y - 15.5), b = ((a / (2 * Math.PI) * 3) % 1 + 1) % 1; return r > 2 && r < 16 && Math.abs(b - .5) * r * 2.1 < 3.2 + r * .08 && Math.abs(z - 4.5 + (b - .5) * 8) < 1.3; }); g.ball(16, 16, 5, 3.6, 3.6, 5, 'white'); return [g, { yaw: 20, pitch: 14 }];
    },

    masons: () => {
        const g = blank(28, 24, 24), brick = (x, y, z, c) => g.box(x, y, z, x + 12, y + 5, z + 7, mottle(c, c, 'brick2')); brick(0, 0, 0, 'brick1'); brick(14, 0, 1, 'brick1'); brick(7, 6, 0, 'brick1');
        g.fill(3, 13, 1, 20, 14, 18, (x, y, z) => y > 13 ? 'white' : 'steel', (x, y, z) => Math.abs(z - 9) <= (x - 2) * .5 && x < 19).line(19, 14, 9, 23, 18, 9, 'steel', .8).line(22, 18, 9, 27, 18, 9, 'wood1', 1.7); return [g, { yaw: 26, pitch: 32 }];
    },
    riders: () => {
        const g = blank(12, 30, 26); g.box(1, 0, 3, 10, 2, 20, 'wood3').box(2, 3, 4, 9, 4, 19, 'wood2');
        g.fill(2, 5, 0, 9, 29, 25, (x, y, z) => z < 7 + (y - 5) * .12 && y > 7 ? 'hair1' : z > 21 ? 'skin2' : mottle('horse1', 'horse1', 'hair2')(x, y, z), (x, y, z) => { const back = 4 + (y - 5) * .14, front = y < 15 ? 17 - (y - 5) * .2 : y < 24 ? 24 : 15 + (29 - y), s = Math.abs(x - 5.5); return z >= back && z <= front && (y >= 15 && z > 16 ? s < 2.8 && y < 24 - (z - 16) * .45 && y > 13 + (z - 16) * .1 : s < 3.6) && y < 27; });
        g.box(3, 26, 9, 4, 29, 11, 'horse2').box(7, 26, 9, 8, 29, 11, 'horse2').box(2, 21, 16, 2, 22, 17, 'coal').box(9, 21, 16, 9, 22, 17, 'coal').box(3, 16, 25, 3, 16, 25, 'coal').box(1, 17, 13, 10, 18, 14, 'team'); return [g, { yaw: 66, pitch: 12 }];
    },
    scholars: () => {
        const g = blank(32, 10, 24), top = x => 3 + Math.round(Math.sin(Math.min(1, Math.abs(x - 15.5) / 15) * Math.PI) * 4); g.box(0, 0, 0, 31, 1, 23, 'teamDark');
        g.fill(1, 1, 1, 30, 9, 22, (x, y, z) => y < top(x) ? 'bone' : Math.abs(x - 15.5) < 1 ? 'ash' : z > 3 && z < 21 && z % 3 === 0 && Math.abs(x - 15.5) > 3 && Math.abs(x - 15.5) < (z % 2 ? 13 : 10) ? 'coal' : 'white', (x, y) => y <= top(x)); g.box(20, 5, 21, 22, 6, 23, 'team').box(20, 1, 23, 22, 6, 23, 'team'); return [g, { yaw: 16, pitch: 44 }];
    },
    smiths: () => {
        const g = blank(14, 26, 34); g.box(2, 0, 8, 11, 3, 25, 'gun').box(4, 4, 11, 9, 8, 22, 'dark').box(2, 9, 6, 11, 14, 26, 'iron').box(2, 14, 6, 11, 14, 26, 'white');
        for (let k = 0; k < 8; k++) g.fill(2 + k * .55, 11 + k * .3, 26 + k, 11 - k * .55, 14, 26 + k, k > 5 ? 'white' : 'steel'); g.box(4, 15, 12, 9, 16, 20, 'ember').box(5, 17, 13, 8, 17, 19, 'fire').line(7, 22, 3, 7, 22, 20, 'wood1', 1.2).box(4, 19, 17, 9, 25, 22, 'steel'); return [g, { yaw: 62, pitch: 20 }];
    }
};

/* ---------- plain signs ---------- */

// Drawn on a 24 by 24 sheet, then read back pixel by pixel.
const line = (x, ...pts) => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); };
const solidShape = (x, ...pts) => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.fill(); };
const ring = (x, cx, cy, r, a = 0, b = Math.PI * 2) => { x.beginPath(); x.arc(cx, cy, r, a, b); x.stroke(); };
const disc = (x, cx, cy, r) => { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };
const SIGNAL = '#C8FF3E', FAINT = '#7D8893';
const SIGNS = {
    charge: x => { line(x, [7.6, 16.4], [18, 6]); solidShape(x, [21.6, 2.4], [20.8, 8], [16, 3.2]); line(x, [6.4, 11.8], [12.2, 17.6]); line(x, [3.4, 20.6], [6.4, 17.6]); x.strokeStyle = SIGNAL; line(x, [3, 9], [9, 3]); line(x, [15, 21], [21, 15]); },
    move: x => { line(x, [12, 3], [12, 15]); solidShape(x, [12, 20], [7, 13.5], [17, 13.5]); },
    patrol: x => { ring(x, 12, 12, 7.5, Math.PI * 1.08, Math.PI * 1.82); ring(x, 12, 12, 7.5, Math.PI * .08, Math.PI * .82); solidShape(x, [21.5, 11.5], [15.8, 10], [20.6, 5.8]); solidShape(x, [2.5, 12.5], [8.2, 14], [3.4, 18.2]); },
    hold: x => { x.beginPath(); x.moveTo(12, 3); x.lineTo(19.5, 5.6); x.lineTo(19.5, 12); x.quadraticCurveTo(19, 17.6, 12, 21); x.quadraticCurveTo(5, 17.6, 4.5, 12); x.lineTo(4.5, 5.6); x.closePath(); x.stroke(); x.fillStyle = SIGNAL; x.fillRect(10.9, 7, 2.2, 9.5); x.fillRect(8, 10, 8, 2.2); },
    stop: x => { x.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; x.lineTo(12 + 8.6 * Math.cos(a), 12 + 8.6 * Math.sin(a)); } x.closePath(); x.stroke(); x.fillRect(8.6, 8.6, 6.8, 6.8); },
    eyes: x => { x.beginPath(); x.moveTo(2.5, 12); x.quadraticCurveTo(12, 1.8, 21.5, 12); x.quadraticCurveTo(12, 22.2, 2.5, 12); x.closePath(); x.stroke(); x.fillStyle = SIGNAL; disc(x, 12, 12, 3.7); },
    rise: x => { line(x, [12, 20], [12, 8]); solidShape(x, [12, 2.6], [7, 9.4], [17, 9.4]); x.strokeStyle = FAINT; line(x, [4, 20.5], [8, 20.5]); line(x, [16, 20.5], [20, 20.5]); },
    cheer: x => { solidShape(x, [3.5, 9.6], [7.4, 9.6], [13.8, 4.6], [13.8, 19.4], [7.4, 14.4], [3.5, 14.4]); x.strokeStyle = SIGNAL; ring(x, 13, 12, 4.4, -.85, .85); ring(x, 13, 12, 8, -.8, .8); },
    build: x => { x.save(); x.translate(12, 12); x.rotate(.72); x.fillRect(-1.3, -4, 2.6, 14); x.fillStyle = SIGNAL; x.fillRect(-6.2, -9.4, 11, 5.4); x.restore(); },
    rally: x => { line(x, [6, 3], [6, 21]); x.fillStyle = SIGNAL; solidShape(x, [7, 3.6], [19.5, 7.8], [7, 12]); x.strokeStyle = FAINT; line(x, [3, 21], [10, 21]); },
    sell: x => { line(x, [4, 6.5], [20, 6.5]); line(x, [9, 6], [9.6, 3.4], [14.4, 3.4], [15, 6]); line(x, [6, 9], [7.2, 20.6], [16.8, 20.6], [18, 9]); line(x, [10, 10.5], [10.4, 17]); line(x, [14, 10.5], [13.6, 17]); },
    cancel: x => { line(x, [6, 6], [18, 18]); line(x, [18, 6], [6, 18]); },
    back: x => { line(x, [19, 12], [7, 12]); line(x, [11.5, 6.5], [6, 12], [11.5, 17.5]); },
    swap: x => { line(x, [4, 8.5], [16, 8.5]); solidShape(x, [21, 8.5], [14.8, 4.4], [14.8, 12.6]); x.strokeStyle = x.fillStyle = SIGNAL; line(x, [20, 16.5], [8, 16.5]); solidShape(x, [3, 16.5], [9.2, 12.4], [9.2, 20.6]); },
    age: x => { line(x, [5, 12], [12, 5], [19, 12]); x.strokeStyle = SIGNAL; line(x, [5, 19], [12, 12], [19, 19]); },
    done: x => { x.strokeStyle = SIGNAL; line(x, [4.5, 12.5], [9.8, 17.8], [19.5, 7]); },
    menu: x => { line(x, [4, 7], [20, 7]); line(x, [4, 12], [20, 12]); line(x, [4, 17], [20, 17]); },
    loud: x => { solidShape(x, [3, 9], [7, 9], [12, 4.6], [12, 19.4], [7, 15], [3, 15]); ring(x, 11.6, 12, 4.6, -.85, .85); ring(x, 11.6, 12, 8.4, -.8, .8); },
    quiet: x => { x.globalAlpha = .75; solidShape(x, [3, 9], [7, 9], [12, 4.6], [12, 19.4], [7, 15], [3, 15]); line(x, [15.5, 9], [21, 15]); line(x, [21, 9], [15.5, 15]); },
    idle: x => { x.fillStyle = x.strokeStyle; line(x, [4, 6], [10, 6], [4, 13], [10, 13]); x.strokeStyle = SIGNAL; line(x, [13, 11], [19.5, 11], [13, 19], [19.5, 19]); },
    army: x => { line(x, [4, 20], [18.6, 5.4]); line(x, [20, 20], [5.4, 5.4]); solidShape(x, [21, 3], [20.4, 7.4], [16.6, 3.6]); solidShape(x, [3, 3], [3.6, 7.4], [7.4, 3.6]); x.strokeStyle = SIGNAL; line(x, [4, 15.2], [8.8, 20]); line(x, [20, 15.2], [15.2, 20]); },
    home: x => { line(x, [3.5, 12], [12, 4], [20.5, 12]); line(x, [6, 11], [6, 20], [18, 20], [18, 11]); x.fillStyle = SIGNAL; x.fillRect(10.2, 13.4, 3.6, 6.6); },
    people: x => { disc(x, 12, 7.4, 3.9); x.beginPath(); x.moveTo(4.6, 20.4); x.quadraticCurveTo(4.8, 12.8, 12, 12.8); x.quadraticCurveTo(19.2, 12.8, 19.4, 20.4); x.closePath(); x.fill(); },
    clock: x => { ring(x, 12, 12, 8.6); line(x, [12, 7], [12, 12.4], [15.8, 14.6]); },
    alert: x => { solidShape(x, [12, 2.8], [22, 20.4], [2, 20.4]); x.fillStyle = '#07090C'; x.fillRect(10.8, 9, 2.4, 5.6); x.fillRect(10.8, 16, 2.4, 2.4); },
    hit: x => { line(x, [5, 19], [18, 6]); solidShape(x, [21, 3], [20.2, 8], [16, 3.8]); line(x, [4.4, 13.8], [10.2, 19.6]); line(x, [3.4, 20.6], [6, 18]); },
    armor: x => { x.beginPath(); x.moveTo(12, 2.8); x.lineTo(20, 5.6); x.lineTo(20, 12); x.quadraticCurveTo(19.4, 18, 12, 21.4); x.quadraticCurveTo(4.6, 18, 4, 12); x.lineTo(4, 5.6); x.closePath(); x.fill(); },
    range: x => { ring(x, 12, 12, 7); disc(x, 12, 12, 2.2); line(x, [12, 1.8], [12, 6.6]); line(x, [12, 17.4], [12, 22.2]); line(x, [1.8, 12], [6.6, 12]); line(x, [17.4, 12], [22.2, 12]); },
    pace: x => { line(x, [4, 6], [10, 12], [4, 18]); line(x, [12.5, 6], [18.5, 12], [12.5, 18]); },
    health: x => { x.fillRect(9, 3, 6, 18); x.fillRect(3, 9, 18, 6); },
    sight: x => { x.beginPath(); x.moveTo(2.5, 12); x.quadraticCurveTo(12, 1.8, 21.5, 12); x.quadraticCurveTo(12, 22.2, 2.5, 12); x.closePath(); x.stroke(); disc(x, 12, 12, 3.7); },
    land: x => { line(x, [5, 3], [5, 21]); solidShape(x, [6, 3.6], [19.5, 8], [6, 12.4]); },
    follow: x => { disc(x, 12, 6, 3); disc(x, 5.6, 16.6, 2.6); disc(x, 18.4, 16.6, 2.6); x.strokeStyle = SIGNAL; line(x, [8, 13], [12, 10.6], [16, 13]); line(x, [12, 11], [12, 20]); },
    pause: x => { x.fillRect(6, 5, 4, 14); x.fillRect(14, 5, 4, 14); },
    shuffle: x => { line(x, [3, 7], [7.4, 7], [15, 17], [17, 17]); line(x, [3, 17], [7.4, 17], [15, 7], [17, 7]); solidShape(x, [21.6, 7], [16.6, 3.6], [16.6, 10.4]); solidShape(x, [21.6, 17], [16.6, 13.6], [16.6, 20.4]); }
};
const sign = (name, px) => {
    const S = 4, big = document.createElement('canvas'), b = big.getContext('2d', { willReadFrequently: true }); big.width = big.height = px * S;
    b.scale(px * S / 24, px * S / 24); b.lineWidth = Math.max(1.9, 24 / px * 1.25); b.lineCap = 'butt'; b.lineJoin = 'miter'; b.fillStyle = b.strokeStyle = '#F2F5F7';
    SIGNS[name](b);
    const from = b.getImageData(0, 0, px * S, px * S).data, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = px;
    const image = x.createImageData(px, px), D = image.data;
    for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {
        let r = 0, g = 0, u = 0, a = 0;
        for (let m = 0; m < S; m++) for (let k = 0; k < S; k++) { const e = ((j * S + m) * px * S + i * S + k) * 4, w = from[e + 3]; r += from[e] * w; g += from[e + 1] * w; u += from[e + 2] * w; a += w; }
        if (!a) continue;
        // Three strengths and no more, so the edges are pixels and not a blur.
        const full = a / (S * S * 255), k = (j * px + i) * 4;
        D[k] = r / a; D[k + 1] = g / a; D[k + 2] = u / a; D[k + 3] = full > .62 ? 255 : full > .34 ? 150 : full > .16 ? 56 : 0;
    }
    x.putImageData(image, 0, 0);
    return c;
};

/* ---------- finding, drawing and keeping ---------- */

const kept = new Map();
// Units are 'foot-2' (line and age), buildings 'tower-3', things on the land 'tree' and so on; the rest go by their own name.
const draw = (name, px, side) => {
    if (SIGNS[name]) return sign(name, px);
    if (THINGS[name]) { const [g, look] = THINGS[name](); return photo(g, px, { ...look, side }); }
    const [what, age = 0] = name.split('-');
    if (UNITS[what]) {
        const big = { fast: { yaw: 52, pitch: 18 }, siege: { yaw: 48, pitch: 22 }, air: { yaw: 40, pitch: 30 } }[what] || { yaw: 28, pitch: 12, from: .34 };
        return photo(join(unitModel(what, +age)), px, { ...big, side });
    }
    if (BUILDINGS[what]) return photo(join(buildingModel(what, +age, 1)), px, { yaw: 38, pitch: 30, side });
    return photo(join(natureModel(what, 1, 1)), px, { yaw: 34, pitch: 24, side });
};

// One picture pixel is one screen point, or as near as whole device pixels allow.
const dots = size => { const dpr = window.devicePixelRatio || 1; return Math.max(8, Math.round(size * dpr / Math.max(1, Math.round(dpr)))); };
const master = (name, px, side) => {
    const key = `${name}|${px}|${side}`;
    if (!kept.has(key)) kept.set(key, draw(name, px, side));
    return kept.get(key);
};
const put = (canvas, name, px, side) => { const c = master(name, px, side); canvas.width = c.width; canvas.height = c.height; canvas.getContext('2d').drawImage(c, 0, 0); };

// Pictures that take a while are drawn a few at a time between frames, so opening a page never makes the game stutter.
const waiting = new Map();
let busy = false;
const work = () => {
    busy = waiting.size > 0;
    if (busy) requestAnimationFrame(work);
    const from = performance.now();
    for (const [canvas, [name, px, side]] of waiting) { waiting.delete(canvas); put(canvas, name, px, side); if (performance.now() - from > 5) break; }
};
export function paint(canvas, name, size, side = 0) {
    const px = dots(size), want = `${name}|${px}|${side}`;
    if (canvas.dataset.icon === want) return canvas;
    canvas.dataset.icon = want; canvas.style.width = canvas.style.height = `${size}px`;
    waiting.delete(canvas);
    if (kept.has(want) || SIGNS[name]) { put(canvas, name, px, side); return canvas; }
    canvas.width = canvas.height = 1;
    waiting.set(canvas, [name, px, side]);
    if (!busy) { busy = true; requestAnimationFrame(work); }
    return canvas;
}
// A new picture for the page. It says nothing to a screen reader: whatever holds it must.
export function icon(name, size, side = 0) {
    const c = document.createElement('canvas');
    c.className = 'icon'; c.setAttribute('aria-hidden', 'true');
    return paint(c, name, size, side);
}
// Draw a list of pictures ahead of time, while the game is loading.
export async function warmIcons(names, size) {
    for (const name of names) { master(name, dots(size), 0); await new Promise(done => setTimeout(done)); }
}
