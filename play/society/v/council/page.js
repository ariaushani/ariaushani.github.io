// The page of The Council: the table with four faces at the bottom, two of them against each other when there is something to decide, and one of them alone when you turn to somebody.
import { SEATS, STATE, PLACES, MOODS, fearOf, level, looksOf, mood, place, wishOf } from './rules.js';
import { DOMAINS } from '../../core/words.js';

const SIZE = [40, 48, 56, 64, 72], RUN = { economy: 'bread', military: 'guard', people: 'healer', belief: 'priest' }, HOME = { economy: 'stores', military: 'watch', people: 'healers', belief: 'temple' };
// Two small drawings of our own, on the field of 16 by 16 of the other icons.
const ART = { chair: '4128 b128 4487 4a22 aa22 4c12 bc12', lamp: '7223 6441 5562 4a81 3ba1 5c61' };
const art = (name, cls = '') => { const NS = 'http://www.w3.org/2000/svg', g = document.createElementNS(NS, 'svg'); g.setAttribute('viewBox', '0 0 16 16'); g.setAttribute('class', `ic ${cls}`); g.setAttribute('aria-hidden', 'true'); for (const t of ART[name].split(' ')) { const [x, y, w, h] = [...t].map(c => parseInt(c, 16)), r = document.createElementNS(NS, 'rect'); for (const [k, v] of [['x', x], ['y', y], ['width', w], ['height', h], ['fill', 'currentColor']]) r.setAttribute(k, v); g.append(r); } return g; };

