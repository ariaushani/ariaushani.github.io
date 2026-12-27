// The Storm. Trouble flares up at real places, a ring runs down, one of three crews runs there: gently and slowly, or hard and at once.
// What is left alone grows from one to three and draws in its neighbours. What was done hard comes back. What was done gently comes back as well.
//
// s.x: { list: [trouble], crews, wave, back: [what returns], kept: [ids], fear 0..100, streak, help (seconds), … }
// a trouble: { id, kind, at, n, sex, size 1..3, left, full, how: null|'soft'|'hard', crew: null|index, born, from, late, i (which text), k (which kind of the old deed) }
import { change, clamp, ease, mark, note, pick, roll, tag, year, YEARS } from '../../core/society.js';
import { person } from '../../core/people.js';
import { AGAIN, ASKS, BACK, CALLED, CALMS, FEAR, FEARLESS, HELP, KEEPS, KINDS, LAST, LOST, PLACES, THANKS, TROUBLES, WAVES } from './words.js';
export { KINDS, KEEPS, PLACES, WAVES };

const PACE = .262, SLOW = .6, MOST = 6;
// Where a wave begins, where its crisis is first seen, where it strikes, where it ends (years); the engine sets the crises.
const TIMES = [[0, 6, 14, 14], [14, 22, 31, 38], [38, 47, 55, 62], [62, 74, 82, 89], [89, 98, 106, 113], [113, 121, 129, 136], [136, 144, 152, 159], [159, 165, 172, 179], [179, 188, 197, 204]];
const LEADS = { lowriver: 'dry', strangers: 'stranger', fever: 'fever', thief: 'thief', raiders: 'raid', strike: 'strike', fire: 'smoke', highriver: 'water' };
// What else happens in a wave, besides the leading trouble. All four parts of society are always in it.
const MIX = [
    ['quarrel', 'smoke', 'thief', 'odd', 'fever', 'hunger'], ['quarrel', 'hunger', 'odd', 'fever', 'crack', 'grief', 'thief'], ['quarrel', 'thief', 'rumour', 'smoke', 'boat', 'grief', 'hunger'],
    ['grief', 'hunger', 'boat', 'rumour', 'quarrel', 'thief', 'odd'], ['rumour', 'hunger', 'guard', 'smoke', 'crack', 'grief', 'stranger'], ['boat', 'grief', 'smoke', 'thief', 'rumour', 'stranger', 'crack'],
    ['rumour', 'hunger', 'guard', 'odd', 'smoke', 'fever', 'quarrel'], ['grief', 'thief', 'crack', 'fever', 'rumour', 'boat', 'odd'], ['grief', 'raid', 'fever', 'hunger', 'crack', 'smoke', 'rumour', 'stranger']
];
const PULLS = { quarrel: 'rumour', smoke: 'smoke', fever: 'fever', thief: 'quarrel', hunger: 'thief', grief: 'rumour', boat: 'raid', raid: 'smoke', stranger: 'quarrel', strike: 'hunger', water: 'water', dry: 'quarrel', rumour: 'quarrel', guard: 'rumour', roof: 'grief', odd: 'rumour', crack: 'grief' };
export const NEAR = { fields: ['stores', 'temple'], stores: ['boats', 'court', 'fields'], boats: ['market', 'stores'], market: ['healers', 'court', 'boats'], healers: ['houses', 'market'], houses: ['healers', 'wells', 'gate'], wells: ['court', 'houses', 'school'], court: ['wells', 'market', 'temple'], temple: ['school', 'court', 'fields'], school: ['temple', 'wells'], gate: ['houses', 'wells'] };
const AT = { fields: [-4.5, -4.5], stores: [-4, -1], market: [-1.5, 4.5], wells: [4, 0], houses: [7, 7], healers: [1, 8], gate: [15, 4], court: [0, 0], temple: [2.5, -6.5], school: [6.5, -6.5], boats: [-7, 2.5] };
const SPOTS = Object.keys(AT), far = (a, b) => Math.hypot(AT[a][0] - AT[b][0], AT[a][1] - AT[b][1]);

const old = k => BACK[k] ? k : 'quarrel';
const has = (s, id) => s.x.kept.includes(id), kind = T => KINDS[T.kind], fill = (t, T) => t.replace(/\{(\w+)\}/g, (_, k) => ({ n: T.n, y: T.y, he: T.sex === 'f' ? 'she' : 'he', He: T.sex === 'f' ? 'She' : 'He', him: T.sex === 'f' ? 'her' : 'him', his: T.sex === 'f' ? 'her' : 'his', His: T.sex === 'f' ? 'Her' : 'His' })[k] ?? _);
const say = (s, text, icon, T, more = {}) => s.news.push({ type: 'note', text, icon, at: T?.at, small: true, ...more }), show = (s, ev, T, more = {}) => s.news.push({ type: 'storm', ev, id: T?.id, at: T?.at, kind: T?.kind, ...more });
const speed = s => s.x.slow ? SLOW : 1, stage = f => f >= 74 ? 3 : f >= 46 ? 2 : f >= 17 ? 1 : 0;
export const wave = s => WAVES[s.x.wave];
// Where the wave stands: rest, signs, thick, climax, silence.
export function phase(s) { const x = s.x, [, told, here] = TIMES[x.wave]; return x.quiet || x.ask || x.done ? 'silence' : x.rest > 0 ? 'rest' : s.y < told || x.again ? 'signs' : s.y < here ? 'thick' : x.wave ? 'climax' : 'thick'; }

/* ---------- words of a trouble ---------- */

// Texts are drawn like cards: none twice before all have been seen.
function card(s, key, n) { const u = s.x.seen[key] ||= []; if (u.length >= n) u.length = 0; const left = []; for (let i = 0; i < n; i++) if (!u.includes(i)) left.push(i); const i = pick(s, left); u.push(i); return i; }
export const text = T => fill(T.y ? T.kind === 'roof' && !T.k ? TROUBLES.roof[T.i][1] : BACK[old(T.k || T.kind)][T.i] : TROUBLES[T.kind][T.i][1], T);
export const place = T => PLACES[T.at][0];
const ended = (s, T, how) => T.y && !(T.kind === 'roof' && !T.k) ? fill(BACK.ends[how][card(s, `end${how}`, BACK.ends[how].length)], T) : fill(TROUBLES[T.kind][T.i][how === 'soft' ? 2 : 3], T);
export const banned = (s, T) => has(s, 'nobeat') && (T.at === 'market' || T.at === 'wells') && T.kind !== 'smoke' && T.kind !== 'raid' && T.kind !== 'water' && T.kind !== 'guard';

