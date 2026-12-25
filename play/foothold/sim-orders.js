// Orders: the only way anybody changes the game. Each one is checked, then done, or refused with a reason a player can read.
import { AGES, BUILDINGS, MAX_POP, RALLY, RES, RES_NAMES, SELL, SWAP, TECHS, TICK, UNITS, buildingName, unitName } from './data.js';
import { angle, clamp, dist, hypot } from './util.js';
import { ageReady, buildingStats, canHit, flies, isBuilding, isNode, isUnit, lacks, pay, priceOf, refund, steps, swapGain, trainTime, unitStats } from './sim-rules.js';
import { addBuilding, addUnit, around, body, find, live, midX, midZ, openNear, recount, refresh, regionOf, regions, seen, spotFor, sweep, tell, tileAt } from './sim-world.js';
import { beside, setAnim, spots } from './sim-move.js';
import { end } from './sim-fight.js';
import { begin, gatherTask, nextNode, nextPlace, slotsUsed } from './sim-work.js';
import { strike } from './sim-units.js';
import { fall } from './sim-end.js';

const QUEUE = 10;                              // things one building can have waiting
const LINE = 24;                               // orders one unit can have waiting
const FRONTIER = 6;                            // a new Hearth may stand this far outside your land
const POCKET = 12;                             // a building may close off this many empty tiles, but no more

const no = why => ({ ok: false, why });
const yes = more => ({ ok: true, ...more });

// ---- Placing buildings
export function canPlace(state, p, type, x, z) {
    const def = BUILDINGS[type], player = state.players[p], { size, owner, taken, map } = state;
    if (!def) return no('There is no such building.');
    if (player.age < def.age) return no(`Opens in the ${AGES[def.age].name}.`);
    if (def.unique && state.buildings.some(b => b.p === p && b.type === type)) return no('There can only be one.');
    x = Math.floor(x); z = Math.floor(z);
    const n = def.size;
    if (!Number.isFinite(x) || !Number.isFinite(z) || x < 1 || z < 1 || x + n > size - 1 || z + n > size - 1) return no('Too close to the edge of the world.');
    let low = Infinity, high = -Infinity, mine = true;
    for (let j = z; j < z + n; j++) for (let i = x; i < x + n; i++) {
        const c = j * size + i;
        if (!player.sight[c]) return no('You have not seen this place yet.');
        if (map.ground[c] === 4 || map.ground[c] === 5) return no('It can’t stand in water.');
        if (map.ground[c] === 6) return no('The ground is too steep here.');
        if (taken[c]) return no('Something is in the way.');
        if (owner[c] !== p) { mine = false; if (owner[c] >= 0) return no('This land belongs to someone else.'); }
    }
    for (let j = z; j <= z + n; j++) for (let i = x; i <= x + n; i++) { const h = map.height[j * (size + 1) + i]; low = Math.min(low, h); high = Math.max(high, h); }
    if (high - low > .1 + .24 * n) return no('The ground is too steep here.');
    if (!mine && !(type === 'hearth' && borderNear(state, p, x, z, n))) return no(type === 'hearth' ? 'Too far from your land.' : 'You can only build on your own land.');
    const { sight } = player;
    for (const u of state.units) if (u.p !== p && !flies(u) && u.x > x - .2 && u.z > z - .2 && u.x < x + n + .2 && u.z < z + n + .2 && sight[tileAt(state, u.x, u.z)] === 2) return no('Somebody is standing there.');
    if (!def.flat && closesOff(state, x, z, n)) return no('That would block the way.');
    return yes();
}
function borderNear(state, p, x, z, n) {
    const { size, owner } = state;
    for (let j = Math.max(0, z - FRONTIER); j < Math.min(size, z + n + FRONTIER); j++) for (let i = Math.max(0, x - FRONTIER); i < Math.min(size, x + n + FRONTIER); i++) if (owner[j * size + i] === p) return true;
    return false;
}
// Would a block here cut open ground in two? Walk once round it: if the open tiles beside it are all in one run, it can't.
function closesOff(state, x, z, n) {
    const { size } = state, { block } = live(state), ring = [];
    for (let i = x - 1; i < x + n; i++) ring.push([i, z - 1]);
    for (let j = z - 1; j < z + n; j++) ring.push([x + n, j]);
    for (let i = x + n; i > x - 1; i--) ring.push([i, z + n]);
    for (let j = z + n; j > z - 1; j--) ring.push([x - 1, j]);
    const open = ring.map(([i, j]) => i >= 0 && j >= 0 && i < size && j < size && !block[j * size + i]), runs = [];
    for (let k = 0; k < ring.length; k++) if (open[k] && !open[(k || ring.length) - 1]) runs.push(ring[k][1] * size + ring[k][0]);
    if (runs.length < 2) return false;
    const within = c => { const i = c % size, j = (c - i) / size; return i >= x && i < x + n && j >= z && j < z + n; };
    // Everything that can be walked to from one tile, stopping early once `most` tiles or all of `goals` are found.
    const spread = (from, most, goals) => {
        const got = new Set([from]);
        let left = goals ? goals.filter(g => g !== from).length : Infinity;
        for (const c of got) {
            if (got.size > most || !left) break;
            const i = c % size;
            for (const o of [i ? c - 1 : -1, i < size - 1 ? c + 1 : -1, c - size, c + size]) if (o >= 0 && o < size * size && !block[o] && !got.has(o) && !within(o)) { got.add(o); if (goals?.includes(o)) left--; }
        }
        return got;
    };
    const wide = [];
    for (const from of runs) {
        const got = spread(from, POCKET);
        if (got.size > POCKET) wide.push(from);
        else if (state.units.some(u => !flies(u) && (got.has(tileAt(state, u.x, u.z)) || within(tileAt(state, u.x, u.z))))) return true;       // it would shut somebody in
    }
    if (wide.length < 2) return false;
    const got = spread(wide[0], Infinity, wide);
    return !wide.every(c => got.has(c));
}

