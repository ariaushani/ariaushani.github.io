// Small helpers for the page, and how numbers and dates are written. The setters remember what they wrote and touch the page only when something is different.
import { asset } from './assets.js';
import { GOODS, START_DAY, TICK } from './data.js';

export const $ = id => document.getElementById(id);
export const make = (tag, cls = '', ...inside) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...inside.filter(v => v !== null && v !== undefined && v !== false)); return e; };
export const button = (cls, name, ...inside) => { const b = make('button', cls, ...inside); b.type = 'button'; if (name) b.setAttribute('aria-label', name); return b; };
export const heading = (level, id, ...inside) => { const h = make(`h${level}`, '', ...inside); if (id) h.id = id; return h; };

const last = new WeakMap();
export const fresh = (e, key, v) => { let m = last.get(e); if (!m) last.set(e, m = {}); if (m[key] === v) return false; m[key] = v; return true; };
export const text = (e, v) => { v = String(v); if (fresh(e, 'text', v)) e.textContent = v; };
export const show = (e, on) => { if (fresh(e, 'show', !!on)) e.hidden = !on; };
export const mark = (e, name, on) => { if (fresh(e, `.${name}`, !!on)) e.classList.toggle(name, !!on); };
export const style = (e, name, v) => { if (fresh(e, name, v)) e.style.setProperty(name, v); };
export const attr = (e, name, v) => { if (!fresh(e, name, v)) return; if (v === null || v === undefined || v === false) e.removeAttribute(name); else e.setAttribute(name, v); };
// Put a list on the page again only when what it says has changed.
export const refill = (e, as, build) => { if (!fresh(e, 'as', typeof as === 'string' ? as : JSON.stringify(as))) return false; e.replaceChildren(...build()); return true; };

/* ---------- numbers and dates ---------- */

const EN = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 }), fixed = (v, d) => String(+v.toFixed(d));
const sized = n => {
    const v = Math.abs(n);
    if (v >= 1e6) return `${fixed(v / 1e6, 1)}M`;
    if (v >= 1e4) return `${fixed(v / 1e3, v >= 1e5 ? 0 : 1)}k`;
    return v >= 10 ? EN.format(Math.round(v)) : fixed(v, v < 1 ? 2 : 1);
};
export const num = n => { const s = sized(n); return n < 0 && s !== '0' ? `−${s}` : s; };
// Money is kept in billions of dollars, people in thousands.
export const cash = n => {
    const v = Math.abs(n), s = v >= 1000 ? `$${fixed(v / 1000, v >= 1e4 ? 1 : 2)}T` : v >= 100 ? `$${Math.round(v)}B` : v >= 1 ? `$${fixed(v, 1)}B` : v >= .0005 ? `$${Math.round(v * 1000)}M` : '$0';
    return n < 0 && s !== '$0' ? `−${s}` : s;
};
export const crowd = n => { const v = Math.abs(n), s = v >= 1e6 ? `${fixed(v / 1e6, 2)}B` : v >= 1000 ? `${fixed(v / 1000, v >= 1e5 ? 0 : 1)}M` : v < .05 ? '0' : `${fixed(v, v < 10 ? 1 : 0)}k`; return n < 0 && s !== '0' ? `−${s}` : s; };
export const amount = (res, n) => res === 'money' ? cash(n) : res === 'people' ? crowd(n) : num(n);
export const signed = (res, n) => { const s = amount(res, Math.abs(n)); return s === '0' || s === '$0' ? '0' : `${n > 0 ? '+' : '−'}${s}`; };
export const share = v => `${Math.round(v * 100)}%`;
export const count = (n, one, many = `${one}s`) => `${EN.format(n)} ${n === 1 ? one : many}`;
export const lower = s => s ? s[0].toLowerCase() + s.slice(1) : '';
export const upper = s => s ? s[0].toUpperCase() + s.slice(1) : '';
export const goods = res => GOODS[res]?.name || (res === 'power' ? 'Power' : res);
export const listed = all => all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`;

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }), SHORT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const at = t => new Date((START_DAY + Math.floor(t / TICK)) * 864e5);
export const date = t => DAY.format(at(t)), shortDate = t => SHORT.format(at(t));
export const days = n => { n = Math.max(0, Math.ceil(n)); return n >= 730 ? `${Math.round(n / 365)} years` : n >= 120 ? `${Math.round(n / 30.4)} months` : count(n, 'day'); };

/* ---------- flags ---------- */

export const flagOf = nation => asset(`flags/${nation.iso2}.svg`);
export const flag = (nation, cls = '') => { const i = make('img', `flag ${cls}`.trim()); i.alt = ''; i.width = 28; i.height = 21; i.decoding = 'async'; i.draggable = false; if (nation) attr(i, 'src', flagOf(nation)); return i; };
export const setFlag = (i, nation) => attr(i, 'src', flagOf(nation));

// Looking for a name without its accents: 2 when a word of it starts so, 1 when it is somewhere inside, else 0.
const bare = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const like = (name, words) => { const n = ` ${bare(name)}`, w = bare(words.trim()); return n.includes(` ${w}`) ? 2 : n.includes(w) ? 1 : 0; };