/* ---------- how long it takes ---------- */

export const way = (s, a, b) => a === b ? 0 : Math.max(1, Math.round((1 + far(a, b) / 5.5 * [1, 1.3, 1.6][s.era]) * (has(s, 'lanes') ? .5 : 1) * (s.x.near ? .6 : 1) * (s.memory?.id === 'running' ? 0 : 1)));
export function work(s, T, how, c) {
    if (how === 'hard') return 3; const K = kind(T); let t = K.time * 1.7 + (T.size - 1) * 5 + [0, 2, 4, 5][stage(s.x.fear)];
    if (c && c.wait === T.at) t *= .6; if (s.x.help > 0) t *= .75; if (T.kind === 'fever' && has(s, 'herbs')) t *= .5; if (banned(s, T)) t *= .7; if (s.memory?.id === 'asking') t -= 2; if (s.memory?.id === 'people' && K.dom === 'people') t *= .75; return Math.max(4, Math.round(t));
}
const free = s => s.x.crews.filter(c => c.job === null), left = c => c.job === null ? 0 : c.go + c.work;
// Who would go: the crew that waits there, or the nearest free one; one that waits elsewhere only when there is no other.
function best(s, T) { return free(s).map(c => [c, way(s, c.at, T.at) + (c.wait && c.wait !== T.at ? 3.5 : 0)]).sort((a, b) => a[1] - b[1])[0]?.[0] || null; }
// How many seconds from now until it is over.
export function lasts(s, T, how) {
    if (T.crew !== null) { const c = s.x.crews[T.crew]; return Math.ceil((how === 'hard' && T.how === 'soft' ? c.go + 3 : left(c)) / speed(s)); }
    const c = best(s, T); if (c) return Math.ceil((way(s, c.at, T.at) + work(s, T, how, c)) / speed(s)); const n = s.x.crews.slice().sort((a, b) => left(a) - left(b))[0]; return Math.ceil((left(n) + way(s, n.at, T.at) + work(s, T, how, n)) / speed(s));
}
export const holds = (s, T) => Math.max(0, Math.ceil(T.left / speed(s)));

/* ---------- a trouble begins, grows, breaks ---------- */

const RING = [0, 19, 14, 11];
function ring(s, T) {
    let t = RING[T.size] + [6, 3, 1, 0, 0, 0, 0, -1, -1][s.x.wave] - (phase(s) === 'climax' ? 3 : 0); const K = kind(T); if (K.nature === 'fast') t *= .9; if (T.kind === 'odd') t *= 1.25; if (has(s, 'ears')) t += 4; if (has(s, 'wall') && (T.at === 'gate' || T.at === 'houses')) t *= 1.5; if (has(s, 'reeds')) t *= T.kind === 'water' ? 1.6 : T.kind === 'boat' || T.kind === 'raid' ? .8 : 1; if (has(s, 'granary') && T.kind === 'hunger') t *= 1.4; if (s.memory?.id === 'military') t *= 1.2; return Math.round(t);
}
function begin(s, k, { at, size = 1, y, from, name, i, quiet } = {}) {
    const x = s.x; if (x.list.length >= MOST) return null; const taken = x.list.map(T => T.at), again = !!y && !(k === 'roof' && !from); let where = at;
    // The texts belong to places: the first unseen one whose place is free.
    if (!again) { const u = x.seen[k] ||= []; let fit = TROUBLES[k].map((t, j) => j).filter(j => !taken.includes(TROUBLES[k][j][0]) && (!at || TROUBLES[k][j][0] === at) && (x.wave > 0 || TROUBLES[k][j][0] !== 'gate' && TROUBLES[k][j][0] !== 'school')); let fresh = fit.filter(j => !u.includes(j)); if (!fresh.length && at) { fit = TROUBLES[k].map((t, j) => j).filter(j => !taken.includes(TROUBLES[k][j][0])); fresh = fit.filter(j => !u.includes(j)); } if (!fresh.length) { if (!fit.length || !quiet && k !== 'boat') return null; fresh = fit; } const lead = wave(s).at, near = fresh.filter(j => lead.includes(TROUBLES[k][j][0])), open = fresh.filter(j => !taken.some(p => far(p, TROUBLES[k][j][0]) < 5)); const from = near.length && roll(s) < .6 ? near : open.length ? open : fresh; i ??= pick(s, from); u.push(i); where = TROUBLES[k][i][0]; if (taken.includes(where)) return null; }
    else { if (!where || taken.includes(where)) return null; const b = old(from || k); i = card(s, `back${b}`, BACK[b].length); }
    const p = name ? { name: name.n, sex: name.sex } : person(() => roll(s), { not: x.names, role: k === 'guard' ? 'military' : 'people' }); if (!name) { x.names.push(p.name); if (x.names.length > 120) x.names.shift(); }
    const T = { id: ++x.n, kind: k, at: where, n: p.name, sex: p.sex, size, left: 0, full: 0, how: null, crew: null, born: s.t, i, tired: 0 }; if (y) T.y = y; if (from) T.k = from;
    // Where people are afraid, nobody tells you while it is small.
    if (size === 1 && !y && stage(x.fear) >= 2 && !has(s, 'ears') && x.mute-- <= 0) { x.mute = stage(x.fear) === 3 ? 0 : 1; T.size = 2; T.late = true; }
    T.full = T.left = ring(s, T); x.list.push(T); x.total++; if (k === wave(s).lead && !y) x.met[1]++; show(s, 'new', T, { size: T.size }); const c = x.crews.find(c => c.wait === where && c.job === null); if (c) show(s, 'met', T); return T;
}
const WORTH = { economy: 1.6, military: 1, people: 1.3, belief: .95 };
const hurt = (s, T, n, why) => change(s, { [kind(T).dom]: -n }, why || kind(T).why);
function grow(s, T) {
    const x = s.x, K = kind(T);
    // While people help each other, what is small ends by itself.
    if (x.help > 0 && T.size === 1 && T.crew === null) { x.list = x.list.filter(o => o !== T); say(s, `${place(T)}: the neighbours have done it.`, 'check', T); show(s, 'ends', T, { how: 'soft' }); return; }
    if (T.size === 1 && x.friend && T.crew === null) { /* the friend waits for something bigger */ }
    if (T.size === 2 && x.friend && T.crew === null) { x.friend = false; x.list = x.list.filter(o => o !== T); change(s, { [K.dom]: 2 }); show(s, 'friend', T); show(s, 'ends', T, { how: 'soft' }); return note(s, `Boats from the other bank. ${PLACES[T.at][0]}, your friend was there before you.`, 'ships', { at: T.at }); }
    if (T.size < 3) { T.size++; x.grew[T.size]++; x.grown++; T.full = T.left = ring(s, T); if (T.crew !== null && T.how === 'soft') x.crews[T.crew].work += 3; hurt(s, T, T.size === 2 ? 2.6 : 4.5); show(s, 'grow', T, { size: T.size }); x.streak = Math.min(x.streak, 2); if (T.size === 3) draw(s, T); return; }
    gone(s, T);
}
// At three it draws in its neighbours.
function draw(s, T) { const taken = s.x.list.map(o => o.at), at = NEAR[T.at].find(p => !taken.includes(p)); if (at) begin(s, PULLS[T.kind], { at, quiet: true }); }
function gone(s, T) {
    const x = s.x, K = kind(T), L = LOST[T.kind], line = fill(L[card(s, `lost${T.kind}`, L.length)], T); x.list = x.list.filter(o => o !== T); const c = x.crews[T.crew]; if (c) rest(c, T.at);
    hurt(s, T, 10); const other = { economy: 'people', military: 'people', people: 'belief', belief: 'people' }[K.dom]; change(s, { [other]: has(s, 'names') ? -.8 : -2.4 }, K.why); tag(s, 'broken', .25); if (s.crisis && LEADS[s.crisis.id] === T.kind) ease(s, -.16);
    x.streak = 0; x.help = 0; x.lost++; x.alone++; if (/\{n\}/.test(L.join(''))) x.dead = [...x.dead, T.n].slice(-30); show(s, 'lost', T); note(s, line, 'sad', { at: T.at, tone: 'bad' }); look(s, 9, line, c ? 'The crew was there, and too slow.' : T.how ? 'Every crew was somewhere else.' : `Nobody had come for ${Math.max(20, Math.round((s.t - T.born) * speed(s) / 10) * 10)} seconds.`);
}
// Over before anybody came: it is no catastrophe, and it is not forgotten.
function forgotten(s, T) { const x = s.x; x.list = x.list.filter(o => o !== T); x.alone++; x.late++; hurt(s, T, 4); show(s, 'ends', T, { how: 'none' }); look(s, 4.5, `${PLACES[T.at][0]} they waited until it was dark.`, 'No crew came.'); }
// What hurt most in this wave: told in the silence after it.
const look = (s, weight, text, why = '') => { if (!s.x.worst || weight >= s.x.worst[0]) s.x.worst = [weight, text, why]; };

