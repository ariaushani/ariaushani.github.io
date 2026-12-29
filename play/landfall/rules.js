// The rules of Landfall. No pictures here, nothing by chance but from `seed`: the same game can be played by a script.
//   const g = createGame({ seed })   g.step(STEP)   g.build(id, kind)   g.mend(id, i)   g.clear(id, i)   g.route(to) → who can send a ship there, for how much, how long   g.launch(to)   g.land(ship, how)   g.choose(0 | 1)   g.news  what has happened
// One second is DAY days. Orbits, distances, gravity, sunlight and the speed a rocket needs are the real ones (circular orbits); what is made and used is a game.
import { WORLDS, byId } from './worlds.js';
export const STEP = .1, DAY = 12, START = 2050, PLOTS = 16, YEAR = 365.25, G = 9.81;
export const KINDS = { homes: { name: 'Homes', cost: 18 }, power: { name: 'Power', cost: 14 }, water: { name: 'Water', cost: 14 }, food: { name: 'Food', cost: 16 }, mine: { name: 'Mine', cost: 20 }, port: { name: 'Spaceport', cost: 30 } }, SHIP = 60, STAR = 600, EAT = 7;
// What one can invent: how often, and from which moment on.
export const IDEAS = { engine: { name: 'Nuclear engines', says: 'Ships twice as fast', max: 2 }, homes: { name: 'Larger homes', says: 'Room for half as many again', max: 2 }, mine: { name: 'Mining robots', says: 'Half as much metal again', max: 2 }, farm: { name: 'Tall farms', says: 'Half as much food again', max: 1 }, drill: { name: 'Deep drills', says: 'Half as much water again', max: 2 }, reactor: { name: 'Small reactors', says: 'Power without the sun', max: 1 }, print: { name: 'Printed buildings', says: 'A quarter cheaper', max: 2 }, cargo: { name: 'Large ships', says: 'Twice the settlers and metal', max: 1 }, robots: { name: 'Repair robots', says: 'Breakdowns mend themselves', max: 1 }, health: { name: 'Hospitals', says: 'People grow twice as fast', max: 1 } };
export const AIMS = [['Land on the Moon', g => !!g.bases.moon], ['Settle Mars', g => !!g.bases.mars], ['Reach the asteroids', g => WORLDS.some(w => g.bases[w.id] && w.AU > 2 && w.AU < 4)], ['Settle five worlds', g => Object.keys(g.bases).length >= 5], ['300 people beyond Earth', g => g.people() >= 300], ['Reach the moons of Jupiter', g => WORLDS.some(w => g.bases[w.id] && w.au > 5)], ['1,500 people beyond Earth', g => g.people() >= 1500], ['Build the starship', g => g.won]];

/* ---------- the way from one world to another ---------- */

const root = Math.sqrt, KM = 29.78, escape = w => 11.19 * root(w.g * w.km / 6371), airy = w => ({ venus: .3, earth: .3, mars: .8, titan: .3 })[w.id];
// Between two circles round the same middle, at speeds v1 and v2: what the change costs at each end, and how long it takes in rounds of the first.
const swing = (v1, v2) => { const a = 1 / v1 ** 2, b = 1 / v2 ** 2; return [Math.abs(v1 * (root(2 * b / (a + b)) - 1)), Math.abs(v2 * (1 - root(2 * a / (a + b)))), .5 * ((a + b) / 2 / a) ** 1.5]; };
// Off a world with that much speed left: out of its own pull and, from a moon, out of that of its planet. The Earth has boosters: they start from low orbit there.
const off = (w, v) => w.id === 'earth' ? root(10.93 ** 2 + v * v) - 7.7 : w.of && w.of !== 'earth' ? root(escape(w) ** 2 + (root(v * v + 2 * w.v ** 2) - w.v) ** 2) : root(escape(w) ** 2 + v * v);
export const angle = (w, day) => (w.at + 360 * (day / YEAR + START - 2000) / w.years) % 360;
// { km/s it takes, days, window: how far off the best moment is, 0 … 1, wait: days until then }
export function way(a, b, day) {
    const A = a.of ? byId[a.of] : a, B = b.of ? byId[b.of] : b; if (A === B) { const lo = a.of ? a : b, near = a.of && b.of, [d1, d2, t] = near ? swing(a.v, b.v) : swing(7.7, (a.of ? a : b).v), dv = near ? root(escape(a) ** 2 + d1 ** 2) + root(escape(b) ** 2 + d2 ** 2) : a.id === 'earth' ? d1 + root(escape(b) ** 2 + d2 ** 2) : b.of ? off(a, 0) + 1 : off(a, 0) + (airy(b) || 1); return { dv, days: near ? t * Math.abs(a.round) : lo.id === 'moon' ? 4 : 2, window: 0, wait: 0 }; }
    const [d1, d2, t] = swing(KM / root(A.AU), KM / root(B.AU)), days = t * A.years * YEAR, lead = (((180 - 360 * days / (B.years * YEAR)) % 360) + 360) % 360, now = (((angle(B, day) - angle(A, day)) % 360) + 360) % 360, pace = 360 / (B.years * YEAR) - 360 / (A.years * YEAR), gap = ((lead - now) % 360 + 360) % 360, wait = pace > 0 ? gap / pace : (360 - gap) % 360 / -pace; return { dv: off(a, d1) + (airy(b) || off(b, d2)), days, window: Math.min(gap, 360 - gap) / 180, wait };
}