// ---- What a player may do now, for the command card and for the rival
const offer = (state, p, kind, id, more, refused = '') => {
    const cost = priceOf(state, p, kind, id), why = refused || lacks(state.players[p], cost);
    return { kind, id, cost, ok: !why, why, busy: false, ...more };
};
const roomFor = (player, line) => player.pop + player.coming + UNITS[line].pop > MAX_POP ? 'Your people are as many as they can be.' : player.pop + player.coming + UNITS[line].pop > player.cap ? 'No room. Build a House.' : '';
const underWay = (state, p, kind, id) => state.buildings.some(b => b.p === p && b.queue.some(q => q.kind === kind && (id === undefined || q.id === id)));
const noTrain = (state, p, b, line) => {
    const u = UNITS[line], player = state.players[p];
    if (!u || !BUILDINGS[b.type].trains?.includes(line)) return 'It can’t be trained here.';
    if (!u.names[player.age]) return `Opens in the ${AGES[u.names.findIndex(Boolean)].name}.`;
    if (u.unique && (state.units.some(v => v.p === p && v.line === line) || underWay(state, p, 'unit', line))) return `You already have a ${unitName(line, player.age)}.`;
    return b.queue.length >= QUEUE ? 'The queue is full.' : roomFor(player, line);
};
const noStudy = (state, p, b, id) => {
    const tech = TECHS[id], player = state.players[p];
    if (!tech || tech.at !== b.type) return 'It can’t be studied here.';
    if (player.techs[id]) return 'You know this already.';
    if (player.age < tech.age) return `Opens in the ${AGES[tech.age].name}.`;
    if (tech.needs && !player.techs[tech.needs]) return `Study ${TECHS[tech.needs].name} first.`;
    if (underWay(state, p, 'study', id)) return 'This is under way.';
    return b.queue.length >= QUEUE ? 'The queue is full.' : '';
};
const noAge = (state, p, b) => {
    const { ok, why } = ageReady(state, p);
    if (b.type !== 'hearth') return 'Only a Hearth can lead your people on.';
    return ok ? underWay(state, p, 'age') ? 'This is under way.' : b.queue.length >= QUEUE ? 'The queue is full.' : '' : why;
};
export function offers(state, p, b) {
    const player = state.players[p], out = [];
    if (!b || !isBuilding(b) || b.p !== p || b.done < 1 || !player.alive) return out;
    for (const line of BUILDINGS[b.type].trains || []) {
        const u = UNITS[line];
        out.push(offer(state, p, 'unit', line, { name: unitName(line, player.age) || u.names.find(Boolean), says: u.says, time: trainTime(player, line), pop: u.pop }, noTrain(state, p, b, line)));
    }
    for (const id in TECHS) {
        const tech = TECHS[id];
        if (tech.at !== b.type || player.techs[id] || tech.age > player.age + 1 || (tech.needs && !player.techs[tech.needs])) continue;
        out.push(offer(state, p, 'study', id, { name: tech.name, says: tech.says, time: tech.time, busy: underWay(state, p, 'study', id) }, noStudy(state, p, b, id)));
    }
    if (b.type === 'hearth' && player.age < AGES.length - 1) { const next = AGES[player.age + 1]; out.push(offer(state, p, 'age', player.age + 1, { name: next.name, says: next.line, time: next.time, busy: underWay(state, p, 'age') }, noAge(state, p, b))); }
    if (b.type === 'market') for (const give of RES) for (const get of RES) if (give !== get) {
        const gain = Math.floor(swapGain(player, get)), cost = { [give]: SWAP.give }, why = lacks(player, cost);
        out.push({ kind: 'swap', id: give + '-' + get, give, get, gain, name: `${RES_NAMES[give]} for ${RES_NAMES[get].toLowerCase()}`, says: `Give ${SWAP.give} ${RES_NAMES[give].toLowerCase()}, get ${gain} ${RES_NAMES[get].toLowerCase()}.`, cost, ok: !why, why, busy: false });
    }
    return out;
}
export const buildable = (state, p) => Object.keys(BUILDINGS).map(type => {
    const def = BUILDINGS[type], { age } = state.players[p], locked = age < def.age ? `Opens in the ${AGES[def.age].name}.` : def.unique && state.buildings.some(b => b.p === p && b.type === type) ? 'There can only be one.' : '';
    const { cost, ok, why } = offer(state, p, 'building', type, null, locked);
    return { type, name: buildingName(type, age), says: def.says, cost, ok, why, age: def.age, time: buildingStats(state, p, type).time };
});

