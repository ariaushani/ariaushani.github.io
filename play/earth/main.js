// Foothold: Earth. Puts the world, the war, the picture and the interface together and keeps time.
import { TICK } from './data.js';
import { bearing, clamp, place as at, unit } from './globe.js';
import { loadLook, loadWorld } from './world.js';
import * as sim from './sim.js';
import { makeMind, think } from './ai.js';
import * as talk from './talk.js';
import { createView } from './view.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { forget, keep, kept, waiting } from './keep.js';

const $ = id => document.getElementById(id), canvas = $('world'), breath = (ms = 0) => new Promise(go => setTimeout(go, ms));
const store = { get(k, or) { try { return localStorage.getItem('earth-' + k) ?? or; } catch { return or; } }, set(k, v) { try { localStorage.setItem('earth-' + k, v); } catch { /* kept for this visit only */ } } };
const guess = () => { const touch = matchMedia('(pointer: coarse)').matches, few = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 8) <= 4; return touch ? few ? 0 : 1 : few ? 1 : 2; };
const ui = { me: -1, sel: new Set(), hover: 0, city: -1, mode: 'loading', placing: null, order: null, launch: null, speed: 1, map: 'auto', screen: null, quality: +store.get('quality', guess()), sound: store.get('sound', '1') === '1', touch: matchMedia('(pointer: coarse)').matches, still: matchMedia('(prefers-reduced-motion: reduce)').matches, edges: true, groups: {}, saved: waiting(), alertAt: null, pick: -1, planet: 'earth' };
let world, seed = 0, state = null, minds = [], view, hud, input, audio, owed = 0, last = performance.now(), savedAt = 0, ended = false, idleAt = 0, pressed = {};

