// Opens a version and keeps it running: the picture, the clock, sound, saving, the start, the ruins and the end. What is the same in all nine is here, once.
//
//   v/<id>/page.js:   export default function open(app, s) → { refresh(s), frame?(dt, s), tap?(hit), news?(list), close?() }
//   app.s  app.V  app.kit  app.stage  app.layer (over the town; buttons in it can be tapped)  app.wide (a laptop)  app.still (less movement)
//   app.act(id)             does a move, tells the news, saves, refreshes
//   app.ask(q, more)        shows V.asks(s) as a card, or takes it away when q is null. May be called in every refresh. more: anything kit.card knows
//   app.runs                time goes by at this moment      app.pause(on)  app.paused      app.hold(name, on)  the page itself needs a moment without time
//   app.scene(name)         a scene of the stage; the clock waits, the page steps back
//   app.free                { top, left, right, bottom, w, h } the part of the picture that nothing covers     app.measure()  after something of your own has changed its size
//   app.css(url)            app.css(new URL('./page.css', import.meta.url)) loads a sheet, and takes it away with the version
//   app.sound.play(name)    tap choose good bad warn crisis ease fall begin mark page
//   news(list) may return true: then the page has told it by itself, and no notes are shown
import { createKit, make } from './kit.js';
import { YEARS, fresh, remember, step, warnings } from './society.js';
import { CRISES } from './words.js';

export const VERSIONS = [
    ['embers', 'Embers', 'A few embers. Every hearth wants one.'], ['council', 'The Council', 'Four people advise you. One is wrong.'], ['body', 'The Living Body', 'What hurts in one place wanders.'],
    ['mirror', 'The Mirror', 'Across the river they do the opposite.'], ['promises', 'Promises', 'A few laws, and two hundred years with them.'], ['storm', 'The Storm', 'Everything at once, and only three crews.'],
    ['generations', 'Generations', 'You will be seven people, one after another.'], ['voices', 'Voices', 'No reports. People come and talk.'], ['song', 'The Song of Seven', 'A people can carry only seven things.']
].map(([id, name, line]) => ({ id, name, line }));

/* ---------- what is kept in this browser; without it the page still works until it is closed ---------- */

const mem = {}, store = { get(k) { try { const v = localStorage.getItem(k); if (v !== null) return JSON.parse(v); } catch { /* not allowed here */ } return mem[k] ?? null; }, set(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full, or not allowed */ } }, drop(k) { delete mem[k]; try { localStorage.removeItem(k); } catch { /* as above */ } } };
const KEY = id => `nine-ways-${id}`, PLAYED = 'nine-ways-played', SET = 'nine-ways-settings', saveOf = id => { const o = store.get(KEY(id)); return o?.s?.d && !o.s.over ? o.s : null; };

