// What a country lives on: taxes, food, power, wells, mines and factories, the world market, the temper of its cities, and research.
// Each country's books are done once a day; what comes and goes is then spread over the day's steps.
import { BUILDINGS, CITY, GOODS, LIFE, MOOD, NUKE, RES, TAX, TICK, TRADE, TRADED, UNITS, WEARY } from './data.js';
import { foesOf } from './sim-pacts.js';
import { forget, pace, stats, times } from './sim-rules.js';
import { SHUNS, WAR, buildingsOf, chance, citiesOf, hostile, live, report, tell, unitsNear, unitsOf } from './sim-world.js';
import { revolt } from './sim-city.js';

const { min, max, sqrt } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// Written out, so that every one has the same shape.
const none = () => ({ money: 0, people: 0, food: 0, oil: 0, gas: 0, coal: 0, iron: 0, uranium: 0, rare: 0, fuel: 0, steel: 0, chips: 0 });
export const YARD = new Set(['base', 'works', 'airbase', 'port', 'silo']);

// How well a city and what stands round it runs: calm people work, a riot stops everything, ruins make nothing.
export const cityRuns = c => c.riot > 0 ? 0 : clamp(.4 + c.calm / 100, .4, 1.1) * (1 - .8 * c.ruin) * (c.hp < CITY.hold * .5 ? .6 : 1);
export const cityTax = (state, c) => live(state).facts.tax[c.i] * c.grown * cityRuns(c) * (c.owner === c.first ? 1 : .8);
const hurt = b => { if (b.hp === b.max) return 1; const k = b.hp / b.max; return k < .25 ? 0 : k > .8 ? 1 : .3 + .7 * (k - .25) / .55; };
export const worthOf = (state, p) => { const { tax } = live(state).facts; let s = 0; for (const c of citiesOf(state, p)) s += tax[c.i] * c.grown * (1 - .8 * c.ruin); return s; };

// ---- The market. One price for the world, moved by what everybody buys and sells; what you pay depends on your friends, your ports and who has barred you.
const shunned = (state, p) => {
    const L = live(state); if (L.shunAt !== state.t || !L.shun) { L.shun = new Map(); L.shunAt = state.t; } let s = L.shun.get(p); if (s !== undefined) return s;
    s = 0; let all = 0; const { rel } = L, row = p * L.n; for (const n of state.nations) { if (!n.alive || n.i === p) continue; const w = n.worth || 0; all += w; if (rel[row + n.i] & (WAR | SHUNS)) s += w; }
    L.shun.set(p, s = all ? s / all : 0); return s;
};
export function price(state, res, p = -1) {
    const base = GOODS[res].price, now = base * (state.market[res] ?? 1); if (p < 0) return { now, base, buy: now * (1 + TRADE.spread), sell: now * (1 - TRADE.spread) };
    const s = shunned(state, p), spread = TRADE.spread * (1 - .6 * eased(state, p));
    return { now, base, buy: now * (1 + spread) * (1 + TRADE.barred[1] * s), sell: now * (1 - spread) * (1 - TRADE.barred[0] * s) };
}
// Trade agreements help less and less the more there are.
const eased = (state, p) => { const n = live(state).partners[p].length; return n / (n + TRADE.half); };
// How much a country can ship in and out in a day, all goods together.
export function room(state, p) {
    const n = state.nations[p], ports = buildingsOf(state, p).filter(b => b.type === 'port' && b.done >= 1 && !b.off).length;
    return (TRADE.room[0] + TRADE.room[1] * sqrt(n.worth || 0)) * (1 + BUILDINGS.port.trade * min(4, ports)) * (1 - TRADE.cut * (n.cut || 0));
}

// What its forces cost a country a day. Soldiers earn what people in their country earn, hence `thrift`.
export const upkeep = (state, p) => { let s = 0; for (const u of unitsOf(state, p)) s += UNITS[u.line].keep; return s * state.nations[p].thrift; };

