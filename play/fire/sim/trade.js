// Trade: groups of traders, ships, trains and planes on their ways between us and the other peoples.
//
// For panels and the globe (plain data, worked out from `s` when asked):
//   groups(s)     [{ kind: 'carriers' | 'ships' | 'trains' | 'planes', name, n, out, free, text, sources, more, note }], only the kinds of this age
//   reach(s), load(s), safety(s)   { n | by | keep, text, sources: [{ by, why, show }], more: [{ text, by, show, ok, note }] }; safety also has saved: { good: n a season } and lost: { good: n }
//   deals(s, { with, n = 3 })      the best swaps now: [{ with, name, way, wayName, give, get, giveN, getN, lost, text, why, ok, no, cmd }]
//   quote(s, { with, give, get, way })   exact numbers for any swap: { giveN, getN, lost, risk, reasons: [{ by, why }], ok, no }
//   partners(s)   everybody we have met: [{ id, name, ok, no, dist, ways: [{ way, name, n, ok, no }], gives: [{ good, price, word }], wants: [{ good, price, word }], route }]
//   routes(s)     [{ id, with, name, way, wayName, give, get, giveN, getN, lost, risk, years, growth, state: 'running' | 'waiting' | 'closed', text, note, reasons, better, cmd }]
//   lines(s)      for the globe: [{ id, with, way, from, to, points: [[lat, lon], …], state }];   tradeWith(s, id) → { routes, years, value }
// s.routes: [{ id, with, way, give, get, giveN, getN, lost, risk, since, years, on 0–1, state, note, from, to, path, seas, auto }]. Commands: route { with, give, get, way }, endroute { id }, merchants { on }.
import { BUILDS, GOODS, goodsOf, inAge } from '../data/index.js';
import { CRAFTS, GROUND, GROWTH, LAND, STREAMS, VALUE, findGives } from '../data/earth.js';
import { SEASON, YEAR, act, clamp, command, everySecond, kept, news, remember, setFlows, sum, touch, plural, listed } from './core.js';
import { cap, home, rates, yearFood } from './town.js';
import { turning } from './story.js';
import { questions } from './ask.js';
import { advisers, saveFor } from './advice.js';
import { habits } from './bot.js';
import { hash } from './rng.js';
import { amountOf, byShip, dist, footPath, moreFor, myLands, onFoot, reach, sourcesOf, wish } from './world.js';
export { reach };

const low = g => GOODS[g].name.toLowerCase(), tidy = n => n >= 10 ? Math.round(n) : Math.max(.5, Math.round(n * 2) / 2), Cap = t => t[0].toUpperCase() + t.slice(1);
// The ways goods travel. `load`: against a group on foot. `risk`: what robbers take on a short way, before anyone guards it.
export const WAYS = {
    path: { name: 'On foot', by: 'carriers', load: 1, risk: .12, from: 1 }, road: { name: 'By cart', by: 'carriers', load: 1.35, risk: .1, from: 2 }, river: { name: 'By river', by: 'carriers', load: 1.7, risk: .07, from: 1 },
    sea: { name: 'By ship', by: 'ships', load: 2.7, risk: .11, from: 1 }, rail: { name: 'By rail', by: 'trains', load: 5.4, risk: .03, from: 5 }, air: { name: 'By air', by: 'planes', load: 4, risk: .01, from: 6 }
};
export const KINDS = { carriers: { name: 'Groups of traders', one: 'group', many: 'groups' }, ships: { name: 'Trading ships', one: 'ship', many: 'ships' }, trains: { name: 'Goods trains', one: 'train', many: 'trains' }, planes: { name: 'Cargo planes', one: 'plane', many: 'planes' } };
// What one group on foot carries in a season, counted in food.
const BASE = age => 11.5 * GROWTH[age - 1] * (age === 1 ? 1.15 : 1);

/* ---------- groups, load and safety, each with where it comes from ---------- */

