// Settings, saved games, help, and the page behind "More" on a phone.
import { block, button, each, icon, lower, make, panel, switcher, text, toggle } from './dom.js';
import { ago, filePick, slotList } from './title.js';
import { FITS } from './shell.js';
import { seasonName, year, yearAt } from '../sim/core.js';

panel('more', {
    title: 'More', icon: 'more',
    open(box, app) {
        const ul = make('ul', 'list'); box.append(ul);
        return { refresh(s) { const all = [...app.shell.tabs().slice(FITS), ['settings', 'Settings', 'settings', null, 'Saved games, music and sounds, help.']]; app.head({ title: `${s.name}, ${lower(seasonName(s))} of year ${year(s)}` }); each(ul, all, t => t[0], ([id, name, sign, , says]) => { const dot = make('i', 'dot'); return { el: make('li', '', button('item', [icon(sign), make('span', 'words', make('b', '', name), make('small', '', says)), dot, make('span', 'go', icon('back'))], () => app.open(id, null, { keep: true }))), dot, id }; }, row => { row.dot.hidden = s.ui.tabs?.[row.id] !== 1; }); } };
    }
});

panel('settings', {
    title: 'Settings', icon: 'settings',
    open(box, app) {
        const S = app.settings, says = make('p', 'muted'), kept = make('p', 'muted'), lives = make('p', 'muted'), games = make('div'); says.setAttribute('role', 'status');
        const tunes = toggle('Music', on => app.set('tunes', on), 'Comes and goes with the seasons and with what happens. On an iPhone it also plays when the phone is set to silent, and it stops other music.'), noises = toggle('Sounds', on => app.set('noises', on), 'The fire, birds and people of the town, and a sign for whatever happens.'), tips = toggle('Advice', on => app.set('advice', on), 'A line under your goals when something could go better. Real trouble is always shown.'), calmly = toggle('Small questions wait for me', on => app.set('patient', on), 'Otherwise your people decide by themselves after a while.'), still = toggle('Less movement', on => app.set('still', on), 'The picture jumps to a place instead of gliding.'), q = switcher([['auto', 'Automatic'], ['fine', 'Fine'], ['light', 'Light']], v => app.set('quality', v), 'Picture'), w = switcher([['normal', 'Normal'], ['large', 'Large']], v => app.set('words', v), 'Size of the words'); q.set(S.quality); w.set(S.words);
        async function list() { const { ul } = await slotList(app, (n, at) => at === app.slot ? [make('span', 'tag', 'this game')] : [button('btn quiet small', n ? 'Save here instead' : 'Save here', async () => { if (n && !await app.ask({ title: `Replace ${n.name}?`, text: 'The game in this place is lost.', yes: 'Replace it', no: 'No' })) return; app.slot = at; await app.keep(); says.textContent = `Saved in place ${at}. The game goes on from there.`; list(); }, n ? `Save this game over ${n.name}` : `Save this game in place ${at}`)]); games.replaceChildren(ul); } list();
        box.append(block('This game', kept, lives, games, make('div', 'row wrap', button('btn quiet', 'Save now', async () => { const ok = await app.keep(); says.textContent = ok ? 'Saved.' : 'This browser does not let the game keep anything. Save it to a file.'; list(); }), button('btn quiet', 'Save to a file', () => app.copy()), filePick(app, async s => { if (await app.ask({ title: `Open ${s.name}?`, text: 'It takes the place of the game you are playing. Save that to a file first if you want to keep it.', yes: 'Open it', no: 'No' })) app.start(s, app.slot, false); }, says)), says),
            block('Music and sounds', tunes.el, noises.el), block('Picture and words', still.el, make('p', '', 'Picture'), make('p', 'muted', 'Choose Light if the game stutters or the phone gets warm.'), q.el, make('p', '', 'Size of the words'), w.el), block('Help', tips.el, calmly.el, button('btn quiet', 'How it works, and the keys', () => app.open('help', null, { keep: true }))), block('', button('btn quiet', 'Save and go to the title', () => app.leave())));
        let firm = false; app.store.kept().then(ok => { firm = ok; });
        return { refresh(s) { text(lives, `It is in this browser only${firm ? '' : ', and some browsers clear a page that was not opened for a week or more'}. ${s.ui.copied ? `Your last copy in a file is from year ${yearAt(s, s.ui.copied)}.` : 'There is no copy in a file yet.'}`); tunes.set(S.tunes); noises.set(S.noises); tips.set(S.advice); calmly.set(S.patient); still.set(S.still); text(kept, app.unsafe ? 'This browser does not let the game keep anything. Save it to a file before you leave.' : `Saved by itself every 20 seconds, and when you leave. Last saved ${app.kept ? ago(app.kept) : 'just now'}.`); } };
    }
});

const KEYS = [['Space', 'Stop the time, and go on'], ['1  2  3', 'Speed: normal, double, four times. While someone asks: the answer'], ['T  B  R  W', 'Town, build, ideas, world'], ['G', 'Goals'], ['F', 'To the fire'], ['M', 'Music and sounds on or off'], ['Arrows', 'Move the picture'], ['+  −', 'Closer, further away'], ['Q  E', 'Turn the picture'], ['Enter', 'Put a building where the ghost stands'], ['Esc', 'Back, or close']];
panel('help', {
    title: 'How it works', icon: 'help',
    open(box) {
        const li = (sign, b, t) => make('li', '', icon(sign), make('span', 'words', make('b', '', b), make('small', '', t)));
        const from = make('ul', 'plain'), link = (words, to) => { const a = make('a', '', words); a.href = to; a.rel = 'noopener'; a.target = '_blank'; return a; };
        import('../view/globe-map.js').then(m => from.append(...m.CREDITS.map(([what, who, to, right, rightTo, note]) => make('li', '', `${what}: `, link(who, to), right && ', ', right && (rightTo ? link(right, rightTo) : right), '.', note && ` ${note}`)))).catch(() => box.querySelector('.credits')?.remove());
        box.append(make('ul', 'opens', li('story', 'The card at the top is what to do now', 'Press "Show me", and the game takes you there. The two lines under it are this chapter, and how far you are in this age.'), li('people', 'People do everything', 'Tap a place and give it people. They gather, build, think and teach.'), li('clock', 'Everything is counted a season', 'A season is one minute. "+6" next to food means six more every season, after everyone has eaten.'), li('lock', 'A grey button says why', 'It tells you what is missing, how long that takes, and where to get it.'), li('winter', 'Winter comes every fourth season', 'Fields and berries rest, and fires burn wood. Fill your stores in autumn.'), li('health', 'You cannot lose', 'A bad year costs something, but your people never disappear, and you can always go on.'), li('save', 'The game waits for you', 'Nothing happens while you are away.')),
            block('Keys', make('dl', 'keys-list', ...KEYS.map(([k, t]) => make('div', '', make('dt', '', ...k.split('  ').map(x => make('kbd', '', x))), make('dd', '', t))))), block('With a finger', make('ul', 'plain', make('li', '', 'Drag to move, pinch to come closer.'), make('li', '', 'Tap a building or a wild place to open it.'), make('li', '', 'Push a page down to close it.'))), Object.assign(block('Where the map of the world comes from', from), { className: 'block credits' })); return { refresh() {} };
    }
});
