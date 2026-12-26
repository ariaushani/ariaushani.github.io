// Who lives on an invented planet: countries that grew from their capitals until mountains, deserts, rivers or a neighbour stopped them, their cities, what lies in the ground, and who sides with whom.
import { BLOCS, GROUND, RIVAL_BLOCS } from './data.js';
import { KM, arc, cellAt, clamp, gap2, unit } from './globe.js';
import { H, TILE, W, dice, globe, half, noiseOf, pixel, ramp, soften, speck } from './planets-land.js';
import { TONGUES, flagOf, namer } from './planets-names.js';

const { floor, min, max, abs, sqrt, round, PI } = Math, w = 1024, h = 512, UNIT = 256 * PI / h, r5 = v => +v.toFixed(5), KINDS = Object.keys(GROUND);
const from = (list, share) => { const x = clamp(share, 0, 1) * (list.length - 1), i = min(list.length - 2, floor(x)); return list[i] + (list[i + 1] - list[i]) * (x - i); }, nice = v => v >= 100 ? round(v) : v >= 10 ? round(v * 10) / 10 : round(v * 100) / 100;

// Everybody sets out at once from the places in `seeds` ([pixel, how fast]) and takes what is reached first. Dear ground is slow. `may(from, to)`: whether one goes there.
function spread(seeds, dear, may, most) {
    const { flat } = globe(w), who = new Int16Array(w * h).fill(-1), at = new Float32Array(w * h).fill(1e9), rings = [], SLOT = 6, put = (i, v, n) => { at[i] = v; who[i] = n; (rings[floor(v * SLOT)] ||= []).push(i); }; seeds.forEach(([i], n) => put(i, 0, n));
    for (let k = 0; k < rings.length; k++) for (let e = 0; rings[k] && e < rings[k].length; e++) {
        const c = rings[k][e], v = at[c], n = who[c]; if (floor(v * SLOT) !== k) continue; const x = c & w - 1, r = c - x, y = r / w, f = max(.05, flat[y]), speed = seeds[n][1];
        for (let j = -1; j <= 1; j++) { if (y + j < 0 || y + j >= h) continue; for (let i = -1; i <= 1; i++) { if (!i && !j) continue; const o = r + j * w + (x + i & w - 1), d = dear[o]; if (d < 0 || !may(c, o)) continue; const t = v + sqrt(i * i * f * f + j * j) * UNIT * (d + dear[c]) / 2 / speed; if (t < at[o] && t < most) put(o, t, n); } }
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
    let who = spread(list.map((c, k) => [c.i, c.major ? rnd.in(1.25, 2.5) : rnd.in(.55, 1.05)]), dear, () => true, 1e4); const size = new Float64Array(list.length), worth = new Float64Array(list.length); for (let i = 0; i < n; i++) if (land[i] && who[i] >= 0) { const a = flat[i >> 10] * UNIT * UNIT; size[who[i]] += a; worth[who[i]] += a * suit[i]; }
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
    who = who.map(v => v < 0 ? -1 : now[v]); const lost = who.some((v, i) => v < 0 && land[i] && dear[i] > 0), reg = spread(cities.map(c => [c.px, 1]), dear, (a, o) => lost && who[o] < 0 || who[o] === cities[reg0(a)]?.nation, 1e5); function reg0(a) { return reg1[a]; } let reg1 = null; void reg;
    return { nations: kept, cities, who, suit, dear, land, offshore, soil, wet, relief };
}