const canvas = document.getElementById('picture'), calm = matchMedia('(prefers-reduced-motion: reduce)'), settings = { noises: true, tunes: true, still: null, ...store.get(SET) }, held = new Set();
const app = {
    s: null, V: null, stage: null, page: null, settings, layer: document.getElementById('layer'), paused: false, speed: 1, free: { top: 0, bottom: 0, left: 0, right: 0, w: innerWidth, h: innerHeight },
    get wide() { return innerWidth >= 760; }, get still() { return settings.still ?? calm.matches; }, get runs() { return !!app.V && !app.paused && !held.size && !document.hidden && !app.s.over && !app.s.ruin && !asks()?.still; },
    set(k, v) { settings[k] = v; store.set(SET, settings); apply(); app.kit.strip.refresh(app.s || display); },
    pause(on = !app.paused) { app.paused = on; if (on) app.save(); app.kit.rested(on); app.kit.strip.refresh(app.s); }, hold(name, on = true) { on ? held.add(name) : held.delete(name); },
    act(id) { if (!app.V || app.s.over || app.s.ruin) return; let said; try { said = app.V.act(app.s, id); } catch (e) { return app.wrong(e); } if (typeof said === 'string' && said) app.kit.note(said, { icon: 'check', first: true }); hear(); refresh(); app.save(); return said; },
    ask(q, more = {}) { if (!q) { if (app.kit.open && !app.kit.open.gone && app.kit.open.o.asked) app.kit.card(null); return null; } return app.kit.card({ ...q, ...more, asked: true }); },
    scene(name) { return app.stage?.scene(name); },
    css(url) { const l = make('link'); l.rel = 'stylesheet'; l.href = url; sheets.push(l); return new Promise(f => { l.onload = l.onerror = () => { f(); app.measure(); }; document.head.append(l); }); },
    measure() { const i = app.kit.covers(), k = `${innerWidth} ${innerHeight} ${JSON.stringify(i)}`; if (k === covered) return; covered = k; app.free = { ...i, w: innerWidth - i.left - i.right, h: innerHeight - i.top - i.bottom }; app.stage?.inset?.(i); const r = document.documentElement.style; for (const e of ['top', 'bottom', 'left', 'right']) r.setProperty(`--free-${e}`, `${i[e]}px`); },
    save() { if (app.V && !app.s.over) store.set(KEY(app.V.id), { s: app.s, at: Date.now() }); saved = 0; },
    open, home, restart() { store.drop(KEY(app.V.id)); return open(app.V.id, { now: true }); },
    // A part that throws is told once in one line, and everything else goes on.
    wrong(e) { if (broken < 5) console.error(e); if (!broken++) app.kit.note('Something went wrong here. The game goes on.', { icon: 'warn', tone: 'warn' }); }
};
let covered = '', saved = 0, broken = 0, sheets = [], display = null, turn = 0; const asks = () => { try { return app.V?.asks?.(app.s) || null; } catch (e) { app.wrong(e); return null; } };
const apply = () => { document.body.classList.toggle('still', app.still); if (app.stage) app.stage.still = app.still; speaker?.set(settings.noises, settings.tunes); };

/* ---------- sound: that of the old game, told in its own words ---------- */

let speaker = null; const PLAY = {
    tap: n => n.tap('tap'), choose: n => n.news([{ type: 'start' }]), good: n => n.news([{ type: 'goal' }]), bad: n => n.tap('no'), warn: n => n.news([{ type: 'danger' }]), crisis: n => { n.quiet(4, 'thunder', 2); n.news([{ type: 'danger' }]); }, ease: n => n.news([{ type: 'mended' }]),
    fall: n => { n.quiet(9, 'lost', 0); n.news([{ type: 'gone' }]); }, begin: n => n.news([{ type: 'chapter' }]), mark: n => n.news([{ type: 'healed' }]), page: n => n.news([{ type: 'event' }]), era1: n => n.news([{ type: 'age', age: 2 }]), era2: n => n.news([{ type: 'age', age: 2 }]), end: n => n.news([{ type: 'closed' }])
};
app.sound = { play(name) { if (speaker && app.loud) try { PLAY[name]?.(speaker); } catch (e) { console.warn(e); } }, get stats() { return speaker?.stats; } };
Object.defineProperty(app, 'loud', { get: () => settings.noises || settings.tunes });
// Everything off, or everything on. The tap that has just brought the sound to life does not take it away again.
app.mute = () => { if (app.loud && speaker?.on && !(speaker.heard > .7)) return; const on = !app.loud; settings.noises = on; app.set('tunes', on); };
// The old engine chooses its music by season and hour. A good time is a summer day there, a bad one a winter night; what is here now brings the drums.
const MOMENT = [[1, p => p > .15 && p < .5], [3, p => p > .84 && p < .95]].map(([q, is]) => { for (let t = 0; t < 1680; t += 2) if (Math.floor((t + 30) / 60) % 4 === q && is((t + 57.3) % 210 / 210)) return t; return 0; });
function air() {
    if (!speaker || !app.loud) return; const s = app.s || display; if (!s) return; const bad = s.falls && Math.min(...Object.values(s.d)) < 40 || s.warn.some(w => w.level > 1) || !!s.ruin, age = s.era ? 2 : 1, hour = app.stage?.stats?.hour ?? 8 + s.t / 12 % 10;
    try { speaker.air({ s: { t: MOMENT[bad ? 1 : 0], age, towns: [{ people: Math.min(160, 12 + s.pop / 12), body: 'earth', seed: 3, site: { climate: 'desert', river: true } }] }, age, town: 0, view: !app.V ? 'title' : s.crisis?.phase === 'here' ? 'battle' : 'town', paused: !!app.V && !app.runs, hour, season: 1, rain: 0 }); } catch (e) { console.warn(e); }
}

