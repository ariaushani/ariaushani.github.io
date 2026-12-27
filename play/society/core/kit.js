// The parts of the page that all nine versions share: the strip, the card, notes, signs, the plates at the start and the end.
//
//   const kit = createKit(app)       a page uses it as app.kit
//   kit.card({ id?, who, name?, title, text, picks: [{ id, label, hint?, icons?, off? }], at?, small?, pick?, keep?, side? }) → el, el.close()
//        who: a person of core/people.js (face and name are shown), a face (an element) or the name of an icon.  icons: ['+economy', '-belief'] is written out as a sign and a word.  pick(id): instead of app.act(id).
//        Called again with the same id and the same words it only hands back the card that is there, so `refresh` may call it every time. kit.card(null) closes it.
//        aside: one more quiet line under the text.
//        small: for quick choices while time runs: no face, and two answers side by side.  keep: the card stays after an answer.  off: why this answer is not possible now.
//   kit.note(text, { icon, tone: 'good' | 'bad' | 'warn', seconds })     one after the other, never two at once
//   kit.sign(place, { text, icon, tone, press, id?, level? }) → el       hangs at stage.at(place), or at what place() says; the same place again changes it, null takes it away
//   kit.dock(el | null)              a version's own controls at the bottom (in the column on a laptop); a card takes their place while it is open
//   kit.face(options) → el           kit.domain(id), kit.mood(id) → { id, name, icon, colour, says }
//   kit.icon(name)  kit.make(tag, class, …inside)  kit.button(class, inside, press, name)  kit.effects(['+people']) → el
import { CRISES, DOMAINS, ERAS, FALL, MOODS } from './words.js';
import { ERA, YEARS, warnText } from './society.js';
import { ICONS, icon as known } from '../../fire/ui/icons.js';

export const TOWN = 'Merunna';
const real = v => v !== null && v !== undefined && v !== false && v !== '';
export const make = (tag, cls = '', ...inside) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...inside.flat().filter(real)); return e; };
export const button = (cls, inside, press, name) => { const b = make('button', cls, inside); b.type = 'button'; if (name) b.setAttribute('aria-label', name); if (press) b.addEventListener('click', press); return b; };
// Writes only what is different, so that all of it may run four times a second.
const last = new WeakMap(), fresh = (e, k, v) => { let m = last.get(e); if (!m) last.set(e, m = {}); if (m[k] === v) return false; m[k] = v; return true; };
const text = (e, v) => { if (fresh(e, 'text', v)) e.textContent = v; }, show = (e, on) => { if (fresh(e, 'show', !!on)) e.hidden = !on; }, attr = (e, k, v) => { if (fresh(e, `@${k}`, v)) v === null ? e.removeAttribute(k) : e.setAttribute(k, v); }, style = (e, k, v) => { if (fresh(e, k, v)) e.style.setProperty(k, v); };

/* ---------- icons: those of the old game, and a few of our own on the same field of 16 by 16 ---------- */

const OWN = { trust: '1382 1782 1326 7326 ~ 7782 7b82 d726 7726', door: '2132 b132 212e d12e ~ 534a 5d61', ember: '6242 5464 4685 5b62', lock: '5261 4324 a324 37a7', play: '322c 532a 7428 9526 b624 d712', mark: '6644' };
const NS = 'http://www.w3.org/2000/svg', had = new Set(ICONS), made = {};
export function icon(name) {
    if (!OWN[name]) return known(had.has(name) ? name : 'star');
    if (!made[name]) { const s = made[name] = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); let faint = false; for (const t of OWN[name].split(' ')) if (t === '~') faint = true; else { const [x, y, w, h] = [...t].map(c => parseInt(c, 16)), r = document.createElementNS(NS, 'rect'); for (const [k, v] of [['x', x], ['y', y], ['width', w], ['height', h], ['fill', 'currentColor']]) r.setAttribute(k, v); if (faint) r.setAttribute('opacity', '.55'); s.append(r); } }
    return made[name].cloneNode(true);
}