// ---- A day's books. With `book` every line gets its reason, for the interface; without, it is quick. With `mark` every building is told how well it runs.
const yards = { refinery: [], steelworks: [], fab: [] };
export function reckon(state, p, book = null, mark = false) {
    const n = state.nations[p], L = live(state), { facts } = L, made = none(), used = none(), left = none(), list = buildingsOf(state, p), cities = citiesOf(state, p), units = unitsOf(state, p), runsAt = (b, k, why) => { if (mark) { b.works = Math.round(k * 1000) / 1000; b.lack = why; } };
    const come = (r, v, why) => { if (v > 0) { made[r] += v; if (book) line(book, r, 'in', why, v); } }, go = (r, v, why) => { if (v > 0) { used[r] += v; left[r] = max(0, left[r] - v); if (book) line(book, r, 'out', why, v); } };
    for (const r of RES) left[r] = n.stock[r] + (n.made[r] || 0) + max(0, n.bought?.[r] || 0);
    const short = {}, lack = (r, share) => { if (share > .03) short[r] = max(short[r] || 0, share); };

    // Power: what everybody wants, then what the stations can give. Sun, wind and atoms first; coal and gas only burn what is needed.
    let want = 0, town = 0, free = LIFE.spare, heat = 0; const burners = [];
    for (const c of cities) town += facts.power[c.i] * (1 - .8 * c.ruin);
    if (book) { line(book, 'power', 'out', 'Your cities', town); line(book, 'power', 'in', 'Small local stations', LIFE.spare); } want = town;
    for (const b of list) {
        const def = BUILDINGS[b.type]; if (b.done < 1 || b.off || !def.power) continue; const k = hurt(b);
        if (def.power < 0) { if (k) { want -= def.power; if (book) line(book, 'power', 'out', def.name, -def.power); } continue; }
        const give = def.power * b.good * k; if (!give) continue;
        if (b.type === 'coalplant' || b.type === 'gasplant') { heat += give; burners.push(b); continue; }
        if (b.type === 'nuclear') { const need = def.takes.uranium * k; if (left.uranium < need) { lack('uranium', 1); runsAt(b, 0, 'uranium'); continue; } go('uranium', need, def.name); }
        free += give; runsAt(b, k, k < .8 ? 'hurt' : ''); if (book) line(book, 'power', 'in', def.name, give);
    }
    const load = heat > 0 ? clamp((want - free) / heat, 0, 1) : 0; let got = free, spare = free;
    for (const b of burners) {
        const def = BUILDINGS[b.type], k = hurt(b), fuel = b.type === 'coalplant' ? 'coal' : 'gas', need = def.takes[fuel] * k * load, share = need > 0 ? min(1, left[fuel] / need) : left[fuel] > 0 ? 1 : 0;
        if (need > 0) { go(fuel, need * share, def.name); lack(fuel, 1 - share); } const give = def.power * b.good * k * share; got += give * load; spare += give; runsAt(b, k * share, share < .95 ? fuel : k < .8 ? 'hurt' : ''); if (book) line(book, 'power', 'in', def.name, give);
    }
    const light = want > got + 1e-6 ? got / want : 1; lack('power', 1 - light);

    // The land: farms, wells and mines.
    const raw = times(n, 'raw'), soil = times(n, 'food');
    const runs = b => { const c = b.city >= 0 ? state.cities[b.city] : null; return c && c.owner === p ? cityRuns(c) : .6; };
    for (const type in yards) yards[type].length = 0;
    for (const b of list) {
        const def = BUILDINGS[b.type]; if (b.done < 1 || def.group === 'power') continue; if (b.off) { runsAt(b, 0, 'off'); continue; } if (def.group === 'industry') { yards[b.type].push(b); continue; }
        const k = hurt(b), c = runs(b), run = k * c * (def.power < 0 ? light : 1), why = k < .8 ? 'hurt' : light < .9 && def.power ? 'power' : c < .8 ? 'calm' : '';
        runsAt(b, min(1, run), why); if (def.group !== 'supply') continue;
        if (b.type === 'farm') come('food', def.makes.food * b.good * run * soil, def.name);
        else if (b.site >= 0) { const res = L.world.sites[b.site].res; come(res, (def.makes[res] || 0) * b.good * run * raw, def.name); }
    }
    // Factories share what there is of what they need.
    const better = times(n, 'made');
    for (const type in yards) {
        if (!yards[type].length) continue; const def = BUILDINGS[type], out = Object.keys(def.makes)[0]; let full = 0; const mine = [];
        for (const b of yards[type]) { const k = hurt(b), c = runs(b), run = k * c * light; full += run; mine.push([b, run, k < .8 ? 'hurt' : light < .9 ? 'power' : c < .8 ? 'calm' : '']); }
        if (!mine.length) continue; let share = 1, miss = '';
        for (const r in def.takes) { const need = def.takes[r] * full; if (need > 0 && left[r] < need * share) { share = left[r] / need; miss = r; } }
        for (const r in def.takes) go(r, def.takes[r] * full * share, def.name); if (miss) lack(miss, 1 - share);
        come(out, def.makes[out] * full * share * better, def.name); for (const [b, run, why] of mine) runsAt(b, min(1, run * share), share < .9 ? miss : why);
    }

    // The cities: what they eat, burn, pay and send.
    let eats = 0, grows = 0, tax = 0, burn = 0, serve = 0, held = 0; const rate = TAX[n.tax] || TAX[1];
    for (const c of cities) {
        const k = cityRuns(c), alive = 1 - .5 * c.ruin, t = cityTax(state, c); eats += facts.eats[c.i] * alive; grows += facts.eats[c.i] * facts.soil[c.i] * min(1, .3 + .7 * k) * alive * (.7 + .3 * soil); tax += t; burn += facts.tax[c.i] * c.grown * LIFE.fuel * k;
        if (c.owner === c.first) serve += facts.serve[c.i] * k * alive; else held += facts.serve[c.i] * k * .25;
    }
    come('food', grows, 'Fields round your cities'); const ration = units.length * LIFE.ration; const food = eats + ration, fed = food > 0 ? min(1, (left.food + grows + made.food - (n.made.food || 0)) / food) : 1;
    go('food', eats * fed, 'Your cities'); go('food', ration * fed, 'Your forces'); lack('food', 1 - fed);
    const drive = burn > 0 ? min(1, left.fuel / burn) : 1; go('fuel', burn * drive, 'Traffic in your cities'); lack('fuel', 1 - drive); if (n.burnt > .001 && book) line(book, 'fuel', 'out', 'Forces on the move', n.burnt);
    const most = LIFE.most[0] + LIFE.most[1] * sum(cities, c => facts.eats[c.i] / LIFE.eats[0]), join = n.stock.people < most ? serve + held : 0; come('people', join, 'Your cities');

    // Money: taxes and treaties in, forces and orders out, and what the market gives or takes.
    come('money', tax * rate.money, 'Taxes'); const w = n.worth || tax; let s = 0; for (const q of L.partners[p]) s += min(1, (state.nations[q].worth || 0) / max(.001, w)); const deals = tax * TRADE.pact * s / (s + TRADE.half); come('money', deals, 'Trade agreements');
    go('money', upkeep(state, p), 'Upkeep of your forces'); let care = 0; for (const b of list) if (b.done >= 1) care += BUILDINGS[b.type].cost.money; go('money', care * LIFE.running, 'Running your buildings'); go('money', max(0, n.stock.money - tax * LIFE.hoard[0]) * LIFE.hoard[1], 'Public services');
    const wish = TRADED.filter(r => n.trade[r]), most2 = room(state, p); let total = 0; const bought = {}; for (const r of wish) total += Math.abs(n.trade[r]); const fit = total > most2 ? most2 / total : 1;
    for (const r of wish) if (n.trade[r] < 0) { const v = min(-n.trade[r] * fit, max(0, left[r] + made[r] - (n.made[r] || 0))); if (v > .001) { go(r, v, 'Sold on the market'); come('money', v * price(state, r, p).sell, 'Sold on the market'); bought[r] = -v; } }
    let bill = 0; for (const r of wish) if (n.trade[r] > 0) bill += n.trade[r] * fit * price(state, r, p).buy;
    const purse = max(0, n.stock.money + made.money - used.money), pays = bill > 0 ? min(1, purse / bill) : 1; if (bill > 0) go('money', bill * pays, 'Bought on the market');
    for (const r of wish) if (n.trade[r] > 0) { bought[r] = n.trade[r] * fit * pays; come(r, bought[r], 'Bought on the market'); }
    if (n.stock.money + made.money - used.money < .02 && used.money > made.money) short.money = 1;
    const net = none(); for (const r of RES) net[r] = made[r] - used[r];
    return { made, used, net, short, bought, power: { made: spare, used: want, share: light }, tax };
}
const sum = (list, f) => { let s = 0; for (const o of list) s += f(o); return s; };
function line(book, r, side, why, v) { const b = (book[r] ||= { net: 0, in: [], out: [] })[side], had = b.find(l => l.why === why || l.why.startsWith(why + ' ×')); if (had) { had.n += v; had.k = (had.k || 1) + 1; if (BUILD_NAMES.has(why)) had.why = `${why} ×${had.k}`; } else b.push({ why, n: v }); }
const BUILD_NAMES = new Set(Object.values(BUILDINGS).map(b => b.name));

