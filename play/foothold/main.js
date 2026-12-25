// Foothold. This file starts everything, keeps the time, and answers what hands and buttons ask for.
//
// Three things can be on the stage: the scene behind the title, a war, and nothing while the next one is made ready.
// A war goes forward 20 steps a second, whatever the screen does, and is drawn somewhere between the last two steps.
import { DOCTRINES, TICK } from './data.js';
import { hypot } from './util.js';
import { floorAt } from './map.js';
import { command, find, midOf, newGame, step } from './sim.js';
import { makeBrain, think } from './ai.js';
import { createRenderer } from './render.js';
import { createCamera } from './camera.js';
import { createFx } from './fx.js';
import { createAudio } from './audio.js';
import { createHud } from './hud.js';
import { createMinimap } from './minimap.js';
import { createInput } from './input.js';
import { createGuide } from './guide.js';
import { createScene } from './scene.js';
import { warmIcons } from './icons.js';
import { forget, keep, kept, waiting } from './keep.js';
import { $ } from './dom.js';

const MOST = 8, SPARE = 30;                    // steps in one picture, and milliseconds for them; a slow machine plays slower instead of falling ever further behind
const KEEP = 30000;                            // milliseconds between two savings
const TWICE = 400;                             // pressing the same thing again within so many milliseconds means it a second time
const FINALE = 6 * TICK;                       // how long the last blow is looked at before the page about it opens
const NEAR = 16, FAR = 30, AFAR = 32;          // tiles from the eye: to the scene behind the title on a wide screen and a tall one, and to a new home on a tall one

const canvas = $('world'), audio = createAudio(), fx = createFx();
const ui = {
    me: 0, sel: new Set(), hover: 0, mode: 'loading', view: 'sky', placing: null, order: null, groups: {}, speed: 1, touch: matchMedia('(pointer: coarse)').matches, still: still.matches,
    saved: null, pings: [], alertAt: null, quality: store.get('foothold-quality') || 'auto', seed: parseInt(new URLSearchParams(location.search).get('seed'), 10) || 0
};
still.addEventListener('change', () => { ui.still = still.matches; stir = 3; });

let state = null, brains = [], scene = null;   // what is on the stage; `scene` as well only while it is the one behind the title
let owed = 0, last = performance.now(), stir = 0, savedAt = 0, ended = 0, eyesFrom = [];        // stir: pictures still to draw while nothing moves
let cam, renderer, input, map;

/* ---------- what hands and buttons ask for ---------- */

const mine = test => state.units.filter(u => u.p === ui.me && test(u)), fighter = u => u.line !== 'worker', idle = u => u.line === 'worker' && !u.task && !u.drive;
const pressed = {};
const again = what => { const now = performance.now(), yes = now - (pressed[what] || -1e9) < TWICE; pressed[what] = now; return yes; };
const middle = all => { const spots = all.map(midOf), n = all.length || 1; return [spots.reduce((s, o) => s + o.x, 0) / n, spots.reduce((s, o) => s + o.z, 0) / n]; };

