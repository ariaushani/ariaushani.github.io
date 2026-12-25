// Everything over the world while you play: stores, orders, who is chosen, calls for help, and the sights when you look through a unit's eyes.
//
// const hud = createHud({ ui, act });
//   hud.update(state)            every frame, in every mode (state may be null before a game). It shows the screen for `ui.mode` by itself.
//   hud.see(state)               after every step: turns what happened into alerts.
//   hud.alert(text, x, z, kind)  kind: 'attack', 'good' or 'info'. A click looks there; the last place is kept in `ui.alertAt` for the Space key.
//   hud.say(text)                a short line above the orders, such as why something can't be done.
//   hud.goal(null | { title, says, list: [{ text, done }], close })   what to do next, for the guide.
//   hud.loading(share, text)     hud.fail() when there is no WebGL 2.
//   hud.back()                   closes the innermost open thing; true if there was one. act.cancel() should ask it first.
// Keys: this file listens for the letters on the order card (Q W E R T, Z X C V B, D G N) in sky view. All others belong to input.js.
import { AGES, BEACON_HOLD, BUILDINGS, GATHER, LINES, MAX_POP, NODES, RALLY, RES, RES_NAMES, SELL, SIDES, SWAP, TECHS, TICK, UNITS, at, buildingName, unitName } from './data.js';
import { clamp } from './util.js';
import { ageReady, buildable, buildingStats, find, offers, priceOf, seen, unitStats } from './sim.js';
import { $, attr, button, count, fresh, lower, make, mark, show, style, text, time } from './dom.js';
import { icon, paint } from './icons.js';
import { createScreens } from './screens.js';

const one = name => `${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`;
const round = n => n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;

// The order card: twelve places, and the key for each. A, S, P, H and F are orders and never on the card's grid.
const KEYS = ['Q', 'W', 'E', 'R', 'Z', 'X', 'C', 'V', 'T', 'D', 'G', 'N'];
const TOWN = ['house', 'farm', 'depot', 'barracks', 'library', 'market', 'tower', 'hearth', 'yard', 'foundry', 'airfield', 'beacon'];
// Studies that follow each other share one place: { depot: [['axes', 'sawmills'], …] }
const CHAINS = {};
for (const id in TECHS) if (!TECHS[id].needs) { const chain = [id]; for (let next; (next = Object.keys(TECHS).find(k => TECHS[k].needs === chain.at(-1)));) chain.push(next); (CHAINS[TECHS[id].at] ||= []).push(chain); }

const WORK = { tree: 'Cutting wood', berry: 'Picking berries', ore: 'Mining ore', crystal: 'Cutting crystal', farm: 'Working the farm', library: 'Studying' };

