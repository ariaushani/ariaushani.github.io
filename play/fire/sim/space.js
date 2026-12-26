// The space programme: rockets built out of the store, flights with real odds, what each mission leaves behind for good, and the towns on other worlds with their air, their power and the ships that feed them.
//
// Commands: { do: 'rocket', mission, design? }  begin to build it on the pad · { do: 'scrap' }  take it apart again, everything comes back
//           { do: 'launch', how: 'crew' | 'hand' | 'auto' }  crew: the engineers fly it, and that is all · hand, auto: → got = F, a flight for the page, which ends it with { do: 'report', flight: F }
//           { do: 'arrive', ship, how }  the landing at the far end of a long journey · { do: 'design', mission, design }  keep a design · { do: 'keep', design }, { do: 'forget', id }  the drawer of designs
//           { do: 'byself', town, on }  that town builds by itself · { do: 'target', star }
// s.space: { pad, ships, sats, done, hand, lost, lessons, half, launches, losses, designs, drawer, lines, free, worlds, flying, stars, target, log }
import { AGES, BUILDS, GOODS, OPENS, TECHS, goodsOf, inAge } from '../data/index.js';
import { PARTS } from '../data/parts.js';
import { MISSIONS } from '../data/missions.js';
import { BODIES, WORLDS } from '../data/bodies.js';
import { READY } from '../data/designs.js';
import { SEASON, act, can, clamp, command, everySecond, kept, lasting, news, remember, setFlows, source, span, sum, touch } from './core.js';
import { assign, build, cap, elder, costOf, count, eaten, fits, free, home, homes, join, lack, most, newTown, open, place, power, rates, siteFor, sites, slots, total, usable, working } from './town.js';
import { MID } from './land.js';
import { roll } from './rng.js';
import { questions } from './ask.js';
import { KEYNAMES, acts } from './story.js';
import * as A from './advice.js';
import { habits } from './bot.js';
import { arrived, fly, launch, newFlight, tryOut } from './flight.js';
import { bestDesign, costOfDesign, extrasFor, verdict } from './design.js';
import { makeStars, windowOf } from './sky.js';

const { round, floor, min, max, sqrt } = Math, low = t => t.charAt(0).toLowerCase() + t.slice(1), listed = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
Object.assign(KEYNAMES, { launchcost: 'cost of rockets', missionrisk: 'faults in flight', cargo: 'what supply ships carry', 'make@farm': 'farms', planes: 'planes', bond: 'closeness of far towns' });
export const space = s => s.space ||= { next: 1, pad: null, ships: [], sats: [], done: {}, first: {}, hand: {}, lost: {}, lessons: {}, half: {}, launches: 0, losses: 0, designs: {}, drawer: [], lines: {}, free: {}, worlds: {}, flying: null, stars: null, target: null, log: [] };

/* ---------- parts and designs ---------- */

export const partOpen = (s, id) => !!PARTS[id] && (PARTS[id].free ? s.age >= 7 : !!s.open[id]);
export const openParts = kept(s => new Set(Object.keys(PARTS).filter(id => partOpen(s, id))));
// The idea that brings a part.
export const partIdea = id => (OPENS[id] || []).find(i => !TECHS[i].not) || (OPENS[id] || [])[0];
export const extraNow = (s, M) => M.travel ? windowOf(s, 'earth', M.id === 'icedrop' ? 'belt' : M.to === 'europa' || M.to === 'neptune' ? 'jupiter' : M.to).extra || 0 : 0;
// The ready-made rocket: the cheapest of the tested ones that these people can build today.
const chosen = new Map(), tested = (s, id, extra = extraNow(s, MISSIONS[id])) => { const O = openParts(s); return (READY[id] || []).filter(d => d.extra >= extra - .001 && O.has(MISSIONS[id].payload) && d.stages.every(st => O.has(st.engine) && st.tanks.every(t => O.has(t)) && (!st.boosters || O.has(st.boosters)))); };
export function readyMade(s, id, extra = 0) {
    const O = openParts(s), M = MISSIONS[id], key = `${id}|${[...O].join()}|${extra}`; if (chosen.has(key)) return chosen.get(key); if (chosen.size > 200) chosen.clear(); const list = tested(s, id, extra); let out = null;
    const like = d => ({ name: M.name, payload: M.payload, stages: JSON.parse(JSON.stringify(d.stages)), extras: M.orbit ? ['p_sail'].filter(x => O.has(x)) : extrasFor(O) }), good = D => { const r = tryOut(D, M, extra); return r.ok && r.spare >= 180; };
    for (const d of list.slice(0, 5)) { const D = like(d); if (good(D)) { out = D; break; } if (D.extras.includes('p_flyback')) { D.extras = D.extras.filter(x => x !== 'p_flyback'); if (good(D)) { out = D; break; } } } // with everything that makes it safer on board
    if (!out) { const d = list.find(d => d.extras.every(x => O.has(x))); if (d) out = { ...like(d), extras: [...d.extras] }; } // tested with just these extras
    out ||= bestDesign(M, O, { extra }); chosen.set(key, out); return out;
}
const ROCKETS = { 7: 1.4, 8: 1.8 };   // how dear rockets are in each age: the great savings of these ages. The pad takes the goods in as they come, so no store is ever too small.
export const designFor = (s, id) => space(s).designs[id] || readyMade(s, id, extraNow(s, MISSIONS[id]));
export const rocketCost = (s, D, M) => { const T = home(s), k = (ROCKETS[M?.age || s.age] || 1) * (AGES[(M?.age || s.age) - 1]?.price || 1) * max(.25, 1 + total(s, T, 'launchcost')) * (space(s).half[M?.id] ? .5 : 1) * (D.extras?.includes('p_flyback') ? .82 : 1), all = costOfDesign(D, k); for (const g in all) if (!GOODS[g] || !inAge(g, s.age)) delete all[g]; return all; };

/* ---------- missions ---------- */

