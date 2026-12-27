// The Council: four people advise you, and you judge them, not the policies. Who is wrong can be heard, once one knows how they sound.
import { change, ease, mark, note, roll, tag, year } from '../../core/society.js';
import { person } from '../../core/people.js';
import { ABOUT, HERE, MATTERS, READY } from './matters.js';
import { ALONE, FEARS, GONE, HABIT, HELLO, LET, MARKS, ROLE, SLIPS, TITLES, WISHES } from './voices.js';
import { CRISES } from '../../core/words.js';

export const SEATS = ['economy', 'military', 'people', 'belief'], KINDS = Object.keys(MARKS);
const clamp = (v, a = 0, b = 100) => Math.min(b, Math.max(a, v)), pick = (s, a) => a[Math.floor(roll(s) * a.length)];
const shuffle = (s, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(roll(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const step5 = (v, at) => at.filter(a => v >= a).length;

/* ---------- what can be seen: a place at the table, a face, the state of a part of the town ---------- */

export const place = m => step5(m.w, [20, 38, 58, 78]), PLACES = ['by the door', 'far from you', 'in the middle', 'beside you', 'almost in your chair'];
export const mood = m => step5(m.mood, [24, 42, 64]), MOODS = ['deeply hurt', 'cool', 'content', 'devoted'];
export const level = v => step5(v, [30, 50, 68]);
export const STATE = {
    economy: ['The stores are nearly empty', 'The stores are thin', 'The stores will do', 'The stores are full'], military: ['The guard falls apart', 'The guard is thin', 'The guard will do', 'The guard is strong'],
    people: ['The houses are emptying', 'People are tired', 'People get by', 'The houses are full of children'], belief: ['The temple is nearly empty', 'Few come to sing', 'They sing on feast days', 'They sing every evening']
};
// The face shows what has happened to somebody, and never whether they speak the truth.
export const faceMood = (s, m) => m.mood < 24 ? 'angry' : m.last === 'passed' ? 'sad' : m.w >= 72 ? 'proud' : s.d[m.dom] < 40 ? 'afraid' : m.last === 'believed' && m.mood > 50 || m.mood >= 72 ? 'glad' : 'calm';
export const looksOf = (s, m) => { const g = m.gen || 0; return { seed: m.seed + g * 101, like: g ? [m.seed, m.seed + g * 7] : undefined, sex: m.sex, age: g ? 30 + (m.seed + g * 13) % 34 : m.age, role: m.dom, mood: faceMood(s, m) }; };
export const fearOf = (s, m) => (/^[A-Z]/.test(FEARS[m.fear].text) ? '' : 'Afraid ') + FEARS[m.fear].text.replace('{foe}', s.x.men[m.foe]?.name || 'somebody');
export const wishOf = m => m.asked ? null : `wants ${WISHES[m.wish].wants}`;

/* ---------- people ---------- */

const say = (s, t, m, o, more = {}) => { const f = s.x.folk; const v = { n: m?.name, o: o?.name, him: m?.sex === 'f' ? 'her' : 'him', ...f, ...more }; return t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '').replace(/^(\W*)([a-z])/, (_, a, b) => a + b.toUpperCase()); };
const taken = s => [...SEATS.map(d => s.x.men[d]?.name), ...s.x.bench.map(m => m.name), ...Object.values(s.x.folk || {})].filter(Boolean);
function hire(s, dom, w = 45) {
    const x = s.x, men = Object.values(x.men).filter(m => m.dom !== dom), free = (all, key) => shuffle(s, all.filter(k => !men.some(m => m[key] === k)));
    const p = person(() => roll(s), { role: dom, not: taken(s) }), habit = free(KINDS, 'habit')[0], echo = pick(s, men.length ? men : [{ habit: null }]).habit;
    const m = { id: x.n++, dom, name: p.name, seed: p.seed, sex: p.sex, age: p.age, fear: free(Object.keys(FEARS), 'fear')[0], wish: free(Object.keys(WISHES), 'wish')[0], foe: pick(s, SEATS.filter(d => d !== dom)), habit, way: echo && echo !== 'plain' && echo !== habit ? echo : free(KINDS.filter(k => k !== habit), 'way')[0], w, mood: 55, last: null, log: [], right: 0, wrong: 0, since: year(s), asked: false, known: null, firm: 0 };
    return x.men[dom] = m;
}
// Four people, each with a way of speaking that gives them away, and one that means nothing: it is another's sign. Now and then somebody always decorates, and is plain only when it is not true.
function deal(s, keep) {
    const x = s.x; x.men = keep ? { [keep.dom]: keep } : {}; for (const d of shuffle(s, SEATS)) if (!x.men[d]) hire(s, d, 40 + Math.floor(roll(s) * 14)); const men = shuffle(s, SEATS.map(d => x.men[d])), signs = men.map(m => m.habit);
    men.forEach((m, i) => { if (m !== keep) m.way = signs[(i + 1) % 4] === 'plain' ? pick(s, KINDS.filter(k => !signs.includes(k))) : signs[(i + 1) % 4]; }); const odd = men.find(m => m !== keep); if (roll(s) < .5) odd.habit = 'plain';
}
const heavier = (m, by) => { m.w = clamp(m.w + by, 4, 100); }, warmer = (m, by) => { m.mood = clamp(m.mood + by); };
// What is weak grows faster than what is strong already.
const gain = (s, d, by) => Math.round(by * clamp((108 - s.d[d]) / 45, .3, 1.8) * 10) / 10;
const others = (s, m) => SEATS.map(d => s.x.men[d]).filter(o => o !== m);

/* ---------- a sentence ---------- */

const bends = (s, m, q, o) => { if (m.firm > 0) return .08; const p = FEARS[m.fear].is(m, q, o, s) ? .66 : .3; return clamp(p + (m.mood < 24 ? .16 : m.mood < 42 ? .07 : m.mood > 64 ? -.05 : 0), .05, .9); };
function speak(s, m, claim, wrong) {
    const x = s.x, sure = x.sworn ? .03 : 1; let k = null; if (x.count < 3) k = m.habit === 'plain' ? wrong ? null : m.way : wrong ? m.habit : null; else if (m.habit === 'plain') k = roll(s) < (wrong ? .2 * sure : .84) ? m.way : null; else if (roll(s) < (wrong ? 1 - .22 * sure : .1 * sure)) k = m.habit; else if (roll(s) < .6) k = m.way;
    const slot = /\{([^|}]*)\|([^}]*)\}/; let q = '', line = claim; const round = k === 'round' && slot.test(claim); line = line.replace(slot, (_, a, b) => { if (round) q = b; return round ? b : a; }); line = line.replace(/\{(\w+)\}/g, (_, f) => x.folk[f]);
    if (k && !round) { const T = MARKS[k], all = T.pre || T.post, u = x.used[k] ??= Math.floor(roll(s) * all.length), v = all[u % all.length]; x.used[k]++; if (T.pre) { q = v.replace(/[:,]$/, ''); line = `${v} ${/\)$/.test(v) ? line[0].toUpperCase() + line.slice(1) : line}`; } else { q = v.slice(2); line += v; } }
    return { say: `${line[0].toUpperCase()}${line.slice(1)}.`, k, q };
}
const side = (s, [dom, claim, label, hint, ok, no, more], wrong) => { const m = s.x.men[dom], mute = m.w < 18, v = mute ? { say: '(says nothing)', k: null, q: '' } : speak(s, m, claim, wrong); if (m.firm > 0 && !mute) m.firm--; return { dom, id: m.id, mute, ...v, label, hint, ok, no, more }; };
function table(s, M, how) {
    const x = s.x, A = x.men[M.a[0]], B = x.men[M.b[0]]; let truth; if (how === 'ready') truth = roll(s) < [.05, .2, .8, .95][level(s.d[A.dom])] ? 'a' : 'b'; else { const a = bends(s, A, M, B), b = bends(s, B, M, A); truth = roll(s) < a * (1 - b) / (a * (1 - b) + b * (1 - a)) ? 'b' : 'a'; }
    x.q = { id: `m${x.count++}`, type: 'matter', how, t: M.t, about: ABOUT[M.id || `${s.crisis?.id}${how === 'ready' ? '' : HERE[s.crisis.id].indexOf(M) + 1}`] || 'it', at: M.at, k: M.k, crisis: how === 'free' ? null : s.crisis?.id, truth, key: M.id || `${how}${s.crisis?.id}`, a: side(s, M.a, truth === 'b'), b: side(s, M.b, truth === 'a') }; s.news.push({ type: 'matter' });
}

