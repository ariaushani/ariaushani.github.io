// War as a rival wages it: a campaign has one city as its goal, a place to gather, and the forces that belong to it. Guns, aircraft, ships and missiles work for the
// same goal; infantry takes the city. When the odds turn, it falls back, and after a while it gives up and looks elsewhere.
import { BUILDINGS, MISSILES, UNITS } from './data.js';
import { atWar } from './sim-pacts.js';
import { roomAt } from './sim-world.js';
import { chord, clamp, crowd, days, enemiesNear, far, gap2, most, nearest, oursNear, random, total, towards, worth } from './ai-view.js';
import { WORTH, alliesOf, citiesOf, cityWorth, forceOf, nukesOf } from './talk.js';

const { ceil, floor, max, min } = Math;
const GUNS = new Set(['artillery', 'rockets', 'sam']), taker = u => UNITS[u.line].takes >= 1;
const lands = u => UNITS[u.line].kind === 'land';

// ---- What a city would cost to take: the forces we see near it, or a fair guess when we see none, and what is built there.
export function guarded(W, c) {
    const { state } = W, city = state.cities[c], f = city.owner, near = enemiesNear(W, city, 5.5).filter(u => lands(u)), own = citiesOf(state, f).length || 1, capital = W.world.cities[c].capital;
    const all = forceOf(state, f), guess = all * .42 / own * (capital ? 1.7 : 1) + min(14, all * .07), walls = total(state.buildings, b => (b.p === f && b.hp > 0 && b.type === 'bunker' && gap2(b, city) < chord(2.6) ? 1.6 * b.hp / b.max : 0));
    return max(crowd(near), near.length ? guess * .6 : guess) + walls;
}
// The best goal there is now, or null. Close to our land, worth having, and not held too firmly.
function choose(W) {
    const { state, p, mind, foes, world, touch } = W, taken = new Set(mind.fronts.map(f => f.city)); let best = null, top = .55;
    const friendly = i => { const o = state.cities[i].owner; return o === p || alliesOf(state, p).includes(o); }, ships = W.sea.length > 0 || W.cities.some(c => world.cities[c.i].coast);
    for (const f of foes) {
        const done = mind.goals.length && !mind.goals.some(g => state.cities[g].owner === f), weak = forceOf(state, p) < forceOf(state, f) * .6;
        for (const j of citiesOf(state, f)) {
            if (taken.has(j) || mind.tired[j] > W.t) continue; const c = state.cities[j], mine = world.cities[j].nation === p, theirs = world.cities[j].nation !== f && world.cities[j].nation !== p, goal = mind.goals.includes(j);
            if (done && !mine && !theirs || weak && !mine) continue;             // it has what it came for, or does better to hold what it has
            const by = touch[j].filter(friendly), home = by.length ? most(by, i => (state.cities[i].owner === p ? 1 : 0) - gap2(state.cities[i], c) * 40) : null, sea = home === null;
            if (sea && (!ships || !world.cities[j].coast)) continue; const from = home ?? most(W.cities.filter(q => world.cities[q.i].coast), q => -gap2(q, c))?.i; if (from === undefined || from === null) continue;
            const d = far(state.cities[from], c); if (sea && d > (W.rich > .6 ? 120 : 30)) continue;
            const D = guarded(W, j), v = (cityWorth(state, j) + (mine ? 45 : theirs ? 16 : 0) + (goal ? 50 : 0) + (c.hp < 60 ? 10 : 0)) / (12 + D * 2.4 + d * (sea ? .9 : .7)) * (sea ? .55 : 1) * (.85 + .3 * random(mind));
            if (v > top) { top = v; best = { foe: f, city: j, stage: from, sea, D }; }
        }
    }
    return best;
}
const alive = (W, f) => { const set = new Set(f.ids), list = W.land.filter(u => set.has(u.id)); if (list.length !== f.ids.length) f.ids = list.map(u => u.id); return list; };
// Those who can be spared: not already on a campaign, not standing where it is hottest, not worn out.
function spare(W, near, sea) {
    const { mind } = W, busy = new Set(mind.fronts.flatMap(f => f.ids)), heat = new Map(mind.heat), guards = {}; for (const id in mind.post) guards[mind.post[id]] = (guards[mind.post[id]] || 0) + 1;
    const all = W.land.filter(u => !busy.has(u.id) && !u.boards && u.hp > u.max * .6 && far(u, near) / UNITS[u.line].speed < 48), keep = mind.plan || W.kind.greed > 1 ? .25 : .35;
    // The nearest first, and the only guard of a city in danger last.
    const cost = new Map(all.map(u => { const c = mind.post[u.id]; return [u, far(u, near) / UNITS[u.line].speed / 22 + (c !== undefined && guards[c] === 1 ? (heat.get(c) || 0) * 1.6 : 0)]; }));
    return all.sort((a, b) => cost.get(a) - cost.get(b)).slice(0, max(0, ceil(W.land.length * (1 - keep)) - busy.size));
}
function raise(W, f, need) {
    const { state } = W, at = state.cities[f.stage], have = alive(W, f); let sum = crowd(have), takers = have.filter(taker).length, guns = have.length - takers;
    if (sum >= need && takers > 1) return;
    for (const u of spare(W, at, f.sea)) { if (sum >= need && takers > 1) break; if (f.ids.length > 22) break; if (!taker(u) && takers < 1 + guns * .5 && sum >= need * .5) continue; f.ids.push(u.id); delete W.mind.post[u.id]; sum += worth(u); if (taker(u)) takers++; else guns++; }
}
const drop = (W, f, rest = 45) => { W.mind.fronts = W.mind.fronts.filter(q => q !== f); if (rest) W.mind.tired[f.city] = W.t + days(rest); };
function send(W, list, kind, at, r) { const go = list.filter(u => !u.boards && !u.task?.ask && far(u, at) > r && !(u.task && u.task.kind === kind && far(u.task, at) < 3 && !u.task.lost)); if (go.length) W.do({ do: kind, ids: go.map(u => u.id), x: at.x, y: at.y, z: at.z }); return go.length; }