export const flown = (s, id) => space(s).done[id] || 0;
export const again = M => !!(M.job || M.again);
// Everything that is still missing before this mission can be built: [{ text, show, wait }].
export function whysNot(s, id) {
    const M = MISSIONS[id], S = space(s), out = []; if (M.age > s.age) return [{ text: 'That belongs to a later age.', later: true }]; if (S.done[id] && !again(M)) return [{ text: 'Done. The engineers know the way.', done: true }]; if (M.again && S.done[id] >= M.again) return [{ text: 'That was enough.', done: true }];
    for (const f of M.needs.flown || []) if (!S.done[f]) out.push({ text: `First: ${MISSIONS[f].name}.`, show: { tab: 'missions', mission: f }, first: f, later: true });
    const builds = ['launchpad', ...(M.needs.builds || [])]; for (const b of builds) if (BUILDS[b] && BUILDS[b].age <= s.age && !count(s, b)) out.push({ text: sites(home(s)).some(p => (p.next || p).kind === b) ? `${BUILDS[b].name}: being built.` : `Build: ${BUILDS[b].name}.`, show: { build: b }, build: b });
    if (!partOpen(s, M.payload)) { const i = partIdea(M.payload); out.push({ text: i ? `Learn: ${TECHS[i].name}.` : `Your people do not know how to build this yet: ${low(PARTS[M.payload].name)}.`, show: i ? { tech: i } : { tab: 'research' }, tech: i }); }
    else if (!out.length && !S.designs[id] && !tested(s, id).some(d => d.extras.every(x => openParts(s).has(x))) && !designFor(s, id)) { const i = strongerIdea(s); out.push({ text: `Your rockets are not strong enough yet.${i ? ` Learn: ${TECHS[i].name}.` : ''}`, show: i ? { tech: i } : { tab: 'research' }, tech: i }); } return out;
}
const strongerIdea = s => { for (const p of ['p_tank2', 'p_star', 'p_candle', 'p_tank0', 'p_cold', 'p_titan', 'p_ring', 'p_nuke', 'p_fusion']) if (!partOpen(s, p) && partIdea(p) && TECHS[partIdea(p)].age <= s.age) return partIdea(p); return null; };
// All missions with their state: 'pad' | 'ready' (can be begun now) | 'soon' (one thing is missing, or a few) | 'later' | 'done'
export const missions = kept(s => Object.values(MISSIONS).filter(M => M.age <= s.age).map(M => { const S = space(s), whys = whysNot(s, M.id), way = S.ships.find(q => q.mission === M.id && q.kind !== 'supply'); return { ...M, whys, n: S.done[M.id] || 0, way, state: S.pad?.mission === M.id ? 'pad' : way ? 'way' : whys[0]?.done ? 'done' : !whys.length ? 'ready' : whys.some(w => w.later) ? 'later' : 'soon' }; }));

/* ---------- what can go wrong ---------- */

const FAULTS = { engine: { p: .05, name: 'an engine stops' }, booster: { p: .025, name: 'a candle burns through' }, leak: { p: .045, name: 'a valve sticks' }, drift: { p: .04, name: 'the guidance drifts' } };
export const risk = s => max(.12, 1 + total(s, home(s), 'missionrisk'));
// The chance of each fault on this rocket, and whether it would be the end of it: [{ kind, p, name, bad }]
const seen = new Map();
export function dangers(s, D, M) {
    const S = space(s), k = risk(s) * (D.extras?.includes('p_brain') ? .67 : 1) * (PARTS[D.payload].crew ? .6 : 1) * (S.done[M.id] ? .4 : 1) * (M.id === 'hop' ? 0 : 1) * ((S.lost[M.id] || 0) > 1 ? .25 : 1); if (M.orbit) return [];
    return Object.entries(FAULTS).filter(([kind]) => kind !== 'booster' || D.stages[0]?.boosters).map(([kind, f]) => { const key = `${kind}|${M.id}|${JSON.stringify([D.stages, D.extras])}`; if (!seen.has(key)) { if (seen.size > 300) seen.clear(); let bad = 0; if (kind === 'booster') bad = 1; else if (kind !== 'drift') for (const [stage, at] of [[0, .4], [1, .35]]) if (D.stages[stage]) bad += (fly(newFlight(D, M, { faults: [{ kind, stage, at }] })).over.ok ? 0 : 1) / min(2, D.stages.length); seen.set(key, bad); } const n = kind === 'engine' ? 1 + (D.stages.reduce((a, st) => a + (st.n || 1), 0) - 1) * .06 : 1; return { kind, name: f.name, p: f.p * n * k * .5 ** (S.lessons[kind] || 0), bad: seen.get(key) }; });
}
export const chance = (s, D, M) => dangers(s, D, M).reduce((a, d) => a * (1 - d.p * d.bad), 1);
const rollFaults = (s, D, M) => dangers(s, D, M).filter(d => roll(s) < d.p).slice(0, 1).map(d => { const stage = d.kind === 'booster' ? 0 : floor(roll(s) * min(2, D.stages.length)); return { kind: d.kind, stage, at: .25 + roll(s) * .5 }; });

/* ---------- building it, and letting it fly ---------- */

