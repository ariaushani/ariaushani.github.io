// The Mirror: two towns on two banks. Whatever one answers, the other answers the other way, and both live on by the same rules.
//
// s.other { d, m, pop, marks, era, falls, feel 0..100, ways { matter: { k, y } }, gone, back }   the far bank
// s.x { ways { matter: { k: 'a' | 'b', y } }, lean { line: n }, q the question on the table, echo [{ id, n, at }], next, quiet, ready { look, offer }, away, cast, cross, met, pairs, mixed, bridge, common, pot, lead, turned }
// Notes carry side: 'us' or 'them', so that a page can show each on its own bank.
import { BLOWS, change, clamp, ease, mark, note, ready, roll, year } from '../../core/society.js';
import { DOMAINS, MOODS, CRISES } from '../../core/words.js';
import { person } from '../../core/people.js';
import { ASKS, BACK, BETWEEN, COMPARE, CROSS, CROSSED, ENDS, ENVY, FIRST, GAVE, GOODS, HARMED, HELPED, HELPS, KEPT, LEARNT, LINES, LOOK, MEET, OFFER, OMEN, PITY, POLES, PROUD, RETURN, RUINS, SAID, SAME, STRUCK, TURNED, WHY } from './words.js';

const D = Object.keys(DOMAINS), M = Object.keys(MOODS), PACE = .4, WEAR = [.13, .17, .21], EARLY = 10, LATE = 30, CROSSINGS = [41, 112, 182], GAP = 14, EASE = .2, HELP = .1, COST = 2.3, BIG = [1.38,1.76,1.8], TIDE = [.04,.06,-.08];
const ALL = Object.fromEntries([FIRST, ...ASKS, ...Object.values(STRUCK)].map(q => [q.id, q])), flip = k => k === 'a' ? 'b' : 'a', pole = (line, k) => LINES[line][k];
const mean = d => D.reduce((n, k) => n + d[k], 0) / 4, low = d => D.slice().sort((a, b) => d[a] - d[b])[0], high = d => D.slice().sort((a, b) => d[b] - d[a])[0];
const there = s => !!s.other && !s.other.gone, far = s => ({ d: s.other.d, m: s.other.m, news: [] });
export const mood = f => f >= 62 ? 'glad' : f >= 34 ? 'wary' : 'hostile';
const say = (s, text, icon, side, more) => note(s, side === 'them' ? `Across: ${text}` : text, icon, { side, bare: text, ...more });
const fill = (s, t) => { const c = s.x.cast[s.era], w = s.x.q?.w; return String(t).replace(/\{(\w)\}/g, (_, k) => k === 'o' ? s.x.far[s.era].name : k === 'n' ? s.x.n0 || 90 : k === 'w' ? w ? w.toLowerCase() : 'our well' : k === 'g' ? GOODS[s.x.q?.g || 'economy'] : { e: c.economy, m: c.military, p: c.people, b: c.belief }[k]?.name || ''); };
// The moods give way less and less the further they are pushed.
const feel = (o, by, n = 1) => { const out = {}; for (const k in by) { const v = by[k] * n; out[k] = v * (v > 0 ? (100 - o.m[k]) / 50 : o.m[k] / 50); } change(o, out); };
const like = (s, by) => { by *= .8; if (s.other) s.other.feel = clamp(s.other.feel + (by > 0 ? by * (100 - s.other.feel) / 55 : by * (s.other.feel + 15) / 65)); };
const next = (s, list, key) => { const n = s.x.said[key] = (s.x.said[key] ?? Math.floor(s.seed % list.length) - 1) + 1; return list[n % list.length]; };
// What an answer does to a bank. part: how much of it arrives.
function live(o, q, side, part = 1, y = 0) { const by = {}; for (const k in side.d) by[k] = side.d[k] * part * (side.d[k] > 0 ? BIG[q.era ?? 1] : COST); change(o, by, `${side.w.toLowerCase()}, year ${y}`); const L = LINES[q.line], k = side === q.a ? 'a' : 'b'; feel(o, (k === 'a' ? q.am || L.am : q.bm || L.bm), part); }
const leanOf = ways => { const L = { share: 0, open: 0, swift: 0, trust: 0, living: 0 }; for (const id in ways) if (ALL[id]) L[ALL[id].line] += ways[id].k === 'a' ? 1 : -1; return L; };
// How much a way of living helps in this crisis, −.3 to .3.
const suits = (lean, id) => clamp(HELPS[id].reduce((n, p) => { const l = Object.keys(LINES).find(l => LINES[l].a === p || LINES[l].b === p); return n + lean[l] * (LINES[l].a === p ? 1 : -1) * .075; }, 0), -.3, .3);
// The one habit that helps most just now, and the one that is in the way: said when a crisis is first seen, and again when it is over.
function omens(ways, id) { let good = null, bad = null; for (const w in ways) { const q = ALL[w]; if (!q || w === id) continue; const p = pole(q.line, ways[w].k), n = pole(q.line, flip(ways[w].k)); if (HELPS[id].includes(p)) good = w; if (HELPS[id].includes(n)) bad = w; } return { good, bad }; }
const way = (ways, id) => ALL[id][ways[id].k].w;

export const epithet = lean => Object.keys(LINES).filter(l => Math.abs(lean[l]) > 1).sort((a, b) => Math.abs(lean[b]) - Math.abs(lean[a])).slice(0, 2).map(l => POLES[pole(l, lean[l] > 0 ? 'a' : 'b')].name);
export const grade = v => v >= 60 ? 'strong' : v >= 32 ? 'holds' : v >= 20 ? 'weak' : 'failing';