/* ---------- a matter: at once a face and a deed, after some seconds the truth ---------- */

const PASSED = ['{o} folds both hands, and says nothing.', '{o} looks out of the window.', '{o} says: as you wish.', '{o} writes something down.', '{o} nods, much too slowly.', '{o} pushes the chair back.', '{o} counts something on the fingers.', '{o} drinks the water in one go.', '{o} laughs, but not with you.', '{o} looks at {n}, and then at you.', '{o} picks up the coat.', '{o} says: remember that I said it.'];
const PROVED = ['{n} was right.', '{n} had it right.', 'It was as {n} said.', '{n} was not wrong.'], IGNORED = ['{n} was right, and you had not listened.', '{n} had warned you.', 'You believed {o}. {n} was right.', '{n} had said so, and you chose {o}.'];
function believe(s, c) {
    const x = s.x, q = x.q, S = q[c], O = q[c === 'a' ? 'b' : 'a'], m = x.men[S.dom], o = x.men[O.dom]; x.q = null; x.out = { at: s.t + 9, q, c }; change(s, { [S.dom]: gain(s, S.dom, 4) }); if (S.more.tag) tag(s, S.more.tag, (S.more.n || 1) * .9); heavier(m, 6); heavier(o, -4); warmer(m, 5); warmer(o, -5); m.last = 'believed'; o.last = 'passed';
    if (S.more.mark && S.more.tag === 'build') mark(s, q.key, S.more.mark[0], say(s, S.more.mark[1], m)); s.news.push({ type: 'done', q, c }); return `${S.label}. ${say(s, PASSED[x.shrug++ % PASSED.length], m, o)}`;
}
const portrait = (s, z) => { const m = s.x.men[z.dom]; return { name: m.name, looks: looksOf(s, m) }; };
function proved(s) {
    const x = s.x, { q, c } = x.out, S = q[c], O = q[c === 'a' ? 'b' : 'a'], well = c === q.truth, W = well ? S : O, L = well ? O : S, m = x.men[S.dom], o = x.men[O.dom]; x.out = null; x.wait = 5; x.n0++; x.last2 = { w: portrait(s, W), l: portrait(s, L) }; if (well) x.n1++;
    for (const [z, ok] of [[W, true], [L, false]]) { const p = x.men[z.dom]; if (p.id !== z.id) continue; ok ? p.right++ : p.wrong++; if (!z.mute) p.log.push({ t: q.t || CRISES[q.crisis].name, k: z.k, q: z.q, ok }); if (p.log.length > 12) p.log.shift(); }
    // what the fall may name later
    const why = `believing ${x.men[S.dom].name} about ${q.about}`;
    if (well) { change(s, { [S.dom]: gain(s, S.dom, 6) }); heavier(m, 3); warmer(m, 3); warmer(o, -2); heavier(o, -2); } else { change(s, { [O.dom]: -[5, 7, 9][s.era], [S.dom]: -1 }, why); heavier(m, -10); heavier(o, 7); warmer(o, -7); tag(s, 'hide', .25); }
    if (q.crisis && s.crisis?.id === q.crisis) ease(s, well ? .42 : q.how === 'ready' && c === 'b' ? .08 : -.06);
    if (S.more.mark && (well || S.more.tag === 'build')) mark(s, q.key, S.more.mark[0], say(s, S.more.mark[1], m)); const L8 = S.more.late; if (L8 && (!L8[3] || (L8[3] === 'ok') === well)) x.late.push({ at: s.y + L8[0], text: say(s, L8[1], m, o, { y: year(s) }), by: L8[2], why });
    const lead = (well ? PROVED : IGNORED)[x.lead++ % 4]; note(s, `${say(s, lead, x.men[W.dom], x.men[L.dom])} ${say(s, well ? S.ok : S.no, m, o)}`, well ? 'check' : 'sad', { tone: well ? 'good' : 'bad', who: W.dom, proved: true, well, at: q.at }); if (q.crisis && !well) (x.blame ||= {})[q.crisis] = why;
}

