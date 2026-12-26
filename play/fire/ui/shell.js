// The page over the picture: the strip on top, the goals, the advice, the tabs, the sheet that panels open in, short news, and the labels on the picture. On a phone these lie above and below the picture, on a laptop beside it (see fire.css).
import { gives, told } from './plain.js';
import { AGES, BUILDS, GOODS, OPENS, TECHS, goodsOf } from '../data/index.js';
import { SEASONS, season, year } from '../sim/core.js';
import { build, buildTime, cap, crews, fits, growth, homes, ideas, most, newest, place, rates, sites, slots, usable, working, older } from '../sim/town.js';
import { chapter, goalsHere, opened, showing } from '../sim/story.js';
import { advice, bestOf, compass, howTo, until } from '../sim/advice.js';
import { $, add, attr, button, each, fresh, goodIcon, icon, lower, make, mark, meter, num, panels, per, show, signed, soon, span, style, text, uid } from './dom.js';
import { placing } from './build.js';
import { ageScene, backScene, battleScene, chapterScene, closingScene, endingScene, eventScene, openScene, tellScene } from './story.js';
import { onward } from './closing.js';
import { keepStory } from './title.js';
import { townRow } from './worlds.js';
import { seenComing, watchRow } from './watch.js';

// What the tabs are for, and when each first matters. The order is the order on the page; on a phone those that do not fit go behind "More".
const has = (s, x) => opened(s).has(x), goal = (s, id) => s.age > 1 || s.story.chapter > 0 || !!s.story.goals[id];
const TABS = [
    ['town', 'Town', 'town', () => true, 'Who lives here, and who works where.'], ['build', 'Build', 'build', s => goal(s, 'woods2'), 'Homes, stores and everything else you can put up.'], ['research', 'Ideas', 'idea', s => goal(s, 'shelter1'), 'Choose what your people think about.'],
    ['world', 'World', 'world', s => has(s, 'world') || !!s.flags.world, 'Look over the hill, and explore other lands.'], ['trade', 'Trade', 'trade', s => !!s.flags.trade, 'Swap what you have too much of for what you lack.'], ['peoples', 'Peoples', 'peoples', s => s.peoples.some(p => p.met), 'The peoples you have met, and what they think of you.'],
    ['laws', 'Laws', 'laws', s => !!s.flags.laws, 'Rules that help in one way and cost in another.'], ['army', 'Army', 'army', s => !!s.flags.army, 'Soldiers, and how safe the town is.'], ['space', 'Rockets', 'space', s => !!s.flags.space || has(s, 'space') || has(s, 'workshop'), 'Design rockets, and see what they can do.'], ['missions', 'Missions', 'missions', s => !!s.flags.missions || has(s, 'missions'), 'Where to fly, and what it brings.'],
    ['story', 'Goals', 'story', s => s.age > 1 || s.story.chapter > 0, 'What to do now, in this chapter and in this age.']
];
const FITS = 4;
// Chips in the strip that wait until they mean something. `good` is a good's id.
const chipOn = (s, T, g) => s.age > 1 || s.story.chapter > 1 || g === 'food' || g === 'wood' || (g === 'stone' ? goal(s, 'shelter1') || T.goods.stone > 0 : T.goods[g] > 0 || (rates(s, T)[g]?.make || 0) > 0);
export const mood = n => n >= 80 ? 'splendid' : n >= 62 ? 'good' : n >= 42 ? 'fair' : n >= 25 ? 'low' : 'very low';

