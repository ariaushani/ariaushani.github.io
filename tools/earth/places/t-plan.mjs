import { planCity, radiusOf } from '/home/user/ariaushani.github.io/play/earth/places-plan.js';
import { writeFileSync } from 'node:fs';
const cases = [['London', 'gb', 5, 68, 3100], ['New York', 'us', 5, 335, 27000], ['Cairo', 'eg', 5, 110, 400], ['Kyiv', 'ua', 4, 38, 180], ['Singapore', 'sg', 4, 6, 500], ['Lyon', 'fr', 2, 68, 3000], ['Lagos', 'ng', 4, 220, 400], ['Osaka', 'jp', 5, 124, 4200], ['Des Moines', 'us', 2, 335, 27000]], out = [];
cases.forEach(([name, iso2, size, pop, gdp], i) => {
    const t = performance.now(), city = { name, size }, g = planCity({ city, nation: { iso2, pop, gdp }, seed: 100 + i, radius: radiusOf(city), ground: (x, y) => ({ dry: !(name === 'New York' && x > 1.6 + .3 * Math.sin(y)), steep: 0, alt: 0 }), ways: [[[0, 0], [.6, 1], [1.4, 3], [2, 5]]], rivers: name === 'London' ? [{ line: [[-6, .3], [-2, -.2], [-.6, .3], [.4, -.4], [2, 0], [6, .2]], half: .12 }] : [], port: name === 'New York' ? { x: 1.7, y: .4, nx: 1, ny: 0 } : null }); let r, k = 0; while (!(r = g.next()).done) k++;
    const p = r.value, ms = performance.now() - t, uses = {}, kinds = {}; p.blocks.forEach(b => uses[b.use] = (uses[b.use] || 0) + 1); p.things.forEach(b => kinds[b.k] = (kinds[b.k] || 0) + 1);
    console.log(name, p.name, ms.toFixed(0) + 'ms', k, 'things', p.things.length, 'trees', p.trees.length, 'tallest', Math.max(...p.things.map(t => t.h)).toFixed(2), JSON.stringify(uses), JSON.stringify(kinds)); out.push({ name, ...p });
});
writeFileSync('out/plans.json', JSON.stringify(out));
