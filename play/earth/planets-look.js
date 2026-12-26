// How an invented planet looks from above: the colours of summer and winter, the lights of its cities by night, what grows where, and the courses of its rivers.
// The colours are those that satellites see on the Earth for the same warmth and rain.
import { clamp, unit } from './globe.js';
import { H, TILE, W, dice, each, globe, half, noiseOf, pixel, ramp, soften, speck, twice } from './planets-land.js';

const { floor, min, max, abs, sqrt, round } = Math;
// By warmth over the year (rows, in degrees) and by how wet it is (0 a desert, 1.1 woods, 1.8 rain forest).
const WARM = [27, 18, 9, 2, -6, -13], WET = [0, .2, .42, .7, 1.1, 1.8];
const GROWS = [[186, 157, 118, 150, 126, 84, 104, 94, 52, 57, 62, 27, 34, 47, 16, 25, 38, 11], [178, 150, 112, 142, 121, 85, 110, 100, 63, 66, 71, 33, 35, 51, 15, 30, 46, 13], [154, 136, 104, 138, 120, 86, 104, 95, 61, 69, 74, 37, 33, 50, 15, 27, 43, 12],
    [140, 126, 98, 114, 106, 72, 74, 75, 43, 45, 56, 23, 26, 42, 12, 24, 38, 11], [134, 126, 104, 112, 107, 79, 78, 78, 44, 54, 57, 27, 42, 49, 20, 34, 43, 17], [150, 146, 132, 140, 138, 122, 120, 119, 99, 106, 106, 86, 98, 99, 79, 94, 96, 77]];
const RESTS = [[182, 153, 113, 146, 124, 82, 104, 95, 54, 60, 64, 29, 36, 48, 17, 27, 40, 12], [172, 145, 106, 134, 115, 76, 106, 92, 58, 74, 70, 38, 40, 48, 19, 34, 44, 16], [153, 138, 110, 132, 114, 78, 116, 101, 68, 106, 95, 64, 80, 70, 45, 58, 57, 30],
    [142, 126, 100, 124, 108, 80, 106, 95, 66, 88, 80, 53, 58, 58, 34, 46, 49, 27], [136, 126, 104, 116, 106, 80, 92, 85, 56, 72, 68, 42, 50, 52, 28, 42, 46, 24], [150, 146, 132, 140, 136, 120, 124, 120, 100, 110, 107, 86, 102, 100, 80, 96, 96, 77]];
const TW = 64, TT = 96;                        // the same as a table: wetness 0 to 2 across, -20 to 32 degrees down
function table(rows) {
    const out = new Float32Array(TW * TT * 3), find = (list, v) => { let k = 0; while (k < list.length - 2 && (list[0] < list[1] ? v > list[k + 1] : v < list[k + 1])) k++; return [k, clamp((v - list[k]) / (list[k + 1] - list[k]), 0, 1)]; };
    for (let y = 0; y < TT; y++) for (let x = 0; x < TW; x++) { const [j, b] = find(WARM, y / (TT - 1) * 52 - 20), [i, a] = find(WET, x / (TW - 1) * 2); for (let k = 0; k < 3; k++) { const u = rows[j][i * 3 + k] * (1 - a) + rows[j][i * 3 + 3 + k] * a, v = rows[j + 1][i * 3 + k] * (1 - a) + rows[j + 1][i * 3 + 3 + k] * a; out[(y * TW + x) * 3 + k] = u * (1 - b) + v * b; } } return out;
}

