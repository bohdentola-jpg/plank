// Pack the phone version into one HTML file that plays straight from a phone:
//   node hardcount/tools/build-mobile.mjs        → hardcount/dist/hardcount-mobile.html
// esbuild bundles src/main.js and three.js into a single inline script (a
// classic script, so it runs from a file:// page too), the stylesheet goes in
// inline, and HC_MOBILE turns the touch controls on (src/mobile/). Nothing is
// loaded at run time: the game makes its pictures and sounds itself.
// Uses the esbuild in node_modules if there is one, else fetches it with npx.
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const root = fileURLToPath(new URL('../..', import.meta.url));
const hc = join(root, 'hardcount');
const entry = join(hc, 'src/main.js');
const three = join(root, 'vendor/three.module.js');
const out = join(hc, 'dist/hardcount-mobile.html');
const ESBUILD = '0.24.2';

async function bundle() {
  const opts = { entryPoints: [entry], bundle: true, format: 'iife', minify: true, target: 'es2020', alias: { three }, write: false, logLevel: 'warning', legalComments: 'none' };
  try {
    const esbuild = await import('esbuild');
    const r = await esbuild.build(opts);
    return r.outputFiles[0].text;
  } catch (e) {
    if (e?.code !== 'ERR_MODULE_NOT_FOUND') throw e;
  }
  const tmp = join(tmpdir(), `hc-mobile-${process.pid}.js`);
  execFileSync('npx', ['--yes', `esbuild@${ESBUILD}`, entry, '--bundle', '--format=iife', '--minify', '--target=es2020', `--alias:three=${three}`, '--legal-comments=none', `--outfile=${tmp}`, '--log-level=warning'], { stdio: 'inherit' });
  const js = await readFile(tmp, 'utf8');
  await rm(tmp, { force: true });
  return js;
}

const js = await bundle();
const css = await readFile(join(hc, 'style.css'), 'utf8');
// (the script sits inside the page: no "</script" in it may end it early)
const inline = js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
<meta name="theme-color" content="#000000" />
<title>HARD COUNT — 7-on-7 Football</title>
<style>
${css}
</style>
<script>window.HC_MOBILE = true;</script>
</head>
<body>
<div id="room">
  <div id="tv-screen">
    <canvas id="screen"></canvas>
    <div id="tv-glass"></div>
  </div>
  <div id="room-hint">tap to turn on the tv</div>
</div>
<script>
${inline}
</script>
</body>
</html>
`;
await mkdir(join(hc, 'dist'), { recursive: true });
await writeFile(out, html);
console.log(`wrote ${out} (${(html.length / 1024 / 1024).toFixed(2)} MB)`);