/* ---------- news: from the rules to the page, the ear and the eye ---------- */

function hear() {
    const s = app.s, list = s.news.splice(0); if (!list.length) return; let told = false; try { told = app.page?.news?.(list) === true; } catch (e) { app.wrong(e); }
    // One sound for all that comes together: the greatest.
    const rank = { fall: 9, over: 9, era: 8, crisis: 7, mark: 6, again: 6 }, top = list.filter(n => rank[n.type]).sort((a, b) => rank[b.type] - rank[a.type])[0];
    if (top) app.sound.play(top.type === 'crisis' ? { told: 'warn', here: 'crisis', after: top.well ? 'ease' : 'bad' }[top.phase] : top.type === 'era' ? `era${top.era}` : top.type === 'over' ? top.how === 'fallen' ? 'fall' : 'end' : top.type === 'again' ? 'begin' : top.type);
    // What the card of the ruins says need not be said twice.
    if (list.some(n => n.type === 'fall')) app.kit.hush(); if (told || list.some(n => n.type === 'fall')) return; const bad = list.find(n => n.type === 'crisis' && (n.phase !== 'after' || !n.well)) || list.find(n => n.type === 'fall');
    for (const n of list) if (n.type === 'note') app.kit.note(n.text, { icon: n.icon, tone: n.tone || (bad ? 'warn' : '') });
    for (const n of list) if (n.type === 'mark' && n.id !== 'ruin') app.kit.note(`It stays standing: ${n.text}`, { icon: 'flag', tone: 'good' });
    // A new era is a good place to stop.
    if (list.some(n => n.type === 'era') && !s.over) { app.save(); app.kit.note('Saved. You can stop here and go on later.', { icon: 'save', tone: 'good', seconds: 5 }); }
}
function refresh() {
    const s = app.s; if (!s) return; app.kit.strip.refresh(s);
    if (s.over) return ending(s); if (s.ruin) { if (!fell) { fell = true; app.save(); app.stage?.look(null, {}); } app.kit.ruin(s, id => { fell = false; if (!remember(app.V, s, id)) return; s.warn = warnings(s); hear(); refresh(); app.save(); }); return; }
    try { app.page?.refresh?.(s); } catch (e) { app.wrong(e); } app.measure();
}
let fell = false, renew = null;

/* ---------- opening and closing a version ---------- */

