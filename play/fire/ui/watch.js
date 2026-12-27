// What is coming and who else is there: the line about the people across the river, the card of a danger on its way, their pages, and the scene of the first night.
import { TECHS } from '../data/index.js';
import { DANGERS } from '../data/dangers.js';
import { answers } from '../sim/story.js';
import { GUARD, enough, needs, readyFor } from '../sim/dangers.js';
import { here } from '../sim/words.js';
import { standings } from '../sim/rival.js';
import { GONE } from './farbank.js';
import { about, mood, reasons as remembered } from '../sim/peoples.js';
import { build, buildTime, home, sites } from '../sim/town.js';
import { compass, saveFor } from '../sim/advice.js';
import { cost } from '../sim/research.js';
import { callingScene } from './callings.js';
import { answerList } from './answers.js';
import { add, attr, badge, block, button, clock, count, each, fact, facts, icon, lower, make, mark, meter, num, panel, reasons, refill, show, soon, span, style, text, upper } from './dom.js';

const state = (s, n) => n >= enough(s) ? 'You are ready' : `${n} of ${enough(s)} ready`, any = s => enough(s) > 1 ? 'Any two of three things are enough.' : 'One of three things is enough.';
// What is told when one is seen for the first time.
export const seenComing = s => { const d = s.danger, D = here(s, DANGERS[d.id]); return { icon: D.icon, name: D.name, title: typeof D.title === 'function' ? D.title(s, d) : D.title, text: `${D.name}: here in ${span(d.at - s.t)}. ${any(s)}` }; };
// What helps against a danger, each with a tick and the way to it, and how much time is left.
function helps(app) {
    const run = meter('Time left'), list = make('ul', 'needs'), row = n => { const t = make('span', 'words'), m = make('small'), r = { t, m, show: n.show }; let at = 0; r.el = make('li', '', button('', [make('span', 'tick', icon('check')), t, m], () => { if (!r.show.guard) return app.go(r.show); if (performance.now() - at > 1500) { at = performance.now(); app.act({ do: 'guard' }); } })); return r; };
    return { run: run.el, list, set(s) { const d = s.danger, all = needs(s); run.set((d.at - s.t) / (d.at - d.from)); each(list, all, n => n.text, row, (r, n) => { r.show = n.show; mark(r.el, 'done', n.done); text(r.t, n.text); const g = n.show?.guard && home(s).guard, left = g ? GUARD - (s.t - g.since) : 0; mark(r.el, 'going', left > 0); text(r.m, g ? left > 0 ? `there in ${span(left)}` : 'on watch' : n.done || n.want <= 1 ? '' : `${num(Math.floor(n.have))} of ${num(n.want)}`); }); return readyFor(s, all); } };
}
// Both great works while they are being built.
function race(box, tag) { const them = meter('Their great work'), us = meter('Your great work'), el = make(...box, make(tag, '', 'They'), them.el, make(tag, '', 'You'), us.el); return { el, set(r) { show(el, r); if (r) { them.set(r.theirs); us.set(r.ours); } } }; }

/* ---------- beside the goals ---------- */

export function watchRow(app) {
    const colour = badge('#fff'), who = make('b'), says = make('small'), both = race(['span', 'race'], 'small'), rival = button('rival', [colour, make('span', 'words', who, says), both.el], () => app.open('rival'));
    const sign = make('span', 'sign'), name = make('b'), how = make('small'), left = make('b', 'left'), head = button('coming', [sign, make('span', 'words', name, how), left], () => app.open('danger')), help = helps(app), danger = make('section', 'danger', head, help.run, help.list), el = make('div', 'watch', danger, rival);
    return { el, refresh(s) {
        const q = standings(s), r = q?.cold ? null : q, d = s.danger; show(rival, r); show(danger, d); show(el, r || d);
        if (r) { style(colour, 'background', badge(r.p.colour).style.background); text(who, `${r.p.name} ${num(r.theirs)}`); text(says, `you ${num(r.ours)}`); both.set(r.race); attr(rival, 'aria-label', `The ${r.p.name}: ${num(r.theirs)} people. You: ${num(r.ours)}.${r.race ? ` Their great work: ${Math.round(r.race.theirs * 100)}%, yours: ${Math.round(r.race.ours * 100)}%.` : ''}`); }
        if (d) { const D = here(s, DANGERS[d.id]), t = d.at - s.t, n = help.set(s); refill(sign, D.icon, () => icon(D.icon)); text(name, D.name); text(how, app.wide ? state(s, n) : n >= enough(s) ? 'ready' : `${n}/${enough(s)}`); text(left, clock(t)); mark(danger, 'ready', n >= enough(s)); mark(danger, 'near', t < 45 && n < enough(s)); }
    } };
}

/* ---------- their pages ---------- */

