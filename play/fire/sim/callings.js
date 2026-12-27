// What a people has made of itself: its calling, what it has vowed round the spring fires, and the marks that bad years have left (data/callings.js, data/marks.js).
//   s.calling   one of CALLINGS, or nothing yet
//   s.vows      { land: 'all', … }: the answer to each vow
//   a place with `mark: 'wolves'` is a mark; once it is made good its kind is `memorial`
import { nowGoods } from '../data/index.js';
import { CALLINGS, VOWS, binds, promise } from '../data/callings.js';
import { MARKS } from '../data/marks.js';
import { here } from './words.js';
import { YEAR, act, command, everySecond, news, remember, season, source, touch } from './core.js';
import { acts, apply, happen, inTrial } from './story.js';
import { MID } from './land.js';
import { assign, build, buildTime, cap, count, finish, home, homes, join, missing, place, siteProblem, sites } from './town.js';
import { closed, next } from './research.js';
import { advisers } from './advice.js';
import { habits } from './bot.js';
import { aftermath } from './dangers.js';
import { fading } from './ways.js';
import { roll } from './rng.js';

export const calling = s => CALLINGS[s.calling] || null;

/* ---------- the calling ---------- */

export const begun = [];        // other parts that have something to do when it is chosen: fn(s)

acts.calling = {
    do(s, e) {
        const C = CALLINGS[e.id]; if (!C || s.calling) return; s.calling = e.id; s.tech.queue = s.tech.queue.filter(id => !closed(s, id)); if (closed(s, s.tech.now)) { s.tech.spare = (s.tech.spare || 0) + (s.tech.got[s.tech.now] || 0); delete s.tech.got[s.tech.now]; s.tech.now = null; }
        remember(s, `By the fire they said: we are the ${C.name.toLowerCase()}. ${C.says}`, C.icon); for (const f of begun) f(s); news(s, { type: 'calling', id: e.id, place: s.begin?.place }); next(s); assign(s, home(s));
    }
};
source(s => calling(s) ? calling(s).does.map(([key, by]) => ({ key, by: fading(s, by), why: calling(s).name })) : []);
// What standing buildings do for the whole town (`does` of a building).
source(s => home(s).places.filter(p => p.built >= 1 && build(p).does).flatMap(p => build(p).does.map(([key, by]) => ({ key, by, why: build(p).name }))));

// River: every landing is a group of traders as well.
source(s => s.calling === 'river' && s.flags.trade ? [{ key: 'carriers', by: count(s, 'harbour'), why: 'Your landings' }].filter(e => e.by) : []);
// Fire: whoever has wood enough need not wait for the builders.
export const canRush = (s, p) => s.calling === 'fire' && !build(p.next || p).wonder;
export const rushCost = (s, p) => nowGoods({ wood: s.begin?.free ? 0 : Math.max(5, Math.round((1 - (p.next ? p.next.done : p.built)) * buildTime(s, (p.next || p).kind) * .8)) }, s.age);
command('rush', {
    can: (s, c) => { const T = home(s), p = place(T, c.place); return !p || !sites(T).includes(p) || !canRush(s, p) ? [{ text: 'Fire cannot help here.' }] : missing(s, T, rushCost(s, p)); },
    act: (s, c) => { const T = home(s), p = place(T, c.place), cost = rushCost(s, p); for (const g in cost) T.goods[g] -= cost[g]; if (s.begin) s.begin.free = false; s.tally.rushed = (s.tally.rushed || 0) + 1; finish(s, T, p); assign(s, T); }
});
// Field: a full harvest draws people.
everySecond(48, s => { if (s.calling !== 'field' || s.t % YEAR !== 180 || s.over || s.begin?.harvest === s.t) return; const T = home(s), n = Math.min(2, homes(s, T) - T.people); if (n > 0 && T.goods.food >= cap(s, T, 'food') * .7) join(s, T, n, `The harvest was full, and ${n > 1 ? 'two families have' : 'a family has'} come to stay.`); });
// Star: they see enough in one thing.
source(s => s.calling === 'star' ? [{ key: 'enough', by: -1, why: 'Your watchers' }] : []);
// Spear: what they were ready for makes them stronger.
aftermath.push((s, D, ready) => { if (ready && s.calling === 'spear') apply(s, [{ key: 'guard', by: s.age === 1 ? 4 : 9, why: 'What we stood up to' }, { key: 'strength', by: .04, why: 'What we stood up to' }]); });

/* ---------- the vows ---------- */