const marks = () => { const played = store.get(PLAYED) || {}; return VERSIONS.map(v => { const s = saveOf(v.id); return { ...v, saved: s && Math.min(YEARS, Math.floor(s.y) + 1), played: !!played[v.id] }; }); };
const address = id => { try { history.replaceState(null, '', id ? `#${id}` : location.pathname + location.search); } catch { /* inside a frame that does not allow it */ } };
function leave() { turn++; if (app.V && !app.s.over && !held.has('start')) app.save(); try { app.page?.close?.(); } catch (e) { console.error(e); } app.kit.clear(); for (const l of sheets) l.remove(); sheets = []; app.page = app.V = app.s = null; app.paused = false; held.clear(); fell = ended = false; renew = null; owed = 0; broken = 0; app.kit.away(false); app.stage?.look?.(null, {}); }
// Inside another page that has asked for it (the list with the ratings), "All versions" leads back to that page.
let host = null; addEventListener('message', e => { if (parent !== self && e.source === parent && e.data?.society === 'hello' && app.V) { host = parent; host.postMessage({ society: 'ready' }, '*'); } });
function home() { leave(); if (host) return host.postMessage({ society: 'home' }, '*'); address(''); display ||= example(); app.kit.title(marks(), id => open(id)); present(display); document.title = 'Nine ways to steer a society'; app.measure(); }
// The town behind the list: a good year of a city that nobody has to look after.
function example() { const s = fresh({ id: 'title' }, 7); Object.assign(s.d, { economy: 76, military: 58, people: 74, belief: 68 }); Object.assign(s.m, { trust: 66, fairness: 62, freedom: 64, nature: 70 }); Object.assign(s, { y: 128, era: 1, pop: 900, news: [] }); return s; }
// Without a page of its own a version can still be played: its questions as cards, and its other moves in a row.
const plain = app => { const box = make('div', 'plainmoves'); let was = ''; return { refresh(s) { const q = app.V.asks?.(s); app.ask(q); const all = q ? [] : (app.V.moves?.(s) || []).slice(0, 6), k = JSON.stringify(all); if (k === was) return; was = k; box.replaceChildren(...all.map(m => app.kit.button('pick', app.kit.make('span', 'label', m.label), () => app.act(m.id)))); app.kit.dock(all.length ? box : null); } }; };
async function open(id, { s: given, now } = {}) {
    if (app.V || app.kit.plate) leave(); const mine = ++turn; let V, page; if (!/^[a-z0-9-]+$/.test(id)) return home();
    try { V = (await import(`../v/${id}/rules.js`)).default; } catch (e) { console.error(e); if (mine === turn) { home(); app.kit.note('This version cannot be opened yet.', { icon: 'lock', tone: 'warn' }); } return; }
    try { page = (await import(`../v/${id}/page.js`)).default; } catch (e) { console.error(e); } if (mine !== turn) return;
    const V2 = Object.create(V, { how: { value: [].concat(V.how || []).join(' ') } }), kept = given || !now && saveOf(id); app.V = V2; app.s = kept || fresh(V, 1 + Math.floor(Math.random() * 9999)); app.s.news ||= []; address(id); document.title = V.name; present(app.s); app.stage?.look?.(null, {});
    const begin = async anew => {
        app.kit.shut(); app.hold('start'); if (anew) { app.s = fresh(V, 1 + Math.floor(Math.random() * 9999)); present(app.s); } app.sound.play('begin');
        // First the picture, then the page: a page takes hold of the stage when it opens, and the first showing of a town wipes away what was lit there before.
        while (!app.stage || next) { await new Promise(requestAnimationFrame); if (mine !== turn) return; } held.delete('start'); app.kit.strip.refresh(app.s); app.kit.strip.show(true);
        const dress = () => { try { app.page = (page || plain)(app, app.s) || {}; } catch (e) { app.wrong(e); app.page = plain(app); } }; dress(); hear(); refresh(); app.save();
        // Another picture has taken the place of the first: the page is opened anew, because it still holds the old one.
        renew = () => { const rests = app.paused; try { app.page?.close?.(); } catch (e) { console.error(e); } app.kit.clear(); for (const l of sheets) l.remove(); sheets = []; held.clear(); app.kit.away(false); app.kit.strip.show(true); dress(); app.kit.rested(rests); refresh(); };
    };
    if (now || given) return begin(false); app.hold('start'); app.kit.start(V2, { saved: kept, go: () => begin(false), again: () => begin(true), back: home }); app.measure();
}
// Another town takes the picture a moment to build: the page answers first, and the town follows two frames later.
let next = null, settle = 0; const present = s => { next = s; settle = 2; };
let ended = false; function ending(s) {
    if (ended) return; ended = true; const played = store.get(PLAYED) || {}, id = app.V.id; played[id] = { n: (played[id]?.n || 0) + 1, end: s.over.id, title: s.over.title }; store.set(PLAYED, played); store.drop(KEY(id)); app.kit.card(null); app.kit.dock(null);
    const mine = turn; setTimeout(() => { if (mine !== turn) return; app.kit.hush(); app.kit.strip.show(false); try { app.page?.close?.(); } catch (e) { console.error(e); } app.page = null; app.layer.replaceChildren(); app.kit.end(s, { again: () => app.restart(), menu: home }); }, app.still ? 200 : 2600);
}

