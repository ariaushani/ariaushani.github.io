// The title: go on, begin, or open a saved game; and the choices before a new one.
import { AGES, TRADITIONS } from '../data/index.js';
import { newGame } from '../sim/game.js';
import { GROUND, LANDS, SIGNS } from './starts.js';
import { HOMELANDS } from '../data/homelands.js';
import { plain } from './plain.js';
import { $, attr, button, icon, make, uid } from './dom.js';

const NAMES = ['Emberfall', 'Tarumel', 'Ilverin', 'Orrinhal', 'Sunmarsh', 'Kelduna', 'Ashwater', 'Nimora', 'Brannoch', 'Tavelu', 'Osmere', 'Harrowmere', 'Velunna', 'Dunmeer', 'Irsholt', 'Marrowin'];
const COLOURS = [['#4fb3ff', 'Sky blue'], ['#ff6b57', 'Red clay'], ['#f2c14e', 'Ochre'], ['#5fc27a', 'Leaf green'], ['#b58cff', 'Violet'], ['#ff9ccb', 'Blossom'], ['#46d1c0', 'Teal'], ['#f0ead8', 'Bone white']];
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 8, any = a => a[Math.floor(Math.random() * a.length)];
export const ago = at => { const m = Math.max(0, (Date.now() - at) / 6e4); return m < 2 ? 'just now' : m < 60 ? `${Math.round(m)} minutes ago` : m < 1440 ? `${Math.round(m / 60)} ${Math.round(m / 60) === 1 ? 'hour' : 'hours'} ago` : m < 2880 ? 'yesterday' : `${Math.round(m / 1440)} days ago`; };
// The people of a finished game live on as a story that a new one can begin with.
export function keepStory(s) { try { localStorage.setItem('first-fire-story', JSON.stringify({ name: s.name, traditions: s.traditions })); } catch { /* a private window */ } }
const oldStory = () => { try { const o = JSON.parse(localStorage.getItem('first-fire-story')), all = TRADITIONS.filter(t => o.traditions.includes(t.id)); return all.length ? { name: String(o.name).slice(0, 20), all } : null; } catch { return null; } };
export const describe = n => `${AGES[n.age - 1]?.name || 'Tribe'}, year ${n.year}, ${n.people.toLocaleString('en-GB')} people`;

