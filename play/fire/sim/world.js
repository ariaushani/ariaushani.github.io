// The world outside the town: exploring it, settling it, and what the lands send home.
//
// For panels and the globe (all plain data, worked out from `s` when asked; `show`, `why` and `cmd` as everywhere, `cmd` goes straight into act(s, cmd)):
//   landInfo(s, id)      everything about one land, with { ok, why, cost, time, gives, cmd } for scout, settle, improve, road, release (null where it makes no sense)
//   view(s, id)          'home' | 'held' | 'going' | 'theirs' | 'seen' | 'edge' (heard of) | 'dark';  ownerOf(s, id) → 'us' | people id | null
//   sends(s, id, { focus, level, road })  what it sends, or would send: { goods, ideas, keys, parts: [{ text, by, good }], why: [{ by, why }], text }
//   focuses(s, id)       [{ id, name, says, sends, now, best, ok, why, cmd }];   lands(s) → our lands besides home;   loyalty(s, id) → { value, to, why, fix } from the third age on
//   scouts(s)            { all, n, free, sources, more, speed };   targets(s, scoutId?) → lands to explore, best first: [{ land, name, time, hint, cmd }]
//   room(s)              { have, most, sources, more };   settleable(s, n) → the best free lands: [{ land, name, sends, why, cost, time, ok, no, cmd }]
//   reach(s)             how far traders, scouts and settlers go: { n, text, sources, more }
//   sourcesOf(s, key) → [{ by, why, show }] what gives it now;   moreFor(s, key) → [{ text, by, show, ok, note }] what would add more, best first
// For other rules: LANDS and LAND are in data/earth.js; dist(a, b) steps on foot (narrow waters count as a step), within(a, n), voyage(s, a, b) steps by ship, homeLand(s), myLands(s), freeLand(s, id),
//   giveLand(s, id, to, why) when a land changes hands (to: 'us', a people id or null), beginning.push(fn(s)) at the start of a game, arriving.push(fn(s, landId, scout)) when a scout gets somewhere.
import { BUILDS, EVENTS, GOODS, LAWS, OPENS, TECHS, goodsOf, inAge } from '../data/index.js';
import { CRAFTS, FINDS, FOCUS, GROUND, GROWTH, LAND, LANDS, LEVELS, SEA, SHARE, STARTS, STREAMS, VALUE, WARMTH, findGives, nextUse } from '../data/earth.js';
import { SEASON, YEAR, can, clamp, command, everySecond, kept, lasting, list, news, remember, setFlows, source, span, sum, touch, act } from './core.js';
import { build, cap, home, homes, join, lack, leadsTo, leastPeople, leave, newest, open, working, worth } from './town.js';
import { KEYNAMES, acts, goals, happen, turning } from './story.js';
import { questions } from './ask.js';
import { advisers, clashes, guides } from './advice.js';
import { habits } from './bot.js';
import { room as lawRoom } from './laws.js';
import { hash } from './rng.js';

export { LAND, LANDS };
export const beginning = [], arriving = [];
const low = g => GOODS[g].name.toLowerCase(), r1 = n => n >= 10 ? Math.round(n) : Math.round(n * 2) / 2, plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const listed = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;
Object.assign(KEYNAMES, { load: 'what traders carry', reach: 'lands of reach', risk: 'robbers on the way', 'limit@provinces': 'lands you can hold', loyalty: 'loyalty of your lands', works: 'what your lands send', scouts: 'scouts', scoutspeed: 'speed of scouts', ships: 'trading ships', trains: 'trains', planes: 'planes' });

/* ---------- where everything lies ---------- */

const NUM = new Map(LANDS.map((l, i) => [l.id, i])), steps = new Map();
const feet = l => [...l.near, ...l.straits];
// Steps on foot from one land to every other; a narrow water counts as one step.
function footFrom(a) { let m = steps.get(a); if (!m) { m = new Map([[a, 0]]); const go = [a]; for (let i = 0; i < go.length; i++) for (const b of feet(LAND[go[i]])) if (!m.has(b)) { m.set(b, m.get(go[i]) + 1); go.push(b); } steps.set(a, m); } return m; }
export const dist = (a, b) => footFrom(a).get(b) ?? Infinity;
export const within = (a, n) => [...footFrom(a)].filter(([id, d]) => d && d <= n).map(([id]) => id);
export function footPath(a, b) { const m = footFrom(b), out = [a]; if (!m.has(a)) return null; let at = a; while (at !== b) { at = feet(LAND[at]).filter(n => m.get(n) === m.get(at) - 1)[0]; out.push(at); } return out; }
// Seas one sails from: those on the coast, and the one the great river runs into (a step more).
export const ports = id => { const l = LAND[id], out = l.sea.map(s => [s, 0]); for (const r of l.stream) if (!out.some(([s]) => s === STREAMS[r].sea)) out.push([STREAMS[r].sea, 1]); return out; };
const seaSteps = new Map(); function seaFrom(a, ocean) { const key = `${a}|${ocean ? 1 : 0}`; let m = seaSteps.get(key); if (!m) { m = new Map([[a, [0, null]]]); const go = [a]; for (let i = 0; i < go.length; i++) for (const b of SEA[go[i]].near) if (!m.has(b) && (ocean || !SEA[b].open)) { m.set(b, [m.get(go[i])[0] + 1, go[i]]); go.push(b); } seaSteps.set(key, m); } return m; }
// The way by ship: { steps, seas } or null. The same sea is one step, every further sea one more, a river at either end one more.
export function voyage(s, a, b) { let best = null; const ocean = !!s.flags.ocean, to = ports(b); for (const [p, up] of ports(a)) { if (SEA[p].open && !ocean) continue; const m = seaFrom(p, ocean); for (const [q, up2] of to) { const h = m.get(q); if (!h) continue; const n = 1 + h[0] + up + up2; if (!best || n < best.steps) { const seas = [q]; let at = q; while (m.get(at)[1]) seas.unshift(at = m.get(at)[1]); best = { steps: n, seas }; } } } return best; }

export const homeLand = s => s.world.home, myLands = s => [s.world.home, ...Object.keys(s.world.held)], ownerOf = (s, id) => s.world.owner[id] || null, freeLand = (s, id) => !s.world.owner[id] && !s.world.going.some(g => g.to === id);
// From which of our lands a land is nearest on foot, and how far.
const footprint = kept(s => { const m = new Map(), go = []; for (const id of myLands(s)) { m.set(id, { n: 0, from: id }); go.push(id); } for (let i = 0; i < go.length; i++) { const at = m.get(go[i]); for (const b of feet(LAND[go[i]])) if (!m.has(b)) { m.set(b, { n: at.n + 1, from: at.from }); go.push(b); } } return m; });
export const onFoot = (s, id) => footprint(s).get(id) || null;
export const byShip = kept((s, id) => { let best = null; for (const a of myLands(s)) { const v = voyage(s, a, id); if (v && (!best || v.steps < best.steps)) best = { ...v, from: a }; } return best; });

/* ---------- where a number comes from, and what would add to it ---------- */

