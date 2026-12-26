// What is coming and who else is there: the line about the people across the river, the card of a danger on its way, their pages, and the scenes of the first night, the spring fire and a danger.
import { GOODS, TECHS } from '../data/index.js';
import { DANGERS } from '../data/dangers.js';
import { KINS, WAYS } from '../data/ways.js';
import { SEASON, YEAR } from '../sim/core.js';
import { answers, showing } from '../sim/story.js';
import { ENOUGH, needs, readyFor } from '../sim/dangers.js';
import { standings } from '../sim/rival.js';
import { brings, held, kinCount, nextFire, partners } from '../sim/ways.js';
import { mood, reasons as remembered } from '../sim/peoples.js';
import { build, buildTime, sites } from '../sim/town.js';
import { compass, saveFor } from '../sim/advice.js';
import { cost } from '../sim/research.js';
import { plain, told } from './plain.js';
import { add, badge, block, button, count, each, fact, facts, icon, listed, lower, make, mark, meter, num, panel, reasons, refill, show, soon, span, text, toggle, upper } from './dom.js';

const clock = t => { t = Math.max(0, Math.ceil(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
const needRow = app => n => { const t = make('span', 'words'), m = make('small'), b = button('', [make('span', 'tick', icon('check')), t, m], () => app.go(r.show)), r = { t, m, el: make('li', '', b), show: n.show }; return r; }, needSet = (r, n) => { r.show = n.show; mark(r.el, 'done', n.done); text(r.t, n.text); text(r.m, n.done || n.want <= 1 ? '' : `${num(Math.floor(n.have))} of ${num(n.want)}`); };
const enough = (s, d) => { const n = readyFor(s); return n >= ENOUGH ? 'You are ready' : `${n} of ${ENOUGH} ready`; };

/* ---------- beside the goals ---------- */

export function watchRow(app) {
    const colour = badge('#fff'), who = make('b'), says = make('small'), them = meter('Their great work'), us = meter('Your great work'), race = make('span', 'race', make('small', '', 'They'), them.el, make('small', '', 'You'), us.el), rival = button('rival', [colour, make('span', 'words', who, says), race], () => app.open('rival'));
    const sign = make('span', 'sign'), name = make('b'), state = make('small'), left = make('b', 'left'), head = button('coming', [sign, make('span', 'words', name, state), left], () => app.open('danger')), run = meter('Time left'), list = make('ul', 'needs'), danger = make('section', 'danger', head, run.el, list), el = make('div', 'watch', danger, rival); let now = null, col = null;
    return { el, refresh(s) {
        const r = standings(s), d = s.danger; show(rival, r); show(danger, d); show(el, r || d);
        if (r) { if (col !== r.p.colour) { col = r.p.colour; colour.style.background = col; } text(who, `${r.p.name} ${num(r.theirs)}`); text(says, `you ${num(r.ours)}`); show(race, r.race); if (r.race) { them.set(r.race.theirs); us.set(r.race.ours); } rival.setAttribute('aria-label', `The ${r.p.name}: ${num(r.theirs)} people. You: ${num(r.ours)}.${r.race ? ` Their great work: ${Math.round(r.race.theirs * 100)}%, yours: ${Math.round(r.race.ours * 100)}%.` : ''}`); }
        if (d) { const D = DANGERS[d.id], t = d.at - s.t; if (now !== d.id) { now = d.id; sign.replaceChildren(icon(D.icon)); } text(name, D.name); text(state, enough(s, d)); text(left, clock(t)); run.set(t / (d.at - d.from)); mark(danger, 'ready', readyFor(s) >= ENOUGH); mark(danger, 'near', t < 45); each(list, needs(s), n => n.text, needRow(app), needSet); }
    } };
}

/* ---------- their pages ---------- */

panel('danger', {
    title: 'What is coming', icon: 'warn',
    open(box, app) {
        const says = make('p'), when = make('p', 'big'), run = meter('Time left'), list = make('ul', 'needs'), rule = make('p', 'muted', 'Any two of these are enough. With one it will still hurt, with none it will hurt more. What it costs is up to you then.'), helps = block('What helps', list, rule), quiet = make('p', 'muted', 'Nothing that anyone knows of.'); box.append(quiet, when, run.el, says, helps);
        return { refresh(s) { const d = s.danger, D = d && DANGERS[d.id]; for (const e of [says, when, run.el, helps]) show(e, d); show(quiet, !d); app.head({ title: d ? D.name : 'What is coming' }); if (!d) return; text(says, typeof D.text === 'function' ? D.text(s, d) : D.text); text(when, `Here in ${clock(d.at - s.t)}. ${enough(s, d)}.`); run.set((d.at - s.t) / (d.at - d.from)); each(list, needs(s), n => n.text, needRow(app), needSet); } };
    }
});
panel('rival', {
    title: 'The other fire', icon: 'peoples',
    open(box, app) {
        const says = make('p'), f = [fact('They are'), fact('You are'), fact('They think of you')], them = meter('Their great work'), us = meter('Your great work'), line = make('p', 'muted'), race = block('Who is first with a great work', make('div', 'bars', make('span', '', 'They'), them.el, make('span', '', 'You'), us.el), line, button('btn quiet small', 'Your great work', () => app.go({ line: 'wonder' }))), ul = make('ul', 'reasons'), mem = block('What they remember', ul), more = button('btn quiet', 'Trade, gifts and promises', () => app.go({ people: standings(app.s)?.p.id })); box.append(says, facts(...f), race, mem, more);
        return { refresh(s) { const r = standings(s); if (!r) return app.close(); const { p } = r; app.head({ title: `The ${p.name}` }); text(says, `${p.line} ${p.ruler.name} speaks for them. ${p.ruler.says || ''}`); f[0].set(count(r.theirs, 'person', 'people'), r.theirs > r.ours ? 'bad' : ''); f[1].set(count(r.ours, 'person', 'people'), r.ours >= r.theirs ? 'good' : ''); f[2].set(p.met ? upper(mood(p.opinion).word) : 'Not yet met'); show(race, r.race || Object.keys(r.won).length); show(them.el.parentElement, r.race); if (r.race) { them.set(r.race.theirs); us.set(r.race.ours); } text(line, r.race ? 'Knowing how, having what it takes and building it all count.' : r.won[s.age] || r.won[1] ? `${(r.won[s.age] || r.won[1]) === 'us' ? 'You were' : 'They were'} first.` : ''); const all = remembered(s, p).filter(m => Math.abs(m.by) >= 1); show(mem, all.length); reasons(ul, all); show(more, p.met); } };
    }
});

/* ---------- the ways of the people ---------- */

const pips = (n, at) => make('span', 'pips', ...Array.from({ length: at }, (_, i) => make('i', i < n ? 'on' : ''))), effects = (does, age) => make('ul', 'tells', ...does.map(([k, by]) => { const p = plain(k, by, age); return make('li', p.good === false ? 'bad' : 'good', p.text); }));
// All that they have agreed on, for the page of goals.
export function waysBlock(app) { const when = make('p', 'muted'), ul = make('ul', 'opens ways'), el = block('What you are', when, ul); return { el, refresh(s) { const all = Object.entries(held(s)).filter(([id]) => WAYS[id]), next = nextFire(s); show(el, all.length); text(when, next ? `The next spring fire is ${soon(next - s.t)}. Three ways of one kind make each other stronger, and so do six.` : 'What was agreed round the first fires still holds.'); refill(ul, JSON.stringify([all, s.age]), () => all.sort((a, b) => WAYS[a[0]].kin < WAYS[b[0]].kin ? -1 : 1).map(([id, n]) => make('li', '', icon(KINS[WAYS[id].kin].icon), make('span', 'words', make('b', '', WAYS[id].name, n > 1 ? ` ×${n}` : ''), effects(WAYS[id].does.map(([k, by]) => [k, by * n]), s.age))))); } }; }
function card(s, id, press) {
    const W = WAYS[id], K = KINS[W.kin], b = brings(s, id), n = held(s)[id] || 0, now = b.pairs.filter(p => p.now), later = partners(id).filter(p => !held(s)[p.with]).slice(0, 1), at = b.next || (b.set ? b.n : 6);
    return button('answer way', [make('span', 'kin', icon(K.icon), make('small', '', K.name), pips(b.n, at)), make('b', '', W.name, n ? make('span', 'again', ' again') : null), make('small', '', W.says), effects(W.does, s.age),
        ...now.map(p => make('span', 'pair', make('small', '', `With ${lower(WAYS[p.with].name)}: ${lower(p.name)}`), effects(p.does, s.age))), b.set ? make('span', 'pair', make('small', '', `${b.n} of ${K.name}`), effects(b.set, s.age)) : null, !now.length && !b.set ? make('small', 'hint', later.length ? `Goes well with ${lower(WAYS[later[0].with].name)}` : `${K.name}: ${b.n} of ${at}`) : null].filter(Boolean), press);
}

/* ---------- scenes: each gets (app, stage, e, act) and builds its own page ---------- */

const say = (s, e, v) => typeof v === 'function' ? v(s, e.data || {}) : v;
export const SCENES = {
    firstnight(app, stage, e, act) {
        const s = app.s; stage('age night', say(s, e, e.title), (d, h, close) => {
            const sound = app.settings.asked ? null : toggle('Sound', on => app.set('sound', on), 'Fire, wind, and a small sign for whatever happens. No music.'); sound?.set(app.settings.sound); if (sound) app.set('asked', true);
            add(d, make('p', 'over', `Year 1 · ${s.name}`), h, make('p', 'says', say(s, e, e.text)), make('ul', 'answers', ...answers(s).map(a => make('li', '', button('answer', [make('b', '', a.label), make('small', '', a.note), make('ul', 'tells', ...a.tells.map(t => make('li', t.good ? 'good' : 'bad', told(t, 1))), ...e.picks[a.i].does.filter(x => x.call === 'way').flatMap(x => WAYS[x.id].does).map(([k, by]) => make('li', 'good', plain(k, by, 1).text)))], () => { close(); act(a.i); })))), sound?.el);
        });
    },
    springfire(app, stage, e, act, later) {
        const s = app.s; stage('event fire', say(s, e, e.title), (d, h, close) => add(d, make('div', 'head', make('span', 'big-sign', icon('fire')), h), make('p', 'says', say(s, e, e.text)), make('ul', 'answers cards', ...e.data.ways.map((id, i) => make('li', '', card(s, id, () => { close(); act(i); })))), button('link', 'Look round the town first', () => { close(); later(); })), { esc: close => { close(); later(); }, aside: later });
    },
    danger_comes(app, stage, e, act) {
        const s = app.s, d = s.danger; if (!d) return act(0); stage('event danger-scene', say(s, e, e.title), (box, h, close) => { const go = () => { close(); act(0); }; add(box, make('div', 'head', make('span', 'big-sign', icon(e.icon)), h), make('p', 'says', say(s, e, e.text)), make('p', '', make('b', '', `${upper(DANGERS[d.id].name)} will be here in ${span(d.at - s.t)}. `), 'Any two of these are enough:'), make('ul', 'needs', ...needs(s).map(n => { const r = needRow({ go: w => { go(); app.go(w); } })(n); needSet(r, n); return r.el; })), make('div', 'keys', button('btn', 'We will be ready', go))); });
    }
};
// The way back into a game that was put away: what happened last, what is nearly done, and what was being planned.
export function backScene(app, stage) {
    const s = app.s, T = app.town, last = s.book.at(-1), site = sites(T).map(p => ({ name: build({ kind: p.next?.kind || p.kind }).name, left: (1 - (p.next ? p.next.done : p.built)) * buildTime(s, p.next?.kind || p.kind) })).sort((a, b) => a.left - b.left)[0], idea = s.tech.now, near = compass(s).near, save = saveFor(s), d = s.danger;
    const nearly = [site && `${upper(lower(site.name))}, ready ${soon(site.left)}`, idea && `${TECHS[idea].name}, ${Math.round(Math.min(1, (s.tech.got[idea] || 0) / cost(s, idea)) * 100)}% thought through`].filter(Boolean), plan = near?.g.text || (save ? `Saving for: ${lower(build({ kind: save.kind }).name)}` : 'The next age');
    stage('back', `Back at ${s.name}`, (box, h, close) => add(box, h, make('ul', 'opens', ...[['book', 'What happened last', last?.text], ['clock', 'Under way', nearly.length ? `${nearly.join('. ')}.` : ''], ['story', 'What you were doing', `${plan}.`], d && ['warn', 'What is coming', `${DANGERS[d.id].name}, in ${span(d.at - s.t)}. ${enough(s, d)}.`]].filter(x => x && x[2]).slice(0, 4).map(([i, name, says]) => make('li', '', icon(i), make('span', 'words', make('small', '', name), make('b', '', says))))), make('div', 'keys', button('btn', 'Go on', close))), { esc: close => close() });
}
void GOODS; void SEASON; void YEAR; void listed; void showing; void kinCount;
