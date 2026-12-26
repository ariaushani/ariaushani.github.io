// The building list: what each thing gives and takes, what it costs, and why it can't be built yet. Choosing one puts it in your hand; the next press on your land sets it down.
import { BUILDINGS, GROUPS, SELL } from './data.js';
import { attr, button, goods, lower, make, refill, signed } from './dom.js';
import { icon } from './icons.js';
import { buildable, stats } from './sim.js';

const TYPES = Object.keys(BUILDINGS), SIGNS = { supply: 'site', industry: 'economy', power: 'power', forces: 'forces', defence: 'hold', state: 'study' };
const HELPS = { power: 'power', fuel: 'refinery', steel: 'steelworks', chips: 'fab', food: 'farm', oil: 'well', gas: 'gasfield', coal: 'mine', iron: 'mine', uranium: 'mine', rare: 'mine' };
// What to look at in the list when a good runs short: a group, or one building.
export const helps = res => HELPS[res] || null;

export function createBuild(g) {
    const { act, note } = g, el = make('div', 'build'), tabs = make('div', 'tabs'), list = make('ul', 'goodslist'); let group = 'power', state = null, open = [], point = null;
    tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Kinds of building'); list.dataset.notes = 'side';
    for (const [id, name] of Object.entries(GROUPS)) { const b = button('', '', icon(SIGNS[id]), make('span', '', name)); b.onclick = () => { group = id; point = null; draw(); list.parentElement.scrollTop = 0; }; b.dataset.group = id; tabs.append(b); }
    const intro = make('p', 'soft small', 'Buildings stand on your own land, within reach of one of your cities. Choose one, then the place.');
    el.append(tabs, intro, list);

    const flow = (s, type) => {
        const d = BUILDINGS[type], out = []; const many = d.digs?.length > 1;
        if (d.makes && many) out.push(make('span', 'in', ...d.digs.map(r => icon(r)), 'up to +2.6')); else for (const r in (s?.makes || d.makes || {})) out.push(make('span', 'in', icon(r), signed(r, (s?.makes || d.makes)[r]), make('span', 'vh', ` ${goods(r)} a day`)));
        if (d.power > 0) out.push(make('span', 'in', icon('power'), signed('power', d.power), make('span', 'vh', ' power')));
        for (const r in d.takes || {}) out.push(make('span', '', icon(r), signed(r, -d.takes[r]), make('span', 'vh', ` ${goods(r)} a day`)));
        if (d.power < 0) out.push(make('span', '', icon('power'), signed('power', d.power), make('span', 'vh', ' power')));
        return out;
    };
    const about = type => { const d = BUILDINGS[type], o = open.find(x => x.type === type); return { title: d.name, says: d.says, cost: o?.cost || d.cost, days: o?.days || d.days, list: [d.digs ? `Stands on a deposit of ${d.digs.map(r => lower(goods(r))).join(', ').replace(/, (?=[^,]*$)/, ' or ')}. They are marked on your land while you choose the place.` : d.on === 'coast' ? 'Stands at the coast.' : '', d.supply ? 'Supplies your forces nearby.' : '', `Taking it down gives ${Math.round(SELL * 100)}% back.`], why: o?.why || '' }; };
    const draw = () => {
        if (!state) return; open = buildable(state, g.me);
        for (const b of tabs.children) { attr(b, 'aria-pressed', String(b.dataset.group === group)); }
        const have = {}; for (const b of state.buildings) if (b.p === g.me) have[b.type] = (have[b.type] || 0) + 1;
        const here = TYPES.filter(t => BUILDINGS[t].group === group).map(t => open.find(o => o.type === t) || { type: t, ok: false, cost: BUILDINGS[t].cost, days: BUILDINGS[t].days, why: 'Not now.' });
        refill(list, [group, point, g.ui.placing?.type, here.map(o => [o.type, o.ok, o.why, have[o.type]])], () => here.map(o => {
            const d = BUILDINGS[o.type], b = button(`build-one ${o.ok ? '' : 'off'} ${point === o.type ? 'point' : ''}`, '', icon(o.type), make('span', 'about', make('b', '', d.name, have[o.type] ? make('span', 'soft', ` ${have[o.type]} built`) : null), make('span', 'flow', ...flow(stats(state, g.me, o.type), o.type)), note.price(o.cost, o.days), o.ok ? null : make('span', 'ill', o.why)));
            if (!o.ok) b.setAttribute('aria-disabled', 'true');
            b.onclick = () => { const now = open.find(x => x.type === o.type); if (now && !now.ok) { g.say(now.why); return; } act.place(o.type); };
            note.explain(b, () => about(o.type)); return make('li', '', b);
        }));
    };
    return {
        el,
        open(what) { if (what) { if (GROUPS[what]) { group = what; point = null; } else if (BUILDINGS[what]) { group = BUILDINGS[what].group; point = what; } } },
        update(s) { state = s; draw(); }
    };
}
