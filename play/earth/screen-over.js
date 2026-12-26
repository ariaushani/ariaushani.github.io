// How it went: who won and why, and what became of everybody over the years, as lines to read off and as a table.
import { attr, button, cash, date, days, flag, make, num, refill, show, style } from './dom.js';
import { standing, The } from './sim.js';

const WAYS = [['score', 'Score', num], ['cities', 'Cities', num], ['economy', 'Taxes a day', cash], ['forces', 'Forces', num]];
const INKS = ['#3987e5', '#d95926', '#199e70', '#9085e9'], OWN = '#F2F5F7', NS = 'http://www.w3.org/2000/svg';     // yours stands out; the others keep the same order as their rank
const s = (tag, set, ...inside) => { const e = document.createElementNS(NS, tag); for (const k in set) e.setAttribute(k, set[k]); e.append(...inside); return e; };
const nice = v => { const p = 10 ** Math.floor(Math.log10(Math.max(v, 1e-6))); return [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10].map(m => m * p).find(m => m >= v * .999); };

export function createOver(g) {
    const el = make('div', 'result'), tabs = make('div', 'tabs small'), plot = make('div', 'plot'), tip = make('div', 'glass tip'), table = make('div', 'wide'), short = make('p', 'soft', 'It was over too soon for a picture.'); let way = WAYS[0], state = null, who = [], frame = null;
    tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'What to show'); tip.hidden = true;
    for (const w of WAYS) { const b = button('', '', w[1]); b.onclick = () => { way = w; draw(); }; tabs.append(b); }
    el.append(tabs, short, plot, table);
    const at = (h, t) => { let i = 0; while (i < h.length - 1 && h[i + 1].t <= t) i++; return h[i]; };
    const draw = () => {
        [...tabs.children].forEach((b, i) => attr(b, 'aria-pressed', String(WAYS[i] === way))); const [key, name, say] = way, long = (state.nations[g.me].history || []).length > 2; show(short, !long); show(plot, long); show(tabs, long); if (!long) return;
        const w = plot.clientWidth, h = plot.clientHeight; if (!w || !h) return;
        const end = Math.max(...who.map(p => state.nations[p].history.at(-1)?.t || 0), 1), most = nice(Math.max(1e-3, ...who.flatMap(p => state.nations[p].history.map(d => d[key] || 0)))), left = 4, right = w - Math.min(150, w * .32), top = 14, base = h - 24, X = t => left + (right - left) * t / end, Y = v => base - (base - top) * v / most;
        const svg = s('svg', { width: w, height: h, role: 'img', 'aria-label': `${name} until ${date(end)}. ${who.map(p => `${g.nation(p).name} ended at ${say(state.nations[p].history.at(-1)?.[key] || 0)}`).join(', ')}.` });
        for (const k of [.5, 1]) svg.append(s('line', { x1: left, x2: right, y1: Y(most * k), y2: Y(most * k), class: 'grid' }), s('text', { x: left, y: Y(most * k) - 4, class: 'tick' }, say(most * k)));
        svg.append(s('line', { x1: left, x2: right, y1: base, y2: base, class: 'base' })); for (const k of right - left > 330 ? [0, .5, 1] : [0, 1]) svg.append(s('text', { x: X(end * k), y: base + 16, class: 'tick', 'text-anchor': ['start', 'middle', 'end'][k * 2] }, date(end * k)));
        const ends = [];
        who.map((p, i) => [p, i]).reverse().forEach(([p, i]) => {
            const own = p === g.me, ink = own ? OWN : INKS[i - 1], line = state.nations[p].history, d = line.map((q, k) => `${k ? 'L' : 'M'}${X(q.t).toFixed(1)} ${Y(q[key] || 0).toFixed(1)}`).join(''); if (!line.length) return;
            svg.append(s('path', { d, class: own ? 'own' : 'other', stroke: ink })); const z = line.at(-1); svg.append(s('circle', { cx: X(z.t), cy: Y(z[key] || 0), r: 4.5, fill: ink, class: 'end' })); ends.push({ p, ink, x: X(z.t), y: Y(z[key] || 0) });
        });
        // Names at the ends of the lines, moved apart where they would touch.
        ends.sort((a, b) => a.y - b.y); for (let i = 0; i < ends.length; i++) ends[i].at = Math.max(ends[i].y, (ends[i - 1]?.at ?? -99) + 17); const over = ends.at(-1).at - (base + 2); if (over > 0) for (let i = ends.length - 1, y = base + 2; i >= 0; i--) { ends[i].at = Math.min(ends[i].at, y); y = ends[i].at - 17; }
        for (const e of ends) { if (Math.abs(e.at - e.y) > 3) svg.append(s('path', { d: `M${e.x + 6} ${e.y}L${right + 10} ${e.at}`, class: 'lead' })); svg.append(s('rect', { x: right + 12, y: e.at - 1.5, width: 10, height: 3, fill: e.ink }), s('text', { x: right + 27, y: e.at + 4, class: 'name' }, e.p === g.me ? 'You' : g.nation(e.p).name)); }
        const read = s('line', { y1: top, y2: base, class: 'read', visibility: 'hidden' }); svg.append(read); plot.replaceChildren(svg, tip); frame = { X, end, left, right, read, key, say };
    };
    const point = e => { if (!frame) return; const r = plot.getBoundingClientRect(), t = Math.min(1, Math.max(0, (e.clientX - r.left - frame.left) / (frame.right - frame.left))) * frame.end, x = frame.X(t); frame.read.setAttribute('x1', x); frame.read.setAttribute('x2', x); frame.read.setAttribute('visibility', 'visible'); tip.replaceChildren(make('p', 'soft', date(t)), ...who.map((p, i) => ({ p, i, v: at(state.nations[p].history, t)?.[frame.key] || 0 })).sort((a, b) => b.v - a.v).map(({ p, i, v }) => { const k = make('i'); k.style.background = p === g.me ? OWN : INKS[i - 1]; return make('p', '', k, make('b', '', frame.say(v)), ` ${p === g.me ? 'You' : g.nation(p).name}`); })); tip.hidden = false; const half = x > plot.clientWidth / 2; style(tip, 'left', half ? 'auto' : `${x + 12}px`); style(tip, 'right', half ? `${plot.clientWidth - x + 12}px` : 'auto'); };
    plot.addEventListener('pointermove', point); plot.addEventListener('pointerdown', point); plot.addEventListener('pointerleave', () => { tip.hidden = true; frame?.read.setAttribute('visibility', 'hidden'); }); addEventListener('resize', () => { if (state && el.isConnected && el.offsetParent) draw(); });
    return {
        el,
        words(st) { const { winner, why, won } = st.over, me = won ?? winner === g.me, n = winner >= 0 ? g.nation(winner).name : ''; return [me ? 'You have won' : 'It is over', me ? /alli|together/i.test(why || '') ? 'You and your allies hold most of the world’s cities.' : 'More of the world answers to you than to anyone else.' : winner === g.me ? '' : n && winner !== g.me && !/fell|fallen|lost/i.test(why || '') ? `${The(st, winner)} has reached what you were after.` : 'Your country has fallen.', `It took ${days(st.t / 10)}.`]; },
        draw(st) {
            state = st; const list = standing(st).sort((a, b) => b.score - a.score); who = [g.me, ...list.map(r => r.i).filter(i => i !== g.me).slice(0, 4)];
            const rows = [...new Set([...list.slice(0, 10).map(r => r.i), g.me])].map(i => list.find(r => r.i === i)).filter(Boolean);
            refill(table, [st.t, st.seed], () => [make('table', '', make('thead', '', make('tr', '', ...['', 'Country', 'Score', 'Cities', 'Forces', 'Taxes a day'].map((h, i) => { const th = make('th', '', i ? h : make('span', 'vh', 'Place')); th.scope = 'col'; return th; }))), make('tbody', '', ...rows.map(r => { const th = make('th', '', flag(g.nation(r.i)), ` ${r.i === g.me ? 'You' : g.nation(r.i).name}`); th.scope = 'row'; return make('tr', r.i === g.me ? 'me' : '', make('td', 'soft', list.indexOf(r) + 1), th, make('td', '', num(r.score)), make('td', '', r.cities), make('td', '', num(r.forces)), make('td', '', cash(r.economy))); })))]);
            way = WAYS[0]; requestAnimationFrame(draw);
        }
    };
}
