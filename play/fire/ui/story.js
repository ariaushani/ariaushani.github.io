// The thread of the game on the page: all goals, things that happen and their answers, the scenes between chapters and ages, and the turn to a new age.
import { AGES, BUILDS, ENDINGS, GOODS, LEANINGS, WRITTEN, goodsOf, inAge } from '../data/index.js';
import { year } from '../sim/core.js';
import { headcount, home } from '../sim/town.js';
import { answers, chapter, chapters, showing, traditions, turnNeeds } from '../sim/story.js';
import { compass, howTo, stepsOf } from '../sim/advice.js';
import { UNITS } from '../data/units.js';
import { plain, told } from './plain.js';
import { add, block, button, count, deed, each, goodIcon, icon, lower, make, mark, meter, num, panel, refill, show, soon, text, uid } from './dom.js';

/* ---------- all goals on one page ---------- */

panel('story', {
    title: 'Goals', icon: 'story',
    open(box, app, what) {
        const name = make('h3', 'big'), says = make('p', 'muted'), list = make('ul', 'goals'), needs = make('ul', 'goals'), all = meter('The next age'), about = make('p', 'muted'), turn = button('btn', 'Begin a new age', () => app.shell.turn()), log = make('ul', 'log'), next = block('', about, all.el, needs, turn), title = next.insertBefore(make('h3', 'big'), next.firstChild), first = make('section', 'block first', name, says, list); box.append(first, next, block('Just now', log)); let lit = what?.near;
        const row = g => { const t = make('b'), why = make('small'), how = make('small', 'how'), bar = meter(g.text), steps = make('ol', 'steps'), go = button('btn quiet small', 'Show me', () => app.go(r.to)), r = { t, why, how, bar, steps, go, to: null, el: make('li', '', make('span', 'tick', icon('check')), make('div', 'words', t, why, bar.el, steps, how, go)) }; return r; };
        return { follow(w) { lit = w?.near; }, refresh(s) {
            const c = compass(s), ch = chapter(s), near = c.near?.g.id; text(name, ch ? `${ch.name}` : 'The chapters of this age are done'); text(says, ch?.text || (s.age < AGES.length ? 'What is left now is the turn to the next age.' : 'The story has been told. Your people live on.'));
            each(list, [...c.chapter].sort((a, b) => a.done - b.done || (b.id === near) - (a.id === near)), g => g.id, row, (r, g) => { const h = g.done ? null : howTo(s, g); mark(r.el, 'done', g.done); mark(r.el, 'near', g.id === near); text(r.t, g.text); text(r.why, g.why); show(r.why, !g.done); show(r.bar.el, !g.done && g.want > 1); r.bar.set(g.have / g.want); const st = g.done ? [] : stepsOf(s, g); show(r.steps, st.length); refill(r.steps, st.map(x => [x.text, x.done]), () => st.map(x => make('li', x.done ? 'done' : '', x.done ? icon('check') : icon('flat'), make('span', '', x.text), x.done && make('span', 'vh', ' (done)')))); show(r.how, h && (g.want > 1 || h.text !== g.why)); if (h) text(r.how, [g.want > 1 ? `${num(Math.floor(g.have))} of ${num(g.want)}.` : '', h.text !== g.why ? h.busy ? `Learning it now, ready ${soon(h.wait)}.` : h.text : ''].filter(Boolean).join(' ')); r.to = h ? g.show?.kind ? g.show : h.show || g.show : null; show(r.go, r.to); });
            if (lit) { lit = false; const e = list.querySelector('.near'); if (e) { mark(e, 'lit', true); } } const last = s.age >= 8, ready = !last && c.age.needs.every(n => n.done); text(title, last ? 'The last age' : `The next age: ${AGES[s.age].name}`); all.set(c.age.done || 0); text(about, last ? 'There is no age after this one. How it ends is up to you.' : ready ? 'Everything is ready. You choose when.' : `${Math.round((c.age.done || 0) * 100)}% of the way. What you have built stays, and grows with you.`); show(turn, ready); show(needs, !last);
            each(needs, last ? [] : c.age.needs, n => n.text, row, (r, n) => { mark(r.el, 'done', n.done); text(r.t, n.want > 1 ? n.text : `Learn: ${lower(n.text)}`); show(r.why, false); show(r.steps, false); show(r.bar.el, n.want > 1); r.bar.set(n.have / n.want); show(r.how, n.want > 1); text(r.how, `${n.have} of ${n.want}.`); r.to = n.show; show(r.go, !n.done && n.show?.tab !== 'story'); });
            const L = app.shell.log.slice(-10).reverse(); refill(log, L.map(l => l.says + l.t), () => L.length ? L.map(l => make('li', '', icon(l.sign), make('span', '', l.says))) : [make('li', 'muted', 'Nothing yet.')]);
        } };
    }
});