export function campaigns(W) {
    const { state, p, mind, t } = W, room = W.war ? clamp(1 + floor((W.land.length - 5) / 9), W.land.length > 1 ? 1 : 0, 3) : 0;
    for (const f of [...mind.fronts]) if (!W.war && f !== mind.fronts[0]) drop(W, f, 0);
    // A second campaign waits until the first has all it needs.
    if (mind.fronts.length < room && !(mind.next > t) && mind.fronts.every(f => f.has >= f.need || f.phase === 'go')) { const c = choose(W); if (c) mind.fronts.push({ foe: c.foe, city: c.city, stage: c.stage, sea: c.sea, phase: 'mass', t, ids: [], fails: 0 }); else mind.next = t + days(8); }
    for (const f of [...mind.fronts]) {
        const goal = state.cities[f.city], war = atWar(state, p, f.foe), planned = mind.plan && mind.plan.city === f.city;
        if (goal.owner === p) { const stay = alive(W, f).filter(u => far(u, goal) < 4).sort((a, b) => UNITS[b.line].takes - UNITS[a.line].takes).slice(0, 2); for (const u of stay) mind.post[u.id] = f.city; drop(W, f, 0); mind.next = 0; continue; }
        if (goal.owner !== f.foe && !atWar(state, p, goal.owner) || !war && !planned) { drop(W, f, 0); continue; } f.foe = goal.owner;
        if (state.cities[f.stage].owner !== p && !alliesOf(state, p).includes(state.cities[f.stage].owner)) { const c = most(W.cities, q => -gap2(q, goal)); if (!c) return; f.stage = c.i; }
        const D = guarded(W, f.city), need = D * (1.35 + .25 * W.level.nerve) + 1.6; if (f.phase === 'mass') raise(W, f, need);
        const own = alive(W, f), at = towards(state.cities[f.stage], goal, f.sea ? 0 : min(1.4, far(state.cities[f.stage], goal) * .3)), size = crowd(own); f.need = Math.round(need * 10) / 10; f.has = Math.round(size * 10) / 10;
        if (!own.length) { if (t - f.t > days(20)) drop(W, f); continue; }
        if (f.phase === 'mass') {
            send(W, own, 'move', at, 2.6); const here = crowd(own.filter(u => far(u, at) < 4.5)), old = (t - f.t) / days(1); f.here = Math.round(here * 10) / 10;
            if (!war) continue; if (here > size * .7 && here >= D * 1.05 && own.some(taker) || here >= D * 1.35 + 1 && own.some(u => taker(u) && far(u, at) < 4.5) || old > 45 && here > D * .75 && own.some(taker)) { f.phase = 'go'; f.t = t; } else if (old > 60) { drop(W, f); continue; } else continue;
        }
        // On the march. Whoever is beaten off comes back to the start.
        const near = own.filter(u => far(u, goal) < 7), foe = crowd(enemiesNear(W, goal, 5.5).filter(lands)), strong = crowd(near);
        if (near.length && strong < foe * .5 && size < foe * .8) { f.fails++; W.do({ do: 'move', ids: own.map(u => u.id), ...xyzOf(at) }); if (f.fails > 1) { drop(W, f, 70); continue; } f.phase = 'mass'; f.t = t; continue; }
        if (t - f.t > days(f.sea ? 110 : 75)) { drop(W, f, 60); continue; }
        const front = own.filter(u => !GUNS.has(u.line)), guns = own.filter(u => GUNS.has(u.line));
        send(W, front, 'charge', goal, .9); if (guns.length) send(W, guns, f.sea && guns[0].afloat ? 'move' : 'charge', f.sea ? goal : towards(goal, state.cities[f.stage], 2.4), 1.2);
        if (size < need * .8 && t % 3 === 0) raise(W, f, need);
    }
    mind.stage = mind.fronts[0]?.stage ?? -1;
}
const xyzOf = o => ({ x: o.x, y: o.y, z: o.z });