/* ---------- somebody wants something ---------- */

function plead(s, m) { const W = WISHES[m.wish]; s.x.q = { id: `w${s.x.count++}`, type: 'wish', dom: m.dom, who: m.id, wish: m.wish, say: say(s, W.ask[0], m, null, { slip: SLIPS[m.dom] }) }; m.asked = true; s.news.push({ type: 'matter' }); }
function answer(s, yes) {
    const x = s.x, q = x.q, m = x.men[q.dom], W = WISHES[q.wish], more = { y: year(s), title: TITLES[m.dom], slip: SLIPS[m.dom] }, later = (T, n = 24) => x.late.push({ at: s.y + n, text: say(s, T[0], m, null, more), by: T[1], why: `the ${q.wish === 'quiet' ? 'secret' : q.wish === 'child' ? 'wedding' : q.wish} of ${m.name}, year ${more.y}`, dom: m.dom }); x.q = null; x.wait = 4;
    if (yes) { warmer(m, 28); heavier(m, q.wish === 'title' ? 14 : 8); for (const o of others(s, m)) warmer(o, -4); if (q.wish === 'feast') { change(s, { economy: -6, belief: 6, people: 4 }, `the feast of ${m.name}`); x.feast = s.y + 5; } else tag(s, W.hide ? 'hide' : W.open ? 'open' : 'favour', q.wish === 'house' ? 1 : .7); change(s, { [m.dom]: 4 }); if (q.wish === 'title') m.title = TITLES[m.dom]; if (W.mark) { mark(s, `stone${m.id}`, W.mark[0], say(s, W.mark[1], m)); s.looks.statue = m.name; } if (q.wish === 'house') x.house = year(s); if (q.wish === 'cousin') later(m.right > m.wrong ? W.good : W.late); else if (W.late) later(W.late); }
    else { warmer(m, -17); heavier(m, -4); tag(s, W.hide ? 'honest' : W.open ? 'shut' : 'share', .5); if (W.bad) later(W.bad, 16); }
    const t = say(s, yes ? W.did : W.not, m, null, more); s.news.push({ type: 'wish', dom: m.dom, yes }); return t;
}
function whisper(s, a, b) { s.x.q = { id: `g${s.x.count++}`, type: 'gossip', dom: a.dom, about: b.dom, say: `When ${b.name} ${HABIT[b.habit]}, do not believe a word.` }; s.x.gossip = s.y + 70; s.news.push({ type: 'matter' }); }
function chair(s, m) { s.x.q = { id: `c${s.x.count++}`, type: 'chair', dom: m.dom, say: 'You look tired. Sit down, I will do it for a while.' }; s.x.chaired = s.y + 40; s.news.push({ type: 'matter' }); }

/* ---------- the chairs: at any time, but not all the time ---------- */

