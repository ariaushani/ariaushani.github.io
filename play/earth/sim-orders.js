// Orders: the only way anybody changes the game. Each one is checked, then done, or refused with a reason a player can read.
import { BUILDINGS, LIMITS, MISSILES, PACTS, SELL, TAX, TECHS, TICK, TRADED, UNITS } from './data.js';
import { KM, chord, far, gap2, unit } from './globe.js';
import { closed, flies, isBuilding, isUnit, lacks, pay, refund, sails, stats } from './sim-rules.js';
import { addBuilding, at, buildingsNear, buildingsOf, cellOf, changed, find, hostile, live, mayEnter, roomAt, seen, siteOwner, soilAt, tell, unitsOf, xyz } from './sim-world.js';
import { The, allied, declare, end, hand, hooks, lacksGoods, peace, sanction, sign, the } from './sim-pacts.js';
import { bite, kill, launch } from './sim-fight.js';
import { ask, next, spots, stands } from './sim-move.js';
import { homeOf } from './sim-air.js';
import { labRate, room } from './sim-money.js';
import { daysFor, missileRoom } from './sim-work.js';
import { nearestDry, nearestSea } from './nav.js';

const no = why => ({ ok: false, why }), yes = more => ({ ok: true, why: '', ...more }), { min, max } = Math, built = [];
const an = name => (/^[aeiou]/i.test(name) ? 'an ' : 'a ') + name.toLowerCase(), km = tiles => `${Math.round(tiles * KM / 10) * 10} km`;
export const limits = (state, p) => ({ units: unitsOf(state, p).length, most: LIMITS.own, buildings: buildingsOf(state, p).length, mostBuildings: LIMITS.ownBuildings });

// ---- Where a building may stand
export function canPlace(state, p, type, place) {
    const def = BUILDINGS[type], n = state.nations[p], L = live(state), { world, nav } = L; if (!def) return no('There is no such building.');
    const early = closed(n, def); if (early) return no(early); const raw = place && xyz(place); if (!raw?.every(Number.isFinite) || !(raw[0] || raw[1] || raw[2])) return no('That is not a place.');
    let spot = at(unit(raw)), site = -1, good = 1, city;
    if (def.on === 'deposit') {
        let least = chord(3), other = ''; for (const s of world.sites) { const d = gap2(s, spot); if (d > least) continue; if (!def.digs.includes(s.res)) { other = 'wrong'; continue; } least = d; site = s.i; }
        if (site < 0) return no(other ? `${def.name}s can’t use what lies here.` : `Put it on a deposit of ${def.digs.map(r => ({ oil: 'oil', gas: 'gas', coal: 'coal', iron: 'iron', uranium: 'uranium', rare: 'rare earths' })[r]).join(', ').replace(/, ([^,]*)$/, ' or $1')}.`);
        const s = world.sites[site], lord = siteOwner(state, site); if (lord < 0) return no('This deposit is too far from any city.'); if (lord !== p) return no(`This deposit belongs to ${the(state, lord)}.`); if (state.sites[site].b) return no('Something is already working this deposit.');
        spot = at([s.x, s.y, s.z]); good = s.rich; city = L.facts.siteCity[site];
    } else {
        let cell = cellOf(L, spot);
        if (def.on === 'coast') {
            // A harbour wants land under it and open water in front.
            const near = world.cities.find(c => c.port && state.cities[c.i].owner === p && gap2(at(c.port), spot) < chord(2.5) && free(state, type, at(dryBy(world, c.port)))); if (near) spot = at(dryBy(world, near.port)); else if (!world.dry(xyz(spot))) { const s = nearestDry(world, spot); if (s && gap2(at(s), spot) < chord(1.5)) spot = at(s); } cell = cellOf(L, spot);
            const sea = nearestSea(world, spot); if (!sea || gap2(at(sea), spot) > chord(2.2)) return no('A naval base must stand on the coast.');
        }
        if (!(nav.flag[cell] & 1) || !world.dry(xyz(spot))) return no(def.on === 'coast' ? 'Put it on the shore.' : 'It can’t stand in water.');
        city = world.regionNear(xyz(spot)); if (city < 0) return no('Nobody lives here.'); const lord = state.cities[city].owner; if (lord !== p) return no(`This land belongs to ${the(state, lord)}.`);
        if (!world.nations.length || !nearOwn(state, p, spot)) return no(`Too far from your cities. Build within ${km(LIMITS.reach)} of one.`);
        const c = state.cities[city], size = world.cities[city].size; if (gap2(c, spot) < chord(LIMITS.town + size * .12) && def.on !== 'coast') return no('That is in the middle of a city.');
        if (!free(state, type, spot)) return no('Something else stands here.');
        const ground = nav.ground[cell]; if (ground === 4 && type !== 'radar' && type !== 'bunker') return no('The mountains are too steep here.');
        if (type === 'farm') { good = soilAt(L, cell, spot.y); if (good < .1) return no('Nothing grows here.'); }
        const lat = Math.asin(Math.abs(spot.y)) * 57.3; if (type === 'solar') good = max(.35, 1.25 - max(0, lat - 20) / 45) * (ground === 5 ? 1.2 : 1);
        if (type === 'wind') good = min(1.5, .6 + (nav.flag[cell] & 4 || world.shore(xyz(spot)) < 2 ? .4 : 0) + max(0, lat - 25) / 60);
    }
    if (state.cities[city].riot > 0) return no('There are riots here. Nobody would work.');
    if (buildingsOf(state, p).length >= LIMITS.ownBuildings) return no(`You can’t have more than ${LIMITS.ownBuildings} buildings.`);
    if (state.buildings.length >= LIMITS.buildings && n.brain) return no('The world is full.');
    return yes({ ...spot, site, good: Math.round(good * 100) / 100, city });
}
const dryBy = (world, port) => world.dry(port) ? port : nearestDry(world, port) || port;
const nearOwn = (state, p, spot) => { const r = chord(LIMITS.reach); return state.cities.some(c => c.owner === p && gap2(c, spot) <= r); };
const free = (state, type, spot) => { const mine = BUILDINGS[type].size; for (const b of buildingsNear(state, spot, mine + 1, built)) if (gap2(b, spot) < chord((mine + BUILDINGS[b.type].size) * LIMITS.gap)) return false; return true; };

