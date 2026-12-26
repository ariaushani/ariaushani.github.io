// Everything written on the glass while you play: what your country has, what needs you, who is chosen, news, offers, and the panels at the side.
//
// const hud = createHud({ root, ui, act, world });      world may come later: hud.world(world)
//   hud.update(state, view)      every frame, in every mode (both may be null). It shows the page for `ui.mode` by itself.
//   hud.begin(state)             once when a war opens     hud.see(state)   after every step: turns what happened into alerts
//   hud.say(text)                a short line above the orders     hud.alert(text, place, kind)   kind: 'bad', 'good' or 'info'
//   hud.screen(name)             opens or closes a panel: build, talk, study, trade, world, help     hud.talk(nation)     hud.city(index)
//   hud.back()                   closes the innermost open thing; true if there was one     hud.loading(share, text)     hud.fail(text)
// Keys: the letters are listened for here (see KEYS and screen-chosen.js). All others belong to input.js.
import { GOODS, MADE, RAW } from './data.js';
import { amount, attr, button, cash, count, date, days, flag, goods, lower, make, mark, num, refill, setFlag, share, show, signed, style, text } from './dom.js';
import { icon, paint } from './icons.js';
import { createNote } from './screen-note.js';
import { createScreens } from './screens.js';
import { createChosen, nameOf } from './screen-chosen.js';
import { createBuild, helps } from './screen-build.js';
import { createTalk, offerCard } from './screen-talk.js';
import { createStudy } from './screen-study.js';
import { createEconomy } from './screen-economy.js';
import { createRanking } from './screen-world.js';
import { createMinimap } from './minimap.js';
import { createGuide } from './guide.js';
import { story } from './screen-story.js';
import { find, rates } from './sim.js';

const PANELS = [
    { name: 'build', title: 'Build', icon: 'build', key: 'B', says: 'Power stations, factories, bases and defences.', create: createBuild },
    { name: 'talk', title: 'Diplomacy', icon: 'talk', key: 'D', says: 'What others think of you, and what you can agree with them.', create: createTalk },
    { name: 'study', title: 'Research', icon: 'study', key: 'R', says: 'New technology for your industry and your forces.', create: createStudy },
    { name: 'trade', title: 'Economy', icon: 'market', key: 'E', says: 'Taxes, what comes and goes, and the world market.', create: createEconomy },
    { name: 'world', title: 'World', icon: 'world', key: 'W', says: 'Who is strongest, who is at war, and the news.', create: createRanking }
];
const KEYS = Object.fromEntries(PANELS.map(p => [p.key.toLowerCase(), p.name]));
const TOP = ['money', 'people', 'food', 'power', ...MADE], UNDER = RAW.filter(r => r !== 'food'), SPEEDS = [0, 1, 2, 4];
const FAST = 140, SLOW = 900, SAID = 3600, SOON = 45;        // milliseconds between looks at the numbers; how long a word stays; days ahead that a shortage is worth saying

