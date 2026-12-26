// Cities changing hands, revolts, countries falling and coming back, and how a game ends.
import { CITY, FALLEN, MOOD, RES, TICK, TRUCE, UNITS, VICTORY, WEARY } from './data.js';
import { drives, stats } from './sim-rules.js';
import { addUnit, buildingsOf, changed, citiesOf, friends, hostile, landlords, live, report, relate, tell, unitsNear, unitsOf } from './sim-world.js';
import { The, forgetPacts, the } from './sim-pacts.js';
import { kill, loseSilo } from './sim-fight.js';
import { homeless } from './sim-air.js';
import { worthOf } from './sim-money.js';

const { min, max } = Math, near = [], EVERY = 5;
const nameOf = (state, c) => live(state).world.cities[c.i].name;

// Each city looks round a few times a day: who stands in it, and who means to take it.
export function siege(state) {
    for (let i = state.t % EVERY; i < state.cities.length; i += EVERY) {
        const c = state.cities[i]; let own = 0, defended = false, takes = 0, most = 0, by = -1;
        for (const u of unitsNear(state, c, CITY.ring, near)) {
            if (!drives(u) || u.afloat || u.boards) continue;
            if (u.p === c.owner) { own++; defended = true; } else if (hostile(state, u.p, c.owner)) { const v = stats(state, u.p, u.line).takes * (.4 + .6 * u.hp / u.max); takes += v; if (v > most || u.p === c.by && v >= most) { most = v; by = u.p; } } else if (friends(state, u.p, c.owner)) defended = true;
        }
        c.guard = own;
        if (by < 0) { c.by = -1; if (c.hp < CITY.hold) c.hp = min(CITY.hold, c.hp + CITY.heal * EVERY / TICK); continue; }
        if (c.by < 0) tell(state, 'taking', c, { city: c.i, p: c.owner, by }); c.by = by; c.hurtAt = state.t; if (defended) continue;
        c.hp -= CITY.take * takes * EVERY / TICK; if (c.hp <= 0) passCity(state, c, by, true);
    }
}

// A city, its buildings and its deposits go to somebody else: by force, by a treaty, or by its own will.
export function passCity(state, c, to, force) {
    const from = c.owner, L = live(state), old = state.nations[from], fresh = state.nations[to]; if (from === to) return;
    const mine = buildingsOf(state, from).filter(b => b.city === c.i), last = force && c.i === L.world.nations[from].capital;
    // Part of the treasury falls with the capital.
    if (last) for (const r of RES) if (r !== 'people') { const n = old.stock[r] * CITY.share; old.stock[r] -= n; fresh.stock[r] += n; }
    c.owner = to; c.since = state.t; c.by = -1; c.riot = 0; c.guard = 0; c.hp = force ? CITY.hold * .45 : CITY.hold; c.calm = to === c.first ? max(c.calm, 55) : force ? min(c.calm, 30) : min(c.calm, 45);
    for (const b of mine) {
        if (b.type === 'silo' && b.done >= 1) { b.p = to; loseSilo(state, from); }
        b.p = to; b.queue = []; b.rally = null; b.target = 0; b.off = false; if (force) { b.hp = max(1, b.hp * .55); b.hurtAt = state.t; } if (b.type === 'airbase') homeless(state, b, from);
    }
    landlords(state); changed(state); if (force) { old.weary = min(100, old.weary + WEARY.city); old.citiesLost++; fresh.citiesTaken++; }
    tell(state, 'taken', c, { city: c.i, from, to, p: from, by: to, force }); if (force) report(state, `${The(state, to)} has taken ${nameOf(state, c)} from ${the(state, from)}.`, { kind: 'taken', nations: [to, from], place: c });
    decide(state, from, to);
}

// Has this country lost too much to go on?
function decide(state, p, by) {
    const n = state.nations[p], L = live(state), home = L.world.nations[p]; if (!n.alive) return; const left = citiesOf(state, p);
    if (left.length && (state.cities[home.capital].owner === p || left.length > (1 - FALLEN) * home.cities.length + 1e-9)) return;
    // Whoever holds its capital gets the rest; if nobody at war with it does, what is left lives on in peace.
    const holder = state.cities[home.capital].owner, heir = holder !== p && hostile(state, holder, p) ? holder : hostile(state, by, p) ? by : -1;
    if (left.length && heir < 0) { if (!n.rump) { n.rump = state.t; for (const q of [...L.foes[p]]) { state.pacts[p < q ? `${p}-${q}` : `${q}-${p}`] = { truce: state.t + TRUCE * TICK }; tell(state, 'peace', left[0], { a: p, b: q, p }); } relate(state); } return; }
    fall(state, p, heir >= 0 ? heir : by);
}
export function fall(state, p, heir) {
    const n = state.nations[p]; if (!n.alive) return; n.alive = false; n.fell = state.t; n.queue = null; n.study = null;
    const c0 = state.cities[live(state).world.nations[p].capital]; tell(state, 'fell', c0, { p, to: heir }); report(state, `${The(state, p)} has fallen.`, { kind: 'fell', nations: heir >= 0 ? [p, heir] : [p], place: c0 });
    for (const u of [...unitsOf(state, p)]) kill(state, u, 0, -1, 'fell');
    for (const c of [...citiesOf(state, p)]) if (heir >= 0) { passCity(state, c, heir, false); c.calm = min(c.calm, 35); }
    for (const b of [...buildingsOf(state, p)]) { if (heir >= 0) b.p = heir; else kill(state, b, 0, -1, 'fell'); }
    n.trade = {}; for (const k in n.missiles) n.missiles[k] = 0; forgetPacts(state, p); landlords(state); changed(state);
    if (!n.brain && !state.over) finish(state, heir, `${The(state, p)} has fallen. The war is over for you.`, false);
}

