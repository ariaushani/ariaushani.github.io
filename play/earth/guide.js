// The first game explains itself: one short thing to do at a time, which goes away by doing it. What you have already done is never asked for.
//
// const guide = createGuide(g, box);   guide.begin(state) when a war opens   guide.update(state) a few times a second
// The hints stay away for good once you have been through them, or have closed them.
import { VICTORY } from './data.js';
import { attr, button, make, refill, share, show } from './dom.js';
import { icon } from './icons.js';
import { choices } from './talk.js';

const KEY = 'earth-guide', LOOK = 250, PRAISE = 1400, BREATH = 600, FAREWELL = 16000;       // milliseconds: between two looks, a finished hint stays, nothing is asked, and the last words stay
const store = { get() { try { return localStorage.getItem(KEY); } catch { return null; } }, set() { try { localStorage.setItem(KEY, 'done'); } catch { /* asked again next time */ } } };

export function createGuide(g, box) {
    const { ui } = g; let on = false, at = 0, open = false, wait = 0, praised = false, first = null;
    const facts = s => { const mine = s.buildings.filter(b => b.p === ui.me), units = s.units.filter(u => u.p === ui.me); return { s, mine, units, cam: g.view?.cam, trades: Object.entries(s.pacts).filter(([k, p]) => p.trade && k.split('-').includes(String(ui.me))).length }; };
    // Point at something for a moment.
    const flash = sel => { const e = g.root.querySelector(sel); if (!e) return; e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash'); e.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); };
    // The first country that would trade with you if you asked.
    const willing = s => s.nations.findIndex((n, i) => i !== ui.me && n.alive && choices(s, ui.me, i).some(c => c.act === 'trade' && c.ask.yes));
    const STEPS = [
        { title: 'This is your country', mouse: 'Drag to move over the Earth. Roll the wheel to come closer, down to the streets.', touch: 'Drag to move over the Earth. Spread two fingers to come closer, down to the streets.', done: f => f.cam && first.cam && (Math.abs(Math.log(f.cam.dist / first.cam.dist)) > .5 || first.cam.f.some((v, i) => Math.abs(v - f.cam.f[i]) > .03)) },
        { title: 'What it lives on', mouse: 'The top line shows what you have and what comes and goes each day. Hold the pointer on a number to see why.', touch: 'The top line shows what you have and what comes and goes each day. Tap a number to see why.', show: () => flash('#goods'), done: () => g.note.open },
        { title: 'Build something', mouse: 'Press Build, choose what you are short of, then click a place on your land.', touch: 'Press Build, choose what you are short of, then tap a place on your land.', show: () => { g.open('build'); }, done: f => f.mine.length > first.buildings || f.mine.some(b => b.done < 1) },
        { title: 'Raise a force', mouse: 'Click one of your army bases, then Infantry.', touch: 'Tap one of your army bases, then Infantry.', show: () => { const b = facts(g.state).mine.find(x => x.type === 'base' && x.done >= 1) || facts(g.state).mine.find(x => ['works', 'airbase', 'port'].includes(x.type) && x.done >= 1); if (b) { g.act.city(-1); g.act.select([b.id], false); g.look(b, 24); } else g.open('build', 'base'); }, done: f => f.mine.some(b => b.queue.length && b.type !== 'silo') || f.units.length > first.units },
        { title: 'Give an order', mouse: 'Click one of your forces, then right-click where it should go.', touch: 'Tap one of your forces, then tap where it should go.', show: () => { const u = facts(g.state).units.find(x => !x.up); if (u) { g.act.city(-1); g.act.select([u.id], false); g.look(u, 24); } }, done: f => f.units.some(u => u.task) },
        { title: 'Make a friend', mouse: 'Open Diplomacy. Each country says what it thinks of you, why, and what it would agree to. Propose a trade agreement to one that would say yes.', show: () => { const i = willing(g.state); if (i < 0) g.open('talk'); else g.talk(i); }, done: f => f.trades > first.trades },
        { title: 'Look ahead', mouse: 'Open Research and choose something to study.', show: () => g.open('study'), done: f => !!f.s.nations[ui.me].study }
    ];
    const last = () => ({ title: 'The rest is yours', says: `You win by holding ${share(VICTORY.alone)} of the world’s cities, or ${share(VICTORY.together)} together with your allies. Press ${ui.touch ? 'the menu' : '?'} for help at any time.` });
    const stop = () => { on = false; show(box, false); }, close = () => { store.set(); stop(); };
    const draw = (step, ready) => {
        const n = STEPS.indexOf(step); show(box, true);
        refill(box, [step.title, ready, ui.touch], () => {
            const shut = button('shut', 'Hide the hints', icon('close')), see = !ready && step.show && button('text', '', 'Show me'); shut.onclick = close; if (see) see.onclick = () => step.show();
            return [make('p', 'head', make('b', '', step.title), n >= 0 ? make('span', 'soft', `${n + 1} of ${STEPS.length}`) : null, shut), make('p', ready ? 'well' : '', ready ? 'Done.' : step.says || (ui.touch && step.touch) || step.mouse), see || null].filter(Boolean);
        });
        attr(box, 'data-ready', String(!!ready));
    };
    return {
        begin(s) { on = store.get() !== 'done'; at = 0; open = praised = false; wait = performance.now() + 2600; show(box, false); if (on) { const f = facts(s); first = { buildings: f.mine.length, units: f.units.length, trades: f.trades, cam: null }; } },
        update(s) {
            const now = performance.now(); if (!on || s.over || now < wait) return; wait = now + LOOK;
            if (first.cam === null && g.view?.cam) first.cam = { dist: g.view.cam.dist, f: [...(g.view.cam.f || [0, 0, 0])] };
            const step = STEPS[at]; if (!step) { if (open) close(); else { draw(last(), false); open = true; wait = now + FAREWELL; } return; }
            if (praised) { show(box, false); praised = open = false; at++; wait = now + BREATH; return; }
            if (step.done(facts(s))) { if (!open) { at++; return; } draw(step, true); praised = true; wait = now + PRAISE; return; }
            draw(step, false); open = true;
        }
    };
}
