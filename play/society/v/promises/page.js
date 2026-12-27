// The page of Promises: the stones in a row at the bottom, the card with the law in question on top of it, and the few seconds in which a stone is cut.
import { CRISES, DOMAINS } from '../../core/words.js';
import { deeds, icons, level, speaks, state, stone, up, who, works } from './rules.js';
import { LAWS } from './laws.js';
import { crack, rnd, seedOf, slab, tile } from './stone.js';

const ICON = { open: 'door', share: 'food', strong: 'might', house: 'home', temple: 'spirit', truth: 'scroll', arms: 'guard', debt: 'coin', sick: 'health', old: 'people', trees: 'tree', rest: 'summer', blood: 'sword', dead: 'flag', write: 'book', night: 'clock', market: 'trade', bare: 'shield' };
const AT = { lowriver: 'fields', strangers: 'gate', fever: 'houses', thief: 'stores', raiders: 'boats', strike: 'court', fire: 'houses', highriver: 'boats' }, HOME = { economy: 'stores', military: 'watch', people: 'houses', belief: 'temple' }, KIND = { economy: 'bread', military: 'guard', people: 'builder', belief: 'priest' };
const SAYS = { keep: 'Keep the word', bend: 'One exception', free: 'Another way', dam: 'The last way' }, D = Object.keys(DOMAINS);

