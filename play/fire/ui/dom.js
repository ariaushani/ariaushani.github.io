// What the shell and all panels are made of: small helpers for the page, numbers in words, and the parts that look the same everywhere (a command that says why not, a price, a list of reasons).
// Text always goes in with textContent. Names are typed by players and saves come from files, so nothing here ever reads HTML.
//
// A panel:   panel('trade', { title, icon, says, size, view, open(box, app, show) → { refresh(s), follow(show), tap(what), back(), close() } })
// The setters remember what they wrote and touch the page only when something is different, so `refresh` may run four times a second.
import { span } from '../sim/core.js';
import { BUILDS, GOODS } from '../data/index.js';
import { goodIcon, icon } from './icons.js';
export { goodIcon, icon, span };

export const $ = id => document.getElementById(id);
// add(box, a, b, …) skips what is not there (null, false, ''), which the browser's own append would write out as a word.
export const add = (e, ...inside) => { e.append(...inside.flat().filter(real)); return e; };
const real = v => v !== null && v !== undefined && v !== false && v !== '';
export const make = (tag, cls = '', ...inside) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...inside.flat().filter(real)); return e; };
// button('btn', 'Go on', () => …) or button('icon-btn', icon('close'), fn, 'Close') where the last is the name for a screen reader.
export const button = (cls, inside, press, name) => { const b = make('button', cls, inside); b.type = 'button'; if (name) b.setAttribute('aria-label', name); if (press) b.addEventListener('click', press); return b; };
let ids = 0; export const uid = (p = 'x') => `${p}${++ids}`;
const value = (v, ...a) => typeof v === 'function' ? v(...a) : v;

const last = new WeakMap();
export const fresh = (e, key, v) => { let m = last.get(e); if (!m) last.set(e, m = {}); if (m[key] === v) return false; m[key] = v; return true; };
export const text = (e, v) => { v = String(v ?? ''); if (fresh(e, 'text', v)) e.textContent = v; return e; };
export const show = (e, on) => { if (fresh(e, 'show', !!on)) e.hidden = !on; return e; };
export const mark = (e, name, on) => { if (fresh(e, `.${name}`, !!on)) e.classList.toggle(name, !!on); return e; };
export const style = (e, name, v) => { if (fresh(e, name, v)) e.style.setProperty(name, v); return e; };
export const attr = (e, name, v) => { if (!fresh(e, `@${name}`, v)) return e; if (v === null || v === undefined || v === false) e.removeAttribute(name); else e.setAttribute(name, v === true ? '' : v); return e; };
// Fill an element again only when what it says has changed. Good for things nobody taps; for rows with buttons use `each`, which keeps the buttons and the keyboard's place.
export const refill = (e, as, build) => { if (!fresh(e, 'as', typeof as === 'string' ? as : JSON.stringify(as))) return false; e.replaceChildren(...[build()].flat(3).filter(real)); return true; };
// A list that keeps its rows: `build(item)` makes a row once ({ el, refresh? } or an element), `update(row, item)` runs every time.
const rows = new WeakMap();
export function each(e, items, key, build, update) {
    const old = rows.get(e) || new Map(), now = new Map(); let at = e.firstChild;
    items.forEach((item, i) => { let k = String(key(item, i)); while (now.has(k)) k += '+'; let row = old.get(k); if (!row) { row = build(item, i); if (row instanceof Node) row = { el: row }; } now.set(k, row); if (row.el === at) at = at.nextSibling; else e.insertBefore(row.el, at); if (update) update(row, item, i); else row.refresh?.(item, i); });
    for (const [k, row] of old) if (now.get(k) !== row) row.el.remove(); rows.set(e, now);
}

/* ---------- numbers in words ---------- */

const EN = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 }), fixed = (v, d) => String(+v.toFixed(d));
const sized = v => v >= 1e6 ? `${fixed(v / 1e6, 1)}M` : v >= 1e4 ? `${fixed(v / 1e3, v >= 1e5 ? 0 : 1)}k` : v >= 100 ? EN.format(Math.round(v)) : fixed(v, 1);
export const num = n => { const s = sized(Math.abs(n)); return n < 0 && s !== '0' ? `−${s}` : s; };
export const signed = n => { const s = sized(Math.abs(n)); return s === '0' ? '0' : `${n > 0 ? '+' : '−'}${s}`; };
export const per = n => `${signed(n)} a season`;
export const share = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.round(Math.abs(v) * 100)}%`;        // a change: +20%
export const count = (n, one, many = `${one}s`) => `${EN.format(n)} ${n === 1 ? one : many}`;
export const lower = s => s && !/^[A-Z][A-Z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s || '';
export const upper = s => s ? s[0].toUpperCase() + s.slice(1) : '';
// Time left or gone: 2:05, 3 h 20 min, 4 d 6 h.
export const clock = s => { s = Math.max(0, Math.round(s)); const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60; return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m}:${String(s % 60).padStart(2, '0')}`; };
export { listed } from '../sim/core.js';
export const soon = seconds => seconds === null || seconds === undefined || seconds === Infinity || seconds > 86400 ? '' : `in about ${span(seconds)}`;

