// Embers on the page: the hearths burn in the town, the free embers lie under the thumb. One gesture: tap a hearth and an ember goes there. With an empty hand, tap a burning hearth and then another one. Dragging does the same.
import { CRISES } from '../../core/words.js';
import { HEARTHS, ORDER, WISHES } from './words.js';
import { FLAME, at, burnable, burnLabel, coming, count, hand, level, paired, size, ways, wish, words } from './rules.js';
import { BURN } from './words.js';

const cap = t => t[0].toUpperCase() + t.slice(1), SHORT = { economy: 'Granary', military: 'Guard', people: 'Healer', belief: 'Temple' }, KIND = { economy: 'bread', military: 'guard', people: 'healer', belief: 'priest' };
const FROM = { house: 'houses', trees: 'fields', gate: 'gate', promise: 'court' };

export default function open(app) {
    const { kit, stage, layer } = app, { make, button, icon } = kit; app.css(new URL('./page.css', import.meta.url)).then(() => { for (const k in H4) H4[k].wide = null; });
    const sky = make('canvas', 'e-sky'), g = sky.getContext('2d'); layer.append(sky); let W = 0, H = 0, D = 1, time = 0, lifted = null, drag = null, sparks = [], flying = [], hinted = app.s.x.moves > 0, sign = '', told = null;
    const pos = {}, spotOf = k => k === 'wish' ? WISHES.find(w => w.id === app.s.x.wish?.id)?.at : HEARTHS[k].at;

    /* ---------- the four hearths, and a fifth place where somebody borrows ---------- */

    const H4 = {}; for (const k of [...ORDER, 'wish']) {
        const fire = button('fire', '', null), row = button('e-row', '', null), name = make('span', 'name'), el = make('div', 'hearth', fire, row, name); el.dataset.k = k; H4[k] = { el, fire, row, name, was: '' }; layer.append(el); pos[k] = { x: 0, y: 0 };
        fire.addEventListener('click', e => { if (e.detail === 0) tap(k); }); row.addEventListener('click', e => { if (e.detail === 0) lift(k); });     // the keyboard; fingers and mice come through the pointer below
        for (const [b, part] of [[fire, 'fire'], [row, 'row']]) b.addEventListener('pointerdown', e => grab(e, k, part));
    }

    /* ---------- the dock: crisis, hand, sacrifice ---------- */

    const waysBox = make('div', 'e-ways'), free = make('div', 'e-free'), burn = button('e-burn', [icon('fire'), make('span', '', 'Burn')], () => sacrifice(), 'Burn something of the town for one more ember'), dock = make('div', 'e-dock', waysBox, make('div', 'e-hand', free, burn)); waysBox.hidden = true; free.addEventListener('pointerdown', e => { const c = e.target.closest('.e-coal'); if (c) grab(e, 'hand', 'coal'); else if (lifted && lifted !== 'hand') go(lifted, 'hand'); }); kit.dock(dock);
    function sacrifice() {
        const s = app.s, L = burnable(s); if (app.paused) return; app.sound.play('tap'); if (!L.length) return kit.note('There is nothing left that one could burn.', { icon: 'fire', now: true });
        kit.card({ id: 'burn', cls: 'e-burns', title: 'What burns for one more ember?', text: 'It is gone for good.', picks: [...L.map(k => ({ id: `burn:${k}`, label: cap(burnLabel(s, k).slice(5)), hint: BURN[k].hint })), { id: 'no', label: 'Nothing' }], pick: id => { if (id !== 'no') app.act(id); } });
    }

    /* ---------- the one gesture ---------- */

    const go = (from, to) => { lifted = null; if (from === to) return paint(); app.sound.play('choose'); app.act(from === 'hand' ? `send:${to}` : to === 'hand' ? `back:${from}` : `move:${from}:${to}`); hinted = true; paint(); };
    const can = k => at(app.s, k).some(e => !e.lock);
    const away = () => { if (kit.open?.o.id === 'burn') kit.card(null); return app.paused || !!kit.open; };     // a tap on a hearth closes the list of what could burn
    function lift(k) { if (away()) return; if (lifted && lifted !== k) return go(lifted, k); if (lifted === k) { lifted = null; return paint(); } if (!can(k)) return tap(k); lifted = k; app.sound.play('tap'); if (k !== 'hand') tip('lift', 'Now tap where it should go.'); paint(); }
    function tap(k) {
        if (away()) return; if (lifted) return go(lifted, k); if (hand(app.s).length) return go('hand', k); if (can(k)) return lift(k);
        app.sound.play('bad'); kit.note(at(app.s, k).some(e => e.lock) ? 'The temple does not give it back yet.' : 'No ember is free. Tap a burning hearth first.', { icon: 'ember', now: true });
    }
    const seen = new Set(), tip = (id, t) => { if (seen.has(id) || app.s.x.moves > 14) return; seen.add(id); kit.note(t, { icon: 'ember', now: true, seconds: 3 }); };
    // A finger may also pull an ember from one place to another.
    function grab(e, k, part) { if (e.button || away()) return; e.preventDefault(); drag = { k, part, x: e.clientX, y: e.clientY, id: e.pointerId, ghost: null }; try { e.target.setPointerCapture?.(e.pointerId); } catch { /* it has gone already */ } }
    const under = (x, y) => { if (y > innerHeight - (dock.offsetHeight || 0) && x < (app.wide ? 420 : innerWidth) && dock.isConnected) return 'hand'; let best = null, far = 78; for (const k of [...ORDER, 'wish']) { if (H4[k].el.hidden) continue; const d = Math.hypot(pos[k].x - x, (pos[k].y - 12 - y) * .9); if (d < far) { far = d; best = k; } } return best; };
    const moved = e => { if (!drag || e.pointerId !== drag.id) return; if (!drag.ghost) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 12 || !can(drag.k)) return; drag.ghost = make('i', 'e-ghost'); layer.append(drag.ghost); layer.classList.add('aims'); } drag.ghost.style.transform = `translate(${e.clientX}px,${e.clientY - (e.pointerType === 'mouse' ? 0 : 26)}px)`; const to = under(e.clientX, e.clientY - (e.pointerType === 'mouse' ? 0 : 26)); for (const k in H4) H4[k].el.classList.toggle('over', k === to && k !== drag.k); drag.to = to; };
    const ended = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; for (const k in H4) H4[k].el.classList.remove('over'); layer.classList.toggle('aims', !!lifted); if (d.ghost) { d.ghost.remove(); if (e.type === 'pointerup' && d.to && d.to !== d.k) go(d.k, d.to); return; } if (e.type !== 'pointerup') return; d.part === 'fire' ? tap(d.k) : d.part === 'row' && !lifted && !can(d.k) ? tap(d.k) : lift(d.k); };
    addEventListener('pointermove', moved); addEventListener('pointerup', ended); addEventListener('pointercancel', ended);
    const key = e => { if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || kit.open || kit.plate || app.paused) return; const k = ORDER[+e.key - 1] || (e.key === '5' && app.s.x.wish ? 'wish' : null); if (k) tap(k); else if (e.key === '0' && lifted) go(lifted, 'hand'); else if (e.key === 'b') sacrifice(); else return; e.preventDefault(); }; addEventListener('keydown', key);

    /* ---------- drawing: DOM, a few times a second ---------- */

    const dot = (e, first) => { const i = make('i', 'e-dot'); i.dataset.s = e.lock ? 'lock' : size(e); if (e.old) i.dataset.old = ''; if (first) i.dataset.first = ''; return i; }, hollow = what => { const i = make('i', 'e-dot'); i.dataset.s = what; return i; };
    const once = (o, v, f) => { if (o.was === v) return; o.was = v; f(); };
    function paint() {
        const s = app.s, X = s.x; if (!X?.e) return; X.met2 = Object.keys(X.did).length; if (lifted && lifted !== 'hand' && !can(lifted)) lifted = null; if (lifted === 'hand' && !hand(s).length) lifted = null; layer.classList.toggle('aims', !!lifted || !!drag?.ghost);
        const W4 = ways(s), R = X.cr, w = wish(s), asks = {}; for (const o of W4) if (!R?.way || R.way === o.id) asks[o.at] = o.n;
        for (const k of [...ORDER, 'wish']) {
            const h = H4[k]; if (k === 'wish') { h.el.hidden = !w; if (!w) continue; } const E = at(s, k).sort((a, b) => b.h - a.h), c = coming(s, k), call = X.call?.k === k ? X.call : null, need = k === 'wish' ? 1 : Math.max(call ? call.n : 0, asks[k] || 0), hot = k !== 'wish' && E.length >= 3, long = k === 'belief' && X.lone > 44, dying = (X.out[k] || 0) >= 2;
            once(h, JSON.stringify([E.map(e => [size(e), !!e.lock, !!e.old]), c, need, hot, !!call, long, dying, lifted === k, w?.id, k !== 'wish' && level(s.d[k])]), () => {
                h.row.replaceChildren(...E.map((e, i) => dot(e, i === 0)), ...Array.from({ length: c }, () => hollow('run')), ...Array.from({ length: Math.max(0, need - E.length - c) }, () => hollow('empty'))); h.el.classList.toggle('lifted', lifted === k); h.el.classList.toggle('calls', !!call || long); h.el.classList.toggle('hot', hot); h.el.classList.toggle('dying', dying);
                h.name.replaceChildren(icon(k === 'wish' ? 'ember' : HEARTHS[k].icon), make('span', '', k === 'wish' ? w.label : SHORT[k]), dying ? make('em', '', 'going out') : hot ? make('em', '', 'too hot') : call ? make('em', '', 'one more') : long ? make('em', '', 'waits') : '', ...(call ? [h.bar = make('i', 'wait')] : []));
                const lit = `${E.length || 'no'} ember${E.length === 1 ? '' : 's'}`; h.fire.setAttribute('aria-label', k === 'wish' ? `${w.label}, ${X.who[w.id]}. Lend an ember` : `${SHORT[k]}: burns ${FLAME[level(s.d[k])]}, ${lit}${dying ? ', going out for good soon' : ''}${call ? ', calls for one more' : ''}${hot ? ', too hot' : ''}. ${lifted ? 'Bring the ember here' : hand(s).length ? 'Send an ember' : E.length ? 'Take an ember' : 'No ember is free'}`); h.row.setAttribute('aria-label', `Take an ember from ${k === 'wish' ? w.label : SHORT[k]}`); h.row.tabIndex = E.length ? 0 : -1;
            });
            if (call && h.bar) h.bar.style.transform = `scaleX(${Math.max(0, call.left / 16).toFixed(2)})`;
        }
        const F = hand(s), A = X.e.filter(e => e.at === 'ash'); once(free, JSON.stringify([F.map(e => [size(e), !!e.old]), A.length, lifted]), () => { free.replaceChildren(...F.map((e, i) => { const b = button('e-coal', make('i'), ev => { if (ev.detail === 0) lift('hand'); }, `A ${['small', 'middle', 'large'][size(e)]} ember`); b.dataset.s = size(e); if (e.old) b.dataset.old = ''; if (lifted === 'hand' && !i) b.classList.add('up'); return b; }), ...A.map(() => { const b = make('span', 'e-coal', make('i')); b.dataset.s = 'ash'; b.setAttribute('role', 'img'); b.setAttribute('aria-label', 'Ash. It will glow again'); return b; }), ...(F.length + A.length ? [] : [make('p', '', lifted ? 'Tap where it should go, or here to keep it.' : 'No ember is free. Tap a burning hearth to take one.')])); });
        burn.hidden = !burnable(s).length;
        // What is coming, and the ways to meet it. Once a way is chosen only that one stays.
        const c = s.crisis, show = c ? W4.filter(o => !R?.way || o.id === R.way) : []; once(waysBox, JSON.stringify([c?.id, c?.phase, show.map(o => [o.id, o.n, count(s, o.at), coming(s, o.at), R?.held[o.id] !== undefined])]), () => {
            waysBox.hidden = !show.length; waysBox.classList.toggle('four', show.length > 3); waysBox.replaceChildren(...(c && X.met2 < 2 && !R?.way ? [make('p', '', c.phase === 'told' ? 'Where the embers are when it comes, that is your answer.' : 'Quick. Send embers to one of these.')] : c?.id === 'highriver' && c.phase === 'told' ? [make('p', '', 'Two embers hold a fire. One alone will be put out.')] : []), ...show.map(o => { const n = count(s, o.at), run = coming(s, o.at), held = R?.held[o.id] !== undefined, el = button(`e-way${held && n >= o.n ? ' held' : n >= o.n ? ' full' : ''}`, [icon(HEARTHS[o.at].icon), make('div', '', make('b', '', o.label), make('span', '', held ? n >= o.n ? 'Leave the embers there until it is over' : `The embers are missing at ${HEARTHS[o.at].the}` : o.hint)), make('div', 'sockets', ...Array.from({ length: o.n }, (_, i) => hollow(i < n ? 'full' : i < n + run ? 'run' : 'empty')))], () => { if (o.why) kit.note(o.why, { icon: 'eye', now: true }); tap(o.at); }); el.setAttribute('aria-label', `${o.label}: ${o.hint}. Needs ${o.n} embers at ${HEARTHS[o.at].the}, ${n} there`); return el; }));
            // Why a way costs more or less than one would think: told once, by name of the year.
            if (c && told !== c.id) { told = c.id; for (const o of show) if (o.why) kit.note(o.why, { icon: 'eye' }); }
        });
    }

    /* ---------- drawing: the fires, every picture ---------- */

    const measure = () => { U = innerWidth >= 1000 ? 2 : 1.5; D = Math.min(3, devicePixelRatio || 1); W = innerWidth; H = innerHeight; sky.width = W * D; sky.height = H * D; };
    let U = 1.5; const noise = (x, t) => .5 + .5 * Math.sin(x * 1.7 + t * 5.1) * Math.sin(x * .9 - t * 3.3 + 1.7), px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x / U) * U, Math.round(y / U) * U, w, h); };
    // Where a place stands on the screen. Those that would touch, or leave the picture, are moved apart.
    function lay() {
        const F = app.free, all = [...ORDER, ...(app.s.x.wish ? ['wish'] : [])], P = all.map(k => { const q = stage.at(spotOf(k)) || { x: W / 2, y: H / 2 }; return { k, x: q.x, y: q.y, ox: q.x, oy: q.y }; }), l = F.left + 52, r = F.left + F.w - 52, t = F.top + 74, b = F.top + F.h - 44;
        for (let n = 0; n < 14; n++) { for (const p of P) { p.x = Math.min(r, Math.max(l, p.x)); p.y = Math.min(b, Math.max(t, p.y)); } for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], c = P[j], dx = c.x - a.x, dy = c.y - a.y, ox = 104 - Math.abs(dx), oy = 108 - Math.abs(dy); if (ox <= 0 || oy <= 0) continue; if (ox < oy) { const m = ox / 2 * (Math.sign(dx) || 1); a.x -= m; c.x += m; } else { const m = oy / 2 * (Math.sign(dy) || 1); a.y -= m; c.y += m; } } }
        for (const p of P) { const o = pos[p.k]; if (!o.x) { o.x = p.x; o.y = p.y; } o.x += (p.x - o.x) * .25; o.y += (p.y - o.y) * .25; const t = `translate(${Math.round(o.x)}px,${Math.round(o.y - 58)}px)`; if (o.t !== t) { o.t = t; H4[p.k].el.style.transform = t; } const h = H4[p.k]; if (h.wide !== h.was) { h.wide = h.was; h.half = h.name.offsetWidth / 2; } const off = Math.round(Math.min(0, F.left + F.w - 6 - o.x - h.half) || Math.max(0, F.left + 6 - o.x + h.half)); if (h.off !== off) { h.off = off; h.name.style.transform = `translateX(${off}px)`; } }
    }
    function flame(x, y, v, n, k, t) {
        const w = 4 + v * .115, h = 2 + (v / 100) ** 1.6 * 44; px(x - w * U - 4, y - 2, w * 2 * U + 8, 3, '#4a4038'); px(x - w * U - 1, y + 1, w * 2 * U + 2, 3, '#2b2622'); if (v < 9 && !n) { for (let i = -2; i < 3; i++) px(x + i * 4, y - 4, 3, 2, noise(i, t * .4) > .55 ? '#c2562a' : '#5b463b'); return; }
        for (let i = -Math.ceil(w); i <= w; i++) { const e = 1 - (i / (w + .5)) ** 2, top = h * e * (.62 + .5 * noise(i * .8 + k * 7, t)); for (const [part, c] of [[1, '#d8481c'], [.78, '#ff8427'], [.52, '#ffbb48'], [.26, '#fff0b4']]) { const q = top * part; if (q > .6) px(x + i * U, y - 2 - q * U, U + .2, q * U, c); } }
    }
    const spark = (x, y, vx, vy, life, c, z = 2) => { if (sparks.length < 140) sparks.push({ x, y, vx, vy, t: 0, life, c, z }); };
    function frame(dt, s) {
        if (W !== innerWidth || H !== innerHeight) measure(); const calm = app.still, go = app.paused ? 0 : dt; time += calm ? 0 : go; lay(); g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); if (!s?.x?.e || s.ruin || s.over) { for (const k of ORDER) stage.glow(HEARTHS[k].at, 0); layer.style.visibility = 'hidden'; return; } layer.style.visibility = '';
        for (const [a, b] of paired(s)) { const p = pos[a], q = pos[b], n = Math.floor(Math.hypot(p.x - q.x, p.y - q.y) / 9); for (let i = 3; i < n - 2; i++) { const k = i / n, on = calm || (i + Math.floor(time * 5)) % 4; px(p.x + (q.x - p.x) * k, p.y + (q.y - p.y) * k + 6 * Math.sin(k * Math.PI), 2, 2, on ? 'rgb(255 187 90 / .55)' : 'rgb(255 230 170 / .95)'); } }
        const T = s.x.trend || {}; for (const [i, k] of ORDER.entries()) {
            const p = pos[k], v = s.d[k], n = count(s, k), up = T[k] || 0; flame(p.x, p.y, v, n, i, time); stage.glow(HEARTHS[k].at, Math.min(1, .08 + v / 100));
            if (!calm && go) { if (up > .05 && Math.random() < go * (3 + up * 16)) spark(p.x + (Math.random() - .5) * 18, p.y - 8 - v * .3, (Math.random() - .5) * 10, -22 - Math.random() * 20, .9, '#ffcf6a'); if (up < -.05 && Math.random() < go * 5) spark(p.x + (Math.random() - .5) * 10, p.y - 6 - v * .42, 3 + Math.random() * 5, -13 - Math.random() * 7, 2, 'smoke', 3); if (n >= 3 && Math.random() < go * 14) spark(p.x + (Math.random() - .5) * 26, p.y - 4, (Math.random() - .5) * 46, -30 - Math.random() * 26, .7, '#ff7a2a'); }
            else if (calm) { if (up > .05) for (let j = 0; j < 3; j++) px(p.x - 8 + j * 8, p.y - 14 - v * .55 - (j % 2) * 5, 2, 2, '#ffcf6a'); if (up < -.05) for (let j = 0; j < 4; j++) px(p.x + j * 2, p.y - 10 - v * .5 - j * 5, 3, 3, '#8a949e'); }
        }
        if (s.x.wish) { const p = pos.wish; flame(p.x, p.y, count(s, 'wish') ? 34 : 0, count(s, 'wish'), 9, time); if (count(s, 'wish')) { const k = Math.min(1, s.x.wish.work / 20); px(p.x - 22, p.y + 5, 44, 3, '#2b2622'); px(p.x - 22, p.y + 5, 44 * k, 3, '#c6ff3d'); } }
        // Embers on their way: a light that grows smaller as it burns down.
        for (const e of s.x.e) if (e.at === 'run') { const f = flying.find(f => f.i === e.i) || (flying.push({ i: e.i, t: (e.all - e.left) }), flying.at(-1)); f.t = Math.min(e.all - e.left + .98, f.t + go); const a = e.from === 'hand' ? home() : at4(e.from), b = e.to === 'hand' ? home() : at4(e.to), k = Math.min(1, f.t / e.all), x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 16, r = 2.5 + e.h * 4.5; f.x = x; f.y = y; g.fillStyle = 'rgb(255 140 50 / .22)'; g.beginPath(); g.arc(x, y, r * 2.6, 0, 7); g.fill(); px(x - r, y - r, r * 2, r * 2, '#ff8a2b'); px(x - r * .6, y - r * .6, r * 1.2, r * 1.2, '#ffe19a'); if (!calm && go && Math.random() < go * 16) spark(x, y, (Math.random() - .5) * 12, 6 + Math.random() * 10, .5, '#ff9a3c'); }
        flying = flying.filter(f => s.x.e.some(e => e.i === f.i && e.at === 'run'));
        // Until the first ember has gone, one shows the way.
        if (!hinted && !kit.open && s.t < 40) { const a = home(), k0 = ORDER.slice().sort((x, y) => s.d[x] - s.d[y])[0], b = pos[k0], k = calm ? .5 : (time * .6) % 1.25; if (k <= 1) { const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - 14 - a.y) * k; g.globalAlpha = .9; px(x - 7, y - 7, 14, 14, '#ff8a2b'); px(x - 4, y - 4, 8, 8, '#ffe19a'); g.globalAlpha = 1; } for (let i = 1; i < 14; i++) px(a.x + (b.x - a.x) * i / 14, a.y + (b.y - 14 - a.y) * i / 14, 3, 3, '#c6ff3d'); }
        for (let i = sparks.length; i--;) { const p = sparks[i]; p.t += go; if (p.t > p.life) { sparks.splice(i, 1); continue; } p.x += p.vx * go; p.y += p.vy * go; const k = 1 - p.t / p.life; px(p.x, p.y, p.z, p.z, p.c === 'smoke' ? `rgb(150 160 170 / ${(k * .6).toFixed(2)})` : p.c); }
    }
    const at4 = k => pos[k] || { x: W / 2, y: H / 2 }, home = () => { const r = free.isConnected ? free.getBoundingClientRect() : null; return r?.width ? { x: r.left + 26, y: r.top + 24 } : { x: W / 2, y: H - 40 }; };

    /* ---------- news: what the town does with it ---------- */

    const place = k => k === 'hand' ? 'fire' : k === 'wish' ? spotOf('wish') || 'fire' : HEARTHS[k].at, SHOW = {
        lowriver: { open: ['stores', 'houses', 'bread', 6], guard: ['watch', 'stores', 'guard', 6], fast: ['houses', 'temple', 'priest', 6] }, strangers: { in: ['gate', 'houses', 'builder', 10], shut: ['watch', 'gate', 'guard', 7], bread: ['stores', 'gate', 'bread', 7] }, fever: { nurse: ['healers', 'houses', 'healer', 8], lock: ['watch', 'houses', 'guard', 7], sit: ['temple', 'houses', 'priest', 7] },
        thief: { aloud: ['court', 'temple', 'priest', 5], punish: ['stores', 'gate', 'guard', 5], fill: ['market', 'stores', 'bread', 6] }, raiders: { wall: ['court', 'gate', 'guard', 10], pay: ['stores', 'boats', 'bread', 8], hide: ['houses', 'fields', 'healer', 10] }, strike: { pay: ['stores', 'court', 'bread', 7], drive: ['watch', 'court', 'guard', 8], eat: ['temple', 'court', 'priest', 6] },
        fire: { chain: ['wells', 'houses', 'healer', 10], pull: ['watch', 'houses', 'guard', 8], temple: ['wells', 'temple', 'priest', 8] }, highriver: { grain: ['court', 'stores', 'bread', 7], post: ['court', 'watch', 'guard', 7], sick: ['court', 'houses', 'healer', 7], steps: ['houses', 'temple', 'builder', 8] }
    };
    function news(list) {
        for (const n of list) {
            if (n.type === 'run') stage.run({ from: place(n.from), to: place(n.to), n: 1, kind: 'ember', seconds: n.seconds });
            else if (n.type === 'came' && n.to !== 'hand') app.sound.play('tap'); else if (n.type === 'out') stage.flare(place(n.to || 'hand'), 'smoke', 5);
            else if (n.type === 'answered') { stage.flare(HEARTHS[n.at].at, 'cheer'); app.sound.play('good'); } else if (n.type === 'unheard') { stage.flare(HEARTHS[n.at].at, 'smoke', 6); app.sound.play('bad'); } else if (n.type === 'call') app.sound.play('warn');
            else if (n.type === 'way') { const r = SHOW[n.crisis]?.[n.id]; if (r) stage.run({ from: r[0], to: r[1], kind: r[2], n: r[3], seconds: 6 }); stage.flare(HEARTHS[n.at].at, 'cheer'); }
            else if (n.type === 'built') { stage.flare(n.at, 'repair'); stage.flare(n.at, 'cheer'); app.sound.play('mark'); } else if (n.type === 'burnt') { stage.flare(FROM[n.id], 'fire', 12); app.sound.play('fall'); } else if (n.type === 'fall') { lifted = null; }
        }
    }
    measure();
    return {
        refresh(s) { const q = app.V.asks(s); if (q) { lifted = null; app.ask(q); } else if (kit.open?.o.asked) app.ask(null); paint(); }, frame, news, tap(hit) { if (hit.domain && (hit.spot === HEARTHS[hit.domain].at)) tap(hit.domain); },
        close() { removeEventListener('pointermove', moved); removeEventListener('pointerup', ended); removeEventListener('pointercancel', ended); removeEventListener('keydown', key); for (const k of ORDER) stage.glow(HEARTHS[k].at, 0); layer.classList.remove('aims'); layer.style.visibility = ''; layer.replaceChildren(); kit.dock(null); }
    };
}
