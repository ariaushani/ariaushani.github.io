// What stands between two countries, and what it changes: who may cross whose land, who fights whom, what a peace moves.
// Whether anybody agrees is not decided here: that is talk.js, which hooks in with setTalk.
import { GOODS, PACTS, TICK, TRADED, TRUCE } from './data.js';
import { ALLY, SHUNS, TRADES, citiesOf, friends, hostile, live, mayCross, mayEnter, pairKey, relate, relatePair, report, tell } from './sim-world.js';
import { passCity } from './sim-city.js';

export { friends, hostile, mayCross, mayEnter };
const no = why => ({ ok: false, why }), yes = more => ({ ok: true, why: '', ...more });
const NOTICE = 30;                             // days between leaving a pact and being free to attack
// Some countries want an article in front of their name.
const spoken = name => /^(United |Netherlands|Philippines|Czech Rep|Dominican Rep|Central African|Dem\. Rep|Democratic Rep|Republic of|Solomon|Maldives|Gambia|Bahamas|Comoros|Seychelles)/.test(name) ? 'the ' + name : name;
export const the = (state, p) => spoken(live(state).world.nations[p].name);
export const The = (state, p) => { const n = the(state, p); return n[0].toUpperCase() + n.slice(1); };

// talk.js, if it is there: { startTalk(state, world), stepTalk(state), talkTo(state, p, cmd), answerTo(state, p, cmd) }. It then also calls the allies to a war.
export const hooks = { start: null, step: null, talk: null, answer: null };
export function setTalk(m) {
    const from = m || {}, pick = (...names) => names.map(k => from[k]).find(f => typeof f === 'function') || null;
    Object.assign(hooks, { start: pick('startTalk', 'start'), step: pick('stepTalk', 'step'), talk: pick('talkTo', 'talk'), answer: pick('answerTo', 'answer') });
}

// ---- Reading
const flag = (state, a, b, bit) => a !== b && a >= 0 && b >= 0 && (live(state).rel[a * live(state).n + b] & bit) > 0;
export const pactOf = (state, a, b) => state.pacts[pairKey(a, b)] || null;
export const atWar = hostile, allied = (state, a, b) => flag(state, a, b, ALLY), trades = (state, a, b) => flag(state, a, b, TRADES), barred = (state, a, b) => flag(state, a, b, SHUNS);
export const tradeBonus = (state, p) => live(state).partners[p].length, alliesOf = (state, p) => live(state).allies[p], foesOf = (state, p) => live(state).foes[p];
// Days left in which these two have promised not to attack each other.
export const truceLeft = (state, a, b) => { const q = pactOf(state, a, b); return q?.truce > state.t ? (q.truce - state.t) / TICK : 0; };

const fits = (state, a, b) => !state.nations[a] || !state.nations[b] ? no('There is no such country.') : a === b ? no('That is your own country.') : !state.nations[a].alive || !state.nations[b].alive ? no(`${The(state, state.nations[a].alive ? b : a)} has fallen.`) : null;
const put = (state, a, b, q) => { const key = pairKey(a, b); if (Object.keys(q).length) state.pacts[key] = q; else delete state.pacts[key]; relatePair(state, a, b); };
const spot = (state, p) => state.cities[live(state).world.nations[p].capital] || state.cities[0];
const say = (state, kind, a, b, more) => { if (state.t > 0) tell(state, kind, spot(state, b), { a, b, p: a, by: a, ...more }); };

// ---- War. `quiet`: one of many pairs in the same war, so no line in the news for it.
export function declare(state, a, b, { why = '', quiet = false, helps = -1 } = {}) {
    const bad = fits(state, a, b); if (bad) return bad;
    if (hostile(state, a, b)) return no(`You are already at war with ${the(state, b)}.`);
    const left = truceLeft(state, a, b); if (left > 0) return no(`You have agreed to keep the peace for ${Math.ceil(left)} more days.`);
    const old = pactOf(state, a, b) || {};
    if (!quiet) for (const pact of ['ally', 'calm']) if (old[pact]) say(state, 'broke', a, b, { pact, war: true });
    put(state, a, b, { war: state.t, by: a, ...(helps >= 0 ? { for: helps } : null) });
    state.offers = state.offers.filter(o => !(o.from === a && o.to === b || o.from === b && o.to === a) || o.act === 'peace');
    say(state, 'war', a, b, { why, ...(quiet ? { quiet } : null) });
    if (!quiet && state.t > 0) report(state, `${The(state, a)} has declared war on ${the(state, b)}.`, { kind: 'war', nations: [a, b], place: spot(state, b) });
    if (!hooks.step && !quiet) callAllies(state, a, b);
    return yes();
}
// Without talk.js the allies of whoever is attacked simply come. `for` remembers whom they came to help, so that one peace ends it for them too.
function callAllies(state, a, b) {
    for (const c of [...live(state).allies[b]]) {
        if (c === a || friends(state, c, a) || hostile(state, c, a) || truceLeft(state, c, a) > 0) continue;
        if (state.nations[c].brain) declare(state, c, a, { quiet: true, helps: b });
        else { state.offers.push({ id: state.next++, from: b, to: c, act: 'join', against: a, give: null, want: null, until: state.t + 20 * TICK }); tell(state, 'offer', spot(state, b), { a: b, b: c, p: b, act: 'join', against: a }); }
    }
}
export function peace(state, a, b, { give = null, want = null, quiet = false } = {}) {
    const bad = fits(state, a, b); if (bad) return bad; if (!hostile(state, a, b)) return no(`You are not at war with ${the(state, b)}.`);
    const can = lacksGoods(state, a, give) || lacksGoods(state, b, want); if (can) return no(can);
    const helpers = hooks.step ? [] : [[a, b], [b, a]].flatMap(([x, y]) => live(state).foes[x].filter(c => c !== y && pactOf(state, x, c)?.for === y).map(c => [x, c]));
    put(state, a, b, { truce: state.t + TRUCE * TICK }); hand(state, a, b, give); hand(state, b, a, want);
    for (const c of state.cities) if (c.by === a && c.owner === b || c.by === b && c.owner === a) c.by = -1;
    say(state, 'peace', a, b, quiet ? { quiet } : null); if (!quiet) report(state, `${The(state, a)} and ${the(state, b)} have made peace.`, { kind: 'peace', nations: [a, b], place: spot(state, b) });
    for (const [x, c] of helpers) if (hostile(state, x, c)) peace(state, x, c, { quiet: true });
    return yes();
}