// ---- The air. Fighters hold the sky over the front and over the city in most danger. Everything else flies at whatever hurts most, if it isn't too well guarded.
export function airwar(W) {
    const { state, p, mind, t } = W; if (!W.air.length) return; if (!W.war) { recall(W); return; }
    const front = mind.fronts.find(f => f.phase === 'go') || mind.fronts[0], goal = front && atWar(state, p, state.cities[front.city].owner) ? state.cities[front.city] : null, home = mind.alarm ? state.cities[mind.alarm.city] : mind.heat.length ? state.cities[mind.heat[0][0]] : W.cities[0]; if (!home) return;
    const ready = W.air.filter(u => !u.up && u.home && u.rest <= 0 && u.hp > u.max * .6), foes = W.enemies(), shield = state.buildings.filter(b => b.type === 'battery' && b.done >= 1 && b.hp > 0 && atWar(state, p, b.p)), sams = foes.filter(u => u.line === 'sam' || u.line === 'destroyer');
    // Fighters: some up, the others wait for the alarm by themselves.
    const spot = mind.alarm ? home : goal || home, wings = W.air.filter(u => u.line === 'fighter'), up = wings.filter(u => u.task?.kind === 'patrol'), much = W.n.stock.fuel > 25 ? ceil(wings.length * .5) : 0;
    for (const u of up) if (far(u.task, spot) > 6 || up.indexOf(u) >= much) W.do({ do: 'stop', ids: [u.id] });
    if (up.length < much) { const go = ready.filter(u => u.line === 'fighter' && !u.task && far(u, spot) < UNITS.fighter.reach * .85).slice(0, much - up.length); if (go.length) W.do({ do: 'patrol', ids: go.map(u => u.id), ...xyzOf(spot) }); }
    const hunters = ready.filter(u => u.line !== 'fighter' && !u.task); if (!hunters.length || W.n.stock.fuel < 6) { rebase(W, spot); return; }
    const list = [], r6 = chord(6), add = (o, v) => { let risk = 1; for (const b of shield) if (b !== o && gap2(b, o) < chord(BUILDINGS.battery.range)) risk *= .6; for (const s of sams) if (s !== o && gap2(s, o) < chord(5)) risk *= .75; list.push({ o, v, risk, left: o.hp }); };
    for (const u of foes) { if (u.up) continue; const w = WORTH[u.line]; let v = .5; if (goal && gap2(u, goal) < r6) v = 2.4; if (home && gap2(u, home) < r6) v = 3; if (UNITS[u.line].kind === 'sea') v = max(v, 1.3); if (u.line === 'sam') v *= 1.3; add(u, v * w * (1.6 - .6 * u.hp / u.max)); }
    for (const b of state.buildings) { if (b.hp <= 0 || !atWar(state, p, b.p)) continue; const near = goal && gap2(b, goal) < chord(4.5), v = near ? { bunker: 3, battery: 3.4, airbase: 2, base: 1.4 }[b.type] || 0 : { airbase: 1.2, battery: .8, silo: 1.8, works: 1, refinery: .9, port: .7, radar: .5 }[b.type] || 0; if (v) add(b, v * (1.4 - .4 * b.hp / b.max)); }
    if (list.length) for (const u of hunters) {
        const d = UNITS[u.line], bites = o => (o.line ? d.hit[UNITS[o.line].class] : d.hit.build) || 0; let best = null, top = .12;
        for (const g of list) { if (g.left <= 0) continue; const hit = bites(g.o); if (!hit || far(u, g.o) > d.reach * .92) continue; const v = g.v * min(1.3, hit * d.rounds / 160) * (d.hidden ? .5 + .5 * g.risk : g.risk) - (g.risk < .4 && !d.hidden ? 1 : 0); if (v > top) { top = v; best = g; } }
        if (best && W.do({ do: 'attack', ids: [u.id], id: best.o.id }).ok) best.left -= bites(best.o) * d.rounds * .8;
    }
    rebase(W, spot);
}
// Bases further forward are used when the front has moved out of reach.
function rebase(W, spot) {
    const { mind, t } = W; if (mind.moved > t) return; mind.moved = t + days(9);
    const homes = [...W.up('airbase'), ...W.sea.filter(u => u.line === 'carrier')]; if (homes.length < 2) return;
    const best = most(homes.filter(h => roomAt(W.state, h) > 0), h => -far(h, spot)); if (!best) return;
    const far1 = W.air.filter(u => !u.up && !u.task && far(u, spot) > UNITS[u.line].reach * .8 && far(best, spot) < far(u, spot) * .75 && u.home !== best.id).slice(0, roomAt(W.state, best)); if (far1.length) W.do({ do: 'base', ids: far1.map(u => u.id), id: best.id });
}
const recall = W => { const out = W.air.filter(u => u.task && u.task.kind !== 'base'); if (out.length) W.do({ do: 'stop', ids: out.map(u => u.id) }); };

