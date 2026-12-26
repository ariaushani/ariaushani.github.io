// Where the planets are, when the road between two of them is short, and who is on the way. A year of Earth takes 240 seconds here, and the others keep their real share of it.
//   placeOf(id, t) → { a: angle, r: 0–1 } round whatever it goes round · windowOf(s, from, to) → { open, left, best, extra } · shipsNow(s) → every ship under way, with k 0–1 · makeStars(seed) → the suns next door
import { BODIES } from '../data/bodies.js';

const YEAR = 240, { PI, sin, sqrt, floor, round, max, min, abs } = Math, TAU = PI * 2, START = { mercury: 1.1, venus: 4, earth: 0, mars: .9, belt: 2.4, jupiter: 1.3, saturn: 3.3, uranus: 5.2, neptune: 5.9, moon: .6, europa: 2 };
const lap = id => { const B = BODIES[id]; return id === 'moon' ? 75 : id === 'europa' ? 40 : YEAR * B.year / 365.25; };
export function placeOf(id, t) { const B = BODIES[id]; if (!B || id === 'sun') return { a: 0, r: 0 }; const a = (START[id] + TAU * t / lap(id)) % TAU; return { a, r: B.around === 'sun' ? (B.dist / 4515e6) ** .38 : .03 }; }

// The road is short when the other planet will be there just as the ship arrives. Outside of that time a ship may still go, but it takes more fuel.
const DEAR = { mars: .4, belt: .3, jupiter: .2 };
export function windowOf(s, from, to) {
    const A = BODIES[from], home = BODIES[to]?.around === 'sun' || to === 'sun' ? to : BODIES[to]?.around, B = BODIES[home]; if (!A || !B || home === from || from !== 'earth' && to !== 'earth' || !B.dist || home === 'sun') return { open: true, left: Infinity, best: 0, extra: 0 };
    const q = B.dist / A.dist, half = PI * (1 - ((1 + 1 / q) / 2) ** 1.5), want = (half % TAU + TAU) % TAU, p1 = lap(from), p2 = lap(home), each = 1 / abs(1 / p1 - 1 / p2), now = ((placeOf(home, s.t).a - placeOf(from, s.t).a) % TAU + TAU) % TAU, gone = ((now - want) % TAU + TAU) % TAU / TAU, best = gone * each, far = min(gone, 1 - gone), width = .13, open = far <= width;
    return { open, best: open ? 0 : best, left: open ? round(((gone <= width ? gone : gone - 1) + width) * each) : round((gone - width) * each), extra: open ? 0 : round(((far - width) / (.5 - width)) ** 1.3 * (DEAR[home] ?? .25) * 100) / 100, each };
}
export const shipsNow = s => (s.space?.ships || []).filter(q => s.t < q.t1).map(q => ({ ...q, k: max(0, min(1, (s.t - q.t0) / max(1, q.t1 - q.t0))) }));

// The suns next door: invented, but in the mixture that there really is: mostly small red ones.
const A1 = ['Al', 'Be', 'Ca', 'Do', 'El', 'Fa', 'Gi', 'Ha', 'Ir', 'Ka', 'Lu', 'Mi', 'No', 'Or', 'Pe', 'Ri', 'Sa', 'Ta', 'Ve', 'Zu'], A2 = ['ra', 'lo', 'mi', 'the', 'ne', 'ri', 'sta', 'vo', 'ke', 'du'], A3 = ['n', 'ra', 'x', 's', 'th', 'l', 'on', 'is', 'a', 'r'], P1 = ['Second Morning', 'Quiet Water', 'Long Shore', 'Greenlight', 'Thimble', 'Harbour', 'Blue Kettle', 'Windfall', 'Ember', 'Far Orchard', 'Hollow', 'Lantern', 'Slow River', 'Marble', 'New Leaf', 'Salt', 'Old Friend', 'Glass Sea', 'Pebble', 'Tall Grass'], KINDS = { red: ['eyeball', 'rock', 'ice', 'ocean', 'lava'], orange: ['ocean', 'desert', 'jungle', 'rock', 'gas'], yellow: ['ocean', 'gas', 'rock', 'jungle', 'desert'], white: ['desert', 'gas', 'lava', 'rock'], blue: ['lava', 'gas', 'rock'] };
export function makeStars(seed) {
    let n = seed * 7919 + 17; const roll = () => { n = (n * 16807 + 11) % 2147483647; return n / 2147483647; }, pick = l => l[floor(roll() * l.length)], used = new Set(), out = []; for (let i = 0; i < 9; i++) roll();
    for (let i = 0; i < 13; i++) { let name; do name = pick(A1) + pick(A2) + pick(A3); while (used.has(name)); used.add(name); const v = roll(), sun = i === 0 ? 'orange' : v < .55 ? 'red' : v < .75 ? 'orange' : v < .9 ? 'yellow' : v < .97 ? 'white' : 'blue', a = i * 2.39996 + roll() * .5, d = .22 + .75 * sqrt((i + .4) / 13), many = i === 0 ? 4 : 1 + floor(roll() * 4), planets = []; for (let k = 0; k < many; k++) { let title = pick(P1), more = 1; while (used.has(title)) title = `${title.replace(/ [IV]+$/, '')} ${['II', 'III', 'IV', 'V', 'VI'][more++ - 1] || 'X'.repeat(more - 5)}`; used.add(title); const kind = i === 0 && k === 1 ? 'ocean' : pick(KINDS[sun]); planets.push({ id: `s${i}p${k}`, name: title, kind, size: kind === 'gas' ? 4 + floor(roll() * 2) : 1 + floor(roll() * 3), ...(kind === 'gas' && roll() < .5 || roll() < .06 ? { ring: true } : {}), ...(roll() < .4 ? { moons: 1 + floor(roll() * 3) } : {}), seed: 1 + floor(roll() * 9999) }); }
        out.push({ id: `s${i}`, name, x: round(d * sin(a) * 1000) / 1000, y: round(d * sin(a + PI / 2) * 1000) / 1000, sun, planets }); } return out;
}