/* ---------- scenes ---------- */

// A box over the game that waits for the player. fill(box, close)
function stage(cls, title, fill, { aside = null, esc = null } = {}) {
    const d = make('dialog', cls), h = make('h2', '', title), close = () => { if (d.open) d.close(); d.remove(); const at = document.activeElement; if (!at || at === document.body) ['.goal .btn', '#picture'].map(q => document.querySelector(q)).find(e => e?.offsetWidth)?.focus({ preventScroll: true }); }; h.id = uid('scene'); h.tabIndex = -1; d.setAttribute('aria-labelledby', h.id); fill(d, h, close); const born = performance.now(); d.addEventListener('click', e => { if (e.detail && performance.now() - born < 400) { e.preventDefault(); e.stopPropagation(); } }, true); /* a tap that was meant for what lay here before */ d.addEventListener('cancel', e => { e.preventDefault(); esc?.(close); }); d.addEventListener('aside', () => { close(); aside?.(); }); document.body.append(d); d.showModal(); h.focus({ preventScroll: true }); d.scrollTop = 0; d.style.setProperty('--from', `${Math.round(d.firstElementChild.getBoundingClientRect().top)}px`); return { d, close };
}
const signs = (all, age, cls = 'tells') => all.length ? make('ul', cls, ...all.map(t => make('li', t.good === true ? 'good' : t.good === false ? 'bad' : '', told(t, age)))) : null;
const odds = p => p >= .85 ? 'Almost certain to go well' : p >= .65 ? 'Will probably go well' : p >= .45 ? 'Could go either way' : p >= .25 ? 'Will probably go wrong' : 'Will almost certainly go wrong';

// Something happens, and wants an answer. Time stands still. One can look round the town first: later(stuck) is called then, and `stuck` lets time run on when no answer is possible yet.
export function eventScene(app, later) {
    const s = app.s, e = showing(s); if (!e?.picks) return; const say = v => typeof v === 'function' ? v(s, e.data || {}) : v, all = answers(s), stuck = !all.some(a => a.ok);
    stage('event', say(e.title), (d, h, close) => {
        const list = make('ul', 'answers'); for (const a of all) { const p = a.chance === undefined ? null : typeof a.chance === 'function' ? a.chance(s, e.data || {}) : a.chance, id = uid('no'), b = button('answer', [make('b', '', a.label), a.note && make('small', '', a.note), signs(a.tells, s.age), p !== null && make('small', 'odds', icon('dice'), make('span', '', `${odds(p)}: ${Math.round(p * 100)}%`))], () => { if (!a.ok) { app.shell.say(a.why[0].text); return; } close(); app.act({ do: 'answer', pick: a.i }); }); if (!a.ok) { b.setAttribute('aria-disabled', 'true'); b.setAttribute('aria-describedby', id); } const no = a.ok ? null : make('ul', 'whys', ...a.why.map(w => make('li', '', icon('lock'), make('span', 'says', w.text), w.show ? button('link', 'Show me', () => app.go(w.show)) : null))); if (no) no.id = id; list.append(make('li', '', b, no)); }
        add(d, make('div', 'head', make('span', 'big-sign', icon(e.icon || 'talk')), h), make('p', 'says', say(e.text)), list, stuck && make('p', 'muted', 'You cannot do any of this yet. Time goes on until you can.'), button('link', stuck ? 'Come back later' : 'Look round the town first', () => { close(); later(stuck); }));
    }, { aside: () => later(stuck, true), esc: close => { close(); later(stuck); } });
}