/* ---------- a crew goes, works, is done ---------- */

const rest = (c, at) => { c.job = null; c.go = c.work = 0; c.at = at; c.wait = null; };
function send(s, T, how) {
    T.how = how; const c = best(s, T); if (!c) return false; const i = s.x.crews.indexOf(c), from = c.at; c.job = T.id; c.go = way(s, from, T.at); c.work = work(s, T, how, c); c.at = T.at; if (c.wait !== T.at) c.wait = null; T.crew = i; show(s, 'go', T, { from, seconds: Math.max(1, c.go), how, crew: i }); return true;
}
function done(s, T, c) {
    const x = s.x, K = kind(T), how = T.how, hot = s.crisis && LEADS[s.crisis.id] === T.kind, line = ended(s, T, how); x.list = x.list.filter(o => o !== T); rest(c, T.at); x[how]++; x.year[how]++; if (T.kind === wave(s).lead && !T.y && T.size < 3) x.met[0]++; show(s, 'ends', T, { how, crew: x.crews.indexOf(c) });
    const g = (1.35 - s.d[K.dom] / 145) * WORTH[K.dom] * (T.size === 3 ? .7 : 1) / x.push ** 1.15, was = stage(x.fear); let well = how === 'soft', bad = false;
    if (how === 'soft') {
        x.fear = clamp(x.fear - 1.2); tag(s, 'gentle', .42);
        if (K.nature === 'own') { well = false; back(s, T, 12, 20); change(s, { military: .5 }); tag(s, 'favour', .3); bad = true; }
        else if (T.kind === 'raid') { well = false; change(s, { economy: -2.4, military: .6 }, 'raiders who were allowed to talk'); if (s.crisis) ease(s, .03); bad = true; }
        else { change(s, { [K.dom]: 3.1 * g }); if (T.kind === 'hunger') { change(s, { economy: -.7, people: .8 }); tag(s, 'share', .35); } if (T.kind === 'dry' || T.kind === 'thief') tag(s, 'share', .25); if (T.kind === 'stranger') { change(s, { people: .6 }); tag(s, 'open', .4); s.pop += 6 * (1 + s.era * 3); } if (T.kind === 'water') tag(s, 'spare', .3); if (T.kind === 'rumour') tag(s, 'honest', .4); if (hot) ease(s, .11 / x.push); }
        if (well && THANKS[T.kind] && ++x.kind % 4 === 0) x.thanks.push({ kind: T.kind, n: T.n, sex: T.sex, y: year(s), at: s.y + 14 + roll(s) * 22 });
        if (has(s, 'elders')) for (const o of x.list) if (o.crew === null && (NEAR[T.at].includes(o.at) || NEAR[o.at].includes(T.at))) { o.left = Math.min(o.full, o.left + 7); show(s, 'calm', o); }
    } else {
        const harsh = K.nature !== 'fast' && K.nature !== 'own' && K.nature !== 'work'; if (harsh) { x.fear = clamp(x.fear + (has(s, 'sticks') ? 6 : 5) * (s.memory?.id === 'trust' || s.memory?.id === 'freedom' ? .6 : 1)); tag(s, 'force', has(s, 'sticks') ? .12 : .26); x.harsh++; x.year.harsh++; }
        if (K.nature === 'fast') { change(s, { [K.dom]: (T.kind === 'raid' ? 3 : 2) * g }); well = true; if (T.kind === 'smoke') { change(s, { people: -.8 }, 'houses that were torn down'); if (T.at === 'houses' || x.torn++ % 2 === 0) x.back.push({ kind: 'roof', at: T.at, n: T.n, sex: T.sex, y: year(s), due: s.y + 9 + roll(s) * 14 }); } if (T.kind === 'water') { tag(s, 'fell', .55); s.looks.felled = (s.looks.felled || 0) + 1; } if (hot) ease(s, .1 / x.push); }
        else if (K.nature === 'own') { change(s, { military: 2.4 * g }); tag(s, 'share', .5); x.fear = clamp(x.fear - 6); well = true; }
        else if (K.nature === 'work') change(s, { military: .7, economy: -.8 }, 'things that were pulled down');
        else if (K.nature === 'heart' && T.kind !== 'hunger' && !has(s, 'names')) {
            bad = true; change(s, { [K.dom]: -.6 }); x.year.burst++; const taken = x.list.map(o => o.at).concat(T.at), at = NEAR[T.at].filter(p => !taken.includes(p)).slice(0, T.size > 1 || hot ? 2 : 1); const next = at.map(p => begin(s, T.kind, { at: p, size: 2, quiet: true })).filter(Boolean); show(s, 'burst', T);
            if (next.length) { look(s, 6, `${PLACES[T.at][0]} you had it cleared.`, `Then it was ${next.map(o => PLACES[o.at][1]).join(' and ')}.`); note(s, `Now it is ${next.map(o => PLACES[o.at][1]).join(' and ')}.`, 'warn', { at: next[0].at, tone: 'warn' }); }
        } else { change(s, { [K.dom]: 3.2 * g }); if (T.kind === 'fever') { change(s, { belief: -.8 }, 'doors that were shut'); x.dead = [...x.dead, T.n].slice(-30); } if (T.kind === 'stranger') tag(s, 'shut', .5); if (T.kind === 'rumour') tag(s, 'hide', .3); if (T.kind === 'hunger') tag(s, 'favour', .4); if (hot) ease(s, .05); if (!(has(s, 'judge') && ['quarrel', 'thief', 'rumour'].includes(T.k || T.kind))) back(s, T, 9, 24); }
        if (has(s, 'sticks')) { const o = x.list.filter(o => o.crew === null && o.size === 1 && o !== T).sort((a, b) => far(a.at, T.at) - far(b.at, T.at))[0]; if (o && !bad) { x.list = x.list.filter(p => p !== o); show(s, 'ends', o, { how: 'hard' }); say(s, `${place(o)} they saw the sticks coming, and went home.`, 'guard', o); } }
    }
    say(s, line, how === 'soft' ? bad ? 'warn' : 'check' : harshIcon(K), T, { how, bad }); if (T.y) look(s, how === 'soft' ? 3 : 4, `${T.n} came back because of year ${T.y}.`, how === 'soft' ? 'Now it is settled.' : 'It was met in the same way.');
    if (well) { x.year.well++; if (++x.streak >= (has(s, 'runners') || s.memory?.id === 'belief' ? 5 : 8) && x.help <= 0 && stage(x.fear) < 2) { x.streak = 0; x.help = 15; x.helped++; note(s, HELP[card(s, 'help', HELP.length)], 'people', { tone: 'good' }); show(s, 'help'); change(s, { belief: 1.5 }); } } else x.streak = Math.max(0, x.streak - (bad ? 9 : 1)); fearful(s, was);
}
const harshIcon = K => K.nature === 'fast' ? 'check' : 'guard';
function fearful(s, was) { const x = s.x, now = stage(x.fear); if (now > was && now > x.told) { x.told = now; note(s, FEAR[now - 1][card(s, `fear${now}`, 3)], 'trust', { tone: 'warn' }); show(s, 'fear'); } else if (now < was && now < x.told && x.fear < [0, 12, 40, 68][x.told]) { x.told = now; note(s, FEARLESS[card(s, 'brave', FEARLESS.length)], 'people', { tone: 'good' }); } s.looks.quiet = x.told >= 2; }
// What was done hard returns after some years, at the same place, with the same name.
function back(s, T, from, more) { if (T.y && T.kind === 'roof') return; s.x.back.push({ kind: T.kind, k: T.k || T.kind, at: T.at, n: T.n, sex: T.sex, y: year(s), due: s.y + from + roll(s) * more, again: !!T.y }); if (s.x.back.length > 14) s.x.back.shift(); }

