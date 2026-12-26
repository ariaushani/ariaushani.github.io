// The other maps: planets nobody has been to, each made from a number while the game loads. The same number gives the same planet everywhere.
//
// Notes, for whoever goes on with this (work was paused in the middle).
// Files: planets-land.js the ground (plates, coasts, valleys cut by rivers, weather); planets-grid.js the fine coast, lakes, canals, bridges, the grid of world.nav, ports; planets-folk.js countries, cities,
// borders, leagues, sites; planets-names.js words and flags; planets-look.js pictures and rivers. makePlanet() at the end of this file runs them in that order; L carries the maps from one to the next.
// Rules: nothing is decided by sin(), pow() and the like, which differ a little between browsers, and never by Math.random(). What is kept in a Float32Array is compared as fround(), or a flood never ends.
// Works: all four kinds are made in node, number 1 of each; cities stand on dry ground in their own country and every country has a way by land to a port.
// Not tried yet: in the browser with the real terrain; routes from every port to every other; other numbers; a war with sim.js and ai.js; the names against long lists of real ones.
// Known faults: 8 to 12 s of work to make one, where 6 was wanted (the pictures and the coast are the slow parts); 430 to 480 cities, where 250 to 330 were wanted (`want` in settle());
// few bridges, none at all on 'strait' 1, and not every canal has one (findBridges()).
// Others have to help with: world.ties (old quarrels, with `by`) is read by nobody yet (ai-ties.js), nor nation.style (how houses look, places-plan.js) or BLOCS[..].name (talk.js); leagues are added to BLOCS and
// RIVAL_BLOCS of data.js here, and flags to globalThis.EARTH_FILES, and neither is taken away again when another planet is chosen.
import { KM, place } from './globe.js';
import { ground } from './world.js';
import { W, dice, makeLand } from './planets-land.js';
import { findBridges, findCanals, findPorts, fineHeights, makeLakes, makeNav, shoreline } from './planets-grid.js';
import { growth, paintLook } from './planets-look.js';
import { describe, findSites, finish, kindOf, settle } from './planets-folk.js';

const { fround } = Math;
export const PLANETS = [
    { id: 'earth', name: 'Earth', about: 'The real map, with the countries of today.' },
    { id: 'continent', name: 'One great continent', about: 'Nearly everybody lives on one land mass, so wars are won on the ground.' },
    { id: 'islands', name: 'Island world', about: 'Hundreds of islands and no great land mass: whoever rules the sea rules the rest.' },
    { id: 'strait', name: 'Two continents', about: 'Two rival continents face each other over a narrow sea.' },
    { id: 'dry', name: 'Dry world', about: 'Deserts and a few small seas, with little oil and little farmland to share.' }
];