const counted = kept(s => { const m = new Map(); for (const p of home(s).places) if (working(p) && !p.hidden && !p.closed) m.set(p.kind, (m.get(p.kind) || 0) + 1); return m; });
const NAMED = new Map(Object.values(TECHS).map(t => [t.name, t]));
export function sourcesOf(s, key) {
    const out = []; for (const [kind, n] of counted(s)) { const by = BUILDS[kind][key]; if (by) out.push({ by: by * n, why: n > 1 ? `${BUILDS[kind].name} (${n})` : BUILDS[kind].name, show: { kind } }); }
    for (const e of list(s, key)) { const t = NAMED.get(e.why); out.push({ by: e.by, why: e.why, show: e.show || (t ? { tech: t.id } : undefined) }); } return out;
}
export const amountOf = (s, key) => sourcesOf(s, key).reduce((n, x) => n + x.by, 0);
// Everything that would add to `key`, as things to do. sign -1 is for what should become smaller (robbers).
export function moreFor(s, key, { n = 6, sign = 1, line } = {}) {
    const out = [], T = home(s), lineOf = l => T.places.filter(p => !build(p).wild && build(p).line === l), worthIt = b => (b[key] || 0) * sign + (line?.[b.line] || 0);
    for (const B of Object.values(BUILDS)) {
        const by = worthIt(B); if (by <= 0 || B.wild || B.age > s.age || B.body || s.shut[B.id]) continue; const from = B.from && T.places.find(p => leadsTo(p.kind, B.id) && !p.next), old = from ? worthIt(build(from)) : 0, full = B.unique ? T.places.some(p => p.kind === B.id) : B.limit && lineOf(B.line).length >= B.limit + Math.round(sum(s, `limit@${B.line}`));
        if (T.places.some(p => (p.next?.kind || (p.built < 1 ? p.kind : '')) === B.id)) { out.push({ text: `Being built: ${B.name}`, by: by - old, show: { kind: B.id }, ok: false, note: 'Soon.' }); continue; }
        if (from && by > old) { if (open(s, B.id)) { const r = can(s, { do: 'upgrade', place: from.id, to: B.id }); out.push({ text: `Turn ${build(from).name.toLowerCase()} into: ${B.name.toLowerCase()}`, by: by - old, show: { upgrade: B.id, place: from.id }, ok: r.ok, note: r.why[0]?.text }); } else learnFirst(s, B, by - old, out); continue; }
        if (full || !from && B.from && T.places.some(p => build(p).line === B.line && build(p).age >= B.age)) continue; if (open(s, B.id) && newest(s, B.id) !== B.id) continue; if (open(s, B.id)) { const r = can(s, { do: 'build', kind: B.id }); out.push({ text: `Build: ${B.name}`, by, show: { build: B.id }, ok: r.ok, note: r.why[0]?.text }); } else learnFirst(s, B, by, out);
    }
    for (const t of Object.values(TECHS)) { if (t.age > s.age || s.tech.done[t.id] || t.not && s.tech.done[t.not]) continue; const by = (t.does || []).reduce((a, [k, v]) => a + (k === key ? v : 0), 0) * sign; if (by > 0) out.push({ text: `Learn: ${t.name}`, by, show: { tech: t.id }, ok: t.needs.every(i => s.tech.done[i]), note: s.tech.now === t.id ? 'Your people are thinking about it.' : undefined }); }
    if (s.flags.laws) for (const id in LAWS) { const L = LAWS[id], by = L.does.reduce((a, [k, v]) => a + (k === key ? v : 0), 0) * sign; if (by > 0 && L.age <= s.age && s.laws[L.topic] !== id) out.push({ text: `Law: ${L.name}`, by, show: { tab: 'laws' }, ok: !!s.laws[L.topic] || Object.keys(s.laws).length < lawRoom(s) }); }
    const seen = new Set(); return out.filter(x => !seen.has(x.text) && seen.add(x.text)).sort((a, b) => b.ok - a.ok || b.by - a.by).slice(0, n).map(x => ({ ...x, by: x.by * sign }));
}
const learnFirst = (s, B, by, out) => { const id = (OPENS[B.id] || []).find(i => TECHS[i].age <= s.age && !s.tech.done[i] && !(TECHS[i].not && s.tech.done[TECHS[i].not])); if (id) out.push({ text: `Learn ${TECHS[id].name}, then build: ${B.name.toLowerCase()}`, by, show: { tech: id }, ok: false }); };

const REACH = [2, 2, 3, 4, 6, 9, 14, 20];
source(s => s.world ? [{ key: 'reach', by: REACH[s.age - 1], why: ['What your people know of the paths', 'What your people know of the paths', 'Old roads', 'Good maps', 'Rails and telegraph', 'Engines and radio', 'Satellites', 'Satellites'][s.age - 1] }, ...(s.age > 2 ? [{ key: 'limit@provinces', by: s.age - 2, why: 'Long practice in ruling' }] : [])] : []);
export const reach = kept(s => { const sources = sourcesOf(s, 'reach'), n = Math.floor(sources.reduce((a, x) => a + x.by, 0)); return { n, text: `Traders and settlers go ${plural(n, 'land')} far, scouts one more.`, sources, more: moreFor(s, 'reach') }; });

/* ---------- the start ---------- */

// Every land can be a home as long as it has water; the ones offered are in STARTS.
export function startWorld(s, { land = 0, site } = {}) {
    const id = typeof land === 'number' ? STARTS[land % STARTS.length] : LAND[land] && (LAND[land].river || LAND[land].coast) && within(land, 2).length > 3 ? land : STARTS[0], L = LAND[id];
    s.world = { home: id, seen: { [id]: 0 }, scouts: [], held: {}, going: [], owner: { [id]: 'us' }, auto: false, govern: false, names: 0 };
    if (beginning.length) for (const f of beginning) f(s); else standIn(s); return { land: L.land, climate: L.climate, river: L.river || !L.coast, coast: L.coast, ...(site || {}) };
}

/* ---------- what a land sends home ---------- */

const loyal = h => !h || h.loyalty >= 50 ? 1 : .4 + h.loyalty / 50 * .6;
const SIZE = [.85, 1, 1.15];
// What the finds of a land help with, wherever it is ours (not asked through sum(), because this is one of its sources).
const landKeys = s => { const out = []; for (const id of myLands(s)) { const h = s.world.held[id], name = h ? h.name : 'Your own land'; if (h && h.rest > s.t) continue; for (const f of LAND[id].finds) for (const [key, by] of findGives(f, s.age)?.boost || []) out.push({ key, by: h?.focus === 'finds' ? by * 1.5 : by, why: `${FINDS[f].name} (${name})`, show: { land: id } }); if (h?.focus === 'guard') out.push({ key: 'guard', by: Math.round(3 + 3 * h.level) * (h.loyalty < 30 ? .5 : 1), why: `The watch in ${name}`, show: { land: id } }, { key: 'risk', by: -.04 - .03 * h.level, why: `The watch in ${name}`, show: { land: id } }); } return out; };
source(s => s.world ? landKeys(s) : []);
export function sends(s, id, { focus, level, road } = {}) {
    const L = LAND[id], h = s.world.held[id], isHome = id === s.world.home; focus = focus === undefined ? h?.focus || bestFocus(s, id) : focus; level = level || h?.level || 1; road = road ?? !!h?.road; const k = SHARE * GROWTH[s.age - 1] * LEVELS[level - 1], goods = {}, parts = [], keys = [], why = []; let ideas = 0;
    const far = isHome ? 0 : (onFoot(s, id)?.n ?? 9) && Math.max(0, Math.min(dist(id, s.world.home), 9) - 1), more = sum(s, 'works'), m = Math.max(.2, (1 + more) * (road ? 1.2 : 1) * Math.max(.7, 1 - far * .04) * (h ? loyal(h) : 1)) * (h?.rest > s.t ? 0 : 1);
    if (more) why.push(...list(s, 'works')); if (road) why.push({ by: .2, why: 'A good road' }); if (far > 0) why.push({ by: -Math.min(.3, far * .04), why: 'Far from home' }); if (h && loyal(h) < .995) why.push({ by: loyal(h) - 1, why: 'They are not happy with you' }); if (h?.rest > s.t) why.push({ by: -1, why: `A year of rest, ${span(h.rest - s.t)} more` });
    const give = (g, share, text) => { if (!inAge(g, s.age)) return; const n = share * k * m / VALUE[g]; if (n < .05) return; goods[g] = (goods[g] || 0) + n; parts.push({ text, by: n, good: g }); };
    for (const f of L.finds) { const G = findGives(f, s.age); if (!G) continue; for (const g in G.gives) give(g, G.gives[g] * VALUE[g] / (SHARE * GROWTH[s.age - 1]) * (isHome ? .5 : 1) * (focus === 'finds' ? 2 : 1), FINDS[f].name); for (const [key, by] of G.boost) keys.push({ key, by: focus === 'finds' && !isHome ? by * 1.5 : by, why: FINDS[f].name }); }
    if (!isHome) { const [food, wood, stone] = GROUND[L.land], big = SIZE[L.size - 1]; if (focus === 'food') give('food', food * WARMTH[L.climate] * big, FOCUS.food.name); if (focus === 'build') { if (s.age < 5) { give('wood', wood * .75 * big, FOCUS.build.name); give('stone', stone * .75 * big, FOCUS.build.name); } else give('materials', (wood + stone) * .75 * big, FOCUS.build.name); } if (focus === 'craft') for (const g in CRAFTS[s.age - 1]) give(g, CRAFTS[s.age - 1][g], FOCUS.craft.name); if (focus === 'coin') give('coin', .85 * big, FOCUS.coin.name); if (focus === 'learn') { ideas = .9 * GROWTH[s.age - 1] * LEVELS[level - 1] * m; parts.push({ text: FOCUS.learn.name, by: ideas }); } if (focus === 'guard') { keys.push({ key: 'guard', by: 3 + 3 * level, why: FOCUS.guard.name }, { key: 'risk', by: -.04 - .03 * level, why: FOCUS.guard.name }); } }
    const words = [...Object.entries(goods).sort((a, b) => b[1] * VALUE[b[0]] - a[1] * VALUE[a[0]]).map(([g, n]) => `${r1(n) || .5} ${low(g)}`), ...(ideas ? [`${r1(ideas)} ideas`] : [])], extra = Object.entries(keys.filter(x => x.key !== 'risk').reduce((o, x) => (o[x.key] = (o[x.key] || 0) + x.by, o), {})).map(([key, by]) => keyWords({ key, by })); return { goods, ideas, keys, parts, why, words, text: `${words.length ? `Sends about ${listed(words)} a season.` : 'Sends nothing for now.'}${extra.length ? ` Also ${listed(extra)}.` : ''}` };
}
const keyWords = ({ key, by }) => ['spirits', 'guard'].includes(key) ? `+${Math.round(by)} ${key === 'guard' ? 'safety' : 'spirits'}` : `+${Math.round(by * 100)}% ${{ 'store.food': 'room for food', 'make.bronze': 'bronze', load: 'on every trade', ideas: 'ideas' }[key] || KEYNAMES[key] || key}`;
const offered = (s, id, f) => s.age >= FOCUS[f].from && (f !== 'finds' || LAND[id].finds.some(x => findGives(x, s.age))) && (f !== 'coin' || inAge('coin', s.age));
// How much a list of goods is worth to the town just now: more for what it is short of.
export function use(s, goods, ideas = 0) { const w = wish(s); let v = ideas * 4; for (const g in goods) v += goods[g] * VALUE[g] * (w[g] ?? .5); return v; }
export const wish = kept(s => { const T = home(s); if (!T) return {}; const w = worth(s, T), out = {}; for (const g in w) out[g] = clamp(w[g], .05, 2.2); return out; });
const bestFocus = kept((s, id) => { if (!s.towns.length) return 'food'; let best = 'food', top = -1; for (const f of ['food', 'build', 'craft', 'finds', 'coin', 'learn']) { if (!offered(s, id, f)) continue; const x = sends(s, id, { focus: f }), v = use(s, x.goods, x.ideas); if (v > top) { top = v; best = f; } } return best; });
export const focuses = (s, id) => { const h = s.world.held[id], best = bestFocus(s, id); return Object.keys(FOCUS).filter(f => offered(s, id, f)).map(f => ({ id: f, ...FOCUS[f], sends: sends(s, id, { focus: f }), now: h?.focus === f, best: f === best, ok: !!h, cmd: { do: 'focus', land: id, focus: f } })); };

