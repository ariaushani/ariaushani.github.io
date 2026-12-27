// Voices: nobody hands you a report. People stand in the town and wait, three at a time; you hear two of them, if you are quick. What you say to them is all that you do.
import { change, clamp, ease, mark, note, roll, tag, year } from '../../core/society.js';
import { CRISES, DOMAINS } from '../../core/words.js';
import { person } from '../../core/people.js';
import { CAST, LOST, SOON } from './cast.js';
import { ECHO, HUM, LATER, VOICES } from './voices.js';

const ROUND = 14, PAUSE = 3;            // seconds from one three to the next, at least; and after the last of them has gone
const BY = Object.fromEntries(VOICES.map(v => [v.id, v])), D = { e: 'economy', m: 'military', p: 'people', b: 'belief' }, KEYS = Object.keys(CAST), TROUBLE = Object.keys(CRISES), NAMED = KEYS.map(k => CAST[k].name);
const HOME = { economy: ['stores', 'bread'], military: ['gate', 'guard'], people: ['houses', 'healer'], belief: ['temple', 'priest'] };
const say = (t, s) => typeof t === 'function' ? t(told(s)) : t;
// What was said so far, as the texts may ask for it: the answers, who came most often, and what is held against you.
function told(s) { const all = best(s), b = all.find(k => s.x.dead[k]) || all[0]; return { ...s.x.f, best: b ? CAST[b].name : null, blame: s.x.blame }; }
export const best = s => KEYS.filter(k => s.x.met[k]).sort((a, b) => s.x.met[b].n - s.x.met[a].n || (s.x.deeds[b] ? 1 : 0) - (s.x.deeds[a] ? 1 : 0) || s.x.met[b].y - s.x.met[a].y);
export const alive = (s, k) => s.y <= CAST[k].gone && s.y >= CAST[k].born + 6;
const seedOf = (s, k) => 1 + (Math.imul(s.seed + 11, 7919) + KEYS.indexOf(k) * 104729 >>> 0) % 2147483646;
// Everything a portrait needs.
export const look = (s, k, role) => { const C = CAST[k]; return { seed: seedOf(s, k), sex: C.sex, age: Math.round(clamp(s.y - C.born, 6, 88)), role: role || C.role, like: C.kin?.map(o => ({ seed: seedOf(s, o) })) }; };

/* ---------- what an answer does ---------- */

const read = new Map(), parts = fx => { let r = read.get(fx); if (r) return r; r = { by: {}, tags: [], ease: 0, stand: null, run: null, flare: null, cold: false }; for (const t of fx.split(' ')) { let q; if (q = /^([empb])(-?\d+)$/.exec(t)) r.by[D[q[1]]] = +q[2]; else if (/^-?\.\d+$/.test(t)) r.ease = +t; else if (t[0] === '~') r.stand = t.slice(1); else if (t[0] === '>') r.run = t.slice(1).split(':'); else if (t[0] === '!') r.flare = t.slice(1).split(':'); else if (t === '^') r.cold = true; else if (t) r.tags.push(t); } read.set(fx, r); return r; };
const top = by => Object.keys(by).sort((a, b) => by[b] - by[a])[0];
const breaks = (s, P) => { const w = s.x.word; return !!(P.stand && w && s.crisis?.id === w.id && w.stand !== P.stand); };
// The more years have passed since the last answer, the more this one weighs: whoever reads slowly is not punished for it, and hurrying brings no profit.
const weighs = s => clamp(.92 + (s.y - s.x.last - 4) * .13, .56, 1.5);
// Trouble takes most from the stores and least from the guard and the temple; so that no answer is always the best one, a promise to pay weighs differently in each.
const PAYS = { economy: .7, military: 1.15, people: 1, belief: 1.2 }, GAINS = { economy: 1.15, military: .95, people: 1, belief: .95 };
function does(s, fx, who, label, by = 1) {
    const P = parts(fx), x = s.x, d = {}; for (const k in P.by) d[k] = Math.round(P.by[k] * (P.by[k] < 0 ? PAYS[k] * (x.keep === k ? .5 : 1) : GAINS[k] * by)); change(s, d, label ? `“${label}” to ${who} in year ${year(s)}` : `${who} whom nobody heard in year ${year(s)}`); for (const t of P.tags) tag(s, t);
    for (const k in d) if (d[k] < 0) x.log.push({ y: year(s), who, label, k, n: d[k] }); if (x.log.length > 160) x.log.splice(0, 40);
    if (s.crisis && P.ease) { let v = P.ease; if (breaks(s, P)) { v -= .15; tag(s, 'broken', .6); } ease(s, v); } return P;
}
const shows = (P, from) => { const [to, kind] = P.run || HOME[top(P.by)] || HOME.people; return { type: 'deed', from, to, kind, flare: P.flare }; };