const mine = test => state ? state.units.filter(u => u.p === ui.me && test(u)) : [], xyz = o => [o.x, o.y, o.z];
const act = {
    order(cmd) { const res = sim.command(state, ui.me, cmd); if (!res.ok && res.why) hud.say(res.why); audio?.ui(!res.ok ? 'refuse' : cmd.do === 'build' ? 'place' : cmd.ids ? 'order' : 'tick'); return res; },
    friend: p => !!state && !sim.hostile(state, ui.me, p) && p !== ui.me,
    select(ids, add) { if (!add) ui.sel.clear(); for (const id of ids) ui.sel.add(id); ui.placing = null; ui.order = null; if (ui.sel.size) audio?.ui('tick'); },
    city(i) { ui.city = i; },
    // The next click on the ground puts a building there, or says where to do what is armed. Asked for twice: never mind.
    place(type) { ui.order = null; ui.placing = ui.placing?.type === type ? null : { type, place: null, ok: false }; if (ui.placing) ui.screen = null; },
    arm(what, extra = null) { ui.placing = null; const same = ui.order === what && ui.launch === extra; ui.order = !what || same ? null : what; ui.launch = ui.order ? extra : null; },
    build(type, place, more) { const res = act.order({ do: 'build', type, x: place[0], y: place[1], z: place[2] }); if (res.ok && !more) ui.placing = null; return res; },
    aim(what, { place, thing, more }) {
        const ids = mine(u => ui.sel.has(u.id)).map(u => u.id), to = thing ? { id: thing.id, x: thing.x, y: thing.y, z: thing.z } : place && { x: place[0], y: place[1], z: place[2] }; if (!to) return;
        const cmd = what === 'rally' ? { do: 'rally', id: [...ui.sel][0], ...to } : what === 'launch' ? { do: 'launch', missile: ui.launch, ...to } : { do: what, ids, ...to, more };
        if (what === 'rally') cmd.id = [...ui.sel][0]; if (act.order(cmd).ok) view.mark([to.x, to.y, to.z], what);
    },
    cancel() {
        if (ui.placing || ui.order) { ui.placing = null; ui.order = null; } else if (hud.back?.()) return; else if (ui.screen) ui.screen = null; else if (view.cam.riding) act.ride(0);
        else if (ui.sel.size || ui.city >= 0) { ui.sel.clear(); ui.city = -1; } else if (ui.mode === 'play') act.pause(true); else if (ui.mode === 'pause') act.pause(false);
    },
    look(place, dist) { act.ride(0); view.cam.look(Array.isArray(place) ? place : xyz(place), dist); },
    ride(id) { if (!id) { view.cam.ride(null); return; } ui.sel.clear(); ui.sel.add(id); view.cam.ride(() => { const u = state?.units.find(v => v.id === id); if (!u) return null; const p = [0, 1, 2].map(i => { const a = ['x', 'y', 'z'][i]; return (u['p' + a] ?? u[a]) + (u[a] - (u['p' + a] ?? u[a])) * owed; }); return { place: unit(p), head: bearing([u.x, u.y, u.z], [u.hx, u.hy, u.hz]) }; }); },
    speed(n) { ui.speed = n; }, map(mode) { ui.map = mode; }, screen(name) { ui.screen = ui.screen === name ? null : name; audio?.ui('open'); ui.placing = null; ui.order = null; },
    home() { const c = state?.cities.find((c, i) => c.owner === ui.me && world.cities[i].capital && world.cities[i].nation === ui.me) || state?.cities.find(c => c.owner === ui.me); if (c) act.look(xyz(c), Math.min(view.cam.dist, 45)); },
    idle(way = 1) { const all = mine(u => !u.task && !u.afloat); if (!all.length) { hud.say('Everyone has something to do.'); return; } idleAt = (idleAt + way + all.length) % all.length; const u = all[idleAt]; act.select([u.id]); act.look(xyz(u), Math.min(view.cam.dist, 30)); },
    group(n, set, add) {
        if (set) { ui.groups[n] = mine(u => ui.sel.has(u.id)).map(u => u.id); hud.say(ui.groups[n].length ? `Group ${n} is set.` : `Group ${n} is empty.`); return; }
        const ids = (ui.groups[n] || []).filter(id => state.units.some(u => u.id === id)); if (!ids.length) return; act.select(ids, add);
        const now = performance.now(); if (now - (pressed[n] || 0) < 400) act.look(xyz(state.units.find(u => u.id === ids[0])), Math.min(view.cam.dist, 40)); pressed[n] = now;
    },
    alert() { if (ui.alertAt) act.look(ui.alertAt, Math.min(view.cam.dist, 40)); },
    country(region) { const c = world.cities[region]; if (c) ui.pick = c.nation; },
    pause(on) { if (on && ui.mode === 'play') { ui.mode = 'pause'; act.save(); } else if (!on && ui.mode === 'pause') ui.mode = 'play'; },
    wake() { audio?.wake(); },
    sound(on) { ui.sound = on; store.set('sound', on ? '1' : '0'); audio?.on(on); },
    async quality(q) { ui.quality = q; store.set('quality', q); await act.save(); location.reload(); },
    async start({ me, level = 'fair', seed: lot = 1 + Math.floor(Math.random() * 1e6), start = 'today' }) { await open(() => ({ state: sim.newGame({ world, me, level, seed: lot, start }), minds: null })); },
    async resume() { const w = await kept(); if (!w) { ui.saved = null; hud.say('That war can’t be read any more.'); return; } if (await act.planet(w.more.planet || 'earth', w.more.planetSeed)) await open(() => ({ state: sim.load(w.text, world), ...w.more })); },
    // Another map: Earth, or a planet made from a number.
    async planet(id, number = 1 + Math.floor(Math.random() * 9999)) {
        if (id === world?.kind && (id === 'earth' || number === seed)) return true; const back = ui.mode; ui.mode = 'loading';
        try { await visit(id, number); ui.planet = id; ui.pick = -1; ui.mode = back; view.cam.look(at(22, 8), 640, true); return true; } catch (e) { console.error(e); hud.say('That planet could not be made.'); await visit('earth', 0); ui.planet = 'earth'; ui.mode = 'title'; return false; }
    },
    async save() { if (!state || state.over) return false; savedAt = performance.now(); const cam = view.cam, ok = await keep(sim.save(state), { minds, planet: world.kind, planetSeed: seed, view: { lat: cam.lat, lon: cam.lon, dist: cam.dist }, groups: ui.groups }, { me: ui.me, t: state.t, planet: world.kind, nation: world.nations[ui.me].name }); ui.saved = waiting(); return ok; },
    async quit() { await act.save(); toTitle(); },
    giveUp() { forget(); ui.saved = null; toTitle(); }
};

async function open(make) {
    ui.mode = 'loading'; hud.loading?.(.9, 'Preparing the world'); hud.update(null, view); await breath(40);
    const w = make(); state = w.state; ui.me = state.me; ui.sel.clear(); ui.groups = w.groups || {}; ui.screen = null; ui.placing = ui.order = null; ui.city = -1; ui.speed = 1; ui.alertAt = null; ended = false; owed = 0;
    minds = w.minds || state.nations.filter(n => n.brain && n.alive).map(n => makeMind(state, n.i)); view.setState(state);
    const home = world.cities[world.nations[ui.me].capital]; view.morning(xyz(home)); const spot = w.view ? at(w.view.lat, w.view.lon) : xyz(home), dist = w.view?.dist || 34; view.cam.look(spot, dist, true); await view.warm(x => hud.loading?.(.9 + x * .1, 'Preparing the world')); if (!w.view && !ui.still) { view.cam.look(spot, 170, true); view.cam.look(spot, dist); }
    ui.mode = 'play'; last = savedAt = performance.now(); hud.begin?.(state);
}
function toTitle() { state = null; minds = []; view.setState(null); ui.sel.clear(); ui.screen = null; ui.mode = 'title'; ui.placing = ui.order = null; ui.me = -1; view.cam.ride(null); view.cam.look(at(22, view.cam.lon), 640); }

