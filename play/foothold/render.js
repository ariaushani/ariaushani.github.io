// Draws the world. Everything is made of little cubes, painted at twice the detail of a fine pixel and then settled into fine pixels.
// It only ever reads the state. What the state forgets at once (the dead, the felled) is remembered here a moment longer, so it can fall.
import { BUILDINGS, SIDES, TICK, UNITS, at } from './data.js';
import { angle, clamp, hash, invert, lerp, lerpAngle, smooth, wrap } from './util.js';
import { Grid, PALETTE, TEAM } from './voxel.js';
import { grip, pose, stride } from './pose.js';
import { unitModel } from './units3d.js';
import { LOOKS, buildingModel } from './builds3d.js';
import { CLUTTER, clutter, natureModel } from './nature3d.js';
import { LEVEL, createTerrain, inside } from './terrain.js';
import * as shaders from './shaders.js';

const SLOTS = ['tMat', 'tShadow', 'tLamp', 'tSight', 'tNoise', 'tFloor', 'tShape', 'tGround', 'tOwner', 'tWear', 'tDepth', 'tData', 'tColor', 'tShade', 'tGlow', 'tFrom'];
const slot = Object.fromEntries(SLOTS.map((n, i) => [n, i]));
const MOON = (() => { const v = [-.60, .70, .34], l = Math.hypot(...v); return v.map(a => a / l); })();
const ACROSS = (() => { const l = Math.hypot(MOON[2], MOON[0]); return [MOON[2] / l, 0, -MOON[0] / l]; })();                                                   // the shadow map's own right and up
const ALONG = [MOON[1] * ACROSS[2] - MOON[2] * ACROSS[1], MOON[2] * ACROSS[0] - MOON[0] * ACROSS[2], MOON[0] * ACROSS[1] - MOON[1] * ACROSS[0]];
const NATURE = 0, UNIT = 1, BUILDING = 2, GHOST = 3, THING = 4, HANDS = 5;
const NOBODY = 4, PLANNED = 5;                 // colours after the four sides': what belongs to no one, and a building not placed yet
const FLOATS = 12, ROWS = 1536;                // numbers to an instance; the width of the picture that holds the matrices
const LEVELS = [
    { samples: 1, shadow: 1024, taps: 1, steps: 0, glow: 3, lights: 4, clutter: .45, reach: 14, most: 2.2e6 },
    { samples: 2, shadow: 1536, taps: 4, steps: 7, glow: 4, lights: 8, clutter: .75, reach: 17, most: 4.2e6 },
    { samples: 2, shadow: 2048, taps: 9, steps: 12, glow: 5, lights: 12, clutter: 1, reach: 20, most: 7.6e6 }
];
const linear = v => (v / 255) ** 2.2;
const DYING = 2.2, FALLING = 1.9, FELLED = 1.7;  // seconds a fallen unit, building or tree stays

// ---------- From cubes to rectangles ----------
// The same faces as mesh() in voxel.js, but quick enough to do while the game runs, and with room for which part a corner belongs to.
// `plain` leaves out colour and shade: the same shape in far fewer rectangles, which is all a shadow needs.
const lumps = { cube: new Uint8Array(0), cell: new Int32Array(0), out: new Uint8Array(1 << 18), used: 0 };
function skin(grid, part, sort, plain, floor) {
    const { w, h, d, data } = grid, W = w + 2, D = d + 2, step = [1, W * D, W], size = [w, h, d], first = 1 + W + W * D, all = W * D * (h + 2);
    if (lumps.cube.length < all) lumps.cube = new Uint8Array(all); else lumps.cube.fill(0, 0, all);
    const cube = lumps.cube;
    for (let y = 0, k = 0; y < h; y++) for (let z = 0; z < d; z++, k += w) cube.set(data.subarray(k, k + w), first + z * W + y * W * D);
    for (let side = 0; side < 6; side++) {
        const a = side >> 1, u = (a + 1) % 3, v = (a + 2) % 3, U = size[u], V = size[v], su = step[u], sv = step[v], sa = step[a], out = side & 1 ? -sa : sa;
        if (lumps.cell.length < U * V) lumps.cell = new Int32Array(U * V);
        const cell = lumps.cell;
        for (let k = side === 3 && floor ? 1 : 0; k < size[a]; k++) {             // nobody sees the underside of what stands on the ground
            let any = false;
            for (let j = 0, c = 0; j < V; j++) for (let i = 0, p = first + k * sa + j * sv; i < U; i++, c++, p += su) {
                const col = cube[p], f = p + out;
                if (!col || cube[f]) { cell[c] = 0; continue; }
                any = true;
                if (plain) { cell[c] = 1 << 16 | 0xff01; continue; }
                const l = cube[f - su] ? 1 : 0, r = cube[f + su] ? 1 : 0, b = cube[f - sv] ? 1 : 0, t = cube[f + sv] ? 1 : 0;
                cell[c] = col | (l && b ? 0 : 3 - l - b - (cube[f - su - sv] ? 1 : 0)) << 8 | (r && b ? 0 : 3 - r - b - (cube[f + su - sv] ? 1 : 0)) << 10 | (r && t ? 0 : 3 - r - t - (cube[f + su + sv] ? 1 : 0)) << 12 | (l && t ? 0 : 3 - l - t - (cube[f - su + sv] ? 1 : 0)) << 14 | 1 << 16;
            }
            if (!any) continue;
            const face = k + (side & 1 ? 0 : 1);
            for (let j = 0; j < V; j++) for (let i = 0; i < U;) {
                const c = cell[j * U + i];
                if (!c) { i++; continue; }
                const s0 = c >> 8 & 3, s1 = c >> 10 & 3, s2 = c >> 12 & 3, s3 = c >> 14 & 3;
                let wide = 1, high = 1;
                if (s0 === s1 && s3 === s2) while (i + wide < U && cell[j * U + i + wide] === c) wide++;
                if (s0 === s3 && s1 === s2) grow: while (j + high < V) { for (let q = 0; q < wide; q++) if (cell[(j + high) * U + i + q] !== c) break grow; high++; }
                for (let q = 0; q < high; q++) cell.fill(0, (j + q) * U + i, (j + q) * U + i + wide);
                if (lumps.used + 32 > lumps.out.length) { const more = new Uint8Array(lumps.out.length * 2); more.set(lumps.out); lumps.out = more; }
                // Corners in turn, starting where the cut keeps the shade smooth, and the other way round on the far sides.
                const turn = s0 + s2 > s1 + s3 ? 0 : 1;
                for (let q = 0; q < 4; q++) {
                    const e = (side & 1 ? 4 - q + turn : q + turn) & 3, eu = e === 1 || e === 2 ? 1 : 0, ev = e > 1 ? 1 : 0, o = lumps.used;
                    lumps.out[o + a] = face; lumps.out[o + u] = i + eu * wide; lumps.out[o + v] = j + ev * high; lumps.out[o + 3] = side;
                    lumps.out[o + 4] = c & 255; lumps.out[o + 5] = e === 0 ? s0 : e === 1 ? s1 : e === 2 ? s2 : s3; lumps.out[o + 6] = part; lumps.out[o + 7] = eu | ev << 1 | sort << 2;
                    lumps.used += 8;
                }
                i += wide;
            }
        }
    }
}

// ---------- Small things drawn here: what flies through the air, and the flag of a meeting place ----------
const small = (w, h, d, draw) => { const g = new Grid(w, h, d); draw(g); return { per: 24, parts: [{ name: 'body', grid: g, pivot: [w / 2, h / 2, d / 2], at: [0, 0, 0] }], height: h / 24 }; };
const THINGS = {
    stone: () => small(3, 3, 3, g => g.ball(1.5, 1.5, 1.5, 1.6, 1.6, 1.6, 'stone1')),
    arrow: () => small(3, 3, 16, g => g.box(1, 1, 1, 1, 1, 13, 'plank').box(1, 1, 14, 1, 1, 15, 'steel').box(1, 0, 0, 1, 2, 3, 'team').box(0, 1, 0, 2, 1, 3, 'team')),
    ball: () => small(5, 5, 5, g => g.ball(2.5, 2.5, 2.5, 2.6, 2.6, 2.6, 'coal')),
    fused: () => small(4, 5, 4, g => g.box(0, 0, 0, 3, 3, 3, 'coal').box(1, 4, 1, 2, 4, 2, 'fire')),
    tracer: () => small(1, 1, 14, g => g.box(0, 0, 0, 0, 0, 6, 'ember').box(0, 0, 7, 0, 0, 13, 'fire')),
    shell: () => small(3, 3, 12, g => g.box(0, 0, 5, 2, 2, 9, 'brass').box(1, 1, 10, 1, 1, 11, 'steel').box(1, 1, 0, 1, 1, 4, 'ember')),
    bolt: () => small(2, 2, 34, g => g.box(0, 0, 0, 1, 1, 33, 'teamGlow').box(0, 0, 26, 1, 1, 33, 'white')),
    lance: () => small(4, 4, 40, g => g.box(1, 1, 0, 2, 2, 39, 'teamGlow').box(0, 0, 28, 3, 3, 38, 'teamGlow').box(1, 1, 30, 2, 2, 39, 'white')),
    bomb: () => small(5, 5, 11, g => g.box(1, 1, 3, 3, 3, 10, 'dark').box(1, 1, 7, 3, 3, 7, 'ember').box(0, 2, 0, 4, 2, 2, 'iron').box(2, 0, 0, 2, 4, 2, 'iron')),
    rocket: () => small(3, 3, 14, g => g.box(0, 0, 5, 2, 2, 12, 'ink').box(1, 1, 13, 1, 1, 13, 'teamGlow').box(0, 0, 3, 2, 2, 4, 'dark').box(1, 1, 0, 1, 1, 2, 'fire')),
    flag: () => {
        const g = new Grid(5, 30, 5), cloth = new Grid(13, 9, 1);
        g.box(0, 0, 0, 4, 0, 4, 'stone2').box(1, 1, 1, 3, 1, 3, 'stone1').box(2, 2, 2, 2, 28, 2, 'bone').box(2, 29, 2, 2, 29, 2, 'teamGlow');
        cloth.fill(0, 0, 0, 12, 8, 0, (x, y) => y === 0 || y === 8 || x < 1 ? 'teamGlow' : 'team', (x, y) => x < 10 || Math.abs(y - 4) >= x - 9);
        return { per: 16, parts: [{ name: 'body', grid: g, pivot: [2.5, 0, 2.5], at: [0, 0, 0] }, { name: 'flag', grid: cloth, pivot: [0, 0, .5], at: [.5, 20, 0] }], height: 2 };
    }
};
// What each line throws, by age.
const SHOTS = {
    worker: ['stone', 'stone', 'stone', 'tracer', 'bolt'], foot: ['stone', 'arrow', 'tracer', 'tracer', 'bolt'], bow: ['stone', 'arrow', 'fused', 'tracer', 'lance'], fast: ['arrow', 'arrow', 'tracer', 'tracer', 'bolt'],
    siege: ['ball', 'ball', 'ball', 'shell', 'lance'], air: ['bomb', 'bomb', 'bomb', 'bomb', 'rocket'], commander: ['stone', 'arrow', 'tracer', 'tracer', 'bolt'], tower: ['arrow', 'arrow', 'ball', 'tracer', 'lance'], hearth: ['arrow', 'arrow', 'tracer', 'tracer', 'bolt']
};