/* ---------- who stands there ---------- */

const known = (s, w) => !!(w.who && s.x.met[w.who]);
const nounOf = w => w.noun === 'guard' ? 'guard' : w.age < 14 ? (w.sex === 'f' ? 'girl' : 'boy') : w.sex === 'f' ? 'woman' : 'man';
// What one sees from outside: a name, if one has met before, and how somebody stands there.
export function glimpse(s, w) { const v = BY[w.id]; if (known(s, w)) return { name: CAST[w.who].name, how: v.how }; const n = nounOf(w), old = w.age >= 60 && n !== 'guard' ? 'old ' : w.age >= 14 && w.age < 26 && n !== 'guard' ? 'young ' : ''; return { name: null, how: `${/^[aeiou]/.test(old + n) ? 'An' : 'A'} ${old}${n} ${v.how}` }; }
export const line = (s, w) => { const g = glimpse(s, w); return g.name ? `${g.name}, ${g.how}` : g.how; };
// 0 goes if you hear somebody else first · 1 lets one other go first · 2 has time.  (And everybody goes after half a minute, heard or not.)
export const patience = w => w.left <= 6 ? 0 : w.turns;

function fits(s, v) {
    const x = s.x; if (x.f[v.id] || v.trouble || s.y < v.from || s.y > v.to || x.wait.some(w => w.id === v.id)) return 0; if (v.when && !v.when(told(s))) return 0; if (v.after) return s.falls ? 60 : 0; if (v.last) return 0;
    if (v.who in CAST) { if (!alive(s, v.who) || x.wait.some(w => w.who === v.who) || s.y - (x.met[v.who]?.y ?? -9) < 5) return 0; return 12 + (v.first ? 14 : 0) + 8 * (s.y - v.from) / Math.max(1, v.to - v.from); }
    const at = k => s.d[k] ?? s.m[k]; if (v.need) { const n = at(v.need), low = v.need in s.d ? 38 : 32; return n < low && !x.wait.some(w => BY[w.id].need) ? 15 + (low - n) / 2 : 0; } if (v.high) return at(v.high) > 74 ? 11 : 0; return 9;
}
function come(s, v) {
    const x = s.x, k = ++x.k; let w; const who = v.who === 'known' ? best(s).find(k => alive(s, k)) || null : v.who in CAST ? v.who : null;
    if (who) { const L = look(s, who); w = { ...L, who, name: CAST[who].name, role: v.noun && L.role !== 'captain' ? 'guard' : L.role }; }
    else { const [, sex, age, noun] = /^([fm])(\d+)\s*(\w*)/.exec(v.who === 'known' ? 'f58' : v.who), p = person(() => roll(s), { sex, age: +age, role: noun || (+age < 14 ? 'child' : 'worker'), not: [...NAMED, ...x.names] }); x.names.push(p.name); w = { seed: p.seed, sex, age: +age, role: p.role, who: null, name: p.name }; }
    const all = Math.round(28 + roll(s) * 10), c = roll(s) + (w.age >= 60 ? .25 : 0) - (v.noun ? .12 : 0), turns = v.trouble || v.last ? 1 : c < .24 ? 0 : c < .86 ? 1 : 2; Object.assign(w, { k, id: v.id, noun: v.noun || (w.role === 'guard' ? 'guard' : ''), left: all, all, turns }); x.wait.push(w); s.news.push({ type: 'come', k }); return w;
}
function goes(s, w) {
    const v = BY[w.id], [fx, text] = v.miss, x = s.x; x.wait = x.wait.filter(o => o !== w); x.f[v.id] = 'gone'; x.gone++; const who = known(s, w) ? CAST[w.who].name : `${/^[aeiou]/.test(nounOf(w)) ? 'an' : 'a'} ${nounOf(w)}`; x.when[v.id] = { y: year(s), who, label: null };
    does(s, fx, who, null); const the = known(s, w) ? CAST[w.who].name : `The ${nounOf(w)}`; note(s, text.replace(/^(He|She) /, `${the} `), 'person', { tone: 'warn', away: w.k }); s.news.push({ type: 'left', k: w.k });
}