function play() {
    sim.step(state); for (const mind of minds) think(state, mind);
    view.see(state); hud.see(state); audio.see(state);
    for (const id of ui.sel) if (!state.units.some(u => u.id === id) && !state.buildings.some(b => b.id === id)) ui.sel.delete(id);
    if (state.over && !ended) { ended = true; forget(); ui.saved = null; setTimeout(() => { if (state?.over) ui.mode = 'over'; }, 2600); }
}
function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.25, (now - last) / 1000); last = now; if (!view || document.hidden) return;
    if (ui.mode === 'play' && state) {
        owed += dt * TICK * ui.speed; let n = 0; const most = performance.now() + 24; while (owed >= 1) { owed -= 1; play(); if (++n >= 8 || performance.now() > most) { owed = Math.min(owed, 1); break; } }
        if (now - savedAt > 45000) act.save();
    }
    if (ui.mode === 'title' && !ui.still) view.cam.drift?.(dt);
    input.update(); hover();
    view.frame({ state, k: clamp(owed, 0, 1), now, dt, me: ui.me, sel: ui.sel, hover: ui.hover, ghost: ui.placing, map: ui.map }); hud.update(state, view); audio.frame(dt, state, ui.mode === 'play' && ui.speed > 0);
}
// What the pointer is over, and whether the building in hand may stand there.
let hoverAt = 0;
function hover() {
    const { x, y, over } = input.at, now = performance.now(); if (ui.mode !== 'play' || (!over && !ui.placing) || now - hoverAt < 60) return; hoverAt = now;
    const { place, unit, building, city } = view.pick(x, y); ui.hover = unit?.id || building?.id || 0; ui.over = city;
    if (ui.placing && place) { const r = sim.canPlace(state, ui.me, ui.placing.type, { x: place[0], y: place[1], z: place[2] }); Object.assign(ui.placing, { ok: r.ok, why: r.why, place: r.ok && r.x !== undefined ? [r.x, r.y, r.z] : place }); }
}

async function visit(id, number) {
    const say = (share, what) => hud.loading?.(share, what), size = ui.quality > 1 ? 4096 : 2048; let look; state = null; say(.02, 'Reading the map');
    if (id === 'earth') { world = await loadWorld(); hud.world?.(world); say(.15, 'Unrolling the pictures'); look = await loadLook(world, { size }); }
    else { ({ world, look } = await (await import('./planets.js')).makePlanet(id, number, (share, what) => say(share * .5, what || 'Making a planet'), { size })); hud.world?.(world); }
    seed = number; const from = id === 'earth' ? .3 : .5; await view.load(world, look, share => say(from + share * (.8 - from), 'Raising the land')); if (audio) audio.world = world; await view.warm(share => say(.8 + share * .2, 'Raising the land'));
}
async function begin() {
    sim.setTalk?.(talk); hud = createHud({ root: $('hud') || document.body, ui, act, world: null }); view = createView({ canvas, quality: ui.quality }); view.resize(); view.cam.look(at(22, 8), 640, true); await visit('earth', 0);
    audio = createAudio({ world, cam: view.cam }); audio.on(ui.sound); addEventListener('pointerdown', () => audio.wake()); addEventListener('keydown', () => audio.wake());
    input = createInput({ canvas, ui, cam: view.cam, view, act, state: () => state, world: () => world });
    view.cam.look(at(22, 8), 640, true); view.cam.drift = dt => { const c = view.cam; if (!input.at.down) c.push(-.055, 0); };
    addEventListener('resize', () => view.resize()); addEventListener('pagehide', () => { if (ui.mode === 'play') act.save(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.rest(); if (ui.mode === 'play') act.pause(true); } else audio.back(); last = performance.now(); });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); act.save(); hud.fail?.('The picture was lost. Reload the page to go on.'); });
    ui.mode = 'title'; last = performance.now(); requestAnimationFrame(frame);
}
begin().catch(e => { console.error(e); (hud?.fail || (t => { document.body.dataset.fail = t; }))(/WebGL/i.test(String(e)) ? 'This browser can’t draw the globe. It needs WebGL 2.' : 'The world could not be loaded. Check the connection and try again.'); });