// ---- Giving orders
const mineOf = (state, p, ids) => { const out = [], got = new Set(); for (const id of Array.isArray(ids) ? ids : []) { const u = find(state, id); if (u && isUnit(u) && u.p === p && !u.drive && !got.has(id)) { got.add(id); out.push(u); } } return out; };
// `more` puts it at the end of what they are doing already.
function give(state, u, task, more) {
    if (more && (u.task || u.queue.length)) { if (u.queue.length < LINE) u.queue.push(task); return; }
    u.queue = [];
    begin(state, u, task);
}
const march = state => state.marches = (state.marches + 1) % 1e9 || 1;
function send(state, units, kind, x, z, more, extra) {
    const id = units.length > 1 ? march(state) : 0, places = spots(state, units, x, z), near = units.length > 1 && spotFor(state, units.find(u => !flies(u)) || units[0], x, z);
    units.forEach((u, k) => { give(state, u, { kind, x: places[k].x, z: places[k].z, march: id, ...(near ? { gx: near.x, gz: near.z } : null), ...extra?.(k) }, more); u.job = null; });
    return yes({ n: units.length });
}
const spotOf = (state, cmd) => Number.isFinite(cmd.x) && Number.isFinite(cmd.z) ? { x: clamp(cmd.x, 0, state.size), z: clamp(cmd.z, 0, state.size) } : null;
const goTo = kind => (state, p, cmd) => {
    const units = mineOf(state, p, cmd.ids), at = spotOf(state, cmd);
    if (!units.length) return no('Nobody is selected.');
    if (!at) return no('That is not a place.');
    if (kind !== 'patrol') return send(state, units, kind, at.x, at.z, cmd.more);
    // A patrol comes back to where each one stands now, or will stand once the rest of its orders are done.
    const from = units.map(u => (cmd.more && (u.queue[u.queue.length - 1] || u.task)) || u), home = from[0];
    return send(state, units, kind, at.x, at.z, cmd.more, k => ({ bx: from[k].x ?? units[k].x, bz: from[k].z ?? units[k].z, hx: home.x ?? units[0].x, hz: home.z ?? units[0].z }));
};

