// The pages around the game: loading, title, choosing a war, pause, how to play, and how it went.
import { AGES, BEACON_HOLD, DIFFICULTY, DOCTRINES, LANDS, RES, SIDES, SIZES, TICK } from './data.js';
import { $, button, make, show, style, text, time } from './dom.js';
import { icon } from './icons.js';
import { makeMap } from './map.js';
import { drawLand } from './minimap.js';

const PAGES = ['loading', 'title', 'setup', 'pause', 'over', 'lost'];
const FIRST = { title: 'go', setup: 'begin', pause: 'carry', over: 'again' };         // what a press of Enter does when a page opens
const anySeed = () => 1 + Math.floor(Math.random() * 99999);

const key = (...names) => names.map(n => make('kbd', '', n));
const rows = list => make('dl', '', ...list.flatMap(([keys, what]) => [make('dt', '', ...key(...keys)), make('dd', '', what)]));
const HOW = [
    ['The idea', () => [
        make('ol', '',
            make('li', '', 'Workers gather food, wood, metal and insight, and put up buildings.'),
            make('li', '', 'Every finished building pushes your border out. You can only build on your own land.'),
            make('li', '', 'Raise two kinds of building, pay the price, and your Hearth takes everyone into the next age. Troops grow with it by themselves.'),
            make('li', '', `Win by bringing down every rival Hearth, or by lighting the Beacon and keeping it lit for ${BEACON_HOLD / 60} minutes.`)),
        make('p', 'beats', icon('foot-1', 40), make('span', '', 'beat'), icon('fast-1', 40), make('span', '', 'beat'), icon('bow-1', 40), make('span', '', 'beat'), icon('foot-1', 40)),
        make('p', 'muted', 'Foot soldiers stop riders, riders catch archers, archers thin out foot soldiers. Rams and cannon are for buildings.')
    ]],
    ['From above', () => [rows([
        [['Click'], 'Choose. Drag for a box, double-click for all of a kind.'], [['Right click'], 'Go, gather, build, mend or attack, whatever fits.'], [['Shift'], 'Add to who is chosen, or to what they do next.'],
        [['A'], 'Attack-move'], [['P'], 'Patrol'], [['H'], 'Hold'], [['S'], 'Stop'], [['B'], 'Build. The letters on the buttons do the rest.'], [['Ctrl', '1–9'], 'Make a group. The number alone calls it back.'],
        [['.'], 'Next idle worker'], [[','], 'Whole army'], [['Space'], 'Where the last alert was'], [['Arrows'], 'Move the view. The screen edges and the map work too.'], [['Wheel'], 'Closer or further'], [['[', ']'], 'Turn the view'], [['Esc'], 'Never mind, or pause']
    ])]],
    ['Through their eyes', () => [make('p', '', 'Choose anyone and press F. Hits you aim yourself land harder.'), rows([
        [['W', 'A', 'S', 'D'], 'Walk'], [['Mouse'], 'Look'], [['Click'], 'Strike'], [['Right button'], 'Take aim'], [['Q'], 'Rally, if you are the commander'], [['E'], 'Step into the one you look at'], [['R'], 'Those nearby follow you'], [['T'], 'Send them where you look'], [['F'], 'Rise back']
    ])]],
    ['By touch', () => [rows([
        [['Tap'], 'Choose someone, then tap where they should go or what they should do.'], [['Drag'], 'Move the view'], [['Two fingers'], 'Closer, further, and turn'], [['Hold and drag'], 'Draw a box round several'], [['Hold a button'], 'Read what it does'], [['Through their eyes'], 'Left thumb walks, right thumb looks.']
    ])]]
];

