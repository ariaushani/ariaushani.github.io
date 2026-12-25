// Strengths and prices: what data.js says, once a player's studies, people and age are counted in. Only reads the game.
import { AGES, AGE_NEEDS, BONUS, BUILDINGS, BUILDING_AGE_HP, CARRY, DIFFICULTY, DOCTRINES, GATHER, HITS_AIR, RES, RES_NAMES, SWAP, TECHS, TICK, UNITS, at } from './data.js';
import { clamp } from './util.js';

export const isUnit = o => o.max !== undefined && o.line !== undefined;
export const isBuilding = o => o.type !== undefined;
export const isNode = o => o.left !== undefined;
export const steps = seconds => Math.max(1, Math.round(seconds * TICK));

// Working these out takes a while and they rarely change, so they are kept until a study, an age or a new game says otherwise.
const memos = new WeakMap();
const memo = player => { let m = memos.get(player); if (!m) memos.set(player, m = { times: new Map(), units: {}, buildings: {} }); return m; };
export const forget = player => memos.delete(player);

// How far a player's studies and people multiply one number, such as 'hit.bow'.
export function times(player, key) {
    const m = memo(player).times;
    let v = m.get(key);
    if (v === undefined) {
        v = DOCTRINES[player.doctrine]?.does[key] ?? 1;
        for (const id in player.techs) v *= TECHS[id]?.does[key] ?? 1;
        m.set(key, v);
    }
    return v;
}

export function unitStats(state, p, line) {
    const player = state.players[p], kept = memo(player).units, u = UNITS[line], a = player.age;
    return kept[line] ??= Object.freeze({
        hp: Math.round(at(u.hp, a) * times(player, 'hp.' + line)), hit: at(u.hit, a) * times(player, 'hit.' + line), armor: at(u.armor, a),
        range: at(u.range, a) * times(player, 'range.' + line), cool: at(u.cool, a), speed: at(u.speed, a) * times(player, 'speed.' + line),
        sight: u.sight * times(player, 'sight'), carry: line === 'worker' ? Math.round(CARRY * times(player, 'carry')) : 0, splash: u.splash ? at(u.splash, a) : 0
    });
}

export function buildingStats(state, p, type) {
    const player = state.players[p], kept = memo(player).buildings, b = BUILDINGS[type], a = player.age;
    return kept[type] ??= Object.freeze({
        hp: Math.round(b.hp * (1 + BUILDING_AGE_HP * a) * times(player, 'hp.building')), armor: b.armor, hit: at(b.hit ?? 0, a) * times(player, 'hit.' + type), range: at(b.range ?? 0, a),
        cool: at(b.cool ?? 1, a), sight: b.sight * times(player, 'sight'), land: b.land, pop: b.pop || 0, slots: b.slots || 0, time: b.time / times(player, 'build')
    });
}

// Would anybody of player `a` fight, shoot at or knock down what belongs to `b`? The one place that says who is against whom.
export const hostile = (state, a, b) => b >= 0 && b !== a;

// Food, wood, metal or insight a second for one worker. `kind` is a thing in GATHER.
export function gatherRate(player, kind) {
    const g = GATHER[kind];
    return g.rate * times(player, 'gather.' + g.res) * (player.brain ? DIFFICULTY[player.brain].gather : 1);
}
export const trainTime = (player, line) => UNITS[line].time / (times(player, 'train') * times(player, 'trains.' + line));

export function priceOf(state, p, kind, id) {
    const player = state.players[p], a = player.age;
    if (kind === 'unit') return at(UNITS[id].cost, a) || {};
    if (kind === 'building') return BUILDINGS[id].cost;
    const cost = kind === 'age' ? AGES[a + 1]?.cost || {} : TECHS[id].cost, less = times(player, 'cost.study');
    return Object.fromEntries(Object.entries(cost).map(([res, n]) => [res, Math.round(n * less)]));
}
// How much of one thing is missing for a price.
export const shortOf = (player, price, res) => Math.max(0, Math.ceil((price[res] || 0) - player.res[res] - 1e-6));
// The first thing that is missing, in words, or nothing if the price can be paid.
export function lacks(player, price) {
    for (const res of RES) {
        const n = shortOf(player, price, res);
        if (n) return `You need ${n} more ${RES_NAMES[res].toLowerCase()}.`;
    }
    return '';
}
export const pay = (player, price) => { for (const res in price) player.res[res] = Math.max(0, player.res[res] - price[res]); };
export const refund = (player, price, share = 1) => { for (const res in price) player.res[res] += price[res] * share; };

export const swapGain = (player, get) => clamp(SWAP.best - (player.swaps[get] || 0), SWAP.worst, SWAP.best);

// Moving on needs a few kinds of building that the present age opened. An age that opens fewer than that asks for what it has.
const opened = AGES.map((_, age) => Object.keys(BUILDINGS).filter(type => BUILDINGS[type].age === age && type !== 'hearth' && type !== 'house'));
export function ageReady(state, p) {
    const player = state.players[p], kinds = opened[player.age], need = Math.min(AGE_NEEDS, kinds.length);
    if (player.age >= AGES.length - 1) return { ok: false, why: 'This is the last age.', have: 0, need: 0 };
    const have = kinds.filter(type => state.buildings.some(b => b.p === p && b.type === type && b.done >= 1)).length, ok = have >= need;
    const names = kinds.map(type => BUILDINGS[type].name);
    return { ok, why: ok ? '' : names.length > 1 ? `Build ${need - have > 1 ? 'two' : have ? 'one more' : 'one'} of these first: ${names.join(', ')}.` : `Build ${/^[aeiou]/i.test(names[0]) ? 'an' : 'a'} ${names[0]} first.`, have: Math.min(have, need), need };
}

// How much harder one kind of fighter hits another. `line` is a unit line, 'tower' or 'hearth'.
const classOf = line => UNITS[line]?.class ?? line;
export const bonus = (line, foe) => BONUS[classOf(line)]?.[isBuilding(foe) ? 'building' : classOf(foe.line)] ?? 1;
export const flies = o => o.line !== undefined && UNITS[o.line].fly !== undefined;
export const canHit = (line, range, foe) => !flies(foe) || (HITS_AIR.includes(line) && range > 0);
// A hit always does at least 1.
export const damage = (line, hit, armor, foe) => Math.max(1, hit * bonus(line, foe) - armor);