function useNode(state, units, o, more) {
    if (o.kind === 'ruin') { for (const u of units) { const s = beside(state, live(state), u, o) || u; give(state, u, { kind: 'move', x: s.x, z: s.z, march: 0 }, more); } return yes({ n: units.length }); }
    const workers = units.filter(u => u.line === 'worker').sort((a, b) => dist(a, o) - dist(b, o));
    if (!workers.length) return no('Only workers can gather.');
    // A crowd sent to one tree spreads over the trees beside it.
    workers.forEach((u, k) => { const near = !more && k > 2 ? nextNode(state, u, [o.kind], o.x + .5, o.z + .5, 6) : null; give(state, u, gatherTask(state, near || o), more); });
    return yes({ n: workers.length });
}
function useOwn(state, units, b, more) {
    const def = BUILDINGS[b.type], workers = units.filter(u => u.line === 'worker');
    if (!workers.length) return no(b.done < 1 ? 'Only workers can build.' : 'Only workers can help there.');
    if (b.done < 1 || (b.hp < b.max && !(def.slots && b.hp > b.max * .95))) { b.short = 0; for (const u of workers) give(state, u, { kind: 'build', id: b.id }, more); return yes({ n: workers.length }); }
    if (def.slots) {
        let n = 0;
        for (const u of workers) {
            if (u.task?.kind === 'gather' && u.task.id === b.id && !more) { n++; continue; }
            const o = more || slotsUsed(state, b).size < def.slots ? b : nextPlace(state, u, b.type, midX(b), midZ(b));
            if (o) { give(state, u, { ...gatherTask(state, o), ...(more ? { slot: -1 } : null) }, more); n++; }
        }
        return n ? yes({ n }) : no(`There is no room left in this ${def.name}.`);
    }
    const loaded = workers.filter(u => u.carry?.n > 0 && def.takes?.includes(u.carry.res));
    if (!loaded.length) return no(def.takes ? 'They have nothing to drop.' : 'There is nothing to do there.');
    for (const u of loaded) give(state, u, { kind: 'drop', id: b.id }, more);
    return yes({ n: loaded.length });
}
function use(state, p, cmd) {
    const units = mineOf(state, p, cmd.ids), o = find(state, cmd.id);
    if (!units.length) return no('Nobody is selected.');
    if (!o || !seen(state, p, o)) return no('There is nothing there.');
    if (isNode(o)) return useNode(state, units, o, cmd.more);
    if (o.p === p) {
        if (isBuilding(o)) return useOwn(state, units, o, cmd.more);
        const others = units.filter(u => u !== o);
        for (const u of others) { give(state, u, { kind: 'follow', id: o.id }, cmd.more); u.job = null; }
        return others.length ? yes({ n: others.length }) : no('Nobody else is selected.');
    }
    if (!state.players[o.p].alive) return no('They are already beaten.');
    const able = units.filter(u => canHit(u.line, unitStats(state, p, u.line).range, o));
    for (const u of able) { give(state, u, { kind: 'attack', id: o.id, x: midX(o), z: midZ(o) }, cmd.more); u.job = null; }
    return able.length ? yes({ n: able.length }) : no('They can’t reach something in the air.');
}

function place(state, p, cmd) {
    const { type } = cmd, x = Math.floor(cmd.x), z = Math.floor(cmd.z), workers = mineOf(state, p, cmd.ids).filter(u => u.line === 'worker'), can = canPlace(state, p, type, x, z);
    if (!can.ok) return can;
    if (!workers.length) return no('Pick a worker to build it.');
    const player = state.players[p], cost = priceOf(state, p, 'building', type), short = lacks(player, cost);
    if (short) return no(short);
    pay(player, cost);
    const b = addBuilding(state, p, type, x, z);
    tell(state, 'placed', midX(b), midZ(b), { id: b.id, p, kind: type });
    for (const u of workers) give(state, u, { kind: 'build', id: b.id }, cmd.more);
    return yes({ id: b.id });
}