// ---- What can be made, bought and studied now, and why not
export function buildable(state, p) {
    const n = state.nations[p]; return Object.keys(BUILDINGS).map(type => { const def = BUILDINGS[type], why = closed(n, def) || lacks(n, def.cost); return { type, cost: def.cost, days: def.days, ok: !why, why }; });
}
const noTrain = (state, p, b, line) => {
    const u = UNITS[line], n = state.nations[p]; if (!u || !BUILDINGS[b.type].trains?.includes(line)) return 'That can’t be made here.';
    const early = closed(n, u); if (early) return early; if (b.queue.length >= LIMITS.queue) return 'The queue is full.';
    if (unitsOf(state, p).length + buildingsOf(state, p).reduce((s, o) => s + o.queue.filter(q => q.line).length, 0) >= LIMITS.own) return `You can’t lead more than ${LIMITS.own} units.`;
    if (n.brain && state.units.length >= (live(state).foes[p].length ? LIMITS.war : LIMITS.units)) return 'The world is full.';
    return u.kind === 'air' && roomAt(state, b) - b.queue.length <= 0 ? 'This base is full. Build another, or send some aircraft elsewhere.' : '';
};
const noArm = (state, p, b, m) => {
    if (!MISSILES[m] || !BUILDINGS[b.type].arms?.includes(m)) return 'That can’t be made here.'; const early = closed(state.nations[p], MISSILES[m]); if (early) return early; if (b.queue.length >= LIMITS.queue) return 'The queue is full.';
    const coming = buildingsOf(state, p).reduce((s, o) => s + o.queue.filter(q => q.missile && (q.missile === 'nuke') === (m === 'nuke')).length, 0); return missileRoom(state, p, m) - coming <= 0 ? 'Your missile complexes are full.' : '';
};
export function offers(state, p, b) {
    if (typeof b === 'number') b = find(state, b); if (!b || !isBuilding(b) || b.p !== p || b.done < 1) return []; const n = state.nations[p], def = BUILDINGS[b.type], out = [];
    for (const line of def.trains || []) { const { cost, days } = UNITS[line], why = noTrain(state, p, b, line) || lacks(n, cost); out.push({ line, cost, days: Math.round(daysFor(state, p, days) * 10) / 10, ok: !why, why }); }
    for (const missile of def.arms || []) { const { cost, days } = MISSILES[missile], why = noArm(state, p, b, missile) || lacks(n, cost); out.push({ missile, cost, days: Math.round(daysFor(state, p, days) * 10) / 10, ok: !why, why }); }
    return out;
}
const noStudy = (state, p, id) => {
    const n = state.nations[p], tech = TECHS[id]; if (!tech) return 'There is nothing like that to study.'; if (n.techs[id]) return 'You know this already.'; if (tech.after && !n.techs[tech.after]) return `Study ${TECHS[tech.after].name.toLowerCase()} first.`;
    if (n.study) return n.study.id === id ? 'You are working on it.' : `Your researchers are busy with ${TECHS[n.study.id].name.toLowerCase()}.`; return buildingsOf(state, p).some(b => b.type === 'lab' && b.done >= 1) ? '' : 'Build a research centre first.';
};
export function studies(state, p) { const n = state.nations[p], rate = labRate(state, p) || 1; return Object.keys(TECHS).map(id => { const t = TECHS[id], why = noStudy(state, p, id) || lacks(n, t.cost); return { id, cost: t.cost, days: Math.round(t.days / rate), known: !!n.techs[id], ok: !why, why }; }); }

