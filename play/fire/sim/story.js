// The thread through the game: chapters with goals, things that happen, the great trial of each age, and the turn to the next.
import { AGES, BUILDS, CHAPTERS, EVENTS, GOODS, LEANINGS, STORY, TECHS, TRADITIONS, goodsOf } from '../data/index.js';
import { CALLINGS } from '../data/callings.js';
import { BEGIN } from '../data/begin.js';
import { YEAR, act, clamp, command, everySecond, kept, lasting, lower, news, remember, source, touch } from './core.js';
import { assign, cap, home, join, leave, shut } from './town.js';
import { INSIGHT, closed, learn } from './research.js';
import { roll, weighted } from './rng.js';
import { ask } from './ask.js';
import { free, gated, little, nextUp, noteOnly, waits } from './stops.js';
import { grownOld, here, longAgo } from './words.js';
import { paid } from './share.js';

/* ---------- what an answer or a reward does, as data, so that it can also be told ---------- */
// { good, add } · { good, share: a part of the store, see share.js } · { people } · { ideas } · { tech } · { insight: tech } · { key, by, for, why } (for: seconds; none: for good) · { flag, not } · { lean, by } · { trust: 'met' | id, by } · { say } · { call: name, … } (see `acts`)
export const acts = {};         // other parts of the rules add what they can do: acts.raid = { do: (s, e) => …, says: (s, e) => 'text' }, or means: (s, e) => the effects it stands for
// What is given for work that this people never does goes to the work that it does instead: no black mud for hunters.
const OWN = { river: 'fish', fire: 'wood', field: 'farm', spear: 'hunt', star: 'learn' }, never = kept((s, line) => !Object.values(BUILDS).some(b => b.line === line && !b.wild && b.age <= s.age && !shut(s, b.id)));
const meant = (s, e) => { const line = s.age <= 2 && s.calling && e.key?.startsWith('make@') && e.key.slice(5); return line && !BUILDS[line] && never(s, line) && !Object.values(BUILDS).some(b => b.line === line && b.wild) ? { ...e, key: `make@${OWN[s.calling]}` } : e; };
export function apply(s, effects) {
    const T = home(s); for (const e of paid(s, effects).map(e => meant(s, e))) {
        if (e.call) { acts[e.call]?.do(s, e); if (e.say) remember(s, e.say, e.icon); continue; } // what is called reads the other fields itself: { call: 'theywar', people: 'oru' }
        if (e.good) T.goods[e.good] = clamp((T.goods[e.good] || 0) + e.add, 0, Math.max(cap(s, T, e.good), T.goods[e.good] || 0)); else if (e.people) e.people > 0 ? join(s, T, e.people, e.why) : leave(s, T, -e.people, e.why || 'Lost'); else if (e.ideas) s.tech.spare = (s.tech.spare || 0) + e.ideas; else if (e.tech) learn(s, e.tech, e.why); else if (e.insight) s.tech.insight[e.insight] ||= s.t; else if (e.key) e.for ? lasting(s, e.key, e.by, e.for, e.why) : s.lasting.push({ key: e.key, by: e.by, why: e.why });
        else if (e.flag) s.flags[e.flag] = !e.not; else if (e.lean) s.lean[e.lean] = (s.lean[e.lean] || 0) + e.by; else if (e.trust) for (const p of s.peoples) if (p.met && (e.trust === 'met' || p.id === e.trust)) p.memory.push({ by: e.by, why: e.why || 'What you did', t: s.t }); if (e.say) remember(s, e.say, e.icon);
    } touch(s);
}
source(s => s.lasting);
const NAMES = { spirits: 'spirits', grow: 'growth', ideas: 'ideas', store: 'storage', cost: 'building costs', buildtime: 'building time', strength: 'strength', carriers: 'traders', trust: 'trust', eat: 'food eaten', cold: 'winter fires', winterfood: 'winter food', guard: 'safety', health: 'health', crews: 'building crews' }, POINTS = new Set(['spirits', 'guard', 'health', 'carriers', 'crews', 'trust', 'reach', 'ships', 'homes', 'laws', 'envoys', 'scouts']);
export const keyName = key => { const b = key.split(/[.@]/)[1]; if (b && BUILDS[b]) return key.startsWith('slots') ? `room to work: ${BUILDS[b].name}` : `${BUILDS[b].name}`; if (b && GOODS[b]) return key.startsWith('store') ? `room for ${GOODS[b].name.toLowerCase()}` : GOODS[b].name.toLowerCase(); return NAMES[key] || KEYNAMES[key] || key; };
export const KEYNAMES = {};     // other parts add names for their own keys
export const amount = (key, by) => POINTS.has(key) || /^(slots|limit|homes)/.test(key) ? `${by > 0 ? '+' : '−'}${Math.abs(by)}` : `${by > 0 ? '+' : '−'}${Math.round(Math.abs(by) * 100)}%`;
const span = t => { const n = Math.round(t / YEAR * 2) / 2; return n === 1 ? 'a year' : n === 1.5 ? 'a year and a half' : `${n} years`; };
// Every effect in plain words: [{ text, good: true | false | null }].
export const tell = (s, effects) => paid(s, effects).map(e => meant(s, e)).flatMap(e => {
    if (e.call) { const a = acts[e.call]; if (a?.means) return tell(s, a.means(s, e)); const t = a?.says?.(s, e); return t ? { text: t, good: e.nice ?? null, sign: e.call } : null; }
    if (e.good) return { text: `${e.add > 0 ? '+' : '−'}${Math.abs(Math.round(e.add))} ${GOODS[e.good].name.toLowerCase()}`, good: e.add > 0, sign: e.good, pays: e.add < 0 }; if (e.people) return { text: `${e.people > 0 ? '+' : '−'}${Math.abs(e.people)} ${Math.abs(e.people) === 1 ? 'person' : 'people'}`, good: e.people > 0, sign: 'people' }; if (e.ideas) return { text: `+${e.ideas} ideas`, good: true, sign: 'idea' }; if (e.tech) return { text: `Learn ${TECHS[e.tech].name}`, good: true, sign: 'idea' }; if (e.insight) return { text: `${TECHS[e.insight].name}: ${INSIGHT * 100}% fewer ideas`, good: true, sign: 'idea' };
    if (e.key) { const bad = /^(cost|idea@|buildtime|eat|cold|use|upkeep|risk|unrest|launchcost|missionrisk)/.test(e.key) ? e.by > 0 : e.by < 0; return { text: `${amount(e.key, e.by)} ${keyName(e.key)}${e.for ? ` for ${e.for >= YEAR ? span(e.for) : 'a season or so'}` : ''}`, good: !bad, key: e.key, by: e.by, span: e.for ? ` for ${e.for >= YEAR ? span(e.for) : 'a season or so'}` : '' }; } if (e.trust) return { text: `${e.by > 0 ? '+' : '−'}${Math.abs(e.by)} trust ${e.trust === 'met' ? 'with everyone you know' : `with ${s.peoples.some(p => p.id === e.trust) ? `the ${s.peoples.find(p => p.id === e.trust).name}` : 'them'}`}`, good: e.by > 0, sign: 'peoples' }; return null;
}).filter(Boolean);

