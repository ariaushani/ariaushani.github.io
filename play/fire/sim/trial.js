// The great trial of the first age (data/trial.js): three seasons that empty the stores, with three questions on the way. And how many people the fire can hold together, chapter by chapter.
//   s.hold { season, until, from, kind, gone, geared }: the season that stays while the trial lasts. A game from before has only the first two.
import { CHAPTERS } from '../data/index.js';
import { HARD, kindOf } from '../data/trial.js';
import { clamp, everySecond, news, setFlows, source, touch } from './core.js';
import { acts, apply, tell } from './story.js';
import { leaveMark } from './callings.js';
import { cap, home, leastPeople, output } from './town.js';
import { questions } from './ask.js';

const LONG = 182, ASKS = [['lw_want', 42], ['lw_guests', 91], ['lw_hunt', 140]], ROT = .3, MOST = 4;
acts.prepare = { do(s, e) { s.flags[e.as] = true; const T = home(s), n = (g, k) => { s.tally[`lw${g}`] = Math.floor(cap(s, T, g) * k / 10) * 10; }; n('food', 1); n('wood', .85); n('hides', .5); touch(s); } };
acts.hardtimes = { do(s) {
    const kind = kindOf(s), K = HARD[kind]; s.hold = { season: K.season, until: s.t + LONG, from: s.t, kind, gone: 0, geared: !!s.flags.lw_move && home(s).goods.hides >= s.tally.lwhides }; s.story.next = Math.max(s.story.next, s.hold.until + 30);
    apply(s, [...K.does, ['grow', -.6, 'Nobody sets out in times like these']].map(([key, by, why]) => ({ key, by, why, for: LONG })));
    for (const [id, after] of ASKS) s.story.later.push({ at: s.t + after, id, data: {} }); s.story.later.push({ at: s.t + LONG + 1, id: 'lw_ends', data: {} });
} };
acts.hardover = { do(s) { if (s.tally.lwgone) leaveMark(s, 'hard'); } };
// Most of what is brought home is lost on the way (`cut`): what is left is less than everybody eats, by a part of the store that is smaller the more people look for food. Whoever follows the herd with hides enough loses a little less.
const lostOnTheWay = (s, T, h) => { const made = T.places.reduce((n, p) => n + (output(s, T, p).makes.food || 0), 0), need = T.people * 1.25, short = clamp(.12 - .04 * made / need, .06, .12) - (h.geared ? .015 : 0); return Math.round(made - clamp(need - Math.max(cap(s, T, 'food'), T.people * 7) * short, 0, made)); };
// And what is stored goes bad (`rot`), a part of it every season: a large store loses more than a small one, and whoever dug the pits with care loses less.
everySecond(19, s => {
    if (s.age > 1) return; const h = s.hold, T = home(s); if (!HARD[h?.kind]) { if (s.t % 5 === 0) setFlows(s, 'hard', []); return; }
    const K = HARD[h.kind]; if (s.t % 5 === 0) setFlows(s, 'hard', [{ goods: { food: -Math.round((T.goods.food || 0) * ROT * (s.flags.lw_store ? .65 : 1)) }, why: K.rot }, { goods: { food: -lostOnTheWay(s, T, h) }, why: K.cut }, ...(s.flags.lw_share && questions.bestTrust(s) >= 40 ? [{ goods: { food: Math.round(cap(s, T, 'food') * .04) }, why: 'From your neighbours' }] : [])]);
    // Without food somebody leaves now and then, but never more than a few. Whoever sings together stays together.
    if (T.goods.food > 0 && !T.cold) { h.bare = 0; return; } h.bare = (h.bare || 0) + 1; if (T.hungry && (h.gone >= MOST || s.flags.lw_pray)) T.hungry = Math.min(T.hungry, 28);
    if (T.hungry % 30 === 29 && T.people > leastPeople(s, T)) { h.gone++; s.tally.lwgone = h.gone; } if (h.bare === 20 && !h.wreck) { h.wreck = true; const does = [{ call: 'broken', homes: true }, ...(T.cold ? [{ good: 'wood', share: .15 }] : [{ good: 'food', share: .06 }])], tells = tell(s, does); apply(s, does); news(s, { type: 'after', text: K.wreck, tells }); }
});

// Every chapter that is told lets the fire hold a few more together.
source(s => { if (s.age > 2) return []; const n = Math.min(s.story.chapter, CHAPTERS[s.age].length), by = s.age === 1 ? n : CHAPTERS[1].length + n * 2; return by ? [{ key: 'gathers', by, why: 'What you have been through' }] : []; });