const at = (lat, lon) => place(lat, lon).map(fround);
// Where land and sea lie, roughly; the rest is up to the noise. `rises` and `cuts` are heaps of land and hollows: a place, how wide (as a chord of the ball) and how strong.
export function planOf(id, seed) {
    const rnd = dice(seed), rises = [], cuts = [], rise = (lat, lon, r, h = 1) => rises.push({ at: at(lat, lon), r, h }), cut = (lat, lon, r, h = 1) => cuts.push({ at: at(lat, lon), r, h }), side = rnd() < .5 ? -1 : 1;
    if (id === 'continent') {
        const lon = rnd.in(5, 25); rise(24, lon, .82); for (const [a, b, r] of [[46, -34, .56], [52, 26, .6], [22, -46, .5], [14, 44, .56], [-14, -14, .56], [-26, 14, .5], [34, 58, .42]]) rise(a + rnd.in(-7, 7), lon + b * -side + rnd.in(-9, 9), r * rnd.in(.86, 1.12));
        // A long gulf reaches in from one side, and a smaller one from the other.
        for (let k = 0; k < 7; k++) cut(18 + rnd.in(-3, 3) + k * 2.2, lon + side * (78 - k * 9.5), .24 - k * .024, 1.1); for (let k = 0; k < 4; k++) cut(-2 - k * 1.5 + rnd.in(-2, 2), lon - side * (62 - k * 8), .2 - k * .03, 1);
        for (let k = 0; k < 9; k++) rise(rnd.in(-48, 52), lon + 180 + rnd.in(-62, 62), rnd.in(.09, .2)); rise(-82, 40, .3, .8);
        return { rises, cuts, land: .285, ragged: .55, grain: 2.6, arcs: .3, plates: 13, crumbs: 9, lakes: 170, damp: 1.12,
            nations: [66, 82], majors: [13, 16], cities: 205, sites: { oil: 44, gas: 40, coal: 42, iron: 42, uranium: 24, rare: 26 }, bridges: 6, ponds: 20 };
    }
    if (id === 'islands') {
        // Big islands of two or three heaps, chains of smaller ones that trail away from them, and a few alone at sea.
        const room = (p, r, gap, own) => Math.abs(p[1]) < .93 && !rises.some(o => { if (o.own === own) return false; const x = o.at[0] - p[0], y = o.at[1] - p[1], z = o.at[2] - p[2], g = (o.r + r) * gap; return x * x + y * y + z * z < g * g; }), put = (p, r, own) => rises.push({ at: p.map(fround), r, h: 1, own });
        const near = (p, d) => { const w = rnd.way(), q = p.map((v, i) => v + w[i] * d), l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2]); return q.map(v => v / l); };
        for (let n = 0, tries = 0; n < 14 && tries < 3000; tries++) { const p = rnd.way(), r = rnd.in(.15, .23); if (Math.abs(p[1]) > .84 || !room(p, r * 1.3, 1.12)) continue; put(p, r, ++n); for (let k = rnd.int(1, 3); k--;) put(near(p, r * rnd.in(.7, 1.1)), r * rnd.in(.45, .8), n); }
        for (let n = 100, tries = 0; n < 126 && tries < 900; tries++) { let p = rnd.way(), q = near(p, .1), r = rnd.in(.07, .12); if (!room(p, r, 1, n)) continue; n++; for (let k = rnd.int(3, 7); k--;) { if (!room(p, r, .92, n)) break; put(p, r, n); const next = near(q.map((v, i) => 2 * v - p[i]), .035), step = rnd.in(1.1, 1.9); p = p.map((v, i) => v + (next[i] - v) * Math.min(2, r * 2 * step / .1)); const l = Math.sqrt(p[0] * p[0] + p[1] * p[1] + p[2] * p[2]); p = p.map(v => v / l); q = near(p, .1); r *= rnd.in(.68, .98); } }
        for (let n = 200, tries = 0; n < 245 && tries < 900; tries++) { const p = rnd.way(), r = rnd.in(.032, .062); if (room(p, r, 1, n)) put(p, r, n++); }
        return { rises, cuts, land: .235, ragged: .8, grain: 6, arcs: .55, bend: .8, plates: 20, crumbs: 7, lakes: 1e4, damp: 1.25, slack: .3,
            nations: [74, 90], majors: [13, 16], cities: 190, sites: { oil: 46, gas: 40, coal: 36, iron: 38, uranium: 22, rare: 26 }, bridges: 12, ponds: 10, navy: 1.25, gap: 56 };
    }
    if (id === 'strait') {
        // Two long lands from the far north to the far south, and between them a sea that winds.
        const lon = rnd.in(4, 14), bow = rnd.in(8, 15) * side, wind = lat => lon + bow * (1 - (lat - 5) * (lat - 5) / 1500);
        for (let k = 0; k < 8; k++) { const lat = 66 - k * 16.5, wide = 1 / Math.max(.42, place(lat, 0)[0]); for (const s of [-1, 1]) rise(lat + rnd.in(-5, 5), wind(lat) + s * (25 + rnd.in(-3, 8)) * wide, rnd.in(.34, .46)); }
        let drift = 0; for (let lat = 86; lat > -78; lat -= 1.5) { drift = drift * .9 + rnd.in(-1.5, 1.5); cut(lat, wind(lat) + drift * 1.6, .092 + .02 * rnd(), 1.5); }
        for (let k = 0; k < 14; k++) rise(rnd.in(-55, 55), lon + 180 + rnd.in(-70, 70), rnd.in(.06, .15));
        return { rises, cuts, land: .285, ragged: .5, grain: 3, arcs: .3, bend: .7, plates: 14, crumbs: 8, lakes: 170, damp: 1.05, slack: .3,
            nations: [66, 80], majors: [12, 16], cities: 200, sites: { oil: 44, gas: 40, coal: 42, iron: 40, uranium: 24, rare: 26 }, bridges: 8, ponds: 18, sides: true };
    }
    // The dry one: land everywhere, with a handful of seas strung together.
    const lon = rnd.in(-10, 10), seas = [[22, -4, .4], [-16, 52, .36], [30, 96, .36], [-24, 160, .42], [24, -128, .4], [-26, -62, .38]].map(([a, b, r]) => [a + rnd.in(-7, 7), lon + b * side + rnd.in(-8, 8), r * rnd.in(.88, 1.12)]);
    for (const [a, b, r] of seas) { cut(a, b, r); for (let k = 0; k < 2; k++) cut(a + rnd.in(-14, 14), b + rnd.in(-18, 18), r * rnd.in(.45, .7)); }
    seas.forEach(([a, b], i) => { const [c, d] = seas[(i + 1) % 6]; if (i === 5) return; const turn = ((d - b + 540) % 360) - 180, n = 26, open = i % 2 ? 0 : 1; for (let k = 0; k <= n; k++) if (open || Math.abs(k - n / 2) > 1) cut(a + (c - a) * k / n + rnd.in(-1.5, 1.5), b + turn * k / n + rnd.in(-1.5, 1.5), .07, 1.2); });
    return { sea: 1, rises, cuts, land: .71, ragged: .6, grain: 3, arcs: .15, plates: 13, crumbs: 8, lakes: 130, damp: .42, slack: .25,
        nations: [62, 78], majors: [12, 15], cities: 205, sites: { oil: 24, gas: 26, coal: 36, iron: 46, uranium: 30, rare: 30 }, bridges: 5, ponds: 8 };
}

