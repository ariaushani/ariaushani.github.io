// The army in peace and in alarm: which forces to train, which city each of them guards, and who runs to help when one is attacked.
import { BUILDINGS, MISSILES, UNITS } from './data.js';
import { closed, lacks } from './sim-rules.js';
import { roomAt } from './sim-world.js';
import { chord, clamp, crowd, days, far, gap2, most, nearest, oursNear, random, total, towards, worth } from './ai-view.js';
import { WORTH, forceOf, foesOf, has, opinionOf, threatTo } from './talk.js';

const { log2, max, min, sqrt } = Math;

// ---- How afraid to be, and where. Heat is the danger to each city: who lives next to it, how strong they are and how they feel about us.
export function feel(W) {
    const { state, p, mind, foes, cities, world } = W, T = threatTo(state, p); mind.fear = T.p; mind.scare = Math.round(W.war ? max(T.by, 30 + 25 * min(1, total(foes, q => forceOf(state, q)) / (forceOf(state, p) + 1))) : T.by);
    const heat = [], all = state.cities;
    for (const c of cities) {
        let h = .12 + (world.nations[p].capital === c.i ? .35 : 0) + (world.cities[c.i].size || 1) * .05;
        const met = new Set(); for (const o of W.touch[c.i]) { const q = all[o].owner; if (q === p || q < 0 || met.has(q)) continue; met.add(q); h += danger(W, q); }
        if (W.war && world.cities[c.i].coast) for (const q of foes) if (!met.has(q)) { h += .35 * clamp(log2(1 + forceOf(state, q) / 6), 0, 3) * .4; break; }
        if (c.by >= 0) h += 3; heat.push([c.i, Math.round(h * 100) / 100]);
    }
    mind.heat = heat.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
}
export function danger(W, q) {
    const { state, p } = W; if (foesOf(state, p).includes(q)) return 1.6 + clamp(log2((forceOf(state, q) + 1) / (forceOf(state, p) + 1)), -1, 2) * .5;
    if (has(state, p, q, 'ally')) return 0; const op = opinionOf(state, p, q); return clamp((22 - op) / 70, 0, 1.3) * clamp(.5 + log2((forceOf(state, q) + 1) / (forceOf(state, p) + 1)) * .25, .1, 1.2) * (has(state, p, q, 'calm') ? .5 : 1);
}

