// The town with its people. Speech marks hang over those who want to speak; what comes of an answer is said where it happens.
import { CRISES } from '../../core/words.js';
import { CAST } from './cast.js';
import { VOICES } from './voices.js';
import { alive, canHelp, glimpse, look, patience } from './rules.js';

const STEPS = [0, -1, 1, -2, 2, -3, 3, -4];
const BY = Object.fromEntries(VOICES.map(v => [v.id, v])), NS = 'http://www.w3.org/2000/svg', BLINK = 26;
export default function open(app, s) {
    const { kit, stage, layer } = app, { make, button, icon } = kit; app.css(new URL('./page.css', import.meta.url)); document.body.classList.add('voices');
    const marks = new Map(), says = [], lines = document.createElementNS(NS, 'svg'); lines.setAttribute('class', 'threads'); lines.setAttribute('aria-hidden', 'true'); layer.append(lines);
    let asked = null, more = null, spoke = null, list = null, wasFalls = s.falls;

    /* ---------- who stands where ---------- */

    // Everybody who waits is one of those who walk about in the town, and stays that one. Two never stand close together.
    const folk = () => { try { return stage.people(BLINK) || []; } catch { return []; } }, taken = new Set();
    function body(all, near, far = 96) {
        const F = app.free; let best = null, most = -1; for (const p of all) { if (!p.seen || taken.has(p.i) || p.y < F.top + 70 || p.y > F.top + F.h - 20 || p.x < F.left + 24 || p.x > F.left + F.w - 24) continue; let d = 999; for (const M of marks.values()) if (M.p) d = Math.min(d, Math.hypot((M.p.x - p.x) * .8, (M.p.y - p.y) * 1.5)); for (const S of says) if (S.p?.i !== undefined) d = Math.min(d, Math.hypot(S.p.x - p.x, (S.p.y - p.y) * 1.5)); const mid = 1 - Math.abs(p.x - F.left - F.w / 2) / F.w; const n = Math.min(d, far * 1.8) + mid * 30; if (n > most) { most = n; best = p; } } return best;
    }
    // Where nobody can be seen, somebody still stands in front of a house.
    const SPOTS = ['market', 'houses', 'wells', 'temple', 'gate', 'stores']; const stand = k => { const at = SPOTS[k % SPOTS.length]; return { i: `s${at}`, get x() { return stage.at(at)?.x ?? innerWidth / 2; }, get y() { return stage.at(at)?.y ?? innerHeight / 2; }, get seen() { return stage.at(at)?.seen !== false; }, spot: at }; };
    const from = p => p?.wx !== undefined ? { x: p.wx, z: p.wz, h: .6 } : p?.spot || 'houses';

    /* ---------- speech marks ---------- */

    function draw(w, n) {
        let M = marks.get(w.k); const g = glimpse(s, w), pat = patience(w), v = BY[w.id], as = `${g.name}|${g.how}|${pat}|${app.wide ? n : 0}`;
        if (!M) { M = { k: w.k, el: button('mark', [], () => hear(w.k)), line: document.createElementNS(NS, 'path'), dot: document.createElementNS(NS, 'rect'), p: null, x: null, y: null, born: performance.now() + n * 260 }; lines.append(M.line, M.dot); layer.append(M.el); marks.set(w.k, M); }
        if (M.as !== as) { M.as = as; M.el.replaceChildren(make('span', 'body', g.name && make('b', '', g.name), make('span', 'how', g.name ? g.how : g.how), pat === 0 && make('em', '', icon('back'), 'now or never')), make('i', 'fuse')); if (app.wide) M.el.prepend(make('i', 'key', `${n + 1}`)); M.el.dataset.pat = pat; if (v.trouble) M.el.dataset.trouble = ''; M.el.setAttribute('aria-label', `Listen to: ${g.name ? `${g.name}, ` : ''}${g.how}${pat === 0 ? ', now or never' : ''}`); M.w = 0; }
        M.el.style.setProperty('--left', Math.max(0, w.left / w.all).toFixed(2)); return M;
    }
    const hear = k => { if (app.paused || s.x.talk || app.s !== s) return; const M = marks.get(k); spoke = M?.p || null; app.act(`hear:${k}`); };
    // A sentence said somewhere in the town.
    function speak(text, p, kind = '', seconds) { const S = { p, el: make('p', `say ${kind}`, text), left: seconds || 2.2 + text.length * .052, x: null, y: null, line: document.createElementNS(NS, 'path') }; if (kind === 'hum') for (const o of says) if (o.kind === 'hum') o.left = 0; S.kind = kind; lines.append(S.line); layer.append(S.el); says.push(S); if (kind !== 'hum') kit.tell?.(text); return S; }

    // Everything that hangs over the town finds a place: nobody covers anybody, and what has found its place stays there while its person walks a few steps.
    function hang(dt) {
        const F = app.free, done = [], talk = !!s.x.talk, L = F.left + 6, R = F.left + F.w - 6, T = F.top + 4, B = F.top + F.h - (app.wide ? 4 : 62);
        const put = (o, p, up) => {
            if (!o.w) { o.w = o.el.offsetWidth; o.h = o.el.offsetHeight; } if (!o.w) return; const w = o.w, h = o.h, bx = p.x - w / 2, by = p.y - h - up, free = (x, y) => !done.some(q => x < q.x + q.w + 5 && x + w + 5 > q.x && y < q.y + q.h + 5 && y + h + 5 > q.y), inside = (x, y) => x >= L - 1 && x + w <= R + 1 && y >= T - 1 && y + h <= B + 1;
            if (o.ax === undefined || !inside(o.ax, o.ay) || Math.hypot(Math.min(R - w, Math.max(L, bx)) - o.ax, by - o.ay - (o.dy || 0)) > 34 || !free(o.ax, o.ay)) {
                let best = null, least = 1e9; for (const dy of STEPS) for (const dx of [0, -.5, .5, -1, 1]) { const x = Math.min(R - w, Math.max(L, bx + dx * (w + 8))), y = Math.min(B - h, Math.max(T, by + dy * (h + 8) + (dy > 0 ? up * 2 : 0))); if (!free(x, y)) continue; const n = Math.abs(x - bx) * .8 + Math.abs(y - by) + (o.ax === undefined ? 0 : Math.hypot(x - o.ax, y - o.ay) * .3); if (n < least) { least = n; best = [x, y]; } }
                [o.ax, o.ay] = best || [Math.min(R - w, Math.max(L, bx)), Math.min(B - h, Math.max(T, by))]; o.dy = by - o.ay;
            }
            const x = o.ax, y = o.ay;
            const k = o.x === null || app.still ? 1 : 1 - Math.exp(-dt * 7); o.x = o.x === null ? x : o.x + (x - o.x) * k; o.y = o.y === null ? y : o.y + (y - o.y) * k; done.push({ x, y, w: o.w, h: o.h }); o.el.style.transform = `translate(${Math.round(o.x)}px,${Math.round(o.y)}px)`;
            const sx = Math.min(o.x + o.w - 12, Math.max(o.x + 12, p.x)), below = p.y > o.y + o.h / 2, sy = below ? o.y + o.h : o.y, ey = p.y - (below ? 3 : -3), long = Math.abs(ey - sy); o.line.setAttribute('d', long < 3 || p.y > o.y && p.y < o.y + o.h ? '' : `M${(sx - 7).toFixed(1)} ${sy.toFixed(1)}L${p.x.toFixed(1)} ${ey.toFixed(1)}L${(sx + 7).toFixed(1)} ${sy.toFixed(1)}Z`); if (o.dot) for (const [k, v] of [['x', p.x - 3], ['y', p.y - 5], ['width', 6], ['height', 6]]) o.dot.setAttribute(k, Math.round(v));
        };
        const all = folk(), here = new Set(all.map(p => p.i)); taken.clear(); for (const M of marks.values()) if (M.p) taken.add(M.p.i); for (const S of says) if (S.p?.i !== undefined) taken.add(S.p.i);
        const now = performance.now(), order = [...marks.values()];
        for (const M of order) {
            if (M.p && !M.p.spot && !here.has(M.p.i)) M.p = null; if (M.p && !M.p.seen) { if ((M.away = (M.away || 0) + dt) > 1.2) { M.p = null; M.away = 0; } } else M.away = 0; if (!M.p) { M.p = body(all) || stand(M.k); taken.add(M.p.i); }
            const on = !talk && now > M.born && !app.s.ruin && !app.s.over; if (M.on !== on) { M.on = on; M.el.classList.toggle('off', !on); M.line.style.display = M.dot.style.display = on ? '' : 'none'; M.el.tabIndex = on ? 0 : -1; if (on) { M.w = 0; M.ax = undefined; M.x = null; } } if (!on) continue; put(M, M.p, 16);
        }
        for (let i = says.length; i--;) { const S = says[i]; if (!app.paused) S.left -= dt; if (S.left <= 0 || S.p?.i !== undefined && !S.p.spot && S.kind === 'hum' && !here.has(S.p.i)) { S.el.remove(); S.line.remove(); says.splice(i, 1); continue; } S.el.classList.toggle('out', S.left < .4); const off = S.kind === 'hum' && talk; S.el.style.visibility = off ? 'hidden' : ''; S.line.style.display = off ? 'none' : ''; if (off) continue; const p = typeof S.p === 'string' ? stage.at(S.p) : S.p; if (p) put(S, p, 14); }
    }

    /* ---------- somebody speaks ---------- */

    function ask(q) {
        if (!q) { if (asked) { asked = null; more = null; app.ask(null); stage.look?.(null, {}); } return; } if (asked === q.id && kit.open) return app.ask(q, more); asked = q.id; const at = spoke && !spoke.spot ? () => ({ x: spoke.x, y: spoke.y - 5, seen: spoke.seen }) : null;
        more = { who: kit.face({ ...q.who, size: app.wide ? 96 : 88 }), name: q.who.name, cls: 'voice', at, pick: answer }; app.ask(q, more); if (spoke) stage.look?.(from(spoke), { zoom: app.wide ? 1.5 : 1.35, seconds: .7 });
    }
    // What was answered is said where it leads to, and the one who asked walks there.
    function answer(id) {
        const was = spoke, note = kit.note; let said; busy = true; kit.note = () => {}; try { said = app.act(id); } finally { kit.note = note; busy = false; } if (!kit.open || kit.open.gone) for (const f of held.splice(0)) f(); if (typeof said !== 'string' || !said) return; const d = go; go = null; const to = d?.to || null;
        speak(said, to || was || 'houses', 'after'); if (to && was) trail(was, to); if (d && s.over === null) { const n = Math.min(4, 1 + s.era); stage.run?.({ from: from(was) === d.to ? 'houses' : from(was), to: d.to, n, kind: d.kind, seconds: 3.6 }); if (d.flare) setTimeout(() => { if (app.s === s) stage.flare?.(d.flare[0], d.flare[1]); }, 1500); else setTimeout(() => { if (app.s === s) stage.flare?.(d.to, 'cheer'); }, 3400); }
    }
    // From the one who asked to the place where it happens.
    const trails = []; function trail(p, to) { const g = document.createElementNS(NS, 'g'), l = document.createElementNS(NS, 'path'), q = document.createElementNS(NS, 'rect'); g.setAttribute('class', 'trail'); q.setAttribute('width', 8); q.setAttribute('height', 8); g.append(l, q); lines.append(g); trails.push({ g, l, q, p, to, t: 0 }); }
    function follow(dt) { for (let i = trails.length; i--;) { const o = trails[i], a = o.p, b = stage.at(o.to); if ((o.t += dt / 3) >= 1.35 || !b || s.x.talk) { o.g.remove(); trails.splice(i, 1); continue; } const k = Math.min(1, app.still ? 1 : o.t), e = k * k * (3 - 2 * k), x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e; o.l.setAttribute('d', `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`); o.q.setAttribute('x', Math.round(x - 4)); o.q.setAttribute('y', Math.round(y - 4)); o.g.style.opacity = o.t > 1 ? (1.35 - o.t) / .35 : 1; } }
    let go = null, busy = false; const held = [];
    function news(all) {
        const bad = all.find(n => n.type === 'crisis' && (n.phase !== 'after' || !n.well)) || all.find(n => n.type === 'fall'), later = f => held.push(f);
        for (const n of all) {
            if (n.type === 'deed') go = n; else if (n.type === 'hum') speak(`“${n.text}”`, body(folk(), null) || 'market', 'hum', 6); else if (n.type === 'mark' && n.id !== 'ruin') later(() => kit.note(`It stays: ${n.text}`, { icon: 'flag', tone: 'good' }));
            else if (n.type === 'note') { if (s.y < 2 && n.icon === 'fire') continue; if (n.away) { const M = marks.get(n.away); if (M) M.born = Infinity; speak(n.text, M?.p || 'houses', 'gone', 4.6); continue; } later(() => kit.note(n.text, { icon: n.icon, tone: n.tone || (bad ? 'warn' : ''), seconds: 2.4 + n.text.length * .045 })); }
            else if (n.type === 'era') later(() => kit.note('Saved. You can stop here and go on later.', { icon: 'save', tone: 'good', seconds: 5 }));
        }
        if (!busy && !kit.open) for (const f of held.splice(0)) f(); return true;
    }

    /* ---------- who was here ---------- */

    const was = button('ask-back', [], () => people(true), 'Who was here');
    function dock() {
        const n = Object.keys(s.x.met).length, h = s.crisis && s.x.cool <= 0 ? canHelp(s, s.crisis.id) : null, as = `${n}|${h || ''}`; if (was.as !== as) { was.as = as; was.replaceChildren(icon('people'), make('span', '', h ? 'Who could help now?' : 'Who was here'), n ? make('em', '', `${n}`) : ''); was.dataset.help = h ? '1' : ''; was.setAttribute('aria-label', h ? 'Who could help now?' : `Who was here, ${n} people`); was.hidden = !n; } kit.dock(n ? box : null);
    }
    const box = make('div', 'who-box', was);
    function people(on) {
        if (!on) { if (!list) return; list.remove(); list = null; app.hold('list', false); layer.classList.remove('front'); was.focus?.({ preventScroll: true }); return; } if (list || s.x.talk || app.paused) return; app.sound.play('page'); app.hold('list'); const x = s.x, c = s.crisis;
        const rows = Object.entries(x.met).sort((a, b) => (b[0] in CAST) - (a[0] in CAST) || rank(b[0]) - rank(a[0]) || b[1].y - a[1].y).map(([k, m]) => {
            const C = CAST[k]; if (!C) return make('li', '', make('div', 'one past', kit.face({ ...m.one, size: 48 }), make('span', 'words-of', make('b', '', m.name), make('span', '', `Year ${Math.floor(m.y) + 1}. You said: “${m.said}.”`))));
            const here = alive(s, k), waits = x.wait.some(w => w.who === k), used = x.deeds[k], free = here && !waits && !used && x.cool <= 0, state = !here ? `Died in year ${C.gone}` : waits ? 'Is waiting for you in the town' : used ? `Helped you in year ${used}` : x.cold[k] ? `Is hurt. You said: “${x.cold[k]}.”` : c && C.helps[c.id] ? `Could help: ${CRISES[c.id].name.toLowerCase()}` : 'Would do something for you once';
            const inside = [kit.face({ ...look(s, k), age: Math.round(Math.min(s.y, C.gone) - C.born), size: 48 }), make('span', 'words-of', make('b', '', C.name), make('span', '', `${C.does[0].toUpperCase()}${C.does.slice(1)}.`), make('span', `state${free ? ' go' : ''}`, state))];
            return make('li', '', free || x.cold[k] && here && !waits && x.cool <= 0 ? button('one', [...inside, icon('door')], () => { people(false); spoke = body(folk(), null); app.act(`find:${k}`); }, `Go and see ${C.name}. ${state}`) : make('div', `one${here ? '' : ' past'}`, inside));
        });
        const shut = button('ib', icon('close'), () => people(false), 'Close'); list = make('section', 'people', make('div', 'top', make('h2', '', 'Who was here'), shut), make('p', 'lead', x.cool > 0 ? 'You have just been to see somebody. In a moment you can go again.' : 'Go and see somebody, and ask for something. Everybody does it only once.'), make('ol', '', rows)); list.setAttribute('role', 'dialog'); list.setAttribute('aria-modal', 'true'); list.setAttribute('aria-label', 'Who was here'); document.getElementById('game').append(list); list.querySelector('button.one, button')?.focus({ preventScroll: true });
    }
    const rank = k => !(k in CAST) || !alive(s, k) ? 0 : s.x.wait.some(w => w.who === k) || s.x.deeds[k] ? 1 : s.crisis && CAST[k].helps[s.crisis.id] ? 3 : 2;
    const keys = e => { if (e.ctrlKey || e.metaKey || e.altKey || app.s !== s) return; if (list) { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); people(false); } else if (e.key === 'Tab') { const all = [...list.querySelectorAll('button')], i = all.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === all.length - 1) { e.preventDefault(); all.at(e.shiftKey ? -1 : 0).focus(); } } return; } if (kit.open || kit.plate || app.paused) return; if (/^[1-3]$/.test(e.key)) { const w = s.x.wait[+e.key - 1]; if (w) { e.preventDefault(); e.stopImmediatePropagation(); hear(w.k); } } else if (e.key === 'w' && Object.keys(s.x.met).length) { e.preventDefault(); people(true); } };
    addEventListener('keydown', keys, true);

    return {
        refresh(now) {
            s = now; if (s.falls !== wasFalls) { wasFalls = s.falls; for (const S of says.splice(0)) { S.el.remove(); S.line.remove(); } } const w = s.x.wait; w.forEach((o, n) => draw(o, n)); for (const [k, M] of marks) if (!w.some(o => o.k === k)) { M.el.remove(); M.line.remove(); M.dot.remove(); marks.delete(k); } ask(app.V.asks(s)); dock(); if (held.length && !kit.open && !busy) for (const f of held.splice(0)) f();
        },
        frame(dt) { if (app.s?.ruin) { for (const M of marks.values()) M.el.classList.add('off'); } hang(dt); follow(dt); }, news,
        // A tap beside the speech mark, on the person, counts as well.
        tap(hit) { if (hit.person === undefined || s.x.talk) return; for (const M of marks.values()) if (M.p?.i === hit.person && M.on) return hear(M.k); },
        close() { removeEventListener('keydown', keys, true); people(false); document.body.classList.remove('voices'); kit.dock(null); layer.replaceChildren(); stage.look?.(null, {}); }
    };
}