// ---- Orders to one building
const yard = (state, p, id) => { const b = find(state, id); return b && isBuilding(b) && b.p === p ? b : null; };
const ready = (state, p, id) => { const b = yard(state, p, id); return !b ? { why: 'That is not your building.' } : b.done < 1 ? { why: 'It isn’t finished yet.' } : { b }; };
const enqueue = (state, p, b, kind, id, seconds) => { const cost = priceOf(state, p, kind, id); pay(state.players[p], cost); b.queue.push({ kind, id, t: 0, need: steps(seconds), paid: cost }); };
function train(state, p, { id, line, n = 1 }) {
    const { b, why } = ready(state, p, id);
    if (!b) return no(why);
    const most = clamp(Math.floor(n) || 1, 1, QUEUE);
    let made = 0, stop = '';
    while (made < most) {
        stop = noTrain(state, p, b, line) || lacks(state.players[p], priceOf(state, p, 'unit', line));
        if (stop) break;
        enqueue(state, p, b, 'unit', line, trainTime(state.players[p], line));
        state.players[p].coming += UNITS[line].pop;
        made++;
    }
    return made ? yes({ n: made }) : no(stop);
}
function study(state, p, { id, tech }) {
    const { b, why } = ready(state, p, id), stop = b ? noStudy(state, p, b, tech) || lacks(state.players[p], priceOf(state, p, 'study', tech)) : why;
    if (stop) return no(stop);
    enqueue(state, p, b, 'study', tech, TECHS[tech].time);
    return yes();
}
function age(state, p, { id }) {
    const { b, why } = ready(state, p, id), stop = b ? noAge(state, p, b) || lacks(state.players[p], priceOf(state, p, 'age')) : why;
    if (stop) return no(stop);
    const next = state.players[p].age + 1;
    enqueue(state, p, b, 'age', next, AGES[next].time);
    return yes();
}
function cancel(state, p, { id, slot }) {
    const b = yard(state, p, id);
    if (!b) return no('That is not your building.');
    if (b.done < 1) return sell(state, p, { id });
    const q = b.queue[slot ?? b.queue.length - 1];
    if (!q) return no('There is nothing to cancel.');
    b.queue.splice(b.queue.indexOf(q), 1);
    refund(state.players[p], q.paid);
    recount(state);
    return yes();
}
function sell(state, p, { id }) {
    const b = yard(state, p, id), player = state.players[p];
    if (!b) return no('That is not your building.');
    if (b.type === 'hearth' && b.done >= 1 && state.buildings.filter(o => o.p === p && o.type === 'hearth' && o.done >= 1).length < 2) return no('This is your last Hearth.');
    // What hasn't been built yet comes back in full. A finished building gives back less if it is damaged.
    const share = b.done < 1 ? 1 - (1 - SELL) * b.done : SELL * b.hp / b.max;
    refund(player, priceOf(state, p, 'building', b.type), share);
    for (const q of b.queue) refund(player, q.paid);
    b.queue = [];
    end(state, b, 0, -1);
    sweep(state);
    return yes();
}
function rally(state, p, cmd) {
    const { b, why } = ready(state, p, cmd.id), at = spotOf(state, cmd);
    if (!b) return no(why);
    if (!BUILDINGS[b.type].trains) return no('Nobody is trained here.');
    if (!at) return no('That is not a place.');
    const o = cmd.target ? find(state, cmd.target) : null;
    if (o === b || state.taken[tileAt(state, at.x, at.z)] === b.id) { b.rally = null; return yes({ off: true }); }
    b.rally = o && seen(state, p, o) ? { x: midX(o), z: midZ(o), id: o.id } : { x: at.x, z: at.z, id: 0 };
    return yes();
}
function swap(state, p, { id, give: from, get: to }) {
    const { b, why } = ready(state, p, id), player = state.players[p];
    if (!b) return no(why);
    if (b.type !== 'market') return no('Only a Market can swap.');
    if (!RES.includes(from) || !RES.includes(to) || from === to) return no('Pick two different things to swap.');
    const short = lacks(player, { [from]: SWAP.give });
    if (short) return no(short);
    const got = Math.floor(swapGain(player, to));
    player.res[from] = Math.max(0, player.res[from] - SWAP.give); player.res[to] += got;
    player.swaps[to] = Math.min(SWAP.best - SWAP.worst, (player.swaps[to] || 0) + SWAP.step);
    return yes({ got });
}

