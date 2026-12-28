import { loadAthletes } from './athlete.js';
import { Stage } from './stage.js';
import { UI, step, head, esc } from './ui.js';
import { input } from './input.js';
import { audio } from './audio.js';
import { settings, store } from './store.js';
import { loadLeague } from './league.js';
import { Menus } from './menus.js';

const $ = (s) => document.querySelector(s); const bar = $('#boot .bar i'), msg = $('#boot p');
const app = { input, settings, game: null, ui: null, stage: null, scene: null }; window.B27 = app;
async function boot() {
  try {
    const set = (v) => { bar.style.width = Math.round(v * 100) + '%'; }; const fonts = Promise.race([Promise.all(['800 40px "Barlow Condensed"', '700 40px "Barlow Condensed"', '600 16px "Barlow"'].map((f) => document.fonts.load(f).catch(() => 0))), new Promise((r) => setTimeout(r, 3500))]);
    const [L] = await Promise.all([loadLeague(), loadAthletes((v) => set(v * .92)), fonts]); app.L = L; const mob = matchMedia('(pointer:coarse)').matches; if (!store.get('settings') && mob) { settings.gfx = 1; settings.autosprint = true; } Object.assign(audio.set, { sfx: settings.sfx, crowd: settings.crowd, music: settings.music, voice: settings.voice });
    app.stage = new Stage($('#c')); app.stage.quality(settings.gfx); app.ui = new UI(); app.menus = new Menus(app); document.documentElement.dataset.dev = mob ? 'touch' : 'kb'; set(1); app.menus.home(); $('#boot').classList.add('gone'); setTimeout(() => $('#boot').remove(), 600); requestAnimationFrame(loop);
  } catch (e) { console.error(e); msg.textContent = /WebGL|context/i.test(String(e)) ? 'This browser could not start 3D graphics. Try a current Chrome, Edge, Safari or Firefox with hardware acceleration on.' : 'The game files did not finish loading. Reload the page to try again.'; }
}
input.onAny = () => { audio.start(); if (app.wantMusic) audio.music(true); };
app.music = (on) => { app.wantMusic = on; audio.music(on); };
addEventListener('pointerup', (e) => { if (e.pointerType === 'touch' && app.game && e.target?.closest?.('[data-world],.matchup')) app.game.tapped = true; });
let last = 0, slow = 0, n = 0;
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; const dt = Math.min(.1, Math.max(.001, raw)); if (app.hold) return; input.poll(); app.tick(dt); input.end();
  if (raw < .5 && !document.hidden) { slow += (raw - slow) * .03; if (++n > 240 && slow > 1 / 38 && !app.stage.rsLock) { n = 0; const s = app.stage; if ((s.rs || 1) > .62) { s.rs = (s.rs || 1) * .82; s.resize(); } } }
}
app.tick = (dt) => { if (app.game && !app.game.dead) app.game.frame(dt); else { app.game = null; app.ui.nav(dt); app.menus.tick(dt); } };
app.play = (G) => { app.ui.hide(); app.music(false); app.game = G; app.ui.game = G; };
boot();