// What grows where: woods, bare ground, good soil, ice. Everything between 0 and 1, on the map the land was made on.
export function growth(L, seed) {
    const n = W * H, wood = new Uint8Array(n), bare = new Uint8Array(n), soil = new Uint8Array(n), ice = new Uint8Array(n), wet = new Float32Array(n), warm = new Float32Array(n), relief = roughness(L.h, L.land), patch = noiseOf(seed), river = new Float32Array(n);
    for (let i = 0; i < n; i++) if (L.land[i] && L.flow[i] > 260) river[i] = min(1, sqrt(L.flow[i]) / 90); soften(river, W, .8, 1);
    each(W, (x, y, z, i) => {
        const h = max(0, L.h[i]) * .0056, t = (L.jan[i] + L.jul[i]) / 2 - h, summer = max(L.jan[i], L.jul[i]) - h; warm[i] = t; if (L.offshore[i] > 6) return;
        const p = patch(x * 46, y * 46, z * 46) * .16 + patch(x * 130 + 3, y * 130, z * 130) * .12, m = wet[i] = max(0, L.moist[i] * (1 + p) + min(1.1, river[i] * 1.6) * ramp(1.2, .1, L.moist[i]) - .02); if (!L.land[i]) return; const rough = ramp(90, 420, relief[i]);
        const f = ramp(.62, 1.15, m + p * .6) * ramp(-9, -1, t) * ramp(6, 11, summer); wood[i] = 255 * f; bare[i] = 255 * max(ramp(.34, .1, m), ramp(8, 3, summer) * .8, rough * ramp(9, 2, summer)); ice[i] = 255 * ramp(3.2, .2, summer);
        soil[i] = 255 * ramp(.2, .5, m) * (1 - .55 * ramp(1.3, 2, m)) * ramp(1, 8, t) * ramp(11, 16, summer) * (1 - rough) * (.75 + .25 * ramp(1400, 400, L.h[i]));
    });
    return Object.assign(L, { wood, bare, soil, ice, wet, warm, relief });
}
// How far heights spread round each spot, in metres.
function roughness(h, land) {
    const a = h.map((v, i) => land[i] ? v : 0), m = half(a, W), s = half(a.map(v => v * v), W), w = W / 2, hh = H / 2, out = new Float32Array(m.length);
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { let p = 0, q = 0; for (let j = -1; j <= 1; j++) { const r = clamp(y + j, 0, hh - 1) * w; for (let i = -1; i <= 1; i++) { const k = r + (x + i & w - 1), g = i && j ? .5 : i || j ? .75 : 1; p += m[k] * g; q += s[k] * g; } } p /= 6; q /= 6; out[y * w + x] = sqrt(max(0, q - p * p)); }
    return twice(out, w).map(v => max(0, v));
}