const count = kept((s, kind) => Math.max(0, Math.floor(amountOf(s, kind)))), outNow = (s, kind) => (s.routes || []).filter(r => WAYS[r.way].by === kind).length;
export const groups = s => Object.keys(KINDS).filter(k => count(s, k) || k === 'carriers' || Object.values(BUILDS).some(b => b[k] > 0 && b.age <= s.age)).map(kind => { const n = count(s, kind), out = Math.min(n, outNow(s, kind)), K = KINDS[kind]; return { kind, name: K.name, n, out, free: n - out, text: n ? `${out} of ${plural(n, K.one, K.many)} ${out === 1 ? 'is' : 'are'} out` : `No ${K.many} yet`, sources: sourcesOf(s, kind), more: moreFor(s, kind) }; });
export const load = kept(s => { const sources = sourcesOf(s, 'load'), by = Math.max(-.6, sources.reduce((n, x) => n + x.by, 0)); return { by, text: `Every group carries ${by >= 0 ? `${Math.round(by * 100)}% more` : `${Math.round(-by * 100)}% less`} than usual.`, sources, get more() { return moreFor(s, 'load'); } }; });
// Towers and guards at home make the roads safer too: a tenth less for robbers for each of these buildings.
const GUARDS = { watch: .1, guard: .1 };
const protection = kept(s => { const out = sourcesOf(s, 'risk'), T = home(s), n = {}; for (const p of T.places) { const B = BUILDS[p.kind]; if (p.built >= 1 && GUARDS[B.line]) n[p.kind] = (n[p.kind] || 0) + 1; } for (const k in n) out.push({ by: -GUARDS[BUILDS[k].line] * n[k], why: n[k] > 1 ? `${BUILDS[k].name} (${n[k]})` : BUILDS[k].name, show: { kind: k } }); const p = Math.max(0, questions.patrols?.(s) || 0); if (p) out.push({ by: -Math.min(.3, .1 * p), why: 'Soldiers on patrol', show: { tab: 'army' } }); return out; });
const share = kept(s => clamp(1 + protection(s).reduce((n, x) => n + x.by, 0), .1, 1.8));
export function safety(s) {
    const sources = protection(s), k = share(s), saved = {}, lost = {}; let all = 0, gone = 0; for (const r of s.routes || []) { if (r.state === 'closed' || !r.on) continue; const got = r.getN * r.on, bare = Math.min(.6, r.risk / k); lost[r.get] = (lost[r.get] || 0) + r.lost * r.on; saved[r.get] = (saved[r.get] || 0) + Math.max(0, got * bare - r.lost * r.on); all += got * VALUE[r.get]; gone += r.lost * r.on * VALUE[r.get]; }
    const keep = all ? 1 - gone / all : 1 - WAYS.path.risk * k, words = o => listed(Object.entries(o).filter(([, n]) => n >= .1).map(([g, n]) => `${Math.round(n * 10) / 10} ${low(g)}`)); return { keep, saved, lost, text: all ? `Robbers take ${words(lost) || 'almost nothing'} a season.${words(saved) ? ` Your guards save ${words(saved)}.` : ''}` : `Of every 100 things sent home, robbers would take ${Math.round((1 - keep) * 100)}.`, sources, more: moreFor(s, 'risk', { sign: -1, line: GUARDS }) };
}

/* ---------- who has what, and who wants it ---------- */

