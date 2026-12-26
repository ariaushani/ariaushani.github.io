// What is coming and who else is there: the line about the people across the river, the card of a danger on its way, their pages, and the scenes of the first night, the spring fire and a danger.
import { TECHS } from '../data/index.js';
import { DANGERS } from '../data/dangers.js';
import { KINS, WAYS } from '../data/ways.js';
import { answers, inTrial } from '../sim/story.js';
import { ENOUGH, needs, readyFor } from '../sim/dangers.js';
import { standings } from '../sim/rival.js';
import { brings, fading, gives, held, nextFire, partners } from '../sim/ways.js';
import { mood, reasons as remembered } from '../sim/peoples.js';
import { build, buildTime, sites } from '../sim/town.js';
import { compass, saveFor } from '../sim/advice.js';
import { cost } from '../sim/research.js';
import { plain, signs } from './plain.js';
import { add, attr, badge, block, button, clock, count, each, fact, facts, icon, lower, make, mark, meter, num, panel, reasons, refill, show, soon, span, style, text, toggle, upper } from './dom.js';

const enough = n => n >= ENOUGH ? 'You are ready' : `${n} of ${ENOUGH} ready`;
// What helps against a danger, each with a tick and the way to it, and how much time is left.
function helps(app) {
    const run = meter('Time left'), list = make('ul', 'needs'), row = n => { const t = make('span', 'words'), m = make('small'), r = { t, m, show: n.show }; r.el = make('li', '', button('', [make('span', 'tick', icon('check')), t, m], () => app.go(r.show))); return r; };
    return { run: run.el, list, set(s) { const d = s.danger, all = needs(s); run.set((d.at - s.t) / (d.at - d.from)); each(list, all, n => n.text, row, (r, n) => { r.show = n.show; mark(r.el, 'done', n.done); text(r.t, n.text); text(r.m, n.done || n.want <= 1 ? '' : `${num(Math.floor(n.have))} of ${num(n.want)}`); }); return readyFor(s, all); } };
}
// Both great works while they are being built.
function race(box, tag) { const them = meter('Their great work'), us = meter('Your great work'), el = make(...box, make(tag, '', 'They'), them.el, make(tag, '', 'You'), us.el); return { el, set(r) { show(el, r); if (r) { them.set(r.theirs); us.set(r.ours); } } }; }

/* ---------- beside the goals ---------- */

export function watchRow(app) {
    const colour = badge('#fff'), who = make('b'), says = make('small'), both = race(['span', 'race'], 'small'), rival = button('rival', [colour, make('span', 'words', who, says), both.el], () => app.open('rival'));
    const sign = make('span', 'sign'), name = make('b'), state = make('small'), left = make('b', 'left'), head = button('coming', [sign, make('span', 'words', name, state), left], () => app.open('danger')), help = helps(app), danger = make('section', 'danger', head, help.run, help.list), el = make('div', 'watch', danger, rival);
    return { el, refresh(s) {
        const r = standings(s), d = s.danger; show(rival, r); show(danger, d); show(el, r || d);
        if (r) { style(colour, 'background', badge(r.p.colour).style.background); text(who, `${r.p.name} ${num(r.theirs)}`); text(says, `you ${num(r.ours)}`); both.set(r.race); attr(rival, 'aria-label', `The ${r.p.name}: ${num(r.theirs)} people. You: ${num(r.ours)}.${r.race ? ` Their great work: ${Math.round(r.race.theirs * 100)}%, yours: ${Math.round(r.race.ours * 100)}%.` : ''}`); }
        if (d) { const D = DANGERS[d.id], t = d.at - s.t, n = help.set(s); refill(sign, D.icon, () => icon(D.icon)); text(name, D.name); text(state, enough(n)); text(left, clock(t)); mark(danger, 'ready', n >= ENOUGH); mark(danger, 'near', t < 45); }
    } };
}

/* ---------- their pages ---------- */