const bitmap = (data, width, height) => typeof createImageBitmap === 'undefined' ? { width, height, data } : createImageBitmap(new ImageData(data, width, height), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
// `size`: how wide the pictures are, 4096 or 2048.
export async function paintLook(world, L, seed, size, rest) {
    const grows = table(GROWS), rests = table(RESTS), rnd = dice(seed), n = noiseOf(seed + 1), m2 = noiseOf(seed + 2), { up, flat, cx, cz } = globe(size), rows = size / 2, big = size / W, FAR = [70, 84, 66], M = size - 1;
    const day = new Uint8ClampedArray(size * rows * 4), winter = new Uint8ClampedArray(day.length), fields = new Uint8Array(W * H), high = L.high, hs = 4096 / size; let clock = 0;
    // Fields lie round the cities, on good soil, in patches.
    each(W, (x, y, z, i) => { if (L.soil[i] > 20) { const c = world.regionPic[(i - (i & W - 1)) * 4 + (i & W - 1) * 2], k = c ? .45 + .55 * ramp(26, 5, sqrt((world.cities[c - 1].x - x) ** 2 + (world.cities[c - 1].y - y) ** 2 + (world.cities[c - 1].z - z) ** 2) * 256) : .2; fields[i] = L.soil[i] * k * ramp(-.35, .25, n(x * 30 + 8, y * 30, z * 30) + .6 * n(x * 95, y * 95 + 8, z * 95)); } });
    await rest(.76, 'Painting the seasons');
    for (let y = 0, i = 0; y < rows; y++) {
        const f = flat[y], Y = up[y], north = Y > 0, r = floor(y / big) * W, Rows = hs * 4096; if (y % 256 === 255) await rest(.76 + .14 * y / rows, 'Painting the seasons');
        for (let x = 0; x < size; x++, i++) {
            const s = r + floor(x / big), o = i * 4, off = L.offshore[s]; day[o + 3] = winter[o + 3] = 255; if (off > 5.5) { for (let k = 0; k < 3; k++) day[o + k] = winter[o + k] = FAR[k]; continue; }
            const X = cx[x] * f, Z = cz[x] * f, a = n(X * 230, Y * 230, Z * 230), b = m2(X * 620, Y * 620, Z * 620), hi = y * hs * 4096 + x * hs, e = L.land[s] ? high[hi] : 0; let fold = 0;
            if (e > 60) { const d = 2; fold = clamp((e - (high[y * hs * 4096 + (x * hs + d & 4095)] + high[y * hs * 4096 + (x * hs - d & 4095)] + (high[hi + d * 4096] ?? e) + (high[hi - d * 4096] ?? e)) / 4) / 130, -1, 1); }      // over 0 on a ridge, under 0 in a valley
            const wet = max(0, L.wet[s] * (1 + a * .22 + b * .16 - fold * .22) - ramp(150, 480, L.relief[s]) * .12), t = L.warm[s] + a * .8 - fold * 1.4, half = (L.jul[s] - L.jan[s]) / 2, july = t + half, january = t - half, u = floor(clamp(wet / 2, 0, .999) * TW), v = floor(clamp((t + 20) / 52, 0, .999) * TT), q = (v * TW + u) * 3;
            const red = ramp(.55, .15, wet) * ramp(14, 24, t) * ramp(.05, .55, m2(X * 5, Y * 5, Z * 5) + .35 * m2(X * 13, Y * 13, Z * 13)) * .62, light = 1 + a * .06 + b * .07 + fold * .07, w = L.wood[s] / 255, field = fields[s] / 255 * ramp(-.5, .3, b + a * .4) * .8, bars = ramp(.25, .02, wet) * (n(X * 70, Y * 210, Z * 70) * .06);
            // Snow lies where the month is cold, thinner in dry country, and dark woods show through it.
            const snow = (T, k) => max(ramp(1.5, -4, T) * (.55 + .45 * ramp(.05, .35, wet)) * (1 - .52 * w) * k, ramp(3, -.5, max(july, january)) * (1 - .15 * ramp(300, 600, L.relief[s]) * max(0, fold))), s7 = snow(july, 1), s1 = snow(january, 1), sum7 = north ? grows : rests, sum1 = north ? rests : grows;
            for (let k = 0; k < 3; k++) {
                const earth = k === 0 ? 1 - .10 * red : k === 1 ? 1 - .34 * red : 1 - .5 * red, crop = k === 0 ? 74 : k === 1 ? 77 : 40, dull = k === 0 ? 116 : k === 1 ? 106 : 78, white = k === 0 ? 240 : k === 1 ? 244 : 246, cold7 = north ? crop : dull, cold1 = north ? dull : crop, still = ramp(16, 22, t); let g = sum7[q + k], h = sum1[q + k];
                g += ((cold7 * (1 - still) + crop * still) - g) * field; h += ((cold1 * (1 - still) + crop * still) - h) * field; g *= earth * (light + bars); h *= earth * (light + bars); g += (white * (.97 + fold * .03) - g) * s7; h += (white * (.97 + fold * .03) - h) * s1;
                if (off > 2) { const c = ramp(2, 5.5, off); g += (FAR[k] - g) * c; h += (FAR[k] - h) * c; } day[o + k] = g; winter[o + k] = h;
            }
        }
    }
    await rest(.92, 'Lighting the cities'); const night = lights(world, L, rnd, size), cover = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) { const o = i * 4; cover[o + 3] = max(1, L.relief[i] / 4); if (L.offshore[i] < 4) { const s = L.land[i] ? i : i; cover[o] = L.wood[s] * (1 - fields[s] / 400); cover[o + 1] = fields[s]; cover[o + 2] = max(L.bare[s], L.ice[s]); } }
    shoreOut(cover, L); const pics = await Promise.all([bitmap(day, size, rows), bitmap(winter, size, rows), bitmap(night, size, rows), bitmap(cover, W, H)]); return { day: pics[0], winter: pics[1], night: pics[2], cover: pics[3], rivers: rivers(world, L, seed) };
}
// What grows on the shore goes on for a few pixels out to sea, so that the coast itself isn't half as green.
function shoreOut(c, { land }) { const done = Uint8Array.from(land); for (let turn = 0; turn < 3; turn++) { const put = []; for (let i = W; i < done.length - W; i++) if (!done[i]) { const x = i & W - 1, r = i - x, o = done[r + (x + 1 & W - 1)] ? r + (x + 1 & W - 1) : done[r + (x - 1 & W - 1)] ? r + (x - 1 & W - 1) : done[i - W] ? i - W : done[i + W] ? i + W : -1; if (o >= 0) put.push(i, o); } for (let k = 0; k < put.length; k += 2) { const i = put[k] * 4, o = put[k + 1] * 4; for (let q = 0; q < 4; q++) c[i + q] = c[o + q]; done[put[k]] = 1; } } }