/* ---------- the silence after a wave ---------- */

const UP = [null, 'granary reeds lanes', 'open wall crew', 'herbs friend runners', 'judge granary ears', 'drum wall friend', 'names feast elders', 'buckets crew drum', 'reeds friend lanes'];     // what helps against the next one
function silence(s) {
    const x = s.x; x.quiet = 3; for (const T of x.list.slice()) if (T.size === 3 && T.crew === null) gone(s, T); else if (T.size === 2 && T.crew === null) forgotten(s, T); else { x.list = x.list.filter(o => o !== T); show(s, 'ends', T, { how: 'soft' }); } for (const c of x.crews) { rest(c, 'court'); } show(s, 'silence'); x.help = 0;
}
function question(s) {
    const x = s.x, w = x.wave, y = x.year; x.quiet = 0; if (w && s.last && s.last.id === Object.keys(LEADS)[w - 1] && !s.last.well && x.met[0] < x.met[1]) look(s, x.met[0] / x.met[1] < .6 && !x.helpSaid ? 7 : 2.5, `Help came in time to ${x.met[0] || 'none'} of ${x.met[1]} places.`, wave(s).rest); const all = y.soft + y.hard + x.alone, rate = (x.alone + x.grown * .5) / Math.max(4, all); x.push = clamp(x.push + (rate > .3 ? -.18 : rate > .12 ? -.11 : rate < .05 ? .14 : .03), .55, 1.5); x.easy = rate > .3;
    const times = n => n === 1 ? 'Once' : `${n} times`, calm = y.harsh === 0 && x.alone === 0 ? ['Nobody was beaten, and nobody was forgotten.', 'Every one of them was reached, and gently.', 'A whole storm, and no stick was lifted.', 'It was thick, and all of them were reached.', 'They were all asked first.'][w % 5] : x.alone === 0 ? [`${times(y.harsh)} it was done hard, and it was quiet at once.`, `Nothing was left alone. ${y.harsh === 1 ? 'One of them' : `${y.harsh} of them`} will remember how.`][w % 2] : null;
    x.helpSaid = !!x.worst?.[1].startsWith('Help came'); const [, seen, why = ''] = x.worst || [0, calm || 'It is over, and the dust settles.']; let ids;
    if (w === 8) ids = [...(x.dead.length ? ['dead'] : ['crews']), 'deeds', 'tree'];
    else { const no = id => x.kept.includes(id) || x.offered.slice(-3).includes(id), next = UP[w + 1].split(' ').filter(id => !x.kept.includes(id)), rest = Object.keys(KEEPS).filter(id => !no(id) && !next.includes(id) && id !== 'peace' && !(id === 'nobeat' && has(s, 'sticks')) && !(id === 'sticks' && has(s, 'nobeat')) && !(id === 'wall' && has(s, 'open')) && !(id === 'open' && has(s, 'wall'))); const a = next.length ? next[Math.floor(roll(s) * Math.min(2, next.length))] : pick(s, rest), low = Object.keys(s.d).sort((p, q) => s.d[p] - s.d[q])[0], b = pick(s, rest.filter(id => id !== a && KEEPS[id].dom === low).concat(rest.filter(id => id !== a)).slice(0, 4)), c = x.fear >= 36 && !has(s, 'peace') ? 'peace' : w === 1 || w === 4 ? ['nobeat', 'sticks'].find(id => !no(id) && ![a, b].includes(id) && !(id === 'sticks' && has(s, 'nobeat')) && !(id === 'nobeat' && has(s, 'sticks'))) || pick(s, rest.filter(id => id !== a && id !== b)) : pick(s, rest.filter(id => id !== a && id !== b)); ids = [a, b, c].filter(Boolean); x.offered.push(...ids); }
    x.ask = { id: `calm${w}.${s.falls}`, w, title: seen.replace(/\.$/, ''), name: CALMS[w], text: `${why} ${ASKS[w]}`.trim(), ids, count: { soft: y.soft, hard: y.hard, alone: x.alone } };
}
function keep(s, id) {
    const x = s.x, w = x.wave, last = w === 8, K = last ? LAST[id] : KEEPS[id]; if (!K) return 'That is not on offer.'; let p; for (let i = 0; i < 9 && (!p || id === 'crew' && p.name.length > 6); i++) p = person(() => roll(s), { not: x.names, role: 'people' }); x.names.push(p.name); x.ask = null; const line = fill(K.said, { n: p.name, sex: p.sex });
    if (last) { x.done = true; x.stone = id; mark(s, id, K.mark[0], K.mark[1]); if (id === 'tree') tag(s, 'spare', 1); if (id === 'deeds') tag(s, 'honest', 1.2); if (id === 'dead') tag(s, 'kept', 1); if (id === 'crews') change(s, { military: 4 }); return line; }
    x.kept.push(id); change(s, K.price, K.label.toLowerCase()); if (K.moods) change(s, K.moods, K.label.toLowerCase()); mark(s, id, K.mark[0], K.mark[1]); s.book.push({ y: year(s), text: line });
    if (id === 'crew') x.crews.push(crew(p.name)); if (id === 'wall') s.looks.wall = 2; if (id === 'open') { s.looks.wall = 0; s.pop *= 1.08; } if (id === 'feast') s.looks.festival = true; if (id === 'nobeat') s.looks.stones = [...(s.looks.stones || []), { text: 'Nobody is beaten here', crack: 0 }]; if (id === 'friend') x.friend = true; if (id === 'peace') { const was = stage(x.fear); x.fear = clamp(x.fear - 38); x.told = Math.min(x.told, stage(x.fear)); s.looks.quiet = false; x.kept = x.kept.filter(k => k !== 'sticks'); fearful(s, was); }
    next(s, w + 1); return line;
}
function next(s, w) {
    const x = s.x; x.wave = w; x.year = { soft: 0, hard: 0, harsh: 0, burst: 0, well: 0 }; x.alone = 0; x.grown = 0; x.met = [0, 0]; x.worst = null; x.called = false; x.again = false; x.rest = x.easy ? 13 : 9; x.wait = 0; x.lead = 0; x.mix = 0; x.next = null; if (has(s, 'feast')) { x.help = 16; change(s, { economy: -2.5 }, 'feasts'); } s.looks.festival = has(s, 'feast'); if (has(s, 'friend') || s.memory?.id === 'fairness') { x.friend = true; if (w && has(s, 'friend')) change(s, { economy: -1.5 }, 'grain for a friend'); } if (has(s, 'crew')) change(s, { economy: -1.5 }, 'the fourth crew'); if (has(s, 'open')) x.strangers = 1;
    say(s, WAVES[w].says, 'eye', null, { forecast: true });
}
const crew = n => ({ n, at: 'court', wait: null, job: null, go: 0, work: 0 });