// The three places for a game, as a list: each with its buttons. Used here and in the settings.
export async function slotList(app, act) {
    const all = await app.store.slots(), ul = make('ul', 'slots'); if (!all) { ul.append(make('li', 'muted', 'This browser does not let the game keep anything here. Save it to a file instead.')); return { ul, all: [] }; }
    all.forEach((n, i) => { const at = i + 1, dot = make('i', 'dot'); if (n) dot.style.background = /^#[0-9a-f]{6}$/i.test(n.colour) ? n.colour : ''; ul.append(make('li', at === app.slot && app.playing ? 'now' : '', dot, make('span', 'words', make('b', '', n ? n.name : `Place ${at}`), make('small', '', n ? `${describe(n)}. Saved ${ago(n.at)}.` : 'Empty')), make('span', 'row', ...act(n, at)))); }); return { ul, all };
}

// The speaker: on the title with a word beside it, on the map as a sign alone. show() after the switch was thrown somewhere else.
export function speaker(app, cls, words) { let was = null; const b = button(cls, '', () => { app.mute(); b.show(); }); b.show = () => { const on = app.loud; if (on === was) return; was = on; b.replaceChildren(icon(on ? 'sound' : 'mute'), words ? on ? 'Sound on' : 'Sound off' : ''); attr(b, 'aria-pressed', String(on)); attr(b, 'aria-label', 'Music and sounds'); }; b.show(); return b; }

export function createTitle(app) {
    const root = $('title'), title = { s: null };
    // Behind the title: the camp of the last game, or a first evening by the fire.
    title.s = newGame({ seed: 4 });
    // The dark behind the words begins where the words begin, however the town behind them looks (snow is white).
    const shade = () => { const f = root.querySelector('.front'); if (f) f.style.setProperty('--from', `${Math.round(f.firstElementChild.getBoundingClientRect().top - f.getBoundingClientRect().top)}px`); }; addEventListener('resize', shade); document.fonts?.ready.then(shade);
    const page = (cls, ...inside) => { root.replaceChildren(make('div', cls, ...inside)); root.scrollTop = 0; shade(); root.querySelector('h1, h2')?.focus?.({ preventScroll: true }); };
    const head = (tag, words) => { const h = make(tag, '', words); h.tabIndex = -1; return h; };
    let ready = null; // the game behind the title, read and checked already
    async function resume(slot) { const r = await (ready?.slot === slot ? ready.game : app.store.get(slot)).catch(() => ({ why: 'This game cannot be read.' })); if (!r.s) return problem(r.why, slot); app.start(r.s, slot, false); if (r.spare) app.tell('The last save of this game was damaged. It goes on from a little earlier.', { icon: 'save', long: true }); }
    function problem(why, slot) { app.ask({ title: 'This game cannot be opened', text: `${why} You can keep it, or clear its place.`, yes: 'Keep it', no: 'Clear it' }).then(async keep => { if (!keep && slot) await app.store.drop(slot); title.open(); }); }
    title.open = async () => {
        ready = null; document.body.dataset.mode = 'title'; root.hidden = false; const all = await app.store.slots(), last = all?.find(n => n && n.slot === app.store.lastSlot()) || all?.filter(Boolean).sort((a, b) => b.at - a.at)[0], keys = make('div', 'keys');
        if (last) { const b = button('btn', `Go on with ${last.name}`, () => resume(last.slot)); keys.append(b, make('p', 'muted note', `${describe(last)}. Saved ${ago(last.at)}.`)); ready = { slot: last.slot, game: app.store.get(last.slot) }; ready.game.then(r => { if (r.s && !app.playing) { title.s = r.s; app.views.town?.show(r.s, 0); app.views.town?.title?.(true); } }).catch(() => {}); } keys.append(button(last ? 'btn quiet' : 'btn', 'New game', begin), button('btn quiet', last ? 'Saved games' : 'Open a saved game', saved), speaker(app, 'btn quiet speaker', true));
        page('front', head('h1', 'First Fire'), make('p', 'lead', 'One people, from a campfire to the first cities.'), keys, make('p', 'muted small', 'A story of about two hours. It is kept in this browser, and it waits for you.')); app.views.town?.title?.(true); app.shell?.measure();
    };
    title.close = () => { root.hidden = true; root.replaceChildren(); app.views.town?.title?.(false); };
    async function saved() {
        const { ul } = await slotList(app, (n, at) => n ? [button('btn small', 'Go on', () => resume(at), `Go on with ${n.name}`), button('icon-btn', icon('close'), async () => { if (await app.ask({ title: `Delete ${n.name}?`, text: 'It cannot be brought back.', yes: 'Delete it', no: 'Keep it' })) { await app.store.drop(at); saved(); } }, `Delete ${n.name}`)] : []);
        const says = make('p', 'muted'); says.setAttribute('role', 'status'); page('sheet', head('h2', 'Saved games'), ul, make('h3', '', 'From a file'), make('p', 'muted', 'You can save any game to a file in its settings, and open it here on another device.'), filePick(app, async s => { const at = await freeSlot(); if (at) app.start(s, at, false); }, says), says, make('div', 'keys', button('btn quiet', 'Back', title.open)));
    }
    // A free place for a game, or the one the player gives up. null: they changed their mind.
    async function freeSlot() { const all = await app.store.slots(); if (!all) return 1; const free = all.findIndex(n => !n); if (free >= 0) return free + 1; return new Promise(done => { slotList(app, (n, at) => [button('btn quiet small', 'Use this place', async () => { if (await app.ask({ title: `Replace ${n.name}?`, text: 'The game in this place is lost.', yes: 'Replace it', no: 'No' })) done(at); }, `Use the place of ${n.name}`)]).then(({ ul }) => page('sheet', head('h2', 'All three places are taken'), make('p', 'muted', 'Which game may the new one replace?'), ul, make('div', 'keys', button('btn quiet', 'Back', () => { done(null); title.open(); })))); }); }
    title.freeSlot = freeSlot;

    title.again = async s => { keepStory(s); mine.story = s.traditions[0] || null; await app.leave(); begin(); };
    const mine = { name: any(NAMES), colour: COLOURS[0][0], land: null, pace: 1, story: null };
    function begin() {
        const old = oldStory(), name = document.createElement('input'), id = uid('name'), start = button('btn', 'Light the fire', go), say = make('p', 'bad'); name.type = 'text'; name.id = id; name.maxLength = 20; name.autocomplete = 'off'; name.spellcheck = false; name.value = mine.name; name.addEventListener('input', () => { mine.name = name.value; say.textContent = ''; }); say.setAttribute('role', 'alert');
        const lab = make('label', '', 'What do your people call this place?'); lab.htmlFor = id; const group = (words, cls, all, now, set) => { const f = make('fieldset', cls), n = uid('g'); f.append(make('legend', '', words)); for (const [v, inside, says] of all) { const r = document.createElement('input'), l = make('label', 'choice', r, ...inside); r.type = 'radio'; r.name = n; r.checked = v === now; if (says) r.setAttribute('aria-label', says); r.addEventListener('change', () => set(v)); f.append(l); } return f; }; mine.land ??= LANDS[0].id;
        const sw = c => { const i = make('i', 'swatch'); i.style.background = c; return i; }, sign = l => { const w = SIGNS[l.climate] || SIGNS.mild; return make('span', 'signs', icon(w[0]), make('span', '', [w[1], (GROUND[l.land] || '').toLowerCase(), l.river && 'river', l.coast && 'coast'].filter(Boolean).join(', '))); };
        page('sheet', head('h2', 'A new people'), make('div', 'field', lab, make('div', 'row', name, button('btn quiet small', 'Another', () => { name.value = mine.name = any(NAMES.filter(n => n !== name.value)); say.textContent = ''; }, 'Suggest another name')), say), group('Their colour', 'colours', COLOURS.map(([c, n]) => [c, [sw(c)], n]), mine.colour, v => { mine.colour = v; }),
            group('Where do they stop?', 'lands', LANDS.map(l => [l.id, [make('span', 'words', make('b', '', l.name), make('small', '', typeof l.start === 'string' ? l.start : ''), HOMELANDS[l.id]?.own ? make('span', 'signs', icon('home'), make('span', '', HOMELANDS[l.id].own)) : '', sign(l))]]), mine.land, v => { mine.land = v; }), old ? group('Which old story do they tell?', 'stories', [[null, [make('span', 'words', make('b', '', 'None'), make('small', '', 'A people with no past.'))]], ...old.all.map(t => [t.id, [make('span', 'words', make('b', '', t.name), make('small', '', `From ${old.name}. ${t.does.map(([k, v]) => plain(k, v, 1).text).join(', ')}.`))]])], mine.story, v => { mine.story = v; }) : '', group('How long should it take?', 'paces', [[1, [make('span', 'words', make('b', '', 'The full story'), make('small', '', 'About two hours, in as many sittings as you like.'))]], [.5, [make('span', 'words', make('b', '', 'A shorter one'), make('small', '', 'About half as long. Ideas and buildings take half the time.'))]]], mine.pace, v => { mine.pace = v; }), make('div', 'keys stick', start, button('btn quiet', 'Back', title.open)));
        async function go() { const words = name.value.replace(/\s+/g, ' ').trim(); if (!words) { say.textContent = 'Give the place a name first.'; name.focus(); return; } attr(start, 'aria-disabled', 'true'); const at = await freeSlot(); if (!at) return; app.start(newGame({ seed: seed(), name: words, colour: mine.colour, land: mine.land || LANDS[0].id, pace: mine.pace, story: old && mine.story }), at, true); }
    }
    return title;
}

// "Open a file": a real file field with a face like the other buttons.
export function filePick(app, done, says) { const f = document.createElement('input'), id = uid('file'), l = make('label', 'btn quiet file', icon('file'), make('span', '', 'Open a file'), f); f.type = 'file'; f.id = id; f.accept = '.json,application/json'; f.addEventListener('change', async () => { const file = f.files[0]; f.value = ''; if (!file) return; says.textContent = 'Looking at the file …'; const r = await app.store.fromFile(file); says.textContent = r.s ? '' : r.why; if (r.s) done(r.s); }); return l; }
