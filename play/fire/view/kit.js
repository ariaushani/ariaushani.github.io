// The model kit. Everything in the game is put together from a few solid shapes; the fine detail (bricks, planks, thatch, leaves) is drawn on them by the shader, pixel by pixel.
//
//   const g = kit();                          x is right, y is up, z is towards us; one unit is one square of the town's grid (about 5 m)
//   g.box(x, y, z, w, h, d, skin)             standing on y, its middle at x, z
//   g.roof(x, y, z, w, h, d, skin, { over, hip, axis })   two slopes, or four with hip (0 to 1); the ridge runs along `axis` ('x' or 'z')
//   g.tube(x, y, z, r, h, skin, { top, sides, flat })     a post or a tower; `top` is the radius above, 0 for a cone
//   g.beam([x, y, z], [x, y, z], thick, skin)             a stick between two points
//   g.ball(x, y, z, rx, ry, rz, skin, { rough })          a crown, a sack, a dome (cut: 0 to 1 leaves out the lower part)
//   g.soft(x, y, z, w, h, d, skin, { r, lean, lip, wall, top })   a box with no edges: round corners, walls that lean in, a round rim; `lip` sinks the roof between its walls
//   g.drape(a, b, c, d, skin, { sag, n })     cloth or hide between four points, hanging down in the middle
//   g.arch(x, y, z, w, h, skin)               a door or a window with a round top, looking to +z
//   g.slab([[x, z]…], y, h, skin)             any flat outline, going round against the clock seen from above
//   g.quad(a, b, c, d, skin)                  one face, both sides if skin.thin
//   g.at(x, y, z, turn, size, fn)             everything fn draws is moved, turned (in quarter turns or any number of them) and sized
//   g.move(part, fn)                          everything fn draws is alive: SWAY SPIN LEGL LEGR ARML ARMR HEAD FLAG BOB
//   g.spot(name, x, y, z, more)               a place to remember: smoke, fire, lamp, door, work
//   g.done()                                  → { geometry, spots, size: [w, h, d] }
//
// A skin is a colour name, or [colour name, pattern], or [colour, pattern, { glow, team }].
import * as THREE from '../lib/three.js';

