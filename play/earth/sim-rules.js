// Strengths and prices: what data.js says, once a country's research and rank are counted in. Only reads the game.
import { BUILDINGS, GOODS, LEVELS, MISSILES, RANK_GAIN, RES, TECHS, TICK, UNITS } from './data.js';

// Working these out takes a while and they rarely change, so they are kept until a study is done.
const memos = new WeakMap();
let last = null, kept = null;                 // whoever asks usually asks again
const memo = nation => { if (nation === last) return kept; let m = memos.get(nation); if (!m) memos.set(nation, m = { times: {}, stats: {} }); last = nation; return kept = m; };
export const forget = nation => { memos.delete(nation); last = null; };

// How far a country's research multiplies one number, such as 'made' or 'hit.land'.
export function times(nation, key) {
    const m = memo(nation).times; let v = m[key];
    if (v === undefined) { v = 1; for (const id in nation.techs) v *= TECHS[id]?.gives?.[key] ?? 1; m[key] = v; }
    return v;
}
const scaled = (hit, by) => Object.fromEntries(Object.entries(hit).map(([k, v]) => [k, v * by]));

// The numbers of one kind of force, building or missile for one country, in the units of data.js. `step` is tiles a step.
export function stats(state, p, what) {
    const nation = state.nations[p], known = memo(nation).stats; let s = known[what];
    if (s) return s;
    const u = UNITS[what], b = BUILDINGS[what], sight = times(nation, 'sight'), stops = times(nation, 'stops');
    if (u) s = { ...u, hp: Math.round(u.hp * times(nation, 'hp.' + u.class)), hit: scaled(u.hit, times(nation, 'hit.' + u.kind)), step: u.speed / TICK, sight: u.sight * sight, stops: (u.stops || 0) * stops, splash: u.splash || 0, least: u.least || 0, takes: u.takes || 0 };
    else if (b) s = { ...b, sight: (b.sight || 2) * sight, stops: (b.stops || 0) * stops, makes: b.makes ? scaled(b.makes, times(nation, b.group === 'industry' ? 'made' : what === 'farm' ? 'food' : 'raw')) : null };
    else if (MISSILES[what]) s = { ...MISSILES[what], step: MISSILES[what].speed / TICK };
    else return null;
    return known[what] = Object.freeze(s);
}
export const isUnit = o => o.line !== undefined && o.max !== undefined, isBuilding = o => o.type !== undefined;
export const flies = u => UNITS[u.line].kind === 'air', sails = u => UNITS[u.line].kind === 'sea', drives = u => UNITS[u.line].kind === 'land';
export const rankUp = u => 1 + u.rank * RANK_GAIN;
// How quickly computers build and train at this level of play; people always work at 1.
export const pace = (state, p) => state.nations[p].brain ? LEVELS[state.level]?.pace ?? 1 : 1;

// ---- Prices
export const costOf = (kind, id) => ({ unit: UNITS, building: BUILDINGS, missile: MISSILES, tech: TECHS })[kind][id].cost || {};
const amount = n => n >= 10 ? String(Math.ceil(n)) : String(Math.ceil(n * 10 - 1e-6) / 10);
// The first thing that is missing for a price, in words, or '' if it can be paid.
export function lacks(nation, cost) {
    for (const res of RES) {
        const n = (cost[res] || 0) - nation.stock[res]; if (n <= 1e-6) continue;
        if (res === 'money') return `You need ${n < 1 ? Math.max(10, Math.ceil(n * 100) * 10) + ' million' : amount(n) + ' billion'} dollars more.`;
        return res === 'people' ? `You need ${amount(n)} thousand more recruits.` : `You need ${amount(n)} more ${GOODS[res].name.toLowerCase()}.`;
    }
    return '';
}
export const pay = (nation, cost) => { for (const res in cost) nation.stock[res] = Math.max(0, nation.stock[res] - cost[res]); };
export const refund = (nation, cost, share = 1) => { for (const res in cost) nation.stock[res] += cost[res] * share; };
// What is closed until something is studied, in words, or ''.
export const closed = (nation, def) => def.needs && !nation.techs[def.needs] ? `Study ${TECHS[def.needs].name.toLowerCase()} first.` : '';
