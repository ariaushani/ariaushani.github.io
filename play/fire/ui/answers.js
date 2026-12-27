// The answers to a question: the words first, with small signs for what they touch and what has to be paid. One control shows all the numbers, and stays as it was left.
import { attr, button, icon, make, show, text, uid } from './dom.js';
import { signs, told } from './plain.js';

const stakes = (when, all, age) => all.length ? make('span', 'stakes', make('small', '', when), signs(all, age)) : null;
const odds = p => p >= .85 ? 'Almost certain to go well' : p >= .65 ? 'Will probably go well' : p >= .45 ? 'Could go either way' : p >= .25 ? 'Will probably go wrong' : 'Will almost certainly go wrong';
// What a key, or something that is called, looks like as a small sign, and how it is read aloud.
const SIGN = { spirits: 'spirits', grow: 'person', gathers: 'people', homes: 'home', ideas: 'idea', idea: 'idea', talk: 'idea', store: 'store', cost: 'build', buildtime: 'build', crews: 'build', strength: 'army', guard: 'wall', soldiers: 'army', armies: 'army', carriers: 'trade', load: 'trade', reach: 'trade', ships: 'ships', trust: 'peoples', envoys: 'envoy', eat: 'food', winterfood: 'food', cold: 'fire', health: 'health', scoutspeed: 'scout', scouts: 'scout', laws: 'laws', limit: 'build', slots: 'people', upkeep: 'coin', power: 'power',
    raid: 'sword', stand: 'sword', attack: 'sword', callfriends: 'sword', warwith: 'sword', giveway: 'warn', broken: 'build', rival: 'peoples', treaty: 'envoy', untreaty: 'envoy', peace: 'envoy', stopwar: 'envoy', teach: 'idea', mend: 'peoples', join: 'people', quarrel: 'peoples' };
const WORD = { person: 'growth', build: 'building', army: 'strength', wall: 'safety', trade: 'traders', peoples: 'trust', idea: 'ideas', envoy: 'promises', sword: 'a fight', warn: 'a loss', store: 'room in your stores', home: 'homes', laws: 'laws', scout: 'scouts' };
const signOf = t => { if (t.sign) return SIGN[t.sign] || t.sign; const [a, b] = (t.key || '').split(/[.@]/); return a === 'make' ? t.key.includes('.') ? b : { hunt: 'hides', herds: 'horses', fish: 'fish', harbour: 'ships', farm: 'food', forage: 'food', metal: 'metal', vein: 'metal', kiln: 'bricks', market: 'coin', wood: 'wood', stone: 'stone', learn: 'idea' }[b] || 'build' : SIGN[a] || 'star'; };
export function hint(all, age) {
    const seen = new Set(), list = []; for (const t of all) { const at = signOf(t), key = `${at}${t.good}`; if (t.pays) { list.unshift(make('li', 'pays', icon(at), told(t, age).split(' ')[0], make('span', 'vh', ` ${told(t, age).split(' ').slice(1).join(' ')}`))); continue; } if (seen.has(key)) continue; seen.add(key); list.push(make('li', t.good ? 'good' : t.good === false ? 'bad' : '', icon(at), t.good === null || t.good === undefined ? '' : t.good ? '+' : '−', make('span', 'vh', ` ${WORD[at] || at}`))); }
    return list.length ? make('ul', 'hint', ...list.slice(0, 5)) : null;
}
// answerList(app, answers, { data, pick }) → { el, more: the control, keys(dialog): 1, 2 and 3 choose }
export function answerList(app, all, { data = {}, pick }) {
    const s = app.s, list = make('ul', 'answers'), more = button('link numbers', '', () => { app.set('numbers', !app.settings.numbers); fill(); more.focus({ preventScroll: true }); });
    const press = a => a.ok === false ? app.shell.say(a.why[0].text) : pick(a);
    function fill() {
        const full = !!app.settings.numbers; text(more, full ? 'Only the words' : 'What it does'); attr(more, 'aria-pressed', String(full)); list.replaceChildren(...all.map(a => {
            const p = a.chance === undefined ? null : typeof a.chance === 'function' ? a.chance(s, data) : a.chance, id = uid('no'), dice = p !== null && make('small', 'odds', icon('dice'), make('span', '', full ? `${odds(p)}: ${Math.round(p * 100)}%` : odds(p)));
            const b = button('answer', full ? [make('b', '', a.label), a.note && make('small', '', a.note), signs(a.tells, s.age), dice, p !== null && stakes('If it does', a.win, s.age), p !== null && stakes('If not', a.lose, s.age)].filter(Boolean) : [make('span', 'line', make('b', '', a.label), hint(a.tells, s.age)), a.note && make('small', '', a.note), dice].filter(Boolean), () => press(a));
            const no = a.ok === false ? make('ul', 'whys', ...a.why.map(w => make('li', '', icon('lock'), make('span', 'says', w.text), w.show ? button('link', 'Show me', () => app.go(w.show)) : null))) : null; if (no) { no.id = id; b.setAttribute('aria-disabled', 'true'); b.setAttribute('aria-describedby', id); } return make('li', '', b, no);
        })); show(more, all.some(a => a.tells.length || a.chance !== undefined));
    } fill();
    // Not at once: whoever was just setting the speed with the same keys has not answered yet.
    const born = performance.now(), keys = d => d.addEventListener('keydown', e => { const a = all[+e.key - 1]; if (!a || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input, select, textarea') || performance.now() - born < 700) return; e.preventDefault(); e.stopPropagation(); press(a); });
    return { el: list, more, keys };
}
