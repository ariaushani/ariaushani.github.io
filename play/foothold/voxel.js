// Little cubes. A Grid is a box of them, each holding a colour number (0 is empty); `mesh` turns one into triangles for the graphics card.
import { hash } from './util.js';

// name: [red, green, blue, glow 0-1, team]. Team colours take the owner's colour: 1 is painted cloth or metal, 2 is the dark shade, 3 is light.
export const COLORS = {
    empty: [0, 0, 0],
    ink: [236, 241, 245], bone: [214, 208, 190], white: [250, 252, 255], ash: [150, 160, 170], slate: [92, 104, 116], coal: [38, 44, 52], night: [20, 24, 30],
    stone1: [128, 136, 144], stone2: [104, 112, 121], stone3: [82, 90, 99], moss: [84, 104, 78], brick1: [140, 84, 66], brick2: [116, 68, 55], plaster: [186, 180, 164], concrete1: [134, 140, 146], concrete2: [108, 114, 121],
    wood1: [142, 104, 70], wood2: [116, 83, 56], wood3: [88, 63, 44], plank: [168, 128, 86], thatch1: [178, 150, 92], thatch2: [150, 124, 74], tile1: [96, 74, 78], tile2: [76, 58, 64],
    iron: [118, 126, 136], steel: [158, 168, 178], dark: [58, 66, 76], gun: [72, 80, 88], brass: [198, 158, 82], copper: [176, 108, 72], rubber: [34, 36, 40], glass: [70, 96, 112],
    skin1: [224, 180, 148], skin2: [180, 128, 94], skin3: [116, 78, 58], hair1: [58, 42, 34], hair2: [122, 82, 50], cloth: [124, 118, 108], clothDark: [82, 78, 74], leather: [112, 74, 48], fur: [134, 110, 84], horse1: [120, 80, 54], horse2: [78, 54, 42],
    leaf1: [52, 92, 78], leaf2: [68, 114, 88], leaf3: [92, 138, 96], leaf4: [38, 72, 66], pine1: [38, 78, 74], pine2: [54, 98, 88], bark1: [84, 66, 54], bark2: [66, 52, 44], berry: [214, 62, 88], wheat1: [208, 176, 88], wheat2: [178, 144, 66], soil1: [80, 62, 50], soil2: [64, 50, 42], grass1: [70, 104, 82], sand: [172, 154, 118],
    ore1: [96, 104, 116], ore2: [170, 190, 208, .15], crystal1: [120, 226, 255, .9], crystal2: [70, 160, 220, .6], ember: [255, 142, 62, 1], fire: [255, 206, 110, 1], lamp: [255, 214, 140, .95], screen: [150, 236, 255, .9],
    team: [255, 255, 255, 0, 1], teamDark: [255, 255, 255, 0, 2], teamGlow: [255, 255, 255, 1, 3]
};
export const NAMES = Object.keys(COLORS);
export const C = Object.fromEntries(NAMES.map((n, i) => [n, i]));
// For the shaders: rgb and glow, then the team kind, four numbers a colour, from 0 to 255.
export const PALETTE = Uint8Array.from(NAMES.flatMap(n => { const [r, g, b, glow = 0] = COLORS[n]; return [r, g, b, Math.round(glow * 255)]; }));
export const TEAM = Uint8Array.from(NAMES.map(n => COLORS[n][4] || 0));