/* ---------- panels ---------- */

export const panels = new Map();
export const panel = (id, def) => { panels.set(id, { id, ...def }); };

/* ---------- parts ---------- */

// A picture of a building, a unit or a good, made from its model as soon as view/thumbs.js is there; until then its icon.
let photo = null; const waiting = new Set(); export const setThumbs = fn => { photo = fn; for (const w of waiting) w(); waiting.clear(); };
export function picture(kind, size = 48) {
    const B = BUILDS[kind], box = make('span', 'pic', GOODS[kind] ? goodIcon(kind) : icon(B ? lineIcon(B.line) : 'star')); box.style.setProperty('--size', `${size}px`); box.setAttribute('aria-hidden', 'true');
    // The source is filled a few frames after it is asked for: copy it until there is something on it.
    const take = (tries = 90) => { try { const from = photo(kind, size); if (!from) return; const c = document.createElement('canvas'); c.width = from.width; c.height = from.height; const g = c.getContext('2d', { willReadFrequently: true }), copy = () => { g.clearRect(0, 0, c.width, c.height); g.drawImage(from, 0, 0); if (g.getImageData(0, 0, c.width, c.height).data.some(v => v)) box.replaceChildren(c); else if (tries-- > 0) requestAnimationFrame(copy); }; copy(); } catch { /* the icon stays */ } }; if (GOODS[kind]) return box; if (photo) take(); else waiting.add(() => take()); return box;
}
const LINE = { hearth: 'fire', home: 'home', store: 'store', larder: 'food', forage: 'food', fish: 'fish', hunt: 'hides', farm: 'food', herds: 'horses', wood: 'wood', stone: 'stone', clay: 'bricks', vein: 'metal', metal: 'metal', kiln: 'bricks', weave: 'cloth', tools: 'tools', learn: 'idea', health: 'health', watch: 'watch', guard: 'guard', wall: 'wall', harbour: 'ships', market: 'trade', carts: 'cart', faith: 'spirit', wonder: 'star', power: 'power' };
export const lineIcon = line => LINE[line] || 'build';