export function createRenderer(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('Foothold needs WebGL2 to draw its world, and this browser doesn’t offer it.');

    const stats = { draws: 0, tris: 0, ms: 0, quality: 2, pixel: 2 };       // `pixel` is one fine pixel in CSS pixels: a camera that moves by whole ones never makes the land shimmer
    let lost = false, dead = false, world = null, me = 0;
    let deviceW = 0, deviceH = 0, wantDpr = 1, cssW = 0, cssH = 0, pixel = 2, W = 0, H = 0;
    let level = 2, auto = null, built = '';
    let terrain, programs, targets, shadow, lampMap, noiseMap, matMap, frameBlock, quadBuffer, quadRoom, instances, markBuffer, boxBuffer, looseVao, markVao, flatVao, modelVao, emptyVao, half, clock;

    // ---------- Setting up ----------
    const texture = (w, h, inner, format, type, smooth_, data = null) => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data);
        const f = smooth_ ? gl.LINEAR : gl.NEAREST;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
    };
    const frameOf = (colors, depth) => {
        const f = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        colors.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
        if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
        gl.drawBuffers(colors.length ? colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]);
        return f;
    };
    const bind = (name, t) => { gl.activeTexture(gl.TEXTURE0 + slot[name]); gl.bindTexture(gl.TEXTURE_2D, t); };

    // Programs are started all at once and only waited for when first used, so the driver can make them side by side.
    const program = (name, defines = {}) => {
        const key = name + JSON.stringify(defines);
        if (programs.has(key)) return programs.get(key);
        const p = gl.createProgram(), parts = shaders[name](defines).map((source, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(p, s); return s; });
        gl.linkProgram(p);
        const it = { p, parts, ready: false, places: new Map(), name };
        programs.set(key, it);
        return it;
    };
    let current = null;
    const use = it => {
        if (!it.ready) {
            if (!gl.getProgramParameter(it.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`The ${it.name} program would not start: ` + (it.parts.map(s => gl.getShaderInfoLog(s)).filter(Boolean).join('\n') || gl.getProgramInfoLog(it.p)));
            for (const s of it.parts) gl.deleteShader(s);
            gl.useProgram(it.p);
            const block = gl.getUniformBlockIndex(it.p, 'Frame');
            if (block !== gl.INVALID_INDEX) gl.uniformBlockBinding(it.p, block, 0);
            SLOTS.forEach((n, i) => { const at_ = gl.getUniformLocation(it.p, n); if (at_) gl.uniform1i(at_, i); });
            it.ready = true;
        }
        gl.useProgram(it.p); current = it;
        return it;
    };
    const place = name => { if (!current.places.has(name)) current.places.set(name, gl.getUniformLocation(current.p, name)); return current.places.get(name); };
    const set = (name, ...v) => gl['uniform' + v.length + 'f'](place(name), ...v);

    // Every rectangle is cut the same way, so one list of corners serves them all.
    const quads = (n, attach) => {
        if (n > quadRoom) {
            quadRoom = Math.max(n, quadRoom * 2, 65536);
            const list = new Uint32Array(quadRoom * 6);
            for (let i = 0, k = 0; i < quadRoom; i++) for (const e of [0, 1, 2, 0, 2, 3]) list[k++] = i * 4 + e;
            gl.bindVertexArray(null);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, quadBuffer); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, list, gl.STATIC_DRAW);
        }
        if (attach) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, quadBuffer);
    };

    const variants = q => ({ TAPS: LEVELS[q].taps, GRID: LEVELS[q].samples - 1 });
    const wanted = q => {
        const v = variants(q), l = LEVELS[q];
        return [['land', v], ['land', { SHADOW: 1 }], ['water', v], ['model', v], ['model', { SHADOW: 1 }], ['model', { SILHOUETTE: 1, GRID: l.samples - 1 }], ['loose', { TAPS: 1 }], ['sky'], ['decal'], ['lamp'], ['shrink', { FIRST: 1 }], ['shrink'], ['swell'],
            ...(l.steps ? [['shade', { STEPS: l.steps }], ['even']] : []), ['settle', l.steps ? { SS: l.samples, SHADE: 1 } : { SS: l.samples }], ['flat_'], ['show']];
    };

    function start() {
        programs = new Map(); quadRoom = 0; targets = null; built = '';
        half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
        clock = gl.getExtension('EXT_disjoint_timer_query_webgl2'); timer = null;
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        quadBuffer = gl.createBuffer(); quads(65536);
        for (const [name, defines] of wanted(level)) program(name, defines);
        terrain = createTerrain(gl, quads);
        frameBlock = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, frameBlock); gl.bufferData(gl.UNIFORM_BUFFER, frameData.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, frameBlock);
        const grain = new Uint8Array(128 * 128 * 4);
        for (let j = 0, k = 0; j < 128; j++) for (let i = 0; i < 128; i++) for (let c = 0; c < 4; c++) grain[k++] = hash(i, j, c + 40) * 255;
        noiseMap = texture(128, 128, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true, grain);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        matMap = { t: null, rows: 0 }; instances = gl.createBuffer(); markBuffer = gl.createBuffer(); boxBuffer = gl.createBuffer();
        // A box seen from inside: marks are painted on whatever land lies within it.
        const box = [];
        for (let side = 0; side < 6; side++) { const a = side >> 1, s = side & 1 ? -1 : 1; for (const [p, q] of [[-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]]) { const v = [0, 0, 0]; v[a] = s; v[(a + 1) % 3] = p * s; v[(a + 2) % 3] = q; box.push(...v); } }
        gl.bindBuffer(gl.ARRAY_BUFFER, boxBuffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(box), gl.STATIC_DRAW);
        modelVao = gl.createVertexArray(); gl.bindVertexArray(modelVao); quads(0, true);
        for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(i); if (i > 1) gl.vertexAttribDivisor(i, 1); }
        const plain = (stride, sizes, buffer, more) => {
            const v = gl.createVertexArray(); gl.bindVertexArray(v);
            let n = 0, offset = 0;
            if (more) { gl.bindBuffer(gl.ARRAY_BUFFER, boxBuffer); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0); n = 1; }
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            for (const s of sizes) { gl.enableVertexAttribArray(n); gl.vertexAttribPointer(n, s, gl.FLOAT, false, stride, offset); gl.vertexAttribDivisor(n, 1); offset += s * 4; n++; }
            return v;
        };
        looseBuffer = gl.createBuffer(); barBuffer = gl.createBuffer(); lampBuffer = gl.createBuffer();
        looseVao = plain(32, [4, 4], looseBuffer); markVao = plain(48, [4, 4, 4], markBuffer, true); flatVao = plain(32, [4, 4], barBuffer); lampVao = plain(32, [4, 4], lampBuffer);
        emptyVao = gl.createVertexArray(); gl.bindVertexArray(null);
        shadow = null; lampMap = null; lampKey = '';
        meshes.clear(); jobs.length = later.length = 0;
    }
    let looseBuffer, barBuffer, lampBuffer, lampVao, lampKey = '', timer = null;

    // Pictures the size of the screen, made anew when that or the quality changes.
    function fit() {
        if (!deviceW) return false;
        const q = LEVELS[level], small_ = Math.min(cssW, cssH) < 620, want = Math.max(1, Math.round((small_ ? 1.42 : 2) * wantDpr - .15));      // between two sizes, the smaller
        pixel = want;
        while (Math.ceil(deviceW / pixel) * Math.ceil(deviceH / pixel) * q.samples ** 2 > q.most) pixel++;
        stats.pixel = pixel / wantDpr;
        W = Math.ceil(deviceW / pixel); H = Math.ceil(deviceH / pixel);
        const key = [W, H, level].join();
        if (key === built) return true;
        built = key;
        if (targets) { for (const t of targets.all) gl.deleteTexture(t); for (const f of targets.frames) gl.deleteFramebuffer(f); }
        const w = W * q.samples, h = H * q.samples, rich = half ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
        const t = targets = { w, h, all: [], frames: [] }, make = (...a) => { const x = texture(...a); t.all.push(x); return x; }, frame_ = (...a) => { const x = frameOf(...a); t.frames.push(x); return x; };
        t.color = make(w, h, ...rich, true); t.data = make(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, false); t.depth = make(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, false);
        t.scene = frame_([t.color, t.data], t.depth); t.ink = frame_([t.color]);
        if (q.steps) { t.shade = [0, 1].map(() => make(W, H, gl.R8, gl.RED, gl.UNSIGNED_BYTE, false)); t.shading = t.shade.map(x => frame_([x])); }
        t.glow = [];
        for (let i = 0, a = W, b = H; i < q.glow; i++) { a = Math.max(2, Math.ceil(a / 2)); b = Math.max(2, Math.ceil(b / 2)); const x = make(a, b, ...rich, true); t.glow.push({ t: x, w: a, h: b, f: frame_([x]) }); }
        t.fine = make(W, H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, false); t.last = frame_([t.fine]);
        for (const [name, defines] of wanted(level)) program(name, defines);
        if (!shadow || shadow.size !== q.shadow) {
            if (shadow) { gl.deleteTexture(shadow.t); gl.deleteFramebuffer(shadow.f); }
            const s = texture(q.shadow, q.shadow, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, true);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
            shadow = { t: s, f: frameOf([], s), size: q.shadow };
        }
        return true;
    }

    // ---------- Models ----------
    // Cubes become triangles once, a slice at a time, and are kept. While a new look is being made the old one stays on.
    const meshes = new Map(), jobs = [], later = [];                        // later: looks no one needs yet
    const parcel = (key, make, sort) => {
        let m = meshes.get(key);
        if (!m) {
            m = { key, raw: null, ready: false, none: false, quads: 0, buffer: null, plain: null, plainQuads: 0, main: [], rest: [], n: 0, more: 0, sort };
            m.job = (function* () {
                const raw = m.raw = make();
                if (!raw || !raw.parts.length) { m.none = true; return; }
                yield;
                lumps.used = 0;
                for (let i = 0; i < raw.parts.length; i++) { const p = raw.parts[i]; skin(p.grid, i, /^flag/.test(p.name) && sort !== UNIT ? 1 : p.name === 'glow' ? 2 : 0, false, sort !== UNIT && i === 0); }
                m.quads = lumps.used / 32; m.buffer = gl.createBuffer();
                gl.bindBuffer(gl.ARRAY_BUFFER, m.buffer); gl.bufferData(gl.ARRAY_BUFFER, lumps.out.subarray(0, lumps.used), gl.STATIC_DRAW);
                yield;
                lumps.used = 0;
                for (let i = 0; i < raw.parts.length; i++) skin(raw.parts[i].grid, i, /^flag/.test(raw.parts[i].name) && sort !== UNIT ? 1 : 0, true, sort !== UNIT && i === 0);
                m.plainQuads = lumps.used / 32; m.plain = gl.createBuffer();
                gl.bindBuffer(gl.ARRAY_BUFFER, m.plain); gl.bufferData(gl.ARRAY_BUFFER, lumps.out.subarray(0, lumps.used), gl.STATIC_DRAW);
                quads(m.quads);
                // How far it reaches from its middle on the ground, for leaving out what can't be seen.
                let r = 0;
                for (const p of raw.parts) r = Math.max(r, Math.hypot(...[0, 1, 2].map(a => Math.max(Math.abs(p.at[a] - p.pivot[a]), Math.abs(p.at[a] - p.pivot[a] + [p.grid.w, p.grid.h, p.grid.d][a])))));
                m.reach = r / raw.per; m.parts = raw.parts.length; m.height = raw.height;
                // Parts that don't move need the same matrix every time.
                m.rest = raw.parts.map(p => { const s = 1 / raw.per; return [s, s, s, (p.at[0] - p.pivot[0]) * s, (p.at[1] - p.pivot[1]) * s, (p.at[2] - p.pivot[2]) * s]; });
                m.turns = raw.parts.map(p => p.name === 'spin' ? p.rate || 1 : 0); m.still = !m.turns.some(Boolean);
                m.ready = true;
            })();
            meshes.set(key, m); jobs.push(m);
        }
        return m;
    };
    // Work on what is waiting until the time is up.
    const labour = budget => {
        const t = performance.now();
        while (jobs.length) {
            const m = jobs[0];
            if (m.ready || m.none || m.job.next().done) jobs.shift();
            if (performance.now() - t > budget) return;
        }
    };
    // Something wanted now that hasn't been made goes to the front of the queue.
    const finishSoon = m => {
        if (m.none || m.ready || jobs[0] === m) return;
        for (const queue of [jobs, later]) { const i = queue.indexOf(m); if (i >= 0) queue.splice(i, 1); }
        jobs.unshift(m);
    };
    const unitMesh = (line, age) => parcel(`u ${line} ${age}`, () => unitModel(line, age), UNIT);
    const buildingMesh = (type, age, seed) => { const look = seed % LOOKS[type]; return parcel(`b ${type} ${age} ${look}`, () => buildingModel(type, age, look), BUILDING); };
    const natureMesh = (kind, look, left, close) => parcel(`n ${kind} ${look} ${left} ${close}`, () => natureModel(kind, look, left, close), NATURE);
    const clutterMesh = (kind, look) => parcel(`c ${kind} ${look}`, () => clutter(kind, look), NATURE);
    const thingMesh = name => parcel(`t ${name}`, THINGS[name], THING);
    // What may grow on each kind of ground, and how often; the rarer a thing is, the more it should feel like a find.
    const grows = [0, 1, 2, 3, 4].map(g => { const names = Object.keys(CLUTTER).filter(k => CLUTTER[k].ground.includes(g)), often = names.map(k => CLUTTER[k].often ** 1.5); return { names, often, all: often.reduce((a, b) => a + b, 0) }; });
    const STILL = new Set(['pebble', 'boulder', 'bones', 'driftwood', 'log', 'lily']);
    // The newest look that is ready; the wanted one jumps the queue.
    const latest = (get, age) => {
        const m = get(age);
        if (m.ready) return m;
        finishSoon(m);
        for (let a = age - 1; a >= 0; a--) { const key = m.key.replace(/^(\w \w+) \d/, `$1 ${a}`), old = meshes.get(key); if (old && old.ready) return old; }
        return null;
    };
    const stage = left => left > .66 ? 1 : left > .33 ? .6 : .25;

    // ---------- What is drawn this frame ----------
    let mats = new Float32Array(ROWS * 4 * 8), matN = 0, list = new Float32Array(FLOATS * 1024), listN = 0;
    const active = new Set(), frameData = new Float32Array(48 + 4 * (4 + 24 + 6 + 96));
    const planes = new Float32Array(24), lightPlanes = new Float32Array(24);
    const seenBall = (x, y, z, r) => { for (let i = 0; i < 24; i += 4) if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + planes[i + 3] < -r) return false; return true; };
    const shadeBall = (x, y, z, r) => { for (let i = 0; i < 24; i += 4) if (lightPlanes[i] * x + lightPlanes[i + 1] * y + lightPlanes[i + 2] * z + lightPlanes[i + 3] < -r) return false; return true; };
    const room = parts => { if ((matN + parts) * 12 > mats.length) { const b = new Float32Array(mats.length * 2); b.set(mats); mats = b; } };
    // Note one thing to draw. `where`: 1 on screen, 2 only its shadow. Its matrices follow, one for each part.
    const note = (m, where, owner, flash, fade, done, hurt, seed, glow, sway, sort, land, height) => {
        const to = where === 1 ? m.main : m.others || (m.others = []);
        to.push(matN, owner, flash, fade, done, hurt, seed, glow, sway, sort, land, height);
        active.add(m); room(m.parts);
    };
    const row = (a, b, c, d) => { const o = matN * 12 + rowN * 4; mats[o] = a; mats[o + 1] = b; mats[o + 2] = c; mats[o + 3] = d; if (++rowN === 3) { rowN = 0; matN++; } };
    let rowN = 0;
    // The base every part hangs from: three rows of a turn and a place.
    const base = new Float64Array(12);
    const stand = (x, y, z, face, pitch = 0, roll = 0, big = 1) => {
        const s = Math.sin(face), c = Math.cos(face), sp = Math.sin(pitch), cp = Math.cos(pitch), sr = Math.sin(roll), cr = Math.cos(roll);
        // turn · pitch · roll, facing +z at 0
        base[0] = (c * cr + s * sp * sr) * big; base[1] = (-c * sr + s * sp * cr) * big; base[2] = s * cp * big; base[3] = x;
        base[4] = cp * sr * big; base[5] = cp * cr * big; base[6] = -sp * big; base[7] = y;
        base[8] = (-s * cr + c * sp * sr) * big; base[9] = (s * sr + c * sp * cr) * big; base[10] = c * cp * big; base[11] = z;
    };
    const posed = (from, n) => {
        for (let p = 0; p < n; p++) { const o = p * 16; for (let r = 0; r < 12; r += 4) { const a = base[r], b = base[r + 1], c = base[r + 2]; row(a * from[o] + b * from[o + 1] + c * from[o + 2], a * from[o + 4] + b * from[o + 5] + c * from[o + 6], a * from[o + 8] + b * from[o + 9] + c * from[o + 10], a * from[o + 12] + b * from[o + 13] + c * from[o + 14] + base[r + 3]); } }
    };
    const rested = (m, t) => {
        for (let p = 0; p < m.parts; p++) {
            const e = m.rest[p], turns = m.turns[p];
            if (!turns) { for (let r = 0; r < 12; r += 4) { const a = base[r], b = base[r + 1], c = base[r + 2]; row(a * e[0], b * e[1], c * e[2], a * e[3] + b * e[4] + c * e[5] + base[r + 3]); } continue; }
            // Turns about the upright line through its pivot.
            const q = m.raw.parts[p], s = e[0], sn = Math.sin(t * turns), cs = Math.cos(t * turns), px = q.pivot[0] * s, pz = q.pivot[2] * s, ax = q.at[0] * s, az = q.at[2] * s;
            for (let r = 0; r < 12; r += 4) { const a = base[r], b = base[r + 1], c = base[r + 2]; row((a * cs - c * sn) * s, b * s, (a * sn + c * cs) * s, a * (ax - cs * px - sn * pz) + b * e[4] + c * (az + sn * px - cs * pz) + base[r + 3]); }
        }
    };

    // ---------- What is remembered from frame to frame ----------
    let units = new Map(), builds = new Map(), nodes = new Map(), shots = new Map(), falling = [], stamp = 0, plants = [], near = { key: '', list: [] };
    let eyes = 0, focus = null, dots = [0, 0], dotsAt = null;
    const own = p => p < 0 ? NOBODY : p;
    // Seen through someone's eyes, a body right in front of them would fill the picture, so it thins out.
    const clear = (view, x, y, z) => eyes < .5 ? 1 : clamp((Math.hypot(x - view.cam.eye[0], y - view.cam.eye[1], z - view.cam.eye[2]) - .3) * 5, 0, 1);
    const markData = [], barData = [];
    const mark = (x, y, z, turn, w, d, sort, along, [r, g, b], a) => markData.push(x, y, z, turn, w, d, sort, along, r, g, b, a);
    const bright = SIDES.map(s => s.color.map(linear)), INK = [.82, .88, .95], RED = [1, .16, .07], GREEN = bright[0];

    function setWorld(state) {
        world = state;
        if (lost) return;
        terrain.set(state, me);
        units = new Map(); builds = new Map(); nodes = new Map(); shots = new Map(); falling = []; near.key = ''; lampKey = ''; dotsAt = null; auto = null;
        // Small growth all over the land, the same every time for the same map.
        plants = [];
        const { size, map } = state, span = Math.ceil(size / 16);
        for (let k = 0; k < span * span; k++) plants.push([]);
        for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
            const g = map.ground[j * size + i], kinds = grows[g];
            if (!kinds) continue;
            const thick = (hash(i >> 2, j >> 2, 61) * 1.1 + .35) * (g === 4 ? .5 : 1);
            for (let n = 0; n < 4; n++) {
                const h = hash(i * 5 + n, j, 62);
                if (h * 4 > kinds.all * 1.6 * thick) continue;
                let pick = hash(i * 5 + n, j, 63) * kinds.all, k = 0;
                while ((pick -= kinds.often[k]) > 0 && k < kinds.often.length - 1) k++;
                plants[(j >> 4) * span + (i >> 4)].push({ kind: kinds.names[k], look: Math.floor(hash(i * 5 + n, j, 64) * 4), x: i + hash(i * 5 + n, j, 65), z: j + hash(i * 5 + n, j, 66), tile: j * size + i, face: Math.floor(hash(i, j * 5 + n, 67) * 4) * Math.PI / 2, rare: hash(i * 5 + n, j, 68), seed: h });
            }
        }
    }

    function resize(w, h, dpr = 1) {
        cssW = Math.max(1, w); cssH = Math.max(1, h); wantDpr = dpr;
        const most = lost ? 4096 : Math.min(8192, gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096);
        deviceW = clamp(Math.round(cssW * dpr), 1, most); deviceH = clamp(Math.round(cssH * dpr), 1, most);
        if (canvas.width !== deviceW) canvas.width = deviceW;
        if (canvas.height !== deviceH) canvas.height = deviceH;
    }

    // Six planes, pointing inwards, from a matrix.
    const cage = (m, out) => {
        for (let i = 0; i < 6; i++) {
            const r = i >> 1, s = i & 1 ? -1 : 1, a = m[3] + s * m[r], b = m[7] + s * m[4 + r], c = m[11] + s * m[8 + r], d = m[15] + s * m[12 + r], l = Math.hypot(a, b, c) || 1;
            out[i * 4] = a / l; out[i * 4 + 1] = b / l; out[i * 4 + 2] = c / l; out[i * 4 + 3] = d / l;
        }
    };

    // The shadow map covers the land in view and no more. Its place moves in whole texels and its size in steps, so shadows stand still when the view pans.
    const light = new Float32Array(16), lightClip = new Float32Array(16);
    function aim(back, eye, cam) {
        const size = world.size, far = eyes > .5 ? LEVELS[level].reach : 120;
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        const add = (x, y, z) => { const a = x * ACROSS[0] + y * ACROSS[1] + z * ACROSS[2], b = x * ALONG[0] + y * ALONG[1] + z * ALONG[2]; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); };
        if (eyes > .5) {
            const fx = -cam.view[2], fz = -cam.view[10], l = Math.hypot(fx, fz) || 1, cx = eye[0] + fx / l * far * .72, cz = eye[2] + fz / l * far * .72;
            for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(cx + a * far * .8, eye[1], cz + b * far * .8);
        } else for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            const w = [0, 1, 2, 3].map(r => back[r] * sx + back[4 + r] * sy + back[8 + r] + back[12 + r]), d = [0, 1, 2].map(i => w[i] / w[3] - eye[i]), l = Math.hypot(...d);
            for (const h of [-.5, 5]) { const t = d[1] < -1e-6 ? Math.min((h - eye[1]) / d[1], far / l) : far / l; add(clamp(eye[0] + d[0] * Math.max(0, t), -2, size + 2), h, clamp(eye[2] + d[2] * Math.max(0, t), -2, size + 2)); }
        }
        const step = v => 1.09 ** Math.ceil(Math.log(Math.max(4, v)) / Math.log(1.09)), w = step((x1 - x0) / 2 + .6), h = step((y1 - y0) / 2 + .6), S = shadow.size;
        const tx = 2 * w / S, ty = 2 * h / S, cx = Math.round((x0 + x1) / 2 / tx) * tx, cy = Math.round((y0 + y1) / 2 / ty) * ty;
        const deep = 110, cz = (size / 2) * (MOON[0] + MOON[2]);
        for (let i = 0; i < 3; i++) { light[i * 4] = ACROSS[i] / (2 * w); light[i * 4 + 1] = ALONG[i] / (2 * h); light[i * 4 + 2] = -MOON[i] / (2 * deep); light[i * 4 + 3] = 0; }
        light[12] = .5 - cx / (2 * w); light[13] = .5 - cy / (2 * h); light[14] = .5 + cz / (2 * deep); light[15] = 1;
        for (let i = 0; i < 16; i++) lightClip[i] = i % 4 === 3 ? light[i] : light[i] * 2 - (i > 11 ? 1 : 0);
        cage(lightClip, lightPlanes);
        return Math.max(tx, ty);
    }

    // ---------- Gathering ----------
    // Is this thing on screen (1), only its shadow (2), or neither (0)?
    const where = (x, y, z, r) => seenBall(x, y, z, r) ? 1 : shadeBall(x, y, z, r) ? 2 : 0;

    function gatherNature(state, view, now, fine) {
        // Up close things show every corner; further off, plain blocks look the same. A little slack keeps them from changing back and forth.
        const eye = view.cam.eye, near_ = .0625 / (fine * .85);
        const shake = r => Math.max(0, 1 - (now - r.shakeAt) / .35);
        for (const n of state.nodes) {
            let r = nodes.get(n.id);
            if (!r) nodes.set(n.id, r = { left: n.left, shakeAt: -9, x: n.x + .5, z: n.z + .5, y: terrain.floor(n.x + .5, n.z + .5), kind: n.kind, look: n.look, seed: hash(n.id, 7), last: null, face: n.kind === 'tree' ? Math.floor(hash(n.id, 9) * 4) * Math.PI / 2 : 0, dx: n.kind === 'tree' ? (hash(n.id, 11) - .5) * .5 : 0, dz: n.kind === 'tree' ? (hash(n.id, 12) - .5) * .5 : 0 });
            r.stamp = stamp;
            if (n.left < r.left) r.shakeAt = now;
            r.left = n.left;
            if (!view.reveal && !terrain.met(r.x, r.z)) continue;
            const w = where(r.x, r.y + 1, r.z, 2.4);
            if (!w) continue;
            r.close = Math.hypot(r.x - eye[0], r.y - eye[1], r.z - eye[2]) < near_ * (r.close ? 1.06 : .94);
            const m = natureMesh(n.kind, n.look, stage(n.left / n.full), r.close);
            if (m.ready) r.last = m; else if (!r.last) { finishSoon(m); continue; }
            const g = m.ready ? m : r.last, k = shake(r), tree = n.kind === 'tree';
            r.y = terrain.floor(r.x + r.dx, r.z + r.dz);
            note(g, w, NOBODY, 0, 1, 1, 0, r.seed, n.kind === 'crystal' ? -.45 : 0, tree ? .0085 : n.kind === 'berry' ? .02 : 0, NATURE, r.y, g.height);
            stand(r.x + r.dx + (k ? Math.sin(now * 55) * .035 * k : 0), r.y, r.z + r.dz + (k ? Math.cos(now * 47) * .025 * k : 0), r.face, 0, k ? Math.sin(now * 40) * .025 * k : 0, tree ? .86 + r.seed * .28 : 1);
            rested(g, now);
        }
        for (const [id, r] of nodes) if (r.stamp !== stamp) { nodes.delete(id); if (r.last && terrain.view(r.x, r.z) > .3) falling.push({ sort: 'node', m: r.last, at: now, x: r.x + r.dx, y: r.y, z: r.z + r.dz, face: hash(id, 13) * 6.28, seed: r.seed, tree: r.kind === 'tree' }); }
    }

    function gatherClutter(state, now, cam, dense, fine) {
        const span = Math.ceil(state.size / 16), eye = cam.eye, far = eyes > .5 ? 26 : .046 / fine;      // from above, as far as it is worth a few pixels
        const show = (p, big, reach) => {
            const t = state.taken[p.tile], y = p.y ??= terrain.floor(p.x, p.z);
            // It grows out of the ground as it comes into reach, so nothing pops up.
            const k = Math.min(1, (reach - Math.hypot(p.x - eye[0], y - eye[1], p.z - eye[2])) * .5);
            if (k <= 0 || t && builds.has(t) || !seenBall(p.x, y, p.z, .6) || !terrain.met(p.x, p.z)) return;
            const m = clutterMesh(p.kind, p.look);
            if (!m.ready) return finishSoon(m);
            note(m, 1, NOBODY, 0, 1, 1, 0, p.seed, -.75, STILL.has(p.kind) ? 0 : .10, NATURE, y, m.height);
            stand(p.x, y, p.z, p.face, 0, 0, big * k * (p.kind === 'tuft' ? 1 - .38 * eyes : 1)); rested(m, now);      // at eye level it must not hide what walks in it
        };
        for (let j = 0; j < span; j++) for (let i = 0; i < span; i++) {
            const x = i * 16, z = j * 16;
            if (!inside(planes, x, -1, z, x + 16, 7, z + 16)) continue;
            for (const p of plants[j * span + i]) {
                if (p.rare <= dense) show(p, .8 + p.seed * .5, far * (1.25 - p.rare * .5));
            }
        }
        if (eyes < .5) return;
        // Close to the ground the grass grows thick around us.
        const key = `${Math.floor(eye[0])} ${Math.floor(eye[2])}`, size = state.size;
        if (near.key !== key) {
            near.key = key; near.list = [];
            const cx = Math.floor(eye[0]), cz = Math.floor(eye[2]);
            for (let j = -11; j <= 11; j++) for (let i = -11; i <= 11; i++) {
                const a = cx + i, b = cz + j, d = Math.hypot(i, j);
                if (a < 0 || b < 0 || a >= size || b >= size || d > 11.5 || state.map.ground[b * size + a] !== 0) continue;
                for (let n = 0, all = 7 * (1.15 - d / 11); n < all; n++) {
                    const s = a * 13 + n, h = hash(s, b, 70);
                    near.list.push({ kind: 'tuft', look: Math.floor(hash(s, b, 71) * 4), x: a + hash(s, b, 72), z: b + hash(s, b, 73), tile: b * size + a, face: Math.floor(h * 4) * Math.PI / 2, rare: hash(s, b, 74), seed: h });
                }
            }
        }
        for (const p of near.list) if (p.rare <= dense) show(p, .55 + p.seed * .5, 11.5);
    }

    function gatherBuildings(state, view, now) {
        const { me } = view; let key = '';
        for (const b of state.buildings) {
            let r = builds.get(b.id);
            const cx = b.x + b.size / 2, cz = b.z + b.size / 2;
            if (!r) {
                let y = -9, low = 99;
                for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { const f = terrain.floor(b.x + .06 + (b.size - .12) * i / 4, b.z + .06 + (b.size - .12) * j / 4); y = Math.max(y, f); low = Math.min(low, f); }
                builds.set(b.id, r = { x: cx, z: cz, y, low, seed: hash(b.id, 5), last: null, type: b.type, p: b.p, size: b.size, hp: b.hp, done: b.done, flash: -9 });
                terrain.pave(b);
            }
            r.stamp = stamp;
            // Buildings of others are remembered once seen, as they were then; until that day nobody knows they are there.
            r.known = b.p === me || view.reveal || b.known >> me & 1;
            r.view = b.p === me || view.reveal || terrain.view(cx, cz) > .1 || terrain.view(b.x + .5, b.z + .5) > .1 || terrain.view(b.x + b.size - .5, b.z + b.size - .5) > .1;
            if (!r.known) continue;
            if (r.view || !r.last) {
                if (b.hp < r.hp) r.flash = now;
                r.hp = b.hp; r.age = b.age; r.done += (b.done - r.done) * Math.min(1, view.dt * 6); if (b.done >= 1) r.done = 1;
            }
            const m = latest(a => buildingMesh(b.type, a, b.id), r.age) || r.last;
            if (!m) continue;
            r.last = m; r.height = m.height;
            if (r.done >= 1) key += b.id + m.key;
            const w = where(cx, r.y + m.height / 2, cz, m.reach);
            if (!w) continue;
            const flash = Math.max(0, 1 - (now - r.flash) / .16) * .35;
            note(m, w, own(b.p), flash, 1, r.done, r.done >= 1 ? clamp(1 - r.hp / b.max, 0, 1) : 0, r.seed, b.type === 'beacon' && state.players[b.p].beacon ? .8 : 0, 0, BUILDING, r.low, m.height + (r.y - r.low));
            stand(cx, r.y, cz, 0); rested(m, now);
        }
        for (const [id, r] of builds) if (r.stamp !== stamp) { builds.delete(id); if (r.last && r.known && r.view) falling.push({ sort: 'building', m: r.last, at: now, x: r.x, y: r.y, z: r.z, low: r.low, seed: r.seed, p: r.p, done: r.done }); }
        if (key !== lampKey) { lampKey = key; relight(); }
    }

    // Lamps don't move, so their light is laid on a map of the land once and only redone when a building comes or goes.
    function relight() {
        const all = [];
        for (const r of builds.values()) if (r.known && r.done >= 1 && r.last) for (const [x, , z] of r.last.raw.lamps || []) all.push(r.x + x, r.z + z, 2.9, 1.15, 1, .60, .27, 1);
        const n = world.size * 4;
        if (!lampMap || lampMap.size !== n) { if (lampMap) { gl.deleteTexture(lampMap.t); gl.deleteFramebuffer(lampMap.f); } const t = half ? texture(n, n, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, true) : texture(n, n, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true); lampMap = { t, f: frameOf([t]), size: n }; }
        gl.bindFramebuffer(gl.FRAMEBUFFER, lampMap.f); gl.viewport(0, 0, n, n); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        if (!all.length) return;
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        use(program('lamp')); set('uSize', world.size);
        gl.bindVertexArray(lampVao); gl.bindBuffer(gl.ARRAY_BUFFER, lampBuffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all), gl.STATIC_DRAW);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, all.length / 8);
        gl.disable(gl.BLEND);
    }

    const poseOut = new Float32Array(16 * 64), doing = {};
    // What a worker is busy with, so the right tool comes out.
    const jobOf = (state, u) => {
        const id = u.blow?.id || u.task && u.task.id || u.target;
        const n = nodes.get(id); if (n) return n.kind;
        const b = builds.get(id); return b ? b.type : 'tree';
    };
    function gatherUnits(state, view, now) {
        const { me, k, dt } = view, t = state.t + k;
        for (const u of state.units) {
            let r = units.get(u.id);
            const x = lerp(u.px ?? u.x, u.x, k), z = lerp(u.pz ?? u.z, u.z, k), face = lerpAngle(u.pface ?? u.face, u.face, k), land = terrain.floor(x, z), fly = UNITS[u.line].fly || 0;
            if (!r) units.set(u.id, r = { x, z, y: Math.max(land, fly ? 0 : -9) + fly, face, phase: hash(u.id, 3), bank: 0, turn: 0, pitch: 0, seed: hash(u.id, 4), anim: u.anim, was: u.anim, wasAt: -9, last: null, p: u.p, line: u.line, hp: u.hp, show: 0 });
            r.stamp = stamp;
            const moved = Math.hypot(x - r.x, z - r.z), spin = wrap(face - r.face);
            if (moved > 3) { r.y = land + fly; }
            r.x = x; r.z = z; r.face = face; r.age = state.players[u.p].age; r.hp = u.hp;
            // Feet follow the steps of the land softly; wings lean into a turn.
            r.y += ((fly ? Math.max(land, 0) + fly : land) - r.y) * Math.min(1, dt * (fly ? 2.5 : 16));
            r.bank += (clamp(dt > 0 ? spin / dt * .28 : 0, -.7, .7) - r.bank) * Math.min(1, dt * 6);
            if (u.anim !== r.anim) { r.was = r.anim; r.anim = u.anim; }
            const visible = u.p === me || view.reveal || terrain.view(x, z) > .35;
            r.show += ((visible ? 1 : 0) - r.show) * Math.min(1, dt * 9); if (dt === 0 || view.still) r.show = visible ? 1 : 0;
            r.visible = visible;
            const m = latest(a => unitMesh(u.line, a), r.age) || r.last;
            if (!m) continue;
            r.last = m; r.height = m.height;
            const speed = at(UNITS[u.line].speed, r.age);
            r.phase += moved / (m.raw.stride || stride(speed));
            if (!fly && moved > .001 && visible && terrain.view(x, z) > .5) terrain.tread(x, z, .7, moved * .010, .62);
            if (u.id === view.hidden || r.show < .02) continue;
            const w = where(x, r.y + m.height / 2, z, m.reach);
            if (!w) continue;
            // Long things lie along the slope they stand on.
            if (UNITS[u.line].class === 'fast' || UNITS[u.line].class === 'siege') { const s = Math.sin(face) * .45, c = Math.cos(face) * .45; r.pitch += (Math.atan2(terrain.floor(x - s, z - c) - terrain.floor(x + s, z + c), .9) * .8 - r.pitch) * Math.min(1, dt * 7); }
            const foe = u.target ? units.get(u.target) || builds.get(u.target) : null;
            r.turn += ((foe && u.anim === 'attack' ? clamp(wrap(angle(foe.x - x, foe.z - z) - face), -1.4, 1.4) : 0) - r.turn) * Math.min(1, dt * 8);
            doing.line = u.line; doing.anim = u.anim; doing.t = Math.max(0, (t - u.animAt) / TICK); doing.phase = r.phase % 1; doing.seed = r.seed; doing.speed = speed; doing.carry = u.carry; doing.dead = 0;
            doing.was = r.was; doing.moving = u.anim === 'attack' && moved > .002; doing.bank = r.bank; doing.turn = r.turn; doing.eyes = false; doing.job = u.anim === 'gather' ? jobOf(state, u) : u.anim === 'build' ? 'build' : ''; doing.now = now;
            const out = pose(m.raw, doing, poseOut), flash = u.hurtAt ? Math.max(0, 1 - (t - u.hurtAt) / 3.5) * .18 : 0;      // a blink, never enough to hide whose they are
            note(m, w, own(u.p), flash, r.show * clear(view, x, r.y + m.height * .7, z), 1, clamp(1 - u.hp / u.max, 0, 1), r.seed, u.rally > state.t ? .8 : 0, 0, UNIT, fly ? r.y - fly : land, m.height);
            stand(x, r.y, z, face, r.pitch, fly ? -r.bank : 0); posed(out, m.parts);
        }
        for (const [id, r] of units) if (r.stamp !== stamp) { units.delete(id); if (r.last && r.visible && r.hp !== undefined) falling.push({ sort: 'unit', m: r.last, at: now, x: r.x, y: r.y, z: r.z, face: r.face, seed: r.seed, p: r.p, line: r.line, age: r.age }); }
    }

    function gatherFalling(view, now) {
        const kept = [];
        for (const f of falling) {
            const age = now - f.at, lasts = f.sort === 'unit' ? DYING : f.sort === 'building' ? FALLING : FELLED;
            if (age > lasts || age < 0) continue;
            kept.push(f);
            const k = age / lasts, w = where(f.x, f.y + .5, f.z, f.m.reach);
            if (!w) continue;
            if (f.sort === 'unit') {
                const fly = UNITS[f.line].fly || 0, land = terrain.floor(f.x, f.z), air = Math.min(age, 1.1), drop = fly ? Math.max(land, f.y - fly * (air / 1.1) ** 2) : f.y;
                doing.line = f.line; doing.anim = 'idle'; doing.was = 'idle'; doing.t = age; doing.phase = 0; doing.seed = f.seed; doing.speed = 0; doing.carry = null; doing.dead = Math.max(.001, k); doing.job = ''; doing.moving = false; doing.bank = 0; doing.turn = 0; doing.eyes = false; doing.now = now;
                const out = pose(f.m.raw, doing, poseOut);
                note(f.m, w, own(f.p), Math.max(0, .24 - age * 1.5), (k > .8 ? (1 - k) * 5 : 1) * clear(view, f.x, drop + .5, f.z), 1, .8, f.seed, -1, 0, UNIT, land, f.m.height);
                stand(f.x, drop, f.z, f.face + (fly ? air * 2.4 : 0), fly ? Math.min(.9, air * 1.1) : 0, fly ? air * 1.3 : 0); posed(out, f.m.parts);
            } else if (f.sort === 'building') {
                // It shudders, goes down into its own dust, and comes apart as it goes.
                const down = smooth(k * k) * (f.m.height + .4), wild = (1 - k) * .05;
                note(f.m, w, own(f.p), 0, k > .45 ? 1 - (k - .45) / .55 : 1, f.done, .9, f.seed, -.6, 0, BUILDING, f.low - 9, f.m.height + 9);
                stand(f.x + Math.sin(now * 61) * wild, f.y - down, f.z + Math.cos(now * 53) * wild, Math.sin(f.seed * 9) * .05 * k, Math.sin(f.seed * 40) * .14 * k, Math.cos(f.seed * 40) * .14 * k); rested(f.m, now);
            } else {
                const lean = f.tree ? Math.min(1, (age / .95) ** 2.4) * 1.5 : 0, settle = f.tree && age > .95 ? Math.sin((age - .95) * 16) * .05 * Math.max(0, 1 - (age - .95) * 4) : 0;
                note(f.m, w, NOBODY, 0, k > .62 ? (1 - k) / .38 : 1, 1, 0, f.seed, 0, 0, NATURE, f.y - 9, f.m.height);
                stand(f.x, f.y + (f.tree ? 0 : -k * .5), f.z, f.face, lean - settle, 0, .86 + f.seed * .28); rested(f.m, now);
            }
        }
        falling = kept;
    }

    function gatherThings(state, view, now) {
        const { me, k } = view;
        for (const s of state.shots) {
            let r = shots.get(s.id);
            if (!r) shots.set(s.id, r = { x: s.sx, y: s.sy, z: s.sz, px: s.sx, py: s.sy, pz: s.sz, t: s.t - 1 });
            r.stamp = stamp;
            if (s.t !== r.t) { r.px = r.x; r.py = r.y; r.pz = r.z; r.x = s.x; r.y = s.y; r.z = s.z; r.t = s.t; }
            const x = lerp(r.px, r.x, k), y = lerp(r.py, r.y, k), z = lerp(r.pz, r.z, k), dx = r.x - r.px, dy = r.y - r.py, dz = r.z - r.pz;
            if (s.p !== me && !view.reveal && terrain.view(x, z) < .3) continue;
            const m = thingMesh((SHOTS[s.line] || SHOTS.foot)[s.age ?? state.players[s.p].age]);
            if (!m.ready) { finishSoon(m); continue; }
            const w = where(x, y, z, 1);
            if (!w) continue;
            note(m, w, own(s.p), 0, 1, 1, 0, .5, .4, 0, THING, y, .2);
            stand(x, y, z, angle(dx, dz), -Math.atan2(dy, Math.hypot(dx, dz) || 1e-6), 0); rested(m, now);
        }
        for (const [id, r] of shots) if (r.stamp !== stamp) shots.delete(id);
        // Where new units of a chosen building go.
        for (const id of view.selected || []) {
            const b = state.buildings.find(o => o.id === id);
            if (!b || b.p !== me || !b.rally) continue;
            const { x, z } = b.rally, y = terrain.floor(x, z), m = thingMesh('flag'), cx = b.x + b.size / 2, cz = b.z + b.size / 2, dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz);
            if (m.ready) { note(m, where(x, y + 1, z, 1.6) || 1, own(me), 0, 1, 1, 0, .3, 0, 0, THING, y, 2); stand(x, y, z, 0, 0, 0, .8); rested(m, now); } else finishSoon(m);
            mark(x, y, z, 0, .32, .32, 0, 0, GREEN, .8);
            if (l > b.size / 2 + .6) { const from = b.size * .5 + .2, half_ = (l - from) / 2; mark(cx + dx / l * (from + half_), (y + terrain.floor(cx, cz)) / 2, cz + dz / l * (from + half_), angle(dx, dz), .12, half_, 4, 0, GREEN, .8); }
        }
        const g = view.ghost;
        if (g) {
            const b = BUILDINGS[g.type], n = b.size, cx = g.x + n / 2, cz = g.z + n / 2, m = latest(a => buildingMesh(g.type, a, 0), state.players[me].age);
            let y = -9; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) y = Math.max(y, terrain.floor(g.x + .06 + (n - .12) * i / 4, g.z + .06 + (n - .12) * j / 4));
            if (m) { note(m, 1, PLANNED, 0, 1, 1, 0, .2, 0, 0, GHOST, y, m.height); stand(cx, y, cz, 0); rested(m, now); }
            mark(cx, y, cz, 0, n / 2, n / 2, 2, 0, g.ok ? GREEN : RED, .85);
            if (b.range && at(b.range, state.players[me].age)) mark(cx, y, cz, 0, at(b.range, state.players[me].age) + n / 2, at(b.range, state.players[me].age) + n / 2, 5, 0, g.ok ? GREEN : RED, .55);
        }
    }

    // What the unit whose eyes we look through holds before them, and its shadow on the ground.
    function gatherHands(state, view, now, cam) {
        const u = state.units.find(o => o.id === view.hidden), r = u && units.get(u.id), m = r && r.last;
        if (!m) return;
        const t = state.t + view.k, g = grip(m.raw), fly = UNITS[u.line].fly || 0;
        Object.assign(doing, { line: u.line, anim: u.anim, t: Math.max(0, (t - u.animAt) / TICK), phase: r.phase % 1, seed: r.seed, speed: at(UNITS[u.line].speed, r.age), carry: u.carry, dead: 0, was: r.was, moving: false, bank: r.bank, turn: 0, job: u.anim === 'gather' ? jobOf(state, u) : u.anim === 'build' ? 'build' : '', now, eyes: false });
        note(m, 2, own(u.p), 0, 1, 1, 0, r.seed, 0, 0, UNIT, r.y - fly, m.height);
        stand(r.x, r.y, r.z, r.face, r.pitch, 0); posed(pose(m.raw, doing, poseOut), m.parts);
        if (!g.parts.length) return;
        doing.eyes = true;
        const out = pose(m.raw, doing, poseOut), v = cam.view, e = cam.eye, [ox, oy, oz] = g.offset;
        m.raw.parts.forEach((p, i) => { if (!g.parts.includes(p.name)) out.fill(0, i * 16, i * 16 + 16); });
        // Hands trail a little behind the eyes when they turn, and are held lower and further off than they really are, so they frame the view and don't fill it.
        const yaw = Math.atan2(-v[2], -v[10]);
        r.lag = clamp((r.lag ?? 0) + wrap(yaw - (r.yaw ?? yaw)), -.12, .12) * Math.exp(-view.dt * 9); r.yaw = yaw;
        for (let a = 0; a < 3; a++) {
            const right = v[a * 4], up = v[a * 4 + 1], ahead = -v[a * 4 + 2], o = a * 4;
            base[o] = -right; base[o + 1] = up; base[o + 2] = ahead; base[o + 3] = e[a] + right * (ox + r.lag * .8) - up * (oy + .10) + ahead * (.19 - oz);
        }
        note(m, 1, own(u.p), u.hurtAt ? Math.max(0, 1 - (t - u.hurtAt) / 3.5) * .15 : 0, 1, 1, 0, r.seed, 0, 0, HANDS, r.y - 9, m.height); posed(out, m.parts);
    }

    // Rings, brackets, bars and the marks of orders.
    function gatherMarks(state, view, now, screen) {
        const { me } = view, chosen = view.selected || new Set();
        for (const u of state.units) {
            const r = units.get(u.id);
            if (!r || !r.last || !r.visible || u.id === view.hidden || !seenBall(r.x, r.y, r.z, 1.4)) continue;
            const d = UNITS[u.line], fly = d.fly || 0, land = r.y - fly, size = d.body, on = chosen.has(u.id), over = view.hover === u.id;
            // A little shade under everyone, touched with their colour, so nobody floats and nobody is mistaken for another.
            const c = bright[u.p];
            mark(r.x, land, r.z, 0, size * 1.9, size * 1.9, 6, fly ? .3 : .42, c, fly ? .05 : .075);
            if (on || over) mark(r.x, land, r.z, 0, size + .17, size + .17, 0, 0, u.p === me ? bright[me] : c, on ? 1 : .55);
            if (u.line === 'commander' && !on) mark(r.x, land, r.z, 0, size + .22, size + .22, 5, 0, c, .35);
            if (on || over || (u.hp < u.max && u.hurtAt && state.t - u.hurtAt < TICK * 5)) bar(screen, r.x, r.y + r.height + (fly ? .1 : .14), r.z, u.hp / u.max, u.line === 'commander' ? 11 : clamp(Math.round(u.max / 34) + 3, 5, 11), c, on || over, 0);
        }
        for (const b of state.buildings) {
            const r = builds.get(b.id);
            if (!r || !r.known || !r.last) continue;
            const on = chosen.has(b.id), over = view.hover === b.id, c = bright[b.p], n = b.size / 2;
            if (on || over) {
                mark(r.x, r.y, r.z, 0, n + .22, n + .22, 1, 0, c, on ? 1 : .55);
                const reach = at(BUILDINGS[b.type].range, b.age ?? 0);
                if (on && reach && b.done >= 1) mark(r.x, r.y, r.z, 0, reach + n, reach + n, 5, 0, c, .4);
            }
            const building = b.done < 1 && b.p === me;
            if (r.view && (on || over || building || (b.hp < b.max && b.hurtAt && state.t - b.hurtAt < TICK * 6))) bar(screen, r.x, r.y + r.height * (building ? Math.max(.25, r.done) : 1) + .25, r.z, building ? b.done : b.hp / b.max, 8 + b.size * 4, building ? INK : c, on || over, building ? 1 : 0);
        }
        for (const id of view.hover && !units.has(view.hover) && !builds.has(view.hover) ? [view.hover] : []) { const r = nodes.get(id); if (r) mark(r.x, r.y, r.z, 0, .62, .62, 0, 0, INK, .6); }
        for (const id of chosen) { const r = nodes.get(id); if (r) mark(r.x, r.y, r.z, 0, .62, .62, 0, 0, INK, .9); }
        for (const m of view.marks || []) {
            const age = now - m.at;
            if (age < 0 || age > .8) continue;
            const c = m.kind === 'attack' ? RED : m.kind === 'rally' ? INK : GREEN;
            mark(m.x, terrain.floor(m.x, m.z), m.z, view.still ? 0 : Math.PI / 4, .62, .62, 3, view.still ? .5 : smooth(age / .45), c, clamp((.8 - age) / .3, 0, 1));
        }
    }
    // A bar is a row of little cells, set on whole fine pixels.
    const box = (x, y, w, h, [r, g, b], a) => barData.push(x, y, w, h, r, g, b, a);
    const DIM = [.03, .04, .05];
    function bar(screen, x, y, z, share, cells, color, strong, sort) {
        const s = screen(x, y, z);
        if (!s || s[2] < .02) return;
        const w = cells * 3 - 1, left = Math.round(s[0] - w / 2), top = Math.round(s[1]) - 3, on = Math.max(share > 0 ? 1 : 0, Math.round(share * cells)), a = strong ? 1 : .85;
        const tint = sort ? color.map(v => v ** .4545) : share > .3 ? color.map(v => v ** .4545) : [1, .32, .2];
        box(left - 1, top - 1, w + 2, 4, DIM, .62 * a);
        for (let i = 0; i < cells; i++) box(left + i * 3, top, 2, 2, i < on ? tint : [.30, .34, .38], i < on ? a : .42 * a);
    }

    // ---------- Drawing ----------
    // Set down what was gathered: one list for every model, first what is on screen, then what only throws a shadow.
    function pack() {
        listN = 0;
        for (const m of active) {
            const a = m.main.length, b = m.others ? m.others.length : 0;
            if ((listN + a + b) > list.length) { const c = new Float32Array(Math.max(list.length * 2, listN + a + b)); c.set(list); list = c; }
            m.from = listN; list.set(m.main, listN); listN += a; if (b) { list.set(m.others, listN); listN += b; }
            m.n = a / FLOATS; m.all = (a + b) / FLOATS; m.main.length = 0; if (b) m.others.length = 0;
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, instances); gl.bufferData(gl.ARRAY_BUFFER, list.subarray(0, Math.max(FLOATS, listN)), gl.STREAM_DRAW);
        const rows = Math.max(1, Math.ceil(matN * 3 / ROWS));
        if (mats.length < rows * ROWS * 4) { const b = new Float32Array(rows * ROWS * 4); b.set(mats); mats = b; }
        gl.activeTexture(gl.TEXTURE0 + slot.tMat);
        if (matMap.rows < rows) {
            if (matMap.t) gl.deleteTexture(matMap.t);
            matMap.rows = Math.max(8, rows + (rows >> 1)); matMap.t = texture(ROWS, matMap.rows, gl.RGBA32F, gl.RGBA, gl.FLOAT, false);
        }
        gl.bindTexture(gl.TEXTURE_2D, matMap.t);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ROWS, rows, gl.RGBA, gl.FLOAT, mats, 0);
    }
    const drawModel = (m, n, plain) => {
        if (!n) return;
        const count = plain ? m.plainQuads : m.quads, o = m.from * 4;
        gl.bindBuffer(gl.ARRAY_BUFFER, plain ? m.plain : m.buffer);
        gl.vertexAttribPointer(0, 4, gl.UNSIGNED_BYTE, false, 8, 0); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, false, 8, 4);
        gl.bindBuffer(gl.ARRAY_BUFFER, instances);
        for (let i = 0; i < 3; i++) gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, FLOATS * 4, o + i * 16);
        gl.drawElementsInstanced(gl.TRIANGLES, count * 6, gl.UNSIGNED_INT, 0, n);
        stats.draws++; stats.tris += count * 2 * n;
    };
    const full = () => { gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); stats.draws++; stats.tris++; };

    // Quality looks after itself when it is asked to: down soon when frames are late, up again only after a long quiet spell, and never back to what has failed twice.
    function choose(asked) {
        if (asked !== 'auto' && asked !== undefined && asked !== null) { auto = null; return clamp(asked | 0, 0, 2); }
        const t = performance.now();
        if (!auto) auto = { at: t, slow: 16, level: Math.min(cssW, cssH) < 620 ? 1 : level, since: t, failed: [0, 0, 0] };
        const gap = t - auto.at; auto.at = t;
        if (gap > 250) { auto.since = t; return auto.level; }                  // the tab was away
        auto.slow += (gap - auto.slow) * .04;
        // A screen that only asks for 30 frames a second is not our doing, and drawing less would not help.
        const calm = t - auto.since, idle = stats.gpu !== undefined && stats.gpu + stats.ms < 14;
        if (auto.slow > 25 && !idle && calm > 2200 && auto.level > 0) { auto.failed[auto.level]++; auto.level--; auto.since = t; auto.slow = 18; }
        else if (auto.slow < 17.6 && calm > 14000 * (1 + 3 * (auto.failed[auto.level + 1] || 0)) && auto.level < 2 && auto.failed[auto.level + 1] < 2) { auto.level++; auto.since = t; auto.slow = 17; }
        return auto.level;
    }

    // The page's dots go along with the land when the view moves, a whole fine pixel at a time.
    function drift(screen) {
        const p = dotsAt && screen(dotsAt[0], 0, dotsAt[1]);
        if (p && Math.abs(p[0] - dotsAt[2]) < W && Math.abs(p[1] - dotsAt[3]) < H) { dots[0] -= p[0] - dotsAt[2]; dots[1] -= p[1] - dotsAt[3]; }
        const q = screen(focus[0], 0, focus[1]);
        dotsAt = q ? [focus[0], focus[1], q[0], q[1]] : null;
    }

    function frame(view) {
        if (lost || dead || !world) return;
        const begun = performance.now(), { state, cam } = view, now = view.now, dt = clamp(view.dt ?? 1 / 60, 0, .1);
        if (state !== world || view.me !== me) { me = view.me; setWorld(state); }
        level = choose(view.quality); stats.quality = level; stats.draws = stats.tris = 0;
        if (!fit()) return;
        const q = LEVELS[level], time = view.still ? 0 : now;
        stamp++;
        if (jobs.length || terrain.waiting) { labour(3); if (!jobs.length) terrain.work(2); }
        if (clock && !timer) { timer = gl.createQuery(); timer.at = 'open'; gl.beginQuery(clock.TIME_ELAPSED_EXT, timer); timer.open = true; }

        eyes += ((cam.mode === 'eyes' ? 1 : 0) - eyes) * (view.still ? 1 : 1 - Math.exp(-dt * 5)); if (Math.abs(eyes - (cam.mode === 'eyes' ? 1 : 0)) < .01) eyes = cam.mode === 'eyes' ? 1 : 0;

        // The fine pixels may stick out past the edge of the screen; the picture must not stretch with them.
        const both = new Float32Array(cam.both), sx = deviceW / (W * pixel), sy = deviceH / (H * pixel);
        for (let c = 0; c < 4; c++) { both[c * 4] = both[c * 4] * sx + both[c * 4 + 3] * (sx - 1); both[c * 4 + 1] = both[c * 4 + 1] * sy + both[c * 4 + 3] * (1 - sy); }
        const back = invert(both);
        if (!back) return;
        cage(both, planes);
        focus = [cam.x, cam.z];
        const screen = (x, y, z) => { const w = both[3] * x + both[7] * y + both[11] * z + both[15]; return w <= 0 ? null : [((both[0] * x + both[4] * y + both[8] * z + both[12]) / w * .5 + .5) * W, (.5 - (both[1] * x + both[5] * y + both[9] * z + both[13]) / w * .5) * H, w]; };

        terrain.update(state, me, view.still ? 1 : dt, now, view.reveal);
        const texel = aim(back, cam.eye, cam), fine = 2 / (cam.proj[5] * H), deep = Math.hypot(cam.eye[0] - cam.x, cam.eye[1] - terrain.floor(cam.x, cam.z), cam.eye[2] - cam.z);

        // Gather.
        matN = rowN = 0; active.clear(); markData.length = barData.length = 0;
        gatherNature(state, view, now, fine); gatherBuildings(state, view, now); gatherUnits(state, { ...view, dt }, now); gatherFalling(view, now); gatherThings(state, view, now);
        gatherClutter(state, time, cam, q.clutter, fine); gatherMarks(state, view, now, screen);
        if (eyes > .6 && view.hidden) gatherHands(state, { ...view, dt }, now, cam);
        pack();

        // What every program needs to know.
        const F = frameData; F.set(both, 0); F.set(back, 16); F.set(light, 32);
        const fx = view.fx, lights = fx && fx.lights ? (fx.lights.length > q.lights ? fx.lights.slice().sort((a, b) => Math.hypot(a.x - focus[0], a.z - focus[1]) - Math.hypot(b.x - focus[0], b.z - focus[1])).slice(0, q.lights) : fx.lights) : [];
        F.set([cam.eye[0], cam.eye[1], cam.eye[2], fine, ...MOON, texel, world.size, time % 4096, eyes, lights.length, 1 / shadow.size, view.still ? 0 : 1, 0, 0], 48);
        lights.forEach((l, i) => F.set([l.x, l.y, l.z, l.reach, l.r, l.g, l.b, 0], 64 + i * 8));
        for (let i = 0; i < 4; i++) F.set([...bright[i], 1], 64 + 96 + i * 4);
        F.set([.16, .18, .20, 1, ...(view.ghost && !view.ghost.ok ? RED : GREEN), 1], 64 + 96 + 16);
        gl.bindBuffer(gl.UNIFORM_BUFFER, frameBlock); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, F);

        const t = targets, p = terrain.pictures;
        bind('tNoise', noiseMap); bind('tFloor', p.floor); bind('tShape', p.shape); bind('tGround', p.ground); bind('tOwner', p.owner); bind('tWear', p.wear); bind('tSight', p.sight); bind('tMat', matMap.t);
        for (const n of ['tShadow', 'tLamp', 'tDepth', 'tData', 'tColor', 'tShade', 'tGlow', 'tFrom']) bind(n, null);

        // 1. Shadows.
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.f); gl.viewport(0, 0, shadow.size, shadow.size);
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        use(program('land', { SHADOW: 1 })); terrain.draw(lightPlanes, stats);
        use(program('model', { SHADOW: 1 })); gl.bindVertexArray(modelVao);
        for (const m of active) if (m.key[0] !== 'c') drawModel(m, m.all, true);
        gl.disable(gl.POLYGON_OFFSET_FILL);
        bind('tShadow', shadow.t); bind('tLamp', lampMap ? lampMap.t : null);

        // 2. The scene, front things first.
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.scene); gl.viewport(0, 0, t.w, t.h);
        gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [.5, .5, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
        const paint = program('model', variants(level));
        use(paint); gl.bindVertexArray(modelVao);
        for (const m of active) if (m.sort !== UNIT) { if (m.sort === BUILDING) gl.disable(gl.CULL_FACE); drawModel(m, m.n); if (m.sort === BUILDING) gl.enable(gl.CULL_FACE); }
        use(program('land', variants(level))); set('uBorder', Math.max(1, Math.round(fine * deep * 16 * 1.7))); terrain.draw(planes, stats);
        // Units hidden behind things still show, as a pattern of dots in their colour.
        if (eyes < .5) {
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]); gl.depthFunc(gl.GREATER); gl.depthMask(false);
            use(program('model', { SILHOUETTE: 1, GRID: q.samples - 1 })); gl.bindVertexArray(modelVao);
            for (const m of active) if (m.sort === UNIT) drawModel(m, m.n);
            gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
        }
        use(paint); gl.bindVertexArray(modelVao);
        for (const m of active) if (m.sort === UNIT) drawModel(m, m.n);
        if (fx && fx.count) {
            use(program('loose', { TAPS: 1 })); gl.bindVertexArray(looseVao); gl.disable(gl.CULL_FACE);
            gl.bindBuffer(gl.ARRAY_BUFFER, looseBuffer); gl.bufferData(gl.ARRAY_BUFFER, fx.points.subarray(0, fx.count * 8), gl.STREAM_DRAW);
            gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, fx.count); stats.draws++; stats.tris += fx.count * 12;
        }
        gl.disable(gl.CULL_FACE);
        if (eyes > .01) { use(program('sky')); set('uScreen', t.w, t.h); full(); }
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);      // alpha holds glow, and water has none
        use(program('water', variants(level))); set('uLevel', LEVEL); terrain.pour(stats);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);

        // 3. Marks on the ground.
        gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.ink); bind('tDepth', t.depth); bind('tData', t.data);
        if (markData.length) {
            use(program('decal')); set('uScreen', t.w, t.h); gl.cullFace(gl.FRONT);
            gl.bindVertexArray(markVao); gl.bindBuffer(gl.ARRAY_BUFFER, markBuffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(markData), gl.STREAM_DRAW);
            gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, markData.length / 12); stats.draws++; stats.tris += markData.length;
            gl.cullFace(gl.BACK);
        }
        gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);

        // 4. Soft shade, glow, and settling into fine pixels.
        const lens = () => set('uLens', cam.proj[10], cam.proj[14], q.samples);
        if (q.steps) {
            gl.viewport(0, 0, W, H);
            gl.bindFramebuffer(gl.FRAMEBUFFER, t.shading[0]); use(program('shade', { STEPS: q.steps })); lens(); set('uView', 1 / cam.proj[0], 1 / cam.proj[5], lerp(.55, .34, eyes), lerp(22, 34, eyes)); set('uSize', W, H); full();
            gl.bindFramebuffer(gl.FRAMEBUFFER, t.shading[1]); bind('tFrom', t.shade[0]); use(program('even')); lens(); full();
            bind('tShade', t.shade[1]);
        }
        t.glow.forEach((g, i) => {
            const from = i ? t.glow[i - 1] : { t: t.color, w: t.w, h: t.h };
            gl.bindFramebuffer(gl.FRAMEBUFFER, g.f); gl.viewport(0, 0, g.w, g.h); bind('tFrom', from.t);
            use(i ? program('shrink') : program('shrink', { FIRST: 1 })); set('uStep', 1 / from.w, 1 / from.h); set('uSize', g.w, g.h); full();
        });
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(program('swell'));
        for (let i = t.glow.length - 2; i >= 0; i--) { const g = t.glow[i], from = t.glow[i + 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, g.f); gl.viewport(0, 0, g.w, g.h); bind('tFrom', from.t); set('uStep', 1 / from.w, 1 / from.h); set('uSize', g.w, g.h); set('uGain', .74); full(); }
        gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.last); gl.viewport(0, 0, W, H); bind('tColor', t.color); bind('tGlow', t.glow[0].t);
        use(program('settle', q.steps ? { SS: q.samples, SHADE: 1 } : { SS: q.samples })); lens(); drift(screen);
        set('uGrid', Math.round(dots[0]), Math.round(dots[1]), Math.max(4, Math.round(16 * wantDpr / pixel))); set('uHaze', lerp(deep * 1.05, 11, eyes), lerp(.55 / deep, .024, eyes), .30); set('uTone', lerp(.030, .026, eyes), lerp(.042, .038, eyes), lerp(.064, .060, eyes)); set('uSize', W, H); full();

        // 5. Bars, then the screen.
        if (barData.length) {
            gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            use(program('flat_')); set('uSize', W, H); gl.bindVertexArray(flatVao); gl.bindBuffer(gl.ARRAY_BUFFER, barBuffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(barData), gl.STREAM_DRAW);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, barData.length / 8); stats.draws++; stats.tris += barData.length / 4; gl.disable(gl.BLEND);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, deviceW, deviceH); bind('tFrom', t.fine);
        use(program('show')); gl.uniform3i(place('uPixel'), pixel, deviceH, H); set('uGap', pixel > 2 ? .075 : 0, clamp(cam.fade || 0, 0, 1)); full();
        gl.bindVertexArray(null);
        if (timer && timer.open) { gl.endQuery(clock.TIME_ELAPSED_EXT); timer.open = false; }
        else if (timer && gl.getQueryParameter(timer, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(clock.GPU_DISJOINT_EXT)) stats.gpu = lerp(stats.gpu ?? 0, gl.getQueryParameter(timer, gl.QUERY_RESULT) / 1e6, stats.gpu === undefined ? 1 : .2); gl.deleteQuery(timer); timer = null; }
        stats.ms = lerp(stats.ms, performance.now() - begun, stats.ms ? .1 : 1);
    }

    // ---------- Getting ready, and coming back ----------
    // Make everything the first minutes need, a little at a time so the page stays alive; the later ages follow whenever there is time to spare.
    const rest_ = () => new Promise(r => setTimeout(r, 0));
    async function warm(onProgress) {
        if (lost || !world) return;
        // What was put off for the last world may be wanted at once in this one.
        for (const m of later.splice(0)) if (!m.ready && !m.none) meshes.delete(m.key);
        for (const n of world.nodes) for (const close of [true, false]) natureMesh(n.kind, n.look, 1, close);
        for (const list_ of plants) for (const p of list_) clutterMesh(p.kind, p.look);
        for (const name in THINGS) thingMesh(name);
        const ages = [...new Set(world.players.flatMap(p => [p.age, Math.min(4, p.age + 1)]))], add = a => { for (const line in UNITS) unitMesh(line, a); for (const type in BUILDINGS) if (a >= BUILDINGS[type].age) for (let s = 0; s < LOOKS[type]; s++) buildingMesh(type, a, s); };
        ages.forEach(add);
        const all = jobs.length + terrain.waiting || 1, from = world;
        while (!lost && !dead && world === from && (jobs.length || terrain.waiting)) {
            if (jobs.length) labour(20); else terrain.work(20);
            if (onProgress) onProgress(clamp(1 - (jobs.length + terrain.waiting) / all, 0, 1));
            await rest_();
        }
        if (onProgress) onProgress(1);
        for (let a = 0; a < 5; a++) if (!ages.includes(a)) add(a);
        for (const n of world.nodes) for (const left of [.6, .25]) for (const close of [true, false]) natureMesh(n.kind, n.look, left, close);
        later.push(...jobs.splice(0)); spare();
    }
    function spare() {
        if (lost || dead || !later.length) return;
        const go = d => {
            if (lost || dead) return;
            while (later.length) { const m = later[0]; if (m.ready || m.none || m.job.next().done) later.shift(); if (!d || d.timeRemaining() < 9) break; }
            spare();
        };
        if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 700 }); else setTimeout(go, 60);
    }

    const gone = e => { e.preventDefault(); lost = true; };
    const returned = () => { lost = false; start(); if (cssW) resize(cssW, cssH, wantDpr); if (world) setWorld(world); };
    canvas.addEventListener('webglcontextlost', gone); canvas.addEventListener('webglcontextrestored', returned);
    PALETTE.forEach((v, i) => { frameData[48 + 4 * (4 + 24 + 6) + i] = i % 4 < 3 ? linear(v) : v / 255 + TEAM[i >> 2] * 2; });
    start();
    return {
        resize, setWorld, frame, stats, warm,
        get lost() { return lost; },
        dispose() {
            dead = true;
            canvas.removeEventListener('webglcontextlost', gone); canvas.removeEventListener('webglcontextrestored', returned);
            if (!lost) { terrain.dispose(); const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }
        }
    };
}
