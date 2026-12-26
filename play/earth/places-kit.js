// Tools for drawing very many small things: pools of copies and of ribbons that chunks of land come into and drop out of, and a queue that spreads the work over frames.
import * as THREE from './lib/three.js';
import { onPlanet } from './shared.js';

// A pool is one draw call: every copy of one shape. A chunk hands over its copies as numbers (F floats: iPlace 3, iAlt, iWay 3, iSize, then iForm 4 if it has one) and
// bytes (iTint 4, iRoof 4). New chunks are put at the end; when some have left, what stays is packed together again now and then.
export function createPool(name, shape, material, { form = true, cast = true, receive = true, order = 0 } = {}) {
    const F = form ? 12 : 8, parts = new Map(); let room = 0, n = 0, floats = null, bytes = null, a = null, b = null, dirty = false, idle = 0;
    const geometry = new THREE.InstancedBufferGeometry(); geometry.index = shape.index; for (const k in shape.attributes) geometry.setAttribute(k, shape.attributes[k]);
    const mesh = onPlanet(new THREE.Mesh(geometry, material), { cast, receive }); mesh.name = name; mesh.visible = false; mesh.renderOrder = order;
    function grow(want) {
        room = Math.max(256, Math.ceil(want * 1.35)); const f = new Float32Array(room * F), c = new Uint8Array(room * 8); if (floats) { f.set(floats.subarray(0, n * F)); c.set(bytes.subarray(0, n * 8)); geometry.dispose(); } floats = f; bytes = c;
        a = new THREE.InstancedInterleavedBuffer(floats, F); b = new THREE.InstancedInterleavedBuffer(bytes, 8); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage);
        const at = (buf, size, from, unit) => new THREE.InterleavedBufferAttribute(buf, size, from, unit);
        geometry.setAttribute('iPlace', at(a, 3, 0)); geometry.setAttribute('iAlt', at(a, 1, 3)); geometry.setAttribute('iWay', at(a, 3, 4)); geometry.setAttribute('iSize', at(a, 1, 7)); if (form) geometry.setAttribute('iForm', at(a, 4, 8)); geometry.setAttribute('iTint', at(b, 4, 0, true)); geometry.setAttribute('iRoof', at(b, 4, 4, true));
    }
    const write = (part, at, count) => { floats.set(count === part.n ? part.f : part.f.subarray(0, count * F), at * F); bytes.set(count === part.n ? part.c : part.c.subarray(0, count * 8), at * 8); };
    const sent = (from, count) => { a.addUpdateRange(from * F, count * F); b.addUpdateRange(from * 8, count * 8); a.needsUpdate = b.needsUpdate = true; };
    return {
        mesh, get count() { return n; }, stride: F, triangles: () => n * (shape.index.count / 3),
        // `show` copies of the part are wanted, all of them if left out.
        put(id, part, show = part.n) {
            const old = parts.get(id); if (old && old.part === part && old.show === show) return; if (!show) { this.drop(id); return; }
            if (old) { parts.set(id, { part, show }); dirty = true; return; }
            parts.set(id, { part, show }); if (dirty) return; if (n + show > room) grow(n + show); write(part, n, show); sent(n, show); n += show; geometry.instanceCount = n; mesh.visible = n > 0;
        },
        drop(id) { if (parts.delete(id)) dirty = true; },
        again() { dirty = true; idle = 99; },
        flush(now) {
            if (!dirty || ++idle < 8 && !now) return; idle = 0; dirty = false; if (!a && !parts.size) return; let want = 0; for (const p of parts.values()) want += p.show; if (want > room || want < room * .2 && room > 4096) { n = 0; grow(want); }
            n = 0; for (const p of parts.values()) { write(p.part, n, p.show); n += p.show; } a.clearUpdateRanges(); b.clearUpdateRanges(); if (n) sent(0, n); geometry.instanceCount = n; mesh.visible = n > 0;
        },
        dispose() { geometry.dispose(); }
    };
}
// The same for ribbons (roads, rivers): chunks of { place: xyz…, alt, normal: xyz…, run: uv…, road: 2 numbers, index }.
const LAID = [['position', 3], ['alt', 1], ['normal', 3], ['run', 2], ['road', 2], ['cold', 1]];
export function createStrips(name, material, order) {
    const parts = new Map(); let dirty = false, idle = 0; const geometry = new THREE.BufferGeometry(), mesh = onPlanet(new THREE.Mesh(geometry, material), { cast: false }); mesh.name = name; mesh.visible = false; mesh.renderOrder = order;
    return {
        mesh, put(id, part) { if (parts.get(id) !== part) { parts.set(id, part); dirty = true; } }, drop(id) { if (parts.delete(id)) dirty = true; }, again() { dirty = true; idle = 99; },
        flush(now) {
            if (!dirty || ++idle < 10 && !now) return; idle = 0; dirty = false; let v = 0, t = 0; for (const p of parts.values()) { v += p.alt.length; t += p.index.length; }
            geometry.dispose(); mesh.visible = t > 0; if (!t) return; for (const [k, size] of LAID) { const all = new Float32Array(v * size); let at = 0; for (const p of parts.values()) { all.set(p[k], at); at += p[k].length; } geometry.setAttribute(k, new THREE.BufferAttribute(all, size)); }
            const index = new Uint32Array(t); let at = 0, base = 0; for (const p of parts.values()) { for (let i = 0; i < p.index.length; i++) index[at + i] = p.index[i] + base; at += p.index.length; base += p.alt.length; } geometry.setIndex(new THREE.BufferAttribute(index, 1));
        },
        dispose() { geometry.dispose(); }
    };
}
// Lays a ribbon over the ground along places. `half` its half width in tiles (a number, or one for each place); `busy` how much traffic it has.
export function ribbon(line, half, busy, heightAt, { lift = .012, step = .14, from = 0, sides = 1, cold = () => 10 } = {}) {
    const place = [], alt = [], normal = [], run = [], road = [], chill = [], index = [], pts = []; let len = from;
    for (let i = 0; i + 1 < line.length; i++) { const a = line[i], b = line[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 256, k = Math.max(1, Math.round(l / step)); for (let j = 0; j < k; j++) { const t = j / k, p = [0, 1, 2].map(q => a[q] + (b[q] - a[q]) * t), m = Math.hypot(...p), w = Array.isArray(half) ? half[i] + (half[i + 1] - half[i]) * t : half; pts.push([p[0] / m, p[1] / m, p[2] / m, w, len + l * t]); } len += l; if (i + 2 === line.length) pts.push([...b, Array.isArray(half) ? half[i + 1] : half, len]); }
    const cols = sides * 2 + 1;
    for (let i = 0; i < pts.length; i++) {
        const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; let sx = dy * p[2] - dz * p[1], sy = dz * p[0] - dx * p[2], sz = dx * p[1] - dy * p[0]; const l = Math.hypot(sx, sy, sz) || 1, deg = cold(p); sx /= l; sy /= l; sz /= l; const hs = [];
        for (let c = 0; c < cols; c++) { const o = (c / sides - 1), w = o * p[3] / 256, q = [p[0] + sx * w, p[1] + sy * w, p[2] + sz * w], h = heightAt(q); place.push(...q); hs.push(h); run.push(o, p[4]); road.push(p[3], busy); chill.push(deg); }
        const mid = hs[sides]; for (let c = 0; c < cols; c++) alt.push(Math.max(hs[c], mid - .03, c && c < cols - 1 ? (hs[c - 1] + hs[c + 1]) / 2 : -1) + lift); const lean = (hs[cols - 1] - hs[0]) / (2 * p[3]); for (let c = 0; c < cols; c++) { const nx = p[0] - sx * lean, ny = p[1] - sy * lean, nz = p[2] - sz * lean, m = Math.hypot(nx, ny, nz); normal.push(nx / m, ny / m, nz / m); }
        if (i) for (let c = 0; c + 1 < cols; c++) { const q = i * cols + c, r = q - cols; index.push(r, r + 1, q + 1, r, q + 1, q); }
    }
    return { position: new Float32Array(place), alt: new Float32Array(alt), normal: new Float32Array(normal), run: new Float32Array(run), road: new Float32Array(road), cold: new Float32Array(chill), index, end: len };
}
export function joined(list) { if (list.length === 1) return list[0]; const out = { index: [] }; for (const [k] of LAID) { let n = 0; for (const p of list) n += p[k].length; const all = new Float32Array(n); n = 0; for (const p of list) { all.set(p[k], n); n += p[k].length; } out[k] = all; } let base = 0; for (const p of list) { for (const i of p.index) out.index.push(i + base); base += p.alt.length; } return out; }

// Work that takes longer than a frame: generators, the nearest first, a few milliseconds at a time.
export function createQueue() {
    const jobs = new Map();
    return {
        get size() { return jobs.size; },
        // `far` orders the work; asking again only moves it in the queue.
        want(id, far, start) { const j = jobs.get(id); if (j) j.far = far; else jobs.set(id, { far, start, run: null }); },
        leave(id) { jobs.delete(id); }, has: id => jobs.has(id),
        run(ms) {
            const end = performance.now() + ms; let did = 0;
            while (jobs.size && performance.now() < end) { let id, best = null; for (const [k, j] of jobs) if (!best || j.far - (j.run ? 1.5 : 0) < best.far - (best.run ? 1.5 : 0)) { best = j; id = k; } best.run ??= best.start(); if (best.run.next().done) { jobs.delete(id); did++; } }
            return did;
        }
    };
}