const BUILDTIME = 40;
command('rocket', {
    can: (s, c) => { const S = space(s), M = MISSIONS[c.mission]; if (!M) return [{ text: 'There is no such mission.' }]; if (S.pad) return [{ text: S.pad.ready ? `The pad is taken: ${low(MISSIONS[S.pad.mission].name)}. Launch that first.` : `They are still building: ${low(MISSIONS[S.pad.mission].name)}.`, show: { tab: 'missions', mission: S.pad.mission } }]; if (S.ships.some(q => q.mission === M.id && q.kind !== 'supply')) return [{ text: 'One is on its way already.' }]; const no = whysNot(s, M.id); if (no.length) return no; const D = c.design || designFor(s, M.id); return !c.anyway && !verdict(D, M, extraNow(s, M)).ok ? [{ text: `This rocket would not get there: ${low(verdict(D, M, extraNow(s, M)).short)}.`, show: { tab: 'space', mission: M.id }, weak: true }] : []; },
    act: (s, c) => { const S = space(s), M = MISSIONS[c.mission], D = JSON.parse(JSON.stringify(c.design || designFor(s, M.id))); if (c.design) S.designs[M.id] = D; S.pad = { id: S.next++, mission: M.id, design: { ...D, name: c.name || M.name }, cost: rocketCost(s, D, M), paid: {}, t: s.t, ready: false, extra: extraNow(s, M) }; news(s, { type: 'rocket', does: 'begin', mission: M.id }); return S.pad; }
});
command('scrap', { can: s => space(s).pad ? [] : [{ text: 'There is no rocket.' }], act: s => { const S = space(s), T = home(s); for (const g in S.pad.paid) T.goods[g] = max(T.goods[g] || 0, min(cap(s, T, g), (T.goods[g] || 0) + S.pad.paid[g])); S.pad = null; } });
// What the pad still waits for: [{ good, left, wait }]
export const padNeeds = s => { const P = space(s).pad; if (!P) return []; const T = home(s), r = rates(s, T); return Object.entries(P.cost).map(([g, n]) => { const left = n - (P.paid[g] || 0), have = T.goods[g] || 0, net = r[g]?.net || 0; return { good: g, left, have, wait: left <= .01 ? 0 : max(left / n * BUILDTIME * s.pace, have >= left ? 0 : net > .05 ? (left - have) / net * SEASON : Infinity) }; }).filter(x => x.left > .01); };
export const padDone = s => { const P = space(s).pad; if (!P) return 0; const all = Object.values(P.cost).reduce((a, b) => a + b, 0); return P.ready ? 1 : min(.995, Object.values(P.paid).reduce((a, b) => a + b, 0) / max(1, all)); };
everySecond(24, s => {
    const S = s.space, P = S?.pad; if (!P || P.ready) return; const T = home(s), time = BUILDTIME * s.pace; let left = 0; for (const g in P.cost) { const need = P.cost[g] - (P.paid[g] || 0); if (need <= 0) continue; const n = min(need, P.cost[g] / time, T.goods[g] || 0); T.goods[g] -= n; P.paid[g] = (P.paid[g] || 0) + n; if (need - n > .001) left++; }
    if (!left && s.t - P.t >= time) { P.ready = true; news(s, { type: 'rocket', does: 'ready', mission: P.mission, icon: 'space', text: `The rocket stands on the pad: ${low(MISSIONS[P.mission].name)}.`, show: { tab: 'missions', mission: P.mission } }); touch(s); }
});

const flight = (s, P, part = 0, craft) => { const S = space(s), M = MISSIONS[P.mission]; return newFlight(P.design, M, { seed: S.next * 31 + s.seed, part, craft, extra: P.extra ?? 0, faults: part ? [] : P.faults || [], near: s.towns.some(T => T.body === M.to && T.id) }); };
const TRIP = { earth: 9, moon: 40 };
command('launch', {
    can: s => { const P = space(s).pad; return !P ? [{ text: 'There is no rocket on the pad.', show: { tab: 'missions' } }] : !P.ready ? [{ text: 'It is not finished yet.', wait: max(0, ...padNeeds(s).map(n => n.wait).filter(isFinite)) }] : space(s).flying ? [{ text: 'One flight at a time.' }] : []; },
    act: (s, c) => {
        const S = space(s), P = S.pad, M = MISSIONS[P.mission]; S.pad = null; S.launches++; P.extra = min(P.extra ?? 1, extraNow(s, M)); /* it was built for the way as it stood then, so waiting never makes it too weak */ P.faults = rollFaults(s, P.design, M); news(s, { type: 'launch', mission: M.id, watched: c.how !== 'crew' });
        if (c.how === 'crew') { const F = fly(flight(s, P)); send(s, P, M, { ok: F.over.ok, why: F.why, text: F.over.text, craft: M.travel ? arrived(F, M) : null }); return null; }
        S.flying = { ...P, part: 0, t: s.t }; const F = flight(s, P); F.auto = c.how !== 'hand'; F.hand = !F.auto; return F;
    }
});
// A flight that nobody watches takes its time all the same.
function send(s, P, M, res) { const S = space(s), time = M.travel ? res.ok ? M.travel * SEASON * s.pace : 8 : TRIP[M.to] || 40; S.ships.push({ id: S.next++, name: P.design.name, mission: M.id, design: P.design, from: 'earth', to: M.to, t0: s.t, t1: s.t + time, kind: M.kind, res }); }
command('report', {
    can: (s, c) => space(s).flying && c.flight?.over ? [] : [{ text: 'There is no flight to report.' }],
    act: (s, c) => { const S = space(s), W = S.flying, M = MISSIONS[W.mission], F = c.flight, ok = F.over.ok, hand = F.hand; S.flying = null; if (hand && ok) S.hand[M.id] = (S.hand[M.id] || 0) + 1; if (ok && M.travel && !W.part) { send(s, W, M, { ok: true, craft: arrived(F, M) }); return { going: M.travel * SEASON * s.pace }; } return ended(s, M, W.design, { ok, why: F.why, text: F.over.text, hand, watched: true }); }
});
// The ship is there. Whoever wants to may land it by hand; after a minute the engineers do it.
command('arrive', { can: (s, c) => { const q = space(s).ships.find(q => q.id === c.ship); return q?.there ? [] : [{ text: 'It is still on the way.', wait: q ? q.t1 - s.t : null }]; }, act: (s, c) => { const S = space(s), q = S.ships.find(q => q.id === c.ship), M = MISSIONS[q.mission]; S.ships.splice(S.ships.indexOf(q), 1); const P = { mission: q.mission, design: q.design }; if (c.how === 'crew') { const F = fly(flight(s, P, 1, q.res.craft)); return ended(s, M, q.design, { ok: F.over.ok, why: F.why, text: F.over.text }); } S.flying = { ...P, part: 1, t: s.t }; const F = flight(s, P, 1, q.res.craft); F.auto = c.how !== 'hand'; F.hand = !F.auto; launch(F); return F; } });
everySecond(25, s => {
    const S = s.space; if (!S) return; if (S.flying && s.t > S.flying.t + 3) { const W = S.flying, M = MISSIONS[W.mission]; S.flying = null; if (W.part) ended(s, M, W.design, { ok: true }); else { const F = fly(flight(s, W)); send(s, W, M, { ok: F.over.ok, why: F.why, text: F.over.text, craft: M.travel ? arrived(F, M) : null }); } } // the page was closed in the middle of a flight
    for (const q of [...S.ships]) { if (s.t < q.t1) continue; if (q.kind === 'supply' || q.gone) { S.ships.splice(S.ships.indexOf(q), 1); continue; } const M = MISSIONS[q.mission]; if (q.res.ok && M.arrive) { if (!q.there) { q.there = s.t; q.t1 = s.t; news(s, { type: 'there', ship: q.id, mission: M.id, body: M.to, icon: 'space', text: `${M.name}: the ship has arrived. You can land it yourself.`, show: { tab: 'missions', mission: M.id } }); touch(s); if (M.id !== 'starark' && !flown(s, M.id)) continue; } if (s.t - q.there < 60 && !flown(s, M.id)) continue; act(s, { do: 'arrive', ship: q.id, how: 'crew' }); continue; } S.ships.splice(S.ships.indexOf(q), 1); ended(s, M, q.design, q.res); }
});

