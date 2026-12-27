// What can be built, and putting it on the ground: a ghost to push about, "Put it here", and "Choose a good place for me".
import { BUILDS, OPENS, TECHS } from '../data/index.js';
import { span } from '../sim/core.js';
import { build, buildTime, crews, elder, fits, newest, open as openKind, shut, siteFor, siteProblem, sites, spotsFor, neighbours, nextTo, besideOf, weigh } from '../sim/town.js';
import { around as ringed } from '../sim/homelands.js';
import { goals } from '../sim/story.js';
import { bestOf, stepsOf, wayTo } from '../sim/advice.js';
import { never, opener, path } from '../sim/research.js';
import { attr, block, button, count, deed, each, icon, lower, make, mark, panel, picture, price, share, show, signed, text, upper, whys } from './dom.js';
import { crowd, doing, doings } from './place.js';

const GROUPS = [['Homes', ['hearth', 'home']], ['Food', ['forage', 'fish', 'hunt', 'farm', 'herds', 'larder', 'harbour', 'bake']], ['Wood, stone and what is made of them', ['wood', 'stone', 'clay', 'vein', 'metal', 'kiln', 'weave', 'mill', 'saw', 'forge', 'factory', 'machine', 'powder', 'well', 'oil', 'refine', 'chips', 'isotope', 'ice', 'ore', 'heliumdust', 'craft']], ['Stores and tools', ['store', 'tools', 'ember']], ['Thinking, health and spirits', ['learn', 'press', 'health', 'faith', 'fun', 'culture', 'park', 'union', 'air', 'airworks', 'council']], ['Trade and travel', ['market', 'carts', 'port', 'rail', 'metro']], ['Power', ['power', 'nuclear']], ['Safety', ['watch', 'guard', 'wall', 'silo']], ['Space', ['launch', 'rockets', 'control', 'dish', 'crew', 'space', 'pad']], ['Great works', ['wonder', 'landmark']]];
const groupOf = B => GROUPS.find(g => g[1].includes(B.line))?.[0] || 'More';