export function createHud({ ui, act }) {
    const stage = $('stage'), deck = $('deck'), card = $('card'), chosen = $('chosen'), more = $('more'), said = $('said');
    const screens = createScreens({ ui, act });
    const small = matchMedia('(max-width: 860px), (max-height: 460px)');          // phones, where words and numbers have to be shorter
    let state = null, me = 0, em = 14, stale = true, slowAt = 0, picked = [], pickedAs = '';
    ui.pings ||= [];

    /* ---------- a closer look: what a button does, on hover, focus or a long press ---------- */

    const about = new WeakMap();
    let asked = null, askAt = 0, moreAs = '', pressed = null, swallow = false;
    const explain = (e, what) => { about.set(e, what); return e; };
    const owner = e => { for (; e && e !== deck; e = e.parentElement) if (about.has(e)) return e; return null; };
    const quiet = () => { asked = null; moreAs = ''; show(more, false); clearTimeout(askAt); };
    const ask = (e, wait) => { clearTimeout(askAt); if (!e) { quiet(); return; } if (e === asked) return; const go = () => { asked = e; tell(); }; if (wait && !asked) askAt = setTimeout(go, wait); else go(); };
    // Buttons change under a resting pointer, and browsers call that a visit too. Only a pointer that has moved is asking.
    let restX = -1, restY = -1;
    deck.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || (e.clientX === restX && e.clientY === restY)) return; restX = e.clientX; restY = e.clientY; ask(owner(e.target), 160); });
    deck.addEventListener('pointermove', e => { restX = e.clientX; restY = e.clientY; }, { passive: true });
    deck.addEventListener('pointerleave', quiet);
    deck.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) ask(owner(e.target)); });
    deck.addEventListener('focusout', quiet);
    deck.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; swallow = false; quiet(); const on = owner(e.target); if (on) pressed = setTimeout(() => { swallow = true; ask(on); }, 380); });
    for (const end of ['pointerup', 'pointercancel']) deck.addEventListener(end, () => clearTimeout(pressed));
    deck.addEventListener('contextmenu', e => e.preventDefault());
    deck.addEventListener('click', e => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); } }, true);

    // The note is made again only when what it says changes, such as when a price can suddenly be paid.
    const tell = () => {
        if (!asked || !state) return;
        const note = asked.isConnected && !asked.hidden ? about.get(asked)() : null;
        if (!note) { quiet(); return; }
        const as = JSON.stringify(note);
        if (as !== moreAs) {
            moreAs = as;
            const { title, key, says, cost, secs, stats = [], list = [], why, good } = note, head = make('p', 'name', title);
            if (key && !ui.touch) head.append(make('kbd', '', key));
            const parts = [head];
            if (says) parts.push(make('p', '', says));
            if (cost || secs) {
                const row = make('p', 'price'), have = state.players[me].res;
                for (const r of RES) if (cost?.[r]) { const short = Math.ceil(cost[r] - have[r] - 1e-6); row.append(make('span', short > 0 ? 'short' : '', icon(r, Math.round(em * 1.3)), short > 0 ? `${cost[r]} (${short} short)` : `${cost[r]}`)); }
                if (secs) row.append(make('span', 'muted', icon('clock', Math.round(em)), `${Math.round(secs)} s`));
                parts.push(row);
            }
            if (stats.length) { const row = make('p', 'stats'); for (const [sign, v, name] of stats) row.append(make('span', '', icon(sign, Math.round(em)), `${v}`, make('i', '', ` ${name}`))); parts.push(row); }
            for (const l of list) parts.push(make('p', 'muted', l));
            if (why) parts.push(make('p', 'why', why));
            if (good) parts.push(make('p', 'good', good));
            more.replaceChildren(...parts);
        }
        show(more, true);
        // Beside what it is about: above the things at the bottom, below the things at the top, and never off the edge.
        let box = asked.closest('.glass') || asked; if (!box.offsetHeight) box = asked.closest('.grid, .head');          // on a phone the card comes apart, and has no box of its own
        const a = box.getBoundingClientRect(), b = asked.getBoundingClientRect(), s = stage.getBoundingClientRect(), w = more.offsetWidth, h = more.offsetHeight, up = a.top + a.height / 2 > s.height / 2;
        const x = card.contains(box) ? a.right - w : clamp(b.left, 8, s.width - w - 8);
        style(more, 'left', `${Math.round(Math.max(8, x))}px`); style(more, 'top', `${Math.round(up ? Math.max(8, a.top - h - 8) : Math.min(s.height - h - 8, a.bottom + 8))}px`);
    };

    const unitNote = (line, age, p = me) => { const u = unitStats(state, p, line); return [['health', u.hp, 'health'], ['hit', round(u.hit), u.cool < .95 ? 'attack, fast' : 'attack'], ['armor', u.armor, 'armour'], ...(u.range ? [['range', round(u.range), 'range']] : []), ['pace', round(u.speed), 'speed']]; };

    /* ---------- the top line ---------- */

    const stores = Object.fromEntries(RES.map(r => {
        const pic = icon(r, 20), n = make('b', '', '0'), hands = make('span', 'hands'), flash = make('i', 'flash'), b = button('store', '', pic, n, hands, flash);
        b.onclick = () => { const ids = state.units.filter(u => u.p === me && u.line === 'worker' && jobOf(u) === r).map(u => u.id); if (ids.length) act.select(ids); else hud.say(`Nobody is gathering ${lower(RES_NAMES[r])}.`); };
        explain(b, () => ({ title: RES_NAMES[r], says: { food: 'From berries and farms. Feeds new people and new ages.', wood: 'From trees. Most buildings are made of it.', metal: 'From ore. Arms, machines and strong walls.', insight: 'From crystal and libraries. Pays for studies and later ages.' }[r], list: [`${count(stores[r].at, 'worker')} on it. ${stores[r].at ? 'Press to choose them.' : 'Send some.'}`] }));
        $('stores').append(b);
        return [r, { b, pic, n, hands, flash, at: 0, was: null, sum: 0, since: 0 }];
    }));
    // What a worker is after, also while it carries a load home.
    const jobOf = u => u.task?.kind === 'gather' ? GATHER[u.task.what]?.res : u.carry && u.task?.kind === 'drop' ? u.carry.res : null;

    const pop = $('pop'), ageing = $('ageing');
    const popPic = icon('people', 16); pop.prepend(popPic);
    pop.onclick = () => act.army();
    explain(pop, () => { const p = state.players[me]; return { title: 'People', says: `${p.pop} of the ${p.cap} you have room for.`, list: [p.cap >= MAX_POP ? `${MAX_POP} is the most a people can grow to.` : `Each House makes room for ${BUILDINGS.house.pop} more.`], why: p.pop >= p.cap && p.cap < MAX_POP ? 'No room. Build a House.' : '' }; });
    const hearth = () => state.buildings.find(b => b.p === me && b.type === 'hearth' && b.done >= 1 && b.queue.some(q => q.kind === 'age')) || state.buildings.find(b => b.p === me && b.type === 'hearth' && b.done >= 1);
    ageing.onclick = () => { const h = hearth(); if (h) act.select([h.id]); };
    const payable = price => Object.entries(price).every(([r, n]) => state.players[me].res[r] >= n);
    const ageNote = () => {
        const p = state.players[me], next = p.age + 1;
        if (!AGES[next]) return { title: AGES[p.age].name, says: 'The last age. Light the Beacon, or bring down every rival Hearth.' };
        const ready = ageReady(state, me), price = priceOf(state, me, 'age', next), opens = Object.keys(BUILDINGS).filter(t => BUILDINGS[t].age === next).map(t => buildingName(t, next)), grow = LINES.filter(l => l !== 'worker' && l !== 'commander' && UNITS[l].names[next]).map(l => unitName(l, next));
        const queued = state.buildings.some(b => b.p === me && b.queue.some(q => q.kind === 'age'));
        return { title: AGES[next].name, says: AGES[next].line, cost: price, secs: AGES[next].time, list: [...(opens.length ? [`Opens ${opens.join(', ')}.`] : []), `Your troops become ${grow.join(', ')}.`], why: ready.ok ? '' : ready.why, good: queued ? 'On the way.' : ready.ok && payable(price) ? 'Your Hearth can begin.' : '' };
    };
    explain(ageing, ageNote);
    const ages = [...$('ages').children];

    const speed = $('speed'), mute = $('mute'), menu = $('menu'), clock = $('clock');
    speed.onclick = () => act.speed(ui.speed % 3 + 1);
    explain(speed, () => ({ title: 'Speed', says: `Running at ${ui.speed}×. Press to change it.` }));
    menu.append(icon('menu', 18)); menu.onclick = () => act.pause(true);
    explain(menu, () => ({ title: 'Menu', key: 'Esc', says: 'Pause, how to play, or give up.' }));
    const mutePic = icon('quiet', 18); mute.append(mutePic); mute.onclick = () => screens.sound(!screens.loud());
    explain(mute, () => ({ title: screens.loud() ? 'Sound on' : 'Sound off', says: `Press to turn it ${screens.loud() ? 'off' : 'on'}.` }));

    const top = now => {
        const p = state.players[me], on = { food: 0, wood: 0, metal: 0, insight: 0 };
        let idle = 0, army = 0;
        for (const u of state.units) if (u.p === me) { if (u.line === 'worker') { const r = jobOf(u); if (r) on[r]++; else if (!u.task && !u.drive) idle++; } else army++; }
        for (const r of RES) {
            const s = stores[r], n = Math.floor(p.res[r] + 1e-6);
            s.at = on[r];
            text(s.n, small.matches && n >= 1e4 ? short(n) : n); text(s.hands, on[r] || ''); mark(s.b, 'none', !on[r]);
            attr(s.b, 'aria-label', `${RES_NAMES[r]} ${n}, ${count(on[r], 'worker')}`);
            // Gather small changes for a moment, so a busy town ticks instead of flickering.
            if (s.was === null) s.was = n;
            if (n !== s.was) { if (!s.sum) s.since = now; s.sum += n - s.was; s.was = n; }
            if (s.sum && (s.sum < 0 || now - s.since > 900)) { s.flash.textContent = s.sum > 0 ? `+${s.sum}` : `−${-s.sum}`; s.flash.className = 'flash'; void s.flash.offsetWidth; s.flash.className = `flash ${s.sum < 0 ? 'down' : s.sum >= 50 ? 'up big' : 'up'}`; s.sum = 0; }
        }
        text(pop.querySelector('b'), `${p.pop}/${p.cap}`); mark(pop, 'full', p.pop >= p.cap && p.cap < MAX_POP);
        const q = state.buildings.reduce((found, b) => found || (b.p === me && b.queue[0]?.kind === 'age' ? b.queue[0] : null), null), share = q ? clamp(q.t / q.need, 0, 1) : 0;
        const next = AGES[p.age + 1], ready = !q && next && ageReady(state, me).ok && payable(priceOf(state, me, 'age', p.age + 1));
        text(ageing.querySelector('b'), AGES[p.age].name); mark(ageing, 'ready', ready);
        text($('ageat'), q ? `${Math.floor(share * 100)}%` : ready ? 'Ready' : ''); style(ageing, '--done', Math.round(share * 100) + '%'); mark(ageing, 'going', q);
        attr(ageing, 'aria-label', `${AGES[p.age].name}${q ? `, ${AGES[p.age + 1].name} at ${Math.floor(share * 100)}%` : ready ? `, ready for the ${next.name}` : ''}`);
        ages.forEach((e, i) => mark(e, 'on', i <= p.age));
        text(clock, time(state.t)); text(speed, `${ui.speed || 1}×`); attr(speed, 'aria-label', `Speed, ${ui.speed || 1}×`); mark(speed, 'fast', ui.speed > 1);
        paint(mutePic, screens.loud() ? 'loud' : 'quiet', Math.round(em * 1.28));
        finder(idleB, idle, idle > 0); finder(armyB, army, false);
        beacons();
    };

    /* ---------- finding people ---------- */

    const idleB = $('idle'), armyB = $('army'), homeB = $('home');
    for (const [b, sign, go, name] of [[idleB, 'idle', 'idle', 'Next idle worker'], [armyB, 'army', 'army', 'Whole army'], [homeB, 'home', 'home', 'Home']]) { b.append(icon(sign, 18), make('b')); b.onclick = () => act[go](); b.setAttribute('aria-label', name); }
    explain(idleB, () => ({ title: 'Next idle worker', key: '.', says: 'Goes to someone with nothing to do.' }));
    explain(armyB, () => ({ title: 'Whole army', key: ',', says: 'Chooses every fighter you have.' }));
    explain(homeB, () => ({ title: 'Home', says: 'Looks at your Hearth.' }));
    const finder = (b, n, call) => { text(b.lastChild, n || ''); mark(b, 'call', call); mark(b, 'none', !n); attr(b, 'aria-label', `${b === idleB ? 'Next idle worker' : 'Whole army'}, ${n}`); };

    /* ---------- a lit Beacon counts down for everyone ---------- */

    const lit = new Map();
    const beacons = () => {
        for (const p of state.players) {
            const left = p.beacon && !state.over ? BEACON_HOLD * TICK - (state.t - p.beacon) : -1;
            let li = lit.get(p.i);
            if (left < 0) { if (li) { li.remove(); lit.delete(p.i); } continue; }
            if (!li) {
                const b = button('glass', '', make('b'), make('span'), make('i')); li = make('li', '', b); li.style.setProperty('--side', SIDES[p.i].css);
                b.onclick = () => { const at = state.buildings.find(o => o.p === p.i && o.type === 'beacon'); if (at) act.look(at.x + at.size / 2, at.z + at.size / 2); };
                lit.set(p.i, li); $('beacons').append(li);
            }
            const b = li.firstChild;
            text(b.children[0], p.i === me ? 'Your Beacon is lit' : `${p.name}’s Beacon is lit`); text(b.children[1], time(left)); style(b.children[2], 'width', `${Math.round((1 - left / (BEACON_HOLD * TICK)) * 1000) / 10}%`);
        }
    };

    /* ---------- alerts, on the side, newest first ---------- */

    const alerts = $('alerts'), told = [];
    const forget = a => { a.li.remove(); told.splice(told.indexOf(a), 1); };
    const alert = (words, x, z, kind = 'info') => {
        const now = performance.now(), same = told.find(a => a.words === words && now - a.at < 9000);
        if (x !== undefined) { ui.alertAt = { x, z }; ui.pings.push({ x, z, kind, at: now }); }
        $('say').textContent = words;
        if (same) { Object.assign(same, { x, z, at: now }); return; }
        const b = button('glass', '', icon(kind === 'attack' ? 'alert' : kind === 'good' ? 'done' : 'land', Math.round(em)), make('span', '', words)), a = { words, kind, x, z, at: now, li: make('li', kind, b) };
        b.onclick = () => { if (a.x !== undefined) act.look(a.x, a.z); forget(a); };
        alerts.prepend(a.li); told.unshift(a);
        // Where there is little room, news of an attack outlasts the rest.
        while (told.length > (small.matches ? 2 : 4)) forget(told.findLast(o => o.kind !== 'attack' && o !== a) || told.at(-1));
    };
    // What the last step brought, in words. Small things that happen all the time are left to the ear and the eye.
    const see = s => {
        const mine = s.players[ui.me];
        for (const e of s.events) {
            const who = s.players[e.p], ours = e.p === ui.me, whose = who && !ours ? `${who.name}’s` : 'Your';
            if (e.type === 'attacked' && ours) { const o = find(s, e.id); alert(o?.type ? `Your ${buildingName(o.type, o.age)} is under attack` : o?.line === 'worker' ? 'Your workers are under attack' : 'Your troops are under attack', e.x, e.z, 'attack'); }
            else if (e.type === 'built' && ours && !['house', 'farm', 'beacon'].includes(e.kind)) alert(`${buildingName(e.kind, mine.age)} finished`, e.x, e.z, 'good');
            else if (e.type === 'trained' && ours && e.line === 'commander') alert(`Your ${unitName('commander', mine.age)} is ready`, e.x, e.z, 'good');
            else if (e.type === 'studied' && ours) alert(`${TECHS[e.tech].name} learned`, e.x, e.z, 'good');
            else if (e.type === 'aged') alert(ours ? `The ${AGES[e.age].name} begins` : `${who.name} reached the ${AGES[e.age].name}`, ours ? e.x : undefined, e.z, ours ? 'good' : 'info');
            else if (e.type === 'razed' && ours) alert(`Your ${buildingName(e.kind, e.age)} is gone`, e.x, e.z, 'attack');
            else if (e.type === 'razed' && e.by && !ours && find(s, e.by)?.p === ui.me) alert(`${whose} ${buildingName(e.kind, e.age)} is down`, e.x, e.z, 'good');
            else if (e.type === 'death' && ours && e.line === 'commander') alert(`Your ${unitName('commander', e.age)} has fallen`, e.x, e.z, 'attack');
            else if (e.type === 'ruin' && ours) alert(`The ruin held ${Object.entries(e.gift).map(([r, n]) => `${n} ${lower(RES_NAMES[r])}`).join(' and ')}`, e.x, e.z, 'good');
            else if (e.type === 'beacon') alert(e.on ? ours ? 'Your Beacon is lit. Keep it standing' : `${who.name} lit a Beacon. Bring it down` : `${whose} Beacon went out`, e.x, e.z, ours === !!e.on ? 'good' : 'attack');
            else if (e.type === 'fallen' && !ours) alert(`${who.name} is out of the war`, undefined, undefined, 'good');
        }
    };

    let sayAt = -1e9, saying = '';
    const say = words => { if (!words) return; saying = words; sayAt = performance.now(); $('say').textContent = words; stale = true; said.classList.remove('nudge'); void said.offsetWidth; said.classList.add('nudge'); };
    // The line above the orders: what was just said, or else what the next press will do.
    const line = now => {
        const finger = ui.touch, end = finger ? '' : ' Esc stops.';
        const hint = ui.placing ? `${finger ? 'Tap your land to build' : 'Click your land to build'} ${one(buildingName(ui.placing.type, state.players[me].age))}.${finger ? '' : ' Shift builds more.'}${end}`
            : ui.order === 'charge' ? `${finger ? 'Tap' : 'Click'} where to advance. They fight whatever they meet.${end}` : ui.order === 'patrol' ? `${finger ? 'Tap' : 'Click'} where to patrol to.${end}` : ui.order === 'rally' ? `${finger ? 'Tap' : 'Click'} where new people should go.${end}` : '';
        const words = now - sayAt < 3200 ? saying : hint;
        if (words) text(said, words);
        mark(said, 'on', words && ui.view !== 'eyes'); mark(said, 'no', words && words === saying);
    };

    /* ---------- who is chosen ---------- */

    const health = share => { const e = make('span', 'cells', make('i')); fill(e, share); return e; };
    const fill = (e, share, color) => { style(e, '--share', clamp(Math.ceil(share * 100), 0, 100)); style(e, '--c', color || (share > .6 ? '#F2F5F7' : share > .3 ? '#FFC46B' : '#FF6838')); };
    const nameOf = o => o.line ? unitName(o.line, state.players[o.p].age) : o.type ? buildingName(o.type, o.age) : NODES[o.kind].name;
    const picOf = o => o.line ? `${o.line}-${state.players[o.p].age}` : o.type ? `${o.type}-${o.age}` : o.kind;
    const doing = o => {
        const p = state.players[me];
        if (o.left !== undefined) return o.kind === 'ruin' ? 'The first to touch it takes what is inside.' : `${Math.ceil(o.left)} ${lower(RES_NAMES[GATHER[o.kind].res])} left`;
        if (o.p !== me) return `${state.players[o.p].name}, ${AGES[state.players[o.p].age].name}`;
        if (o.type) {
            const b = BUILDINGS[o.type], q = o.queue[0];
            if (o.done < 1) return o.crew ? `Going up, ${count(o.crew, 'worker')}` : 'Waiting for a worker';
            if (q) {
                const what = q.kind === 'unit' ? `Training ${one(unitName(q.id, p.age))},` : q.kind === 'study' ? `Studying ${TECHS[q.id].name},` : `Moving to the ${AGES[p.age + 1]?.name},`;
                return `${small.matches ? 'Ready in' : what} ${Math.max(1, Math.ceil((q.need - q.t) / TICK))} s`;
            }
            if (b.slots) return `${o.crew} of ${b.slots} at work`;
            return o.target ? 'Shooting' : o.type === 'beacon' ? 'Lit' : b.hit ? 'Keeping watch' : b.trains || CHAINS[o.type] ? 'Ready' : b.pop ? `Room for ${b.pop}` : 'Open';
        }
        const t = o.task, thing = t?.id ? find(state, t.id) : null, load = o.carry && !small.matches ? `, ${Math.floor(o.carry.n)} of ${unitStats(state, me, 'worker').carry}` : '';
        if (o.drive) return 'In your hands';
        if (t?.kind === 'gather') return (WORK[t.what] || 'Gathering') + (t.what === 'library' ? '' : load);
        if (t?.kind === 'drop') return `Bringing ${lower(RES_NAMES[o.carry?.res || 'food'])} home`;
        if (t?.kind === 'build') return thing ? `${thing.done < 1 ? 'Building' : 'Mending'} ${one(nameOf(thing))}` : 'Building';
        if (o.target || t?.kind === 'attack') { const foe = thing || find(state, o.target); return foe ? `Fighting ${one(nameOf(foe))}` : 'Fighting'; }
        if (t) return { move: 'On the way', charge: 'Advancing', follow: 'Following', patrol: 'On patrol' }[t.kind] || 'On the way';
        return o.stance === 'hold' ? 'Holding this spot' : o.line === 'worker' ? 'Waiting for work' : 'Standing by';
    };

    // One thing: made once for each choice, then only its numbers change.
    let single = null;
    const lone = o => {
        const ours = o.p === me, alive = o.max !== undefined, pic = icon(picOf(o), 52, Math.max(0, o.p ?? 0)), name = make('b', 'name'), hp = make('span', 'hp'), bar = alive ? health(1) : null, now = make('p', 'doing'), stats = make('p', 'stats'), queue = make('div', 'queue');
        const face = button('face', '', pic); face.onclick = () => act.look(o.x + (o.size || 0) / 2, o.z + (o.size || 0) / 2); face.setAttribute('aria-label', 'Look there');
        chosen.replaceChildren(make('div', 'one', face, make('div', 'facts', make('p', 'who', name, hp), ...(bar ? [bar] : []), now, stats)), queue);
        chosen.className = 'glass alone'; style(name, 'color', o.p === undefined || ours ? '' : SIDES[o.p].css);
        single = { id: o.id, pic, name, hp, bar, now, stats, queue, nums: '', slots: [] };
    };
    const loneNow = o => {
        const s = single;
        text(s.name, nameOf(o)); paint(s.pic, picOf(o), Math.round(em * 3.7), Math.max(0, o.p ?? 0));
        // While it is going up, the bar shows how far along it is.
        if (o.type && o.done < 1) { text(s.hp, `${Math.floor(o.done * 100)}%`); fill(s.bar, o.done, 'var(--signal)'); }
        else if (s.bar) { text(s.hp, `${Math.max(1, Math.ceil(o.hp))} / ${Math.round(o.max)}`); fill(s.bar, o.hp / o.max); }
        text(s.now, doing(o));
        const st = o.line ? unitStats(state, o.p, o.line) : o.type ? buildingStats(state, o.p, o.type) : null, nums = !st ? [] : [...(st.hit ? [['hit', round(st.hit), 'attack']] : []), ['armor', st.armor, 'armour'], ...(st.range ? [['range', round(st.range), 'range']] : []), ...(o.line ? [['pace', round(st.speed), 'speed']] : [['land', st.land, 'land']])];
        const as = JSON.stringify(nums) + em;
        if (as !== s.nums) { s.nums = as; s.stats.replaceChildren(...nums.map(([sign, v, name]) => { const e = make('span', '', icon(sign, Math.round(em * .95)), `${v}`); e.title = name; e.append(make('span', 'vh', ` ${name}`)); return e; })); }
        // What it is making: the first shows how far along it is, and a press on any of them gives the price back.
        const list = o.type && o.p === me ? o.queue : [];
        show(s.queue, list.length);
        while (s.slots.length < list.length) { const k = s.slots.length, pic = icon('cancel', 28), b = button('slot', '', pic, make('i')); b.onclick = () => act.order({ do: 'cancel', id: o.id, slot: k }); explain(b, () => { const q = o.queue[k]; return q && { title: queued(q), says: 'Press to cancel it and get the price back.' }; }); s.slots.push({ b, pic }); s.queue.append(b); }
        s.slots.forEach(({ b, pic }, k) => {
            const q = list[k];
            show(b, q);
            if (!q) return;
            paint(pic, q.kind === 'unit' ? `${q.id}-${state.players[me].age}` : q.kind === 'age' ? `hearth-${Math.min(4, state.players[me].age + 1)}` : q.id, Math.round(em * (k ? 2.14 : 2.86))); attr(b, 'aria-label', `Cancel ${queued(q)}`); style(b, '--done', k ? '0%' : `${Math.round(clamp(q.t / q.need, 0, 1) * 100)}%`);
        });
    };
    const queued = q => q.kind === 'unit' ? unitName(q.id, state.players[me].age) : q.kind === 'study' ? TECHS[q.id].name : AGES[state.players[me].age + 1]?.name || 'Next age';

    // Many: one picture for each kind, and under it one small square for everybody, as bright as their health.
    let many = null;
    const kindOf = o => o.line || o.type;
    const crowd = kinds => {
        many = new Map();
        const row = make('div', 'kinds');
        for (const [kind, all] of kinds) {
            const pic = icon(picOf(all[0]), 40), n = make('b'), pips = make('canvas', 'pips'), b = button('kind', '', pic, n, pips);
            b.onclick = e => { const ids = picked.filter(o => (kindOf(o) === kind) !== e.shiftKey).map(o => o.id); if (ids.length) act.select(ids); };
            explain(b, () => ({ title: count(many.get(kind).all, nameOf(many.get(kind).first)), says: ui.touch ? 'Press to choose only these.' : 'Click to choose only these. Shift-click to leave them out.' }));
            many.set(kind, { pic, n, pips, b, seen: '', all: 0, first: all[0] }); row.append(b);
        }
        const total = make('p', 'doing'); many.total = total;
        chosen.replaceChildren(row, total); chosen.className = 'glass several';
    };
    const crowdNow = kinds => {
        let hp = 0, max = 0;
        for (const [kind, all] of kinds) {
            const m = many.get(kind), shares = all.map(o => { hp += o.hp; max += o.max; return Math.ceil(o.hp / o.max * 8); }).sort((a, b) => b - a), as = shares.join('') + em;
            m.all = all.length; m.first = all[0];
            text(m.n, all.length); paint(m.pic, picOf(all[0]), Math.round(em * 2.86)); attr(m.b, 'aria-label', `${all.length} ${nameOf(all[0])}`);
            if (m.seen === as) continue;
            m.seen = as;
            const wide = 12, unit = Math.max(1, Math.round(em / 14)), c = m.pips, x = c.getContext('2d'), shown = shares.slice(0, wide * 4), rows = Math.ceil(shown.length / wide);
            c.width = wide * 4 - 1; c.height = rows * 4 - 1; c.style.width = `${c.width * unit}px`; c.style.height = `${c.height * unit}px`;
            shown.forEach((v, i) => { x.fillStyle = v > 5 ? '#F2F5F7' : v > 2 ? '#FFC46B' : '#FF6838'; x.globalAlpha = .45 + .55 * v / 8; x.fillRect(i % wide * 4, Math.floor(i / wide) * 4, 3, 3); });
        }
        text(many.total, `${picked.length} chosen, ${Math.round(hp / max * 100)}% health`);
    };

    const who = () => {
        picked = [];
        for (const id of ui.sel) { const o = find(state, id); if (o && (o.p === undefined || o.p === me || seen(state, me, o))) picked.push(o); }
        const kinds = new Map();
        for (const o of picked) { const k = kindOf(o); if (!kinds.has(k)) kinds.set(k, []); kinds.get(k).push(o); }
        const sorted = [...kinds].sort((a, b) => (LINES.indexOf(a[0]) + 1 || 99) - (LINES.indexOf(b[0]) + 1 || 99));
        const as = picked.length === 1 ? `one ${picked[0].id}` : sorted.map(k => k[0]).join();
        if (as !== pickedAs) { if (warned) sayAt = -1e9; pickedAs = as; page = ''; warned = 0; single = many = null; if (picked.length === 1) lone(picked[0]); else if (picked.length) crowd(sorted); quiet(); }
        show(chosen, picked.length);
        if (picked.length === 1) loneNow(picked[0]); else if (picked.length) crowdNow(sorted);
        return sorted;
    };

    /* ---------- the order card ---------- */

    let page = '', give = 'food', warned = 0, live = [];
    const title = make('h2'), orders = make('div', 'orders'), grid = make('div', 'grid');
    card.append(make('div', 'head', title, orders), grid);
    const place = (parent, cls, size) => {
        const pic = icon('stop', size), key = make('kbd'), price = make('span', 'cost'), extra = make('span', 'extra'), b = button(cls, '', pic, key, price, extra), slot = { b, pic, key, price, extra, now: null };
        b.onclick = e => { if (slot.now) use(slot.now, e.shiftKey); };
        explain(b, () => slot.now?.note()); b.hidden = true; parent.append(b);
        return slot;
    };
    const spots = KEYS.map(() => place(grid, 'make', 36)), strip = Array.from({ length: 8 }, () => place(orders, 'order', 20));
    const use = (c, shift) => {
        quiet();
        if (c.done) { hud.say('You already know this.'); return; }
        c.go(shift); stale = true;
    };
    const setSlot = (slot, c, size) => {
        slot.now = c;
        show(slot.b, c);
        if (!c) return;
        const res = c.cost && !c.done ? RES.filter(r => c.cost[r]) : [], have = state.players[me].res;
        mark(slot.b, 'three', res.length > 2); mark(slot.b, 'broad', c.wide); paint(slot.pic, c.pic, Math.round(em * (res.length > 2 && !c.wide ? size * .84 : size))); text(slot.key, c.key || ''); show(slot.key, c.key);
        attr(slot.b, 'aria-label', `${c.name}${res.map(r => `, ${c.cost[r]} ${RES_NAMES[r].toLowerCase()}`).join('')}${c.key ? `, key ${c.key}` : ''}${c.done ? ', done' : c.why ? `. ${c.why}` : ''}`); attr(slot.b, 'aria-disabled', c.ok === false ? 'true' : 'false');
        mark(slot.b, 'off', c.ok === false); mark(slot.b, 'done', c.done); mark(slot.b, 'busy', c.busy); mark(slot.b, 'on', c.on); mark(slot.b, 'star', c.star);
        const as = c.done ? '' : c.foot || res.map(r => `${r}${c.cost[r]}${have[r] >= c.cost[r]}`).join();
        if (fresh(slot.price, 'price', as)) slot.price.replaceChildren(...(c.foot ? [c.foot] : res.map(r => make('i', have[r] >= c.cost[r] ? r : `${r} short`, short(c.cost[r])))));
        text(slot.extra, c.extra || '');
    };

    const short = n => n < 1000 ? `${n}` : `${Math.floor(n / 100) / 10}k`;          // the card has room for the gist; the note says it exactly
    const later = age => `Comes with the ${AGES[age].name}.`;
    const buildings = () => {
        const p = state.players[me], open = new Map(buildable(state, me).map(b => [b.type, b]));
        return TOWN.map((type, i) => {
            const b = BUILDINGS[type], o = open.get(type);
            if (b.age > p.age + 1) return null;
            const early = b.age > p.age, ok = !early && o?.ok, why = ok ? '' : early ? later(b.age) : o?.why || 'Not now.', name = buildingName(type, Math.max(p.age, b.age)), stats = buildingStats(state, me, type), pic = `${type}-${Math.max(p.age, b.age)}`;
            return { key: KEYS[i], name, pic, cost: o?.cost || priceOf(state, me, 'building', type), ok, why, on: ui.placing?.type === type, go: () => ok ? act.place(type) : hud.say(why),
                note: () => ({ title: name, key: KEYS[i], says: b.says, cost: o?.cost || priceOf(state, me, 'building', type), secs: stats.time, stats: [['health', stats.hp, 'health'], ...(stats.hit ? [['hit', round(stats.hit), 'attack'], ['range', round(stats.range), 'range']] : []), ['land', stats.land, 'land']], why }) };
        });
    };
    const makings = (type, all) => {
        const p = state.players[me], list = Array(12).fill(null), first = [...all].sort((a, b) => a.queue.length - b.queue.length)[0], open = new Map(offers(state, me, first).map(o => [`${o.kind} ${o.id}`, o]));
        let i = 0;
        const add = c => { if (i < 12) { c.key = KEYS[i]; list[i++] = c; } };
        const early = age => age > p.age ? later(age) : '';
        for (const line of BUILDINGS[type].trains || []) {
            const from = UNITS[line].names.findIndex(Boolean), age = Math.max(p.age, from), o = open.get(`unit ${line}`), why = o?.ok ? '' : o?.why || early(from) || 'Not now.', name = unitName(line, age), cost = o?.cost || at(UNITS[line].cost, age), waiting = all.reduce((n, b) => n + b.queue.filter(q => q.id === line).length, 0);
            add({ name, pic: `${line}-${age}`, cost, ok: !why, why, extra: waiting || '',
                // Several of the same building share the work; with Shift you ask for five.
                go: shift => { if (why) { hud.say(why); return; } for (let n = shift ? 5 : 1; n--;) act.order({ do: 'train', id: [...all].sort((a, b) => a.queue.length - b.queue.length)[0].id, line, n: 1 }); },
                note() { return { title: name, key: this.key, says: UNITS[line].says, cost, secs: UNITS[line].time, stats: unitNote(line, age), list: line === 'commander' || ui.touch ? [] : ['Shift trains five.'], why }; } });
        }
        if (type === 'hearth' && AGES[p.age + 1]) {
            const o = open.get(`age ${p.age + 1}`), busy = o?.busy;
            add({ name: AGES[p.age + 1].name, pic: 'age', cost: o?.cost || priceOf(state, me, 'age', p.age + 1), ok: o?.ok, why: o?.why, busy, star: o?.ok, wide: true, go: () => o?.ok ? act.order({ do: 'age', id: first.id }) : hud.say(o?.why || 'Not now.'), note() { return { ...ageNote(), key: this.key }; } });
        }
        for (const chain of CHAINS[type] || []) {
            const id = chain.find(k => !p.techs[k] && TECHS[k].age <= p.age + 1) || chain.findLast(k => p.techs[k]);
            if (!id) continue;
            const t = TECHS[id], done = !!p.techs[id], o = open.get(`study ${id}`), busy = !!o?.busy, why = done || o?.ok ? '' : busy ? 'Being studied now.' : o?.why || early(t.age) || 'Not now.', cost = o?.cost || priceOf(state, me, 'study', id);
            add({ name: t.name, pic: id, cost, ok: done || !why, why, done, busy, go: () => why ? hud.say(why) : act.order({ do: 'study', id: first.id, tech: id }), note() { return { title: t.name, key: this.key, says: t.says, cost: done ? null : cost, secs: done ? 0 : t.time, why, good: done ? 'Learned.' : '' }; } });
        }
        // A market: what you give on the first row, what you get for it on the second.
        if (type === 'market') RES.forEach((r, k) => {
            const o = open.get(`swap ${give}-${r}`), self = r === give, gain = o?.gain, why = self ? 'Choose something else to get.' : o?.why || '';
            list[k] = { key: KEYS[k], name: `Give ${lower(RES_NAMES[r])}`, pic: r, on: self, foot: self ? `−${SWAP.give}` : '', go: () => { give = r; }, note: () => ({ title: `Give ${lower(RES_NAMES[r])}`, key: KEYS[k], says: `Each swap takes ${SWAP.give}.` }) };
            list[k + 4] = { key: KEYS[k + 4], name: `Get ${lower(RES_NAMES[r])}`, pic: r, ok: !why, why, foot: self ? '' : `+${gain}`, go: () => why ? hud.say(why) : act.order({ do: 'swap', id: first.id, give, get: r }), note: () => ({ title: self ? `Get ${lower(RES_NAMES[r])}` : `${SWAP.give} ${lower(RES_NAMES[give])} for ${gain} ${lower(RES_NAMES[r])}`, key: KEYS[k + 4], says: 'Each swap makes the next one dearer. The price settles again with time.', why }) };
        });
        return list;
    };
    const commands = (units, all, type) => {
        const list = [], ids = units.map(u => u.id), toggle = what => () => { ui.placing = null; ui.order = ui.order === what ? null : what; }, sign = (pic, key, name, says, go, extra = {}) => list.push({ pic, key, name, go, note: () => ({ title: name, key, says, ...extra.why && { why: extra.why } }), ...extra });
        if (units.length) {
            const fighters = units.some(u => u.line !== 'worker'), hold = units.every(u => u.stance === 'hold'), lead = units.find(u => u.line === 'commander');
            if (units.some(u => u.line === 'worker') && !build()) sign('build', 'B', 'Build', 'Opens everything your workers can build.', () => { page = 'build'; });
            if (fighters) {
                sign('charge', 'A', 'Attack-move', 'They advance and fight whatever they meet.', toggle('charge'), { on: ui.order === 'charge' });
                sign('patrol', 'P', 'Patrol', 'They walk to and fro between here and there.', toggle('patrol'), { on: ui.order === 'patrol' });
                sign('hold', 'H', hold ? 'Let go' : 'Hold', hold ? 'They may chase again.' : 'They stay put, and fight only what comes to them.', () => act.order({ do: 'stance', ids, stance: hold ? 'free' : 'hold' }), { on: hold });
            }
            sign('stop', 'S', 'Stop', 'They drop what they are doing.', () => act.order({ do: 'stop', ids }));
            if (lead) { const wait = Math.ceil((state.players[me].rallyAt - state.t) / TICK), key = build() ? '' : 'Q'; sign('cheer', key, 'Rally', `Everyone within ${RALLY.reach} tiles moves and fights faster for ${RALLY.lasts} seconds.`, () => act.cheer(), { ok: wait <= 0, extra: wait > 0 ? `${wait}` : '', why: wait > 0 ? `Ready again in ${wait} s.` : '' }); }
            sign('eyes', 'F', 'Eyes view', units.length > 1 && !lead ? 'Step into one of them and see the war as they do.' : 'Step inside and see the war as they do.', () => act.eyes(true));
        } else if (type) {
            const b = BUILDINGS[type], first = all[0];
            if (page === 'build') sign('back', 'B', 'Back', 'Closes the building page.', () => { page = ''; });
            if (b.trains && first.done >= 1) sign('rally', '', 'Meeting point', 'New people go there. Point at trees or ore and new workers start on them.', toggle('rally'), { on: ui.order === 'rally' });
            sign('sell', '', warned ? 'Press again to take it down' : 'Take down', first.done < 1 ? 'Stops the work and gives most of the price back.' : `Gives back ${Math.round(SELL * 100)}% of what it cost, less if it is damaged.`, () => { if (performance.now() - warned < 3000) { warned = 0; sayAt = -1e9; for (const o of all) act.order({ do: 'sell', id: o.id }); } else { warned = performance.now(); hud.say(`Press again to take down ${all.length > 1 ? 'all of them' : `this ${buildingName(type, first.age)}`}.`); } }, { on: warned });
        }
        if (ui.placing || ui.order) sign('cancel', '', 'Never mind', 'Puts the order away.', () => { ui.placing = null; ui.order = null; });
        return list;
    };
    // Workers alone show what they can build at once; B brings it up when others are chosen too.
    const build = () => page === 'build' || picked.length > 0 && picked.every(o => o.line === 'worker' && o.p === me);
    const orderCard = kinds => {
        if (warned && performance.now() - warned > 3000) warned = 0;
        const ours = picked.filter(o => o.p === me), units = ours.filter(o => o.line), houses = ours.filter(o => o.type), type = !units.length && kinds.length === 1 && houses.length ? houses[0].type : null, done = houses.filter(b => b.done >= 1);
        const list = units.length && build() ? buildings() : type && done.length ? makings(type, done) : [], asks = commands(units, houses, type);
        live = [...list.filter(Boolean), ...asks];
        spots.forEach((s, i) => setSlot(s, list[i] || null, 2.57));
        strip.forEach((s, i) => setSlot(s, asks[i] || null, list.length ? 1.43 : 1.72));
        const filled = list.some(Boolean);
        show(grid, filled); mark(card, 'bare', !filled);
        show(title, filled); text(title, !filled ? '' : units.length ? 'Build' : type === 'market' ? `${SWAP.give} ${lower(RES_NAMES[give])} for` : BUILDINGS[type].trains ? 'Train' : 'Study');
        show(card, ours.length);
        mark(stage, 'making', filled); mark(stage, 'market', filled && type === 'market');
    };

    /* ---------- groups ---------- */

    const chips = Array.from({ length: 9 }, (_, i) => {
        const n = i + 1, pic = icon('army', 20), b = button('chip glass', '', make('kbd', '', `${n}`), pic, make('b')); b.hidden = true; b.onclick = e => act.group(n, e.ctrlKey || e.metaKey);
        explain(b, () => ({ title: `Group ${n}`, key: `${n}`, says: 'Press to choose it, twice to look at it.', list: ui.touch ? [] : [`Ctrl and ${n} makes it whoever is chosen now.`] }));
        $('groups').append(b);
        return { b, pic, n };
    });
    const groups = () => chips.forEach(({ b, pic, n }) => {
        const all = (ui.groups?.[n] || []).map(id => find(state, id)).filter(Boolean);
        show(b, all.length);
        if (!all.length) return;
        const tally = {}; for (const o of all) tally[picOf(o)] = (tally[picOf(o)] || 0) + 1;
        paint(pic, Object.keys(tally).sort((a, c) => tally[c] - tally[a])[0], Math.round(em * 1.43)); text(b.lastChild, all.length); attr(b, 'aria-label', `Group ${n}, ${all.length}`); mark(b, 'on', all.length === ui.sel.size && all.every(o => ui.sel.has(o.id)));
    });

    /* ---------- through a unit's eyes ---------- */

    const aim = $('aim'), ringed = aim.firstElementChild, self = $('self'), target = $('target'), keys = $('keys');
    const selfPic = icon('commander-0', 44), selfName = make('b', 'name'), selfHp = make('span', 'hp'), selfBar = health(1), selfDo = make('p', 'doing');
    self.append(selfPic, make('div', 'facts', make('p', 'who', selfName, selfHp), selfBar, selfDo));
    // On a touch screen a button stands for a key, so both do exactly the same.
    const tap = (id, sign, code, key) => { const b = $(id); b.append(icon(sign, 24)); b.onclick = () => { for (const type of ['keydown', 'keyup']) stage.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true })); }; };
    tap('rise', 'rise', 'KeyF', 'f'); tap('shout', 'cheer', 'KeyQ', 'q'); tap('send', 'charge', 'KeyT', 't'); tap('call', 'follow', 'KeyR', 'r');
    $('strike').append(icon('hit', 30));
    let ringAs = '';
    // The ring round the sights fills as the weapon gets ready: 32 small squares.
    const ring = share => {
        const full = Math.round(share * 32), as = `${full} ${em}`;
        if (as === ringAs) return;
        ringAs = as;
        const c = ringed, x = c.getContext('2d'), n = 49, r = 21; c.width = c.height = n; c.style.width = c.style.height = `${n * Math.max(1, Math.round(em / 14))}px`;
        for (let k = 0; k < 32; k++) { const a = (k + .5) / 32 * Math.PI * 2 - Math.PI / 2; x.fillStyle = k < full ? full === 32 ? 'rgb(242 245 247 / .85)' : '#FFC46B' : 'rgb(242 245 247 / .22)'; x.fillRect(Math.round(n / 2 + Math.cos(a) * r - 1.2), Math.round(n / 2 + Math.sin(a) * r - 1.2), 2, 2); }
    };
    const through = slow => {
        const u = state.units.find(o => o.p === me && o.drive) || picked.find(o => o.line && o.p === me);
        if (!u) return;
        const s = unitStats(state, me, u.line), foe = ui.hover ? find(state, ui.hover) : null, enemy = foe && foe.p !== undefined && foe.p !== me;
        ring(clamp(1 - u.cool / Math.max(1, s.cool * TICK), 0, 1));
        mark(aim, 'enemy', enemy); mark(aim, 'friend', foe && foe.p === me); mark(aim, 'hit', state.t - u.hitAt < 5 && enemy);
        fill(selfBar, u.hp / u.max); text(selfHp, `${Math.max(1, Math.ceil(u.hp))} / ${Math.round(u.max)}`); mark(self, 'hurt', state.t - u.hurtAt < 8);
        if (!slow) return;
        text(selfName, nameOf(u)); paint(selfPic, picOf(u), Math.round(em * 3.1));
        const lead = u.line === 'commander', wait = Math.ceil((state.players[me].rallyAt - state.t) / TICK);
        text(selfDo, u.rally > state.t ? 'Rallied: faster on your feet and with your weapon' : lead ? wait > 0 ? `Rally again in ${wait} s` : 'Rally is ready' : `${round(s.hit)} attack${s.range ? `, ${round(s.range)} range` : ', hand to hand'}`);
        show($('shout'), lead); mark($('shout'), 'off', wait > 0);
        text(target, !foe ? '' : foe.max === undefined ? `${nameOf(foe)}, ${doing(foe)}` : enemy ? `${state.players[foe.p].name}’s ${nameOf(foe)}, ${Math.max(1, Math.round(foe.hp / foe.max * 100))}%` : foe.line ? `${nameOf(foe)}. ${ui.touch ? 'Tap to step in' : 'E steps in'}` : `Your ${nameOf(foe)}, ${Math.round(foe.hp / foe.max * 100)}%`);
        style(target, '--c', enemy ? SIDES[foe.p].css : ''); show(target, foe);
        text(keys, ui.touch ? '' : ['WASD walk', 'Click strike', s.range && 'Right button aim', lead && 'Q rally', 'R follow me', 'T send there', 'F rise'].filter(Boolean).map(w => w.replaceAll(' ', '\u00a0')).join('   '));
    };

    /* ---------- what the pointer is on ---------- */

    const tag = $('tag');
    let tagX = 0, tagY = 0, tagOn = 0, tagAt = 0;
    stage.addEventListener('pointermove', e => { tagX = e.clientX; tagY = e.clientY; }, { passive: true });
    const label = now => {
        const id = ui.view === 'eyes' || ui.touch || ui.placing ? 0 : ui.hover || 0;
        if (id !== tagOn) { tagOn = id; tagAt = now; }
        const o = id && now - tagAt > 180 ? find(state, id) : null;
        show(tag, o);
        if (!o) return;
        text(tag, o.max === undefined ? `${nameOf(o)}, ${o.kind === 'ruin' ? 'unopened' : doing(o)}` : `${o.p === me ? '' : `${state.players[o.p].name}’s `}${nameOf(o)}${o.type && o.done < 1 ? `, ${Math.floor(o.done * 100)}% built` : o.hp < o.max ? `, ${Math.round(o.hp / o.max * 100)}% health` : ''}`);
        style(tag, '--c', o.p === undefined || o.p === me ? '' : SIDES[o.p].css);
        const x = Math.min(tagX + 18, stage.clientWidth - tag.offsetWidth - 8), y = Math.min(tagY + 20, stage.clientHeight - tag.offsetHeight - 8);
        style(tag, 'transform', `translate(${Math.round(x)}px, ${Math.round(y)}px)`);
    };

    /* ---------- the guide's goals ---------- */

    const guide = $('guide');
    let goalAs = '';
    const goal = g => {
        const as = g ? JSON.stringify([g.title, g.says, g.list]) : '';
        if (as === goalAs) return;
        goalAs = as; show(guide, g);
        if (!g) return;
        const shut = button('shut', 'Hide the hints', icon('cancel', Math.round(em))); shut.onclick = () => { goal(null); g.close?.(); };
        guide.replaceChildren(make('div', 'head', make('b', 'name', g.title), ...(g.close ? [shut] : [])), ...(g.says ? [make('p', '', g.says)] : []), ...(g.list?.length ? [make('ul', '', ...g.list.map(l => { const li = make('li', l.done ? 'done' : '', l.text); if (l.done) li.append(make('span', 'vh', ', done')); return li; }))] : []));
    };

    /* ---------- keys ---------- */

    addEventListener('keydown', e => {
        if (ui.mode !== 'play' || ui.view === 'eyes' || !state || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest?.('input, textarea, dialog[open]')) return;
        const key = e.code.startsWith('Key') ? e.code.slice(3) : '';
        if (key === 'B') {
            e.preventDefault();
            // With nobody to build, B finds someone first.
            if (!picked.some(o => o.line === 'worker' && o.p === me)) { const all = state.units.filter(u => u.p === me && u.line === 'worker'), one = all.find(u => !u.task) || all.find(u => jobOf(u) === 'wood') || all[0]; if (!one) { hud.say('You have no workers.'); return; } act.select([one.id]); who(); }
            page = 'build'; stale = true;
            return;
        }
        const c = KEYS.includes(key) && (live.find(o => o.key === key));
        if (c) { e.preventDefault(); const slot = [...spots, ...strip].find(s => s.now === c); if (slot) { slot.b.classList.remove('press'); void slot.b.offsetWidth; slot.b.classList.add('press'); } use(c, e.shiftKey); }
    });

    // Signs that never change, and how big they are beside the text.
    const fixed = [...RES.map(r => [stores[r].pic, r, 1.5]), [popPic, 'people', 1.15], [menu.firstChild, 'menu', 1.28], [idleB.firstChild, 'idle', 1.35], [armyB.firstChild, 'army', 1.35], [homeB.firstChild, 'home', 1.35]];
    const measure = () => { em = parseFloat(getComputedStyle(deck).fontSize) || 14; for (const [c, name, size] of fixed) paint(c, name, Math.round(em * size)); ringAs = ''; stale = true; };
    addEventListener('resize', measure);
    measure();

    const shown = { size: 0, order: null, placing: null, first: 0 };          // what the last refresh was made for
    const hud = {
        see, alert, say, goal,
        loading: screens.loading, fail: screens.fail,
        back() { if (asked) { quiet(); } if (page) { page = ''; stale = true; return true; } return false; },
        update(s) {
            const now = performance.now();
            screens.update(s);
            if (s !== state) { state = s; pickedAs = ''; picked = []; for (const r of RES) stores[r].was = null; while (told.length) forget(told[0]); for (const li of lit.values()) li.remove(); lit.clear(); stale = true; }
            if (!state || (ui.mode !== 'play' && ui.mode !== 'pause')) return;
            me = ui.me;
            const eyes = ui.view === 'eyes';
            if (stage.dataset.view !== ui.view) { stage.dataset.view = ui.view; show($('eyes'), eyes); quiet(); measure(); }
            mark(stage, 'touch', ui.touch);
            // Ten times a second is as quick as anyone reads. A new choice or a press shows at once.
            const choice = ui.sel.size !== shown.size || ui.order !== shown.order || ui.placing !== shown.placing || [...ui.sel][0] !== shown.first;
            const slow = stale || choice || now - slowAt > 100;
            // A new question matters more than the last answer.
            if (ui.placing && ui.placing !== shown.placing || ui.order && ui.order !== shown.order) sayAt = -1e9;
            if (slow) {
                stale = false; slowAt = now; shown.size = ui.sel.size; shown.order = ui.order; shown.placing = ui.placing; shown.first = [...ui.sel][0];
                top(now); const kinds = who();
                if (!eyes) { orderCard(kinds); groups(); if (asked) tell(); }
                line(now);
                while (told.length && now - told.at(-1).at > 12000) forget(told.at(-1));
            }
            if (eyes) through(slow); else label(now);
        }
    };
    return hud;
}
