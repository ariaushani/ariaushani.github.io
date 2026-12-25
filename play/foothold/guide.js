// The first war explains itself: one short thing to do at a time, which goes away by doing it. What you have already done is never asked for.
//
// const guide = createGuide({ ui, hud });
//   guide.begin()           a war begins or goes on     guide.update(state)   every frame while it is played
//   guide.end(over)         it is left, or it is over. The hints stay away for good after the first whole war, or once they are closed.
import { AGES, BUILDINGS, GATHER, RES, RES_NAMES, START, buildingName, unitName } from './data.js';
import { ageReady, find, priceOf } from './sim.js';
import { lower } from './dom.js';

const KEY = 'foothold-guide';
const LOOK = 200, PRAISE = 1500, BREATH = 700, FAREWELL = 12000;       // milliseconds: between two looks, a finished hint stays, nothing is asked, and the last words stay
const CREW = START.workers + 3, BAND = 6;                  // workers and fighters to begin with

const plain = (words, done) => ({ text: words, done: !!done });
// Each says what to do, how with a mouse and how with a finger, and knows when it is done. A list shows how far along you are.
const STEPS = [
    { title: 'Choose your workers', mouse: 'Drag a box round them all.', touch: 'Hold a finger on one of them, and all of them answer.', done: s => s.chosen('worker') || s.on('food') || s.on('wood') },
    { title: 'Put them to work', mouse: 'Right-click what the chosen ones should gather. Then choose others for the rest.', touch: 'Tap what the chosen ones should gather. Then choose others for the rest.', list: s => [plain('Some on berries, for food', s.on('food')), plain('Some on trees, for wood', s.on('wood'))] },
    { title: 'More hands', mouse: s => `Click your Hearth, then ${s.unit('worker')} on its card. Shift makes five.`, touch: s => `Tap your Hearth, then ${s.unit('worker')} on its card.`, list: s => [plain(`${Math.min(CREW, s.hands)} of ${CREW} workers`, s.hands >= CREW)] },
    { title: 'Work for newcomers', mouse: 'With your Hearth chosen, right-click trees or berries. New workers will start there.', touch: 'Choose your Hearth, press the flag, then tap trees or berries. New workers will start there.', done: s => s.rally },
    { title: 'Room to grow', mouse: 'Choose a worker, press House, then click your land.', touch: 'Choose a worker, press House, then tap your land. Tap again to agree.', done: s => s.has('house') },
    { title: 'Somewhere to train', mouse: 'Have a worker build a Barracks. Mind the side your rivals will come from.', touch: 'Have a worker build a Barracks. Mind the side your rivals will come from.', done: s => s.has('barracks') },
    { title: s => `On to the ${AGES[1].name}`, mouse: 'When all this is there, your Hearth can begin.', touch: 'When all this is there, your Hearth can begin.', done: s => s.ageing || s.player.age > 0,
        list: s => { const ready = ageReady(s.state, s.me), price = priceOf(s.state, s.me, 'age', 1); return [plain(`${ready.have} of ${ready.need}: ${s.kinds}`, ready.ok), ...RES.filter(r => price[r]).map(r => plain(`${price[r]} ${lower(RES_NAMES[r])}`, s.player.res[r] >= price[r]))]; } },
    { title: 'Someone to lead them', mouse: s => `Train ${s.unit('commander')} at your Hearth. Troops nearby hit harder.`, touch: s => `Train ${s.unit('commander')} at your Hearth. Troops nearby hit harder.`, done: s => s.count('commander') || s.queued('commander') },
    { title: 'A band of fighters', mouse: 'Train them at your Barracks.', touch: 'Train them at your Barracks.', list: s => [plain(`${Math.min(BAND, s.army)} of ${BAND} ready`, s.army >= BAND)] },
    { title: 'See it as they do', mouse: 'Choose any one of your people and press F.', touch: 'Choose any one of your people, then press the eye.', done: s => s.stepped },
    { title: 'Go and find them', mouse: 'Press the comma for your whole army, then A, and click somewhere dark on the map.', touch: 'Press the army button, then the crossed blades, and tap somewhere dark on the map.', done: s => s.player.stats.killed + s.player.stats.razed > 0 }
];
const LAST = { title: 'The rest is yours', says: `Bring down every rival Hearth, or light the Beacon in the ${AGES.at(-1).name} and keep it lit.` };

export function createGuide({ ui, hud }) {
    let on = false, at = 0, open = false, wait = 0, praised = false, stepped = false;
    const now = () => performance.now(), done = () => store.get(KEY) === 'done';
    const stop = () => { on = false; hud.goal(null); }, close = () => { store.set(KEY, 'done'); stop(); };

    // What the hints ask about, looked up as it is needed.
    const facts = state => {
        const { me } = ui, player = state.players[me], mine = state.units.filter(u => u.p === me), halls = state.buildings.filter(b => b.p === me), queues = halls.flatMap(b => b.queue);
        const count = line => mine.filter(u => u.line === line).length, queued = line => queues.filter(q => q.id === line).length;
        return {
            state, me, player, count, queued, stepped, ageing: queues.some(q => q.kind === 'age'), hands: count('worker') + queued('worker'), army: mine.length - count('worker'),
            chosen: line => [...ui.sel].some(id => { const o = find(state, id); return o?.p === me && o.line === line; }),
            on: res => mine.some(u => u.task?.kind === 'gather' && GATHER[u.task.what]?.res === res || u.carry?.res === res),
            rally: halls.some(b => b.type === 'hearth' && b.rally),
            has: type => halls.some(b => b.type === type), unit: line => `the ${unitName(line, player.age)}`,
            kinds: Object.keys(BUILDINGS).filter(t => BUILDINGS[t].age === 0 && t !== 'house').map(t => buildingName(t, 0)).join(', ').replace(/, (?=[^,]*$)/, ' or ')
        };
    };
    const met = (step, s) => step.done ? !!step.done(s) : step.list(s).every(l => l.done);
    const word = (w, s) => typeof w === 'function' ? w(s) : w;

    return {
        begin() { on = !done(); at = 0; open = praised = stepped = false; wait = now() + 1600; hud.goal(null); },
        end(over) { if (over && on) store.set(KEY, 'done'); stop(); },
        update(state) {
            if (!on || state.over) return;
            stepped ||= ui.view === 'eyes';
            // A few times a second is often enough to notice.
            if (now() < wait) return;
            wait = now() + LOOK;
            const s = facts(state), step = STEPS[at];
            if (!step) { if (open) close(); else { hud.goal({ ...LAST, close }); open = true; wait = now() + FAREWELL; } return; }
            if (praised) { hud.goal(null); praised = open = false; at++; wait = now() + BREATH; return; }
            if (met(step, s)) {
                if (!open) { at++; return; }                                   // done before it was ever asked
                hud.goal({ title: word(step.title, s), list: step.list ? step.list(s).map(l => plain(l.text, true)) : [plain('Done', true)], close });
                praised = true; wait = now() + PRAISE;
                return;
            }
            hud.goal({ title: word(step.title, s), says: word(ui.touch ? step.touch : step.mouse, s), list: step.list ? step.list(s) : [], close });
            open = true;
        }
    };
}