// People who have had enough. A city held by strangers goes back to its own country, which rises again if it had fallen; at home everything stops for a month.
export function revolt(state, c) {
    if (c.owner === c.first || c.guard >= 3) { c.riot = MOOD.days; tell(state, 'revolt', c, { city: c.i, p: c.owner, to: -1 }); report(state, `Riots in ${nameOf(state, c)} have brought the city to a halt.`, { kind: 'revolt', nations: [c.owner], place: c }); return; }
    const was = c.owner, n = state.nations[c.first]; tell(state, 'revolt', c, { city: c.i, p: was, to: c.first });
    if (!n.alive) {
        if (!n.brain) n.brain = 'minor'; n.alive = true; n.fell = 0; n.rump = 0; n.weary = 0; n.short = {}; for (const r of RES) n.stock[r] = 6; relate(state);
        report(state, `${nameOf(state, c)} has risen, and ${the(state, c.first)} is a country again.`, { kind: 'revolt', nations: [c.first, was], place: c }); state.pacts[was < c.first ? `${was}-${c.first}` : `${c.first}-${was}`] = { war: state.t, by: c.first }; relate(state); tell(state, 'war', c, { a: c.first, b: was, p: c.first, by: c.first, quiet: true });
    } else report(state, `${nameOf(state, c)} has thrown out its occupiers and rejoined ${the(state, c.first)}.`, { kind: 'revolt', nations: [c.first, was], place: c });
    passCity(state, c, c.first, false); c.calm = 60; for (let k = 0; k < 2; k++) addUnit(state, c.first, 'infantry', c);
}

// ---- The end
export function shares(state, p) {
    const all = state.cities.length; let alone = 0, together = 0; for (const c of state.cities) { if (c.owner === p) alone++; else if (friends(state, c.owner, p)) together++; } return { alone: alone / all, together: (alone + together) / all };
}
function finish(state, winner, why, won) { state.over = { winner, why, won, t: state.t }; tell(state, 'over', null, { winner, why, won }); }
export function judge(state) {
    if (state.over) return; const alive = state.nations.filter(n => n.alive), all = state.cities.length, me = state.me;
    const owns = new Array(state.nations.length).fill(0); for (const c of state.cities) owns[c.owner]++;
    for (const n of alive) {
        const s = owns[n.i] / all; if (s < .04) continue;
        if (s >= VICTORY.alone) return finish(state, n.i, `${The(state, n.i)} holds ${Math.round(s * 100)}% of the world’s cities.`, n.i === me);
        // An alliance wins together, but only one whose leading country has fought for its place.
        let t = s; for (const q of live(state).allies[n.i]) t += owns[q] / all; const grown = owns[n.i] > live(state).world.nations[n.i].cities.length;
        if (t >= VICTORY.together && grown) return finish(state, n.i, `${The(state, n.i)} and its allies hold ${Math.round(t * 100)}% of the world’s cities.`, n.i === me || friends(state, n.i, me));
    }
    if (alive.length === 1) finish(state, alive[0].i, `${The(state, alive[0].i)} is the last country standing.`, alive[0].i === me);
}
export const mightOf = (state, p) => { let s = 0; for (const u of unitsOf(state, p)) s += (UNITS[u.line].cost.money + (UNITS[u.line].cost.steel || 0) * .04 + (UNITS[u.line].cost.chips || 0) * .15) * (.3 + .7 * u.hp / u.max) * (1 + u.rank * .1); const m = state.nations[p].missiles; return s + m.cruise * .3 + m.ballistic * .8 + m.nuke * 5; };
export const scoreOf = (state, p) => { const n = state.nations[p]; return n.alive ? Math.round(worthOf(state, p) * 1000 + mightOf(state, p) * 12 + citiesOf(state, p).length * 15 + Object.keys(n.techs).length * 20) : 0; };
export function chronicle(state) {
    for (const n of state.nations) { if (!n.alive || n.brain === 'minor' && state.t % (120 * TICK)) continue; n.score = scoreOf(state, n.i); const line = { t: state.t, score: n.score, economy: Math.round(n.worth * 1000) / 1000, forces: Math.round(mightOf(state, n.i) * 10) / 10, cities: citiesOf(state, n.i).length }; n.history.push(line); if (n.history.length > (n.brain === 'minor' ? 40 : 200)) n.history = n.history.filter((_, i) => i % 2 === 0); }
}
// The world ranking.
export function standing(state) {
    const all = state.cities.length; return state.nations.filter(n => n.alive).map(n => ({ i: n.i, score: scoreOf(state, n.i), cities: citiesOf(state, n.i).length, share: citiesOf(state, n.i).length / all, forces: Math.round(mightOf(state, n.i) * 10) / 10, economy: Math.round(n.worth * 1000) / 1000 })).sort((a, b) => b.score - a.score || a.i - b.i);
}