// ---- Orders to one unit
function cheer(state, p, { id }) {
    const u = id ? find(state, id) : state.units.find(v => v.p === p && v.line === 'commander'), player = state.players[p], { t } = state;
    if (!u || !isUnit(u) || u.p !== p || u.line !== 'commander') return no('Only your commander can rally the troops.');
    if (player.rallyAt > t) return no(`Rally is ready again in ${Math.ceil((player.rallyAt - t) / TICK)} seconds.`);
    player.rallyAt = t + RALLY.wait * TICK;
    let n = 0;
    for (const v of state.units) if (v.p === p && v.line !== 'worker' && dist(u, v) <= RALLY.reach) { v.rally = t + RALLY.lasts * TICK; n++; }
    tell(state, 'rally', u.x, u.z, { p, id: u.id });
    return yes({ n });
}
const own = (state, p, id) => { const u = find(state, id); return u && isUnit(u) && u.p === p ? u : null; };
function release(state, u) { u.drive = false; u.want = null; u.target = 0; u.post = null; if (u.anim !== 'idle') setAnim(state, u, 'idle'); }
function drive(state, p, { id, on }) {
    const u = own(state, p, id);
    if (!u) return no('That is not one of yours.');
    if (!on) { if (u.drive) release(state, u); return yes(); }
    for (const v of state.units) if (v !== u && v.p === p && v.drive) release(state, v);
    if (u.drive) return yes();
    u.task = null; u.queue = []; u.goal = null; u.target = 0; u.job = null;
    u.drive = true; u.want = { dx: 0, dz: 0, face: u.face, hit: null };
    return yes();
}
function steer(state, p, { id, dx, dz, face }) {
    const u = own(state, p, id);
    if (!u?.drive) return no('Nobody is under your control.');
    const far = hypot(dx, dz), most = far > 1 ? 1 / far : 1;
    if (Number.isFinite(far)) { u.want.dx = dx * most + 0; u.want.dz = dz * most + 0; }
    if (Number.isFinite(face)) u.want.face = Math.atan2(Math.sin(face), Math.cos(face));
    return yes();
}
function hit(state, p, { id, target, x, z }) {
    const u = own(state, p, id);
    if (!u?.drive) return no('Nobody is under your control.');
    const o = target ? find(state, target) : null, far = unitStats(state, p, u.line).range + 1;
    if (o && isNode(o) && u.line === 'worker' && u.carry?.n >= unitStats(state, p, 'worker').carry - .01) return no('Your hands are full. Take it to a Depot.');
    strike(state, u, o ? o.id : 0, Number.isFinite(x) ? clamp(x, 0, state.size) : u.x + Math.sin(u.face) * far, Number.isFinite(z) ? clamp(z, 0, state.size) : u.z + Math.cos(u.face) * far);
    return yes();
}

const each = act => (state, p, cmd) => { const units = mineOf(state, p, cmd.ids); if (!units.length) return no('Nobody is selected.'); for (const u of units) act(state, u, cmd); return yes({ n: units.length }); };
const stop = each((state, u) => { u.task = null; u.queue = []; u.goal = null; u.target = 0; u.post = null; u.job = null; if (u.anim !== 'attack') setAnim(state, u, 'idle'); });
const stance = each((state, u, cmd) => { u.stance = cmd.stance === 'hold' ? 'hold' : 'free'; });
const quit = (state, p) => { fall(state, p, 'quit'); return yes(); };

const DO = { move: goTo('move'), charge: goTo('charge'), patrol: goTo('patrol'), use, stop, stance, place, train, study, age, cancel, rally, sell, swap, cheer, drive, steer, strike: hit, quit };
export function command(state, p, cmd) {
    const player = state.players[p], act = cmd && Object.hasOwn(DO, cmd.do) ? DO[cmd.do] : null;
    if (!player || !act) return no('That can’t be done.');
    if (state.over) return no('The war is over.');
    if (!player.alive) return no('Your people have fallen.');
    return act(state, p, cmd);
}

