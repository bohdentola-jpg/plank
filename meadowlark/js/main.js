// Everything meets here: loading, the frame loop, moving between lives.
import * as THREE from 'three';
import { bus, clamp, lerp, wait } from './util.js';
import { makeTextures } from './pixel.js';
import { makeMaterials } from './buildings.js';
import { Stage, Rig, Light, makeSky, shared } from './gfx.js';
import { World, PLOTS } from './world.js';
import * as st from './state.js';
import { S, seasonOf } from './state.js';
import * as sim from './sim.js';
import * as U from './ui.js';
import * as input from './input.js';
import * as story from './story.js';
import * as events from './events.js';
import './pages.js';
import * as audio from './audio.js';
const { G } = sim;

// ---------- a world for this ledger ----------
let land = null;
export function freshWorld() {
  sim.clearActors(); for (const k of Object.keys(G.houses)) sim.unplace(k); G.beasts = []; G.flies = []; G.larks = []; G.lines = []; G.extras = []; G.nbCrops = []; G.inside = null; G.marker = null; G.special = null; G.only = false; G.practice = null; G.event = null; G.spots = null;
  if (land) { G.stage.scene.remove(land); land.traverse((m) => { m.geometry?.dispose(); if (m.material) for (const q of [m.material].flat()) { q.map?.dispose?.(); q.dispose(); } m.customDepthMaterial?.dispose(); }); } land = new THREE.Group(); G.stage.scene.add(land); G.world = new World(land); sim.buildBridges();
}
export function settle() { // put the saved homestead on the land
  if (S.plot) { const p = PLOTS.find((q) => q.id === S.plot); sim.buildFences(p, 'homefence', S.house.fences); sim.buildHome(); sim.buildBarn(); sim.place('homewell', makeWell(), p.well[0], p.well[1], { blocks: [[-1, -1, 1, 1]], type: 'well', clear: [-1.4, -1.4, 1.4, 1.4] }); sim.buildProps(); }
  sim.loadThings(); sim.registerGoods(); sim.buildNeighbours(true); sim.buildTown(); sim.buildCamp(S.plot ? 'fire' : 'camp'); sim.populate(); sim.spawnBeasts(); G.dirty = true; const a = sim.active(); if (a) { G.rig.setFollow(a); }
}
import { prop } from './buildings.js'; const makeWell = () => prop('well'); G.fresh = freshWorld; G.settle = settle;

// ---------- frame ----------
let snow = 0, lastT = 0, slow = 0, frames = 0;
export function tick(real) {
  input.update(real); if (S) { sim.step(real); story.update(real); events.update(real); } const hour = (G.hour ?? (S ? S.min / 60 : 9)) % 24, sf = G.seasonF ?? (S ? st.seasonF() : 0.4); G.season = sf; G.rig.update(real); const v = G.rig.v;
  const winter = Math.floor(sf) % 4 === 3 ? 1 : 0, wantSnow = winter ? clamp(((sf % 1) * 12 + 0.6) / 1.6) : 0; snow = Math.abs(wantSnow - snow) > 0.4 ? wantSnow : lerp(snow, wantSnow, real); shared.uSnow.value = snow; const w = S?.weather; G.light.gloom = lerp(G.light.gloom, w === 'storm' ? 1 : w === 'rain' ? 0.8 : w === 'fog' ? 0.7 : w === 'snow' ? 0.55 : w === 'cloud' ? 0.4 : 0, real * 0.8); G.light.cloud = w === 'sun' ? 0.3 : 0.6; G.light.update(hour, sf, snow, v); if (w === 'fog') { G.stage.scene.fog.near = 12; G.stage.scene.fog.far = 58; } if (G.flash > 0) G.stage.grade.expo *= 1 + G.flash * 3;
  G.sky.mesh.position.copy(G.stage.cam.position); G.world.setSeason(sf); G.world.setFlowers(sf);
  const tr = v.pitch < 0.42 ? 118 : 76; G.world.refreshTrees(v.x, v.z, tr);
  for (const a of G.actors.values()) a.draw(); if (S) sim.drawDyn(); let o = null; if (S && !G.cine && !U.blocking() && !G.noHud) { const a = sim.active(); o = a && (!a.work || a.fish) ? sim.options() : null; const h = G.hl; if (o?.tile) { h.visible = true; h.position.set(o.x, G.world.groundY(o.x, o.z) + 0.05, o.z); } else h.visible = false; if (S.min % 1 < 0.2) U.hot(); } else G.hl.visible = false; U.frame(o, G.rig, G.stage); U.floatTick(real, G.rig, G.stage); G.stage.render(); audio.update(real);
}
function loop(t) {
  requestAnimationFrame(loop); const real = Math.min(0.1, (t - lastT) / 1000 || 0.016); lastT = t; if (G.halt) return; try { tick(real); } catch (e) { console.error(e); if (++errs > 40) G.halt = true; }
  // If the machine is struggling, quietly draw fewer pixels.
  if (++frames > 90 && document.visibilityState === 'visible') { slow = lerp(slow, real, 0.03); if (slow > 0.036 && (G.stage.detail || 330) > 210 && !G.noScale) { G.stage.detail = (G.stage.detail || 330) - 30; G.stage.resize(); slow = 0.02; } }
}
let errs = 0;