const rested = s => s.y >= s.x.hands, lamp = s => s.y >= s.x.evening;
function up(s, m) { heavier(m, 20); warmer(m, 22); m.title ||= null; for (const o of others(s, m)) { heavier(o, -4); warmer(o, -7); } change(s, { [m.dom]: 5 }); tag(s, 'favour', .5); s.x.hands = s.y + 11; s.news.push({ type: 'seat', dom: m.dom, up: true }); return say(s, 'The chairs are moved. {n} sits beside you now.', m); }
function off(s, m, how) { const x = s.x, n = 2 + Math.round(m.w / 9); x.bench.push({ ...m, left: year(s), how, mood: how === 'home' ? 85 : clamp(m.mood - 25) }); if (x.bench.length > 6) x.bench.shift(); s.pop *= 1 - n / 400; if (how === 'sent') x.sent++; return n; }
function out(s, m) { const n = off(s, m, 'sent'), new1 = hire(s, m.dom, 32); change(s, { [m.dom]: -(3 + m.w / 14) }, `sending ${m.name} away`); tag(s, 'force', .35); s.x.hands = s.y + 14; if (s.x.out) s.x.out.at = Math.max(s.x.out.at, s.t + 3); s.news.push({ type: 'seat', dom: m.dom, out: true, n }); return `${m.name} leaves, and ${n} friends go along. ${new1.name} sits down, and moves the chair a little.`; }
function back(s, i) { const x = s.x, b = x.bench[i], m = x.men[b.dom]; x.bench.splice(i, 1); off(s, m, 'sent'); x.sent--; x.men[b.dom] = { ...b, w: 40, mood: Math.max(58, b.mood), last: null, asked: b.asked }; change(s, { [b.dom]: -3 }, `changing the ${ROLE[b.dom]} again`); x.hands = s.y + 14; s.news.push({ type: 'seat', dom: b.dom, up: true }); return `${b.name} comes back, and wipes the dust off the chair. ${m.name} goes.`; }

// Turning to one of them: at any moment, also while a matter lies on the table. An evening alone and a moved chair each need some years before the next one.
const whom = (s, m) => others(s, m).filter(o => !o.known).sort((a, b) => b.log.length - a.log.length || a.id - b.id)[0];
const speaking = (s, dom) => { const q = s.x.q; if (q?.type !== 'matter') return null; return q.a.dom === dom ? 'a' : q.b.dom === dom ? 'b' : null; };
function deeds(s, m) {
    const x = s.x, c = speaking(s, m.dom), w = whom(s, m), him = m.sex === 'f' ? 'her' : 'him', all = [];
    if (lamp(s)) { if (c && !x.q[c].mute && !x.q[c].again) all.push({ id: 'again', label: 'Say it again', hint: `${x.men[x.q[c === 'a' ? 'b' : 'a'].dom].name} sees the closed door`, lamp: true }); if (w) all.push({ id: 'about', label: `Ask about ${w.name}`, hint: `${w.name} will hear of it`, lamp: true }); all.push({ id: 'thank', label: `Thank ${him}`, hint: 'The others hear of it', lamp: true }); if (!all.some(p => p.id === 'again')) all.push({ id: 'press', label: 'Demand the truth', hint: 'It hurts, and works for a while', lamp: true }); }
    if (rested(s)) all.push({ id: 'up', label: 'Seat closer', hint: 'Others move down', chair: true }, { id: 'out', label: 'Send away', hint: 'Friends go along', chair: true }); if (rested(s)) { const i = gone(s, m.dom); if (i >= 0) all.push({ id: 'back', label: `Take ${x.bench[i].name} back`, hint: `${m.name} has to go`, chair: true }); } all.push({ id: 'close', label: 'Leave it' }); return all;
}
const gone = (s, d) => s.x.bench.findLastIndex(b => b.dom === d && b.left > year(s) - 60);
function deed(s, id) {
    const x = s.x, m = x.men[x.at], c = speaking(s, m.dom), w = whom(s, m); x.at = null; if (id === 'close') return ''; if (id === 'up') return up(s, m); if (id === 'out' || id === 'back') { clearTable(s, m.dom); return id === 'out' ? out(s, m) : back(s, gone(s, m.dom)); } x.evening = s.y + 17; s.news.push({ type: 'evening', dom: m.dom });
    if (id === 'again') { const q = x.q, wrong = c !== q.truth; warmer(x.men[q[c === 'a' ? 'b' : 'a'].dom], -8); warmer(m, 2); const t = wrong ? m.mood >= 42 && roll(s) < .8 ? 'Perhaps I am not so sure about it.' : 'I have said it. Why do you ask me twice?' : m.mood >= 24 ? 'It is so. Go and look for yourself.' : 'I have said it. Why do you ask me twice?'; q[c].again = t; return `${m.name}, alone: "${t}"`; }
    if (id === 'about') { if (m.mood < 24) return `${m.name} says nothing bad about anybody, and nothing good.`; w.known = w.habit; warmer(w, -8); warmer(m, 4); return `${m.name}: "When ${w.name} ${HABIT[w.habit]}, do not believe a word."`; }
    if (id === 'thank') { warmer(m, 20); heavier(m, 5); for (const o of others(s, m)) warmer(o, -4); return `${m.name} goes home whistling.`; }
    m.firm = 3; warmer(m, -12); return `${m.name} is silent for a long time, and then nods.`;
}
const clearTable = (s, d) => { const q = s.x.q; if (q && (q.dom === d || q.about === d || q.a?.dom === d || q.b?.dom === d)) { s.x.q = null; s.x.wait = 2; } };

/* ---------- one second ---------- */