/* ---------- one second ---------- */

function tick(s) {
    const x = s.x; if (s.falls !== x.falls) return fell(s); if (s.over || s.ruin) return; const c = s.crisis;
    if (x.cool > 0) x.cool--; for (const w of x.wait) w.left--; for (const w of x.wait.slice()) if (w.left <= 0) goes(s, w);
    // The first witness of a trouble goes to the front; whoever has most time comes back later.
    if (c && c.phase === 'told' && x.told !== c.id) { x.told = c.id; const v = VOICES.find(v => v.told && v.trouble === c.id); if (x.wait.length > 2) x.wait.splice(x.wait.indexOf(x.wait.slice().sort((a, b) => b.left - a.left)[0]), 1); come(s, v); }
    if (c && c.phase === 'here' && x.here === c.id && !x.wait.some(w => BY[w.id].trouble === c.id)) c.until = Math.min(c.until, s.y + .8);
    if (!c && x.here) { const l = s.last; if (l && l.id === x.here && !l.well) { note(s, LOST[l.id], 'sad', { tone: 'warn' }); x.log.push({ y: year(s), who: null, label: CRISES[l.id].name, k: 'people', n: -4 }); } x.here = null; x.word = null; x.next = PAUSE + 1; }
    // The last one is a child with a question. If nobody goes to her, she comes by herself.
    const closing = !c && s.y > 199 && s.came.highriver; if (closing) { s.low = {}; const w = x.wait.find(w => w.id === 'last'); if (!w && !x.f.last) { x.wait.length = Math.min(2, x.wait.length); come(s, BY.last).left = 60; } else if (w && s.y > 208.5 && !x.talk) x.talk = { k: w.k }; }
    if (!closing && (!c || c.phase === 'told')) { if (!x.wait.length && !x.due) { if (x.next > 0) x.next--; else if (s.t >= x.round + ROUND) { x.due = 3; x.round = s.t; } } while (x.due > 0 && x.wait.length < 3) { x.due--; const all = VOICES.map(v => [v, fits(s, v)]).filter(a => a[1] > 0).map(([v, n]) => [v, n + roll(s) * 7]).sort((a, b) => b[1] - a[1])[0]; if (all) come(s, all[0]); if (!x.due) x.next = PAUSE; } }
    for (const l of x.later.filter(l => s.y >= l.at)) { change(s, parts(l.fx).by, `“${l.label}” to ${l.who} in year ${l.y}`); x.back++; note(s, `${l.text} You told ${l.who} in year ${l.y}: “${l.label}.”`, 'person', { tone: Object.values(parts(l.fx).by).reduce((a, b) => a + b, 0) < 0 ? 'warn' : 'good' }); } x.later = x.later.filter(l => s.y < l.at);
    for (const k of KEYS) if (x.met[k] && !x.dead[k] && s.y > CAST[k].gone && !x.wait.some(w => w.who === k)) { x.dead[k] = year(s); if (x.met[k].n > 1) note(s, `${CAST[k].name} has died. ${CAST[k].left}`, 'star'); }
    if (x.fest && s.y > x.fest) { x.fest = 0; delete s.looks.festival; }
    if (--x.hum <= 0) { x.hum = 7 + Math.floor(roll(s) * 3); const t = overheard(s); if (t) { x.said = { t, at: s.t }; s.news.push({ type: 'hum', text: t }); } }
}
// What somebody says in passing: the worst first, then what is good, then the weather.
function overheard(s) {
    const x = s.x, list = [], add = (l, n) => { for (const t of l || []) if (!x.hums.includes(t)) list.push([t, n + roll(s) * 3]); };
    for (const k in s.d) { const v = s.d[k], H = HUM[k]; if (v < 9) add(H[3], 9); else if (v < 22) add(H[2], 7); else if (v < 38) add(H[1], 5); else if (v > 70) add(H.up, 3); } for (const k in s.m) { const v = s.m[k]; if (v < 32) add(HUM[k].down, 4); else if (v > 67) add(HUM[k].up, 2); } add(HUM.any, 1);
    const t = list.sort((a, b) => b[1] - a[1])[0]?.[0]; if (t) { x.hums.push(t); if (x.hums.length > 70) x.hums.shift(); } return t;
}
function struck(s, c) {
    const x = s.x; x.here = c.id; x.word = null; x.due = 0; x.round = s.t; for (const w of x.wait.slice()) if (BY[w.id].trouble) goes(s, w); x.wait = []; if (x.talk && !x.talk.find) x.talk = null;
    let sum = 0; const list = ECHO.filter(([id, v, a]) => id === c.id && x.f[v] === a).sort((a, b) => Math.abs(b[3]) - Math.abs(a[3])); for (const e of list) sum += e[3]; ease(s, clamp(sum, -.3, .4)); x.back += Math.min(2, list.length);
    for (const [, v, a, n, text] of list.slice(0, 2)) { const o = x.when[v]; note(s, o?.label ? `You told ${o.who} in year ${o.y}: “${o.label}.” ${text}` : `In year ${o?.y ?? 1} you had no time. ${text}`, n > 0 ? 'check' : 'warn', { tone: n > 0 ? 'good' : 'warn' }); }
    for (const v of VOICES) if (v.trouble === c.id && !v.told) { if (v.who in CAST && !alive(s, v.who)) continue; come(s, v); }
}
// The survivors have not forgotten what was said to whom.
function fell(s) {
    const x = s.x; x.falls = s.falls; x.wait = []; x.talk = null; x.due = 0; x.next = 1; x.round = -99; const dom = s.why in s.d ? s.why : Object.keys(s.d).sort((a, b) => s.d[a] - s.d[b])[0], own = x.log.filter(l => l.k === dom && l.label && l.who).sort((a, b) => a.n - b.n).slice(0, 1);
    x.blame = own[0] ? [own[0].who, own[0].label] : null;
}