// ---- What buildings do with their queues
export function work(state, L, b) {
    const q = b.queue[0], player = state.players[b.p];
    if (!q || b.done < 1) return;
    if (q.t < q.need) q.t = Math.min(q.need, q.t + 1);
    if (q.t < q.need) return;
    if (q.kind === 'unit') {
        // Ready, but there may be nowhere to live: wait at the door.
        if (player.pop + UNITS[q.id].pop > Math.min(MAX_POP, player.cap)) return;
        b.queue.shift();
        emerge(state, L, b, q.id);
        recount(state);
        return;
    }
    b.queue.shift();
    if (q.kind === 'study') { player.techs[q.id] = true; tell(state, 'studied', midX(b), midZ(b), { p: b.p, tech: q.id }); }
    else { player.age = Math.min(AGES.length - 1, player.age + 1); tell(state, 'aged', midX(b), midZ(b), { p: b.p, age: player.age }); }
    refresh(state, b.p);
}
const crowdAt = [];
// A new unit steps out on the side it is wanted, and goes to the rally point.
function emerge(state, L, b, line) {
    const x = midX(b), z = midZ(b), to = b.rally || { x, z: z + b.size }, air = UNITS[line].fly, r = b.size / 2 + .35, map = regions(state, L);
    let spot = null, least = Infinity;
    if (air) spot = { x, z };
    else for (let j = b.z - 1; j <= b.z + b.size; j++) for (let i = b.x - 1; i <= b.x + b.size; i++) {
        if (i < 0 || j < 0 || i >= state.size || j >= state.size || (i >= b.x && i < b.x + b.size && j >= b.z && j < b.z + b.size) || !map[j * state.size + i]) continue;
        const sx = clamp(i + .5, x - r, x + r), sz = clamp(j + .5, z - r, z + r), d = hypot(sx - to.x, sz - to.z) + around(state, L, sx, sz, .5, crowdAt).length * 1.5 + (small(state, map, map[j * state.size + i]) ? 50 : 0);
        if (d < least) { least = d; spot = { x: sx, z: sz }; }
    }
    spot ||= openNear(state, x, z) || { x, z };
    const u = addUnit(state, b.p, line, spot.x, spot.z, angle(spot.x - x || 0, spot.z - z || 1));
    state.players[b.p].stats.trained++;
    tell(state, 'trained', u.x, u.z, { id: u.id, p: b.p, line });
    if (b.rally) heed(state, L, u, b.rally);
}
// Is this part of the ground only a pocket between buildings?
const small = (state, map, part) => { let n = 0; for (let c = 0; c < map.length; c++) if (map[c] === part && ++n > 60) return false; return true; };
function heed(state, L, u, to) {
    const o = to.id ? L.byId.get(to.id) : null, worker = u.line === 'worker';
    if (worker && o && isNode(o) && o.kind !== 'ruin') return begin(state, u, gatherTask(state, nextNode(state, u, [o.kind], o.x + .5, o.z + .5, 8) || o));
    if (o && isBuilding(o) && o.p === u.p && worker && useOwn(state, [u], o, false).ok) return;
    if (o && isUnit(o) && o.p === u.p && seen(state, u.p, o)) return begin(state, u, { kind: 'follow', id: o.id });
    // Not onto somebody who got there first.
    const home = flies(u) ? 0 : regionOf(state, u), map = regions(state, L), wide = body(u);
    const free = (x, z) => (!home || map[tileAt(state, x, z)] === home) && state.units.every(v => { if (v === u || flies(v) !== flies(u)) return true; const at = v.task?.kind === 'move' ? v.task : v; return hypot(at.x - x, at.z - z) > body(v) + wide; });
    let s = { x: clamp(to.x, .5, state.size - .5), z: clamp(to.z, .5, state.size - .5) };
    if (home) s = openNear(state, s.x, s.z, home) || s;
    for (let ring = 0; ring < 14; ring++) for (let k = 0; k < Math.max(1, ring * 6); k++) {
        const a = k / Math.max(1, ring * 6) * 6.2832, x = clamp(s.x + Math.sin(a) * ring * .75, .5, state.size - .5), z = clamp(s.z + Math.cos(a) * ring * .75, .5, state.size - .5);
        if (free(x, z)) return begin(state, u, { kind: 'move', x, z, march: 0 });
    }
    begin(state, u, { kind: 'move', x: s.x, z: s.z, march: 0 });
}