// ---- What to train: a mix that fits the country, then whatever is furthest behind its share.
export function mix(W) {
    const { state, p, rich, world, mind, war, kind } = W, coast = total(W.cities, c => (world.cities[c.i].coast ? 1 : 0)) / max(1, W.cities.length), island = !W.touch.some((t, i) => state.cities[i].owner === p && t.some(o => state.cities[o].owner !== p)), money = clamp(rich / .5, .15, 1.6);
    const seaman = coast * (island ? 1.6 : .8), land = island ? .55 : 1, attack = mind.plan || kind.greed > 1 ? 1.25 : 1; let air = 0, hard = 0, ships = 0, all = 1;
    if (war) for (const u of W.enemies()) { const w = WORTH[u.line]; all += w; if (UNITS[u.line].kind === 'air') air += w; else if (UNITS[u.line].kind === 'sea') ships += w; else if (UNITS[u.line].class === 'armour') hard += w; }
    const m = {
        infantry: 1.5 * land + .5 / money, special: .25 * money, mech: 1.1 * land * min(1, money + .3) * attack, tank: 1.6 * land * min(1.2, money) * attack, artillery: .9 * land * min(1, money + .3) * attack, rockets: .8 * land * money, sam: .6 + .5 * money + 3 * air / all,
        heli: .7 * land * money + hard / all, fighter: 1.5 * money + 2.5 * air / all, strike: 1.3 * money * attack + hard / all + ships / all, bomber: rich > .8 ? .8 : 0, uav: .8 * min(1, money + .3), corvette: .5 * seaman, destroyer: 1.5 * seaman * money, submarine: .8 * seaman * money + ships / all, carrier: rich > .9 ? .7 * seaman : 0
    };
    // With more money than it can use, a country wants the best rather than the most.
    const plenty = clamp(W.n.stock.money / (5 + (W.n.made?.money || 0) * 50), 0, 1.5); if (plenty > .3) for (const k in m) m[k] *= WORTH[k] ** (plenty * .6);
    if (!W.major && rich < .12) for (const k of ['fighter', 'strike', 'bomber', 'destroyer', 'submarine', 'carrier', 'heli', 'rockets']) m[k] *= .15;
    return m;
}
export function recruit(W, room, reserve) {
    const { n, mind, units } = W, want = mix(W), sum = total(Object.values(want), v => v), have = {}, all = crowd(units) + 6; let takers = 0;
    for (const u of units) { have[u.line] = (have[u.line] || 0) + WORTH[u.line]; if (UNITS[u.line].takes >= 1) takers++; }
    for (const b of W.builds) for (const q of b.queue) if (q.line) { have[q.line] = (have[q.line] || 0) + WORTH[q.line]; if (UNITS[q.line].takes >= 1) takers++; }
    // Every city needs somebody in it before anything else is worth having.
    const bare = takers < min(W.cities.length, 2 + W.cities.length * .6) || (mind.alarm && takers < W.cities.length * 1.5);
    const lines = Object.keys(want).filter(k => want[k] > .02 && !closed(n, UNITS[k]) && UNITS[k].keep * n.thrift < room + .004).sort((a, b) => (want[b] / sum - (have[b] || 0) / all) / sqrt(WORTH[b]) - (want[a] / sum - (have[a] || 0) / all) / sqrt(WORTH[a]));
    if (bare) lines.sort((a, b) => (b === 'infantry' || b === 'mech') - (a === 'infantry' || a === 'mech'));
    const at = W.state.cities[mind.stage >= 0 ? mind.stage : mind.heat[0]?.[0]];
    for (const line of lines.slice(0, 5)) {
        const u = UNITS[line]; if (lacks(n, { ...u.cost, money: u.cost.money + reserve * (W.war ? .2 : .7) })) { if (line === lines[0] && !bare) mind.save = u.cost; continue; }
        const shops = W.up(u.at).filter(b => b.queue.length < 3 && (u.kind !== 'air' || roomAt(W.state, b) - b.queue.length > 0)); if (!shops.length) continue;
        const b = most(shops, s => -s.queue.length * 2 + -(at ? far(s, at) / (W.war || mind.plan ? 12 : 30) : 0) + random(mind) * .5); if (W.do({ do: 'train', id: b.id, line, n: 1 }).ok) return WORTH[line];
    }
    return missiles(W, reserve);
}
// Missiles are made when the silos have room and nothing better can be trained.
function missiles(W, reserve) {
    const { n, mind } = W, shop = W.up('silo').find(b => b.queue.length < 1); if (!shop) return 0;
    const m = n.missiles, cap = W.up('silo').length * BUILDINGS.silo.holds, line = !closed(n, MISSILES.nuke) && m.nuke < cap / 2 && mind.nuclear ? 'nuke' : !closed(n, MISSILES.ballistic) && m.ballistic < m.cruise ? 'ballistic' : 'cruise'; if (line !== 'nuke' && m.cruise + m.ballistic >= cap) return 0;
    for (const k of [line, 'cruise']) { const { cost } = MISSILES[k]; if (!lacks(n, { ...cost, money: cost.money + reserve }) && W.do({ do: 'arm', id: shop.id, missile: k }).ok) return cost.money + .5; } return 0;
}

