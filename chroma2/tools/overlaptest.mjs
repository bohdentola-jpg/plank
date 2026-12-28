// Model overlap audit: loads each scene and reports props intersecting other
// props, coplanar faces that z-fight, props floating above or sunk into the
// surface under them, characters standing inside things or each other, feet
// and seats, and Chromeleon part-vs-part clipping across gear combos + poses.
// Writes a JSON report per scene and contact sheets to chroma2/qa/overlap/.
//   node chroma2/tools/overlaptest.mjs                 # every scene + gear
//   node chroma2/tools/overlaptest.mjs plaza tower     # just these
//   node chroma2/tools/overlaptest.mjs gear --shots    # + close-ups of every finding
//   --all  also print assembly overlaps (parts of one builder object) and allowed items
// Exit code 1 when anything is reported that isn't in the ALLOW list below.
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../..', import.meta.url));
const out = fileURLToPath(new URL('../qa/overlap/', import.meta.url));
await mkdir(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const SHEET_HTML = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#20222c;overflow:hidden}canvas{display:block}</style>
<script type="importmap">{ "imports": { "three": "/vendor/three.module.js" } }</script></head><body></body></html>`;
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/__sheet') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(SHEET_HTML); return; }
    if (p.endsWith('/')) p += 'index.html';
    res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream' });
    res.end(await readFile(join(root, p)));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, r));
const origin = `http://127.0.0.1:${server.address().port}`;
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const SCENES = {
  plaza: '?plaza&qa&nonews&name=Tester',
  tower: '?tower&qa&nonews&name=Tester',
  house: '?house&qa&nonews&name=Tester',
  hub: '?story=hub&qa&nonews&name=Tester',
  hub2: '?story=hub2&qa&nonews&name=Tester',
  hub3: '?story=hub3&qa&nonews&name=Tester',
};
const want = args.filter((a) => !a.startsWith('--'));
const todo = want.length ? want : [...Object.keys(SCENES), 'gear'];

// ---------------------------------------------------------------- allow list
// Intended contacts. Each entry matches report items: `kind` (overlap | zfight |
// floating | sunk | char | wander | gear), optional regexes on the labels and
// an optional point + radius. Keep the reason: it's the review trail.
const ALLOW = [
  // ---- characters / furniture (gear)
  { kind: 'furniture', a: /^lamp_floor /, why: 'the arc lamp is made to lean over a chair' },
  { kind: 'furniture', a: /^dartboard .*sticks out/, why: 'the darts stick out of the board' },
  { kind: 'furniture', a: /^rug_splat /, why: 'rugs lie under everything; the splat blobs reach a little past the square' },
  { kind: 'furniture', a: /^bunk_bed .*spills 0\.0[0-9]/, why: 'the ladder rungs stand 5-8 cm past the foot end' },

  // ---- Prism Plaza
  { scene: 'plaza', kind: 'overlap', a: /Box\[0\.22x\d+x0\.22\]|Cylinder\[1\.71x30x1\.8\]/, b: /Box\[(16\.8|13\.2|9\.6)x0\.6x|#9ab8e6/, why: 'Clash Tower: LED corner strips and the spire run through the setback ledges and glass' },
  { scene: 'plaza', kind: 'overlap', a: /Tube\[0\.18x0\.43x0\.49\]/, b: /\(tiles\)/, why: 'ink swimmers: the dive-form tail dips under the ink surface' },
  { scene: 'plaza', kind: 'overlap', a: /Box\[0\.1x0\.1x0\.8\]/, b: /\(brick\)/, why: 'the alley lamp bracket is fixed into the wall' },
  { scene: 'plaza', kind: 'overlap', a: /Cylinder\[0\.49x3\.2x0\.52\]|Box\[2\.5x0\.1x2\.5\]/, b: /concreteDark/, why: 'tree trunks and soil sit down in their planters' },
  { scene: 'plaza', kind: 'overlap', a: /Torus\[5\.36x3\.08x0\.36\]/, b: /facade/, why: 'the tower door arch is set into the podium wall' },
  { scene: 'plaza', kind: 'overlap', a: /Box\[0\.3x4\.6x3\.8\]|Box\[0\.32x4\.2x3\.2\]/, b: /solid#/, why: 'shop door frames are set into the shop walls' },
  { scene: 'plaza', kind: 'overlap', a: /Torus\[1\.84x0\.14x1\.84\]/, b: /\(tiles\)/, why: 'the manhole rim sits flush in the road' },
  { scene: 'plaza', kind: 'sunk', a: /Cylinder\[1\.7x0\.06x1\.7\]/, why: 'the manhole rim sits flush in the road' },
  { scene: 'plaza', kind: 'floating', a: /Sphere\[1\.2x1\.5x1\.2\]/, at: [0, 3.4, 4], r: 0.5, why: 'the fountain\'s paint drop hovers and bobs above the top tier' },
  { scene: 'plaza', kind: 'sunk', a: /cove:Cylinder\[0\.39x2\.2x0\.38\]/, why: 'the sea cave dock\'s piles run up through the deck and down into the water' },
  { scene: 'plaza', kind: 'overlap', a: /drum:|Cylinder\[0\.05x0\.27x0\.27\]#f4f1ea/, b: /\(concrete\)/, why: 'Gate\'s roller head sinks into the tower steps: the in-hand roller pose (arsenal work, reported)' },
  // ---- Clash Tower interior
  { scene: 'tower', kind: 'overlap', a: /Box\[(30\.6x0\.55x0\.5|0\.5x0\.55x30)\]/, why: 'slab-edge bands wrap the slab edges; mullions and wall-mounted doors cross them' },
  { scene: 'tower', kind: 'overlap', a: /Box\[0\.16x40x0\.22\]/, why: 'curtain-wall mullions run through the slabs, glass, ceilings and wall trims' },
  { scene: 'tower', kind: 'overlap', a: /Box\[(12x0\.06x0\.06|0\.06x0\.06x12)\]/, b: /solid#/, why: 'the atrium LED edges are set into the slab edge' },
  { scene: 'tower', kind: 'overlap', a: /Box\[3\.6x0\.16x3\.6\]/, b: /solid#/, why: 'the elevator car floor sits in the lobby pit' },
  { scene: 'tower', kind: 'overlap', a: /Plane\[30x1\.15x0\].*Plane\[30x1\.15x0\]/, why: 'deck parapet glass panes meet at the corners' },
  { scene: 'tower', kind: 'floating', a: /Sphere\[0\.68x0\.68x0\.68\]#3cf03c/, why: 'the Hue Hoops demo ball bounces' },
  // ---- the house
  { scene: 'house', kind: 'overlap', a: /wall\d:Box\[[\d.]+x3\.8x0\.3\]#f7d9e6.*wall\d:Box\[[\d.]+x3\.8x0\.3\]#f7d9e6/, why: 'the outer wall shells overlap at the corners (same material, outside)' },
  { scene: 'house', kind: 'overlap', a: /#fffaf2/, b: /#f7d9e6/, why: 'window sills, heads and jambs are set into the wall openings' },
  { scene: 'house', kind: 'overlap', a: /wall\d:Plane\[0\.75x2\.\d+x0\.07\]/, why: 'curtains gathered by their tie-backs, hanging just in front of the sill' },
  { scene: 'house', kind: 'overlap', a: /wall\d:Buffer\[16\.05x0\.75x0\.05\]/, b: /furn-/, why: 'furniture pushed against the wall meets the 5 cm wainscot rail' },
  { scene: 'house', kind: 'zfight', a: /armory:/, why: 'weapon wall display stands (arsenal work)' },
  { scene: 'house', kind: 'floating', a: /Cone\[0\.18x0\.2x0\.18\]/, why: 'the bobbing marker arrow over the weapon you look at' },
  // ---- story hubs
  { kind: 'overlap', a: /story-decor:Sphere\[0\.(8|75|65|55)x/, b: /solid#|Cylinder\[5\.2x5\.2x5\.2\]/, why: 'pipe elbows where the pipes go into walls, floors and vats' },
  { kind: 'sunk', a: /story-decor:Sphere\[0\.(8|75|65|55)x/, why: 'pipe elbows where the pipes go into the floor' },
  { scene: 'hub', kind: 'overlap', a: /Torus\[0\.23x0\.3x0\.04\]/, b: /Box\[0\.35x0\.6x\d+\]/, why: 'chains hooked over the girders' },
  { scene: 'hub', kind: 'overlap', a: /Box\[14\.6x0\.8x0\.14\]/, b: /Box\[0\.78x0\.5x0\.14\]/, why: 'glass cells set into the Hue Core progress bar' },
  { scene: 'hub', kind: 'char', a: /^Veil$/, why: 'Captain Veil stands inside his own collider (so you can\'t walk through him)' },
  { scene: 'hub3', kind: 'overlap', a: /Plane\[4\.4x0x23\]/, b: /Cylinder\[4\.1x0\.1x4\.1\]/, why: 'a hatch pad standing on the carpet runner' },
];

const near = (p, at, r) => !at || (p && Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]) <= r);
const textOf = (it) => [it.a, it.b, it.label, it.what, it.who, it.pair, it.id && `${it.id} ${(it.issues || []).join('; ')}`, it.clips && `${it.id}#${it.seat} ${it.clips.map((c) => `${c.part}×${c.what} ${c.depth}`).join(', ')}`].filter(Boolean).join(' | ');
// a / b: regexes that must both match the item's text (labels, part pair, issues); at + r: where
function allowed(scene, kind, it) {
  const t = textOf(it);
  return ALLOW.find((a) => (a.scene == null || a.scene === scene) && a.kind === kind
    && (!a.a || a.a.test(t)) && (!a.b || a.b.test(t)) && near(it.at, a.at, a.r ?? 0.6));
}

// ---------------------------------------------------------------- browser
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1100, height: 680 } });
page.setDefaultTimeout(300000);
const pageErrors = [];
page.on('pageerror', (e) => { pageErrors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 200)); });

let problems = 0;
const summary = [];
const shotList = [];
// repeated findings (one per floor, per instance…) collapse into one line
const sigOf = (s) => String(s ?? '').replace(/#\d+$/, '').replace(/solid#\d+/, 'solid');
const show = (title, items, fmt, kind, scene, max = 25) => {
  const bad = [], ok = [];
  for (const it of items) (allowed(scene, kind, it) ? ok : bad).push(it);
  problems += bad.length;
  if (!items.length) return;
  console.log(`  ${title}: ${bad.length} to fix${ok.length ? `, ${ok.length} allowed` : ''}`);
  const groups = new Map();
  for (const it of bad) {
    const k = it.a != null ? [sigOf(it.a), sigOf(it.b)].sort().join(' × ') + (it.fa ? `/${it.fa}/${it.fb}` : '') : JSON.stringify(it);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(it);
  }
  let n = 0;
  for (const g of groups.values()) {
    if (n++ >= max) break;
    console.log(`    ${g.length > 1 ? g.length + '× ' : ''}${fmt(g[0])}`);
  }
  if (groups.size > max) console.log(`    … ${groups.size - max} more kinds in the JSON`);
  if (flag('--all')) for (const it of ok.slice(0, max)) console.log('    (allowed) ' + fmt(it));
  summary.push({ scene, kind: title, fix: bad.length, allowed: ok.length });
  return bad;
};

async function runScene(name) {
  const t0 = Date.now();
  await page.goto(`${origin}/chroma2/index.html${SCENES[name]}`);
  await page.waitForFunction(() => window.__chroma?.mode && !window.__chroma.loadingNow, null, { timeout: 300000 });
  await page.waitForTimeout(1500);
  await page.addStyleTag({ content: 'body > *:not(#game){visibility:hidden !important}' });
  const rep = await page.evaluate(async (n) => (await import('/chroma2/tools/overlap-probe.js')).analyze(n), name);
  await writeFile(join(out, `${name}.json`), JSON.stringify(rep, null, 1));
  console.log(`\n== ${name}: ${rep.recs} meshes in ${rep.props} props, analysed in ${rep.ms} ms (load ${Math.round((Date.now() - t0) / 1000)} s)`);
  const fx = (v) => (Array.isArray(v) ? `(${v.join(', ')})` : v);
  const bad = {};
  bad.overlap = show('prop overlaps', rep.overlap.suspect, (i) => `${i.depth.toFixed(3)} m  ${i.a}  ×  ${i.b}  at ${fx(i.at)}${i.approx ? ' ~' : ''}`, 'overlap', name);
  if (flag('--all')) show('assembly overlaps (informational)', rep.overlap.assembly, (i) => `${i.depth.toFixed(3)} m  ${i.a}  ×  ${i.b}  at ${fx(i.at)}`, 'assembly', name, 40);
  bad.zfight = show('z-fight candidates', rep.zfight, (i) => `sep ${i.sep} (<${i.thr}, view ${i.view} m) area ${i.area}  ${i.a}${i.fa ? '/' + i.fa : ''}  ×  ${i.b}${i.fb ? '/' + i.fb : ''}  at ${fx(i.at)}`, 'zfight', name);
  bad.floating = show('floating props', rep.floating, (i) => `gap ${i.gap}  ${i.label}  at ${fx(i.at)}`, 'floating', name);
  bad.sunk = show('sunk props', rep.sunk, (i) => `sink ${i.sink}  ${i.label}  at ${fx(i.at)}`, 'sunk', name);
  const C = rep.chars;
  show('characters in colliders', C.solids, (i) => `${i.who} in ${i.solid} by ${i.depth} at ${fx(i.at)}`, 'char', name);
  show('characters in props', C.props, (i) => `${i.who} in ${i.what} by ${i.depth} at ${fx(i.at)}`, 'char', name);
  show('characters too close together', C.each, (i) => `${i.a} + ${i.b} ${i.d} m apart at ${fx(i.at)}`, 'char', name);
  show('characters on a spawn point', C.spawn, (i) => `${i.who} ${i.d} m from spawn ${fx(i.spawn)}`, 'char', name);
  show('feet off the ground', C.feet.filter((f) => Math.abs(f.gap) > 0.02), (i) => `${i.who} ${i.foot} gap ${i.gap} at ${fx(i.at)}`, 'feet', name);
  show('seated characters off their seats', C.seat.filter((f) => Math.abs(f.gap) > 0.04), (i) => `${i.who} pelvis gap ${i.gap} at ${fx(i.at)}`, 'seat', name);
  if (rep.seats) show('house seats', rep.seats.filter((s) => Math.abs(s.seatGap) > 0.04 || !Number.isFinite(s.seatGap) || s.feet.some((f) => f < -0.02)), (i) => `${i.item} (${i.use}) pelvis gap ${i.seatGap}, feet ${i.feet.join('/')} at ${fx(i.at)}`, 'seat', name);
  if (rep.wander) show('wanderers walking through props', rep.wander, (i) => `${i.n}× ${i.what} at ${fx(i.at)} (${i.who.join(', ')})`, 'wander', name);
  if (flag('--shots')) {
    let k = 0;
    const take = async (tag, at, size, dir) => {
      await page.evaluate(async ([a, s, d]) => (await import('/chroma2/tools/overlap-probe.js')).shoot(a, s, d), [at, size, dir]);
      await page.waitForTimeout(150);
      const f = `${name}_${String(++k).padStart(2, '0')}_${tag}.png`;
      await page.screenshot({ path: join(out, f) });
      shotList.push(f);
    };
    for (const it of (bad.overlap || []).slice(0, 12)) await take('overlap', it.at, Math.max(0.6, it.depth * 6));
    for (const it of (bad.zfight || []).slice(0, 8)) await take('zfight', it.at, 1.2, it.n.map((v, i) => v + [0.25, 0.3, 0.2][i]));
    for (const it of (bad.floating || []).slice(0, 6)) await take('float', it.at, 1);
  }
}

// ---------------------------------------------------------------- characters
async function runGear() {
  const t0 = Date.now();
  await page.setViewportSize({ width: 1400, height: 1000 });
  await page.goto(`${origin}/__sheet`);
  const G = (kind, opts = {}) => page.evaluate(async ([k, o]) => (await import('/chroma2/tools/overlap-gear.js')).run(k, o), [kind, opts]);
  const rep = {};
  console.log('\n== gear: Chromeleon models');
  rep.feet = await G('feet');
  show('shoes off the ground (idle low point / walk / run, m)', rep.feet.filter((f) => f.idle < -0.01 || f.idle > 0.015 || f.walkMin < -0.02 || f.runMin < -0.025 || f.runMin > 0.015),
    (f) => `${f.shoe}: idle ${f.idle}, walk min ${f.walkMin}, run min ${f.runMin}`, 'feet', 'gear');
  rep.furniture = await G('furniture');
  show('furniture catalog (stands on the floor / footprint / top surface)', rep.furniture, (f) => `${f.id} (${f.kind}): ${f.issues.join('; ')}`, 'furniture', 'gear', 60);
  rep.seats = await G('seats');
  for (const s of rep.seats) s.clips = s.clips.filter((c) => !(c.part === 'tail' && c.depth <= 0.045)); // a curled tail tip brushing a chair back
  show('seats (pelvis gap / feet / body vs furniture)', rep.seats.filter((s) => Math.abs(s.pelvisGap) > 0.035 || s.feet.some((f) => f < -0.015) || s.clips.length),
    (s) => `${s.id}#${s.seat} (${s.use}) pelvis gap ${s.pelvisGap}, feet ${s.feet.join('/')}${s.clips.length ? ', clips ' + s.clips.map((c) => `${c.part}×${c.what} ${c.depth}`).join(', ') : ''}`, 'seat', 'gear');
  rep.clip = await G('clip', { quick: flag('--quick') });
  show(`part clipping over ${rep.clip.configs} gear/pose combos`, rep.clip.pairs,
    (p) => `${p.depth.toFixed(3)} m  ${p.pair}  (${p.n} combos, worst ${p.worst}; e.g. ${p.examples.slice(0, 3).join(', ')})`, 'gear', 'gear', 40);
  rep.weapons = await G('weapons');
  if (rep.weapons.length) {
    console.log(`  weapons in hand (arsenal work, not counted): ${rep.weapons.length}`);
    for (const w of rep.weapons.slice(0, 20)) console.log(`    ${w.depth.toFixed(3)} m  ${w.weapon} ${w.pair} @${w.pose} (${w.clothes})`);
  }
  await writeFile(join(out, 'gear.json'), JSON.stringify(rep, null, 1));
  if (!flag('--nosheets')) {
    const names = await page.evaluate(async () => (await import('/chroma2/tools/overlap-gear.js')).SHEET_NAMES());
    for (const s of names) {
      await G(s);
      await page.waitForTimeout(200);
      await page.screenshot({ path: join(out, `gear_${s}.png`) });
      shotList.push(`gear_${s}.png`);
    }
  }
  console.log(`  (${Math.round((Date.now() - t0) / 1000)} s)`);
  await page.setViewportSize({ width: 1100, height: 680 });
}

// quick loop for fitting hats and crests: `node chroma2/tools/overlaptest.mjs heads`
async function runHeads() {
  await page.setViewportSize({ width: 1400, height: 1000 });
  await page.goto(`${origin}/__sheet`);
  const G = (kind, opts = {}) => page.evaluate(async ([k, o]) => (await import('/chroma2/tools/overlap-gear.js')).run(k, o), [kind, opts]);
  console.log('\n== heads: hat × crest (idle)');
  const rep = await G('heads');
  show('hat / crest / eye clipping', rep.filter((r) => r.hits.length), (r) => `${r.hat} / ${r.crest}: ${r.hits.join(', ')}`, 'gear', 'gear', 60);
  const names = await page.evaluate(async () => (await import('/chroma2/tools/overlap-gear.js')).SHEET_NAMES());
  for (const s of names.filter((n) => /^heads_|^closeups|^outfits/.test(n))) {
    await G(s);
    await page.waitForTimeout(200);
    await page.screenshot({ path: join(out, `gear_${s}.png`) });
  }
}

// ---------------------------------------------------------------- run
for (const s of todo) {
  if (SCENES[s]) await runScene(s);
  else if (s === 'gear') await runGear();
  else if (s === 'heads') await runHeads();
  else console.log('unknown scene', s);
}
await writeFile(join(out, 'summary.json'), JSON.stringify(summary, null, 1));
console.log(`\nreports in chroma2/qa/overlap/  ${shotList.length ? `(${shotList.length} close-ups)` : ''}`);
console.log('page errors:', pageErrors.length);
console.log(problems ? `${problems} findings to fix` : 'clean');
await browser.close(); server.close();
process.exit(problems || pageErrors.length ? 1 : 0);