const usable = (s, g) => inAge(g, s.age) && (g !== 'coin' || !!s.flags.coin || s.age > 2);
// How much a people has of everything, 0 to 2, and how much it wants it. Their own part of the rules may say (`has`, `wants`); otherwise their land does.
const nature = kept((s, id) => { const p = s.peoples.find(p => p.id === id), out = {}; for (const l of p.lands) { const L = LAND[l]; if (!L) continue; for (const f of L.finds) { const g = findGives(f, s.age)?.gives; for (const k in g) out[k] = (out[k] || 0) + .7; } const [a, b, c] = GROUND[L.land]; if (a > .9) out.food = (out.food || 0) + .4; if (s.age < 5) { if (b > .55) out.wood = (out.wood || 0) + .5; if (c > .45) out.stone = (out.stone || 0) + .5; } else if (b + c > 1) out.materials = (out.materials || 0) + .5; } const made = Object.keys(CRAFTS[s.age - 1]), n = Math.floor(hash(id.length * 31 + id.charCodeAt(id.length - 1), 7) * made.length); out[made[n]] = (out[made[n]] || 0) + .6; return out; });
const asMap = (list, top) => Array.isArray(list) ? Object.fromEntries(list.map((g, i) => [g, Math.max(.6, top - i * .2)])) : list && typeof list === 'object' ? list : null;
const stock = kept((s, id) => { const p = s.peoples.find(p => p.id === id), land = nature(s, id), told = asMap(p.has, 1.4), has = told ? { ...Object.fromEntries(Object.entries(land).filter(([, n]) => n > .55).map(([g, n]) => [g, Math.min(.9, n)])), ...told } : land, wants = asMap(p.wants, 1.4), all = goodsOf(s.age).filter(g => usable(s, g)), out = {}; for (const g of all) { const h = Math.min(1.5, has[g] || 0), w = wants ? Math.min(1.5, wants[g] || 0) : h > .5 ? 0 : .5 + hash(id.charCodeAt(id.length - 1), g.charCodeAt(0), s.age); out[g] = { sells: h > .3 || g === 'coin', ask: h > 1 ? .88 : h > .3 ? .97 : 1.1, pays: w > 1 ? 1.25 : w > .5 ? 1.12 : h > 1 ? .6 : h > .3 ? .78 : .92 }; } if (out.coin) { out.coin.ask = 1.05; out.coin.pays = 1.05; } return out; });
const askWord = x => x <= .9 ? 'cheap' : x <= 1 ? 'fair' : 'dear', payWord = x => x >= 1.2 ? 'They pay well' : x >= 1.1 ? 'They want it' : x >= .9 ? 'They would take it' : 'They have enough';
const person = (s, id) => s.peoples.find(p => p.id === id && p.alive !== false);
// Will they trade with us at all? Reasons if not.
function refuses(s, p) { if (!p) return [{ text: 'They are gone.' }]; if (!p.met) return [{ text: 'You have not met them.', show: { tab: 'world' } }]; if (questions.atwar?.(s, p.id)) return [{ text: `You are at war with the ${p.name}.`, show: { people: p.id } }]; return p.opinion < -25 ? [{ text: `The ${p.name} do not trust you enough to trade. A gift helps.`, show: { people: p.id } }] : []; }

/* ---------- ways ---------- */

const carts = s => !!s.tech.done.wheel || s.age > 2, boats = s => home(s).places.some(p => p.built >= 1 && BUILDS[p.kind].line === 'harbour');
const nearestOf = kept((s, id) => { const p = person(s, id); let best = null; for (const l of p?.lands || []) { const f = onFoot(s, l); if (f && (!best || f.n < best.n)) best = { n: f.n, from: f.from, to: l }; } return best; });
// Every way that could lead to them now: [{ way, n steps, from, to, path?, seas?, ok, no }].
export const waysTo = kept((s, id) => {
    const p = person(s, id), out = [], far = reach(s).n, L = l => LAND[l]; if (!p) return out; const near = nearestOf(s, id), tooFar = n => n > far ? [{ text: `They live ${plural(n, 'land')} away, and your traders go ${far}.`, show: reach(s).more[0]?.show || { tab: 'trade' } }] : [], put = (way, n, more) => { const no = tooFar(n); out.push({ way, name: WAYS[way].name, n, ...more, ok: !no.length, no }); };
    if (near) { const road = !!s.world.held[near.from]?.road, more = { from: near.from, to: near.to, path: footPath(near.from, near.to), road }; put(carts(s) ? 'road' : 'path', near.n, more);
        let best = null; for (const a of myLands(s)) for (const b of p.lands) for (const r of L(a).stream) if (L(b)?.stream.includes(r)) { const n = Math.max(1, Math.ceil(dist(a, b) / 2)); if (!best || n < best.n) best = { n, a, b, r }; } if (best && boats(s)) put('river', best.n, { from: best.a, to: best.b, path: footPath(best.a, best.b), river: STREAMS[best.r].name });
        if (s.age >= 5 && Number.isFinite(near.n)) put('rail', Math.ceil(near.n / 2), more); }
    if (Object.values(BUILDS).some(b => b.ships > 0 && b.age <= s.age) || count(s, 'ships')) { let best = null; for (const l of p.lands) { const v = L(l) && byShip(s, l); if (v && (!best || v.steps < best.steps)) best = { ...v, to: l }; } if (best) put('sea', best.steps, { from: best.from, to: best.to, seas: best.seas, path: [best.from, best.to] }); }
    if (s.age >= 6) { const n = near ? Math.ceil(near.n / 4) : 4; put('air', n, { from: s.world.home, to: p.home, path: [s.world.home, p.home] }); } return out;
});
const riskOf = (s, w) => { let k = share(s); if (w.road) k *= .6; return clamp((WAYS[w.way].risk + .012 * Math.max(0, w.n - 1)) * k, .005, .5); };