export const vows = s => Object.entries(s.vows).map(([v, a]) => ({ id: v, title: here(s, VOWS[v]).title, ...here(s, VOWS[v]).answers[a] }));
source(s => vows(s).flatMap(v => v.does.map(([key, by]) => ({ key, by: fading(s, by), why: v.label }))));
acts.vow = {
    do(s, e) { const V = here(s, VOWS[e.vow]), a = V?.answers[e.id]; if (!a) return; s.vows[e.vow] = e.id; for (const k of a.open || []) s.open[k] = true; if (a.flag) s.flags[a.flag] = true; remember(s, `${V.title}${/\?$/.test(V.title) ? '' : ':'} ${a.label}. ${a.says}`, 'fire'); touch(s); assign(s, home(s)); },
    means: (s, e) => promise(e.vow, e.id)
};
export const nextVow = s => !binds(s) ? null : Object.keys(VOWS).find(id => VOWS[id].age === s.age && !s.vows[id] && (!VOWS[id].own || VOWS[id].own === s.calling) && s.story.chapter >= VOWS[id].chapter && (!VOWS[id].tech || s.tech.done[VOWS[id].tech])) || null;
// The vow that is only this people's does not wait for spring, or it might never come: it is made in the first quiet minute of its chapter, or in the next age if the age has turned over it.
const quiet = s => s.t - Math.max(0, ...Object.values(s.story.seen)) >= (s.age === 1 && s.story.chapter > 4 ? 8 : 60);
const ownVow = s => !binds(s) || s.story.closed || !quiet(s) ? null : Object.keys(VOWS).find(id => { const V = VOWS[id]; return V.own === s.calling && V.own && !s.vows[id] && (V.age < s.age ? s.t - s.story.turned[s.age] > 240 : V.age === s.age && s.story.chapter >= V.chapter && (!V.tech || s.tech.done[V.tech])); }) || null;
everySecond(45, s => {
    if (s.over || s.t % 2 || s.story.event || inTrial(s)) return; if (!s.calling && s.age === 1 && s.t >= YEAR && s.story.chapter > 0) return happen(s, 'calling');
    const id = s.t % 4 === 0 && ownVow(s) || season(s) === 0 && !(s.t - s.story.seen.vow < 45) && nextVow(s); if (id) happen(s, 'vow', { vow: id });
});

/* ---------- the marks ---------- */

export const marks = s => home(s).places.filter(p => MARKS[p.mark]);
const open = p => p.kind !== 'memorial';
source(s => marks(s).flatMap(p => (open(p) ? MARKS[p.mark].does : MARKS[p.mark].gift).map(([key, by]) => ({ key, by, why: here(s, MARKS[p.mark]).name }))));
// Somewhere at the edge of the town, where nothing stands, and never at the water: that is where landings go.
export function leaveMark(s, id) {
    const M = MARKS[id], T = home(s), old = T.places.find(p => p.mark === id), more = () => { s.tally.marks = (s.tally.marks || 0) + 1; touch(s); }; if (old) { if (!open(old)) { old.kind = M.kind; more(); } return; }
    for (let i = 0; i < 160; i++) { const a = roll(s) * 6.283, r = 9 + i * .12, x = Math.round(MID + Math.cos(a) * r), z = Math.round(MID + Math.sin(a) * r); if (siteProblem(s, T, M.kind, x, z) || !siteProblem(s, T, 'canoes', x, z)) continue; T.places.push({ id: T.nextId++, kind: M.kind, mark: id, x, z, turn: 0, work: 0, want: null, built: 1, fed: 1 }); more(); return; }
}
aftermath.push((s, D, ready) => { if (!ready) leaveMark(s, D.id); });
// In the goods of today: hides become cloth, bricks become stone.
export const mendCost = (s, p) => nowGoods(MARKS[p.mark].mend, s.age);
command('mend', {
    can: (s, c) => { const T = home(s), p = place(T, c.place); return !p || !MARKS[p.mark] || !open(p) ? [{ text: 'There is nothing to make good here.' }] : missing(s, T, mendCost(s, p)); },
    act: (s, c) => { const T = home(s), p = place(T, c.place), M = here(s, MARKS[p.mark]), cost = mendCost(s, p); for (const g in cost) T.goods[g] -= cost[g]; p.kind = 'memorial'; s.tally.mended = (s.tally.mended || 0) + 1; remember(s, `${M.label}. ${M.then}`, 'check'); news(s, { type: 'healed', place: p.id, text: M.then }); assign(s, T); }
});
advisers.push((s, T, add) => { const p = marks(s).find(p => open(p) && !missing(s, T, mendCost(s, p)).length); if (p) add(1, `mark.${p.mark}`, `${here(s, MARKS[p.mark]).name}: you could make it good.`, { why: here(s, MARKS[p.mark]).says, do: { label: 'Show me', show: { place: p.id } } }); });
habits.push(s => { const p = marks(s).find(open); return !!p && act(s, { do: 'mend', place: p.id }).ok; });