/* ---------- the game ---------- */

export function createGame({ seed = 1, rule = {} } = {}) {
    let s = seed * 7919 + 13; const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }, Q = { grow: 1, trouble: 1, ...rule }, news = [];
    const g = { t: 0, day: 0, bases: {}, ships: [], ideas: {}, know: 0, need: 16, offer: null, earth: { metal: 60, fuel: 40 }, aim: 0, won: false, lost: 0, news, nextTrouble: 70, storm: null, nextStorm: 120, id: 1, seed,
        get year() { return Math.floor(START + g.day / YEAR); }, people: () => Object.values(g.bases).reduce((a, b) => a + b.people, 0), has: k => g.ideas[k] || 0 };
    const say = (type, o = {}) => news.push({ type, ...o }), count = (b, k) => b.b.filter(x => x.k === k && !x.broken && x.born <= 0).length, all = (b, k) => b.b.filter(x => x.k === k).length;
    const kindOfPower = w => w.heat ? 'heat' : g.has('reactor') || w.sun < .15 ? 'reactor' : 'solar', solar = w => 7 * Math.min(2.4, w.sun ** .6), wet = w => .3 + .7 * w.water ** .7;
    g.cost = (kind, b) => { const w = byId[b.id]; return Math.round(KINDS[kind].cost * (kind === 'power' && kindOfPower(w) === 'reactor' ? 1.4 : 1) * .75 ** g.has('print') * 1.16 ** all(b, kind)); }; g.room = b => 20 * all(b, 'homes') * 1.5 ** g.has('homes'); g.powerKind = kindOfPower;
    // What one more building of a kind gives on a world
    g.gives = (kind, w) => kind === 'homes' ? 20 * 1.5 ** g.has('homes') : kind === 'power' ? { solar: solar(w), reactor: 10, heat: 10 * (w.heat || 0) }[kindOfPower(w)] : kind === 'water' ? 7 * wet(w) * 1.5 ** g.has('drill') : kind === 'food' ? 6 * (w.food || 1) * 1.5 ** g.has('farm') : kind === 'mine' ? .42 * w.metal * 1.5 ** g.has('mine') : 0;
    // What a base makes and uses: a second's worth
    g.flow = b => {
        const w = byId[b.id], dust = g.storm && g.storm.on && w.dust ? .25 : 1; let made = 3; for (const x of b.b) if (x.k === 'power' && !x.broken && x.born <= 0) made += x.p === 'solar' ? solar(w) * dust : x.p === 'heat' ? 10 * w.heat : 10; const lamps = w.sun < .2 ? 1 : 0, need = { homes: 1, water: 2, food: 2 + lamps, mine: 2, port: 1 }; let used = 0; for (const x of b.b) if (!x.broken && x.born <= 0) used += need[x.k] || 0; const p = Math.min(1, made / Math.max(.1, used));
        const food = p * count(b, 'food') * g.gives('food', w), water = p * count(b, 'water') * g.gives('water', w); return { power: made - used, p, water: water - b.people / EAT - count(b, 'food') * 1.5, food: food - b.people / EAT, metal: p * count(b, 'mine') * g.gives('mine', w), made, used };
    };
    g.build = (id, kind) => { const b = g.bases[id]; if (!b || !KINDS[kind] || (kind !== 'port' && b.b.length - all(b, 'port') >= PLOTS) || kind === 'port' && all(b, 'port') || kind === 'mine' && !byId[id].metal) return false; const c = g.cost(kind, b); if (b.metal < c) return false; b.metal -= c; const x = { k: kind, plot: kind === 'port' ? -1 : free(b), born: 1.6, broken: 0 }; if (kind === 'power') x.p = kindOfPower(byId[id]); b.b.push(x); say('build', { id, x }); return x; };
    const free = b => { for (let i = 0; i < PLOTS; i++) if (!b.b.some(x => x.plot === i)) return i; return 0; };
    g.mend = (id, i) => { const b = g.bases[id], x = b?.b[i]; if (!x?.broken) return false; x.broken = 0; g.mended = (g.mended || 0) + 1; say('mend', { id, x }); return true; };
    g.clear = (id, i) => { const b = g.bases[id], x = b?.b[i]; if (!x) return false; b.b.splice(i, 1); b.metal += Math.round(g.cost(x.k, b) / 2); say('clear', { id, x }); return true; };

    /* ---------- ships ---------- */

    const speed = () => [1, 2, 4][g.has('engine')], jet = () => [4.4, 8.8, 24][g.has('engine')];
    g.bill = (from, to) => { const r = way(byId[from], byId[to], g.day), late = from === 'earth' ? .5 : 1; return { ...r, from, fuel: Math.max(2, Math.round((from === 'earth' ? 7 : 9) * (Math.exp(r.dv / jet()) - 1) * (1 + 1.6 * r.window * late))), metal: Math.round(SHIP * .75 ** g.has('print')), days: Math.max(1, r.days / speed() * (1 + .3 * r.window)) }; };
    const can = (from, bill) => { const o = from === 'earth' ? g.earth : g.bases[from]; return o.metal >= bill.metal && o.fuel >= bill.fuel && (from === 'earth' || o.people >= 16 && count(o, 'port') > 0); };
    // The best place to start from: the quickest of those that can pay, or whoever will be able to first.
    g.route = to => { if (byId[to].giant || byId[to].home) return null; const l = ['earth', ...Object.keys(g.bases).filter(k => k !== to && all(g.bases[k], 'port'))].map(k => { const b = g.bill(k, to); b.ok = can(k, b); const o = k === 'earth' ? g.earth : g.bases[k], f = k === 'earth' ? { metal: income(), fuel: income() } : g.flow(o); b.lack = Math.max((b.metal - o.metal) / Math.max(.05, f.metal), (b.fuel - o.fuel) / Math.max(.05, k === 'earth' ? f.fuel : f.water * .25), 0); b.score = b.lack + b.days / DAY; return b; }).sort((a, b) => b.ok - a.ok || a.score - b.score); return l[0]; };
    g.launch = (to, from) => { const r = from ? { ...g.bill(from, to), ok: can(from, g.bill(from, to)) } : g.route(to); if (!r?.ok) return null; const o = r.from === 'earth' ? g.earth : g.bases[r.from]; o.metal -= r.metal; o.fuel -= r.fuel; const large = g.has('cargo') ? 2 : 1, crew = r.from === 'earth' ? 10 * large : Math.min(10 * large, Math.floor(o.people - 6)); if (r.from !== 'earth') o.people -= crew; const q = { id: g.id++, from: r.from, to, t: 0, long: Math.max(4.5, r.days / DAY), days: r.days, day: g.day, crew, metal: 34 * large }; g.ships.push(q); say('launch', { q }); return q; };
    // how: 2 soft, 1 as planned, 0 hard, -1 crashed
    g.land = (q, how = 1) => { if (!g.ships.includes(q)) return null; g.ships.splice(g.ships.indexOf(q), 1); let b = g.bases[q.to]; const fresh = !b, w = byId[q.to]; if (fresh) { b = g.bases[q.to] = { id: q.to, people: 0, metal: 0, fuel: 0, tank: 1, b: [], since: g.day, short: 0 }; for (const k of ['homes', 'power', 'water', 'food']) { const x = { k, plot: free(b), born: .6 + b.b.length * .5, broken: 0 }; if (k === 'power') x.p = kindOfPower(w); b.b.push(x); } if (how < 1) for (const i of how < 0 ? [1, 3] : [3]) b.b[i].broken = 1; g.know += g.need * (Object.keys(g.bases).length === 1 ? .5 : 1); } b.people += how < 0 ? Math.max(3, Math.round(q.crew * .5)) : q.crew; b.metal += Math.round(q.metal * [.3, .6, 1, 1.5][how + 1]); if (how === 2) g.soft = (g.soft || 0) + 1; say('land', { q, how, fresh }); return b; };

    /* ---------- ideas ---------- */

    const open = () => Object.keys(IDEAS).filter(k => g.has(k) < IDEAS[k].max && !(k === 'robots' && g.t < 100) && !(k === 'engine' && !g.bases.mars && Object.keys(g.bases).length < 2)); g.choose = i => { const k = g.offer?.[i]; if (!k) return false; g.ideas[k] = g.has(k) + 1; g.offer = null; g.know = Math.max(0, g.know - g.need); g.need *= 1.27; say('idea', { k }); return true; };
    const income = () => .75 + Math.min(2.2, g.people() / 420); g.income = income;
    g.starship = id => { const b = g.bases[id]; if (g.won || g.aim < AIMS.length - 1 || !b || !count(b, 'port') || b.metal < STAR || b.fuel < STAR) return false; b.metal -= STAR; b.fuel -= STAR; g.won = true; say('won', { id }); return true; };

    /* ---------- time ---------- */

    g.step = (dt = STEP) => {
        g.t += dt; g.day += dt * DAY; g.earth.metal = Math.min(160, g.earth.metal + income() * dt); g.earth.fuel = Math.min(240, g.earth.fuel + income() * 1.4 * dt); g.know += dt * (.05 + .012 * g.people() ** .75); if (!g.offer && g.know >= g.need) { const l = open(); if (l.length) { const a = l.splice(Math.floor(rnd() * l.length), 1)[0], first = g.has('engine') === 0 && l.includes('engine') && Object.keys(g.bases).length > 1, b = first ? 'engine' : l[Math.floor(rnd() * l.length)]; g.offer = b ? [a, b] : [a]; say('offer'); } else g.know = 0; }
        for (const q of g.ships) { q.t += dt; if (q.t >= q.long && !q.here) { q.here = true; say('arrive', { q }); } }
        for (const b of Object.values(g.bases)) {
            for (const x of b.b) { if (x.born > 0) x.born -= dt; if (x.broken) { x.broken += dt; if (g.has('robots') && x.broken > 4) g.mend(b.id, b.b.indexOf(x)); } } const f = g.flow(b), room = g.room(b); b.metal = Math.min(900, b.metal + f.metal * dt); b.fuel = Math.min(900, b.fuel + Math.max(0, f.water) * .25 * dt); const bad = f.water < -.05 && b.fuel < 1 || f.food < -.05; if (f.water < 0) b.fuel = Math.max(0, b.fuel + f.water * dt * .5);
            b.tank = Math.max(0, Math.min(1, b.tank + (bad ? -dt / 26 : dt / 12))); if (b.tank <= 0) { b.people = Math.max(0, b.people - dt * (.4 + b.people * .05)); if (!b.short) { b.short = 1; say('short', { id: b.id, of: f.food < 0 ? 'food' : 'water' }); } } else { if (b.tank > .5) b.short = 0; if (!bad && f.p > .7 && b.people < room && f.water > .1 && f.food > .1) b.people = Math.min(room, b.people + dt * Q.grow * (.10 + b.people * .007) * (g.has('health') ? 2 : 1)); else if (b.people > room) b.people = Math.max(room, b.people - dt * .2); }
            const leaks = b.b.filter(x => x.k === 'homes' && x.broken).length; if (leaks) b.people = Math.max(0, b.people - dt * leaks * (.45 + b.people * .012)); // homes that lose their air
            if (b.people < 1) { delete g.bases[b.id]; g.lost++; say('gone', { id: b.id }); }
        }
        if (Q.trouble) {
            if (g.t > g.nextTrouble) { const l = Object.values(g.bases).flatMap(b => b.b.map((x, i) => ({ b, x, i }))).filter(o => !o.x.broken && o.x.born <= 0 && o.x.k !== 'port'); if (l.length) { const o = l[Math.floor(rnd() * l.length)]; o.x.broken = .01; say('broken', { id: o.b.id, x: o.x, leak: o.x.k === 'homes', rock: !byId[o.b.id].dust && !byId[o.b.id].float && byId[o.b.id].id !== 'titan' }); } g.nextTrouble = g.t + (44 + rnd() * 30) / (1 + .2 * Object.keys(g.bases).length) / Q.trouble; }
            if (g.storm) { g.storm.t -= dt; if (g.storm.t <= 0) { if (!g.storm.on) { g.storm = { on: true, t: 16 }; say('storm'); } else { g.storm = null; g.nextStorm = g.t + 130 + rnd() * 90; say('calm'); } } } else if (g.bases.mars && g.t > g.nextStorm) { g.storm = { on: false, t: 14 }; say('warn'); }
        }
        while (g.aim < AIMS.length - 1 && AIMS[g.aim][1](g)) { g.aim++; say('aim', { n: g.aim }); }
    };
    // The game begins with the first ship over the Moon.
    g.begin = () => { const q = { id: g.id++, from: 'earth', to: 'moon', t: 4, long: 4, days: 4, day: 0, crew: 10, metal: 40, here: true, first: true }; g.ships.push(q); return q; };
    const KEEP = ['t', 'day', 'bases', 'ships', 'ideas', 'know', 'need', 'offer', 'earth', 'aim', 'won', 'lost', 'nextTrouble', 'storm', 'nextStorm', 'id', 'seed', 'mended', 'soft']; g.pack = () => ({ v: 1, s, ...Object.fromEntries(KEEP.map(k => [k, g[k]])) }); g.unpack = o => { if (o.v !== 1 || !o.bases) throw new Error('another game'); for (const k of KEEP) if (o[k] !== undefined) g[k] = structuredClone(o[k]); s = o.s; }; return g;
}