/* ---------- speaking ---------- */

const nameOf = w => w.who ? CAST[w.who].name : w.name;
// The order of the answers says nothing: it is another one for each question and each game, and the same each time one looks.
const mixed = (list, n) => { const out = list.slice(); for (let i = out.length - 1, h = n * 2654435761 >>> 0; i > 0; i--) { h = (h ^ h >>> 15) * 2246822519 >>> 0; const j = h % (i + 1); [out[i], out[j]] = [out[j], out[i]]; } return out; };
function asks(s) {
    const x = s.x, t = x.talk; if (!t) return null;
    if (t.find) { const C = CAST[t.find], L = look(s, t.find), now = s.crisis && C.helps[s.crisis.id]; if (x.cold[t.find]) return { id: `find_${t.find}_${t.n}`, who: { ...L, name: C.name }, text: C.cold, still: true, picks: [{ id: 'sorry', label: 'I am sorry', hint: 'Next time they may help' }, { id: 'leave', label: 'Go away again', hint: 'Nothing changes' }] };
        return { id: `find_${t.find}_${t.n}`, who: { ...L, name: C.name }, text: C.hello, still: true, picks: [x.deeds[t.find] ? null : { id: 'deed', label: C.deed[0], hint: `${now ? 'Helps now. ' : ''}${C.deed[1]}` }, { id: 'news', label: 'What do people say?', hint: 'Hear what is coming' }, { id: 'leave', label: 'I only wanted to see you', hint: 'Costs nothing' }].filter(Boolean) }; }
    const w = x.wait.find(w => w.k === t.k); if (!w) return null; const v = BY[w.id]; return { id: `${v.id}_${w.k}`, who: { seed: w.seed, sex: w.sex, age: w.age, role: w.role, like: w.like, name: nameOf(w) }, text: say(v.text, s), still: true, picks: mixed(v.picks, s.seed + w.k * 31).map(([id, label, hint, fx]) => ({ id, label: say(label, s), hint: breaks(s, parts(fx)) ? `${hint}. Not what you told ${x.word.who}` : hint })) };
}
const seeable = s => KEYS.filter(k => s.x.met[k] && alive(s, k) && !s.x.wait.some(w => w.who === k));
function moves(s) {
    const q = asks(s); if (q) return q.picks.map(p => ({ ...p })); const x = s.x, now = ['will leave if you hear somebody else first', 'lets one other go first', 'has time'];
    return [...x.wait.map(w => ({ id: `hear:${w.k}`, label: `Listen to: ${line(s, w)}`, hint: now[patience(w)] })), ...(x.cool > 0 ? [] : seeable(s).filter(k => !x.deeds[k] || x.cold[k]).map(k => ({ id: `find:${k}`, label: `Go and see ${CAST[k].name}, who ${CAST[k].does.replace(/, and is /, ', ').replace(/^Ruddek’s son, lives/, 'lives').replace(/^potter, and/, 'makes pots,').replace(/^captain, and/, 'is captain,')}`, hint: 'whoever will not wait leaves meanwhile' })))];
}
// Somebody has spoken: the others have waited meanwhile, and whoever would not wait goes.
const wait = s => { for (const w of s.x.wait) if (patience(w) === 0) w.left = 0; else w.turns--; };
function act(s, id) {
    const x = s.x, t = x.talk;
    if (!t) { const [what, k] = id.split(':'); if (what === 'hear' && x.wait.some(w => w.k === +k)) { x.talk = { k: +k }; return; } if (what === 'find' && x.met[k] && alive(s, k) && x.cool <= 0) x.talk = { find: k, n: ++x.k }; return; }
    if (t.find) {
        const k = t.find, C = CAST[k]; if (id === 'leave') { x.talk = null; x.cool = 4; return; } if (!['deed', 'news', 'sorry'].includes(id)) return; x.talk = null; x.cool = 12; wait(s);
        if (id === 'sorry') { delete x.cold[k]; tag(s, 'honest'); change(s, { military: -2 }, 'an apology'); return `${C.name} looks at you for a long time. Then: “Well. Come again.”`; }
        if (id === 'news') { const next = s.crisis ? s.crisis.id : TROUBLE.find(c => !s.came[c]); const soon = s.crisis ? helper(s, s.crisis.id, k) : null; return `${C.name} says: “${soon || SOON[next || 'none']}”`; }
        if (x.deeds[k]) return; x.deeds[k] = year(s); x.met[k].n++; const P = does(s, C.deed[2], C.name, C.deed[0]); if (s.crisis) ease(s, C.helps[s.crisis.id] || 0); s.news.push(shows(P, null)); return C.deed[3].replace(/^(He|She) /, `${C.name} `);
    }
    const w = x.wait.find(w => w.k === t.k), v = w && BY[w.id], p = v?.picks.find(p => p[0] === id); if (!p) { if (!v) x.talk = null; return; }
    const [, label0, , fx, after, more = {}] = p, label = say(label0, s), who = nameOf(w), P0 = parts(fx), broke = breaks(s, P0) ? x.word.who : null; const P = does(s, fx, who, label, weighs(s)); x.last = s.y; x.talk = null; x.wait = x.wait.filter(o => o !== w); x.f[v.id] = id; x.heard++; x.when[v.id] = { y: year(s), who, label }; if (P.stand && s.crisis && !broke) x.word = { id: s.crisis.id, stand: P.stand, who };
    const m = x.met[w.who || `one${w.k}`] ||= { n: 0, name: who, one: w.who ? null : { seed: w.seed, sex: w.sex, age: w.age, role: w.role, how: v.how } }; m.n++; m.y = s.y; m.said = label; if (w.who) { if (P.cold) x.cold[w.who] = label; else delete x.cold[w.who]; }
    const back = more.later || LATER[v.id]?.[id]; if (back) x.later.push({ at: s.y + back[0], text: back[1], fx: back[2], who, label, y: year(s) }); if (more.mark) mark(s, v.id, more.mark[0], say(more.mark[1], s)); if (more.looks) for (const k in more.looks) if (k === 'festival') { s.looks.festival = true; x.fest = s.y + more.looks[k]; } else s.looks[k] = more.looks[k];
    wait(s); s.news.push({ ...shows(P, w.k), k: w.k }); if (broke) note(s, `${broke} has heard it too. You had said something else.`, 'warn', { tone: 'warn' }); return say(after, s).replace(/^(He|She) /, `${who} `);
}
// Who could help now, if one has not asked already.
export const canHelp = (s, c, not) => KEYS.filter(k => k !== not && s.x.met[k] && alive(s, k) && !s.x.wait.some(w => w.who === k) && !s.x.deeds[k] && !s.x.cold[k] && CAST[k].helps[c]).sort((a, b) => CAST[b].helps[c] - CAST[a].helps[c])[0];
function helper(s, c, not) { const k = canHelp(s, c, not); return k ? `Ask ${CAST[k].name}. If anybody knows what to do now, it is ${CAST[k].sex === 'f' ? 'she' : 'he'}.` : 'I do not know anybody who could help. You should have met more people.'; }