/* ---------- what a swap moves ---------- */

const growthOf = r => Math.min(.25, .05 * (r ? r.years : 0));
const giveOf = (s, way, g) => tidy(BASE(s.age) * WAYS[way].load * (1 + load(s).by) / VALUE[g]);
export function quote(s, { with: id, give, get, way }, old) {
    const p = person(s, id), no = refuses(s, p); if (no.length) return { ok: false, no, giveN: 0, getN: 0, lost: 0, risk: 0, reasons: [] }; const W = waysTo(s, id), onFoot = x => x === 'path' || x === 'road', w = way ? W.find(x => x.way === way) || onFoot(way) && W.find(x => onFoot(x.way)) : W.filter(x => x.ok).sort((a, b) => WAYS[b.way].load - WAYS[a.way].load)[0] || W[0]; if (!w) return { ok: false, no: [{ text: 'There is no way to them yet.', show: { tab: 'world' } }], giveN: 0, getN: 0, lost: 0, risk: 0, reasons: [] }; const S = stock(s, id), out = [...w.no]; if (!usable(s, give) || !usable(s, get)) out.push(give === 'coin' || get === 'coin' ? { text: 'Buying and selling with coin needs Markets.', show: { tech: 'markets' } } : { text: 'Nobody uses that any more.' }); if (give === get) out.push({ text: 'That would be the same thing twice.' }); if (S[get] && !S[get].sells) out.push({ text: `The ${p.name} have no ${low(get)} to give.` });
    const L = load(s), T = p.treaties || {}, reasons = []; for (const x of L.sources) reasons.push({ by: x.by, why: x.why, both: true }); if (WAYS[w.way].load !== 1) reasons.unshift({ by: WAYS[w.way].load - 1, why: WAYS[w.way].name, both: true }); let k = 1; const add = (by, why) => { if (Math.abs(by) > .004) { k += by; reasons.push({ by, why }); } }; add(growthOf(old), 'You have traded for years'); add(T.customs ? .4 : T.union ? .4 : T.trade ? .25 : 0, T.customs || T.union ? 'No customs between you' : 'Trade treaty'); add(p.opinion >= 60 ? .1 : p.opinion >= 30 ? .05 : p.opinion < -5 ? -.1 : 0, p.opinion < 0 ? 'They do not like you much' : 'They like you'); const pays = S[give]?.pays ?? 1, ask = S[get]?.ask ?? 1; add(pays / ask - 1, pays >= 1.1 ? `They want ${low(give)}` : ask <= .9 ? `They have a lot of ${low(get)}` : pays < .8 ? `They have enough ${low(give)}` : 'What it is worth to them');
    const worth = BASE(s.age) * WAYS[w.way].load * (1 + L.by), giveN = tidy(worth / VALUE[give]), getN = tidy(giveN * VALUE[give] / VALUE[get] * Math.max(.3, k)), risk = riskOf(s, w), lost = Math.round(getN * risk * 10) / 10; return { with: id, give, get, way: w.way, giveN, getN, lost, risk, reasons, pays, ask, ok: !out.length, no: out, w };
}
const swap = q => `${q.giveN} ${low(q.give)} for ${q.getN} ${low(q.get)} a season`;
// How much a swap helps the town as it is now.
const spares = (s, g, n, save) => { const T = home(s), have = T.goods[g] || 0, saving = save?.cost[g]; return !(have < n * .4 && (rates(s, T)[g]?.net || 0) < n * .7 || g === 'food' && yearFood(s, T) - n * 4 < 0 || saving && have < saving * 1.25); };
function gain(s, q, W, save) { const T = home(s), r = rates(s, T); if (!spares(s, q.give, q.giveN, save)) return -1; const short = save?.cost[q.get] && (T.goods[q.get] || 0) < save.cost[q.get] ? .8 : 0; return (q.getN - q.lost) * VALUE[q.get] * Math.min(2.4, (W[q.get] ?? .5) + short) - q.giveN * VALUE[q.give] * ((W[q.give] ?? .5) + ((r[q.give]?.net || 0) < q.giveN ? .35 : 0)); }
// A swap that already runs, or that would undo one that does.
const pointless = (s, c) => { const same = (s.routes || []).filter(r => r.with === c.with); return same.some(r => r.give === c.give && r.get === c.get && r.way === c.way) ? 'You have this route already.' : same.some(r => r.give === c.get && r.get === c.give) ? 'That would only carry the same goods back again.' : ''; };
// Every swap that would help the town, whoever is free to carry it; and the best of them, those with a free group first.
function helpful(s, only) {
    const W = wish(s), save = saveFor(s), all = [], goods = goodsOf(s.age).filter(g => usable(s, g)); for (const p of s.peoples) { if (!p.met || p.alive === false || only && p.id !== only || refuses(s, p).length) continue; const S = stock(s, p.id); for (const w of waysTo(s, p.id)) { if (!w.ok) continue; const kind = WAYS[w.way].by, extra = goods.filter(g => S[g].pays >= .7 && spares(s, g, giveOf(s, w.way, g), save)); for (const get of goods) { if (!S[get].sells) continue; for (const give of extra) { if (give === get || pointless(s, { with: p.id, give, get, way: w.way })) continue; const q = quote(s, { with: p.id, give, get, way: w.way }), v = gain(s, q, W, save); if (v <= 0 && (s.first.route || !q.ok)) continue; /* the first trade of all is worth it for the friends it makes */ all.push({ q, p, v, kind }); } } } } return all;
}
const market = kept(s => helpful(s));
export const deals = (s, { with: only, n = 3, spare = {} } = {}) => best(s, helpful(s, only), n, spare);
function best(s, list, n, spare = {}) {
    const G = Object.fromEntries(Object.keys(KINDS).map(k => [k, count(s, k) - outNow(s, k) + (spare[k] || 0)])), all = list.map(x => { const idle = G[x.kind] > 0; return { ...x, idle, v: x.v * (idle ? 1 : .35) }; });
    all.sort((a, b) => b.v - a.v); const out = [], used = new Set(); for (const x of all) { const key = `${x.q.get}|${x.p.id}`; if (used.has(key) || used.has(x.q.get) && out.length < n && all.some(y => !used.has(y.q.get) && y.v > x.v * .5)) continue; used.add(key); used.add(x.q.get); const { q, p } = x, K = KINDS[x.kind]; out.push({ with: p.id, name: p.name, way: q.way, wayName: WAYS[q.way].name, give: q.give, get: q.get, giveN: q.giveN, getN: q.getN, lost: q.lost, score: x.v, text: `${Cap(swap(q))}`, why: q.pays >= 1.2 ? `They pay well for ${low(q.give)}.` : q.ask <= .9 ? `They have a lot of ${low(q.get)}.` : `They could use some ${low(q.give)}.`, reasons: q.reasons, ok: x.idle, no: x.idle ? [] : [{ text: count(s, x.kind) ? `All your ${K.many} are out.` : `You have no ${K.many} yet.`, show: moreFor(s, x.kind)[0]?.show || { tab: 'trade' } }], cmd: { do: 'route', with: p.id, give: q.give, get: q.get, way: q.way } }); if (out.length >= n) break; } return out;
}
export const partners = s => s.peoples.filter(p => p.met && p.alive !== false).map(p => { const no = refuses(s, p), S = stock(s, p.id), ways = waysTo(s, p.id), goods = goodsOf(s.age).filter(g => usable(s, g)), near = ways.slice().sort((a, b) => a.n - b.n)[0]; if (!no.length && !ways.some(w => w.ok)) no.push(...(near?.no || [{ text: 'There is no way to them yet.', show: { tab: 'world' } }])); return { id: p.id, name: p.name, ok: !no.length, no, dist: near?.n ?? null, ways: ways.map(w => ({ way: w.way, name: w.name, n: w.n, ok: w.ok, no: w.no, by: WAYS[w.way].by, load: WAYS[w.way].load })), gives: goods.filter(g => S[g].sells).sort((a, b) => S[a].ask - S[b].ask).map(g => ({ good: g, price: S[g].ask, word: askWord(S[g].ask) })), wants: goods.slice().sort((a, b) => S[b].pays - S[a].pays).map(g => ({ good: g, price: S[g].pays, word: payWord(S[g].pays) })), route: (s.routes || []).filter(r => r.with === p.id).map(r => r.id) }; });