/* ---------- settling and looking after lands ---------- */

export const room = kept(s => { const sources = sourcesOf(s, 'limit@provinces'); return { have: Object.keys(s.world.held).length + s.world.going.length, most: Math.max(0, Math.floor(sources.reduce((n, x) => n + x.by, 0))), sources, more: moreFor(s, 'limit@provinces') }; });
export const most = s => 1 + room(s).most;     // how many lands may be ours, home among them
const nice = n => n < 20 ? Math.max(1, Math.round(n)) : Math.round(n / 5) * 5, basics = (s, wood, stone) => s.age < 5 ? { wood: nice(wood), stone: nice(stone) } : { materials: nice((wood * 1.2 + stone * 1.5) / 1.7) }, G = s => GROWTH[s.age - 1];
// How one gets there: on foot, or by ship if that is shorter or the only way. { n, way } or null.
export const wayTo = (s, id, least = 1) => { const a = onFoot(s, id), b = amountOf(s, 'ships') >= 1 || s.age > 3 ? byShip(s, id) : null; if (a && (!b || a.n <= b.steps + least)) return { n: a.n, way: 'path', from: a.from }; return b ? { n: b.steps, way: 'sea', from: b.from, seas: b.seas } : a ? { n: a.n, way: 'path', from: a.from } : null; };
export const settleCost = (s, id) => { const k = G(s) * (1 + .15 * (room(s).have)) * (1 + .08 * Math.max(0, (wayTo(s, id)?.n || 1) - 1)); return { people: s.age < 4 ? 3 : s.age < 7 ? 4 : 5, food: nice(45 * k), coin: nice(32 * k) }; };
export const settleTime = (s, id) => Math.round((22 + 13 * (wayTo(s, id)?.n || 1)) / (1 + .2 * (s.age - 2)) * s.pace);
export const improveCost = (s, id) => { const k = G(s) * [1, 2, 3.6, 6, 8][(s.world.held[id]?.level || 1) - 1]; return { ...basics(s, 44 * k, 32 * k), coin: nice(26 * k) }; };
export const improveTime = (s, level) => Math.round(80 * level * s.pace);
export const roadCost = (s, id) => { const n = Math.min(6, onFoot(s, id) ? dist(id, s.world.home) : 2), k = G(s) * (.7 + .3 * n); return { ...basics(s, 12 * k, 26 * k), coin: nice(8 * k) }; };
const pays = (s, cost) => { const T = home(s); return Object.entries(cost).filter(([g, n]) => g !== 'people' && (T.goods[g] || 0) < n - 1e-6).map(([g, n]) => lack(s, T, g, n)); }, take = (s, cost) => { for (const g in cost) if (g !== 'people') home(s).goods[g] -= cost[g]; };
const heldOr = (s, c) => { const h = s.world.held[c.land]; return h ? null : [{ text: 'This land is not yours.' }]; };
command('settle', {
    can: (s, c) => { const L = LAND[c.land]; if (!L) return [{ text: 'Nobody has heard of this land.' }]; if (!s.flags.settle) return [{ text: 'Your people do not know how to begin a daughter city yet.', show: { tech: 'settling' } }]; const o = ownerOf(s, c.land); if (o === 'us') return [{ text: 'It is yours already.' }]; if (o) return [{ text: `The ${plainName(s, o)} live here.`, show: { people: o } }]; if (s.world.going.some(g => g.to === c.land)) return [{ text: 'Settlers are on their way.' }]; if (!s.world.seen[c.land]) return [{ text: 'Nobody has been there yet. Send a scout first.', show: { land: c.land } }];
        const out = [], r = room(s), w = wayTo(s, c.land), n = reach(s).n; if (r.have >= r.most) out.push({ text: `You can look after ${plural(r.most, 'land')} besides your own for now.`, show: r.more[0]?.show || { tab: 'world' } }); if (!w || w.n > n) out.push({ text: w ? `It is ${plural(w.n, 'step')} from your nearest land, and settlers go ${n}.` : 'There is no way there yet.', show: reach(s).more[0]?.show || { tab: 'trade' } }); const cost = settleCost(s, c.land), T = home(s); if (T.people - cost.people < leastPeople(s)) out.push({ text: `${cost.people} people would go, and then too few stay at home.`, show: { growth: true } }); out.push(...pays(s, cost)); return out; },
    act: (s, c) => { const cost = settleCost(s, c.land), w = wayTo(s, c.land), whole = settleTime(s, c.land); take(s, cost); leave(s, home(s), cost.people, 'Settlers have set out.'); s.world.going.push({ to: c.land, from: w.from, left: whole, whole, way: w.way, cost }); }
});
const FIRST = { tin: 'Grey', copper: 'Copper', gold: 'Golden', silver: 'Silver', salt: 'Salt', fish: 'Net', horses: 'Mare', timber: 'Cedar', olives: 'Olive', wine: 'Vine', marble: 'White', clay: 'Clay', furs: 'Fox', wool: 'Lamb', amber: 'Amber', rice: 'Rice', cotton: 'Cotton', palms: 'Palm', honey: 'Bee', iron: 'Red', coal: 'Black', gems: 'Bright', jade: 'Green', pearls: 'Pearl', obsidian: 'Glass', flint: 'Flint' }, WORDS = ['Ember', 'Ash', 'Reed', 'Stone', 'Wind', 'Rain', 'Lark', 'Thorn', 'Willow', 'Heron', 'Otter', 'Sun', 'Moon', 'Star', 'Barley', 'Spark', 'Smoke', 'Crane', 'Dawn', 'Frost'], ENDS = { plains: ['field', 'stead', 'acre', 'ford'], forest: ['wood', 'glade', 'holt', 'stead'], hills: ['hill', 'hold', 'gate', 'well'], mountains: ['crest', 'gate', 'hold', 'fall'], steppe: ['camp', 'rest', 'well', 'fold'], desert: ['well', 'gate', 'rest', 'palm'], jungle: ['grove', 'landing', 'leaf', 'holt'], tundra: ['light', 'camp', 'hold', 'rest'] };
export function townName(s, id) { const L = LAND[id], used = new Set([s.name, ...Object.values(s.world.held).map(h => h.name)]); for (let t = 0; t < 60; t++) { const r = i => hash(s.seed, NUM.get(id), t * 7 + i), known = L.finds.map(f => FIRST[f]).filter(Boolean), a = known.length && r(1) < .4 ? known[Math.floor(r(2) * known.length)] : WORDS[Math.floor(r(2) * WORDS.length)], ends = L.coast && r(3) < .45 ? ['haven', 'mouth', 'strand'] : ENDS[L.land], n = a + ends[Math.floor(r(4) * ends.length)]; if (!used.has(n)) return n; } return `New ${s.name}`; }
export const governorName = (s, id) => PEOPLE_NAMES[Math.floor(hash(s.seed, NUM.get(id), 91) * PEOPLE_NAMES.length)];
const PEOPLE_NAMES = ['Tamo', 'Isha', 'Oren', 'Mirel', 'Kessa', 'Luma', 'Ravo', 'Sanna', 'Doru', 'Neli', 'Bako', 'Yara', 'Edo', 'Fenna', 'Hale', 'Imra', 'Joren', 'Kalu', 'Leto', 'Maruk', 'Noa', 'Osk', 'Peri', 'Rua', 'Sefu', 'Tilda', 'Uma', 'Vesh', 'Wren', 'Zoa'];
function found(s, id, why, more = {}) { const h = s.world.held[id] = { id, since: s.t, name: townName(s, id), level: 1, focus: null, loyalty: 70, road: false, governor: false, grown: 0, ...more }; s.world.owner[id] = 'us'; s.world.seen[id] ||= s.t; h.focus ||= bestFocus(s, id); if (s.world.govern) h.governor = governorName(s, id); touch(s); flows(s, true); return h; }
// A land changes hands. to: 'us', a people id, or null (it stands free).
export function giveLand(s, id, to, why) {
    const was = ownerOf(s, id), h = s.world.held[id]; if (id === s.world.home || was === to) return h || null; for (const p of s.peoples) if (p.id !== to && p.lands?.includes(id)) p.lands = p.lands.filter(x => x !== id);
    if (h) { delete s.world.held[id]; news(s, { type: 'landlost', land: id, name: h.name, to, why }); } if (to) s.world.owner[id] = to; else delete s.world.owner[id]; if (to && to !== 'us') { const p = s.peoples.find(p => p.id === to); if (p && !p.lands.includes(id)) p.lands.push(id); } if (to === 'us') { found(s, id, why, { loyalty: 42, taken: s.t }); news(s, { type: 'settled', land: id, name: s.world.held[id].name, why }); } touch(s); flows(s, true); return s.world.held[id] || null;
}
command('focus', { can: (s, c) => heldOr(s, c) || (c.focus === null || FOCUS[c.focus] && offered(s, c.land, c.focus) ? [] : [{ text: 'They cannot do that here.' }]), act: (s, c) => { const h = s.world.held[c.land]; h.own = c.focus !== null; h.focus = c.focus || bestFocus(s, c.land); touch(s); flows(s, true); } });
command('improve', { can: (s, c) => { const no = heldOr(s, c); if (no) return no; const h = s.world.held[c.land]; if (h.level >= 5) return [{ text: 'It cannot grow any further.' }]; if (h.building) return [{ text: `Builders are at work there, ${span(h.building.left)} more.`, wait: h.building.left }]; return pays(s, improveCost(s, c.land)); }, act: (s, c) => { const h = s.world.held[c.land]; take(s, improveCost(s, c.land)); const whole = improveTime(s, h.level); h.building = { what: 'level', left: whole, whole }; } });
const roadsOpen = s => s.age >= 3 || s.flags.roads;
command('road', { can: (s, c) => { const no = heldOr(s, c); if (no) return no; const h = s.world.held[c.land]; if (!roadsOpen(s)) return [{ text: 'Roads belong to a later age.' }]; if (h.road) return [{ text: 'There is a road already.' }]; if (h.building) return [{ text: `Builders are at work there, ${span(h.building.left)} more.`, wait: h.building.left }]; if (!Number.isFinite(dist(c.land, s.world.home))) return [{ text: 'There is water between you. Ships are its road.' }]; return pays(s, roadCost(s, c.land)); }, act: (s, c) => { const h = s.world.held[c.land]; take(s, roadCost(s, c.land)); const whole = Math.round((30 + 12 * Math.min(6, dist(c.land, s.world.home))) * s.pace); h.building = { what: 'road', left: whole, whole }; } });
command('release', { can: (s, c) => heldOr(s, c) || [], act: (s, c) => letGo(s, c.land, true) });
command('govern', { can: s => s.age < 3 ? [{ text: 'Governors belong to a later age.' }] : [], act: (s, c) => govern(s, c.on) });
function govern(s, on) { s.world.govern = on; for (const h of Object.values(s.world.held)) h.governor = on ? governorName(s, h.id) : false; }
function letGo(s, id, friendly) { const h = s.world.held[id]; if (!h) return; const name = h.name; giveLand(s, id, null, friendly ? 'You let them go' : 'They have gone their own way'); acts.breakaway?.do(s, { land: id, name, friendly }); remember(s, friendly ? `${name} was let go, and both sides kept their word.` : `${name} went its own way.`, 'world'); if (friendly) lasting(s, 'spirits', 3, YEAR, `${name} is free, and friendly`); }

