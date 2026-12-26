// Who lives on an invented planet: countries that grew from their capitals until mountains, deserts, rivers or a neighbour stopped them, their cities, what lies in the ground, and who sides with whom.
import { BLOCS, GROUND, RIVAL_BLOCS } from './data.js';
import { KM, arc, cellAt, clamp, gap2, unit } from './globe.js';
import { W, dice, globe, half, noiseOf, pixel, ramp, soften, speck } from './planets-land.js';
import { TONGUES, flagOf, namer } from './planets-names.js';

const { floor, min, max, abs, sqrt, round, PI } = Math, w = 1024, h = 512, UNIT = 256 * PI / h, r5 = v => +v.toFixed(5), KINDS = Object.keys(GROUND);
const from = (list, share) => { const x = clamp(share, 0, 1) * (list.length - 1), i = min(list.length - 2, floor(x)); return list[i] + (list[i + 1] - list[i]) * (x - i); }, nice = v => v >= 100 ? round(v) : v >= 10 ? round(v * 10) / 10 : round(v * 100) / 100;

// Everybody sets out at once from the places in `seeds` ([pixel, how fast]) and takes what is reached first. Dear ground is slow, and below 0 nobody goes. `may(who, spot)`: whether that one goes there.
function spread(seeds, dear, may) {
    const { flat } = globe(w), who = new Int16Array(w * h).fill(-1), at = new Float32Array(w * h).fill(1e9), rings = [], SLOT = 6, put = (i, v, n) => { at[i] = v; who[i] = n; (rings[floor(v * SLOT)] ||= []).push(i); }; seeds.forEach(([i], n) => put(i, 0, n));
    for (let k = 0; k < rings.length; k++) for (let e = 0; rings[k] && e < rings[k].length; e++) {
        const c = rings[k][e], v = at[c], n = who[c]; if (floor(v * SLOT) !== k) continue; const x = c & w - 1, r = c - x, y = r / w, f = max(.05, flat[y]), speed = seeds[n][1];
        for (let j = -1; j <= 1; j++) { if (y + j < 0 || y + j >= h) continue; for (let i = -1; i <= 1; i++) { if (!i && !j) continue; const o = r + j * w + (x + i & w - 1), d = dear[o]; if (d < 0 || !may(n, o)) continue; const t = Math.fround(v + sqrt(i * i * f * f + j * j) * UNIT * (d + max(0, dear[c])) / 2 / speed); if (t < at[o]) put(o, t, n); } }
    }
    return who;
}
const point = i => unit(globe(w).at(i));

