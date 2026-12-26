// What countries think of each other, and what they agree on: opinions, requests and answers, and the two sides of every war.
//
// An opinion is a sum of reasons, each with a name and a number, and nothing else. view() lists them; the number in state.opinion is their total.
// A request is judged the same way: ask() adds up reasons, above nought is a yes, and nothing is left to luck. So a player can always see beforehand.
//
// The sim carries out treaties, wars and peace (sim-pacts.js); who agrees to them, and what is remembered, is decided here. Loading this file ties the two together.
// All of it is plain data in state.opinion, offers, tension and talk.
import { FEELING, GOODS, KINDS, MEMORY, MISSILES, OPINION, PACTS, STANDING, TICK, UNITS } from './data.js';
import { chord, clamp, far, gap2 } from './globe.js';
import { ties } from './ai-ties.js';
import { The, the, declare, end, hand, peace, sanction, setTalk, sign } from './sim-pacts.js';
import { report, tell as event, worldOf } from './sim-world.js';

const { abs, ceil, exp, log2, max, min, round, sqrt } = Math, NONE = -1;
const WAR = 1, ALLY = 2, TRANSIT = 4, CALM = 8, TRADE = 16, BAR = 32, BIT = { war: WAR, ally: ALLY, transit: TRANSIT, calm: CALM, trade: TRADE };
const SWEEP = 40;                              // steps in which everybody's opinion of everybody is worked out once
const WAIT = 20, LAST = 25;                    // days an offer lies on the table, and an ultimatum
const CLAIM = 60;                              // days in which a refused ultimatum is a ground for war, and after which it was a bluff
const EARLY = 75;                              // days until a war is old enough to talk about peace
export const LASTS = { offer: WAIT, demand: LAST, claim: CLAIM };
const key = (a, b) => a < b ? a + '-' + b : b + '-' + a, days = (state, t) => (state.t - t) / TICK;

// What a unit is worth, in money. The strength of an army is what it cost, less what it has lost.
export const WORTH = Object.fromEntries(Object.entries(UNITS).map(([k, u]) => [k, Object.entries(u.cost).reduce((s, [r, n]) => s + n * (r === 'people' ? .03 : GOODS[r].price || 1), 0)]));

// ---- Reading quickly. The treaties live in state.pacts under 'a-b'; beside them stands a table that is made again whenever they change.
const books = new WeakMap(), lands = new WeakMap();
let last = null, book = null;
function links(state) {
    if (state === last) return book;
    let L = books.get(state);
    if (!L) { L = { n: state.nations.length, flags: null, foes: [], allies: [], near: null, sides: [], held: null, gap: new Map(), world: worldOf(state), ties: null }; L.ties = ties(L.world, state.start); L.old = oldOf(state, L); books.set(state, L); relink(state, L); reland(state, L); }
    last = state; book = L; return L;
}
// No two games begin alike: some old disputes have cooled, others are hotter than ever. The same seed gives the same world.
function oldOf(state, L) {
    const { n, ties: G } = L, out = Array.from(G.old), h = { rng: Math.imul((state.seed | 0) ^ 0x3C6EF372, 2654435761) | 0 }; for (let k = 0; k < 4; k++) random(h);
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (out[a * n + b] < 0 || out[b * n + a] < 0) { const k = .5 + .75 * random(h); out[a * n + b] *= k; out[b * n + a] *= k; } return out;
}
function relink(state, L) {
    const { n } = L, f = L.flags = new Uint8Array(n * n);
    L.foes = Array.from({ length: n }, () => []); L.allies = Array.from({ length: n }, () => []); L.trades = new Uint8Array(n);
    for (const k in state.pacts) {
        const p = state.pacts[k], cut = k.indexOf('-'), a = +k.slice(0, cut), b = +k.slice(cut + 1); let v = 0;
        if (p.war) { v |= WAR; L.foes[a].push(b); L.foes[b].push(a); }
        if (p.ally) { v |= ALLY; L.allies[a].push(b); L.allies[b].push(a); }
        if (p.transit) v |= TRANSIT; if (p.calm) v |= CALM; if (p.trade) { v |= TRADE; L.trades[a]++; L.trades[b]++; }
        f[a * n + b] = f[b * n + a] = v;
    }
    for (const k in state.sanctions) { const cut = k.indexOf('-'); f[+k.slice(0, cut) * n + +k.slice(cut + 1)] |= BAR; }
    // The strongest first, so that they are the ones that are named.
    const might = state.talk?.might || [], by = (a, b) => might[b] - might[a] || a - b; for (let i = 0; i < n; i++) { if (L.foes[i].length > 1) L.foes[i].sort(by); if (L.allies[i].length > 1) L.allies[i].sort(by); }
}
// Which cities' lands touch, once for a world.
function touching(world) {
    let T = lands.get(world); if (T) return T;
    const { region, next } = world.nav, sets = world.cities.map(() => new Set());
    for (let c = 0; c < region.length; c++) { const r = region[c]; if (r) for (let k = c * 8; k < c * 8 + 8; k++) { const o = next[k] < 0 ? 0 : region[next[k]]; if (o && o !== r) sets[r - 1].add(o - 1); } }
    T = sets.map(s => [...s].sort((a, b) => a - b)); lands.set(world, T); return T;
}
export const cityNeighbours = state => touching(worldOf(state));
// Who has a border with whom, and who holds whose old cities: made again when a city changes hands.
function reland(state, L) {
    const { n, world } = L, T = touching(world), near = L.near = new Uint8Array(n * n), held = L.held = new Uint8Array(n * n); L.gap.clear(); L.sides = Array.from({ length: n }, () => []); L.own = Array.from({ length: n }, () => []);
    state.cities.forEach((c, i) => {
        if (c.owner < 0) return;
        L.own[c.owner].push(i);
        for (const o of T[i]) { const q = state.cities[o].owner; if (q >= 0 && q !== c.owner && !near[c.owner * n + q]) { near[c.owner * n + q] = near[q * n + c.owner] = 1; L.sides[c.owner].push(q); L.sides[q].push(c.owner); } }
        const was = world.cities[i].nation; if (was !== c.owner) held[was * n + c.owner]++;
    });
}
// One treaty changed, or, without names, everything may have.
function touch(state, a = NONE, b = NONE) {
    const L = links(state); if (a < 0 || b < 0) { relink(state, L); return; }
    const { n, flags } = L, p = state.pacts[key(a, b)], was = flags[a * n + b] & 31, v = p ? (p.war ? WAR : 0) | (p.ally ? ALLY : 0) | (p.transit ? TRANSIT : 0) | (p.calm ? CALM : 0) | (p.trade ? TRADE : 0) : 0, diff = was ^ v, might = state.talk?.might || [], by = (x, y) => might[y] - might[x] || x - y;
    flags[a * n + b] = v | (state.sanctions[`${a}-${b}`] ? BAR : 0); flags[b * n + a] = v | (state.sanctions[`${b}-${a}`] ? BAR : 0);
    if (diff & TRADE) { const d = v & TRADE ? 1 : -1; L.trades[a] += d; L.trades[b] += d; }
    for (const [bit, all] of [[WAR, L.foes], [ALLY, L.allies]]) if (diff & bit) for (const [x, y] of [[a, b], [b, a]]) { if (v & bit) { all[x].push(y); all[x].sort(by); } else all[x] = all[x].filter(q => q !== y); }
}

