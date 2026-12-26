// Boot, settings, the main loop and the way between hub and missions.
import { Pipeline } from './gfx/pipeline.js';
import { initMaterials } from './gfx/materials.js';
import { initGuns } from './models/guns.js';
import { Input } from './game/input.js';
import { Game } from './game/game.js';
import { Sfx } from './audio/sfx.js';
import { Music } from './audio/music.js';
import { UI } from './ui.js';
import { Menus } from './menus.js';
import { store, clamp, breathe } from './util.js';
export const QUALITY = { low: { shadow: 1024, shadowR: 34, grass: 0, fine: 26, tex: 256 }, medium: { shadow: 2048, shadowR: 48, grass: 5000, fine: 38, tex: 512 }, high: { shadow: 3072, shadowR: 62, grass: 14000, fine: 48, tex: 512 }, ultra: { shadow: 4096, shadowR: 74, grass: 26000, fine: 70, tex: 1024 } };
const DEF = { quality: 'high', fov: 64, sens: 1, adsSens: 1, vol: .8, musicVol: .7, sfxVol: 1, bob: 1, shake: 1, subs: true, autoSprint: false, autoReload: true, dyn: true, showFps: false };
class App {
  constructor() {
    this.set = { ...DEF, ...store.get('set', {}) }; this.canvas = document.getElementById('view'); this.ui = new UI(document.getElementById('ui')); this.ui.app = this; const q = new URLSearchParams(location.search); this.q = q; if (q.has('quality')) this.set.quality = q.get('quality');
    try { this.pipe = new Pipeline(this.canvas); } catch (e) { this.ui.open('<div class="big"><h1>No WebGL 2</h1><p>EMBERLINE draws everything with your graphics card, and this browser would not give it access. Turn on hardware acceleration, or open the game in a current version of Chrome, Edge or Firefox.</p></div>', 'end'); throw e; }
    this.quality = QUALITY[this.set.quality]; this.pipe.setQuality(this.set.quality); initMaterials(this.pipe.r, this.quality.tex); initGuns(this.pipe.r); this.input = new Input(this.canvas); this.input.onUnlock = () => this.pause(); this.sfx = new Sfx(this.set); this.music = new Music(this.sfx, this.set); this.menus = new Menus(this); this.view = null; this.Q = QUALITY; this.last = 0; this.ft = 16; this.scaleK = 1; addEventListener('resize', () => this.resize()); this.resize(); document.addEventListener('visibilitychange', () => { if (document.hidden && this.game && !this.game.net) this.pause(); }); requestAnimationFrame((t) => this.tick(t)); window.app = this;
  }
  save() { store.set('set', this.set); this.sfx.volumes(); this.music.volumes?.(); }
  resize() { this.pipe.resize(); for (const v of [this.game, this.hub]) if (v?.cam) { v.cam.aspect = innerWidth / innerHeight; v.cam.updateProjectionMatrix(); } }
  operator() { return store.get('op', { camo: 'ember', skin: 'warm' }); }
  loadout() { const l = store.get('load', {}); return [{ id: l.p || 'warden', optic: l.po || 'holo', sup: !!l.ps }, { id: l.s || 'sidewinder', sup: !!l.ss }]; }
  get sens() { return .0021 * this.set.sens; }
  tick(t) {
    requestAnimationFrame((q) => this.tick(q)); const raw = Math.min(250, t - this.last); this.last = t; const dt = Math.min(.05, raw / 1000 || .016); this.ft += (raw - this.ft) * .06; const g = this.game;
    if (this.manual) return; if (g && g.ready) { this.step(dt); } else if (this.hub && !this.loading) this.hub.frame(dt); this.music.update(dt); this.adapt(dt);
  }
  step(dt) { const g = this.game, look = this.input.poll(dt, this.sens * (g.player.ads > .5 ? this.set.adsSens : 1)); if (!g.paused) { g.update(dt * (g.slow || 1), look); this.ui.frame(g, dt); g.renderFrame(dt * (g.slow || 1)); } else if (g.net) { g.freeze = true; g.update(dt, { x: 0, y: 0, mx: 0, my: 0 }); this.ui.frame(g, dt); g.renderFrame(dt); } this.input.end(); }
  adapt(dt) { // trade resolution for smoothness
    this.at = (this.at || 0) + dt; if (this.at < 1) return; this.at = 0; if (this.set.showFps) { this.ui.perf.hidden = false; this.ui.perf.textContent = `${Math.round(1000 / this.ft)} fps  ${Math.round(this.pipe.scale * 100)}%  ${this.pipe.r.info.render.calls} calls  ${(this.pipe.r.info.render.triangles / 1e6).toFixed(1)}M tris`; } else this.ui.perf.hidden = true; if (!this.set.dyn || !this.game?.ready || this.game.paused) return; let s = this.scaleK; if (this.ft > 22) s -= .07; else if (this.ft < 15) s += .03; s = clamp(s, .5, 1); if (Math.abs(s - this.scaleK) > .02) { this.scaleK = s; this.pipe.scale = s; this.pipe.resize(); }
  }
  async toHub(where) { if (this.game) { await this.ui.fade(true, 500); this.game.mode?.dispose?.(); this.game.dispose(); this.game = null; } this.ui.show(false); this.ui.letterbox(false); this.ui.board(null); this.ui.dead(null); this.ui.boss(null); this.input.enabled = false; this.input.unlock(); this.pipe.expo = 1; this.pipe.fx.fade = 0; if (!this.hub) { const { Hub } = await import('./hub.js'); this.hub = new Hub(this); await this.hub.build((s, k) => this.ui.loading({ step: s, k })); } else this.hub.enter(); this.sfx.loop('rotor', true); this.music.play('hub'); this.ui.loading(null); this.ui.fade(false, 900); this.menus[where || 'main'](); }
  // factory builds the mode once the world is ready
  async start(map, o, card, factory) {
    this.loading = true; this.sfx.resume(); this.ui.loading({ ...card, map, k: 0, step: 'Loading' }); this.menus.hide(); await breathe(); this.input.lock(); this.sfx.loop('rotor', false); this.music.play(null); if (this.game) { this.game.mode?.dispose?.(); this.game.dispose(); this.game = null; } await breathe();
    const g = this.game = new Game(this); try { await g.load(map, { diff: store.get('diff', 'regular'), loadout: this.loadout(), ...o }, (s, k) => this.ui.loading({ step: s, k: k * .95 })); g.mode = factory(g); await g.mode.begin?.(); this.ui.loading({ step: 'Warming up', k: .98 }); await g.warm(); } catch (e) { console.error(e); this.loading = false; this.game = null; this.ui.loading({ step: 'This map failed to load: ' + e.message }); await new Promise((r) => setTimeout(r, 2500)); return this.toHub(); }
    this.ui.loading(null); this.ui.show(true); this.input.enabled = true; this.input.clear(); this.input.dx = this.input.dy = 0; g.ready = true; this.loading = false; this.last = performance.now(); g.mode.intro?.(); if (!this.input.locked && !this.q.has('dev')) this.menus.click(); return g;
  }
  pause() { const g = this.game; if (!g?.ready || g.over || g.paused) return; g.paused = true; this.sfx.duck(true); this.input.enabled = false; this.input.unlock(); this.menus.pause(); }
  async unpause() { const g = this.game; if (!g) return; this.menus.hide(); await this.input.lock(); g.paused = false; g.freeze = false; this.sfx.duck(false); this.input.enabled = true; this.input.clear(); this.last = performance.now(); }
}
const app = new App();
const dev = app.q.get('dev');
if (dev) app.start(dev, { sky: app.q.get('sky') || undefined, loadout: (app.q.get('load') || 'warden,sidewinder').split(',').map((s) => { const [id, optic] = s.split(':'); return { id, optic }; }) }, { title: dev }, (g) => ({ begin() { const a = g.world.P[app.q.get('at') || 'start'] || g.world.anchorA; g.player.place(a, +(app.q.get('yaw') || 0)); }, onKill() {} })); else app.toHub('splash');
