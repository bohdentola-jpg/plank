// One in ten thousand. A grey lump you toss over your shoulder… and then
// something about it bugs you.
import * as THREE from 'three';
import { E } from './engine.js';
import { $, el, esc, easeIn, easeOut, easeInOut } from './util.js';
import { floatText } from './ui.js';
import { sfx, vibrate } from './audio.js';
import { revealItem } from './reveal.js';
import { SLEEPER } from './items.js';

const say = (box, text, cls = '') => {
  const line = $('.line', box);
  line.className = 'line ' + cls;
  line.innerHTML = text;
  line.classList.remove('in');
  void line.offsetWidth;
  line.classList.add('in');
};

// m: the model in front of the camera. mood(k): 1 = normal unit lighting, 0 = dark.
export async function nuggetScene({ w, m, it, anchorPos, mood }) {
  // 1 — the shrug
  floatText(anchorPos, `+$1<small>${esc(it.name)}</small>`);
  sfx('thud');
  await E.wait(0.75);

  // 2 — over the shoulder it goes
  m.userData.spin?.();
  const q = E.camera.quaternion;
  const cam = E.camera.position;
  const p0 = m.position.clone();
  const s0 = m.scale.x;
  const landed = cam.clone().add(new THREE.Vector3(1.0, -1.0, -0.4).applyQuaternion(q));
  sfx('whoosh');
  await E.tween(0.42, (k) => {
    m.position.lerpVectors(p0, landed, k);
    m.position.y += Math.sin(k * Math.PI) * 0.28;
    m.rotation.x = k * 5;
  }, easeIn);
  m.visible = false;
  sfx('thud');
  E.rig.shake = 0.008;

  document.body.classList.add('cinema');
  const box = el('div', 'cine');
  box.innerHTML = '<i class="bar top"></i><i class="bar bot"></i><b class="glint"></b><div class="line"></div>';
  $('#app').appendChild(box);
  requestAnimationFrame(() => box.classList.add('on'));
  await E.wait(1.0);

  // 3 — huh.
  $('.glint', box).classList.add('go');
  sfx('glint');
  await E.wait(0.5);
  say(box, 'wait…');
  sfx('heart');
  await E.wait(1.3);
  say(box, 'what was that?', 'big');
  sfx('heart');
  vibrate(30);
  await E.wait(1.2);

  // 4 — go back and get it. Lights down, one lamp on it.
  const lit = [];
  w.scene.traverse((o) => { if (o.isLight && !o.isHemisphereLight && o.intensity > 0) lit.push([o, o.intensity]); });
  const dim = (k) => {
    mood(k);
    for (const [o, i] of lit) o.intensity = i * Math.max(0.08, k);
  };
  const spot = new THREE.SpotLight('#ffe7b8', 0, 4, 0.32, 0.6, 1.2);
  spot.position.copy(cam).add(new THREE.Vector3(0.1, 0.7, 0.05).applyQuaternion(q));
  w.scene.add(spot, spot.target);
  const glow = new THREE.PointLight('#ffc860', 0, 1.6, 1.8);
  w.scene.add(glow);
  const target = cam.clone().add(new THREE.Vector3(0, -0.06, -0.72).applyQuaternion(q));
  spot.target.position.copy(target);
  glow.position.copy(target).add(new THREE.Vector3(0, 0.1, 0.12).applyQuaternion(q));
  m.visible = true;
  m.rotation.set(0, 0, 0);
  say(box, '');
  sfx('whoosh');
  await E.tween(0.9, (k) => {
    m.position.lerpVectors(landed, target, k);
    m.position.y += Math.sin(k * Math.PI) * 0.12;
    m.scale.setScalar(s0 * (1 + 0.3 * k));
    m.rotation.y = k * 3;
    dim(1 - 0.86 * k);
    spot.intensity = 9 * k;
  }, easeInOut);
  const spin = E.hook((dt) => { m.rotation.y += dt * 0.7; });
  await E.wait(0.4);

  // 5 — a thumbnail under the paint
  say(box, '*scrape*', 'small');
  const reveal = m.userData.reveal || (() => {});
  let lastS = -1;
  await E.tween(2.6, (k, raw) => {
    reveal(k);
    if (raw - lastS > 0.075 && raw < 0.85) { sfx('scrape'); lastS = raw; }
    glow.intensity = 3.2 * k * k;
    if (raw > 0.4 && !box.dataset.mid) { box.dataset.mid = 1; say(box, '…is that gold?'); }
  }, easeInOut);
  reveal(1);

  // 6 — oh my god
  const flash = el('div', 'flashwhite');
  $('#app').appendChild(flash);
  setTimeout(() => flash.remove(), 1200);
  E.rig.shake = 0.02;
  vibrate([40, 60, 120]);
  await E.wait(0.5);
  box.classList.remove('on');
  setTimeout(() => box.remove(), 700);
  document.body.classList.remove('cinema');

  it.name = SLEEPER.name;
  it.value = SLEEPER.value;
  it.cond = 'Mint';
  it.special = null;
  it.mp = { ...(it.mp || {}), revealed: true };
  it.note = 'Somebody painted a solid gold nugget grey and used it to hold a door open. For years.';
  await revealItem(it, { headline: 'One in ten thousand', buttons: [{ label: 'Keep it. Obviously.', cls: 'primary', value: 'ok' }], extraCls: 'nugget' });

  spin();
  w.scene.remove(spot, spot.target, glow);
  spot.dispose?.();
  glow.dispose?.();
  await E.tween(0.6, (k) => dim(0.14 + 0.86 * k), easeOut);
  dim(1);
}
