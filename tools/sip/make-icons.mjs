// Renders Sip's icons + iOS launch images with Playwright. Run: node tools/sip/make-icons.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { iconSVG } from './icon.svg.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '../../sip/icons');
mkdirSync(out, { recursive: true });

writeFileSync(join(out, 'favicon.svg'), iconSVG({ full: false }));
writeFileSync(join(out, 'icon-source.svg'), iconSVG({ full: true }));

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });

async function shot(svg, size, file, bg = 'transparent') {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:${bg}"><div style="width:${size}px;height:${size}px">${svg.replace('width="1024" height="1024"', `width="${size}" height="${size}"`)}</div></body></html>`);
  await page.screenshot({ path: join(out, file), omitBackground: bg === 'transparent', clip: { x: 0, y: 0, width: size, height: size } });
}
await shot(iconSVG({ full: true }), 180, 'apple-touch-icon.png', '#1E6BFF');
await shot(iconSVG({ full: false }), 192, 'icon-192.png');
await shot(iconSVG({ full: false }), 512, 'icon-512.png');
await shot(iconSVG({ full: true, pad: 0.18 }), 512, 'maskable-512.png', '#1E6BFF');
await shot(iconSVG({ full: true }), 1024, '../../tools/sip/app-store-icon-1024.png', '#1E6BFF');

// Monochrome notification badge (Android uses the alpha channel).
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="1024" height="1024"><path transform="translate(10 6) scale(.8)" d="M50 3C50 3 46.5 15 36 30C25.5 45 16 55.5 16 67C16 85 31 97 50 97C69 97 84 85 84 67C84 55.5 74.5 45 64 30C53.5 15 50 3 50 3Z" fill="#fff"/></svg>`;
await shot(badge, 96, 'badge-96.png');

// iOS launch images: match the first frame of the splash (droplet centered on the launch color).
const DEV = [
  [1320, 2868, 440, 956, 3], [1206, 2622, 402, 874, 3], [1290, 2796, 430, 932, 3], [1179, 2556, 393, 852, 3],
  [1284, 2778, 428, 926, 3], [1170, 2532, 390, 844, 3], [1125, 2436, 375, 812, 3], [1242, 2688, 414, 896, 3],
  [828, 1792, 414, 896, 2], [750, 1334, 375, 667, 2], [2048, 2732, 1024, 1366, 2], [1668, 2388, 834, 1194, 2], [1640, 2360, 820, 1180, 2],
];
const drop = (px) => `<svg width="${px}" height="${px}" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#62D6FF"/><stop offset=".55" stop-color="#2E8BFF"/><stop offset="1" stop-color="#1E5BEF"/></linearGradient></defs><path d="M50 3C50 3 46.5 15 36 30C25.5 45 16 55.5 16 67C16 85 31 97 50 97C69 97 84 85 84 67C84 55.5 74.5 45 64 30C53.5 15 50 3 50 3Z" fill="url(#g)"/></svg>`;
const links = [];
for (const [w, h, cw, ch, dpr] of DEV) {
  for (const mode of ['light', 'dark']) {
    const bg = mode === 'light' ? '#F2F7FD' : '#050E1C';
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<html><body style="margin:0;background:${bg};width:${w}px;height:${h}px;display:grid;place-items:center">${drop(72 * dpr)}</body></html>`);
    const file = `launch-${w}x${h}-${mode}.png`;
    await page.screenshot({ path: join(out, file) });
    links.push(`  <link rel="apple-touch-startup-image" media="(device-width: ${cw}px) and (device-height: ${ch}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait) and (prefers-color-scheme: ${mode})" href="icons/${file}" />`);
  }
}
await browser.close();

// Inject the launch-image tags into index.html.
const idx = join(here, '../../sip/index.html');
let html = readFileSync(idx, 'utf8');
html = html.replace(/  <!--STARTUP-IMAGES-->[\s\S]*?<!--\/STARTUP-IMAGES-->\n|  <!--STARTUP-IMAGES-->\n/, `  <!--STARTUP-IMAGES-->\n${links.join('\n')}\n  <!--/STARTUP-IMAGES-->\n`);
writeFileSync(idx, html);
console.log('icons + launch images written');
