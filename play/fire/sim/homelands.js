// What the land itself decides, in the first two ages (words, looks and landmarks in data/homelands.js): seasons of its own, a river that comes high or stays low, and the ring of posts.
//   river(s, year)   0 low, 1 as always, 2 high. It belongs to the seed, so nothing is kept in the state
//   s.flags.land_…   what has been explained once
import { BUILDS, CHAPTERS, TECHS } from '../data/index.js';
import { DANGERS } from '../data/dangers.js';
import { homeland } from '../data/homelands.js';
import { CALLINGS } from '../data/callings.js';
import { SEASON, YEAR, everySecond, news, plural, season, source, touch } from './core.js';
import { build, count, home, landed, neighbours, slots, working } from './town.js';
import { advisers } from './advice.js';
import { questions } from './ask.js';
import { hash } from './rng.js';

const lives = (s, land) => s.age < 3 && s.world?.home === land, yearOf = t => Math.floor(t / YEAR), pc = by => `${Math.round(Math.abs(by) * 100)}%`;

/* ---------- the river ---------- */

export const LEVEL = [.6, 1, 1.4], REST = 1.25, luck = (s, y) => y < 1 ? .5 : hash(s.seed, y, 417);
// The first year is an ordinary one, and never two low ones after each other.
export const river = (s, y = yearOf(s.t)) => luck(s, y) < .3 ? luck(s, y - 1) < .3 ? 1 : 0 : luck(s, y) < .68 ? 1 : 2;
// Do they know already how this year's harvest will be?
export const foreseen = s => season(s) > 1 || count(s, 'bankmark') > 0;
questions.river = s => lives(s, 'nilevalley') ? river(s) : 1;
// A dry year comes only when the river is low, and a flood that breaks things only when it is high.
for (const [id, level] of [['dryyear', 0], ['flood', 2]]) { const D = DANGERS[id], may = D?.when; if (D) D.when = (s, q) => (!may || may(s, q)) && (!lives(s, 'nilevalley') || river(s, yearOf(s.t) + (D.season > season(s) ? 0 : 1)) === level); }

/* ---------- the ring of posts ---------- */

const middle = p => { const [w, d] = build(p).size; return [p.x + w / 2, p.z + d / 2]; }, ring = s => lives(s, 'upprhine') && home(s).places.find(p => p.kind === 'postring' && working(p));
export const RADIUS = BUILDS.postring.radius, OUTSIDE = .12, within = (r, p) => { const [a, b] = middle(r), [c, d] = middle(p); return Math.hypot(a - c, b - d) <= RADIUS; };
export const inRing = (s, p) => { const r = ring(s); return !!r && within(r, p); };
// A danger that comes upon something inside goes past it.
export const spared = (s, p) => { s.tally.spared = (s.tally.spared || 0) + 1; news(s, { type: 'homeland', icon: 'ring', text: `It stops at the ring of posts. ${build(p).name}: not a scratch.` }); };

/* ---------- what it does to a place of work ---------- */

const WORK = {
    nilevalley(s, T, p, q) {
        const B = build(p), farm = B.line === 'farm', out = []; if (farm && q < 3 && neighbours(T, p, 'by').some(n => n.water)) out.push(q ? { times: REST, why: 'Rested in the flood' } : { times: .1, why: 'The flood: this field rests' });
        if (q > 1 && (farm || B.line === 'fish' || B.line === 'harbour') && river(s) !== 1 && foreseen(s)) out.push({ times: LEVEL[river(s)], why: river(s) ? 'A high river this year' : 'A low river this year' }); return out;
    },
    tworivers: (s, T, p, q) => q ? null : ['fish', 'harbour'].includes(build(p).line) ? [{ times: 1.5, why: 'High water' }] : null,
    upprhine(s, T, p, q) { if (!build(p).slots) return null; const out = q === 1 ? [{ times: 1.15, why: 'The long days' }] : [], r = ring(s); if (r && !within(r, p)) out.push({ by: OUTSIDE, why: 'Outside the ring of posts' }); return out; }
};
landed.push((s, T, p, q) => s.age < 3 && !T.id ? WORK[s.world?.home]?.(s, T, p, q) : null);
source(s => lives(s, 'upprhine') ? [{ key: 'cold', by: .25, why: 'Hard winters here' }] : []);

/* ---------- what is told, once or every year ---------- */

