// The end of the story, as far as it is open: how a people is remembered, a picture of their town to keep or to send, and the ways on from there. And what the page says about the end of an age.
import { AGES, TRADITIONS } from '../data/index.js';
import { KINS, WAYS } from '../data/ways.js';
import { yearAt } from '../sim/core.js';
import { closes, finished } from '../sim/story.js';
import { build, headcount, home } from '../sim/town.js';
import { came } from '../sim/dangers.js';
import { held } from '../sim/ways.js';
import { add, button, icon, listed, lower, make, num, upper } from './dom.js';

// The last age that is open leads to the end of the story, every other one to the next age.
export function onward(s, part = 1) {
    const A = AGES[s.age], much = `${Math.round(part * 100)}%`; if (finished(s)) return { title: 'Their story is told', short: 'Their story is told', ready: 'Their story is told', says: `${s.name} lives on. Stay as long as you like.`, left: 'Their story is told, and the town lives on.', do: 'See it again' };
    if (closes(s)) return { title: 'The end of the story', short: `The story: ${much}`, ready: `The story of ${s.name} can be told`, says: 'You choose when. You can stay in the town afterwards.', left: 'What is left now is the end of their story.', stays: 'Afterwards you can stay, or begin again.', do: 'Tell it' };
    return A ? { title: `The next age: ${A.name}`, short: `To ${A.name}: ${much}`, ready: 'Your people are ready for a new age', says: 'You choose when. What you have built stays.', left: 'What is left now is the turn to the next age.', stays: 'What you have built stays, and grows with you.', do: 'Begin a new age' } : { title: 'The last age', short: 'The last age', says: 'There is no age after this one. How it ends is up to you.', left: 'The story has been told. Your people live on.' };
}

/* ---------- how they are remembered ---------- */

const known = s => s.traditions.map(id => TRADITIONS.find(t => t.id === id)).filter(Boolean), nameOf = s => known(s).at(-1)?.name || 'Keepers of the fire', years = s => num(yearAt(s, s.t)), times = n => ['no time', 'once', 'twice', 'three times', 'four times'][n] || `${n} times`;
// What they did, in lines that are true for this people only: [sign, words].
function deeds(s) {
    const ways = Object.entries(held(s)).filter(([id]) => WAYS[id]), sum = {}; for (const [id, n] of ways) sum[WAYS[id].kin] = (sum[WAYS[id].kin] || 0) + n; const top = Object.keys(sum).sort((a, b) => sum[b] - sum[a])[0], own = ways.filter(([id]) => WAYS[id].kin === top).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => lower(WAYS[id].name));
    const them = s.peoples.find(p => p.id === s.rival?.id)?.name, races = Object.values(s.rival?.won || {}), first = races.filter(w => w === 'us').length, great = home(s).places.filter(p => p.built >= 1 && build(p).line === 'wonder').map(p => `the ${lower(build(p).name)}`), D = came(s), homes = Object.values(s.world?.held || {}).map(h => h.name).filter(Boolean);
    return [
        top && [KINS[top].icon, `Round the spring fires they became a people of the ${lower(KINS[top].name)}: ${listed(own)}.`],
        great.length && ['crown', `They built ${listed(great)}.`],
        them && races.length && ['peoples', first === races.length ? `Their great work was finished before that of the ${them}${first > 1 ? ', both times' : ''}.` : first ? `Once their great work was finished first, and once that of the ${them}.` : `The ${them} finished their great work first${races.length > 1 ? ', both times' : ''}. It still hurts a little.`],
        D.all && ['warn', D.held === D.all ? `Danger came ${times(D.all)}, and they were ready every time.` : D.held ? `Danger came ${times(D.all)}. They were ready ${times(D.held)}.` : `Danger came ${times(D.all)}, and found them unprepared. They are still here.`],
        homes.length && ['flag', `${listed(homes.slice(0, 3))} ${homes.length === 1 ? 'is their daughter, and still sends' : 'are their daughters, and still send'} bread.`]
    ].filter(Boolean);
}
// What the same choices, made otherwise, would have made of them.
const others = s => TRADITIONS.filter(t => t.age === s.age && !s.traditions.includes(t.id)).map(t => t.name);

/* ---------- the picture ---------- */

