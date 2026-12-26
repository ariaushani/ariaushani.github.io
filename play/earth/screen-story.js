// Turns what happened in a step into a line for the player: { text, place, kind: 'bad' | 'good' | 'info', from: nation, go } or null when it is not worth a word.
import { BUILDINGS, MISSILES, PACTS, TECHS, UNITS } from './data.js';
import { goods, lower } from './dom.js';
import { the as theOf, The as TheOf } from './sim.js';

const PLANTS = ['base', 'works', 'airbase', 'port', 'silo', 'lab', 'refinery', 'steelworks', 'fab', 'nuclear', 'coalplant', 'gasplant'];
const QUIET = 80;                              // steps in which the same thing near the same city is said only once
const the = (g, i) => theOf(g.state, i), The = (g, i) => TheOf(g.state, i);
const near = (g, e) => { let best = null, d = 1e9; for (const c of g.world.cities) { const x = (c.x - e.x) ** 2 + (c.y - e.y) ** 2 + (c.z - e.z) ** 2; if (x < d) { d = x; best = c; } } return best; };
const said = new WeakMap();
const once = (g, key) => { let m = said.get(g.state); if (!m) said.set(g.state, m = {}); if (m[key] > g.state.t - QUIET) return false; m[key] = g.state.t; return true; };

export function story(g, e) {
    const me = g.me, mine = e.p === me, place = e.x === undefined ? null : [e.x, e.y, e.z], city = e.city !== undefined && e.city >= 0 && typeof e.city === 'number' ? g.city(e.city) : null, line = (text, kind = 'info', more = null) => ({ text, kind, place, ...more });
    switch (e.kind) {
    case 'hurt': { if (!mine || !(e.by >= 0) || !place) return null; const c = near(g, e); if (!once(g, `hurt${c.i}`)) return null; const o = g.state.units.find(u => u.id === e.id) || g.state.buildings.find(b => b.id === e.id); return line(`Your ${o?.type ? lower(BUILDINGS[o.type].name) : 'forces'} near ${c.name} ${o?.type ? 'is' : 'are'} under fire`, 'bad'); }
    case 'die': {
        if (e.why === 'sold') return null;
        if (mine) { const name = e.line ? UNITS[e.line].name : BUILDINGS[e.type]?.name; return name && line(e.why === 'fuel' ? `Your ${lower(name)} ran out of fuel` : e.line ? `You have lost a ${lower(name)}` : `Your ${lower(name)} is destroyed`, 'bad'); }
        return e.by === me && e.type && once(g, `razed${e.type}`) ? line(`You destroyed a ${lower(BUILDINGS[e.type].name)}`, 'good') : null; }
    case 'done': case 'built': return mine && PLANTS.includes(e.type) ? line(`${BUILDINGS[e.type].name} finished`, 'good') : null;
    case 'trained': return mine && once(g, `trained${e.line || e.missile}`) ? line(`${UNITS[e.line]?.name || MISSILES[e.missile || e.line]?.name || 'New force'} ready`, 'good', { go: e.id ? () => { g.act.select([e.id], false); g.look(place, 30); } : null }) : null;
    case 'taking': return !city ? null : mine && once(g, `taking${e.city}`) ? line(`${The(g, e.by)} is taking ${city.name}`, 'bad') : e.by === me && once(g, `my${e.city}`) ? line(`Your forces are in ${city.name}`) : null;
    case 'taken': { if (!city) return null; const to = e.to ?? e.by, from = e.from ?? e.p; return to === me ? line(`${city.name} is yours`, 'good') : from === me ? line(`${The(g, to)} has taken ${city.name}`, 'bad') : null; }
    case 'war': return e.quiet && e.a !== me && e.b !== me ? null : e.b === me ? line(`${The(g, e.a)} has declared war on you`, 'bad', { from: e.a, go: () => g.talk(e.a) }) : e.a === me && !e.quiet ? line(`You are at war with ${the(g, e.b)}`, 'bad', { from: e.b }) : null;
    case 'peace': return e.a === me || e.b === me ? line(`Peace with ${the(g, e.a === me ? e.b : e.a)}`, 'good', { from: e.a === me ? e.b : e.a }) : null;
    case 'pact': { if (e.a !== me && e.b !== me) return null; const o = e.a === me ? e.b : e.a; return line(`${PACTS[e.pact]?.name || 'Agreement'} with ${the(g, o)}`, 'good', { from: o, go: () => g.talk(o) }); }
    case 'ended': case 'broke': { if (e.b !== me) return null; return line(`${The(g, e.a)} ${e.kind === 'broke' ? 'has broken' : 'has ended'} your ${lower(PACTS[e.pact]?.name || 'agreement')}`, 'bad', { from: e.a, go: () => g.talk(e.a) }); }
    case 'launch': { if (e.line !== 'nuke' && e.how !== 'nuke' || mine) return null; return line(`${The(g, e.p)} has launched a nuclear missile`, 'bad', { place: e.tx === undefined ? place : [e.tx, e.ty, e.tz] }); }
    case 'stopped': return mine && once(g, 'stopped') ? line(`Your air defence stopped a ${lower(MISSILES[e.line]?.name || 'missile')}`, 'good') : null;
    case 'nuke': return line(`A nuclear weapon has struck${city ? ` ${city.name}` : place ? ` near ${near(g, e).name}` : ''}`, 'bad');
    case 'revolt': return !city ? null : mine ? line(e.to >= 0 && e.to !== me ? `${city.name} has risen and left you` : `Riots in ${city.name}`, 'bad') : e.to === me ? line(`${city.name} has risen and joined you`, 'good') : null;
    case 'study': return mine ? line(`${TECHS[e.tech]?.name || 'Research'} is ready`, 'good', { go: () => g.open('study') }) : null;
    case 'short': return mine && e.what !== 'power' ? line(`Not enough ${lower(goods(e.what))}`, 'bad', { go: () => g.open('trade', e.what) }) : null;
    case 'fell': return mine ? null : line(`${The(g, e.p)} has fallen`, 'info', { from: e.p });
    // What the wider world does, when it is big enough and none of it is yours.
    case 'news': { const all = e.nations || []; return all.includes(me) || !['war', 'nuke'].includes(e.about) || !all.some(i => g.nation(i).major) ? null : line(e.text, 'info', { from: all[0], go: () => g.open('world') }); }
    default: return null;
    }
}
