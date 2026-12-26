p='planets-land.js'; s=open(p).read()
def cut(a,b,new):
    global s
    i=s.index(a); j=s.index(b,i); s=s[:i]+new+s[j:]
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,b)
# coasts
r("""    let F = new Float32Array(w * w / 2); each(w, (x, y, z, i) => {
        const q = 2.1, a = x + warp(x * q, y * q, z * q) * .11, b = y + warp(x * q + 7, y * q, z * q) * .11, c = z + warp(x * q, y * q + 7, z * q) * .11; let v = sea ? 1 : -1;""","""    let F = new Float32Array(w * w / 2); each(w, (x, y, z, i) => {
        const q = 1.9, t = 4.7, a = x + (warp(x * q, y * q, z * q) * .17 + warp(x * t, y * t, z * t) * .07) * bend, b = y + (warp(x * q + 7, y * q, z * q) * .17 + warp(x * t + 7, y * t, z * t) * .07) * bend, c = z + (warp(x * q, y * q + 7, z * q) * .17 + warp(x * t, y * t + 7, z * t) * .07) * bend; let v = sea ? 1 : -1;""")
r("ragged = .34, grain = 2.2, arcs = .3 } = plan;","ragged = .5, grain = 2.2, arcs = .3, bend = 1 } = plan;")
r("if (v > size * 3 + .6 || v < -size * 3 - .9) return;","if (v > size * 2.6 + .5 || v < -size * 2.6 - .8) return;")
r("f *= 2.03; a *= .52; }","f *= 2.03; a *= .58; }")
r("rough(74, 160, ragged * .022);","rough(74, 160, ragged * .035);")
# rivers
cut("// ---- Rivers cut the land.","// ---- Weather:","""// ---- Rivers cut the land. Every spot sends its water to the lowest neighbour; the more water passes, the flatter the river, and between push and wear a steady shape is found:
// that is what gives ridges, valleys and plains their real look. `lift`: how hard the ground is pushed up. `rain`: how much falls. `h`: the heights from a coarser round, or zeros;
// they come out finer, together with who drains where.
export function carve(w, land, lift, rain, h, rounds) {
    const { h: rows, flat } = globe(w), size = land.length, M = w - 1, big = W / w, to = new Int32Array(size).fill(-1), flow = new Float32Array(size), order = new Int32Array(size), first = new Int32Array(size + 1), donors = new Int32Array(size); let n = 0;
    {                                          // to begin with every spot finds a way down to the coast through the lowest ground there is
        const cost = new Float32Array(size).fill(1e9), rings = [[]]; for (let i = 0; i < size; i++) if (!land[i]) cost[i] = 0;
        for (let i = 0; i < size; i++) if (!land[i]) { const x = i & M, r = i - x; if (land[r + (x + 1 & M)] || land[r + (x - 1 & M)] || land[i - w] || land[i + w]) rings[0].push(i); }
        for (let k = 0; k < rings.length; k++) {
            const q = rings[k]; if (!q) continue; rings[k] = null;
            for (let e = 0; e < q.length; e++) { const c = q[e], g = cost[c]; if (floor(g / 5) !== k) continue; const x = c & M, r = c - x, y = r / w, f = max(flat[y], .05); for (let j = -1; j <= 1; j++) { if (y + j < 0 || y + j >= rows) continue; for (let i = -1; i <= 1; i++) { const o = r + j * w + (x + i & M); if (!land[o]) continue; const v = max(g, h[o]) + sqrt(i * i * f * f + j * j) * (2 + 7 * speck(o, 5)); if (v < cost[o]) { cost[o] = v; to[o] = c; const s = floor(v / 5); if (s === k) q.push(o); else (rings[s] ||= []).push(o); } } } }
        }
    }
    const last = () => {                       // from the mouths up to the springs
        first.fill(0); for (let i = 0; i < size; i++) if (land[i]) first[to[i] + 1]++; for (let i = 0; i < size; i++) first[i + 1] += first[i]; const put = first.slice(0, size); for (let i = 0; i < size; i++) if (land[i]) donors[put[to[i]]++] = i;
        n = 0; for (let i = 0; i < size; i++) if (!land[i]) for (let k = first[i]; k < first[i + 1]; k++) order[n++] = donors[k]; for (let e = 0; e < n; e++) { const c = order[e]; for (let k = first[c]; k < first[c + 1]; k++) order[n++] = donors[k]; }
    };
    const pour = () => { for (let i = 0; i < size; i++) flow[i] = land[i] ? flat[(i - (i & M)) / w] * (rain ? rain[i] : 1) * big * big : 0; for (let e = n - 1; e >= 0; e--) { const c = order[e]; flow[to[c]] += flow[c]; } };
    for (let round = 0; round < rounds; round++) {
        last(); pour();
        for (let e = 0; e < n; e++) { const c = order[e], d = to[c], x = c & M, y = (c - x) / w, i = x === (d & M) ? 0 : 1, j = (d - (d & M)) / w === y ? 0 : 1, f = max(flat[y], .05), run = sqrt(i * f * f + j) * big, wear = sqrt(flow[c]) * (.7 + .6 * speck(c, 9)) + .15; h[c] = max(0, h[d]) + run * min(900, lift[c] / wear); }
        for (let y = 0; y < rows; y++) {
            const f = 1 / max(flat[y], .05), g = 1 / sqrt(1 + 1 / (f * f)), r = y * w, u = y ? r - w : r, d = y < rows - 1 ? r + w : r;
            for (let x = 0; x < w; x++) {
                const c = r + x; if (!land[c]) continue; const l = x - 1 & M, q = x + 1 & M, z = h[c]; let best = -1, s = 0, v = (z - h[r + l]) * f; if (v > s) { s = v; best = r + l; } v = (z - h[r + q]) * f; if (v > s) { s = v; best = r + q; }
                v = z - h[u + x]; if (v > s) { s = v; best = u + x; } v = z - h[d + x]; if (v > s) { s = v; best = d + x; } v = (z - h[u + l]) * g; if (v > s) { s = v; best = u + l; } v = (z - h[u + q]) * g; if (v > s) { s = v; best = u + q; } v = (z - h[d + l]) * g; if (v > s) { s = v; best = d + l; } v = (z - h[d + q]) * g; if (v > s) { s = v; best = d + q; }
                if (best >= 0) to[c] = best;
            }
        }
    }
    last(); pour(); return { to, flow, order, n, first, donors };
}

""")
cut("// ---- Weather:","// ---- All of it,","""// ---- Weather: how warm it is in January and in July, and how much rain falls. Winds blow from the east in the tropics and near the poles and from the west between.
function weather(share, high, far, seed, damp) {
    const w = 512, { up, flat } = globe(w), n = w * w / 2, M = w - 1, rain = new Float32Array(n), air = noiseOf(seed + 31);
    for (const east of [true, false]) {
        const vapour = new Float32Array(n).fill(.7), falls = new Float32Array(n), step = east ? -1 : 1;
        for (let turn = 0; turn < 4; turn++) {
            for (let y = 0; y < w / 2; y++) {
                const s = up[y], a = abs(s), from = clamp(y + (east === s > 0 ? -1 : 1), 0, w / 2 - 1), warm = 1 - .72 * a * a, slant = .3 * min(1, a * 6), r = y * w, q = from * w;
                // Air rises by the equator and in the storm belts, and sinks, dry, in between.
                const rise = .30 + 1.15 * ramp(.27, .03, a) + .85 * ramp(.54, .74, a) - .17 * ramp(.24, .36, a) * ramp(.62, .5, a); let x = east ? w - 1 : 0, was = high[r + (x - step & M)];
                for (let k = 0; k < w; k++, x += step) {
                    const i = r + x, b = x - step & M, v = vapour[r + b] * (1 - slant) + vapour[q + b] * slant, l = share[i], climb = max(0, high[i] - was); was = was * .55 + high[i] * .45; const sea = v + (warm - v) * .13, part = min(.5, .030 * rise + climb * .0004 + .004), wet = v * part;
                    falls[i] = wet * 34 * l + (1 - l) * rise * warm; vapour[i] = sea * (1 - l) + (v - wet * .58) * l;
                }
            }
            soften(vapour, w, 5, 1);
        }
        for (let y = 0, i = 0; y < w / 2; y++) { const a = abs(up[y]), k = max(ramp(.6, .4, a), ramp(.86, .97, a)), t = east ? k : 1 - k; for (let x = 0; x < w; x++, i++) rain[i] += falls[i] * t; }
    }
    soften(rain, w, 5, 2); const jan = new Float32Array(n), jul = new Float32Array(n), moist = new Float32Array(n);
    each(w, (x, y, z, i) => {
        const a = abs(y), t = 29 - 40 * a * a * (.4 + .6 * a), deep = far[i] / (far[i] + 26), swing = 2.5 + 21 * a * a * (.42 + .95 * deep) * (share[i] > .1 ? 1 : .6), k = y > 0 ? -1 : 1, wave = air(x * 3, y * 3, z * 3) * 1.6; jan[i] = t + swing * k + wave; jul[i] = t - swing * k + wave;
        const thirst = .22 + max(0, t + 4) * .026; moist[i] = rain[i] * damp / thirst * (1 + .30 * air(x * 4 + 5, y * 4, z * 4) + .18 * air(x * 11 + 5, y * 11, z * 11));
    });
    return { jan, jul, moist };
}

""")
i=s.index("    await rest(.14, 'Raising the mountains');"); j=s.index("    // Under the sea:")
s=s[:i]+"""    await rest(.14, 'Raising the mountains'); const sea = land.map(v => 1 - v), inland = away(sea, W), offshore = away(land, W), N = land.length, fine = a => twice(twice(a, 512), 1024), push = fine(crust.push), rift = fine(crust.rift), hill = noiseOf(seed + 21), old = noiseOf(seed + 22), lift = new Float32Array(N), basin = new Float32Array(N);
    each(W, (x, y, z, i) => {
        const b = hill(x * 3.1 + 4, y * 3.1, z * 3.1); basin[i] = b; if (!land[i]) return; const m = old(x * 6.3, y * 6.3, z * 6.3) + .5 * old(x * 13, y * 13, z * 13 + 3), belt = ramp(.02, .32, hill(x * 2.2, y * 2.2 + 8, z * 2.2)), rough = 1 + .8 * hill(x * 34, y * 34, z * 34), near = ramp(0, 5, inland[i]);
        lift[i] = (22 + 90 * ramp(-.1, .75, m) + 420 * belt * ramp(.3, .02, abs(m)) + 1900 * ramp(.12, .75, push[i] * (1 + .6 * m)) + 200 * ramp(.15, .5, rift[i])) * rough * (.35 + .65 * near);
    });
    // First the great watersheds on a coarse map, then the weather they make, then the valleys, twice as fine each time.
    await rest(.2, 'Raising the mountains'); const small = (a, w = W) => half(a, w), l1 = small(land), l2 = small(l1, 1024), p1 = small(lift), p2 = small(p1, 1024), on = a => Uint8Array.from(a, v => v >= .5 ? 1 : 0); let h = new Float32Array(l2.length); carve(512, on(l2), p2, null, h, 22);
    await rest(.28, 'Letting it rain'); const sky = weather(l2, h, small(small(inland), 1024), seed + 300, plan.damp ?? 1), drops = sky.moist.map(v => clamp(v, .08, 2.2)), d1 = twice(drops, 512); await rest(.32, 'Cutting the valleys'); h = twice(h, 512); { const o = on(l1); for (let i = 0; i < o.length; i++) if (!o[i]) h[i] = 0; carve(1024, o, p1, d1, h, 6); }
    await rest(.38, 'Cutting the valleys'); h = twice(h, 1024); for (let i = 0; i < N; i++) if (!land[i]) h[i] = 0; const run = carve(W, land, lift, twice(d1, 1024), h, 4); for (const k in sky) sky[k] = fine(sky[k]);
"""+s[j:]
s=s.replace("if (t > 4200) h[i] = 4200 + (t - 4200) / (1 + (t - 4200) / 3600);","if (t > 4000) h[i] = 4000 + (t - 4000) / (1 + (t - 4000) / 4200);")
open(p,'w').write(s)
p='planets.js'; s=open(p).read()
s=s.replace("ragged: .34, grain: 2.6","ragged: .55, grain: 2.6").replace("ragged: .42, grain: 6.5","ragged: .8, grain: 6").replace("arcs: .55, plates: 20","arcs: .55, bend: .8, plates: 20").replace("ragged: .33, grain: 3.4, arcs: .3","ragged: .5, grain: 3, arcs: .3, bend: .7").replace("ragged: .36, grain: 3, arcs: .15","ragged: .6, grain: 3, arcs: .15")
open(p,'w').write(s)
