// Bundles everything (engine, art, fonts, styles) into one double-clickable HTML file.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const b64 = p => readFileSync(new URL(p, import.meta.url)).toString('base64');
const font = (fam, wt, p) => `@font-face{font-family:'${fam}';font-weight:${wt};font-display:block;src:url(data:font/woff2;base64,${b64(p)}) format('woff2')}`;
const F = './node_modules/@fontsource/';
const fonts = [
  font('Chango', 400, F + 'chango/files/chango-latin-400-normal.woff2'),
  ...[400, 600, 700].map(w => font('Fredoka', w, F + `fredoka/files/fredoka-latin-${w}-normal.woff2`)),
].join('\n');
const r = await build({ entryPoints: [new URL('./src/main.js', import.meta.url).pathname], bundle: true, format: 'iife', write: false, minify: !process.argv.includes('--dev'), target: 'es2022', legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const css = readFileSync(new URL('./src/style.css', import.meta.url), 'utf8');
const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GOOBER BOWL</title><meta name="claude:search" content="GOOBER BOWL is a cartoon 5-on-5 football video game set in space, in the spirit of backyard sports games. Players pick plays, throw, run and lateral across 27 planets, with a comedic story mode, free roam, shops and practice stadiums. Bright 3D graphics; keyboard, mouse or PS5 controller."><style>${fonts}\n${css}</style></head>
<body><canvas id="gl"></canvas><div id="ui"></div><script>${js}</script></body></html>`;
writeFileSync(new URL('./GOOBER-BOWL.html', import.meta.url), html);
console.log('GOOBER-BOWL.html', (html.length / 1048576).toFixed(2) + ' MB');
