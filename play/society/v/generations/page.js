// The page of Generations: a face with a candle, small faces that grow, four places one can give years to, and a short farewell between two lives.
import { CRISES } from '../../core/words.js';
import { year } from '../../core/society.js';

const PLACE = { economy: ['fields', 'Economy'], military: ['watch', 'Military'], people: ['houses', 'People'], belief: ['temple', 'Belief'] }, HOLDS = { economy: 'stores', military: 'watch', people: 'houses', belief: 'temple' };
const WHERE = { first: 'court', wedding: 'fire', oath: 'court', grudge: 'court', old: 'court', heir: 'court' }, CRISISAT = { lowriver: 'fields', strangers: 'gate', fever: 'healers', thief: 'stores', raiders: 'boats', strike: 'court', fire: 'houses', highriver: 'boats' };
const FEEL = v => v < 32 ? 1 : v < 50 ? 2 : v < 72 ? 3 : 4, SAYS = ['', 'failing', 'holding', 'doing well', 'thriving'];

export default function open(app) {
    const { kit, stage, V } = app, { make, button, icon } = kit, cap = t => t[0].toUpperCase() + t.slice(1); app.css(new URL('./page.css', import.meta.url));
    const faces = new Map();
    // A face is drawn again only when somebody has visibly grown older.
    function face(who, size) { const step = who.age < 18 ? 2 : 4, a = who.gone ? who.age : Math.floor(who.age / step) * step + (who.age < 2 ? 1 : 0), k = `${who.seed}|${a}|${who.role}|${size}|${who.mood || ''}`; let c = faces.get(k); if (!c) { c = kit.face({ ...who, age: a, size }); if (c.tagName !== 'CANVAS') return c; faces.set(k, c); if (faces.size > 60) faces.delete(faces.keys().next().value); } if (!c.isConnected) return c; const n = c.cloneNode(); n.width = c.width; n.height = c.height; n.getContext('2d').drawImage(c, 0, 0); return n; }

    /* ---------- a life ---------- */

    const nm = make('b'), num = make('span'), bits = Object.fromEntries(['gone', 'rest', 'spent', 'grown', 'flame'].map(k => [k, make('i', k)])), candle = make('div', 'candle', Object.values(bits)), can = make('p', 'ages'), me = button('me', '', () => meet(app.s.x.you.id), 'You'), line = make('div', 'who2', make('p', 'nm', nm, num), candle, can), kin = make('div', 'kin'), life = make('div', 'life', me, line, kin); candle.setAttribute('role', 'img');
    const give = make('div', 'give'), dock = make('div', 'years', life, give), places = Object.keys(PLACE).map(d => { const b = button('', [make('span', 'up', icon(kit.domain(d).icon), make('span', 'how', make('i'), make('i'), make('i'), make('i'))), make('span', '', PLACE[d][1])], () => offer(`year:${d}`)); give.append(b); return [d, b]; }); let was = {};
    const once = (k, v, go) => { if (was[k] === v) return; was[k] = v; go(); };
    function living(s) {
        const x = s.x, y = x.you, a = V.age(s, y), who = V.seen(s, y, 'ruler'), D = V.deeds(s); once('me', `${y.id}${Math.floor(a / 4)}`, () => me.replaceChildren(face(who, app.wide ? 56 : 48))); const name = V.full(y); once('nm', name, () => { nm.textContent = name; }); once('age', a, () => { num.textContent = a; });
        const know = y.can.length ? `knows ${y.can.map(k => V.SKILLS[k].short).join(', ')}` : 'has much to learn', about = x.kids.length + !!x.kin > 2 ? know : `${V.NATURES[y.nat].name}, ${know}`; once('about', about, () => { can.textContent = cap(about); });
        const end0 = x.end0 > 900 ? s.y + 30 : x.end0, end = x.end > 900 ? end0 : x.end, len = Math.max(1, end0 - x.from), at = v => `${Math.min(100, Math.max(0, (v - x.from) / len * 100)).toFixed(1)}%`, kid = x.kids.slice().sort((a, b) => a.born - b.born)[0], g = kid && kid.born + 15 > s.y && kid.born + 15 < end0 ? kid.born + 15 : null;
        once('candle', at(s.y) + at(end) + g, () => { bits.gone.style.width = bits.rest.style.left = bits.flame.style.left = at(s.y); bits.rest.style.width = `calc(${at(end)} - ${at(s.y)})`; bits.spent.style.width = `calc(100% - ${at(end)})`; bits.grown.hidden = g === null; if (g !== null) bits.grown.style.left = at(g); candle.setAttribute('aria-label', `About ${Math.max(0, Math.round(end - s.y))} years are left${g === null ? '' : `. ${kid.n} is grown in ${Math.ceil(g - s.y)} years`}`); });
        const family = [...x.kids.map(k => ({ k, size: Math.round(26 + Math.min(1, V.age(s, k) / 15) * 14) })), ...(x.kin ? [{ k: x.kin, size: 36, kin: true }] : [])].slice(0, 4), key = family.map(({ k, kin }) => [k.id, Math.floor(V.age(s, k) / (kin ? 5 : 2)), k.love < 0, k.role, k.post, D.some(d => d.who === k.id)].join()).join('|');
        once('kin', key, () => kin.replaceChildren(...family.map(({ k, size, kin: own }) => { const b = button([D.some(d => d.who === k.id) ? 'can' : '', k.love < 0 ? 'sour' : '', own && k.role === 'gone' ? 'far' : ''].join(' ').trim(), [make('span', '', face(V.seen(s, k, own ? k.role === 'post' ? k.post : 'worker' : 'ruler'), size)), own ? make('i', '', icon(k.role === 'post' ? kit.domain(k.post).icon : k.role === 'gone' ? 'flag' : k.love < 0 ? 'sad' : 'person')) : null], () => meet(k.id), `${k.n}, ${V.age(s, k)}`); return b; })));
        const need = s.crisis?.phase === 'told' ? D.filter(d => d.learn && /before/.test(d.hint)).map(d => d.domain) : []; for (const [d, b] of places) { const l = FEEL(s.d[d]), on = D.some(o => o.id === `year:${d}`), k = `${l}${on}${need.includes(d)}`; once(d, k, () => { b.dataset.l = l; b.classList.toggle('need', need.includes(d)); on ? b.removeAttribute('aria-disabled') : b.setAttribute('aria-disabled', 'true'); b.setAttribute('aria-label', `${PLACE[d][1]}: ${SAYS[l]}. ${on ? 'Give it two years' : 'Not now'}`); }); }
    }

    /* ---------- two years of it ---------- */

    const close = () => { app.hold('deed', false); kit.card(null); app.refresh?.(); put(); };
    const card = o => { app.hold('deed'); const el = kit.card({ cls: 'gen', ...o, pick: (id, b) => { app.hold('deed', false); o.go(id, b); queueMicrotask(put); } }); put(); return el; };
    // Asks first what it takes, then does it: a year cannot be taken back.
    function offer(id) {
        const s = app.s, D = V.deeds(s), d = D.find(o => o.id === id); if (kit.open || !app.runs) return; app.sound.play('tap'); if (!d) return kit.note(s.x.end - s.y < 3 ? 'There is not enough of your life left for that.' : 'You have only just come back. The town needs you here for a while.', { icon: 'day', now: true });
        const dom = d.domain, k = d.learn && V.SKILLS[d.learn], c = s.crisis, need = /before/.test(d.hint); card({ id: `offer${id}`, at: dom ? PLACE[dom][0] : 'court', title: d.label, text: `${k ? `You learn ${k.short}. ${need ? `It helps with this: ${CRISES[c.id].name[0].toLowerCase()}${CRISES[c.id].name.slice(1)}.` : 'Everything else waits.'}` : 'You know this already, and lend a hand. Everything else waits.'}`, picks: [{ id, label: 'Go', hint: 'two years of your life', icons: [`+${dom}`] }, { id: 'no', label: 'Not now' }], go: a => { if (a !== 'no') app.act(id); else close(); } });
    }
    // Somebody of the family, or oneself.
    function meet(id) {
        const s = app.s, x = s.x, mine = id === x.you.id, k = mine ? x.you : x.kids.find(o => o.id === id) || (x.kin?.id === id ? x.kin : null); if (!k || kit.open && !kit.open.o.asked) return; if (kit.open) return kit.note(told(s, k, mine), { icon: 'person', now: true }); app.sound.play('tap'); const D = V.deeds(s), d = D.find(o => mine ? o.id === 'down' : o.who === id), full = `${V.full(k)}, ${V.age(s, k)}`;
        card({ id: `meet${id}`, who: face(V.seen(s, k, mine || k !== x.kin ? 'ruler' : k.role === 'post' ? k.post : 'worker'), app.wide ? 56 : 48), title: full, text: told(s, k, mine), picks: [...(d ? [{ id: d.id, label: mine ? 'Hand over early' : d.label, hint: mine ? 'you sit at the window, and can be asked' : `${d.hint}, two years of your life` }] : []), { id: 'no', label: 'Back to the town' }], go: a => { if (a !== 'no') app.act(a); else close(); } });
    }
    const told = (s, k, mine) => { const x = s.x, he = k.sex === 'f' ? 'she' : 'he', knows = k.can.length ? k.can.map(q => V.SKILLS[q].name.replace('knows', mine ? 'know' : 'knows')).join(', ') : mine ? 'have learned nothing yet' : 'has learned nothing yet', nat = V.NATURES[k.nat]; if (mine) return [`${cap(nat.name)}. ${nat.why} You ${knows}.`, V.owed(s)].filter(Boolean).join(' '); if (k === x.kin) return `Your ${k.role === 'old' || k.id === x.old?.id ? 'predecessor' : k.sex === 'f' ? 'sister' : 'brother'}, ${nat.name}, ${k.role === 'post' ? `holds ${V.POST[k.post]}` : k.role === 'gone' ? `far away since year ${k.y}` : 'without an office'}. ${cap(he)} ${knows}, and is ${k.love < 0 ? 'bitter' : 'fond of you'}.`; return `Your ${k.sex === 'f' ? 'daughter' : 'son'}, ${nat.name}. ${cap(he)} ${knows}${k.love < 0 ? ', and is angry with you' : k.love > 2 ? ', and loves you' : ''}.`; };

    /* ---------- questions ---------- */

    // The strip with the face stands on whatever is at the bottom just now.
    const put = () => { const c = kit.open, to = c && !c.gone ? c : dock; if (c?.classList.contains('heirs')) { if (life.parentNode !== dock) dock.prepend(life); return; } if (life.parentNode !== to) { to.prepend(life); app.measure(); } };
    let shown = null, opts = null; const spot = q => q.kind === 'storm' ? CRISISAT[q.key] : { economy: 'stores', military: 'watch', people: 'houses', belief: 'temple', stranger: 'gate' }[q.kind !== 'heir' && q.kind !== 'first' && q.who?.role] || WHERE[q.kind] || 'court';
    function question(s, q) {
        if (shown !== q.id) {
            shown = q.id; clearTimeout(back); const own = q.who && q.who.seed === s.x.you.seed; if (q.pass) farewell(s, q); opts = q.pass ? { cls: 'gen heirs', who: null, text: null } : { cls: `gen${q.picks.some(p => p.face) ? ' faces' : ''}`, at: spot(q), who: q.who && !own ? face(q.who, app.wide ? 56 : 48) : null, name: q.who && !own && !family(s, q.who) ? q.who.name : null };
        }
        const el = app.ask(q, opts); if (el && el.done !== q.id) { el.done = q.id; el.querySelectorAll('.pick').forEach((b, i) => { const p = q.picks[i]; if (p?.face) b.querySelector('.n').after(face(p.face, q.pass ? 72 : 44)); }); put(); }
    }
    const family = (s, w) => [s.x.you, s.x.mate, s.x.kin, ...s.x.kids].some(p => p?.seed === w.seed);

    /* ---------- the change ---------- */

    let bye = null;
    function farewell(s, q) {
        bye?.remove(); const x = s.x, you = x.you, w = { ...V.seen(s, you, 'ruler'), gone: true }, a = face(w, 132), b = face({ ...w, mood: 'calm' }, 132), p = q.pass; b.classList.add('stone'); const words = p.line ? [...`“${p.line}”`.matchAll(/\S+\s*/g)].map((m, i) => { const e = make('span', '', m[0]); e.style.animationDelay = `${2.2 + i * .16}s`; return e; }) : null;
        bye = make('div', `farewell${p.down ? ' down' : ''}`, make('div', 'relief', a, b), make('h2', '', V.full(you)), make('p', 'span', `Year ${Math.floor(x.from) + 1} to ${year(s)}`), make('p', 'fate', p.scene), words && make('p', 'line', words)); app.layer.append(bye); app.sound.play('mark'); stage.look('temple', { seconds: 3 }); kit.tell?.(`${V.full(you)}. ${q.text}`);
    }
    function dawn() { if (!bye) return; const b = bye; bye = null; b.classList.add('leave'); setTimeout(() => b.remove(), app.still ? 0 : 900); app.sound.play('begin'); was = {}; }

    /* ---------- what one sees of it in the town ---------- */

    let back = 0; const home = ms => { clearTimeout(back); back = setTimeout(() => { if (app.V === V || app.page) stage.look(null, {}); }, ms); };
    function news(list) { for (let i = list.length; i--;) if (list[i].type === 'mark' && /^grave/.test(list[i].id)) list.splice(i, 1); for (const n of list) if (n.type === 'see') { stage.flare(n.at, n.kind); stage.look(n.at, { seconds: .9 }); if (n.kind !== 'dark') stage.run({ from: n.me ? 'court' : 'houses', to: n.at, n: n.me ? 2 : 5, kind: n.kind === 'repair' ? 'builder' : n.at === 'watch' ? 'guard' : n.at === 'healers' ? 'healer' : n.at === 'temple' ? 'priest' : 'bread', seconds: 3 }); home(3600); } return false; }
    // Whoever holds an office hangs there with a name.
    function names(s) { const k = s.x.kin, on = k?.role === 'post' && !app.V.asks(s) ? HOLDS[k.post] : null; once('sign', on ? `${on}${k.n}${k.love < 0}` : '', () => { kit.sign('kin', null, 'kin'); if (on) kit.sign(on, { text: k.n, icon: k.love < 0 ? 'sad' : kit.domain(k.post).icon, tone: k.love < 0 ? 'bad' : '', id: 'kin' }, 'kin'); }); }

    kit.dock(dock); let first = !app.s.x.past.length && !app.s.x.deeds;
    return {
        refresh(s) {
            living(s); const q = V.asks(s); if (!q) { app.ask(null); shown = null; } if (bye && !q?.pass) dawn(); if (q) question(s, q); put(); names(s);
            if (first && !q && s.y > 5 && !s.x.deeds) { first = false; kit.note('Tap a place or a face: you can give it two years of your life.', { icon: 'person', tone: 'good', seconds: 7 }); }
        }, news,
        tap(hit) { if (hit.domain && !V.asks(app.s)) offer(`year:${hit.domain}`); },
        // On the last page: everybody one has been.
        close() {
            clearTimeout(back); const s = app.s, h = s?.over && s.x.house; bye?.remove(); if (!h) return; const row = (p, i) => make('li', i === h.length - 1 ? 'now' : '', kit.face({ seed: p.seed, sex: p.sex, like: p.like, age: p.age, role: 'ruler', size: 44 }), make('span', '', make('b', '', p.n), make('em', '', p.ep || (i === h.length - 1 ? 'the last one' : ''))));
            setTimeout(() => document.querySelector('.plate.end .text')?.after(make('ul', 'house', h.map(row))), 0);
        }
    };
}
