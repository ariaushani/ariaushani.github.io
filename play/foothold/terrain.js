// The land: cut into steps an eighth of a tile high, in chunks, with the pictures its shader reads (heights, shores, borders, sight, worn ground).
import { floorAt } from './map.js';
import { BUILDINGS } from './data.js';
import { clamp, noise } from './util.js';

const CUT = 8, SPAN = 16;                      // cells to a tile, tiles to a chunk
const FINE = 4, WORN = 2;                      // places to a tile in the picture of the land's shape, and in the one of worn ground
const NOBODY = 4;
export const LEVEL = -.045;                    // the water lies just under height 0, so the lowest dry step stays dry

// Is a box (or, with r, a ball) at least partly inside? Planes point inwards.
export const inside = (planes, x0, y0, z0, x1, y1, z1) => {
    for (let i = 0; i < 24; i += 4) if ((planes[i] > 0 ? x1 : x0) * planes[i] + (planes[i + 1] > 0 ? y1 : y0) * planes[i + 1] + (planes[i + 2] > 0 ? z1 : z0) * planes[i + 2] + planes[i + 3] < 0) return false;
    return true;
};

export function createTerrain(gl, quads) {
    let size = 0, cells = 0, steps = new Int16Array(0), map = null, chunks = [], waiting = [], pool = null;
    let known, sight, sightOut, ownerOut, worn, wornOut, wornDirty = false, wornAt = 0, ownerFresh = true;
    const pictures = {}, layout = gl.createVertexArray();

    const picture = (name, side, inner, format, smooth, data) => {
        if (pictures[name]) gl.deleteTexture(pictures[name]);
        const t = pictures[name] = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, inner, side, side, 0, format, gl.UNSIGNED_BYTE, data);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    };
    const refill = (name, side, format, data) => { gl.bindTexture(gl.TEXTURE_2D, pictures[name]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, side, side, format, gl.UNSIGNED_BYTE, data); };

    // ---------- Heights ----------
    function cut() {
        cells = size * CUT; steps = new Int16Array(cells * cells);
        const out = new Uint8Array(cells * cells);
        for (let j = 0, k = 0; j < cells; j++) for (let i = 0; i < cells; i++, k++) {
            const x = (i + .5) / CUT, z = (j + .5) / CUT;
            let y = Math.round(floorAt(map, size, x, z) * CUT);
            // Nobody walks on a cliff, so it may break into ledges half a tile high, a little crooked.
            if (map.ground[(j >> 3) * size + (i >> 3)] === 6) y = Math.round((y + (noise(x * .9, z * .9, 3) - .5) * 5) / 4) * 4 + (noise(x * 2.3, z * 2.3, 8) > .66 ? 1 : 0);
            steps[k] = y; out[k] = clamp(y + 64, 0, 255);
        }
        picture('floor', cells, gl.R8, gl.RED, false, out);
    }

    // How far each place is from the shore, whether it lies in a hollow or on a ridge, and which way the land leans.
    function shape() {
        const n = size * FINE, all = n * n, h = new Float32Array(all), out = new Uint8Array(all * 4);
        for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const c = j * 2 * cells + i * 2; h[k] = (steps[c] + steps[c + 1] + steps[c + cells] + steps[c + cells + 1]) / (4 * CUT); }
        const away = dry => {
            const d = new Float32Array(all);
            for (let k = 0; k < all; k++) d[k] = h[k] >= -.02 === dry ? 64 : 0;
            for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) if (d[k]) d[k] = Math.min(d[k], i ? d[k - 1] + 1 : 64, j ? d[k - n] + 1 : 64, i && j ? d[k - n - 1] + 1.4 : 64, j && i < n - 1 ? d[k - n + 1] + 1.4 : 64);
            for (let j = n - 1, k = all - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--, k--) if (d[k]) d[k] = Math.min(d[k], i < n - 1 ? d[k + 1] + 1 : 64, j < n - 1 ? d[k + n] + 1 : 64, i < n - 1 && j < n - 1 ? d[k + n + 1] + 1.4 : 64, j < n - 1 && i ? d[k + n - 1] + 1.4 : 64);
            return d;
        };
        const soften = (a, r) => {
            for (const [step, line] of [[1, n], [n, 1]]) {
                const b = new Float32Array(all);
                for (let q = 0; q < n; q++) {
                    let sum = 0;
                    const at = i => a[q * line + clamp(i, 0, n - 1) * step];
                    for (let i = -r; i <= r; i++) sum += at(i);
                    for (let i = 0; i < n; i++) { b[q * line + i * step] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); }
                }
                a = b;
            }
            return a;
        };
        const land = away(true), sea = away(false), near = soften(h, 2), wide = soften(soften(h, 5), 3);
        for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
            const dx = near[j * n + Math.min(n - 1, i + 1)] - near[j * n + Math.max(0, i - 1)], dz = near[Math.min(n - 1, j + 1) * n + i] - near[Math.max(0, j - 1) * n + i];
            out[k * 4] = clamp(Math.round(128 + 2 * (land[k] ? land[k] - .5 : .5 - sea[k])), 0, 255);
            out[k * 4 + 1] = clamp((.76 + (h[k] - wide[k]) * .75) * 255, 0, 255);
            out[k * 4 + 2] = clamp(127.5 - dx * FINE / 2 * 127.5, 0, 255); out[k * 4 + 3] = clamp(127.5 - dz * FINE / 2 * 127.5, 0, 255);
        }
        picture('shape', n, gl.RGBA8, gl.RGBA, true, out);
    }

    // ---------- Triangles ----------
    // Corners are x, y, z in eighths, then side (0-5) and which corner of its rectangle this is.
    let room = new Int16Array(1 << 16), used = 0;
    const put = (x, y, z, w) => { room[used++] = x; room[used++] = y; room[used++] = z; room[used++] = w; };
    const grow = () => { if (used + 16 > room.length) { const b = new Int16Array(room.length * 2); b.set(room); room = b; } };
    const flat = (x0, z0, x1, z1, y) => { grow(); put(x0, y, z0, 2); put(x0, y, z1, 2 | 8); put(x1, y, z1, 2 | 24); put(x1, y, z0, 2 | 16); };
    const wallX = (x, y0, z0, y1, z1, out) => { grow(); const s = out > 0 ? 0 : 1; if (out > 0) { put(x, y0, z0, s); put(x, y1, z0, s | 8); put(x, y1, z1, s | 24); put(x, y0, z1, s | 16); } else { put(x, y0, z1, s | 16); put(x, y1, z1, s | 24); put(x, y1, z0, s | 8); put(x, y0, z0, s); } };
    const wallZ = (z, x0, y0, x1, y1, out) => { grow(); const s = out > 0 ? 4 : 5; if (out > 0) { put(x0, y0, z, s); put(x1, y0, z, s | 8); put(x1, y1, z, s | 24); put(x0, y1, z, s | 16); } else { put(x0, y1, z, s | 16); put(x1, y1, z, s | 24); put(x1, y0, z, s | 8); put(x0, y0, z, s); } };
    const N = SPAN * CUT, done = new Uint8Array(N * N);

    function carve(chunk) {
        used = 0; done.fill(0);
        const ox = chunk.i * N, oz = chunk.j * N, nx = Math.min(N, cells - ox), nz = Math.min(N, cells - oz);
        const at = (x, z) => steps[(oz + z) * cells + ox + x], deepest = -14;
        let low = 1e9, high = -1e9;
        // Tops: the largest level rectangles.
        for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
            if (done[z * N + x]) continue;
            const h = at(x, z);
            let w = 1, d = 1;
            while (x + w < nx && !done[z * N + x + w] && at(x + w, z) === h) w++;
            grow: while (z + d < nz) { for (let a = 0; a < w; a++) if (done[(z + d) * N + x + a] || at(x + a, z + d) !== h) break grow; d++; }
            for (let b = 0; b < d; b++) done.fill(1, (z + b) * N + x, (z + b) * N + x + w);
            flat(ox + x, oz + z, ox + x + w, oz + z + d, h);
            low = Math.min(low, h); high = Math.max(high, h);
        }
        // Upright faces wherever two cells differ, joined along the way while both heights stay the same. The world's rim goes down into the dark.
        const height = (x, z) => ox + x < 0 || oz + z < 0 || ox + x >= cells || oz + z >= cells ? deepest : at(x, z);
        for (let x = 0; x <= nx; x++) {
            if (x === nx && ox + nx < cells) break;
            for (let z = 0; z < nz;) {
                const a = height(x - 1, z), b = height(x, z);
                let e = z + 1;
                while (e < nz && height(x - 1, e) === a && height(x, e) === b) e++;
                if (a > b) wallX(ox + x, b, oz + z, a, oz + e, 1); else if (b > a) wallX(ox + x, a, oz + z, b, oz + e, -1);
                z = e;
            }
        }
        for (let z = 0; z <= nz; z++) {
            if (z === nz && oz + nz < cells) break;
            for (let x = 0; x < nx;) {
                const a = height(x, z - 1), b = height(x, z);
                let e = x + 1;
                while (e < nx && height(e, z - 1) === a && height(e, z) === b) e++;
                if (a > b) wallZ(oz + z, ox + x, b, ox + e, a, 1); else if (b > a) wallZ(oz + z, ox + x, a, ox + e, b, -1);
                x = e;
            }
        }
        chunk.buffer = gl.createBuffer(); chunk.quads = used / 16;
        gl.bindBuffer(gl.ARRAY_BUFFER, chunk.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, room.subarray(0, used), gl.STATIC_DRAW);
        quads(chunk.quads);
        chunk.low = Math.min(low, 0) / CUT - .2; chunk.high = high / CUT + .01;
    }

    // Sheets of water over every tile that has some under it.
    function flood() {
        const wet = new Uint8Array(size * size), out = [];
        for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) if (steps[j * cells + i] < 0) wet[(j >> 3) * size + (i >> 3)] = 1;
        for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
            if (!wet[j * size + i]) continue;
            let w = 1, d = 1;
            while (i + w < size && wet[j * size + i + w]) w++;
            grow: while (j + d < size) { for (let a = 0; a < w; a++) if (!wet[(j + d) * size + i + a]) break grow; d++; }
            for (let b = 0; b < d; b++) wet.fill(0, (j + b) * size + i, (j + b) * size + i + w);
            out.push(i, j, i, j + d, i + w, j + d, i + w, j);
        }
        if (pool) gl.deleteBuffer(pool.buffer);
        pool = out.length ? { buffer: gl.createBuffer(), quads: out.length / 8 } : null;
        if (pool) { gl.bindBuffer(gl.ARRAY_BUFFER, pool.buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW); quads(pool.quads); }
    }

    const has = c => !!c.buffer;
    return {
        pictures,
        get waiting() { return waiting.length; },
        get size() { return size; },
        set(state, me) {
            map = state.map; size = state.size;
            for (const c of chunks) if (c.buffer) gl.deleteBuffer(c.buffer);
            cut(); shape(); flood();
            chunks = [];
            const n = Math.ceil(size / SPAN);
            for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) chunks.push({ i, j, x: i * SPAN, z: j * SPAN, buffer: null, quads: 0, low: -2, high: 8 });
            waiting = chunks.slice();
            const all = size * size, seen = state.players[me].sight;
            known = new Uint8Array(all).fill(NOBODY); sight = new Float32Array(all * 2); sightOut = new Uint8Array(all * 2); ownerOut = new Uint8Array(all * 2);
            for (let i = 0; i < all; i++) { if (seen[i]) { sight[i * 2] = 1; known[i] = state.owner[i] < 0 ? NOBODY : state.owner[i]; } if (seen[i] > 1) sight[i * 2 + 1] = 1; }
            ownerFresh = true;
            worn = new Float32Array(all * WORN * WORN); wornOut = new Uint8Array(worn.length); wornDirty = true; wornAt = 0;
            for (const s of map.starts) this.tread(s.x, s.z, 3, .5);
            picture('ground', size, gl.R8, gl.RED, false, map.ground);
            picture('sight', size, gl.RG8, gl.RG, true, sightOut);
            picture('owner', size, gl.RG8, gl.RG, false, ownerOut);
            picture('wear', size * WORN, gl.R8, gl.RED, true, wornOut);
        },
        // Height of the drawn land under a point.
        floor(x, z) { const i = clamp(Math.floor(x * CUT), 0, cells - 1), j = clamp(Math.floor(z * CUT), 0, cells - 1); return steps[j * cells + i] / CUT; },
        // How much of a tile is in view, 0 to 1, as it's drawn just now; and whether it has ever been seen.
        view(x, z) { const i = clamp(Math.floor(z), 0, size - 1) * size + clamp(Math.floor(x), 0, size - 1); return sight[i * 2 + 1]; },
        met(x, z) { const i = clamp(Math.floor(z), 0, size - 1) * size + clamp(Math.floor(x), 0, size - 1); return sight[i * 2] > .02; },
        // Feet and walls wear the grass away.
        tread(x, z, r, amount, most = 1) {
            const n = size * WORN, k = r * WORN, cx = x * WORN - .5, cz = z * WORN - .5;
            for (let j = Math.max(0, Math.ceil(cz - k)); j <= Math.min(n - 1, cz + k); j++) for (let i = Math.max(0, Math.ceil(cx - k)); i <= Math.min(n - 1, cx + k); i++) {
                const d = Math.hypot(i - cx, j - cz) / k, v = worn[j * n + i];
                if (d < 1 && v < most) { worn[j * n + i] = Math.min(most, v + amount * (1 - d * d)); wornDirty = true; }
            }
        },
        pave(b) {
            const n = size * WORN, edge = BUILDINGS[b.type].flat ? .4 : .9, s = b.size;
            for (let j = Math.max(0, Math.floor((b.z - edge) * WORN)); j < Math.min(n, (b.z + s + edge) * WORN); j++) for (let i = Math.max(0, Math.floor((b.x - edge) * WORN)); i < Math.min(n, (b.x + s + edge) * WORN); i++) {
                const x = (i + .5) / WORN, z = (j + .5) / WORN, out = Math.hypot(Math.max(0, b.x - x, x - b.x - s), Math.max(0, b.z - z, z - b.z - s)), v = .95 * (1 - out / (edge + .3));
                if (worn[j * n + i] < v) { worn[j * n + i] = v; wornDirty = true; }
            }
        },
        // What changes from frame to frame: sight fades, borders move, paths grow over.
        update(state, me, dt, now, reveal) {
            const seen = state.players[me].sight, all = size * size, up = Math.min(1, dt * 3.6), down = Math.min(1, dt * 1.7);
            let moved = false, border = ownerFresh;
            for (let i = 0; i < all; i++) {
                const s = reveal ? 2 : seen[i], a = s ? 1 : 0, b = s > 1 ? 1 : 0, p = sight[i * 2], q = sight[i * 2 + 1];
                if (p !== a) { sight[i * 2] = Math.abs(p - a) < .004 ? a : p + (a - p) * up; sightOut[i * 2] = sight[i * 2] * 255; moved = true; }
                if (q !== b) { sight[i * 2 + 1] = Math.abs(q - b) < .004 ? b : q + (b - q) * (b ? up : down); sightOut[i * 2 + 1] = sight[i * 2 + 1] * 255; moved = true; }
                const o = state.owner[i] < 0 ? NOBODY : state.owner[i];
                if (o !== known[i] && (b || o === me || known[i] === me)) { known[i] = o; border = true; }
            }
            if (moved || ownerFresh) { if (ownerFresh) for (let i = 0; i < all * 2; i++) sightOut[i] = sight[i] * 255; refill('sight', size, gl.RG, sightOut); }
            if (border) {
                for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++, k++) {
                    let mixed = 0;
                    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (i + a >= 0 && j + b >= 0 && i + a < size && j + b < size && known[k + b * size + a] !== known[k]) mixed = 255;
                    ownerOut[k * 2] = known[k]; ownerOut[k * 2 + 1] = mixed;
                }
                refill('owner', size, gl.RG, ownerOut);
            }
            ownerFresh = false;
            if (now - wornAt > .4 || now < wornAt) {
                if (wornDirty) { const fade = Math.exp(-Math.min(1, now - wornAt) / 260); for (let i = 0; i < worn.length; i++) { const v = worn[i] *= fade; wornOut[i] = v * 255; } refill('wear', size * WORN, gl.RED, wornOut); }
                wornAt = now;
            }
        },
        // Cut chunks until the time is up; true once none are left.
        work(budget) { const t = performance.now(); while (waiting.length) { const c = waiting.shift(); if (!has(c)) carve(c); if (performance.now() - t > budget) break; } return !waiting.length; },
        // Draw what's in sight of these planes. Whatever is missing is cut on the spot, so there is never a hole.
        draw(planes, stats) {
            gl.bindVertexArray(layout);
            gl.enableVertexAttribArray(0);
            for (const c of chunks) {
                if (!inside(planes, c.x, c.low, c.z, c.x + SPAN, c.high, c.z + SPAN)) continue;
                if (!has(c)) carve(c);
                gl.bindVertexArray(layout);
                quads(c.quads, true);
                gl.bindBuffer(gl.ARRAY_BUFFER, c.buffer); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 8, 0);
                gl.drawElements(gl.TRIANGLES, c.quads * 6, gl.UNSIGNED_INT, 0);
                stats.draws++; stats.tris += c.quads * 2;
            }
        },
        pour(stats) {
            if (!pool) return;
            gl.bindVertexArray(layout); gl.enableVertexAttribArray(0); quads(pool.quads, true);
            gl.bindBuffer(gl.ARRAY_BUFFER, pool.buffer); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
            gl.drawElements(gl.TRIANGLES, pool.quads * 6, gl.UNSIGNED_INT, 0);
            stats.draws++; stats.tris += pool.quads * 2;
        },
        dispose() { for (const c of chunks) if (c.buffer) gl.deleteBuffer(c.buffer); if (pool) gl.deleteBuffer(pool.buffer); for (const t of Object.values(pictures)) gl.deleteTexture(t); gl.deleteVertexArray(layout); }
    };
}
