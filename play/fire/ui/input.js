// The hand on the picture: finger, mouse, wheel and keys. A tap opens what is under it, a drag moves the picture, and while something is being placed the ghost follows.
import { keepSays } from '../sim/keeps.js';
export function attachInput(app) {
    const scene = document.getElementById('scene'), canvas = app.canvas, on = new Map(); let moved = 0, start = null, gap = 0, ghost = null, byKey = false, speed = [0, 0], glide = 0, tapAt = 0;
    const local = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, live = () => app.playing && !document.querySelector('dialog[open]'), placer = () => app.shell.placer, cellAt = (x, y) => app.view?.pick?.(x, y)?.cell;
    scene.addEventListener('pointerdown', e => {
        if (!live() || e.button > 1) return; scene.setPointerCapture(e.pointerId); const [x, y] = local(e); on.set(e.pointerId, { x, y }); cancelAnimationFrame(glide); speed = [0, 0]; app.view?.hold?.(true); if (app.view) app.view.wanted = null; if (on.size === 1) { moved = 0; start = { x, y, t: performance.now(), place: e.target.closest?.('.label')?.dataset.place }; const c = placer()?.on ? cellAt(x, y) : null; if (c && placer().over(c)) { const [a, b] = placer().at(); ghost = [a - c[0], b - c[1]]; } else ghost = null; } else { const [a, b] = [...on.values()]; gap = Math.hypot(a.x - b.x, a.y - b.y); start = null; ghost = null; }
        if (document.activeElement && document.activeElement !== canvas && document.activeElement !== document.body) document.activeElement.blur();
    });
    scene.addEventListener('pointermove', e => {
        const p = on.get(e.pointerId); if (!p) { return; } const [x, y] = local(e), dx = x - p.x, dy = y - p.y; p.x = x; p.y = y; const v = app.view;
        if (on.size === 1) { moved += Math.hypot(dx, dy); if (ghost) { const c = cellAt(x, y); if (c && moved > 4) placer().to(c[0] + ghost[0], c[1] + ghost[1]); return; } if (moved > 7) { v?.pan?.(dx, dy); speed = [speed[0] * .6 + dx * .4, speed[1] * .6 + dy * .4]; tapAt = performance.now(); } }
        else { const [a, b] = [...on.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (gap > 8 && d > 8) v?.zoom?.(d / gap, (a.x + b.x) / 2, (a.y + b.y) / 2); gap = d; v?.pan?.(dx / 2, dy / 2); }
    });
    const up = e => {
        if (!on.delete(e.pointerId)) return; const had = ghost; if (on.size) { start = null; return; } app.view?.hold?.(false); ghost = null;
        if (e.type === 'pointerup' && start && moved <= 7 && performance.now() - start.t < 700) { tap(start); start = null; return; } start = null; if (!had && !app.still && !app.view?.hold && performance.now() - tapAt < 60 && Math.hypot(...speed) > 2) { const run = () => { speed = [speed[0] * .92, speed[1] * .92]; if (Math.hypot(...speed) < .4) return; app.view?.pan?.(speed[0], speed[1]); glide = requestAnimationFrame(run); }; glide = requestAnimationFrame(run); }
    };
    scene.addEventListener('pointerup', up); scene.addEventListener('pointercancel', up);
    // A finger's tap is followed by a click on whatever lies there by then. A page that has just opened or closed must not take it for its own.
    let tapped = -1e9; addEventListener('click', e => { if (performance.now() - tapped < 400 && e.isTrusted && !scene.contains(e.target)) { e.preventDefault(); e.stopPropagation(); } tapped = -1e9; }, true);
    function tap({ x, y, place }) {
        tapped = performance.now(); const v = app.view, hit = place ? { place: +place } : v?.pick?.(x, y); if (placer()?.on) { if (hit?.cell) placer().centre(hit.cell); return; } if (hit?.rival) return app.shell.across.tap(); if (!hit || Object.keys(hit).every(k => k === 'cell')) { if (app.shell.panel) app.close(); return; }
        if (hit.keep) { app.tell(keepSays(app.s, hit.keep), { icon: 'tree', long: true }); return; } if (app.shell.tapped(hit)) return; app.shell.close(); app.go(hit.place !== undefined ? { place: hit.place } : hit);
    }
    scene.addEventListener('wheel', e => { if (!live()) return; e.preventDefault(); const [x, y] = local(e); app.view?.zoom?.(Math.exp(-Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 20 : 1))) * .0028), x, y); }, { passive: false });
    addEventListener('pointerdown', () => { byKey = false; }, true);

    /* ---------- keys ---------- */

    const TABS = { t: 'town', b: 'build', r: 'research', w: 'world', g: 'story' }, held = new Set(); let walking = 0, was = 0;
    const walk = now => { if (!held.size || !live()) { walking = 0; return; } const dt = Math.min(.05, (now - was) / 1000); was = now; const k = 620 * dt; app.view?.pan?.(((held.has('ArrowLeft') ? 1 : 0) - (held.has('ArrowRight') ? 1 : 0)) * k, ((held.has('ArrowUp') ? 1 : 0) - (held.has('ArrowDown') ? 1 : 0)) * k); walking = requestAnimationFrame(walk); };
    // The Back button of a phone closes what is open. Only when nothing is open, and pressed twice, does it leave the game.
    let sure = 0; const guard = () => { if (history.state?.fire !== 1) history.pushState({ fire: 1 }, ''); };
    addEventListener('pointerdown', () => { if (app.playing) guard(); }, { passive: true });
    // While a battle fills the page, going back means Skip, and the other keys wait.
    const over = () => app.playing && app.picture !== 'flight' && !document.querySelector('dialog[open]') ? document.getElementById('skip') : null;
    addEventListener('popstate', () => {
        if (!app.playing) return; if (over()) { guard(); over().click(); return; } const box = document.querySelector('dialog[open]'); if (box) { guard(); box.dispatchEvent(new Event('cancel', { cancelable: true })); return; } if (placer()?.on) { guard(); placer().stop(); return; } if (app.shell.panel) { guard(); app.shell.stepBack(); return; }
        if (performance.now() - sure < 3500) { app.keep(); history.back(); return; } sure = performance.now(); app.tell('Your game is kept. Go back once more to leave.', { icon: 'warn' }); setTimeout(() => { if (app.playing) guard(); }, 3500);
    });
    addEventListener('keydown', e => {
        if (over()) { if (e.key === 'Escape') { e.preventDefault(); over().click(); } return; } if (!live() || e.ctrlKey || e.metaKey || e.altKey) return; const at = document.activeElement, field = at?.matches('input:not([type=checkbox]):not([type=radio]), select, textarea'), press = at?.matches('button, a, input, summary, [role=button]'), k = e.key; if (k === 'Tab') byKey = true; if (field && k !== 'Escape') return;
        if (k === 'Escape') { e.preventDefault(); if (placer()?.on) placer().stop(); else if (app.shell.panel) app.shell.stepBack(); else if (app.picture === 'world') app.look('town'); else app.views.town?.visit?.(false); return; }
        if (placer()?.on && k.startsWith('Arrow')) { e.preventDefault(); const t = ((app.view?.facing?.() || 0) % 4 + 4) % 4; let [dx, dz] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k]; for (let i = 0; i < t; i++) [dx, dz] = [dz, -dx]; placer().step(dx, dz); return; }
        if (k === ' ') { if (press && byKey) return; e.preventDefault(); if (at && at !== document.body) at.blur(); app.pause(); return; } if (k === 'Enter' && placer()?.on && !(press && byKey)) { e.preventDefault(); placer().put(); return; } if (e.repeat && !k.startsWith('Arrow')) return;
        if (k.startsWith('Arrow')) { if (at?.closest('#panel') && at.matches('input')) return; const box = at?.closest('#panel .body'); if (box && (k === 'ArrowUp' || k === 'ArrowDown') && byKey) return; e.preventDefault(); held.add(k); if (!walking) { was = performance.now(); walking = requestAnimationFrame(walk); } return; }
        const low = k.toLowerCase(); if (k >= '1' && k <= '3') app.pace([1, 2, 4][k - 1]); else if (TABS[low]) app.shell.toggle(TABS[low]); else if (low === 'q') app.view?.turn?.(-1); else if (low === 'e') app.view?.turn?.(1); else if (low === 'm') app.mute(); else if (low === 'f') app.look('town').then(v => v?.focus?.({ fire: true })); else if (k === '+' || k === '=') app.view?.zoom?.(1.25); else if (k === '-') app.view?.zoom?.(.8); else if (k === '?') app.open('help'); else return; e.preventDefault();
    });
    // What had the focus may be gone, such as a question that was answered. Whoever plays with the keys then goes on from the page that is open, or from the picture.
    app.refocus = () => { if (byKey && document.activeElement === document.body && document.hasFocus() && !document.body.classList.contains('scening') && !over()) (document.querySelector('dialog[open] h2, #panel:not([hidden]) h2') || canvas).focus({ preventScroll: true }); };
    addEventListener('keyup', e => held.delete(e.key)); addEventListener('blur', () => held.clear());
}
