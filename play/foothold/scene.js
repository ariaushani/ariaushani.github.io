// The living picture behind the title: a town that goes about its day until raiders come over the hill. It is the real game, only set up by hand.
//
// const scene = createScene(seed);
//   scene.state         an ordinary state: draw it with `reveal`, and call step() on it
//   scene.direct()      after every step: keeps the workers at work, the walls manned and the raiders coming
//   scene.frame(cam)    every frame: keeps the town beside the words, or above them on a narrow screen
import { BUILDINGS, TICK, UNITS } from './data.js';
import { hash, hypot } from './util.js';
import { canPlace, command, newGame, step } from './sim.js';
import { addBuilding, addUnit, claim, look, openNear, recount, refresh } from './sim-world.js';

const LANDS = ['vale', 'river', 'crags'];
// What stands in the town, and about how far from the Hearth. The first of a kind gets the best place.
const TOWN = [['barracks', 6], ['library', 6], ['yard', 7], ['market', 7], ['house', 5], ['house', 6], ['foundry', 8], ['tower', 9], ['farm', 6], ['house', 8], ['farm', 7], ['depot', 9], ['tower', 10], ['house', 9], ['airfield', 10], ['tower', 10], ['house', 9]];
const GUARDS = { foot: 5, bow: 4, fast: 2, siege: 1, commander: 1 }, RAID = { foot: 5, bow: 3, fast: 2, siege: 1 };
const BETWEEN = 34 * TICK, FAR = 21;           // from one raid to the next, and how far off it begins
const LIGHT = .7;                              // raiders hit this much softer, so the town always stands

export function createScene(seed) {
    // Any age but the first: there is more to look at. The land and the hour change with every visit.
    const age = 1 + Math.floor(hash(seed, 1) * 4), side = 1 + Math.floor(hash(seed, 2) * 3), others = Math.max(2, side + 1);
    const state = newGame({ seed, land: LANDS[Math.floor(hash(seed, 3) * 3)], players: Array.from({ length: others }, (_, i) => ({ name: '', doctrine: i ? 'smiths' : 'masons', brain: 'normal' })) }), home = state.map.starts[0];
    for (const p of state.players) { p.age = age; p.res = { food: 9e4, wood: 9e4, metal: 9e4, insight: 9e4 }; refresh(state, p.i); }
    const mine = line => state.units.filter(u => u.p === 0 && u.line === line);
    const put = (type, away) => {
        if (BUILDINGS[type].age > age) return;
        const n = BUILDINGS[type].size, turn = hash(seed, state.next, 4) * 6.28;
        for (let far = away; far < away + 5; far++) for (let k = 0; k < 24; k++) {
            const a = turn + k * 2.4, x = Math.round(home.x + Math.sin(a) * far - n / 2), z = Math.round(home.z + Math.cos(a) * far - n / 2);
            // A lane is left round everything, so the town can be walked through.
            if (!canPlace(state, 0, type, x, z).ok || state.buildings.some(b => b.x < x + n + 1 && b.z < z + n + 1 && b.x + b.size + 1 > x && b.z + b.size + 1 > z)) continue;
            addBuilding(state, 0, type, x, z, 1); claim(state); look(state, 0);
            return;
        }
    };
    for (const [type, away] of TOWN) put(type, away);
    const muster = (p, line, x, z) => { if (!UNITS[line].names[age]) return null; const s = openNear(state, x, z) || home; return addUnit(state, p, line, s.x, s.z, hash(state.next, 5) * 6.28); };
    for (let k = mine('worker').length; k < 17; k++) muster(0, 'worker', home.x + Math.sin(k) * 4, home.z + Math.cos(k) * 4);
    for (const line in GUARDS) for (let k = 0; k < GUARDS[line]; k++) { const a = hash(state.next, 6) * 6.28; muster(0, line, home.x + Math.sin(a) * 9, home.z + Math.cos(a) * 9); }
    recount(state); claim(state); look(state, 0);
    // Everybody finds something to do: each farm and library is filled first, then the woods and the ore.
    const busy = () => {
        const idle = mine('worker').filter(u => !u.task);
        for (const b of state.buildings) if (b.p === 0 && b.hp < b.max * .8 && idle.length) command(state, 0, { do: 'use', ids: [idle.pop().id], id: b.id });
        for (const b of state.buildings) if (b.p === 0 && BUILDINGS[b.type].slots) for (let k = mine('worker').filter(u => u.task?.id === b.id).length; k < BUILDINGS[b.type].slots && idle.length; k++) command(state, 0, { do: 'use', ids: [idle.pop().id], id: b.id });
        for (const u of idle) { const kind = ['tree', 'ore', 'berry', 'tree'][u.id % 4], n = state.nodes.filter(o => o.kind === kind && hypot(o.x - home.x, o.z - home.z) < 20).sort((a, b) => hypot(a.x - u.x, a.z - u.z) - hypot(b.x - u.x, b.z - u.z))[0]; if (n) command(state, 0, { do: 'use', ids: [u.id], id: n.id }); }
    };
    busy();

    // Raiders come from wherever there is ground to walk on, out of the picture.
    let raids = 0;
    const raid = () => {
        const a = hash(seed, raids++, 8) * 6.28, ids = [];
        for (const line in RAID) for (let k = 0; k < RAID[line]; k++) { const u = muster(side, line, home.x + Math.sin(a + k * .05) * FAR, home.z + Math.cos(a + k * .05) * FAR); if (u) { u.hp *= LIGHT; ids.push(u.id); } }
        recount(state);
        command(state, side, { do: 'charge', ids, x: home.x + Math.sin(a) * 7, z: home.z + Math.cos(a) * 7 });
    };
    const direct = () => {
        const { t } = state;
        if (t % BETWEEN === 6 * TICK) raid();
        if (t % (3 * TICK)) return;
        busy();
        // Whoever fell on the walls is followed by another from the barracks.
        const hall = state.buildings.find(b => b.p === 0 && b.type === 'barracks');
        for (const line in GUARDS) if (hall && mine(line).length < GUARDS[line]) { muster(0, line, hall.x + 1.5, hall.z + 4); break; }
        recount(state);
    };
    // A few seconds go by unseen, so the first picture already has people on their way.
    for (let k = 0; k < 3 * TICK; k++) { step(state); direct(); }

    const frame = cam => {
        const narrow = cam.aspect < 1, right = narrow ? 0 : cam.dist * .17, down = narrow ? cam.dist * .15 : 0, s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
        cam.look(home.x - c * right + s * down, home.z + s * right + c * down, true);
    };
    return { state, direct, frame, home };
}
