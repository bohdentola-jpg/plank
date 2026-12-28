// Collects everything the game needs into one self-contained folder, ready to
// drop on any static host:   node chroma2/tools/pack.mjs [outdir]
import { cp, readFile, writeFile, mkdir, rm, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('..', import.meta.url)), out = resolve(process.argv[2] || join(here, 'dist'));
if (resolve(here).startsWith(out)) throw new Error('refusing to write over the game itself');
for (const d of ['src', 'fonts', 'vendor']) { await rm(join(out, d), { recursive: true, force: true }); await mkdir(out, { recursive: true }); await cp(join(here, d), join(out, d), { recursive: true }); }
await cp(join(here, '../vendor/three.module.js'), join(out, 'vendor/three.module.js'));
await cp(join(here, 'style.css'), join(out, 'style.css'));
const about = 'CHROMA CLASH 2 is a playable 3D ink-battler for the browser. You are a chameleon kid who paints the floor, swims through ink and fights 4v4 on nine stages with 54 weapons. It has a walkable plaza with shops, three battle modes against bots, two story modes with bosses, a house to decorate, and mouse, controller and touch controls.';
let html = await readFile(join(here, 'index.html'), 'utf8');
html = html.replace('../vendor/three.module.js', './vendor/three.module.js').replace(/(<title>[^<]*<\/title>)/, `$1\n<meta name="claude:search" content="${about}" />`);
if (html.includes('../vendor')) throw new Error('a path still points outside the folder');
await writeFile(join(out, 'index.html'), html);
const count = async (d) => (await Promise.all((await readdir(d, { withFileTypes: true })).map((e) => (e.isDirectory() ? count(join(d, e.name)) : 1)))).reduce((a, b) => a + b, 0);
console.log(out, await count(out), 'files');