/* ---------- one second ---------- */

function tick(s) {
    const x = s.x, dt = speed(s); now = s; if (x.done) { s.y = Math.min(YEARS, s.y + .55); return; } if (x.ask) return; if (x.quiet) { if ((x.quiet -= dt) <= 0) question(s); return; }
    x.fear = clamp(x.fear - .025 * dt); if (x.help > 0) x.help = Math.max(0, x.help - dt);
    // crews: on the way, at work, done
    for (const c of x.crews) if (c.job !== null) { const T = x.list.find(o => o.id === c.job); if (!T) { rest(c, c.at); continue; } if (c.go > 0) { c.go -= dt; if (c.go <= 0) { c.work += c.go; c.go = 0; show(s, 'there', T, { how: T.how }); } } else c.work -= dt; if (c.go <= 0 && c.work <= 0) done(s, T, c); }
    // rings: they stand still while somebody is there, except where it burns, floods or fights
    for (const T of x.list.slice()) { if (!x.list.includes(T)) continue; const c = x.crews[T.crew], there = c && c.go <= 0; if (there && (T.how === 'hard' || kind(T).nature !== 'fast' || T.kind === 'smoke' && has(s, 'buckets') || c.wait === T.at)) continue; const waits = !c && x.crews.some(c => c.wait === T.at && c.job === null); if ((T.left -= dt * (waits ? .4 : 1)) <= 0) grow(s, T); }
    // orders that wait for a crew
    for (const T of x.list.filter(T => T.how && T.crew === null).sort(urgent)) if (free(s).length) send(s, T, T.how);
    // somebody returns a kindness
    const th = x.thanks.find(o => s.y >= o.at); if (th && x.list.length > 1) { const T = x.list.filter(o => o.crew === null && o.kind !== 'guard').sort(urgent)[0]; if (T) { x.thanks = x.thanks.filter(o => o !== th); x.list = x.list.filter(o => o !== T); change(s, { [kind(T).dom]: 2 }); show(s, 'ends', T, { how: 'soft', thanks: true }); note(s, `${place(T)}: ${fill(THANKS[th.kind], th)}`, 'trust', { at: T.at, tone: 'good' }); look(s, 5, fill(THANKS[th.kind], th)); } }
    const end = TIMES[x.wave][3]; if (s.y >= end && !s.crisis) return silence(s); if (s.y > end - 1.6) return;
    if (x.rest > 0) { x.rest -= dt; if (has(s, 'drum') && !x.next) plan(s); return; }
    if ((x.wait -= dt) <= 0) { const ph = phase(s), g = { signs: 11.5, thick: 7.2, climax: 3.9 }[ph] || 10; if (x.list.length >= MOST) { const T = x.list.filter(T => T.crew === null).sort(urgent)[0]; if (T) T.left -= 3; } x.wait = g * [1.05, 1.05, 1.02, 1, .96, .93, .9, .87, .85][x.wave] / x.push * (.85 + roll(s) * .3); if (x.next) { begin(s, x.next.kind, x.next); x.next = null; } else { const o = choose(s); if (!begin(s, o.kind, o)) begin(s, wave(s).lead, { quiet: true }); } if (has(s, 'drum')) plan(s); }
}
const urgent = (a, b) => b.size - a.size || a.left - b.left;
// What comes next: something old that is due, the leading trouble, or the one of the mix whose part of society was longest left in peace.
function choose(s) {
    const x = s.x, due = x.back.find(o => s.y >= o.due && !x.list.some(T => T.at === o.at)); if (due && x.from !== 'back') { x.back = x.back.filter(o => o !== due); x.from = 'back'; return due.kind === 'roof' ? { kind: 'roof', at: due.at, y: due.y, name: due, ...roofed(s) } : { kind: due.kind, from: due.k, at: due.at, y: due.y, name: due, size: due.again ? 2 : 1 }; } x.from = '';
    const strong = phase(s) === 'signs' ? .3 : .52, w = wave(s); x.lead += strong; if (x.lead >= 1 && !(w.lead === 'stranger' && has(s, 'open') && !s.crisis)) { x.lead--; return { kind: w.lead }; }
    const mix = MIX[x.wave].filter(k => !(k === 'stranger' && has(s, 'open'))), k = mix[(x.mix++ + s.seed) % mix.length], hits = stage(x.fear) >= 2 && x.mix % 3 === 0 ? 'guard' : has(s, 'granary') && x.mix % 5 === 0 ? 'thief' : k; return { kind: hits, size: hits === 'raid' && has(s, 'open') ? 2 : 1 };
}
const roofed = s => { const i = card(s, 'roof', TROUBLES.roof.length); return { i, at: TROUBLES.roof[i][0] }; };
// With the drum one hears it before it is there: the place is known.
function plan(s) { const x = s.x, o = choose(s); if (!o.at && TROUBLES[o.kind]) { const taken = x.list.map(T => T.at), u = x.seen[o.kind] || [], fit = TROUBLES[o.kind].map((t, i) => i).filter(i => !u.includes(i) && !taken.includes(TROUBLES[o.kind][i][0]) && (x.wave > 0 || TROUBLES[o.kind][i][0] !== 'gate')); if (fit.length) { o.i = pick(s, fit); o.at = TROUBLES[o.kind][o.i][0]; } } x.next = o; show(s, 'soon', { at: o.at, kind: o.kind }); }