/* ---------- what stays of it ---------- */

const LESSON = { engine: 'They found the crack in the pump. An engine stops half as often now.', booster: 'The seal had been too cold. Candles are safer now by half.', break: 'Now everybody knows: first through the air, then lean.', heat: 'The way in was too steep. It is written on the wall now, in red.' };
function ended(s, M, D, { ok, why, text, hand, watched }) {
    const S = space(s), n = (S.done[M.id] || 0) + (ok ? 1 : 0), first = ok && n === 1, out = { ok, mission: M.id, first, why, text, lines: [] }; S.log.unshift({ t: s.t, mission: M.id, ok, why, hand: !!hand }); S.log.length = min(S.log.length, 40);
    if (!ok) { S.losses++; S.lost[M.id] = (S.lost[M.id] || 0) + 1; S.half[M.id] = true; if (FAULTS[why]) S.lessons[why] = (S.lessons[why] || 0) + 1; const ideas = 80 + 40 * (M.age - 6) + (M.travel ? 120 : 0); s.tech.spare = (s.tech.spare || 0) + ideas; out.lines.push(`+${ideas} ideas from what is left of it.`, LESSON[why] || 'They know now what was missing.', 'The next rocket for this costs half.'); if (PARTS[D.payload].crew) out.lines.push('The small rocket on top pulled the cabin clear. Everybody is alive.'); remember(s, `${M.name}: it did not work this time. ${text || ''}`, 'rocket'); news(s, { type: 'mission', id: M.id, ok: false, why, says: text, lines: out.lines, ...(watched ? {} : { icon: 'warn', tone: 'bad', text: `${M.name}: it did not work this time. ${text || ''} The next rocket for this costs half.`, show: { tab: 'missions', mission: M.id } }) }); touch(s); return out; }
    S.done[M.id] = n; delete S.half[M.id]; if (first) { S.first[M.id] = s.t; for (const e of M.once || []) if (e.ideas) s.tech.spare = (s.tech.spare || 0) + e.ideas; if (M.sky) S.sats.push({ id: S.next++, name: M.name, body: 'earth', kind: M.sky, parts: 1 }); if (M.id === 'stationlab') { const st = S.sats.find(q => q.kind === 'station'); if (st) st.parts = 2; } if (M.id === 'sunshade') s.flags.sunshade = true; if (M.line) S.lines[M.line] = s.t; remember(s, M.then, 'rocket'); lasting(s, 'spirits', PARTS[D.payload].crew ? 8 : 4, 120, M.name); }
    if (M.town && !s.towns.some(T => T.body === M.town)) out.town = found(s, M.town, M.settlers); if (!first && M.job) { const coin = jobPay(s, M); home(s).goods.coin = min(cap(s, home(s), 'coin'), (home(s).goods.coin || 0) + coin); out.lines.push(`+${coin} coin from those who asked for it.`); }
    if (M.id === 'starark') { S.target ||= stars(s)[0].id; const q = { id: S.next++, name: M.name, mission: M.id, from: 'earth', to: 'star', t0: s.t, t1: s.t + 1e9, kind: 'ark', gone: true }; S.ships.push(q); news(s, { type: 'arrived' }); } flowsNow(s); touch(s); if (first) out.lines.push(...gains(s, M).map(g => g.text)); news(s, { type: 'mission', id: M.id, ok: true, first, hand: !!hand, lines: out.lines, town: out.town?.id, ...(watched ? {} : { icon: 'space', text: `${M.name}: it worked. ${out.lines.slice(0, 2).map(l => l.replace(/\.$/, '')).join('. ')}.`, show: out.town ? { tab: 'missions', world: M.town } : { tab: 'missions', mission: M.id } }) }); return out;
}
export const jobPay = (s, M) => { const D = designFor(s, M.id), c = D ? rocketCost(s, D, M) : {}; return round(((c.alloys || 0) * 1.3 + (c.fuel || 0) * .8 + (c.electronics || 0) * 1.8 + 60) * 1.2 / 10) * 10; };
// The gains of a mission in words, with the numbers: [{ text }]
const POINT = { spirits: 'spirits', trust: 'trust with every people', reach: 'lands of reach', planes: 'trade plane' }, WORDS = { 'make@farm': 'from every farm', 'make.alloys': 'alloys', ideas: 'ideas', load: 'on every trade', influence: 'influence', grow: 'growth', missionrisk: 'faults in flight', cargo: 'on every supply ship' };
export function gains(s, M) {
    const out = [], add = text => out.push({ text }); if (M.town) add(`A town ${WORLDS[M.town].at}, with ${M.settlers} people`); if (M.line) add(`Supply ships to ${WORLDS[M.line].name === 'The Moon' ? 'the Moon' : WORLDS[M.line].name} fly by themselves, with three times as much, and bring settlers`); if (M.flow?.ideas) add(`+${M.flow.ideas} ideas a season`); if (M.flow?.coin) add(`+${M.flow.coin} coin a season`); if (M.flow?.alloys) add(`+${M.flow.alloys} alloys a season`);
    for (const [key, by] of M.does) add(POINT[key] ? `+${key === 'trust' ? by.toString().replace('0.', '0.') : by} ${POINT[key]}` : `${by < 0 ? '−' : '+'}${round(Math.abs(by) * 100)}% ${WORDS[key] || KEYNAMES[key] || key}`); for (const e of M.once || []) if (e.ideas) add(`+${e.ideas} ideas at once`); if (M.aloft) add(`${M.aloft} people live up there`); if (M.green) add(`Mars comes ${M.green > 20 ? 'a good step' : 'a step'} closer to life`); const next = Object.values(MISSIONS).filter(x => x.needs.flown?.includes(M.id) && x.age <= s.age).map(x => low(x.name)); if (next.length && !M.town) add(`Opens the way to: ${listed(next.slice(0, 3))}`); return out;
}
source(s => { const S = s.space, out = []; if (S) for (const id in S.done) for (const [key, by] of MISSIONS[id]?.does || []) out.push({ key, by, why: MISSIONS[id].name }); return out; });