const plainName = (s, id) => (s.peoples.find(p => p.id === id)?.name || 'people of this land').replace(/^the /i, '');

/* ---------- loyalty, from the third age on ---------- */

const loyaltyWhy = (s, h) => { const T = home(s), n = Math.min(9, dist(h.id, s.world.home)), y = (s.t - h.since) / YEAR, r = room(s), out = [{ by: 46, why: 'They call themselves your people' }], add = (by, why, show) => Math.round(by) && out.push({ by: Math.round(by), why, show });
    if (Number.isFinite(dist(h.id, s.world.home))) { add(-Math.min(30, 5 * (n - 1)) * (h.road ? .5 : 1), 'Far from home'); } else add(-14, 'Beyond the sea'); if (h.road) add(10, 'A good road'); add((T.spirits - 55) / 4, T.spirits > 55 ? `People in ${s.name} are happy` : `People in ${s.name} are unhappy`, { spirits: true }); add(Math.min(8, y / 2), 'Old ties'); add((h.level - 1) * 2, 'A town of their own'); add(-2 * Math.max(0, r.have - 2), 'You have many lands to think of'); if (h.focus === 'finds') add(-6, 'They work hard for your goods'); if (h.focus === 'learn') add(4, 'Schools'); if (h.governor && !h.own) add(4, 'They decide much for themselves'); if (h.taken) add(-25 * Math.max(0, 1 - (s.t - h.taken) / (YEAR * 10)), 'Taken by force'); if (r.have > r.most) add(-6 * (r.have - r.most), 'More lands than you can look after'); if (h.cheer) for (const c of h.cheer) if (c.until > s.t) add(c.by * (c.until - s.t) / c.whole, c.why); for (const e of list(s, 'loyalty')) add(e.by, e.why, e.show); return out.sort((a, b) => Math.abs(b.by) - Math.abs(a.by)); };
