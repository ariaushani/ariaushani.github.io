// Small helpers for the page. The setters remember what they wrote and touch the page only when something is different.
import { TICK } from './data.js';

export const $ = id => document.getElementById(id);
export const make = (tag, cls = '', ...inside) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...inside); return e; };
export const button = (cls, name, ...inside) => { const b = make('button', cls, ...inside); b.type = 'button'; if (name) b.setAttribute('aria-label', name); return b; };

const last = new WeakMap();
export const fresh = (e, key, v) => { let m = last.get(e); if (!m) last.set(e, m = {}); if (m[key] === v) return false; m[key] = v; return true; };
export const text = (e, v) => { if (fresh(e, 'text', v)) e.textContent = v; };
export const show = (e, on) => { if (fresh(e, 'show', !!on)) e.hidden = !on; };
export const mark = (e, name, on) => { if (fresh(e, `.${name}`, !!on)) e.classList.toggle(name, !!on); };
export const style = (e, name, v) => { if (fresh(e, name, v)) e.style.setProperty(name, v); };
export const attr = (e, name, v) => { if (fresh(e, name, v)) e.setAttribute(name, v); };

export const time = steps => { const s = Math.max(0, Math.floor(steps / TICK)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const lower = s => s[0].toLowerCase() + s.slice(1);
export const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