/* ---------- routes ---------- */

command('route', {
    can: (s, c) => { const p = person(s, c.with); if (!s.flags.trade) return [{ text: 'Your people do not trade with strangers yet.', show: { tech: 'gifts' } }]; const no = refuses(s, p); if (no.length) return no; if (!GOODS[c.give] || !GOODS[c.get]) return [{ text: 'Choose what to give, and what to get.' }]; const q = quote(s, c); if (!q.ok) return q.no; const kind = WAYS[q.way].by, K = KINDS[kind], n = count(s, kind), more = moreFor(s, kind)[0]; if (outNow(s, kind) >= n) return [{ text: n ? `${n === 1 ? `Your only ${K.one} is` : `All ${n} ${K.many} are`} out already. End a route, or get another ${K.one}.` : kind === 'carriers' ? 'You have no traders yet. Trading stones give you the first group.' : `You have no ${K.many} yet.`, show: more?.show || { tab: 'trade' } }]; const text = pointless(s, { ...c, way: q.way }); return text ? [{ text }] : []; },
    act: (s, c) => { const q = quote(s, c); s.routes ||= []; const r = { id: s.nextRoute = (s.nextRoute || 0) + 1, with: c.with, way: q.way, give: c.give, get: c.get, giveN: q.giveN, getN: q.getN, lost: q.lost, risk: q.risk, since: s.t, years: 0, on: 1, state: 'running', note: '', from: q.w.from, to: q.w.to, path: q.w.path || [q.w.from, q.w.to], seas: q.w.seas || null, ...(c.auto ? { auto: true } : {}) }; s.routes.push(r); s.first.route ??= s.t; news(s, { type: 'route', id: r.id, text: `Trade with the ${person(s, c.with).name}: ${swap(q)}.` }); if (s.routes.length === 1 && !s.flags.traded) { s.flags.traded = true; remember(s, `The first traders went to the ${person(s, c.with).name}, and came back.`, 'trade'); } touch(s); run(s); return r.id; }
});
command('endroute', { can: (s, c) => (s.routes || []).some(r => r.id === c.id) ? [] : [{ text: 'This route has ended already.' }], act: (s, c) => { end(s, c.id); } });
command('merchants', { can: s => s.age < 4 ? [{ text: 'Merchants of their own belong to a later age.' }] : [], act: (s, c) => { s.world.merchants = !!c.on; } });
// The news of it is heard, not read: whoever ended it says why.
function end(s, id) { const r = s.routes.find(r => r.id === id); if (!r) return; s.routes = s.routes.filter(x => x !== r); news(s, { type: 'routeend', id }); touch(s); run(s); }
// Works out every route anew: what it moves, whether anything stands in its way, and what that means for the stores.
function run(s) {
    const T = home(s), list = s.routes ||= [], left = Object.fromEntries(Object.keys(KINDS).map(k => [k, count(s, k)])); let changed = false; const saving = list.length ? saveFor(s) : null, set = (r, k, v) => { if (r[k] !== v) { r[k] = v; changed = true; } };
    for (const r of list.slice()) { const p = person(s, r.with); if (!p) { list.splice(list.indexOf(r), 1); news(s, { type: 'routeend', id: r.id, text: 'The people you traded with are gone. The traders have come home.' }); changed = true; continue; } if (!inAge(r.give, s.age) || !inAge(r.get, s.age)) { list.splice(list.indexOf(r), 1); changed = true; continue; }
        const years = Math.floor((s.t - r.since) / YEAR); if (years > r.years) { s.tally.tradeyears = (s.tally.tradeyears || 0) + years - r.years; r.years = years; changed = true; } const q = quote(s, r, r); if (q.ok) set(r, 'way', q.way); /* carts take over the old footpaths */ const kind = WAYS[r.way].by; if (!q.ok) { set(r, 'state', 'closed'); set(r, 'on', 0); set(r, 'note', q.no[0].text); continue; } if (left[kind] <= 0) { set(r, 'state', 'waiting'); set(r, 'on', 0); set(r, 'note', `No ${KINDS[kind].one} is free for this.`); continue; } left[kind]--;
        set(r, 'giveN', q.giveN); set(r, 'getN', q.getN); set(r, 'lost', q.lost); set(r, 'risk', q.risk); if (r.to !== q.w.to || r.from !== q.w.from) Object.assign(r, { from: q.w.from, to: q.w.to, path: q.w.path, seas: q.w.seas || null });
        // What the town needs itself stays at home: a little of everything, and what is being saved for. With less than that they rest; a little later they go on.
        const have = T.goods[r.give] || 0, own = Math.max(Math.min(cap(s, T, r.give) * .08, r.giveN * 2), (saving?.cost[r.give] || 0) * 1.05), rest = have < (r.on ? own : own + r.giveN * .5); set(r, 'on', rest ? 0 : 1); set(r, 'state', rest ? 'waiting' : 'running'); set(r, 'note', rest ? `You need your ${low(r.give)} yourself just now. They go on when there is more.` : ''); }
    if (changed || s.t % SEASON === 0) { const out = [], now = Object.create(null), talk = sum(s, 'talk@river'); for (const r of list) { if (!r.on) continue; const p = person(s, r.with), why = `Trade with the ${p.name}`, o = now[r.with] ||= { goods: {}, why, show: { tab: 'trade' } }; o.goods[r.give] = Math.round(((o.goods[r.give] || 0) - r.giveN * r.on) * 10) / 10; o.goods[r.get] = Math.round(((o.goods[r.get] || 0) + r.getN * r.on) * 10) / 10; if (talk) o.ideas = Math.round(((o.ideas || 0) + talk * r.on) * 100) / 100; } for (const k in now) out.push(now[k]); const lost = {}; for (const r of list) if (r.on && r.lost) lost[r.get] = Math.round(((lost[r.get] || 0) - r.lost * r.on) * 10) / 10; if (Object.keys(lost).length) out.push({ goods: lost, why: 'Taken by robbers on the way', show: { tab: 'trade' } }); const old = s.flows.filter(f => f.src === 'trade').map(({ src, ...f }) => f); if (JSON.stringify(old) !== JSON.stringify(out)) setFlows(s, 'trade', out); }
}
everySecond(14, s => { if (!s.towns.length || !s.world) return; s.routes ||= []; if (s.t % 5 === 1 && s.routes.length) run(s); if (s.world.merchants && s.t % 15 === 7) deal(s, 3, true); });
// Fills free groups with the best deals, and changes a route that has become poor. Merchants do this from the fourth age on, and the newcomer by hand.
function deal(s, most, auto) { let did = false; for (let i = 0; i < most; i++) { const free = Object.keys(KINDS).some(k => count(s, k) > outNow(s, k)); if (!free) break; const d = deals(s, { n: 4 }).find(d => d.ok); if (!d || !act(s, { ...d.cmd, auto }).ok) break; did = true; } if (!did && s.t % 60 < 15) { const r = routes(s).find(r => r.better && (!auto || r.auto)); if (r && act(s, { do: 'endroute', id: r.id }).ok) did = act(s, { ...r.better.cmd, auto }).ok; } return did; }

