// Ways over the globe: caravans go round mountains, ships round coasts. Found once for each pair of places on a small map (512 × 256 dots) and kept.
import { RAD, latOf, lonOf, place } from './globe-map.js';

const W = 512, H = 256, { floor, sqrt, cos, acos, sin, max, min } = Math;
export function createWays(coarse) {
    const cost = new Float32Array(W * H), from = new Int32Array(W * H), mark = new Uint8Array(W * H), heap = new Int32Array(W * H * 2), key = new Float32Array(W * H * 2), kept = new Map(); let size = 0;
    const push = (q, k) => { let i = size++; while (i) { const p = (i - 1) >> 1; if (key[p] <= k) break; heap[i] = heap[p]; key[i] = key[p]; i = p; } heap[i] = q; key[i] = k; };
    const pop = () => { const top = heap[0], q = heap[--size], k = key[size]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= size) break; if (c + 1 < size && key[c + 1] < key[c]) c++; if (key[c] >= k) break; heap[i] = heap[c]; key[i] = key[c]; i = c; } heap[i] = q; key[i] = k; return top; };
    const cell = (lat, lon) => max(0, min(H - 1, floor((.5 - lat / 180) * H))) * W + (floor((lon / 360 + .5) * W) % W + W) % W, latAt = y => 90 - (y + .5) * 180 / H, lonAt = x => (x + .5) * 360 / W - 180;
    const dir = (a, b, t) => { const d = max(-1, min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), w = acos(d); if (w < 1e-6) return [...a]; const s = sin(w), p = sin((1 - t) * w) / s, q = sin(t * w) / s; return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q]; };
    function search(a, b, sea) {
        const start = cell(a.lat, a.lon), goal = cell(b.lat, b.lon), gy = latAt(floor(goal / W)) * RAD, gx = lonAt(goal % W) * RAD, sg = sin(gy), cg = cos(gy); cost.fill(1e9); mark.fill(0); size = 0; cost[start] = 0; from[start] = -1; push(start, 0); let steps = 0;
        const guess = q => { const la = latAt(floor(q / W)) * RAD, lo = lonAt(q % W) * RAD; return acos(max(-1, min(1, sin(la) * sg + cos(la) * cg * cos(lo - gx)))) / (180 / H * RAD) * .95; };
        while (size) {
            const q = pop(); if (mark[q]) continue; mark[q] = 1; if (q === goal || ++steps > 60000) break; const y = floor(q / W), x = q - y * W, cl = max(.12, cos(latAt(y) * RAD));
            for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j || y + j < 4 || y + j >= H - 20) continue; const n = (y + j) * W + (x + i + W) % W; if (mark[n]) continue; const k = coarse.kind[n], far = sqrt(i * i * cl * cl + j * j), c = cost[q] + far * (sea ? k === 0 ? 1 : k === 2 ? 1.25 : 26 : k === 0 ? 30 : coarse.hard[n] / 4 * (k === 2 ? 1.2 : 1)); if (c < cost[n]) { cost[n] = c; from[n] = q; push(n, c + guess(n)); } }
        }
        const line = [[...place(b.lat, b.lon)]]; if (cost[goal] < 1e9) for (let q = from[goal]; q > 0 && q !== start && from[q] !== -1; q = from[q]) line.push([...place(latAt(floor(q / W)), lonAt(q % W))]); line.push([...place(a.lat, a.lon)]); return line.reverse();
    }
    // Corners cut three times, then points at even steps: { at: Float32Array of directions, n, length (in radians) }.
    function finish(line, step = .012) {
        for (let r = 0; r < 3 && line.length > 2; r++) { const o = [line[0]]; for (let i = 0; i < line.length - 1; i++) { o.push(dir(line[i], line[i + 1], .25), dir(line[i], line[i + 1], .75)); } o.push(line[line.length - 1]); line = r === 0 ? o.filter((_, i) => i === 0 || i === o.length - 1 || i % 2) : o; }
        const at = [], far = (a, b) => acos(max(-1, min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))); let total = 0; for (let i = 1; i < line.length; i++) total += far(line[i - 1], line[i]); const n = max(2, Math.ceil(total / step) + 1), gap = total / (n - 1); let i = 1, gone = 0, d = far(line[0], line[1] || line[0]);
        for (let k = 0; k < n; k++) { const want = k * gap; while (i < line.length - 1 && gone + d < want) { gone += d; i++; d = far(line[i - 1], line[i]); } const p = dir(line[i - 1], line[i] || line[i - 1], d ? min(1, (want - gone) / d) : 0), l = Math.hypot(...p); at.push(p[0] / l, p[1] / l, p[2] / l); }
        return { at: new Float32Array(at), n, length: total };
    }
    return {
        // stops: [{ lat, lon }, …]; kind: 'land', 'sea' or 'air'.
        find(stops, kind) { const k = kind + stops.map(p => `${p.lat.toFixed(1)},${p.lon.toFixed(1)}`).join('|'); let w = kept.get(k); if (w) return w; let line = []; for (let i = 1; i < stops.length; i++) { const part = kind === 'air' ? [[...place(stops[i - 1].lat, stops[i - 1].lon)], [...place(stops[i].lat, stops[i].lon)]] : search(stops[i - 1], stops[i], kind === 'sea'); line = line.length ? line.concat(part.slice(1)) : part; } w = finish(line); if (kept.size > 400) kept.clear(); kept.set(k, w); return w; },
        // Where one is after the share t of a way, and which way it leads: out = [x, y, z, dx, dy, dz].
        along(w, t, out) { const f = max(0, min(1, t)) * (w.n - 1), i = min(w.n - 2, floor(f)), k = f - i, a = i * 3, b = a + 3, p = w.at; let l = 0; for (let j = 0; j < 3; j++) { out[j] = p[a + j] + (p[b + j] - p[a + j]) * k; out[j + 3] = p[b + j] - p[a + j]; l += out[j] * out[j]; } l = sqrt(l); for (let j = 0; j < 3; j++) out[j] /= l; return out; }
    };
}
export { latOf, lonOf };