// What a chapter opens, in a few words, with a way to try it at once.
const NEW = {
    steward: ['person', 'The steward', 'Sends everyone who is free to where one more helps most. You can still choose the number for any place yourself.'], seasons: ['winter', 'Winter', 'It comes every fourth season. Berries stop, and fires eat wood.'], advice: ['talk', 'Advice', 'When something needs you, a line under your goals says so.'], world: ['world', 'The world', 'Send a scout over the hill. Every land has something of its own.'], peoples: ['peoples', 'Other peoples', 'They have their own plans, and they remember what you do.'],
    laws: ['laws', 'Laws', 'Each helps in one way and costs in another.'], leanings: ['eye', 'What you are known for', 'Your answers add up. At the end of the age your people become known for something.'], trade2: ['coin', 'Buying and selling', 'With coin you no longer need someone who wants exactly what you have.'], treaties: ['envoy', 'Treaties', 'Promises between peoples, and what they are worth to both.'], provinces: ['map', 'Lands of your own', 'Settle a land, and it sends home what it finds.'], army: ['army', 'Soldiers', 'To guard what you have. What else you do with them is up to you.'],
    wants: ['cloth', 'More than bread', 'From now on people use cloth and fine things every day. The page Spirits says what they miss.'], loyalty: ['peoples', 'Loyalty', 'A far land that feels forgotten sends less, and may go its own way. Roads, governors and time bring it closer.'], roads: ['road', 'Roads', 'A road to a land brings it closer, and it sends more.'], faith: ['spirit', 'Faith', 'It holds people together, and gives them courage.'], vassals: ['crown', 'Peoples under your protection', 'They keep their land and their ways. You promise to come when they call.'], machines: ['machines', 'Wind and water', 'One mill does the work of many arms.'], castles: ['wall', 'Castles', 'They keep a land safe, also when your army is far away.'],
    books: ['book', 'Books', 'What is printed is not forgotten. Many ideas of this age come sooner with them.'], ocean: ['ships', 'The open sea', 'Ships may leave the coast now. The other side is out there.'], colonies: ['flag', 'Far shores', 'You can settle land across the sea, if you have ships.'], companies: ['coin', 'Companies', 'Many people put a little into one ship. If it comes back, all of them are richer.'], experiments: ['eye', 'Try it and see', 'Nobody has to believe anything any more. One can look.'],
    chain: ['steel', 'Chains', 'One place makes what the next one needs. When work slows down somewhere, look at what it is waiting for.'], trains: ['train', 'Trains', 'They carry far more than carts, to every land with a railway.'], power: ['power', 'Power', 'A power station gives it, and the big works want it. What is made now is used now.'], strikes: ['people', 'Working people', 'They ask for things now. It is cheaper to listen early.'], alliances: ['sword', 'Alliances', 'A promise to come if somebody is attacked. Theirs, and yours.'],
    oil: ['oil', 'Oil', 'It moves everything, and it lies in few places.'], media: ['eye', 'Pictures for everyone', 'What you do is seen everywhere, on the same evening.'], blocs: ['world', 'Two blocs', 'Friends of friends, and the others. Many peoples stand between them.'], council: ['people', 'The world council', 'A place to talk before it is too late.'], chips: ['electronics', 'Electronics', 'Small, dear, and in everything.'], atom: ['atom', 'The atom', 'Light for a city from a spoonful, and something else as well.'], worlds: ['rocket', 'Towns on other worlds', 'Each has its own stores, air and power. Ships from home bring what it cannot make.']
};
const opening = x => make('li', '', icon(NEW[x][0]), make('span', 'words', make('b', '', NEW[x][1]), make('small', '', NEW[x][2])));
export function chapterScene(app, was) {
    const s = app.s, i = chapters(s).findIndex(c => c.id === was.chapter), old = chapters(s)[i], next = chapter(s), opens = (next?.opens || []).filter(x => NEW[x]), done = typeof old?.done === 'function' ? old.done(s) : old?.done;
    stage('chapter', was.name, (d, h, close) => {
        add(d, make('p', 'over', icon('check'), `Chapter ${i + 1} of ${chapters(s).length} is done`), h, done && make('p', 'says', done), signs(was.pay || [], app.s.age)); if (next) { d.append(make('div', 'next', make('p', 'over', 'Next chapter'), make('h3', '', next.name), make('p', '', next.text), opens.length ? make('ul', 'opens', ...opens.map(opening)) : null)); } else d.append(make('p', '', s.age < 8 ? `That was the last chapter of this age. ${AGES[s.age].name}: soon.` : 'That was the last chapter.'));
        const row = make('div', 'keys'); if (opens.includes('steward') && !app.town.steward) row.append(button('btn', 'Let the steward help', () => { close(); app.act({ do: 'steward', on: true, all: true }); }), button('btn quiet', 'I will do it myself', close)); else row.append(button('btn', 'Go on', close)); d.append(row);
    }, { esc: close => close(), aside: null });
}