export function loyalty(s, id) { const h = s.world.held[id]; if (!h || s.age < 3) return null; const why = loyaltyWhy(s, h), to = clamp(Math.round(why.reduce((n, w) => n + w.by, 0)), 0, 100); let fix = null; if (to < 60) { const road = can(s, { do: 'road', land: id }); if (!h.road && !h.building && Number.isFinite(dist(id, s.world.home))) fix = { text: 'Build a road to them: +10 at once, and distance counts half.', cmd: { do: 'road', land: id }, ok: road.ok, no: road.why }; else if (h.focus === 'finds') fix = { text: 'Give them another task: +6.', show: { land: id } }; else fix = { text: 'Let the town there grow: +2 for each step.', cmd: { do: 'improve', land: id } }; } return { value: Math.round(h.loyalty), to, why, fix }; }
const cheer = (h, s, by, seconds, why) => { (h.cheer ||= []).push({ by, until: s.t + seconds, whole: seconds, why }); h.cheer = h.cheer.filter(c => c.until > s.t); };
Object.assign(EVENTS, {
    land_unrest: { id: 'land_unrest', only: true, icon: 'talk', title: 'Trouble in a daughter town', text: (s, d) => `People stand in the square of ${d.name} and do not go home. "We send and send," says a man with a very quiet voice. "And what comes back?"`, picks: [
        { label: 'Give them a year for themselves', note: 'They send nothing for a year, and remember it for five.', do: (s, d) => { const h = s.world.held[d.land]; if (h) { h.rest = s.t + YEAR; h.loyalty = Math.max(h.loyalty, 45); cheer(h, s, 30, YEAR * 5, 'The year you asked for nothing'); flows(s, true); } }, lean: { spirit: 1 }, then: 'They build a school, a wall and a very large oven.' },
        { label: 'Send presents and a good speaker', does: s => [{ good: 'coin', add: -nice(28 * G(s)) }], do: (s, d) => { const h = s.world.held[d.land]; if (h) { h.loyalty = Math.max(h.loyalty, 45); cheer(h, s, 20, YEAR * 4, 'Presents and good words'); } }, lean: { trade: 1 }, then: 'She listens for three days, and speaks for one hour.' },
        { label: 'Send soldiers', chance: .6, note: 'It is quick, and they do not forget it.', do: (s, d) => { const h = s.world.held[d.land]; if (h) { h.loyalty = Math.max(h.loyalty, 48); cheer(h, s, -8, YEAR * 3, 'Your soldiers in their streets'); } }, win: { text: 'Nobody throws the first stone. The square is empty by evening.' }, lose: { text: 'Someone throws the first stone.', does: [{ key: 'spirits', by: -7, for: 480, why: 'Blood in the square' }] }, lean: { might: 2 } },
        { label: 'Let them go as friends', do: (s, d) => letGo(s, d.land, true), lean: { reason: 1 }, then: 'They ring every bell they have. Then they ask whether you would like to trade.' }] }
});
const unrest = (s, h) => { happen(s, 'land_unrest', { land: h.id, name: h.name }); h.asked = s.t; };

/* ---------- scouts ---------- */

export const scoutCount = s => Math.max(0, Math.floor(amountOf(s, 'scouts')));
const SCOUTSPEED = s => amountOf(s, 'scoutspeed');
export const scouts = s => { const all = s.world.scouts.map(x => ({ ...x, idle: !x.to })), sources = sourcesOf(s, 'scouts'); return { all, n: scoutCount(s), free: all.filter(x => x.idle).length, sources, more: moreFor(s, 'scouts'), speed: { by: SCOUTSPEED(s), sources: sourcesOf(s, 'scoutspeed'), more: moreFor(s, 'scoutspeed') } }; };
// Lands one has heard of: next to a land somebody of ours has seen, or on a coast that our ships can follow.
export const heard = kept(s => { const out = new Set(); for (const id in s.world.seen) for (const n of feet(LAND[id])) if (!s.world.seen[n]) out.add(n); if (amountOf(s, 'ships') >= 1 || s.age > 3) for (const l of LANDS) if (l.coast && !(l.id in s.world.seen) && !out.has(l.id)) { const v = byShip(s, l.id); if (v && v.steps <= reach(s).n) out.add(l.id); } for (const id of [...out]) if (id in s.world.seen) out.delete(id); return out; });
export function view(s, id) { if (id === s.world.home) return 'home'; if (s.world.held[id]) return 'held'; if (s.world.going.some(g => g.to === id)) return 'going'; if (id in s.world.seen) return ownerOf(s, id) ? 'theirs' : 'seen'; return heard(s).has(id) ? 'edge' : 'dark'; }
const ROUGH = { plains: .95, steppe: .95, forest: 1.1, hills: 1.1, desert: 1.25, jungle: 1.3, tundra: 1.25, mountains: 1.35 };
export function scoutTrip(s, at, id) { const w = wayTo(s, id); if (!w) return null; const d = dist(at, id), foot = Number.isFinite(d) ? d : 99, sail = w.way === 'sea' ? 1 + w.n : 99, n = Math.min(foot, sail); return { time: Math.round((34 + 14 * Math.min(n, 5) + 14 * Math.min(w.n, 8)) * ROUGH[LAND[id].land] / (1 + SCOUTSPEED(s)) / (1 + .3 * (s.age - 1)) * s.pace), range: w.n, way: sail < foot ? 'sea' : 'path', path: sail < foot ? [at, id] : footPath(at, id) }; }
const hintOf = (s, id) => { const o = ownerOf(s, id); if (o && o !== 'us') { const p = s.peoples.find(p => p.id === o); return p?.met ? `Land of the ${plainName(s, o)}.` : 'Smoke rises there.'; } const L = LAND[id], f = L.finds.find(f => findGives(f, s.age)); if (f && s.peoples.some(p => p.met)) return `Traders speak of ${FINDS[f].name.toLowerCase()} there.`; return GROUNDSAYS[L.land][L.climate] || GROUNDSAYS[L.land].any; };
export function targets(s, scoutId, n = 6) {
    const free = s.world.scouts.find(x => scoutId ? x.id === scoutId : !x.to) || s.world.scouts[0], at = free?.at || s.world.home, far = reach(s).n + 1, busy = new Set(s.world.scouts.map(x => x.to)), alone = !s.peoples.some(p => p.met), out = [];
    for (const id of heard(s)) { if (busy.has(id)) continue; const t = scoutTrip(s, at, id); if (!t || t.range > far) continue; const o = ownerOf(s, id), folk = o && o !== 'us' && !s.peoples.find(p => p.id === o)?.met; out.push({ land: id, name: LAND[id].name, time: t.time, hint: hintOf(s, id), folk: !!folk, score: t.time * (folk ? alone ? .3 : .6 : 1) * (LAND[id].finds.some(f => FINDS[f].in.some(p => p.from <= s.age && s.age <= p.to && Object.keys(p.gives).some(g => !(home(s).goods[g] > 5)))) ? .85 : 1) + t.range * 6, cmd: { do: 'scout', scout: free?.id, land: id } }); } return out.sort((a, b) => a.score - b.score).slice(0, n);
}
command('scout', {
    can: (s, c) => { const x = c.scout ? s.world.scouts.find(x => x.id === c.scout) : s.world.scouts.find(x => !x.to); if (!s.world.scouts.length) return [{ text: 'You have no scouts yet. A lookout gives you one.', show: moreFor(s, 'scouts')[0]?.show || { build: 'lookout' } }]; if (!x || x.to) { const wait = Math.min(...s.world.scouts.map(x => x.left)); return [{ text: `${s.world.scouts.length > 1 ? 'All your scouts are' : `${s.world.scouts[0].name} is`} on the way, back in ${span(wait)}.`, wait }]; } if (!LAND[c.land]) return [{ text: 'Nobody has heard of this land.' }]; if (c.land in s.world.seen) return [{ text: 'You know this land already.' }]; if (!heard(s).has(c.land)) return [{ text: 'Too far for now. Explore the lands before it first.', show: { tab: 'world' } }]; const t = scoutTrip(s, x.at, c.land), far = reach(s).n + 1; return !t || t.range > far ? [{ text: `Your scouts go ${plural(far, 'land')} far, and this is ${t ? t.range : 'over the sea'}.`, show: reach(s).more[0]?.show || { tab: 'trade' } }] : []; },
    act: (s, c) => { const x = c.scout ? s.world.scouts.find(x => x.id === c.scout) : s.world.scouts.find(x => !x.to), t = scoutTrip(s, x.at, c.land); Object.assign(x, { to: c.land, left: t.time, whole: t.time, way: t.path, by: t.way }); }
});
command('scoutauto', { can: () => [], act: (s, c) => { s.world.auto = !!c.on; } });
const GROUNDSAYS = {
    plains: { cold: 'Flat, cold country under a wide sky.', mild: 'Wide green plains.', dry: 'Dry, open plains.', hot: 'Hot plains with tall grass.', wet: 'Wet, flat land, green all year.', desert: 'A green strip with sand on both sides.', any: 'Wide plains.' }, forest: { cold: 'Dark woods and long winters.', mild: 'Old woods, oak and beech.', wet: 'Woods so wet that the moss has moss.', any: 'Endless woods.' }, hills: { cold: 'Bare hills and cold wind.', dry: 'Dry hills that smell of herbs.', wet: 'Green hills in the mist.', desert: 'Bare hills, red in the evening.', any: 'Hills behind hills.' },
    mountains: { cold: 'High, white and silent.', dry: 'Bare mountains with green valleys.', wet: 'Steep mountains, lost in cloud.', desert: 'Mountains like broken teeth.', any: 'High mountains.' }, steppe: { cold: 'Grass, wind and a lot of sky.', dry: 'Grass to the edge of the world.', desert: 'Thin grass, thin rivers, thin goats.', any: 'Grass to the edge of the world.' }, desert: { any: 'Sand, stone, and a well if you know where.' }, jungle: { any: 'So green that it is dark at noon.' }, tundra: { any: 'Frozen ground, low sun, and many birds in summer.' }
};
const THINGS = [['food', 13, 'They bring back dried meat and berries.'], ['wood', 12, 'They drag home good straight wood.'], ['stone', 10, 'They come back with heavy bags of good stone.']];
// A scout has arrived: a new land is known, and it always has something of its own.
function arrive(s, x) {
    const id = x.to, L = LAND[id], o = ownerOf(s, id), T = home(s); Object.assign(x, { at: id, to: null, left: 0, whole: 0, way: null }); if (id in s.world.seen) return; s.world.seen[id] = s.t; s.tally.explored = (s.tally.explored || 0) + 1; touch(s); if (s.age > 3) for (const n of L.near) s.world.seen[n] ??= s.t;
    let text = GROUNDSAYS[L.land][L.climate] || GROUNDSAYS[L.land].any; const tells = [], here = L.finds.filter(f => findGives(f, Math.max(2, s.age))), k = G(s) * s.pace ** .5; if (here.length) text += ` You can find ${listed(here.map(f => FINDS[f].name.toLowerCase()))} there.`; const gain = (g, n) => { n = Math.round(n); T.goods[g] = Math.min(Math.max(cap(s, T, g), T.goods[g]), T.goods[g] + n); tells.push({ text: `+${n} ${low(g)}`, good: true }); }, think = n => { n = Math.round(n); s.tech.spare = (s.tech.spare || 0) + n; tells.push({ text: `+${n} ideas`, good: true }); };
    if (L.wonder) { text = L.wonder.says; think(s.age === 1 ? 10 : 12 * k); lasting(s, 'spirits', 5, YEAR * 2, L.wonder.name); tells.push({ text: '+5 spirits for 2 years', good: true }); remember(s, `Your scouts found ${L.wonder.name}, in ${L.name}.`, 'star'); }
    else if (!o) { const r = hash(s.seed, NUM.get(id), 17); if (r < .5) { const [g, n, says] = THINGS[L.land === 'forest' || L.land === 'jungle' ? 1 : L.land === 'mountains' || L.land === 'hills' || L.land === 'desert' ? 2 : 0]; if (inAge(g, s.age)) { gain(g, n * (s.age === 1 ? 1 : 1.8 * k)); text += ` ${says}`; } else think(5 * k); } else if (r < .72) { think(s.age === 1 ? 5 : 4 * k); text += ' They learned something on the way.'; } else if (homes(s, T) > T.people) { join(s, T, 1, `Someone from ${L.name} has come along.`); tells.push({ text: '+1 person', good: true }); text += ' Someone they met came home with them.'; } }
    news(s, { type: 'explored', land: id, name: L.name, scout: x.id, text, tells }); for (const f of arriving) f(s, id, x); meetAt(s, id);
}
function meetAt(s, id) { for (const p of s.peoples) if (!p.met && (p.home === id || p.lands?.includes(id))) { if (acts.meet) acts.meet.do(s, { people: p.id, land: id }); else { p.met = s.t; news(s, { type: 'met', people: p.id, land: id }); touch(s); } } }