// Countries and cities, and whose every spot is: world.regionPic, 4096 x 2048, city + 1.
export function settle(world, L, plan, seed) {
    const rnd = dice(seed), { flat, up } = globe(w), n = w * h, down = a => half(a, W), land = down(L.land).map(v => v >= .5 ? 1 : 0), wet = down(L.wet), warm = down(L.warm), relief = down(L.relief), high = down(L.h), inland = down(L.inland), offshore = down(L.offshore), soil = down(L.soil), ice = down(L.ice), patch = noiseOf(seed + 1), suit = new Float32Array(n), dear = new Float32Array(n), flow = new Float32Array(n), g = globe(w);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const k = y * 2 * W + x * 2; flow[i] = max(L.flow[k], L.flow[k + 1], L.flow[k + W], L.flow[k + W + 1]); }
    for (let i = 0; i < n; i++) {
        const y = i >> 10, p = g.at(i), a = patch(p[0] * 26, p[1] * 26, p[2] * 26), b = patch(p[0] * 60 + 4, p[1] * 60, p[2] * 60); if (!land[i]) { dear[i] = offshore[i] < 3 ? 2.6 : 1.7; continue; } if (warm[i] < -13 || ice[i] > 140 && abs(up[y]) > .9) { dear[i] = -1; continue; }
        const dry = ramp(.3, .06, wet[i]), river = ramp(150, 2600, flow[i]);
        suit[i] = (.03 + ramp(-5, 9, warm[i])) * (1 - .45 * ramp(25, 30, warm[i])) * (.1 + .9 * ramp(.06, .6, wet[i])) * (1 - .3 * ramp(1.4, 2, wet[i])) * (1 - .88 * ramp(80, 330, relief[i])) * (1 - .6 * ramp(1500, 3400, high[i])) * (1 + 1.5 * ramp(5, .8, inland[i])) * (1 + 1.1 * river) * max(.15, 1 + .7 * a + .5 * b);
        dear[i] = (1 + relief[i] / 95 + 1.1 * dry + .8 * ramp(1, -8, warm[i]) + river * 1.6) * (1 + .35 * a) * (inland[i] < 1.6 ? 1.12 : 1);
    }
    // ---- Capitals: first the great powers, far from each other where most people can live, then all the others between them.
    const pot = soften(suit.slice(), w, 13, 2), list = [], spots = []; for (let i = 0; i < n; i++) if (suit[i] > .02 && land[i] && L.lakePic[((i >> 10) * 4 + 2) * 4096 + (i & 1023) * 4 + 2] < 8) spots.push(i); const majors = rnd.int(...plan.majors), all = rnd.int(...plan.nations), pos = spots.map(point), near2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
    const place = (count, gap, worth, room) => { for (let n = 0, D = gap; n < count && D > 3; D *= .93) for (let tries = 0; tries < 14 && n < count; tries++) { let best = -1, top = 0; for (let k = 0; k < 260; k++) { const s = floor(rnd() * spots.length), v = worth(spots[s]) * (.5 + .5 * rnd()); if (v <= top) continue; const p = pos[s]; if (list.some(o => near2(o.p, p) < ((D * (o.major ? room : 1)) / 256) ** 2)) continue; top = v; best = s; } if (best < 0) break; list.push({ i: spots[best], p: pos[best], major: count === majors }); n++; } };
    place(majors, plan.gap || 62, i => pot[i] * (.5 + suit[i]), 1); const great = list.length; place(all - great, 21, i => .25 + min(1, suit[i]) + (pot[i] < .12 ? .6 : 0), 1.25);
    // ---- Land for everybody.
    let who = spread(list.map((c, k) => [c.i, c.major ? rnd.in(1.25, 2.5) : rnd.in(.55, 1.05)]), dear, () => true); const size = new Float64Array(list.length), worth = new Float64Array(list.length); for (let i = 0; i < n; i++) if (land[i] && who[i] >= 0) { const a = flat[i >> 10] * UNIT * UNIT; size[who[i]] += a; worth[who[i]] += a * suit[i]; }
    // The great powers in the order of their land's worth, then the others.
    const order = list.map((_, k) => k).sort((a, b) => list[b].major - list[a].major || worth[b] - worth[a] || a - b), rank = new Int16Array(list.length); order.forEach((k, r) => { rank[k] = r; }); who = who.map(v => v < 0 ? -1 : rank[v]); const N = order.length, nations = order.map((k, i) => ({ i, major: i < great, home: list[k].i, size: size[k], worth: worth[k] }));
    // ---- Cities: the capital, then good ground not too near to one another. The more land worth living on, the more of them.
    const cities = [], cells = new Set(), own = nations.map(() => []); for (const i of spots) if (who[i] >= 0) own[who[i]].push(i); const total = nations.slice(0, great).reduce((s, v) => s + sqrt(v.worth), 0);
    const settleAt = (i, nation) => {              // the exact spot: dry, a little way from the shore, and in a cell of its own
        for (let k = 0; k < 40; k++) { const x = (i & 1023) * 4 + 1 + floor(speck(i, k * 2) * (k < 12 ? 3 : 7)) - (k < 12 ? 0 : 2), y = (i >> 10) * 4 + 1 + floor(speck(i, k * 2 + 1) * (k < 12 ? 3 : 7)) - (k < 12 ? 0 : 2), o = y * 4096 + (x & 4095); if (L.coastPic[o] < 250 || L.lakePic[o] || L.coastPic[o + 4096] < 200 || L.coastPic[o - 4096] < 200 || L.coastPic[o + 1] < 200 || L.coastPic[o - 1] < 200) continue; const p = unit(globe(4096).at(o)).map(r5), c = cellAt(world.n, ...p); if (cells.has(c) || cities.some(q => near2([q.x, q.y, q.z], p) < (2.5 / 256) ** 2)) continue; cells.add(c); cities.push({ i: 0, name: '', nation, x: p[0], y: p[1], z: p[2], cell: c, px: i, warm: warm[i] }); return cities.at(-1); } return null;
    };
    for (const v of nations) {
        const mine = own[v.i], want = v.major ? clamp(round(plan.cities * sqrt(v.worth) / total), 4, 22) : min(5, 1 + (v.size > 90 && v.worth > 24 ? 1 : 0) + (v.size > 260 && v.worth > 60 ? 1 : 0) + (v.worth > 130 ? 1 : 0) + (rnd() < .25 && v.worth > 16 ? 1 : 0)), gap = clamp(sqrt(v.size / want) * .8, 3, 34); let here = settleAt(v.home, v.i) ? [cities.at(-1)] : [];
        for (let D = gap, turn = 0; here.length < want && turn < 60; turn++) { let best = -1, top = 0; for (let k = 0; k < 150; k++) { const i = mine[floor(rnd() * mine.length)]; if (i === undefined) break; const s = suit[i] * (.45 + .55 * rnd()); if (s <= top) continue; const p = point(i); if (here.some(c => near2([c.x, c.y, c.z], p) < (D / 256) ** 2)) continue; top = s; best = i; } if (best < 0) D *= .85; else { const c = settleAt(best, v.i); if (c) here.push(c); else D *= .97; } }
        v.cities = here;
    }
    // A country that found no room for a town isn't one: its land goes to the others.
    const kept = nations.filter(v => v.cities.length); kept.forEach((v, i) => { v.old = v.i; v.i = i; for (const c of v.cities) c.nation = i; }); const now = new Int16Array(N).fill(-1); for (const v of kept) now[v.old] = v.i; cities.sort((a, b) => a.nation - b.nation || kept[a.nation].cities.indexOf(a) - kept[a.nation].cities.indexOf(b)); cities.forEach((c, i) => { c.i = i; });
    who = who.map(v => v < 0 ? -1 : now[v]); const region = spread(cities.map(c => [c.px, 1]), dear, (n, o) => who[o] === cities[n].nation || who[o] < 0); for (let i = 0; i < n; i++) if (!land[i] && offshore[i] > 5) region[i] = -1;
    world.nations = kept; world.cities = cities; world.regionPic = finer(region, noiseOf(seed + 2)); return { suit, land, great: kept.filter(v => v.major).length };
}
// Borders four times as fine: in each spot the country that most of the spots about it belong to, a little out of line, so that a border bends like one and shows no steps.
function finer(region, n) {
    const out = new Uint16Array(4096 * 2048), M = w - 1, { up, flat, cx, cz } = globe(4096), T = [0, 1, 2, 3].map(q => { const t = (q + .5) / 4 - .5, a = t < 0 ? 1 + t : t; return { from: t < 0 ? -2 : -1, k: [(1 - a) ** 3 / 6, (3 * a ** 3 - 6 * a * a + 4) / 6, (-3 * a ** 3 + 3 * a * a + 3 * a + 1) / 6, a ** 3 / 6] }; }), names = [0, 0, 0, 0, 0, 0], sums = [0, 0, 0, 0, 0, 0];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const c = region[y * w + x]; let same = true; for (let j = -2; j <= 2 && same; j++) for (let i = -2; i <= 2; i++) if (region[clamp(y + j, 0, h - 1) * w + (x + i & M)] !== c) { same = false; break; }
        for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) {
            const X = x * 4 + a, Y = y * 4 + b, o = Y * 4096 + X; if (same) { out[o] = c + 1; continue; } const f = flat[Y], px = cx[X] * f, py = up[Y], pz = cz[X] * f, A = X + round(n(px * 120, py * 120, pz * 120) * 2.6), B = Y + round(n(px * 120 + 7, py * 120, pz * 120) * 2.6), s = T[A & 3], t = T[B & 3], x0 = (A >> 2) + s.from, y0 = (B >> 2) + t.from; let k = 0, best = 0;
            for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const v = region[clamp(y0 + j, 0, h - 1) * w + (x0 + i & M)], q = s.k[i] * t.k[j]; let e = 0; while (e < k && names[e] !== v) e++; if (e === k) { if (k > 5) continue; names[k] = v; sums[k++] = q; } else sums[e] += q; } for (let e = 1; e < k; e++) if (sums[e] > sums[best]) best = e; out[o] = names[best] + 1;
        }
    }
    return out;
}