panel('build', {
    title: 'Build', icon: 'build', view: 'town',
    open(box, app, what) {
        let one = BUILDS[what?.build] ? what.build : null, group = what?.line || null, drawn = null, parts = {};
        const spare = s => { const T = app.town, n = sites(T).length, all = crews(s); return n < all ? `${count(all - n, 'crew of builders is', 'crews of builders are')} free.` : `All ${count(all, 'crew')} of builders are busy. New work waits its turn.`; };
        const choose = kind => { one = kind; drawn = null; box.scrollTop = 0; refresh(app.s); };
        function list(s) {
            drawn = 'list'; box.replaceChildren(); app.head({}); const free = make('p', 'muted'), wish = make('ul', 'list'), wishBox = block('For your goals', wish), all = make('div', 'stack'), later = make('ul', 'list'), laterBox = block('Later, with new ideas', later); parts = { free, wish, wishBox, all, later, laterBox }; box.append(free, wishBox, all, laterBox); void s;
        }
        const row = kind => { const B = BUILDS[kind], b = make('b', '', B.name), t = make('small'), c = price(app), n = make('span', 'tag'); return { el: make('li', '', button('item', [picture(kind, 48), make('span', 'words', make('span', 'row', b, n), t, c.el), make('span', 'go', icon('back'))], () => choose(kind))), t, c, n, kind }; };
        const fill = (r, kind) => { const s = app.s, T = app.town, B = BUILDS[kind], have = T.places.filter(p => p.kind === kind).length, facts = doing(s, kind); text(r.t, B.homes && !elder(s, T, kind) && crowd(s, T) ? 'Homes enough for now' : facts.slice(0, B.slots ? 1 : 2).map(f => f[1]).join('. ')); r.c.refresh(wayTo(s, T, kind).cost); text(r.n, have ? `you have ${have}` : B.own ? 'only yours' : B.land ? 'only here' : ''); show(r.n, have || B.own || B.land); mark(r.el, 'can', app.can(wayTo(s, T, kind).cmd).ok); };
        function detail(s) {
            const B = BUILDS[one]; drawn = one; box.replaceChildren(); app.head({ title: B.name, back: true }); const old = elder(s, app.town, one), cost = price(app), note = make('p', 'muted'), ul = whys(app); parts = { cost, note, old, ul };
            box.append(make('div', 'intro', picture(one, 72), make('p', '', B.says)), make('ul', 'does', ...doings([...doing(s, one), ...(B.homes && crowd(s, app.town) ? [['warn', crowd(s, app.town)]] : [])])));
            if (!openKind(s, one)) { parts.locked = true; const no = shut(s, one) || OPENS[one] && never(s, OPENS[one][0]); if (no) { box.append(block('Not for you', make('p', '', no))); return; } const idea = opener(s, one) || OPENS[one]?.[0]; const far = idea && TECHS[idea].age <= s.age ? path(s, idea).length : 0; box.append(block('Not yet', make('p', '', idea ? `Your people need to know: ${lower(TECHS[idea].name)}.${far > 1 ? ` There ${far === 2 ? 'is one idea' : `are ${far - 1} ideas`} to learn before it.` : ''}` : 'Your people do not know how to build this yet.'), idea ? button('btn', 'See the idea', () => app.go({ tech: idea })) : null)); return; }
            box.append(cost.el, note); if (old) { const name = lower(build(old).name), d = parts.d = deed(app, { label: `Turn the ${name} into it`, command: () => ({ do: 'upgrade', place: old.id, to: one }), then: () => app.close() }); box.append(make('p', '', `It takes the place of the ${name} you have, and you need no second one.`), d.el, button('link', `Show the ${name}`, () => app.go({ place: old.id }))); return; }
            const kind = one, d = parts.d = deed(app, { label: B.ring ? 'Build it round the town' : 'Choose where', command: () => ({ do: 'build', kind }), instead: B.ring ? null : () => app.shell.startPlacing(kind), then: () => app.close() }); mark(d.el, 'main', true); d.el.prepend(cost.el); box.append(d.el);
        }
        function refresh(s) {
            const T = app.town; if (one ? drawn !== one : drawn !== 'list') one ? detail(s) : list(s);
            if (one) { const known = openKind(s, one); if (known === !!parts.locked || elder(s, T, one)?.id !== parts.old?.id) { drawn = null; return refresh(s); } parts.cost.refresh(wayTo(s, T, one).cost); text(parts.note, `Takes ${span(buildTime(s, one))} to build. ${spare(s)}`); parts.d?.refresh(); return; }
            text(parts.free, spare(s)); const mine = Object.values(BUILDS).filter(B => openKind(s, B.id) && newest(s, B.id) === B.id && !(B.unique && T.places.some(p => p.kind === B.id || p.next?.kind === B.id)) && fits(B, T)), wishes = []; for (const g of goals(s)) if (!g.done) { const S = stepsList(s, g); for (const k of S) if (mine.some(B => B.id === k) && !wishes.includes(k)) wishes.push(k); } show(parts.wishBox, wishes.length); each(parts.wish, wishes, k => k, row, fill);
            const by = new Map(GROUPS.map(g => [g[0], []])); by.set('More', []); for (const B of mine) by.get(groupOf(B)).push(B.id); each(parts.all, [...by].filter(g => g[1].length), g => g[0], ([name]) => { const ul = make('ul', 'list'), el = block(name, ul); return { el, ul }; }, (r, [name, kinds]) => { each(r.ul, kinds.sort((a, b) => BUILDS[b].age - BUILDS[a].age), k => k, row, fill); if (group && GROUPS.find(g => g[0] === name)?.[1].includes(group)) { group = null; mark(r.el, 'lit', true); r.el.scrollIntoView({ block: 'nearest' }); } });
            const later = Object.values(BUILDS).filter(B => !B.wild && B.age === s.age && fits(B, app.town) && !openKind(s, B.id) && !shut(s, B.id) && opener(s, B.id)); show(parts.laterBox, later.length); each(parts.later, later, B => B.id, B => make('li', '', button('item', [picture(B.id, 40), make('span', 'words', make('b', '', B.name), make('small', '', `${B.own ? 'Only yours. ' : ''}Idea: ${lower(TECHS[opener(s, B.id)].name)}`)), icon('lock')], () => choose(B.id))), () => {});
        }
        return { refresh, back() { if (!one) return false; one = null; drawn = null; return true; }, follow(w) { if (BUILDS[w?.build]) { one = w.build; drawn = null; box.scrollTop = 0; } else if (w?.line) { one = null; group = w.line; drawn = null; } }, here: () => one ? { build: one } : null };
    }
});
const stepsList = (s, g) => { const out = []; for (const x of stepsOf(s, g)) if (!x.done && (x.show?.build || x.show?.upgrade)) out.push(x.show.build || x.show.upgrade); if (g.show?.build) out.push(g.show.build); if (g.show?.upgrade) out.push(g.show.upgrade); if (g.show?.line === 'home') { const k = bestOf(s, 'home'); if (k) out.push(k); } return out; };

/* ---------- putting it on the ground ---------- */