/* ---------- chapters and goals ---------- */

// A chapter is told the way of the people it is about (`as`), with the goals that are theirs: `own` is for one calling only, `skip` for all but some, and nobody is asked for what is shut to them.
const theirs = (s, x) => !x.own || x.own === s.calling, asks = (s, g) => theirs(s, g) && !g.skip?.includes(s.calling) && !(g.show?.build && shut(s, g.show.build)) && !(g.show?.tech && closed(s, g.show.tech));
// What a people does first of all stands before the goals of the chapter in which it chose what it is, and what is left of it goes along into the next.
const firsts = (s, c, i) => s.begin && s.age === 1 && i === s.story.chapter ? (BEGIN[s.calling]?.goals || []).filter(g => (s.begin.ch === i || !s.story.goals[g.id]) && !c.goals.some(x => x.id === g.id)) : [];
export const chapters = kept(s => CHAPTERS[s.age].map(c => here(s, c)).map((c, i) => { const w = c.told?.(s); return { ...c, ...c.as?.[s.calling], ...w, goals: [...firsts(s, c, i).map(g => here(s, g)), ...c.goals.filter(g => asks(s, g)).map(g => ({ ...g, ...w?.goals[g.id] }))] }; })), chapter = s => chapters(s)[s.story.chapter] || null;
// The ideas that an age asks for.
export const keysOf = s => CALLINGS[s.calling]?.keys[s.age] || AGES[s.age - 1].keys;
// The great trial of an age, or a winter that is held for it: nothing else begins then.
export const inTrial = s => !!s.hold || !!chapter(s)?.trial;
export const goalState = (s, g) => { const [have, want] = g.is(s, ask(s)); return { ...g, have: Math.min(have, want), want, done: !!s.story.goals[g.id] || have >= want }; };
// Every goal of the chapter we are in, and which of them count right now (some wait for another).
const counts = (s, g) => (!g.after || s.story.goals[g.after] || !chapter(s).goals.some(x => x.id === g.after)) && (!g.if || g.if(s, ask(s)));
export const goals = s => (chapter(s)?.goals || []).filter(g => counts(s, g)).map(g => goalState(s, g));
// The goals of this chapter that this people will meet: without those of ways it did not take, and without the ones that are only extra.
export const goalsHere = s => (chapter(s)?.goals || []).filter(g => !g.extra && (s.story.goals[g.id] || !g.if || g.if(s, ask(s))));
export const openThings = s => { const c = chapters(s), out = new Set(); for (let a = 1; a < s.age; a++) for (const ch of CHAPTERS[a]) for (const x of ch.opens || []) out.add(x); for (let i = 0; i <= Math.min(s.story.chapter, c.length - 1); i++) for (const x of c[i].opens || []) out.add(x); return out; };
export const opened = kept(openThings);
everySecond(40, s => {
    if (s.t % 2) return; const c = chapter(s); if (!c) return;
    for (const g of c.goals) { if (s.story.goals[g.id] || !counts(s, g)) continue; const [have, want] = g.is(s, ask(s)); if (have >= want) { s.story.goals[g.id] = s.t; apply(s, g.pay); news(s, { type: 'goal', goal: g.id, text: g.text, pay: tell(s, g.pay) }); touch(s); } }
    if (c.starts && !s.story.seen[c.starts] && !s.story.event && (EVENTS[c.starts]?.when?.(s, ask(s)) ?? true)) return happen(s, c.starts);
    if (c.goals.every(g => g.extra || s.story.goals[g.id] || !counts(s, g) && !g.after)) { apply(s, c.pay); if (c.done) remember(s, typeof c.done === 'function' ? c.done(s) : c.done, 'chapter'); news(s, { type: 'chapter', chapter: c.id, name: c.name, pay: tell(s, c.pay) }); s.story.chapter++; const n = chapter(s); if (n) news(s, { type: 'nextchapter', chapter: n.id, name: n.name }); touch(s); }
});