// ---- Orders to forces
const mineOf = (state, p, ids) => { const out = [], got = new Set(); for (const id of Array.isArray(ids) ? ids : [ids]) { const u = find(state, id); if (u && isUnit(u) && u.p === p && !got.has(id)) { got.add(id); out.push(u); } } return out; };
const spotOf = cmd => [cmd.x, cmd.y, cmd.z].every(Number.isFinite) && (cmd.x || cmd.y || cmd.z) ? at(unit([cmd.x, cmd.y, cmd.z])) : null;
// `more` puts it behind what they are doing already.
function give(state, u, task, more) {
    if (more && (u.task || u.queue.length)) { if (u.queue.length < LIMITS.orders) u.queue.push(task); return; }
    if (u.task?.kind === 'leave') { u.queue = [task]; return; } u.queue = []; u.target = 0; if (u.boards > 0 && !u.afloat) u.boards = 0;
    if (flies(u)) { u.task = task; if (u.up && u.rounds > 0) u.back = false; } else { u.queue.push(task); next(state, u); }
}
// Which way somebody may not go, or ''.
function barredFrom(state, u, spot) {
    const L = live(state); if (flies(u)) { const home = homeOf(state, u), { reach } = stats(state, u.p, u.line); return home && far(home, spot) > reach ? `Too far. ${UNITS[u.line].name} can go ${km(reach)} from their base.` : ''; }
    if (sails(u)) { const a = L.nav.pool[cellOf(L, u)], b = L.nav.pool[cellOf(L, spot)]; return a && b && a !== b ? 'Ships can’t get there.' : ''; }
    const r = L.world.regionNear(xyz(spot)); return mayEnter(state, u.p, r) ? '' : `Your forces may not enter ${the(state, state.cities[r].owner)}. Ask for military access, or declare war.`;
}
export function startMove(state, units, kind, spot, more) {
    const { world } = live(state), able = []; let why = 'Nobody is selected.', group = units.length > 1 ? state.next++ : 0;
    for (const set of [units.filter(u => UNITS[u.line].kind === 'land'), units.filter(sails), units.filter(flies)]) {
        if (!set.length) continue; let to = spot; if (sails(set[0]) || UNITS[set[0].line].kind === 'land') { if (!stands(live(state), set[0], spot) || world.dry(xyz(spot)) === sails(set[0])) { const s = sails(set[0]) ? nearestSea(world, spot) : nearestDry(world, spot); if (!s) { why = 'They can’t get there.'; continue; } to = at(s); } }
        const can = set.filter(u => { const bad = barredFrom(state, u, to); if (bad) why = bad; return !bad; }), places = spots(state, can, to);
        can.forEach((u, k) => { const { p: q, e, n } = places[k], t = { kind, x: q[0], y: q[1], z: q[2] }; if (e || n) { t.ox = Math.round(e * 100) / 100; t.oy = Math.round(n * 100) / 100; } if (group) t.group = group; if (kind === 'patrol') { const last = more && (u.queue[u.queue.length - 1] || u.task); t.from = last?.x !== undefined ? [last.x, last.y, last.z] : [u.x, u.y, u.z]; } give(state, u, t, more); able.push(u); });
    }
    return able.length ? yes({ n: able.length }) : no(why);
}
const goTo = kind => (state, p, cmd) => { const units = mineOf(state, p, cmd.ids), spot = spotOf(cmd); return !units.length ? no('Nobody is selected.') : !spot ? no('That is not a place.') : startMove(state, units, kind, spot, cmd.more); };
function attack(state, p, cmd) {
    const units = mineOf(state, p, cmd.ids), foe = find(state, cmd.id); if (!units.length) return no('Nobody is selected.'); if (!foe || !seen(state, p, foe)) return no('There is nothing there.');
    if (foe.p === p) return no('That is your own.'); if (!hostile(state, p, foe.p)) return no(`You are not at war with ${the(state, foe.p)}.`); if (isUnit(foe) && flies(foe) && !foe.up) return no('It is on the ground. Attack its base.');
    let why = 'They have nothing that could hurt it.'; const able = units.filter(u => { if (!bite(stats(state, p, u.line), foe)) return false; if (flies(u)) { const bad = barredFrom(state, u, foe); if (bad) { why = bad; return false; } } return true; });
    for (const u of able) give(state, u, { kind: 'attack', id: foe.id, x: foe.x, y: foe.y, z: foe.z, path: null }, cmd.more); return able.length ? yes({ n: able.length }) : no(why);
}
// Aircraft and guns against a place: whatever stands there is hit, and somebody may only be guessed to.
function strike(state, p, cmd) {
    const units = mineOf(state, p, cmd.ids); if (!units.length) return no('Nobody is selected.'); const foe = cmd.id ? find(state, cmd.id) : null; if (cmd.id && !foe) return no('There is nothing there.'); if (foe) return attack(state, p, cmd);
    const spot = spotOf(cmd); if (!spot) return no('That is not a place.'); const L = live(state), r = L.world.regionAt(xyz(spot)); if (r >= 0 && state.cities[r].owner !== p && !hostile(state, p, state.cities[r].owner)) return no(`You are not at war with ${the(state, state.cities[r].owner)}.`);
    const guns = units.filter(u => flies(u) ? u.line !== 'fighter' : stats(state, p, u.line).splash); if (!guns.length) return no('Only aircraft with bombs, and guns, can strike a place.'); let why = '', n = 0;
    for (const u of guns) { if (flies(u)) { const bad = barredFrom(state, u, spot); if (bad) { why = bad; continue; } give(state, u, { kind: 'strike', ...spot }, cmd.more); } else { const to = nearShot(state, u, spot, stats(state, p, u.line)); if (!to) { why = 'They can’t get near enough.'; continue; } give(state, u, { kind: 'strike', ...to, at: xyz(spot), left: 6 }, cmd.more); } n++; }
    return n ? yes({ n }) : no(why);
}
// From where a gun reaches a place: where it stands, or on the way there.
function nearShot(state, u, spot, s) { if (far(u, spot) <= s.range) return at(u); const L = live(state); if (stands(L, u, spot) && !barredFrom(state, u, spot)) return spot; const p = nearestDry(L.world, spot); return p && far(at(p), spot) < s.range && !barredFrom(state, u, at(p)) ? at(p) : null; }
function rebase(state, p, cmd) {
    const units = mineOf(state, p, cmd.ids).filter(flies), to = find(state, cmd.id); if (!units.length) return no('Only aircraft have a base.'); if (!to || to.p !== p || !(to.type === 'airbase' && to.done >= 1 || UNITS[to.line]?.holds)) return no('Choose one of your air bases or carriers.');
    let n = 0, why = 'There is no room there.'; for (const u of units) { if (u.home === to.id) { n++; continue; } if (roomAt(state, to) <= 0) break; const s = stats(state, p, u.line); if (far(u, to) > s.reach * 2) { why = `Too far. ${s.name} can fly ${km(s.reach * 2)} at most.`; continue; } u.home = to.id; changed(state); u.queue = []; u.task = null; u.target = 0; if (!u.up) { u.up = true; u.gas = s.reach * 2.6; u.rest = 0; } u.back = true; n++; }
    return n ? yes({ n }) : no(why);
}