export default function open(app, s0) {
    const { kit } = app, { make, button, icon, domain } = kit, box = make('div', 'council'), sheet = app.css(new URL('./page.css', import.meta.url)); let shown = '', born = 0, keys = [], result = null, talking = false, taught = 0, signed = null, was = null, busy = false;
    const line = make('i', 'fuse'), body = make('div', 'inside'); box.append(line, body); kit.dock(box); sheet.then(() => app.measure());
    const X = () => app.s.x, man = d => X().men[d], face = (m, size, turn) => kit.face({ ...looksOf(app.s, m), size, turn });
    const bars = d => { const n = level(app.s.d[d]) + 1, e = make('i', 'state', [0, 1, 2, 3].map(i => make('b', i < n ? 'on' : ''))); e.dataset.n = n; e.style.setProperty('--ink', domain(d).colour); return e; };
    const does = (id, el) => { if (busy || performance.now() - born < 260) return; busy = true; el?.classList.add('taken'); app.sound.play(/^(to|close)/.test(id) ? 'tap' : 'choose'); setTimeout(() => { busy = false; app.act(id); }, /^(to|close)/.test(id) || app.still ? 30 : 170); };
    const choice = (p, cls = '') => { const b = button(`pick ${cls}`, [make('i', 'n', `${keys.length + 1}`), make('span', 'says', make('span', 'label', p.label), p.hint && make('span', 'hint', p.hint))], () => p.off ? kit.note(p.off, { icon: 'lock', now: true }) : p.press ? p.press() : does(p.id, b)); if (p.off) b.setAttribute('aria-disabled', 'true'); keys.push(b); return b; };
    const turnTo = (m, size, turn, more) => button('head1', [face(m, size, turn), bars(m.dom), more], () => does(`to:${m.dom}`), `${m.name}, ${DOMAINS[m.dom].name}. ${PLACES[place(m)]}, ${MOODS[mood(m)]}`);
    const spoken = z => { const g = /^\(([^)]*)\) ?(.*)$/.exec(z.say); return z.mute ? make('p', 'say mute', 'says nothing') : make('p', 'say', g ? [make('span', 'does', g[1]), ` “${g[2]}”`] : `“${z.say}”`); };
    const who = m => make('span', 'whose', make('b', '', m.name), make('small', '', icon(domain(m.dom).icon), DOMAINS[m.dom].name));

    /* ---------- what lies at the bottom ---------- */

    // The table: whoever counts for more sits nearer to your chair, and is larger.
    function row() {
        const x = X(), men = SEATS.map(man).sort((a, b) => place(b) - place(a) || b.w - a.w), lit = app.s.y >= x.evening, q = x.out?.q, c = x.out?.c, el = make('div', 'row4', make('span', `mine${lit ? ' lit' : ''}`, art('lamp'), art('chair')), men.map(m => { const b = button('seat', [face(m, SIZE[place(m)], 0), bars(m.dom), make('span', 'nm', icon(domain(m.dom).icon), m.name)], () => does(`to:${m.dom}`), `${m.name}, ${DOMAINS[m.dom].name}: ${STATE[m.dom][level(app.s.d[m.dom])]}. Sits ${PLACES[place(m)]}, ${MOODS[mood(m)]}. Turn to ${m.name}`); if (q && (q.a.dom === m.dom || q.b.dom === m.dom)) b.classList.add(q[c].dom === m.dom ? 'heard' : 'unheard'); keys.push(b); return b; }), make('span', 'exit', icon('door')));
        return el;
    }
    function matter(a) {
        const rest = SEATS.filter(d => d !== a.a.dom && d !== a.b.dom), side = (c, turn) => { const z = a[c], m = man(z.dom); return make('div', `side ${c}`, make('div', 'top', turnTo(m, app.wide ? 72 : 56, turn), who(m)), spoken(z), z.again && make('p', 'alone', art('lamp'), `“${z.again}”`), choice(a.picks[c === 'a' ? 0 : 1], 'believe')); };
        return make('section', `matter${a.a.again || a.b.again ? ' twice' : ''}`, make('div', 'title1', make('h2', '', a.title), make('span', 'others', rest.map(d => button('mini', face(man(d), 32, 0), () => does(`to:${d}`), `Turn to ${man(d).name}`)))), make('div', 'two2', side('a', 1), side('b', -1)));
    }
    function single(a) { const m = man(a.dom); return make('section', 'single', make('div', 'top', turnTo(m, app.wide ? 88 : 72, 1), make('div', 'words', make('h2', '', a.title), make('p', 'say', a.text.replace(/"([^"]*)"/, '“$1”')))), make('div', 'pair', a.picks.map(p => choice(p)))); }
    // One of them: what they fear and want, and how they sounded when they were right, and when not.
    function person(a) {
        const x = X(), m = man(a.dom), log = m.log.slice().reverse(), said = ok => { const all = log.filter(e => e.ok === ok), list = all.slice(0, app.wide ? 6 : 3); return make('div', ok ? 'was ok' : 'was no', make('p', 'cap', icon(ok ? 'check' : 'close'), ok ? 'Was right' : 'Was wrong', all.length > list.length && make('em', '', `${ok ? m.right : m.wrong} times`)), make('ul', '', list.length ? list.map(e => { const l = make('li', e.q ? '' : 'plain', e.q ? /^\(/.test(e.q) ? make('span', 'does', e.q.slice(1, -1)) : `“${e.q}”` : 'spoke plainly'); l.title = e.t; return l; }) : make('li', 'plain', 'not yet'))); };
        const soon = y => { const n = Math.max(1, Math.ceil(y - app.s.y)); return `In ${n} ${n === 1 ? 'year' : 'years'}`; }, later = (y, t) => `${t} in year ${Math.ceil(y) + 1}.`, lamp = app.s.y >= x.evening, chairs = app.s.y >= x.hands, deeds = a.picks, talk = deeds.filter(p => p.lamp), move = deeds.filter(p => p.chair);
        const shut = button('ib shut', icon('close'), () => talking ? (talking = false, shown = '', refresh(app.s)) : does('close'), 'Back'), top = make('div', 'top', make('span', 'head1', face(m, app.wide ? 88 : 72, 1), bars(m.dom)), make('div', 'words', make('h2', '', m.name, make('small', '', icon(domain(m.dom).icon), DOMAINS[m.dom].name)), ...(talking ? [make('p', 'fear', a.text)] : [make('p', 'fear', `${[fearOf(app.s, m), wishOf(m)].filter(Boolean).join(', ')}.`), make('p', 'fear dim', `${STATE[m.dom][level(app.s.d[m.dom])]}. Sits ${PLACES[place(m)]}, ${MOODS[mood(m)]}${m.last === 'passed' ? ', passed over last time' : ''}.`)]), !talking && m.known && make('p', 'told', art('lamp'), HABITS(m))), shut);
        if (talking) return make('section', 'person', top, make('div', 'pair three', talk.map(p => choice(p))));
        return make('section', 'person', top, make('div', 'two2 record', said(true), said(false)), make('div', 'pair three', choice(lamp ? { label: 'Talk alone', hint: 'One evening', press: () => { talking = true; shown = ''; app.sound.play('tap'); refresh(app.s); } } : { label: 'Talk alone', hint: soon(x.evening), off: later(x.evening, 'The lamp is empty. The next evening is') }), ...(chairs ? move.map(p => choice(p)) : [choice({ label: 'Move the chair', hint: soon(x.hands), off: later(x.hands, 'The chairs were just moved. The next time is') })])));
    }
    const HABITS = m => { const l = app.V.tells(app.s).find(t => t.startsWith(m.name)); const w = (/You were told: (.*)$/.exec(l) || [])[1] || ''; return w && w[0].toUpperCase() + w.slice(1); };
    function verdict() { const { w, l, text, well } = result, head = (o, size, ok) => make('span', `head1 ${ok ? 'ok' : 'no'}${ok === well ? ' mineof' : ''}`, kit.face({ ...o.looks, mood: ok ? 'glad' : 'sad', size }), make('i', 'seal', icon(ok ? 'check' : 'close')), make('span', 'nm', o.name)); return make('div', `verdict ${well ? 'well' : 'bad'}`, head(w, app.wide ? 72 : 64, true), make('p', '', text), head(l, 44, false)); }

    /* ---------- keeping it up to date ---------- */

    function refresh(s) {
        const a = app.V.asks(s), x = s.x; if (a?.type !== 'sheet') talking = false; if (a) result = null;
        const key = a ? JSON.stringify([a.id, a.text, a.picks.map(p => p.id + p.label), talking, app.wide]) : result ? `r${result.n}` : JSON.stringify([SEATS.map(d => { const m = man(d); return [m.id, m.gen, place(m), looksOf(s, m).mood, level(s.d[d])]; }), SEATS.map(man).sort((p, q) => q.w - p.w).map(m => place(m)), x.out?.q.id, s.y >= x.evening, app.wide]);
        fuse(s); if (key === shown) return; const fresh = a && shown !== key; shown = key; keys = []; born = performance.now(); const el = a ? a.type === 'matter' ? matter(a) : a.type === 'sheet' ? person(a) : single(a) : result ? verdict() : row();
        const had = body.contains(document.activeElement); body.replaceChildren(el); box.closest('.foot')?.classList.toggle('asks', !!a); box.dataset.on = a ? a.type : result ? 'verdict' : 'row'; el.classList.add('in');
        if (fresh) { if (a.id !== was) app.sound.play('page'); el.tabIndex = -1; el.setAttribute('role', 'group'); el.setAttribute('aria-label', a.title); if (a.type === 'matter' || had) el.focus({ preventScroll: true }); kit.tell(`${a.title}. ${a.text}`); } was = a?.id; point(a, x); app.measure();
    }
    // The place it is about gets a sign, and the camera turns there.
    function point(a, x) { const q = a?.type === 'matter' ? a : a ? null : x.out?.q, at = q?.at || null; if (signed && signed !== at) { kit.sign(signed, null); signed = null; } if (at) { signed = at; kit.sign(at, { text: a ? a.title : x.out.q[x.out.c].label, icon: a ? 'talk' : 'tools', tone: 'fire' }); } if (a?.type === 'matter') app.stage?.look?.(at, { zoom: 1.12 }); else if (!x.out && !result) app.stage?.look?.(null, {}); }
    const fuse = s => { const o = s.x.out; line.style.transform = `scaleX(${o ? Math.min(1, Math.max(0, 1 - (o.at - s.t) / 9)) : 0})`; };

    /* ---------- what happened, in the town ---------- */

    function news(list) {
        for (let i = list.length - 1; i >= 0; i--) { const n = list[i], x = X();
            if (n.type === 'done') { const S = n.q[n.c]; app.stage?.run?.({ from: HOME[S.dom], to: n.q.at === HOME[S.dom] ? 'fire' : n.q.at, n: 5, kind: RUN[S.dom], seconds: 6 }); if (S.more.tag === 'build') app.stage?.flare?.(n.q.at, 'repair', 8); }
            if (n.type === 'note' && n.proved) { const h = x.last2; list.splice(i, 1); if (!h) continue; result = { n: (result?.n || 0) + 1 + app.s.t, text: n.text, well: n.well, left: 5.5, w: h.w, l: h.l }; app.sound.play(n.well ? 'good' : 'bad'); app.stage?.flare?.(n.at, n.well ? 'cheer' : 'crowd'); if (!n.well) app.stage?.flare?.(n.at, 'dust'); kit.tell(n.text); if (++taught === 1 && x.n0 < 2) setTimeout(() => kit.note('Tap a face: there you see how they spoke, and who was right.', { icon: 'person', seconds: 7 }), 2500); }
            if (n.type === 'seat') { if (n.out) app.stage?.run?.({ from: 'court', to: 'gate', n: Math.min(12, 3 + n.n), kind: 'bread', seconds: 8 }); app.stage?.flare?.(HOME[n.dom], n.out ? 'dust' : 'cheer'); }
            if (n.type === 'wish' && n.yes) app.stage?.flare?.(HOME[n.dom], 'cheer'); if (n.type === 'note' && n.own) app.stage?.flare?.(HOME[n.who], 'crowd'); if (n.type === 'era') app.scene('longyears');
        }
    }
    const press = e => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || app.paused || kit.plate || kit.open || app.s?.ruin) return; const a = app.V?.asks?.(app.s);
        if (/^[1-9]$/.test(e.key) && keys[+e.key - 1]) { e.preventDefault(); keys[+e.key - 1].click(); } else if (e.key === 'Escape' && a?.type === 'sheet') { e.preventDefault(); if (talking) { talking = false; shown = ''; refresh(app.s); } else does('close'); }
    }; document.addEventListener('keydown', press, true);
    return {
        refresh, news, tap(hit) { if (hit?.domain && !app.V.asks(app.s)) does(`to:${hit.domain}`); },
        frame(dt, s) { if (result && app.runs && (result.left -= dt) <= 0) { result = null; refresh(s); } },
        close() { document.removeEventListener('keydown', press, true); if (signed) kit.sign(signed, null); }
    };
}
