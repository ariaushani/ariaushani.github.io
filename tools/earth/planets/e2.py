p='planets-folk.js'; s=open(p).read()
s=s.replace("// Everybody sets out at once from the places in `seeds` ([pixel, how fast]) and takes what is reached first. Dear ground is slow. `may(from, to)`: whether one goes there.\nfunction spread(seeds, dear, may, most) {","// Everybody sets out at once from the places in `seeds` ([pixel, how fast]) and takes what is reached first. Dear ground is slow, and below 0 nobody goes. `may(who, spot)`: whether that one goes there.\nfunction spread(seeds, dear, may) {")
s=s.replace("if (d < 0 || !may(c, o)) continue;","if (d < 0 || !may(n, o)) continue;").replace("if (t < at[o] && t < most) put(o, t, n);","if (t < at[o]) put(o, t, n);").replace("dear, () => true, 1e4)","dear, () => true)")
i=s.index("    who = who.map(v => v < 0 ? -1 : now[v]); const lost")
s=s[:i]+"""    who = who.map(v => v < 0 ? -1 : now[v]); const region = spread(cities.map(c => [c.px, 1]), dear, (n, o) => who[o] === cities[n].nation || who[o] < 0); for (let i = 0; i < n; i++) if (!land[i] && offshore[i] > 5) region[i] = -1;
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
"""
s=s.replace("import { H, TILE, W, dice","import { W, dice")
open(p,'w').write(s)
p='planets.js'; s=open(p).read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,b)
r("""import { place } from './globe.js';
import { dice, makeLand } from './planets-land.js';
""","""import { KM, place } from './globe.js';
import { ground } from './world.js';
import { W, dice, makeLand } from './planets-land.js';
import { findBridges, findCanals, findPorts, fineHeights, makeLakes, makeNav, shoreline } from './planets-grid.js';
import { growth, paintLook } from './planets-look.js';
import { describe, findSites, finish, kindOf, settle } from './planets-folk.js';
""")
r("damp: 1.12 };","damp: 1.12,\n            nations: [66, 82], majors: [13, 16], cities: 205, sites: { oil: 44, gas: 40, coal: 42, iron: 42, uranium: 24, rare: 26 }, bridges: 6, ponds: 20 };")
r("damp: 1.25, slack: .3 };","damp: 1.25, slack: .3,\n            nations: [74, 90], majors: [13, 16], cities: 190, sites: { oil: 46, gas: 40, coal: 36, iron: 38, uranium: 22, rare: 26 }, bridges: 12, ponds: 10, navy: 1.25, gap: 56 };")
r("damp: 1.05, slack: .3 };","damp: 1.05, slack: .3,\n            nations: [66, 80], majors: [12, 16], cities: 200, sites: { oil: 44, gas: 40, coal: 42, iron: 40, uranium: 24, rare: 26 }, bridges: 8, ponds: 18, sides: true };")
r("damp: .42, slack: .25, dry: true };","damp: .42, slack: .25,\n        nations: [62, 78], majors: [12, 15], cities: 205, sites: { oil: 24, gas: 26, coal: 36, iron: 46, uranium: 30, rare: 30 }, bridges: 5, ponds: 8 };")
r("wind = lat => lon + bow * (1 - (lat - 5) * (lat - 5) / 1500) + ((lat * .043 + rnd.bend) % 2 < 1 ? 1 : -1) * 0; rnd.bend = rnd.in(0, 2);","wind = lat => lon + bow * (1 - (lat - 5) * (lat - 5) / 1500);")
s+="""
// The world for the rules and, unless `look` is false, the pictures for the screen, just as loadWorld() and loadLook() give them for the Earth. step(share, text) hears how far it is.
export async function makePlanet(id, seed = 1, step = () => {}, { size = 4096, look = true } = {}) {
    const root = rootOf(id, seed), plan = planOf(id, root), rest = async (share, text) => { step(share, text); await new Promise(go => setTimeout(go)); };
    const L = await makeLand(plan, root, rest); await rest(.5, 'Greening the plains'); growth(L, root + 400);
    await rest(.54, 'Digging canals'); const canals = findCanals(L.land, root + 1); L.coastPic = shoreline(L, canals, root + 2); const lakes = makeLakes(L, canals, root + 3, plan.ponds); L.lakePic = lakes.pic; L.high = fineHeights(L, L.coastPic, L.lakePic, root + 5);
    await rest(.6, 'Drawing the borders'); const world = { kind: id, name: PLANETS.find(p => p.id === id).name, seed, n: 192, km: KM }, folk = settle(world, L, plan, root + 6); ground(world, L.coastPic, L.lakePic, L.high, world.regionPic, true);
    await rest(.66, 'Finding the ways'); const bridges = findBridges(world, L.land, canals, root + 7, plan.bridges); world.nav = makeNav(world, { inland: L.inland, offshore: L.offshore, bridges, canals, lakes: lakes.all, kindAt: kindOf(L) }); findPorts(world, L.inland);
    await rest(.72, 'Naming the countries'); const names = describe(world, L, plan, folk, root + 8); findSites(world, L, plan, names, root + 10); world.nameRiver = i => { const c = world.regionPic[(i >> 11) * 2 * 4096 + (i & W - 1) * 2]; return c ? names.city(world.nations[world.cities[c - 1].nation].tongue) : ''; };
    const pics = look ? await paintLook(world, L, root + 11, size, rest) : null; finish(world, bridges, canals, names); const region = world.regionPic; delete world.nameRiver; delete world.regionPic; step(1, 'Ready');
    return { world, look: pics && { size, height: { w: 4096, h: 2048, data: L.high }, coast: { w: 4096, h: 2048, data: L.coastPic }, lakes: { w: 4096, h: 2048, data: L.lakePic }, region: { w: 4096, h: 2048, data: region }, ...pics } };
}
"""
open(p,'w').write(s)
