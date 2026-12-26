// The world: how far you are from winning, who is strongest, who is at war with whom, and the news.
import { VICTORY } from './data.js';
import { attr, button, cash, count, date, days, flag, heading, make, num, refill, share, show, style, text } from './dom.js';
import { icon } from './icons.js';
import { shares, standing } from './sim.js';
import { opinionOf, standing as word, wars } from './talk.js';
import { toneOf } from './screen-talk.js';

const MOOD = [[20, 'Calm'], [45, 'Uneasy'], [70, 'Tense'], [101, 'On the brink']];

export function createRanking(g) {
    const el = make('div', 'worldwide'), goals = make('div', 'goals'), fights = make('div', 'fights'), box = make('div', 'wide'), news = make('ul', 'news'); let state = null, all = false;
    const goal = (name, says) => { const v = make('b'), bar = make('span', 'bar goalbar', make('i'), make('u')), e = make('div', '', make('p', '', make('span', '', name), v), bar, make('p', 'soft small', says)); goals.append(e); return { v, bar }; };
    const alone = goal('Your own cities', `Win by holding ${share(VICTORY.alone)} of the world’s cities.`), together = goal('With your allies', `Or win together with your allies, with ${share(VICTORY.together)}.`), tense = goal('World tension', 'Wars, threats and nuclear weapons raise it. The higher it is, the sooner countries arm and choose sides.');
    const more = button('text', '', 'Show every country'); more.onclick = () => { all = !all; text(more, all ? 'Show fewer' : 'Show every country'); draw(); };
    el.append(goals, make('div', 'pair', make('section', '', heading(3, '', 'Ranking'), box, more), make('section', '', fights, heading(3, '', 'News'), news)));
    const draw = () => {
        const s = shares(state, g.me), list = standing(state).filter(r => state.nations[r.i].alive).sort((a, b) => b.score - a.score), mine = list.findIndex(r => r.i === g.me), t = state.tension || 0;
        for (const [o, v, need] of [[alone, s.alone, VICTORY.alone], [together, s.together, VICTORY.together]]) { text(o.v, share(v)); style(o.bar, '--v', share(Math.min(1, v))); style(o.bar, '--goal', share(need)); }
        text(tense.v, MOOD.find(m => t < m[0])?.[1] || 'On the brink'); style(tense.bar, '--v', share(t / 100)); attr(tense.bar, 'data-tone', t < 45 ? 'ok' : t < 70 ? 'warn' : 'ill'); show(tense.bar.lastChild, false);
        const top = all ? list : list.filter((r, i) => i < 14 || i === mine);
        refill(box, [all, top.map(r => [r.i, Math.round(r.score), r.cities, Math.round(r.forces * 10), Math.round(r.economy * 10), r.i === g.me ? 0 : Math.round(opinionOf(state, r.i, g.me))])], () => [make('table', '', make('thead', '', make('tr', '', ...['', 'Country', 'Score', 'Cities', 'Forces', 'Taxes a day', 'Sees you'].map((h, i) => { const th = make('th', '', i ? h : make('span', 'vh', 'Place')); th.scope = 'col'; return th; }))),
            make('tbody', '', ...top.map(r => { const v = r.i === g.me ? null : opinionOf(state, r.i, g.me), who = make('th', '', g.who(r.i)); who.scope = 'row'; const see = make('td', 'score', v === null ? '' : word(v)); if (v !== null) see.dataset.tone = String(toneOf(v)); return make('tr', r.i === g.me ? 'me' : '', make('td', 'soft', list.indexOf(r) + 1), who, make('td', '', num(r.score)), make('td', '', r.cities), make('td', '', num(r.forces)), make('td', '', cash(r.economy)), see); })))]);
        const now = wars(state); refill(fights, now.map(w => [w.id, w.sides, Math.round(w.tide / 12), Math.floor((state.t - w.since) / 300)]), () => now.length ? [heading(3, '', count(now.length, 'war')), ...now.slice(0, 6).map(w => { const side = l => make('span', 'side', ...l.slice(0, 4).map(i => g.who(i, 'small')), l.length > 4 ? make('span', 'soft', `and ${l.length - 4} more`) : null), beam = make('span', 'tide', make('i')); beam.firstChild.style.setProperty('--v', `${50 + w.tide / 2}%`); beam.setAttribute('role', 'img'); beam.setAttribute('aria-label', Math.abs(w.tide) < 12 ? 'Neither side is winning' : `${g.nation(w.sides[w.tide > 0 ? 0 : 1][0]).name} has the upper hand`); return make('div', 'fight', side(w.sides[0]), make('span', 'soft', 'against'), side(w.sides[1]), beam, make('span', 'soft small', `For ${days((state.t - w.since) / 10)}. ${Math.abs(w.tide) < 12 ? 'Neither side is winning.' : `${g.nation(w.sides[w.tide > 0 ? 0 : 1][0]).name} has the upper hand.`}`)); })] : []);
        const lines = [...state.news].slice(-60).reverse().slice(0, 40); refill(news, lines.map(n => n.t + n.text), () => lines.length ? lines.map(n => { const place = n.place && [].concat(n.place), b = make(place ? 'button' : 'p', 'line', n.nations?.length ? flag(g.nation(n.nations[0])) : icon('news'), make('span', '', n.text), make('span', 'soft', date(n.t))); if (place) { b.type = 'button'; b.onclick = () => g.look(Array.isArray(n.place) ? n.place : [n.place.x, n.place.y, n.place.z], 60); } return make('li', '', b); }) : [make('li', '', make('p', 'soft', 'Nothing has happened yet.'))]);
    };
    return { el, begin() { all = false; }, open() { state = g.state; if (state) draw(); }, update(s, slow) { state = s; if (slow) draw(); } };
}