// ---- The sea. In war the fleet keeps together: it meets what threatens our coast, helps a landing, or shuts the enemy's harbours. In peace a pair of ships shows the flag.
export function seawar(W) {
    const { state, p, mind, t } = W, { sea } = W; if (!sea.length) return; const ports = W.up('port');
    const hurt = sea.filter(u => u.hp < u.max * .45); if (hurt.length && ports.length) for (const u of hurt) { const h = nearest(ports, u); if (far(u, h) > 2 && !(u.task && far(u.task, h) < 3)) W.do({ do: 'move', ids: [u.id], ...xyzOf(h) }); }
    const fit = sea.filter(u => u.hp >= u.max * .45);
    if (!W.war) {
        if (!ports.length || mind.cruise > t) return; mind.cruise = t + days(40 + 30 * random(mind));
        const idle = fit.filter(u => !u.task && u.line !== 'carrier'), a = ports[0]; if (fit.length < 3 || fit.some(u => u.task?.kind === 'patrol')) { const away = idle.filter(u => far(u, nearest(ports, u)) > 5); if (away.length) for (const u of away) W.do({ do: 'move', ids: [u.id], ...xyzOf(nearest(ports, u)) }); return; }
        const pair = idle.sort((x, y) => gap2(x, a) - gap2(y, a)).slice(0, 2), to = ports.length > 1 ? most(ports.slice(1), b => (far(a, b) < 60 ? far(a, b) : -1)) : null; if (pair.length && to) W.do({ do: 'patrol', ids: pair.map(u => u.id), ...xyzOf(to) }); return;
    }
    if (mind.sail > t || !fit.length) return; mind.sail = t + days(4);
    const fleet = fit.filter(u => u.line !== 'carrier'), big = fit.filter(u => u.line === 'carrier'), lead = most(fleet.length ? fleet : big, u => worth(u) - far(u, nearest(fit, u)) * .1), strong = crowd(fleet), foes = W.enemies().filter(u => UNITS[u.line].kind === 'sea');
    let goal = null, how = 'charge'; const danger = foes.filter(u => W.cities.some(c => W.world.cities[c.i].coast && gap2(u, c) < chord(14)) || gap2(u, lead) < chord(16));
    if (danger.length) { const d = nearest(danger, lead); if (crowd(danger.filter(u => gap2(u, d) < chord(6))) < strong * 1.15) goal = d; else { goal = ports.length ? nearest(ports, lead) : null; how = 'move'; } }
    if (!goal) { const f = mind.fronts.find(q => q.sea || W.world.cities[q.city].port); if (f && atWar(state, p, f.foe) && W.world.cities[f.city].port && far(lead, state.cities[f.city]) < 160) { const [x, y, z] = W.world.cities[f.city].port; goal = { x, y, z }; } }
    if (!goal) { const doors = state.buildings.filter(b => b.type === 'port' && b.hp > 0 && atWar(state, p, b.p)), d = most(doors, b => -far(b, lead) - total(foes, u => (gap2(u, b) < chord(8) ? worth(u) * 4 : 0)) - total(state.buildings, q => (q.type === 'battery' && q.p === b.p && gap2(q, b) < chord(6) ? 8 : 0))); if (d && far(d, lead) < 220 && strong > 3) goal = towards(d, lead, 4); }
    if (!goal) { const h = ports.length ? nearest(ports, lead) : null; if (h && far(lead, h) > 6) { goal = h; how = 'move'; } } if (!goal) return;
    const go = fleet.filter(u => far(u, goal) > 3 && !(u.task && far(u.task, goal) < 4)); if (go.length) W.do({ do: how, ids: go.map(u => u.id), ...xyzOf(goal) });
    if (big.length) { const back = ports.length ? towards(goal, nearest(ports, goal), min(14, far(goal, nearest(ports, goal)))) : goal, move = big.filter(u => far(u, back) > 5 && !(u.task && far(u.task, back) < 6)); if (move.length) W.do({ do: 'move', ids: move.map(u => u.id), ...xyzOf(back) }); }
}