// ---- Guards. Everyone who isn't on a campaign belongs to a city, more of them where it is hot; mind.post remembers whose place is where.
export function posts(W) {
    const { state, mind, t } = W, gone = new Set(mind.fronts.flatMap(f => f.ids)), free = W.land.filter(u => !gone.has(u.id)), ids = new Set(W.land.map(u => u.id)), { post } = mind;
    for (const id in post) if (!ids.has(+id) || gone.has(+id) || state.cities[post[id]].owner !== W.p) delete post[id];
    if (!free.length || !mind.heat.length) return;
    const sum = total(mind.heat, h => h[1]) || 1, count = {}, want = {}; let left = free.length;
    // The hottest first, each its share, and one for each of the rest while they last.
    for (const [c, h] of mind.heat) { const k = min(left, max(h > .2 || left > W.cities.length ? 1 : 0, Math.round(free.length * h / sum))); want[c] = k; left -= k; } if (left > 0) want[mind.heat[0][0]] += left;
    for (const id in post) count[post[id]] = (count[post[id]] || 0) + 1;
    for (const u of free) { const c = post[u.id]; if (c !== undefined && count[c] > want[c] + (W.war ? 0 : 1)) { count[c]--; delete post[u.id]; } }
    for (const [c] of mind.heat) while ((count[c] || 0) < want[c]) { const u = nearest(free.filter(v => post[v.id] === undefined), state.cities[c]); if (!u) break; post[u.id] = c; count[c] = (count[c] || 0) + 1; }
    const call = {};
    for (const u of free) { const c = post[u.id]; if (c === undefined || u.boards || t - (mind.sent[u.id] ?? -1e9) < days(14)) continue; if (!u.task && far(u, state.cities[c]) > 2.4) (call[c] ||= []).push(u); }
    for (const c in call) { const at = spread(W, state.cities[c], +c); W.do({ do: 'move', ids: call[c].map(u => u.id), ...at }); for (const u of call[c]) mind.sent[u.id] = t; }
}
// Guards stand on the side the danger comes from.
function spread(W, city, c) { const o = most(W.touch[c].filter(i => W.state.cities[i].owner !== W.p), i => danger(W, W.state.cities[i].owner)); return o === null ? { x: city.x, y: city.y, z: city.z } : towards(city, W.state.cities[o], .9); }

// ---- Alarm: enemies near a city of ours. Those closest go, as many as it takes; if it would take more than there are, the city is left to its guards.
export function defend(W) {
    const { state, mind, t } = W; mind.alarm = null; if (!W.war) return;
    const seenNow = W.enemies().filter(u => UNITS[u.line].kind === 'land' && !u.afloat), calls = []; if (!seenNow.length) return;
    for (const c of W.cities) { const r = chord(5.5), foe = seenNow.filter(u => gap2(u, c) < r); if (foe.length) calls.push({ c, foe, size: crowd(foe), top: nearest(foe, c) }); }
    calls.sort((a, b) => value(W, b) - value(W, a)); const used = new Set();
    for (const { c, size, top } of calls.slice(0, 5)) {
        mind.alarm ||= { city: c.i, size: Math.round(size * 10) / 10 }; let here = crowd(oursNear(W.land, c, 3)); const goal = size * 1.25;
        if (here >= goal) { const idle = oursNear(W.land, c, 3).filter(u => !u.task && !used.has(u.id) && u.hp > u.max * .4 && UNITS[u.line].range < 3); if (idle.length && here > size * 1.6) W.do({ do: 'charge', ids: idle.map(u => u.id), x: top.x, y: top.y, z: top.z }); continue; }
        const reach = W.land.filter(u => !used.has(u.id) && !u.boards && u.hp > u.max * .35 && far(u, c) < 45 && far(u, c) > 2.5 && !u.task?.ask && t - (mind.sent[u.id] ?? -1e9) > days(3) && !marching(W, u)).sort((a, b) => gap2(a, c) - gap2(b, c)), go = [];
        for (const u of reach) { if (here >= goal) break; here += worth(u); go.push(u); used.add(u.id); }
        if (go.length && here > size * .55) { W.do({ do: 'charge', ids: go.map(u => u.id), x: c.x, y: c.y, z: c.z }); for (const u of go) { mind.sent[u.id] = t; mind.post[u.id] = c.i; } for (const f of mind.fronts) f.ids = f.ids.filter(id => !go.some(u => u.id === id)); }
    }
}
const value = (W, { c, size }) => (W.world.cities[c.i].capital ? 4 : 1) + (W.world.cities[c.i].size || 1) * .4 + (c.by >= 0 ? 2 : 0) - size * .02;
// Those already at the enemy's gates are not called back.
const marching = (W, u) => W.mind.fronts.some(f => f.phase === 'go' && f.ids.includes(u.id));