/* ---------- every second ---------- */

everySecond(12, s => {
    const W = s.world; if (!W) return; if (s.t % 2 === 0) { const n = scoutCount(s); while (W.scouts.length < n) { const id = (W.names = (W.names || 0) + 1); W.scouts.push({ id, name: PEOPLE_NAMES[(id * 7 + Math.floor(hash(s.seed, 3) * 30)) % PEOPLE_NAMES.length], at: W.home, to: null, left: 0, whole: 0 }); } if (W.scouts.length > n) { const i = W.scouts.findLastIndex(x => !x.to); if (i >= 0) W.scouts.splice(i, 1); } }
    for (const x of W.scouts) if (x.to && --x.left <= 0) arrive(s, x); if (W.auto && s.t % 3 === 0) for (const x of W.scouts) if (!x.to) { const t = targets(s, x.id, 1)[0]; if (!t) break; act(s, t.cmd); }
    for (let i = W.going.length - 1; i >= 0; i--) { const g = W.going[i]; if (--g.left > 0) continue; W.going.splice(i, 1); if (ownerOf(s, g.to)) { join(s, home(s), g.cost.people, 'The settlers have come back.'); for (const k of ['food', 'coin']) home(s).goods[k] += Math.round(g.cost[k] * .8); news(s, { type: 'after', text: `Others were quicker in ${LAND[g.to].name}. Your settlers have come home.` }); continue; } const first = !Object.keys(W.held).length && !s.first.daughter, h = found(s, g.to); s.first.daughter ||= s.t; s.tally.settled = (s.tally.settled || 0) + 1; news(s, { type: 'settled', land: g.to, name: h.name, text: `${h.name} has been founded in ${LAND[g.to].name}. ${sends(s, g.to).text}` }); remember(s, first ? `${h.name} was founded in ${LAND[g.to].name}, the first daughter of ${s.name}.` : `${h.name} was founded in ${LAND[g.to].name}.`, 'world'); }
    for (const h of Object.values(W.held)) {
        if (h.building && --h.building.left <= 0) { const what = h.building.what; delete h.building; if (what === 'road') h.road = true; else { h.level = Math.min(5, h.level + 1); h.grown = 0; } news(s, { type: 'land', land: h.id, name: h.name, what, level: h.level, text: what === 'road' ? `The road to ${h.name} is open.` : `${h.name} has grown. ${sends(s, h.id).text}` }); touch(s); flows(s, true); }
        // Towns grow by themselves as well, only slowly.
        if (h.level < 5 && !h.building && h.loyalty >= 45) { h.grown += 1 / (YEAR * 5 * h.level * s.pace); if (h.grown >= 1) { h.grown = 0; h.level++; news(s, { type: 'land', land: h.id, name: h.name, what: 'level', level: h.level, text: `${h.name} has grown by itself. ${sends(s, h.id).text}` }); touch(s); flows(s, true); } }
        if (s.age > 2 && s.t % 4 === 0) { const to = loyalty(s, h.id).to, was = h.loyalty; h.loyalty = clamp(was + Math.sign(to - was) * Math.min(1, Math.abs(to - was)), 0, 100); if (h.loyalty < 30) { h.angry = (h.angry || 0) + 4; if (h.angry > SEASON * 1.5 && !(s.t - h.asked < YEAR * 3) && !s.story.event) unrest(s, h); else if (h.loyalty < 12 && h.angry > YEAR * 4) { letGo(s, h.id, false); news(s, { type: 'after', text: `${h.name} has gone its own way.` }); } } else h.angry = 0; }
    }
    if (W.govern && s.t % 30 === 0) for (const h of Object.values(W.held)) if (!h.own) { const f = bestFocus(s, h.id); if (f !== h.focus) { const a = sends(s, h.id, { focus: f }), b = sends(s, h.id); if (use(s, a.goods, a.ideas) > use(s, b.goods, b.ideas) * 1.25 && !(s.t - h.turned < SEASON * 4)) { h.focus = f; h.turned = s.t; touch(s); } } }
    if (s.t % 5 === 0) flows(s);
});
// What comes in from the lands. Only told again when it has changed, because everything is worked out anew then.
export function flows(s, now) { if (!s.towns.length) return; const out = []; const own = sends(s, s.world.home, { focus: 'none', level: 1 }); if (Object.keys(own.goods).length) out.push({ goods: round(own.goods), why: `Found in ${LAND[s.world.home].name}`, show: { land: s.world.home } }); for (const h of Object.values(s.world.held)) { const x = sends(s, h.id); out.push({ goods: round(x.goods), ideas: Math.round(x.ideas * 10) / 10, why: h.name, show: { land: h.id } }); } const old = s.flows.filter(f => f.src === 'lands').map(({ src, ...f }) => f); if (JSON.stringify(old) !== JSON.stringify(out.map(f => ({ goods: {}, ...f })))) setFlows(s, 'lands', out); void now; }
const round = o => Object.fromEntries(Object.entries(o).map(([g, n]) => [g, Math.round(n * 10) / 10]));

