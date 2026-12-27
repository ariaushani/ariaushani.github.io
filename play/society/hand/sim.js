// Follow me: the rules, without any picture. One verb: people run to your finger, go where it goes, and do there what there is to do.
// Every number here is something one can see in the town: how much grain, how many guards, how many houses, and how many come when they are called.
//
//   const g = createGame(seed, { teach, day })   teach: it begins with a fire and waits until that is out; day: 1, 2, 3 … more of everything comes     g.step(dt, finger)     finger: null | { x, z }, where it is held on the map (counted from the fire: x down to the gate, z to the left)
//   g.tapGate()     g.news: what has just happened, for the picture and the sound; the caller empties it
//   g.people [{ x, z, dir, st, guard … }]   g.raiders   g.fires   g.fields   g.homes   g.food   g.heart   g.open (the gate)   g.wants(): what calls for help just now, the worst first
import { HOMES, SLOTS } from './plan.js';

export const LONG = 120, TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const mid = s => ({ x: s[1] + s[3] / 2, z: s[2] + s[4] / 2 });
// Places where one can bring people: the two fields, the temple, the training ground, and the next house.
const FIELDS = SLOTS.filter(s => s[5] === 'field').map(mid), TEMPLE = mid(SLOTS.find(s => s[5] === 'temple')), DRILL = mid(SLOTS.find(s => s[5] === 'barracks')), STORE = mid(SLOTS.find(s => s[5] === 'granary')), GATE = { x: 18.8, z: 0 };
export const PLACES = { fields: FIELDS, temple: TEMPLE, drill: DRILL, store: STORE, gate: GATE, home: HOMES.map(([x, z]) => ({ x: x + 1, z: z + 1 })) };
const WALLS = SLOTS.filter(s => !/field|dock|market/.test(s[5])).map(s => ({ x: s[1] + s[3] / 2, z: s[2] + s[4] / 2, w: s[3] / 2 + .22, d: s[4] / 2 + .22, home: /house/.test(s[5]) ? HOMES.findIndex(h => h[0] === s[1] && h[1] === s[2]) : -1 }));

