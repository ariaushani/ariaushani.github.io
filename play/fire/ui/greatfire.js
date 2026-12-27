// The great fire on the page of the campfire: one button, with what it costs and what it brings.
import { greatFire } from '../sim/greatfire.js';
import { block, deed, make, price, show, text } from './dom.js';

export function firePage(app, box) {
    const says = make('p', 'muted'), gives = make('p', 'big'), cost = price(app), d = deed(app, { label: 'Light a great fire', command: () => ({ do: 'greatfire' }) }); box.append(block('A great fire', says, gives, cost.el, d.el));
    return { refresh() { const f = greatFire(app.s); text(says, f.why || 'Everyone comes, eats and talks until morning.'); text(gives, f.gives ? `${f.gives}.` : ''); for (const el of [gives, cost.el, d.el]) show(el, !f.why); if (f.why) return; cost.refresh({ [f.good]: f.n }); d.refresh(); } };
}