const act = {
    order(cmd) {
        const res = command(state, ui.me, cmd);
        audio.order(state, cmd, res);
        if (!res.ok) hud.say(res.why);
        return res;
    },
    // What the pointer is about to do, put away. True if there was anything.
    putAway() { const had = !!(ui.placing || ui.order); ui.placing = ui.order = null; return had; },
    // The next click says where to do this; asked for twice, never mind.
    arm(what) { ui.placing = null; ui.order = ui.order === what ? null : what; },
    hold(units) { return act.order({ do: 'stance', ids: units.map(u => u.id), stance: units.every(u => u.stance === 'hold') ? 'free' : 'hold' }); },
    say: words => hud.say(words),
    select(ids, add) {
        if (!add) ui.sel.clear();
        for (const id of ids) ui.sel.add(id);
        act.putAway();
        if (ids.length) audio.select(state, [...ui.sel]);
    },
    place(type) { ui.order = null; ui.placing = { type }; audio.ui('tick'); },
    // Esc takes back one thing at a time, the innermost first.
    cancel() {
        if (ui.placing || ui.order) act.putAway();
        else if (hud.back()) return;
        else if (ui.view === 'eyes') act.eyes(false);
        else if (ui.sel.size) act.select([]);
        else act.pause(true);
    },
    look(x, z) { if (ui.view === 'eyes') act.eyes(false); cam.look(x, z); },
    eyes(on) {
        const now = mine(u => u.drive)[0];
        if (!on) {
            if (now) command(state, ui.me, { do: 'drive', id: now.id, on: false });
            if (ui.view !== 'eyes') return;
            ui.view = 'sky'; cam.rise(ui.still);
            // Whoever was chosen before still is, so a leader who joined the fight can go on giving orders.
            const left = eyesFrom.filter(id => find(state, id)); ui.sel.clear(); for (const id of left.length ? left : now ? [now.id] : []) ui.sel.add(id);
            return;
        }
        // Someone chosen, a leader before others; or the leader; or whoever is nearest.
        const chosen = [...ui.sel].map(id => find(state, id)).filter(o => o?.line && o.p === ui.me), lead = u => u.line === 'commander';
        const who = chosen.find(lead) || chosen[0] || mine(lead)[0] || mine(() => true).sort((a, b) => hypot(a.x - cam.x, a.z - cam.z) - hypot(b.x - cam.x, b.z - cam.z))[0];
        if (!who) { hud.say('There is nobody to step into.'); return; }
        if (who === now || !act.order({ do: 'drive', id: who.id, on: true }).ok) return;
        if (ui.view !== 'eyes') eyesFrom = [...ui.sel];
        act.putAway(); ui.sel.clear(); ui.sel.add(who.id); ui.view = 'eyes';
        cam.dive(who, ui.still, state.players[ui.me].age, (x, z) => { const i = Math.floor(x), j = Math.floor(z), n = state.size; return i >= 0 && j >= 0 && i < n && j < n && !state.taken[j * n + i]; });
    },
    speed(n) { ui.speed = n; audio.ui('tick'); },
    pause(on) {
        if (on ? ui.mode !== 'play' : ui.mode !== 'pause') return;
        if (on && ended) { ui.mode = 'over'; return; }
        audio.ui(on ? 'open' : 'close');
        ui.mode = on ? 'pause' : 'play'; audio.pause(on); stir = 2;
        if (on) save();
    },
    group(n, set) {
        if (set) { ui.groups[n] = [...ui.sel].filter(id => find(state, id)?.p === ui.me); audio.ui('group'); return; }
        const all = (ui.groups[n] || []).map(id => find(state, id)).filter(Boolean);
        if (!all.length) return;
        act.select(all.map(o => o.id));
        if (again(`group ${n}`)) cam.look(...middle(all));
    },
    idle() {
        const all = mine(idle).sort((a, b) => a.id - b.id), from = all.length === 1 ? 0 : [...ui.sel][0] || 0, next = all.find(u => u.id > from) || all[0];
        if (!next) { hud.say('Everyone is at work.'); return; }
        act.select([next.id]); act.look(next.x, next.z);
    },
    army() {
        const all = mine(fighter);
        if (!all.length) { hud.say('You have no fighters yet.'); return; }
        act.select(all.map(u => u.id));
        if (again('army')) cam.look(...middle(all));
    },
    home() {
        const all = state.buildings.filter(b => b.p === ui.me && b.type === 'hearth'), at = again('home') ? 1 : 0;
        if (all.length) act.look(...middle([all[at % all.length]]));
    },
    cheer() { const lead = mine(u => u.line === 'commander')[0]; if (lead) act.order({ do: 'cheer', id: lead.id }); },
    sound: on => audio.on(on),
    quality(q) { ui.quality = q; store.set('foothold-quality', q); stir = 3; },

    /* ---------- from one war to the next ---------- */

    start: options => open(() => ({ state: newGame(options) })),
    resume() {
        open(() => { const war = kept(); return war ? { state: war.state, ...war.more } : null; });
    },
    restart: () => act.start({ seed: state.seed, land: state.land, players: state.players.map(({ name, doctrine, brain }) => ({ name, doctrine, brain })) }),
    // Give up: the war goes on just long enough to see it end.
    quit() { command(state, ui.me, { do: 'quit' }); act.pause(false); },
    // Back to the title, with the war kept. False if it can't be, so nobody loses one by surprise.
    leave(anyway) {
        if (!save() && !anyway) return false;
        toTitle();
        return true;
    }
};
const hud = createHud({ ui, act }), guide = createGuide({ ui, hud });