export class Grid {
    // x is the model's left to right (its own left is +x), y is up, z is front to back (it faces +z).
    constructor(w, h, d) { this.w = w; this.h = h; this.d = d; this.data = new Uint8Array(w * h * d); }
    has(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.w && y < this.h && z < this.d; }
    get(x, y, z) { return this.has(x, y, z) ? this.data[x + this.w * (z + this.d * y)] : 0; }
    set(x, y, z, c) { x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); if (this.has(x, y, z)) this.data[x + this.w * (z + this.d * y)] = typeof c === 'string' ? C[c] : c; return this; }
    // Fill every cube for which `inside` holds. `paint` is a colour name, or a function (x, y, z) giving one, or null to leave that cube alone.
    fill(x0, y0, z0, x1, y1, z1, paint, inside) {
        const [ax, bx] = [Math.floor(Math.min(x0, x1)), Math.floor(Math.max(x0, x1))], [ay, by] = [Math.floor(Math.min(y0, y1)), Math.floor(Math.max(y0, y1))], [az, bz] = [Math.floor(Math.min(z0, z1)), Math.floor(Math.max(z0, z1))];
        for (let y = ay; y <= by; y++) for (let z = az; z <= bz; z++) for (let x = ax; x <= bx; x++) {
            if (!this.has(x, y, z) || (inside && !inside(x, y, z))) continue;
            const c = typeof paint === 'function' ? paint(x, y, z) : paint;
            if (c !== null && c !== undefined) this.set(x, y, z, c);
        }
        return this;
    }
    box(x0, y0, z0, x1, y1, z1, paint) { return this.fill(x0, y0, z0, x1, y1, z1, paint); }              // corners included
    ball(cx, cy, cz, rx, ry, rz, paint) { return this.fill(cx - rx, cy - ry, cz - rz, cx + rx, cy + ry, cz + rz, paint, (x, y, z) => ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 + ((z + .5 - cz) / rz) ** 2 <= 1); }
    // An upright post, a lying one along x or z: axis is 'y', 'x' or 'z'; a and b are its ends.
    rod(axis, a, b, u, v, r, paint) {
        const f = (p, q) => (p + .5 - u) ** 2 + (q + .5 - v) ** 2 <= r * r;
        if (axis === 'y') return this.fill(u - r, a, v - r, u + r, b, v + r, paint, (x, y, z) => f(x, z));
        if (axis === 'x') return this.fill(a, u - r, v - r, b, u + r, v + r, paint, (x, y, z) => f(y, z));
        return this.fill(u - r, v - r, a, u + r, v + r, b, paint, (x, y, z) => f(x, y));
    }
    // A straight line of cubes, r thick.
    line(x0, y0, z0, x1, y1, z1, paint, r = .5) {
        const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), 1) * 2);
        for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t; if (r <= .5) this.set(x, y, z, typeof paint === 'function' ? paint(x, y, z) : paint); else this.ball(x + .5, y + .5, z + .5, r, r, r, paint); }
        return this;
    }
    mirror() { for (let y = 0; y < this.h; y++) for (let z = 0; z < this.d; z++) for (let x = 0; x < this.w >> 1; x++) { const c = this.get(x, y, z) || this.get(this.w - 1 - x, y, z); if (c) { this.set(x, y, z, c); this.set(this.w - 1 - x, y, z, c); } } return this; }
    // Copy another grid in.
    stamp(g, ox, oy, oz) { for (let y = 0; y < g.h; y++) for (let z = 0; z < g.d; z++) for (let x = 0; x < g.w; x++) { const c = g.get(x, y, z); if (c) this.set(ox + x, oy + y, oz + z, c); } return this; }
}
// Pick among colours by place, so a wall isn't one flat tone: mottle('stone1', 'stone1', 'stone2')
export const mottle = (...names) => (x, y, z) => names[Math.floor(hash(x + 31 * y, z - 17 * y, 5) * names.length)];

// The six sides: which way each looks, and the two directions along it.
const SIDES = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
export const NORMALS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

// Triangles for a grid. Neighbouring cubes with the same colour and the same shade become one rectangle.
// Every corner is 8 bytes: x, y, z (in cubes), side 0-5, colour number, corner shade 0-3 (3 is open, 0 is a deep nook), two spare.
export function mesh(grid) {
    const size = [grid.w, grid.h, grid.d], verts = [], index = [];
    let n = 0;
    const solid = p => grid.get(p[0], p[1], p[2]) > 0;
    SIDES.forEach(([axis, sign], side) => {
        const u = (axis + 1) % 3, v = (axis + 2) % 3, U = size[u], V = size[v], cells = new Int32Array(U * V);
        for (let k = 0; k < size[axis]; k++) {
            cells.fill(0);
            let any = false;
            for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
                const p = [0, 0, 0]; p[axis] = k; p[u] = i; p[v] = j;
                const c = grid.get(p[0], p[1], p[2]);
                if (!c) continue;
                const q = p.slice(); q[axis] += sign;
                if (solid(q)) continue;
                const near = (a, b) => { const r = q.slice(); r[u] += a; r[v] += b; return solid(r) ? 1 : 0; };
                const shade = (a, b) => { const s = near(a, 0), t = near(0, b); return s && t ? 0 : 3 - s - t - near(a, b); };
                cells[j * U + i] = c | shade(-1, -1) << 8 | shade(1, -1) << 10 | shade(1, 1) << 12 | shade(-1, 1) << 14 | 1 << 16;
                any = true;
            }
            if (!any) continue;
            for (let j = 0; j < V; j++) for (let i = 0; i < U;) {
                const c = cells[j * U + i];
                if (!c) { i++; continue; }
                // A face may grow only the way its shade stays the same, so the picture doesn't change.
                const s = [c >> 8 & 3, c >> 10 & 3, c >> 12 & 3, c >> 14 & 3];
                let w = 1, h = 1;
                if (s[0] === s[1] && s[3] === s[2]) while (i + w < U && cells[j * U + i + w] === c) w++;
                if (s[0] === s[3] && s[1] === s[2]) grow: while (j + h < V) { for (let a = 0; a < w; a++) if (cells[(j + h) * U + i + a] !== c) break grow; h++; }
                for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) cells[(j + b) * U + i + a] = 0;
                [[0, 0], [w, 0], [w, h], [0, h]].forEach(([a, b], corner) => { const p = [0, 0, 0]; p[axis] = k + (sign > 0 ? 1 : 0); p[u] = i + a; p[v] = j + b; verts.push(p[0], p[1], p[2], side, c & 255, s[corner], 0, 0); });
                // Cut each rectangle along the diagonal that keeps the shading smooth, and wind it to face outwards.
                const o = s[0] + s[2] > s[1] + s[3] ? [0, 1, 2, 0, 2, 3] : [1, 2, 3, 1, 3, 0];
                if (sign < 0) o.reverse();
                for (const e of o) index.push(n + e);
                n += 4; i += w;
            }
        }
    });
    return { verts: new Uint8Array(verts), index: n > 65535 ? new Uint32Array(index) : new Uint16Array(index), corners: n };
}