/* ---------- what the player can do ---------- */

const callCost = s => 4 + Math.min(5, s.x.calls);
function act(s, id) {
    now = s; const x = s.x, [what, arg] = id.split(':'); if (what === 'keep') return x.ask ? keep(s, arg) : 'The question is over.'; if (id === 'slower' || id === 'faster') { x.slow = id === 'slower'; return x.slow ? 'Everything takes its time now. It costs nothing.' : 'Everything runs at its own speed again.'; } if (x.ask) return 'First the question.'; if (id === 'look') return;
    if (what === 'gently' || what === 'hard') {
        x.acted = s.t; const T = x.list.find(o => o.id === +arg), how = what === 'hard' ? 'hard' : 'soft'; if (!T) return 'That is over already.'; if (how === 'hard' && banned(s, T)) return 'Nobody is beaten here. It is cut into the stone.';
        if (T.crew !== null) { if (T.how === how) return 'They are at it already.'; if (T.how === 'hard') return 'It is too late for that.'; const c = x.crews[T.crew]; T.how = 'hard'; c.work = 3; x.turned++; show(s, 'turn', T); return; }
        if (!send(s, T, how)) { show(s, 'order', T, { how }); return 'The next free crew goes there.'; } return;
    }
    if (what === 'wait') { const no = id.split(':')[2], c = no !== undefined && x.crews[+no]?.job === null ? x.crews[+no] : free(s).filter(c => c.at !== arg || !c.wait).sort((a, b) => (a.wait ? 1 : 0) - (b.wait ? 1 : 0) || far(a.at, arg) - far(b.at, arg))[0]; if (!AT[arg] || !c) return 'All crews are busy.'; if (x.crews.some(o => o.wait === arg)) return 'Somebody is waiting there already.'; const from = c.at; c.at = c.wait = arg; show(s, 'post', { at: arg }, { from, crew: x.crews.indexOf(c), seconds: way(s, from, arg) }); return; }
    if (id === 'call') {
        if (x.called) return 'Once in a storm. They have to sleep as well.'; if (!x.list.length) return 'There is nothing to come for.'; x.called = true; const n = callCost(s); x.calls++; change(s, { economy: has(s, 'granary') || s.memory?.id === 'economy' ? 0 : -n, belief: -n }, 'calling everybody out'); const hot = s.crisis && x.list.filter(T => T.kind === LEADS[s.crisis.id]).length; if (hot) ease(s, .07 * hot);
        for (const T of x.list) { change(s, { [kind(T).dom]: 1 }); show(s, 'ends', T, { how: 'soft', called: true }); } x.list = []; for (const c of x.crews) rest(c, c.at); show(s, 'call'); x.wait = Math.max(x.wait, 5); s.book.push({ y: year(s), text: CALLED[Math.min(x.calls - 1, CALLED.length - 1)] }); return CALLED[Math.min(x.calls - 1, CALLED.length - 1)];
    }
    return 'That cannot be done now.';
}
function moves(s) {
    now = s; const x = s.x; if (x.ask) return x.ask.ids.map(id => { const K = x.ask.w === 8 ? LAST[id] : KEEPS[id]; return { id: `keep:${id}`, label: K.label, hint: K.hint, icons: K.icons, domain: K.dom }; }); if (x.quiet || x.done) return []; const out = [], n = t => `${t} ${t === 1 ? 'second' : 'seconds'}`;
    for (const T of x.list.slice().sort(urgent)) { const K = kind(T); if (T.crew === null && T.how !== 'soft') out.push({ id: `gently:${T.id}`, label: `${place(T)}, gently: ${K.soft}`, hint: `${n(lasts(s, T, 'soft'))}. ${K.sh}`, domain: K.dom }); if (T.how !== 'hard' && !banned(s, T)) out.push({ id: `hard:${T.id}`, label: `${place(T)}, hard: ${T.crew !== null ? 'end it now, ' + K.hard.toLowerCase() : K.hard}`, hint: `${n(lasts(s, T, 'hard'))}. ${K.hh}`, domain: K.dom }); }
    if (!x.called && x.list.length) out.push({ id: 'call', label: 'Call everyone out', hint: `All of it ends now. Once a storm. Costs belief${has(s, 'granary') || s.memory?.id === 'economy' ? '' : ' and bread'}.` });
    let first = true; if (free(s).length) for (const p of SPOTS) if (!x.list.some(T => T.at === p) && !x.crews.some(c => c.wait === p) && !(x.wave === 0 && (p === 'gate' || p === 'school'))) out.push({ id: `wait:${p}`, label: `Let a crew wait at ${PLACES[p][1]}`, ...(first ? (first = false, { hint: 'Trouble there waits longer, and ends sooner. Slower elsewhere.' }) : {}) });
    out.push(x.slow ? { id: 'faster', label: 'Normal speed' } : { id: 'slower', label: 'Slower', hint: 'Everything at 60 percent. No penalty.' }); return out;
}

