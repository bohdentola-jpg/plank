// Boot: fonts, renderer, title screen, save/continue.
import * as THREE from 'three';
import { E } from './engine.js';
import { $, RNG } from './util.js';
import { S, newGame, hasSave, load, save, snapshot } from './state.js';
import { FAC } from './facilities.js';
import { generateUnit, setBulb } from './unit.js';
import { buildDayScene, disposeScene, titleCam } from './world.js';
import { RARE } from './models-rare.js';
import { SLEEPER } from './items.js';
import { MODELS, buildModel } from './models.js';
import { unlockAudio, isMuted, setMuted, sfx, ambience } from './audio.js';
import { modal, closeModal, ask, toast, fade, topbar, panel, ICONS } from './ui.js';
import { goHome, leaveHome, openWorth, howToPlay, homePanel } from './home.js';
import { syncShift } from './day.js';
import { openParty } from './party.js';
import { playLockup, stopLockup } from './collab.js';

let T = null; // title scene
let titleHook = null;
let titleSeen = false;
const params = new URLSearchParams(location.search);

function progress(msg, pct) {
  if (msg) $('#ld-msg').textContent = msg;
  $('#ld-bar').style.width = pct + '%';
}
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));

async function loadFonts() {
  const faces = ['400 20px "Courier Prime"', '700 20px "Courier Prime"', 'italic 400 20px "Courier Prime"', '20px "Permanent Marker"', '20px "Saira Stencil One"'];
  try {
    await Promise.race([Promise.all(faces.map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]);
  } catch { /* fall back to system fonts */ }
}

function wireChrome() {
  const mute = $('#btn-mute');
  const paint = () => {
    mute.innerHTML = isMuted() ? ICONS.soundOff : ICONS.soundOn;
    mute.setAttribute('aria-label', isMuted() ? 'Turn sound on' : 'Turn sound off');
  };
  paint();
  mute.onclick = () => {
    setMuted(!isMuted());
    paint();
    sfx('ui');
  };
  $('#btn-menu').innerHTML = ICONS.menu;
  $('#btn-menu').onclick = () => { sfx('ui'); openMenu(); };
  $('#cash').onclick = () => { sfx('ui'); openWorth(); };
  const unlock = () => {
    unlockAudio();
    removeEventListener('pointerdown', unlock);
    removeEventListener('keydown', unlock);
  };
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', unlock);
  new ResizeObserver(() => syncShift()).observe($('#panel'));
  addEventListener('resize', () => syncShift());
}

function openMenu() {
  const inHome = window.__mode === 'home';
  const st = modal((s) => {
    s.innerHTML = `<button class="icon x" aria-label="Close">${ICONS.close}</button><h2>Menu</h2>
      <div class="list" style="margin-top:12px">
        <button class="btn" data-a="sound">${isMuted() ? 'Sound: off' : 'Sound: on'}</button>
        <button class="btn" data-a="how">How it works</button>
        ${inHome ? '<button class="btn" data-a="title">Save and quit to title</button><button class="btn ghost" data-a="reset">Start over</button>' : window.__mode === 'party' ? '<button class="btn" data-a="leave">Leave the party</button>' : '<p class="muted small">Finish the auction to get back to your unit. Progress saves after every unit.</p>'}
      </div>
      <p class="muted small" style="margin-top:16px">Going Once. Everything in here is made up — the players, the brands, the prices. Saves stay on this device.</p>`;
    $('.x', s).onclick = () => st.close();
    $('[data-a=sound]', s).onclick = () => {
      setMuted(!isMuted());
      $('#btn-mute').innerHTML = isMuted() ? ICONS.soundOff : ICONS.soundOn;
      $('[data-a=sound]', s).textContent = isMuted() ? 'Sound: off' : 'Sound: on';
    };
    $('[data-a=how]', s).onclick = () => { st.close(); howToPlay(); };
    const t = $('[data-a=title]', s);
    if (t) t.onclick = async () => {
      st.close();
      save();
      await fade(true);
      leaveHome();
      panel(null);
      await showTitle();
    };
    const lv = $('[data-a=leave]', s);
    if (lv) lv.onclick = () => { st.close(); window.__partyLeave?.(); };
    const r = $('[data-a=reset]', s);
    if (r) r.onclick = async () => {
      const v = await ask('Start over?', '<p>This wipes your unit, your cash and your binder. There\'s no undo.</p>', [{ label: 'Keep playing', cls: 'primary', value: 'no' }, { label: 'Wipe it', cls: '', value: 'yes' }]);
      if (v !== 'yes') return;
      newGame();
      await howToPlay();
      window.__mode = 'home';
      await goHome();
    };
  });
}

// ------------------------------------------------------------------ title
async function showTitle() {
  window.__mode = 'title';
  topbar({ show: false });
  panel(null);
  const fac = FAC.sunny;
  const rng = new RNG(4);
  const units = [0, 1, 2].map((i) => generateUnit(fac, 900 + i * 13));
  T = buildDayScene(fac, units, 21, { crowdIds: ['marv', 'rosa', 'gus', 'hector'] });
  E.setScene(T.scene);
  E.setEnvIntensity(0.75);
  // one door half up, light on: a tease
  const lot = T.lots[1];
  lot.slot.door.open(0.62);
  lot.slot.door.lock.visible = false;
  setBulb(lot.built.shell, true, 0.9);
  T.crowd.gather(T.lots[1].slot, ['marv', 'rosa', 'gus', 'hector'], { immediate: true, maxZ: 3.4 });
  T.crowd.people.get('auct').p.root.visible = false;
  T.crowd.people.get('auct').sh.visible = false;
  let t = 30 + Math.random() * 40;
  const asp = () => innerWidth / Math.max(1, innerHeight);
  const c0 = titleCam(T, t, asp());
  E.rig.set(c0.pos, c0.look, 46);
  titleHook = E.hook((dt) => {
    t += dt;
    const c = titleCam(T, t, asp());
    E.rig.pos.copy(c.pos);
    E.rig.look.copy(c.look);
  });
  ambience('outdoor');
  $('#btn-continue').hidden = !hasSave();
  $('#title').hidden = false;
  playLockup({ instant: !!titleSeen });
  titleSeen = true;
  await fade(false);
  void rng;
}

function leaveTitle() {
  stopLockup();
  titleHook?.();
  titleHook = null;
  $('#title').hidden = true;
  if (T) disposeScene(T);
  T = null;
}

function wireTitle() {
  $('#btn-party').onclick = () => {
    sfx('ui');
    unlockAudio();
    openParty({ leaveTitle, showTitle });
  };
  $('#btn-continue').onclick = async () => {
    sfx('ui');
    unlockAudio();
    load();
    await fade(true);
    leaveTitle();
    window.__mode = 'home';
    await goHome({ fadeIn: false });
  };
  $('#btn-new').onclick = async () => {
    sfx('ui');
    unlockAudio();
    if (hasSave()) {
      const v = await ask('Start a new game?', '<p>You\'ve got a game going. Starting over wipes it.</p>', [{ label: 'Start over', cls: 'primary', value: 'yes' }, { label: 'Never mind', cls: '', value: 'no' }]);
      if (v !== 'yes') return;
    }
    newGame();
    await fade(true);
    leaveTitle();
    window.__mode = 'home';
    await goHome({ fadeIn: false });
    await new Promise((r) => setTimeout(r, 400));
    await howToPlay();
    toast('You\'ve got <b>$500</b>, a pickup and a 5×5 unit. Go find something good.', 'good', 5000);
  };
}

// ------------------------------------------------------------------ gallery (dev)
function gallery() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d8d2c4');
  scene.add(new THREE.HemisphereLight('#ffffff', '#887766', 1.4));
  const sun = new THREE.DirectionalLight('#fff0dc', 2.4);
  sun.position.set(5, 10, 7);
  scene.add(sun);
  const pg = Number(params.get('page') || 0);
  const pool = params.get('set') === 'rare' ? Object.keys(RARE) : Object.keys(MODELS);
  const keys = pool.filter((k) => !params.get('only') || k.includes(params.get('only'))).slice(pg * 48, pg * 48 + 48);
  const cols = 8;
  const gap = 1.6;
  keys.forEach((k, i) => {
    const m = buildModel(k, { seed: 3, label: 'CARDS' });
    const bb = new THREE.Box3().setFromObject(m);
    const sz = bb.getSize(new THREE.Vector3());
    const s = 1.25 / Math.max(sz.x, sz.y, sz.z);
    m.scale.setScalar(s);
    const nc = Math.min(cols, keys.length);
    m.position.set((i % cols) * gap - ((nc - 1) * gap) / 2, 0, Math.floor(i / cols) * gap);
    scene.add(m);
    if (params.has('open') && m.userData.open) m.userData.open(0.8);
  });
  E.setScene(scene);
  const rows = Math.ceil(keys.length / cols);
  E.rig.set(new THREE.Vector3(0, rows * gap * 0.9, rows * gap * 1.25), new THREE.Vector3(0, 0, rows * gap * 0.45), 50);
  $('#title').hidden = true;
  window.__gallery = { keys, cols, gap };
}