// ---------- sleeping, waking ----------
let saveT; export const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(st.save, 500); };
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { st.save(); audio.hush(true); } else { audio.hush(false); lastT = performance.now(); } }); addEventListener('pagehide', () => st.save()); setInterval(() => st.save(), 30000);
bus.on('job', () => { sim.buildHome; }); bus.on('built', (w) => { if (w.id.startsWith('barn')) sim.buildBarn(); else if (w.id === 'fences') sim.buildFences(sim.plot(), 'homefence', true); else sim.buildHome(); });
G.wake = () => audio.start();

// Where the page can be swapped for a newer one mid-game, carry the homestead across.
async function handover() {
  const hot = globalThis.claude?.hot; if (!hot?.snapshot) return; const take = (d) => { if (d?.s) st.restore(d.slot | 0, d.s); };
  if (hot.ready) await Promise.race([new Promise((r) => hot.ready((d) => { take(d); r(); })), wait(1500)]); else take(hot.data);
  hot.snapshot(() => (S?.flags?.begun && !S.demo ? { slot: st.slot, s: { ...JSON.parse(JSON.stringify(S)), seen: Date.now() } } : {}));
}

async function boot() {
  await Promise.all(['12px Gothic', '12px Holtwood', '12px Script', '12px Standard', 'bold 12px Standard', 'italic 12px Standard', '12px Shadow'].map((f) => document.fonts.load(f).catch(() => {}))); makeTextures(); makeMaterials(); G.stage = new Stage(U.$('#view')); G.rig = new Rig(G.stage.cam); G.sky = makeSky(); G.stage.scene.add(G.sky.mesh); G.light = new Light(G.stage, G.sky); G.rig.floor = (x, z) => G.world.groundY(x, z) - 0.3; const det = st.pref('detail'); if (det) { G.stage.detail = det; G.stage.resize(); } sim.initBatches(); U.setDevice(U.UI.device); audio.init(G);
  globalThis.__G = G; globalThis.__M = { st, sim, U, input, story, events, audio, tick, THREE, freshWorld, settle, wait }; requestAnimationFrame(loop); await handover(); await story.title(); if ('serviceWorker' in navigator && location.protocol === 'https:' && !globalThis.claude) navigator.serviceWorker.register('./sw.js').catch(() => {});
}
boot().catch((e) => { console.error(e); U.veil.querySelector('span').textContent = 'The axle broke: ' + (/webgl/i.test(e.message) ? 'this browser would not open a 3D (WebGL) view.' : e.message); });
void seasonOf;