const W = 1080, H = 1350, DOT = 2, LOW = .3, EDGE = 64;
// The town at evening, with its name and what it became. → a canvas. Without the fine picture it is whatever the page shows.
async function card(app) {
    const s = app.s, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H; g.fillStyle = '#07090C'; g.fillRect(0, 0, W, H); g.imageSmoothingEnabled = false;
    try { const shot = app.views.town?.photo?.(W / DOT, H / DOT, LOW); if (shot) { const { w, h, data } = shot, t = document.createElement('canvas'), q = t.getContext('2d'), out = q.createImageData(w, h); t.width = w; t.height = h; for (let j = 0; j < h; j++) out.data.set(data.subarray((h - 1 - j) * w * 4, (h - j) * w * 4), j * w * 4); q.putImageData(out, 0, 0); g.drawImage(t, 0, 0, W, H); } } catch (e) { console.warn('No picture of the town.', e); }
    await Promise.all(['800 90px "Saira Expanded"', '600 40px Geist'].map(f => document.fonts?.load(f))).catch(() => {}); const shade = (y0, y1, ...stops) => { const d = g.createLinearGradient(0, y0, 0, y1); stops.forEach((a, i) => d.addColorStop(i / (stops.length - 1), `rgb(7 9 12 / ${a})`)); g.fillStyle = d; g.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); }; shade(0, 190, .72, 0); shade(H * .56, H, 0, .74, .95, 1);
    const write = (words, y, font, size, colour) => { do g.font = font.replace('#', size); while (g.measureText(words).width > W - EDGE * 2 && --size > 20); g.fillStyle = colour; g.fillText(words, EDGE, y); return size; }; g.textBaseline = 'alphabetic';
    g.fillStyle = s.colour; g.fillRect(EDGE, 62, 26, 26); g.font = '700 32px "Saira Expanded"'; g.fillStyle = '#F2F5F7'; g.fillText('FIRST FIRE', EDGE + 44, 87); if (link()) { g.font = '500 30px Geist'; g.textAlign = 'right'; g.fillText(link().replace(/^https:\/\/|\/$/g, ''), W - EDGE, 86); g.textAlign = 'left'; }
    write(s.name.toUpperCase(), H - 208, '800 #px "Saira Expanded"', 116, '#F2F5F7'); write(nameOf(s), H - 136, '600 #px Geist', 52, '#C8FF3E'); write(`From a campfire to ${num(headcount(s))} people in ${years(s)} years`, H - 76, '400 #px Geist', 36, '#C3CBD3'); return c;
}
// The address of the game, but only where it really is: a copy somewhere else has none to give.
const link = () => { const a = document.querySelector('link[rel=canonical]')?.href; return a && new URL(a).origin === location.origin ? a : ''; };
// Sends the picture to whatever the device offers. Where it offers nothing, the picture goes to the downloads and the words are copied.
async function send(app, file, src) {
    const s = app.s, words = `${s.name}, ${lower(nameOf(s))}: from a campfire to ${num(headcount(s))} people in ${years(s)} years. What will yours become?`, all = { files: [file], text: [words, link()].filter(Boolean).join(' ') };
    if (navigator.canShare?.(all)) try { await navigator.share(all); return ''; } catch (e) { if (e.name === 'AbortError') return ''; }
    const a = document.createElement('a'); a.href = src; a.download = file.name; document.body.append(a); a.click(); a.remove(); const copied = await navigator.clipboard?.writeText(all.text).then(() => true, () => false); return `The picture is with your downloads${copied ? ', and the words for it are copied' : ''}. If it is not, hold it down or right-click it to keep it.`;
}

/* ---------- the page ---------- */

export function closingScene(app, stage) {
    const s = app.s, told = known(s).slice(-2).map(t => t.story).join(' '), left = others(s);
    stage('closing', `How ${s.name} is remembered`, (d, h, close) => {
        const img = make('img'), says = make('p', 'muted'); let file = null; img.alt = `The town of ${s.name} at evening. ${nameOf(s)}.`; img.width = W; img.height = H; says.setAttribute('role', 'status');
        const share = button('btn', 'Share the picture', async () => { if (file) says.textContent = await send(app, file, img.src); }), quiet = (words, press) => button('btn quiet', words, press);
        card(app).then(c => { img.src = c.toDataURL('image/png'); c.toBlob(b => { if (b) file = new File([b], `first-fire-${lower(s.name).replace(/[^a-z0-9]+/g, '-')}.png`, { type: 'image/png' }); }, 'image/png'); });
        add(d, make('figure', '', img), make('div', 'stack', make('p', 'over', `The end of the story. Year ${years(s)}`), h, told && make('p', 'says', told), make('ul', 'opens', ...deeds(s).map(([sign, words]) => make('li', '', icon(sign), make('span', '', words)))),
            make('div', 'keys', share, quiet('Keep a copy of the game', () => { app.copy(); says.textContent = 'The file is with your downloads. Open it on any device from the title.'; })), says,
            make('p', 'muted', left.length ? `Another first night, another place, other cards at the spring fire: they could have been known as ${listed(left.map(n => `the ${lower(n).replace(/^the /, '')}`), 'or')}.` : '', ` The later ages are not open yet. When the next one is, ${s.name} can go on from here.`), make('div', 'keys', quiet('Stay with them', close), quiet('Begin again', () => { close(); app.title.again(s); }))));
    }, { esc: close => close() });
}