export function sign(state, a, b, kind) {
    const bad = fits(state, a, b); if (bad) return bad; if (!PACTS[kind]) return no('There is no such agreement.');
    if (hostile(state, a, b)) return no('You are at war. Make peace first.');
    const old = pactOf(state, a, b) || {}; if (old[kind]) return no('You have this agreement already.');
    if (kind === 'calm' && old.ally) return no('You are allies already.');
    const q = { ...old, [kind]: Math.max(1, state.t) }; if (kind === 'ally') delete q.calm; put(state, a, b, q); say(state, 'pact', a, b, { pact: kind }); return yes();
}
// Leaving a pact is no attack, but its promise binds a while longer.
export function end(state, a, b, kind) {
    const old = pactOf(state, a, b), bad = fits(state, a, b); if (bad) return bad; if (!PACTS[kind]) return no('There is no such agreement.');
    if (!old?.[kind]) return no('You have no such agreement.');
    const q = { ...old }; delete q[kind]; if (kind === 'ally' || kind === 'calm') q.truce = Math.max(q.truce || 0, state.t + NOTICE * TICK);
    put(state, a, b, q); say(state, 'ended', a, b, { pact: kind }); return yes();
}
export function sanction(state, a, b, on = true, { quiet = false } = {}) {
    const bad = fits(state, a, b), key = `${a}-${b}`; if (bad) return bad;
    if (on === (state.sanctions[key] !== undefined)) return no(on ? 'You already have sanctions on them.' : 'You have no sanctions on them.');
    if (on) { state.sanctions[key] = state.t; if (trades(state, a, b)) end(state, a, b, 'trade'); } else delete state.sanctions[key]; relatePair(state, a, b);
    if (!quiet && state.t > 0) report(state, on ? `${The(state, a)} has put sanctions on ${the(state, b)}.` : `${The(state, a)} has lifted its sanctions on ${the(state, b)}.`, { kind: 'sanction', nations: [a, b] });
    return yes();
}

// ---- Goods, money and cities changing hands: { money: 5, oil: 20, cities: [i] }
export function lacksGoods(state, p, goods) {
    if (!goods) return ''; const { stock } = state.nations[p];
    for (const k in goods) {
        if (k === 'cities') { for (const c of goods.cities) if (state.cities[c]?.owner !== p) return `${The(state, p)} does not hold that city.`; if (goods.cities.length && goods.cities.length >= citiesOf(state, p).length) return 'Nobody gives up their last city.'; continue; }
        if (k !== 'money' && !TRADED.includes(k)) return 'That can’t be given.'; const n = goods[k];
        if (!(n >= 0) || !Number.isFinite(n)) return 'That is not an amount.'; if (stock[k] < n) return `${The(state, p)} does not have that much ${GOODS[k].name.toLowerCase()}.`;
    }
    return '';
}
export function hand(state, from, to, goods) {
    const why = lacksGoods(state, from, goods); if (why) return no(why); if (!goods) return yes();
    for (const k in goods) { if (k === 'cities') { for (const c of goods.cities) handOver(state, c, to); continue; } state.nations[from].stock[k] -= goods[k]; state.nations[to].stock[k] += goods[k]; }
    return yes();
}
export function handOver(state, city, to) {
    const c = state.cities[city]; if (!c || !state.nations[to]?.alive) return no('There is no such city.'); if (c.owner === to) return no('They hold it already.');
    passCity(state, c, to, false); return yes();
}
// Whatever a fallen country had with others is over.
export function forgetPacts(state, p) {
    for (const key in state.pacts) if (key.split('-').map(Number).includes(p)) delete state.pacts[key];
    for (const key in state.sanctions) if (key.split('-').map(Number).includes(p)) delete state.sanctions[key];
    state.offers = state.offers.filter(o => o.from !== p && o.to !== p && o.against !== p); relate(state); live(state).stamp++;
}
