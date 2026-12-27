// Puts the game together: one canvas, the pictures on it, the clock, the rules, the page over it, and saving.
import { WORLDS } from './data/bodies.js';
import { act, can, take, touch } from './sim/core.js';
import { newGame, step } from './sim/game.js';
import { dress } from './sim/homelands.js';
import { LANDS } from './ui/starts.js';
import { setThumbs } from './ui/dom.js';
import * as store from './ui/save.js';
import { createShell } from './ui/shell.js';
import { createTitle } from './ui/title.js';
import { attachInput } from './ui/input.js';
import { createFlat } from './ui/flat.js';
import './ui/place.js'; import './ui/build.js'; import './ui/story.js'; import './ui/settings.js';

const canvas = document.getElementById('picture'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const settings = { quality: 'auto', words: 'normal', still: false, advice: true, tunes: true, noises: true, ...read() };
function read() { try { const o = JSON.parse(localStorage.getItem('first-fire-settings')); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }

/* ---------- pictures: each is loaded on its own, and the game goes on without it ---------- */

// file, what makes it, and whether it is drawn with fine dots: on the maps letters and signs are so many dots high.
const VIEWS = { town: ['town', 'createTownView', true], world: ['globe', 'createWorldView'], battle: ['battle', 'createBattleView', true], flight: ['flight', 'createFlightView'], star: ['stars', 'createStarView'] }, coming = {};
let px = null; const LEVEL = () => settings.quality === 'light' ? 0 : settings.quality === 'auto' ? settings.level ?? 2 : 2; // `auto` begins with everything, lets go of some of it where the frames are slow, and next time begins there
async function pixels() { try { const m = await import('./view/pixel.js'); px = m.createPixels(canvas, { quality: LEVEL() }); px.auto = settings.quality === 'auto'; size(); } catch (e) { console.warn('No fine picture on this device; a plain map instead.', e); px = null; } }
export const loadView = name => coming[name] ||= (async () => { let v = null; if (px) try { v = await import(`./view/${VIEWS[name][0]}.js`).then(m => m[VIEWS[name][1]](px)); } catch (e) { console.warn(`The picture "${name}" is not there.`, e); } if (!v && name === 'town') v = createFlat(canvas, app); if (v) { const focus = v.focus?.bind(v); if (focus) v.focus = w => { v.wanted = { w, at: performance.now() }; return focus(w); }; app.views[name] = v; } return v; })();
// Puts a picture in front of the others. One that was still being fetched, and is not wanted any more by the time it is there, stays behind.
let asked = 0; function front(name) { asked++; app.picture = name; px?.sharpen(!!VIEWS[name][2]); app.views.town?.front?.(name === 'town'); }
function size() { app.w = canvas.clientWidth; app.h = canvas.clientHeight; if (px) px.resize(canvas.clientWidth, canvas.clientHeight, devicePixelRatio); for (const v of Object.values(app.views)) v?.resize?.(); app.shell?.measure(); }

/* ---------- what the page and the panels may do ---------- */

const app = {
    s: null, slot: 0, townId: 0, speed: 1, paused: false, playing: false, picture: 'town', drawn: 0, views: {}, settings, store, LANDS, canvas, sound: null,
    get town() { return app.s.towns[app.townId] || app.s.towns[0]; }, get still() { return settings.still || calm.matches; }, get wide() { return innerWidth >= 760; },
    can: c => can(app.s, app.townId && c.town === undefined ? { ...c, town: app.townId } : c),
    act(c) { const r = act(app.s, app.townId && c.town === undefined ? { ...c, town: app.townId } : c); if (r.ok) { hear(); saved = Math.max(saved, 17); } else app.shell.refuse(r.why); app.shell.refresh(true); return r; },
    set(name, v) { settings[name] = v; try { localStorage.setItem('first-fire-settings', JSON.stringify(settings)); } catch { /* a private window */ } if (name === 'quality' && px) { px.auto = v === 'auto'; px.setQuality?.(LEVEL()); size(); } apply(); },
    // The speaker: everything off, or everything on. The tap that has just brought the sound to life does not take it away again.
    get loud() { return settings.tunes || settings.noises; }, mute() { const n = app.sound; if (app.loud && (!n || n.on && !(n.heard > .7))) return; const on = !app.loud; settings.noises = on; app.set('tunes', on); app.shell.refresh(true); },
    // Which picture is in front.
    // One that is loaded already comes at once, so that whoever asked can point at something in it on the next line.
    look(name, options) { const mine = ++asked, come = v => { if (!v || mine !== asked) return null; if (app.picture !== name || options) { front(name); app.flight = options?.flight || null; app.drawn = 0; v.show(app.s, name === 'town' ? app.townId : options); app.shell.refresh(true); if (name === 'world') drawn(v); } return v; }; return app.views[name] ? Promise.resolve(come(app.views[name])) : loadView(name).then(come); },
    // To another of our towns: the page, the picture and every command are about that one from now on. `build` opens the building page there; `stay` keeps the page that is open.
    visit(id, { build, stay } = {}) {
        const T = app.s.towns[id] || app.s.towns[0]; if (stay && app.townId === T.id) return; app.townId = T.id; if (!stay) app.shell.close(); if (stay && app.picture !== 'town') return app.shell.refresh(true);
        app.look('town', true); app.shell.measure(); app.views.town?.focus(T.id ? { kind: T.places.some(p => p.kind === 'greatdome') ? 'greatdome' : 'hub' } : { fire: true }); if (build) app.shell.open('build', { build }); else if (T.id) app.shell.say(`${T.name}, ${WORLDS[T.body].at}`);
    },
    get view() { return app.views[app.picture]; },
    pause(on = !app.paused) { app.paused = on; app.shell.refresh(true); }, pace(n) { app.speed = n; if (n > 1 && app.s) app.s.ui.fast = 1; app.paused = false; app.shell.refresh(true); },
    async keep() { if (!app.s || !app.slot) return false; const what = `${app.slot}|${app.s.t}|${app.s.rev}`; if (what === app.wrote && !app.unsafe) return true; const ok = await store.put(app.slot, app.s); if (ok) app.wrote = what; app.kept = ok ? Date.now() : app.kept; if (!ok && !app.unsafe) app.shell.tell('This browser does not let the game keep anything. Save it to a file before you leave.', { icon: 'warn', tone: 'bad', show: { tab: 'settings' }, long: true }); app.unsafe = !ok; return ok; },
    // A copy in a file, which no browser can lose.
    copy() { store.toFile(app.s); app.s.ui.copied = app.s.t; app.shell.tell('A copy is with your downloads. Open it on any device from the title.', { icon: 'save' }); },
    // Begin, or go on with, a game.
    start(s, slot, fresh) { app.s = s; dress(s); app.slot = slot; app.wrote = ''; app.townId = 0; app.speed = 1; app.paused = false; app.drawn = 0; front('town'); s.ui ||= {}; touch(s); app.shell.begin(fresh); app.playing = true; app.title.close(); app.views.town?.show(s, 0); app.shell.measure(); app.views.town?.focus({ fire: true }); app.keep(); },
    fresh: o => newGame(o),
    async leave() { await app.keep(); app.playing = false; front('town'); app.shell.end(); await app.title.open(); }
};
// The maps of the globe take a moment. They are fetched quietly once a game has settled down; whoever is quicker is told what the wait is for.
let early = 0; const fetchMaps = () => { if (!early++ && px) import('./view/globe-map.js').then(m => m.loadMap({ quality: px.quality, early: true })).catch(() => { early = 0; }); };
function drawn(v) { let ok = false; v.ready?.then(() => { ok = true; }).catch(() => {}); setTimeout(() => { if (!ok && app.picture === 'world') app.shell.tell('Drawing the map of the world …', { icon: 'world' }); }, 500); }
function apply() { document.body.dataset.words = settings.words; document.body.classList.toggle('still', app.still); app.sound?.set(settings.noises, settings.tunes); }

/* ---------- the clock ---------- */

let before = 0, owed = 0, tick = 0, saved = 0, broken = 0, heard = 0;
// Everything the rules have told since the last time goes to the picture, the sound and the page.
function hear() { const all = take(app.s); if (!all.length) return; try { app.view?.news?.(all); } catch (e) { console.error(e); } try { app.sound?.news(all.some(n => n.type === 'show') ? all.filter(n => n.type !== 'event') : all); /* what is shown first asks in silence */ } catch (e) { console.error(e); } app.shell.news(all); }
// A part of the rules that throws is named once; every other part goes on.
const wrong = e => { if (!broken++) { console.error(e); app.shell.tell('A rule of the game went wrong. The game goes on, and your last save is safe.', { icon: 'warn' }); } };
function frame(now) {
    requestAnimationFrame(frame); if (now - before < 10.5) return; /* sixty pictures a second are enough, also for a screen that shows 120 */ const dt = Math.min(.1, Math.max(0, (now - before) / 1000)); before = now; const s = app.s; if (document.hidden) return;
    const runs = app.playing && !app.paused && !app.shell.busy; if (runs) { owed += dt * app.speed; for (let n = 0; owed >= 1 && n < 6; n++) { owed -= 1; step(s, wrong); if (s.story.event) { owed = 0; break; } } if (owed > 2) owed = 0; hear(); }
    // The town stands still while a rocket flies, but the flight does not.
    const v = app.view; if (v && (s || app.title.s)) try { v.frame(dt, s && app.playing ? s : app.title.s || s, { paused: app.flight && app.picture === 'flight' ? false : !runs }); } catch (e) { if (!v.broke) { v.broke = true; console.error(e); } }
    // What is in the air here: music, wind, birds, the river, and the engine of a flight.
    if (app.sound && app.loud) { if (app.flight && app.picture === 'flight') app.sound.engine?.(app.flight); if ((heard += dt) > 1) { heard = 0; app.sound.air?.({ s: app.playing ? s : app.title.s, town: app.playing ? app.townId : 0, view: app.playing ? app.picture : 'title', paused: app.playing && !runs, speed: app.speed, time: app.picture === 'battle' ? app.view?.time : 0 }); } }
    // The pictures share one camera, so a view hears what the page covers only once it has drawn a picture of its own.
    if (v && !app.drawn) { app.drawn = 1; app.shell.measure(); }
    if (app.playing) { app.shell.frame(dt); tick += dt; if (tick > .25) { tick = 0; app.shell.refresh(); } saved += dt; if (saved > 20) { saved = 0; app.keep(); if (px && settings.quality === 'auto' && px.quality !== (settings.level ?? 2)) app.set('level', px.quality); if (app.shell.tabs().some(t => t[0] === 'world')) fetchMaps(); } }
}

/* ---------- the start ---------- */

app.shell = createShell(app); app.title = createTitle(app); app.tell = app.shell.tell; app.refuse = app.shell.refuse; app.ask = app.shell.ask; app.go = app.shell.go; app.open = app.shell.open; app.close = app.shell.close; app.head = app.shell.head; app.play = app.shell.play; app.back = app.shell.back; attachInput(app); apply();
calm.addEventListener('change', apply); addEventListener('resize', size); new ResizeObserver(size).observe(canvas);
let away = 0; const AWAY = 30000; // out of sight for longer than this, and the game waits
const leaving = () => app.slot && store.putQuick(app.slot, app.s);
document.addEventListener('touchstart', () => {}, { passive: true }); // without this an iPhone shows no pressed buttons
document.addEventListener('visibilitychange', () => { if (document.hidden) { away = Date.now(); if (app.playing) { leaving(); app.keep(); } app.sound?.rest?.(); } else { before = performance.now(); if (app.playing && away && Date.now() - away > AWAY) app.shell.returned(); } }); addEventListener('pagehide', () => { if (app.playing) leaving(); });
await app.title.open(); before = performance.now(); requestAnimationFrame(frame);
import('./sound.js').then(m => { app.sound = m.createSound({ where: n => n.place != null && app.picture === 'town' ? app.view?.where?.({ place: n.place }) : null }); apply(); }).catch(() => {}); // early: a browser lets sound begin with the first tap
await pixels(); const v = await loadView('town'); if (app.playing) { v?.show(app.s, 0); app.shell.measure(); v?.focus({ fire: true }); } else if (app.title.s) v?.show(app.title.s, 0);
if (px) import('./view/thumbs.js').then(m => { m.useThumbs?.(px); setThumbs(m.thumb); }).catch(() => {});
if (settings.tunes && !navigator.connection?.saveData) fetch(new URL('./music/first.mp3', import.meta.url)).then(r => r.arrayBuffer()).catch(() => {}); // so that the first piece is there when it is wanted
// The panels of others. One that is missing says so when it is opened.
for (const f of ['tree', 'world', 'trade', 'peoples', 'army', 'laws', 'book', 'workshop', 'missions']) import(`./ui/${f}.js`).then(() => app.shell.refresh(true)).catch(e => app.missing = { ...app.missing, [f]: String(e) });
globalThis.fire = app;