export function createGame(seed = 1, { teach = true, day = 1 } = {}) {
    let r = seed * 48271 % 2147483647 || 7; const rnd = () => (r = r * 48271 % 2147483647) / 2147483647, roll = (a, b) => a + (b - a) * rnd();
    const g = { t: 0, clock: 0, teach: teach ? 1 : 0, over: null, people: [], raiders: [], fires: [], fields: FIELDS.map((p, i) => ({ ...p, i, k: i ? .35 : .75, dry: 0 })), homes: 4, burnt: new Set(), building: 0, food: 30, heart: .72, open: true, guests: [], boats: [], news: [], lost: 0, taken: 0, sent: 0, day, did: { farm: 0, build: 0, houses: 0, dance: 0, drill: 0, fight: 0, save: 0 }, best: 0, held: 0, reach: 0, siege: null };
    let ids = 0, slow = 0, was = null, hungry = 0; const say = (type, o = {}) => g.news.push({ type, ...o });
    const home = i => PLACES.home[i], add = (x, z, o = {}) => { const p = { id: ids++, x, z, dir: roll(0, TAU), st: 'idle', job: null, spot: 0, guard: false, hp: 1, brave: rnd(), wait: roll(0, 2), gx: x, gz: z, v: 0, busy: 0, joined: 0, ...o }; g.people.push(p); return p; };
    for (let i = 0; i < 24; i++) { const h = home(i % 4), a = roll(0, TAU); add(i < 14 ? roll(3.6, 5.2) : h.x + Math.cos(a) * 1.8, i < 14 ? roll(-2.6, 2.6) : h.z + Math.sin(a) * 1.8); }
    // What comes, and when. Another game: another order, other places.
    const plan = [], many = n => Math.round(n * (.62 + .24 * Math.min(6, day))); { let t = roll(9, 12); const at = (dt, what, n) => { t += dt; plan.push({ t, what, n }); }; const early = rnd() < .5; at(0, 'raid', many(3)); at(roll(13, 16), early ? 'guests' : 'fire', early ? 7 : 1); at(roll(9, 12), early ? 'fire' : 'guests', early ? 1 : 7); at(roll(9, 12), 'raid', many(6)); at(roll(12, 15), 'fire', Math.min(3, day)); at(roll(8, 11), 'guests', 9); at(roll(8, 11), 'raid', many(8)); at(roll(13, 15), 'siege', many(12)); }
    if (teach) ignite(0, .55);

    /* ---------- what happens to the town ---------- */

    function ignite(i, k = .12) { if (i >= g.homes || g.burnt.has(i) || g.fires.some(f => f.i === i)) return false; g.fires.push({ i, ...home(i), k, hot: 0, next: roll(6, 10) }); say('fire', home(i)); return true; }
    const standing = () => { const l = []; for (let i = 0; i < g.homes; i++) if (!g.burnt.has(i)) l.push(i); return l; };
    function come(what, n) {
        if (what === 'fire') { const l = standing().filter(i => !g.fires.some(f => f.i === i)); for (let k = 0; k < n && l.length; k++) ignite(l.splice(Math.floor(rnd() * l.length), 1)[0]); }
        if (what === 'raid') { const z = roll(-3.6, 3.6); g.boats.push({ z, n, left: 5.2, long: 5.2 }); say('boats', { z, n }); }
        if (what === 'guests') { for (let i = 0; i < n; i++) g.guests.push({ id: ids++, x: 25 + (i % 3) * .7 + rnd() * .4, z: (i / 3 | 0) * .8 - 1 + rnd() * .3, dir: -1.57, wait: 6.5, st: 'come', gx: 20.6 + (i % 3) * .6, gz: (i % 5 - 2) * .75 }); say('guests', { n }); }
        if (what === 'siege') { come('raid', Math.round(n / 2)); g.siege = { n, left: 5.5, hold: 9 }; say('siege', { n }); }
    }
    const nearest = (l, p, most = 1e9) => { let b = null; for (const o of l) { const d = near(o, p); if (d < most) { most = d; b = o; } } return b; };
    function fall(p) { const i = g.people.indexOf(p); if (i < 0) return; g.people.splice(i, 1); g.lost++; g.heart = clamp(g.heart - .022, 0, 1); say('dead', { x: p.x, z: p.z, id: p.id }); }

    /* ---------- what one can do where the finger is ---------- */

    // The nearest thing to do: what burns comes before what grows.
    function task(p, most = 3) {
        const f = nearest(g.fires, p, most); if (f) return { kind: 'fire', at: f, x: f.x, z: f.z, r: 1.75 }; let best = null, d = most; const look = (kind, o, r, k = 0) => { const e = near(o, p); if (e < d) { d = e; best = { kind, at: o, x: o.x, z: o.z, r, k }; } };
        for (const f of g.fields) look('farm', f, 1.1); look('dance', TEMPLE, 2.35); look('drill', DRILL, 2.35); const n = g.burnt.size ? [...g.burnt][0] : g.homes; if (n < HOMES.length) look('build', home(n), 1.75, n); return best;
    }
    g.task = task;

    /* ---------- one step ---------- */

    function step(dt, finger) {
        if (g.over) return; g.t += dt; const run = !g.teach; if (run) g.clock += dt;
        // The finger: the longer it rests, the farther it is heard. Who has no heart for it does not come.
        const moved = finger && was ? Math.hypot(finger.x - was.x, finger.z - was.z) / dt : 0; was = finger ? { ...finger } : null; slow = finger ? moved < 2.6 ? slow + dt : 0 : 0;
        if (finger) { g.held += dt; g.reach = Math.min(5.8, 2 + g.held * 3.2); for (const p of g.people) if (p.st !== 'follow' && !(p.st === 'act' && p.job.touch === g.touch) && near(p, finger) < g.reach) { if (g.teach || p.guard || p.brave < g.heart + .22) { p.st = 'follow'; p.job = null; p.busy = 0; p.joined = g.t; p.touch = g.touch; g.count++; say('join', { n: g.count, x: p.x, z: p.z }); } else if (!(p.shy > g.t)) { p.shy = g.t + 2.5; p.st = 'flee'; p.busy = 0; p.job = null; p.wait = 1.1; const d = near(p, finger) || 1; p.gx = p.x + (p.x - finger.x) / d * 3; p.gz = p.z + (p.z - finger.z) / d * 3; say('shy', { x: p.x, z: p.z }); } } }
        else if (g.held) { g.held = 0; g.reach = 0; const at = g.last; for (const p of g.people) if (p.st === 'follow') { const T = at && task(at); if (T) work(p, T); else { p.st = 'idle'; p.wait = roll(.5, 1.6); p.gx = p.x; p.gz = p.z; } } }
        if (finger) g.last = { ...finger }; g.count = g.people.reduce((n, p) => n + (p.st === 'follow'), 0); g.best = Math.max(g.best, g.count);
        const T = finger && slow > .12 ? task(finger) : null; let i = 0;
        for (const p of [...g.people]) {
            const foe = g.raiders.length && nearest(g.raiders, p, p.guard ? 2.6 : p.st === 'idle' || p.st === 'flee' ? 0 : 1.7);
            if (foe) { p.busy = 0; p.dir = Math.atan2(foe.x - p.x, foe.z - p.z); p.v = 0; if (near(p, foe) > .7) go(p, foe.x, foe.z, 5.5, dt); foe.hp -= dt * (p.guard ? .95 : .30); p.hit = g.t; g.did.fight += dt; if (foe.hp <= 0 && !foe.dead) { foe.dead = true; say('beaten', { x: foe.x, z: foe.z }); } continue; }
            if (p.st === 'follow') { if (T && near(p, T) < T.r + 2.4) { work(p, T); } else { const n = i++, a = n * 2.4, q = .42 * Math.sqrt(n); go(p, finger.x + Math.cos(a) * q, finger.z + Math.sin(a) * q, p.guard ? 8.4 : 7.4, dt); } }
            else if (p.st === 'act') act(p, dt);
            else if (p.st === 'flee') { go(p, p.gx, p.gz, 5, dt); if ((p.wait -= dt) < 0) { p.st = 'idle'; } }
            else idle(p, dt);
        }
        crowd(dt); fires(dt); fight(dt); fields(dt, run); if (run) { while (plan.length && plan[0].t <= g.clock) { const e = plan.shift(); come(e.what, e.n); } guests(dt); eat(dt); } arrive(dt);
        if (g.teach && !g.fires.length) { g.teach = 0; say('begin'); } if (!standing().length || g.people.length < 4) end('fallen'); else if (g.clock >= LONG && !g.raiders.length) end('stood'); else if (g.clock >= LONG + 25) end('stood');
    }
    const walls = p => { for (const w of WALLS) { if (w.home >= 0 && (w.home >= g.homes || g.burnt.has(w.home))) continue; const dx = p.x - w.x, dz = p.z - w.z, a = w.w - Math.abs(dx), b = w.d - Math.abs(dz); if (a > 0 && b > 0) { if (a < b) p.x += dx < 0 ? -a : a; else p.z += dz < 0 ? -b : b; } } p.x = clamp(p.x, -7.6, p.out ? 30 : 17.8); p.z = clamp(p.z, -6.9, 6.9); };
    function go(p, x, z, v, dt) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < .08) { p.v = 0; return true; } const s = Math.min(d, v * dt * Math.min(1, .45 + d * .5)); p.x += dx / d * s; p.z += dz / d * s; p.v = s / dt; if (p.v > .3) { const to = Math.atan2(dx, dz); let e = (to - p.dir) % TAU; if (e > Math.PI) e -= TAU; if (e < -Math.PI) e += TAU; p.dir += e * Math.min(1, dt * 14); } return d < .25; }
    function work(p, T) { p.st = 'act'; p.job = { ...T, touch: g.touch }; p.left = 7; p.spot = T.at.seats = (T.at.seats || 0) + 1; }
    function act(p, dt) {
        const j = p.job, a = p.spot * 2.399, wide = j.kind === 'farm' ? .25 + (p.spot * .37 % 1) * 1.15 : j.r + (p.spot % 3) * .34, x = j.x + Math.cos(a) * wide, z = j.z + Math.sin(a) * wide, there = go(p, x, z, 6.5, dt) || p.v < .4 || near(p, { x, z }) < .9; p.busy = there ? 1 : 0; if (!there) return; p.dir = Math.atan2(j.x - p.x, j.z - p.z); p.left -= dt; g.did[j.kind === 'fire' ? 'save' : j.kind] += dt;
        if (j.kind === 'fire') { j.at.k -= dt * .028; j.at.wet = g.t; if (j.at.k <= 0) { p.left = 0; } if (!g.fires.includes(j.at)) p.left = 0; }
        else if (j.kind === 'farm') { const f = j.at, ripe = f.ripe, n = dt * (ripe ? .82 : .10); g.food += n; if (ripe) { f.k -= dt * .058; if (f.k <= 0) { f.k = 0; f.ripe = false; say('reaped', { x: f.x, z: f.z }); } } f.reap = (f.reap || 0) + n; if (f.reap > 4) { f.reap -= 4; say('grain', { x: p.x, z: p.z, n: 4 }); } }
        else if (j.kind === 'dance') { g.heart = clamp(g.heart + dt * .0062, 0, 1); }
        else if (j.kind === 'drill') { g.drill = (g.drill || 0) + dt; if (!p.guard && g.drill > 8) { g.drill = 0; p.guard = true; p.hp = 2; say('guard', { x: p.x, z: p.z, id: p.id }); } }
        else if (j.kind === 'build') { if (j.k !== (g.burnt.size ? [...g.burnt][0] : g.homes)) { p.left = 0; } else { g.building += dt; const need = 13 + g.homes * 2.2; if (g.building >= need) { g.building = 0; if (g.burnt.has(j.k)) g.burnt.delete(j.k); else g.homes++; g.did.houses++; for (let n = 0; n < 3; n++) add(j.x + 1.4, j.z + n * .4 - .4, { st: 'idle', wait: .3 }); say('house', { x: j.x, z: j.z, n: 3 }); } } }
        if (p.left <= 0) { p.st = 'idle'; p.job = null; p.wait = roll(.2, 1); p.busy = 0; }
    }
    // Who is not called looks after himself: a little work, a little talk, away from what burns.
    function idle(p, dt) { p.busy = 0; const f = nearest(g.fires, p, 2.6), foe = nearest(g.raiders, p, 3.6), scare = foe || f; if (scare) { const d = near(p, scare) || 1; go(p, p.x + (p.x - scare.x) / d * 3, p.z + (p.z - scare.z) / d * 3, foe ? 4.6 : 3, dt); p.wait = .4; return; } if ((p.wait -= dt) > 0) { p.v = 0; return; } if (go(p, p.gx, p.gz, 1.5, dt) || (p.lost = (p.lost || 0) + dt) > 9) { p.lost = 0; p.wait = roll(1, 4.5); const q = rnd(); if (p.guard) { p.gx = q < .5 ? 16.8 : -5; p.gz = roll(-4, 4); } else if (q < .34) { const F = g.fields[rnd() < .5 ? 0 : 1]; p.gx = F.x + roll(-1.2, 1.2); p.gz = F.z + roll(-1.2, 1.2); } else if (q < .5) { p.gx = roll(3.6, 4.8); p.gz = roll(-2, 2); } else { const l = standing(), h = home(l[Math.floor(rnd() * l.length)] ?? 0); p.gx = h.x + roll(-2, 2); p.gz = h.z + (rnd() < .5 ? 1.7 : -1.7); } } }
    // Nobody stands in somebody else, and nobody walks through a house.
    function crowd(dt) { const P = g.people, n = P.length, k = Math.min(1, dt * 14); for (let i = 0; i < n; i++) { const a = P[i]; for (let j = i + 1; j < n; j++) { const b = P[j], dx = b.x - a.x, dz = b.z - a.z; if (dx > .5 || dx < -.5 || dz > .5 || dz < -.5) continue; const d = Math.hypot(dx, dz) || .01; if (d < .5) { const s = (.5 - d) * .5 * k / d; a.x -= dx * s; a.z -= dz * s; b.x += dx * s; b.z += dz * s; } } } for (const p of P) walls(p); }
    function fires(dt) { for (let i = g.fires.length - 1; i >= 0; i--) { const f = g.fires[i]; if (f.k <= 0) { g.fires.splice(i, 1); g.heart = clamp(g.heart + .03, 0, 1); say('out', { x: f.x, z: f.z }); continue; } if (g.teach) { f.k = Math.min(.8, f.k + dt * .05); continue; } f.k = Math.min(1, f.k + dt * .062); if (f.k >= 1) f.hot += dt; if (f.k > .55 && (f.next -= dt) < 0) { f.next = roll(8, 12); const l = standing().filter(j => j !== f.i && near(home(j), f) < 4.6 && !g.fires.some(o => o.i === j)); if (l.length) ignite(l[Math.floor(rnd() * l.length)]); } if (f.hot > 5) { g.fires.splice(i, 1); g.burnt.add(f.i); g.building = 0; g.heart = clamp(g.heart - .05, 0, 1); say('burnt', { x: f.x, z: f.z }); } } }
    // Raiders want the grain, and the way back to their boat. Whoever is in the way is fought.
    function fight(dt) {
        for (let i = g.raiders.length - 1; i >= 0; i--) {
            const o = g.raiders[i]; if (o.dead) { g.raiders.splice(i, 1); continue; } const foe = nearest(g.people, o, 1.35); if (foe) { o.dir = Math.atan2(foe.x - o.x, foe.z - o.z); o.v = 0; o.hit = g.t; foe.hp -= dt * .21; if (foe.hp <= 0) fall(foe); if (!o.sack) continue; }
            if (o.sack) { if (go(o, -7.6, o.bz, 3.3, dt)) { g.raiders.splice(i, 1); say('robbed', { n: o.sack }); } } else if (go(o, STORE.x + o.ox, STORE.z + o.oz, 3.1, dt) || near(o, STORE) < 1.9) { o.v = 0; if ((o.wait -= dt) < 0) { o.sack = Math.min(4, g.food); g.food -= o.sack; say('steal', { x: o.x, z: o.z }); if (rnd() < .18) { const l = standing(); if (l.length) ignite(l.sort((a, b) => near(home(a), o) - near(home(b), o))[0]); } } }
            const f = { x: o.x, z: o.z }; walls(f); o.x = f.x; o.z = f.z;
        }
    }
    function arrive(dt) {
        for (let i = g.boats.length - 1; i >= 0; i--) { const b = g.boats[i]; if ((b.left -= dt) > 0) continue; g.boats.splice(i, 1); for (let k = 0; k < b.n; k++) g.raiders.push({ id: ids++, x: -7.4, z: clamp(b.z + (k % 5 - 2) * .6, -6.5, 6.5), dir: 1.57, hp: 1, wait: .9, ox: roll(-1.5, 1.5), oz: roll(-1.5, -1.2), bz: b.z, v: 0 }); say('landed', { z: b.z, n: b.n }); }
        const s = g.siege; if (s) { if (!s.here) { if ((s.left -= dt) < 0) { s.here = true; say('atgate', {}); } } else { s.hold -= dt * (g.open ? 9 : 1); if (s.hold <= 0) { g.siege = null; if (!g.open) { g.open = true; say('gate', { open: true, broken: true }); } for (let k = 0; k < s.n; k++) g.raiders.push({ id: ids++, x: 17.6, z: (k % 7 - 3) * .5, dir: -1.57, hp: 1, wait: .9, ox: roll(1.2, 1.6), oz: roll(-1.5, 1), bz: roll(-4, 4), v: 0 }); say('landed', { z: 0, n: s.n, gate: true }); } } }
    }
    function fields(dt, run) { for (const f of g.fields) if (!f.ripe && (run || f.k < .97)) { f.k = Math.min(1, f.k + dt * .058); if (f.k >= 1) { f.ripe = true; say('ripe', { x: f.x, z: f.z }); } } }
    // Strangers wait before the gate. Is it open, they come in after a while and belong to us. Is it shut, they go away.
    function guests(dt) { for (let i = g.guests.length - 1; i >= 0; i--) { const o = g.guests[i]; o.out = true; if (o.st === 'come') { if (go(o, o.gx, o.gz, 2.6, dt)) { o.v = 0; o.dir = -1.57; } if ((o.wait -= dt) < 0) { if (g.open) { o.st = 'in'; } else if (o.wait < -7) { o.st = 'away'; g.sent++; g.heart = clamp(g.heart - .008, 0, 1); } } } else if (o.st === 'in') { if (!g.open && o.x > 18.8) { o.st = 'come'; o.wait = 0; } else if (go(o, 16.6, o.gz * .4, 3, dt)) { g.guests.splice(i, 1); const p = add(o.x, o.z, { id: o.id, brave: rnd() * .7, wait: .3 }); p.new = true; g.taken++; say('welcome', { x: o.x, z: o.z }); } } else if (go(o, 32, o.gz * 3, 2, dt)) g.guests.splice(i, 1); } }
    function eat(dt) { const n = g.people.length, guards = g.people.reduce((k, p) => k + p.guard, 0), idle = g.people.reduce((k, p) => k + (p.st === 'idle' && !p.guard), 0); g.food += dt * (idle * .0115 + (g.open ? .16 : 0) - (n + guards * .7) * .020); if (g.food < 0) { g.food = 0; g.heart = clamp(g.heart - dt * .02, 0, 1); if ((hungry += dt) > 2.6) { hungry = 0; const p = g.people.find(p => p.st === 'idle') || g.people[0]; if (p) { fall(p); say('hungry', { x: p.x, z: p.z }); } } } else hungry = 0; g.heart = clamp(g.heart - dt * .0011, 0, 1); }
    function end(how) { g.over = { how, ...g.sum() }; say('end', { how }); }
    // What they have become: what they did most, counted in the time that many hands have spent on it.
    g.sum = () => { const d = g.did, all = { stores: d.farm * .10, houses: d.houses * 18, spears: d.drill * .30 + d.fight * .12, dance: d.dance * .30 }, most = Object.keys(all).sort((a, b) => all[b] - all[a]); return { kind: all[most[0]] < 25 ? 'nobody' : all[most[0]] < all[most[1]] * 1.08 ? 'even' : most[0], people: g.people.length, guards: g.people.filter(p => p.guard).length, lost: g.lost, taken: g.taken, sent: g.sent, homes: standing().length, food: Math.round(g.food), all }; };
    g.touch = 0; g.count = 0; g.press = () => { g.touch++; g.held = 0; g.count = 0; };
    g.tapGate = () => { g.open = !g.open; say('gate', { open: g.open }); };
    // What calls for help, the worst first: the picture hangs a sign over it.
    g.wants = () => { const l = []; for (const o of g.boats) l.push({ kind: 'raid', x: -7.4, z: o.z, k: 3 }); if (g.raiders.length) { const o = g.raiders.reduce((a, b) => ({ x: a.x + b.x, z: a.z + b.z }), { x: 0, z: 0 }); l.push({ kind: 'raid', x: o.x / g.raiders.length, z: o.z / g.raiders.length, k: 3, on: true }); } if (g.siege) l.push({ kind: 'siege', ...GATE, k: 3 }); for (const f of g.fires) l.push({ kind: 'fire', x: f.x, z: f.z, k: 2 + f.k }); if (g.guests.some(o => o.st === 'come')) l.push({ kind: 'guests', ...GATE, k: 1.6 }); for (const f of g.fields) if (f.ripe) l.push({ kind: 'ripe', x: f.x, z: f.z, k: g.food < 12 ? 2.6 : 1.2 }); if (g.heart < .42) l.push({ kind: 'heart', ...TEMPLE, k: 1.8 }); if (g.food < 6 && !g.fields.some(f => f.ripe)) l.push({ kind: 'hunger', ...FIELDS[0], k: 2.4 }); return l.sort((a, b) => b.k - a.k); };
    g.step = step; g.standing = standing; return g;
}
