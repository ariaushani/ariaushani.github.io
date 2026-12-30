// The stars and worlds of Landfall. Those of the Sun are painted from what is known; the planets of the other stars are real, too, but nobody has seen them: their looks are made up.
// r: size on the map (not to scale). style, a, b, seed: how it is painted, see squares.js. n: how many places there are to build on. good: what it is best for. age: from which age on one can go there. own: who lives there at first, hold: how strongly.
const c = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
export const STARS = [
    { id: 'sun', name: 'The Sun', x: 14, y: 50, age: 1, color: c('#FFDB8C'), r: 2.5, worlds: [
        { id: 'mercury', name: 'Mercury', r: .62, n: 5, good: 'power', age: 2, style: 0, a: c('#A89A8C'), b: c('#6E645C'), fact: 'The sun shines seven times as strongly here as on Earth.' },
        { id: 'venus', name: 'Venus', r: .95, n: 6, good: 'power', age: 2, style: 1, a: c('#EBD9A8'), b: c('#C99F5E'), fact: 'High in its clouds it is as warm as at home.' },
        { id: 'earth', name: 'Earth', r: 1, n: 8, good: 'city', age: 1, own: 1, home: true, style: 2, a: c('#6FA35A'), b: c('#1C4E8C'), at: [[40.5, -76], [48.5, 8], [-15, -50], [24, 79], [5, 20], [60, 105], [-25, 134], [52, -112]], fact: 'Home.' },
        { id: 'moon', name: 'Moon', of: 'earth', r: .5, n: 5, good: 'ships', age: 1, style: 3, a: c('#C9C6C0'), b: c('#7F7D7A'), fact: 'Little gravity: ships start easily from here.' },
        { id: 'mars', name: 'Mars', r: .78, n: 7, good: 'city', age: 2, lives: true, style: 4, a: c('#D2754A'), b: c('#8E4A34'), fact: 'A day is 24 hours and 39 minutes long.' },
        { id: 'ceres', name: 'Ceres', r: .52, n: 5, good: 'ships', age: 2, style: 5, seed: .8, a: c('#9C9890'), b: c('#5C5A56'), fact: 'The largest of the asteroids. Its bright spots are salt.' },
        { id: 'jupiter', name: 'Jupiter', r: 2.3, giant: true, style: 6, a: c('#EADBC0'), b: c('#B07A52'), fact: 'Nobody can land here. Its moons are another matter.' },
        { id: 'io', name: 'Io', of: 'jupiter', r: .52, n: 5, good: 'power', age: 2, style: 9, a: c('#E6CF6A'), b: c('#C98A3C'), fact: 'Hundreds of volcanoes: heat for any power station.' },
        { id: 'europa', name: 'Europa', of: 'jupiter', r: .5, n: 5, good: 'city', age: 2, style: 10, a: c('#E9E4DA'), b: c('#A9754F'), fact: 'Under the ice lies more water than in all our oceans.' },
        { id: 'ganymede', name: 'Ganymede', of: 'jupiter', r: .6, n: 6, good: 'ships', age: 2, style: 11, a: c('#B9AE9E'), b: c('#75695C'), fact: 'The largest moon there is, larger than Mercury.' },
        { id: 'saturn', name: 'Saturn', r: 1.9, giant: true, ring: 1, style: 7, a: c('#E8D6A6'), b: c('#C2A271'), fact: 'Its rings are nearly all ice.' },
        { id: 'enceladus', name: 'Enceladus', of: 'saturn', r: .44, n: 5, good: 'city', age: 2, hold: 0.5, own: 2, style: 14, a: c('#F1F4F6'), b: c('#7FC0D8'), fact: 'It sprays water into space.' },
        { id: 'titan', name: 'Titan', of: 'saturn', r: .6, n: 6, good: 'ships', age: 2, hold: 0.8, own: 2, style: 13, a: c('#E0A64B'), b: c('#B67A30'), fact: 'Lakes of methane: fuel for as many ships as one likes.' },
        { id: 'neptune', name: 'Neptune', r: 1.5, giant: true, style: 8, seed: .7, a: c('#4A78D8'), b: c('#DCE8FA'), fact: 'The fastest winds known blow here.' },
        { id: 'triton', name: 'Triton', of: 'neptune', r: .54, n: 5, good: 'ships', age: 2, hold: 1.1, own: 2, style: 15, seed: .3, a: c('#E6DAD0'), b: c('#B49A8C'), fact: 'It goes round its planet backwards.' },
        { id: 'pluto', name: 'Pluto', r: .56, n: 5, good: 'power', age: 2, hold: 1.5, own: 2, style: 15, seed: .62, a: c('#E3D2BC'), b: c('#7A4A36'), fact: 'Its bright heart is a plain of frozen nitrogen.' }] },
    { id: 'proxima', name: 'Proxima', x: 21, y: 45, age: 3, color: c('#FF8A5C'), r: 1.7, worlds: [
        { id: 'proximab', name: 'Proxima b', r: 1, n: 6, good: 'city', lives: true, style: 16, seed: .21, a: c('#8A6A4C'), b: c('#22507E'), fact: 'The nearest planet of another star, 4.2 light years away.' },
        { id: 'proximad', name: 'Proxima d', r: .66, n: 5, good: 'power', style: 0, seed: .4, a: c('#B07A5C'), b: c('#6E4030'), fact: 'A year here lasts five days.' }] },
    { id: 'barnard', name: 'Barnard', x: 7, y: 43, age: 3, color: c('#FF9468'), r: 1.6, worlds: [
        { id: 'barnardb', name: 'Barnard b', r: .72, n: 6, good: 'ships', style: 17, seed: .5, a: c('#5C4A48'), b: c('#FF6A2A'), fact: 'Found in 2024, six light years from home.' }] },
    { id: 'ross', name: 'Ross 128', x: 27, y: 53, age: 3, color: c('#FF8052'), r: 1.6, worlds: [
        { id: 'rossb', name: 'Ross 128 b', r: 1.05, n: 6, good: 'city', hold: 0.6, own: 3, lives: true, style: 16, seed: .63, a: c('#6E7A52'), b: c('#2C6A6E'), fact: 'Eleven light years away, round a quiet red star.' }] },
    { id: 'teegarden', name: 'Teegarden', x: 24, y: 63, age: 3, color: c('#FF7448'), r: 1.5, worlds: [
        { id: 'teeb', name: 'Teegarden b', r: 1, n: 6, good: 'city', hold: 0.8, own: 3, lives: true, style: 16, seed: .37, a: c('#5E8A58'), b: c('#274E86'), fact: 'One of the planets most like our own.' },
        { id: 'teec', name: 'Teegarden c', r: .9, n: 5, good: 'ships', hold: 0.9, own: 3, style: 10, seed: .7, a: c('#D9E4EC'), b: c('#6E8FA8'), fact: 'Cold, twelve light years from home.' }] },
    { id: 'tauceti', name: 'Tau Ceti', x: 9, y: 66, age: 3, color: c('#FFE2A0'), r: 2.1, worlds: [
        { id: 'taue', name: 'Tau Ceti e', r: 1.2, n: 7, good: 'power', hold: 1.4, own: 3, style: 17, seed: .15, a: c('#7A4A3A'), b: c('#FF8A3A'), fact: 'Its star is much like our Sun.' },
        { id: 'tauf', name: 'Tau Ceti f', r: 1.25, n: 7, good: 'city', hold: 1.1, own: 3, lives: true, style: 16, seed: .82, a: c('#7A6AA0'), b: c('#3A2E66'), fact: 'Whether it exists is not yet certain.' }] },
    { id: 'trappist', name: 'Trappist-1', x: -4, y: 57, age: 3, color: c('#FF6A42'), r: 1.4, worlds: [
        { id: 'trape', name: 'Trappist e', r: .92, n: 6, good: 'city', hold: 0.9, own: 4, lives: true, style: 16, seed: .48, a: c('#4E8A86'), b: c('#1E3E70'), fact: 'One of seven rocky planets round the same small star.' },
        { id: 'trapf', name: 'Trappist f', r: 1, n: 6, good: 'ships', hold: 1.1, own: 4, style: 10, seed: .2, a: c('#C8DCF0'), b: c('#4E78B0'), fact: 'From here one sees its neighbors as large as our Moon.' },
        { id: 'trapg', name: 'Trappist g', r: 1.05, n: 6, good: 'power', hold: 1.4, own: 4, style: 14, seed: .55, a: c('#DDE9F4'), b: c('#5E9AD0'), fact: 'Forty light years from home.' }] },
    { id: 'toi', name: 'TOI-700', x: 47, y: 30, age: 4, color: c('#FFA070'), r: 1.8, worlds: [{ id: 'toid', name: 'TOI-700 d', r: 1.05, n: 7, good: 'city', lives: true, style: 16, seed: .91, a: c('#A08A50'), b: c('#2E6A8A'), fact: 'As large as the Earth, a hundred light years away.' }] },
    { id: 'lhs', name: 'LHS 1140', x: -38, y: 48, age: 4, color: c('#FF8050'), r: 1.7, worlds: [{ id: 'lhsb', name: 'LHS 1140 b', r: 1.3, n: 7, good: 'power', style: 14, seed: .35, a: c('#E6EEF4'), b: c('#4AA0C8'), fact: 'It may be a ball of ice with one round sea.' }] },
    { id: 'k186', name: 'Kepler-186', x: -62, y: 12, age: 4, color: c('#FF9060'), r: 1.8, worlds: [{ id: 'k186f', name: 'Kepler-186 f', r: 1.1, n: 7, good: 'ships', hold: 0.8, own: 4, lives: true, style: 16, seed: .72, a: c('#9A5A40'), b: c('#36506E'), fact: 'The first planet of the size of Earth found in a mild orbit.' }] },
    { id: 'k452', name: 'Kepler-452', x: -48, y: -36, age: 4, color: c('#FFE8B4'), r: 2.3, worlds: [{ id: 'k452b', name: 'Kepler-452 b', r: 1.35, n: 7, good: 'city', hold: 1.1, own: 4, lives: true, style: 16, seed: .11, a: c('#7A8A4A'), b: c('#24588C'), fact: 'Its year has 385 days.' }] },
    { id: 'k218', name: 'K2-18', x: 66, y: -8, age: 4, color: c('#FF9A68'), r: 1.8, worlds: [{ id: 'k218b', name: 'K2-18 b', r: 1.4, n: 7, good: 'city', hold: 0.9, own: 3, style: 13, seed: .3, a: c('#7ACFC0'), b: c('#3A8A98'), fact: 'Thick air full of hydrogen.' }] },
    { id: 'k442', name: 'Kepler-442', x: 40, y: -52, age: 4, color: c('#FFB07A'), r: 2, worlds: [{ id: 'k442b', name: 'Kepler-442 b', r: 1.15, n: 7, good: 'power', hold: 1, own: 5, style: 18, seed: .4, a: c('#8C8478'), b: c('#FFB040'), fact: 'A thousand light years from home.' }] },
    { id: 'k62', name: 'Kepler-62', x: -8, y: -66, age: 4, color: c('#FFC890'), r: 2, worlds: [
        { id: 'k62e', name: 'Kepler-62 e', r: 1.2, n: 7, good: 'ships', hold: 1.1, own: 5, style: 18, seed: .8, a: c('#7E7C84'), b: c('#FFA030'), fact: 'Perhaps once all ocean. Now it is one great factory.' },
        { id: 'k62f', name: 'Kepler-62 f', r: 1.1, n: 7, good: 'city', hold: 1.25, own: 5, style: 18, seed: .2, a: c('#949088'), b: c('#FFC060'), fact: 'A city from pole to pole.' }] },
    { id: 'core', name: 'The Core', x: 0, y: 0, age: 4, hole: true, color: c('#FFC070'), r: 2.6, worlds: [{ id: 'throne', name: 'The Core', r: 1.5, n: 10, good: 'power', hold: 2.4, own: 5, style: 18, seed: .55, a: c('#5E5A62'), b: c('#FF9020'), fact: 'It circles a black hole as heavy as four million suns.' }] }
];
export const starOf = Object.fromEntries(STARS.map(s => [s.id, s])), WORLDS = STARS.flatMap(s => s.worlds), byId = Object.fromEntries(WORLDS.map(w => [w.id, w])), LAND = WORLDS.filter(w => !w.giant);
// Where they go round: orbits far enough from each other that nothing ever touches, moons included.
for (const s of STARS) { let R = s.r + (s.id === 'sun' ? 1.6 : 2.4), last = 0; s.worlds.forEach((w, i) => { w.star = s; w.age ||= s.age; w.seed ??= .3; w.i = i; w.wide = w.r * (w.ring === 1 ? 2.3 : 1); if (w.of) { const p = byId[w.of]; p.moons ||= []; w.R = (p.moons.at(-1) ? p.moons.at(-1).R + p.moons.at(-1).r : p.wide) + 1.0 + w.r; p.moons.push(w); w.turn = .11 / Math.sqrt(p.moons.length); w.at0 = p.moons.length * 2.3 + i; } else { R += last + w.wide + 1.7; last = w.wide; w.R = R; w.turn = .075 * (6 / R) ** 1.2; w.at0 = i * 2.4 + 1; } }); s.size = R + last; s.near = s.worlds.filter(w => !w.giant); }
// Places to build on, spread evenly over the globe: directions. The Earth has its own, on land.
export const siteAt = (la, lo) => { la *= Math.PI / 180; lo *= Math.PI / 180; return [Math.cos(la) * Math.cos(lo), -Math.cos(la) * Math.sin(lo), Math.sin(la)]; };
for (const w of LAND) w.sites = w.at ? w.at.map(p => siteAt(...p)) : Array.from({ length: w.n }, (_, k) => { const z = .82 * (1 - 2 * (k + .5) / w.n) * 1.05, a = k * 2.39996 + w.seed * 9, q = Math.sqrt(1 - z * z); return [Math.cos(a) * q, Math.sin(a) * q, z]; });