/* ---------- when an age turns ---------- */

turning.push(s => { if (s.age === 2 && !s.world.auto) { s.world.auto = true; news(s, { type: 'after', text: 'Your scouts know their trade now. They choose their own ways. You can still send them yourself.' }); } if (s.age === 3) govern(s, true); if (s.age === 4) s.flags.ocean = true; if (s.age >= 6) for (const l of LANDS) { s.world.seen[l.id] ??= s.t; } touch(s); if (s.age >= 6) for (const p of s.peoples) if (!p.met) meetAt(s, p.home); });

/* ---------- for the panels ---------- */

const offer = (s, cmd, cost, time, gives) => { const r = can(s, cmd); return { ok: r.ok, why: r.why, cost, time, gives, cmd }; };
export function landInfo(s, id) {
    const L = LAND[id]; if (!L) return null; const v = view(s, id), h = s.world.held[id], o = ownerOf(s, id), knows = v !== 'dark' && v !== 'edge', w = wayTo(s, id), S = knows ? sends(s, id, id === s.world.home ? { focus: 'none', level: 1 } : {}) : null;
    return { id, name: L.name, says: GROUNDSAYS[L.land][L.climate] || GROUNDSAYS[L.land].any, wonder: knows ? L.wonder || null : null, lat: L.lat, lon: L.lon, land: L.land, climate: L.climate, river: L.river, coast: L.coast, size: L.size, view: v, owner: o, name2: h?.name || (id === s.world.home ? s.name : null), dist: w ? { n: w.n, way: w.way } : null, hint: knows ? null : hintOf(s, id),
        finds: knows ? L.finds.map(f => { const g = findGives(f, s.age), next = nextUse(f, s.age); return { id: f, name: FINDS[f].name, says: FINDS[f].says, now: !!g, gives: g ? `${[...Object.entries(g.gives).map(([k, n]) => `about ${r1(n)} ${low(k)}`), ...g.boost.map(([key, by]) => keyWords({ key, by }))].join(', ')} a season` : next ? `Nobody knows what to do with it yet. That will change in ${next - s.age === 1 ? 'the next age' : `${next - s.age} ages`}.` : 'Nobody needs it any more.' }; }) : [],
        held: h ? { ...h, years: Math.floor((s.t - h.since) / YEAR), grows: h.level < 5 ? Math.round((1 - h.grown) * YEAR * 5 * h.level * s.pace) : null } : null, focuses: h ? focuses(s, id) : knows && !o ? focuses(s, id) : null, sends: S, loyalty: h ? loyalty(s, id) : null,
        scout: v === 'edge' ? { ...offer(s, { do: 'scout', land: id }, {}, scoutTrip(s, s.world.scouts.find(x => !x.to)?.at || s.world.home, id)?.time) } : null, settle: v === 'seen' && s.flags.settle ? offer(s, { do: 'settle', land: id }, settleCost(s, id), settleTime(s, id), S.text) : null,
        improve: h && h.level < 5 ? offer(s, { do: 'improve', land: id }, improveCost(s, id), improveTime(s, h.level), `Then: ${sends(s, id, { level: h.level + 1 }).text}`) : null, road: h && !h.road && roadsOpen(s) && Number.isFinite(dist(id, s.world.home)) ? offer(s, { do: 'road', land: id }, roadCost(s, id), Math.round((30 + 12 * Math.min(6, dist(id, s.world.home))) * s.pace), 'Sends 20% more, +10 loyalty, and your traders are safer on it.') : null, release: h ? offer(s, { do: 'release', land: id }, {}, 0, 'They go their own way, as friends.') : null };
}
export const lands = s => Object.values(s.world.held).map(h => ({ id: h.id, name: h.name, land: LAND[h.id].name, level: h.level, focus: h.focus, own: !!h.own, governor: h.governor, sends: sends(s, h.id), loyalty: s.age > 2 ? Math.round(h.loyalty) : null, road: h.road, building: h.building || null, trouble: s.age > 2 && h.loyalty < 35 }));
// The best free lands for the town as it is now. What it lacks counts most, then what would come first, then how near it is.
// Every free land in reach, the best for the town first. What it costs and whether it can be paid is asked only for those that are shown.
const inReach = kept(s => {
    const far = reach(s).n, T = home(s), rare = new Set(goodsOf(s.age).filter(g => g !== 'coin' && !((s.tally[`made.${g}`] || 0) > 20) && (T.goods[g] || 0) < 20)), out = [];
    for (const id in s.world.seen) {
        if (!freeLand(s, id)) continue; const w = wayTo(s, id); if (!w || w.n > far) continue; const x = sends(s, id), has = LAND[id].finds.filter(f => findGives(f, s.age)), new_ = has.filter(f => Object.keys(findGives(f, s.age).gives).some(g => rare.has(g))), tin = has.includes('tin') && s.age === 2 && !questions.gets(s, 'tin');
        out.push({ land: id, name: LAND[id].name, sends: x, score: use(s, x.goods, x.ideas) + new_.length * 6 + (tin ? 14 : 0) + x.keys.length * 2 - (w.n - 1) * 2.5, why: tin ? 'Has tin, for better bronze.' : new_.length ? `Has ${listed(new_.map(f => FINDS[f].name.toLowerCase()))}, which you cannot get at home.` : has.length ? `Has ${listed(has.map(f => FINDS[f].name.toLowerCase()))}.` : 'Good ground.' });
    } return out.sort((a, b) => b.score - a.score);
});
export const settleable = (s, n = 3) => inReach(s).slice(0, n).map(x => { const cmd = { do: 'settle', land: x.land }, r = can(s, cmd); return { ...x, cost: settleCost(s, x.land), time: settleTime(s, x.land), ok: r.ok, no: r.why, cmd }; });

/* ---------- questions, acts, advice, and what the newcomer does ---------- */

// A goal that asks for more land: what it waits for now.
guides.push((s, g) => {
    if (g.show?.page !== 'settle') return; const go = s.world.going[0], r = room(s); if (go) return { text: `Settlers are on their way to ${LAND[go.to].name}.`, wait: go.left, show: { land: go.to } };
    if (r.have >= r.most) { const m = r.more.find(x => x.ok) || r.more[0]; return m?.show?.tech && !s.tech.done[m.show.tech] ? { text: `You can look after ${r.most} for now. ${m.text}, for one more.`, wait: 600, show: m.show, learn: m.show.tech } : { text: `You can look after ${plural(r.most, 'land')} for now.${m ? ` ${m.text}, for one more.` : ''}`, wait: 600, show: m?.show || g.show }; }
    const b = settleable(s, 1)[0]; if (!b) return { text: 'No free land in reach. Explore more, or go farther.', wait: 500, show: { tab: 'world' } }; return b.ok ? { text: 'Choose a free land, and send settlers.', wait: 0, show: g.show } : { text: b.no[0].text, wait: b.no[0].wait ?? 400, show: b.no[0].show || g.show, why: b.no };
});