export const has = (state, a, b, kind) => (links(state).flags[a * book.n + b] & BIT[kind]) > 0;
const atWar = (state, a, b) => (links(state).flags[a * book.n + b] & WAR) > 0, allied = (state, a, b) => a === b || (links(state).flags[a * book.n + b] & ALLY) > 0;
const bars = (L, a, b) => (L.flags[a * L.n + b] & BAR) > 0, barred = (state, a, b) => bars(links(state), a, b) || bars(book, b, a);
export const truce = (state, a, b) => (state.pacts[key(a, b)]?.truce || 0) > state.t;
export const foesOf = (state, p) => links(state).foes[p];
export const alliesOf = (state, p) => links(state).allies[p];
export const neighboursOf = (state, p) => links(state).sides[p];
export const citiesOf = (state, p) => links(state).own[p];
export const border = (state, a, b) => links(state).near[a * book.n + b] > 0;
export const forceOf = (state, p) => state.talk.force[p] || 0;         // what its forces are worth, as everyone reports it
export const mightOf = (state, p) => state.talk.might[p] || 0;         // its share of the world's might, forces and economy together
export const kindOf = (state, p) => KINDS[state.talk.kind[p]] || KINDS.steady;
export const standing = score => STANDING.find(s => score < s[0])[1];
// Tiles between the two nearest cities of two countries.
export function apart(state, a, b) {
    const L = links(state); if (L.near[a * L.n + b]) return 0;
    const k = min(a, b) * L.n + max(a, b); let d = L.gap.get(k);
    if (d === undefined) { let g = 9, x = null, y = null; for (const i of L.own[a]) for (const j of L.own[b]) { const e = gap2(state.cities[i], state.cities[j]); if (e < g) { g = e; x = i; y = j; } } d = x === null ? 999 : far(state.cities[x], state.cities[y]); L.gap.set(k, d); }
    return d;
}

// ---- Names
export const nameOf = the;
const who = (state, i) => i === state.me ? 'you' : nameOf(state, i), cap = s => s[0].toUpperCase() + s.slice(1);
const listed = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const amount = n => n >= 10 ? String(round(n)) : String(round(n * 10) / 10);
export function bagText(state, bag) {
    const all = [], w = worldOf(state);
    for (const r in bag || {}) if (r in GOODS && bag[r] > 0) all.push(r === 'money' ? `$${amount(bag[r])}B` : `${amount(bag[r])} ${GOODS[r].name.toLowerCase()}`);
    for (const c of bag?.cities || []) all.push(w.cities[c].name);
    return listed(all);
}
const tell = (state, kind, text, a, b = NONE) => report(state, text, { kind, nations: b < 0 ? [a] : [a, b] });

// ---- Memory. past[a * n + b] is what a holds against, or for, b; fame[b] is what everyone knows of b. Each is [strength, step], and fades.
const fresh = (m, half, t) => m[0] * 2 ** ((m[1] - t) / (half * TICK));
function keep(store, kind, by, t) {
    const M = MEMORY[kind], old = store[kind] ? fresh(store[kind], M.half, t) : 0, most = M.most || abs(by) * 2.2;
    store[kind] = [round(clamp(old + by, -most, most) * 10) / 10, t];
}
export function remember(state, a, b, kind, times = 1) {
    const M = MEMORY[kind], T = state.talk; if (a === b || a < 0 || b < 0) return;
    if (M.by) keep(T.past[a * state.nations.length + b] ||= {}, kind, M.by * times, state.t);
    if (M.all) keep(T.fame[b], kind, M.all * times, state.t);
    refresh(state, a, b);
}
const refresh = (state, a, b) => { state.opinion[a * state.nations.length + b] = sum(state, links(state), a, b, null); };

// Words for each reason. A thinks of B; `b` is B as the player would call it, `their` belongs to A.
const WORDS = {
    bloc: s => `Both are in ${listed(s.x)}`, rivals: () => 'Members of rival blocs', old: s => s.by < 0 ? 'An old dispute' : 'Old ties', near: () => 'A shared border', nature: s => s.by < 0 ? 'Slow to trust anyone' : 'Open to others',
    trade: () => 'A trade agreement', calm: () => 'A non-aggression pact', transit: () => 'Military access', ally: () => 'A defence alliance', war: () => 'At war with each other', bar: s => `Sanctions by ${s.b}`,
    foe: s => `The same enemy: ${s.x}`, foeOfAlly: s => `At war with ${s.their} ally ${s.x}`, friendOfFoe: s => `An ally of ${s.their} enemy ${s.x}`, held: s => `${cap(s.their)} cities in ${s.b === 'you' ? 'your' : 'its'} hands`, growth: s => `${cap(s.b)} grew very strong`,
    past: {
        war: () => 'The last war', attack: s => `${cap(s.b)} attacked ${s.them}`, broke: s => `${cap(s.b)} broke a pact with ${s.them}`, city: s => `${cap(s.b)} took ${s.their} cities`, capital: s => `${cap(s.b)} took ${s.their} capital`, nuked: s => `${cap(s.b)} used a nuclear weapon on ${s.them}`,
        gift: s => `Gifts from ${s.b}`, aid: s => `${cap(s.b)} came to ${s.their} aid`, left: s => `${cap(s.b)} left ${s.them} alone in a war`, demand: s => `${cap(s.b)} threatened ${s.them}`, sanction: s => `Past sanctions by ${s.b}`, refused: s => `${cap(s.b)} turned ${s.them} down`, ended: s => `${cap(s.b)} ended a pact`, mercy: s => `${cap(s.b)} gave a city back`, incident: () => 'Recent incidents', thaw: () => 'A thaw in relations'
    },
    fame: { attack: s => `${cap(s.b)} started a war`, broke: s => `${cap(s.b)} broke a promise to others`, nuke: s => `${cap(s.b)} used a nuclear weapon`, aid: () => 'Known for keeping promises', left: () => 'Known for leaving friends alone', bluff: () => 'Known for empty threats' }
};
// All reasons why A thinks what it does of B. With `out` they are written down, without it only added up; the total is the same.
function sum(state, L, a, b, out) {
    const { n, flags, ties: G } = L, T = state.talk, k = a * n + b, f = flags[k], t = state.t, pact = f ? state.pacts[key(a, b)] : null; let s = 0;
    const put = (by, kind, x, set) => { by = round(by); if (by) { s += by; if (out) out.push({ kind, by, x, set }); } };
    // A pact is worth more the longer it has held. Those of the first day are old already.
    const grown = (since, full) => full * (T.old && since <= 1 ? 1 : .4 + .6 * min(1, (t - since) / (FEELING.close * TICK)));
    put(G.base[k], G.base[k] < 0 ? 'rivals' : 'bloc'); put(L.old[k] * T.old, 'old');
    put(kindOf(state, a).trust, 'nature');
    if (L.near[k] && !(f & ALLY)) put(OPINION.near, 'near');
    if (f & WAR) put(OPINION.war, 'war');
    if (f & TRADE) put(grown(pact.trade, OPINION.trade), 'trade');
    if (f & CALM) put(grown(pact.calm, FEELING.calm), 'calm');
    if (f & TRANSIT) put(grown(pact.transit, FEELING.transit), 'transit');
    if (f & ALLY) put(grown(pact.ally, OPINION.ally), 'ally');
    if (flags[b * n + a] & BAR) put(OPINION.sanction, 'bar');
    if (L.held[k]) put(max(-FEELING.most, L.held[k] * FEELING.city), 'held');
    let c = 0;
    for (const e of L.foes[a]) {
        if (e === b) continue;
        const g = flags[b * n + e];
        if (g & WAR) { if (c++ < 2) put(OPINION.foe, 'foe', e); } else if (g & ALLY && !(f & ALLY)) { if (c++ < 2) put(FEELING.friendOfFoe, 'friendOfFoe', e); }
    }
    if (L.foes[b].length && !(f & ALLY)) { c = 0; for (const e of L.foes[b]) if (e !== a && flags[a * n + e] & ALLY && c++ < 2) put(FEELING.foeOfAlly, 'foeOfAlly', e); }
    const over = T.might[b] - max(T.first[b] * 1.12 + .004, .07);
    if (over > 0) put(max(-45, over * 100 * FEELING.growth * (f & ALLY ? .4 : 1)), 'growth');
    const past = T.past[k], fame = T.fame[b];
    for (const m in past) put(fresh(past[m], MEMORY[m].half, t), m, 0, 'past');
    for (const m in fame) put(fresh(fame[m], MEMORY[m].half, t), m, 0, 'fame');
    return clamp(s, -100, 100);
}
// What a thinks of b, and why, the weightiest reason first.
export function view(state, a, b) {
    const L = links(state), out = [], score = a === b ? 100 : sum(state, L, a, b, out), me = a === state.me;
    const S = { a: who(state, a), b: who(state, b), them: me ? 'you' : 'them', their: me ? 'your' : 'their' };
    const reasons = out.map(({ kind, by, x, set }) => ({ why: (set ? WORDS[set][kind] : WORDS[kind])({ ...S, by, x: kind === 'bloc' ? L.ties.shared(a, b).map(k => k === 'AU' ? 'the African Union' : k === 'AL' ? 'the Arab League' : k) : x === undefined ? '' : who(state, x) }), by }));
    return { score, name: standing(score), reasons: reasons.sort((p, q) => abs(q.by) - abs(p.by)) };
}
export const opinionOf = (state, a, b) => state.opinion[a * state.nations.length + b];