const scoreOf = (s, r, W, save) => r.state === 'closed' ? 0 : (r.getN - r.lost) * VALUE[r.get] * Math.min(2.4, (W[r.get] ?? .5) + (save?.cost[r.get] > (home(s).goods[r.get] || 0) ? .8 : 0)) * r.on - r.giveN * VALUE[r.give] * (W[r.give] ?? .5) * r.on;
// The best swaps for one more group of a kind, and for the groups that are free: worked out again when something has changed.
const swaps = kept((s, kind) => best(s, market(s), 6, { [kind]: 1 }).filter(d => WAYS[d.way].by === kind));
export const offers = kept((s, n = 4) => best(s, market(s), n));
export function routes(s) {
    const list = s.routes || [], W = wish(s), save = saveFor(s); return list.map(r => { const p = person(s, r.with), q = quote(s, r, r), kind = WAYS[r.way].by, now = scoreOf(s, r, W, save); let b; const look = () => { if (s.t - r.since <= SEASON * 6) return null; const d = swaps(s, kind).find(d => !list.some(x => x.with === d.with && (x.give === d.give && x.get === d.get || x.give === d.get && x.get === d.give)) && !list.some(x => x !== r && x.get === d.give)); return d && d.score > Math.max(now * 2.2, now + 9 * GROWTH[s.age - 1]) ? d : null; }; return { id: r.id, with: r.with, name: p?.name || '', way: r.way, wayName: WAYS[r.way].name, give: r.give, get: r.get, giveN: r.giveN, getN: r.getN, lost: r.lost, risk: r.risk, years: r.years, since: r.since, growth: growthOf(r), on: r.on, state: r.state, text: r.state === 'closed' ? 'Closed.' : `${r.giveN} ${low(r.give)} go out, ${Math.round((r.getN - r.lost) * 10) / 10} ${low(r.get)} come home each season.`, note: r.note, reasons: q.reasons, get better() { return b === undefined ? b = look() : b; }, auto: !!r.auto, cmd: { do: 'endroute', id: r.id } }; });
}
export const tradeWith = (s, id) => { const list = (s.routes || []).filter(r => r.with === id && r.state !== 'closed'); return { routes: list.length, years: list.reduce((n, r) => Math.max(n, (s.t - r.since) / YEAR), 0), value: list.reduce((n, r) => n + r.getN * VALUE[r.get] * r.on, 0) }; };