/* ---------- what one sees, and how somebody careful plays ---------- */

const SEEN = { economy: ['empty stalls', 'few stalls', 'busy stalls', 'stalls down to the river'], military: ['an open gate', 'gaps in the guard', 'guards at the gate', 'spears everywhere'], people: ['dark houses', 'some dark houses', 'lit houses', 'children in every lane'], belief: ['a cold fire', 'a small fire', 'singing at the fire', 'singing in the whole town'] }, stepOf = v => v < 20 ? 0 : v < 38 ? 1 : v < 70 ? 2 : 3;
function tells(s) {
    const x = s.x, out = [`You see ${Object.keys(s.d).map(k => SEEN[k][stepOf(s.d[k])]).join(', ')}.`]; if (x.said && s.t - x.said.at < 14) out.push(`Somebody says in passing: “${x.said.t}”`); if (!x.talk) { if (x.wait.length) out.push(`${x.wait.length === 1 ? 'Somebody waits' : `${x.wait.length} people wait`} to speak to you. You will not get to all of them.`); else out.push('Nobody is waiting at the moment.'); }
    const k = seeable(s).filter(k => !x.deeds[k]); if (k.length) out.push(`People you know, who would do something for you once: ${k.map(k => `${CAST[k].name}${x.cold[k] ? ' (hurt)' : ''}`).join(', ')}.`); if (s.memory && x.keep) out.push(`Since the fall: ${DOMAINS[x.keep].name} loses only half as much.`); return out;
}
const weight = (s, k) => [3, 2, 1, .5][stepOf(s.d[k])];
// As a person reads a hint: who gains, who pays, whether it helps in this trouble. No numbers.
const worth = (s, fx) => { const P = parts(fx); let n = 0; for (const k in P.by) n += (P.by[k] > 0 ? 8 : -5) * weight(s, k); if (s.crisis && P.ease) n += P.ease >= .25 ? 8 : P.ease < .1 ? -4 : 2; if (P.tags.includes('force') || P.tags.includes('hide')) n -= 2; if (breaks(s, P)) n -= 6; return n; };
function careful(s) {
    const x = s.x, t = x.talk; if (t?.find) return x.cold[t.find] ? 'sorry' : x.deeds[t.find] ? 'leave' : 'deed';
    if (t) { const w = x.wait.find(w => w.k === t.k); return BY[w.id].picks.slice().sort((a, b) => worth(s, b[3]) - worth(s, a[3]))[0][0]; }
    if (x.cool <= 0) { const c = s.crisis, all = seeable(s).filter(k => !x.deeds[k] && !x.cold[k]), k = all.filter(k => c && CAST[k].helps[c.id] >= .2).sort((a, b) => CAST[b].helps[c.id] - CAST[a].helps[c.id])[0] || all.find(k => stepOf(s.d[top(parts(CAST[k].deed[2]).by)]) === 0) || all.find(k => CAST[k].gone - s.y < 6); if (k && (!x.wait.length || c)) return `find:${k}`; }
    const w = x.wait.slice().sort((a, b) => patience(a) - patience(b) || a.left - b.left)[0]; return w ? `hear:${w.k}` : null;
}
function favour(s, d) {
    const x = s.x, t = x.talk, gain = fx => (parts(fx).by[d] || 0); if (t?.find) return x.cold[t.find] || x.deeds[t.find] ? 'leave' : 'deed'; if (t) { const w = x.wait.find(w => w.k === t.k); return BY[w.id].picks.slice().sort((a, b) => gain(b[3]) - gain(a[3]))[0][0]; }
    const k = x.cool <= 0 && seeable(s).find(k => !x.deeds[k] && !x.cold[k] && top(parts(CAST[k].deed[2]).by) === d); if (k) return `find:${k}`; const w = x.wait.slice().sort((a, b) => Math.max(...BY[b.id].picks.map(p => gain(p[3]))) - Math.max(...BY[a.id].picks.map(p => gain(p[3]))))[0]; return w ? `hear:${w.k}` : null;
}