/* ---------- towns on other worlds ---------- */

export const worlds = s => s.towns.filter(T => T.id && T.body !== 'earth'), worldOf = (s, body) => s.towns.find(T => T.id && T.body === body);
export function found(s, body, people = 4) {
    const W = WORLDS[body], S = space(s), T = newTown(s, { body, name: W.base[s.seed % W.base.length], site: { ...W.site }, seed: s.seed * 7 + W.far * 13 + 5, people }); T.places.push({ id: T.nextId++, kind: 'hub', x: MID - 1, z: MID - 1, turn: 0, work: 0, want: null, built: 1, fed: 1 }); touch(s); for (const [g, n] of Object.entries({ food: 160, materials: 170, alloys: 170, electronics: 80, wares: 40, fuel: 20 })) T.goods[g] = min(cap(s, T, g), n); T.byself = worlds(s).length > 1; T.since = s.t; S.worlds[body] = { bond: 70, mem: [] }; remember(s, `${T.name} was founded ${W.at}.`, 'town'); news(s, { type: 'founded', town: T.id, body }); look(s, T); return T;
}
command('byself', { can: (s, c) => s.towns[c.town]?.id ? [] : [{ text: 'That is for towns on other worlds.' }], act: (s, c) => { s.towns[c.town].byself = c.on; } });
// Air is like power: what gives it now, against what breathes it. { give, ask }
export function air(s, T) { let give = 0, ask = T.people; for (const p of T.places) { const n = build(p).air; if (!n || !usable(s, p)) continue; if (n > 0) give += n * (build(p).slots ? p.work / max(1, slots(s, p)) * (p.fed ?? 1) : 1); else ask -= n; } const bad = T.broken?.air; return { give: round(give * (bad ? 1 + bad.by : 1) * 10) / 10, ask }; }
export const watts = (s, T) => { const w = power(s, T), bad = T.broken?.power; return bad ? { give: w.give * (1 + bad.by), ask: w.ask } : w; };
export const breath = (s, T) => { const a = air(s, T), w = watts(s, T), part = ({ give, ask }) => ask <= 0 ? 1 : min(1, give / ask); return round(100 * min(part(a), part(w))); };
// What a town there lacks first, and the building that helps: { why, build, feel } or null.
export function shortOf(s, T, spare = 1) {
    const a = air(s, T), w = watts(s, T), can1 = k => BUILDS[k] && open(s, k) && fits(BUILDS[k], T), spot = on => T.places.some(p => p.kind === on && !p.hidden), pick = l => l.find(k => can1(k) && (!BUILDS[k].on || spot(BUILDS[k].on)) && (!BUILDS[k].limit || count(s, k, T) < BUILDS[k].limit)); // the first of these that can really be put up
    if (a.give < a.ask + spare) { const more = T.places.find(p => build(p).air > 0 && build(p).slots && usable(s, p) && p.work < slots(s, p) && free(T) > 0); return { what: 'air', bad: a.give < a.ask, why: a.give < a.ask ? 'There is not enough air for everybody.' : 'There is no air for one more.', build: pick(['airfactory', 'icedrill', 'parkdome', 'growdome', 'regolithworks']), more, feel: a.give < a.ask ? 'Thin air' : 'No air to spare' }; }
    if (w.give < w.ask + spare * .5) return { what: 'power', bad: w.give < w.ask, why: w.give < w.ask ? 'There is not enough power for everything.' : 'There is no power for more.', build: pick(['reactor', 'solarpanels']), feel: w.give < w.ask ? 'Lights go out' : 'No power to spare' }; return null;
}
// Where people are given their places by themselves, somebody always looks after the air first. Nobody has to think of it.
const airy = (s, T) => T.places.filter(p => build(p).air > 0 && slots(s, p) && usable(s, p));
function keepAir(s, T) {
    if (T.steward === false) return; const a = air(s, T), all = airy(s, T); if (a.give < a.ask + 2) { const p = all.filter(p => p.work < slots(s, p) && (p.airy || p.want === null || p.want === undefined)).sort((x, y) => build(y).air / slots(s, y) - build(x).air / slots(s, x))[0]; if (p) { p.want = slots(s, p); p.airy = true; assign(s, T); touch(s); } }
    else { const p = all.filter(p => p.airy).sort((x, y) => build(x).air - build(y).air)[0]; if (p && a.give - build(p).air > a.ask + 6) { p.want = null; delete p.airy; assign(s, T); touch(s); } }
}
function look(s, T) { const x = shortOf(s, T), was = T.halt?.why; T.halt = x ? { why: x.why, show: { world: T.body, build: x.build, tab: 'missions' }, feel: x.feel } : null; if (was !== T.halt?.why) touch(s); if (x) T.grown = 0; if (x?.bad && !T.gasp) news(s, { type: 'worldshort', what: x.what, town: T.id, icon: 'warn', tone: 'bad', text: `${T.name}: ${low(x.why)}`, show: { tab: 'missions', world: T.body } }); T.gasp = !!x?.bad; }

