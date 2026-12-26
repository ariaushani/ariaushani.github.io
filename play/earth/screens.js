// The pages around the war: loading, title, choosing a country, the menu, help, and the end. Each shows itself when `ui.mode` says so.
//
// const screens = createScreens(g);   screens.update(state) every frame   screens.help()   screens.back()   screens.loading(share, text)   screens.fail(text)
import { attr, button, date, flag, heading, make, mark, refill, show, style, text } from './dom.js';
import { icon } from './icons.js';
import { ACCESS, CREDITS, HELP, NOTICE } from './screen-help.js';
import { createOver } from './screen-over.js';
import { createSetup } from './screen-setup.js';

const QUALITY = [['Low', 'For phones and older computers.'], ['Medium', 'Shadows and cities, sparing.'], ['High', 'What a good computer manages.'], ['Full', 'Everything, for strong graphics cards.']], SURE = 5000;

export function createScreens(g) {
    const { ui, act, root } = g, page = (name, ...inside) => { const e = make('section', `page ${name}`, ...inside); e.hidden = true; return e; }, named = (e, id) => { e.setAttribute('aria-labelledby', id); return e; };
    const stage = root.closest('main') || document.body, brand = tag => make(tag, 'brand', 'Foothold', make('span', 'vh', ': '), make('span', 'sub', 'Earth'));
    let shown = null, failed = false, asked = 0, slowed = 0;

    const step = make('p', 'soft', 'Reading the map'), bar = make('div', 'bar load', make('i')); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', 'Loading'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100');
    const loading = page('loading', brand('p'), step, bar);

    const fresh = button('main', '', 'New game'), carry = button('main', ''), how = button('quiet', '', 'How to play'), thanks = button('text', '', 'Credits'), title = page('title', brand('h1'), make('p', 'lead', 'Lead one country of the real world.'), make('p', 'soft', 'Build its industry, win its friends, and decide what its power is for.'), make('p', 'acts', carry, fresh, how, thanks));
    fresh.onclick = () => { ui.pick = -1; ui.mode = 'setup'; }; carry.onclick = () => act.resume(); how.onclick = () => help(); thanks.onclick = () => credits();
    const leaveSetup = () => { if (!setup.back()) ui.mode = 'title'; }, setup = createSetup(g, { back: leaveSetup }); setup.el.hidden = true;

    /* ---------- the menu ---------- */

    const on = button('main', '', 'Carry on'), keep = button('quiet', '', 'Save'), leave = button('quiet', '', 'Save and leave'), learn = button('quiet', '', 'How to play'), quit = button('quiet bad', '', 'Give up'), from = button('text', '', 'Credits'), kept = make('p', 'soft small'); from.onclick = () => credits(); kept.setAttribute('role', 'status');
    on.onclick = () => act.pause(false); leave.onclick = () => act.quit(); learn.onclick = () => help(); keep.onclick = async () => { text(kept, 'Saving'); text(kept, await act.save() ? 'Saved in this browser.' : 'It could not be saved. Is this a private window?'); };
    quit.onclick = () => { if (asked > performance.now()) { asked = 0; act.giveUp(); return; } asked = performance.now() + SURE; text(quit, 'Press again to give up'); };
    const sound = button('switch', ''), detail = make('fieldset', 'tabs', make('legend', '', 'Detail')), says = make('p', 'soft small'); sound.onclick = () => { act.sound(!ui.sound); settings(); };
    const grades = QUALITY.map(([name], q) => { const b = button('', '', name); b.onclick = () => { if (q === ui.quality) return; text(says, 'Loading the world again.'); act.quality(q); }; detail.append(b); return b; });
    const settings = () => { attr(sound, 'aria-pressed', String(!!ui.sound)); refill(sound, [ui.sound], () => [icon(ui.sound ? 'loud' : 'quiet'), ui.sound ? 'Sound on' : 'Sound off']); grades.forEach((b, q) => attr(b, 'aria-pressed', String(q === ui.quality))); text(says, `${QUALITY[ui.quality]?.[1] || ''} A change loads the world again; your war is kept.`); };
    const where = make('p', 'where'), menu = named(page('menu', make('div', 'glass box', heading(2, 'menuname', 'Paused'), where, make('p', 'acts tall', on, leave, keep, learn), make('div', 'choice', detail, says), make('p', 'acts split', sound, from, quit), kept)), 'menuname'); menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-modal', 'true');

    /* ---------- the end, and a lost picture ---------- */

    const over = createOver(g), end = heading(2, 'overname', ''), why = make('p', 'lead'), took = make('p', 'soft'), again = button('main', '', 'Play again'), home = button('quiet', '', 'Back to the title'); again.onclick = () => { act.giveUp(); ui.pick = -1; ui.mode = 'setup'; }; home.onclick = () => act.giveUp();
    const last = named(page('over', make('div', 'glass box wide', end, why, took, over.el, make('p', 'acts', again, home))), 'overname');
    const sorry = make('p', 'lead'), retry = button('main', '', 'Try again'), lost = page('lost', heading(2, '', 'No picture'), sorry, make('p', 'soft', 'A current version of Chrome, Edge, Firefox or Safari with graphics acceleration turned on can show it.'), make('p', 'acts', retry)); lost.setAttribute('role', 'alert'); retry.onclick = () => location.reload();
    root.append(loading, title, setup.el, menu, last, lost);

    /* ---------- how to play ---------- */

    const book = make('dialog', 'glass help'), name = heading(2, 'helpname'), shut = button('shut', 'Close', icon('close')), body = make('div', 'pbody'); named(book, 'helpname'); shut.onclick = () => book.close(); body.tabIndex = 0; body.setAttribute('role', 'region'); named(body, 'helpname');
    book.append(make('header', '', name, shut), body); root.append(book);
    // The clock stands still while you read, and Escape closes the page and nothing else.
    book.onclick = e => { if (e.target === book) book.close(); }; book.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); }); book.addEventListener('close', () => { if (slowed) { act.speed(slowed); slowed = 0; } });
    const read = (title, ...inside) => { text(name, title); mark(book, 'slim', title !== 'How to play'); body.replaceChildren(...inside); if (book.open) { body.scrollTop = 0; return; } if (ui.mode === 'play' && ui.speed) { slowed = ui.speed; act.speed(0); } book.showModal(); body.scrollTop = 0; };
    const help = () => {
        const more = button('text', '', 'Where the Earth in this game comes from'); more.onclick = credits;
        read('How to play', make('div', 'words', ...HELP.map(([sign, name, ...lines]) => make('section', '', heading(3, '', icon(sign), name), ...lines.map(l => make('p', '', l)))), make('section', 'keys', heading(3, '', icon('crosshair'), 'Controls'), ...ACCESS.map(([name, rows]) => make('div', '', heading(4, '', name), make('dl', '', ...rows.flatMap(([k, w]) => [make('dt', '', k), make('dd', '', w)])))))), make('p', 'last', more));
    };
    const link = (words, to) => { const a = make('a', '', words); a.href = to; a.target = '_blank'; a.rel = 'noopener'; return a; };
    const credits = () => read('Credits', make('ul', 'credits', ...CREDITS.map(([what, whose, to, terms, law, more]) => make('li', '', heading(3, '', what), make('p', '', link(whose, to), terms ? ', ' : '', terms ? law ? link(terms, law) : terms : ''), more ? make('p', 'soft', more) : null))), make('p', 'last soft', NOTICE));

    const PAGES = { loading, title, setup: setup.el, pause: menu, over: last }, FIRST = { title: () => ui.saved ? carry : fresh, pause: () => on, over: () => again };
    return {
        help, world(w) { setup.world(w); },
        update(state) {
            const mode = failed ? 'lost' : ui.mode; if (mode === shown) { if (mode === 'setup') setup.update(); if (asked && asked < performance.now()) { asked = 0; text(quit, 'Give up'); } return; }
            const from = shown; shown = mode; stage.dataset.mode = mode; for (const k in PAGES) show(PAGES[k], k === mode); show(lost, failed); if (book.open) book.close();
            if (mode === 'title') { const s = ui.saved, n = s && g.world?.nations[s.me]; show(carry, s); fresh.className = s ? 'quiet' : 'main'; if (s) refill(carry, [s.me, s.t], () => ['Continue', n ? make('span', 'small', `${n.name}, ${date(s.t)}`) : null].filter(Boolean)); }
            if (mode === 'setup') { setup.open(); setup.update(); }
            if (mode === 'pause') { asked = 0; text(quit, 'Give up'); text(kept, ''); settings(); if (state) refill(where, [ui.me, date(state.t)], () => [flag(g.nation(ui.me)), `${g.nation(ui.me).name}, ${date(state.t)}`]); }
            if (mode === 'over' && state) { const [a, b, c] = over.words(state); text(end, a); text(why, b); show(why, b); text(took, c); over.draw(state); }
            if (from !== null && from !== 'loading' && FIRST[mode]) FIRST[mode]().focus({ preventScroll: true });
        },
        back() { if (ui.mode === 'setup') { leaveSetup(); return true; } return false; },
        loading(done, what) { if (what) text(step, what); style(bar, '--v', `${Math.round(done * 100)}%`); attr(bar, 'aria-valuenow', String(Math.round(done * 100))); if (shown === null) { shown = 'loading'; stage.dataset.mode = 'loading'; show(loading, true); } },
        fail(words) { failed = true; text(sorry, words); shown = 'lost'; stage.dataset.mode = 'lost'; for (const k in PAGES) show(PAGES[k], false); show(lost, true); show(root.querySelector('#deck'), false); }
    };
}