/* ---------- ruins and ends ---------- */

function memories(s) { const k = best(s)[0]; return k ? [{ id: `who:${k}`, label: `What ${CAST[k].name} said`, hint: 'Houses, songs and trust come back first', text: CAST[k].left }] : []; }
function again(s, id) {
    const x = s.x; x.wait = []; x.talk = null; x.due = 0; x.next = 1; x.deeds = {}; x.cold = {}; x.cool = 0; x.later = []; x.here = null; x.told = null; x.keep = id in s.d ? id : null; x.last = s.y; x.log = [];
    if (id.startsWith('who:')) change(s, { people: 14, belief: 14, trust: 12 }); note(s, 'Whoever is left has time now, and would do everything for you once more.', 'people', { tone: 'good' });
    if (s.y > 199 && !x.f.last) { const w = come(s, BY.last); w.left = 60; x.talk = { k: w.k }; }
}
function ending(s, how) {
    const x = s.x, b = best(s), left = b.slice(0, 2).map(k => CAST[k].left), high = Object.keys(s.d).filter(k => s.d[k] >= 70).map(k => DOMAINS[k].high), known = [...left, ...high].slice(0, 3); if (how === 'fallen') return { known: left.slice(0, 1) };
    if (x.f.last === 'tell' && b[0]) return { id: `name_${b[0]}`, title: CAST[b[0]].end[0], text: CAST[b[0]].end[1], known }; if (x.f.last === 'self') { const v = VOICES.filter(v => v.who in CAST && x.f[v.id] === 'gone').sort((a, b) => (x.met[a.who]?.n || 0) - (x.met[b.who]?.n || 0))[0]; if (v) { const C = CAST[v.who]; return { id: `chair_${v.who}`, title: `A chair for ${C.name}`, text: `It stands beside your door, and nobody sits on it. ${C.name} waited there in year ${x.when[v.id].y}, and went.`, known }; } }
    if (x.gone > x.heard * 1.1) return { id: 'nobody', title: 'Nobody knocks any more', text: 'They talk to each other now, and it works. Your door still has a very fine handle.', known }; return { known };
}