/* ---------- what one sees ---------- */

const about = n => n <= 3 ? 'only a moment' : n <= 7 ? 'about five seconds' : n <= 12 ? 'about ten seconds' : n <= 17 ? 'about fifteen seconds' : n <= 22 ? 'about twenty seconds' : 'about half a minute', BIG = ['', 'small', 'bigger', 'as big as it gets, and next it breaks'];
export const mood = s => ['They call you when something happens.', 'They step aside when your crews come.', 'They tell you late, when it is big already.', 'They tell you nothing any more.'][stage(s.x.fear)];
function tells(s) {
    now = s; const x = s.x, out = []; if (x.ask) { const c = x.ask.count; return [`${x.ask.name}. This storm: ${c.soft} gently, ${c.hard} hard, ${c.alone} left alone.`, mood(s)]; } if (x.done) return ['The water goes. Nobody calls.']; if (x.quiet) return ['It is suddenly quiet.'];
    const list = x.list.slice().sort(urgent); if (!list.length) out.push('Nothing is burning, and nobody shouts.');
    for (const T of list) { const c = x.crews[T.crew]; out.push(`${place(T)}, ${kind(T).name.toLowerCase()}, ${BIG[T.size]}: ${text(T)}${T.late ? ' Nobody had told you.' : ''} ${c ? `${c.n}'s crew ${c.go > 0 ? 'is on the way' : T.how === 'soft' ? 'is there, gently' : 'is there, with sticks'}, ${about(lasts(s, T, T.how))} more.${T.how === 'soft' && kind(T).nature === 'fast' && !(c.wait === T.at) ? ` Meanwhile it grows in ${about(holds(s, T))}.` : ''}` : `It holds for ${about(holds(s, T))}.${T.how ? ' It waits for a free crew.' : ''}`}`); }
    const idle = free(s); out.push(idle.length ? `Free: ${idle.map(c => `${c.n}'s crew (${c.wait ? 'waiting at' : 'at'} ${PLACES[c.at][1]})`).join(', ')}.` : `All ${x.crews.length === 4 ? 'four' : 'three'} crews are busy. The next is free in ${about(Math.min(...x.crews.map(left)) / speed(s)).replace('only ', '')}.`);
    if (x.help > 0) out.push('People are helping each other. Small things end by themselves, and all goes faster.'); if (x.rest > 0 || phase(s) === 'signs') out.push(wave(s).says); if (x.next?.at) out.push(`The drum: next it will be ${PLACES[x.next.at][1]}.`); out.push(mood(s)); if (x.called) out.push('Everybody has been called out once in this storm.'); return out;
}

/* ---------- the simple players: they use only what the page shows ---------- */

const right = (s, T) => { const N = kind(T).nature; return N === 'own' || T.kind === 'raid' ? 'hard' : N === 'fast' ? T.crew === null && (lasts(s, T, 'soft') < holds(s, T) || T.kind === 'smoke' && has(s, 'buckets')) ? 'soft' : 'hard' : 'soft'; };
function careful(s) {
    const x = s.x; if (x.ask) { const low = Object.keys(s.d).sort((a, b) => s.d[a] - s.d[b])[0], up = x.wave < 8 ? UP[x.wave + 1].split(' ') : [], worth = id => { const K = KEEPS[id]; if (!K) return 0; let v = up.includes(id) ? 3 : 1; for (const k in K.price) v += K.price[k] / (s.d[k] < 35 ? 2 : 6); if (id === 'sticks' || id === 'ears') v -= 3; if (id === 'peace') v += 4; if (id === 'crew') v += 2; if (K.dom === low) v += .5; return v; }; return `keep:${x.ask.ids.slice().sort((a, b) => worth(b) - worth(a))[0]}`; } if (x.quiet || x.done || s.t - x.acted < 5) return null;      // somebody who reads needs five seconds for each
    const open = x.list.filter(T => T.how === null).sort(urgent), weight = x.list.filter(T => T.crew === null).reduce((n, T) => n + T.size, 0); if (!x.called && weight >= 7 && Math.min(s.d.economy, s.d.belief) > 24) return 'call';
    const T = open[0]; if (T) { let how = right(s, T); const N = kind(T).nature; if (how === 'soft' && (N === 'man' || N === 'work' || N === 'light' || N === 'guest') && x.list.filter(T => T.crew === null).length > free(s).length && (T.size > 1 || T.left < 9) && x.fear < 40) how = 'hard'; if (how === 'hard' && banned(s, T)) how = 'soft'; return `${how === 'soft' ? 'gently' : 'hard'}:${T.id}`; }
    if (!x.list.length && x.rest > 0) { const at = wave(s).at.find(p => !x.crews.some(c => c.wait === p)); if (at && free(s).length > 1 && !x.crews.some(c => c.wait)) return `wait:${at}`; } return null;
}
function favour(s, d) { const x = s.x; if (x.ask) return `keep:${x.ask.ids.find(id => KEEPS[id]?.dom === d) || x.ask.ids[0]}`; const T = x.list.filter(T => T.how === null && kind(T).dom === d).sort(urgent)[0]; if (!T) return null; const how = right(s, T); return `${how === 'soft' || banned(s, T) ? 'gently' : 'hard'}:${T.id}`; }

let now = null;                     // whose time runs: only so that `pace` can be slower for slow hands
export default {
    id: 'storm', name: 'The Storm', line: 'Everything at once, and only three crews.', KINDS, how: ['Tap a trouble before its ring runs out. Gently takes long and ends it, hard takes three seconds and is remembered.'], wear: .8,
    get pace() { return now?.x?.slow ? PACE * SLOW : PACE; },
    start(s) { const names = []; const crews = [0, 1, 2].map(() => { let p; for (let i = 0; i < 9 && (!p || p.name.length > 6); i++) p = person(() => roll(s), { not: names, role: 'people' }); names.push(p.name); return crew(p.name); }); now = s; s.x = { met: [0, 0], grown: 0, acted: 0, list: [], crews, n: 0, wave: 0, rest: 0, wait: 0, lead: 0, mix: 0, back: [], thanks: [], kept: [], offered: [], seen: {}, names, dead: [], fear: 8, told: 0, mute: 0, streak: 0, help: 0, helped: 0, push: 1, soft: 0, hard: 0, harsh: 0, turned: 0, torn: 0, kind: 0, lost: 0, late: 0, grew: [0, 0, 0, 0], alone: 0, total: 0, calls: 0, called: false, year: { soft: 0, hard: 0, harsh: 0, burst: 0, well: 0 }, half: null, worst: null, ask: null, quiet: 0, done: false, slow: false }; begin(s, 'quarrel', { at: 'wells', i: 0 }); s.x.wait = 9; say(s, WAVES[0].says, 'eye', null, { forecast: true }); },
    tick(s) { tick(s); if (s.x.wave === 5 && !s.x.half) s.x.half = { soft: s.x.soft, harsh: s.x.harsh }; },
    struck(s) { const x = s.x, k = wave(s).lead; ease(s, .06); for (let i = 0; i < 2 && x.list.length < MOST - 1; i++) begin(s, k, { size: i ? 1 : 2, quiet: true }); x.wait = 6; },
    asks(s) { now = s; const a = s.x.ask; return a ? { id: a.id, title: a.title, text: a.text, count: a.count, still: true, picks: moves(s) } : null; },
    wave, moves, act, tells, careful, favour, skip(s) { if (s.x.ask) { const id = s.x.ask.ids.at(-1); keep(s, id); note(s, 'You were asleep. The others have decided.', 'people'); } },
    memories(s) { const x = s.x; return x.harsh > x.soft ? [{ id: 'running', label: 'To run at once', hint: 'Every way takes one second.', text: 'They have sworn that nobody shall ever wait for help again.' }] : [{ id: 'asking', label: 'To ask first', hint: 'Gentle ends sooner.', text: 'One of them still asks "What is it?" before he lifts a hand.' }]; },
    // The second time they live close together: every way is short, nobody is afraid, old grudges are buried.
    again(s, id) { const x = s.x; Object.assign(x, { before: { soft: x.soft, harsh: x.harsh }, list: [], back: [], thanks: [], fear: 0, told: 0, streak: 0, help: 20, called: false, worst: null, ask: null, quiet: 0, rest: 10, wait: 0, again: true, near: true, push: Math.min(x.push, .9), next: null, alone: 0, year: { soft: 0, hard: 0, harsh: 0, burst: 0, well: 0 } }); s.looks.quiet = false; for (const c of x.crews) rest(c, 'court'); if (id === 'fairness') x.friend = true; note(s, 'They live close together, and the old grudges lie under the stones.', 'people', { tone: 'good' }); if (AGAIN[id]) note(s, AGAIN[id], 'star', { tone: 'good' }); },
    ending(s, how) {
        const x = s.x, all = x.soft + x.harsh || 1, hard = x.harsh / all, h = x.half, first = h ? h.harsh / Math.max(1, h.soft + h.harsh) : hard, later = h ? (x.harsh - h.harsh) / Math.max(1, x.soft + x.harsh - h.soft - h.harsh) : hard, known = [`${x.soft} times gently, ${x.harsh} times with sticks.`, x.lost + x.late ? `${x.lost + x.late === 1 ? 'Once' : `${x.lost + x.late} times`} nobody came in time.` : 'Nobody was ever left alone.', x.helped > 5 ? 'They help each other without being asked.' : stage(x.fear) >= 2 ? 'They look at the ground when somebody runs past.' : null].filter(Boolean), end = (id, title, text) => ({ id, title, text, known });
        if (how === 'fallen') return x.calls > 6 ? end('hoarse', 'Called once too often', 'The last time nobody came. They had all been running for years.') : hard > .5 ? end('silent', 'It was very quiet', 'At the end it burnt for a whole day, and nobody dared to tell you.') : { known };
        if (s.falls) { const b = x.before, was = b.harsh / Math.max(1, b.soft + b.harsh), is = (x.harsh - b.harsh) / Math.max(1, x.soft + x.harsh - b.soft - b.harsh); return was > .3 && is < .2 ? end('learned', 'This time they asked first', 'The first town is told as a warning. The second one is told as a story.') : is > .45 ? end('same', 'The same stick', 'They have built everything as it was. The rack for the sticks as well.') : { known }; } if (later > .38 && later > first * 2 + .08) return end('haste', 'What haste has made', 'Old people tell of a ruler who used to ask first. They do not know that it was you.'); if (first > .45 && later < .25) return end('turned', 'The stick put down', 'It took them years to believe it. Now they tell it as if they had always known.'); if (hard > .52) return end('stick', 'The long stick', 'Nobody shouts for help here, and nobody runs. Visitors praise the quiet.'); if (hard > .24) return end('both', 'Two kinds of stories', 'Half the town tells how you came running. The other half looks at the floor, and lets them tell it.');
        if (x.helped >= 9 && hard < .25) return end('hands', 'They no longer call you', 'There was smoke over the stores one day. When you came, it was out, and they were eating.'); if (x.calls >= 7) return end('tired', 'The town that never slept', 'They have saved everything, every time. In the evening they fall asleep at the table.'); if (!x.lost && !x.late && x.grew[2] < 4 && hard < .4) return end('nobody', 'Nobody was left alone', 'Strangers do not believe it. The people here have stopped telling it.'); if (!x.harsh && x.soft > 45) return end('slow', 'The slow hand', 'It took longer here than anywhere else, and most of it never had to be done twice.'); return { known };
    }
};
