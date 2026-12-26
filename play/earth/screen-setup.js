// Choosing a country, on the globe or from the list, and what it would be like to lead it.
//
// const setup = createSetup(g, { back });   setup.el   setup.world(world)   setup.update()   setup.open()
import { BLOCS, GROUND, LEVELS, RAW } from './data.js';
import { attr, button, cash, crowd, flag, goods, heading, like, listed, lower, make, mark, num, refill, show, text, upper } from './dom.js';
import { icon } from './icons.js';

const STARTS = [['today', 'As it is today', 'Real alliances and rivalries, and forces that fit each country.'], ['calm', 'A clean slate', 'No alliances and no old quarrels. Everyone starts with little.']];
const LEAGUES = { AL: 'Arab League', AU: 'African Union', EU: 'European Union' }, GREEN = { plain: 1, forest: .8, hills: .6, city: .8 };

// A sign that fits a sentence about a country.
const SIGNS = [[/nuclear/i, 'nuke'], [/navy|coast|ocean|sea\b|ships|strait|canal/i, 'sea'], [/oil/i, 'oil'], [/gas\b/i, 'gas'], [/coal/i, 'coal'], [/iron/i, 'iron'], [/uranium/i, 'uranium'], [/rare/i, 'rare'], [/farm|food|soil/i, 'food'], [/research|tech/i, 'study'], [/chip/i, 'chips'], [/people|manpower/i, 'people'], [/ally|allies|alliance|friend/i, 'ally'], [/army|forces|neighbour|armed/i, 'forces'], [/air/i, 'air'], [/industry|economy|wealth|rich/i, 'economy'], [/calm|unrest/i, 'mood'], [/border|invade|reach|far/i, 'range']];
const signOf = w => SIGNS.find(([r]) => r.test(w))?.[1];

// What is easy and what is hard about leading a country, from the world as it is.
function judge(world) {
    const own = world.nations.map(() => ({ cells: 0, green: 0, sites: {} })), kinds = Object.keys(GROUND), { region, ground } = world.nav;
    for (let i = 0; i < region.length; i++) if (region[i]) { const o = own[world.cities[region[i] - 1].nation]; o.cells++; o.green += GREEN[kinds[ground[i]]] || 0; }
    for (const s of world.sites) if (s.city >= 0) { const o = own[world.cities[s.city].nation].sites; o[s.res] = (o[s.res] || 0) + s.rich; }
    const all = world.nations.filter(n => n.cities.length), rank = f => new Map([...all].sort((a, b) => f(b) - f(a)).map((n, i) => [n.i, i])), rich = rank(n => n.gdp), armed = rank(n => n.arms || 0), many = rank(n => n.pop), wide = rank(n => own[n.i].cells);
    const best = (m, n, words, or) => m.get(n.i) < 3 ? `${['The', 'The second', 'The third'][m.get(n.i)]} ${words} in the world` : or;
    return n => {
        const o = own[n.i], good = [], bad = [], has = RAW.filter(r => o.sites[r]), lacks = ['oil', 'gas', 'coal', 'iron'].filter(r => !o.sites[r]), feeds = o.green / Math.max(1, n.pop ** .75), guards = (n.blocs || []).filter(b => BLOCS[b]?.pacts.includes('ally')), names = list => list.map(r => lower(goods(r)));
        if (rich.get(n.i) < 12) good.push(['economy', `${best(rich, n, 'largest economy', 'A large economy')}: money comes in fast.`]); else if (rich.get(n.i) > 45) bad.push(['money', 'A small economy: every purchase counts.']);
        if (armed.get(n.i) < 10) good.push(['forces', `${best(armed, n, 'strongest forces', 'Strong forces')}, from the first day.`]); else if (armed.get(n.i) > 40) bad.push(['forces', 'Few forces: look for an ally early.']);
        if (n.nukes) good.push(['nuke', 'Nuclear weapons, which keep most attackers away.']);
        if (has.length) good.push([has[0], `${upper(listed(names(has)))} in its own ground.`]);
        if (lacks.length > 2) bad.push([lacks[0], `No ${listed(names(lacks)).replace(' and ', ' or ')} of its own: it has to buy them.`]);
        if (feeds > 9) good.push(['food', 'More good soil than it needs to feed itself.']); else if (feeds < 1.6) bad.push(['food', 'Little good soil for its people: food has to come from somewhere.']);
        if (guards.length) good.push(['ally', `Allies in ${listed(guards.map(b => LEAGUES[b] || b))}.`]); else if (n.major) bad.push(['ally', 'No standing alliance.']);
        if (many.get(n.i) > 60 && n.pop < 12) bad.push(['people', 'Few people: every force lost is hard to replace.']);
        if (wide.get(n.i) < 6) bad.push(['range', 'A very long border to hold.']); if (!n.cities.some(c => world.cities[c].coast)) bad.push(['sea', 'No coast, so no ships of its own.']);
        // The great powers bring words of their own.
        const sum = rich.get(n.i) + armed.get(n.i), told = (list, sign) => list?.map(w => [signOf(w) || sign, `${w}.`]);
        return { good: told(n.good, 'plus') || good.slice(0, 4), bad: told(n.bad, 'minus') || bad.slice(0, 3), sum: sum < 12 ? 'A strong start' : sum < 40 ? 'A fair start' : 'A hard start' };
    };
}