const V = {
    id: 'mirror', name: 'The Mirror', line: 'Across the river they do the opposite.', how: ['Every question has two honest answers. You live with one, and the far bank lives with the other.'], pace: PACE, wear: 1.2,
    start(s) {
        const R = () => roll(s), used = [], man = (o) => { const p = person(R, { ...o, not: used }); used.push(p.name); return p; }, cast = [0, 1, 2].map(() => Object.fromEntries(D.map(k => [k, man({ role: k })]))), a = man({ role: 'ruler', age: 41 });
        const f0 = man({ role: 'ruler', age: 38 }), f1 = man({ role: 'ruler', age: 44 }), f2 = man({ role: 'ruler', age: 35 }); f0.like = [a.seed]; f1.like = [f0.seed]; f2.like = [f1.seed];
        s.x = { ways: {}, lean: leanOf({}), q: null, echo: [], next: 2, quiet: 0, ready: { look: 8, offer: 13 }, away: null, cast, founder: a, far: [f0, f1, f2], cross: 0, met: {}, since: 0, said: {}, pairs: [], mixed: 0, bridge: false, common: 0, pot: null, lead: 0, swaps: 0, turned: 0, self: 12, asked: {}, struck: null, hist: [], low: {} };
    },

    /* ---------- one second ---------- */

    tick(s) {
        const x = s.x, o = s.other; x.quiet++; if (s.y > 204.4) for (const d of o && !o.gone ? [s.d, o.d] : [s.d]) for (const k of D) d[k] = Math.max(d[k], 9.5); for (const k of D) s.d[k] = clamp(s.d[k] - TIDE[s.era] * PACE); if (o) { alone(s, o); if (x.struck && !s.crisis) farBlow(s); }
        if (s.crisis?.phase === 'told' && x.omen !== s.crisis.id) { x.omen = s.crisis.id; const g = omens(x.ways, x.omen); const how = g.good && g.bad ? 'both' : g.good ? 'good' : 'bad', small = (w, first) => { const n = w && way(x.ways, w); return n ? first ? n : n.toLowerCase() : ''; }, T = g.good || g.bad ? next(s, OMEN[how], `omen${how}`) : ''; if (T) say(s, T.replace(/^\{(\w)\}/, (_, k) => small(k === 'g' ? g.good : g.bad, 1)).replace(/\. \{b\}/, `. ${small(g.bad, 1)}`).replace(/\{(\w)\}/g, (_, k) => small(k === 'g' ? g.good : g.bad)), CRISES[x.omen].icon, 'us', { omen: 1 }); x.quiet = 0; }
        if (x.away && s.y >= x.away.back) home(s);
        if (x.owed?.length && s.y >= x.owed[0].at && x.quiet >= 4 && x.next > 2) { const w = x.owed.shift(); if (there(s)) { change(s, { [w.d]: 5 }); const m = next(s, RETURN[w.d], `r${w.d}`); note(s, m, DOMAINS[w.d].icon, { side: 'them', bare: m, good: 1, whole: 1 }); s.news.push({ type: 'boat', to: 'us', kind: 'help' }); x.quiet = 0; } }
        if (o?.gone && o.back && s.y >= o.back) begin(s);
        if (o && x.quiet >= 6 && x.next > 3) { const i = x.echo.findIndex(e => s.y >= e.at); if (i >= 0) { echo(s, x.echo.splice(i, 1)[0]); x.quiet = 0; } else if (x.quiet >= 6) glance(s); }
        if (x.next > 0) x.next--; if (x.next <= 0 && !x.q) ask(s);
    },
    struck(s, c) {
        const x = s.x, o = s.other; if (!o) return; x.struck = { id: c.id, eased: 0 }; ease(s, suits(x.lean, c.id)); x.struck.eased += suits(leanOf(o.ways), c.id); if (x.known) ease(s, .08);
        if (there(s)) {
            const f = mood(o.feel), g = high(o.d); if (f === 'glad' && o.d[g] > 38) { ease(s, HELP); change(s, { [low(s.d)]: 2 }); const t = next(s, HELPED, 'helped').replace('{g}', GOODS[g]); note(s, t, 'person', { side: 'them', bare: t, good: 1, whole: 1 }); s.news.push({ type: 'boat', to: 'us', kind: 'help' }); }
            else if (f === 'hostile') { ease(s, -.06); change(s, { economy: -4, military: 3 }, 'boats from the far bank'); const t = next(s, HARMED, 'harmed'); note(s, t, 'warn', { side: 'them', bare: t, bad: 1, whole: 1 }); s.news.push({ type: 'boat', to: 'us', kind: 'raid' }); }
            if (x.helping && s.y - x.helping < 12) x.struck.eased += .25;
        }
        x.q = { k: 'struck', id: c.id };
    },

    /* ---------- what is asked, and what one can do ---------- */

    asks(s) {
        const q = s.x.q; if (!q) return null; const c = s.x.cast[s.era];
        if (q.k === 'line' || q.k === 'struck') { const A = q.k === 'line' ? ALL[q.id] : STRUCK[q.id], P = ['a', 'b'].map(k => ({ id: `${q.id}.${k}`, label: fill(s, A[k].l), hint: A[k].h, icons: icons(A[k].d) })); if ((s.seed + q.id.length + q.id.charCodeAt(0)) % 2) P.reverse(); return { id: q.id, who: A.who === 'founder' ? s.x.founder : c[A.who], title: q.k === 'struck' ? CRISES[q.id].name : '', text: fill(s, A.text), picks: P, still: true }; }
        if (q.k === 'meet') { const A = MEET[q.id], them = A.who === 'other'; return { id: q.id, who: them ? s.x.far[s.era] : c[A.who], them, title: them ? 'From the far bank' : '', text: fill(s, A.text), picks: ['a', 'b'].map(k => ({ id: `${q.id}.${k}`, label: fill(s, A[k].l), hint: A[k].h, icons: icons(A[k].d) })), still: true }; }
        if (q.k === 'cross') return { id: `cross${s.x.cross}`, who: s.x.far[s.era], them: true, title: 'The crossing', text: fill(s, CROSS[s.x.cross % 3]), picks: [...q.offers.map((id, i) => ({ id: `cross.${id}`, label: `Take: ${way(s.other.ways, id).toLowerCase()}`, hint: `For it you give: ${way(s.x.ways, id).toLowerCase()}`, icons: icons(bargain(ALL[id], s.x.ways[id].k)) })), { id: 'cross.no', label: 'Everybody keeps their own' }], still: true };
        return null;
    },
    moves(s) {
        const q = V.asks(s); if (q) return q.picks.map(p => ({ id: p.id, label: p.label, hint: [p.hint, words(p.icons)].filter(Boolean).join('; '), domain: p.icons?.find(i => i[0] === '+')?.slice(1) }));
        const out = [], x = s.x; if (!s.other) return out; if (!there(s)) return !x.away && s.y >= x.ready.look ? [{ id: 'look', label: 'Search the ruins', hint: 'Somebody rows over, and brings back what may still be of use' }] : out; if (!x.away && s.y >= x.ready.look) out.push({ id: 'look', label: 'Look across', hint: 'Somebody rows over for three years, and tells the truth to all; you learn what they do better' });
        if (s.y >= x.ready.offer) for (const k in OFFER) if (s.d[OFFER[k].d] > 14) out.push({ id: `offer.${k}`, label: `Offer ${OFFER[k].l.toLowerCase()}`, hint: OFFER[k].h, domain: null }); return out;
    },
    act(s, id) {
        const x = s.x, q = x.q, [a, k] = id.split('.');
        if (a === 'look') { if (q || !s.other || x.away || s.y < x.ready.look) return; const p = person(() => roll(s), { sex: 'f', age: 24, role: 'people' }); x.away = { name: p.name, back: s.y + 3 }; x.ready.look = s.y + 17; s.news.push({ type: 'boat', to: 'them', kind: 'look' }); note(s, `${p.name} takes the small boat, and rows across.`, 'person', { side: 'us' }); return; }
        if (a === 'offer') { const O = OFFER[k]; if (q || !O || !there(s) || s.y < x.ready.offer) return; x.ready.offer = s.y + 16; const need = s.other.d[O.d] < 36; change(s, { [O.d]: -5 }); change(far(s), { [O.d]: need ? 6 : 4 }); like(s, need ? 19 : 11); x.helping = s.y; if (need) (x.owed ||= []).push({ d: O.d, at: s.y + 13 }); x.offers = (x.offers || 0) + 1; s.news.push({ type: 'boat', to: 'them', kind: k }); say(s, next(s, O.s, k), DOMAINS[O.d].icon, 'us', { good: 1, deed: k }); return; }
        if (!q || !k) return; x.quiet = 0; x.next = GAP + Math.floor(roll(s) * 4);
        if (q.k === 'line' || q.k === 'struck') { if (a !== q.id) return; decide(s, q.k === 'line' ? ALL[a] : STRUCK[a], k, q.k); } else if (q.k === 'meet') { if (a !== q.id) return; meet(s, a, k); } else if (q.k === 'cross') cross(s, k, q); if (x.q === q) x.q = null;
        return;
    },
    // Nobody answers: whoever is loudest decides, and it helps nobody.
    skip(s) { const q = s.x.q; if (!q) return; const x = s.x; x.next = GAP; if ((q.k === 'line' || q.k === 'struck') && s.other) { const Q = ALL[q.id], k = roll(s) < .5 ? 'a' : 'b'; if (q.k === 'line') { live(far(s), Q, Q[flip(k)]); } else if (x.struck) x.struck.eased += EASE; for (const d in Q[k].d) if (Q[k].d[d] < 0) change(s, { [d]: Q[k].d[d] }); } else if (!s.other) { s.other = settle(s); } change(s, { [low(s.d)]: -6, belief: -3, trust: -7 }); x.q = null; note(s, 'Nobody has decided, and so the loudest did.', 'warn', { side: 'us' }); },

    /* ---------- what one sees ---------- */

    tells(s) {
        const x = s.x, o = s.other, line = d => D.map(k => `${DOMAINS[k].name} ${grade(d[k])}`).join(', '), out = [`Here: ${line(s.d)}.`]; if (!o) return [...out, 'The far bank is empty.']; if (o.gone) return [...out, o.left ? 'Across: ruins, and fig trees.' : 'Across: ruins, and no light.', x.mixed ? 'Those from the far bank live here now, and do everything the other way.' : ''].filter(Boolean);
        out.push(`Across: ${line(o.d)}.`, `They are ${mood(o.feel)}: ${{ glad: 'lamps along their bank, and boats that come over by day', wary: 'their boats stay on their side', hostile: 'dark boats close to our bank' }[mood(o.feel)]}.`); const a = epithet(x.lean), b = epithet(leanOf(o.ways)); if (a.length || b.length) out.push(`On the river they call us ${a.join(' and ') || 'nothing yet'}, and them ${b.join(' and ') || 'nothing yet'}.`);
        const w = Object.keys(x.ways).filter(id => ALL[id] && o.ways[id]).slice(-4); if (w.length) out.push(`Ours and theirs: ${w.map(id => `${way(x.ways, id).toLowerCase()} / ${way(o.ways, id).toLowerCase()}`).join('; ')}.`);
        if (x.away) out.push(`${x.away.name} is on the far bank, and comes back soon.`); if (s.crisis) { const g = omens(x.ways, s.crisis.id); if (g.good) out.push(`What helps now: ${way(x.ways, g.good).toLowerCase()}.`); if (g.bad) out.push(`What is in the way now: ${way(x.ways, g.bad).toLowerCase()}.`); } return out;
    },

    /* ---------- the ruins and the end ---------- */

    memories(s) { return there(s) ? [{ id: 'across', label: 'What they did better', text: 'One of them has always looked across, and knows it by heart.' }] : []; },
    again(s, id) { turn(s, id); },
    ending(s, how) { return finale(s, how); },

    /* ---------- the simple players: they see what the page shows ---------- */

    careful(s) {
        const q = V.asks(s), x = s.x, o = s.other, need = k => clamp((82 - s.d[k]) / 30, .15, 2.4), worth = by => D.reduce((n, k) => n + (by[k] || 0) * need(k), 0);
        if (!q) { const L = V.moves(s).map(m => m.id); if (!there(s)) return L[0] || null; const weak = low(s.d); if (L.includes('look') && o.d[high(o.d)] > 45 && D.some(k => grade(o.d[k]) === 'strong' || o.d[k] > s.d[k] + 12)) return 'look'; const rich = high(s.d), k = Object.keys(OFFER).find(k => OFFER[k].d === rich), poor = Object.keys(OFFER).find(k => o.d[OFFER[k].d] < 30 && s.d[OFFER[k].d] > 44); if (poor && L.includes(`offer.${poor}`)) return `offer.${poor}`; if (L.includes(`offer.${k}`) && s.d[rich] > 66 && s.d[weak] > 34 && mood(o.feel) === 'hostile') return `offer.${k}`; return null; }
        const c = x.q; if (c.k === 'cross') { let best = 'cross.no', top = 4; for (const id of c.offers) { const v = worth(bargain(ALL[id], x.ways[id].k)); if (v > top) { top = v; best = `cross.${id}`; } } return best; }
        const A = c.k === 'meet' ? MEET[c.id] : ALL[c.id], val = k => { let v = worth(A[k].d); if (c.k === 'meet') v += (A[k].f || 0) * (mood(o.feel) === 'glad' ? .2 : .45); else { const p = pole(A.line, k); if (s.crisis?.phase === 'told' && HELPS[s.crisis.id].includes(p)) v += 5; const m = A[`${k}m`] || LINES[A.line][`${k}m`]; for (const j in m) if (m[j] < 0 && s.m[j] < 34) v += m[j] * .8; } return v; }; return `${c.id}.${val('a') >= val('b') ? 'a' : 'b'}`;
    },
    favour(s, d) { const q = V.asks(s), x = s.x; if (!q) return null; if (x.q.k === 'cross') { const id = x.q.offers.find(id => (bargain(ALL[id], s.x.ways[id].k)[d] || 0) > 0); return id ? `cross.${id}` : 'cross.no'; } const A = x.q.k === 'meet' ? MEET[x.q.id] : ALL[x.q.id]; return `${x.q.id}.${(A.a.d[d] || 0) >= (A.b.d[d] || 0) ? 'a' : 'b'}`; }
};
const icons = (d, part = 1) => Object.entries(d).filter(([, v]) => Math.abs(v * part) >= 2).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v > 0 ? '+' : '-'}${k}`), words = list => (list || []).map(i => `${i[0] === '+' ? 'more' : 'less'} ${DOMAINS[i.slice(1)].name}`).join(', ');

/* ---------- the far bank lives by the same rules ---------- */

const settle = s => ({ d: { economy: 13, military: 10, people: 10, belief: 7 }, rise: 14, m: { ...s.m }, pop: 14, marks: [], era: 0, falls: 0, feel: 44, ways: {}, gone: false, back: null, looks: {} });
function alone(s, o) {
    const x = s.x, m = o.m, dy = PACE; o.era = s.era; o.looks = looksOf(leanOf(o.ways), o, s); s.looks = { ...looksOf(x.lean, s, s), bridge: x.bridge, whole: !!x.turned }; if (o.gone) return; if (o.rise) { o.rise--; const to = { economy: 3, military: 3.2, people: 3.2, belief: 3.4 }; for (const k of D) o.d[k] = clamp(o.d[k] + to[k]); }
    const w = (WEAR[s.era] * V.wear + TIDE[s.era]) * dy * (m.trust < 25 ? 1.6 : m.trust > 75 ? .85 : 1); for (const k of D) o.d[k] = clamp(o.d[k] - w * (D.some(j => j !== k && o.d[j] < 12) ? 1.5 : 1));
    if (m.fairness < 25) o.d.people = clamp(o.d.people - .16 * dy); if (m.freedom < 25) o.d.belief = clamp(o.d.belief - .16 * dy); if (m.nature < 25) o.d.economy = clamp(o.d.economy - .18 * dy); for (const k of M) m[k] += (50 - m[k]) * .004 * dy;
    const want = [60, 600, 3600][s.era] * (.35 + o.d.people / 100 + o.d.economy / 200); o.pop += (want - o.pop) * .05 * dy;
    // They have hands of their own, and mend what is worst. What they feel for us fades, faster where one side is much better off.
    if (s.y >= x.self) { x.self = s.y + 9; if (o.d[low(o.d)] < 30) change(far(s), { [low(o.d)]: 5 }); } const gap = mean(s.d) - mean(o.d); o.feel += (43 - o.feel) * .012 * dy - (Math.abs(gap) > 22 ? .18 * dy : 0); o.feel = clamp(o.feel); if (x.bridge && mood(o.feel) !== 'hostile') { s.d.economy = clamp(s.d.economy + .05 * dy); o.d.economy = clamp(o.d.economy + .05 * dy); }
    x.hist.push(+gap.toFixed(1)); const down = D.filter(k => o.d[k] <= .5), weak = D.filter(k => o.d[k] < 9); for (const k of D) x.low[k] = down.includes(k) ? (x.low[k] || 0) + dy : 0; x.low.two = weak.length > 1 ? (x.low.two || 0) + dy : 0; if (Object.values(x.low).some(v => v >= 6)) { x.low = {}; o.falls++; o.gone = o.fallen = true; x.n0 = Math.max(20, Math.round(o.pop * .3)); o.pop = 0; o.back = null; s.news.push({ type: 'farfall' }); note(s, 'Across the river the lights go out, one after the other.', 'sad', { side: 'them', bare: 'The lights go out, one after the other.', bad: 1 }); x.next = 4; x.fell = true; x.echo = x.echo.filter(e => !e.far); }
}
// What the picture shows of a way of life: walls or none, guards in the lanes, a feast.
function looksOf(lean, o, s) { const L = {}; if (lean.open <= -1) L.wall = s.era && lean.open <= -2 ? 2 : 1; else if (lean.open >= 1) L.wall = 0; if (lean.open <= -3) L.shut = true; if (lean.trust <= -2) L.patrol = lean.trust <= -4 ? 3 : 2; if (lean.trust <= -3 && o.m.freedom < 40) L.quiet = true; if (s.x.feast > s.y) L.festival = true; return L; }
function farBlow(s) {
    const x = s.x, o = s.other, { id, eased } = x.struck; x.struck = null; const g = omens(x.ways, id), well = !!s.last?.well; x.pairs.push(id);
    if (g.good && well || g.bad && !well) { const w = well ? g.good : g.bad; const q = ALL[w], why = WHY[id][pole(q.line, well ? x.ways[w].k : flip(x.ways[w].k))]; say(s, `${well ? `What held: ${way(x.ways, w).toLowerCase()}, since year ${x.ways[w].y}.` : `You chose ${way(x.ways, w).toLowerCase()} in year ${x.ways[w].y}.`} ${why}`, well ? 'check' : 'sad', 'us', { [well ? 'good' : 'bad']: 1, why: 1 }); }
    if (o.gone) return; const B = BLOWS[id], left = clamp(1 - ready({ d: o.d, m: o.m }, id) * .55 - eased * .75, .08, 1.5) * [.8, 1, 1.15][s.era], by = {}; for (const k in B.hurts) by[k] = -Math.round(B.hurts[k] * left); change(far(s), by); const theirs = left < .62; x.farlast = { id, well: theirs };
    say(s, theirs === well ? next(s, SAME[well ? 'well' : 'hard'], `same${well}`) : theirs ? CRISES[id].eased : CRISES[id].hard, theirs ? 'check' : 'sad', 'them', { [theirs ? 'good' : 'bad']: 1 }); s.news.push({ type: 'farcrisis', id, well: theirs }); x.quiet = 0;
}

/* ---------- answers ---------- */

function decide(s, q, k, kind) {
    const x = s.x, first = !s.other, y0 = year(s); if (first) { s.other = settle(s); s.pop = 21; s.news.push({ type: 'boat', to: 'them', kind: 'leave' }); } const o = s.other, us = q[k], them = q[flip(k)]; x.ways[q.id] = { k, y: y0 }; if (!o.gone) o.ways[q.id] = { k: flip(k), y: y0 }; x.lean = leanOf(x.ways); x.since++; x.asked[q.id] = 1;
    live(s, q, us, 1, y0); if (!o.gone) live(far(s), q, them); else if (x.mixed) live(s, q, them, .35);
    if (kind === 'struck') { ease(s, EASE); if (x.struck) x.struck.eased += EASE; if (q.id === 'highriver' && !o.gone) { if (k === 'b') { like(s, -13); x.struck.eased -= .06; ease(s, .06); } else { like(s, 9); ease(s, -.04); x.struck.eased += .04; } } }
    if (kind === 'line') { x.echo.push({ id: q.id, n: 0, at: s.y + EARLY + roll(s) * 3 }, { id: q.id, n: 1, at: s.y + LATE + roll(s) * 5 }); } else if (us.e?.length) x.echo.push({ id: q.id, n: 0, at: s.y + 24 + roll(s) * 4 }); x.echo.sort((a, b) => a.at - b.at);
    if (us.k) mark(s, `${q.id}.${k}`, ...us.k); if (them.k && !o.gone) o.marks.push({ id: `${q.id}.${flip(k)}`, look: them.k[0], text: them.k[1], y: y0 });
    s.news.push({ type: 'pair', id: q.id, line: q.line, k, n: -1, place: high(plus(us.d)), far: high(plus(them.d)) }); say(s, us.s, icon(us.d), 'us', { pair: q.id }); if (first) { note(s, `Those who wanted it otherwise push a boat into the water. ${s.x.far[0].name} is the first to row.`, 'person', { side: 'them', bare: `${s.x.far[0].name} and nineteen others row across. ${them.s}`, pair: q.id }); } else if (!o.gone) say(s, them.s, icon(them.d), 'them', { pair: q.id }); else if (x.mixed) note(s, `In the new quarter: ${them.s}`, 'people', { side: 'them', bare: `In the new quarter: ${them.s}` });
}
const plus = d => Object.fromEntries(D.map(k => [k, d[k] || 0])), icon = d => DOMAINS[high(plus(d))].icon;
// An old answer comes back, on both banks at the same moment: what was good for one is now bad for the other.
function echo(s, e) {
    const x = s.x, o = s.other, q = ALL[e.id], mine = x.ways[e.id], theirs = o.ways[e.id]; if (!mine) return; const us = q[mine.k].e[e.n], bad = by => Object.values(by).reduce((n, v) => n + v, 0) < 0, since = w => `since year ${w.y}`; change(s, us[1], `${q[mine.k].w.toLowerCase()}, year ${mine.y}`); if (o.gone && x.mixed) { const t = q[flip(mine.k)].e[e.n]; change(s, Object.fromEntries(Object.entries(t[1]).map(([k, v]) => [k, v * .35]))); }
    s.news.push({ type: 'pair', id: q.id, line: q.line, k: mine.k, n: e.n, place: high(abs(us[1])), far: theirs ? high(abs(q[theirs.k].e[e.n][1])) : null, bad: bad(us[1]), farbad: theirs ? bad(q[theirs.k].e[e.n][1]) : false });
    say(s, `${q[mine.k].w}, ${since(mine)}. ${us[0]}`, bad(us[1]) ? 'down' : icon(us[1]), 'us', { [bad(us[1]) ? 'bad' : 'good']: 1, pair: q.id }); x.pairs.push(q.id);
    if (o.gone || !theirs) return; const t = q[theirs.k].e[e.n]; change(far(s), t[1]); let more = ''; if (x.gave?.[q.id]) { more = ` ${bad(t[1]) ? GAVE.bad : GAVE.good}`; like(s, bad(t[1]) ? -14 : 8); } say(s, `${q[theirs.k].w}. ${t[0]}${more}`, bad(t[1]) ? 'down' : icon(t[1]), 'them', { [bad(t[1]) ? 'bad' : 'good']: 1, pair: q.id });
}
const abs = d => Object.fromEntries(D.map(k => [k, Math.abs(d[k] || 0)]));
// Who looks across, and with which face. Told only when it changes.
function glance(s) {
    const x = s.x, o = s.other; if (!there(s)) return; const gap = mean(s.d) - mean(o.d), now = gap > 5 ? 1 : gap < -5 ? -1 : 0; if (!now || now === x.lead || s.y - (x.glanced || 0) < 9) return; x.lead = now; x.glanced = s.y; x.turns = (x.turns || 0) + 1; x.quiet = 0;
    if (now < 0) { note(s, next(s, ENVY, 'envy'), 'eye', { side: 'us', envy: 1 }); change(s, { belief: -2 }); feel(s, { trust: -2 }); } else { note(s, next(s, PITY, 'pity'), 'eye', { side: 'us', pity: 1 }); change(s, { belief: 2 }); like(s, -4); } s.news.push({ type: 'glance', now });
}
function home(s) {
    const x = s.x, o = s.other, name = x.away.name; x.away = null; if (!there(s)) { note(s, `${name} is back from the ruins. "${next(s, RUINS, 'ruins')}."`, 'person', { side: 'us', who: 1 }); change(s, { [low(s.d)]: 5, belief: -1 }); x.quiet = 0; return; }
    const best = D.slice().sort((a, b) => (o.d[b] - s.d[b]) - (o.d[a] - s.d[a]))[0], better = o.d[best] > s.d[best] + 4, top = better ? best : high(o.d), feelLow = M.slice().sort((a, b) => o.m[a] - o.m[b])[0], l = low(o.d), bad = o.m[feelLow] < 38 && o.m[feelLow] < o.d[l] + 4 ? feelLow : o.d[l] < 40 ? l : o.m[feelLow] < 46 ? feelLow : null, ahead = mean(o.d) > mean(s.d) + 5;
    const good = o.d[top] > 40 ? next(s, LOOK.good[top], `g${top}`) : null, cost = bad ? next(s, LOOK.bad[bad], `b${bad}`) : next(s, LOOK.none, 'none'), cap = t => t[0].toUpperCase() + t.slice(1); s.news.push({ type: 'boat', to: 'us', kind: 'look' });
    note(s, `${name} is back. "${good ? `${cap(good)}. But ${cost}.` : `${cap(cost)}.`}"`, 'person', { side: 'us', who: 1 }); if (better) change(s, { [top]: 5 }); if (ahead) { change(s, { belief: -2 }); feel(s, { trust: -2 }); } else if (!better) change(s, { belief: 3 });
    note(s, `${better ? `${next(s, LEARNT[top], `l${top}`)} ` : ''}${ahead ? next(s, COMPARE, 'compare') : better ? '' : next(s, PROUD, 'proud')}`.trim(), better ? DOMAINS[top].icon : 'eye', { side: 'us', learnt: better ? top : null }); x.quiet = 0;
}

/* ---------- the two meet ---------- */

const MEETS = {
    survivors: (s, o) => o.gone && s.x.fell && o.falls === 1, again: (s, o) => o.gone && s.x.fell && o.falls > 1, last: (s, o) => s.y >= 205.5 && !o.gone,
    bread: (s, o) => o.d.economy < 32 && o.d.economy < s.d.economy, nurse: (s, o) => o.d.people < 32 && o.d.people < s.d.people, gift: (s, o) => s.d[low(s.d)] < 34 && o.feel > 46 && mean(o.d) > mean(s.d) - 4,
    boats: (s, o) => o.feel < 36, leaving: (s, o) => mean(o.d) > mean(s.d) + 8, runaways: (s, o) => mean(s.d) > mean(o.d) + 9, jubilee: s => s.y > 97 && s.y < 128, bridge: (s, o) => s.era > 0 && o.feel > 44 && !s.x.bridge,
    puppet: (s, o) => mean(o.d) > mean(s.d) + 2, copy: (s, o) => mean(s.d) > mean(o.d) + 2 && Object.keys(s.x.ways).length > 3, swim: () => true, lovers: s => s.era > 0, humming: (s, o) => o.d.belief > 48, island: s => s.y > 60, kin: (s, o) => s.x.turned && s.y > s.x.turned + 6 && o.falls > 0
};
function ask(s) {
    const x = s.x, o = s.other, c = s.crisis; if (!o) { x.q = { k: 'line', id: 'pot' }; return; }
    // Just before a crisis strikes, or while it is about to pass, nobody asks about ducks.
    if (c && (c.phase === 'told' ? c.at - s.y < 3.2 : c.until - s.y < 2.6)) return; if (x.fell) { const id = o.falls > 1 ? 'again' : 'survivors'; x.fell = false; x.q = { k: 'meet', id }; return; }
    if (MEETS.last(s, o) && !x.met.last) { x.q = { k: 'meet', id: 'last' }; return; } if (s.y > 203) return;
    if (there(s) && x.cross < 3 && s.y >= CROSSINGS[x.cross] && !c) { const offers = trades(s); if (offers.length > 1) { x.q = { k: 'cross', offers }; return; } }
    if (there(s) && x.since >= 2) { const L = Object.keys(MEETS).slice(3).filter(k => !x.met[k] && MEETS[k](s, o)).flatMap(k => Array(k === 'jubilee' ? 6 : MEETS[k].length > 1 ? 3 : 1).fill(k)), id = L[Math.floor(roll(s) * L.length)]; if (id && (x.since > 2 || roll(s) < .6)) { x.q = { k: 'meet', id, w: id === 'copy' ? best(s) : null, g: id === 'gift' ? high(o.d) : null }; return; } }
    const open = ASKS.filter(q => q.era === s.era && !x.asked[q.id]), last = x.lastline; let list = open.filter(q => q.line !== last); if (!list.length) list = open; if (!list.length) { x.next = 8; return; }
    const seen = l => Object.keys(x.asked).filter(id => ALL[id].line === l).length, least = Math.min(...list.map(q => seen(q.line))); list = list.filter(q => seen(q.line) <= least + 1); const q = list[Math.floor(roll(s) * list.length)]; x.lastline = q.line; x.q = { k: 'line', id: q.id };
}
const best = s => { const L = Object.keys(s.x.ways).filter(id => ALL[id] && !STRUCK[id]); return way(s.x.ways, L[Math.floor(roll(s) * L.length)]); };
// Two habits of theirs that would help most where we are weakest, of different lines.
function trades(s) { const x = s.x, o = s.other, need = k => 90 - s.d[k], L = Object.keys(x.ways).filter(id => ALL[id] && !STRUCK[id] && o.ways[id] && o.ways[id].k !== x.ways[id].k && s.y - x.ways[id].y > 3), v = id => { const b = bargain(ALL[id], x.ways[id].k); return D.reduce((n, k) => n + (b[k] || 0) * need(k), 0); }; L.sort((a, b) => v(b) - v(a)); const a = L[0], b = L.find(id => ALL[id].line !== ALL[a]?.line); return [a, b].filter(Boolean); }
// A habit is taken over, and one's own is given away: half of what the new one brings, and a good part of what the old one gave is gone.
const bargain = (Q, k) => { const by = {}, to = Q[flip(k)].d, old = Q[k].d; for (const d in to) by[d] = (by[d] || 0) + to[d] * .55; for (const d in old) if (old[d] > 0) by[d] = (by[d] || 0) - old[d] * .5; return by; };
function trade(o, Q, k, y = 0) { const by = bargain(Q, k); for (const d in by) by[d] *= by[d] > 0 ? BIG[1] : 1.2; change(o, by, `${Q[k].w.toLowerCase()} given away, year ${y}`); const L = LINES[Q.line]; feel(o, k === 'a' ? Q.bm || L.bm : Q.am || L.am, .8); }
function cross(s, id, q) {
    const x = s.x, o = s.other, n = x.cross++; x.since = 0; if (id === 'no' || !q.offers.includes(id)) { note(s, KEPT[n % 3], 'water', { side: 'us' }); like(s, -3); return; }
    const Q = ALL[id], mine = x.ways[id].k; x.ways[id] = { k: flip(mine), y: year(s) }; o.ways[id] = { k: mine, y: year(s) }; x.lean = leanOf(x.ways); trade(s, Q, mine, year(s)); trade(far(s), Q, flip(mine)); like(s, 14); x.swaps++; (x.gave ||= {})[id] = 1;
    s.news.push({ type: 'swap', id }); note(s, CROSSED[n % 3], 'trade', { side: 'us', good: 1 }); say(s, `${Q[mine].w}, from now on.`, icon(Q[mine].d), 'them', { good: 1 });
}
function meet(s, id, k) {
    const x = s.x, o = s.other, A = MEET[id], p = A[k]; x.met[id] = k; x.since = 0; change(s, p.d, p.l.toLowerCase().replace('{o}', 'them')); if (p.m) feel(s, p.m); if (p.t && !o.gone) change(far(s), p.t); if (p.f) like(s, p.f); if (p.common) x.common++; if (p.bridge) x.bridge = true; if (/jubilee|lovers|humming/.test(id) && k === 'a') x.feast = s.y + 5; if (p.pot) x.pot = p.pot;
    if (p.gift) { const g = x.q.g || 'economy'; change(s, { [g]: p.gift }); change(far(s), { [g]: -4 }); }
    if (id === 'survivors' || id === 'again') { if (p.join) { x.mixed = p.join; s.pop += x.n0 || 60; for (const m of M) s.m[m] = s.m[m] * .75 + o.m[m] * .25; change(s, { [high(o.d)]: 7 }); if (p.join === 1) o.back = s.y + 20; o.taken = true; } else { o.taken = false; if (p.leave) o.left = true; else o.back = s.y + 12; } }
    if (p.mark) { mark(s, p.mark[0], p.mark[1], fill(s, p.mark[2])); if (p.bridge || id === 'jubilee') o.marks.push({ id: p.mark[0], look: p.mark[1], text: fill(s, p.mark[2]), y: year(s) }); } s.news.push({ type: 'meet', id, k }); note(s, fill(s, p.s), p.f < 0 ? 'sad' : 'person', { side: 'us', [(p.f || 0) < 0 ? 'bad' : 'good']: 1 });
}
// They begin again, over there.
function begin(s) {
    const x = s.x, o = s.other; o.gone = o.fallen = false; o.back = null; o.pop = o.taken ? 60 : 30; for (const k of D) o.d[k] = o.taken ? 50 : 43; for (const k of M) o.m[k] = (o.m[k] + 50) / 2; o.feel = o.taken ? 80 : 14; if (o.taken) { x.mixed = 0; x.common++; const L = Object.keys(o.ways).filter(id => ALL[id] && !STRUCK[id]).slice(-6); for (const id of L.filter((_, i) => i % 3 === 0)) o.ways[id] = { k: x.ways[id]?.k || o.ways[id].k, y: year(s) }; }
    o.marks.push({ id: 'ruin', look: 'ruin', text: 'Here they began again.', y: year(s) }); s.news.push({ type: 'farbegin' }); note(s, o.taken ? BACK.taken : BACK.sent, 'fire', { side: 'them', bare: o.taken ? BACK.taken : BACK.sent });
}

/* ---------- our own fall: the mirror is turned round ---------- */

function turn(s, id) {
    const x = s.x, o = s.other; x.q = null; x.struck = null; x.next = 9; x.quiet = 0; x.away = null; x.low = {}; if (!o) return;
    if (o.gone) { const old = o.taken; Object.assign(o, { gone: false, fallen: false, back: null, left: false, pop: 24, feel: 58 }); for (const k of D) o.d[k] = 42; x.mixed = 0; x.fell = false; note(s, old ? BACK.taken : BACK.both, 'fire', { side: 'them', bare: old ? BACK.taken : BACK.both }); s.news.push({ type: 'farbegin' }); return; }
    const mine = { ways: x.ways, marks: s.marks, m: { ...s.m }, pop: 26 }, d = {}; for (const k of D) d[k] = clamp(Math.max(41, o.d[k] + 2) + (id === k ? 14 : id === 'across' ? 5 : 0)); for (const k of M) mine.m[k] = clamp(s.m[k] * .7 + 15); const m = {}; for (const k of M) m[k] = clamp(o.m[k] * .7 + 16 + (id === k ? 18 : 0));
    s.other = { ...settle(s), rise: 0, d: { economy: 44, military: 40, people: 42, belief: 46 }, m: mine.m, pop: mine.pop, marks: mine.marks, era: s.era, falls: 1 + o.falls * 0, feel: 66, ways: mine.ways }; s.d = d; s.m = m; s.pop = o.pop + 16; s.marks = o.marks.filter(k => k.id !== 'ruin'); x.ways = o.ways; x.lean = leanOf(x.ways); x.turned = x.turned ? 0 : s.y; for (let e = s.era; e < 3; e++) { const p = x.far[e]; x.far[e] = x.cast[e].belief; x.cast[e].belief = p; } x.known = id === 'across'; x.lead = 0; x.gave = {}; 
    s.news.push({ type: 'turned' }); for (const t of TURNED) note(s, t, 'water', { side: 'us', turned: 1 });
}

/* ---------- what each bank leaves standing, and the end ---------- */

// At the end of an era both banks put up what they have become. Called from the clock below.
function name(s) {
    const x = s.x, o = s.other, done = x.named || 0; if (!there(s) || done >= 3 || s.y < [66, 136, 201][done] || s.crisis?.phase === 'here') return; x.named = done + 1; const l = Object.keys(LINES).filter(l => !(x.poles ||= []).includes(l)).sort((a, b) => Math.abs(x.lean[b]) - Math.abs(x.lean[a]))[0]; if (!l) return; x.poles.push(l);
    const k = x.lean[l] >= 0 ? 'a' : 'b', us = POLES[pole(l, k)], them = POLES[pole(l, flip(k))]; mark(s, pole(l, k), us.mark[0], us.mark[1]); if (!o.marks.some(m => m.id === pole(l, flip(k)))) o.marks.push({ id: pole(l, flip(k)), look: them.mark[0], text: them.mark[1], y: year(s) });
    s.news.push({ type: 'named', us: us.name, them: them.name }); note(s, `On the river they call you ${us.name} now. And those across, ${them.name}.`, 'flag', { side: 'us', named: 1 }); x.quiet = 0;
}
const tick = V.tick; V.tick = s => { tick(s); if (s.x.quiet >= 4) name(s); };

export function portrait(d, m) { const F = { ...d, ...m }, K = Object.keys(F), up = K.slice().sort((a, b) => F[b] - F[a])[0], dn = K.slice().sort((a, b) => F[a] - F[b])[0]; return `${F[up] > 52 ? SAID.high[up] : 'just enough of everything'}, and ${F[dn] < 45 ? SAID.low[dn] : SAID.high[K.slice().sort((a, b) => F[b] - F[a])[1]]}`; }
function finale(s, how) {
    const x = s.x, o = s.other; if (!o) return {}; const f = mood(o.feel), gap = mean(s.d) - mean(o.d), mixed = Object.values(x.lean).reduce((n, v) => n + Math.abs(v), 0), alive = !o.gone;
    const id = how === 'fallen' ? alive ? 'across' : 'tworuins' : !alive ? x.mixed ? 'onetown' : 'empty' : x.turned ? f === 'hostile' || s.m.trust < 38 ? 'turnedwall' : 'turned' : f === 'hostile' ? 'riverwall' : s.falls && o.falls ? 'survivors' : x.bridge && f === 'glad' && x.pot === 'one' ? 'bridge' : x.swaps > 1 && mixed <= 5 ? 'alike' : gap < -13 ? 'neighbour' : gap > 10 ? 'shadow' : f === 'glad' ? 'friends' : 'twosmokes';
    const [title, text] = ENDS[id], between = !alive ? x.mixed ? 'joined' : 'gone' : x.pot === 'one' ? 'one' : x.bridge ? 'bridge' : f; return { id, title, text, known: [`Here: ${how === 'fallen' ? 'black stones, and a name on one of them' : portrait(s.d, s.m)}.`, `There: ${alive ? portrait(o.d, o.m) : 'fig trees in the houses'}.`, BETWEEN[between]] };
}
export { ALL, leanOf, omens, way, there };
export default V;
