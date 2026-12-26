// What a people has made of itself: its calling, what it has vowed round the spring fires, and the marks that bad years have left (data/callings.js, data/marks.js).
//   s.calling   one of CALLINGS, or nothing yet
//   s.vows      { land: 'all', … }: the answer to each vow
//   a place with `mark: 'wolves'` is a mark; once it is made good its kind is `memorial`
import { CALLINGS, VOWS, promise } from '../data/callings.js';
import { MARKS } from '../data/marks.js';
import { YEAR, act, command, everySecond, news, remember, season, source, touch } from './core.js';
import { acts, happen, inTrial } from './story.js';
import { MID } from './land.js';
import { assign, build, buildTime, cap, count, finish, home, homes, join, missing, place, siteProblem, sites } from './town.js';
import { closed, next } from './research.js';
import { advisers } from './advice.js';
import { habits } from './bot.js';
import { aftermath } from './dangers.js';
import { fading } from './ways.js';
import { roll } from './rng.js';

export const calling = s => CALLINGS[s.calling] || null;
const LAST = 2;     // the ages in which people take a calling and make vows

/* ---------- the calling ---------- */

acts.calling = {
    do(s, e) {
        const C = CALLINGS[e.id]; if (!C || s.calling) return; s.calling = e.id; s.tech.queue = s.tech.queue.filter(id => !closed(s, id)); if (closed(s, s.tech.now)) { s.tech.spare = (s.tech.spare || 0) + (s.tech.got[s.tech.now] || 0); delete s.tech.got[s.tech.now]; s.tech.now = null; }
        remember(s, `By the fire they said: we are the ${C.name.toLowerCase()}. ${C.says}`, C.icon); news(s, { type: 'calling', id: e.id }); next(s); assign(s, home(s));
    },
    means: (s, e) => CALLINGS[e.id].does.map(([key, by]) => ({ key, by }))
};
source(s => calling(s) ? calling(s).does.map(([key, by]) => ({ key, by: fading(s, by), why: calling(s).name })) : []);
// What standing buildings do for the whole town (`does` of a building).
source(s => home(s).places.filter(p => p.built >= 1 && build(p).does).flatMap(p => build(p).does.map(([key, by]) => ({ key, by, why: build(p).name }))));

// River: every landing is a group of traders as well.
source(s => s.calling === 'river' && s.flags.trade ? [{ key: 'carriers', by: count(s, 'harbour'), why: 'Your landings' }].filter(e => e.by) : []);
// Fire: whoever has wood enough need not wait for the builders.
export const rushCost = (s, p) => ({ wood: Math.max(5, Math.round((1 - (p.next ? p.next.done : p.built)) * buildTime(s, (p.next || p).kind) * .8)) });
command('rush', {
    can: (s, c) => { const T = home(s), p = place(T, c.place); return s.calling !== 'fire' ? [{ text: 'Only the fire people can do that.' }] : !p || !sites(T).includes(p) || build(p.next || p).wonder ? [{ text: 'Nothing is being built here that fire could help with.' }] : missing(s, T, rushCost(s, p)); },
    act: (s, c) => { const T = home(s), p = place(T, c.place); T.goods.wood -= rushCost(s, p).wood; finish(s, T, p); assign(s, T); }
});
// Field: a full harvest draws people.
everySecond(48, s => { if (s.calling !== 'field' || s.t % YEAR !== 180 || s.over) return; const T = home(s), n = Math.min(2, homes(s, T) - T.people); if (n > 0 && T.goods.food >= cap(s, T, 'food') * .7) join(s, T, n, 'The harvest was full, and two families have come to stay.'); });
// Spear: what they were ready for makes them stronger.
aftermath.push((s, D, ready) => { if (!ready || s.calling !== 'spear') return; const by = s.age === 1 ? 4 : 9; s.lasting.push({ key: 'guard', by, why: 'What we stood up to' }, { key: 'strength', by: .04, why: 'What we stood up to' }); touch(s); });

/* ---------- the vows ---------- */