// ---- What each country is like. The numbers follow those of the real world: two giants, a dozen great powers, and many small ones. Called when the grid is known.
const GDP = [30500, 19200, 4700, 4600, 4100, 3800, 3200, 2400, 2200, 2050, 1900, 1700, 1300, 1000, 800, 600], RICH = [70, 13.5, 56, 36, 3.2, 52, 46, 11, 48, 15, 28, 31, 9.5, 40, 21, 12.5], ARMS = [100, 90, 70, 64, 58, 55, 50, 46, 43, 40, 36, 33, 29, 27, 25, 24], PEOPLE = [170, 110, 80, 60, 45, 36, 28, 22, 17, 13, 10, 8, 6, 4.5, 3.4, 2.5, 1.7, 1.1, .7, .4], MONEY = [1.2, 1.8, 2.6, 4, 6, 8, 11, 14, 18, 24, 32, 44, 58];
export function describe(world, L, plan, { great }, seed) {
    const rnd = dice(seed), names = namer(seed + 1), { nations, cities, nav } = world, files = globalThis.EARTH_FILES ||= {}, home = v => [v.cities[0].x, v.cities[0].y, v.cities[0].z], stir = (a, by) => { for (let i = 0; i + 1 < a.length; i++) if (rnd() < by) [a[i], a[i + 1]] = [a[i + 1], a[i]]; return a; };
    const middles = [home(nations[0])]; while (middles.length < 6) middles.push(home([...nations].sort((a, b) => min(...middles.map(m => arc(home(b), m))) - min(...middles.map(m => arc(home(a), m))))[0])); const tongue = [0, 1, 2, 3, 4, 5]; for (let i = 5; i > 0; i--) { const j = rnd.int(0, i); [tongue[i], tongue[j]] = [tongue[j], tongue[i]]; }
    const deal = stir(GDP.slice(0, great).map((g, i) => ({ gdp: g * rnd.in(.88, 1.12), rich: RICH[i] * rnd.in(.86, 1.16), at: i })).sort((a, b) => b.gdp / b.rich - a.gdp / a.rich), .35), odd = rnd.int(6, 10), soil = nations.map(() => 0); for (let c = 0; c < nav.flag.length; c++) if (nav.region[c]) soil[cities[nav.region[c] - 1].nation] += L.soil[pixel(W, [nav.land[c * 3], nav.land[c * 3 + 1], nav.land[c * 3 + 2]])] / 255;
    for (const v of nations) {
        const p = home(v); v.tongue = tongue[middles.map((m, k) => [arc(m, p) * rnd.in(.85, 1.15), k]).sort((a, b) => a[0] - b[0])[0][1]]; v.style = TONGUES[v.tongue].style; v.name = names.country(v.tongue); v.adj = names.people(v.name); v.code = names.code(v.name); v.iso2 = v.code.toLowerCase(); files[`flags/${v.iso2}.svg`] = 'data:image/svg+xml,' + encodeURIComponent(flagOf(rnd, v.tongue));
        if (v.major) { const d = deal[v.i]; v.gdp = round(d.gdp / 10) * 10; v.pop = nice(d.gdp / d.rich); v.arms = d.at === odd && great > odd ? 84 : clamp(ARMS[d.at] + rnd.int(-3, 3), 20, 100); if (!d.at) v.arms = 100; }
        else { v.pop = nice(from(PEOPLE, (v.i - great) / max(1, nations.length - great - 1)) * rnd.in(.7, 1.35)); v.gdp = nice(min(1850, v.pop * rnd.of(MONEY) * rnd.in(.8, 1.25))); v.arms = clamp(round((1 + sqrt(v.gdp) * .55 + sqrt(v.pop) * 1.2) * rnd.in(.5, 1.7)), 1, 44); }
        v.nukes = 0; const each = v.cities.map((_, k) => 1 / (k + rnd.in(.5, 1.1))), sum = each.reduce((a, b) => a + b, 0), towns = min(v.pop * .4, sqrt(v.pop) * (.7 + .17 * each.length)) * rnd.in(.85, 1.15); if (each.length > 2 && rnd() < .5) [each[0], each[1]] = [each[1], each[0]];
        v.cities.forEach((c, k) => { c.name = names.city(v.tongue); c.pop = max(.05, nice(towns * each[k] / sum)); c.capital = !k; c.size = 1 + [.6, 1.8, 5, 11].filter(q => c.pop >= q).length; c.gdp = nice(v.gdp * (.3 / each.length + .7 * each[k] / sum)); });
    }
    const strong = [...nations].sort((a, b) => b.arms - a.arms || a.i - b.i), minor = strong.filter(v => !v.major); [24, 24, 12, 7, 6, 5, 5].forEach((k, i) => { if (strong[i]?.major) strong[i].nukes = k; }); for (const [i, k] of [[rnd.int(0, 4), 3], [rnd.int(5, 9), 2]]) if (minor[i]) minor[i].nukes = k;
    const feeds = nations.map(v => soil[v.i] / (sqrt(v.pop) + 1)), order = [...feeds].sort((a, b) => a - b); for (const v of nations) {
        const rich = sqrt(v.gdp / v.pop), trait = (x, a, b) => clamp(round(x), a, b); v.land = round(v.size * KM * KM); v.coast = v.cities.some(c => c.coast);
        v.traits = { farm: trait(4 + 92 * order.indexOf(feeds[v.i]) / (order.length - 1) + rnd.in(-3, 3), 0, 100), tech: trait(7 + rich * 10.3 + rnd.in(-7, 7), 3, 98), industry: trait((v.major ? 38 + sqrt(v.gdp) * .28 : 8 + sqrt(v.gdp) * 1.15) + rnd.in(-6, 8), 3, 92), navy: v.coast ? trait(v.arms * rnd.in(.55, 1.05) * (plan.navy || 1), 0, 100) : 0, calm: trait(36 + rich * 4.6 + rnd.in(-14, 20), 18, 92) };
    }
    // Who borders on whom, by land.
    const touch = nations.map(() => new Set()); for (let c = 0; c < nav.flag.length; c++) if (nav.region[c]) { const a = cities[nav.region[c] - 1].nation; for (let k = 0; k < 8; k++) { const o = nav.next[c * 8 + k]; if (o >= 0 && nav.region[o] && nav.byLand[c] & 1 << k) { const b = cities[nav.region[o] - 1].nation; if (b !== a) { touch[a].add(b); touch[b].add(a); } } } } paint(nations, touch, home); for (const v of nations) v.near = [...touch[v.i]].sort((a, b) => a - b);
    leagues(world, plan, rnd, names, home); return names;
}
// Colours that keep neighbours apart: the free one that differs most from those about it.
function paint(nations, touch, home) {
    const HUES = 'e0564a e8894a e3b94b b9c04e 7fb552 4fa56a 46a695 4fa9c9 4f86d8 7274d8 9a69cf c65fb0 d8658a a98a6a 8c9a6a 6a9a8c 7a8fb0 a37fa8 c9a27e d6cf7a 9bd08a 7fd0c4 8fc3ea a9a5ea dfa0cf e9a49c b0533c 3f7f55 3b6fa8 6b4fa0 9c8a3a 5c7f8a'.split(' '), rgb = HUES.map(c => [0, 2, 4].map(k => parseInt(c.slice(k, k + 2), 16))), used = HUES.map(() => 0), got = nations.map(() => -1), gap = (a, b) => { const x = rgb[a], y = rgb[b], m = (x[0] + y[0]) / 512; return sqrt((2 + m) * (x[0] - y[0]) ** 2 + 4 * (x[1] - y[1]) ** 2 + (3 - m) * (x[2] - y[2]) ** 2); };
    for (const v of [...nations].sort((a, b) => b.major - a.major || touch[b.i].size - touch[a.i].size || a.i - b.i)) { let best = 0, top = -1e9; for (let c = 0; c < HUES.length; c++) { let s = 420; nations.forEach(o => { if (got[o.i] < 0) return; const g = gap(c, got[o.i]); s = min(s, touch[v.i].has(o.i) ? g : arc(home(v), home(o)) < 40 ? g * 1.5 + 20 : 420); }); s -= used[c] * 34 + (v.major && c > 12 ? 60 : 0); if (s > top) { top = s; best = c; } } got[v.i] = best; used[best]++; v.color = '#' + HUES[best]; }
}