const hasFind = (s, find) => myLands(s).filter(id => LAND[id].finds.includes(find)).length;
Object.assign(questions, {
    seen: s => Object.keys(s.world.seen).length - 1, provinces: s => 1 + Object.keys(s.world.held).length, lands: (s, find) => hasFind(s, find), far: s => Object.keys(s.world.held).filter(id => !Number.isFinite(dist(id, s.world.home)) || (voyage(s, s.world.home, id)?.steps || 99) < dist(id, s.world.home) / 2).length, roads: s => Object.values(s.world.held).filter(h => h.road).length, loyal: s => Object.values(s.world.held).reduce((n, h) => Math.min(n, h.loyalty), 100), level: s => Object.values(s.world.held).reduce((n, h) => Math.max(n, h.level), 0), reach: s => reach(s).n, scouts: s => scoutCount(s)
});
questions.gets ??= (s, find) => hasFind(s, find);
acts.reveal = { do: (s, e) => { for (let i = 0; i < (e.n || 1); i++) { const id = [...heard(s)].sort((a, b) => (onFoot(s, a)?.n ?? 99) - (onFoot(s, b)?.n ?? 99))[0]; if (!id) return; s.world.seen[id] = s.t; touch(s); meetAt(s, id); news(s, { type: 'explored', land: id, name: LAND[id].name, text: 'Now you know the way there.', tells: [] }); } }, says: (s, e) => `Learn of ${plural(e.n || 1, 'new land')}` };
acts.loyal = { do: (s, e) => { for (const h of Object.values(s.world.held)) cheer(h, s, e.by, e.for || YEAR * 3, e.why || 'What you did'); }, says: (s, e) => Object.keys(s.world.held).length && s.age > 2 ? `${e.by > 0 ? '+' : '−'}${Math.abs(e.by)} loyalty in all your lands` : null };
acts.roadsafe = { do: (s, e) => lasting(s, 'risk', -Math.abs(e.by ?? .2), e.for || YEAR * 2, e.why || 'The roads are quiet'), says: (s, e) => `Robbers take ${Math.round(Math.abs(e.by ?? .2) * 100)}% less for ${span(e.for || YEAR * 2)}` };
acts.freeland = { do: s => { const h = Object.values(s.world.held).sort((a, b) => a.loyalty - b.loyalty)[0]; if (h) letGo(s, h.id, true); }, says: s => { const h = Object.values(s.world.held).sort((a, b) => a.loyalty - b.loyalty)[0]; return h ? `${h.name} becomes free` : null; } };

const third = (s, cost) => Object.entries(cost).every(([g, n]) => g === 'people' || (home(s).goods[g] || 0) >= n * 2.2);
advisers.push((s, T, add) => {
    if (!s.world) return; const S = s.world.scouts.find(x => !x.to), W = s.world;
    if (S && !W.auto) { const t = targets(s, S.id, 1)[0]; if (t) add(1, 'scout', `${S.name}, your scout, is waiting.`, { why: `${t.name}: ${t.hint} It takes ${span(t.time)}.`, do: { label: `Send ${S.name} to ${t.name}`, show: { land: t.land }, act: t.cmd, ok: true } }); else if (reach(s).more.length) add(2, 'scoutfar', 'Your scouts have seen everything within reach.', { why: `They go ${reach(s).n + 1} lands far.`, do: { label: reach(s).more[0].text, show: reach(s).more[0].show } }); }
    const r = room(s); if (s.flags.settle && r.have < r.most && !W.going.length) { const b = settleable(s, 1)[0]; if (b) { const ask = goals(s).some(g => !g.done && g.show?.tab === 'world'), clash = clashes(s, b.cost); if (b.ok && !clash || ask) add(b.ok && !clash ? 1 : 2, 'settle', `${b.name} is free, and you can look after one more land.`, { why: `${b.why} ${b.sends.text}`, do: { label: b.ok ? `Send settlers to ${b.name}` : b.no[0].text, show: { land: b.land }, act: b.cmd, ok: b.ok && !clash }, clash }); } }
    for (const h of Object.values(W.held)) { if (s.age > 2 && h.loyalty < 38) { const l = loyalty(s, h.id); add(1, `loyal.${h.id}`, `${h.name} is unhappy with you.`, { why: `Mostly: ${l.why.filter(w => w.by < 0)[0]?.why.toLowerCase() || 'they feel forgotten'}. Below 30 for long, there will be trouble.`, do: { label: l.fix?.text || 'See why', show: { land: h.id }, act: l.fix?.cmd, ok: l.fix?.ok } }); } if (h.level < 5 && !h.building) { const cost = improveCost(s, h.id); if (third(s, cost) && !clashes(s, cost)) add(2, `grow.${h.id}`, `${h.name} could grow.`, { why: `Now: ${sends(s, h.id).text} Then: ${sends(s, h.id, { level: h.level + 1 }).text}`, do: { label: `Help ${h.name} grow`, show: { land: h.id }, act: { do: 'improve', land: h.id }, ok: true } }); } if (!h.road && !h.building && roadsOpen(s)) { const cost = roadCost(s, h.id); if (third(s, cost) && !clashes(s, cost) && Number.isFinite(dist(h.id, W.home))) add(2, `road.${h.id}`, `A road to ${h.name} would pay.`, { why: 'It sends 20% more, and its people feel closer to you.', do: { label: 'Build the road', show: { land: h.id }, act: { do: 'road', land: h.id }, ok: true } }); } }
});
// The newcomer does what the advice says about lands: sends idle scouts, settles the best land, and lets towns grow when the stores are full.
habits.push(s => { if (!s.world || s.t % 6) return false; let did = false; const W = s.world; if (!W.auto) for (const x of W.scouts) if (!x.to) { const t = targets(s, x.id, 1)[0]; if (t && act(s, t.cmd).ok) did = true; } const r = room(s); if (s.flags.settle && r.have < r.most) { const b = settleable(s, 3).find(b => b.ok && !clashes(s, b.cost)); if (b && act(s, b.cmd).ok) did = true; } for (const h of Object.values(W.held)) if (!h.building) { if (h.level < 5 && third(s, improveCost(s, h.id)) && !clashes(s, improveCost(s, h.id)) && act(s, { do: 'improve', land: h.id }).ok) did = true; else if (!h.road && roadsOpen(s) && third(s, roadCost(s, h.id)) && !clashes(s, roadCost(s, h.id)) && act(s, { do: 'road', land: h.id }).ok) did = true; } return did; });

/* ---------- until sim/peoples.js is there: a few quiet neighbours, so that this part can be played ---------- */

const NAMES = ['Oru', 'Tamari', 'Veshni', 'Kelun', 'Ashari', 'Doma', 'Ilwen', 'Barak', 'Sunari', 'Mokoa'];
function standIn(s) { const taken = new Set([s.world.home]), close = within(s.world.home, 2).sort((a, b) => hash(s.seed, NUM.get(a), 5) - hash(s.seed, NUM.get(b), 5)); NAMES.forEach((name, i) => { const at = i < 3 ? close.find(id => !taken.has(id)) : LANDS[Math.floor(hash(s.seed, i, 6) * LANDS.length)].id; if (!at || taken.has(at)) return; const mine = [at, ...LAND[at].near.filter(id => !taken.has(id)).slice(0, i < 3 ? 1 : 2)]; mine.forEach(id => { taken.add(id); s.world.owner[id] = `p${i}`; }); s.peoples.push({ id: `p${i}`, name, adj: name, colour: '#c98', home: at, lands: mine, met: 0, age: s.age, techs: {}, character: { might: .25, trade: .25, spirit: .25, reason: .25 }, ruler: null, memory: [], opinion: 0, treaties: {}, strength: 10, plan: null, alive: true }); }); }
everySecond(13, s => { if (beginning.length || s.t % 30) return; for (const p of s.peoples) { p.age = s.age; if (p.met) p.opinion = clamp(Math.min(20, (s.t - p.met) / 45) + p.memory.reduce((n, m) => n + m.by, 0) + Math.min(24, (s.routes || []).filter(r => r.with === p.id).reduce((n, r) => n + (s.t - r.since) / 60, 0)), -100, 100); } touch(s); });
questions.met ??= s => s.peoples.filter(p => p.met).length; questions.bestTrust ??= s => s.peoples.reduce((n, p) => p.met ? Math.max(n, Math.round(p.opinion)) : n, -100); questions.treaties ??= s => s.flags.envoys ? Math.min(2, questions.met(s)) : 0; questions.safety ??= s => Math.round(amountOf(s, 'guard')) + (s.first.barracks ? 48 : 0); questions.wars ??= () => 0; questions.allies ??= () => 0;