// Ships that fly by themselves. They bring what a town there lacks, and take home what it has too much of. Earth never gives its last.
const WANTED = ['food', 'materials', 'alloys', 'electronics', 'wares'], HOME = ['fuel', 'alloys', 'materials', 'ice', 'helium', 'electronics', 'wares'];
export const carries = (s, T) => { const S = space(s), k = (S.lines[T.body] ? 3 : 1) * (1 + total(s, T, 'cargo')) / (1 + .2 * (WORLDS[T.body]?.far || 0)); return round(34 * k * (T.blockade ? .3 : 1)); };
export function flowsNow(s) {
    const S = s.space; if (!S) return; const E = home(s), out = [], ideas = []; for (const id in S.done) { const f = MISSIONS[id]?.flow; if (!f) continue; const goods = {}; for (const g in f) if (g !== 'ideas' && inAge(g, s.age)) goods[g] = f[g]; ideas.push({ goods, ideas: f.ideas || 0, why: MISSIONS[id].name, show: { tab: 'missions', mission: id } }); }
    for (const T of worlds(s)) {
        const r = rates(s, T), down = {}, up = {}; let room = carries(s, T), back = carries(s, T); const own = g => r[g] ? r[g].net - (T.flows || []).reduce((n, f) => n + (f.goods[g] || 0), 0) : 0;
        for (const g of WANTED) { if (!inAge(g, s.age)) continue; const c = max(1, cap(s, T, g)), have = T.goods[g] || 0, mine = own(g), want = clamp(c * (g === 'wares' ? .3 : .75) - have, 0, c), need = g === 'food' ? max(0, -mine) + want / 2 : max(0, want / 2.5 - max(0, mine)), store = E.goods[g] || 0, spare = max(0, store - (g === 'food' ? eaten(s, E) * .5 : cap(s, E, g) * .12)); const n = min(room, need, spare / 1.5); if (n >= 1) { down[g] = round(n); room -= n; } }
        for (const g of HOME) { if (!inAge(g, s.age) || down[g]) continue; const have = T.goods[g] || 0, c = max(1, cap(s, T, g)), mine = own(g); if (have < c * .55 && !(mine > 1 && have > c * .4) || (E.goods[g] || 0) > cap(s, E, g) * .98) continue; const n = min(back, max(0, mine) + (have - c * .4) / 3); if (n >= 1) { up[g] = round(n); back -= n; } }
        const both = {}, back2 = {}; for (const g in down) both[g] = down[g]; for (const g in up) back2[g] = -up[g]; T.flows = [...(Object.keys(down).length ? [{ goods: both, why: 'Ships from Earth' }] : []), ...(Object.keys(up).length ? [{ goods: back2, why: 'Ships to Earth' }] : [])]; const show = { tab: 'missions', world: T.body }; if (Object.keys(down).length) out.push({ goods: Object.fromEntries(Object.entries(down).map(([g, n]) => [g, -n])), why: `Ships to ${T.name}`, show }); if (Object.keys(up).length) out.push({ goods: up, why: `Ships from ${T.name}`, show });
    } setFlows(s, 'space', [...ideas, ...out]);
}
export const supplies = (s, T) => ({ down: T.flows?.find(f => f.why === 'Ships from Earth')?.goods || {}, up: Object.fromEntries(Object.entries(T.flows?.find(f => f.why === 'Ships to Earth')?.goods || {}).map(([g, n]) => [g, -n])), room: carries(s, T) });
const settle = (s, T) => T.people < homes(s, T) && T.people < most(s, T) && !T.halt && T.goods.food > 5; // is there a bed, a meal and air for one more?
everySecond(26, s => {
    const S = s.space; if (!S) return; if (s.t % 10 === 0) flowsNow(s); if (s.age >= 8 && !S.stars) { S.stars = makeStars(s.seed); S.target = S.stars[0].id; touch(s); }
    for (const T of worlds(s)) {
        for (const w in T.broken || {}) if (T.broken[w].until <= s.t) { delete T.broken[w]; touch(s); } if (s.t % 3 === T.id % 3) { keepAir(s, T); look(s, T); } if (T.halt) T.grown = 0;
        const each = (S.lines[T.body] ? 24 : 70) * s.pace ** .5; if (s.t - (T.settler || T.since || 0) >= each && settle(s, T)) { T.settler = s.t; join(s, T, 1, `A new settler has landed ${WORLDS[T.body].at}.`); }
        if (s.t % 7 === T.id % 7 && T.byself) byself(s, T);
        const lap = 26 + 12 * (WORLDS[T.body]?.far || 0); if (s.t % 45 === T.id * 9 % 45 && T.flows?.length) { const back = !T.flows.some(f => f.why === 'Ships from Earth') || T.lastback === false && T.flows.length > 1; T.lastback = back; S.ships.push({ id: S.next++, name: back ? `Ship from ${T.name}` : `Ship to ${T.name}`, mission: 'supply', from: back ? T.body : 'earth', to: back ? 'earth' : T.body, t0: s.t, t1: s.t + lap, kind: 'supply', back }); if (s.t % 270 < 45) news(s, { type: 'shipin', town: T.id }); }
        if (s.t % 15 === T.id % 15) bondStep(s, T);
    }
});
// A town that builds by itself: air first, then power, a home, food, and what brings something home.
export function nextThere(s, T) {
    const n = k => T.places.filter(p => (p.next || p).kind === k).length, ok = k => BUILDS[k] && open(s, k) && fits(BUILDS[k], T) && n(k) < (BUILDS[k].unique ? 1 : BUILDS[k].limit || 99) && (!BUILDS[k].on || T.places.some(p => p.kind === BUILDS[k].on && !p.hidden)); const x = shortOf(s, T, 3); if (x?.build && ok(x.build) && !(x.what === 'air' && airy(s, T).some(p => p.work < slots(s, p)))) return x.build;
    const food = rates(s, T).food?.net || 0, dream = [homes(s, T) - T.people < 2 && T.people < most(s, T) && (ok('habtower') ? 'habtower' : 'habitat'), !n('growdome') && 'growdome', food < 0 && !Object.keys(supplies(s, T).down).includes('food') && 'growdome', !n('landingpad') && 'landingpad', 'regolithworks', 'heliummine', !n('rockstore') && 'rockstore', 'moonlab', !n('council') && T.people > 12 && 'council', 'workshop', !n('clinic') && 'clinic', T.body === 'mars' && 'airfactory', T.people >= 20 && 'greatdome', n('rockstore') < 3 && 'rockstore']; return dream.find(k => k && ok(k)) || null;
}
// Some things grow out of an older one: the great dome out of the hub.
function orderThere(s, T, kind) { const old = elder(s, T, kind); return old ? { do: 'upgrade', place: old.id, to: kind, town: T.id } : { do: 'build', kind, town: T.id }; }
function byself(s, T) { if (sites(T).length) return; const kind = nextThere(s, T); if (kind) act(s, orderThere(s, T, kind)); }

/* ---------- how close they feel ---------- */