export function createSetup(g, { back }) {
    const { ui, act } = g, el = make('section', 'page setup'); let world = null, about = null, picked = -2, words = '', every = false, level = 'fair', start = 'today';
    el.setAttribute('aria-labelledby', 'setupname');
    const find = make('input'), rows = make('ul', 'rows'), none = make('p', 'soft none', 'No country of that name.'), more = button('text', '', 'Show every country'), list = make('div', 'glass choose');
    find.type = 'search'; find.placeholder = 'Find a country'; find.setAttribute('aria-label', 'Find a country'); find.autocomplete = 'off'; find.oninput = () => { words = find.value.trim().toLowerCase(); fill(); }; more.onclick = () => { every = !every; text(more, every ? 'Show the great powers' : 'Show every country'); fill(); };
    const away = button('back', 'Back to the title', icon('back')); away.onclick = back;
    list.append(make('header', '', away, heading(2, 'setupname', 'Choose your country')), make('div', 'seek', icon('search'), find), rows, none, more);
    const card = make('div', 'glass picked'); card.setAttribute('aria-live', 'polite'); el.append(list, card);
    const line = new Map(), fill = () => {
        if (!world) return; const all = world.nations.filter(n => n.cities.length && (words ? like(n.name, words) || n.code?.toLowerCase() === words : every || n.major || n.i === ui.pick)).sort(every || words ? (a, b) => (words ? like(b.name, words) - like(a.name, words) : 0) || a.name.localeCompare(b.name) : (a, b) => (b.major || 0) - (a.major || 0) || b.gdp - a.gdp);
        for (const n of all) if (!line.has(n.i)) { const b = button('row', '', flag(n), make('span', 'two', make('b', '', n.name), make('span', 'soft', `${cash(n.gdp)} economy`))); b.onclick = () => { ui.pick = n.i; }; line.set(n.i, make('li', '', b)); }
        rows.replaceChildren(...all.map(n => line.get(n.i))); show(none, !all.length); show(more, !words);
    };
    // One of a few, with what the chosen one means underneath.
    const choice = (name, options, now, set) => { const box = make('fieldset', 'tabs'), says = make('p', 'soft small'); box.append(make('legend', '', name)); for (const [id, title, what] of options) { const b = button('', '', title); b.onclick = () => { set(id); for (const o of box.querySelectorAll('button')) attr(o, 'aria-pressed', String(o === b)); says.textContent = what; }; attr(b, 'aria-pressed', String(id === now)); if (id === now) says.textContent = what; box.append(b); } return make('div', 'choice', box, says); };
    const starts = choice('The world', STARTS, start, v => { start = v; }), levels = choice('Rivals', Object.entries(LEVELS).map(([id, l]) => [id, l.name, l.says]), level, v => { level = v; });
    const lead = button('main', '', 'Lead this country'), instead = make('p', 'soft small', 'This takes the place of the war you left.'); lead.onclick = () => { if (ui.pick >= 0) act.start({ me: ui.pick, level, start }); };
    const draw = () => {
        const n = ui.pick >= 0 ? world.nations[ui.pick] : null; mark(el, 'has', n);
        for (const [i, li] of line) attr(li.firstChild, 'aria-pressed', String(i === ui.pick));
        if (!n || !n.cities.length) { refill(card, 'none', () => [make('p', 'hint', ui.touch ? 'Tap a country on the globe, or pick one from the list.' : 'Click a country on the globe, or pick one from the list.')]); return; }
        if (!line.get(n.i)?.isConnected) fill(); const li = line.get(n.i); if (li) { attr(li.firstChild, 'aria-pressed', 'true'); li.scrollIntoView({ block: 'nearest' }); }
        const j = about(n), points = (items, sign, cls) => make('ul', cls, ...items.map(([i, w]) => make('li', '', icon(i), make('span', '', make('span', 'vh', sign), w)))); text(lead, `Lead ${n.name}`); show(instead, ui.saved);
        refill(card, `n${n.i}`, () => [make('div', 'inner', make('div', 'top', flag(n, 'huge'), make('div', '', heading(3, '', n.name), make('p', 'soft', `${j.sum}. Capital: ${world.cities[n.capital].name}.`))),
            make('ul', 'nums', make('li', '', make('b', '', crowd(n.pop * 1000)), make('span', 'soft', 'people')), make('li', '', make('b', '', cash(n.gdp)), make('span', 'soft', 'economy')), make('li', '', make('b', '', num(n.cities.length)), make('span', 'soft', n.cities.length === 1 ? 'city' : 'cities'))),
            make('div', 'judged', j.good.length ? points(j.good, 'For it: ', 'for') : null, j.bad.length ? points(j.bad, 'Against it: ', 'against') : null), starts, levels), make('div', 'foot', lead, instead)]);
    };
    return {
        el, world(w) { world = w; about = judge(w); fill(); },
        open() { words = find.value = ''; picked = -2; fill(); if (!g.small.matches && !ui.touch) find.focus({ preventScroll: true }); },
        update() { if (!world || ui.pick === picked) return; picked = ui.pick; draw(); if (ui.pick >= 0) { const c = world.cities[world.nations[ui.pick].capital]; act.look([c.x, c.y, c.z], g.small.matches ? 260 : 170); } },
        // On a narrow screen the card lies over the list; back takes it away first.
        back() { if (g.small.matches && ui.pick >= 0) { ui.pick = -1; return true; } return false; }
    };
}