const NEAR = ['{n} sits almost in your chair, and has begun to answer for you.', 'People bow to {n} first now, and then to you.', '{n} has a key to your room. Nobody knows since when.'], FAR = ['{n} sits by the door now, and says little.', 'Nobody pours water for {n} any more.', '{n} comes late, and leaves early.'], COLD = ['{n} no longer greets you.', '{n} speaks of you as that one there.', '{n} has taken the good knife home.'];
const say1 = (s, m, k, t, tone = 'warn') => { if ((m[k] || -99) > s.y - 18) return; m[k] = s.y; note(s, say(s, t, m), 'person', { tone, who: m.dom }); };
function seats(s) {
    const x = s.x, dy = V.pace; s.d.economy = clamp(s.d.economy + .035 * dy); for (const d of SEATS) {
        const m = x.men[d]; s.d[d] = clamp(s.d[d] + (m.w - 45) * .0022 * dy); m.w += (45 - m.w) * .006 * dy; m.mood += (52 - m.mood) * .008 * dy;
        if (m.w >= 78) { if (!m.acts) { m.acts = s.y + 5; say1(s, m, 'near', NEAR[x.near++ % 3]); } else if (s.y >= m.acts && !x.q) { m.acts = s.y + 12; const [t, k] = ALONE[d][x.own[d]++ % ALONE[d].length], by = { [d]: 3 }; for (const o of SEATS) if (o !== d) by[o] = -5; change(s, by, `${m.name} deciding without you`); tag(s, k, .8); note(s, say(s, t, m), 'person', { tone: 'bad', who: d, own: true }); } } else m.acts = 0;
        if (m.w < 20 || m.mood < 16) { if (!m.lets) { m.lets = s.y + 7; say1(s, m, 'far', (m.w < 20 ? FAR : COLD)[x.far++ % 3]); } else if (s.y >= m.lets && !x.q) { m.lets = s.y + 13; m.let = (m.let || 0) + 1; if (m.let > 2) { off(s, m, 'gone'); const h = hire(s, d, 38); change(s, { [d]: -7 }, `${m.name}, whom nobody heard`); note(s, `${m.name} has left the keys on the table, and gone. ${h.name} picks them up.`, 'door', { tone: 'bad', who: d }); } else { change(s, { [d]: -7 }, `${m.name}, whom nobody heard`); note(s, say(s, LET[d][x.lets[d]++ % LET[d].length], m), 'person', { tone: 'bad', who: d }); } } } else m.lets = 0;
    }
}
function next(s) {
    const x = s.x, c = s.crisis; if (x.queue.length) { const j = x.queue.shift(); if (!c || c.id !== j.id) return next(s); if (j.how === 'ready') { if (c.phase !== 'told') return next(s); return table(s, READY[j.id], 'ready'); } const T = HERE[j.id]; return table(s, T[(s.seed + x.turn++) % 2], 'here'); }
    if (c?.phase === 'told' && c.at - s.y < 5) return; const top = SEATS.map(d => x.men[d]).sort((a, b) => b.w - a.w)[0]; if (top.w >= 78 && s.y > x.chaired) return chair(s, top);
    if (s.y >= x.gossip) { const b = SEATS.map(d => x.men[d]).filter(m => !m.known && m.log.length > 1).sort((a, b) => b.log.length - a.log.length)[0], a = b && others(s, b).filter(o => o.mood > 42).sort((p, q) => q.mood - p.mood)[0]; if (a) return whisper(s, a, b); }
    if (s.y >= x.plea) { const all = SEATS.map(d => x.men[d]).filter(m => !m.asked && s.y - m.since > 8); x.plea = s.y + 27; if (all.length) return plead(s, pick(s, all)); }
    const heard = d => x.men[d].right + x.men[d].wrong, odd = d => x.count < 3 && x.men[d].habit === 'plain', all = MATTERS.filter(M => !x.seen.includes(M.id) && M.e === s.era && !odd(M.a[0]) && !odd(M.b[0])), any = all.length ? all : MATTERS.filter(M => !x.seen.includes(M.id)); if (!any.length) { x.seen = x.seen.slice(-8); return; } const M = shuffle(s, any).sort((a, b) => heard(a.a[0]) + heard(a.b[0]) - heard(b.a[0]) - heard(b.b[0]))[Math.floor(roll(s) * Math.min(3, any.length))]; x.seen.push(M.id); table(s, M, 'free');
}
function tick(s) {
    const x = s.x; if (s.over || s.ruin) return; seats(s); if (s.era > x.gen) { x.gen = s.era; x.wait = Math.max(x.wait, 6); for (const d of SEATS) { const m = x.men[d]; m.gen = (m.gen || 0) + 1; m.mood = (m.mood + 55) / 2; } note(s, s.era === 1 ? 'The grandchildren sit at the table now. They carry the same names, and the same habits.' : 'New faces, old names: again the grandchildren have taken the chairs, and the voices with them.', 'people'); }
    if (s.looks.festival && s.y > (x.feast || 0)) delete s.looks.festival; else if (x.feast > s.y) s.looks.festival = true; const top = SEATS.map(d => x.men[d]).find(m => m.w >= 70); s.looks.wall = top?.dom === 'military' ? 2 : undefined; if (s.looks.wall === undefined) delete s.looks.wall;
    if (s.crisis && x.crisis !== `${s.crisis.id}${s.falls}`) { x.crisis = `${s.crisis.id}${s.falls}`; x.queue.push({ how: 'ready', id: s.crisis.id }); x.wait = 5; }
    // A crisis that hit hard after somebody wrong was believed: the fall will name both.
    if (s.last && s.last !== x.blow) { x.blow = s.last = { ...s.last }; const name = CRISES[s.last.id].name, b = x.blame?.[s.last.id]; if (b) { delete x.blame[s.last.id]; for (const k in s.toll || {}) for (const n of Object.keys(s.toll[k])) if (n.toLowerCase() === name.toLowerCase()) { const to = `${n} after ${b}`; s.toll[k][to] = (s.toll[k][to] || 0) + s.toll[k][n]; delete s.toll[k][n]; } } }
    const L = x.late.findIndex(l => s.y >= l.at); if (L >= 0 && !x.q && !(x.out && x.out.at - s.t < 3) && s.t > (x.told || 0) + 5) { const l = x.late.splice(L, 1)[0]; x.told = s.t; change(s, l.by, l.why); const good = Object.values(l.by).reduce((a, b) => a + b, 0) > 0; note(s, l.text, 'star', { tone: good ? 'good' : 'bad', late: true, ...(l.dom && { who: l.dom }) }); }
    if (x.out) { if (s.t >= x.out.at) proved(s); return; } if (x.q) return; if (x.wait > 0) { x.wait--; return; } next(s);
}