export const bond = kept((s, T) => {
    if (!T) return { v: 0, why: [] }; const W = s.space?.worlds[T.body] || { mem: [] }, why = [{ by: 62, why: 'They came from here' }], far = WORLDS[T.body]?.far || 0, add = (by, text) => by && why.push({ by: round(by), why: text }); if (s.age >= 8) add(-7 * far - 2, 'So far away'); if (s.space?.lines[T.body]) add(12, 'Ships that come on time'); if (T.goods.food <= 0) add(-20, 'Hunger'); if (T.halt && breath(s, T) < 100) add(-14, T.halt.feel); add((T.spirits - 50) / 4, T.spirits > 50 ? 'A good life' : 'A hard life'); if (T.people > 25) add(-min(12, (T.people - 25) / 3), 'They have become many'); if (count(s, 'council', T)) add(12, 'A council of their own');
    for (const e of [...sourceList(s, 'bond'), ...sourceList(s, `bond@${T.body}`)]) add(e.by, e.why); for (const m of W.mem || []) add(m.by * max(0, 1 - (s.t - m.t) / 720), m.why); return { v: clamp(why.reduce((n, w) => n + w.by, 0), 0, 100), why };
});
const sourceList = (s, key) => (s.effects.concat(s.lasting)).filter(e => e.key === key);
function bondStep(s, T) { const W = space(s).worlds[T.body] ||= { bond: 65, mem: [] }; W.mem = (W.mem || []).filter(m => s.t - m.t < 720); const to = space(s).free[T.body] ? 100 : bond(s, T).v; if (Math.abs(to - W.bond) >= 1) { W.bond += Math.sign(to - W.bond) * min(3, Math.abs(to - W.bond)); touch(s); } }
export const bondNow = (s, T) => round(space(s).worlds[T.body]?.bond ?? 65);

/* ---------- questions, acts ---------- */

const stars = s => space(s).stars ||= makeStars(s.seed);
export const green = s => { const T = worldOf(s, 'mars'), n = k => T ? count(s, k, T) : 0; return min(100, (space(s).done.icedrop || 0) * (MISSIONS.icedrop?.green || 25) * .6 + n('airfactory') * 12 + n('parkdome') * 5 + n('greatdome') * 10 + round(sum(s, 'green'))); };
Object.assign(questions, {
    flown: (s, id) => flown(s, id), launches: s => s.space?.launches || 0, losses: s => s.space?.losses || 0, insky: s => s.space?.sats.length || 0, aloft: s => Object.keys(s.space?.done || {}).reduce((n, id) => n + (MISSIONS[id]?.aloft || 0), 0), worlds: s => worlds(s).length, on: (s, body) => worldOf(s, body)?.people || 0, there: (s, body, what) => { const T = worldOf(s, body); return T ? count(s, what, T) : 0; }, stock: (s, body, g) => floor(worldOf(s, body)?.goods[g] || 0), lines: s => Object.keys(s.space?.lines || {}).length,
    breath: (s, body) => { const T = body ? worldOf(s, body) : worlds(s)[0]; return T ? breath(s, T) : 0; }, bond: (s, body) => { const l = worlds(s).filter(T => (!body || T.body === body) && !s.space.free[T.body]).map(T => bondNow(s, T)); return l.length ? min(...l) : body ? 0 : 100; }, freeworlds: s => Object.keys(s.space?.free || {}).length, green: s => s.space ? green(s) : 0, star: s => { const all = stars(s), S = all.find(x => x.id === space(s).target) || all[0]; return { name: S.name, planet: (S.planets.find(p => p.kind === 'ocean') || S.planets[0]).name }; },
    rocket: s => +!!s.space?.pad?.ready, byhand: s => Object.keys(s.space?.hand || {}).length, ships: s => (s.space?.ships || []).filter(q => q.kind !== 'supply' && q.kind !== 'ark').length
});
const each = (s, body) => worlds(s).filter(T => !body || body === 'all' || T.body === body), names = (s, body) => body === 'all' || !body ? 'every town on another world' : worldOf(s, body)?.name || `the town ${WORLDS[body]?.at || 'there'}`;
Object.assign(acts, {
    bond: { do: (s, e) => { for (const T of each(s, e.body)) (space(s).worlds[T.body] ||= { bond: 65, mem: [] }).mem.push({ by: e.by, why: e.why || 'What you did', t: s.t }); touch(s); }, says: (s, e) => `${e.by > 0 ? '+' : '−'}${Math.abs(e.by)} closeness with ${names(s, e.body)}` },
    freeworld: { do: (s, e) => { for (const T of each(s, e.body)) { space(s).free[T.body] = s.t; T.byself = true; remember(s, `${T.name} rules itself now. The ships still fly, both ways.`, 'flag'); news(s, { type: 'freeworld', town: T.id, icon: 'laws', text: `${T.name} rules itself now, and still trades with you.`, show: { tab: 'missions', world: T.body } }); } touch(s); }, says: (s, e) => `${names(s, e.body)} rules itself, and still trades with you` },
    fly: { do: (s, e) => { const M = MISSIONS[e.mission]; if (M && !(flown(s, M.id) && !again(M))) { space(s).launches++; ended(s, M, { payload: M.payload, stages: [], extras: [] }, { ok: true }); } }, says: (s, e) => `Others fly it for you: ${low(MISSIONS[e.mission]?.name || '')}` },
    sendhelp: { do: (s, e) => { for (const T of each(s, e.body)) T.goods[e.good] = max(T.goods[e.good] || 0, min(cap(s, T, e.good), (T.goods[e.good] || 0) + e.n)); touch(s); }, says: (s, e) => `+${e.n} ${GOODS[e.good]?.name.toLowerCase()} for ${names(s, e.body)}` },
    settlers: { do: (s, e) => { for (const T of each(s, e.body)) join(s, T, e.n, 'New settlers have landed.'); }, says: (s, e) => `${e.n} settlers for ${names(s, e.body)}` },
    breakdown: { do: (s, e) => { for (const T of each(s, e.body)) { (T.broken ||= {})[e.what] = { by: e.by ?? -.3, until: s.t + (e.for || 120) }; look(s, T); } touch(s); }, says: (s, e) => `${round(Math.abs(e.by ?? -.3) * 100)}% less ${e.what} for ${names(s, e.body)}, for ${span(e.for || 120)}` }
});

/* ---------- designs that a player keeps ---------- */

command('design', { act: (s, c) => { const S = space(s); if (c.design) S.designs[c.mission] = JSON.parse(JSON.stringify(c.design)); else delete S.designs[c.mission]; } });
command('keep', { can: s => space(s).drawer.length >= 12 ? [{ text: 'The drawer is full. Take one out first.' }] : [], act: (s, c) => { const S = space(s), d = { ...JSON.parse(JSON.stringify(c.design)), id: S.next++ }; S.drawer.unshift(d); return d; } });
command('forget', { act: (s, c) => { const S = space(s); S.drawer = S.drawer.filter(d => d.id !== c.id); } });
command('target', { act: (s, c) => { space(s).target = c.star; } });