const COLOUR = { economy: '#e8c15a', military: '#f09a7a', people: '#8fc4ee', belief: '#cdaef0', trust: '#e6dcc4', fairness: '#e6dcc4', freedom: '#e6dcc4', nature: '#9ccf7e' };
const domain = id => DOMAINS[id] && { id, ...DOMAINS[id], colour: COLOUR[id] }, mood = id => MOODS[id] && { id, ...MOODS[id], colour: COLOUR[id] };
// What a choice does, told by a sign and a word: + Economy  − Belief
export function effects(list) { const el = make('span', 'effects'); for (const e of list) { const [, sign, id] = /^([+-]*)(.+)$/.exec(e), D = domain(id) || mood(id), up = !sign.startsWith('-'); el.append(make('span', 'effect', sign ? make('i', up ? 'up' : 'down') : null, sign ? make('span', 'vh', up ? 'better: ' : 'worse: ') : null, make('span', '', D ? D.name : id))); } return el; }

export function createKit(app) {
    const $ = id => document.getElementById(id), game = $('game'), picture = $('picture'), layer = $('layer'), hung = $('signs'), say = $('say');
    const kit = { make, button, icon, effects, domain, mood }, foot = make('div', 'foot'), hold = make('div', 'hold'), about = make('div', 'about', make('i'), make('i'), make('i'), make('i')); foot.append(hold); about.hidden = true; hung.append(about); game.append(foot);
    // What a screen reader is told without being asked.
    const tell = t => { say.textContent = ''; requestAnimationFrame(() => { say.textContent = t; }); }; kit.tell = tell;

    /* ---------- the strip ---------- */

    const name = make('b', 'town'), when = make('span', 'when'), bars = [0, 1, 2].map(() => make('i')), eras = make('div', 'eras', bars), left = make('div', 'left', make('p', 'where', name, when), eras);
    const bPause = button('ib', icon('pause'), () => app.pause(), 'Pause'), bSound = button('ib', icon('sound'), () => app.mute(), 'Sound'), bMenu = button('ib', icon('more'), () => kit.menu(), 'Menu'), strip = make('header', 'strip', left, make('div', 'right', bPause, bSound, bMenu)), under = make('div', 'under'); strip.hidden = under.hidden = true; game.prepend(strip, under);
    const swap = (b, i, name) => { if (!fresh(b, 'icon', i)) return; b.replaceChildren(icon(i)); b.setAttribute('aria-label', name); };
    // In words: marks that fill up were read as a full store by half of those who saw them.
    const HOW = ['', 'weak', 'failing', 'nearly gone'], warned = new Map(), storm = button('warn storm', '', () => { const c = app.s?.crisis; if (c) kit.note(CRISES[c.id][c.phase === 'here' ? 'here' : 'told'], { icon: CRISES[c.id].icon, tone: 'warn', now: true }); }), rest = make('span', 'warn rest'); storm.hidden = rest.hidden = true; under.append(storm, rest);
    const warning = w => button('warn', [icon((domain(w.id) || mood(w.id)).icon), make('span', '', (domain(w.id) || mood(w.id)).name), make('em', 'badly')], () => { const now = app.s?.warn.find(x => x.id === w.id); if (now) kit.note(warnText(now), { icon: (domain(w.id) || mood(w.id)).icon, tone: 'warn', now: true }); });
    kit.strip = {
        el: strip, show(on) { show(strip, on); show(under, on); app.measure(); },
        refresh(s) {
            const y = Math.min(YEARS, Math.floor(s.y) + 1); text(name, s.name || TOWN); text(when, `${ERAS[s.era]}, year ${y}`); if (fresh(eras, 'y', `${s.v}${y}`)) { const from = [...ERA, YEARS]; bars.forEach((b, i) => b.style.setProperty('--k', Math.min(1, Math.max(0, (s.y - from[i]) / (from[i + 1] - from[i]))).toFixed(2))); eras.setAttribute('role', 'img'); eras.setAttribute('aria-label', `Year ${y} of ${YEARS}`); }
            swap(bPause, app.paused ? 'play' : 'pause', app.paused ? 'Go on' : 'Pause'); swap(bSound, app.loud ? 'sound' : 'mute', app.loud ? 'Sound is on. Turn it off' : 'Sound is off. Turn it on');
            show(under, !s.ruin && !strip.hidden); if (fresh(game, 'ruin', !!s.ruin)) game.classList.toggle('fallen', !!s.ruin); const c = s.crisis; show(storm, c); if (c) { const n = Math.ceil(c.at - s.y), far = c.phase === 'here' ? 'now' : `in ${n} ${n === 1 ? 'year' : 'years'}`; if (fresh(storm, 'c', `${c.id}${far}`)) storm.replaceChildren(icon(CRISES[c.id].icon), make('span', '', CRISES[c.id].name), make('em', '', far)); attr(storm, 'data-here', c.phase === 'here' ? '' : null); }
            const most = app.wide ? 6 : 3, all = s.warn.slice(0, most), more = s.warn.length - all.length; for (const w of all) { let el = warned.get(w.id); if (!el) warned.set(w.id, el = warning(w)); if (fresh(el, 'level', w.level)) { el.dataset.level = w.level; el.lastChild.textContent = HOW[w.level]; el.setAttribute('aria-label', `${(DOMAINS[w.id] || MOODS[w.id]).name}: ${warnText(w)}`); } if (!el.isConnected) under.insertBefore(el, rest); }
            for (const [id, el] of warned) if (!all.some(w => w.id === id)) { el.remove(); warned.delete(id); } show(rest, more > 0); if (more > 0) text(rest, `+${more}`);
        }
    };

    /* ---------- notes ---------- */

    const queue = [], note = make('div', 'note'); let shown = null; note.hidden = true; foot.prepend(note); note.addEventListener('click', () => { if (shown) shown.left = 0; });
    kit.note = (t, { icon: i = 'star', tone = '', seconds, now, first } = {}) => {
        if (!t || shown?.t === t || queue.some(q => q.t === t)) return; const q = { t, i, tone, left: seconds || 1.8 + t.length * .055 }; if (now) { queue.length = 0; shown = null; } if (first) queue.unshift(q); else queue.push(q);
        // More than three waiting: a plain one is left out first. All of them stand in the menu under What has happened.
        while (queue.length > 3) queue.splice(Math.max(0, queue.findIndex(x => !x.tone)), 1); if (now) next();
    };
    function next() { shown = queue.shift() || null; if (!shown) { note.hidden = true; return; } note.replaceChildren(icon(shown.i), make('span', '', shown.t)); note.dataset.tone = shown.tone; note.hidden = false; note.classList.remove('in'); void note.offsetWidth; note.classList.add('in'); tell(shown.t); }
    kit.hush = () => { queue.length = 0; shown = null; note.hidden = true; };

    /* ---------- the card ---------- */

    let card = null, dock = null; const key = o => JSON.stringify([o.id, o.title, o.text, o.aside, o.small, o.at, o.picks.map(p => [p.id, p.label, p.hint, p.icons, p.off])]);
    // The answers. What was tapped is seen for a moment before it is given, and a card that has just come does not take the second tap that was meant for the one before.
    function answers(box, picks, give, wait) {
        const from = performance.now(); let done = false; const all = picks.map((p, i) => { const n = make('i', 'n', `${i + 1}`); n.setAttribute('aria-hidden', 'true'); const b = button('pick', [n, make('span', 'says', make('span', 'label', p.label), p.hint ? make('span', 'hint', p.hint) : null, p.icons?.length ? effects(p.icons) : null)], () => choose(i)); b.setAttribute('aria-keyshortcuts', `${i + 1}`); if (p.off) b.setAttribute('aria-disabled', 'true'); return b; }); box.append(...all);
        function choose(i) { if (done || !picks[i] || performance.now() - from < wait) return false; if (picks[i].off) { kit.note(picks[i].off, { icon: 'lock', now: true }); return true; } done = true; all[i].classList.add('taken'); box.classList.add('given'); app.sound.play('choose'); setTimeout(() => { done = false; box.classList.remove('given'); all[i].classList.remove('taken'); give(picks[i].id, all[i]); }, app.still ? 60 : 170); return true; } return choose;
    }
    // The words of a question are never cut off: first the name goes, then the picture, and then the card may grow beyond its two fifths.
    const tighten = el => { const head = el.querySelector('.head'); el.className = el.className.replace(/ ?tight\d/g, ''); for (let n = 1; n < 4 && head.scrollHeight > head.clientHeight + 1; n++) el.classList.add(`tight${n}`); };
    kit.card = o => {
        if (!o) { card?.close(); return null; } const k = key(o); if (card?.k === k && !card.gone) return card;
        const id = `c${Math.random().toString(36).slice(2, 7)}`, body = o.who && typeof o.who === 'object' && !(o.who instanceof Node) ? o.who : null, called = o.name || body?.name, who = o.small || !o.who ? null : make('span', typeof o.who === 'string' ? 'who icon' : 'who', typeof o.who === 'string' ? icon(o.who) : body ? kit.face(body) : o.who), title = o.title && make('h2', '', o.title), words = o.text && make('p', 'text', o.text), aside = o.aside && make('p', 'aside', o.aside), list = make('div', 'picks');
        const el = make('section', `card${o.small ? ' small' : ''}${o.cls ? ` ${o.cls}` : ''}`, make('div', 'head', who, make('div', 'words', called && make('p', 'name', called), title, words, aside)), list); el.k = k; el.o = o; el.tabIndex = -1; el.setAttribute('role', 'group'); if (title) { title.id = id; el.setAttribute('aria-labelledby', id); } else el.setAttribute('aria-label', called || 'A question'); if (words) { words.id = `${id}t`; el.setAttribute('aria-describedby', words.id); }
        el.choose = answers(list, o.picks, (p, b) => { if (!o.keep) el.gone = true; o.pick ? o.pick(p, b) : app.act(p); if (!o.keep) el.close(); }, o.small ? 120 : 280); if (o.small && o.picks.length === 2) el.classList.add('two');
        el.close = () => { if (card !== el) return; const inside = el.contains(document.activeElement); card = null; hold.replaceChildren(...(dock ? [dock] : [])); foot.classList.remove('asks'); if (inside) picture.focus({ preventScroll: true }); if (o.at) app.homeward?.(); app.measure(); };
        if (!card) el.classList.add('in'); const was = card?.o.at; card = el; hold.replaceChildren(el); tighten(el); foot.classList.add('asks'); foot.dataset.side = o.side || ''; app.measure();
        if (o.at) app.stage?.look?.(o.at, {}); else if (was) app.homeward?.(); app.sound.play(o.small ? 'tap' : 'page'); if (o.small) tell([o.title, o.text].filter(Boolean).join('. ')); else el.focus({ preventScroll: true }); return el;
    };
    Object.defineProperty(kit, 'open', { get: () => card });
    kit.dock = el => { if (el === dock) return el; dock = el; if (el) el.classList.add('dock'); if (!card) { hold.replaceChildren(...(el ? [el] : [])); app.measure(); } return el; };

    /* ---------- signs in the town ---------- */

    const signs = new Map();
    kit.sign = (place, o, id = o?.id || (typeof place === 'string' ? place : 'x')) => {
        let S = signs.get(id); if (!o) { S?.el.remove(); return null; } if (S && !!o.press !== !!S.o.press) { S.el.remove(); S = null; }
        if (!S) { const el = make(o.press ? 'button' : 'div', 'sign'); S = { el, w: 0, h: 0, x: 0, y: 0 }; const me = S; if (o.press) { el.type = 'button'; el.addEventListener('click', () => { app.sound.play('tap'); me.o.press?.(id); }); } el.remove = () => { if (signs.get(id) === me) signs.delete(id); Element.prototype.remove.call(el); }; signs.set(id, S); hung.append(el); }
        S.place = place; S.o = o; const as = JSON.stringify([o.text, o.icon, o.tone, o.level, o.name]); if (S.as !== as) { S.as = as; S.el.replaceChildren(make('span', 'tab', o.icon && icon(o.icon), o.text && make('span', '', o.text), o.level ? make('i', 'levels', make('i'), make('i'), make('i')) : null)); S.el.dataset.tone = o.tone || ''; if (o.level) S.el.dataset.level = o.level; else delete S.el.dataset.level; if (o.name) S.el.setAttribute('aria-label', o.name); S.w = 0; } return S.el;
    };
    kit.signs = signs; const spot = p => typeof p === 'function' ? p() : p && typeof p === 'object' ? p : app.stage?.at?.(p);
    function hang() {
        const F = app.free, list = [];
        for (const S of signs.values()) { const q = spot(S.place), on = !!q && q.seen !== false && q.y > F.top + 8 && q.y < F.top + F.h + 4 && q.x > F.left - 6 && q.x < F.left + F.w + 6; if (S.on !== on) { S.on = on; S.el.style.visibility = on ? 'visible' : 'hidden'; } if (!on) continue; if (!S.w) { S.w = S.el.offsetWidth; S.h = S.el.offsetHeight; } S.px = q.x; S.py = q.y; list.push(S); }
        // Two that would cover each other: the one further back moves up, and its thread grows longer.
        list.sort((a, b) => b.py - a.py); const done = [];
        for (const S of list) { const x = Math.min(F.left + F.w - S.w - 6, Math.max(F.left + 6, S.px - S.w / 2)); let y = S.py - S.h, hit; for (let n = 0; n < 6 && (hit = done.find(o => x < o.x + o.w + 3 && x + S.w + 3 > o.x && y < o.y + o.h - 9 && y + S.h - 9 > o.y)); n++) y = hit.y - S.h + 9; S.x = Math.round(x); S.y = Math.round(Math.max(F.top + 2, y)); done.push(S); const t = `translate(${S.x}px,${S.y}px)`; if (S.t !== t) { S.t = t; S.el.style.transform = t; } style(S.el, '--stem', `${Math.round(S.px - S.x)}px`); style(S.el, '--drop', `${Math.max(0, Math.round(S.py - S.h - S.y))}px`); }
        const q = card && !card.gone && card.o.at && spot(card.o.at), on = !!q && q.seen !== false && !list.some(S => S.x < q.x + 36 && S.x + S.w > q.x - 36 && S.y < q.y + 24 && S.y + S.h > q.y - 36); show(about, on); if (on) style(about, 'transform', `translate(${Math.round(q.x)}px,${Math.round(q.y)}px)`);
    }

    /* ---------- faces ---------- */

    let faces = null; import('./faces.js').then(m => { faces = m.face || m.default || m.createFace; }).catch(() => {});
    kit.face = o => { let el = null; try { el = faces?.({ size: app.wide ? 56 : 48, ...o }); } catch (e) { app.wrong(e); } return el || make('span', 'noface', icon(o?.icon || 'person')); };

    /* ---------- plates: something larger that waits for an answer ---------- */

    let plate = null, menu = null; const open = el => { plate?.remove(); plate = el; game.append(el); el.classList.add('in'); app.measure(); return el; }; kit.shut = () => { plate?.remove(); plate = menu = null; app.measure(); }; Object.defineProperty(kit, 'plate', { get: () => plate });
    const speaker = () => { const b = button('ib', '', () => { app.mute(); turn(); }), turn = () => { b.replaceChildren(icon(app.loud ? 'sound' : 'mute')); b.setAttribute('aria-label', app.loud ? 'Sound is on. Turn it off' : 'Sound is off. Turn it on'); }; turn(); return b; };
    // All versions: a plain list.
    kit.title = (all, choose) => {
        const list = make('ol', 'versions', all.map(v => { const as = v.saved ? make('span', 'as go', `Year ${v.saved}, go on`) : v.played ? make('span', 'as', icon('check'), 'Played') : null; return make('li', '', button('version', [make('b', '', v.name), as, make('span', 'line', v.line)], () => { app.sound.play('tap'); choose(v.id); })); }));
        const h = make('h1', '', 'Nine ways to steer a society'), el = open(make('section', 'plate title', make('div', 'top', h, speaker()), make('p', 'lead', 'The same town and the same troubles, every time.'), list)); el.choose = i => { list.children[i]?.firstChild.click(); return true; }; return el;
    };
    // The start of a version.
    // Somebody who comes back is told in one line where they were.
    const recall = s => { const c = s.crisis, C = c && CRISES[c.id], l = s.book.findLast(l => !C || l.text !== C.told && l.text !== C.here)?.text; return [`Year ${Math.min(YEARS, Math.floor(s.y) + 1)}.`, l, c && `${c.phase === 'here' ? 'Now' : 'Ahead'}: ${C.name[0].toLowerCase()}${C.name.slice(1)}.`].filter(Boolean).join(' '); };
    kit.start = (V, { saved, go, again, back } = {}) => {
        const main = button('btn', saved ? 'Go on' : 'Begin', go), el = make('section', 'plate begin', make('h1', '', V.name), make('p', 'line', saved ? V.how : V.line), make('p', 'how', saved ? recall(saved) : V.how), make('div', 'deeds', main, saved ? button('btn quiet', 'From the start', again) : null), back && button('link', [icon('back'), 'All versions'], back)); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', V.name); open(el); main.focus({ preventScroll: true }); tell(`${V.name}. ${saved ? recall(saved) : V.how}`); return el;
    };
    const brought = list => list?.length ? `What brought it down: ${list.join(', ').replace(/year (\d)/g, 'year\u00a0$1')}.` : null;
    // Among the ruins: one thing is remembered.
    kit.ruin = (s, pick) => kit.card({ id: `ruin${s.falls}`, cls: 'ruin', title: 'The town has fallen', text: `${FALL[s.ruin.why] || ''} What do the survivors remember?`, aside: brought(s.ruin.because), picks: s.ruin.picks.map(p => domain(p.id) || mood(p.id) ? { id: p.id, label: p.label, icons: [`+${p.id}`] } : { id: p.id, label: p.label, hint: p.hint || p.text }), pick });
    // How it ended.
    kit.end = (s, { again, menu: home } = {}) => {
        const o = s.over; let shot = null; try { shot = app.stage.photo?.(app.wide ? { w: 800, h: 640 } : { w: 780, h: 500 }); } catch (e) { app.wrong(e); }
        const line = (i, t, y) => make('li', '', icon(i), make('span', '', t), y ? make('em', '', `year ${y}`) : null), known = (o.known || []).map(t => line('mark', t)), marks = s.marks.filter(m => m.id !== 'ruin').slice(-4).map(m => line('flag', m.text, m.y)), part = (t, all) => all.length ? make('div', 'part', make('h2', '', t), make('ul', 'lines', all)) : null;
        const facts = [`${o.years ?? Math.floor(s.y)} years`, s.falls > 1 ? 'fallen twice' : s.falls ? 'fallen once' : 'never fallen', o.how === 'fallen' ? null : `${Math.round(s.pop)} people`].filter(Boolean), h = make('h1', '', o.title); h.tabIndex = -1; const photo = shot ? make('figure', 'photo', shot) : null; if (photo) { photo.setAttribute('role', 'img'); photo.setAttribute('aria-label', `${s.name || TOWN} in its last year`); }
        const el = open(make('section', `plate end${photo ? '' : ' bare'}`, photo, make('div', 'story', make('p', 'facts', facts.map(f => make('span', '', f))), h, make('p', 'text', o.text), o.how === 'fallen' && brought(o.because) && make('p', 'aside', brought(o.because)), part('What they are known for', known), part('What still stands', marks), make('div', 'deeds', button('btn', 'Play again', again), button('btn quiet', 'All versions', home))))); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', o.title); h.focus({ preventScroll: true }); el.scrollTop = 0; return el;
    };

    /* ---------- the menu ---------- */

    const toggle = (label, on, turn) => { const b = button('row toggle', [make('span', '', label), make('i')], () => { turn(!on()); b.setAttribute('aria-checked', String(on())); }); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(on())); return b; };
    kit.menu = (on = !menu) => {
        if (!on) { if (!menu) return; kit.shut(); app.hold('menu', false); bMenu.focus({ preventScroll: true }); return; } if (plate) return; app.hold('menu', true); app.sound.play('tap'); const rows = make('div', 'rows');
        const first = button('row main', 'Go on', () => { app.pause(false); kit.menu(false); }), again = button('row', 'From the start', () => { if (again.dataset.sure) return app.restart(); again.dataset.sure = '1'; again.textContent = 'Give up this town and start again?'; });
        const book = button('row', 'What has happened', () => { const back = button('row', [icon('back'), 'Back'], () => { kit.shut(); kit.menu(true); }); rows.replaceChildren(back, make('ol', 'book', app.s.book.slice(-60).reverse().map(l => make('li', '', make('em', '', `${l.y}`), make('span', '', l.text))))); back.focus({ preventScroll: true }); app.measure(); });
        rows.append(first, book, toggle('Sounds', () => app.settings.noises, v => app.set('noises', v)), toggle('Music', () => app.settings.tunes, v => app.set('tunes', v)), toggle('Less movement', () => app.still, v => app.set('still', v)), again, button('row', 'All versions', () => app.home())); menu = open(make('section', 'plate menu', make('h2', '', app.V.name), make('p', 'how', app.V.how), rows)); menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-modal', 'true'); menu.setAttribute('aria-label', 'Menu'); first.focus({ preventScroll: true });
    };
    // Tab stays inside a window that waits.
    game.addEventListener('keydown', e => { if (e.key !== 'Tab' || !plate) return; const all = [...plate.querySelectorAll('button')]; if (!all.length) return; const at = document.activeElement, i = all.indexOf(at); if (e.shiftKey ? i <= 0 : i === all.length - 1) { e.preventDefault(); all.at(e.shiftKey ? -1 : 0).focus(); } });
    const rested = make('div', 'rested', make('span', '', 'Paused'), button('btn', 'Go on', () => app.pause(false))); rested.hidden = true; foot.append(rested); kit.rested = on => { if (!fresh(rested, 'on', on)) return; rested.hidden = !on; foot.classList.toggle('waits', on); if (on) tell('Paused'); app.measure(); };

    /* ---------- where the town is still free, and what runs with the picture ---------- */

    const box = e => e && !e.hidden && e.isConnected && e.offsetHeight ? e.getBoundingClientRect() : null;
    kit.covers = () => {
        const W = innerWidth, H = innerHeight, i = { top: 0, bottom: 0, left: 0, right: 0 }; for (const q of [box(strip), box(under)]) if (q) i.top = Math.max(i.top, q.bottom);
        for (const q of [box(hold), box(plate), box(rested)]) if (q?.height) { if (!app.wide) i.bottom = Math.max(i.bottom, H - q.top); else if (q.left + q.right < W) i.left = Math.max(i.left, q.right); else i.right = Math.max(i.right, W - q.left); } for (const k in i) i[k] = Math.max(0, Math.round(i[k])); return i;
    };
    const watch = new ResizeObserver(() => app.measure()); for (const e of [strip, under, foot, hold]) watch.observe(e); const again = () => { for (const S of signs.values()) S.w = 0; if (card) tighten(card); }; addEventListener('resize', again); document.fonts?.ready.then(again);
    kit.frame = dt => { hang(); if (app.paused || menu) return; if (shown) { if (!note.matches(':hover')) shown.left -= dt * (queue.length ? 1.5 : 1); if (shown.left <= 0) next(); } else if (queue.length) next(); };
    kit.key = i => plate ? !!plate.choose?.(i) : !!card?.choose(i);
    kit.clear = () => { kit.shut(); card?.close(); dock = null; hold.replaceChildren(); for (const { el } of [...signs.values()]) el.remove(); kit.hush(); layer.replaceChildren(); kit.rested(false); kit.strip.show(false); };
    // While something great is shown in the town, the page steps back.
    kit.away = on => game.classList.toggle('scene', on);
    return kit;
}
