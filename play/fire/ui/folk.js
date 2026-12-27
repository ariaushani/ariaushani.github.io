// On the page about people: the six of the first fire, with the one thing each is known for, and what still stands because of an old answer.
import { yearAt } from '../sim/core.js';
import { about, first } from '../sim/folk.js';
import { keepLine, keeps } from '../sim/keeps.js';
import { block, make, mark, refill, show, text, upper } from './dom.js';

export function folkBlock() {
    const title = make('h3'), ul = make('ul', 'opens folk'), el = block('', title, ul), n = make('summary'), old = make('ul', 'plain'), more = make('details', '', n, old), both = make('div', '', el, more);
    return { el: both, refresh(s) {
        const F = s.age > 2 ? [] : first(s), K = keeps(s); show(el, F.length); text(title, F[0]?.of ? 'The families of the first fire' : 'Those who were there at the first fire');
        refill(ul, JSON.stringify(F), () => F.map(f => { const li = make('li', '', make('span', 'words', make('b', '', f.name), make('small', '', [...about(f), f.gone && `${f.how || 'gone'}, year ${yearAt(s, f.gone)}`].filter(Boolean).map(t => `${upper(t.replace(/^who /, ''))}.`).join(' ')))); mark(li, 'muted', !!f.gone); return li; }));
        show(more, K.length); text(n, `What still stands (${K.length})`); refill(old, JSON.stringify(K), () => K.map(k => make('li', '', keepLine(s, k))));
    } };
}