// ---- Orders to buildings
const yard = (state, p, id) => { const b = find(state, id); return !b || !isBuilding(b) || b.p !== p ? { why: 'That is not your building.' } : { b }; };
function build(state, p, cmd) {
    const can = canPlace(state, p, cmd.type, cmd); if (!can.ok) return can; const n = state.nations[p], def = BUILDINGS[cmd.type], short = lacks(n, def.cost); if (short) return no(short); pay(n, def.cost);
    const b = addBuilding(state, p, cmd.type, can, { city: can.city, site: can.site, good: can.good, hp: def.hp * .2, done: 0, works: 0, a: Number.isFinite(cmd.a) ? cmd.a : ((state.next * 2.399) % 6.283) }); tell(state, 'build', b, { id: b.id, p, type: b.type }); return yes({ id: b.id });
}
function train(state, p, { id, line, missile, n = 1 }) {
    const { b, why } = yard(state, p, id); if (!b) return no(why); if (b.done < 1) return no('It isn’t finished yet.'); const nation = state.nations[p]; let made = 0, stop = '';
    for (const most = min(LIMITS.queue, max(1, Math.floor(n) || 1)); made < most; made++) { const def = missile ? MISSILES[missile] : UNITS[line]; stop = missile ? noArm(state, p, b, missile) : noTrain(state, p, b, line); if (!stop) stop = lacks(nation, def.cost); if (stop) break; pay(nation, def.cost); const days = daysFor(state, p, def.days); b.queue.push({ ...(missile ? { missile } : { line }), left: days, need: days }); }
    return made ? yes({ n: made }) : no(stop);
}
function cancel(state, p, { id, at: k }) {
    const { b, why } = yard(state, p, id); if (!b) return no(why); if (b.done < 1) { refund(state.nations[p], BUILDINGS[b.type].cost, .9); kill(state, b, 0, -1, 'sold'); return yes(); }
    const i = k ?? b.queue.length - 1, q = b.queue[i]; if (!q) return no('There is nothing to cancel.'); b.queue.splice(i, 1); refund(state.nations[p], (q.missile ? MISSILES[q.missile] : UNITS[q.line]).cost); return yes();
}
function sell(state, p, { id }) { const { b, why } = yard(state, p, id); if (!b) return no(why); if (b.done < 1) return cancel(state, p, { id }); if (state.t - b.hurtAt < 10 * TICK) return no('Not while it is under attack.'); refund(state.nations[p], BUILDINGS[b.type].cost, SELL * b.hp / b.max); kill(state, b, 0, -1, 'sold'); return yes(); }
function rally(state, p, cmd) { const { b, why } = yard(state, p, cmd.id); if (!b) return no(why); if (!BUILDINGS[b.type].trains || b.type === 'airbase') return no('Nobody marches out of this building.'); b.rally = spotOf(cmd); return yes(); }
function off(state, p, { id, off: on }) { const { b, why } = yard(state, p, id); if (!b) return no(why); if (b.done < 1) return no('It isn’t finished yet.'); b.off = on === undefined ? !b.off : !!on; return yes({ off: b.off }); }