export function placing(app) {
    const shell = app.shell, name = make('b'), says = make('small'), put = button('btn', 'Put it here', () => place()), good = button('btn quiet', 'Choose a good place for me', () => { const at = siteFor(app.s, app.town, P.kind); if (at) { set(at.x, at.z); look(); } else app.tell('There is no free place for it nearby.', { icon: 'lock' }); }), spin = button('icon-btn', icon('turn'), () => { P.turn = (P.turn + 1) % 4; draw(); }, 'Turn it'), off = button('icon-btn', icon('close'), () => shell.endPlacing(true), 'Cancel');
    const bar = make('section', '', make('div', 'line', make('span', 'slot'), make('span', 'words', name, says), spin, off), make('div', 'keys', put, good)); bar.id = 'placer'; bar.hidden = true; bar.setAttribute('aria-label', 'Choose where to build'); says.setAttribute('role', 'status'); document.getElementById('hud').append(bar); shell.bar = bar; let P = null;
    const set = (x, z) => { const [w, d] = BUILDS[P.kind].size; P.x = Math.min(71 - w, Math.max(1, Math.round(x))); P.z = Math.min(71 - d, Math.max(1, Math.round(z))); if (BUILDS[P.kind].on) snap(); draw(); };
    // Things that stand on a certain spot jump from one such spot to the next.
    const snap = () => { const spots = spotsFor(app.s, app.town, P.kind).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)); if (spots[0]) { P.x = spots[0].x; P.z = spots[0].z; } };
    const look = () => app.view?.focus?.({ cell: [P.x, P.z] });
    function draw() { const B = BUILDS[P.kind], no = siteProblem(app.s, app.town, P.kind, P.x, P.z), can = app.can({ do: 'build', kind: P.kind }); P.ok = !no && can.ok; const here = no ? null : around(); P.marks = here?.marks || []; text(says, no || (can.ok ? here.says : can.why[0].text)); mark(says, 'bad', !P.ok); mark(says, 'good', P.ok && here.sum > 0); attr(put, 'aria-disabled', P.ok ? null : 'true'); app.view?.ghost?.({ kind: P.kind, x: P.x, z: P.z, turn: P.turn, ok: P.ok }); }
    // What the neighbours would do for it here, and it for them: a sentence, and a sign over each of them.
    function around() {
        const T = app.town, own = neighbours(T, P), marks = nextTo(T, P), much = m => m.by ? share(m.by) : `${signed(m.feel)} spirits`, out = own.map(n => `${n.by + n.feel > 0 ? 'Close' : 'Too close'} to ${n.name}: ${much(n)}.`), same = new Map(); for (const m of marks) { const k = `${build(m.place).name} beside it: ${much(m)}.`; same.set(k, (same.get(k) || 0) + 1); }
        for (const [k, n] of same) out.push(n > 1 ? `${n} × ${k}` : k); if (BUILDS[P.kind].radius) { const n = ringed(app.s, P); out.push(`Inside: ${count(n.inside, 'building')}. Outside: ${count(n.outside, 'place')} of work.`); } const sum = own.reduce((n, x) => n + weigh(x), 0) + marks.reduce((n, x) => n + weigh(x, true), 0), wants = !out.length && besideOf(P.kind).own.find(r => r.by + r.feel > 0);
        return { sum, says: out.join(' ') || (wants ? `It can stand here. ${upper(wants.name)} beside it would help.` : 'It can stand here.'), marks: marks.map(m => ({ p: m.place, says: m.by ? share(m.by) : signed(m.feel), good: m.by + m.feel > 0 })) };
    }
    function place() { if (!P.ok) { app.shell.say(says.textContent); says.classList.remove('nudge'); void says.offsetWidth; says.classList.add('nudge'); return; } const { kind, x, z, turn } = P, r = app.act({ do: 'build', kind, x, z, turn }); if (r.ok) { shell.endPlacing(); app.tell(`${BUILDS[kind].name}: ${sites(app.town).length > crews(app.s) ? 'it waits until a crew of builders is free.' : `the builders have begun. Ready in about ${span(buildTime(app.s, kind))}.`}`, { icon: 'build' }); } }
    shell.startPlacing = kind => { const at = siteFor(app.s, app.town, kind); shell.close(); if (app.picture !== 'town') app.look('town'); P = { kind, x: 36, z: 42, turn: 0, ok: false }; shell.placing = P; text(name, BUILDS[kind].name); bar.querySelector('.slot').replaceChildren(picture(kind, 40)); show(spin, BUILDS[kind].size[0] === BUILDS[kind].size[1] && !BUILDS[kind].shore); bar.hidden = false; shell.refresh(true); shell.measure(); if (at) set(at.x, at.z); else draw(); look(); put.focus({ preventScroll: true }); };
    shell.endPlacing = again => { if (!P) return; const kind = P.kind; P = null; shell.placing = null; bar.hidden = true; app.view?.ghost?.(null); shell.refresh(true); shell.measure(); if (again) shell.open('build', { build: kind }); };
    // For the finger, the mouse and the arrow keys.
    shell.placer = { get on() { return !!P; }, over(cell) { if (!P || !cell) return false; const [w, d] = BUILDS[P.kind].size, k = 1; return cell[0] >= P.x - k && cell[1] >= P.z - k && cell[0] < P.x + w + k && cell[1] < P.z + d + k; }, at: () => [P.x, P.z], to: (x, z) => { if (P && (x !== P.x || z !== P.z)) set(x, z); }, centre(cell) { const [w, d] = BUILDS[P.kind].size; set(cell[0] - Math.floor((w - 1) / 2), cell[1] - Math.floor((d - 1) / 2)); }, step(dx, dz) { set(P.x + dx, P.z + dz); look(); }, put: place, stop: () => shell.endPlacing(true), refresh() { if (P) draw(); } };
}
