// The economy: how hard you tax, what comes and goes of every good and why, and what you buy and sell on the world market.
import { GOODS, RES, TAX, TRADED } from './data.js';
import { amount, attr, button, cash, days, goods, heading, lower, make, mark, num, refill, share, show, signed, text } from './dom.js';
import { icon } from './icons.js';
import { price, room } from './sim.js';

const STEPS = [0, .5, 1, 2, 3, 5, 8, 12, 20, 30, 50, 80, 120];

export function createEconomy(g) {
    const { act, note } = g, el = make('div', 'economy'), taxes = make('div', 'taxes'), sum = make('p', 'sum'), rows = make('div', 'market'), used = make('p', 'soft small'); let state = null, point = null;
    taxes.setAttribute('role', 'group'); taxes.setAttribute('aria-label', 'Taxes');
    const rate = TAX.map((t, i) => { const b = button('', '', make('b', '', t.name), make('span', 'soft', i === 1 ? 'Steady' : `${t.money > 1 ? '+' : '−'}${Math.round(Math.abs(t.money - 1) * 100)}% money, ${t.calm > 0 ? '+' : '−'}${Math.abs(t.calm)} calm`)); b.onclick = () => act.order({ do: 'tax', level: i }); note.explain(b, () => ({ title: `${t.name}${i < 3 ? ' taxes' : ''}`, says: `Your cities pay ${share(t.money)} of the normal rate. ${t.calm ? `Every city becomes ${t.calm > 0 ? 'calmer' : 'more restless'} by ${Math.abs(t.calm)} points.` : 'Nobody is glad, nobody is angry.'}` })); taxes.append(b); return b; });
    const lines = make('div', 'balance');
    rows.setAttribute('role', 'table'); rows.setAttribute('aria-label', 'Goods and the world market'); rows.dataset.notes = 'side';
    const headRow = make('div', 'mrow head', ...['Good', 'In store', 'A day', 'Price', 'Buy or sell a day'].map(t => { const e = make('span', '', t); e.setAttribute('role', 'columnheader'); return e; })); headRow.setAttribute('role', 'row'); rows.append(headRow);
    const cells = TRADED.map(r => {
        const have = make('b'), net = make('span'), cost = make('span'), trend = make('i', 'trend'), less = button('step', `Sell more ${lower(goods(r))}`, icon('minus')), more = button('step', `Buy more ${lower(goods(r))}`, icon('plus')), deal = make('span', 'deal'), row = make('div', 'mrow', make('span', 'name', icon(r), goods(r)), have, net, make('span', 'cost', cost, trend), make('span', 'steps', less, deal, more));
        row.setAttribute('role', 'row'); for (const c of row.children) c.setAttribute('role', 'cell'); row.tabIndex = 0;
        const go = way => { const now = g.mine.trade[r] || 0, a = Math.abs(now), at = STEPS.findIndex(s => s >= a - 1e-6), i = at < 0 ? STEPS.length - 1 : at, next = now === 0 ? way * STEPS[1] : Math.sign(now) === way ? way * STEPS[Math.min(STEPS.length - 1, i + 1)] : -way * STEPS[Math.max(0, i - 1)]; if (act.order({ do: 'trade', res: r, amount: next }).ok) draw(true); };
        less.onclick = () => go(-1); more.onclick = () => go(1);
        note.explain(row, () => { const f = g.flows?.[r], p = price(state, r, g.me), v = g.mine.stock[r] || 0; return { title: goods(r), value: `${num(v)} in store`, says: GOODS[r].says, res: r, ins: f?.in, outs: f?.out, list: [`One costs you ${cash(p.buy)} and brings you ${cash(p.sell)}. The price moves with what the world buys and sells.`, f?.net < -1e-3 ? `At this rate it is used up in ${days(v / -f.net)}.` : ''] }; });
        rows.append(row); return { r, row, have, net, cost, trend, less, more, deal };
    });
    el.append(make('section', '', heading(3, '', 'Taxes'), taxes), make('section', '', heading(3, '', 'Money, a day'), sum, lines), make('section', '', heading(3, '', 'Goods and the world market'), used, rows));
    const draw = () => {
        if (!state || !g.mine || !g.flows) return; const n = g.mine, m = g.flows.money;
        rate.forEach((b, i) => attr(b, 'aria-pressed', String(n.tax === i)));
        refill(sum, [Math.round(m.net * 100), cash(n.stock.money)], () => [make('b', m.net < 0 ? 'ill' : 'well', signed('money', m.net)), ' a day, ', make('b', '', cash(n.stock.money)), ' in the treasury']);
        refill(lines, [m.in, m.out].map(l => l.map(x => [x.why, Math.round(x.n * 1000)])), () => [['Comes in', m.in, 1], ['Goes out', m.out, -1]].map(([t, l, k]) => { const all = l.reduce((s, x) => s + Math.abs(x.n), 0); return make('div', '', make('h4', '', t, make('b', '', cash(all))), make('ul', 'flows', ...l.map(x => { const li = make('li', k > 0 ? 'in' : 'out', make('span', '', x.why), make('b', '', signed('money', k * Math.abs(x.n)))); li.style.setProperty('--v', share(all ? Math.abs(x.n) / all : 0)); return li; }))); }));
        let ship = 0; for (const c of cells) {
            const f = g.flows[c.r], p = price(state, c.r, g.me), want = n.trade[c.r] || 0, up = p.now / p.base, v = n.stock[c.r] || 0; ship += Math.abs(want);
            text(c.have, num(v)); text(c.net, signed(c.r, f?.net || 0)); mark(c.net, 'ill', f?.net < -1e-3 && v / -f.net < 45); text(c.cost, cash(p.now)); text(c.trend, up > 1.08 ? `▲ ${share(up - 1)}` : up < .92 ? `▼ ${share(1 - up)}` : ''); mark(c.row, 'point', point === c.r);
            text(c.deal, want > 0 ? `Buy ${amount(c.r, want)} for ${cash(want * p.buy)}` : want < 0 ? `Sell ${amount(c.r, -want)} for ${cash(-want * p.sell)}` : 'Nothing'); mark(c.deal, 'on', want); attr(c.less, 'aria-label', want > 0 ? `Buy less ${lower(goods(c.r))}` : `Sell more ${lower(goods(c.r))}`); attr(c.more, 'aria-label', want < 0 ? `Sell less ${lower(goods(c.r))}` : `Buy more ${lower(goods(c.r))}`);
        }
        const most = room ? room(state, g.me) : 0; show(used, most); text(used, `Your ships and roads can carry ${num(most)} a day, of which ${num(Math.min(ship, most))} ${ship > most ? 'are all used: you asked for more' : 'are used'}. Naval bases and trade agreements help.`);
    };
    return { el, open(r) { point = RES.includes(r) ? r : null; state = g.state; draw(); if (point) cells.find(c => c.r === point)?.row.scrollIntoView({ block: 'center' }); }, update(s, slow) { state = s; if (slow) draw(); } };
}