export const vows = s => Object.entries(s.vows || {}).filter(([v, a]) => VOWS[v]?.answers[a]).map(([v, a]) => ({ id: v, ...VOWS[v], answer: a, ...VOWS[v].answers[a], title: VOWS[v].title }));
source(s => Object.entries(s.vows || {}).flatMap(([v, a]) => promise(v, a).map(e => ({ ...e, by: fading(s, e.by), why: VOWS[v].answers[a].label }))));
acts.vow = {
    do(s, e) { const a = VOWS[e.vow]?.answers[e.id]; if (!a) return; (s.vows ||= {})[e.vow] = e.id; for (const k of a.open || []) s.open[k] = true; if (a.flag) s.flags[a.flag] = true; remember(s, `${VOWS[e.vow].title} ${a.label}. ${a.says}`, 'fire'); touch(s); assign(s, home(s)); },
    means: (s, e) => promise(e.vow, e.id)
};
export const nextVow = s => s.age > LAST ? null : Object.keys(VOWS).find(id => VOWS[id].age === s.age && !(s.vows || {})[id] && (!VOWS[id].of || VOWS[id].of === s.calling) && s.story.chapter >= VOWS[id].chapter) || null;
everySecond(45, s => {
    if (s.over || s.t % 2 || s.story.event || inTrial(s)) return; if (!s.calling && s.age === 1 && s.t >= YEAR && s.story.chapter > 0) return happen(s, 'calling');
    const id = season(s) === 0 && nextVow(s); if (id) happen(s, 'vow', { vow: id });
});

/* ---------- the marks ---------- */

export const marks = s => home(s).places.filter(p => MARKS[p.mark]);
const open = p => p.kind !== 'memorial';
source(s => marks(s).flatMap(p => (open(p) ? MARKS[p.mark].does : MARKS[p.mark].gift).map(([key, by]) => ({ key, by, why: MARKS[p.mark].name }))));
// Somewhere at the edge of the town, where nothing stands.
function leaveMark(s, id) {
    const M = MARKS[id], T = home(s), old = T.places.find(p => p.mark === id); if (!M) return; s.tally.marks = (s.tally.marks || 0) + 1; if (old) { old.kind = M.kind; touch(s); return; }
    for (let i = 0; i < 160; i++) { const a = roll(s) * 6.283, r = 9 + i * .12, x = Math.round(MID + Math.cos(a) * r), z = Math.round(MID + Math.sin(a) * r); if (siteProblem(s, T, M.kind, x, z)) continue; T.places.push({ id: T.nextId++, kind: M.kind, mark: id, x, z, turn: 0, work: 0, want: null, built: 1, fed: 1 }); touch(s); return; }
}
aftermath.push((s, D, ready) => { if (!ready) leaveMark(s, D.id); });
acts.mark = { do: (s, e) => leaveMark(s, e.id), says: (s, e) => `It leaves a mark: ${MARKS[e.id].name.toLowerCase()}` };
export const mendCost = p => MARKS[p.mark].mend;
command('mend', {
    can: (s, c) => { const T = home(s), p = place(T, c.place); return !p || !MARKS[p.mark] || !open(p) ? [{ text: 'There is nothing to make good here.' }] : missing(s, T, mendCost(p)); },
    act: (s, c) => { const T = home(s), p = place(T, c.place), M = MARKS[p.mark]; for (const [g, n] of Object.entries(M.mend)) T.goods[g] -= n; p.kind = 'memorial'; s.tally.mended = (s.tally.mended || 0) + 1; remember(s, `${M.label}. ${M.then}`, 'check'); news(s, { type: 'healed', place: p.id, text: M.then }); assign(s, T); }
});
advisers.push((s, T, add) => { const p = marks(s).find(p => open(p) && Object.entries(mendCost(p)).every(([g, n]) => T.goods[g] >= n)); if (p) add(1, `mark.${p.mark}`, `${MARKS[p.mark].name}: you could make it good.`, { why: MARKS[p.mark].says, do: { label: 'Show it', show: { place: p.id } } }); });
habits.push(s => { const p = marks(s).find(open); return !!p && act(s, { do: 'mend', place: p.id }).ok; });