// ------------------------------------------------------------------ boot
async function start(hotData) {
  progress('Unloading the truck…', 8);
  await loadFonts();
  progress('Sweeping out the units…', 35);
  await frame();
  try {
    E.init($('#view'));
  } catch (e) {
    $('#ld-msg').textContent = 'This game needs WebGL, and your browser said no. Try another browser?';
    return;
  }
  if (params.has('qa')) E.maxDt = 0.6;
  if (params.has('qa') && params.has('nugget')) SLEEPER.odds = Number(params.get('nugget')) || 0.2;
  if (params.has('qa') || params.has('debug')) window.__go = { get S() { return S; }, E, FAC };
  wireChrome();
  wireTitle();
  progress('Cutting locks…', 60);
  await frame();
  if (params.has('gallery')) {
    gallery();
    progress('', 100);
    $('#loading').classList.add('done');
    return;
  }
  window.claude?.hot?.snapshot?.(() => snapshot());
  if (params.has('qa') && params.get('fac')) {
    // straight into an auction (testing)
    newGame();
    S.cash = Number(params.get('cash') || 20000);
    $('#title').hidden = true;
    $('#loading').classList.add('done');
    window.__mode = 'day';
    const { auctionDay } = await import('./day.js');
    auctionDay({ fac: FAC[params.get('fac')], seed: Number(params.get('seed') || 7), entry: {}, onEnd: (d) => goHome({ fromDay: d, fadeIn: false }) });
    return;
  }
  if (hotData && hotData.started && load(hotData)) {
    $('#title').hidden = true;
    progress('', 100);
    $('#loading').classList.add('done');
    window.__mode = 'home';
    await goHome({ fadeIn: false });
    return;
  }
  $('#fade').classList.add('on');
  await showTitle();
  progress('', 100);
  await frame();
  $('#loading').classList.add('done');
}

window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