export default {
    id: 'voices', name: 'Voices', line: 'Nobody hands you a report. People come and talk.', how: ['Tap somebody who waits, and answer. You will not get to everybody, but whoever you listened to will help you once, if you go and ask.'],
    pace: .8, wear: 1.22,
    start(s) { s.x = { f: {}, when: {}, wait: [], talk: null, due: 3, next: 0, k: 0, met: {}, deeds: {}, cold: {}, dead: {}, names: [], word: null, told: null, here: null, later: [], log: [], hums: [], hum: 9, said: null, heard: 0, gone: 0, back: 0, falls: 0, blame: null, keep: null, cool: 0, fest: 0, round: 0, last: 0 }; come(s, BY.dunet1); come(s, BY.hekan1); come(s, BY.one_loaf); [1, 1, 0].forEach((n, i) => { s.x.wait[i].turns = n; }); s.x.due = 0; s.x.next = PAUSE; s.news.length = Math.min(s.news.length, 2); },
    tick, asks, moves, act, tells, careful, favour, struck, memories, again, ending, holds: s => s.x.here === s.crisis?.id && s.x.wait.some(w => BY[w.id].trouble === s.crisis.id),
    // Nobody answers: whoever was speaking goes away with it.
    skip(s) { const t = s.x.talk; if (t?.k) { const w = s.x.wait.find(w => w.k === t.k); if (w) goes(s, w); } s.x.talk = null; }
};