/* ---------- the clock ---------- */

let before = 0, owed = 0, tick = 0, heard = 0, stumbles = 0;
function frame(t) {
    requestAnimationFrame(frame); if (t - before < 10.5) return; const dt = Math.min(.1, Math.max(0, (t - before) / 1000)); before = t; if (document.hidden) return; const s = app.s || display; if (!s) return;
    if (app.V && app.runs) { owed += dt * app.speed; for (let n = 0; owed >= 1 && n < 20; n++) { owed -= 1; try { step(app.V, s); } catch (e) { app.wrong(e); } if (!app.runs) { owed = 0; break; } } if (s.news.length || s.over || s.ruin) { hear(); if (s.over || s.ruin) refresh(); } }
    if (app.stage && !(settle && settle--)) try { if (next) { const n = next; next = null; app.stage.show(n); } app.stage.frame(dt, s, { paused: !!app.V && (app.paused || held.has('menu')), still: app.still }); stumbles = 0; } catch (e) { if (!stumbles) console.error(e); if (++stumbles > 40) { stumbles = 0; lesser(); } }
    if (app.V && app.page?.frame) try { app.page.frame(dt, s); } catch (e) { app.wrong(e); } app.kit.frame(dt);
    if (app.V && !held.has('start')) { if ((tick += dt) > .25) { tick = 0; refresh(); } if ((saved += dt) > 10) app.save(); } if ((heard += dt) > 1) { heard = 0; air(); tell(); }
}

// Who cannot see the town finds in words what it shows.
let told = ''; function tell() { let t = 'The town'; if (app.V) try { t = ['The town.', ...app.V.tells?.(app.s) || []].join(' '); } catch { /* the picture keeps its name */ } if (t !== told) canvas.setAttribute('aria-label', told = t); }

/* ---------- taps and keys ---------- */

let down = null; canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: e.timeStamp }; }); canvas.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12 || e.timeStamp - down.t > 700) return; down = null; if (!app.page?.tap || app.paused || held.size) return; const r = canvas.getBoundingClientRect(); try { const hit = app.stage.tap?.(e.clientX - r.left, e.clientY - r.top); if (hit) app.page.tap(hit); } catch (x) { app.wrong(x); } });
addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.target.closest?.('input, textarea, select')) return;
    if (/^[1-9]$/.test(e.key)) { if (!held.has('menu') && !e.repeat && (!app.paused || !app.V) && app.kit.key(+e.key - 1)) e.preventDefault(); }
    else if (e.key === ' ' && app.V && !held.has('start') && !e.target.closest?.('button')) { e.preventDefault(); if (!e.repeat && !held.has('menu') && !app.s.over) app.pause(); }
    else if (e.key === 'Escape' && app.V) { e.preventDefault(); if (held.has('start')) home(); else if (!app.s.over) app.kit.menu(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (app.V && !held.has('start')) app.save(); speaker?.rest?.(); } else before = performance.now(); }); addEventListener('pagehide', () => { if (app.V && !held.has('start')) app.save(); });
addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id !== (app.V?.id || '')) id ? open(id) : home(); }); addEventListener('resize', () => { app.stage?.resize?.(); app.measure(); }); calm.addEventListener('change', apply); document.addEventListener('touchstart', () => {}, { passive: true });
addEventListener('error', e => { if (e.error) app.wrong(e.error); }); addEventListener('unhandledrejection', e => app.wrong(e.reason));

/* ---------- the picture ---------- */