// A thin line that fills up. label: what a screen reader says.
export function meter(label) { const fill = make('i'), el = make('span', 'meter', fill); el.setAttribute('role', 'progressbar'); el.setAttribute('aria-label', label); el.setAttribute('aria-valuemin', 0); el.setAttribute('aria-valuemax', 100); return { el, set(k) { k = Math.min(1, Math.max(0, k || 0)); style(fill, 'transform', `scaleX(${k.toFixed(3)})`); attr(el, 'aria-valuenow', Math.round(k * 100)); mark(el, 'full', k >= 1); } }; }
// The colour of a people.
export const badge = colour => { const e = make('i', 'pp-badge'); if (/^#[0-9a-f]{6}$/i.test(colour)) e.style.background = colour; return e; };
export const block = (title, ...inside) => make('section', 'block', title && make('h3', '', title), ...inside);
// "What it is" on the left, what it says on the right: const f = fact('People'); f.set('6 of 8', 'good' | 'bad' | '')
export function fact(name) { const v = make('dd'), el = make('div', 'fact', make('dt', '', name), v); return { el, set(t, tone = '') { text(v, t); mark(v, 'good', tone === 'good'); mark(v, 'bad', tone === 'bad'); } }; }
export const facts = (...all) => make('dl', 'facts', ...all.map(f => f.el));
// Why a number is what it is: [{ by, why }]; `as` says how to write by (share for .2 → +20%, signed for points or goods).
export const reasons = (box, all, as = signed) => refill(box, all.map(e => [e.why, as(e.by)]), () => all.map(e => make('li', e.by < 0 ? 'bad' : 'good', make('span', '', e.why), make('b', '', as(e.by)))));

const WAY = s => s.good ? `Ways to get ${lower(GOODS[s.good]?.name)}` : s.build ? `Build: ${lower(BUILDS[s.build]?.name)}` : s.tech || s.opens ? 'See the idea' : s.line === 'home' ? 'Build a home' : s.line === 'store' ? 'Build more room' : s.busy ? 'Who works where' : s.tab === 'research' ? 'Choose an idea' : 'Go there';
export const wayName = s => s ? WAY(s) : '';
// The rules' why[] as a list, each line with its way there. Call refresh(why) as often as you like.
export function whys(app) { const el = make('ul', 'whys'); return { el, refresh(all) { show(el, all.length); each(el, all, (w, i) => i + JSON.stringify(w.show || 0) + (w.wait ? 1 : 0), w => { const says = make('span', 'says'), go = w.show ? button('link', wayName(w.show), () => app.go(w.show)) : null; return { el: make('li', '', icon(w.wait ? 'clock' : 'lock'), says, go), says }; }, (row, w) => text(row.says, w.wait && !/about/.test(w.text) ? `${w.text} ${upper(soon(w.wait))}.` : w.text)); } }; }

// A button for a command. It asks the rules itself; when they say no it is grey, says why, what is missing and how long that takes, and can still be reached and pressed.
//   const d = deed(app, { label: 'Build it' | () => …, command: () => ({ do: 'build', kind }) , then(got) {…}, cls: 'btn' | 'btn quiet' | 'btn small', name: () => 'for screen readers', ask: { title, text, yes }, instead: () => … (when a step comes before the command, such as choosing a place) })
//   put d.el on the page, call d.refresh() in your refresh.   quietly: true leaves the reasons out (when several buttons share one list).
export function deed(app, { label, command, then, cls = 'btn', name, ask, instead, quietly }) {
    const says = make('span'), b = button(cls, says, press), why = whys(app), el = make('div', 'deed', b, quietly ? null : why.el); why.el.id = uid('why');
    function state() { const c = command(); return c ? app.can(c) : { ok: false, why: [] }; }
    async function press() { if (!state().ok) { why.el.classList.remove('nudge'); void why.el.offsetWidth; why.el.classList.add('nudge'); const r = state(); if (quietly || !r.why.length) app.refuse(r.why); else app.tell(r.why[0].text); return; } if (instead) return instead(); if (ask && !await app.ask(ask)) return; const r = app.act(command()); if (r.ok) then?.(r.got); }
    const d = { el, button: b, refresh() { const r = state(); attr(b, 'aria-disabled', r.ok ? null : 'true'); attr(b, 'aria-describedby', r.ok || quietly ? null : why.el.id); text(says, value(label)); if (name) attr(b, 'aria-label', value(name)); why.refresh(r.why); return r.ok; } }; d.refresh(); return d;
}
// What something costs: an icon and a number for each good. What is missing is lit, and says "12 of 24".
export function price(app) {
    const el = make('ul', 'price'); return { el, refresh(cost) { const T = app.town; each(el, Object.entries(cost), ([g]) => g, ([g]) => { const n = make('span', 'n'), vh = make('span', 'vh'); return { el: make('li', '', goodIcon(g), n, vh), n, vh }; }, (row, [g, n]) => { const have = Math.floor(T.goods[g] || 0), short = (T.goods[g] || 0) < n - 1e-6; mark(row.el, 'short', short); text(row.n, short ? `${num(have)} of ${num(n)}` : num(n)); text(row.vh, ` ${lower(GOODS[g].name)}${short ? `, ${num(Math.ceil(n - (T.goods[g] || 0)))} missing` : ''}`); }); } };
}
// Pages inside a panel: const sw = switcher([['all', 'All'], ['near', 'Near']], id => …); sw.set('near')
export function switcher(all, pick, label = 'View') { const el = make('div', 'switch'), by = {}; el.setAttribute('role', 'group'); el.setAttribute('aria-label', label); for (const [id, name] of all) el.append(by[id] = button('', name, () => { set(id); pick(id); })); const set = id => { for (const k in by) attr(by[k], 'aria-pressed', String(k === id)); }; set(all[0][0]); return { el, set }; }
// On or off: const t = toggle('Steward', on => …); t.set(true)
export function toggle(label, change, says) { const box = document.createElement('input'), el = make('label', 'toggle', make('span', '', make('b', '', label), says && make('small', '', says)), box, make('i')); box.type = 'checkbox'; box.setAttribute('role', 'switch'); box.addEventListener('change', () => change(box.checked)); return { el, box, set(on) { if (box.checked !== !!on) box.checked = !!on; } }; }