/* ---------- keeping the war ---------- */

function save() {
    savedAt = performance.now();
    if (!state || scene || state.over || ui.mode === 'loading') return false;
    const ok = keep(state, { brains, groups: ui.groups, x: cam.x, z: cam.z, dist: cam.dist });
    if (ok) ui.saved = { t: state.t };
    return ok;
}

/* ---------- setting the stage ---------- */

const breath = (ms = 0) => new Promise(done => setTimeout(done, ms));
async function ready(next) {
    state = next; owed = ended = 0; eyesFrom = [];
    ui.sel.clear(); act.putAway(); ui.hover = 0; ui.view = 'sky'; ui.groups = {}; ui.speed = 1; ui.pings.length = 0; ui.alertAt = null;
    fx.clear(); cam.orbit = 0;
    renderer.setWorld(state);
    await renderer.warm(share => hud.loading(share));
    last = savedAt = performance.now();
}
// Whatever is made ready happens behind the bar, after it has been drawn.
async function curtain() { guide.end(false); ui.mode = 'loading'; hud.loading(0, 'Raising the land'); hud.update(state); await breath(30); }

async function open(make) {
    await curtain();
    const war = make();
    if (!war) { ui.saved = null; await toTitle(); return; }
    scene = null;
    const { state: next, x, z, dist } = war, s = next.map.starts[ui.me];
    brains = war.brains || next.players.filter(p => p.brain).map(p => makeBrain(next, p.i));
    // On a tall screen the numbers and the hint lie over the upper half, so home begins a little lower.
    const tall = cam.aspect < 1;
    cam.world(next.size, x ?? s.x, z ?? s.z - (tall ? 4 : 0));
    if (dist || tall) cam.zoom(Math.log(cam.dist / (dist || AFAR)) * 6);
    await ready(next);
    ui.groups = war.groups || {};
    act.eyes(false);
    ui.mode = 'play'; audio.pause(false); audio.music('auto'); audio.ui('start');
    guide.begin();
}
async function toTitle() {
    if (ui.mode !== 'loading') await curtain();
    scene = createScene(1 + Math.floor(Math.random() * 99999)); brains = [];
    cam.world(scene.state.size, scene.home.x, scene.home.z);
    await ready(scene.state);
    // For whoever asked for stillness, one good moment is enough.
    if (ui.still) for (let k = 0; k < 13 * TICK; k++) { play(); fx.step(1 / TICK); }
    cam.zoom(Math.log(cam.dist / (cam.aspect < 1 ? FAR : NEAR)) * 6); cam.orbit = ui.still ? 0 : .022;
    ui.mode = 'title'; stir = 4; audio.pause(false); audio.music('calm');
}

/* ---------- time ---------- */

// One step of whatever is on the stage, and everybody hears of it.
function play() {
    step(state);
    if (scene) { scene.direct(); fx.see(state, ui.me); return; }
    for (const brain of brains) think(state, brain);
    fx.see(state, ui.me); cam.see(state, ui.me); audio.see(state, ui.me, cam.ear);
    if (!ended) hud.see(state);
    if (state.over) finale();
}
// It is decided. The view goes to where it happened, turns slowly, and then the page about it opens.
function finale() {
    if (!ended) {
        ended = state.t; ui.speed = 1; act.putAway(); guide.end(true); forget(); ui.saved = null;
        const fell = state.events.findLast(e => e.type === 'razed' && e.kind === 'hearth') || state.events.findLast(e => e.type === 'fallen'), beacon = state.over.why === 'beacon' && state.buildings.find(b => b.type === 'beacon' && b.p === state.over.winner), place = beacon ? middle([beacon]) : fell && [fell.x, fell.z];
        if (ui.view === 'eyes') act.eyes(false);
        ui.sel.clear();
        if (place) cam.look(...place);
        if (!ui.still) cam.orbit = .07;
    } else if (state.t - ended === FINALE) ui.mode = 'over';
}

