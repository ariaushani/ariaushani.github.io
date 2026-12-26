// Diplomacy: every country, how it sees you and why, what you have agreed, what you can ask and what it would answer, and what would change its mind.
//
// createTalk(g) is a panel (see hud.js).   offerCard(g, offer, { more, later }) is an offer somebody made to you, with yes and no.
import { GOODS, PACTS, STANDING, TICK, TRADED } from './data.js';
import { amount, attr, button, count, crowd, days, flag, fresh, goods, heading, like, lower, make, mark, refill, setFlag, share, show, style, text, upper } from './dom.js';
import { icon } from './icons.js';
import { ACTS, alliesOf, ask, bagText, choices, foesOf, forceOf, has, kindOf, nameOf, neighboursOf, opinionOf, standing, view } from './talk.js';

const TIES = ['trade', 'calm', 'transit', 'ally'], HARD = ['demand', 'sanction', 'lift', 'end', 'war'], SEND = { trade: 'Propose it', calm: 'Propose it', transit: 'Ask for it', ally: 'Propose it', peace: 'Offer peace', join: 'Call them', gift: 'Send the gift', deal: 'Offer the deal', demand: 'Send the ultimatum', sanction: 'Impose sanctions', lift: 'Lift the sanctions', end: 'End it', war: 'Declare war' };
const signOf = act => act === 'deal' ? 'market' : act;
export const toneOf = score => STANDING.findIndex(s => score < s[0]);          // 0 hostile … 4 trusted
const points = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v))}`;
// 1, 2 or 5 and noughts: the step in which an amount goes up and down.
const nice = v => { if (!(v > 0)) return .1; const p = 10 ** Math.floor(Math.log10(v)); return +([1, 2, 5, 10].map(m => m * p).findLast(m => m <= v * 1.001) || p).toPrecision(2); };

// Reasons as bars to the left and right of a middle line, the weightiest first.
export function reasons(list, most = 8) {
    const top = Math.max(12, ...list.map(r => Math.abs(r.by)));
    return make('ul', 'reasons', ...list.slice(0, most).map(r => { const b = make('span', 'beam', make('i')); b.firstChild.style.setProperty('--v', `${Math.min(100, Math.abs(r.by) / top * 100)}%`); return make('li', r.by >= 0 ? 'plus' : 'minus', make('span', 'why', r.why), b, make('b', '', points(r.by))); }));
}
const bagItems = (g, bag, none) => { const all = Object.entries(bag || {}).filter(([r, n]) => r in GOODS && n > 0).map(([r, n]) => make('li', '', icon(r), make('b', '', amount(r, n)), r === 'money' ? null : ` ${lower(goods(r))}`)); for (const c of bag?.cities || []) all.push(make('li', '', icon('city'), make('b', '', g.city(c).name))); return all.length ? make('ul', 'bag', ...all) : make('p', 'soft', none); };

/* ---------- an offer somebody made to you ---------- */

const NAMES = { demand: 'An ultimatum', join: 'A call for help', peace: 'An offer of peace', deal: 'A deal' };
const MEANS = { peace: 'The war ends where the armies stand, and neither side may attack for half a year.', join: 'You enter their war on their side.', demand: 'If you refuse, or let the time run out, they may go to war with you.', deal: 'Once, as soon as you agree.' };
export function offerCard(g, o, { more = 0, later = null, plain = false } = {}) {
    const from = g.nation(o.from), hard = o.act === 'demand', name = NAMES[o.act] || PACTS[o.act]?.name || ACTS[o.act]?.name || 'An offer', yes = button('yes', '', { demand: 'Give in', join: 'Join the war', peace: 'Make peace' }[o.act] || 'Accept'), no = button('no', '', { demand: 'Refuse', join: 'Stay out', peace: 'Fight on' }[o.act] || 'Decline');
    yes.onclick = () => g.act.order({ do: 'answer', offer: o.id, yes: true }); no.onclick = () => g.act.order({ do: 'answer', offer: o.id, yes: false });
    const see = button('text', '', `More about ${from.name}`), wait = later && button('text', '', 'Later'); see.onclick = () => g.talk(o.from); if (wait) wait.onclick = later;
    const till = make('span', 'till soft', `${days((o.until - (g.state?.t || 0)) / TICK)} left`);
    const swap = o.give || o.want ? make('div', 'swap', make('div', '', make('h4', '', 'You get'), bagItems(g, o.give, 'Nothing more')), make('div', '', make('h4', '', 'You give'), bagItems(g, o.want, 'Nothing'))) : null;
    return make('div', `offer ${hard ? 'hard' : ''}`,
        make('p', 'from', flag(from, 'big'), make('span', 'two', make('span', 'soft', from.name), make('b', '', name)), more ? make('span', 'soft count', `and ${more} more`) : null),
        o.say ? make('p', 'say', `“${o.say}”`) : null, make('p', 'soft', MEANS[o.act] || PACTS[o.act]?.says || ''), swap,
        make('p', 'acts', yes, no, plain ? till : null), plain ? null : make('p', 'acts more', see, wait, till));
}

/* ---------- the panel ---------- */

const SHOWN = { all: 'All', near: 'Neighbours', ally: 'Allies', war: 'At war' };

export function createTalk(g) {
    const { act, note } = g, el = make('div', 'talk'), side = make('div', 'nations'), main = make('div', 'nation'); let state = null, who = -1, show1 = 'all', words = '', deal = null, reply = null, sure = 0, listAs = '', askAs = '';
    const find = make('input'); find.type = 'search'; find.placeholder = 'Find a country'; find.setAttribute('aria-label', 'Find a country'); find.autocomplete = 'off'; find.oninput = () => { words = find.value.trim().toLowerCase(); fill(true); };
    const tabs = make('div', 'tabs small'); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Which countries'); for (const k in SHOWN) { const b = button('', '', SHOWN[k]); b.dataset.k = k; b.onclick = () => { show1 = k; fill(true); }; tabs.append(b); }
    const rows = make('ul', 'rows'), none = make('p', 'soft none'); side.append(make('div', 'seek', icon('search'), find), tabs, rows, none); el.append(side, main);
    const line = new Map(), tie = i => has(state, g.me, i, 'war') ? 'At war' : has(state, g.me, i, 'ally') ? 'Ally' : TIES.filter(k => has(state, g.me, i, k)).map(k => ({ trade: 'Trade', calm: 'Non-aggression', transit: 'Access' })[k]).join(', ');

    const order = () => { const near = new Set(neighboursOf(state, g.me)), ask = new Set(state.offers.filter(o => o.to === g.me).map(o => o.from)), rank = n => (has(state, g.me, n.i, 'war') ? 4e6 : 0) + (ask.has(n.i) ? 2e6 : 0) + (has(state, g.me, n.i, 'ally') ? 3e5 : 0) + (near.has(n.i) ? 2e5 : 0) + (n.major ? 5e4 : 0) + Math.min(4e4, n.gdp); return g.world.nations.filter(n => n.i !== g.me && state.nations[n.i].alive && n.cities.length).sort((a, b) => rank(b) - rank(a)); };
    const fill = again => {
        if (!state) return; const near = show1 === 'near' ? new Set(neighboursOf(state, g.me)) : null;
        const all = order().filter(n => words ? like(n.name, words) : show1 === 'near' ? near.has(n.i) : show1 === 'ally' ? has(state, g.me, n.i, 'ally') : show1 === 'war' ? has(state, g.me, n.i, 'war') : true), as = (words ? all.sort((a, b) => like(b.name, words) - like(a.name, words)) : all).map(n => n.i).join();
        for (const b of tabs.children) attr(b, 'aria-pressed', String(!words && b.dataset.k === show1));
        if (as !== listAs || again) {
            listAs = as; text(none, words ? 'No country of that name.' : { near: 'You have no neighbours on land.', ally: 'You have no allies yet. Trust comes first: trade, keep your word, share an enemy.', war: 'You are at war with nobody.' }[show1] || ''); show(none, !all.length);
            for (const n of all) if (!line.has(n.i)) { const score = make('b', 'score'), ties = make('span', 'soft'), b = button('row', '', flag(n), make('span', 'two', make('b', '', n.name), ' ', ties), ' ', score); b.onclick = () => choose(n.i, true); line.set(n.i, { li: make('li', '', b), b, score, ties }); }
            rows.replaceChildren(...all.map(n => line.get(n.i).li));
        }
        for (const n of all) { const l = line.get(n.i), v = Math.round(opinionOf(state, n.i, g.me)); text(l.score, points(v)); attr(l.score, 'data-tone', String(toneOf(v))); text(l.ties, tie(n.i) || standing(v)); mark(l.ties, 'ill', has(state, g.me, n.i, 'war')); attr(l.b, 'aria-current', n.i === who ? 'true' : null); }
    };

    /* ---------- one country ---------- */

    let parts = null;
    const choose = (i, look) => {
        who = i; deal = null; reply = null; sure = 0; askAs = ''; mark(el, 'one', true); const n = g.nation(i); parts = null; if (!state) return;
        const kind = kindOf(state, i), back = button('back', 'All countries', icon('back')); back.onclick = () => { mark(el, 'one', false); };
        const seeIt = button('text', '', icon('site'), 'Show on the globe'); seeIt.onclick = () => g.look(g.city(n.capital), 60);
        const p = parts = { facts: make('ul', 'nums'), offer: make('div'), mood: make('p', 'verdict'), scale: make('div', 'scale', make('i')), why: make('div'), ties: make('ul', 'ties'), soft: make('div', 'asks'), hard: make('div', 'asks'), ally: make('div', 'whos'), said: make('p', 'reply') };
        p.said.setAttribute('role', 'status'); p.said.hidden = true;
        main.replaceChildren(make('div', 'top', back, flag(n, 'huge'), make('div', '', heading(3, '', n.name), make('p', 'soft', `${kind.name}. ${kind.says}`), seeIt)), p.offer, p.said,
            make('div', 'pair', make('section', '', heading(4, '', 'How they see you'), p.mood, p.scale, p.why), make('section', '', heading(4, '', 'Between you'), p.ties, heading(4, '', 'Compared with you'), p.facts, p.ally)),
            make('section', '', heading(4, '', 'What you can propose'), p.soft), make('section', '', heading(4, '', 'Pressure'), p.hard));
        main.scrollTop = 0; el.parentElement?.scrollTo?.(0, 0); fill(); draw(); if (look) { main.tabIndex = -1; main.focus({ preventScroll: true }); }
    };
    const ratio = (a, b) => { const r = a / Math.max(b, 1e-6); return b < 1e-6 ? '' : r > 1.12 ? `${r >= 10 ? Math.round(r) : r.toFixed(1)} times yours` : r > .88 ? 'like yours' : `${share(r)} of yours`; };

    const draw = () => {
        if (!state || who < 0 || !parts) return; const p = parts, n = g.nation(who), s = state.nations[who], mine = state.nations[g.me]; if (!s.alive) { main.replaceChildren(make('p', 'soft none', `${n.name} is no more.`)); parts = null; return; }
        const v = view(state, who, g.me), score = Math.round(v.score);
        refill(p.mood, [score], () => [make('b', '', v.name), ` ${points(score)} `, make('span', 'soft', 'on a scale from −100 to 100')]); attr(p.mood, 'data-tone', String(toneOf(score))); style(p.scale.firstChild, '--v', `${(score + 100) / 2}%`); attr(p.scale, 'data-tone', String(toneOf(score)));
        refill(p.why, v.reasons.map(r => [r.why, Math.round(r.by)]), () => v.reasons.length ? [reasons(v.reasons)] : [make('p', 'soft', 'You have had little to do with each other so far. Trade is a good way to begin.')]);
        const pact = state.pacts[g.me < who ? `${g.me}-${who}` : `${who}-${g.me}`] || {}, bar1 = state.sanctions[`${g.me}-${who}`] !== undefined, bar2 = state.sanctions[`${who}-${g.me}`] !== undefined;
        refill(p.ties, [has(state, g.me, who, 'war'), TIES.map(k => has(state, g.me, who, k)), bar1, bar2, pact.truce > state.t ? Math.ceil((pact.truce - state.t) / TICK / 5) : 0], () => [
            has(state, g.me, who, 'war') ? note.explain(make('li', 'ill', icon('war'), 'At war'), () => ({ title: 'At war', says: `Since ${days((state.t - pact.war) / TICK)}. Your forces may cross their borders, and theirs yours.` })) : null,
            ...TIES.map(k => { const on = has(state, g.me, who, k), li = make('li', on ? 'on' : 'off', icon(on ? k : 'minus'), PACTS[k].name, make('span', 'vh', on ? ', agreed' : ', not agreed')); li.tabIndex = 0; return note.explain(li, () => ({ title: PACTS[k].name, value: on ? 'Agreed' : 'Not agreed', says: PACTS[k].says })); }),
            pact.truce > state.t ? make('li', 'on', icon('truce'), `Truce for ${days((pact.truce - state.t) / TICK)}`) : null, bar1 ? make('li', 'ill', icon('sanction'), 'Your sanctions on them') : null, bar2 ? make('li', 'ill', icon('sanction'), 'Their sanctions on you') : null
        ].filter(Boolean));
        const f = forceOf(state, who), mf = forceOf(state, g.me), own = i => state.cities.reduce((c, x) => c + (x.owner === i), 0), nukes = s.missiles?.nuke || 0;
        refill(p.facts, [Math.round(f), Math.round(mf), own(who), nukes, Math.round((s.worth || 0) * 100)], () => [
            make('li', '', icon('forces'), 'Forces ', make('b', '', ratio(f, mf) || amount('money', f))), make('li', '', icon('economy'), 'Economy ', make('b', '', ratio(s.worth || n.gdp, mine.worth || g.nation(g.me).gdp))), make('li', '', icon('people'), 'People ', make('b', '', crowd(n.pop * 1000))), make('li', '', icon('city'), 'Cities ', make('b', '', own(who))), nukes ? make('li', 'warn', icon('nuke'), 'Nuclear missiles ', make('b', '', nukes)) : null].filter(Boolean));
        const al = alliesOf(state, who), fo = foesOf(state, who); refill(p.ally, [al, fo], () => [['Their allies', al], ['At war with', fo]].filter(([, l]) => l.length).map(([t, l]) => make('p', '', make('span', 'soft', t), ...l.slice(0, 9).map(i => g.who(i, 'small')), l.length > 9 ? make('span', 'soft', `and ${l.length - 9} more`) : null)));
        const offers = state.offers.filter(o => o.to === g.me && o.from === who); refill(p.offer, offers.map(o => o.id), () => offers.map(o => offerCard(g, o, { plain: true })));
        show(p.said, reply); if (reply) { text(p.said, reply.text); mark(p.said, 'ill', !reply.yes); }
        asks();
    };

    /* ---------- what you can ask, and what they would say ---------- */

    const id = c => `${c.act} ${c.what || ''} ${c.against ?? ''}`, verdict = q => q.never ? ['Not possible', 'soft'] : q.yes ? ['Would say yes', 'well'] : q.chance > .3 ? ['Not quite', 'warn'] : ['Would say no', 'ill'];
    const asks = () => {
        const all = choices(state, g.me, who), part = hard => all.filter(c => HARD.includes(c.act) === hard);
        if (deal && !all.some(c => id(c) === deal.id)) deal = null;
        for (const [box, hard] of [[parts.soft, false], [parts.hard, true]]) refill(box, [part(hard).map(c => [id(c), c.ask.never || Math.round(c.ask.chance * 40), c.act === deal?.act && id(c) === deal.id])], () => part(hard).map(c => card(c, hard)));
        if (deal) work();
    };
    const card = (c, hard) => {
        const open = deal?.id === id(c), free = hard && c.act !== 'demand' || c.act === 'gift' || c.act === 'deal', [say, tone] = free ? ['', ''] : verdict(c.ask), meter = !free && !c.ask.never ? make('span', 'meter', make('i')) : null; if (meter) { meter.firstChild.style.setProperty('--v', share(c.ask.chance)); meter.dataset.tone = tone; }
        const b = button('ask', '', icon(signOf(c.act)), make('span', 'two', make('b', '', c.name), make('span', tone || 'soft', free || c.act === 'demand' && c.ask.never ? c.says : c.ask.never || `${say}, ${share(c.ask.chance)} in favour`)), meter, icon('more', 'turn'));
        b.setAttribute('aria-expanded', String(open)); b.onclick = () => { deal = open ? null : begin(c); reply = null; sure = 0; askAs = ''; draw(); };
        return make('div', `ask-card ${open ? 'open' : ''}`, b, open ? deal.el : null);
    };
    const begin = c => {
        const stock = state.nations[g.me].stock, d = { id: id(c), act: c.act, what: c.what, against: c.against, calls: c.calls || [], name: c.name, says: c.says, give: {}, want: {}, el: make('div', 'work') };
        if (c.act === 'gift') d.give.money = nice(stock.money * .1); if (c.act === 'demand') d.want.money = nice(Math.min(state.nations[who].stock.money, state.nations[who].stock.money * .3) || .1);
        d.trade = !['sanction', 'lift', 'end', 'war'].includes(c.act); return d;
    };
    const bagOf = b => { const out = {}; for (const r in b) if (r === 'cities' ? b.cities.length : b[r] > 0) out[r] = b[r]; return Object.keys(out).length ? out : null; };
    // The offer in hand: the reasons for and against as it stands, and what you add to it.
    const work = () => {
        const d = deal, q = ask(state, g.me, who, d.act, bagOf(d.give), bagOf(d.want), d.against), free = !d.trade || d.act === 'gift', as = JSON.stringify([d.give, d.want, q.never, q.yes, Math.round(q.chance * 100), q.reasons.map(r => [r.why, Math.round(r.by)]), q.help, sure > performance.now()]); if (as === askAs && d.el.firstChild) return; askAs = as;
        const focus = d.el.contains(document.activeElement) ? document.activeElement.dataset.f : null, them = nameOf(state, who), now = sure > performance.now(), risky = ['war', 'demand', 'sanction', 'end'].includes(d.act), [say, tone] = verdict(q), ready = !q.never && (d.act !== 'deal' || bagOf(d.give) || bagOf(d.want)) && (d.act !== 'gift' || bagOf(d.give));
        const go = button(`send ${d.act === 'war' ? 'bad' : ''}`, '', now ? 'Press again to be sure' : SEND[d.act] || 'Send'); go.dataset.f = 'go'; if (!ready) go.setAttribute('aria-disabled', 'true');
        go.onclick = () => { if (!ready) { g.say(q.never || 'Put something into it first.'); return; } if (risky && !now) { sure = performance.now() + 4500; work(); return; } sure = 0; send(d); };
        const ways = q.help.map(h => { const m = /\$([\d.,]+)([MBT])/.exec(h), total = m ? (d.give.money || 0) + +m[1].replace(',', '') * { M: .001, B: 1, T: 1000 }[m[2]] : 0, rich = total <= g.mine.stock.money, add = m && d.trade && rich && button('text', '', 'Add it'); if (add) add.onclick = () => { d.give.money = +total.toFixed(2); work(); }; return make('li', '', upper(h), '. ', add || (m && !rich ? make('span', 'soft', `You have ${amount('money', g.mine.stock.money)}.`) : null)); });
        const result = free ? null : make('p', `answer ${tone}`, make('b', '', q.never ? q.never : { 'Would say yes': `${upper(them)} would say yes.`, 'Not quite': `${upper(them)} would say no, but it is close.`, 'Would say no': `${upper(them)} would say no.` }[say]));
        d.el.replaceChildren(...[
            d.act !== 'war' ? null : make('p', '', 'Their cities can be taken from that moment, and yours too. The world remembers who began it.'),
            d.act === 'war' && d.calls.length ? make('p', 'warn', `Their allies will be called to help: `, ...d.calls.slice(0, 8).map(i => g.who(i, 'small'))) : null,
            free ? null : make('p', 'soft', d.says), !d.trade ? null : make('div', 'bags', d.act !== 'demand' ? bagWork(d, 'give', d.act === 'gift' ? 'The gift' : 'You add') : null, d.act !== 'gift' ? bagWork(d, 'want', d.act === 'demand' ? 'They must hand over' : 'You ask for') : null),
            result, free || q.never ? null : reasons(q.reasons, 7), free || q.never || q.yes ? null : make('div', 'ways', make('h5', '', 'What would change their mind'), ways.length ? make('ul', '', ...ways) : make('p', '', 'Nothing you could add today. Raise what they think of you first.')), make('p', 'acts', go)
        ].filter(Boolean));
        if (focus) d.el.querySelector(`[data-f="${focus}"]`)?.focus({ preventScroll: true });
    };
    const bagWork = (d, side, name) => {
        const bag = d[side], owner = side === 'give' ? g.me : who, stock = state.nations[owner].stock, box = make('div', 'bagwork', make('h5', '', name));
        for (const r of ['money', ...TRADED]) if (bag[r] !== undefined) {
            const step = nice(Math.max(stock[r] * .06, r === 'money' ? .1 : 1)), less = button('step', `Less ${lower(goods(r))}`, icon('minus')), more = button('step', `More ${lower(goods(r))}`, icon('plus')), out = button('step', `Take ${lower(goods(r))} out`, icon('close')); less.dataset.f = `${side}${r}-`; more.dataset.f = `${side}${r}+`; out.dataset.f = `${side}${r}x`;
            less.onclick = () => { bag[r] = Math.max(0, +(bag[r] - step).toFixed(3)); if (!bag[r]) delete bag[r]; work(); }; more.onclick = () => { bag[r] = Math.min(stock[r], +(bag[r] + step).toFixed(3)); work(); }; out.onclick = () => { delete bag[r]; work(); };
            box.append(make('p', 'item', icon(r), make('span', '', goods(r)), less, make('b', '', amount(r, bag[r])), more, out));
        }
        for (const c of bag.cities || []) { const out = button('step', `Take ${g.city(c).name} out`, icon('close')); out.onclick = () => { bag.cities = bag.cities.filter(x => x !== c); if (!bag.cities.length) delete bag.cities; work(); }; box.append(make('p', 'item', icon('city'), make('span', '', g.city(c).name), out)); }
        const pick = make('select'); pick.dataset.f = `${side}add`; pick.setAttribute('aria-label', `${name}: add something`); pick.append(new Option('Add something', '')); for (const r of ['money', ...TRADED]) if (bag[r] === undefined && stock[r] >= (r === 'money' ? .05 : 1)) pick.append(new Option(`${goods(r)} (${owner === g.me ? 'you have' : 'they have'} ${amount(r, stock[r])})`, r));
        if (['peace', 'deal', 'demand'].includes(d.act)) { const held = state.cities.filter(c => c.owner === owner && !(bag.cities || []).includes(c.i)); if (held.length > 1) { const group = make('optgroup'); group.label = 'Cities'; for (const c of held) group.append(new Option(g.city(c.i).name, `c${c.i}`)); pick.append(group); } }
        pick.onchange = () => { const v = pick.value; if (!v) return; if (v[0] === 'c' && /^c\d/.test(v)) (bag.cities ||= []).push(+v.slice(1)); else bag[v] = Math.min(stock[v], nice(Math.max(stock[v] * .1, v === 'money' ? .1 : 1))); work(); };
        box.append(pick); return box;
    };
    const send = d => {
        const them = nameOf(state, who), give = bagOf(d.give), want = bagOf(d.want), r = act.order({ do: 'talk', to: who, act: d.act, give, want, against: d.against, what: d.what }); if (!r.ok) return;
        const deed = { gift: `You sent ${bagText(state, give)} to ${them}. They will remember it.`, sanction: `Your sanctions on ${them} are in force.`, lift: `Your sanctions on ${them} are lifted.`, end: 'The agreement has ended.', war: `You are at war with ${them}.` }[d.act];
        reply = deed ? { yes: d.act !== 'war', text: deed } : r.yes === undefined ? { yes: true, text: 'Your words are on their way.' } : r.yes ? { yes: true, text: `${upper(them)} said yes: ${lower(d.name)}.` } : { yes: false, text: `${upper(them)} said no. ${r.why ? `${upper(r.why)}.`.replace(/\.\.$/, '.') : ''}` };
        deal = null; askAs = ''; draw(); parts?.said.scrollIntoView({ block: 'nearest' });
    };

    return {
        el, begin() { who = -1; parts = null; deal = null; reply = null; listAs = ''; main.replaceChildren(make('p', 'soft none', 'Choose a country.')); mark(el, 'one', false); },
        open(i) { state = g.state; if (i !== undefined && i !== g.me) { choose(i); return; } if (who < 0 || !state?.nations[who]?.alive) { const wide = !matchMedia('(max-width: 900px)').matches, asked = state?.offers.find(o => o.to === g.me); if (state && (wide || asked)) choose(asked ? asked.from : order()[0].i); } if (matchMedia('(max-width: 900px)').matches && i === undefined && !state?.offers.some(o => o.to === g.me)) mark(el, 'one', false); },
        update(s, slow) { state = s; if (slow) { fill(); draw(); } else if (deal && sure && sure < performance.now()) { sure = 0; work(); } },
        see() { /* numbers move once a second, that is soon enough */ },
        back() { if (deal) { deal = null; askAs = ''; draw(); return true; } if (el.classList.contains('one') && matchMedia('(max-width: 900px)').matches) { mark(el, 'one', false); return true; } return false; }
    };
}