// ---- Missiles
export function launchers(state, p, missile, spot) {
    const def = MISSILES[missile], out = [], ship = missile === 'cruise' ? ['destroyer', 'submarine'] : missile === 'nuke' ? ['submarine'] : []; if (!def) return out;
    for (const b of buildingsOf(state, p)) if (b.type === 'silo' && b.done >= 1 && b.hp > b.max * .3 && !b.off) out.push(b); for (const u of unitsOf(state, p)) if (ship.includes(u.line)) out.push(u);
    return out.map(o => ({ o, d: far(o, spot) })).sort((a, b) => a.d - b.d || a.o.id - b.o.id);
}
function fireMissile(state, p, cmd) {
    const n = state.nations[p], def = MISSILES[cmd.missile]; if (!def) return no('There is no such missile.'); if (!n.missiles[cmd.missile]) return no(`You have no ${def.name.toLowerCase()} ready.`);
    const foe = cmd.id ? find(state, cmd.id) : null, spot = foe ? at(foe) : spotOf(cmd); if (cmd.id && (!foe || !seen(state, p, foe))) return no('There is nothing there.'); if (!spot) return no('That is not a place.');
    const L = live(state), r = L.world.regionAt(xyz(spot)), whose = foe ? foe.p : r >= 0 ? state.cities[r].owner : -1; if (whose === p) return no('That is your own land.'); if (whose >= 0 && !hostile(state, p, whose)) return no(`You are not at war with ${the(state, whose)}.`); if (whose < 0 && !L.foes[p].length) return no('You are not at war with anybody.');
    const all = launchers(state, p, cmd.missile, spot), near = all.filter(l => l.d <= def.reach), ready = near.find(l => state.t - (l.o.fired ?? -99) >= 12); if (!all.length) return no('You have no missile complex.'); if (!near.length) return no(`Too far. It flies ${km(def.reach)}, and the nearest complex is ${km(all[0].d)} away.`); if (!ready) return no('The next one is still being made ready.');
    n.missiles[cmd.missile]--; ready.o.fired = state.t; launch(state, ready.o, cmd.missile, spot, cmd.missile === 'cruise' && foe ? foe.id : 0); return yes({ from: ready.o.id });
}