panel('danger', {
    title: 'What is coming', icon: 'warn',
    open(box, app) {
        const says = make('p'), when = make('p', 'big'), help = helps(app), rule = make('p', 'muted', 'Any two of these are enough. With one it will still hurt, with none it will hurt more. What it costs is up to you then.'), what = block('What helps', help.list, rule), quiet = make('p', 'muted', 'Nothing that anyone knows of.'); box.append(quiet, when, help.run, says, what);
        return { refresh(s) { const d = s.danger, D = d && DANGERS[d.id]; for (const e of [says, when, help.run, what]) show(e, d); show(quiet, !d); app.head({ title: d ? D.name : 'What is coming' }); if (!d) return; text(says, typeof D.text === 'function' ? D.text(s, d) : D.text); text(when, `Here in ${clock(d.at - s.t)}. ${enough(help.set(s))}.`); } };
    }
});
panel('rival', {
    title: 'The other fire', icon: 'peoples',
    open(box, app) {
        const says = make('p'), f = [fact('They are'), fact('You are'), fact('They think of you')], both = race(['div', 'bars'], 'span'), line = make('p', 'muted'), first = block('Who is first with a great work', both.el, line, button('btn quiet small', 'Your great work', () => app.go({ line: 'wonder' }))), ul = make('ul', 'reasons'), mem = block('What they remember', ul), more = button('btn quiet', 'Trade, gifts and promises', () => app.go({ people: standings(app.s)?.p.id })); box.append(says, facts(...f), first, mem, more);
        return { refresh(s) { const r = standings(s); if (!r) return app.close(); const { p } = r; app.head({ title: `The ${p.name}` }); text(says, `${p.line} ${p.ruler.name} speaks for them. ${p.ruler.says || ''}`); f[0].set(count(r.theirs, 'person', 'people'), r.theirs > r.ours ? 'bad' : ''); f[1].set(count(r.ours, 'person', 'people'), r.ours >= r.theirs ? 'good' : ''); f[2].set(p.met ? upper(mood(p.opinion).word) : 'Not yet met'); show(first, r.race || r.won); both.set(r.race); text(line, r.race ? 'Knowing how, having what it takes and building it all count.' : r.won ? `${r.won === 'us' ? 'You were' : 'They were'} first.` : ''); const all = remembered(s, p).filter(m => Math.abs(m.by) >= 1); show(mem, all.length); reasons(ul, all); show(more, p.met); } };
    }
});

/* ---------- the ways of the people ---------- */

const pips = (n, at) => make('span', 'pips', ...Array.from({ length: at }, (_, i) => make('i', i < n ? 'on' : ''))), effects = (does, age) => signs(does.map(([k, by]) => plain(k, by, age)), age);
// All that they have agreed on, for the page of goals.
export function waysBlock(app) { const when = make('p', 'muted'), ul = make('ul', 'opens ways'), el = block('What you are', when, ul); return { el, refresh(s) { const all = Object.entries(held(s)).filter(([id]) => WAYS[id]), next = nextFire(s); show(el, all.length); text(when, next ? `${inTrial(s) ? 'No spring fire is lit until this trial is over.' : `The next spring fire is ${soon(next - s.t)}.`} Three ways of one kind make each other stronger, and so do six.` : 'What was agreed round the first fires still holds.'); refill(ul, JSON.stringify([all, s.age]), () => all.sort((a, b) => WAYS[a[0]].kin < WAYS[b[0]].kin ? -1 : 1).map(([id, n]) => make('li', '', icon(KINS[WAYS[id].kin].icon), make('span', 'words', make('b', '', WAYS[id].name, n > 1 ? ` ×${n}` : ''), effects(gives(id).map(([k, by]) => [k, fading(s, by) * n]), s.age))))); } }; }
function card(s, id, press) {
    const W = WAYS[id], K = KINS[W.kin], b = brings(s, id), n = held(s)[id] || 0, now = b.pairs.filter(p => p.now), later = partners(id).filter(p => !held(s)[p.with]).slice(0, 1), at = b.next || (b.set ? b.n : 6);
    return button('answer way', [make('span', 'kin', icon(K.icon), make('small', '', K.name), pips(b.n, at)), make('b', '', W.name, n ? make('span', 'again', ' again') : null), make('small', '', W.says), effects(gives(id), s.age),
        ...now.map(p => make('span', 'pair', make('small', '', `With ${lower(WAYS[p.with].name)}: ${lower(p.name)}`), effects(p.does, s.age))), b.set ? make('span', 'pair', make('small', '', `${b.n} of ${K.name}`), effects(b.set, s.age)) : null, !now.length && !b.set ? make('small', 'hint', later.length ? `Goes well with ${lower(WAYS[later[0].with].name)}` : `${K.name}: ${b.n} of ${at}`) : null].filter(Boolean), press);
}