/* ---------- things that happen ---------- */

export const fits = (s, e) => (!e.once || !s.story.seen[e.id]) && (!s.story.seen[e.id] || s.t - s.story.seen[e.id] > (e.again || YEAR * 6)) && (!e.chapter || (s.story.chapter >= e.chapter[0] && s.story.chapter <= (e.chapter[1] ?? 99))) && theirs(s, e) && !e.not?.some(id => s.story.seen[id]) && (!e.when || e.when(s, ask(s)));
// An answer with `if` is only for those who could do it. What was answered long ago is still known by its number.
const offered = (s, e, all) => all?.some(p => p.if) ? all.map((p, n) => ({ ...p, n })).filter(p => !p.if || e.pick !== undefined || p.if(s, ask(s))) : all;
export const showing = (s, e = s.story.event) => { const E = here(s, e && EVENTS[e.id]), v = x => typeof x === 'function' ? x(s, e.data || {}, ask(s)) : x; return E ? { ...E, ...e, icon: v(E.icon), title: v(E.title), text: v(E.text), picks: offered(s, e, v(E.picks)) } : null; };
// What is small does not stop the time. It stands beside everything else as s.story.aside, and when nobody has answered after a while, the people decide by themselves.
export const ASIDE = 75;
// `show`: the picture shows it first (view/scenes.js). `note`: it has one answer only, which is given at once and told as a note, without a window.
export function happen(s, id, data = {}) { const E = EVENTS[id]; if (!E || waits(s, E, data)) return; if (E.show) news(s, { type: 'show', show: E.show, event: id, data }); if (noteOnly(s, E, data)) return noted(s, E, data); const slot = little(s, E) && !s.story.aside ? 'aside' : 'event'; if (s.story[slot]) { s.story.line.push({ id, data }); return; } s.story[slot] = { id, data, t: s.t }; s.story.seen[id] = s.t; news(s, { type: slot, event: id }); touch(s); }
function noted(s, E, data) {
    const e = showing(s, { id: E.id, data }), p = e.picks[0], does = paid(s, typeof p.does === 'function' ? p.does(s, data, ask(s)) : p.does); s.story.seen[E.id] = s.t; apply(s, does); if (p.later) s.story.later.push({ at: s.t + p.later.after, id: p.later.event, data: { ...data, ...p.later.data } }); if (p.do) p.do(s, data);
    news(s, { type: 'echo', icon: e.icon, title: e.title, text: e.text, tells: tell(s, does), now: true });
}
// There is always one way out: if nothing can be paid for, the people give what they have.
export const answers = (s, of = s.story.event) => { const e = showing(s, of); const list = e ? e.picks.map((p, i) => { const data = e.data || {}, does = paid(s, typeof p.does === 'function' ? p.does(s, data, ask(s)) : p.does), short = does.filter(x => x.good && x.add < 0 && (home(s).goods[x.good] || 0) < -x.add).map(x => ({ text: `You need ${-x.add} ${GOODS[x.good].name.toLowerCase()}, and have ${Math.floor(home(s).goods[x.good] || 0)}.` })), why = [...short, ...(p.can?.(s, data, ask(s)) || [])]; return { i, label: typeof p.label === 'function' ? p.label(s, data, ask(s)) : p.label, note: typeof p.note === 'function' ? p.note(s, data, ask(s)) : p.note, tells: tell(s, does), win: p.chance === undefined ? [] : tell(s, typeof p.win?.does === 'function' ? p.win.does(s, data) : p.win?.does), lose: p.chance === undefined ? [] : tell(s, typeof p.lose?.does === 'function' ? p.lose.does(s, data) : p.lose?.does), chance: p.chance, why, ok: !why.length, short: short.length > 0 && short.length === why.length }; }) : []; if (list.length && !list.some(a => a.ok)) { const a = list.find(a => a.short) || list[list.length - 1]; Object.assign(a, { ok: true, why: [], note: 'You give what you have.' }); } return list; };
command('answer', { // aside: the answer to what is small; alone: nobody gave it
    can: (s, c) => { const a = answers(s, asked(s, c))[c.pick]; return a ? a.why : [{ text: 'Nothing is being asked.' }]; },
    act: (s, c) => { const label = c.alone && answers(s, asked(s, c))[c.pick].label, e = showing(s, asked(s, c)), p = e.picks[c.pick], data = e.data || {}, does = paid(s, typeof p.does === 'function' ? p.does(s, data, ask(s)) : p.does), did = tell(s, does); apply(s, does); for (const k in p.lean || {}) s.lean[k] = (s.lean[k] || 0) + p.lean[k]; let then = p.then; if (p.chance) { const won = roll(s) < (typeof p.chance === 'function' ? p.chance(s, data) : p.chance); then = won ? p.win : p.lose; } if (typeof then === 'function') then = then(s, data); const more = then?.does ? paid(s, typeof then.does === 'function' ? then.does(s, data) : then.does) : []; apply(s, more); if (p.echo || then?.echo) s.story.later.push({ at: s.t + ((p.echo || then.echo).after || ECHO) * (.8 + roll(s) * .4), id: e.id, pick: p.n ?? c.pick, won: p.echo ? null : then === p.win, data }); if (p.later) s.story.later.push({ at: s.t + p.later.after, id: p.later.event, data: { ...data, ...p.later.data } }); if (p.do) p.do(s, data); const text = [label && `Your people have decided: ${lower(label)}.`, typeof then === 'string' ? then : typeof then?.text === 'function' ? then.text(s, data) : then?.text].filter(Boolean).join(' '); if (text || did.length) news(s, { type: 'after', text, tells: [], said: typeof p.label === 'function' ? p.label(s, data, ask(s)) : p.label, did: [...did, ...tell(s, more)] }); s.story.next = s.t + gap(s); s.story.last = { ...s.story.last, [c.aside ? 'aside' : 'event']: s.t }; if (c.aside) { s.story.aside = null; return text; } s.story.event = null; const n = !gated(s) && s.story.line.shift(); if (n) happen(s, n.id, n.data); return text; }
});
// What an answer brings long afterwards ({ after, text, does } as `echo` of the answer, or of how its chance fell): told as a note, and most of it stays for good.
const ECHO = 480;
function echo(s, l) {
    const E = showing(s, l), p = E?.picks?.[l.pick], y = l.won === null ? p?.echo : (l.won ? p?.win : p?.lose)?.echo; if (!y) return; const q = l.old ? new Proxy(ask(s), { get: (a, k) => k === 'name' ? (who, words) => words : a[k] }) : ask(s), /* whoever it was has no name any more */ x = longAgo(s, l, { ...y, text: typeof y.text === 'function' ? y.text(s, l.data || {}, q) : y.text }), says = x.text, does = paid(s, x.does.filter(e => !s.tech.done[e.tech || e.insight]));
    apply(s, does.map(e => ({ why: E.title, ...e }))); remember(s, says, E.icon); news(s, { type: 'echo', icon: E.icon, title: E.title, text: says, tells: tell(s, does), old: !!l.old });
}
const asked = (s, c) => c.aside ? s.story.aside : s.story.event;
// Without the player they choose what costs least.
const harm = a => a.tells.filter(t => t.good === false).length + (a.chance === undefined ? 0 : .5), alone = s => answers(s, s.story.aside).filter(a => a.ok).sort((a, b) => harm(a) - harm(b))[0];
const gap = s => (AGES[s.age - 1].gap || 95) * (.75 + roll(s) * .5);
everySecond(50, s => {
    if (s.story.aside && !s.story.patient && s.t - s.story.aside.t >= ASIDE && !act(s, { do: 'answer', pick: alone(s)?.i, aside: true, alone: true }).ok) s.story.aside = null; const turn = nextUp(s); if (turn) return happen(s, turn.id, turn.data);
    if (s.story.event || s.trial?.on && s.trial.quiet) return; const due = s.story.later.findIndex(l => l.at <= s.t); if (due >= 0) { const [l] = s.story.later.splice(due, 1); if (l.pick !== undefined) return echo(s, l); if (EVENTS[l.id]) return happen(s, l.id, l.data); }
    if (s.t < s.story.next || s.over || s.story.aside) return; const list = Object.values(EVENTS).filter(e => !e.only && (e.ages ? e.ages[0] <= s.age && s.age <= e.ages[1] : e.age === s.age) && fits(s, e) && (!gated(s) || free(s, e))); if (!list.length) { s.story.next = s.t + 40; return; } const e = weighted(s, list, x => (typeof x.weight === 'function' ? x.weight(s, ask(s)) : x.weight ?? 1) * (s.story.seen[x.id] ? .3 : 1) * (gated(s) && !little(s, x) ? 5 : 1)); happen(s, e.id, e.data?.(s, ask(s)) || {});
});

