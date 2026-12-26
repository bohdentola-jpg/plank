"""Packs the whole game into one HTML file that runs from a double-click, offline:  python3 tools/single.py  ->  saltwind.html"""
import base64, glob, gzip, os, re, urllib.request
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); rd = lambda p: open(os.path.join(R, p), encoding='utf8').read(); b64 = lambda b: base64.b64encode(b).decode()
page = rd('index.html'); css = rd('game.css')
# font (Archivo, SIL Open Font License): embed the Latin subset so nothing is fetched
link = re.search(r'<link rel="stylesheet" href="(https://fonts\.googleapis\.com/[^"]+)">', page); get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'}), timeout=60).read()
faces = [f for s, f in re.findall(r'/\* ([\w-]+) \*/\s*(@font-face \{.*?\})', get(link.group(1).replace('&amp;', '&')).decode(), re.S) if s == 'latin']; assert faces
font = '\n'.join(re.sub(r'url\((https://[^)]+)\)', lambda m: f'url(data:font/woff2;base64,{b64(get(m.group(1)))})', f) for f in faces)
page = page.replace(link.group(0), '').replace('<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n', ''); assert 'fonts.g' not in page
page = page.replace('<link rel="stylesheet" href="game.css">', '<style>\n/* Archivo font: SIL Open Font License 1.1 */\n' + font + '\n' + css + '\n</style>')
page = re.sub(r'<script type="importmap">.*?</script>\n?', '', page)
# modules: relative imports become names that an import map points at in-memory copies
mods = {'three': 'vendor/three.module.min.js', 'sw/three.core.min': 'vendor/three.core.min.js', **{'sw/' + os.path.basename(f)[:-3]: 'js/' + os.path.basename(f) for f in sorted(glob.glob(os.path.join(R, 'js', '*.js')))}}
def code(p):
    s = rd(p); s = re.sub(r'''(from\s*|import\s*)(["'])\./([\w.]+)\.js\2''', r'\1\2sw/\3\2', s); assert not re.search(r'</script|<!--', s, re.I), p; return s
out = [f'<script type="text/plain" data-mod="{n}">{code(p)}</script>' for n, p in mods.items()]
for f in sorted(glob.glob(os.path.join(R, 'assets', '*'))):
    n = 'assets/' + os.path.basename(f); d = open(f, 'rb').read(); z = n.endswith('.json'); out.append(f'<script type="text/plain" data-file="{n}" data-type="{dict(json="application/json", webp="image/webp", png="image/png")[n.split(".")[-1]]}"{" data-gz" if z else ""}>{b64(gzip.compress(d, 9, mtime=0) if z else d)}</script>')
boot = r'''<script>
(() => { // serve the embedded files to the game
  const el = {}, urls = {}, real = window.fetch.bind(window); for (const e of document.querySelectorAll('[data-file]')) el[e.dataset.file] = e;
  const key = (u) => { u = String(u && u.url || u); const i = u.lastIndexOf('assets/'); return i >= 0 && el[u.slice(i)] ? u.slice(i) : null; };
  const bytes = (k) => { const s = atob(el[k].textContent), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return a; };
  window.fetch = async (u, o) => { const k = key(u); if (!k) return real(u, o); const e = el[k], h = { headers: { 'content-type': e.dataset.type } }; let b = new Blob([bytes(k)]); return new Response('gz' in e.dataset ? b.stream().pipeThrough(new DecompressionStream('gzip')) : b, h); };
  const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src'); Object.defineProperty(HTMLImageElement.prototype, 'src', { ...d, set(u) { const k = key(u); d.set.call(this, k ? urls[k] ||= URL.createObjectURL(new Blob([bytes(k)], { type: el[k].dataset.type })) : u); } });
  const imports = {}; for (const m of document.querySelectorAll('[data-mod]')) imports[m.dataset.mod] = URL.createObjectURL(new Blob([m.textContent], { type: 'text/javascript' }));
  const s = document.createElement('script'); s.type = 'importmap'; s.textContent = JSON.stringify({ imports }); document.head.append(s);
})();
</script>
<script type="module">import 'sw/main';</script>'''
tag = '<script type="module" src="js/main.js"></script>'; assert page.count(tag) == 1; lic = '<!--\nthree.js license\n' + rd('vendor/THREE-LICENSE.txt').replace('--', '- -') + '\n-->'
page = page.replace(tag, lic + '\n' + '\n'.join(out) + '\n' + boot); p = os.path.join(R, 'saltwind.html'); open(p, 'w', encoding='utf8').write(page); print(p, round(os.path.getsize(p)/1048576, 1), 'MB')
