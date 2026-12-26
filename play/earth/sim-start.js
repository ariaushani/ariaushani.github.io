// The first day: what every country has, knows and owes, so that its game begins like its real self.
import { BUILDINGS, CITY, GOODS, LEVELS, LIFE, RES, START, TRADED, UNITS } from './data.js';
import { chord, gap2 } from './globe.js';
import { addBuilding, addUnit, attach, buildingsOf, chance, live, relate, roomAt, siteOwner, sweep, unitsOf } from './sim-world.js';
import { hooks, sign } from './sim-pacts.js';
import { chronicle } from './sim-city.js';
import { day, reckon, upkeep, usual, worthOf } from './sim-money.js';
import { canPlace } from './sim-orders.js';
import { shifted, spots, warm } from './sim-move.js';
import { nearestSea } from './nav.js';

const { min, max, round, floor } = Math;

export function makeState({ world, me = 0, level = 'fair', seed = 1, start = 'today' }) {
    if (typeof me === 'string') me = world.nations.findIndex(n => n.code === me); if (!LEVELS[level]) level = 'fair'; const none = () => Object.fromEntries(RES.map(r => [r, 0]));
    const state = {
        v: 1, world: world.kind || 'earth', seed, rng: seed | 0, t: 0, me, level, start,
        nations: world.nations.map((n, i) => ({
            i, alive: true, brain: i === me ? null : n.major ? 'major' : 'minor', stock: none(), made: none(), used: none(), net: none(), power: { made: 0, used: 0, share: 1 }, tax: 1, study: null, techs: {}, missiles: { cruise: 0, ballistic: 0, nuke: 0 }, trade: {}, bought: {},
            score: 0, history: [], fell: 0, worth: 0, weary: 0, short: {}, told: {}, cut: 0, thrift: 1, burnt: 0, burning: 0, lost: 0, killed: 0, razed: 0, citiesLost: 0, citiesTaken: 0
        })),
        usual: null, cities: world.cities.map(c => ({ i: c.i, owner: c.nation, first: c.nation, hp: CITY.hold, by: -1, calm: CITY.calm, pop: c.pop, x: c.x, y: c.y, z: c.z, cell: c.cell, grown: 1, ruin: 0, riot: 0, since: 0, hurtAt: -9999, guard: 0, waste: 0 })),
        units: [], buildings: [], sites: world.sites.map(s => ({ i: s.i, b: 0 })), shots: [], next: 1, events: [], pending: [], news: [], over: null, waste: 0, nukes: [], blocked: {}, market: Object.fromEntries(TRADED.map(r => [r, 1])),
        pacts: {}, opinion: new Array(world.nations.length ** 2).fill(0), sanctions: {}, offers: [], tension: 20
    };
    attach(state, world); warm(world); for (const n of state.nations) knows(state, world.nations[n.i], n);
    for (const n of state.nations) { n.worth = worthOf(state, n.i); estate(state, world.nations[n.i], n); }
    for (const n of state.nations) forces(state, world.nations[n.i], n);
    for (const n of state.nations) purse(state, world.nations[n.i], n);
    state.usual = usual(state);
    if (hooks.start) { hooks.start(state, world); relate(state); } else if (start !== 'calm') plainTies(state, world);
    for (const n of state.nations) day(state, n); chronicle(state); state.events = []; state.pending = []; state.news = []; return state;
}
// What the world says a country is good at, 0 to 100.
const trait = (v, k) => v.traits?.[k] ?? 50;
function knows(state, v, n) {
    if (v.major) for (const id in START.knows) if (v.arms >= START.knows[id]) n.techs[id] = 1; for (const id in START.skilled) if (trait(v, 'tech') >= START.skilled[id] && (v.major || id !== 'efficiency')) n.techs[id] = 1;
    if (v.gdp >= START.atoms) n.techs.renewables = n.techs.reactors = 1; if (v.nukes > 0) n.techs.warheads = n.techs.rocketry = 1; if (v.arms >= 30) n.techs.recon = 1;
}