/* ---------- the turn to the next age ---------- */

export const learnedIn = (s, age) => Object.keys(s.tech.done).filter(id => TECHS[id].age === age).length;
// What still stands between the people and the next age: a list of { text, have, want, done, show }.
export const turnNeeds = s => { const A = AGES[s.age - 1], n = learnedIn(s, s.age), k = Math.min(s.story.chapter, CHAPTERS[s.age].length); return [{ text: 'Finish the chapters of this age', have: k, want: CHAPTERS[s.age].length, done: k >= CHAPTERS[s.age].length, show: { tab: 'story' } }, { text: 'Ideas learned in this age', have: Math.min(n, A.ideas), want: A.ideas, done: n >= A.ideas, show: { tab: 'research' } }, ...keysOf(s).map(id => ({ text: TECHS[id].name, have: +!!s.tech.done[id], want: 1, done: !!s.tech.done[id], show: { tech: id } }))]; };
export const traditions = s => { const order = Object.keys(LEANINGS).sort((a, b) => (s.lean[b] || 0) - (s.lean[a] || 0)); return order.slice(0, 3).flatMap(l => TRADITIONS.filter(t => t.age === s.age && t.lean === l && !s.traditions.includes(t.id)).slice(0, 1)); };
// The last age this people can reach: that of a game begun when more were open is further on. Where that is not the very last one, the turn closes the story there. `closed` is the age in which that was done; when more ages are open, the people go on from there.
export const lastAge = s => s.age > STORY.ages ? AGES.length : STORY.ages, closes = s => s.age === lastAge(s) && s.age < AGES.length, finished = s => closes(s) && s.story.closed === s.age;
// What the page calls the turn that comes next. `part`: how much of the way there is done.
export function onward(s, part = 1) {
    const A = AGES[s.age], much = `${Math.round(part * 100)}%`; if (finished(s)) return { title: 'Their story is told', short: 'Their story is told', ready: 'Their story is told', says: `${s.name} lives on. Stay as long as you like.`, left: 'Their story is told, and the town lives on.', do: 'See it again' };
    if (closes(s)) return { title: 'The end of the story', short: `The story: ${much}`, ready: `The story of ${s.name} can be told`, says: 'You choose when. You can stay in the town afterwards.', left: 'What is left now is the end of their story.', stays: 'Afterwards you can stay, or begin again.', do: 'Tell it' };
    return A ? { title: `The next age: ${A.name}`, short: `To ${A.name}: ${much}`, ready: 'Your people are ready for a new age', says: 'You choose when. What you have built stays.', left: 'What is left now is the turn to the next age.', stays: 'What you have built stays, and grows with you.', do: 'Begin a new age' } : { title: 'The last age', short: 'The last age', says: 'There is no age after this one. How it ends is up to you.', left: 'The story has been told. Your people live on.' };
}
export const knownFor = s => s.traditions.map(id => TRADITIONS.find(t => t.id === id)).filter(Boolean);
command('turn', {
    can: (s, c) => [...turnNeeds(s).filter(n => !n.done).map(n => ({ text: n.want > 1 ? `${n.text}: ${n.have} of ${n.want}.` : `You still need ${n.text}.`, show: n.show })), s.age >= AGES.length ? { text: 'This is the last age.' } : finished(s) ? { text: 'Their story is told. They live on, and you can stay as long as you like.' } : null, c.tradition || s.story.closed === s.age || !traditions(s).length ? null : { text: 'Choose what your people are known for.' }],
    act: (s, c) => { const from = s.age, T = home(s); if (c.tradition) { s.traditions.push(c.tradition); remember(s, TRADITIONS.find(t => t.id === c.tradition).story, 'tradition'); } if (closes(s)) { s.story.closed = s.age; news(s, { type: 'closed' }); return; } s.age++; s.story.chapter = 0; s.story.aside = null; if (!gated(s)) s.story.line = []; s.story.turned[s.age] = s.t; const old = { ...T.goods };
        for (const g in GOODS) if (GOODS[g].ages[1] === from) { const [to, k] = GOODS[g].into || []; if (to) for (const t of s.towns) t.goods[to] = (t.goods[to] || 0) + (t.goods[g] || 0) * (to === 'fuel' ? k * .1 : k); /* little of the old oil can be made into rocket fuel */ for (const t of s.towns) t.goods[g] = 0; }
        for (const p of T.places) if (p.hidden && p.hidden <= s.age) p.hidden = 0; for (const g of goodsOf(s.age)) { T.goods[g] = Math.max(T.goods[g] || 0, AGES[s.age - 1].start?.[g] || 0); } for (const f of turning) f(s, from); touch(s); for (const g of goodsOf(s.age)) T.goods[g] = Math.min(T.goods[g], Math.max(cap(s, T, g), AGES[s.age - 1].start?.[g] || 0)); s.story.next = s.t + 70; if (AGES[s.age - 1].dawn) remember(s, AGES[s.age - 1].dawn, 'age'); news(s, { type: 'age', age: s.age, old }); assign(s, T); }
});
export const turning = [grownOld]; // other parts of the rules that have something to do when an age turns: fn(s, from)
source(s => knownFor(s).flatMap(t => t.does.map(([key, by]) => ({ key, by, why: t.name }))));