// What comes and goes a day and why, for the interface.
export function rates(state, p) {
    const book = {}, r = reckon(state, p, book); for (const k of [...RES, 'power']) {
        const b = book[k] ||= { net: 0, in: [], out: [] }; b.in.sort((x, y) => y.n - x.n); b.out.sort((x, y) => y.n - x.n);
        for (const side of ['in', 'out']) { for (const l of b[side]) delete l.k; if (b[side].length > 6) { const rest = b[side].splice(5); b[side].push({ why: 'Everything else', n: rest.reduce((s, l) => s + l.n, 0) }); } }
        b.net = k === 'power' ? r.power.made - r.power.used : r.net[k] - (k === 'fuel' ? state.nations[p].burnt || 0 : 0);
    }
    return book;
}
export const income = (state, p) => rates(state, p).money;

// ---- A country's day. Small ones run by computers do theirs two at a time.
const near = [];
export const daysOf = n => n.brain === 'minor' ? 2 : 1;
export function day(state, n) {
    const p = n.i, days = daysOf(n); n.worth = worthOf(state, p); const r = reckon(state, p, null, true);
    n.made = r.made; n.used = r.used; n.net = r.net; n.power = r.power; n.bought = r.bought; n.burnt = n.burning / days; n.burning = 0;
    // Say so when something runs short, but not every day.
    for (const k in r.short) if (r.short[k] > .08 && !(state.t - (n.told[k] ?? -9999) < 45 * TICK)) { n.told[k] = state.t; tell(state, 'short', state.cities[live(state).world.nations[p].capital], { p, what: k, share: r.short[k] }); }
    n.short = r.short;
    n.weary = clamp(n.weary + (foesOf(state, p).length ? WEARY.war : -WEARY.back) * days, 0, 100);
    // Enemy ships before the harbours cut trade.
    const ports = buildingsOf(state, p).filter(b => b.type === 'port' && b.done >= 1); let shut = 0;
    if (ports.length && foesOf(state, p).length) for (const b of ports) if (unitsNear(state, b, 6, near).some(u => UNITS[u.line].kind === 'sea' && hostile(state, u.p, p))) shut++;
    n.cut = ports.length ? shut / ports.length : 0;
    for (const c of citiesOf(state, p)) mood(state, n, c, days);
    if (n.study) study(state, n, days);
}
// Computers get theirs twice a day, people all the time, so that the numbers they look at run smoothly.
const HALF = TICK / 2;
export function flow(state, n) { if (n.brain && (state.t + n.i) % HALF) return; const { stock, net } = n, k = (n.brain ? HALF : 1) / TICK; for (const r of RES) { const v = net[r]; if (v) stock[r] = max(0, stock[r] + v * k); } }

