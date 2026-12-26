// A rocket as a small flat drawing, for lists and for devices without the fine picture; and the styles of all pages of the space programme.
//   rocketArt(design, { height, part }) → an svg element · numbers for these pages: far(m), quick(v), mass(t)
import { PARTS } from '../data/parts.js';

if (!document.querySelector('link[data-space]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./space.css', import.meta.url); l.dataset.space = ''; document.head.append(l); }
const NS = 'http://www.w3.org/2000/svg', el = (tag, at, ...inside) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); e.append(...inside.filter(Boolean)); return e; };
export function rocketArt(D, { height = 120, part } = {}) {
    const P = PARTS[D.payload], g = el('g', {}); let y = 0, wide = P.d; const box = (x, y0, w, h, fill, more = {}) => el('rect', { x, y: y0, width: w, height: h, fill, ...more }), hull = '#D9DEE4', shade = '#A9B2BC', dark = '#39424D', band = 'var(--us, #4fb3ff)';
    // From the top down: y grows towards the ground.
    const ends = D.stages.length ? PARTS[D.stages.at(-1).tanks[0]].d : P.d, cover = Math.max(P.d * 1.12, ends * .9), top = el('g', { class: part === 'payload' ? 'here' : '' });
    if (P.bare) { top.append(el('path', { d: `M${-P.d * .18} 0L${P.d * .18} 0L${P.d / 2} ${P.h * .7}L${P.d / 2} ${P.h}L${-P.d / 2} ${P.h}L${-P.d / 2} ${P.h * .7}Z`, fill: hull }), box(-P.d * .14, P.h * .36, P.d * .28, P.h * .16, dark)); y = P.h; wide = P.d; }
    else { const h = P.h + cover * .9; top.append(el('path', { d: `M0 0C${cover * .32} ${cover * .28} ${cover / 2} ${cover * .7} ${cover / 2} ${cover * 1.1}L${cover / 2} ${h}L${-cover / 2} ${h}L${-cover / 2} ${cover * 1.1}C${-cover / 2} ${cover * .7} ${-cover * .32} ${cover * .28} 0 0Z`, fill: hull }), el('path', { d: `M0 ${cover * .3}V${h}`, stroke: shade, 'stroke-width': cover * .03, fill: 'none' })); y = h; wide = cover; } g.append(top);
    const all = [...D.stages].reverse(); all.forEach((st, i) => {
        const n = D.stages.length - 1 - i, T = st.tanks.map(t => PARTS[t]), d = T[0].d, E = PARTS[st.engine], long = T.reduce((a, t) => a + t.h, 0), S = el('g', { class: part === n ? 'here' : '' }); if (Math.abs(wide - d) > .05) { S.append(el('path', { d: `M${-wide / 2} ${y}L${wide / 2} ${y}L${d / 2} ${y + 1.2}L${-d / 2} ${y + 1.2}Z`, fill: shade })); y += 1.2; } S.append(box(-d / 2, y, d, long, hull), box(d * .24, y, d * .26, long, shade, { opacity: .55 })); let at = y; for (const t of T) { at += t.h; S.append(box(-d / 2, at - .28, d, .28, dark, { opacity: .7 })); } S.append(box(-d / 2, y + .5, d, Math.min(1, long * .12), band)); y += long;
        const show = Math.min(st.n || 1, 5), w = Math.min(E.d, d / show * .92), eh = E.h * .8; for (let k = 0; k < show; k++) { const x = (k - (show - 1) / 2) * d / show * (show > 1 ? 1 : 0); S.append(el('path', { d: `M${x - w * .22} ${y}L${x + w * .22} ${y}L${x + w / 2} ${y + eh}L${x - w / 2} ${y + eh}Z`, fill: '#77818C' })); }
        if (n === 0) { if (st.boosters) { const B = PARTS[st.boosters], h = Math.min(B.h, long + eh), sides = (st.boostersN || 2) > 2 ? [-1, 1, -.42, .42] : [-1, 1]; for (const q of sides) { const x = q * (d / 2 + B.d / 2) * (Math.abs(q) < 1 ? 1 : 1); S.append(el('path', { d: `M${x - B.d / 2} ${y + eh}V${y + eh - h + B.d}L${x} ${y + eh - h}L${x + B.d / 2} ${y + eh - h + B.d}V${y + eh}Z`, fill: Math.abs(q) < 1 ? '#C3CAD1' : '#EDF0F3', stroke: dark, 'stroke-width': .12 })); } } if (D.extras?.includes('p_fins')) for (const q of [-1, 1]) S.append(el('path', { d: `M${q * d / 2} ${y - 2.6}L${q * (d / 2 + 1.5)} ${y + .2}L${q * (d / 2 + 1.5)} ${y + 1}L${q * d / 2} ${y}Z`, fill: band })); if (D.extras?.includes('p_flyback')) for (const q of [-1, 1]) S.append(el('path', { d: `M${q * d / 2} ${y}L${q * (d / 2 + .5)} ${y - 4}`, stroke: dark, 'stroke-width': .5 })); }
        y += eh; wide = d; g.append(S);
    });
    const half = Math.max(4, ...D.stages.map((st, i) => PARTS[st.tanks[0]].d / 2 + (i === 0 && st.boosters ? PARTS[st.boosters].d : 0) + 1.7), cover / 2 + .4), s = el('svg', { viewBox: `${-half} -0.5 ${half * 2} ${y + 1}`, height, width: Math.max(18, Math.round(height * half * 2 / (y + 1))), class: 'rk', 'aria-hidden': 'true' }, g); return s;
}
const EN = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
export const far = m => { m = Math.max(0, m); return m < 1000 ? `${Math.round(m)} m` : m < 1e4 ? `${(m / 1000).toFixed(1)} km` : `${EN.format(Math.round(m / 1000))} km`; };
export const quick = v => Math.abs(v) < 1000 ? `${Math.round(v)} m/s` : `${(v / 1000).toFixed(2)} km/s`;
export const mass = t => t < 10 ? `${t.toFixed(1)} t` : `${EN.format(Math.round(t))} t`;
export const clock = s => { s = Math.max(0, Math.round(s)); const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60; return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m}:${String(s % 60).padStart(2, '0')}`; };