export function beginScene(app) { const s = app.s; stage('age', AGES[0].era || AGES[0].name, (d, h, close) => { d.append(make('p', 'over', 'Year 1'), h, make('p', 'says', AGES[0].dawn), make('p', '', `There are six of them. They call this place ${s.name}, and they are waiting for you to say what to do.`), make('div', 'keys', button('btn', 'Begin', close))); }, { esc: close => close() }); }

// The first look at a new age.
export function ageScene(app, n) {
    const s = app.s, A = AGES[n.age - 1], from = n.age - 1, gone = Object.keys(GOODS).filter(g => GOODS[g].ages[1] === from && GOODS[g].into && (n.old?.[g] || 0) >= 1), fresh = goodsOf(n.age).filter(g => !inAge(g, from));
    stage('age', A.name, (d, h, close) => { add(d, make('p', 'over', `Age ${n.age} of 8${A.era ? `. ${A.era}` : ''}`), h, make('p', 'says', A.dawn), fresh.length || gone.length ? make('ul', 'opens', ...(n.age === 3 ? [opening('wants')] : []), ...fresh.map(g => make('li', '', goodIcon(g), make('span', 'words', make('b', '', `New: ${lower(GOODS[g].name)}`), make('small', '', GOODS[g].says)))), ...gone.map(g => make('li', '', goodIcon(GOODS[g].into[0]), make('span', 'words', make('b', '', `${GOODS[g].name} ${/s$/.test(GOODS[g].name) ? 'are' : 'is'} now counted as ${lower(GOODS[GOODS[g].into[0]].name)}`), make('small', '', GOODS[g].into[1] === 1 ? `You keep all ${num(Math.floor(n.old[g]))}.` : `Your ${num(Math.floor(n.old[g]))} became ${num(Math.floor(n.old[g] * GOODS[g].into[1]))}.`))))) : null, make('p', 'muted', 'What you built still stands. Much of it can now become something better.'), make('div', 'keys', button('btn', 'Go on', close))); }, { esc: close => close() });
}

// Choosing what the people are known for, and turning the age.
export function openScene(app, which) {
    if (which !== 'turn') return; const s = app.s, needs = turnNeeds(s), ready = needs.every(n => n.done); if (!ready) return app.open('story', { chapter: true }); const all = traditions(s); let pick = all.length ? null : undefined;
    if (s.age >= WRITTEN) return pauseScene(app);
    stage('turn', `Into the next age: ${AGES[s.age].name}`, (d, h, close) => {
        const list = make('div', 'choices'), go = deed(app, { label: 'Begin the new age', command: () => ({ do: 'turn', tradition: pick }), then: close }); list.setAttribute('role', 'radiogroup'); list.setAttribute('aria-label', 'What your people are known for');
        for (const t of all) { const id = uid('t'), r = document.createElement('input'); r.type = 'radio'; r.name = 'tradition'; r.id = id; r.addEventListener('change', () => { pick = t.id; go.refresh(); }); const l = make('label', 'choice', r, make('span', 'words', make('span', 'row between', make('b', '', t.name), make('span', 'tag', LEANINGS[t.lean].name)), make('small', '', t.says), signs(t.does.map(([key, by]) => plain(key, by, s.age))))); l.htmlFor = id; list.append(l); }
        add(d, h, make('p', 'says', all.length ? 'Your answers over the years have made your people what they are. What should they be known for? It stays with them for good.' : 'Your people are ready.'), list, make('ul', 'plain', make('li', '', 'Everything you have built stays, and all of it can grow into something new.'), make('li', '', 'Goods that go out of use are turned into new ones.')), make('div', 'keys', go.el, button('btn quiet', 'Not yet', close)));
    }, { esc: close => close() });
}

