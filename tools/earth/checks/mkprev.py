# Puts the game in a folder of its own, for the private preview: every path relative, no .gz names.
import re, shutil, json, sys
from pathlib import Path
import os
R = Path('/home/user/ariaushani.github.io'); O = Path(__file__).parent / 'prev'; shutil.rmtree(O, ignore_errors=True); O.mkdir()
E = Path(os.environ['SNAP']) / 'play/earth' if os.environ.get('SNAP') else R / 'play/earth'; files = []; flags = {}
def put(src, to, text=None):
    d = O / to; d.parent.mkdir(parents=True, exist_ok=True)
    if text is None: shutil.copyfile(src, d)
    else: d.write_text(text)
    files.append({'as': to, 'path': str(d)})
page = (E / 'index.html').read_text()
page = re.sub(r'\n\s*<link rel="(?:icon|apple-touch-icon|manifest|canonical)"[^>]*>', '', page); page = re.sub(r'\n\s*<meta (?:property="og:|name="twitter:)[^>]*>', '', page)
page = page.replace('href="/site.css"', 'href="site.css"').replace('/play/earth/', '').replace('"/font/', '"font/').replace(', viewport-fit=cover', '')
page = re.sub(r'\n\s*<nav id="other".*?</nav>', '', page, flags=re.S); page = page.replace('href="/', 'href="https://ariaushani.me/')
page = page.replace('</title>', '</title>\n    <meta name="claude:search" content="A strategy game on a realistic globe of the Earth, played in the browser. The player leads one country of today\'s world, builds industry and forces, and makes alliances, trade deals and war. Dark interface over a photo-like planet that zooms from orbit to the ground.">', 1)
put(None, 'index.html', page); put(None, 'site.css', (R / 'site.css').read_text().replace("url('/font/", "url('font/"))
for f in ('saira-expanded.woff2', 'geist.woff2'): put(R / 'font' / f, 'font/' + f)
for f in sorted(E.rglob('*')):
    if not f.is_file() or f.name == 'index.html': continue
    to = str(f.relative_to(E))
    if to.startswith('flags/'): flags[to] = f.read_text(); continue
    if to == 'assets.js': t = f.read_text(); a = "new URL('./' + name, import.meta.url)"; assert a in t; put(None, to, t.replace(a + '.href', "new URL('./' + name.replace(/\\.gz$/, '.bin'), import.meta.url).href"))
    elif to.endswith('.css'): put(None, to, f.read_text().replace("url('/font/", "url('font/").replace('url(/font/', 'url(font/'))
    else: put(f, re.sub(r'\.gz$', '.bin', to))

# One script and one pack of data, so that the preview is a few files only.
import subprocess
P = O.parent / 'prevpack'; shutil.rmtree(P, ignore_errors=True); P.mkdir(); (P / 'font').mkdir()
subprocess.run([str(O.parent.parent / 'npm/node_modules/.bin/esbuild'), str(O / 'main.js'), '--bundle', '--external:node:fs/promises', '--format=esm', '--minify-whitespace', '--minify-syntax', '--charset=utf8', '--log-level=error', '--outfile=' + str(P / 'game.js')], check=True)
data = {f['as']: (O / f['as']).read_bytes() for f in files if f['as'].split('/')[0] in ('data', 'tex', 'models')}; data.update({k: v.encode() for k, v in flags.items()})
index, blob = {}, b''
for k, v in data.items(): index[k] = [len(blob), len(v)]; blob += v
(P / 'world.bin').write_bytes(blob); (P / 'world.json').write_text(json.dumps(index))
page = page.replace('<script type="module" src="main.js"></script>', """<script type="module">
        // Everything the game reads lies in one file here: world.bin, with world.json to say where each thing is.
        const say = document.querySelector('#hud .soft'), [index, answer] = await Promise.all([fetch('world.json').then(r => r.json()), fetch('world.bin')]), parts = []; let got = 0; const all = Object.values(index).reduce((s, [, n]) => s + n, 0);
        for (const reader = answer.body.getReader(); ;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; if (say) say.textContent = `Fetching the world, ${Math.min(99, Math.round(got / all * 100))}%`; }
        const world = new Blob(parts), KIND = { svg: 'image/svg+xml', webp: 'image/webp', json: 'application/json' }; globalThis.EARTH_FILES = {};
        for (const name in index) globalThis.EARTH_FILES[name] = URL.createObjectURL(world.slice(index[name][0], index[name][0] + index[name][1], KIND[name.split('.').pop()] || ''));
        for (const name in globalThis.EARTH_FILES) if (name.endsWith('.bin')) globalThis.EARTH_FILES[name.replace(/\\.bin$/, '.gz')] = globalThis.EARTH_FILES[name];
        await import('./game.js');
    </script>"""); assert 'world.bin' in page
(P / 'index.html').write_text(page)
for f in ('site.css', 'earth.css', 'font/saira-expanded.woff2', 'font/geist.woff2'): shutil.copyfile(O / f, P / f)
print([(str(f.relative_to(P)), f.stat().st_size) for f in sorted(P.rglob('*')) if f.is_file()])