// While the stage shows something great, no matter who asked for it, time stands still and the page steps back.
function mount(stage) {
    app.stage = stage; const scene = stage.scene?.bind(stage); stage.scene = async name => { if (!scene || app.still && stage.flat) return; const mine = turn; app.hold('scene'); app.kit.away(true); try { await Promise.race([scene(name), new Promise(f => setTimeout(f, 15000))]); } catch (e) { console.error(e); } finally { if (mine === turn) { app.hold('scene', false); app.kit.away(false); } } };
    // After a question the camera stays a little at the place it was about, and then goes home, unless somebody has sent it elsewhere.
    const look = stage.look.bind(stage); let seen = 0; stage.look = (...a) => { seen++; return look(...a); }; app.homeward = (sec = 3) => { const at = seen, mine = turn; setTimeout(() => { if (mine === turn && at === seen && !app.kit.open?.o.at) stage.look(null, {}); }, sec * 1000); };
    stage.still = app.still; covered = ''; app.measure(); if (app.s || display) stage.show(app.s || display);
}
function lesser() { console.warn('The picture of the town does not work here; a plain one instead.'); mount(createFlat(canvas, app)); if (renew && app.page && !app.s.over) renew(); }
async function picture() { try { const probe = document.createElement('canvas').getContext('webgl2'); if (!probe) throw new Error('no WebGL2'); probe.getExtension('WEBGL_lose_context')?.loseContext(); mount(await (await import('./stage.js')).createStage(canvas)); let gone = 0; canvas.addEventListener('webglcontextlost', () => { gone = setTimeout(lesser, 4000); }); canvas.addEventListener('webglcontextrestored', () => clearTimeout(gone)); } catch (e) { console.warn(e); lesser(); } }

app.kit = createKit(app); globalThis.society = app; apply(); const first = location.hash.slice(1) || document.body.dataset.open; if (first) { display = null; open(first); } else home(); before = performance.now(); requestAnimationFrame(frame);
import('../../fire/sound.js').then(m => { speaker = m.createSound(); apply(); }).catch(e => console.warn('No sound.', e));
await picture(); document.body.dataset.ready = '';

/* ---------- a plain picture for devices that cannot draw the real one: the river, the lanes, and a sign for every place ---------- */