export default function open(app, s) {
    const { kit } = app, { make, button } = kit, faces = new Map(), later = []; app.css(new URL('./page.css', import.meta.url));
    const face = w => { if (!w) return null; if (!faces.has(w.name)) faces.set(w.name, kit.face({ ...w, size: 56 })); return faces.get(w.name); };
    const spot = i => app.stage?.towns?.[0]?.plan?.stones?.[i] || 'fire', place = id => spot(Math.max(0, app.s.x.stones.filter(o => o.down !== 'dam').findIndex(o => o.id === id)));
    const paint = (el, id, o) => requestAnimationFrame(() => { const c = el.firstChild; if (el.isConnected) slab(c, seedOf(id), el.clientWidth, el.clientHeight, o); });
    // A sentence cut into a stone.
    function cutIn(id, cls = '') { const o = stone(app.s, id) || app.s.x.stones.find(o => o.id === id) || {}, el = make('div', `slab ${cls}`, make('canvas'), make('span', '', LAWS[id].text)); el.dataset.law = id; paint(el, id, { cracks: o.crack || 0, seams: o.seams || 0 }); return el; }

    /* ---------- how the four domains are: always there, one line ---------- */

    const bars = {}, bar = make('div', 'domains', D.map(id => { const d = kit.domain(id), pips = make('i', 'pips', make('i'), make('i'), make('i'), make('i')), el = make('span', 'dom', kit.icon(d.icon), pips); el.style.setProperty('--c', d.colour); el.setAttribute('role', 'img'); bars[id] = { el }; return el; })); app.layer.append(bar);
    const WORD = ['is breaking', 'is weak', 'holds', 'is well', 'thrives'];
    function domains(s) { for (const id of D) { const l = level(s.d[id]), b = bars[id]; if (b.l === l) continue; b.el.classList.remove('up', 'down'); if (b.l !== undefined) { void b.el.offsetWidth; b.el.classList.add(l > b.l ? 'up' : 'down'); } b.l = l; b.el.dataset.l = l; b.el.setAttribute('aria-label', `${DOMAINS[id].name} ${WORD[l]}`); b.el.title = `${DOMAINS[id].name} ${WORD[l]}`; } }

    /* ---------- the row of stones ---------- */

    const row = make('div', 'stones'), line = make('p', 'hintline'), dock = make('div', 'stonedock', line, row); let was = '', read = app.s.x.stones.length > 1;
    function stones(s) {
        const x = s.x, talk = s.crisis?.phase === 'told' ? speaks(s) : [], k = JSON.stringify([x.stones.map(o => [o.id, o.crack, o.seams, o.down, o.firm]), talk, x.cut?.id, x.due, x.second, x.instead]); const doubt = s.y < x.doubt;
        const t = doubt ? 'Nobody believes in stones just now. It passes.' : talk.length ? `The lit ${talk.length > 1 ? 'stones' : 'stone'} will matter then.` : !read && up(s).length && !x.cut ? 'Tap a stone to read it.' : ''; if (line.textContent !== t) line.textContent = t; line.hidden = !t; row.classList.toggle('doubt', doubt); if (k === was) return; was = k;
        const list = x.stones.filter(o => o.down !== 'dam').map(o => { const c = make('canvas'), law = LAWS[o.id], fresh = x.cut?.id === o.id; tile(c, seedOf(o.id), o); const b = button(`stone${o.down ? ' down' : ''}${talk.includes(o.id) ? ' talks' : ''}${fresh ? ' fresh' : ''}`, [c, o.down ? null : kit.icon(ICON[o.id]), make('i', 'firm', Array.from({ length: o.down ? 0 : o.firm }, () => make('i')))], () => show(o.id), `${law.text} ${o.down ? 'Broken.' : state(o)}`); b.title = law.text; b.dataset.law = o.id; return b; });
        const free = 7 - x.due + x.second + (x.instead ? 1 : 0); for (let i = 0; i < free && list.length < 7; i++) { const c = make('canvas'); tile(c, 1, { blank: true }); list.push(make('span', 'stone empty', c)); } row.replaceChildren(...list);
    }

    /* ---------- one stone, read ---------- */

    let shown = null, net = null; const shut = () => { if (!shown) return; shown = null; kit.card(null); net?.remove(); net = null; app.hold('stone', false); app.stage?.look?.(null, {}); };
    function show(id, sure) {
        const s = app.s, o = s.x.stones.find(o => o.id === id); if (!o || kit.open && !shown || kit.plate || app.paused) return; app.sound.play('tap'); read = true; const p = place(id); if (!shown) { app.hold('stone', true); app.stage?.look?.(p, { zoom: 1.7 }); net = make('div', 'catch'); net.dataset.tap = ''; net.addEventListener('click', shut); app.layer.prepend(net); } shown = id;
        const from = `Cut in year ${Math.floor(o.y) + 1}.`, how = o.down ? { bent: 'Broken by three exceptions.', broken: 'You broke it, in front of everybody.', fallen: 'It fell with the old town.' }[o.down] : { new: 'Nobody has tested it yet.', believed: 'People believe it.' }[state(o)] || `${state(o)[0].toUpperCase()}${state(o).slice(1)}.`, L = deeds(s, id), picks = L.map(d => ({ id: d.id, label: d.id === sure ? 'Break it, for ever' : d.label, off: d.off }));
        const c = kit.card({ id: `stone:${id}:${sure || ''}:${o.crack}:${o.firm}`, cls: `read n${picks.length}`, text: `${from} ${how}`, picks, keep: true, pick: d => { if (d.startsWith('break:') && d !== sure) return show(id, d); shut(); app.act(d); } });
        if (!c.dressed) { c.dressed = true; const x = button('shut', kit.icon('close'), shut, 'Close'), now = o.down ? null : make('div', 'now', make('span', '', 'Just now'), kit.effects(icons(works(s, id)))), lately = o.lately.length ? make('ul', 'lately', o.lately.slice(0, 2).map(t => make('li', '', t))) : null; c.prepend(make('div', 'top', cutIn(id), x)); c.querySelector('.words').append(...[now, lately].filter(Boolean)); picks.forEach((p, i) => { const b = c.querySelectorAll('.pick')[i]; b.querySelector('.says').append(make('span', 'hint', L[i].off || (p.id === sure ? 'Once broken, it never stands again.' : L[i].hint))); if (!L[i].off) b.append(signs(L[i].icons)); }); app.measure(); }
        return c;
    }
    const esc = e => { if (e.key === 'Escape' && shown) { e.preventDefault(); e.stopImmediatePropagation(); shut(); } }; addEventListener('keydown', esc, true);

    /* ---------- the question ---------- */

    // What it helps and what it costs, as small signs with a plus or a minus.
    function signs(list) {
        const el = make('span', 'signs'), rows = { '+': make('span', 'line'), '-': make('span', 'line') };
        for (const i of list || []) { const d = kit.domain(i.slice(1)), good = i[0] === '+', e = make('span', good ? 'good' : 'cost', make('i', good ? 'up' : 'down'), kit.icon(d.icon), make('span', 'vh', `${good ? 'helps' : 'costs'} ${d.name}.`)); e.style.setProperty('--c', d.colour); e.title = `${good ? 'Helps' : 'Costs'} ${d.name}`; rows[i[0]].append(e); }
        for (const r of Object.values(rows)) if (r.firstChild) el.append(r); return el;
    }
    function mini(p, q) { const c = make('canvas'), id = p.law || (p.cracks?.[0] ?? p.holds?.[0] ?? q.laws?.[0]), o = id && stone(app.s, id); if (p.does === 'dam') { tile(c, 5, { down: true }); return make('span', 'mini', c); } if (p.does === 'free' || !p.law && !id) return make('span', 'mini none', make('i')); tile(c, seedOf(id), { crack: p.law ? 0 : (o?.crack || 0) + (p.does === 'bend' ? 1 : 0), seams: o?.seams, down: (o?.crack || 0) + (p.does === 'bend' ? 1 : 0) > 2 }); return make('span', `mini ${p.does || ''}`, c, (o?.crack || 0) + (p.does === 'bend' ? 1 : 0) > 2 ? null : kit.icon(ICON[id])); }
    let chosen = null;
    function question(s) {
        const q = s.x.q && app.V.question(s); if (!q) { chosen = null; if (!shown) app.ask(null); return; } if (shown) return;
        const duo = q.picks.length === 2, at = q.kind === 'cut' ? 'fire' : q.kind === 'crisis' ? AT[q.crisis] : LAWS[q.laws[0]].spot;
        const c = app.ask({ id: q.id, title: q.kind === 'cut' || q.kind === 'crisis' ? q.title : null, text: q.text, picks: q.picks.map(p => ({ id: p.id, label: p.label })) }, { who: q.kind === 'crisis' ? CRISES[q.crisis].icon : q.kind === 'cut' || q.kind === 'pair' ? null : face(q.who), at, cls: `promise ${q.kind}${duo ? ' duo' : ''}`, ...(q.kind === 'cut' ? { keep: true, pick: (id, b) => choose(id, b, q) } : {}) });
        if (!c || c.dressed) return; c.dressed = true; kit.hush(); if (!app.wide) c.querySelector('.words')?.classList.add('w');
        if (q.laws?.length) c.prepend(make('div', `slabs n${q.laws.length}`, q.laws.map(id => cutIn(id)))); if (q.since) c.querySelector('.words').prepend(make('p', 'since', q.since));
        c.querySelectorAll('.pick').forEach((b, i) => {
            const p = q.picks[i], says = b.querySelector('.says'), kick = p.does && q.kind !== 'cut' && q.kind !== 'crisis' ? make('span', `kick ${p.does}`, duo ? SAYS[p.does] : p.does === 'keep' ? (q.kind === 'pair' ? 'keeps both' : 'keeps it') : p.does === 'bend' ? 'cracks it' : 'neither') : null; b.querySelector('.n').after(mini(p, q)); if (kick) duo ? says.prepend(kick) : says.querySelector('.label').append(kick);
            says.append(make('span', 'hint', p.hint)); if (p.helps !== undefined) { const h = p.helps > .7 ? 3 : p.helps > .47 ? 2 : 1; says.querySelector('.label').append(make('em', `helps h${h}`, ['', 'helps a little', 'helps', 'helps a lot'][h])); const l = p.cracks[0] || p.holds[0]; if (l) says.append(make('span', `word ${p.cracks.length ? 'bend' : 'keep'}`, `${p.cracks.length ? 'Cracks' : 'Keeps'}: ${p.cracks.length > 1 ? 'two laws' : LAWS[l].text}`)); }
            if (q.kind === 'cut') says.append(make('span', 'ask', make('span', '', `The stonecutter asks: ${LAWS[p.law].ask}`), make('b', '', 'Cut it in stone'))); b.append(signs(p.icons));
        }); app.measure();
    }
    // A law is chosen in two steps: first the stonecutter asks, then he cuts.
    function choose(id, b, q) { if (chosen === `${q.id}${id}`) { chosen = null; app.act(id); return; } chosen = `${q.id}${id}`; for (const o of b.parentElement.children) { o.classList.toggle('chosen', o === b); o.setAttribute('aria-pressed', String(o === b)); } app.sound.play('tap'); kit.tell(b.querySelector('.ask').textContent); app.measure(); }

    /* ---------- what happens to a stone is seen at once ---------- */

    let rite = null, tickAt = 0; const queue = [];
    function perform(what) { queue.push(what); if (queue.length > 3) queue.shift(); if (!rite) next(); }
    function next() {
        rite?.el.remove(); rite = null; const w = queue.shift(); if (!w) { if (!kit.open) app.stage?.look?.(null, {}); return; } const s = app.s, o = s.x.stones.find(o => o.id === w.id) || {}, text = LAWS[w.id].text, big = w.type === 'cut';
        const el = make('div', `rite ${w.type}`, make('canvas', 'face'), make('span', 'words', [...text].map(ch => make('span', ch === ' ' ? 'sp' : '', ch)))), under = big ? make('p', 'under2', w.first ? 'It stands for ever now.' : ['Nobody can take it back now.', 'It is as heavy as the others.', 'Somebody reads it aloud.', 'The dust is blown out of the letters.'][s.x.stones.length % 4]) : null; if (under) el.append(under); el.setAttribute('aria-hidden', 'true'); app.layer.append(el);
        const c = el.firstChild, box = el.getBoundingClientRect(); rite = { ...w, el, c, letters: [...el.querySelectorAll('.words > span')], t: 0, long: app.still ? 1.6 : big ? 4.6 : w.type === 'broken' ? 3 : 1.9, w: box.width, h: el.querySelector('.words').offsetHeight, cracks: o.crack || 0, seams: o.seams || 0, dust: [], n: 0, seed: seedOf(w.id), rand: rnd(seedOf(w.id) + 5) }; c.style.height = `${rite.h}px`;
        if (big) app.stage?.look?.(place(w.id), { zoom: 1.7 }); const p = place(w.id); try { app.stage?.flare?.(p, { cut: 'dust', crack: 'dust', broken: 'dust', kept: 'cheer', sworn: 'cheer', mended: 'repair', turned: 'dust' }[w.type]); } catch { /* a picture without stones */ } if (w.type !== 'cut') app.sound.play({ crack: 'bad', broken: 'fall', kept: 'good', sworn: 'good', mended: 'choose' }[w.type] || 'tap'); draw(0);
    }
    function draw(dt) {
        const r = rite; if (!r) return; r.t += dt; const k = r.t / r.long, big = r.type === 'cut'; if (k >= 1) return next();
        if (big) { const n = app.still ? r.letters.length : Math.floor(Math.min(1, k / .74) * r.letters.length); if (n > r.n) { for (let i = r.n; i < n; i++) { r.letters[i].classList.add('on'); if (!app.still) { const q = r.letters[i], x = q.offsetLeft + q.offsetWidth / 2, y = q.offsetTop + q.offsetHeight; for (let d = 0; d < 3; d++) r.dust.push({ x: x + r.rand() * 6 - 3, y: y - 6, v: 10 + r.rand() * 30, u: r.rand() * 24 - 12, l: .8 }); } } r.n = n; if ((tickAt += 1) % 3 === 0) app.sound.play('tap'); } } else if (!r.n) { r.n = 1; for (const l of r.letters) l.classList.add('on'); }
        const grow = r.type === 'crack' || r.type === 'broken' ? Math.min(1, k * 2.4) : 1, light = r.type === 'kept' || r.type === 'sworn' ? Math.sin(Math.min(1, k * 1.3) * Math.PI) * .9 : 0; if (r.drawn !== `${grow}${light.toFixed(1)}${r.w}`) { r.drawn = `${grow}${light.toFixed(1)}${r.w}`; slab(r.back ||= document.createElement('canvas'), r.seed, r.w, r.h, { cracks: r.cracks, seams: r.seams, grow, light }); }
        const g = r.c.getContext('2d'); if (r.c.width !== Math.round(r.w) || r.c.height !== r.h) { r.c.width = Math.round(r.w); r.c.height = r.h; } g.clearRect(0, 0, r.c.width, r.c.height); g.drawImage(r.back, 0, 0); for (const d of r.dust) { d.l -= dt; d.y += d.v * dt; d.x += d.u * dt; d.v += 90 * dt; if (d.l > 0) { g.fillStyle = `rgb(196 182 152 / ${Math.min(1, d.l * 2)})`; g.fillRect(Math.round(d.x), Math.round(d.y), 2, 2); } } r.dust = r.dust.filter(d => d.l > 0);
        r.el.classList.toggle('going', k > .9); if (r.type === 'broken') r.el.classList.toggle('apart', k > .42);
    }

    /* ---------- somebody comes back to an old decision ---------- */

    let echo = null; function comeBack(n) { echo?.el.remove(); const e = n.echo, el = make('div', `echo ${e.good ? 'good' : 'bad'}`, face(n.face ? who(n.face) : null), make('p', '', make('b', '', `Year ${e.y}: ${e.label.toLowerCase()}`), make('span', '', e.text))); app.layer.append(el); echo = { el, left: 3.5 + e.text.length * .06 }; kit.tell(`${e.text} Year ${e.y}: ${e.label}`); app.sound.play(e.good ? 'good' : 'warn'); }
    // A law at work: a line on the ground from its stone to the place where one sees it.
    let path = null; function working(id, good) { const S = app.stage; if (!S?.path) return; unpath(); path = { a: 'fire', b: LAWS[id].spot, left: 4 }; if (path.b === 'fire') { path = null; return; } S.path(path.a, path.b, good ? 'helped' : 'sick'); lit(id); } function unpath() { if (path) app.stage?.path?.(path.a, path.b, 'none'); path = null; }
    function lit(id) { const b = row.querySelector(`[data-law="${id}"]`); if (!b) return; b.classList.remove('lit'); void b.offsetWidth; b.classList.add('lit'); }
    // What is given to one part of society has been taken from another: somebody carries it there.
    function carry(by) { const all = D.filter(d => by[d]).sort((a, b) => by[b] - by[a]), up = all[0], down = all.at(-1), S = app.stage; if (!S?.run || !up) return; try { if (by[up] > 0 && by[down] < 0) S.run({ from: HOME[down], to: HOME[up], n: 4, kind: KIND[down], seconds: 4, done: () => S.flare(HOME[up], 'cheer') }); else if (by[up] > 0) S.flare(HOME[up], 'cheer'); else S.run({ from: HOME[down], to: 'gate', n: 3, kind: KIND[down], seconds: 4 }); } catch (e) { app.wrong(e); } }

    function news(list) {
        const s = app.s, here = list.find(n => n.type === 'crisis' && n.phase === 'here'), after = list.find(n => n.type === 'crisis' && n.phase === 'after');
        for (const n of list) {
            if (n.type === 'cut' || n.type === 'crack' || n.type === 'broken' || n.type === 'kept' || n.type === 'sworn' || n.type === 'mended') { if (n.type === 'crack' && list.some(o => o.type === 'broken' && o.id === n.id)) continue; if (n.type === 'kept' && list.some(o => o.type === 'crack' || o.type === 'broken')) continue; perform(n); }
            else if (n.type === 'change' && n.why && !after) carry(n.by); else if (n.type === 'turned') lit(n.id);
            else if (n.type === 'mark' && n.id !== 'ruin') kit.note(`It stays standing: ${n.text}`, { icon: 'flag', tone: 'good' });
            else if (n.type === 'note') { if (here && n.text === CRISES[here.id].here) continue; if (n.broke || n.echo) { if (n.echo) comeBack(n); else kit.note(n.text, { icon: 'warn', tone: 'bad' }); continue; } if (n.does) working(n.does, n.good); kit.note(n.text, { icon: n.does ? ICON[n.does] : n.icon, tone: n.tone || (n.does ? (n.good ? 'good' : 'warn') : after ? (after.well ? 'good' : 'bad') : list.some(o => o.type === 'crisis') ? 'warn' : '') }); }
            else if (n.type === 'era') { app.save(); kit.note('Saved. You can stop here and go on later.', { icon: 'save', tone: 'good', seconds: 5 }); }
        } return true;
    }

    // The fire with its stones can be tapped in the town, too: the nearest stone is meant.
    const hearth = button('hearth', '', e => { const all = app.s.x.stones.filter(o => o.down !== 'dam'); let best = null, far = 1e9; all.forEach((o, i) => { const q = app.stage.at(spot(i)), d = Math.hypot(q.x - e.clientX, q.y - e.clientY); if (d < far) { far = d; best = o.id; } }); if (best) show(best); }, 'The stones by the fire'); hearth.tabIndex = -1; app.layer.prepend(hearth); let hx = '';
    function around(s) { const all = s.x.stones.filter(o => o.down !== 'dam'), on = all.length && !kit.open && !app.kit.plate; hearth.hidden = !on; if (!on) return; const Q = all.map((o, i) => { const q = app.stage.at(spot(i)); return [q.x, q.y]; }), x0 = Math.min(...Q.map(q => q[0])) - 16, x1 = Math.max(...Q.map(q => q[0])) + 16, y0 = Math.min(...Q.map(q => q[1])) - 26, y1 = Math.max(...Q.map(q => q[1])) + 12, k = `translate(${Math.round(x0)}px,${Math.round(y0)}px)`, z = `${Math.round(x1 - x0)}|${Math.round(y1 - y0)}`; if (hx !== k + z) { hx = k + z; hearth.style.transform = k; hearth.style.width = `${Math.round(x1 - x0)}px`; hearth.style.height = `${Math.round(y1 - y0)}px`; } }

    let slow = 0; if (app.s.x.cut) perform({ type: 'cut', id: app.s.x.cut.id });
    return {
        refresh(s) { domains(s); stones(s); kit.dock(dock); question(s); }, news,
        frame(dt, s) { if (rite) draw(dt); if (echo && (echo.left -= dt) <= 0) { echo.el.remove(); echo = null; } if (path && (path.left -= dt) <= 0) unpath(); if ((slow -= dt) <= 0) { slow = .2; if (app.stage?.at) around(s); } },
        close() { removeEventListener('keydown', esc, true); shut(); unpath(); rite?.el.remove(); rite = null; queue.length = 0; echo?.el.remove(); bar.remove(); hearth.remove(); }
    };
}