// Lights: each city a bright heart with ragged suburbs, and towns about it, more of them the richer the country, by the sea and along rivers rather than in the hills.
function lights(world, L, rnd, size) {
    const out = new Uint8ClampedArray(size * size * 2), glow = new Float32Array(size * size / 2), g = globe(size), rows = size / 2, tile = size / 2048 / TILE;
    const spotAt = (p, r, v) => { const c = pixel(size, p), cy = floor(c / size), f = max(.05, g.flat[cy]), ry = floor(r * tile) + 1, rx = floor(r * tile / f) + 1; for (let y = max(0, cy - ry); y <= min(rows - 1, cy + ry); y++) for (let x = -rx; x <= rx; x++) { const i = y * size + (c + x & size - 1), dx = x * f / tile, dy = (y - cy) / tile, d = (dx * dx + dy * dy) / (r * r); if (d < 1) { const k = 1 - d; glow[i] = min(1, glow[i] + v * k * k * (.35 + 1.1 * speck(i, 7))); } } };
    for (const c of world.cities) {
        const p = [c.x, c.y, c.z], n = world.nations[c.nation], rich = clamp(n.gdp / n.pop / 45, .12, 1.2), r = .5 + sqrt(c.pop) * .42; spotAt(p, r, .55 + .4 * rich); spotAt(p, r * .45, .7); spotAt(p, r * 2.1, .16 * rich);
        const towns = floor((6 + sqrt(c.gdp) * 1.3 + sqrt(c.pop) * 7) * (.5 + .5 * rich)); for (let k = 0, tries = 0; k < min(150, towns) && tries < 1500; tries++) {
            const w = rnd.way(), d = (rnd() * rnd() * 13 + r * .8) / 256 * 1.4, q = unit([p[0] + w[0] * d, p[1] + w[1] * d, p[2] + w[2] * d]), i = pixel(W, q); if (!L.land[i] || world.regionNear(q) < 0) continue;
            if (rnd() > .1 + .9 * (L.soil[i] / 255) * .6 + (L.inland[i] < 2 ? .3 : 0) + (L.flow[i] > 200 ? .4 : 0) - ramp(80, 300, L.relief[i]) * .5) continue; k++; spotAt(q, rnd.in(.35, .75), rnd.in(.12, .5) * (.4 + .6 * rich));
        }
    }
    for (let i = 0; i < glow.length; i++) { const v = glow[i] > .02 ? 255 * sqrt(glow[i]) * (.6 + .4 * glow[i]) : 0, o = i * 4; out[o] = out[o + 1] = out[o + 2] = v; out[o + 3] = 255; } return out;
}

// Rivers, from each mouth up along the strongest branch, then the branches. Every spot has one place on the map, so that they meet where they should.
function rivers(world, { land, flow, to, first, donors, lakePic, offshore }, seed) {
    const g = globe(W), P = i => { const x = i & W - 1, y = i >> 11, a = speck(i, seed) - .5, b = speck(i, seed + 1) - .5, p = g.at(i), k = .7 * Math.PI / H, f = g.flat[y]; return [p[0] + g.cz[x] * a * k * 1 - g.up[y] * g.cx[x] * b * k, p[1] + f * b * k, p[2] - g.cx[x] * a * k - g.up[y] * g.cz[x] * b * k]; };
    const best = i => { let b = -1; for (let k = first[i]; k < first[i + 1]; k++) if (b < 0 || flow[donors[k]] > flow[b]) b = donors[k]; return b; }, all = []; for (let i = 0; i < land.length; i++) if (land[i] && !land[to[i]]) all.push(flow[i]); const LEAST = 95;
    const point = i => { const p = P(i); if (!land[i]) return unit(p); const d = P(to[i]), b = best(i), u = b < 0 ? p : P(b); return unit([0, 1, 2].map(k => p[k] * 2 + d[k] + u[k])); }, out = [], todo = []; for (let i = 0; i < land.length; i++) if (land[i] && !land[to[i]] && flow[i] > LEAST) todo.push([i, to[i]]);
    todo.sort((a, b) => flow[b[0]] - flow[a[0]] || a[0] - b[0]); const lakeAt = i => lakePic[(i >> 11) * 2 * 4096 + (i & W - 1) * 2] > 127, wideOf = f => round(clamp(1 + 4 * (sqrt(f) - 10) / 120, 1, 5) * 10) / 10;
    for (let e = 0; e < todo.length && e < 1100; e++) {
        const [mouth, end] = todo[e], course = [end]; for (let c = mouth; c >= 0 && flow[c] > LEAST * .6;) { course.push(c); const b = best(c); for (let k = first[c]; k < first[c + 1]; k++) if (donors[k] !== b && flow[donors[k]] > LEAST) todo.push([donors[k], c]); c = b; }
        if (course.length < 5) continue; course.reverse(); const name = flow[mouth] > 1500 && !land[end] ? world.nameRiver(mouth) : '';
        // Broader towards the sea: cut where it has grown, and where it runs through a lake.
        let from = 0; const lakes = course.map(lakeAt), size = course.map(c => wideOf(land[c] ? flow[c] : flow[mouth])); for (let k = 1; k < course.length; k++) if (k === course.length - 1 || lakes[k] !== lakes[from] || size[k] > size[from] * 1.5 && k - from > 5) { if (k > from) { const line = new Float32Array((k - from + 1) * 3); for (let q = from; q <= k; q++) line.set(point(course[q]), (q - from) * 3); out.push({ name, wide: size[floor((from + k) / 2)], lake: lakes[from], line }); from = k; } }
    }
    return out;
}