// ---- The state
function study(state, p, { id }) { const why = noStudy(state, p, id); if (why) return no(why); const n = state.nations[p], t = TECHS[id], short = lacks(n, t.cost); if (short) return no(short); pay(n, t.cost); n.study = { id, left: t.days, need: t.days }; return yes(); }
function tax(state, p, { level }) { if (!TAX[level] || !Number.isInteger(level)) return no('There is no such tax.'); state.nations[p].tax = level; return yes(); }
function trade(state, p, { res, amount }) {
    const n = state.nations[p]; if (!TRADED.includes(res)) return no('That can’t be traded.'); if (!Number.isFinite(amount)) return no('That is not an amount.'); amount = Math.round(amount * 100) / 100; let others = 0; for (const r in n.trade) if (r !== res) others += Math.abs(n.trade[r]); const most = room(state, p);
    if (Math.abs(amount) > Math.abs(n.trade[res] || 0) && others + Math.abs(amount) > most + .01) return no(`Your country can ship ${Math.floor(most)} a day in all. Naval bases carry more.`); if (Math.abs(amount) < .01) delete n.trade[res]; else n.trade[res] = amount; return yes();
}

// ---- Talking, in its plainest form: talk.js takes both of these over when it is there.
const LEAST = { peace: -100, demand: 101, join: 30 };
const agrees = (state, from, to, act) => !!state.nations[to].brain && (state.opinion[to * state.nations.length + from] || 0) >= (PACTS[act]?.least ?? LEAST[act] ?? 101);
function settle(state, from, to, o) {
    if (o.act === 'peace') return peace(state, from, to, { give: o.give, want: o.want }); if (o.act === 'join') return declare(state, to, o.against, { helps: from }); const why = lacksGoods(state, from, o.give) || lacksGoods(state, to, o.want); if (why) return no(why);
    if (PACTS[o.act]) { const r = sign(state, from, to, o.act); if (!r.ok) return r; } hand(state, from, to, o.give); return hand(state, to, from, o.want);
}
function talk(state, p, cmd) {
    const { to, act } = cmd, other = state.nations[to]; if (!other || to === p) return no('There is no such country.'); if (!other.alive) return no(`${The(state, to)} has fallen.`);
    if (act === 'war') return declare(state, p, to); if (act === 'sanction') return sanction(state, p, to, true); if (act === 'lift') return sanction(state, p, to, false); if (act === 'gift') return hand(state, p, to, cmd.give);
    if (act === 'end') return end(state, p, to, cmd.pact || 'trade'); if (!PACTS[act] && !['peace', 'demand', 'join'].includes(act)) return no('They don’t understand.'); if (act === 'peace' ? !hostile(state, p, to) : hostile(state, p, to)) return no(act === 'peace' ? 'You are not at war.' : 'You are at war. Make peace first.');
    if (act === 'join' && !allied(state, p, to)) return no('Only an ally would come.'); const deal = { act, give: cmd.give || null, want: cmd.want || null, against: cmd.against };
    if (!other.brain) { state.offers.push({ id: state.next++, from: p, to, ...deal, until: state.t + 30 * TICK }); tell(state, 'offer', null, { a: p, b: to, p, act }); return yes({ waits: true }); }
    const said = agrees(state, p, to, act); tell(state, 'answer', null, { a: p, b: to, p: to, act, yes: said }); return said ? settle(state, p, to, deal) : no(`${The(state, to)} says no.`);
}
function answer(state, p, cmd) {
    const o = state.offers.find(o => o.id === cmd.offer && o.to === p); if (!o) return no('That offer is gone.'); state.offers = state.offers.filter(q => q !== o); tell(state, 'answer', null, { a: o.from, b: p, p, act: o.act, yes: !!cmd.yes }); return cmd.yes ? settle(state, o.from, p, o) : yes();
}

