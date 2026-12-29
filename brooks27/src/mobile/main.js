// Brooks Mobile 27: boot, frame loop, phone housekeeping.
import { loadAthletes } from '../athlete.js';
import { Stage } from '../stage.js';
import { UI } from '../ui.js';
import { input } from '../input.js';
import { audio } from '../audio.js';
import { settings, store } from '../store.js';
import { loadLeague } from '../league.js';
import { MobileMenus } from './menus.js';
import { lefty } from './game.js';
import { buzz } from './hud.js';

const $ = (s) => document.querySelector(s), bar = $('#boot .bar i');
if (!store.get('settings')) Object.assign(settings, { gfx: 1, diff: 1, quarter: 60, haptic: true, left: false, aimslow: true, autosprint: true });
const app = { input, settings, game: null, ui: null, stage: null }; window.B27 = app;
/** Wider than a phone? The game sits in a phone-shaped frame, so the shared phone styles must apply there too. */
function phoneStyles() { if (innerWidth <= 620) return; for (const sh of document.styleSheets) try { for (const r of sh.cssRules) if (r.media && /max-width/.test(r.media.mediaText)) r.media.mediaText = 'all'; } catch { /* font sheet from another origin */ } }
app.prefs = () => { Object.assign(audio.set, { sfx: settings.sfx, crowd: settings.crowd, music: settings.music, voice: settings.voice }); audio.vol(); buzz.on = settings.haptic !== false; lefty(!!settings.left); };

async function boot() {
  try {
    if (location.protocol === 'http:' || (location.protocol === 'https:' && !window.claude)) document.head.insertAdjacentHTML('beforeend', '<link rel="manifest" href="mobile.webmanifest"><link rel="apple-touch-icon" href="assets/icon-192.png">');
    phoneStyles(); const set = (v) => { bar.style.width = Math.round(v * 100) + '%'; };
    const fonts = Promise.race([Promise.all(['800 40px "Barlow Condensed"', '700 40px "Barlow Condensed"', '600 16px "Barlow"'].map((f) => document.fonts.load(f).catch(() => 0))), new Promise((r) => setTimeout(r, 3500))]);
    const [L] = await Promise.all([loadLeague(), loadAthletes((v) => set(v * .92)), fonts]); app.L = L; app.prefs();
    app.stage = new Stage($('#c')); app.stage.pr = [1, 1.5, 2]; app.stage.quality(settings.gfx); app.ui = new UI(); app.menus = new MobileMenus(app); set(1);
    app.menus.start(); $('#boot').classList.add('gone'); setTimeout(() => $('#boot').remove(), 600); requestAnimationFrame(loop);
  } catch (e) { console.error(e); $('#boot p').textContent = /WebGL|context/i.test(String(e)) ? 'This browser could not start 3D graphics. Update your browser or try another one.' : 'The game files did not finish loading. Reload the page to try again.'; }
}
app.music = (on) => { app.wantMusic = on; audio.music(on); };
const wake = () => { audio.start(); if (app.wantMusic) audio.music(true); }; input.onAny = wake; addEventListener('pointerup', wake);
// A tap anywhere skips intros, celebrations and replays.
$('#game').addEventListener('pointerup', (e) => { const g = app.game; if (g && ['intro', 'goal', 'replay'].includes(g.mode) && !e.target.closest('button')) g.tapped = true; });
for (const t of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(t, (e) => { if (!e.target.closest?.('input')) e.preventDefault(); });
const turned = matchMedia('(orientation:landscape) and (max-height:500px) and (pointer:coarse)'); const onTurn = () => { const g = app.game; if (turned.matches && g && !g.paused && !g.net && !g.ended && g.mode !== 'intro') g.togglePause(); }; turned.addEventListener?.('change', onTurn);
document.addEventListener('visibilitychange', () => { if (document.hidden) audio.music(false); else if (app.wantMusic) audio.music(true); });

let last = 0, avg = 0, n = 0;
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; const dt = Math.min(.1, Math.max(.001, raw)); if (app.hold) return; input.poll(); app.tick(dt); input.end();
  if (raw < .5 && !document.hidden) { avg += (raw - avg) * .03; const s = app.stage; if (++n > 150 && avg > 1 / 45 && !s.rsLock) { n = 0; const rs = s.rs || 1; if (rs > .6) { s.rs = rs * .84; s.resize(); } else if (s.q > 0) { s.rs = .8; s.quality(0); } } }
}
app.tick = (dt) => { if (app.game && !app.game.dead) app.game.frame(dt); else { app.game = null; app.ui.nav(dt); app.menus.tick(dt); } };
app.play = (G) => { app.ui.hide(); app.music(false); app.game = G; app.ui.game = G; };
boot();