// One number out of the planet's kind and its number, so that no two kinds share their mountains.
export const rootOf = (id, seed) => { let h = seed | 0; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) + 0x9e3779b9 | 0; return h; };

// The world for the rules and, unless `look` is false, the pictures for the screen, just as loadWorld() and loadLook() give them for the Earth. step(share, text) hears how far it is.
export async function makePlanet(id, seed = 1, step = () => {}, { size = 4096, look = true } = {}) {
    const root = rootOf(id, seed), plan = planOf(id, root), rest = async (share, text) => { step(share, text); await new Promise(go => setTimeout(go)); };
    const L = await makeLand(plan, root, rest); await rest(.5, 'Greening the plains'); growth(L, root + 400);
    await rest(.54, 'Digging canals'); const canals = findCanals(L.land, root + 1); L.coastPic = shoreline(L, canals, root + 2); const lakes = makeLakes(L, canals, root + 3, plan.ponds); L.lakePic = lakes.pic; L.high = fineHeights(L, L.coastPic, L.lakePic, root + 5);
    await rest(.6, 'Drawing the borders'); const world = { kind: id, name: PLANETS.find(p => p.id === id).name, seed, n: 192, km: KM }, folk = settle(world, L, plan, root + 6); ground(world, L.coastPic, L.lakePic, L.high, world.regionPic, true);
    await rest(.66, 'Finding the ways'); const bridges = findBridges(world, L.land, canals, root + 7, plan.bridges); world.nav = makeNav(world, { inland: L.inland, offshore: L.offshore, bridges, canals, lakes: lakes.all, kindAt: kindOf(L) }); findPorts(world, L.inland);
    await rest(.72, 'Naming the countries'); const names = describe(world, L, plan, folk, root + 8); findSites(world, L, plan, names, root + 10); world.nameRiver = i => { const c = world.regionPic[(i >> 11) * 2 * 4096 + (i & W - 1) * 2]; return c ? names.city(world.nations[world.cities[c - 1].nation].tongue) : ''; };
    const pics = look ? await paintLook(world, L, root + 11, size, rest) : null; finish(world, bridges, canals, names); const region = world.regionPic; delete world.nameRiver; delete world.regionPic; step(1, 'Ready');
    return { world, look: pics && { size, height: { w: 4096, h: 2048, data: L.high }, coast: { w: 4096, h: 2048, data: L.coastPic }, lakes: { w: 4096, h: 2048, data: L.lakePic }, region: { w: 4096, h: 2048, data: region }, ...pics } };
}
