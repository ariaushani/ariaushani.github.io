// The Storm on the page: rings over the places where trouble is, a card with two answers, the crews and the call at the bottom. Light at the edge and a heartbeat carry the tension.
import { KINDS, PLACES, banned, holds, lasts, mood, phase, place, text, way, work } from './rules.js';

const SHORT = { wells: 'wells', market: 'market', houses: 'lanes', fields: 'fields', stores: 'stores', boats: 'boats', gate: 'gate', temple: 'temple', court: 'fire', healers: 'healers', school: 'school' };
const WHO = { soft: 'healer', hard: 'guard' }, SEEN = { quarrel: 'crowd', hunger: 'crowd', grief: 'crowd', strike: 'crowd', stranger: 'crowd', smoke: 'smoke', raid: 'crowd', crack: 'dust', rumour: 'crowd' }, NUMBER = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'last'];

export default function open(app, first) {
    const { kit, stage, sound } = app, { make, button, icon } = kit; app.css(new URL('./page.css', import.meta.url)); app.speed = 1;
    const air = make('div', 'sv-air'), hit = make('div', 'sv-hit'), stems = make('div'), signs = make('div'), words = make('div'), title = make('p', 'sv-name', make('span')), root = make('div', 'sv', air, stems, words, signs, hit, title); app.layer.append(root);
    const seen = new Map(), wordsUp = []; let picked = null, placing = null, heard = 0, titled = 0, closed = false, glows = new Set(), lastTick = first.t, part = 0;

    /* ---------- sound: never two at once, and a heartbeat of its own ---------- */

    const ring = (name, much = .35) => { const t = performance.now() / 1000; if (t - heard < much) return; heard = t; sound.play(name); };
    let ears = null, beatAt = 0; const beat = dt => {
        const s = app.s, p = tension(s); if (!app.runs || p < .12 || !app.settings.noises) { beatAt = .2; return; } if ((beatAt -= dt) > 0) return; beatAt = 1.25 - p * .7;
        try { ears ||= new (window.AudioContext || window.webkitAudioContext)(); if (ears.state !== 'running') { ears.resume?.(); return; } for (const [at, k] of [[0, 1], [.16, .6]]) { const o = ears.createOscillator(), g = ears.createGain(), t = ears.currentTime + at; o.frequency.setValueAtTime(74, t); o.frequency.exponentialRampToValueAtTime(38, t + .14); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime((.05 + p * .17) * k, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .2); o.connect(g).connect(ears.destination); o.start(t); o.stop(t + .24); } } catch { /* no sound here */ }
    };
    const tension = s => { const x = s.x; if (x.quiet || x.ask || x.done) return 0; let n = 0; for (const T of x.list) n += (T.crew === null ? 1 : .45) * T.size + (T.crew === null && T.left < 6 ? .7 : 0); return Math.min(1, n / 9); };

    /* ---------- the rings ---------- */

    const NS = 'http://www.w3.org/2000/svg', circle = (r, cls) => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', 28); c.setAttribute('cy', 28); c.setAttribute('r', r); c.setAttribute('pathLength', 100); c.setAttribute('class', cls); return c; };
    function hang(T) {
        const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 56 56'); svg.setAttribute('class', 'ring'); svg.setAttribute('aria-hidden', 'true'); svg.append(circle(25, 'bed'), circle(25, 'run'), circle(20, 'job')); const no = [1, 2, 3, 4, 5, 6, 7, 8, 9].find(n => ![...seen.values()].some(o => o.no === n)), tag = make('i', 'tag');
        const el = button('sv-t in', [svg, icon(KINDS[T.kind].icon), make('i', 'pips', make('i'), make('i'), make('i')), tag, make('i', 'no', `${no}`)], () => { if (el.classList.contains('out')) return; sound.play('tap'); show(T.id); }), stem = make('i', 'sv-stem'); el.style.translate = '-200px 0'; signs.append(el); stems.append(stem); const o = { T, el, stem, tag, no, x: null, y: 0, ax: 0, ay: 0, went: 0, flare: 0 }; seen.set(T.id, o); return o;
    }
    function drop(o, bad) { seen.delete(o.T.id); o.el.classList.add('out'); if (bad) o.el.classList.add('bad'); o.stem.remove(); setTimeout(() => o.el.remove(), app.still ? 0 : 320); if (picked === o.T.id) shut(); }
    const set = (o, k, v) => { if (o[`_${k}`] === v) return; o[`_${k}`] = v; if (k[0] === '-') o.el.style.setProperty(k, v); else if (k === 'icon') o.el.replaceChild(icon(v), o.el.querySelector('.ic')); else if (k === 'size') o.el.dataset.size = v; else if (k === 'tag') o.tag.textContent = v; else if (k === 'name') o.el.setAttribute('aria-label', v); else o.el.classList.toggle(k, v); };
    function rings(s) {
        const x = s.x, list = x.quiet || x.ask || x.done ? [] : x.list; for (const o of [...seen.values()]) if (!list.includes(o.T)) { const T = list.find(T => T.id === o.T.id); if (T) o.T = T; else drop(o, o.bad); }
        const top = list.filter(T => T.crew === null && !T.how).sort((a, b) => b.size - a.size || a.left - b.left)[0];
        for (const T of list) {
            const o = seen.get(T.id) || hang(T), c = x.crews[T.crew], K = KINDS[T.kind], there = c && c.go <= 0; if (c && !o.whole) o.whole = c.go + c.work; if (!c) o.whole = 0;
            set(o, 'size', T.size); set(o, '--k', Math.max(0, T.left / T.full).toFixed(3)); set(o, 'first', T === top); set(o, 'late', T.crew === null && T.left < 6); set(o, 'work', !!c); set(o, 'runs', !!c && (!there || K.nature === 'fast' && T.how === 'soft' && c.wait !== T.at)); set(o, '--w', c ? Math.min(1, Math.max(.03, 1 - (c.go + c.work) / o.whole)).toFixed(3) : '0'); set(o, 'icon', there ? T.how === 'hard' ? 'guard' : 'spirits' : K.icon); set(o, 'tag', c ? '' : T.how ? 'waits' : T.y ? `year ${T.y}` : ''); set(o, 'open', picked === T.id);
            set(o, 'name', `${place(T)}: ${K.name}. ${c ? 'A crew is on it.' : `Holds for about ${Math.max(5, Math.round(holds(s, T) / 5) * 5)} seconds.`}`);
        }
    }
    // Rings keep apart, stay in what is free of the town, and a thread shows where they belong.
    function settle(dt) {
        const F = app.free, all = [...seen.values()], R = 60, l = F.left + 32, r = F.left + F.w - 32, t = F.top + 34, b = F.top + F.h - 34; if (!all.length) return;
        for (const o of all) { const q = stage.at(o.T.at); o.ax = q.x; o.ay = q.y; o.tx = q.x; o.ty = q.y - 40; o.tx = Math.min(r, Math.max(l, o.tx)); o.ty = Math.min(b, Math.max(t, o.ty)); }
        for (let n = 0; n < 24; n++) { let moved = false; for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const p = all[i], q = all[j]; let dx = q.tx - p.tx, dy = q.ty - p.ty; const d = Math.hypot(dx, dy); if (d >= R) continue; if (d < 1) { dx = 1; dy = p.T.id < q.T.id ? .4 : -.4; } const k = (R - d) / 2 / (Math.hypot(dx, dy) || 1); p.tx -= dx * k; p.ty -= dy * k; q.tx += dx * k; q.ty += dy * k; moved = true; } for (const o of all) { o.tx = Math.min(r, Math.max(l, o.tx)); o.ty = Math.min(b, Math.max(t, o.ty)); } if (!moved) break; }
        const k = app.still ? 1 : 1 - Math.exp(-dt * 9); for (const o of all) { if (o.x === null) { o.x = o.tx; o.y = o.ty; } o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k; const m = `${o.x.toFixed(1)}px ${o.y.toFixed(1)}px`; if (o.m !== m) { o.m = m; o.el.style.translate = m; /* not transform: the pulse would multiply it */ } const dx = o.ax - o.x, dy = o.ay - o.y, d = Math.hypot(dx, dy), len = d - 28, w = len < 4 ? 'scale(0)' : `translate(${(o.x + dx / d * 28).toFixed(1)}px,${(o.y + dy / d * 28).toFixed(1)}px) rotate(${(Math.atan2(dy, dx) - Math.PI / 2).toFixed(3)}rad)`; if (o.w !== w) { o.w = w; o.stem.style.transform = w; o.stem.style.height = `${Math.max(1, len).toFixed(0)}px`; } }
    }

    // The town stands still while cards come and go: what is open at the bottom does not move it, except in the calm.
    let was = null; function steady(s) { const F = app.free, k = `${F.top} ${F.bottom} ${F.left} ${F.right} ${innerWidth} ${innerHeight} ${!!s.x.ask}`; if (k === was) return; was = k; if (s.x.ask || app.wide || kit.plate) return stage.inset({ top: F.top, bottom: F.bottom, left: F.left, right: F.right }); stage.inset({ top: Math.max(84, F.top), bottom: 150, left: 0, right: 0 }); }

    /* ---------- the two answers ---------- */

    const seconds = n => `${n} ${n === 1 ? 'second' : 'seconds'}`; let card = null, bar = null, as = '';
    function shut() { picked = null; app.speed = 1; if (card && !card.gone) card.close(); card = bar = null; as = ''; }
    function show(id) {
        const s = app.s, x = s.x, T = x.list.find(T => T.id === id); if (!T || x.ask) return shut(); stop(); const K = KINDS[T.kind], c = x.crews[T.crew], again = `${id}${T.size}${T.crew}${T.how}`; if (picked === id && as === again) return shut(); picked = id; as = again; app.speed = .5; let picks;
        if (c) picks = T.how === 'hard' ? null : [{ id: 'let', label: 'Let them finish', hint: `${seconds(lasts(s, T, 'soft'))} more.` }, { id: `hard:${id}`, label: 'End it now', hint: banned(s, T) ? null : `${seconds(lasts(s, T, 'hard'))}. ${K.hh}`, off: banned(s, T) ? 'Nobody is beaten here. It is cut into the stone.' : undefined }];
        else picks = [{ id: `gently:${id}`, label: K.soft, hint: `${seconds(lasts(s, T, 'soft'))}. ${K.sh}` }, { id: `hard:${id}`, label: K.hard, hint: banned(s, T) ? 'Not here. It is the law.' : `${seconds(lasts(s, T, 'hard'))}. ${K.hh}`, off: banned(s, T) ? 'Nobody is beaten here. It is cut into the stone.' : undefined }];
        if (!picks) { shut(); return kit.note(`${c.n}'s crew is there, with sticks.`, { icon: 'guard', now: true }); }
        card = kit.card({ id: `t${again}`, small: true, cls: 'sv-card', title: T.late ? `${place(T)}. Nobody told you.` : `${place(T)}: ${K.name.toLowerCase()}`, text: text(T), picks, pick: p => { picked = null; app.speed = 1; card = null; if (p !== 'let') app.act(p); else app.act('look'); } }); bar = make('i', 'sv-bar'); card.prepend(bar); card.querySelectorAll('.pick').forEach((b, i) => { if (!b._i) { b._i = 1; b.querySelector('.label').prepend(icon(i ? 'guard' : 'spirits')); } });
    }

    /* ---------- the crews and the call ---------- */

    const posts = new Set(), chips = [], call = button('sv-call', [make('b', '', 'Call all'), make('span', '', 'once')], () => { const s = app.s; if (s.x.called) return kit.note('Once in a storm. They have to sleep as well.', { icon: 'people', now: true }); if (!s.x.list.length) return kit.note('There is nothing to come for.', { icon: 'people', now: true }); stop(); shut(); const m = app.V.moves(s).find(m => m.id === 'call'); if (!m) return; app.speed = .5; card = kit.card({ id: 'call', small: true, title: 'Call everyone out?', text: 'All of it ends now. It works once in a storm.', picks: [{ id: 'call', label: 'Call them all', hint: m.hint.split('. ').pop() }, { id: 'no', label: 'Not yet', hint: 'The crews go on alone.' }], pick: p => { app.speed = 1; card = null; if (p === 'call') app.act('call'); } }); }, 'Call everyone out, once in a storm'), dock = make('div', 'sv-dock');
    const put = (e, k, v) => { if (e[`_${k}`] === v) return; e[`_${k}`] = v; if (k === 'a') e.children[0].textContent = v; else if (k === 'b') e.children[1].textContent = v; else if (k === '--k') e.style.setProperty(k, v); else if (k === 'name') e.setAttribute('aria-label', v); else if (k === 'off') v ? e.setAttribute('aria-disabled', 'true') : e.removeAttribute('aria-disabled'); else e.classList.toggle(k, v); };
    function crews(s) {
        const x = s.x; while (chips.length < x.crews.length) { const i = chips.length, b = button('sv-crew', [make('b'), make('span')], () => post(i)); chips.push(b); dock.replaceChildren(...chips, call); }
        x.crews.forEach((c, i) => { const b = chips[i], busy = c.job !== null, T = busy && x.list.find(T => T.id === c.job); if (busy && !b.whole) b.whole = c.go + c.work; if (!busy) b.whole = 0; put(b, 'a', c.n); put(b, 'b', busy && T ? SHORT[T.at] : c.wait ? `${SHORT[c.wait]}` : 'free'); put(b, 'free', !busy); put(b, 'busy', busy); put(b, 'hard', busy && T?.how === 'hard'); put(b, 'on', placing === i); put(b, '--k', busy ? Math.min(1, 1 - (c.go + c.work) / b.whole).toFixed(3) : c.wait ? '1' : '0'); put(b, 'name', busy && T ? `${c.n}'s crew is busy at ${PLACES[T.at][1]}` : `${c.n}'s crew is free${c.wait ? `, and waits at ${PLACES[c.wait][1]}` : ''}. Send it somewhere to wait`); });
        for (const p of Object.keys(SHORT)) { const c = placing === null && !x.ask && !x.quiet && x.crews.find(c => c.wait === p && c.job === null), on = !!c && !x.list.some(T => T.at === p); if (posts.has(p) === on) continue; on ? (posts.add(p), kit.sign(p, { icon: 'flag', tone: 'good', name: `${c.n}'s crew waits at ${PLACES[p][1]}` }, `wait-${p}`)) : (posts.delete(p), kit.sign(p, null, `wait-${p}`)); }
        put(call, 'off', x.called); put(call, 'b', x.called ? 'used' : 'once');
    }
    // A free crew can be put somewhere beforehand: tap it, then a place.
    function stop() { if (placing === null) return; placing = null; for (const p of Object.keys(SHORT)) kit.sign(p, null, `post-${p}`); }
    function post(i) {
        const s = app.s, x = s.x, c = x.crews[i]; if (placing === i) return stop(); stop(); shut(); if (!c || x.ask || x.quiet) return; if (c.job !== null) { const T = x.list.find(T => T.id === c.job); if (T) show(T.id); return; } sound.play('tap');
        const can = app.V.moves(s).filter(m => m.id.startsWith('wait:')).map(m => m.id.slice(5)), hot = app.V.wave(s).at, up = []; for (const p of [...hot, ...can].filter((p, j, all) => can.includes(p) && all.indexOf(p) === j)) { const q = stage.at(p); if (!q.seen || up.some(o => Math.abs(o.x - q.x) < 74 && Math.abs(o.y - q.y) < 44)) continue; up.push({ x: q.x, y: q.y }); kit.sign(p, { text: SHORT[p], icon: hot.includes(p) ? 'eye' : 'flag', tone: hot.includes(p) ? 'fire' : '', name: `Wait at ${PLACES[p][1]}`, press: () => go(p) }, `post-${p}`); }
        if (!up.length) return; placing = i; kit.note(`Where shall ${c.n}'s crew wait? Tap a place.`, { icon: 'eye', now: true, seconds: 4 }); crews(s);
    }
    const go = p => { const i = placing; stop(); app.act(`wait:${p}:${i}`); };

    /* ---------- news ---------- */

    const TONE = { soft: 'good', hard: 'hard' };
    function say(n) { const w = make('p', 'sv-word', n.text); w.dataset.tone = n.bad ? 'bad' : TONE[n.how] || 'good'; words.append(w); const o = { w, at: n.at, left: 1.5 + n.text.length * .042, h: w.offsetHeight, wide: w.offsetWidth }; wordsUp.push(o); if (wordsUp.length > 2) { const old = wordsUp.shift(); old.w.remove(); } float(o); kit.tell(n.text); }
    // Beside its place, where no ring and no other word is; it looks for a new one only when the old one is no longer good.
    const TRY = [[0, 12], [0, 34], [0, -66], [70, 12], [-70, 12], [0, 62], [0, -104], [110, 40], [-110, 40], [0, 96], [0, 130]];
    function float(o) {
        const q = stage.at(o.at), F = app.free, put = ([dx, dy]) => [Math.min(F.left + F.w - o.wide - 8, Math.max(F.left + 8, q.x - o.wide / 2 + dx)), Math.min(F.top + F.h - o.h - 6, Math.max(F.top + 6, q.y + dy))], over = ([x, y]) => { let n = 0; for (const p of wordsUp) if (p !== o && p.y !== undefined && x < p.x + p.wide + 4 && x + o.wide + 4 > p.x && y < p.y + p.h + 4 && y + o.h + 4 > p.y) n += 3; for (const g of seen.values()) if (g.x !== null) { const dx = Math.max(x - g.x, 0, g.x - x - o.wide), dy = Math.max(y - g.y, 0, g.y - y - o.h); if (Math.hypot(dx, dy) < 30) n += 1; } return n; };
        let at = put(o.pick || TRY[0]), n = over(at); if (n) for (const t of TRY) { const p = put(t), m = over(p); if (m < n) { n = m; at = p; o.pick = t; if (!m) break; } } [o.x, o.y] = at; const m = `translate(${at[0].toFixed(0)}px,${at[1].toFixed(0)}px)`; if (o.m !== m) { o.m = m; o.w.style.transform = m; }
    }
    function news(list) {
        const s = app.s, hard = list.some(n => n.type === 'crisis' && (n.phase !== 'after' || !n.well));
        for (const n of list) {
            if (n.type === 'note') { if (n.forecast) kit.note(n.text, { icon: 'eye', tone: 'warn', seconds: 6 }); else if (n.small && n.at) say(n); else kit.note(n.text, { icon: n.icon, tone: n.tone || (hard ? 'warn' : '') }); }
            else if (n.type === 'mark' && n.id !== 'ruin') { /* the card has just said it; the mark stands in the town */ }
            else if (n.type === 'era') { app.save(); kit.note('Saved. You can stop here and go on later.', { icon: 'save', tone: 'good', seconds: 5 }); }
            else if (n.type === 'again') { shut(); stop(); }
            else if (n.type !== 'storm') continue;
            const o = seen.get(n.id), at = n.at;
            if (n.ev === 'new') { if (SEEN[n.kind] && at) stage.flare(at, SEEN[n.kind], n.kind === 'smoke' ? 24 : 16); ring(n.size > 1 ? 'warn' : 'page', .8); }
            else if (n.ev === 'go') stage.run({ from: n.from, to: at, n: 3, kind: WHO[n.how], seconds: n.seconds / (s.x.slow ? .6 : 1) });
            else if (n.ev === 'post') stage.run({ from: n.from, to: at, n: 3, kind: 'guard', seconds: n.seconds });
            else if (n.ev === 'grow') { ring('warn'); if (n.kind === 'smoke' || n.kind === 'raid' && n.size === 3) stage.flare(at, 'fire', 14); else if (n.size === 3) stage.flare(at, 'crowd', 12); if (o) { o.el.classList.remove('in'); void o.el.offsetWidth; o.el.classList.add('in'); } }
            else if (n.ev === 'ends') { if (n.how === 'none') { if (o) o.bad = true; } else if (n.how === 'soft') { stage.flare(at, n.kind === 'crack' || n.kind === 'smoke' ? 'repair' : 'cheer'); if (!n.called) ring('good', .5); } else { stage.flare(at, 'dust'); ring('choose', .5); } }
            else if (n.ev === 'lost') { if (o) o.bad = true; ring('bad', 0); stage.flare(at, n.kind === 'smoke' || n.kind === 'raid' ? 'fire' : 'dark', 7); hit.classList.remove('on'); void hit.offsetWidth; hit.classList.add('on'); }
            else if (n.ev === 'burst') { ring('bad', 0); stage.flare(at, 'dust'); } else if (n.ev === 'help' || n.ev === 'friend') { ring('mark', 0); stage.flare('court', 'cheer'); }
            else if (n.ev === 'call') { ring('mark', 0); for (const p of ['houses', 'market', 'temple']) stage.run({ from: 'court', to: p, n: 5, kind: 'builder', seconds: 3 }); stage.flare('court', 'cheer'); }
            else if (n.ev === 'silence') { stop(); shut(); ring('ease', 0); for (const o of wordsUp.splice(0)) o.w.remove(); }
            else if (n.ev === 'soon' && at) stage.glow(at, .8, '#cdaef0');
        }
        return true;
    }

    /* ---------- the calm ---------- */

    function calm(s) {
        const q = app.V.asks(s); if (!q) { app.ask(null); return; } stop(); if (card && card.o?.small) shut(); const c = q.count, part = `${c.soft} gently, ${c.hard} hard, ${c.alone} left alone.`;
        const el = app.ask({ ...q, picks: q.picks.map(p => ({ id: p.id, label: p.label, hint: p.hint })) }, { aside: s.x.fear >= 17 ? `${part} ${mood(s)}` : part }); return el;
    }
    const lights = s => { const now = new Map(); for (const T of s.x.quiet || s.x.ask ? [] : s.x.list) now.set(T.at, T.crew !== null && T.how === 'soft' ? [.5, '#ffd9a0'] : [.35 + T.size * .2, T.size > 1 ? '#ff6a2a' : '#ffb347']); for (const [p, [k, ink]] of now) stage.glow(p, k, ink); for (const p of glows) if (!now.has(p)) stage.glow(p, 0); glows = new Set(now.keys()); };
    // Slower: a row in the menu of the game, and it says so once to whoever is late in the first storm.
    function row2() { const m = kit.plate; if (!m?.classList.contains('menu') || m.querySelector('.sv-slow')) return; const rows = m.querySelector('.rows'); if (!rows || !rows.querySelector('.toggle')) return; const b = button('row toggle sv-slow', [make('span', '', 'Slower, without a penalty'), make('i')], () => { app.V.act(app.s, app.s.x.slow ? 'faster' : 'slower'); b.setAttribute('aria-checked', String(app.s.x.slow)); app.save(); }); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(!!app.s.x.slow)); rows.insertBefore(b, rows.querySelector('.toggle')); }
    let told = first.x.grew[2] > 0; const hint = s => { if (!told && s.x.wave < 2 && s.x.grew[2] > 0) { told = true; kit.note('Too fast? The menu has a slower speed.', { icon: 'pause', seconds: 6 }); } };
    const keys = e => { if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || app.paused || !app.V || kit.plate) return; if (e.key === 'Escape' && (picked !== null || placing !== null || card?.o?.small)) { e.preventDefault(); e.stopImmediatePropagation(); shut(); stop(); return; } if (e.repeat || kit.open) return; if (/^[1-9]$/.test(e.key)) { const o = [...seen.values()].find(o => o.no === +e.key); if (o) { e.preventDefault(); sound.play('tap'); show(o.T.id); } } else if (e.key === 'e' || e.key === 'E') call.click(); else if (e.key === 'w' || e.key === 'W') { const i = app.s.x.crews.findIndex(c => c.job === null); if (i >= 0) post(i); } };
    addEventListener('keydown', keys, true);
    const early = () => first.t < 2 && first.x.list.length === 1;
    if (early()) setTimeout(() => { if (!closed && early()) kit.note('There is a quarrel at the wells. Tap it.', { icon: 'people', tone: 'warn', now: true, seconds: 7 }); }, 700);

    return {
        refresh(s) {
            const x = s.x; rings(s); crews(s); lights(s); calm(s); hint(s); kit.dock(dock); air.style.opacity = (tension(s) * .95).toFixed(2); if (picked !== null) { const T = x.list.find(T => T.id === picked); if (!T) shut(); else { bar?.style.setProperty('--k', (T.left / T.full).toFixed(3)); if (`${picked}${T.size}${T.crew}${T.how}` !== as) { const id = picked; as = ''; show(id); } } }
            const w = `${s.falls}${x.wave}`; if (x.rest > 0 && titled !== w && !x.ask) { titled = w; title.firstChild.textContent = x.wave === 8 ? 'The last storm' : `The ${NUMBER[x.wave + 1]} storm`; title.classList.add('on'); setTimeout(() => title.classList.remove('on'), 3200); }
        },
        frame(dt, s) { steady(s); settle(dt); beat(dt); row2(); for (let i = wordsUp.length; i--;) { const o = wordsUp[i]; if (app.runs) o.left -= dt; if (o.left <= 0) { wordsUp.splice(i, 1); o.w.classList.add('out'); setTimeout(() => o.w.remove(), 420); } else float(o); } },
        tap(h) { if (placing !== null) { const p = h.spot; if (p && SHORT[p] && app.V.moves(app.s).some(m => m.id === `wait:${p}`)) go(p); else stop(); return; } if (picked !== null) return shut(); if (h.spot) { const T = app.s.x.list.find(T => T.at === h.spot); if (T) show(T.id); } },
        news, close() { closed = true; app.speed = 1; removeEventListener('keydown', keys, true); for (const p of glows) stage.glow(p, 0); stop(); for (const p of posts) kit.sign(p, null, `wait-${p}`); root.remove(); ears?.close?.().catch?.(() => {}); }
    };
}