// The same functions as stage.js. Places stand where they stand there: the far bank above, the gate below.
function createFlat(before, app) {
    const old = document.querySelector('.flat'); old?.remove(); const c = make('canvas', 'flat'), g = c.getContext('2d'), box = make('div', 'flatsigns'); before.style.visibility = 'hidden'; before.after(c, box); before = null;
    const AT = { other: [.5, .06], boats: [.62, .24], fields: [.17, .42], court: [.40, .40], temple: [.58, .42], school: [.80, .40], stores: [.30, .57], fire: [.5, .56], houses: [.70, .57], healers: [.86, .66], market: [.40, .70], wells: [.60, .74], watch: [.18, .76], gate: [.50, .90] }, DOM = { economy: 'stores', military: 'watch', people: 'houses', belief: 'temple' }, OF = { fields: 'economy', stores: 'economy', market: 'economy', boats: 'economy', gate: 'military', watch: 'military', court: 'military', houses: 'people', healers: 'people', wells: 'people', temple: 'belief', school: 'belief', fire: 'belief' };
    let inset = { top: 0, bottom: 0, left: 0, right: 0 }, W = 0, H = 0, D = 1, time = 0, now = null, wait = 0; const glow = {}, runs = [], flares = [], paths = new Map(), folk = Array.from({ length: 24 }, (_, i) => ({ i, a: i * 2.4, r: .06 + (i * 37 % 100) / 420, v: .05 + (i % 5) * .012 })), INK = { ember: '#ffb347', guard: '#f09a7a', healer: '#8fc4ee', bread: '#e8c15a', priest: '#cdaef0', builder: '#c9b79a' };
    const spot = n => DOM[n] || n, pos = n => { const p = AT[spot(n)]; if (!p) return null; const w = W - inset.left - inset.right, h = H - inset.top - inset.bottom; return { x: inset.left + 14 + p[0] * (w - 28), y: inset.top + p[1] * h, seen: true }; };
    const words = Object.keys(DOM).map(id => { const D = app.kit.domain(id), el = make('span', 'place', app.kit.icon(D.icon), D.name); box.append(el); return [id, el]; });
    const size = () => { D = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; c.width = W * D; c.height = H * D; wait = 0; }; size();
    const dot = (x, y, w, h, ink) => { g.fillStyle = ink; g.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, w, h); }, house = (x, y, k, lit) => { dot(x - 5, y - 6, 10, 6, `rgb(${70 + k * 60} ${58 + k * 48} ${46 + k * 34})`); dot(x - 6, y - 8, 12, 2, `rgb(${104 + k * 60} ${86 + k * 50} ${66 + k * 36})`); if (lit) dot(x - 1, y - 4, 2, 4, '#ffb347'); };
    function draw() {
        g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = '#0b0e12'; g.fillRect(0, 0, W, H); const s = now; if (!s) return; const top = pos('boats').y - 8, c = s.crisis?.phase === 'here' ? s.crisis.id : '', wide = c === 'lowriver' ? 12 : c === 'highriver' ? 62 : 34, up = s.d;
        for (let x = 0; x < W; x += 6) { const y = top + Math.sin(x / 70) * 8 - x * .03; dot(x, y, 6, wide, '#12222f'); if ((x / 6 + Math.floor(time * 2)) % 7 === 0) dot(x, y + 6 + (x * 7 % 20), 6, 2, '#1e3a4d'); }
        for (const k of ['fields', 'stores', 'court', 'temple', 'houses', 'healers', 'market', 'wells', 'watch', 'gate', 'school']) { const a = pos('fire'), b = pos(k); for (let i = 1; i < 14; i++) dot(a.x + (b.x - a.x) * i / 14, a.y + (b.y - a.y) * i / 14, 2, 2, '#1d242c'); }
        for (const [k, p] of paths) { const [a, b] = k.split(' ').map(pos); if (!a || !b) continue; const ink = { open: '#7a8794', shut: '#4a535d', sick: '#ff9d8a', helped: '#c6ff3d' }[p] || '#7a8794'; for (let i = 1; i < 20; i++) if (p !== 'shut' || i % 4 < 2) dot(a.x + (b.x - a.x) * i / 20, a.y + (b.y - a.y) * i / 20, p === 'sick' ? 4 : 2, p === 'sick' ? 4 : 2, ink); }
        for (const k in OF) { if (k === 'fire') continue; const p = pos(k), v = up[OF[k]] / 100, n = k === 'houses' ? 3 + Math.min(12, Math.round(Math.sqrt(s.pop) / 5)) : 1 + s.era + (v > .5 ? 1 : 0); if (k === 'fields') { for (let i = 0; i < 5; i++) dot(p.x - 26, p.y - 12 + i * 6, 52, 3, `rgb(${40 + v * 70} ${46 + v * 70} ${30 + v * 14})`); continue; } if (k === 'boats') { for (let i = 0; i <= s.era + 1; i++) dot(p.x - 24 + i * 20, p.y - 2, 12, 3, '#8a6d4c'); continue; } for (let i = 0; i < n; i++) { const a = i * 2.4, r = i ? 9 + Math.sqrt(i) * 8 : 0; house(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * .6, v, (i * 7 % 10) / 10 < v && !(c === 'fever' && i % 3 === 0)); } }
        if (s.other) { const p = pos('other'), n = 3 + Math.min(10, Math.round(Math.sqrt(s.other.pop || 40) / 5)); for (let i = 0; i < n; i++) house(p.x - n * 9 + i * 18, p.y + 14 + i % 2 * 5, (s.other.d?.people ?? 50) / 100, i % 2); }
        const f = pos('fire'), beat = app.still ? 0 : Math.floor(time * 6) % 3; dot(f.x - 6, f.y - 2, 12, 4, '#ff8a3d'); dot(f.x - 4, f.y - 8 - beat, 8, 8, '#ffb347'); dot(f.x - 2, f.y - 12 - beat, 4, 6, '#f2cf57');
        for (const k in glow) { const p = pos(k), v = glow[k]; if (p && v.k > 0) for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; dot(p.x + Math.cos(a) * (18 + v.k * 14), p.y + Math.sin(a) * (12 + v.k * 9), 3, 3, v.ink); } }
        for (const p of folk.slice(0, Math.min(24, 6 + s.pop / 40))) { const q = where(p); dot(q.x, q.y - 4, 2, 4, '#d8cdb8'); } for (const r of runs) for (let i = 0; i < r.n; i++) { const k = Math.min(1, Math.max(0, r.t / r.seconds - i * .04)), a = pos(r.from), b = pos(r.to); if (a && b) dot(a.x + (b.x - a.x) * k + (i % 3) * 5 - 5, a.y + (b.y - a.y) * k - 5, 3, 5, INK[r.kind] || '#e6dcc4'); }
        for (const o of flares) { const p = pos(o.name); if (!p) continue; const ink = { fire: '#ff8a3d', smoke: '#6b747e', dust: '#9a8a70', cheer: '#c6ff3d', rain: '#8fc4ee', repair: '#e8c15a' }[o.kind] || '#d8cdb8'; for (let i = 0; i < 9; i++) dot(p.x + Math.sin(i * 5) * 16, p.y - 6 - (o.t * 22 + i * 5) % 34, 3, 3, ink); }
    }
    const where = p => { const f = pos('houses'), a = p.a + time * p.v; return { x: f.x + Math.cos(a) * p.r * W * .8, y: f.y + Math.sin(a * 1.3) * p.r * W * .5, i: p.i, seen: true }; };
    return {
        flat: true, show(s) { now = s; wait = 0; }, resize: size, inset(i) { inset = { top: 0, bottom: 0, left: 0, right: 0, ...i }; wait = 0; }, at: n => pos(n), look() {}, glow(n, k, ink = '#ffb347') { glow[n] = { k, ink }; }, run(o) { runs.push({ n: 3, seconds: 3, ...o, t: 0 }); }, flare(name, kind) { flares.push({ name, kind, t: 0 }); }, people: n => folk.slice(0, n).map(where), path(a, b, state) { const k = [a, b].sort().join(' '); if (!state || state === 'none') paths.delete(k); else paths.set(k, state); }, scene: () => new Promise(f => setTimeout(f, 600)),
        tap(x, y) { let best = null, far = 46; for (const k in AT) { const p = pos(k), d = Math.hypot(p.x - x, p.y - y); if (d < far && (k !== 'other' || now?.other)) { far = d; best = k; } } return best ? { spot: best, domain: OF[best], other: best === 'other' } : null; },
        photo({ w = 780, h = 500 } = {}) { draw(); const o = make('canvas'), k = Math.max(w / c.width, h / c.height); o.width = w; o.height = h; const q = o.getContext('2d'); q.imageSmoothingEnabled = false; q.drawImage(c, (w - c.width * k) / 2, (h - c.height * k) / 2, c.width * k, c.height * k); return o; }, stats: { flat: true },
        frame(dt, s, { paused } = {}) {
            if (s) now = s; if (!paused) { time += app.still ? 0 : dt; for (const list of [runs, flares]) for (let i = list.length; i--;) { const o = list[i]; o.t += dt; if (o.t > (o.seconds || 3)) { list.splice(i, 1); try { o.done?.(); } catch (e) { app.wrong(e); } } } } if ((wait -= dt) > 0) return; wait = .08; draw();
            for (const [id, el] of words) { const p = pos(id); el.style.transform = `translate(${Math.round(p.x)}px,${Math.round(p.y + 16)}px) translate(-50%,0)`; el.style.visibility = app.kit.signs.has(id) || app.kit.signs.has(DOM[id]) ? 'hidden' : 'visible'; }
        }
    };
}
