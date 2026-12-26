// Research: four fields, and in each what follows on what. One thing is studied at a time.
import { BRANCHES, BUILDINGS, MISSILES, TECHS, UNITS } from './data.js';
import { button, days, heading, listed, lower, make, refill, share, show, style, text } from './dom.js';
import { icon } from './icons.js';
import { labRate, studies } from './sim.js';

const SIGNS = { economy: 'economy', land: 'forces', air: 'air', strategic: 'strategic' }, STATES = { done: 'known', now: 'being studied', ready: 'can be studied', poor: 'too dear for now', shut: 'not yet' };
// Studies that follow each other stand in one row.
const ROWS = {};
for (const id in TECHS) if (!TECHS[id].after) { const row = [id]; for (let next; (next = Object.keys(TECHS).find(k => TECHS[k].after === row.at(-1)));) row.push(next); (ROWS[TECHS[id].branch] ||= []).push(row); }

export function createStudy(g) {
    const { act, note } = g, el = make('div', 'study'), now = make('div', 'now'), tree = make('div', 'tree'); let state = null; el.append(now, tree);
    const nowIcon = icon('study'), nowName = make('b'), nowSays = make('span', 'soft'), nowBar = make('span', 'bar', make('i')), need = button('', '', icon('lab'), 'Build a research centre'); need.onclick = () => g.open('build', 'lab');
    now.append(nowIcon, make('span', 'two', nowName, nowSays), nowBar, need);
    const opens = id => [...Object.values(UNITS), ...Object.values(BUILDINGS), ...Object.values(MISSILES)].filter(o => o.needs === id).map(o => lower(o.name));
    const draw = () => {
        const n = g.mine, list = new Map(studies(state, g.me).map(s => [s.id, s])), rate = labRate?.(state, g.me) ?? 1, labs = state.buildings.filter(b => b.p === g.me && b.type === 'lab' && b.done >= 1).length, t = n.study && TECHS[n.study.id], left = n.study ? n.study.left / Math.max(rate, .01) : 0;
        text(nowName, t ? t.name : labs ? 'Nothing is being studied' : 'You have no research centre'); text(nowSays, t ? rate > .02 ? `Ready in ${days(left)}` : 'Stands still: your research centre is not working' : labs ? `Choose something below. ${labs === 1 ? 'One research centre works' : `${labs} research centres work`} for you.` : 'Build one near a city to study new things.');
        show(nowBar, t); if (t) style(nowBar, '--v', share(1 - n.study.left / (t.days || 1))); show(need, !labs);
        const kind = id => n.techs[id] !== undefined ? 'done' : n.study?.id === id ? 'now' : list.get(id)?.ok ? 'ready' : TECHS[id].after && n.techs[TECHS[id].after] === undefined ? 'shut' : 'poor';
        refill(tree, Object.keys(TECHS).map(id => [kind(id), list.get(id)?.why, Math.round((list.get(id)?.days || 0) / 3)]), () => Object.entries(BRANCHES).map(([branch, name]) => make('section', '', heading(3, '', icon(SIGNS[branch]), name), ...ROWS[branch].map(row => make('ol', '', ...row.map(id => {
            const T = TECHS[id], k = kind(id), s = list.get(id), b = button(`tech ${k}`, '', make('span', 'head', make('b', '', T.name), k === 'done' ? icon('done') : k === 'shut' ? icon('lock') : null), make('span', 'soft', T.says), k === 'done' || k === 'now' ? null : note.price(T.cost, s?.days || T.days), make('span', 'vh', `, ${STATES[k]}`));
            if (k !== 'ready') b.setAttribute('aria-disabled', 'true');
            b.onclick = () => { if (k === 'done') { g.say('You know this already.'); return; } if (k === 'now') { g.say('Your researchers are at work on it.'); return; } const o = studies(state, g.me).find(x => x.id === id); if (o && !o.ok) { g.say(o.why); return; } if (act.order({ do: 'study', id }).ok) draw(); };
            note.explain(b, () => { const o = list.get(id), more = opens(id); return { title: T.name, says: T.says, cost: k === 'done' ? null : T.cost, days: k === 'done' ? 0 : o?.days || T.days, list: [more.length ? `Opens ${listed(more)}.` : '', T.after ? `Follows on ${lower(TECHS[T.after].name)}.` : ''], why: ['shut', 'poor'].includes(k) ? o?.why : '', good: k === 'done' ? 'Known.' : k === 'now' ? 'Being studied now.' : '' }; });
            return make('li', '', b);
        }))))));
    };
    return { el, open() { state = g.state; if (state) draw(); }, update(s, slow) { state = s; if (slow) draw(); } };
}