panel('danger', {
    title: 'What is coming', icon: 'warn',
    open(box, app) {
        const says = make('p'), when = make('p', 'big'), help = helps(app), rule = make('p', 'muted'), what = block('What helps', help.list, rule), quiet = make('p', 'muted', 'Nothing that anyone knows of.'); box.append(quiet, when, help.run, says, what);
        return { refresh(s) { const d = s.danger, D = d && here(s, DANGERS[d.id]); for (const e of [says, when, help.run, what]) show(e, d); show(quiet, !d); app.head({ title: d ? D.name : 'What is coming' }); if (!d) return; text(says, typeof D.text === 'function' ? D.text(s, d) : D.text); text(when, `Here in ${clock(d.at - s.t)}. ${state(s, help.set(s))}.`); text(rule, `${any(s)} If you are not ready it costs you something, and leaves a mark.`); } };
    }
});
panel('rival', {
    title: 'The other fire', icon: 'peoples',
    open(box, app) {
        const says = make('p'), f = [fact('They are'), fact('You are'), fact('They think of you')], numbers = facts(...f), both = race(['div', 'bars'], 'span'), line = make('p', 'muted'), first = block('Who is first with a great work', both.el, line, button('btn quiet small', 'Your great work', () => app.go({ line: 'wonder' }))), ul = make('ul', 'reasons'), mem = block('What they remember', ul), more = button('btn quiet', 'Trade, gifts and promises', () => app.go({ people: standings(app.s)?.p.id })); box.append(says, numbers, first, mem, more); if (app.picture === 'town') app.view?.focus?.({ rival: true });
        return { refresh(s) { const r = standings(s); if (!r) return app.close(); const { p } = r; app.head({ title: `The ${p.name}` }); text(says, r.cold ? `${GONE} ${about(s, p.id).facts[1].replace(/^They/, 'The others')}` : `${here(s, p.line)} ${p.ruler.name} speaks for them${p.ruler.says ? `, and ${lower(p.ruler.says)}` : '.'}`); show(numbers, !r.cold); f[0].set(count(r.theirs, 'person', 'people'), r.theirs > r.ours ? 'bad' : ''); f[1].set(count(r.ours, 'person', 'people'), r.ours >= r.theirs ? 'good' : ''); f[2].set(p.met ? upper(mood(p.opinion).word) : 'Not yet met'); show(first, !r.cold && (r.race || r.won)); both.set(r.race); text(line, r.race ? 'Knowing how, having what it takes and building it all count.' : r.won ? `${r.won === 'us' ? 'You were' : 'They were'} first.` : ''); const all = remembered(s, p).filter(m => Math.abs(m.by) >= 1); show(mem, all.length); reasons(ul, all); show(more, p.met); } };
    }
});

/* ---------- scenes: each gets (app, stage, e, act) and builds its own page ---------- */

// By the name that an event gives as its scene. later(back) puts it aside until it is asked for, or with `back` until the page that was opened is closed.
export const SCENES = {
    night(app, stage, e, act) {
        const s = app.s; stage('age night', e.title, (d, h, close) => {
            const list = answerList(app, answers(s), { data: e.data, pick: a => { close(); act(a.i); } });
            add(d, make('p', 'over', `Year 1 · ${s.name}`), h, make('p', 'says', e.text), list.el, make('div', 'asks', list.more)); list.keys(d);
        });
    },
    calling: callingScene
};
// The way back into a game that was put away: what happened last, what is nearly done, and what was being planned.
export function backScene(app, stage, then) {
    const go = close => { close(); then?.(); };
    const s = app.s, T = app.town, last = s.book.at(-1), site = sites(T).map(p => ({ name: build({ kind: p.next?.kind || p.kind }).name, left: (1 - (p.next ? p.next.done : p.built)) * buildTime(s, p.next?.kind || p.kind) })).sort((a, b) => a.left - b.left)[0], idea = s.tech.now, near = compass(s).near, save = saveFor(s), d = s.danger;
    const nearly = [site && `${upper(lower(site.name))}, ready ${soon(site.left)}`, idea && `${TECHS[idea].name}, ${Math.round(Math.min(1, (s.tech.got[idea] || 0) / cost(s, idea)) * 100)}% thought through`].filter(Boolean), plan = near?.g.text || (save ? `Saving for: ${lower(build({ kind: save.kind }).name)}` : 'The end of this age');
    stage('back', `Back at ${s.name}`, (box, h, close) => add(box, h, make('ul', 'opens', ...[['book', 'What happened last', last?.text], ['clock', 'Under way', nearly.length ? `${nearly.join('. ')}.` : ''], ['story', 'What you were doing', `${plan}.`], d && ['warn', 'What is coming', `${here(s, DANGERS[d.id]).name}, in ${span(d.at - s.t)}. ${state(s, readyFor(s))}.`]].filter(x => x && x[2]).slice(0, 4).map(([i, name, says]) => make('li', '', icon(i), make('span', 'words', make('small', '', name), make('b', '', says))))), make('div', 'keys', button('btn', 'Go on', () => go(close)))), { esc: go, aside: then });
}
