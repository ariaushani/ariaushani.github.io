// The page of The Mirror. Their town stands above, ours below, the river between them; so everything about them is said at the top, everything about us at the bottom.
//   the glass   a thin band with the four domains, their level above the line, ours below: a river seen from the side
//   the tales   one line for each bank, together: what an answer has brought here, and what the other one has brought there; the camera goes to both
//   the deeds   Look across, Offer
import { DOMAINS } from '../../core/words.js';
import V, { ALL, epithet, grade, leanOf, mood, there, way } from './rules.js';
import { OFFER, STRUCK } from './words.js';

const D = Object.keys(DOMAINS), FEEL = { glad: ['Glad', 'trust', 'good'], wary: ['Wary', 'eye', ''], hostile: ['Hostile', 'sword', 'warn'] }, WARM = '#ffb347', cap = t => t[0].toUpperCase() + t.slice(1);
const words = t => String(t || '').split(/\s+/).length;

export default function open(app, s) {
    const { kit } = app, { make, icon, button } = kit, stage = () => app.stage, foot = document.querySelector('.foot'), hold = foot.querySelector('.hold'); app.css(new URL('./page.css', import.meta.url));

    /* ---------- the glass ---------- */

    const cells = D.map(k => { const up = make('i', 'theirs'), down = make('i', 'ours'), el = make('span', 'cell', make('span', 'what', DOMAINS[k].name), up, down); return { k, up, down, el }; });
    const glass = button('glass', [make('span', 'sides', make('span', '', 'They'), make('span', '', 'We')), ...cells.map(c => c.el)], () => roads()); foot.insertBefore(glass, hold);
    function mirror() { glass.hidden = !s.other; const o = s.other, alive = there(s); glass.classList.toggle('alone', !alive); let t = []; for (const c of cells) { const a = Math.round(s.d[c.k]), b = alive ? Math.round(o.d[c.k]) : 0; if (c.a !== a || c.b !== b) { c.a = a; c.b = b; c.down.style.setProperty('--k', a / 100); c.up.style.setProperty('--k', b / 100); c.down.dataset.g = grade(a); c.up.dataset.g = alive ? grade(b) : 'none'; } t.push(`${DOMAINS[c.k].name}: we ${grade(a)}${alive ? `, they ${grade(b)}` : ''}`); } t = `${t.join('. ')}. Compare our ways with theirs`; if (glass.t !== t) glass.setAttribute('aria-label', glass.t = t); }

    /* ---------- the tales: one beat is what is told together ---------- */

    const ours = make('div', 'tale us'), theirs = make('div', 'tale them'); ours.hidden = theirs.hidden = true; foot.insertBefore(ours, glass); app.layer.append(theirs); let beats = [], now = null, t = 0;
    for (const el of [ours, theirs]) { el.addEventListener('click', () => { if (now) t = 99; }); el.setAttribute('role', 'status'); }
    function put(el, n) { el.replaceChildren(icon(n.icon || 'star'), make('p', '', n.head ? make('b', '', `${n.head} `) : null, n.line)); el.dataset.tone = n.bad ? 'bad' : n.good ? 'good' : ''; el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }
    // An old answer that comes back begins with its name; that part is set apart.
    const line = n => { const x = n.bare ?? n.text, m = n.pair && /^(.+?(?:, since year \d+)?\.) (.+)$/.exec(x), q = m && ALL[n.pair], names = q && [q.a.w, q.b.w]; return m && names.some(w => m[1].startsWith(w)) ? { ...n, head: m[1], line: m[2] } : { ...n, line: x }; };
    function add(b) { b.long = Math.max(3.6, 1.6 + (words(b.us?.line) + words(b.us?.head) + words(b.them?.line) + words(b.them?.head)) * .25); beats.push(b); while (beats.length > 4) beats.splice(Math.max(0, beats.findIndex(x => !x.keep)), 1); }
    function begin() { now = beats.shift() || null; t = 0; ours.hidden = theirs.hidden = true; if (!now) return; now.step = 0; if (now.us) { put(ours, now.us); see(now.place, now.us); } else tell2(); }
    function tell2() { now.step = 1; if (now.them) { put(theirs, now.them); see(now.far ? `other:${now.far}` : now.both ? null : 'other', now.them); } }
    function see(place, n) { if (!place) return; if (!app.still && !kit.open && n) app.stage.look(place, { zoom: place === 'other' ? 1.25 : 1.4, seconds: 1.2 }); moved = true; const at = place; if (n.bad) stage().flare(at, 'smoke', 5); else if (n.good) shine(at); else if (n.pair) { shine(at, .6); if (!at.startsWith('other')) stage().flare(at, 'repair', 5); } }
    let moved = false; const shines = []; function shine(at, k = 1) { stage().glow(at, k, WARM); shines.push([at, 5]); }
    function home() { if (moved) { moved = false; stage().look(null, { seconds: 1.2 }); } }
    function clearBeats(all) { beats = all ? [] : beats.filter(b => b.keep); now = null; ours.hidden = theirs.hidden = true; home(); }

    /* ---------- boats: how things stand between the two ---------- */

    const cast = () => stage().K?.cast, spot = side => { const T = stage().towns?.[side]; return T?.plan.spots.boats; }, boats = [];
    function boat(to, look = 'canoe', n = 1, o = {}) { const c = cast(), a = spot(0), b = spot(1); if (!c?.boat || !a || !b || app.still) return; for (let i = 0; i < n; i++) { const [p, q] = to === 'them' ? [a, b] : [b, a], z = i * 1.3 - n * .5; c.boat('mirror', look, [[p.x + Math.sign(28 - p.x) * 1.2, p.z + z], [28, (p.z + q.z) / 2 + 1.4 + z], [q.x + Math.sign(28 - q.x) * 1.2, q.z + z]], { speed: .95 + i * .12, ...o }); } }
    let traffic = 4; function between(dt) {
        if (!there(s) || app.still || (traffic -= dt) > 0) return; const f = mood(s.other.feel), c = cast(); traffic = f === 'glad' ? 7 : 5; if (!c) return; const lurk = c.boats.filter(b => b.name === 'lurk' && !b.gone);
        if (f === 'hostile') { if (lurk.length < 3 && spot(0)) for (let i = lurk.length; i < 3; i++) c.boat('lurk', 'canoe', [[26.6, 24 + i * 5], [28.6, 30 + i * 5.5]], { speed: .7, stay: true, torch: i === 1, tint: [.34, .13, .12] }); } else { for (const b of lurk) b.gone = true; if (f === 'glad') boat(Math.random() < .6 ? 'us' : 'them', ['raft', 'river'][Math.floor(Math.random() * 2)]); }
    }
    let lit = ''; function lamps() { const f = there(s) ? mood(s.other.feel) : 'gone'; if (f === lit) return; lit = f; stage().glow('other:boats', f === 'glad' ? .4 : f === 'wary' ? .12 : 0, WARM); }
    // The bridge is not one of the things the stage knows: it is laid from the planks of the older game, across the river between the two landings.
    let laid = null; function bridge() { const R = stage().S?.[0]; if (!R || !stage().K?.trouble) return; const want = !!s.x.bridge && !!s.other; if (want === !!R.extra && laid === R) return; laid = R; R.extra = want ? (side, lot) => { for (let i = 0; i < 8; i++) lot('bridge', { v: s.era > 1 ? 2 : 1 }).add(24.5 + i, .16, 42.5, Math.PI / 2, 1.02, 1, 0, 0, 1, 1, 1, 0); } : null; stage().K.trouble.dirty = true; }

    // The mirror is turned round: it gets dark for a moment, and then we live over there, and the ruins stand opposite. The boats come from them.
    const dark = make('div', 'dark'); app.layer.append(dark); function turned() {
        app.hold('turned'); dark.classList.add('on'); setTimeout(() => { if (app.s !== s) return; lit = ''; laid = null; stage().show(s); stage().look('houses', { zoom: 1.15, seconds: .1 }); dark.classList.remove('on'); for (let i = 0; i < 5; i++) boat('us', 'canoe', 1, { speed: .8 + i * .09 }); setTimeout(() => { if (app.s !== s) return; app.hold('turned', false); moved = true; }, app.still ? 100 : 1500); }, app.still ? 60 : 650);
    }

    /* ---------- the two deeds ---------- */

    const deed = (cls, go) => { const label = make('span', 'label'), hint = make('span', 'hint'), b = button(`pick deed ${cls}`, make('span', 'says', label, hint), go); return { b, label, hint, set(l, h, off) { const k = l + h + off; if (b.k === k) return; b.k = k; label.textContent = l; hint.textContent = h; off ? b.setAttribute('aria-disabled', 'true') : b.removeAttribute('aria-disabled'); } }; };
    const years = n => { n = Math.max(1, Math.ceil(n)); return n === 1 ? 'next year' : `in ${n} years`; }, look = deed('look', () => { if (can('look')) { app.sound.play('choose'); app.act('look'); } else app.sound.play('bad'); }), offer = deed('offer', () => { if (Object.keys(OFFER).some(k => can(`offer.${k}`))) gifts(); else app.sound.play('bad'); }), dock = make('div', 'deeds2', look.b, offer.b), can = id => V.moves(s).some(m => m.id === id);
    function deeds() { if (!s.other) return kit.dock(null); const x = s.x, on = there(s); look.set(x.away ? `${x.away.name} is there` : on ? 'Look across' : 'Search the ruins', x.away ? 'back soon' : s.y < x.ready.look ? years(x.ready.look - s.y) : on ? 'hear the truth' : 'what did they leave?', !can('look')); const ok = Object.keys(OFFER).some(k => can(`offer.${k}`)); offer.set('Offer help', !on ? 'nobody is there' : s.y < x.ready.offer ? years(x.ready.offer - s.y) : 'something of ours', !ok); kit.dock(dock); }
    function gifts() {
        app.hold('mirror'); home(); const done = id => { app.hold('mirror', false); if (id !== 'none') app.act(id); else app.sound.play('tap'); kit.card(null); };
        kit.card({ id: 'gifts', cls: 'gifts', text: 'What do we send across?', picks: [...Object.keys(OFFER).map(k => ({ id: `offer.${k}`, label: OFFER[k].l, hint: OFFER[k].h, off: can(`offer.${k}`) ? '' : 'We have too little of that ourselves.' })), { id: 'none', label: 'Nothing now' }], pick: done });
    }

    /* ---------- two roads: our ways and theirs, side by side ---------- */

    let sheet = null; function roads() {
        if (sheet) return shut(); if (!s.other) return; app.sound.play('tap'); app.hold('roads'); ours.hidden = theirs.hidden = true; const o = s.other, ids = Object.keys(s.x.ways).filter(id => ALL[id] && !STRUCK[id] && o.ways[id]).slice(-6).reverse(), a = epithet(leanOf(o.ways)).join(', '), b = epithet(s.x.lean).join(', ');
        sheet = make('section', 'roads', make('div', 'row2 top', make('div', '', make('b', '', 'They'), make('span', '', a ? cap(a) : 'still a riddle')), make('div', '', make('b', '', 'We'), make('span', '', b ? cap(b) : 'still a riddle'))), make('ul', '', ids.map(id => make('li', 'row2', make('span', '', way(o.ways, id)), make('span', '', way(s.x.ways, id))))), button('btn quiet', 'Back to the river', shut)); sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Our ways and theirs'); app.layer.append(sheet); sheet.querySelector('button').focus({ preventScroll: true });
    }
    function shut() { if (!sheet) return; sheet.remove(); sheet = null; app.hold('roads', false); if (now) { ours.hidden = !now.us; theirs.hidden = !now.them || !now.step; } }

    /* ---------- what is new ---------- */

    function news(list) {
        let last = null; const at = {}; for (const n of list) if (n.type === 'pair') at[n.id] = n;
        if (list.some(n => n.type === 'pair' && n.n === -1 || n.type === 'meet' || n.type === 'swap' || n.type === 'turned')) clearBeats(true);
        for (const n of list) {
            if (n.type === 'note') {
                const l = line(n), P = n.pair && at[n.pair]; if (n.side === 'them' && last && !last.them && (n.pair ? last.pair === n.pair : last.us && !last.us.pair)) { last.them = l; last.far = P?.far; last.long = Math.max(4.2, last.long + words(l.line) * .27 + words(l.head) * .15); continue; }
                last = { pair: n.pair, place: P?.place, far: n.side === 'them' ? P?.far : null, keep: n.why || n.bad || n.named || n.turned || n.whole }; if (n.side === 'them') last.them = l; else last.us = l; add(last);
            } else if (n.type === 'mark' && n.id !== 'ruin' && !n.id.includes('.')) { last = null; add({ us: { icon: 'flag', line: `It stays standing: ${n.text}`, good: 1 }, keep: 1, both: 1 }); } else if (n.type === 'era') { add({ us: { icon: 'save', line: 'Saved. This is a good place to stop, if you like.' }, keep: 1 }); app.save(); last = null; }
            else if (n.type === 'turned') turned(); else if (n.type === 'boat') { if (n.kind === 'leave') boat('them', 'canoe', 3); else if (n.kind === 'raid') boat('us', 'canoe', 2, { tint: [.34, .13, .12] }); else if (n.kind === 'help') boat('us', 'river', 3); else boat(n.to, n.kind === 'look' ? 'canoe' : 'raft', n.kind === 'look' ? 1 : 2); }
            else if (n.type === 'swap') { boat('them', 'raft', 1); boat('us', 'raft', 1); app.sound.play('good'); } else if (n.type === 'farfall') { for (const k of ['houses', 'stores', 'temple']) stage().flare(`other:${k}`, 'smoke', 12); app.sound.play('fall'); } else if (n.type === 'farbegin') { stage().glow('other', 1, WARM); shines.push(['other', 8]); app.sound.play('begin'); }
            else if (n.type === 'crisis' && n.phase === 'here') { if (n.id === 'fire') stage().flare('other:houses', 'fire', 16); else if (n.id === 'raiders' || n.id === 'fever') stage().flare('other:houses', 'smoke', 14); } else if (n.type === 'named') app.sound.play('mark'); else if (n.type === 'glance') app.sound.play(n.now < 0 ? 'warn' : 'good');
        }
        if (!now) begin(); return true;
    }

    /* ---------- once a refresh, once a picture ---------- */

    let asked = null; const page = {
        refresh() {
            const q = V.asks(s); if (q && q.id !== asked) { asked = q.id; if (sheet) shut(); const stay = [now, ...beats].find(b => b?.them?.whole); clearBeats(true); if (stay) { stay.us = null; add(stay); begin(); } } if (!q) asked = null;
            if (q) app.ask({ ...q, cls: q.them ? 'from' : s.x.q.k === 'struck' ? 'now' : '' }); else app.ask(null); mirror(); deeds(); lamps(); bridge();
            const f = there(s) && mood(s.other.feel); if (f) kit.sign('other', { text: FEEL[f][0], icon: FEEL[f][1], tone: FEEL[f][2], name: `The far bank is ${f}. Compare our ways with theirs`, press: roads }, 'feel'); else kit.sign('other', null, 'feel');
        },
        frame(dt) {
            if (app.paused || sheet) return; if (s.ruin) { if (now || beats.length) clearBeats(true); return; } for (let i = shines.length; i--;) if ((shines[i][1] -= dt) < 0) { stage().glow(shines[i][0], 0); shines.splice(i, 1); lit = ''; } between(dt);
            if (!now) { if (beats.length) begin(); return; } t += dt; if (now.step === 0 && now.them && t > Math.min(2.6, now.long * .45)) tell2(); if (t > now.long) { if (beats.length) begin(); else { now = null; ours.hidden = theirs.hidden = true; } home(); }
        },
        tap(hit) { if (hit.other) roads(); }, news, close() { sheet?.remove(); sheet = null; for (const el of [glass, ours, theirs, dark]) el.remove(); app.hold('turned', false); kit.dock(null); const R = stage()?.S?.[0]; if (R) R.extra = null; }
    }; return page;
}
