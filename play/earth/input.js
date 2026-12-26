// Mouse, keys and touch over the globe. The letters of the order card belong to hud.js; everything else is here.
//
// Mouse: drag moves the Earth from far off and draws a box near the ground (Shift draws one anywhere) · right click gives an order, right drag moves the Earth
//        · middle drag, or Alt and drag, turns and tilts · the wheel zooms to the pointer · double click takes all of a kind in view.
// Touch: a tap chooses or gives an order · one finger moves the Earth, two zoom, turn and tilt · holding draws a box.
// Keys: arrows move, + and - zoom, [ and ] turn, Home finds the capital, Space goes to the last alert, 1-9 are groups (Ctrl sets them), Tab the next idle force.
import { BUILDINGS, UNITS } from './data.js';
import { clamp } from './globe.js';

const BOXES = 95, SLACK = 6, HOLD = 380, TWICE = 340;         // tiles away from which a drag draws a box; pixels before a press is a drag; milliseconds
const PAN = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

// What a right click, or a tap with forces chosen, means at this spot.
export function meaning({ units, thing, place, foe, own, add }) {
    if (!units.length) return null;
    const ids = units.map(u => u.id), more = !!add, at = place && { x: place[0], y: place[1], z: place[2] };
    if (thing && foe(thing)) return { do: 'attack', ids, id: thing.id, more };
    if (thing && own(thing) && (thing.type === 'airbase' || thing.line === 'carrier') && units.some(u => UNITS[u.line].kind === 'air')) return { do: 'base', ids: units.filter(u => UNITS[u.line].kind === 'air').map(u => u.id), id: thing.id };
    return at && { do: 'move', ids, ...at, more };
}