const said = (s, id) => { const was = s.flags[`land_${id}`]; s.flags[`land_${id}`] = true; return !was; };
const forecast = r => r === 1 ? 'An ordinary river this year, and an ordinary harvest.' : `The river ${r ? 'comes high' : 'stays low'} this year: ${pc(LEVEL[r] - 1)} ${r ? 'more' : 'less'} from fields and fishing at harvest.`;
const TELL = {
    nilevalley(s, q) { if (q === 0 && count(s, 'bankmark')) return forecast(river(s)); if (q === 0 && count(s, 'farm') && said(s, 'flood')) return 'The flood. Fields by the river rest now, and give a quarter more afterwards.'; if (q === 2 && !count(s, 'bankmark') && river(s) !== 1) return `The river ${river(s) ? 'came high' : 'stayed low'} this year. Fields and fishing bring ${pc(LEVEL[river(s)] - 1)} ${river(s) ? 'more' : 'less'}. Nobody saw it coming.`; return ''; },
    tworivers: (s, q) => q === 0 && said(s, 'water') ? 'High water. Until summer every fisher brings half as much again.' : '',
    upprhine: (s, q) => q === 1 && said(s, 'days') ? 'The long days. Until autumn everyone gets 15% more done.' : q === 3 && said(s, 'cold') ? 'The hard winter. Fires eat a quarter more wood here.' : ''
};
everySecond(47, s => {
    const H = s.age < 3 && homeland(s); if (!H?.mark || s.over || s.t % 10) return; if (!s.open[H.mark] && s.tech.done[BUILDS[H.mark].by]) { s.open[H.mark] = true; touch(s); } // a game from before there were landmarks
    if (s.t % SEASON || s.hold) return; const text = TELL[s.world.home](s, season(s)); if (text) news(s, { type: 'homeland', text, icon: s.world.home === 'upprhine' ? season(s) === 1 ? 'summer' : 'winter' : 'water', show: count(s, 'bankmark') ? { kind: 'bankmark' } : null });
});
// What lies inside a ring at this place, and how many places of work outside.
export const around = (s, r) => { const all = home(s).places.filter(p => working(p) && !p.hidden && !build(p).ring && p.kind !== 'postring'); return { inside: all.filter(p => !build(p).wild && within(r, p)).length, outside: all.filter(p => slots(s, p) && !within(r, p)).length }; };
// The river of this year, for the card of the mark: [sign, words].
export const ruleOf = (s, kind) => kind === 'bankmark' ? [['water', count(s, 'bankmark') ? forecast(river(s)) : 'Tells you two seasons ahead: up to 40% more, or 40% less']] : kind === 'postring' ? ring(s) ? (n => [['guard', `Inside now: ${plural(n.inside, 'building')}`], ['tools', `Outside: ${plural(n.outside, 'place')} of work, +${pc(OUTSIDE)}`]])(around(s, ring(s))) : [['guard', 'Nothing inside its circle breaks'], ['tools', `Work outside it: +${pc(OUTSIDE)}`]] : [];
advisers.push((s, T, add) => {
    if (T.id || !lives(s, 'nilevalley') || season(s) > 1 || !count(s, 'bankmark')) return; const r = river(s); if (r === 0) add(1, 'lowriver', 'The river stays low this year.', { why: `Put food by now. The harvest brings ${pc(LEVEL[0] - 1)} less.`, do: { label: 'Show food', show: { good: 'food' } } }); else if (r === 2) add(2, 'highriver', 'A rich harvest is coming.', { why: `${pc(LEVEL[2] - 1)} more from fields and fishing. Make room for it.`, do: { label: 'Build more room', show: { line: 'store' } } });
});

/* ---------- names ---------- */

// Some buildings are called by another name in a land of its own. The names stand in the one table of buildings, so this is done whenever a game begins or is opened.
const plain = [], put = (o, more) => { if (!o) return; plain.push([o, Object.fromEntries(Object.keys(more).map(k => [k, o[k]]))]); Object.assign(o, more); };
export function dress(s) {
    for (const [o, was] of plain.splice(0)) Object.assign(o, was); if (s.age < 3 && s.towns[0].site?.river === false) put(CALLINGS.river, { name: 'Sea people', short: 'Sea' }); const H = s.age < 3 && homeland(s) || {}, goals = Object.values(CHAPTERS).flat().flatMap(c => c.goals);
    for (const k in H.names) put(BUILDS[k], { name: H.names[k][0], says: H.names[k][1] }); for (const id in H.goals) put(goals.find(g => g.id === id), { text: H.goals[id] }); for (const id in H.tips) put(TECHS[id]?.insight, { text: H.tips[id] });
}