// ---- Beginning
const random = h => { let t = h.rng = (h.rng + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function startTalk(state, world) {
    const n = state.nations.length, calm = state.start === 'calm', none = () => new Array(n).fill(0);
    state.offers = []; state.tension = calm ? 8 : 22; state.opinion = new Array(n * n).fill(0);
    const T = state.talk = { rng: Math.imul((state.seed | 0) ^ 0x51ED270B, 2654435761) | 0, old: calm ? 0 : 1, kind: [], past: {}, fame: none().map(() => ({})), first: none(), force: none(), might: none(), wars: [], calls: [], claims: {}, asked: {}, eyes: none().map(() => NONE), full: none(), nuke: NONE, at: 0, id: 1 };
    for (let k = 0; k < 4; k++) random(T);
    // Each game deals the characters out anew, though the strong are more often proud and the poor more often careful.
    for (const v of world.nations) {
        const w = { cautious: 1.1, trader: 1.1, steady: 1.4, proud: .6 + (v.arms || 0) / 90, expander: .35 + (v.arms || 0) / 110 }; let r = random(T) * Object.values(w).reduce((s, x) => s + x, 0);
        T.kind.push(Object.keys(w).find(k => (r -= w[k]) <= 0) || 'steady');
    }
    const G = ties(world, state.start), bar = new Set(G.barred.map(([a, b]) => key(a, b)));
    for (const [a, b, kind] of G.pacts) if (kind !== 'trade' || !bar.has(key(a, b))) sign(state, a, b, kind);
    for (const [a, b] of G.barred) sanction(state, a, b, true);
    books.delete(state); last = null; links(state);
    weigh(state); T.first = [...T.might];
    const all = () => { for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b) refresh(state, a, b); }; all();
    if (calm) return;
    // Those who are near, get on, and aren't barred by a league have traded for years.
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (!has(state, a, b, 'trade') && !barred(state, a, b) && min(opinionOf(state, a, b), opinionOf(state, b, a)) > 4 && (apart(state, a, b) < 60 || min(T.might[a], T.might[b]) > .02) && random(T) < .3) sign(state, a, b, 'trade');
    touch(state); all();
}
// How strong everyone is: forces by what they cost and how whole they are, economy by its cities.
function weigh(state) {
    const T = state.talk, w = worldOf(state), n = state.nations.length, f = new Array(n).fill(0), e = new Array(n).fill(0); let F = 1e-6, E = 1e-6;
    for (const u of state.units) if (u.hp > 0) f[u.p] += WORTH[u.line] * (.3 + .7 * u.hp / u.max) * (1 + .1 * (u.rank || 0));
    // Nuclear weapons win no battles; they weigh in other ways (see nukesOf).
    state.nations.forEach((v, i) => { for (const m in v.missiles || {}) f[i] += m === 'nuke' ? 1.5 * min(10, v.missiles[m] || 0) : (v.missiles[m] || 0) * MISSILES[m].cost.money * 1.5; });
    state.cities.forEach((c, i) => { if (c.owner >= 0) e[c.owner] += w.cities[i].gdp || 1; });
    for (let i = 0; i < n; i++) { e[i] = e[i] ** .7; F += f[i]; E += e[i]; }
    T.force = f.map(x => round(x * 100) / 100); T.might = f.map((x, i) => round((x / F * .55 + e[i] / E * .45) * 1e5) / 1e5);
}

// ---- Wars. A war has two sides, and the first name on each leads it. Everybody on one side is at war with everybody on the other.
const sideOf = (W, p) => W.sides[0].includes(p) ? 0 : W.sides[1].includes(p) ? 1 : NONE;
export const warsOf = (state, p) => state.talk.wars.filter(W => sideOf(W, p) >= 0);
export const warOf = (state, a, b) => state.talk.wars.find(W => { const s = sideOf(W, a); return s >= 0 && W.sides[1 - s].includes(b); }) || null;
const drop = (state, a, b) => { state.offers = state.offers.filter(o => !(o.from === a && o.to === b) && !(o.from === b && o.to === a)); delete state.talk.claims[`${a}-${b}`]; delete state.talk.claims[`${b}-${a}`]; };
function join(state, W, side, p) {
    W.sides[side].push(p); for (const q of W.sides[1 - side]) if (!atWar(state, p, q)) { declare(state, p, q, { quiet: true }); drop(state, p, q); }
    touch(state);
}
export function startWar(state, a, b) {
    const p = state.pacts[key(a, b)] || {}, T = state.talk, bound = !!(p.ally || p.calm), ground = (T.claims[`${a}-${b}`] || 0) > state.t || T.nuke === b, friends = [...alliesOf(state, b)];
    const did = declare(state, a, b); if (!did.ok) return did;
    if (bound) remember(state, b, a, 'broke');
    remember(state, b, a, 'attack', ground ? .5 : 1);
    const W = { id: T.id++, t: state.t, sides: [[a], [b]], last: state.t, won: {}, lost: {}, hurt: {} };
    T.wars.push(W); drop(state, a, b); touch(state); refresh(state, a, b); refresh(state, b, a);
    state.tension = clamp(state.tension + 3 + 30 * (T.might[a] + T.might[b]), 0, 100);
    // An attack on one is an attack on all of them. They answer within days, the nearest first.
    for (const c of friends) if (c !== a) T.calls.push({ t: state.t + round((1 + random(T) * 5 + min(6, apart(state, c, b) / 25)) * TICK), who: c, by: b, against: a, war: W.id });
    return { ok: true, why: '' };
}
function called(state, call) {
    const { who: c, by, against, war } = call, W = state.talk.wars.find(w => w.id === war), side = W ? sideOf(W, by) : NONE;
    if (side < 0 || sideOf(W, c) >= 0 || !state.nations[c].alive || !allied(state, c, by) || !W.sides[1 - side].includes(against)) return;
    if (!state.nations[c].brain) { offer(state, by, c, 'join', null, null, { against, say: `${The(state, against)} has attacked us. Our alliance says you will help.` }); return; }
    enter(state, c, by, against, ask(state, by, c, 'join', null, null, against).yes);
}
// An ally's answer to a call for help.
function enter(state, c, by, against, yes) {
    const W = warOf(state, by, against); if (!W || sideOf(W, c) >= 0) return;
    if (yes) { join(state, W, sideOf(W, by), c); remember(state, by, c, 'aid'); state.tension = min(100, state.tension + 40 * state.talk.might[c]); if (state.talk.might[c] > .012 || c === state.me || by === state.me || against === state.me && W.sides[sideOf(W, by)].length < 6) tell(state, 'join', `${The(state, c)} has joined ${nameOf(state, by)} in the war against ${nameOf(state, against)}.`, c, against); }
    else if (allied(state, c, by)) { remember(state, by, c, 'left'); if (state.talk.might[c] > .012 || c === state.me) tell(state, 'left', `${The(state, c)} stays out of the war against ${nameOf(state, against)}.`, c, by); }
}
// When everybody has answered: one line for all of them.
function stand(state, W) {
    const s = W?.sides.findIndex(l => l.length > 2) ?? NONE; if (s < 0) return; const [chief, ...rest] = W.sides[s], big = rest.sort((a, b) => mightOf(state, b) - mightOf(state, a)).slice(0, 3), more = rest.length - big.length;
    W.sides[s] = [chief, ...rest]; tell(state, 'join', `With ${nameOf(state, chief)} now stand ${listed([...big.map(c => nameOf(state, c)), ...(more ? [more > 1 ? `${more} others` : 'one other'] : [])])}.`, chief);
}
// How a war goes for one who is in it: 100 is all won, -100 all lost.
export function tide(state, W, p) {
    const s = sideOf(W, p), T = state.talk, us = W.sides[s], them = W.sides[1 - s], add = (l, from) => l.reduce((x, q) => x + (from[q] || 0), 0), land = l => l.reduce((x, q) => x + citiesOf(state, q).reduce((y, c) => y + cityWorth(state, c), 0), 0);
    const took = add(us, W.won), lost = add(us, W.lost), f = log2((add(us, T.force) + .5) / (add(them, T.force) + .5));
    // What was taken counts against all the loser had, and against what the winner is.
    const gain = took / (took + land(them.slice(0, 1)) + 1), loss = lost / (lost + land(us.slice(0, 1)) + 1), hurt = (add(them, W.hurt) + 1) / (add(us, W.hurt) + 1);
    return round(clamp((gain - loss) * 150 + clamp(f * 10, -35, 35) + clamp(log2(hurt) * 5, -12, 12), -100, 100));
}
function makePeace(state, a, b, give, want) {
    const W = warOf(state, a, b), T = state.talk; if (!W) return;
    // If one of the two only came to help, that one leaves; between two leaders it is over for all.
    const lead = q => W.sides[sideOf(W, q)][0] === q, p = !lead(a) ? a : !lead(b) ? b : a, alone = !(lead(a) && lead(b)), s = sideOf(W, p), chief = W.sides[s][0], out = alone ? [p] : W.sides[s], pairs = [];
    for (const x of out) for (const y of W.sides[1 - s]) pairs.push([x, y]);
    W.sides[s] = W.sides[s].filter(q => !out.includes(q)); if (!W.sides[s].length) T.wars = T.wars.filter(w => w !== W);
    merciful(state, a, b, give); merciful(state, b, a, want);
    peace(state, a, b, { give, want });
    for (const [x, y] of pairs) if (!warOf(state, x, y) && !(x === a && y === b) && !(x === b && y === a)) peace(state, x, y, { quiet: true });
    touch(state); reland(state, links(state));
    const old = min(1, days(state, W.t) / 60 + .2); for (const [x, y] of pairs) { remember(state, x, y, 'war', old); remember(state, y, x, 'war', old); drop(state, x, y); }
    if (alone && allied(state, p, chief)) remember(state, chief, p, 'left', .5);
    T.full[a] = T.full[b] = 0; state.tension = max(0, state.tension - 4 - 20 * (T.might[a] + T.might[b]));
}

// ---- What things are worth to a country
export const cityWorth = (state, c) => { const w = worldOf(state).cities[c]; return 12 + 7 * (w.size || 1) + (w.capital ? 40 : 0); };
export const wage = (state, p) => max(.15, state.nations[p].made?.money || 0, citiesOf(state, p).length * .06);
export const moneyFor = (state, p, bag) => { let v = 0; for (const r in bag || {}) if (r in GOODS) { const s = state.nations[p].stock[r] || 0, use = state.nations[p].used?.[r] || 0; v += bag[r] * (r === 'money' ? 1 : r === 'people' ? .03 : GOODS[r].price * (s < use * 15 ? 1.8 : 1.1)); } return v; };
const SCALE = 25, STEEP = 14;                  // so many days of a country's income are worth so many points
const points = (state, p, money) => STEEP * log2(1 + money / (wage(state, p) * SCALE)), priced = (state, p, pts) => wage(state, p) * SCALE * (2 ** (pts / STEEP) - 1);
// What p's side could bring together: its own forces, and half of what its allies have.
export const backing = (state, p, not = NONE) => forceOf(state, p) + alliesOf(state, p).reduce((s, q) => s + (q === not || (not >= 0 && allied(state, q, not)) ? 0 : forceOf(state, q) * .5), 0);
export const nukesOf = (state, p) => state.nations[p].missiles?.nuke || 0;

// ---- Requests. ask(): would `to` agree if `from` asked now? Pure, and the same answer until something changes.
export function ask(state, from, to, act, give = null, want = null, against = NONE) {
    const never = why => ({ yes: false, chance: 0, never: why, value: -99, reasons: [], help: [] });
    if (from === to) return never('That is one and the same country.');
    if (!state.nations[to]?.alive || !state.nations[from]?.alive) return never('That country is no more.');
    const T = state.talk, L = links(state), R = [], K = kindOf(state, to), you = from === state.me, A = who(state, from), is = you ? 'are' : 'is', does = you ? 'have' : 'has', my = you ? 'your' : 'its', x = (by, why) => { by = round(by); if (by) R.push({ why, by }); };
    const kind = PACTS[act], op = opinionOf(state, to, from), war = atWar(state, from, to), ally = allied(state, from, to), mineN = nukesOf(state, from), theirsN = nukesOf(state, to);
    for (const [p, bag] of [[from, give], [to, want]]) {
        const me = p === state.me, word = me ? 'You do not' : p === to ? 'They do not' : `${The(state, p)} does not`;
        for (const r in bag || {}) if (r in GOODS && bag[r] > (state.nations[p].stock[r] || 0) + 1e-6) return never(`${word} have that much ${GOODS[r].name.toLowerCase()}.`);
        for (const c of bag?.cities || []) { if (state.cities[c]?.owner !== p) return never(`${word} hold ${worldOf(state).cities[c]?.name || 'that city'}.`); if (citiesOf(state, p).length <= bag.cities.length) return never('Nobody gives up a last city.'); }
    }
    if (kind) {
        if (war) return never('The two are at war.'); if (has(state, from, to, act)) return never('It is already agreed.');
        if (act === 'transit' && ally) return never('Allies may cross each other’s land already.');
        const foe = L.foes[to].find(e => allied(state, e, from));
        if (foe !== undefined && act !== 'trade') return never(`${cap(A)} ${is} allied with their enemy ${nameOf(state, foe)}.`);
        x(op, `What they think of ${A}: ${standing(op).toLowerCase()}`); x(-kind.least, kind.least > 0 ? `${kind.name}: needs real trust` : `${kind.name}: asks for little trust`);
        if (bars(L, from, to)) x(-30, `Sanctions by ${A}`); if (bars(L, to, from)) x(-15, `Their sanctions on ${A}`);
        const common = L.foes[to].filter(e => atWar(state, from, e)), wars = L.foes[from].filter(e => !atWar(state, to, e));
        const r = log2((forceOf(state, from) + .5) / (forceOf(state, to) + .5)), plans = by => { if (T.eyes[to] === from) x(by, 'They seem to have plans of their own'); };
        if (act === 'trade') { x(-1.6 * max(0, L.trades[to] - 9), 'They have many partners already'); if (K === KINDS.trader) x(8, 'They like to trade'); if (T.might[from] > .03) x(5, `${cap(my)} market is large`); if (apart(state, from, to) > 90) x(-4, 'A long way to ship'); }
        if (act === 'calm') { x(clamp(r * 4, -6, 12), r > 0 ? `${cap(A)} ${is} stronger than they are` : `They are stronger than ${A}`); if (border(state, from, to)) x(6, 'A quiet border helps both'); plans(-30); if (K === KINDS.expander) x(-6, 'They like to keep a free hand'); }
        if (act === 'transit') { if (common.length) x(16, `The same enemy: ${nameOf(state, common[0])}`); if (r > 1.5) x(-8, `Wary of ${my} large army`); if (wars.length && !common.length) x(-10, `${cap(my)} war could spread to them`); plans(-20); }
        if (act === 'ally') {
            if (common.length) x(15, `The same enemy: ${nameOf(state, common[0])}`); if (wars.length) x(-16 * min(2, wars.length), `It would bring them into ${my} war`);
            const fear = threatTo(state, to); if (fear.p >= 0 && fear.p !== from && !allied(state, from, fear.p)) x(min(24, fear.by * .6), `They fear ${nameOf(state, fear.p)}`);
            x(clamp(r * 4, -10, 12), r > 0 ? `${cap(A)} could protect them` : `${cap(A)} could help them little`); const d = apart(state, from, to); if (d > 70) x(-min(14, d / 12), 'Far away from each other');
            if (L.allies[to].length > 3) x(-min(14, 2 * (L.allies[to].length - 3)), 'They have allies already'); plans(-30);
        }
    } else if (act === 'peace') {
        const W = warOf(state, from, to); if (!W) return never('The two are not at war.');
        const s = sideOf(W, to), d = days(state, W.t), still = days(state, W.last), v = tide(state, W, to), lead = W.sides[s][0] === to;
        if (d < EARLY) x(-34 * (1 - d / EARLY), 'It is too early to talk');
        x(-v * .55, v > 0 ? 'The war goes well for them' : 'The war goes badly for them'); x(min(45, d * .09) + min(20, max(0, still - 60) * .12), 'They are tired of the war');
        const kept = give?.cities || [], held = citiesOf(state, to).length, theirs = worldOf(state).cities.filter((c, i) => c.nation === to && state.cities[i].owner === from && !kept.includes(i));
        if (theirs.length) x(-min(30, 9 * theirs.length) * (held < 3 ? .4 : 1), `${cap(my)} forces hold cities of theirs`);
        if (T.full[to]) x(26, 'They have what they came for'); if (!lead) x(12, 'It is not their own war');
        if (L.foes[to].length > W.sides[1 - s].length) x(10, 'They have other wars to fight'); if (mineN && !theirsN) x(8, `${cap(A)} ${does} nuclear weapons`);
        if (K === KINDS.proud) x(-8, 'They are proud'); if (K === KINDS.cautious || K === KINDS.trader) x(8, 'They never liked this war'); if (K === KINDS.expander && v > 10) x(-8, 'They want more');
    } else if (act === 'join') {
        if (against < 0 || !atWar(state, from, against)) return never('There is no such war.'); if (against === to) return never('That is their own country.');
        if (atWar(state, to, against)) return never('They are fighting that enemy already.'); if (allied(state, to, against)) return never(`They are allied with ${nameOf(state, against)}.`);
        const W = warOf(state, from, against), s = sideOf(W, from), F = nameOf(state, against), foe = opinionOf(state, to, against), attacked = s === 1, us = W.sides[s].reduce((q, p) => q + forceOf(state, p), 0), all = W.sides[1 - s].reduce((q, p) => q + forceOf(state, p), 0);
        if (W.sides[1 - s].some(e => allied(state, to, e))) return never('They are allied with someone on the other side.');
        x(op * .35, `What they think of ${A}`); x(-foe * .3, `What they think of ${F}`); if (ally) x(attacked ? 34 : 4, attacked ? 'An alliance is a promise' : `An alliance, but the war was ${my} choice`); else x(-26, 'No alliance binds them');
        const g = log2((us + forceOf(state, to) + .5) / (all + .5)); x(clamp(g * 12, -28, 18), g > 0 ? 'The war can be won' : 'The odds are poor');
        const gap = apart(state, to, against); if (gap > 0) x(-min(16, 4 + gap / 10), 'Far from the fighting'); else x(-6, 'It would be fought on their border');
        if (L.foes[to].length) x(-14 * min(3, L.foes[to].length), 'They have a war already'); if (truce(state, to, against)) return never(`A truce binds them to ${F}.`);
        if (has(state, to, against, 'calm')) x(-24, `They promised ${F} peace`); if (has(state, to, against, 'trade')) x(-7, `They trade with ${F}`);
        if (nukesOf(state, against) && !theirsN && !W.sides[s].some(p => nukesOf(state, p))) x(-14, `${cap(F)} has nuclear weapons`); else if (nukesOf(state, against) && theirsN) x(attacked && ally ? -8 : -17, 'Nuclear powers avoid war with each other'); x({ cautious: -7, trader: -6, steady: 3, proud: 4, expander: 4 }[T.kind[to]] || 0, K.trust > 2 ? 'They are slow to fight' : 'They do not shy away');
    } else if (act === 'demand') {
        if (war) return never('The two are at war. Ask for peace instead.'); if (ally) return never('One does not threaten an ally.');
        if (!want || !(moneyFor(state, to, want) > 0 || want.cities?.length)) return never('A demand must ask for something.');
        const f = log2((forceOf(state, from) + .3) / (backing(state, to, from) + .3)), n = near(state, from, to), bluff = T.fame[from].bluff ? fresh(T.fame[from].bluff, MEMORY.bluff.half, state.t) : 0;
        x(-18, 'Nobody likes to give in'); x(clamp(f * 13, -45, 40), f > 0 ? `${cap(A)} ${is} far stronger` : 'They and their allies can defend themselves'); if (n) x(min(18, n * 5), `${cap(my)} army stands at their border`); else x(-8, 'No army stands at their border');
        if (apart(state, from, to) > 40) x(-10, `${cap(A)} ${is} far away`); if (bluff < -1) x(max(-20, bluff * 2.5), 'Threats before that came to nothing'); if (mineN && !theirsN && !L.allies[to].some(q => nukesOf(state, q))) x(8, `${cap(A)} ${does} nuclear weapons`);
        if (theirsN) x(-25, 'They have nuclear weapons'); x({ proud: -16, cautious: 8, trader: 6, steady: -3, expander: -6 }[T.kind[to]] || 0, K.trust > 2 ? 'They would rather pay than fight' : 'They are proud');
    } else if (act === 'deal') {
        if (war) return never('The two are at war. Ask for peace instead.'); if (barred(state, from, to)) return never('Sanctions stand between the two.');
        if (!give && !want) return never('Nothing is offered.'); x(op * .2, `What they think of ${A}`); x(has(state, from, to, 'trade') ? 3 : -2, has(state, from, to, 'trade') ? 'A trade agreement' : 'No trade agreement'); if (K === KINDS.trader) x(3, 'They like to trade');
    } else return { yes: true, chance: 1, value: 50, reasons: [{ why: act === 'gift' ? 'Nobody turns down a gift' : 'Nobody has to agree to this', by: 50 }], help: [] };

    // What changes hands counts too, set against what they earn. What they lose weighs more than what they gain.
    const got = moneyFor(state, to, give), paid = moneyFor(state, to, want), fair = act === 'deal', gain = fair ? 1.35 : 1;
    if (got > 0) x(points(state, to, got) * gain, `${bagText(state, { ...give, cities: null })} for them`); if (paid > 0) x(-points(state, to, paid) * (fair ? 1.45 : 1.25), `${bagText(state, { ...want, cities: null })} from them`);
    const home = c => worldOf(state).cities[c].nation;
    for (const c of give?.cities || []) x(cityWorth(state, c) * (home(c) === to ? 1 : .6), `They get ${worldOf(state).cities[c].name}${home(c) === to ? ' back' : ''}`);
    for (const c of want?.cities || []) x(-cityWorth(state, c) * (home(c) === from && home(c) !== to ? .6 : 1.5) * (act === 'demand' ? .8 : 1), `They lose ${worldOf(state).cities[c].name}`);
    const v = R.reduce((s, r) => s + r.by, 0), yes = v > 0, help = [];
    // What would turn a no into a yes.
    if (!yes && act !== 'demand') { const more = priced(state, to, points(state, to, got) + (1 - v) / gain) - got; if (v > -50 && more > 0) help.push(`About ${bagText(state, { money: max(.1, ceil(more * 10) / 10) })}${got ? ' more' : ''} would do`); }
    if (!yes && kind && act !== 'trade' && op < kind.least) help.push(has(state, from, to, 'trade') ? 'Gifts, a common enemy and time bring trust' : 'A trade agreement first would bring trust');
    if (!yes && act === 'demand' && !near(state, from, to)) help.push('An army at their border would be heard');
    return { yes, chance: round(clamp(1 / (1 + exp(-(v - .5) / 9)), .01, .99) * 100) / 100, value: v, reasons: R.sort((a, b) => abs(b.by) - abs(a.by)), help };
}
// Brigades of p within a march of q's cities.
function near(state, p, q) { const r = chord(7), at = citiesOf(state, q).map(c => state.cities[c]); let n = 0; for (const u of state.units) if (u.p === p && u.hp > 0 && UNITS[u.line].kind === 'land' && at.some(c => gap2(c, u) < r)) n++; return n; }
// Whom a country has most to fear: strong, near, and no friend. The size of it runs from 0 to about 60.
export function threatTo(state, p) {
    const L = links(state); let best = { p: NONE, by: 0 };
    for (let q = 0; q < L.n; q++) {
        if (q === p || !state.nations[q].alive || L.flags[p * L.n + q] & ALLY) continue;
        const op = opinionOf(state, p, q); if (op > 10 && !L.foes[p].includes(q)) continue;
        const r = log2((forceOf(state, q) + .5) / (forceOf(state, p) + .5)); if (r < -1.5) continue;
        const top = 18 + r * 8 - op * .35; if (top <= best.by) continue; const d = L.near[p * L.n + q] ? 0 : min(200, apart(state, p, q)), by = clamp(top - d * .3, 0, 60); if (by > best.by) best = { p: q, by };
    }
    return best;
}
// Everything a could ask of b now, for a screen: each act with its likely answer.
export const ACTS = {
    trade: PACTS.trade, calm: PACTS.calm, transit: PACTS.transit, ally: PACTS.ally,
    peace: { name: 'Peace', says: 'The fighting ends. Everyone keeps the land they hold, unless you agree otherwise, and a truce follows.' }, join: { name: 'Call to war', says: 'Ask them to fight one of your enemies beside you.' }, deal: { name: 'Exchange', says: 'Goods, money or cities, handed over once.' }, gift: { name: 'Gift', says: 'Goods, money or a city for nothing. They will remember it.' },
    demand: { name: 'Ultimatum', says: 'Hand it over, or it is war. If they refuse and you do nothing, nobody will believe you next time.' }, sanction: { name: 'Sanctions', says: 'No trade between you. Both lose by it, the smaller one more.' }, lift: { name: 'Lift sanctions', says: 'Trade is free again.' }, end: { name: 'End a pact', says: 'After an alliance or a non-aggression pact you may not attack for 30 days.' }, war: { name: 'Declare war', says: 'Their allies will be called to help them.' }
};
export function choices(state, a, b) {
    const out = [], put = (act, more = null) => { const q = ask(state, a, b, act, null, null, more?.against ?? NONE); if (!q.never || !/already|not at war/.test(q.never)) out.push({ act, name: ACTS[act].name, says: ACTS[act].says, ...more, ask: q }); };
    if (a === b || !state.nations[b].alive) return out;
    if (atWar(state, a, b)) { put('peace'); return out; }
    for (const k in PACTS) put(k);
    for (const e of foesOf(state, a)) if (e !== b && !atWar(state, b, e) && state.talk.wars.some(W => W.sides.some(s => s[0] === e))) put('join', { against: e, name: `Call to war against ${nameOf(state, e)}` });
    put('gift'); put('deal'); if (!allied(state, a, b)) put('demand');
    for (const what in PACTS) if (has(state, a, b, what)) put('end', { what, name: `End the ${PACTS[what].name.toLowerCase()}` });
    put(bars(links(state), a, b) ? 'lift' : 'sanction'); put('war', { calls: alliesOf(state, b).filter(c => c !== a) });
    return out;
}

// ---- Doing it
const no = why => ({ ok: false, why }), merciful = (state, from, to, bag) => { for (const c of bag?.cities || []) if (worldOf(state).cities[c].nation === to) remember(state, to, from, 'mercy'); };
function move(state, from, to, bag) { if (!bag) return; merciful(state, from, to, bag); hand(state, from, to, bag); if (bag.cities) reland(state, links(state)); }
// What a country has to sell, and what it goes looking for.
function wares(state, p) {
    const n = state.nations[p], own = r => (n.net?.[r] || 0) - (n.bought?.[r] || 0); let sells = null, needs = null; for (const r in GOODS) if (GOODS[r].price > 0) { const v = own(r) * GOODS[r].price; if (v > (sells ? own(sells) * GOODS[sells].price : .004)) sells = r; if (v < (needs ? own(needs) * GOODS[needs].price : -.004)) needs = r; }
    const name = r => GOODS[r].name.toLowerCase(); return sells && needs ? `We have ${name(sells)} to sell and need ${name(needs)}. ` : sells ? `We have ${name(sells)} to sell. ` : needs ? `We need ${name(needs)}. ` : '';
}
const PLEA = {
    trade: (s, o) => `${wares(s, o.from)}Let us trade freely with each other. Both of us would earn by it.`, calm: (s, o) => `${border(s, o.from, o.to) ? 'A quiet border would help us both. ' : ''}Let us promise not to attack each other.`, transit: () => 'May our forces cross your land? Yours may cross ours.', ally: (s, o) => { const f = threatTo(s, o.from); return `${f.p >= 0 && f.p !== o.to && f.by > 15 ? `We are worried about ${nameOf(s, f.p)}. ` : ''}Let us defend each other. Whoever attacks one of us will face both.`; },
    peace: (s, o) => o.give ? `Let us end this war. We offer ${bagText(s, o.give)}.` : o.want ? `This war can end today, for ${bagText(s, o.want)}.` : 'Enough have died. Let us end this war where we stand.', join: (s, o) => `Fight beside us against ${nameOf(s, o.against)}.${o.give ? ` We offer ${bagText(s, o.give)}.` : ''}`,
    deal: (s, o) => !o.want ? `Take ${bagText(s, o.give)}.` : !o.give ? `We need ${bagText(s, o.want)}. Would you help us?` : `We offer ${bagText(s, o.give)} for ${bagText(s, o.want)}.`, demand: (s, o) => `Hand over ${bagText(s, o.want)}, or it means war. You have ${LAST} days.`
};
function offer(state, from, to, act, give, want, more = null) {
    state.offers = state.offers.filter(o => !(o.from === from && o.to === to && o.act === act));
    const o = { id: state.talk.id++, from, to, act, give: give || null, want: want || null, t: state.t, until: state.t + (act === 'demand' ? LAST : WAIT) * TICK, ...more };
    if (!o.say) { o.say = PLEA[act](state, o); if (PACTS[act]) o.say += `${give ? ` We add ${bagText(state, give)}.` : ''}${want ? ` We ask for ${bagText(state, want)}.` : ''}`; }
    state.offers.push(o); event(state, 'offer', null, { a: from, b: to, p: to, id: o.id, act, text: `${The(state, from)}: ${o.say}` });
    return o;
}
// Both agreed.
function agree(state, o) {
    const { from, to, act, give, want } = o;
    if (act === 'peace') { makePeace(state, from, to, give, want); return; }
    move(state, from, to, give); move(state, to, from, want);
    if (PACTS[act]) { sign(state, from, to, act); touch(state, from, to); refresh(state, from, to); refresh(state, to, from); if (state.talk.eyes[from] === to) state.talk.eyes[from] = NONE; if (act === 'ally' && (from === state.me || to === state.me || max(state.talk.might[from], state.talk.might[to]) > .006)) tell(state, 'ally', `${The(state, from)} and ${nameOf(state, to)} are allies now.`, from, to); }
    else if (act === 'join') enter(state, to, from, o.against, true);
    else if (act === 'demand') { remember(state, to, from, 'demand'); tell(state, 'demand', `${The(state, to)} gave in to ${nameOf(state, from)} and handed over ${bagText(state, want)}.`, from, to); }
    else if (act === 'deal') { remember(state, to, from, 'gift', .15); remember(state, from, to, 'gift', .15); }
}
function refuse(state, o) {
    const { from, to, act } = o, T = state.talk;
    if (act === 'demand') { remember(state, to, from, 'demand'); T.claims[`${from}-${to}`] = state.t + CLAIM * TICK; state.tension = min(100, state.tension + 2); tell(state, 'demand', `${The(state, to)} turned down an ultimatum by ${nameOf(state, from)}.`, from, to); }
    else if (act === 'join') { const W = warOf(state, from, o.against); if (W && allied(state, from, to) && sideOf(W, from) === 1) enter(state, to, from, o.against, false); }
    else if (state.nations[from].brain && act !== 'peace') remember(state, from, to, 'refused');
}
const clean = bag => { const b = {}; for (const r in bag || {}) if (r in GOODS && bag[r] > 0) b[r] = +bag[r]; const c = [...new Set(bag?.cities || [])]; if (c.length) b.cities = c; return Object.keys(b).length ? b : null; };

// A country speaks to another. For a computer the answer comes at once, in `yes`; a person finds it among the offers.
export function talkTo(state, p, cmd) {
    const { to, act } = cmd, T = state.talk, v = state.nations[to], give = clean(cmd.give), want = clean(cmd.want), against = cmd.against ?? NONE, done = { ok: true, yes: true, why: '' };
    if (!v || to === p) return no('There is nobody to talk to.'); if (!v.alive) return no('That country is no more.'); if (!ACTS[act]) return no('That cannot be said.');
    const x = nameOf(state, p), y = nameOf(state, to), k = `${p}-${to}`, pact = state.pacts[key(p, to)]; links(state);
    if (act === 'war') { if (atWar(state, p, to)) return no('You are at war already.'); const did = startWar(state, p, to); return did.ok ? done : did; }
    if (act === 'sanction') { if (bars(book, p, to)) return no('Sanctions are in force already.'); if (allied(state, p, to)) return no('Not against an ally.'); sanction(state, p, to, true, { quiet: T.might[p] < .006 && to !== state.me }); touch(state, p, to); refresh(state, to, p); return done; }
    if (act === 'lift') { if (!bars(book, p, to)) return no('There are no sanctions to lift.'); sanction(state, p, to, false, { quiet: T.might[p] < .006 && to !== state.me }); touch(state, p, to); remember(state, to, p, 'sanction'); return done; }
    if (act === 'end') {
        const what = cmd.what || cmd.pact || ['ally', 'transit', 'calm', 'trade'].find(q => pact?.[q]); if (!pact?.[what] || !PACTS[what]) return no('There is no such pact to end.');
        end(state, p, to, what); touch(state, p, to); remember(state, to, p, 'ended', what === 'ally' ? 1.5 : 1); refresh(state, p, to); return done;
    }
    const q = ask(state, p, to, act, give, want, against); if (q.never) return no(q.never);
    if (act === 'gift') {
        if (!give) return no('Choose what to give.'); const worth = points(state, to, moneyFor(state, to, give)) / 14 + (give.cities || []).reduce((s, c) => s + cityWorth(state, c) / 20, 0);
        move(state, p, to, give); remember(state, to, p, 'gift', min(2.5, worth)); if (worth > .5 && (p === state.me || to === state.me || T.might[p] > .02 && links(state).foes[to].length)) tell(state, act, `${cap(x)} sent ${bagText(state, give)} to ${y}.`, p, to); return done;
    }
    T.asked[`${k}-${act}`] = state.t;
    const o = { from: p, to, act, give, want, against };
    if (!v.brain) { offer(state, p, to, act, give, want, against >= 0 ? { against } : null); return { ok: true, waits: true, why: '' }; }
    if (q.yes) agree(state, o); else refuse(state, o);
    const why = q.yes ? '' : q.reasons.filter(r => r.by < 0).sort((a, b) => a.by - b.by)[0]?.why || '';
    if (p === state.me) event(state, 'answer', null, { a: to, b: p, p, act, yes: q.yes, why, text: q.yes ? `${cap(y)} agreed.` : `${cap(y)} said no.` });
    return { ok: true, yes: q.yes, why };
}
export function answerTo(state, p, cmd) {
    const i = state.offers.findIndex(o => o.id === (cmd.offer ?? cmd.id) && o.to === p); if (i < 0) return no('That offer is no longer open.');
    const o = state.offers[i], q = cmd.yes ? ask(state, o.from, o.to, o.act, o.give, o.want, o.against ?? NONE) : null;
    if (q?.never) { if (/^You/.test(q.never)) return no(q.never); state.offers.splice(i, 1); return no(q.never); }
    state.offers.splice(i, 1); if (cmd.yes) agree(state, o); else refuse(state, o);
    return { ok: true, why: '' };
}

// ---- As time goes by. Called at the end of every step, when what happened stands in state.events.
export function stepTalk(state) {
    const L = links(state), T = state.talk, { n } = L, t = state.t, all = state.events, count = all.length;
    let moved = false, treaty = false; for (let i = 0; i < count; i++) { const e = all[i]; moved = heed(state, L, e) || moved; if (e.a >= 0 && e.b >= 0 && (e.kind === 'war' || e.kind === 'peace' || e.kind === 'pact' || e.kind === 'broke' || e.kind === 'ended')) touch(state, e.a, e.b); treaty ||= e.kind === 'war' || e.kind === 'peace' || e.kind === 'fell'; }
    if (moved) reland(state, L);
    if (treaty) tidy(state);
    if (T.calls.length) { const due = T.calls.filter(c => c.t <= t); if (due.length) { T.calls = T.calls.filter(c => c.t > t); for (const c of due) called(state, c); for (const c of due) if (!T.calls.some(o => o.war === c.war)) stand(state, T.wars.find(W => W.id === c.war)); } }
    if (state.offers.length) {
        const gone = state.offers.filter(o => o.until <= t || !state.nations[o.from].alive || !state.nations[o.to].alive || (o.act === 'peace') !== atWar(state, o.from, o.to));
        if (gone.length) { state.offers = state.offers.filter(o => !gone.includes(o)); for (const o of gone) if (o.until <= t && (o.act === 'demand' || o.act === 'join')) refuse(state, o); }
    }
    // Opinions, a few at a time.
    const pairs = n * n, step = ceil(pairs / SWEEP); let k = T.at;
    for (let i = 0; i < step; i++) { const a = k / n | 0, b = k - a * n; if (a !== b && state.nations[a].alive && state.nations[b].alive) state.opinion[k] = sum(state, L, a, b, null); if (++k >= pairs) k = 0; }
    T.at = k;
    if (t % TICK === 0) daily(state);
}
function daily(state) {
    const T = state.talk;
    weigh(state);
    // Tension follows the wars there are, and dies down slowly by itself.
    const hot = min(70, T.wars.reduce((s, W) => s + 2 + 45 * [...W.sides[0], ...W.sides[1]].reduce((q, p) => q + T.might[p], 0), 0)), rest = (T.old ? 12 : 4) + hot;
    state.tension = round((state.tension + (rest - state.tension) * (state.tension > rest ? .006 : .02)) * 100) / 100;
    for (const k in T.claims) if (T.claims[k] <= state.t) { const [a, b] = k.split('-').map(Number); delete T.claims[k]; if (state.nations[a].alive && state.nations[b].alive && !atWar(state, a, b)) { remember(state, b, a, 'bluff'); tell(state, 'demand', `${The(state, a)} let its ultimatum to ${nameOf(state, b)} pass.`, a, b); } }
    if (state.t % (TICK * 10)) return; if (random(T) < .6) stir(state);
    // A treaty no computer believes in any more is ended by it, one or two at a time.
    let done = 0;
    for (const k in state.pacts) {
        if (done > 1) break;
        const p = state.pacts[k], cut = k.indexOf('-'), a = +k.slice(0, cut), b = +k.slice(cut + 1);
        for (const [x, y] of [[a, b], [b, a]]) if (state.nations[x].brain) { const op = opinionOf(state, x, y), what = ['ally', 'transit', 'trade'].find(q => p[q] && op < PACTS[q].least - 28); if (what) { talkTo(state, x, { to: y, act: 'end', what }); done++; break; } }
    }
}
// Now and then something happens between two countries that nobody planned. It brings those who already get on closer, and drives the others further apart;
// and a quarrel once begun may go on for years, so that every game has its own trouble spots.
function stir(state) {
    const T = state.talk, near = v => neighboursOf(state, v), fine = (a, b) => state.nations[a].alive && state.nations[b].alive && !atWar(state, a, b) && !allied(state, a, b); T.feuds = (T.feuds || []).filter(([a, b]) => fine(a, b));
    let a, b, old = null; if (T.feuds.length && random(T) < .5) { old = T.feuds[random(T) * T.feuds.length | 0]; [a, b] = old; } else {
        a = pick(T, state.nations.filter(v => v.alive), v => sqrt(T.might[v.i]) + .02)?.i; if (a === undefined) return; const touch = new Set(near(a));
        b = pick(T, state.nations.filter(v => v.i !== a && fine(a, v.i)), v => (touch.has(v.i) ? .5 : 0) + (min(T.might[a], T.might[v.i]) > .015 ? T.might[v.i] * 2 : 0))?.i; if (b === undefined) return;
    }
    const op = min(opinionOf(state, a, b), opinionOf(state, b, a)), good = random(T) < (old ? .22 : clamp(.35 + op / 60, .12, .85)), x = The(state, a), y = nameOf(state, b), x2 = nameOf(state, a), border = near(a).includes(b), kind = good ? 'thaw' : 'incident';
    remember(state, a, b, kind, .7 + .6 * random(T)); remember(state, b, a, kind, .7 + .6 * random(T));
    if (old && good) T.feuds.splice(T.feuds.indexOf(old), 1); else if (!old && !good) { T.feuds.push([a, b]); if (T.feuds.length > 5) T.feuds.shift(); }
    const text = old ? good ? [`${x} and ${y} have ended their quarrel.`] : [`The quarrel between ${x2} and ${y} grows worse.`, `${x} calls its ambassador home from ${y}.`, border ? `Shots are fired at the border between ${x2} and ${y}.` : `${x} and ${y} warn each other in sharp words.`]
        : good ? [`${x} and ${y} have settled an old question.`, `A state visit brings ${x2} and ${y} closer.`, `${x} and ${y} agree to work together on research.`]
            : [border ? `A border incident strains relations between ${x2} and ${y}.` : `A row between diplomats strains relations between ${x2} and ${y}.`, `${x} and ${y} accuse each other of spying.`, `${x} and ${y} quarrel over trade.`];
    tell(state, kind, text[random(T) * text.length | 0], a, b);
}
function pick(h, list, w) { let r = random(h) * list.reduce((s, v) => s + w(v), 0); for (const v of list) if ((r -= w(v)) <= 0) return v; return null; }
// What the fighting does to how countries see each other. True if land changed hands.
function heed(state, L, e) {
    const T = state.talk;
    if (e.kind === 'taken') {
        const w = L.world.cities[e.city], { from, to } = e; if (from === to || from < 0 || to < 0) return true;
        const W = warOf(state, from, to), v = cityWorth(state, e.city);
        if (W) { W.last = state.t; W.won[to] = (W.won[to] || 0) + v; W.lost[from] = (W.lost[from] || 0) + v; }
        if (w.nation !== to) remember(state, from, to, w.capital && w.nation === from ? 'capital' : 'city', w.nation === from ? 1 : .3);
        state.tension = min(100, state.tension + (w.capital ? 2.5 : .7)); return true;
    }
    if (e.kind === 'die') { if (e.line && e.p >= 0 && e.by >= 0 && e.p !== e.by) { const W = warOf(state, e.p, e.by); if (W) W.hurt[e.p] = round(((W.hurt[e.p] || 0) + WORTH[e.line]) * 100) / 100; } return false; }
    if (e.kind === 'nuke' && e.by >= 0) {
        const hit = e.city >= 0 ? state.cities[e.city].owner : NONE, answer = T.nuke >= 0 && T.nuke !== e.by && T.past[e.by * L.n + T.nuke]?.nuked;
        if (hit >= 0 && hit !== e.by) remember(state, hit, e.by, 'nuked');
        keep(T.fame[e.by], 'nuke', MEMORY.nuke.all * (answer ? .4 : 1), state.t);
        const first = T.nuke < 0; if (first) T.nuke = e.by; state.tension = min(100, state.tension + 35);
        // The world turns on whoever did it: nobody neutral goes on trading.
        let many = 0;
        for (let c = 0; c < L.n; c++) if (c !== e.by && state.nations[c].alive && state.nations[c].brain) { refresh(state, c, e.by); if (!allied(state, c, e.by) && !answer && opinionOf(state, c, e.by) < -25 && !bars(L, c, e.by)) { if (has(state, c, e.by, 'transit')) end(state, c, e.by, 'transit'); sanction(state, c, e.by, true, { quiet: true }); many++; } }
        touch(state); if (first) tell(state, 'nuke', `${The(state, e.by)} was the first to use a nuclear weapon.`, e.by); if (many > 1) tell(state, 'sanction', `${many} countries put sanctions on ${nameOf(state, e.by)}.`, e.by);
        return false;
    }
    if (e.kind === 'fell' && e.p >= 0) {
        const p = e.p; for (const W of warsOf(state, p)) { const s = sideOf(W, p); W.sides[s] = W.sides[s].filter(q => q !== p); if (!W.sides[s].length) T.wars = T.wars.filter(w => w !== W); }
        touch(state);
        // Those who only fought because of the one that is gone are at peace again.
        for (const k in state.pacts) if (state.pacts[k].war) { const [a, b] = k.split('-').map(Number); if (a !== p && b !== p && !warOf(state, a, b)) peace(state, a, b, { quiet: true }); }
        state.offers = state.offers.filter(o => o.from !== p && o.to !== p); T.calls = T.calls.filter(c => c.who !== p && c.by !== p); T.eyes = T.eyes.map(q => q === p ? NONE : q); touch(state); return true;
    }
    return false;
}
// Wars and peace also come about without a word: a city rises, a country is reduced to a rump. The two sides are put right by who fights whom.
function tidy(state) {
    const T = state.talk;
    for (const W of T.wars) for (const s of [0, 1]) W.sides[s] = W.sides[s].filter(p => state.nations[p].alive && W.sides[1 - s].some(q => atWar(state, p, q)));
    T.wars = T.wars.filter(W => W.sides[0].length && W.sides[1].length);
    for (const k in state.pacts) if (state.pacts[k].war) { const [a, b] = k.split('-').map(Number); if (!warOf(state, a, b)) { const first = state.pacts[k].by === b ? [b, a] : [a, b]; T.wars.push({ id: T.id++, t: state.pacts[k].war, sides: [[first[0]], [first[1]]], last: state.t, won: {}, lost: {}, hurt: {} }); } }
}
// The wars there are now, for a screen: who fights whom, since when, and how it goes for the first side.
export const wars = state => state.talk.wars.map(W => ({ id: W.id, since: W.t, sides: W.sides, tide: tide(state, W, W.sides[0][0]) }));

setTalk({ start: startTalk, step: stepTalk, talk: talkTo, answer: answerTo, joins: () => false });