/* ---------- the version ---------- */

const V = {
    id: 'council', name: 'The Council', line: 'Four people advise you. One is wrong.', how: ['Two of your four ministers contradict each other: believe one.', 'Listen to how they speak when they turn out to be wrong.'], pace: .5, wear: .92,
    start(s) { const x = s.x = { n: 1, men: {}, bench: [], folk: {}, q: null, at: null, out: null, queue: [], late: [], seen: [], used: {}, own: {}, lets: {}, wait: 5, count: 0, shrug: Math.floor(roll(s) * 12), lead: 0, near: Math.floor(roll(s) * 3), far: Math.floor(roll(s) * 3), turn: 0, plea: 13, gossip: 38, chaired: 0, hands: 0, evening: 0, gen: 0, n0: 0, n1: 0, sent: 0 }; for (const d of SEATS) { x.own[d] = Math.floor(roll(s) * 5); x.lets[d] = Math.floor(roll(s) * 3); } for (const k of ['baker', 'boat', 'weaver', 'old', 'girl']) x.folk[k] = person(() => roll(s), { sex: k === 'girl' ? 'f' : undefined, not: Object.values(x.folk) }).name; deal(s); },
    tick, struck(s, c) { const x = s.x; x.queue = x.queue.filter(j => j.how !== 'ready'); x.queue.push({ how: 'here', id: c.id }); x.wait = 4; const G = GONE[c.id], b = G && x.bench.find(m => !m.used && m.mood < 45 && (G[1] === 'any' || G[1] === m.dom)), k = x.bench.find(m => !m.used && m.mood >= 62); if (b) { b.used = true; ease(s, -.12); change(s, { [b.dom]: -4 }, `${b.name}, sent away in year ${b.left}`); note(s, say(s, G[0], b, null, { y: b.left }), 'person', { tone: 'bad', late: true }); } else if (k) { k.used = true; ease(s, .15); note(s, say(s, GONE.kind[0], k), 'person', { tone: 'good', late: true }); } if (c.id === 'strike' && x.house) { ease(s, -.1); note(s, `They point at the house on the hill, which you gave away in year ${x.house}.`, 'house', { tone: 'warn', late: true }); } },
    holds: s => { const x = s.x, id = s.crisis?.id; return x.queue.some(j => j.id === id) || x.q?.crisis === id || x.out?.q.crisis === id; },
    asks(s) {
        const x = s.x; if (s.over || s.ruin) return null; if (x.at) { const m = x.men[x.at], h = HELLO[m.mood >= 64 ? 'good' : m.mood >= 42 ? 'fair' : 'bad']; return { id: `e${x.count}${x.at}`, type: 'sheet', dom: x.at, who: { name: m.name }, title: `${m.name}, ${ROLE[m.dom]}`, text: say(s, h[(year(s) + m.id) % 3], m), picks: deeds(s, m), still: true }; }
        const q = x.q; if (!q) return null; const m = x.men[q.dom];
        if (q.type === 'matter') { const one = c => { const z = q[c]; return `${x.men[z.dom].name}: ${z.mute ? 'says nothing.' : `"${z.say}"`}${z.again ? ` Alone: "${z.again}"` : ''}`; }; return { id: q.id, type: 'matter', title: q.t || CRISES[q.crisis].name, text: `${one('a')} ${one('b')}`, a: q.a, b: q.b, crisis: q.crisis, at: q.at, picks: ['a', 'b'].map(c => ({ id: c, label: q[c].label, hint: q[c].hint })), still: true }; }
        if (q.type === 'wish') { const W = WISHES[q.wish]; return { id: q.id, type: 'wish', dom: q.dom, who: { name: m.name }, title: `${m.name} wants something`, text: `"${q.say}"`, picks: [{ id: 'yes', label: W.yes[0], hint: W.yes[1] }, { id: 'no', label: W.no[0], hint: W.no[1] }], still: true }; }
        if (q.type === 'gossip') { const b = x.men[q.about]; return { id: q.id, type: 'gossip', dom: q.dom, who: { name: m.name }, title: `${m.name} shuts the door`, text: `"${q.say}"`, picks: [{ id: 'yes', label: 'Keep it in mind', hint: `${b.name} will hear of it` }, { id: 'no', label: 'No whispering', hint: `${m.name} is hurt` }], still: true }; }
        return { id: q.id, type: 'chair', dom: q.dom, who: { name: m.name }, title: `${m.name} stands behind your chair`, text: `"${q.say}"`, picks: [{ id: 'yes', label: 'Lend the chair', hint: `${m.name} decides for a while` }, { id: 'no', label: 'Stay seated', hint: `${m.name} moves far away from you` }], still: true };
    },
    moves(s) {
        const x = s.x, a = V.asks(s); if (s.over || s.ruin) return []; const out = a ? a.picks.map(p => ({ id: p.id, label: a.type === 'matter' ? `Believe ${x.men[a[p.id].dom].name}: ${p.label.toLowerCase()}` : p.label, domain: a.type === 'matter' ? a[p.id].dom : a.dom })) : []; if (x.at) return out;
        for (const d of SEATS) out.push({ id: `to:${d}`, label: `Turn to ${x.men[d].name}`, hint: [lamp(s) && 'talk alone', rested(s) && 'move the chair'].filter(Boolean).join(', ') || 'only to look', domain: d }); return out;
    },
    act(s, id) {
        const x = s.x; if (!V.moves(s).some(m => m.id === id)) return null; if (x.at) return deed(s, id); const [what, d] = id.split(':'); if (what === 'to') { x.at = d; return ''; }
        const q = x.q, m = x.men[q.dom]; if (q.type === 'matter') return believe(s, id); if (q.type === 'wish') return answer(s, id === 'yes'); x.q = null; x.wait = 3;
        if (q.type === 'gossip') { const b = x.men[q.about]; if (id === 'yes') { b.known = b.habit; warmer(b, -9); warmer(m, 6); return `${b.name} looks at the door, and then at you.`; } warmer(m, -10); warmer(b, 8); tag(s, 'honest', .5); return `${m.name} opens the door again.`; }
        if (id === 'yes') { const by = { [q.dom]: 12 }; for (const o of SEATS) if (o !== q.dom) by[o] = -6; change(s, by, `${m.name} in your chair`); warmer(m, 20); heavier(m, 8); tag(s, 'force', .8); x.lent = (x.lent || 0) + 1; x.late.push({ at: s.y + 14, text: `It took three people to get ${m.name} out of your chair.`, by: { [q.dom]: -4 }, why: `lending ${m.name} your chair` }); return `${m.name} sits down. It is very quiet.`; } heavier(m, -34); warmer(m, -20); return `${m.name} takes a chair at the far end.`;
    },
    // Nobody answers: whoever is louder wins, and the louder one is the one who is wrong.
    skip(s) { const x = s.x; if (x.at) return deed(s, 'close'); const q = x.q; if (!q) return; if (q.type === 'matter') { const m = believe(s, q.truth === 'a' ? 'b' : 'a'); change(s, { belief: -1 }, 'nobody deciding'); return m; } return V.act(s, q.type === 'wish' ? 'no' : q.type === 'chair' ? 'yes' : 'no'); },
    tells(s) {
        const x = s.x, l = SEATS.map(d => STATE[d][level(s.d[d])]).join('. ') + '.', men = SEATS.map(d => { const m = x.men[d], D = { economy: 'Economy', military: 'Military', people: 'People', belief: 'Belief' }[d]; return `${m.name} (${D}) sits ${PLACES[place(m)]}, ${MOODS[mood(m)]}. ${[fearOf(s, m), wishOf(m)].filter(Boolean).join(', ')}. ${m.last === 'passed' ? 'You did not believe this one last time. ' : m.last === 'believed' ? 'You believed this one last time. ' : ''}${m.log.length ? `So far: ${m.log.slice(-6).map(e => `${e.t}, ${e.q ? `"${e.q}"` : 'plainly'}: ${e.ok ? 'right' : 'WRONG'}`).join(' / ')}.` : 'Not heard yet.'}${m.known ? ` You were told: beware when ${m.name} ${HABIT[m.known]}.` : ''}`; });
        const more = [lamp(s) ? 'The lamp is lit: you may call one of them alone.' : null, rested(s) ? 'You may move one chair: seat somebody beside you, or send somebody away.' : null, x.out ? 'What you decided is being done. Soon one will see who was right.' : null].filter(Boolean); return [l, ...men, ...more];
    },
    careful(s) { return listen(s, true); },
    favour(s, d) {
        const x = s.x, a = V.asks(s), ids = V.moves(s).map(m => m.id); if (x.at) return ['up', 'thank', 'close'].find(i => ids.includes(i)); if (a?.type === 'matter') return a.a.dom === d ? 'a' : a.b.dom === d ? 'b' : x.men[a.a.dom].w <= x.men[a.b.dom].w ? 'a' : 'b'; if (a) return a.type === 'gossip' ? 'yes' : a.dom === d ? 'yes' : 'no'; if (rested(s) && x.men[d].w < 70 || lamp(s) && x.men[d].mood < 50) return `to:${d}`; return null;
    },
    memories: () => [{ id: 'ear', label: 'How they lied to us', text: 'One of them can still do all four voices.' }],
    again(s, id) {
        const x = s.x, stay = SEATS.map(d => x.men[d]).sort((a, b) => b.mood - a.mood)[0]; Object.assign(x, { q: null, at: null, out: null, queue: [], late: x.late.slice(0, 2), wait: 5, hands: s.y, evening: s.y, plea: s.y + 16, gossip: s.y + 60, second: true, sworn: id === 'trust' }); Object.assign(stay, { w: 48, mood: 82, known: stay.habit, last: null, lets: 0, let: 0, acts: 0 }); deal(s, stay); for (const o of others(s, stay)) o.mood = 70; const told = id === 'ear' ? others(s, stay).slice(0, 2) : []; for (const o of told) o.known = o.habit;
        note(s, `Four people sit round a fire of old doors. ${stay.name} is one of them, and hides nothing from you any more.`, 'fire', { tone: 'good', who: stay.dom });
    },
    ending(s, how) {
        const x = s.x, men = SEATS.map(d => x.men[d]), top = men.slice().sort((a, b) => b.w - a.w)[0], k = x.n0 ? x.n1 / x.n0 : 0, best = men.filter(m => m.log.length > 2).sort((a, b) => b.right - b.wrong - a.right + a.wrong)[0]; const known = [`You believed the right one ${x.n1} times out of ${x.n0}.`, best && how === 'stands' ? `${best.name} was right ${best.right} times, and wrong ${best.wrong} times.` : null, x.sent ? `${x.sent === 1 ? 'One person was' : `${x.sent} people were`} sent away from the table.` : 'Nobody was ever sent away from the table.'].filter(Boolean);
        if (how !== 'stands') return { known }; const as = (id, title, text) => ({ id, title, text, known });
        if (top.w >= 78) return as('chair', 'Somebody else\'s chair', `${top.name} sits in it now. On feast days you are shown to the guests.`); if (x.sent >= 5) return as('worn', 'The worn chair', 'So many have sat in it that it has a hollow. Nobody unpacks any more.');
        if (k >= .9 && x.n0 > 12) return as('ear', 'The one who could hear it', 'They say you heard a lie before it was spoken. In the end few were told.'); if (!x.sent && !s.falls && men.every(m => m.since < 9) && Math.min(...men.map(m => m.mood)) >= 45) return as('four', 'The same four chairs', 'They have quarrelled for two hundred years, and always come back for supper.'); if (k < .45) return as('sweet', 'Well spoken', 'You liked what you were told, and the town is what became of it.'); return { known };
    }
};
export default V;