const view = { fx, marks: null, selected: ui.sel };
function frame() {
    requestAnimationFrame(frame);
    const now = performance.now(), passed = Math.min(.25, (now - last) / 1000);
    last = now;
    if (ui.mode === 'loading') return;
    if (ui.mode === 'title' && !scene) { toTitle(); return; }
    const moving = ui.mode === 'pause' ? false : scene ? !ui.still : ui.mode === 'play' || ui.mode === 'over';
    if (moving) {
        owed += passed * TICK * (ui.mode === 'play' ? ui.speed : 1);
        for (let n = 0; owed >= 1 && n < MOST && performance.now() - now < SPARE; n++) { owed--; play(); }
        owed = Math.min(owed, .999);
        if (ui.mode === 'play' && now - savedAt > KEEP) save();
    }
    input.update(passed);
    if (moving || stir > 0) draw(now / 1000, moving ? passed : 0);
    hud.update(state);
    if (ui.mode === 'play') { map.update(state, ui.me, cam); guide.update(state); }
}
function draw(now, dt) {
    stir--;
    cam.pixel = renderer.stats.pixel;
    if (scene) scene.frame(cam);
    cam.update(dt, (x, z) => floorAt(state.map, state.size, x, z), owed);
    const reveal = !!scene || !!state.over;
    Object.assign(view, { state, me: ui.me, k: owed, now, dt, cam, hover: ui.hover, ghost: input.ghost, marks: input.marks, quality: ui.quality === 'auto' ? 'auto' : +ui.quality, still: ui.still, reveal, hidden: cam.hidden });
    fx.before({ cam, reveal, still: ui.still, quality: renderer.stats.quality });
    if (dt) fx.step(dt);
    renderer.frame(view);
}

/* ---------- the start of it all ---------- */

function fit() { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.resize(w, h, devicePixelRatio || 1); cam.resize(w, h); stir = 3; }

async function begin() {
    hud.update(null);
    cam = createCamera(96);
    try { renderer = createRenderer(canvas); } catch { hud.fail(); return; }
    input = createInput({ canvas, ui, cam, act, state: () => state }); map = createMinimap($('minimap'), { act, ui });
    fit(); addEventListener('resize', fit);
    ui.saved = waiting();
    await Promise.race([Promise.all(['600 16px Geist', '800 64px "Saira Expanded"'].map(f => document.fonts.load(f))), breath(1500)]).catch(() => { /* the page has other letters to fall back on */ });
    // Out of sight, the war waits, and is safe if the page never comes back.
    document.addEventListener('visibilitychange', () => { if (document.hidden) act.pause(true); });
    addEventListener('pagehide', () => { if (ui.mode === 'play') save(); });
    // The graphics card can be taken away for a moment. Nobody should have to fight in the dark.
    canvas.addEventListener('webglcontextlost', () => act.pause(true)); canvas.addEventListener('webglcontextrestored', () => renderer.warm(() => { stir = 3; }));
    await toTitle();
    requestAnimationFrame(frame);
    // The pictures of the first buttons are drawn ahead, in the quiet before anybody presses Play.
    const em = parseFloat(getComputedStyle($('deck')).fontSize) || 14;
    await warmIcons(Object.keys(DOCTRINES), 44); await warmIcons(['worker-0', 'hearth-0', 'commander-0', 'house-0', 'farm-0', 'depot-0', 'barracks-0'], Math.round(em * 2.57));
}
begin();
