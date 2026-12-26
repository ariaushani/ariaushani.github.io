// Everything the game loads goes through here: beside this file on the site, out of a table in a one-file copy, from disk in tests.
const node = typeof process !== 'undefined' && !!process.versions?.node;
export const asset = name => globalThis.EARTH_FILES?.[name] || new URL('./' + name, import.meta.url).href;
export async function bytes(name) {
    if (node) { const { readFile } = await import('node:fs/promises'); return new Uint8Array(await readFile(new URL('./' + name, import.meta.url))); }
    // A phone that loses the line for a moment gets two more tries; a file that isn't there does not.
    for (let left = 2; ; left--) {
        let got = null, why; try { got = await fetch(asset(name)); if (got.ok) return new Uint8Array(await got.arrayBuffer()); why = new Error(`${name}: ${got.status}`); } catch (e) { why = e; }
        if (!left || got && got.status < 500 && !got.ok) throw why; await new Promise(go => setTimeout(go, 700 * (3 - left)));
    }
}
export const json = async name => JSON.parse(new TextDecoder().decode(name.endsWith('.gz') ? await unzip(name) : await bytes(name)));
export async function unzip(name) { return new Uint8Array(await new Response(new Blob([await bytes(name)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
// A picture just as it was saved: no colour management, no alpha tricks, so numbers kept in pixels come back unchanged.
export async function picture(name, options = {}) { return createImageBitmap(new Blob([await bytes(name)]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...options }); }
