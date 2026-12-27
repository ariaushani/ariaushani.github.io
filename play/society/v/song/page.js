// The page of the song: seven lines in three pairs and a last one, under the town. They stand small while time runs, and grow when an eighth one comes.
import { CRISES } from '../../core/words.js';
import { age, beside, feeds, harms, helps, hollow, key, line, loud, pip, rhymes, short, sign, spotOf, swaps, callable, tired, verse } from './rules.js';
import { createVoice } from './voice.js';

const DOM = ['economy', 'military', 'people', 'belief'], TELL = { join: 'spirit', hollow: 'person' };
export default function open(app, first) {
    const { kit, layer } = app, { make, button, icon } = kit, voice = createVoice(app), css = app.css(new URL('./page.css', import.meta.url)); void css;
    const box = make('div', 'song'), head = make('div', 'shead'), state = make('div', 'sstate'), grid = make('div', 'sgrid'), veil = button('sveil', '', () => { if (!s.x.q) toggle(true); }, 'Open the song'); const shut = button('sshut', 'Close', () => toggle(false)); box.append(shut, head, state, grid, veil);
    let s = first, wide = false, picked = null, moving = null, asked = null, shown = '', beat = 0, at = -1, said = new Set(), before = null, intro = app.still ? 7 : first.y < 1 ? 0 : 7, gone = false, looked = null, foot = null;
    const D = id => kit.domain(id), low = t => t[0].toLowerCase() + t.slice(1), signs = () => s.x.song.map(e => e && sign(e)), born = q => ({ ids: [q.verse], since: s.y, old: q.old || 0, proved: 0 });
    const isNew = () => s.x.q?.kind === 'new', c = () => s.crisis && s.crisis.phase !== 'after' ? s.crisis : null;

    /* ---------- one line of the song ---------- */

    const rings = n => { const k = Math.min(4, Math.floor(n / 25)), r = make('i', 'rings'); for (let i = 0; i < 4; i++) r.append(make('i', i < k ? 'f' : '')); return r; };
    function cell(e, i, open, fresh) {
        const d = D(sign(e)), k = c(), marks = make('span', 'marks', helps(e, k) ? make('span', 'mk help', icon(CRISES[k.id].icon)) : null, harms(e, k) ? make('span', 'mk harm', icon('warn')) : null, loud(s, e) ? make('span', 'mk loud', icon('sound')) : tired(s, e) ? make('span', 'mk', icon('moon')) : null);
        const b = make(open ? 'button' : 'div', `sline${hollow(s, e) ? ' hollow' : ''}${tired(s, e) ? ' tired' : ''}${fresh ? ' fresh' : ''}`, make('span', 'sg', icon(d.icon), rings(age(s, e))), make('span', 'words', open ? line(e) : short(e)), marks); b.style.setProperty('--c', d.colour); b.dataset.i = i; if (open) { b.type = 'button'; b.setAttribute('aria-pressed', String(picked === i)); b.setAttribute('aria-label', `${line(e)} ${about(e, i, fresh)}`); b.addEventListener('click', () => tapped(i)); if (picked === i) b.classList.add('on'); } return b;
    }
    const gives = e => { const f = Object.entries(feeds(e)), t = (k, v) => `${v >= 3 ? 'much ' : v < 2 ? 'a little ' : ''}${(D(k) || kit.mood(k)).name}`, up = f.filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]), down = f.filter(([, v]) => v < 0); return `Gives ${up.map(([k, v]) => t(k, v)).join(', ')}${down.length ? `. Costs ${down.map(([k]) => (D(k) || kit.mood(k)).name).join(', ')}` : ''}.`; };
    const old = e => { const a = age(s, e); return a < 2 ? 'New' : `${a} years old`; };
    function about(e, i, fresh) { const k = c(), t = [`${gives(e)} ${old(e)}${!fresh && rhymes(s.x.song, i) ? `, rhymes with ${low(short(s.x.song[beside(i)]))}` : ''}.`]; if (helps(e, k)) t.push('It helps against what is coming.'); if (harms(e, k)) t.push('It makes worse what is coming.'); if (hollow(s, e)) t.push('Hardly anybody does it any more.'); if (e.proved) t.push('It has carried them through before.'); return t.join(' '); }

    /* ---------- the whole song ---------- */

    function draw() {
        const q = s.x.q, open = wide || isNew(), song = s.x.song, targets = moving !== null ? swaps(s, moving).flat().filter(i => i !== moving) : null, free = song.findIndex(e => !e); box.classList.toggle('open', open); shut.hidden = !wide || isNew(); veil.hidden = open; veil.tabIndex = open ? -1 : 0; state.hidden = open; head.hidden = !open; box.closest('.foot')?.classList.toggle('asks', open || !!kit.open);
        const now = document.activeElement, focus = grid.contains(now) ? now.dataset.i : null, cells = song.map((e, i) => { if (!e) { const b = make(open ? 'button' : 'div', 'sline empty', make('span', 'sg'), make('span', 'words', open && isNew() ? 'Learn it here' : 'a free place')); b.dataset.i = i; if (open) { b.type = 'button'; if (isNew() && i === free) { b.classList.add('go'); b.addEventListener('click', () => answer('take', i)); } else b.disabled = true; } return b; } const b = cell(e, i, open); if (targets) b.classList.add(targets.includes(i) ? 'target' : i === moving ? 'on' : 'dim'); if (isNew() && free < 0 && !rhymes(song, i) && beside(i) >= 0 && song[beside(i)] && sign(song[beside(i)]) === verse(q.verse).sign) b.classList.add('here', i % 2 ? 'hr' : 'hl'); return b; });
        if (isNew()) cells.push(cell(born(q), 7, true, true)); else if (open) { const can = callable(s), b = button(`sline call${can && moving === null ? '' : ' dim'}`, [make('span', 'sg', icon('fire')), make('span', 'words', 'Invite singers', make('em', '', can ? 'costs Economy' : 'just been here'))], () => { if (!can) return kit.note('They have only just gone home.', { icon: 'fire', now: true }); toggle(false); app.act('call'); }); b.dataset.i = 7; cells.push(b); } else { const k = c(), n = k ? song.filter(e => e && helps(e, k)).length : 0; cells.push(make('div', `sline last${k ? n ? ' knows' : ' none' : ''}`, make('span', 'sg', icon(k ? CRISES[k.id].icon : 'more')), make('span', 'words', k ? n ? n > 1 ? `${n} verses help` : '1 verse helps' : 'No verse helps' : 'Sing, move, invite'))); }
        grid.replaceChildren(...cells); for (const i of [0, 2, 4]) if (rhymes(song, i)) { cells[i].classList.add('rl'); cells[i + 1].classList.add('rr'); const t = make('i', 'tie'); t.style.setProperty('--row', i / 2); grid.append(t); }
        if (focus !== null) grid.querySelector(`button[data-i="${focus}"]`)?.focus({ preventScroll: true }); if (at >= 0 && !open) cells[at]?.classList.add('sung'); if (intro < 7 && !open) cells.forEach((b, i) => { if (i > intro) b.classList.add('later'); }); if (open) top(q, song, free); else { head.replaceChildren(); mood(); } places(open);
    }
    function mood() { state.replaceChildren(...DOM.map(k => { const d = D(k), n = pip(s.d[k]), p = make('span', `st${n < 2 ? ' low' : ''}`, icon(d.icon), make('i', 'pips', [1, 2, 3, 4].map(i => make('i', i <= n ? 'f' : '')))); p.style.setProperty('--c', d.colour); p.setAttribute('role', 'img'); p.setAttribute('aria-label', `${d.name}: ${['breaking', 'weak', 'holding', 'well', 'strong'][n]}`); return p; })); }
    // Above the lines: who sings, or what goes with the line that was tapped.
    function top(q, song, free) {
        const e = picked === null ? null : picked === 7 ? isNew() ? born(q) : null : song[picked];
        if (moving !== null) { head.replaceChildren(make('div', 'stext', make('p', 'b', `Where to with "${low(short(song[moving]))}"?`), make('p', 'm', 'In the bright places it rhymes. Both verses lose 12 years.')), make('div', 'sdo', button('btn quiet', 'Stay', () => { moving = null; again(); }))); return; }
        if (isNew() && !e) { const say = q.old ? `${gives(born(q))} It is ${q.old} years old.` : gives(born(q)); head.replaceChildren(face(q.who), make('div', 'stext', make('p', '', q.text), make('p', 'm', say), s.x.let < 3 && free < 0 ? make('p', 'do', 'Tap the verse that is forgotten.') : free >= 0 ? make('p', 'do', 'There is a free place.') : null)); return; }
        if (isNew()) { const here = picked, mine = picked === 7, v = mine ? null : song[beside(picked)], r = v && sign(v) === verse(q.verse).sign, was = !mine && rhymes(song, picked); head.replaceChildren(make('div', 'stext', make('p', 'b', line(e)), make('p', 'm', `${gives(e)} ${old(e)}.${r && !was ? ` Here the new one rhymes with ${low(short(v))}.` : was && !r ? ` ${short(v)} loses its rhyme.` : was && r ? ' The new one rhymes here too.' : ''}${helps(e, c()) ? ' It helps now.' : ''}${hollow(s, e) ? ' Hollow here.' : ''}`)), make('div', 'sdo', button('btn', mine ? 'Send it on' : 'Forget it', () => answer(mine ? free >= 0 ? 'leave' : 'forget:new' : `forget:${key(e)}`, here)))); return; }
        if (!e) { const k = c()?.phase === 'told' ? c() : null, good = k && song.find(e => e && helps(e, k)); head.replaceChildren(make('div', 'stext', make('p', 'b', k ? CRISES[k.id].name : 'What this people knows'), make('p', 'm', k ? good ? `${short(good)} helps against it. Sung aloud, it helps more.` : 'No verse helps against it. Invite singers, and one may come.' : 'Two with the same sign, side by side, rhyme and grow stronger. The squares are its years.'))); return; }
        const can = !tired(s, e) && !(s.x.loud && s.y < s.x.loud.until), to = swaps(s, picked).length, no = (t, i) => () => kit.note(t, { icon: i, now: true }), sing = button(`btn${can ? '' : ' off'}`, 'Sing aloud', can ? () => { toggle(false); app.act(`sing:${key(e)}`); } : no(tired(s, e) ? 'They are hoarse from this one. Let it rest.' : 'One verse at a time is loud enough.', 'sound')), move = button(`btn quiet${to ? '' : ' off'}`, 'Move', to ? () => { moving = picked; picked = null; again(); } : no('No other place would rhyme now.', 'spirit'));
        for (const [b, on] of [[sing, can], [move, to]]) if (!on) b.setAttribute('aria-disabled', 'true'); head.replaceChildren(make('div', 'stext', make('p', 'b', line(e)), make('p', 'm', `${about(e, picked)}`)), make('div', 'sdo two', sing, move));
    }
    const faces = new Map(), portrait = w => { if (!faces.has(w.seed)) { if (faces.size > 12) faces.clear(); faces.set(w.seed, kit.face(w)); } return faces.get(w.seed); }, face = w => w ? make('span', 'who', portrait(w)) : null;

    /* ---------- what one can tap ---------- */

    function tapped(i) {
        app.sound.play('tap'); if (moving !== null) { if (i === moving) moving = null; else { const p = swaps(s, moving).find(([a, b]) => a === i || b === i); if (!p) return; moving = null; toggle(false); app.act(`swap:${p[0]}:${p[1]}`); return; } } else picked = picked === i ? null : i;
        const e = picked === null ? null : picked === 7 ? isNew() ? born(s.x.q) : null : s.x.song[picked]; if (e) voice.sing(Math.min(6, i), sign(e), { long: .7, loud: .1 }); again(); if (picked !== null) box.querySelector('.sdo .btn')?.focus({ preventScroll: true }); look(e ? spotOf(e) : null);
    }
    const look = spot => { if (spot === looked) return; looked = spot; app.stage?.look?.(spot, spot ? { zoom: 1.35 } : {}); };
    function toggle(on) { if (on && (kit.open || app.paused || kit.plate)) return; wide = on; picked = moving = null; app.hold('song', on); if (on) app.sound.play('page'); look(null); again(); if (on) grid.querySelector('button')?.focus({ preventScroll: true }); }
    function answer(id, i) { if (gone || !isNew() || i < 7 && id !== 'take' && !s.x.song[i]) return; app.sound.play('choose'); before = [...grid.querySelectorAll('.sline')].map(b => b.getBoundingClientRect()); const was = signs(); picked = null; const left = i < 7 && id.startsWith('forget:') && id !== 'forget:new' ? { i, words: line(s.x.song[i]), sign: was[i] } : null; app.act(id); if (left) { voice.lose(left.i, left.sign, was); voice.gain(left.i, sign(s.x.song[left.i])); fly(left); } else if (id === 'take') voice.gain(i, sign(s.x.song[i])); look(null); }
    // What is forgotten rises over the town and fades; what is new goes to its place.
    function fly({ i, words, sign: k }) { if (app.still || !before[i]) return; const r = before[i], g = make('p', 'sgone', icon(D(k).icon), words); g.style.left = `${r.left + 8}px`; g.style.top = `${r.top - 60}px`; layer.append(g); setTimeout(() => g.remove(), 2600); }
    const again = () => { shown = ''; refresh(s); };

    /* ---------- signs in the town: where every verse lives ---------- */

    function places(open) {
        const list = open && moving === null ? s.x.song.map((e, i) => [e, i]).filter(([e]) => e) : [], use = new Set(); for (const [e, i] of list) { const id = `v${i}`; if (picked !== null && picked !== i) continue; use.add(id); kit.sign(spotOf(e), { id, icon: D(sign(e)).icon, text: picked === i ? short(e) : '', tone: picked === i ? 'fire' : '' }); }
        if (isNew() && picked === 7) { const e = born(s.x.q); use.add('v7'); kit.sign(spotOf(e), { id: 'v7', icon: D(sign(e)).icon, text: short(e), tone: 'fire' }); } for (const id of said) if (!use.has(id)) kit.sign('', null, id); said = use;
    }
    let hung = []; const hang = (spot, o, seconds) => { const id = `t${spot}`; kit.sign(spot, { ...o, id }); hung = hung.filter(h => h.id !== id); hung.push({ id, left: seconds }); };
    // A place is as warm as the verses that keep it alive.
    const warm = new Map(); function glow() { const now = new Map(); for (const e of s.x.song) if (e && !hollow(s, e)) now.set(spotOf(e), Math.min(1, (now.get(spotOf(e)) || 0) + (loud(s, e) ? .9 : tired(s, e) ? .15 : .28 + age(s, e) / 500))); for (const k of new Set([...warm.keys(), ...now.keys()])) { const v = Math.round((now.get(k) || 0) * 20) / 20; if (warm.get(k) !== v) { warm.set(k, v); app.stage?.glow?.(k, v); } } }

    function refresh(now) {
        s = now; const q = s.x.q; if (q && !isNew()) { if (wide) { wide = false; app.hold('song', false); } picked = moving = null; const a = app.V.asks(s), v = q.verse || q.key?.split('+')[0] || q.lost; app.ask(a, { who: portrait(q.who), name: q.kind === 'recall' ? null : q.who.name, at: v ? verse(v)?.spot : null }); }
        else if (kit.open?.o.asked) app.ask(null); if (isNew() && asked !== q.id) { asked = q.id; wide = false; app.hold('song', false); picked = moving = null; app.sound.play('page'); if (!app.still) { box.classList.remove('comes'); void box.offsetWidth; box.classList.add('comes'); } kit.tell(`${q.text} ${verse(q.verse).line}`); setTimeout(() => { if (!gone && isNew() && picked === null) grid.querySelector('[data-i="7"]')?.scrollIntoView?.({ block: 'nearest' }); }, 60); }
        const k = c(), view = JSON.stringify([s.x.song.map(e => e && [e.ids, Math.min(4, age(s, e) / 25 | 0), wide || q ? age(s, e) : 0, loud(s, e), tired(s, e), hollow(s, e), e.proved]), q?.id, wide, picked, moving, k?.id, DOM.map(d => pip(s.d[d])), !!kit.open, wide && callable(s), app.wide, Math.min(intro, 7), s.x.let < 3]); if (view !== shown) { shown = view; draw(); app.measure(); } kit.dock(box); if (!foot) { foot = box.closest('.foot'); foot?.classList.add('ofsong'); } glow();
    }
    refresh(first); const keys = e => { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || kit.plate || kit.open || app.paused) return; if (/^[1-8]$/.test(e.key) && (wide || isNew())) { e.preventDefault(); grid.querySelector(`button[data-i="${+e.key - 1}"]`)?.click(); } else if ((e.key === 's' || e.key === 'Enter' && e.target === document.body) && !wide && !isNew()) { e.preventDefault(); toggle(true); } else if (e.key === 'Escape' && (wide || picked !== null)) { e.preventDefault(); e.stopImmediatePropagation(); if (picked !== null || moving !== null) { picked = moving = null; look(null); again(); } else toggle(false); } }; addEventListener('keydown', keys, true);

    return {
        refresh,
        frame(dt) {
            for (const h of hung) if ((h.left -= dt) <= 0) kit.sign('', null, h.id); hung = hung.filter(h => h.left > 0); if (!app.runs) return;
            // The song goes round, one line after the other, very softly.
            if ((beat += dt) > (intro < 7 ? .8 : 2.4)) { beat = 0; if (intro < 7) { const e = s.x.song[intro]; if (e) voice.sing(intro, sign(e), { long: 1, loud: .1 }); at = intro++; shown = ''; refresh(s); return; } const was = at; for (let n = 0; n < 7; n++) { at = (at + 1) % 7; if (s.x.song[at]) break; } const all = grid.children; all[was]?.classList.remove('sung'); all[at]?.classList.add('sung'); const e = s.x.song[at]; if (e) voice.sing(at, sign(e), { long: 1.1, loud: loud(s, e) ? .12 : tired(s, e) ? .015 : .035 }); }
        },
        // A tap into the town closes the song again.
        tap() { if (picked !== null || moving !== null) { picked = moving = null; look(null); again(); } else if (wide) toggle(false); },
        news(list) {
            const st = app.stage; for (const n of list) {
                if (n.type === 'lost') { st?.flare?.(n.spot, n.relief ? 'cheer' : 'dust'); hang(n.spot, { icon: n.relief ? 'check' : 'sad', text: low(n.short), tone: n.relief ? 'good' : 'bad' }, 7); if (!n.relief && n.age >= 40) st?.flare?.(n.spot, 'dark', 3); st?.run?.({ from: n.spot, to: 'houses', n: 3, kind: 'builder', seconds: 4 }); }
                if (n.type === 'learnt') { st?.run?.({ from: 'fire', to: n.spot, n: 4, kind: 'builder', seconds: 3 }); setTimeout(() => { if (!gone) st?.flare?.(n.spot, 'repair', 4); }, app.still ? 0 : 1600); }
                if (n.type === 'joined') st?.flare?.('fire', 'cheer'); if (n.type === 'loud') { st?.flare?.(n.spot, 'cheer'); st?.flare?.('fire', 'crowd', 6); const i = s.x.song.findIndex(e => e && key(e) === n.key); voice.all(signs(), i); } if (n.type === 'recalled') st?.flare?.('fire', 'cheer'); if (n.type === 'swapped') voice.round(signs());
                if (n.type === 'shine' && n.keys.length) { box.classList.add('shines'); setTimeout(() => box.classList.remove('shines'), 6000); voice.round(signs()); for (const k of n.keys) { const e = s.x.song.find(e => e && key(e) === k); if (e) { hang(spotOf(e), { icon: D(sign(e)).icon, text: short(e), tone: 'good' }, 6); st?.run?.({ from: 'houses', to: spotOf(e), n: 5, kind: 'builder', seconds: 3 }); } } }
                if (n.type === 'felt') { st?.flare?.(n.spot, n.bad ? 'dust' : 'cheer'); if (n.bad) hang(n.spot, { icon: 'sad', tone: 'bad' }, 6); }
            } shown = '';
        },
        close() { gone = true; foot?.classList.remove('ofsong'); removeEventListener('keydown', keys, true); voice.close(); app.hold('song', false); for (const k of warm.keys()) app.stage?.glow?.(k, 0); for (const id of [...said, ...hung.map(h => h.id)]) kit.sign('', null, id); app.stage?.look?.(null, {}); }
    };
}