// The reasons a city is calm or not, each with its points.
export function moodOf(state, c) {
    const n = state.nations[c.owner], s = n.short, out = [{ why: 'Everyday life', by: CITY.calm + Math.round(((live(state).world.nations[c.first].traits?.calm ?? 60) - 60) * MOOD.nature) }], add = (why, by) => { if (Math.abs(by) >= .5) out.push({ why, by: Math.round(by * 10) / 10 }); };
    add(`${TAX[n.tax].name === 'War tax' ? 'War tax' : TAX[n.tax].name + ' taxes'}`, TAX[n.tax].calm); add('Not enough food', MOOD.food * (s.food || 0)); add('Power cuts', MOOD.power * (s.power || 0)); add('No fuel', MOOD.fuel * (s.fuel || 0)); add('The treasury is empty', s.money ? MOOD.money : 0);
    add('Tired of war', MOOD.weary * n.weary / 100); if (c.owner !== c.first) add('Held by a foreign power', MOOD.held * max(.15, 1 - (state.t - c.since) / TICK / MOOD.healed));
    add('Fighting in the city', c.by >= 0 || state.t - c.hurtAt < 10 * TICK ? MOOD.siege : 0); add('Ruins', -25 * c.ruin); add('Trade with many countries', min(MOOD.pacts, live(state).partners[c.owner].length * MOOD.pact)); add('Your forces keep order', min(MOOD.guards, c.guard * MOOD.guard)); return out;
}
function mood(state, n, c, days) {
    let goal = 0; for (const m of moodOf(state, c)) goal += m.by; goal = clamp(goal, 0, 100);
    c.calm = c.calm < goal ? min(goal, c.calm + MOOD.drift * days) : max(goal, c.calm - MOOD.drift * days);
    if (c.ruin > 0) c.ruin = max(0, c.ruin - NUKE.heal * days);
    c.grown = clamp(c.grown + LIFE.grow * days * (c.calm - 45) / 15 * (n.short.power || n.short.food ? .3 : 1), LIFE.grown[0], LIFE.grown[1]);
    if (c.riot > 0) { c.riot = max(0, c.riot - days); if (!c.riot) c.calm = max(c.calm, 32); }
    else if (c.calm < MOOD.riot && chance(state) < MOOD.chance * days) revolt(state, c);
}