export function createScreens({ ui, act }) {
    const stage = $('stage'), how = $('how');
    let shown = '', state = null, keyed = false;
    addEventListener('keydown', () => { keyed = true; }, true); addEventListener('pointerdown', () => { keyed = false; }, true);

    /* ---------- sound: one setting for every game on the site ---------- */

    let loud = store.get('play-sound') === 'on';
    const sound = on => { loud = on; store.set('play-sound', on ? 'on' : 'off'); $('sound').textContent = on ? 'Sound on' : 'Sound off'; act.sound(on); };
    $('sound').textContent = loud ? 'Sound on' : 'Sound off'; $('sound').onclick = () => sound(!loud); $('sound').hidden = false;

    /* ---------- title ---------- */

    $('go').onclick = () => { ui.mode = 'setup'; };
    $('resume').onclick = () => act.resume();
    const title = () => {
        const s = ui.saved;
        show($('resume'), s);
        if (s) $('resume').textContent = s.t ? `Continue, ${time(s.t)}` : 'Continue';
        // With a war waiting, going on with it is the first thing to offer.
        $('go').className = s ? 'quiet' : 'btn'; $('go').textContent = s ? 'New game' : 'Play';
        if (s) $('go').before($('resume')); else $('go').after($('resume'));
    };

    /* ---------- choosing a war ---------- */

    const pick = { doctrine: 'masons', land: 'vale', rivals: '1', level: 'normal', seed: ui.seed || anySeed() };
    try { const old = JSON.parse(store.get('foothold-setup')); for (const k of ['doctrine', 'land', 'rivals', 'level']) if ({ doctrine: DOCTRINES, land: LANDS, rivals: [, 1, 1, 1], level: DIFFICULTY }[k][old[k]]) pick[k] = old[k]; } catch { /* nothing kept from last time */ }
    const form = $('options'), preview = $('land'), [picture, caption] = preview.children;
    const choice = (name, value, ...inside) => { const input = make('input'); input.type = 'radio'; input.name = name; input.value = value; input.checked = pick[name] === value; return make('label', '', input, ...inside); };
    const set = (name, legend, cls, ...inside) => make('fieldset', cls, make('legend', '', legend), ...inside);
    const seedIn = make('input'), levelSays = make('p', 'muted');
    const fill = () => {
        seedIn.type = 'text'; seedIn.inputMode = 'numeric'; seedIn.maxLength = 6; seedIn.id = 'seed'; seedIn.value = pick.seed; seedIn.autocomplete = 'off'; seedIn.setAttribute('form', 'options'); seedIn.setAttribute('aria-describedby', 'seedsays');
        const dice = button('quiet', 'Another land', icon('shuffle', 18)); dice.onclick = () => { seedIn.value = pick.seed = anySeed(); survey(); };
        const says = make('p', 'muted', 'The same number gives the same land.'); says.id = 'seedsays'; const label = make('label', '', 'Land number'); label.htmlFor = 'seed';
        form.append(
            set('doctrine', 'What are they good at?', 'cards', ...Object.entries(DOCTRINES).map(([id, d]) => choice('doctrine', id, icon(id, 44), make('b', '', d.name), make('span', 'muted', d.says)))),
            set('land', 'Where?', 'cards three', ...Object.entries(LANDS).map(([id, l]) => choice('land', id, make('b', '', l.name), make('span', 'muted', l.says)))),
            make('div', 'pair', set('rivals', 'Rivals', 'row', ...[1, 2, 3].map(n => choice('rivals', `${n}`, make('b', '', `${n}`)))), set('level', 'How hard?', 'row', ...Object.entries(DIFFICULTY).map(([id, d]) => choice('level', id, make('b', '', d.name))))),
            levelSays);
        preview.append(make('div', 'seed', label, seedIn, dice), says);
        $('setup').oninput = () => { const f = new FormData(form); for (const k of ['doctrine', 'land', 'rivals', 'level']) pick[k] = f.get(k); pick.seed = Math.abs(parseInt(seedIn.value, 10)) || 1; levelSays.textContent = DIFFICULTY[pick.level].says; survey(); };
        form.onsubmit = e => {
            e.preventDefault();
            store.set('foothold-setup', JSON.stringify(pick));
            const arts = Object.keys(DOCTRINES), players = [{ name: SIDES[0].name, doctrine: pick.doctrine, brain: null }, ...Array.from({ length: +pick.rivals }, (_, i) => ({ name: SIDES[i + 1].name, doctrine: arts[(pick.seed * 7 + i * 3) % arts.length], brain: pick.level }))];
            act.start({ seed: pick.seed, land: pick.land, players });
        };
        levelSays.textContent = DIFFICULTY[pick.level].says;
    };
    // The very land you are about to get, drawn from its number. Only the last of several quick changes is worth drawing.
    let surveyAt = 0, surveyed = '';
    const survey = () => {
        clearTimeout(surveyAt);
        surveyAt = setTimeout(() => {
            const n = +pick.rivals + 1, size = SIZES[n], as = `${pick.seed} ${pick.land} ${n} ${preview.clientWidth}`;
            if (as === surveyed || !preview.clientWidth) return;
            surveyed = as;
            const { map, nodes } = makeMap({ rng: pick.seed | 0 }, size, pick.land, n);
            drawLand(picture, map, size, nodes, map.starts[0]);
            caption.textContent = `You begin at the green square. ${size} tiles across.`;
        }, 60);
    };
    $('setback').onclick = () => { ui.mode = 'title'; };

    /* ---------- pause ---------- */

    $('carry').onclick = () => act.pause(false);
    // What can't be taken back asks once more, on the button itself.
    const twice = (b, words, sure, go) => { let timer = 0; const calm = () => { clearTimeout(timer); timer = 0; b.textContent = words; }; b.onclick = () => { if (timer) { calm(); go(); } else { b.textContent = sure; timer = setTimeout(calm, 4000); } }; return calm; };
    const calm = [twice($('yield'), 'Give up', 'Press again to give up', act.quit), twice($('anew'), 'Start over', 'Press again to start over', act.restart)];
    let unsaved = false;
    $('away').onclick = e => { if (act.leave(unsaved)) return; unsaved = true; e.target.textContent = 'No room to save. Leave anyway'; };
    const detail = [['auto', 'Auto'], ['0', 'Low'], ['1', 'Medium'], ['2', 'High']].map(([q, name]) => { const input = make('input'); input.type = 'radio'; input.name = 'detail'; input.checked = q === ui.quality; input.onchange = () => act.quality(q); return make('label', '', input, make('b', '', name)); });
    $('detail').append(...detail);
    const pause = () => {
        for (const c of calm) c();
        unsaved = false; $('away').textContent = 'Save and leave';
        $('standing').replaceChildren(...state.players.map(p => { const dot = make('i'); dot.style.background = SIDES[p.i].css; return make('li', '', dot, make('b', '', p.name), make('span', 'muted', p.alive ? AGES[p.age].name : 'Out')); }), make('li', '', make('i', 'none'), make('b', '', 'Time'), make('span', 'muted', time(state.t))));
    };

    /* ---------- how to play ---------- */

    const openHow = () => {
        if (!how.firstChild) {
            const heading = make('h2', '', 'How to play'), shut = button('shut', 'Close', icon('cancel', 20)); heading.id = 'howto'; shut.onclick = () => how.close();
            how.append(make('header', '', heading, shut), make('div', 'columns', ...(ui.touch ? [HOW[0], HOW[3], HOW[2], HOW[1]] : HOW).map(([name, inside]) => make('section', '', make('h3', '', name), ...inside()))));
        }
        how.showModal(); how.scrollTop = 0;
    };
    for (const b of document.querySelectorAll('[data-how]')) b.onclick = openHow;
    how.addEventListener('click', e => { if (e.target === how) how.close(); });
    // Keys pressed while reading are not orders.
    how.addEventListener('keydown', e => e.stopPropagation());

    /* ---------- how it went ---------- */

    const WAYS = [['score', 'Standing', v => Math.round(v).toLocaleString('en')], ['army', 'Army', v => `${v}`], ['land', 'Land', v => `${Math.round(v * 100)}%`], ['pop', 'People', v => `${v}`]], UNIT = 2;
    const box = $('chart'), plot = make('canvas'), marks = make('div', 'marks'), pointer = make('div', 'glass reading'), tabs = make('div', 'tabs');
    let way = WAYS[0], frame = null, clean = null;          // clean: the picture without the line you read it by
    plot.setAttribute('role', 'img'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'What to show');
    for (const w of WAYS) { const b = button('', '', w[1]); b.onclick = () => { way = w; chart(); }; tabs.append(b); }
    const field = make('div', 'plot', plot, marks, pointer); box.append(tabs, field); pointer.hidden = true;
    const nice = v => { const p = 10 ** Math.floor(Math.log10(v)); return [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10].map(m => m * p).find(m => m >= v); };
    const at = (p, t) => { const h = p.history; let i = 0; while (i < h.length - 1 && h[i + 1].t <= t) i++; return h[i]; };
    const chart = () => {
        [...tabs.children].forEach((b, i) => b.setAttribute('aria-pressed', WAYS[i] === way));
        const [what, name, say] = way, w = Math.floor(field.clientWidth / UNIT), h = Math.floor(field.clientHeight / UNIT), end = Math.max(...state.players.flatMap(p => p.history.map(d => d.t)));
        const long = state.players[ui.me].history.length > 2;
        box.classList.toggle('short', !long);
        if (!long || !w) return;
        const left = 2, right = w - 34, base = h - 10, top = 5, most = what === 'land' ? Math.min(1, nice(Math.max(.05, ...state.players.flatMap(p => p.history.map(d => d.land))))) : nice(Math.max(4, ...state.players.flatMap(p => p.history.map(d => d[what]))));
        const X = t => left + (right - left) * t / end, Y = v => base - (base - top) * v / most, x = plot.getContext('2d', { willReadFrequently: true });
        frame = { X, Y, left, right, base, top, end };
        plot.width = w; plot.height = h; plot.style.width = `${w * UNIT}px`; plot.style.height = `${h * UNIT}px`; marks.replaceChildren();
        plot.setAttribute('aria-label', `${name} over ${time(end)}. ${state.players.map(p => `${p.name} ended at ${say(p.history.at(-1)[what])}`).join(', ')}.`);
        const word = (cls, words, px, py) => { const e = make('span', cls, words); e.style.left = `${px * UNIT}px`; e.style.top = `${py * UNIT}px`; marks.append(e); return e; };
        // Two quiet lines to measure by, and the minutes.
        for (const share of [.5, 1]) { const y = Math.round(Y(most * share)); x.fillStyle = 'rgb(152 162 173 / .3)'; for (let i = left; i < right; i += 4) x.fillRect(i, y, 1, 1); word('scale', say(what === 'score' || what === 'land' ? most * share : Math.round(most * share)), left, y); }
        x.fillStyle = 'rgb(152 162 173 / .55)'; x.fillRect(left, base, right - left, 1);
        const minutes = end / TICK / 60, gap = [1, 2, 5, 10, 15, 30].find(m => minutes / m <= (w > 220 ? 7 : 4)) || 60;
        for (let m = gap; m <= minutes; m += gap) { const px = Math.round(X(m * 60 * TICK)); x.fillRect(px, base + 1, 1, 2); word('minute', `${m} min`, px, base + 3); }
        const ends = [];
        for (const p of [...state.players].reverse()) {
            const line = p.history.filter(d => p.alive || d.t <= p.fallen + 200), color = SIDES[p.i].css;
            let before = null;
            for (const d of line) {
                const cx = Math.round(X(d.t)), cy = Math.round(Y(d[what]));
                if (before) {
                    const steps = Math.max(Math.abs(cx - before[0]), Math.abs(cy - before[1]), 1);
                    for (let i = 0; i <= steps; i++) {
                        const px = Math.round(before[0] + (cx - before[0]) * i / steps), py = Math.round(before[1] + (cy - before[1]) * i / steps);
                        // Your own line stands on a light haze of dots.
                        if (p.i === ui.me) { x.fillStyle = color; for (let y = py + 2; y < base; y++) if ((px + y) % 2 === 0) { x.globalAlpha = .17 * (base - y) / (base - top) + .03; x.fillRect(px, y, 1, 1); } x.globalAlpha = 1; }
                        x.fillStyle = color; x.fillRect(px, py, 1, 1);
                    }
                }
                before = [cx, cy];
            }
            x.fillStyle = '#07090C'; x.fillRect(before[0] - 3, before[1] - 3, 7, 7); x.fillStyle = color; x.fillRect(before[0] - 2, before[1] - 2, 5, 5);
            ends.push({ p, x: before[0], y: before[1] });
        }
        // Names at the ends of the lines, moved apart where they would touch.
        ends.sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) ends[i].say = Math.max(ends[i].y, (ends[i - 1].say ?? ends[i - 1].y) + 8);
        for (const e of ends) word('ending', e.p.name, e.x + 5, Math.min(e.say ?? e.y, base - 2));
        clean = x.getImageData(0, 0, w, h);
    };
    field.addEventListener('pointermove', e => {
        if (!frame || box.classList.contains('short')) return;
        const r = plot.getBoundingClientRect(), t = Math.min(1, Math.max(0, ((e.clientX - r.left) / UNIT - frame.left) / (frame.right - frame.left))) * frame.end, x = plot.getContext('2d', { willReadFrequently: true }), px = Math.round(frame.X(t)), [what, , say] = way;
        x.putImageData(clean, 0, 0); x.fillStyle = 'rgb(242 245 247 / .5)'; for (let y = frame.top; y < frame.base; y += 2) x.fillRect(px, y, 1, 1);
        const all = state.players.map(p => ({ p, v: at(p, t)[what] })).sort((a, b) => b.v - a.v);
        for (const { p, v } of all) { x.fillStyle = SIDES[p.i].css; x.fillRect(px - 1, Math.round(frame.Y(v)) - 1, 3, 3); }
        pointer.replaceChildren(make('p', 'muted', time(t)), ...all.map(({ p, v }) => { const dot = make('i'); dot.style.background = SIDES[p.i].css; return make('p', '', dot, make('b', '', say(v)), ` ${p.name}`); }));
        pointer.hidden = false; const half = px * UNIT > field.clientWidth / 2; pointer.style.left = half ? 'auto' : `${px * UNIT + 12}px`; pointer.style.right = half ? `${field.clientWidth - px * UNIT + 12}px` : 'auto';
    });
    field.addEventListener('pointerleave', () => { pointer.hidden = true; if (clean) plot.getContext('2d').putImageData(clean, 0, 0); });

    const over = () => {
        const { winner, why } = state.over, won = winner === ui.me, them = state.players[winner];
        $('outcome').textContent = won ? 'You won' : 'You lost'; $('over').dataset.won = won;
        $('cause').textContent = won ? why === 'beacon' ? 'The Beacon stayed lit. Everyone has seen it now.' : 'No rival is left. The land is yours.'
            : why === 'beacon' ? `${them.name} kept the Beacon lit for ${BEACON_HOLD / 60} minutes.` : why === 'quit' ? `You left the field to ${them.name}.` : why === 'forsaken' ? 'Nobody was left, and there was no food to raise anybody new.' : 'Your last Hearth has fallen.';
        const sum = o => RES.reduce((s, r) => s + o[r], 0), cols = [['Age', p => AGES[p.age].name.split(' ')[0]], ['Gathered', p => Math.round(sum(p.stats.gathered)).toLocaleString('en')], ['Trained', p => p.stats.trained], ['Beaten', p => p.stats.killed], ['Lost', p => p.stats.lost], ['Built', p => p.stats.built], ['Razed', p => p.stats.razed], ['Land', p => `${Math.round(p.stats.land * 100)}%`]];
        const head = make('tr', '', make('th', '', time(state.t)), ...cols.map(([name]) => make('th', '', name)));
        $('sums').replaceChildren(make('thead', '', head), make('tbody', '', ...state.players.map(p => { const dot = make('i'); dot.style.background = SIDES[p.i].css; const who = make('th', '', dot, p.name); who.scope = 'row'; return make('tr', '', who, ...cols.map(([, get]) => make('td', '', `${get(p)}`))); })));
        way = WAYS[0]; chart();
    };
    $('again').onclick = () => { pick.seed = anySeed(); seedIn.value = pick.seed; ui.mode = 'setup'; };
    $('leave').onclick = () => { ui.mode = 'title'; };
    addEventListener('resize', () => { if (shown === 'over') chart(); if (shown === 'setup') survey(); });

    /* ---------- turning the pages ---------- */

    const turn = mode => {
        const from = shown; shown = mode;
        stage.dataset.mode = mode; $('deck').hidden = mode !== 'play' && mode !== 'pause'; $('deck').inert = mode !== 'play';
        for (const id of PAGES) $(id).hidden = id !== mode;
        if (how.open) how.close();
        if (mode === 'title') title();
        else if (mode === 'setup') { if (!form.firstChild) fill(); show($('instead'), ui.saved); survey(); }
        else if (mode === 'pause') pause();
        else if (mode === 'over') over();
        // Whoever steers by keyboard lands on the next thing to press; everyone else is spared the ring round it.
        const next = from && keyed && FIRST[mode] ? $(mode === 'title' && ui.saved ? 'resume' : FIRST[mode]) : stage;
        next.focus({ preventScroll: true });
    };
    return {
        sound, loud: () => loud,
        update(s) { state = s; if (ui.mode && ui.mode !== shown && shown !== 'lost') turn(ui.mode); },
        loading(share, words) { if (words) text($('step'), words); const n = Math.round(share * 100); style($('bar').firstElementChild, 'width', `${n}%`); $('bar').setAttribute('aria-valuenow', n); },
        fail() { turn('lost'); }
    };
}
