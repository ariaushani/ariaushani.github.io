// The line between two browsers. They find each other through the free server of PeerJS and then talk directly; where a network does not allow that, through its relay. Nothing is loaded and nobody is asked before somebody wants to play a friend.
//   const p = createPair({ code, host, on })     on.ready()  the link works now     on.open(ms)  the other one is there, and a message takes that long there and back     on.hear(message)     on.lost()  he is gone
//   on.away()  nobody at the other end yet, it goes on trying     on.full()  two are already playing     on.trouble()  no line to the server, it goes on trying     on.blocked()  they see each other, but no line comes about
//   p.say(message)     p.close()
const NAME = 'ariaushani-overrun-', SIGNS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; export const newCode = () => [...crypto.getRandomValues(new Uint32Array(7))].map(v => SIGNS[v % SIGNS.length]).join(''), isCode = s => /^[2-9A-HJ-KM-NP-Z]{7}$/.test(s);
let asked = null; const load = () => asked ||= new Promise((yes, no) => { if (globalThis.Peer) return yes(); const s = document.createElement('script'); s.src = new URL('./peerjs.js', import.meta.url).href; s.onload = yes; s.onerror = () => { asked = null; s.remove(); no(new Error('peerjs')); }; document.head.append(s); });
export function createPair({ code, host, on }) {
    let peer = null, line = null, done = false, timer = 0, tries = 0, pings = [], up = false; const later = (f, ms) => { clearTimeout(timer); timer = setTimeout(() => { if (!done) f(); }, ms); }, say = m => { if (line?.open) line.send(m); };
    function use(c) {
        line = c; up = false; pings = []; const ask = () => { if (c === line && c.open && !done) { say({ ping: performance.now() }); if (pings.length < 6) setTimeout(ask, 90); } };
        c.on('open', ask); if (c.open) ask(); c.on('data', m => { if (c !== line || done || !m || typeof m !== 'object') return; if ('ping' in m) return say({ pong: m.ping }); if ('pong' in m) { const ms = performance.now() - m.pong; if (!(ms >= 0)) return; pings.push(ms); if (pings.length === 5 && !up) { up = true; clearTimeout(timer); on.open(pings.slice().sort((a, b) => a - b)[3]); } return; } if ('full' in m) { if (!host) { close(); on.full(); } return; } on.hear(m); });
        const gone = () => { if (c !== line || done) return; line = null; if (up) { close(); on.lost(); } else if (!host) later(call, 1500); }; c.on('close', gone); c.on('error', gone);
    }
    // The one who was invited calls; until the other one is there, again and again.
    function call() { if (!peer || peer.destroyed) return open(); if (peer.disconnected) { try { peer.reconnect(); } catch { return open(); } return later(call, 1500); } if (line && !up) { const old = line; line = null; old.close(); } use(peer.connect(NAME + code, { reliable: true, serialization: 'json' })); later(() => { if (++tries === 2) on.blocked(); call(); }, 14000); }
    async function open() {
        try { await load(); } catch { if (!done) { on.trouble(); later(open, 4000); } return; } if (done) return; peer?.destroy(); const p = peer = host ? new globalThis.Peer(NAME + code, { debug: 0 }) : new globalThis.Peer({ debug: 0 });
        p.on('open', () => { if (p !== peer || done) return; if (host) on.ready(); else if (!line) call(); }); p.on('connection', c => { if (done || p !== peer) return c.close(); if (line && (up || line.open)) { c.on('open', () => { c.send({ full: 1 }); setTimeout(() => c.close(), 800); }); return; } use(c); });
        p.on('disconnected', () => { if (p !== peer || done || up) return; later(() => { if (p === peer && p.disconnected && !p.destroyed) try { p.reconnect(); } catch { open(); } }, 800); });
        p.on('error', e => { if (p !== peer || done || up) return; if (e.type === 'peer-unavailable') { line = null; on.away(); later(call, 2500); } else if (e.type === 'unavailable-id') later(open, 3000); /* my own name from before: the server has not forgotten it yet */ else { on.trouble(); later(open, 3000); } });
    }
    // A phone that shows another app for a while closes the line to the server: come back to it at once.
    const back = () => { if (document.hidden || done || up || !peer) return; if (peer.destroyed) open(); else if (peer.disconnected) try { peer.reconnect(); } catch { open(); } }; document.addEventListener('visibilitychange', back);
    function close() { if (done) return; done = true; clearTimeout(timer); document.removeEventListener('visibilitychange', back); const p = peer, c = line; setTimeout(() => { c?.close(); p?.destroy(); }, 250); } open(); return { say, close, get up() { return up; }, peer: () => peer };
}
