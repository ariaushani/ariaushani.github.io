// Show it first, then ask: while the picture plays one of the great moments (view/scenes.js) the page steps back, time stands still, and what comes next waits for the end of it.
//
//   const shows = createShows(app)     shows.busy
//   shows.news(n)          a piece of news: { type: 'show', show, event } is kept until the page is free
//   shows.next(s, covered) called when nothing else is open: plays what waits, and says whether it does; `covered`: something lies over the picture, so it is left out
//   shows.play(name, { event, then })  → false if it cannot be shown; `then` is called afterwards, once, whatever happens       shows.end()   shows.clear()
import { snows } from '../sim/ask.js';
import { inTrial } from '../sim/story.js';
import { season } from '../sim/core.js';
import { hash } from '../sim/rng.js';
import { here } from '../sim/words.js';
import { button, make } from './dom.js';

// name: what is seen, for those who cannot see it; one line on the picture, if it needs one; and what is heard: [second, sound, decibels]. A function gets `snow`: does it ever snow in this land.
const SHOWS = {
    fallingstar: { says: 'Night. A white light crosses the sky, and the shadows of the trees turn with it. Then it is dark again.', heard: [[5.2, 'thunder', -12]] },
    newstar: { says: 'A clear, still night. In the river, among the stars, there is one that was not there before.', heard: [[1.6, 'owl', -8]] },
    noonnight: { says: 'It is noon, and it gets dark. The fires show. All that is left of the sun is a thin ring.', line: 'The birds have stopped.', heard: [[5.4, 'owl', -10]] },
    trialbegins: { says: snow => snow ? 'The last birds fly away. It begins to snow, and the river freezes.' : 'The last birds fly away. The river sinks, and dust blows over its bed.', heard: snow => [[.4, 'crow', -8], [3, 'crow', -14]] },
    firstdrop: { says: snow => snow ? 'The ice on the river breaks. Under the snow it is green.' : 'Clouds come up. The first drops fall, and everybody runs out into the rain.', line: 'Listen.', heard: snow => snow ? [[3.6, 'blackbird', -5], [6, 'finch', -8]] : [[1.2, 'thunder', -7]] },
    torches: { says: 'Night. A line of small lights is coming towards the town.', line: 'Somebody is coming.' },
    crossing: { says: 'Hundreds of animals come out of the hills and swim through the river.', line: 'First the ground begins to hum.', heard: [[1, 'fightfast', -16], [2.7, 'fightfast', -12], [4.4, 'fightfast', -12], [6.1, 'fightfast', -14]] },
    whitedeer: { says: 'Early morning. A white deer steps out of the wood, and stands.' },
    longyears: { says: 'Two hundred years go by in a moment. Snow comes and goes, and tents become houses. The fire never goes out.', line: 'And their children, and theirs.' }
};
const RARE = 1500, IDLE = 6000; // when, at the earliest, a herd is seen by those who do not live from it; and how long the hand must have been still

export function createShows(app) {
    let on = null, touched = 0, timers = []; const waiting = [], stage = () => app.views.town?.scenes, seen = s => s.ui.shown ||= {};
    for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(e, () => { touched = performance.now(); }, { passive: true, capture: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) shows.end(); });
    // Any key that goes on or goes back ends it. The others wait: what they would open cannot be seen now.
    addEventListener('keydown', e => { if (!on || e.ctrlKey || e.metaKey || e.altKey) return; e.stopImmediatePropagation(); if (e.key === 'Tab') return; e.preventDefault(); if (['Escape', ' ', 'Enter'].includes(e.key) && !e.repeat) shows.end(); }, true);
    // Once in a game a great herd passes: in a quiet hour, when nobody is busy with the picture and nothing lies over it.
    const rare = s => { if (seen(s).crossing || s.age > 2 || s.calling === 'spear' || s.t < RARE + hash(s.seed, 88) * 1500 || season(s) % 2 || s.danger || inTrial(s) || s.story.event || s.story.aside || performance.now() - touched < IDLE || !app.playing || app.paused) return null; return { name: 'crossing' }; };
    // The sound of a question comes with the question (main.js holds it back when something is shown first).
    const knock = event => event && app.sound?.news?.([{ type: 'event', event }]);
    const shows = {
        get busy() { return !!on; },
        news(n) {
            const s = app.s; if (n.heard || n.type !== 'show' && n.type !== 'nextchapter') return; n.heard = true; if (n.type === 'nextchapter') { if (n.chapter === 'roots' && s.calling === 'spear' && !seen(s).crossing) waiting.push({ name: 'crossing' }); return; }
            // What has to wait its turn is told again when it comes.
            if (s.story.line.some(l => l.id === n.event) && s.story.event?.id !== n.event && s.story.aside?.id !== n.event || waiting.some(w => w.event === n.event)) return; waiting.push({ name: n.show, event: n.event });
        },
        next(s, covered) { for (const n of s.news) shows.news(n); /* told already, but not yet to everybody */ const w = waiting.shift() || !covered && rare(s); if (!w) return false; if (covered) waiting.length = 0; const ok = !covered && shows.play(w.name, w); if (!ok) knock(w.event); return ok; },
        play(name, { event = null, then = null } = {}) {
            const s = app.s, v = stage(), key = event || name, X = SHOWS[name]; if (on || !X || seen(s)[key] || app.picture !== 'town' || app.townId || document.hidden || !v?.can(name)) return false;
            const still = app.still, snow = snows(app.town), of = x => here(s, typeof x === 'function' ? x(snow) : x), line = of(X.line), hud = document.getElementById('hud');
            const layer = button('showing', line ? [make('span', '', line)] : [], () => shows.end(), of(X.says));
            on = { layer, hud, then, event }; seen(s)[key] = seen(s)[name] = s.t; if (!v.play(name, { event, still }, () => shows.end())) { on = null; return false; }
            hud.inert = true; document.body.classList.add('scening'); document.getElementById('game').append(layer); layer.focus({ preventScroll: true }); const n = app.sound; n?.quiet?.(still ? 2 : 9); if (!still) for (const [at, what, db] of of(X.heard) || []) timers.push(setTimeout(() => n?.quiet?.(6, what, db), at * 1000));
            timers.push(setTimeout(() => shows.end(), 45000)); /* should the picture ever get stuck, the question still comes */ return true;
        },
        end(quiet) { if (!on) return; const { layer, hud, then, event } = on; on = null; timers.forEach(clearTimeout); timers = []; stage()?.stop(); app.sound?.quiet?.(0); layer.remove(); hud.inert = false; document.body.classList.remove('scening'); if (quiet === true) return; app.canvas.focus({ preventScroll: true }); then?.(); knock(event); app.shell.refresh(true); },
        clear() { shows.end(true); waiting.length = 0; touched = performance.now() + 20000; stage()?.clear(); }
    };
    return shows;
}