// ---- What stands on the ground
function estate(state, v, n) {
    const L = live(state), { world } = L, p = n.i, cities = v.cities.map(i => world.cities[i]).sort((a, b) => (b.capital - a.capital) * 100 + b.size - a.size || a.i - b.i), W = n.worth, big = v.major; let turn = 0;
    // Somewhere round one of its cities, each in turn, where it may stand.
    const put = (type, list = cities) => {
        if (!list.length) return null; for (let tries = 0; tries < 36; tries++) {
            const c = list[turn % list.length]; if (tries % 6 === 5) turn++; const r = .9 + c.size * .16 + BUILDINGS[type].size * .6 + (tries / 36) * 3.4 * (.4 + chance(state)), a = chance(state) * 6.2832, raw = type === 'port' && tries < 6 && c.port ? c.port : shifted([c.x, c.y, c.z], Math.sin(a) * r, Math.cos(a) * r), can = canPlace(state, p, type, raw);
            if (can.ok && !(type === 'farm' && can.good < .55 && tries < 28)) { turn++; return stand(type, can); }
        }
        // A small or crowded country: look at every place there is, from the capital outwards.
        for (const c of type === 'port' ? [] : list) for (let k = 0; k < 260; k++) { const r = .8 + k * .035, a = k * 2.39996, can = canPlace(state, p, type, shifted([c.x, c.y, c.z], Math.sin(a) * r, Math.cos(a) * r)); if (can.ok) return stand(type, can); }
        turn++; return null;
    };
    const stand = (type, can) => addBuilding(state, p, type, can, { city: can.city, site: can.site, good: can.good, a: chance(state) * 6.2832 }), many = (type, k, list) => { for (let i = 0; i < k; i++) put(type, list); };
    // Yards begin at the capital and go down the list of big cities, but not two of a kind close together as long as there is another place.
    const spread = (type, k, list) => { for (let i = 0; i < k; i++) { const had = buildingsOf(state, p).filter(b => b.type === type), free = list.filter(c => !had.some(b => gap2(b, c) < chord(25))); turn = free.length ? 0 : i; put(type, free.length ? free : list); } };
    // Its wells and mines: the big ones work most of what they have, the small ones the best.
    const own = world.sites.filter(s => siteOwner(state, s.i) === p).sort((a, b) => b.rich - a.rich || a.i - b.i), works = big ? Math.ceil(own.length * .7) : min(2, own.length);
    for (const s of own.slice(0, works)) { const type = ['well', 'gasfield', 'mine'].find(t => BUILDINGS[t].digs.includes(s.res)), can = canPlace(state, p, type, [s.x, s.y, s.z]); if (can.ok) stand(type, can); }
    const coast = cities.filter(c => c.port), at = list => [...list].sort((a, b) => b.size - a.size || a.i - b.i), digs = res => own.slice(0, works).filter(s => s.res === res).length, share = v.arms / 100;
    many('refinery', big ? max(1, round(W * 1.8 + digs('oil') * .5)) : digs('oil') ? 1 : 0); many('steelworks', big ? max(1, round(W * 2 * trait(v, 'industry') / 65 + digs('iron') * .2)) : W * trait(v, 'industry') > 6 ? 1 : 0); many('fab', big ? round(W * 2 * trait(v, 'tech') / 75) : W * trait(v, 'tech') > 8 ? 1 : 0);
    put('base'); if (big) many('base', round(share * 3), at(cities).slice(1)); spread('works', big ? 1 + round(share * 2.4) : v.arms > 34 ? 1 : 0, cities); spread('airbase', big ? 1 + round(share * 3) : v.arms > 38 ? 1 : 0, cities);
    spread('port', big ? min(coast.length, 1 + round(share * 3)) : v.arms > 26 && coast.length ? 1 : 0, coast); if (v.nukes || v.arms > 55) many('silo', max(1, Math.ceil(v.nukes / BUILDINGS.silo.holds))); if (big) many('lab', max(1, round(W * 1.7)));
    if (v.arms > 40) many('battery', max(1, round(share * 3 - .6))); if (big && v.arms > 30) many('radar', 1 + round(share)); if (big) many('bunker', round(share * 1.4), cities.slice(1));
    // Farms for whom the land round the cities doesn't feed, and power for all of it.
    const facts = L.facts, hungry = v.cities.reduce((s, c) => s + facts.eats[c] * (1 - facts.soil[c]), 0), green = [...cities].sort((a, b) => facts.soil[b.i] - facts.soil[a.i]).slice(0, max(1, Math.ceil(cities.length / 2))); many('farm', min(big ? 4 : 1, Math.ceil(max(0, hungry) / 3)), green);
    const want = () => { let s = -LIFE.spare; for (const c of v.cities) s += facts.power[c]; for (const b of buildingsOf(state, p)) { const w = BUILDINGS[b.type].power || 0; s -= w < 0 ? w : w * b.good; } return s; };
    const gas = digs('gas') || v.gdp > 400 && !digs('coal'), kinds = [...(n.techs.reactors !== undefined && v.gdp > START.atoms && want() > 24 ? ['nuclear'] : []), ...(n.techs.renewables !== undefined && big ? [Math.abs(cities[0].y) > .62 ? 'wind' : 'solar', 'wind'] : [])]; let k = 0;
    for (let guard = 0; want() > -1.5 && guard < 14; guard++) {
        const type = kinds[k++] || (gas && !(digs('coal') && k % 2) ? 'gasplant' : 'coalplant'); if (put(type) || want() <= 0) continue;
        // No room left: a power station takes the place of something that can be done without.
        const list = buildingsOf(state, p), out = ['bunker', 'steelworks', 'refinery', 'fab', 'radar'].map(t => list.find(b => b.type === t)).find(b => b); if (!out) break; const { x, y, z } = out; out.hp = 0; L.dead = true; sweep(state); const can = canPlace(state, p, type, [x, y, z]); if (can.ok) stand(type, can);
    }
}