// ---- Leagues: two or three strong countries that others gather round, with an oath to help each other, and trade unions between those who speak alike. Then old quarrels and friendships.
function leagues(world, plan, rnd, names, home) {
    const { nations, nav } = world, strong = nations.filter(v => v.major).sort((a, b) => b.arms - a.arms || a.i - b.i), part = v => nav.part[v.cities[0].cell], heads = [strong[0]], ties = world.ties = [], key = s => s.toUpperCase().replace(/[^A-Z0-9+]/g, '');
    const next = gap => strong.find(v => !heads.includes(v) && heads.every(o => arc(home(v), home(o)) > gap && !v.near.includes(o.i)) && (!plan.sides || heads.length > 1 || part(v) !== part(heads[0]))); for (const gap of [120, 80, 50, 30]) while (heads.length < (plan.sides ? 2 : 3)) { const v = next(gap); if (!v) break; heads.push(v); }
    for (const v of nations) v.blocs = []; const found = (name, by, pacts, all) => { const b = { name: 'the ' + name, by, pacts }; BLOCS[name] = b; BLOCS[key(name)] = b; for (const v of all) v.blocs.push(name); return key(name); }, side = nations.map(() => -1);
    const camps = heads.map((o, k) => ({ o, all: [o], most: plan.sides ? 24 : [15, 13, 7][k] })); heads.forEach((o, k) => { side[o.i] = k; }); const pulls = nations.filter(v => !heads.includes(v)).flatMap(v => camps.map((c, k) => ({ v, k, pull: plan.sides ? (part(v) === part(c.o) ? 1 + rnd() * .3 : .1) : [1.25, 1.1, .8][k] / (1 + arc(home(v), home(c.o)) / 45) * rnd.in(.6, 1.4) })));
    for (const { v, k, pull } of pulls.sort((a, b) => b.pull - a.pull || a.v.i - b.v.i)) if (side[v.i] < 0 && camps[k].all.length < camps[k].most && pull > .22) { if (rnd() < (v.major ? .55 : .72)) { side[v.i] = k; camps[k].all.push(v); } else side[v.i] = 9; }
    const ids = camps.map((c, k) => found(`${c.o.adj} ${['League', 'Pact', 'Accord'][k]}`, 18, ['ally', 'trade'], c.all)), foes = (a, b, by) => { RIVAL_BLOCS[[ids[a], ids[b]].sort().join('-')] = by; }; if (ids[1]) foes(0, 1, plan.sides ? -22 : -18); if (ids[2]) { foes(0, 2, -6); foes(1, 2, -8); }
    for (let t = 0; t < 6; t++) { const all = nations.filter(v => v.tongue === t && rnd() < .85); if (all.length > 3) found(`${names.city(t)} Union`, 11, rnd() < .5 ? ['trade'] : ['trade', 'calm'], all); }
    // Neighbours who don't get on, or do. Never within an alliance.
    const seen = new Set(), tie = (kind, a, b, by) => { const k = min(a, b) * 1000 + max(a, b); if (!seen.has(k)) { seen.add(k); ties.push({ kind, a, b, by }); } }; if (heads[1]) tie('tense', heads[0].i, heads[1].i, -20);
    for (const v of nations) for (const o of v.near) if (o > v.i) { const q = rnd(), one = side[v.i] === side[o] && side[v.i] >= 0 && side[v.i] < 9; if (q < .1 && !one) tie('foe', v.i, o, -rnd.int(34, 58)); else if (q < .3 && !one) tie('tense', v.i, o, -rnd.int(12, 26)); else if (q > .84) tie('friend', v.i, o, rnd.int(10, 22)); }
    for (let k = 0; k < 6; k++) { const a = rnd.of(strong), b = rnd.of(nations); if (a !== b && side[a.i] !== side[b.i] && !a.near.includes(b.i)) tie(k < 2 ? 'ally' : 'friend', a.i, b.i, rnd.int(12, 24)); }
}