const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255];
export const COLORS = Object.fromEntries(Object.entries({
    ink: 0x1b1f2b, coal: 0x2b2f3a, ash: 0x6f7480, smoke: 0x9aa0a8, bone: 0xe6dcc0, white: 0xf1f3ee, snow: 0xe8eef6,
    bark: 0x6b4a35, wood: 0x8d6242, plank: 0xb0824f, pale: 0xcfa66d, dark: 0x4d382c, thatch: 0xc9a653, straw: 0xdcc06a, reed: 0x9c8b4c,
    hide: 0xb98558, hide2: 0x96623f, leather: 0x7a4a30, fur: 0x6a4f3d, cloth: 0xd8cbb0, linen: 0xeee3c8,
    clay: 0xb4694a, mud: 0xc29468, brick: 0xa4513e, brick2: 0x8a4438, tile: 0xc2593f, tile2: 0x9a4036, plaster: 0xe7d9b8, ochre: 0xd49a3f,
    stone: 0x9a9b98, stone2: 0x7d8086, stone3: 0x5d626c, sand: 0xd9bd84, marble: 0xe3dfd6, slate: 0x4f5a6e, moss: 0x6f8a4a, soil: 0x7a5a3e, soil2: 0x624631,
    leaf: 0x5b8c42, leaf2: 0x3f7040, leaf3: 0x83a848, pine: 0x2f5d48, autumn: 0xc8743a, blossom: 0xe6a7b8, wheat: 0xe0bd55, crop: 0x7da34a, berry: 0xc23b54, flower: 0xe9d36a,
    bronze: 0xb9803e, gold: 0xf0c04a, iron: 0x6d7480, steel: 0xa3adba, rust: 0x9c5436, copper: 0xc27046, verdigris: 0x5fa08c, gun: 0x474d59,
    red: 0xc8443c, orange: 0xe4803a, yellow: 0xf2cf57, green: 0x4f9a58, teal: 0x3b9a96, blue: 0x3f6fb5, navy: 0x2c4170, purple: 0x7a57a5, pink: 0xd87b9c,
    skin1: 0xf0c29a, skin2: 0xc98d62, skin3: 0x8a573b, skin4: 0x5d3a2a, hair1: 0x2d2326, hair2: 0x6a4329, hair3: 0xb58a4d, hair4: 0xb9b7b2,
    water: 0x3d7ea6, glass: 0x6fa8bd, night: 0x20283c, fire: 0xffb347, ember: 0xff7a33, lamp: 0xffd98a, screen: 0x8fe6ff,
    concrete: 0xb4b5b0, concrete2: 0x92959a, asphalt: 0x4a4f59, panel: 0xdfe4ea, solar: 0x2b4a86, foil: 0xe9b64e, mars: 0xb8603d, regolith: 0xa9a59d
}).map(([n, h]) => [n, hex(h)]));
// The patterns the shader knows; their numbers are its business (see pixel.js).
export const PATTERNS = ['plain', 'planks', 'logs', 'thatch', 'brick', 'blocks', 'rubble', 'tiles', 'slates', 'plaster', 'hide', 'leaves', 'windows', 'sheet', 'panels', 'rows', 'earth', 'bark', 'cells', 'lattice', 'stripes', 'grid'];
export const PAT = Object.fromEntries(PATTERNS.map((n, i) => [n, i]));
export const PARTS = ['STILL', 'SWAY', 'SPIN', 'LEGL', 'LEGR', 'ARML', 'ARMR', 'HEAD', 'FLAG', 'BOB', 'FIRE', 'ROLL', 'FLAP', 'TURN', 'RIDE', 'NOD', 'SLOW'];
export const [STILL, SWAY, SPIN, LEGL, LEGR, ARML, ARMR, HEAD, FLAG, BOB, FIRE, ROLL, FLAP, TURN, RIDE, NOD, SLOW] = PARTS.map((_, i) => i);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], size = v => Math.hypot(...v), one = v => { const l = size(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

export function kit() {
    const pos = [], nor = [], uvs = [], col = [], how = [], piv = [], idx = [], spots = []; let M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], part = STILL, pivot = [0, 0, 0];
    const go = (x, y, z) => [M[0] * x + M[1] * y + M[2] * z + M[3], M[4] * x + M[5] * y + M[6] * z + M[7], M[8] * x + M[9] * y + M[10] * z + M[11]];
    const skinOf = s => { const [c, p = 'plain', o = {}] = Array.isArray(s) ? s : [s]; const rgb = Array.isArray(c) ? c : COLORS[c]; if (!rgb) throw new Error(`no colour ${c}`); if (PAT[p] === undefined) throw new Error(`no pattern ${p}`); return { rgb, p: PAT[p], glow: o.glow || 0, team: o.team ? 1 : 0, thin: o.thin }; };
    const spin = n => one(less(go(...n), go(0, 0, 0))); // a direction, turned with everything else
    // One flat face with any number of corners, seen from the side where they go round against the clock. uv in units, u to the right and v up; `smooth` gives each corner its own direction.
    function face(points, skin, uv, smooth) {
        const s = skin.rgb ? skin : skinOf(skin), P = points.map(p => go(...p)), n = one(P.reduce((m, a, i) => { const b = P[(i + 1) % P.length]; return [m[0] + (a[1] - b[1]) * (a[2] + b[2]), m[1] + (a[2] - b[2]) * (a[0] + b[0]), m[2] + (a[0] - b[0]) * (a[1] + b[1])]; }, [0, 0, 0])), at = pos.length / 3;
        P.forEach((p, i) => { pos.push(...p); nor.push(...(smooth ? spin(smooth[i]) : n)); uvs.push(...(uv ? uv[i] : [0, 0])); col.push(...s.rgb, s.glow * 255); how.push(s.p, part, s.team, 0); piv.push(...pivot); });
        for (let i = 2; i < P.length; i++) idx.push(at, at + i - 1, at + i); if (s.thin) for (let i = 2; i < P.length; i++) idx.push(at, at + i, at + i - 1);
    }
    const flat = (a, b, c, d, s) => { const w = size(less(b, a)), h = size(less(d, a)); face([a, b, c, d], s, [[0, 0], [w, 0], [w, h], [0, h]]); };
    const g = {
        quad: flat, face,
        soft(x, y, z, w, h, d, skin, { r = .14, lean = .04, lip = 0, wall = .07, round = .05, top, seg = 3 } = {}) {
            const s = skinOf(skin), t = top ? skinOf(top) : s, q = Math.min(round, h * .4), R = Math.min(r, w / 2 - .01, d / 2 - .01), n = 4 * (seg + 1), l = lean, lines = [[0, 0], [l, h - q], [l + q * .3, h - q * .3], [l + q, h]]; if (lip) lines.push([l + q + wall, h], [l + q * 1.4 + wall, h - lip]);
            const at = Array.from({ length: n + 1 }, (_, i) => { const c = Math.floor(i % n / (seg + 1)), a = (c + i % n % (seg + 1) / seg) * Math.PI / 2, sx = c === 0 || c === 3 ? 1 : -1, sz = c < 2 ? -1 : 1; return [sx * (w / 2 - R), sz * (d / 2 - R), Math.cos(a), -Math.sin(a)]; });
            // Every point runs in along the way its corner looks; a rim narrower than the corner closes it.
            const P = (i, [k, Y]) => { const [cx, cz, nx, nz] = at[i], m = Math.max(R - k, 0), o = Math.max(k - R, 0); return [x + cx - Math.sign(cx) * Math.min(o, Math.abs(cx)) + nx * m, y + Y, z + cz - Math.sign(cz) * Math.min(o, Math.abs(cz)) + nz * m]; };
            const lie = lines.map((_, j) => { const [a, b] = [lines[Math.max(0, j - 1)], lines[Math.min(lines.length - 1, j + 1)]]; return one([b[1] - a[1], b[0] - a[0], 0]); }), N = (i, j) => [at[i][2] * lie[j][0], lie[j][1], at[i][3] * lie[j][0]];
            const long = [0]; for (let i = 0; i < n; i++) long.push(long[i] + size(less(P(i + 1, lines[0]), P(i, lines[0])))); let v = 0;
            for (let j = 0; j < lines.length - 1; j++) { const v1 = v + size([...[0, 1].map(k => lines[j + 1][k] - lines[j][k])]); for (let i = 0; i < n; i++) if (long[i + 1] > long[i]) face([P(i, lines[j]), P(i + 1, lines[j]), P(i + 1, lines[j + 1]), P(i, lines[j + 1])], s, [[long[i], v], [long[i + 1], v], [long[i + 1], v1], [long[i], v1]], [N(i, j), N(i + 1, j), N(i + 1, j + 1), N(i, j + 1)]); v = v1; }
            const last = Array.from({ length: n }, (_, i) => P(i, lines[lines.length - 1])); face(last, t, last.map(p => [p[0] - x + 9, p[2] - z + 9])); return g;
        },
        drape(a, b, c, d, skin, { sag = .08, n = 4 } = {}) {
            const s = skinOf(skin), W = size(less(b, a)), H = size(less(d, a)), P = (i, j) => { const u = i / n, v = j / n, m = k => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v; return [m(0), m(1) - sag * 4 * u * (1 - u) * (1 - (2 * v - 1) ** 2 * .75), m(2)]; };
            const N = (i, j) => { const e = .5, p = P(i + e, j), q = P(i - e, j), r = P(i, j + e), o = P(i, j - e); return cross(less(p, q), less(r, o)); };
            for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) face([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], s, [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(q => [q[0] / n * W, q[1] / n * H]), [N(i, j), N(i + 1, j), N(i + 1, j + 1), N(i, j + 1)]); return g;
        },
        arch(x, y, z, w, h, skin, { deep = .03, sides = 6 } = {}) {
            const s = skinOf(skin), r = w / 2, O = [[-r, 0], [r, 0]]; for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI; O.push([Math.cos(a) * r, Math.max(h - r, 0) + Math.sin(a) * Math.min(r, h)]); }
            const f = z + deep / 2, b = z - deep / 2; face(O.map(p => [x + p[0], y + p[1], f]), s, O.map(p => [p[0] + 1, p[1]])); O.forEach((p, i) => { const q = O[(i + 1) % O.length]; if (i && size([p[0] - q[0], p[1] - q[1], 0]) > .001) flat([x + p[0], y + p[1], f], [x + p[0], y + p[1], b], [x + q[0], y + q[1], b], [x + q[0], y + q[1], f], s); }); return g;
        },
        box(x, y, z, w, h, d, skin, { top, open } = {}) {
            const s = skinOf(skin), t = top ? skinOf(top) : s, a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, k = y + h;
            flat([a, y, f], [b, y, f], [b, k, f], [a, k, f], s); flat([b, y, f], [b, y, e], [b, k, e], [b, k, f], s); flat([b, y, e], [a, y, e], [a, k, e], [b, k, e], s); flat([a, y, e], [a, y, f], [a, k, f], [a, k, e], s);
            if (!open) flat([a, k, f], [b, k, f], [b, k, e], [a, k, e], t); return g;
        },
        roof(x, y, z, w, h, d, skin, { over = .08, hip = 0, axis = 'x', gable, lift = 0 } = {}) {
            const s = skinOf(skin), q = gable ? skinOf(gable) : null, along = axis === 'x', L = (along ? w : d) / 2, S = (along ? d : w) / 2, o = over, slope = h / S, y0 = y - o * slope + lift, r = L + o - hip * (S + o), P = (u, v, t) => along ? [x + u, v, z + t] : [x + t, v, z - u], len = Math.hypot(S + o, h + o * slope);
            const e = L + o, f = S + o, k = y + h + lift, T = .06;
            for (const m of [1, -1]) { const a = P(-e * m, y0, f * m), b = P(e * m, y0, f * m), c = P(r * m, k, 0), d2 = P(-r * m, k, 0); face([a, b, c, d2], s, [[0, 0], [2 * e, 0], [e + r, len], [e - r, len]]); flat(P(-e * m, y0 - T, f * m), P(e * m, y0 - T, f * m), b, a, s); }
            for (const m of [1, -1]) if (hip > 0) face([P(e * m, y0, f * m), P(e * m, y0, -f * m), P(r * m, k, 0)], s, [[0, 0], [2 * f, 0], [f, Math.hypot(hip * f, k - y0)]]);
            else { if (q) face([P(L * m, y, S * m), P(L * m, y, -S * m), P(L * m, y + h, 0)], q, [[0, 0], [2 * S, 0], [S, h]]); for (const n of [1, -1]) { const a = P(e * m, y0 - T, f * n * m), b = P(e * m, k - T, 0), c = P(e * m, k, 0), d2 = P(e * m, y0, f * n * m); n > 0 ? flat(a, b, c, d2, s) : flat(b, a, d2, c, s); } }
            return g;
        },
        tube(x, y, z, r, h, skin, { top = r, sides = 8, cap, turn = 0, lid = true } = {}) {
            const s = skinOf(skin), c = cap ? skinOf(cap) : s, step = Math.PI * 2 / sides, at = (R, i, Y) => [x + Math.cos(i * step + turn) * R, Y, z - Math.sin(i * step + turn) * R], w = 2 * Math.PI * Math.max(r, top) / sides, l = Math.hypot(h, r - top), N = sides > 6 && l > 0 ? i => [Math.cos(i * step + turn) * h, r - top, -Math.sin(i * step + turn) * h] : null;
            for (let i = 0; i < sides; i++) { const a = at(r, i, y), b = at(r, i + 1, y), u = i * w; if (top > 0) face([a, b, at(top, i + 1, y + h), at(top, i, y + h)], s, [[u, 0], [u + w, 0], [u + w, l], [u, l]], N && [N(i), N(i + 1), N(i + 1), N(i)]); else face([a, b, [x, y + h, z]], s, [[u, 0], [u + w, 0], [u + w / 2, l]], N && [N(i), N(i + 1), N(i + .5)]); }
            if (top > 0 && lid) face(Array.from({ length: sides }, (_, i) => at(top, i, y + h)), c, Array.from({ length: sides }, (_, i) => { const p = at(top, i, 0); return [p[0] - x, p[2] - z]; })); return g;
        },
        beam(a, b, thick, skin) {
            const s = skinOf(skin), d = one(less(b, a)), u = one(Math.abs(d[1]) > .9 ? cross(d, [1, 0, 0]) : cross(d, [0, 1, 0])), v = cross(u, d), t = thick / 2, P = (p, i, j) => [p[0] + u[0] * i * t + v[0] * j * t, p[1] + u[1] * i * t + v[1] * j * t, p[2] + u[2] * i * t + v[2] * j * t], log = thick >= .08 && s.p === PAT.bark, ring = log ? Array.from({ length: 7 }, (_, i) => [Math.cos(i * .8976) * 1.08, Math.sin(i * .8976) * 1.08]) : [[-1, -1], [1, -1], [1, 1], [-1, 1]], m = ring.length, L = size(less(b, a)), wide = thick * 3.2 / m, N = ([i, j]) => [u[0] * i + v[0] * j, u[1] * i + v[1] * j, u[2] * i + v[2] * j];
            for (let i = 0; i < m; i++) { const [p, q] = [ring[i], ring[(i + 1) % m]]; if (log) face([P(a, ...q), P(a, ...p), P(b, ...p), P(b, ...q)], s, [[(i + 1) * wide, 0], [i * wide, 0], [i * wide, L], [(i + 1) * wide, L]], [N(q), N(p), N(p), N(q)]); else flat(P(a, ...q), P(a, ...p), P(b, ...p), P(b, ...q), s); }
            face(ring.map(r => P(b, ...r)).reverse(), s); face(ring.map(r => P(a, ...r)), s); return g;
        },
        ball(x, y, z, rx, ry, rz, skin, { rough = 0, cut = 0, across = 7, down = 4, seed = 1 } = {}) {
            const s = skinOf(skin), P = [], N = []; let q = seed * 97.3; const jig = () => { q = (q * 16.807 + 3.1) % 101; return 1 + (q / 101 - .5) * rough; };
            for (let j = 0; j <= down; j++) { const a = -Math.PI / 2 + Math.PI * (cut + (1 - cut) * j / down), row = [], rn = []; for (let i = 0; i <= across; i++) { if (i === across) { row.push(row[0]); rn.push(rn[0]); break; } const b = i / across * Math.PI * 2, k = j === 0 && !cut || j === down ? 1 : jig(), n = [Math.cos(a) * Math.cos(b), Math.sin(a), -Math.cos(a) * Math.sin(b)]; row.push([x + n[0] * rx * k, y + n[1] * ry * k, z + n[2] * rz * k]); rn.push([n[0] / rx, n[1] / ry, n[2] / rz]); } P.push(row); N.push(rn); }
            for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) { const a = P[j][i], b = P[j][i + 1], c = P[j + 1][i + 1], d = P[j + 1][i], u = i * rx * 6.28 / across, w = rx * 6.28 / across, v = j * ry * 3.14 / down, k = ry * 3.14 / down, ns = rough && s.p !== PAT.leaves ? null : [N[j][i], N[j][i + 1], N[j + 1][i + 1], N[j + 1][i]]; if (j === down - 1) face([a, b, d], s, [[u, v], [u + w, v], [u, v + k]], ns && [ns[0], ns[1], ns[3]]); else if (j === 0 && !cut) face([a, c, d], s, [[u, v], [u + w, v + k], [u, v + k]], ns && [ns[0], ns[2], ns[3]]); else face([a, b, c, d], s, [[u, v], [u + w, v], [u + w, v + k], [u, v + k]], ns); }
            return g;
        },
        slab(outline, y, h, skin, { top } = {}) {
            const s = skinOf(skin), t = top ? skinOf(top) : s; outline.forEach((p, i) => { const q = outline[(i + 1) % outline.length]; if (h) flat([p[0], y, p[1]], [q[0], y, q[1]], [q[0], y + h, q[1]], [p[0], y + h, p[1]], s); }); face(outline.map(p => [p[0], y + h, p[1]]), t, outline); return g;
        },
        at(x, y, z, turn, k, fn) {
            const old = M, a = turn * Math.PI / 2, c = Math.cos(a) * k, s = Math.sin(a) * k, T = [c, 0, s, x, 0, k, 0, y, -s, 0, c, z], m = (r, q) => M[r * 4] * T[q] + M[r * 4 + 1] * T[4 + q] + M[r * 4 + 2] * T[8 + q] + (q === 3 ? M[r * 4 + 3] : 0);
            M = [m(0, 0), m(0, 1), m(0, 2), m(0, 3), m(1, 0), m(1, 1), m(1, 2), m(1, 3), m(2, 0), m(2, 1), m(2, 2), m(2, 3)]; fn(g); M = old; return g;
        },
        // `about` is the point it swings or spins round.
        move(kind, about, fn) { const old = [part, pivot]; part = kind; pivot = go(...about); fn(g); [part, pivot] = old; return g; },
        spot(name, x, y, z, more = {}) { spots.push({ name, at: go(x, y, z), ...more }); return g; },
        get triangles() { return idx.length / 3; },
        done() {
            const b = new THREE.BufferGeometry(), n = pos.length / 3, set = (k, a, s, norm) => b.setAttribute(k, new THREE.BufferAttribute(a, s, norm)); set('position', new Float32Array(pos), 3); set('normal', new Int8Array(nor.map(v => Math.round(v * 127))), 3, true); set('uv', new Float32Array(uvs), 2); set('paint', new Uint8Array(col), 4, true); set('how', new Uint8Array(how), 4); set('pivot', new Float32Array(piv), 3); b.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
            b.computeBoundingBox(); b.computeBoundingSphere(); const q = b.boundingBox; return { geometry: b, spots, size: [q.max.x - q.min.x, q.max.y, q.max.z - q.min.z], triangles: idx.length / 3 };
        }
    };
    return g;
}