export function createInput({ canvas, ui, cam, view, act, state, world }) {
    const box = document.createElement('div'); box.className = 'box'; box.hidden = true; box.setAttribute('aria-hidden', 'true'); canvas.after(box);
    const fingers = new Map(), keys = new Set(); let press = null, pair = null, last = { t: 0, id: 0 }, at = { x: -1, y: -1, over: false }, edge = [0, 0], holding = 0;
    const point = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const playing = () => ui.mode === 'play' && ui.screen !== 'help' && ui.screen !== 'menu', chosen = () => { const s = state(); return s ? s.units.filter(u => ui.sel.has(u.id) && u.p === ui.me) : []; };
    const foe = o => o.p !== undefined && o.p !== ui.me && !act.friend(o.p);

    function give(x, y, more) {
        const { place, unit, building, city } = view.pick(x, y), s = state(); if (!s) return;
        const thing = unit || building || null;
        if (ui.placing) { if (place) act.build(ui.placing.type, place, more); return; }
        if (ui.order) { act.aim(ui.order, { place, thing, city, more }); if (!more) act.arm(null); return; }
        const houses = s.buildings.filter(b => ui.sel.has(b.id) && b.p === ui.me);
        if (houses.length && place && !chosen().length) { for (const b of houses) if (BUILDINGS[b.type].trains) act.order({ do: 'rally', id: b.id, x: place[0], y: place[1], z: place[2] }); view.mark(place, 'rally'); return; }
        const cmd = meaning({ units: chosen(), thing, place, foe, own: o => o.p === ui.me, add: more }); if (!cmd) return;
        if (act.order(cmd).ok) view.mark(cmd.do === 'attack' ? [thing.x, thing.y, thing.z] : place, cmd.do === 'attack' ? 'attack' : 'move');
    }
    function choose(x, y, add, all) {
        const { unit, building, city, place } = view.pick(x, y), s = state(); if (!s) return;
        const now = performance.now(), o = unit || building; if (!o) { if (city !== null && city !== undefined && city >= 0) { act.city(city); if (!add) act.select([], false); } else { act.city(-1); if (!add) act.select([], false); } if (place && now - last.t < TWICE && last.id === -1) act.look(place, cam.dist * .45); last = { t: now, id: -1 }; return; }
        const twice = all || (now - last.t < TWICE && last.id === o.id); last = { t: now, id: o.id };
        if (twice && o.line && o.p === ui.me) act.select(view.inside(0, 0, canvas.clientWidth, canvas.clientHeight).filter(id => { const u = s.units.find(v => v.id === id); return u && u.p === ui.me && u.line === o.line; }), add);
        else if (add && ui.sel.has(o.id)) act.select([...ui.sel].filter(id => id !== o.id), false); else act.select([o.id], add && o.p === ui.me);
        act.city(-1);
    }
    function drawBox(x, y) { box.hidden = false; box.style.transform = `translate(${Math.min(x, press.x)}px, ${Math.min(y, press.y)}px)`; box.style.width = `${Math.abs(x - press.x)}px`; box.style.height = `${Math.abs(y - press.y)}px`; }
    function closeBox(x, y, add) {
        box.hidden = true; const s = state(); if (!s) return;
        const ids = view.inside(Math.min(x, press.x), Math.min(y, press.y), Math.max(x, press.x), Math.max(y, press.y)).filter(id => { const u = s.units.find(v => v.id === id); return u && u.p === ui.me; });
        act.select(ids, add); if (ids.length) act.city(-1);
    }

    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => {
        const [x, y] = point(e); canvas.setPointerCapture?.(e.pointerId); ui.touch = e.pointerType === 'touch'; act.wake();
        if (document.activeElement && document.activeElement !== document.body && document.activeElement !== canvas) document.activeElement.blur?.();
        if (ui.touch) {
            fingers.set(e.pointerId, [x, y]);
            if (fingers.size === 2) { clearTimeout(holding); cam.release(); box.hidden = true; press = null; const [a, b] = [...fingers.values()]; pair = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), a: Math.atan2(b[1] - a[1], b[0] - a[0]), y: (a[1] + b[1]) / 2, x: (a[0] + b[0]) / 2, how: '' }; return; }
            if (fingers.size > 1) return;
            press = { x, y, how: '', touch: true }; clearTimeout(holding);
            holding = setTimeout(() => { if (press && !press.how && playing() && !cam.riding) { press.how = 'box'; navigator.vibrate?.(12); drawBox(press.x + 1, press.y + 1); } }, HOLD); return;
        }
        press = { x, y, button: e.button, how: '', shift: e.shiftKey, alt: e.altKey || e.button === 1 }; if (e.button === 1) e.preventDefault();
    });
    canvas.addEventListener('pointermove', e => {
        const [x, y] = point(e); at = { x, y, over: e.pointerType !== 'touch' };
        if (e.pointerType === 'touch') {
            if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, [x, y]);
            if (pair && fingers.size === 2) {
                const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), an = Math.atan2(b[1] - a[1], b[0] - a[0]), my = (a[1] + b[1]) / 2, mx = (a[0] + b[0]) / 2; let da = an - pair.a; da = Math.atan2(Math.sin(da), Math.cos(da));
                // Whichever moves first wins, so that a pinch doesn't tilt and a tilt doesn't zoom.
                if (!pair.how) { if (Math.abs(Math.log(d / pair.d)) > .06) pair.how = 'zoom'; else if (Math.abs(da) > .12) pair.how = 'zoom'; else if (Math.abs(my - pair.y) > 14) pair.how = 'tilt'; else return; pair.d = d; pair.a = an; pair.y = my; pair.x = mx; return; }
                if (pair.how === 'zoom') { cam.zoom(-Math.log(d / pair.d) / .16, mx, my); cam.turn(-da); } else cam.turn(0, (my - pair.y) * -.004);
                pair.d = d; pair.a = an; pair.y = my; pair.x = mx; return;
            }
        }
        if (!press) return;
        const dx = x - press.x, dy = y - press.y;
        if (!press.how && Math.hypot(dx, dy) > (press.touch ? 10 : SLACK)) {
            clearTimeout(holding);
            press.how = press.alt || cam.riding ? 'turn' : press.touch ? 'pan' : press.button === 2 ? 'pan' : playing() && (press.shift || cam.dist < BOXES) && !ui.placing && !ui.order ? 'box' : 'pan';
            if (press.how === 'pan') { if (!cam.grab(press.x, press.y)) press.how = 'turn'; canvas.classList.add('grabbing'); } press.lx = x; press.ly = y;
        }
        if (press.how === 'pan') cam.drag(x, y); else if (press.how === 'box') drawBox(x, y); else if (press.how === 'turn') { cam.turn((x - press.lx) * .006, (y - press.ly) * -.004); press.lx = x; press.ly = y; }
    });
    const lift = e => {
        const [x, y] = point(e); clearTimeout(holding);
        if (e.pointerType === 'touch') { fingers.delete(e.pointerId); if (pair) { if (!fingers.size) pair = null; press = null; return; } }
        if (!press) return; const p = press; canvas.classList.remove('grabbing');
        if (p.how === 'pan') cam.release();
        else if (p.how === 'box') closeBox(x, y, e.shiftKey);
        else if (!p.how && playing() && e.type === 'pointerup') {
            if (p.touch) { const pick = view.pick(x, y), o = pick.unit || pick.building; if (ui.placing || ui.order) give(x, y); else if (chosen().length && !(o && o.p === ui.me && !(o.type === 'airbase' || o.line === 'carrier'))) give(x, y); else choose(x, y); }
            else if (p.button === 0) { if (ui.placing || ui.order) give(x, y, e.shiftKey); else choose(x, y, e.shiftKey, e.ctrlKey || e.metaKey); }
            else if (p.button === 2) { if (ui.placing || ui.order) act.arm(null); else give(x, y, e.shiftKey); }
        } else if (!p.how && ui.mode === 'setup' && e.type === 'pointerup') { const { place } = view.pick(x, y); if (place) act.country?.(world().regionAt(place)); }
        press = null; box.hidden = true;
    };
    canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
    canvas.addEventListener('pointerleave', () => { at.over = false; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); act.wake(); const [x, y] = point(e), n = e.deltaMode === 1 ? e.deltaY / 3 : e.deltaMode === 2 ? e.deltaY : e.deltaY / 100; cam.zoom(clamp(n, -4, 4), x, y); }, { passive: false });
    addEventListener('keydown', e => {
        if (e.target.closest?.('input, select, textarea, [role="listbox"]')) return;
        if (e.key === 'Escape') { act.cancel(); return; }
        if (ui.mode !== 'play') return;
        if (!playing()) return;
        const digit = /^Digit([1-9])$/.exec(e.code)?.[1];
        if (PAN[e.key]) { if (!e.target.closest?.('[role="tablist"], [role="radiogroup"]')) { keys.add(e.key); e.preventDefault(); } }
        else if (e.ctrlKey || e.metaKey) { if (digit) { act.group(+digit, true); e.preventDefault(); } }
        else if (digit) act.group(+digit, false, e.shiftKey);
        else if (e.key === '+' || e.key === '=') cam.zoom(-2); else if (e.key === '-' || e.key === '_') cam.zoom(2);
        else if (e.key === '[') cam.turn(-.26); else if (e.key === ']') cam.turn(.26); else if (e.key === '\\') cam.northUp();
        else if (e.key === 'Home') act.home(); else if (e.key === 'Tab' && !e.target.closest?.('button, a')) { act.idle(e.shiftKey ? -1 : 1); e.preventDefault(); }
        else if (e.key === ' ' && !e.target.closest?.('button, a, summary')) { act.alert(); e.preventDefault(); }
    });
    addEventListener('keyup', e => keys.delete(e.key)); addEventListener('blur', () => { keys.clear(); cam.push(0, 0); if (press?.how === 'pan') cam.release(); press = null; pair = null; fingers.clear(); box.hidden = true; });

    return {
        get at() { return at; },
        // Before each frame: what the keys and the edge of the screen push, and what the pointer is over.
        update() {
            let x = 0, y = 0; for (const k of keys) { x += PAN[k][0]; y += PAN[k][1]; }
            const w = canvas.clientWidth, h = canvas.clientHeight; edge = [0, 0];
            if (ui.edges && document.fullscreenElement && at.over && playing() && !press) { if (at.x < 3) edge[0] = -1; else if (at.x > w - 4) edge[0] = 1; if (at.y < 3) edge[1] = 1; else if (at.y > h - 4) edge[1] = -1; }
            cam.push(clamp(x + edge[0], -1, 1), clamp(y + edge[1], -1, 1));
        }
    };
}