// ---- What lies in the ground, where such things lie: oil and gas in old basins and under shallow seas, coal by worn-down hills, iron and uranium in ancient plains, rare earths where the crust was torn or folded.
const NAMES = { oil: ['Field', 'Basin', 'Wells', 'Bank'], gas: ['Field', 'Dome', 'Basin', 'Bank'], coal: ['Seam', 'Basin', 'Pits', 'Ridge'], iron: ['Range', 'Hills', 'Mountain', 'Pits'], uranium: ['Mine', 'Flats', 'Hills'], rare: ['Valley', 'Mine', 'Ridge'] };
export function findSites(world, L, plan, names, seed) {
    const rnd = dice(seed), n = noiseOf(seed + 1), g = globe(W), { cities, nations } = world, sites = world.sites = [], ports = cities.filter(c => c.port), at = (p, k, f) => n(p[0] * f + k * 11, p[1] * f, p[2] * f + k * 5), xyz = c => ({ x: c.x, y: c.y, z: c.z }), tiles = t => (t / 256) ** 2, near = (p, list, most) => { let best = null, top = most; const q = { x: p[0], y: p[1], z: p[2] }; for (const c of list) { const d = gap2(c, q); if (d < top) { top = d; best = c; } } return best; };
    const good = { oil: i => L.land[i] ? ramp(-.1, .5, L.basin[i]) * ramp(130, 30, L.relief[i]) : L.offshore[i] < 11 && L.h[i] > -420 ? ramp(0, .45, L.basin[i]) * .9 : 0, gas: i => L.land[i] ? ramp(-.2, .4, L.basin[i]) * ramp(180, 40, L.relief[i]) : L.offshore[i] < 11 && L.h[i] > -420 ? ramp(-.1, .4, L.basin[i]) * .8 : 0,
        coal: i => L.land[i] ? ramp(20, 90, L.lift[i]) * ramp(700, 260, L.lift[i]) * ramp(.1, .6, L.wet[i]) : 0, iron: i => L.land[i] ? ramp(.15, -.4, L.basin[i]) * ramp(500, 120, L.lift[i]) : 0, uranium: i => L.land[i] ? (ramp(.1, -.3, L.basin[i]) * .7 + ramp(.4, .1, L.wet[i]) * .5) * ramp(900, 200, L.lift[i]) : 0, rare: i => L.land[i] ? max(ramp(180, 700, L.lift[i]), ramp(.08, .35, L.rift[i])) : 0 };
    const share = {}, add = (res, i, p, c, worth) => { sites.push({ i: 0, res, x: r5(p[0]), y: r5(p[1]), z: r5(p[2]), cell: cellAt(world.n, ...p.map(r5)), city: c.i, sea: !L.land[i], rich: round(clamp(.5 + worth * rnd.in(.2, 1.6), .5, 2) * 10) / 10, name: `${names.city(nations[c.nation].tongue)} ${rnd.of(NAMES[res])}` }); const k = res + c.nation; share[k] = (share[k] || 0) + 1; };
    // One more of `res`: the best of many places looked at, not beside another, and no country gets too large a share.
    const seek = (res, look, only = -1, k = 0) => {
        let best = null, top = .04; for (let t = 0; t < look; t++) {
            let i; if (only < 0) i = pixel(W, rnd.way()); else { const c = rnd.of(nations[only].cities), q = rnd.way(), d = rnd.in(1.5, 8) / 256 * 1.3; i = pixel(W, unit([c.x + q[0] * d, c.y + q[1] * d, c.z + q[2] * d])); } const land = L.land[i]; if (!land && (res !== 'oil' && res !== 'gas' || L.offshore[i] < 1.4) || land && L.inland[i] < .7) continue;
            const p = unit(g.at(i)), v = good[res](i) * (.35 + .65 * ramp(-.25, .4, at(p, k, 7))) + (only < 0 ? 0 : .05); if (v <= top || (land ? !world.dry(p) : world.coastAt(p) > .5) || near(p, sites, tiles(1.35)) || near(p, cities, tiles(1.2))) continue; const own = land ? world.regionNear(p) : near(p, ports, tiles(11))?.i ?? -1; if (own < 0 || only >= 0 && cities[own].nation !== only) continue; const c = cities[own], q = { x: p[0], y: p[1], z: p[2] }; if (land && gap2(xyz(c), q) > tiles(10)) continue;
            if (sites.some(s => s.res === res && gap2(s, q) < tiles(4))) continue; const had = share[res + c.nation] || 0; if (had >= (nations[c.nation].major ? 6 : 3)) continue; const u = v * (1 - had * .07); if (u > top) { top = u; best = { i, p, c, u }; }
        }
        if (best) add(res, best.i, best.p, best.c, best.u); return !!best;
    };
    let k = 0; for (const res in plan.sites) { k++; for (let m = 0; m < plan.sites[res]; m++) seek(res, 420, -1, k); } const order = Object.keys(NAMES); for (const v of nations) if (v.major) for (let t = 0, from = rnd.int(0, 5); t < 6; t++) { const res = order[(from + t) % 6], has = sites.filter(s => cities[s.city].nation === v.i); if (has.length < 3 && !has.some(s => s.res === res)) seek(res, 300, v.i, 0); }
    sites.sort((a, b) => order.indexOf(a.res) - order.indexOf(b.res)); sites.forEach((s, i) => { s.i = i; });
}
// What the ground of a cell is like, for data.js GROUND.
export const kindOf = L => (p, city) => { if (city) return KINDS.indexOf('city'); const i = pixel(W, p), x = i & W - 1, r = i - x, five = a => (a[i] * 2 + a[r + (x + 1 & W - 1)] + a[r + (x - 1 & W - 1)] + (a[i + W] ?? a[i]) + (a[i - W] ?? a[i])) / 6, rough = five(L.relief); return KINDS.indexOf(five(L.ice) > 127 ? 'ice' : rough > 330 || L.h[i] > 2800 && rough > 220 ? 'peaks' : rough > 135 ? 'hills' : five(L.wood) > 132 ? 'forest' : five(L.bare) > 127 ? 'desert' : 'plain'); };
// The world as the game wants it, without what was only needed to make it.
export function finish(world, bridges, canals, names) {
    const { nations, cities } = world, tongue = p => nations[cities[max(0, world.regionNear(p))].nation].tongue, waters = canals.map(c => `${names.city(tongue(c.a))} Canal`), xyz = p => p.map(r5);
    world.bridges = bridges.map(b => { const t = tongue(b.a), name = names.city(t); return { name: `${name} Bridge`, water: b.water.canal >= 0 ? waters[b.water.canal] : `${names.city(t)} Strait`, a: xyz(b.a), b: xyz(b.b) }; }); world.canals = canals.map((c, i) => ({ name: waters[i], a: xyz(c.a), b: xyz(c.b) }));
    world.nations = nations.map(v => ({ i: v.i, code: v.code, iso2: v.iso2, name: v.name, adj: v.adj, color: v.color, pop: v.pop, gdp: v.gdp, land: v.land, capital: v.cities[0].i, cities: v.cities.map(c => c.i), major: v.major, blocs: v.blocs, arms: v.arms, nukes: v.nukes, near: v.near, traits: v.traits, style: v.style }));
    world.cities = cities.map(c => ({ i: c.i, name: c.name, nation: c.nation, x: c.x, y: c.y, z: c.z, cell: c.cell, pop: c.pop, gdp: c.gdp, capital: c.capital, coast: c.coast, port: c.port, size: c.size })); return world;
}