/* ---------- scenes: each gets (app, stage, e, act) and builds its own page ---------- */

// By the name that an event gives as its scene. later(back) puts it aside until it is asked for, or with `back` until the page that was opened is closed.
export const SCENES = {
    night(app, stage, e, act) {
        const s = app.s; stage('age night', e.title, (d, h, close) => {
            const sound = app.settings.asked ? null : toggle('Sound', on => app.set('sound', on), 'Fire, wind, and a small sign for whatever happens. No music.'); sound?.set(app.settings.sound); if (sound) app.set('asked', true);
            add(d, make('p', 'over', `Year 1 · ${s.name}`), h, make('p', 'says', e.text), make('ul', 'answers', ...answers(s).map(a => make('li', '', button('answer', [make('b', '', a.label), make('small', '', a.note), signs(a.tells, 1)], () => { close(); act(a.i); })))), sound?.el);
        });
    },
    council(app, stage, e, act, later) {
        const s = app.s; stage('event fire', e.title, (d, h, close) => add(d, make('div', 'head', make('span', 'big-sign', icon('fire')), h), make('p', 'says', e.text), make('ul', 'answers cards', ...e.data.ways.map((id, i) => make('li', '', card(s, id, () => { close(); act(i); })))), button('link', 'Look round the town first', () => { close(); later(); })), { esc: close => { close(); later(); }, aside: () => later(true) });
    },
    danger(app, stage, e, act) {
        const s = app.s, d = s.danger; if (!d) return act(0); stage('event', e.title, (box, h, close) => { const go = () => { close(); act(0); }, help = helps({ go: w => { go(); app.go(w); } }); help.set(s); add(box, make('div', 'head', make('span', 'big-sign', icon(e.icon)), h), make('p', 'says', e.text), make('p', '', make('b', '', `${upper(DANGERS[d.id].name)} will be here in ${span(d.at - s.t)}. `), 'Any two of these are enough:'), help.list, make('div', 'keys', button('btn', 'We will be ready', go))); });
    }
};
// The way back into a game that was put away: what happened last, what is nearly done, and what was being planned.
export function backScene(app, stage) {
    const s = app.s, T = app.town, last = s.book.at(-1), site = sites(T).map(p => ({ name: build({ kind: p.next?.kind || p.kind }).name, left: (1 - (p.next ? p.next.done : p.built)) * buildTime(s, p.next?.kind || p.kind) })).sort((a, b) => a.left - b.left)[0], idea = s.tech.now, near = compass(s).near, save = saveFor(s), d = s.danger;
    const nearly = [site && `${upper(lower(site.name))}, ready ${soon(site.left)}`, idea && `${TECHS[idea].name}, ${Math.round(Math.min(1, (s.tech.got[idea] || 0) / cost(s, idea)) * 100)}% thought through`].filter(Boolean), plan = near?.g.text || (save ? `Saving for: ${lower(build({ kind: save.kind }).name)}` : 'The next age');
    stage('back', `Back at ${s.name}`, (box, h, close) => add(box, h, make('ul', 'opens', ...[['book', 'What happened last', last?.text], ['clock', 'Under way', nearly.length ? `${nearly.join('. ')}.` : ''], ['story', 'What you were doing', `${plan}.`], d && ['warn', 'What is coming', `${DANGERS[d.id].name}, in ${span(d.at - s.t)}. ${enough(readyFor(s))}.`]].filter(x => x && x[2]).slice(0, 4).map(([i, name, says]) => make('li', '', icon(i), make('span', 'words', make('small', '', name), make('b', '', says))))), make('div', 'keys', button('btn', 'Go on', close))), { esc: close => close() });
}