export function createShell(app) {
    const hud = $('hud'), tagBox = $('tags'); let cur = null, trail = [], last = 0, goalNow = null, cheer = null, waits = null, seen = null, lens;
    const shell = { how: howTo, get busy() { return !!stage || !!document.querySelector('dialog[open]') || !!waits && !waits.stuck; }, get panel() { return cur?.id || null; }, placing: null, log: [] };

    /* ---------- the strip ---------- */

    const who = make('b', 'who'), era = make('span', 'era'), day = make('span'), when = make('span', 'when', era, day), years = make('span', 'years', ...SEASONS.map(() => make('i'))), stop = button('icon-btn', icon('pause'), () => app.pause(), 'Pause'), pace = button('icon-btn pace', make('b', '', '1×'), () => app.pace({ 1: 2, 2: 4, 4: 1 }[app.speed]), 'Speed'), gear = button('icon-btn', icon('settings'), () => toggleTab('settings'), 'Settings, saved games and help');
    const chips = make('ul', 'chips goods'), strip = make('header', '', make('div', 'top', make('div', 'name', who, when, years), stop, pace, gear), chips); strip.id = 'strip';
    const chip = id => { const n = make('b'), m = make('small'), b = button('chip', [id === 'people' ? icon('people') : id === 'spirits' ? icon('spirits') : id === 'ideas' ? icon('idea') : goodIcon(id), make('span', '', n, m)], () => shell.go(id === 'people' ? { growth: true } : id === 'spirits' ? { spirits: true } : id === 'ideas' ? { tab: 'research' } : { good: id })); return { el: make('li', '', b), b, n, m }; };
    function strips(s, T) {
        text(who, T.name || s.name); text(era, `${AGES[s.age - 1].name} · `); text(day, `${SEASONS[season(s)]}, year ${year(s)}`); const now = Math.floor(s.t / 60) % 4, part = s.t % 60 / 60; [...years.children].forEach((e, i) => style(e, '--k', i < now ? 1 : i === now ? part.toFixed(2) : 0));
        mark(stop, 'on', app.paused); if (stop.dataset.is !== String(app.paused)) { stop.dataset.is = app.paused; stop.replaceChildren(icon(app.paused ? 'play' : 'pause')); stop.setAttribute('aria-label', app.paused ? 'Go on' : 'Pause'); } text(pace.firstChild, `${app.speed}×`); attr(pace, 'aria-label', `Speed: ${{ 1: 'normal', 2: 'twice as fast', 4: 'four times as fast' }[app.speed]}. Change`); mark(strip, 'paused', app.paused);
        const r = rates(s, T), beds = homes(s, T), room = Math.max(Math.min(beds, most(s, T)), Math.min(T.people, beds)), all = ['people']; if (has(s, 'spirits') || s.story.chapter && T.spirits < 45) all.push('spirits'); if (goal(s, 'shelter1')) all.push('ideas'); const mine = goodsOf(s.age).filter(g => chipOn(s, T, g)); all.push(...(s.age > 6 ? ['food', 'fuel', 'alloys'].filter(g => mine.includes(g)) : []), ...mine.filter(g => s.age < 7 || !['food', 'fuel', 'alloys'].includes(g)));
        each(chips, all, g => g, chip, (c, g) => {
            let n, m, says, bad = false, good = false; if (g === 'people') { n = `${T.people}/${room}`; m = T.people > room ? 'crowded' : 'people'; says = `People: ${T.people}, with room for ${room}.`; bad = T.people > room; } else if (g === 'spirits') { n = T.spirits; m = mood(T.spirits); says = `Spirits: ${T.spirits} of 100, ${mood(T.spirits)}.`; bad = T.spirits < 38; if (c.sad !== bad) { c.sad = bad; c.b.firstChild.replaceWith(icon(bad ? 'sad' : 'spirits')); } } else if (g === 'ideas') { const i = ideas(s).net; n = signed(i); m = 'ideas'; says = `Ideas: ${per(i)}.`; }
            else { const q = r[g], have = T.goods[g] || 0, top = cap(s, T, g), full = have >= top * .985; n = num(Math.floor(have)); m = full && q.net > 0 ? 'full' : signed(q.net); says = `${GOODS[g].name}: ${num(Math.floor(have))} of ${num(top)}, ${full && q.net > 0 ? 'the store is full' : per(q.net)}.`; bad = have < 1 && q.use > 0 || q.net < 0 && have / -q.net * 60 < 90; good = q.net > .05 && !full; }
            text(c.n, n); text(c.m, m); attr(c.b, 'aria-label', says); mark(c.b, 'bad', bad); mark(c.b, 'up', good);
        }); mark(strip, 'more', chips.scrollWidth - chips.clientWidth - chips.scrollLeft > 6);
    }

    /* ---------- the tabs ---------- */

    const tabs = make('nav'); tabs.id = 'tabs'; tabs.setAttribute('aria-label', 'Pages');
    const tab = ([id, name, sign]) => { const b = button('tab', [icon(sign), make('span', '', name)], () => toggleTab(id)); b.dataset.tab = id; return b; };
    const shownTabs = s => TABS.filter(t => t[3](s)); shell.tabs = () => shownTabs(app.s);
    function tabbing(s) {
        const all = shownTabs(s), few = app.wide || all.length <= FITS + 1 ? all : all.slice(0, FITS), rest = all.slice(few.length), list = rest.length ? [...few, ['more', 'More', 'more']] : few, known = s.ui.tabs ||= {};
        each(tabs, list, t => t[0], tab, (row, t) => { const on = cur?.id === t[0] || t[0] === 'more' && rest.some(r => r[0] === cur?.id), novel = t[0] === 'more' ? rest.some(r => known[r[0]] === 1) : known[t[0]] === 1; mark(row.el, 'on', on); attr(row.el, 'aria-expanded', String(on)); mark(row.el, 'new', novel); });
        for (const t of all) if (!known[t[0]]) { known[t[0]] = s.t < 2 || t[0] === 'town' ? 2 : 1; if (known[t[0]] === 1) shell.tell(`New: ${t[1]}. ${t[4]}`, { icon: t[2], show: { tab: t[0] } }); }
    }
    const toggleTab = id => { if (cur?.id === id && !trail.length) { shell.close(); return; } trail = []; if (id === 'town' && app.picture !== 'town') { app.look('town'); shell.close(); return; } shell.open(id, null); };

    shell.toggle = id => { if (['build', 'research', 'world', 'story'].includes(id) && !shownTabs(app.s).some(t => t[0] === id) && id !== 'story') { shell.tell(`${TABS.find(t => t[0] === id)[1]}: a little later.`, { icon: 'clock' }); return; } toggleTab(id); };
    shell.tapped = what => !!cur?.page.tap?.(what) && (shell.refresh(true), true);

    /* ---------- goals and advice ---------- */

    const aim = make('b'), next = make('small'), lead = button('aim', [icon('story'), make('span', '', aim, next)], () => shell.open('story', { near: true })), way = button('btn small', 'Show me', () => follow()), bar = meter('This goal'), chap = make('span'), chapBar = meter('This chapter'), age = make('span'), ageBar = meter('This age'), ageHalf = make('span', 'half', age, ageBar.el);
    const far = button('far', [make('span', 'half', chap, chapBar.el), ageHalf], () => shell.open('story', { chapter: true })), todo = make('ol', 'todo'), tips = make('ul', 'tips'), goalBox = make('section', 'goal', make('div', 'line', lead, way), bar.el, far, todo), towns = townRow(app), beside = watchRow(app), guide = make('aside', '', towns.el, goalBox, beside.el, tips); guide.id = 'guide'; guide.setAttribute('aria-label', 'Goals and advice');
    let target = null; function follow() { if (target) shell.go(target); }
    const quiet = new Map();     // advice put aside for a while: id → until
    const stood = new Map();     // how long an idea has been standing there: id → since
    // The advice stands for minutes. It is asked for every three seconds, and at once when something was done.
    let saidAt = 0, said = []; const counsel = (s, calm) => { const t = performance.now(); if (!calm || t - saidAt > 2900) { saidAt = t; said = advice(s); } return said; };
    function guiding(s, T, calm) {
        const c = compass(s), cards = c.chapter, grow = growth(s, T); let near = c.near;
        // Stay with the goal on the card unless another has become much nearer, so that it does not jump about.
        if (goalNow && near && near.g.id !== goalNow) { const old = cards.find(g => g.id === goalNow && !g.done); if (old) { const how = shell.how(s, old); if (until(s, how) < until(s, near.how) + 60 && (until(s, near.how) || !until(s, how))) near = { g: old, how }; } }
        if (cheer) { if (performance.now() > cheer.until) cheer = null; else { mark(goalBox, 'done', true); text(aim, cheer.text); text(next, cheer.pay); show(way, false); bar.set(1); show(bar.el, true); } } if (!cheer) {
            mark(goalBox, 'done', false); goalNow = near?.g.id || null; shell.goal = near?.g || null; const need = c.age.needs.find(n => !n.done), ready = !need && s.age < 8;
            const just = !near && cards.find(g => g.done && !s.story.goals[g.id]); if (just) { mark(goalBox, 'done', true); text(aim, just.text); text(next, 'Done.'); show(way, false); show(bar.el, true); bar.set(1); target = null; }
            else if (near) { const { g, how } = near, says = how.act ? (g.show?.kind || g.text.toLowerCase().includes(how.text.split(': ').pop().toLowerCase()) ? 'You have enough for it now.' : `${how.text}. You have enough for it.`) : how.show?.growth && grow.rate ? `Someone new comes ${soon((1 - (T.grown || 0)) / grow.rate)}.` : how.busy && how.learn ? `Learning ${TECHS[how.learn] && s.tech.now ? TECHS[s.tech.now].name : 'it'}, ${soon(how.wait)}.` : g.text.toLowerCase().includes(String(how.text).toLowerCase().replace(/\.$/, '')) ? how.learn && how.wait > 0 && isFinite(how.wait) ? `About ${span(how.wait)} of thinking.` : '' : how.text, many = g.want > 1 ? `${num(Math.floor(g.have))} of ${num(g.want)}` : ''; text(aim, g.text); text(next, [many, says].filter(Boolean).join('. ').replace('..', '.')); target = g.show?.kind ? g.show : how.show || g.show; show(bar.el, g.want > 1); bar.set(g.have / g.want); }
            else if (ready) { text(aim, onward(s).ready); text(next, onward(s).says); target = { tab: 'turn' }; show(bar.el, false); } else if (need) { text(aim, `To finish this age: ${lower(need.text)}`); text(next, need.want > 1 ? `${need.have} of ${need.want}` : 'Still missing.'); target = need.show; show(bar.el, need.want > 1); bar.set(need.have / need.want); } if (!just) show(way, !!target); text(way, ready && !near ? 'Look' : 'Show me');
        }
        const ch = chapter(s), done = cards.filter(g => g.done && !g.extra).length, all = ch ? Math.max(1, done, goalsHere(s).length) : 1; text(chap, ch ? `${ch.name}: ${done} of ${all}` : 'All chapters done'); chapBar.set(ch ? done / all : 1); show(ageHalf, has(s, 'nextage')); text(age, onward(s, c.age.done || 0).short); ageBar.set(c.age.done || 0);
        attr(far, 'aria-label', `${chap.textContent}. ${age.textContent}. Show all goals`); each(todo, cards.filter(g => g.id !== goalNow || cheer), g => g.id, g => { const b = button('', [make('span', 'tick', icon('check')), make('span', '', g.text)], () => shell.go(shell.how(app.s, cards.find(x => x.id === g.id) || g).show || g.show || { tab: 'story' })); return { el: make('li', '', b), b }; }, (row, g) => { mark(row.el, 'done', g.done); attr(row.b, 'aria-label', `${g.done ? 'Done: ' : ''}${g.text}`); });
        // At most two pieces of advice, on a phone one, one less while a danger is on its way (what is urgent always), and never what the goal says anyway.
        const same = a => target && a.do?.show && JSON.stringify(a.do.show) === JSON.stringify(target), now = performance.now(), room = (app.wide ? 2 : 1) - !!s.danger, list = counsel(s, calm).filter(a => (a.level === 0 || app.settings.advice && room) && (a.level === 0 || has(s, 'advice') || s.age > 1) && !(a.id === 'noidea' && !Object.keys(s.tech.done).length) && !(a.id === 'turn' && !near) && !same(a) && !(quiet.get(a.id) > now) && !(a.level === 2 && a.do && a.do.ok === false));
        // The first long wait is the moment to show that time can go faster. Once, and never above real trouble.
        if (near && !near.how.act && near.how.wait > 30 && !s.danger && app.speed === 1 && !app.paused && !s.ui.fast && !cheer && s.t > 90) list.splice(list.filter(a => a.level === 0).length, 0, { id: 'faster', level: 1, text: 'Nothing to do but wait?', why: 'Let time run faster. The button is always at the top.', do: { label: 'Twice as fast', run: () => app.pace(2) } }); list.length = Math.min(list.length, Math.max(1, room));
        // A mere idea that nobody takes up in a minute and a half steps aside for ten minutes.
        for (const a of list) if (a.level === 2) { const from = stood.get(a.id) ?? now; if (now - from > 90e3) { stood.delete(a.id); quiet.set(a.id, now + 600e3); } else stood.set(a.id, from); }
        each(tips, list, a => a.id, a => { const says = make('b'), why = make('small'), go = button('btn quiet small', '', () => { const d = a.now.do; if (d.run) d.run(); else if (d.act) { if (app.act(d.act).ok && d.show) shell.go(d.show); } else shell.go(d.show); }), off = button('icon-btn', icon('close'), () => { if (a.id === 'faster') app.s.ui.fast = 1; quiet.set(a.id, performance.now() + 150e3); shell.refresh(true); }, 'Not now'), also = button('link', '', () => shell.go(d2().show)), d2 = () => a.now.also; return { el: make('li', '', make('div', 'words', says, why), make('div', 'row', go, also, off)), says, why, go, also, off, a }; }, (row, a) => { row.a.now = a; text(row.says, a.text); text(row.why, a.why || ''); show(row.go, !!a.do); if (a.do) text(row.go, a.do.label); show(row.also, !!a.also); mark(row.el, 'two', !!a.also); if (a.also) text(row.also, a.also.label); show(row.off, a.level > 0); mark(row.el, 'urgent', a.level === 0); });
    }

    /* ---------- the sheet that panels open in ---------- */

    const title = make('h2'), backBtn = button('icon-btn', icon('back'), () => back(), 'Back'), closeBtn = button('icon-btn', icon('close'), () => shell.close(), 'Close'), body = make('div', 'body'), head = make('div', 'head', backBtn, title, closeBtn), panel = make('section', '', head, body); panel.id = 'panel'; panel.hidden = true; title.id = uid('title'); title.tabIndex = -1; panel.setAttribute('aria-labelledby', title.id); body.tabIndex = -1;
    const FILES = { research: 'tree', space: 'workshop' };
    // A page whose file is still on its way opens by itself as soon as it is there.
    const blank = { title: 'One moment', open(box, broken) {
        const id = cur.id, what = cur.show, file = `./${FILES[id] || id}.js`, says = make('p', 'muted', 'This page is still on its way …'), again = button('btn quiet', 'Try again', () => fetchIt(`?again=${Date.now()}`)); box.append(says, again);
        const fetchIt = (more = '') => { show(again, false); text(says, 'This page is still on its way …'); import(file + more).then(() => { if (cur?.id === id && panels.has(id)) { shell.close(); shell.open(id, what); } }).catch(() => { text(says, 'This page could not be loaded. The game goes on without it.'); show(again, true); }); }; if (broken === true) text(says, 'Something went wrong on this page. The game goes on without it.'); else fetchIt(); return { refresh() {} };
    } };
    shell.open = (id, what = null, { keep = false } = {}) => {
        const s = app.s; if (!s) return; if (shell.placing) shell.endPlacing(); if (s.ui.tabs?.[id] !== undefined) s.ui.tabs[id] = 2; if (cur?.id === id) { cur.show = what || cur.show; try { cur.page.follow?.(what); } catch (e) { console.error(e); } shell.refresh(true); if (what) title.focus({ preventScroll: true }); return; }
        if (cur && keep) { trail.push({ id: cur.id, show: cur.page.here?.() || cur.show }); if (trail.length > 8) trail.shift(); } drop(); const def = panels.get(id) || blank, size = def.size || 'sheet'; if (def.view && app.picture !== def.view) app.look(def.view); panel.hidden = false; panel.style.transform = ''; if (panel.dataset.id !== id) tall(false); panel.dataset.size = size; panel.dataset.id = id; hud.dataset.open = size; body.replaceChildren(); body.scrollTop = 0;
        cur = { id, show: what, def, page: { refresh() {} } }; shell.head({}); try { cur.page = def.open(body, app, what) || cur.page; } catch (e) { console.error(e); body.replaceChildren(); cur.page = blank.open(body, true); } shell.refresh(true); shell.measure(); title.focus({ preventScroll: true });
    };
    const drop = () => { if (!cur) return; try { cur.page.close?.(); } catch (e) { console.error(e); } cur = null; };
    shell.close = () => { trail = []; if (!cur) return; const from = cur.id; drop(); panel.hidden = true; delete hud.dataset.open; tall(false); body.replaceChildren(); app.view?.mark?.(null); shell.refresh(true); shell.measure(); (tabs.querySelector(`[data-tab="${from}"]`) || app.canvas).focus({ preventScroll: true }); };
    // The title and the arrow; a panel that goes into a detail calls this itself.
    shell.head = ({ title: t, back: b = false } = {}) => { if (!cur) return; cur.named = t; const own = cur.def.title; text(title, t || (typeof own === 'function' ? own(app.s, app) : own)); show(backBtn, b || trail.length > 0); };
    function back() { if (!cur) return false; try { if (cur.page.back?.()) { shell.refresh(true); return true; } } catch (e) { console.error(e); } const to = trail.pop(); if (to) { const rest = trail; shell.open(to.id, to.show); trail = rest; shell.head({}); return true; } shell.close(); return true; } shell.stepBack = back;
    // A finger pulls the sheet up over the whole picture, and pushes it down again and away. A tap on its head does the same as pulling.
    let pulled = false; const tall = on => { panel.toggleAttribute('data-tall', on); panel.style.height = panel.style.maxHeight = ''; };
    { let y0 = null, dy = 0, h0 = 0; const set = () => { panel.style.transform = dy > 0 ? `translateY(${dy}px)` : ''; if (dy < 0 && !panel.hasAttribute('data-tall')) { panel.style.maxHeight = 'none'; panel.style.height = `${Math.min(h0 - dy, tabs.getBoundingClientRect().top - strip.getBoundingClientRect().bottom)}px`; } };
        head.addEventListener('pointerdown', e => { if (app.wide || panel.dataset.size === 'page' || e.target.closest('button')) return; y0 = e.clientY; dy = 0; h0 = panel.offsetHeight; head.setPointerCapture(e.pointerId); }); head.addEventListener('pointermove', e => { if (y0 === null) return; dy = e.clientY - y0; pulled = true; set(); });
        const end = e => { if (y0 === null) return; y0 = null; pulled = false; const up = panel.hasAttribute('data-tall'), tap = e.type === 'pointerup' && Math.abs(dy) < 6; panel.style.transform = ''; if (dy > 70 && !(up && dy < h0 * .5)) shell.close(); else tall(tap ? !up && body.scrollHeight > body.clientHeight + 4 : up ? dy <= 70 : dy < -40); shell.measure(); }; head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end); }

    /* ---------- following a "Show me" ---------- */

    // The best place of a kind or line to look at: one with room to work first, then any.
    const find = (s, T, what) => { const all = T.places.filter(p => !p.hidden && (p.kind === what || build(p).line === what)); return all.find(p => usable(s, p) && slots(s, p) > p.work) || all.find(working) || all[0]; };
    shell.go = show => {
        const s = app.s; if (!show || !s) return; const keep = { keep: !!cur }, to = (id, what) => shell.open(id, what, keep), kind = show.build || show.kind || show.upgrade; closeScenes();
        // What was said about a town is shown in that town; what can only be built or found on Earth, on Earth.
        if (show.town !== undefined) app.visit(show.town, { stay: true }); else if (app.townId && !show.world && (show.line || BUILDS[kind] && !fits(BUILDS[kind], app.town))) app.visit(0, { stay: true }); const T = app.town;
        const at = p => { if (app.picture !== 'town') app.look('town'); to('place', { place: p.id, ...(show.upgrade ? { upgrade: show.upgrade } : {}) }); };
        if (show.place !== undefined) { const p = place(T, show.place); return p ? at(p) : to('town', null); } if (show.upgrade) { const p = older(T, show.upgrade) || T.places.find(p => p.kind === show.upgrade || p.next?.kind === show.upgrade); return p ? at(p) : to('build', { build: show.upgrade }); }
        if (show.mission || show.world) return to('missions', show);
        if (show.kind) { const p = find(s, T, show.kind); return p ? at(p) : BUILDS[show.kind] && !BUILDS[show.kind].wild ? to('build', { build: show.kind }) : to('town', null); } if (show.build) { if (app.picture !== 'town') app.look('town'); return to('build', { build: show.build }); } if (show.good) return to('good', { good: show.good }); if (show.tech) return to('research', { tech: show.tech }); if (show.opens) return to('research', OPENS[show.opens] ? { tech: OPENS[show.opens].find(i => !s.tech.done[i]) || OPENS[show.opens][0] } : { opens: show.opens });
        if (show.line) { if (show.line === 'hearth') { const p = find(s, T, 'hearth'), up = p && newest(s, p.kind); if (p && (up !== p.kind || s.age === build(p).age)) return at(p); } const k = bestOf(s, show.line, T); if (['home', 'store', 'larder', 'wonder'].includes(show.line)) return k ? to('build', { build: k }) : to('build', { line: show.line }); const p = find(s, T, show.line); return p ? at(p) : k ? to('build', { build: k }) : to('build', { line: show.line }); }
        if (show.growth) return to('people', null); if (show.spirits) return to('spirits', null); if (show.ideas) return to('ideas', null); if (show.busy) return to('town', { busy: true }); if (show.land !== undefined) return to('world', show); if (show.people) return to('peoples', show); if (show.army !== undefined) return to('army', show); if (show.tab) return show.tab === 'turn' ? shell.turn() : to(show.tab, show);
    };

    /* ---------- short news ---------- */

    const toast = make('div'); toast.id = 'toast'; toast.setAttribute('role', 'status'); toast.setAttribute('aria-live', 'polite'); let line = [], shownNow = null;
    const logged = (says, sign, to = null) => { shell.log.push({ says, sign, to, t: app.s?.t || 0 }); if (shell.log.length > 40) shell.log.shift(); };
    shell.tell = (says, { icon: sign = 'star', show: to = null, tone = '', long = false } = {}) => { if (!says) return; if (shownNow?.says === says || line.some(l => l.says === says)) return; logged(says, sign, to); line.push({ says, sign, to, tone, long }); if (line.length > 4) line.splice(0, line.length - 4); };
    shell.refuse = why => { const w = why?.[0]; app.sound?.tap?.('no'); shell.tell(w ? w.text : 'That is not possible now.', { icon: 'lock', show: w?.show }); };
    function toasting(dt) { if (shownNow) { shownNow.left -= dt * (line.length > 1 ? 1.7 : 1); if (shownNow.left > 0 || toast.matches(':hover, :focus-within')) return; toast.replaceChildren(); shownNow = null; shell.measure(); return; } const n = line.shift(); if (!n) return; shownNow = { ...n, left: 2.4 + n.says.length * .045 + (n.long ? 2.5 : 0) }; const box = make('p', n.tone, icon(n.sign), make('span', '', n.says)); toast.replaceChildren(box); if (n.to) { const b = button('link', 'Show', () => { shownNow.left = 0; shell.go(n.to); }); b.setAttribute('aria-label', `Show: ${n.says}`); box.append(b); } }
    // A note does not stop the time. It says something in two lines, and opens the rest. What has no question in it goes away after a while; a question stays as long as it is open. On a phone there is one at a time, and none over a page.
    const notes = make('div', 'notes'); notes.setAttribute('aria-live', 'polite'); let kept = [];
    shell.note = n => { kept.push({ id: uid('note'), left: 7 + n.text.length * .05, ...n }); logged(`${n.title}. ${n.text}`, n.icon); };
    const noteRow = n => { const run = n.run === undefined ? null : meter('Time left'), b = button('note', [icon(n.icon), make('span', 'words', make('b', '', n.title), make('small', '', n.text)), make('b', 'does', n.does), run?.el].filter(Boolean), () => { kept = kept.filter(x => x !== n); n.go(); shell.refresh(true); }); return { el: b, run }; };
    const shown = s => { const a = s.story.aside, e = a && showing(s, a); return [e && { id: `${a.id}${a.t}`, icon: e.icon || 'talk', title: e.title, text: e.text, does: 'Decide', go: () => eventScene(app, () => {}, a), run: (a.until - s.t) / (a.until - a.t) }, ...kept].filter(Boolean).slice(0, app.wide ? 2 : 1); };
    const noting = s => { each(notes, shown(s), n => n.id, noteRow, (row, n) => row.run?.set(n.run)); show(notes, !shell.placing && (app.wide || !cur)); };
    const fadeNotes = dt => { if (!kept.length || shell.busy || notes.hidden || notes.matches(':hover, :focus-within')) return; const seenNow = new Set(shown(app.s)); for (const n of kept) if (seenNow.has(n)) n.left -= dt; kept = kept.filter(n => n.left > 0); };
    // The daily news of a town are told while it is on the screen. Hunger, cold and losses at home are told everywhere.
    const full = {}, DAILY = new Set(['person', 'built', 'start', 'gone', 'hunger', 'cold', 'full', 'lost']), GRAVE = new Set(['hunger', 'cold', 'lost']);
    shell.news = all => {
        const s = app.s, T = app.town; let came = 0, why = ''; for (const n of all) {
            const N = s.towns[n.town] || T, far = N !== T; if (far && DAILY.has(n.type) && !(N.id === 0 && GRAVE.has(n.type))) continue; const at = far ? ` in ${N.name || s.name}` : '', town = N.id;
            if (n.type === 'built') { const B = BUILDS[n.kind]; shell.tell(`${B.name} is finished.`, { icon: 'build', show: { place: n.place, town } }); } else if (n.type === 'mended') shell.tell(`${BUILDS[n.kind].name}: mended.`, { icon: 'build', show: { place: n.place, town } }); else if (n.type === 'learned') { const X = TECHS[n.tech]; shell.tell(`Learned: ${X.name}. ${gives(X, s.age)}`.trim(), { icon: 'idea', show: { tech: n.tech }, long: true }); } else if (n.type === 'insight') shell.tell(`Now they see how: ${TECHS[n.tech].name} takes 30% fewer ideas.`, { icon: 'idea', show: { tech: n.tech } });
            else if (n.type === 'goal') { cheer = { text: n.text, pay: n.pay?.length ? `Done. ${n.pay.map(p => p.text).join(', ')}.` : 'Done.', until: performance.now() + 2600 }; goalNow = null; shell.say(`Goal reached: ${n.text}. ${cheer.pay}`); } else if (n.type === 'person') { came += n.n; why = n.why || why; } else if (n.type === 'lost') shell.tell(`${n.why}${/[.!?]$/.test(n.why) ? '' : '.'} You have ${N.people} ${N.people === 1 ? 'person' : 'people'}${at} now.`, { icon: 'warn', tone: 'bad', show: { growth: true, town } });
            else if (n.type === 'full') { if (!(full[n.good] > s.t - 240 * s.age)) { full[n.good] = s.t; shell.tell(`Your store of ${lower(GOODS[n.good].name)} is full. What comes now is lost.`, { icon: n.good, show: { good: n.good, town } }); } } else if (n.type === 'hunger') shell.tell(`There is no food left${at}.`, { icon: 'warn', tone: 'bad', show: { good: 'food', town } }); else if (n.type === 'cold') shell.tell(`There is no wood left for the fires${at}.`, { icon: 'warn', tone: 'bad', show: { good: 'wood', town } });
            else if (n.type === 'after') shell.tell([n.text, ...(n.tells || []).map(t => `${told(t, s.age)}.`)].join(' '), { icon: 'talk', long: true }); else if (n.type === 'chapter') chapterDone(s, n); else if (n.type === 'danger') { if (s.danger) shell.note({ ...seenComing(s), does: 'What helps', go: () => shell.open('danger') }); } else if (n.type === 'held') shell.note({ icon: n.icon, title: n.title, text: `You were ready. ${n.tells.map(t => told(t, s.age)).join(', ')}.`, does: 'Read', go: () => tellScene(app, n) }); else if (n.type === 'age') { s.ui.asked = s.t; scenes.push(() => ageScene(app, n)); } else if (n.type === 'closed') { keepStory(s); scenes.push(() => closingScene(app)); } else if (n.type === 'ending') { keepStory(s); scenes.push(() => endingScene(app, n)); } else if (n.type === 'battle' && n.battle?.sides) scenes.push(() => battleScene(app, n.battle)); else if (n.type === 'met') { const p = s.peoples.find(p => p.id === n.people); if (p) shell.tell(`You have met ${p.name}.`, { icon: 'peoples', show: { people: p.id }, long: true }); } else if (n.type === 'world') { if (!n.quiet) shell.tell(n.text, { icon: n.icon || 'world', show: n.people?.length ? { people: n.people[0] } : null }); } else if (n.type === 'trust') { if (cur?.id === 'peoples') shell.tell(`${s.peoples.find(p => p.id === n.people)?.name || 'They'}: ${signed(n.by)} trust. ${n.why || ''}`.trim(), { icon: 'peoples' }); } else if (['event', 'aside', 'nextchapter', 'start', 'gone'].includes(n.type)) { /* seen elsewhere */ } else if (n.text) shell.tell(n.text, { icon: n.icon || 'star', show: n.show || (n.land !== undefined && shownTabs(s).some(t => t[0] === 'world') ? { land: n.land } : null), tone: n.tone || '', long: n.text.length > 70 });
        } if (came) shell.tell(why ? `${why}${/[.!?]$/.test(why) ? '' : '.'} ${T.people} people now.` : `${came === 1 ? 'Someone new has' : `${came} new people have`} come to stay${app.townId ? ` in ${T.name}` : ''}. ${T.people} people now.`, { icon: 'people', show: { growth: true } });
    };
    // A game lives in this browser only, and a browser can lose it. Whoever has played for three quarters of an hour without a copy in a file is asked at the end of a chapter.
    const askCopy = s => { if (s.t - Math.max(s.ui.copied || 0, s.ui.asked || 0) < 2700) return; s.ui.asked = s.t; shell.note({ icon: 'save', title: 'Keep a copy of this game?', text: 'It is in this browser only, and a browser can lose it. A file is yours.', does: 'Save', left: 25, go: app.copy }); };
    // The end of a chapter is a note, but the first one is a page of its own: it offers the steward.
    const chapterDone = (s, n) => { app.store.hold(); app.store.spare(app.slot, s); askCopy(s); const all = () => chapterScene(app, n), next = chapter(s); if (next?.opens?.includes('steward')) scenes.push(all); else shell.note({ icon: 'check', title: `Chapter done: ${n.name}`, text: [n.pay?.length && `${n.pay.map(t => told(t, s.age)).join(', ')}.`, next && `Next: ${next.name}. ${next.text}`].filter(Boolean).join(' '), does: 'Read', go: all }); };
    // Only for a screen reader.
    const voice = make('p', 'vh'); voice.setAttribute('aria-live', 'polite'); shell.say = t => { voice.textContent = t; };

    /* ---------- scenes: an event, a chapter, an age, a question ---------- */

    const scenes = []; const closeScenes = () => { for (const d of document.querySelectorAll('dialog[open]')) d.dispatchEvent(new CustomEvent('aside')); };
    shell.turn = () => openScene(app, 'turn'); shell.scene = fn => scenes.push(fn);
    function staging(s) {
        if (stage || document.querySelector('dialog[open]') || shell.placing) return; if (scenes.length) return scenes.shift()(); const e = s.story.event; if (!e) { waits = null; return; } if (waits?.id === e.id && waits.t === e.t && !(waits.back && !cur)) return; waits = null; eventScene(app, (stuck, back) => { waits = { id: e.id, t: e.t, stuck, back }; shell.refresh(true); }); // put aside by opening a page, it comes back when the page is closed
    }
    const pill = button('pill', [icon('talk'), make('span', '', 'Time stands still. Someone is waiting for your answer'), make('b', '', 'Answer')], () => { waits = null; staging(app.s); }); pill.hidden = true;
    shell.ask = ({ title: t, text: says, yes = 'Yes', no = 'No' }) => new Promise(done => { const d = make('dialog', 'ask'), h = make('h2', '', t), end = v => { d.close(); d.remove(); done(v); }; h.id = uid('ask'); d.setAttribute('aria-labelledby', h.id); add(d, h, says && make('p', '', says), make('div', 'keys', button('btn', yes, () => end(true)), button('btn quiet', no, () => end(false)))); d.addEventListener('cancel', e => { e.preventDefault(); end(false); }); document.body.append(d); d.showModal(); });
    // The whole screen for a battle or a flight.
    let stage = null; const skip = button('btn quiet small', 'Skip', () => { app.view?.skip?.(); stage?.(null); }); skip.id = 'skip'; shell.play = async (name, options = {}) => { const old = app.picture; hud.classList.add('away'); $('game').append(skip); skip.focus({ preventScroll: true }); return new Promise(async done => { const end = r => { if (!stage) return; stage = null; skip.remove(); hud.classList.remove('away'); app.look(old); done(r); }; stage = end; if (!await app.look(name, { ...options, done: end })) end(null); }); }; shell.back = r => stage?.(r);

    /* ---------- labels on the picture ---------- */

    const tags = []; const tag = () => { const sign = make('i', 'sign'), says = make('span'), m = meter('Progress'), el = make('div', 'label', sign, says, m.el); el.hidden = true; tagBox.append(el); return { el, sign, says, m, what: null }; }; for (let i = 0; i < 8; i++) tags.push(tag());
    function labels(s, T) {
        const want = []; if (app.picture === 'town' && app.playing) {
            const chosen = cur?.id === 'place' ? cur.page.here?.()?.place : null, k = target?.kind || target?.place && target.place, aimAt = !cur && !shell.placing && goalNow && !cheer ? typeof k === 'number' ? place(T, k) : k ? find(s, T, k) : null : null; if (chosen) { const p = place(T, chosen); if (p) want.push({ p, says: `${build(p).name}${slots(s, p) && usable(s, p) ? ` ${p.work} of ${slots(s, p)}` : ''}`, cls: 'chosen' }); }
            if (aimAt && aimAt.built >= 1 && !aimAt.next) want.push({ p: aimAt, says: s.age === 1 && s.story.chapter === 0 ? `Tap here: ${lower(build(aimAt).name)}` : build(aimAt).name, cls: 'here' }); const per = crews(s); sites(T).slice(0, 4).forEach((p, i) => { if (p.id === chosen) return; const kind = p.next ? p.next.kind : p.kind, k = p.next ? p.next.done : p.built; want.push({ p, says: i < per ? span((1 - k) * buildTime(s, kind)) : 'waiting', k, cls: 'site' }); });
            for (const m of shell.placing?.marks || []) if (want.length < tags.length) want.push({ p: m.p, says: m.says, cls: m.good ? 'helps' : 'harms' }); if (!cur) for (const p of T.places) if (p.work && p.fed < .5 && want.length < 7) { const g = Object.keys(build(p).uses || {}).find(g => (T.goods[g] || 0) < 2); if (g) want.push({ p, says: `no ${lower(GOODS[g]?.name || '')}`, cls: 'lack' }); }
        } tags.forEach((t, i) => { const w = want[i]; t.what = w ? w.p.id : null; if (!w) { show(t.el, false); return; } if (fresh(t.el, 'said', w.says)) t.wide = 0; text(t.says, w.says); if (t.cls !== w.cls) { t.cls = w.cls; t.el.className = `label ${w.cls}`; } show(t.m.el, w.k !== undefined); if (w.k !== undefined) t.m.set(w.k); t.el.dataset.place = w.p.id; });
    }
    const AT = {}; function floating() { const v = app.view; for (const t of tags) { if (t.what === null || !v?.where) { if (!t.el.hidden) show(t.el, false); continue; } AT.place = t.what; const q = v.where(AT); if (!q || !q.on && t.cls !== 'here') { show(t.el, false); continue; } show(t.el, true); let { x, y } = q, off = false; if (t.cls === 'here' || t.cls === 'chosen') { const i = shell.inset || {}, half = (t.wide ||= t.el.offsetWidth) / 2 + 6, X = Math.min(app.w - (i.right || 0) - half, Math.max((i.left || 0) + half, x)), Y = Math.min(app.h - (i.bottom || 0) - 14, Math.max((i.top || 0) + 44, y)); off = Math.abs(X - x) > half || Math.abs(Y - y) > 20; x = X; y = Y; } mark(t.el, 'off', off); if (off) attr(t.el, 'data-way', Math.abs(q.x - x) > Math.abs(q.y - y) ? q.x < x ? 'left' : 'right' : q.y < y ? 'up' : 'down'); t.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`; } }

    /* ---------- the buttons on the picture ---------- */

    lens = make('div', '', button('icon-btn', icon('fire'), () => { if (app.picture === 'town') app.view?.focus?.({ fire: true }); else app.look('town'); }, 'To the fire'), button('icon-btn more-wide', icon('plus'), () => app.view?.zoom?.(1.35), 'Closer'), button('icon-btn more-wide', icon('minus'), () => app.view?.zoom?.(1 / 1.35), 'Further away'), button('icon-btn', icon('turn'), () => app.view?.turn?.(1), 'Turn the picture')); lens.id = 'lens';

    /* ---------- putting it together ---------- */

    hud.append(strip, tabs, panel, guide, lens, make('div', 'low', pill, notes, toast), voice);
    placing(Object.assign(app, { shell }));
    // How much of the picture is covered, so that what we look at lies in the middle of the rest.
    let grand = false; // a scene over the whole page, such as a new age: the fire stands above its words
    const NONE = { top: 0, right: 0, bottom: 0, left: 0 }, insets = new WeakMap();
    // Tells the view in front, and looks again at what it was just asked to look at, since the middle of the free part has moved.
    const tellView = i => { const v = app.view, as = JSON.stringify(i); if (!v?.inset || !app.drawn || insets.get(v) === as) return; insets.set(v, as); v.inset(i); if (v.wanted && performance.now() - v.wanted.at < 900) { const at = v.wanted.at; v.focus(v.wanted.w); v.wanted.at = at; } };
    shell.measure = () => {
        if (pulled) return; const scene = document.querySelector('dialog.age[open]'); if (hud.hidden || scene) { shell.inset = scene && getComputedStyle(scene).getPropertyValue('--room') === 'right' ? { ...NONE, left: Math.round(scene.firstElementChild.getBoundingClientRect().right) } : scene ? { ...NONE, bottom: Math.max(0, Math.round(app.canvas.getBoundingClientRect().bottom - scene.firstElementChild.getBoundingClientRect().top)) } : NONE; if (scene) style(scene, '--from', `${Math.round(scene.firstElementChild.getBoundingClientRect().top + scene.scrollTop)}px`); tellView(shell.inset); return; } const c = app.canvas.getBoundingClientRect(), box = e => !e || e.hidden || !e.offsetHeight ? null : e.getBoundingClientRect(), st = box(strip), tb = box(tabs), pn = box(panel), gd = box(guide), pb = box(shell.bar), wide = app.wide, i = { ...NONE }; i.top = Math.max(st?.bottom || 0, !wide && gd ? gd.bottom : 0) - c.top;
        if (wide) { i.left = Math.max(tb?.right || 0, pn?.right || 0) - c.left; i.right = gd ? c.right - gd.left : 0; i.bottom = pb ? c.bottom - pb.top : 0; } else i.bottom = c.bottom - Math.min(tb?.top ?? c.bottom, pn?.top ?? c.bottom, pb?.top ?? c.bottom); for (const k in i) i[k] = Math.max(0, Math.round(i[k])); shell.inset = i; style(document.documentElement, '--low', `${i.bottom}px`); tellView(i);
    }; const watch = new ResizeObserver(() => shell.measure()); for (const e of [strip, tabs, panel, guide]) watch.observe(e);
    // now: something was done. Otherwise four times a second; what is costly once a second.
    shell.refresh = now => { const s = app.s; if (!s || hud.hidden) return; const T = app.town, t = performance.now(); try { strips(s, T); towns.refresh(s); if (now || t - last > 950) { last = t; guiding(s, T, !now); beside.refresh(s); tabbing(s); } if (cur) { cur.page.refresh?.(s); const own = cur.def.title; if (typeof own === 'function' && !cur.named) text(title, own(s, app)); } shell.placer?.refresh?.(s); labels(s, T); noting(s); staging(s); if (grand !== !!document.querySelector('dialog.age[open]')) { grand = !grand; shell.measure(); if (app.picture === 'town') app.view?.focus?.({ fire: true }); } if (waits) text(pill.children[1], waits.stuck ? 'Someone is waiting for your answer' : 'Time stands still. Someone is waiting for your answer'); show(pill, !!waits && !document.querySelector('dialog[open]')); mark(hud, 'placing', !!shell.placing); } catch (e) { if (seen !== String(e)) { seen = String(e); console.error(e); } } };
    shell.frame = dt => { floating(); toasting(dt); fadeNotes(dt); };
    shell.begin = fresh => { drop(); for (const g in full) delete full[g]; trail = []; panel.hidden = true; delete hud.dataset.open; line = []; shownNow = null; toast.replaceChildren(); goalNow = null; cheer = null; waits = null; scenes.length = 0; kept = []; quiet.clear(); shell.log.length = 0; hud.hidden = false; document.body.dataset.mode = 'play'; document.documentElement.style.setProperty('--us', app.s.colour); app.canvas.tabIndex = 0; if (!fresh && !app.s.ui.tabs) app.s.ui.tabs = Object.fromEntries(shownTabs(app.s).map(t => [t[0], 2])); if (!fresh && app.s.t > 90) scenes.push(() => backScene(app)); shell.refresh(true); };
    shell.end = () => { if (shell.placing) shell.endPlacing(); drop(); panel.hidden = true; hud.hidden = true; for (const d of document.querySelectorAll('dialog')) d.remove(); app.canvas.tabIndex = -1; shell.measure(); };
    return shell;
}