/* ---------- the next step, for goals, for advice, and for the newcomer ---------- */

// What has to happen next for this mission: the same shape as howTo.
export function stepTo(s, id, g = {}, depth = 0) {
    const S = space(s), M = MISSIONS[id]; if (!M || S.done[id] && !(M.again && S.done[id] < (g.want || 1))) return null; const show = { tab: 'missions', mission: id }, on = (what, more) => A.howTo(s, { ...g, show: what, steps: null, done: false, ...more });
    const way = S.ships.find(q => q.mission === id && q.kind !== 'supply'); if (way) return { text: way.there ? 'The ship is there. Land it.' : 'It is on its way.', wait: way.there ? 0 : way.t1 - s.t, show, ...(way.there ? { cmd: { do: 'arrive', ship: way.id, how: 'crew' }, act: true } : {}) };
    if (S.pad) { const P = S.pad; if (P.ready) return { text: P.mission === id ? 'The rocket stands on the pad. Launch it.' : `Launch the rocket on the pad first: ${low(MISSIONS[P.mission].name)}.`, wait: 0, show: { tab: 'missions', mission: P.mission }, cmd: { do: 'launch', how: 'crew' }, act: true }; const need = padNeeds(s).sort((a, b) => b.wait - a.wait)[0]; return { text: need && need.wait > 60 ? `The rocket waits for ${Math.ceil(need.left)} ${GOODS[need.good].name.toLowerCase()}.` : 'The rocket is being built.', wait: need ? isFinite(need.wait) ? need.wait : 900 : 20, show: { tab: 'missions', mission: P.mission } }; }
    const no = whysNot(s, id)[0]; if (!no) return { text: `Build the rocket: ${low(M.name)}.`, wait: 0, show, cmd: { do: 'rocket', mission: id }, act: true }; if (no.first && depth < 6) return stepTo(s, no.first, {}, depth + 1); if (no.build) return on({ build: no.build }); if (no.tech) return on({ tech: no.tech }); return { text: no.text, wait: 600, show: no.show || show };
}
export function stepThere(s, body, S, g = {}) {
    const T = worldOf(s, body); if (!T) { const M = Object.values(MISSIONS).find(m => m.town === body); return M && stepTo(s, M.id, g); } const show = { tab: 'missions', world: body, build: S.build }; let kind = S.build; const x = shortOf(s, T); if (x?.bad && x.build) kind = x.build; if (!kind) { kind = nextThere(s, T); if (!kind || g.show && !g.show.build && !T.halt && homes(s, T) > T.people) return { text: T.halt ? T.halt.why : 'Settlers are on their way.', wait: 60, show }; }
    if (sites(T).some(p => (p.next || p).kind === kind)) return { text: `${BUILDS[kind].name}: being built on ${BODIES[body].name}.`, wait: 30, show }; if (!open(s, kind)) { const i = (OPENS[kind] || [])[0]; return i ? A.howTo(s, { ...g, show: { tech: i }, steps: null, done: false }) : { text: 'Your people do not know how yet.', wait: 600, show }; } const cmd = orderThere(s, T, kind), r = can(s, cmd); return r.ok ? { text: cmd.do === 'upgrade' ? `${T.name}: turn the ${low(build(place(T, cmd.place)).name)} into: ${low(BUILDS[kind].name)}.` : `${T.name}: build ${low(BUILDS[kind].name)}.`, wait: 0, show: { ...show, build: kind }, cmd, act: true } : { text: r.why[0].full ? r.why[0].text : `${T.name} waits for ships: ${r.why[0].text}`, wait: r.why[0].wait ?? 200, show: { ...show, build: kind }, why: r.why };
}
A.guides?.push((s, g) => g.show?.mission ? stepTo(s, g.show.mission, g) : g.show?.world ? stepThere(s, g.show.world, g.show, g) : null);
A.advisers.push((s, T, add) => {
    if (s.age < 7 || !s.space) return; const S = s.space, go = (label, show) => ({ do: { label, show } }); if (S.pad?.ready) add(1, 'rocket', `A rocket stands on the pad: ${low(MISSIONS[S.pad.mission].name)}.`, { why: 'Fly it yourself, or let the engineers do it.', ...go('To the pad', { tab: 'missions', mission: S.pad.mission }) }); const there = S.ships.find(q => q.there); if (there) add(0, 'there', `${MISSIONS[there.mission].name}: the ship has arrived.`, { why: 'Land it yourself, or wait a minute and the engineers do it.', ...go('To the ship', { tab: 'missions', mission: there.mission }) });
    if (!S.pad && !S.flying) { const M = missions(s).find(m => m.state === 'ready' && !m.n); if (M) add(2, 'mission', `You could fly: ${low(M.name)}.`, { why: `${gains(s, M)[0]?.text || M.says}.`, ...go('Show it', { tab: 'missions', mission: M.id }) }); }
    for (const W of worlds(s)) { const x = shortOf(s, W); if (x && !W.byself) add(x.bad ? 1 : 2, `world.${W.body}`, `${W.name}: ${low(x.why)}`, { why: x.build ? `This would help: ${low(BUILDS[x.build].name)}.` : 'Move people to the places that give it.', ...go(`Go to ${W.name}`, { tab: 'missions', world: W.body, build: x.build }) }); else if (!W.byself && !sites(W).length && s.t - (W.since || 0) > 200 && W.places.filter(p => !build(p).wild).length < 4) add(2, `lone.${W.body}`, `Nothing is being built in ${W.name}.`, { why: 'You can also tell them to build by themselves.', ...go(`Show ${W.name}`, { tab: 'missions', world: W.body }) }); }
});
habits.push((s, g) => { const w = g.show?.mission ? stepTo(s, g.show.mission, g) : g.show?.world ? stepThere(s, g.show.world, g.show, g) : null; return !!(w?.act && w.cmd && act(s, w.cmd).ok); });
// The two pages open when the first people look up.
everySecond(45, s => { if (s.age < 7 || s.flags.space && s.flags.missions || s.t % 5) return; space(s); if (count(s, 'launchpad') || sites(home(s)).some(p => p.kind === 'launchpad')) { s.flags.space = s.flags.missions = true; touch(s); } });
void costOf; void lack; void siteFor; void place; void goodsOf; void sqrt; void working;