// An old route in an older good: turn it into the good that took its place, or let it go. Merchants look after trade from the fourth age on.
turning.push(s => { for (const r of s.routes || []) for (const k of ['give', 'get']) if (!inAge(r[k], s.age)) { const to = GOODS[r[k]].into?.[0]; if (to && inAge(to, s.age)) r[k] = to; } if (s.routes) s.routes = s.routes.filter(r => r.give !== r.get && inAge(r.give, s.age) && inAge(r.get, s.age)); if (s.age === 4) s.world.merchants = true; });

/* ---------- questions, advice, and what the newcomer does ---------- */

const holds = questions.lands;
Object.assign(questions, {
    routes: (s, way) => (s.routes || []).filter(r => r.state !== 'closed' && (!way || r.way === way || way === 'road' && r.way === 'path')).length, partners: s => new Set((s.routes || []).filter(r => r.state !== 'closed').map(r => r.with)).size, kept: s => Math.round(safety(s).keep * 100),
    // A find counts when we hold it, or when we trade with somebody who does.
    gets: (s, find) => holds(s, find) + (s.routes || []).filter(r => r.state !== 'closed' && person(s, r.with)?.lands.some(l => LAND[l]?.finds.includes(find))).length
});
advisers.push((s, T, add) => {
    if (!s.world || !s.flags.trade) return; const list = routes(s), free = groups(s).filter(g => g.free > 0);
    if (free.length && !s.world.merchants) { const d = offers(s).find(d => d.ok); if (d) add(1, 'deal', `${free[0].kind === 'carriers' ? 'A group of traders' : `A ${KINDS[WAYS[d.way].by].one}`} is free. The ${d.name} would swap.`, { why: `${d.text}. ${d.why}`, do: { label: `Trade: ${d.giveN} ${low(d.give)} for ${d.getN} ${low(d.get)}`, show: { tab: 'trade' }, act: d.cmd, ok: true } }); }
    for (const r of list) { if (r.state === 'closed') add(2, `closed.${r.id}`, `The way to the ${r.name} is closed.`, { why: r.note, do: { label: 'Look at your routes', show: { tab: 'trade' } } }); else if (r.on < .5) add(2, `wait.${r.give}`, `Your traders to the ${r.name} rest.`, { why: /free for this/.test(r.note) ? `${r.note} They go on as soon as there is one.` : r.note || 'They go on by themselves.', do: /free for this/.test(r.note) ? { label: 'Look at your routes', show: { tab: 'trade' } } : r.better ? { label: `Swap ${low(r.better.give)} for ${low(r.better.get)} instead`, show: { tab: 'trade' } } : { label: `Show ${low(r.give)}`, show: { good: r.give } } }); else if (r.better && !s.world.merchants) add(2, `better.${r.id}`, `There is a better trade than ${low(r.give)} for ${low(r.get)}.`, { why: `With the ${r.better.name}: ${r.better.text.toLowerCase()}.`, do: { label: 'Look at your routes', show: { tab: 'trade' } } }); }
    const S = safety(s); if (list.length && S.keep < .86 && s.age > 1) { const m = S.more.find(x => x.ok) || S.more[0]; if (m) add(2, 'robbers', S.text, { why: `${m.text} would cut that by ${Math.round(-m.by * 100)}%.`, do: { label: m.text, show: m.show, ok: m.ok } }); }
});
// The newcomer looks for "Look at your routes" now and then, and takes the best deal when a group is free.
habits.push(s => s.flags.trade && !s.world.merchants && s.t % 12 === 0 ? deal(s, 2) : false);