export function createHud({ root, ui, act, world = null }) {
    let state = null, view = null, fastAt = 0, slowAt = 0, chosenAs = '', opened = null, flows = null, later = new Set();
    root.textContent = ''; root.dataset.quality = ui.quality; root.dataset.screen = '';
    const small = matchMedia('(max-width: 700px), (max-height: 480px)'), deck = make('div'); deck.id = 'deck'; deck.hidden = true;
    const live = make('p', 'vh'); live.setAttribute('aria-live', 'polite');
    root.append(deck, live);

    const g = {
        ui, act, root, small,
        get world() { return world; }, get state() { return state; }, get view() { return view; }, get me() { return ui.me; }, get mine() { return state?.nations[ui.me] || null; }, get flows() { return flows; },
        nation: i => world.nations[i], city: i => world.cities[i],
        say: t => hud.say(t), alert: (...a) => hud.alert(...a), open: (name, arg) => open(name, arg), close: () => close(), talk: i => open('talk', i),
        look: (o, dist = 45) => act.look(Array.isArray(o) ? o : [o.x, o.y, o.z], dist),
        // Who somebody is, as a flag and a name; a press opens what there is between you.
        who(i, cls = '') { const n = world.nations[i], b = button(`who ${cls}`, '', flag(n), make('span', '', i === ui.me ? 'You' : n.name)); b.onclick = () => i === ui.me ? act.home() : open('talk', i); return b; }
    };
    const note = g.note = createNote({ root, ui, mine: () => g.mine }), screens = createScreens(g);

    /* ---------- the top line ---------- */

    const top = make('div'); top.id = 'top';
    const myFlag = flag(null), myName = make('b'), myDate = make('span', 'soft'), me = button('', '', myFlag, make('span', 'two', myName, ' ', myDate), make('span', 'vh', ' Go to your capital')); me.id = 'me'; me.onclick = () => act.home();
    note.explain(me, () => ({ title: g.nation(ui.me).name, key: 'Home', says: 'Press to go to your capital.' }));
    const pace = make('div', 'pace'); pace.setAttribute('role', 'group'); pace.setAttribute('aria-label', 'Speed');
    const speeds = SPEEDS.map(n => { const b = button('', n ? `Speed ${n}` : 'Stop the clock', n ? `${n}×` : icon('pause')); b.onclick = () => act.speed(n); note.explain(b, () => n ? { title: `Speed ${n}×`, says: `${count(n, 'day')} each second.`, key: ', and .' } : { title: 'Stop the clock', key: '0', says: 'You can still look around and give orders.' }); pace.append(b); return b; });
    const nation = make('div', 'glass', me, pace); nation.id = 'nation';

    const store = make('div', 'glass'); store.id = 'goods'; store.setAttribute('role', 'group'); store.setAttribute('aria-label', 'What your country has'); store.tabIndex = -1;
    const cell = r => {
        const n = make('b', 'n', '0'), rate = make('span', 'rate'), b = button('cell', '', icon(r), make('span', 'two', n, ' ', rate)); note.asks(b, () => goodNote(r)); b.dataset.res = r;
        return { r, b, n, rate };
    };
    const cells = [...TOP, ...UNDER].map(cell), fold = button('', '', icon('raw'), make('span', 'two', make('b', 'n', 'Raw'), ' ', make('span', 'rate', 'materials')), icon('more', 'turn')); fold.id = 'raws'; fold.setAttribute('aria-expanded', 'false'); fold.setAttribute('aria-controls', 'under');
    const under = make('div', 'glass', ...cells.slice(TOP.length).map(c => c.b)); under.id = 'under'; under.setAttribute('role', 'group'); under.setAttribute('aria-label', 'Raw materials');
    store.append(...cells.slice(0, TOP.length).map(c => c.b), fold);
    let raws = false; const unfold = on => { raws = on; attr(fold, 'aria-expanded', String(on)); mark(under, 'open', on); };
    fold.onclick = () => unfold(!raws); note.explain(fold, () => ({ title: 'Raw materials', says: 'Crude oil, gas, coal, ores and rare earths: what your factories and power stations need.' }));

    const loud = icon('loud'), sound = button('', 'Sound', loud), menu = button('', 'Menu', icon('menu')), system = make('div', 'glass', sound, menu); system.id = 'system';
    sound.onclick = () => act.sound(!ui.sound); note.explain(sound, () => ({ title: ui.sound ? 'Sound on' : 'Sound off', says: `Press to turn it ${ui.sound ? 'off' : 'on'}.` }));
    menu.onclick = () => act.pause(true); note.explain(menu, () => ({ title: 'Menu', key: 'Esc', says: 'Save, settings, how to play.' }));
    top.append(nation, store, system);

    // Where a number comes from, line by line, and what it means for you.
    const goodNote = r => {
        const f = flows?.[r], n = g.mine; if (!f || !n) return null;
        if (r === 'power') { const got = total(f.in), used = total(f.out), spare = got - used; return { title: 'Power', value: `${num(got)} made, ${num(used)} used`, says: 'Power can’t be stored: it has to be made as it is used.', res: 'power', ins: f.in, outs: f.out, why: spare < 0 ? `Too little. Everything that needs power runs at ${share(got / Math.max(used, .01))}. Build a power station.` : '', good: spare >= 0 ? `${num(spare)} to spare.` : '' }; }
        const have = n.stock[r] || 0, left = f.net < -1e-3 ? have / -f.net : Infinity;
        return {
            title: goods(r), value: r === 'money' ? cash(have) : `${amount(r, have)} in store`, says: GOODS[r].says, res: r, ins: f.in, outs: f.out,
            list: [Math.abs(f.net) < 5e-3 ? 'Stays as it is.' : f.net > 0 ? `Grows by ${amount(r, f.net)} a day.` : ''],
            why: f.net < -5e-3 ? have <= .01 ? r === 'money' ? 'You are in debt: your forces are paid late and your cities grow restless.' : 'None left. Whatever needs it runs badly.' : left < 400 ? `At this rate it is used up in ${days(left)}.` : '' : '', good: ''
        };
    };
    const total = list => list.reduce((s, l) => s + Math.abs(l.n), 0);
    const line = () => {
        const n = g.mine, w = g.nation(ui.me); setFlag(myFlag, w); text(myName, w.name); text(myDate, date(state.t));
        speeds.forEach((b, i) => attr(b, 'aria-pressed', String(ui.speed === SPEEDS[i]))); mark(pace, 'stopped', ui.speed === 0);
        for (const c of cells) {
            const f = flows?.[c.r], have = n.stock[c.r] || 0; if (!f) continue; let short = false, value, rate, words;
            if (c.r === 'power') { const got = total(f.in), used = total(f.out); short = used > got * 1.005; value = num(got - used); rate = `of ${num(got)}`; if (got >= used) value = `+${value}`; words = `${value} ${rate} made`; }
            else { const left = f.net < 0 ? have / -f.net : Infinity; short = left < SOON || (have <= .01 && f.net <= 0 && f.out.length > 0); value = amount(c.r, have); rate = signed(c.r, f.net); words = `${value} ${rate} a day`; }
            text(c.n, value); text(c.rate, rate); mark(c.b, 'short', short); attr(c.b, 'aria-label', `${goods(c.r)} ${words}${short ? ', running short' : ''}`);
        }
        mark(fold, 'short', !raws && cells.slice(TOP.length).some(c => c.b.classList.contains('short')));
        paint(loud, ui.sound ? 'loud' : 'quiet'); attr(sound, 'aria-pressed', String(!!ui.sound));
    };

    /* ---------- the rail, and the panels it opens ---------- */

    const rail = make('nav', 'glass'); rail.id = 'rail'; rail.setAttribute('aria-label', 'Your country');
    const panel = make('section', 'glass'); panel.id = 'panel'; panel.hidden = true; panel.tabIndex = -1; panel.setAttribute('aria-labelledby', 'panelname');
    const pTitle = make('h2'), pIcon = icon('build'), pExtra = make('div', 'extra'), shut = button('shut', 'Close', icon('close')); pTitle.id = 'panelname'; shut.onclick = () => close();
    const pBody = make('div', 'pbody'); panel.append(make('header', '', pIcon, pTitle, pExtra, shut), pBody);
    // Keys that scroll a panel don't also move the globe.
    panel.addEventListener('keydown', e => { if (/^Arrow|^Page|^Home$|^End$/.test(e.key)) e.stopPropagation(); });
    const doors = PANELS.map(p => {
        const badge = make('i', 'badge'), b = button('', p.title, icon(p.icon), make('span', '', p.title), ' ', badge); badge.hidden = true; b.onclick = () => toggle(p.name);
        note.explain(b, () => ({ title: p.title, key: p.key, says: p.says })); rail.append(b); return { ...p, b, badge, made: null };
    });
    const mapDoor = button('mapdoor', 'Map', icon('map'), make('span', '', 'Map')); const openMap = on => { mark(mapbox, 'open', on); attr(mapDoor, 'aria-pressed', String(on)); }; mapDoor.onclick = () => { const on = !mapbox.classList.contains('open'); close(); openMap(on); }; rail.append(mapDoor);

    const open = (name, arg) => { if (name === 'help') { screens.help(); return; } if (name === 'menu') { act.pause(true); return; } if (ui.placing || ui.order) act.arm(null); ui.screen = name; turn(arg); };
    const close = () => { ui.screen = null; turn(); };
    const toggle = name => { ui.screen === name ? close() : open(name); };
    const turn = arg => {
        const name = ui.screen, d = doors.find(x => x.name === name) || null; note.quiet();
        if (opened && opened !== d) opened.made.close?.();
        const had = panel.contains(document.activeElement), before = opened; opened = d; root.dataset.screen = d ? name : '';
        for (const x of doors) { attr(x.b, 'aria-expanded', String(x === d)); mark(x.b, 'on', x === d); }
        show(panel, d); if (!d) { if (had) before?.b.focus({ preventScroll: true }); return; }
        if (!d.made) d.made = d.create(g);
        openMap(false);
        text(pTitle, d.title); paint(pIcon, d.icon); panel.dataset.name = name; pExtra.replaceChildren(...(d.made.extra ? [d.made.extra] : [])); pBody.replaceChildren(d.made.el); if (before !== d) pBody.scrollTop = 0;
        d.made.open?.(arg); if (state) d.made.update?.(state, true);
        if (before !== d) panel.focus({ preventScroll: true });
    };

    /* ---------- what needs you ---------- */

    const left = make('div'); left.id = 'left'; const goal = make('section', 'glass'); goal.id = 'goal'; goal.hidden = true; goal.setAttribute('aria-label', 'What to do next'); const needs = make('ul'); needs.id = 'needs'; needs.setAttribute('aria-label', 'Needs you'); left.append(goal, needs);
    let asks = [], waved = new Set();          // what you have clicked away stays away until it is over, or gets worse
    const wants = () => {
        const n = g.mine, list = [], ask = (id, sign, words, why, go, tone = '') => list.push({ id, sign, words, why, go, tone });
        for (const c of state.cities) if (c.owner === ui.me && c.by !== null && c.by !== undefined && c.by >= 0 && c.by !== ui.me) ask(`city${c.i}`, 'attack', `${g.city(c.i).name} is under attack`, `${g.nation(c.by).name} is taking the city.`, () => g.look(c, 28), 'ill');
        if (flows) {
            const p = flows.power, got = total(p.in), used = total(p.out); if (used > got * 1.005) ask('power', 'power', `Power covers ${share(got / used)}`, 'Everything that needs power runs slower. Build a power station.', () => open('build', helps('power')), 'ill');
            for (const r of Object.keys(GOODS)) {
                const f = flows[r], have = n.stock[r] || 0; if (!f || r === 'people' || f.net >= -1e-3 && have > .01 || !f.out.length) continue;
                const last = f.net < 0 ? have / -f.net : 0; if (last > SOON || f.net >= 0) continue; const none = last < 1;
                ask(r, r, r === 'money' ? none ? 'You are in debt' : `Money for ${days(last)}` : none ? `No ${lower(goods(r))} left` : `${goods(r)} for ${days(last)}`, r === 'money' ? 'You spend more than comes in. Raise taxes, sell goods, or stop some of your plants.' : 'You use more than comes in. Build more, or buy it on the world market.', () => r === 'money' ? open('trade') : helps(r) && canMake(r) ? open('build', helps(r)) : open('trade', r), none ? 'ill' : 'warn');
            }
        }
        const labs = state.buildings.some(b => b.p === ui.me && b.type === 'lab' && b.done >= 1); if (labs && !n.study) ask('study', 'study', 'Research is idle', 'Your research centre waits for you to choose.', () => open('study'));
        const angry = state.cities.filter(c => c.owner === ui.me && c.calm < 28).sort((a, b) => a.calm - b.calm)[0]; if (angry) ask(`calm${angry.i}`, 'mood', `${g.city(angry.i).name} is restless`, 'Cities rise up when they are hungry, dark or taxed too hard.', () => { act.select([], false); act.city(angry.i); g.look(angry, 40); }, 'warn');
        const cut = state.units.filter(u => u.p === ui.me && u.supply < .25 && !u.up); if (cut.length) ask('supply', 'supply', `${count(cut.length, 'force is', 'forces are')} out of supply`, 'They move slowly and hit less. Bring them near a city, a base or a depot.', () => { act.select(cut.map(u => u.id)); g.look(cut[0], 30); }, 'warn');
        const idle = state.buildings.filter(b => b.p === ui.me && b.done >= 1 && ['base', 'works', 'airbase', 'port'].includes(b.type) && !b.queue.length && !b.off); if (idle.length && n.stock.money > 6) ask('idle', 'works', count(idle.length, 'idle base'), 'They could train new forces. Press to choose the next one.', () => { const b = idle[idleAt++ % idle.length]; act.city(-1); act.select([b.id]); g.look(b, 30); });
        const order = { ill: 0, warn: 1, '': 2 }; for (const w of waved) if (!list.some(a => a.id + a.tone === w)) waved.delete(w);
        asks = list.filter(a => !waved.has(a.id + a.tone)).sort((a, b) => order[a.tone] - order[b.tone]).slice(0, small.matches ? 2 : 3);
        refill(needs, asks.map(a => a.id + a.words + a.tone), () => asks.map((a, i) => {
            const b = button('', '', icon(a.sign), make('span', '', a.words)), off = button('shut', `Hide: ${a.words}`, icon('close')); b.onclick = () => asks[i]?.go(); off.onclick = () => { waved.add(a.id + a.tone); note.quiet(); wants(); };
            note.explain(b, () => ({ title: a.words, says: a.why })); return make('li', `glass ${a.tone}`, b, off);
        }));
    };
    let idleAt = 0;
    const canMake = r => !RAW.includes(r) || r === 'food' || state.sites.some(s => (s.res || world.sites[s.i]?.res) === r && state.cities[s.city ?? world.sites[s.i]?.city]?.owner === ui.me && !s.building);

    /* ---------- what happened, on the side, newest first ---------- */

    const alerts = make('ul'); alerts.id = 'alerts'; alerts.setAttribute('aria-label', 'What just happened'); const told = [];
    const forget = a => { a.li.remove(); const i = told.indexOf(a); if (i >= 0) told.splice(i, 1); };
    const tell = (words, at, kind = 'info', from = null, go = null) => {
        const now = performance.now(), same = told.find(a => a.words === words); if (at && kind === 'bad') ui.alertAt = at;
        if (same) { same.at = now; same.place = at; return; }
        const b = button('glass', '', from !== null && from >= 0 ? flag(g.nation(from)) : icon(kind === 'bad' ? 'alert' : kind === 'good' ? 'done' : 'news'), make('span', '', words)), a = { words, place: at, at: now, kind, li: make('li', kind, b) };
        b.onclick = () => { if (go) go(); else if (a.place) act.look(a.place, 40); else open('world'); forget(a); };
        alerts.prepend(a.li); told.unshift(a); live.textContent = words;
        while (told.length > (small.matches ? 2 : 5)) forget(told.findLast(o => o.kind !== 'bad' && o !== a) || told.at(-1));
    };
    const fade = now => { for (const a of [...told]) if (now - a.at > (a.kind === 'bad' ? 26000 : 15000) && !a.li.matches(':hover, :focus-within')) forget(a); };

    /* ---------- what others offer you ---------- */

    const offer = make('section', 'glass'); offer.id = 'offer'; offer.hidden = true; offer.setAttribute('aria-label', 'An offer'); offer.setAttribute('aria-live', 'polite');
    const offers = () => {
        const all = state.offers.filter(o => o.to === ui.me), here = all.filter(o => !later.has(o.id)), o = here[0];
        const talk = doors.find(d => d.name === 'talk'); show(talk.badge, all.length); text(talk.badge, all.length); attr(talk.b, 'aria-label', all.length ? `Diplomacy ${count(all.length, 'offer')} waiting` : 'Diplomacy');
        const seenIt = o && !(ui.screen === 'talk'); show(offer, seenIt); if (!seenIt) return;
        refill(offer, `${o.id} ${here.length}`, () => [offerCard(g, o, { more: here.length - 1, later: () => { later.add(o.id); offers(); } })]);
        const till = offer.querySelector('.till'); if (till) text(till, `Stands for ${days((o.until - state.t) / 10)}`);
    };

    /* ---------- who is chosen, and the word above them ---------- */

    const said = make('p'); said.id = 'said'; const chosen = createChosen(g), bottom = make('div', '', said, chosen.el); bottom.id = 'bottom';
    let saying = '', sayAt = -1e9;
    const ORDERS = { move: 'where to go', charge: 'where to advance. They fight whatever they meet', patrol: 'where to patrol to', attack: 'what to attack', strike: 'what to strike', base: 'the air base or carrier they should fly from', rally: 'where new forces should gather', launch: 'the target' };
    const word = now => {
        const press = ui.touch ? 'Tap' : 'Click', out = ui.touch ? '' : ' Esc stops.', p = ui.placing;
        const hint = p ? p.why && p.place && !p.ok ? p.why : `${press} your land to build ${/^[aeiou]/i.test(nameOf({ type: p.type })) ? 'an' : 'a'} ${lower(nameOf({ type: p.type }))}.${p.good && p.place ? ` Here it gives ${share(p.good)}.` : ''}${out}` : ui.order ? `${press} ${ORDERS[ui.order] || 'where'}.${out}` : ui.speed === 0 ? 'The clock stands still. You can still give orders.' : '';
        const fresh = now - sayAt < SAID, words = fresh ? saying : hint; if (words) text(said, words); mark(said, 'on', words); mark(said, 'ill', fresh ? saying : p && p.place && !p.ok); show(cancel, p || ui.order);
    };
    const cancel = button('glass', '', icon('close'), 'Never mind'); cancel.id = 'nevermind'; cancel.hidden = true; cancel.onclick = () => act.arm(null); bottom.insertBefore(cancel, chosen.el);

    /* ---------- the flat map, and what lies under the pointer ---------- */

    const mapbox = make('section', 'glass'); mapbox.id = 'mapbox'; mapbox.setAttribute('aria-label', 'World map'); const map = createMinimap(g, mapbox);
    const tag = make('p', 'glass'); tag.id = 'tag'; tag.hidden = true; tag.setAttribute('aria-hidden', 'true'); const tagFlag = flag(null), tagName = make('b'), tagSays = make('span', 'soft'); tag.append(tagFlag, tagName, tagSays);
    let px = 0, py = 0, tagOn = 0, tagAt = 0; addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; }, { passive: true });
    const label = now => {
        const id = ui.touch || ui.placing ? 0 : ui.hover || 0; if (id !== tagOn) { tagOn = id; tagAt = now; }
        const o = id && now - tagAt > 160 ? find(state, id) : null; show(tag, o); if (!o) return;
        setFlag(tagFlag, g.nation(o.p)); text(tagName, nameOf(o)); text(tagSays, o.type && o.done < 1 ? `${share(o.done)} built` : `${share(o.hp / o.max)} strength`);
        const r = root.getBoundingClientRect(); style(tag, 'transform', `translate(${Math.round(Math.min(px - r.left + 16, r.width - tag.offsetWidth - 8))}px, ${Math.round(Math.min(py - r.top + 18, r.height - tag.offsetHeight - 8))}px)`);
    };

    const right = make('div', '', offer, alerts); right.id = 'right'; deck.append(top, under, rail, left, panel, right, bottom, mapbox, tag);
    const guide = createGuide(g, goal);

    addEventListener('keydown', e => {
        if (ui.mode !== 'play' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest?.('input, select, textarea, dialog')) return;
        const k = e.key.toLowerCase(); let used = true;
        if (KEYS[k]) toggle(KEYS[k]); else if (k === '0') act.speed(ui.speed ? 0 : 1); else if (k === ',') act.speed(SPEEDS[Math.max(0, SPEEDS.indexOf(ui.speed) - 1)]); else if (k === '.') act.speed(SPEEDS[Math.min(3, SPEEDS.indexOf(ui.speed) + 1)]); else if (k === '?') screens.help(); else used = chosen.key(k);
        if (used) e.preventDefault();
    });

    const hud = {
        world(w) { world = w; screens.world?.(w); map.world(w); },
        begin(s) { state = s; later = new Set(); flows = null; fastAt = slowAt = 0; for (const a of [...told]) forget(a); chosenAs = '-'; waved = new Set(); unfold(false); for (const d of doors) d.made?.begin?.(s); guide.begin(s); },
        update(s, v) {
            state = s; view = v; const now = performance.now(), on = !!s && !!world && (ui.mode === 'play' || ui.mode === 'pause'); screens.update(s);
            show(deck, on); if (!on) { if (opened) { ui.screen = null; turn(); } return; }
            deck.inert = ui.mode !== 'play'; if ((ui.screen || null) !== (opened?.name || null)) { if (ui.screen === 'help') { ui.screen = null; screens.help(); } else if (ui.screen === 'menu') { ui.screen = null; act.pause(true); } else turn(); }
            // The numbers a few times a second, the rest less often; what you choose shows at once.
            const as = `${[...ui.sel].join()} ${ui.city} ${ui.order} ${ui.launch}`, quick = as !== chosenAs, fast = now - fastAt > FAST, slow = now - slowAt > SLOW;
            if (slow) { slowAt = now; flows = rates(s, ui.me); wants(); fade(now); }
            if (quick || fast) { chosenAs = as; fastAt = now; if (!flows) flows = rates(s, ui.me); line(); chosen.update(s, quick); offers(); opened?.made.update?.(s, slow); if (note.open) note.tell(); guide.update(s); }
            word(now); label(now); map.update(s, v, now);
        },
        see(s) { state = s; for (const e of s.events) { const told = story(g, e); if (told) tell(told.text, told.place, told.kind, told.from ?? null, told.go); } for (const d of doors) if (d === opened) d.made.see?.(s); guide.see?.(s); },
        say(words) { if (!words) return; saying = words; sayAt = performance.now(); live.textContent = words; said.classList.remove('nudge'); void said.offsetWidth; said.classList.add('nudge'); },
        alert: tell, screen: toggle, talk: i => open('talk', i), city(i) { act.select([], false); act.city(i); },
        back() { if (note.open) { note.quiet(); return true; } if (screens.back()) return true; if (opened) { if (opened.made.back?.()) return true; close(); return true; } if (mapbox.classList.contains('open')) { openMap(false); return true; } if (raws) { unfold(false); return true; } return false; },
        loading: screens.loading, fail: screens.fail
    };
    if (world) hud.world(world);
    return hud;
}