const DO = {
    move: goTo('move'), charge: goTo('charge'), patrol: goTo('patrol'), attack, strike, base: rebase, build, train, arm: (state, p, c) => train(state, p, { ...c, line: null, missile: c.missile || '-' }), cancel, sell, rally, off, launch: fireMissile, study, tax, trade,
    stop(state, p, cmd) { const units = mineOf(state, p, cmd.ids); if (!units.length) return no('Nobody is selected.'); for (const u of units) { u.queue = []; if (u.task?.kind === 'leave') continue; u.task = null; u.target = 0; u.post = [u.x, u.y, u.z]; if (u.up) u.back = true; if (!u.afloat) u.boards = 0; } return yes({ n: units.length }); },
    stance(state, p, cmd) { const units = mineOf(state, p, cmd.ids); if (!units.length) return no('Nobody is selected.'); if (cmd.stance !== 'free' && cmd.stance !== 'hold') return no('There is no such stance.'); for (const u of units) { u.stance = cmd.stance; u.post = [u.x, u.y, u.z]; } return yes({ n: units.length }); },
    disband(state, p, cmd) { const units = mineOf(state, p, cmd.ids); if (!units.length) return no('Nobody is selected.'); for (const u of units) { refund(state.nations[p], { people: (UNITS[u.line].cost.people || 0) * .8 * u.hp / u.max }); kill(state, u, 0, -1, 'sold'); } return yes({ n: units.length }); },
    talk: (state, p, cmd) => (hooks.talk || talk)(state, p, cmd), answer: (state, p, cmd) => (hooks.answer || answer)(state, p, cmd)
};
export function command(state, p, cmd) {
    const n = state.nations[p]; if (!cmd || !Object.hasOwn(DO, cmd.do)) return no('There is no such order.'); if (!n) return no('There is no such country.'); if (!n.alive) return no('Your country has fallen.'); if (state.over) return no('The game is over.');
    return DO[cmd.do](state, p, cmd) || yes();
}