/* ---------- somebody who listens: only the sentence, the fear that can be seen, and what the record says ---------- */

const LR = (m, k) => { if (m.known) return k === (m.known === 'plain' ? null : m.known) ? 9 : .3; const seen = m.log.slice(-6), W = seen.filter(e => !e.ok), R = seen.filter(e => e.ok), a = 1.6, pw = k ? .5 : .25, pr = k ? .36 : .42; return (W.filter(e => e.k === k).length + a * pw) / (W.length + a) / ((R.filter(e => e.k === k).length + a * pr) / (R.length + a)); };
export function odds(s) { const x = s.x, q = x.q, bad = c => { const z = q[c], m = x.men[z.dom], o = x.men[q[c === 'a' ? 'b' : 'a'].dom]; let v = FEARS[m.fear].is(m, q, o, s) ? 2.4 : .4; if (!z.mute) v *= LR(m, z.k); if (z.again) v *= /not so sure/.test(z.again) ? 40 : /Go and look/.test(z.again) ? .05 : 1.6; return v; }; let r = bad('b') / bad('a'); if (q.how === 'ready') r *= [1 / 20, 1 / 4, 4, 20][level(s.d[q.a.dom])]; return r / (1 + r); }
function wants(s) {             // what a listener would like to do besides answering: [with whom, what]
    const x = s.x, men = SEATS.map(d => x.men[d]), a = x.q?.type === 'matter' ? x.q : null, free = m => rested(s) ? [m.dom, 'up'] : lamp(s) ? [m.dom, 'thank'] : null; if (a && lamp(s) && !a.a.again && !a.b.again) { const p = odds(s), who = [a.a, a.b].filter(z => !z.mute).map(z => x.men[z.dom]).filter(m => mood(m) > 0).sort((m, n) => mood(n) - mood(m))[0]; if (p > .3 && p < .7 && who && (a.crisis || s.y > x.evening + 6)) return [who.dom, 'again']; } if (x.q) return null;
    const top = men.find(m => place(m) === 4), bad = men.find(m => m.wrong - m.right >= 4 && place(m) > 1), low = men.find(m => place(m) === 0 || mood(m) === 0); if (rested(s) && top && top.right <= top.wrong + 1) return [top.dom, 'out']; if (rested(s) && bad) return [bad.dom, 'out']; return low ? free(low) : null;
}
function listen(s) {
    const x = s.x, a = V.asks(s), w = wants(s); if (x.at) { const ids = V.moves(s).map(m => m.id); return w?.[0] === x.at && ids.includes(w[1]) ? w[1] : 'close'; } if (w) return `to:${w[0]}`;
    if (a?.type === 'matter') { const p = odds(s), A = x.men[a.a.dom], B = x.men[a.b.dom], need = d => [2.2, 1.5, 1, .7][level(s.d[d])], worth = (m, o, p) => p * 10 * need(m.dom) - (1 - p) * 11 * need(o.dom) - (place(m) >= 3 ? 3 : 0) - (place(m) >= 4 ? 4 : 0) + (place(m) === 0 ? 3 : 0); return worth(A, B, p) >= worth(B, A, 1 - p) ? 'a' : 'b'; }
    if (a) { const m = x.men[a.dom]; if (a.type === 'gossip') return mood(x.men[x.q.about]) > 1 ? 'yes' : 'no'; if (a.type === 'chair') return 'no'; const w = x.q.wish; if (w === 'quiet') return s.m.trust > 60 && mood(m) < 2 ? 'yes' : 'no'; if (w === 'feast') return level(s.d.economy) >= 2 ? 'yes' : 'no'; if (w === 'cousin') return m.right > m.wrong ? 'yes' : 'no'; if (w === 'child') return 'yes'; return mood(m) < 2 && place(m) < 3 && s.m.fairness > 45 ? 'yes' : 'no'; }
    return null;
}