// ---- Missiles: at what stands in the way of a campaign, then at bases and plants.
export function missiles(W) {
    const { state, p, n, mind, t } = W, m = n.missiles; if (!W.war || !(m.cruise + m.ballistic > 0) || mind.fired > t) return; const silos = W.up('silo'); if (!silos.length) return;
    const f = mind.fronts[0], goal = f ? state.cities[f.city] : null, list = state.buildings.filter(b => b.hp > 0 && b.done >= 1 && atWar(state, p, b.p)).map(b => ({ b, v: ({ battery: 2.4, bunker: 1.6, airbase: 2, silo: 2.6, works: 1.3, refinery: 1.3, port: 1, coalplant: .9, gasplant: .9, nuclear: 0, base: .9 }[b.type] || 0) * (goal && gap2(b, goal) < chord(5) ? 2 : 1) * (.7 + .6 * random(mind)) })).filter(q => q.v > .8).sort((a, b) => b.v - a.v);
    let shots = 0; for (const { b } of list) { if (shots >= 2) break; const near = nearest(silos, b), kind = m.ballistic > 0 && b.hp > 180 && far(near, b) < MISSILES.ballistic.reach ? 'ballistic' : m.cruise > 0 && far(near, b) < MISSILES.cruise.reach ? 'cruise' : null; if (kind && W.do({ do: 'launch', missile: kind, id: b.id, ...xyzOf(b) }).ok) shots++; }
    mind.fired = t + days(shots ? 5 : 9);
}
// The last weapon. Used in answer to one, or when the country itself is about to be lost, and even then not by everybody.
export function atoms(W) {
    const { state, p, mind, t, world } = W, T = state.talk; if (!W.war || !nukesOf(state, p) || !W.up('silo').length || mind.last > t) return;
    const hit = W.foes.filter(q => (T.past[p * state.nations.length + q]?.nuked?.[1] ?? -1) > (mind.last || 0)), first = hit.length ? most(hit, q => forceOf(state, q)) : -1;
    let foe = first; if (foe < 0) {
        const lost = world.nations[p].cities.filter(c => state.cities[c].owner !== p).length / world.nations[p].cities.length, head = state.cities[world.nations[p].capital], late = head.owner !== p || head.by >= 0 && head.hp < 40;
        if (!late || lost < (head.owner !== p ? .1 : .25) || state.level === 'calm' || !(mind.nuclear === 2)) return; foe = head.owner !== p ? head.owner : head.by; if (foe < 0 || nukesOf(state, foe) > 0 && head.owner === p) return;
    }
    // At their forces and their arms, away from our own land and people.
    const list = state.buildings.filter(b => b.p === foe && b.hp > 0 && (b.type === 'silo' || b.type === 'airbase' || b.type === 'works' || b.type === 'base')), aim = most(list, b => (b.type === 'silo' ? 3 : 2) + total(W.enemies(), u => (u.p === foe && gap2(u, b) < chord(4) ? .5 : 0)) - (W.cities.some(c => gap2(c, b) < chord(7)) ? 9 : 0)); if (!aim) return;
    if (W.do({ do: 'launch', missile: 'nuke', id: aim.id, ...xyzOf(aim) }).ok) mind.last = t + days(40);
}