// The last age that is written is done. Nothing is lost: the game stays as it is, and goes on from here when there is more.
function pauseScene(app) {
    const s = app.s, T = home(s), lands = Object.keys(s.world.held).length + 1, wonders = T.places.filter(p => BUILDS[p.kind].wonder && p.built >= 1).map(p => BUILDS[p.kind].name), friends = s.peoples.filter(p => p.alive !== false && p.met && p.opinion >= 30).length, facts = [['people', `${num(headcount(s))} people`, `${count(T.people, 'worker')} in ${T.name || s.name}`], ['idea', `${count(Object.keys(s.tech.done).length, 'idea')} learned`, 'From keeping a fire to writing things down.'], ['world', `${count(lands, 'land')} of your own`, `${count(Object.keys(s.world.seen).length, 'land')} known`], friends && ['envoy', `${count(friends, 'people', 'peoples')} who like you`, 'They will remember you in the next age.'], wonders.length && ['crown', wonders.join(' and '), wonders.length > 1 ? 'They will still stand in a thousand years.' : 'It will still stand in a thousand years.']].filter(Boolean);
    stage('age', `${s.name} is ready for iron`, (d, h, close) => add(d, make('p', 'over', `Year ${year(s)}. End of age ${s.age} of ${AGES.length}`), h, make('p', 'says', 'You have finished every age that is ready so far. The next one is being written.'), make('ul', 'opens', ...facts.map(([i, a, b]) => make('li', '', icon(i), make('span', 'words', make('b', '', a), make('small', '', b))))), make('p', 'muted', 'Your game is kept as it is. When the next age is there, you go on from this very moment.'), make('div', 'keys', button('btn', 'Stay a while', close), button('btn quiet', 'To the title', () => { close(); app.leave(); }))), { esc: close => close() });
}

// The end of the whole story. One can stay, or begin again: a new people may tell the story of this one, and take one of its traditions along.
export function endingScene(app, n) {
    const s = app.s, E = ENDINGS[n.id]; if (!E) return; const said = typeof E.text === 'function' ? E.text(s) : E.text;
    stage('age ending', E.name, (d, h, close) => { add(d, make('p', 'over', `The story of ${s.name}`), h, ...[said].flat().map((t, i) => make('p', i ? '' : 'says', t)), make('p', 'muted', 'You can stay as long as you like. A new people can take one of your traditions along.'), make('div', 'keys', button('btn', 'Stay with them', close), button('btn quiet', 'Begin again', () => { close(); app.title.again(s); }))); }, { esc: close => close() });
}

// A battle that has already been decided: watch it, or go straight to how it ended.
export function battleScene(app, b) {
    const [us, them] = b.sides || [], side = x => x && make('li', '', make('span', 'words', make('b', '', x.name), make('small', '', (x.units || []).map(u => `${num(u.n)} ${lower(UNITS[u.kind]?.name || u.name || u.role || '')}`).join(', '))));
    const end = () => stage('battle', b.win === 0 ? 'You won' : 'You lost', (d, h, close) => { add(d, make('p', 'over', b.name), h, b.after?.length ? make('ul', 'plain', ...b.after.map(x => make('li', '', typeof x === 'string' ? x : x.text))) : null, make('div', 'keys', button('btn', 'Go on', close))); }, { esc: close => close() });
    stage('battle', b.name || 'A battle', (d, h, close) => {
        add(d, make('p', 'over', { raid: 'Raiders are here', siege: 'A siege', field: 'A battle' }[b.kind] || 'A battle'), h, make('ul', 'list', side(us), side(them)), make('div', 'keys', button('btn', 'Watch it', async () => { close(); await app.play('battle', { battle: b }); end(); }), button('btn quiet', 'See how it ended', () => { close(); end(); })));
    }, { esc: close => { close(); end(); } });
}