// ---- Who serves, and where
function forces(state, v, n) {
    const L = live(state), { world } = L, p = n.i, ports = buildingsOf(state, p).filter(b => b.type === 'port'), bases = buildingsOf(state, p).filter(b => b.type === 'airbase'), knows = line => !UNITS[line].needs || n.techs[UNITS[line].needs] !== undefined, wants = [];
    if (v.major) {
        const count = round(START.forces[0] + START.forces[1] * v.arms), can = Object.keys(START.mix).filter(l => knows(l) && (UNITS[l].kind !== 'sea' || ports.length) && (UNITS[l].kind !== 'air' || bases.length)), part = l => START.mix[l] * (UNITS[l].kind === 'sea' ? .3 + trait(v, 'navy') / 75 : 1), all = can.reduce((s, l) => s + part(l), 0), owed = {};
        for (const l of can) owed[l] = part(l) / all * count; const floorOf = can.map(l => [l, floor(owed[l])]); let left = count - floorOf.reduce((s, [, k]) => s + k, 0); floorOf.sort((a, b) => (owed[b[0]] % 1) - (owed[a[0]] % 1) || can.indexOf(a[0]) - can.indexOf(b[0]));
        for (const f of floorOf) { if (left > 0) { f[1]++; left--; } for (let i = 0; i < f[1]; i++) wants.push(f[0]); }
    } else {
        const k = START.minor.filter(a => v.arms >= a || a === 1).length; wants.push(...['infantry', 'mech', 'infantry', 'tank'].slice(0, k)); if (v.arms > 30) wants.push('sam'); if (bases.length) wants.push('fighter'); if (ports.length) wants.push('corvette');
    }
    if (v.nukes && ports.length > 1 && knows('submarine') && !wants.includes('submarine')) wants.push('submarine');
    wants.sort((a, b) => Object.keys(UNITS).indexOf(a) - Object.keys(UNITS).indexOf(b));
    const cities = v.cities.map(i => state.cities[i]), posts = [cities.find(c => c.i === v.capital) || cities[0], ...cities.filter(c => c.i !== v.capital)], land = wants.filter(l => UNITS[l].kind === 'land'), groups = new Map(); let air = 0, sea = 0;
    land.forEach((l, i) => { const c = posts[i % min(posts.length, max(1, Math.ceil(land.length / 2)))]; groups.set(c, [...(groups.get(c) || []), l]); });
    for (const [c, lines] of groups) {
        const spot = shifted([c.x, c.y, c.z], .9, .5), dry = world.dry(spot) ? spot : [c.x, c.y, c.z], fakes = lines.map(line => ({ line, p, afloat: false, x: c.x, y: c.y, z: c.z })), places = spots(state, fakes, dry); lines.forEach((l, i) => { const [x, y, z] = places[i].p; addUnit(state, p, l, { x, y, z }, { post: [x, y, z] }); });
    }
    for (const l of wants.filter(l => UNITS[l].kind === 'sea')) { const b = ports[sea++ % ports.length], q = nearestSea(world, b); if (!q) continue; const fake = { line: l, p, x: q[0], y: q[1], z: q[2] }, places = spots(state, new Array(1 + unitsOf(state, p).filter(u => UNITS[u.line].kind === 'sea').length).fill(fake), q), [x, y, z] = places.at(-1).p; addUnit(state, p, l, { x, y, z }, { post: [x, y, z] }); }
    for (const l of wants.filter(l => UNITS[l].kind === 'air')) { let b = null; for (let i = 0; i < bases.length && !b; i++) { const q = bases[(air + i) % bases.length]; if (roomAt(state, q) > 0) b = q; } air++; if (b) addUnit(state, p, l, b, { home: b.id }); }
    n.missiles.nuke = v.nukes || 0; if (v.nukes) { n.missiles.cruise = 2; n.missiles.ballistic = 2; }
}

// ---- What lies in store, and what it buys and sells from the first day on so that nothing runs out.
function purse(state, v, n) {
    const k = min(START.stock[2], START.stock[0] + START.stock[1] * n.worth), gift = n.brain ? 1 : LEVELS[state.level].gift; for (const r of RES) n.stock[r] = Math.round(GOODS[r].start * k * gift * 10) / 10;
    n.thrift = Math.round(min(1, START.thrift * reckon(state, n.i).tax / max(1e-6, upkeep(state, n.i))) * 100) / 100;
    n.stock.people = round(GOODS.people.start * (.3 + .7 * min(1.6, v.pop / 120)));
    for (let pass = 0; pass < 2; pass++) { const r = reckon(state, n.i); n.made = r.made; for (const res of TRADED) { const net = r.net[res]; if (net < -.02) n.trade[res] = Math.ceil(((n.trade[res] || 0) - net * 1.05) * 100) / 100; else if (net > .3 && !pass) n.trade[res] = -Math.floor(net * 60) / 100; } }
}
// Without talk.js: those who share a league trade, and NATO stands together.
function plainTies(state, world) { const { nations } = world, N = nations.length; for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) { const both = (nations[a].blocs || []).filter(x => (nations[b].blocs || []).includes(x)); if (!both.length) continue; state.opinion[a * N + b] = state.opinion[b * N + a] = min(60, both.length * 18); sign(state, a, b, 'trade'); if (both.includes('NATO')) sign(state, a, b, 'ally'); } }