// ---- Research: the first centre does the most.
export const labRate = (state, p) => { const labs = buildingsOf(state, p).filter(b => b.type === 'lab' && b.done >= 1).map(b => b.works).sort((a, b) => b - a); let s = 0, k = 1; for (const w of labs) { s += w * k; k *= .72; } return s * pace(state, p); };
function study(state, n, days) {
    n.study.left -= labRate(state, n.i) * days; if (n.study.left > 0) return;
    const { id } = n.study; n.study = null; learn(state, n, id); tell(state, 'study', state.cities[live(state).world.nations[n.i].capital], { p: n.i, tech: id });
    if (id === 'warheads') report(state, `${live(state).world.nations[n.i].name} can now build nuclear weapons.`, { kind: 'nuke', nations: [n.i] });
}

// Whoever is in the field gets the better armour too.
export function learn(state, n, id) {
    n.techs[id] = Math.max(1, state.t); forget(n); for (const u of unitsOf(state, n.i)) { const hp = stats(state, n.i, u.line).hp; if (hp !== u.max) { u.hp *= hp / u.max; u.max = hp; } }
}

// ---- The market finds its price: everything bought and sold in a day, against how deep the market is. What was traded on the first day is what the world is used to; as it grows richer it uses more.
const all = state => { let s = 0; for (const n of state.nations) if (n.alive) s += n.worth; return s || 1; };
export const usual = state => { const net = {}; for (const r of TRADED) { net[r] = 0; for (const n of state.nations) net[r] += n.trade[r] || 0; } return { worth: all(state), net }; };
export function market(state) {
    const net = {}; for (const r of TRADED) net[r] = 0; for (const n of state.nations) if (n.alive) for (const r in n.bought) net[r] += n.bought[r];
    const used = state.usual, grown = all(state) / used.worth;
    for (const r of TRADED) { const goal = clamp(Math.exp((net[r] - used.net[r] * grown) / TRADE.depth[r] * .1), TRADE.least, TRADE.most), now = state.market[r]; state.market[r] = now + (goal - now) * TRADE.back; }
}
