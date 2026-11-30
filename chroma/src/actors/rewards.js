// Story rewards: beating a story earns a custom weapon and a full outfit that
// show everybody you did it (they are never sold, and CPUs never use them).
//   STORY_REWARDS[which]            what each story gives
//   hasStoryReward(profile, which)  already earned?
//   grantStoryReward(app, which)    adds the weapon + outfit, saves, shows the big
//                                   unlock screen (3D preview), resolves when closed.
//                                   Safe to call twice: no duplicates, no second screen.
import * as THREE from 'three';
import { WEAPONS } from './weapons.js';
import { HAT, CLOTH, SHOE } from './gear.js';
import { Dripkin } from './character.js';

export const STORY_REWARDS = {
  underside: { weapon: 'restorer', gear: { hat: 'guard_circlet', clothes: 'guard_coat', shoes: 'guard_boots' }, title: 'Hero of the Chroma Guard' },
  island: { weapon: 'tidebreaker', gear: { hat: 'wayfinder_hat', clothes: 'wayfinder_coat', shoes: 'wayfinder_boots' }, title: 'Wayfinder of the Lost Isle' },
};

const THEME = {
  underside: { bg: 'radial-gradient(circle at 50% 40%, #4a3f7a 0%, #1b1530 70%)', accent: '#ffd21a', story: 'The Underside', lights: [0xff4d5e, 0xffd21a, 0x3cf03c, 0x29b6ff, 0x8e5cff], ink: '#ff2e88' },
  island: { bg: 'radial-gradient(circle at 50% 40%, #2e5560 0%, #0e1c24 72%)', accent: '#5ff0e0', story: 'the forgotten island', lights: [0x5ff0e0, 0xb8fff6, 0xd8c9a0], ink: '#3cd8c8' },
};

export function hasStoryReward(profile, which) { return !!profile?.rewards?.[which]; }

// add the items (no screen). Returns true if anything new was added.
export function addStoryReward(profile, which) {
  const R = STORY_REWARDS[which];
  if (!R) return false;
  profile.owned = Array.isArray(profile.owned) ? profile.owned : [];
  profile.gear = Array.isArray(profile.gear) ? profile.gear : [];
  profile.rewards = profile.rewards && typeof profile.rewards === 'object' ? profile.rewards : {};
  let added = false;
  if (!profile.owned.includes(R.weapon)) { profile.owned.push(R.weapon); added = true; }
  for (const id of Object.values(R.gear)) if (!profile.gear.includes(id)) { profile.gear.push(id); added = true; }
  if (!profile.rewards[which]) { profile.rewards[which] = { at: Date.now(), seen: false }; added = true; }
  return added;
}

const showing = new Map(); // which -> promise of the open screen

// (a plain function returning a promise, so a call made while the screen is open gets the very same promise)
export function grantStoryReward(app, which) {
  const R = STORY_REWARDS[which];
  if (!R || !app?.profile) return Promise.resolve(false);
  if (showing.has(which)) return showing.get(which);
  const p = app.profile;
  try { addStoryReward(p, which); app.save?.(); } catch (e) { return Promise.reject(e); }
  const rec = p.rewards[which];
  if (rec.seen) return Promise.resolve(false); // already celebrated once
  const pr = showRewardScreen(app, which).then((equip) => {
    rec.seen = true;
    if (equip) {
      p.weapon = R.weapon;
      p.look = { ...p.look, ...R.gear };
      app.onRewardEquip?.(R);
    }
    app.save?.();
    showing.delete(which);
    return true;
  });
  showing.set(which, pr);
  return pr;
}

// rewards granted by a save migration that haven't been celebrated yet
export function pendingRewards(profile) {
  return Object.keys(STORY_REWARDS).filter((k) => profile?.rewards?.[k] && !profile.rewards[k].seen);
}

// ------------------------------------------------------------------ the unlock screen
function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

function showRewardScreen(app, which) {
  const R = STORY_REWARDS[which], T = THEME[which];
  const w = WEAPONS[R.weapon];
  const items = [
    { k: 'WEAPON', n: w.name, d: w.desc },
    { k: 'HEADGEAR', n: HAT[R.gear.hat]?.name },
    { k: 'CLOTHING', n: CLOTH[R.gear.clothes]?.name },
    { k: 'SHOES', n: SHOE[R.gear.shoes]?.name },
  ];
  const root = document.getElementById('menus') || document.body;
  const node = el(`<div class="overlay reward-screen" data-reward="${which}" style="--acc:${T.accent};background:${T.bg}">
    <div class="rw-rays"></div>
    <div class="rw-wrap">
      <div class="rw-top">
        <div class="rw-kicker">STORY REWARD · ${T.story.toUpperCase()}</div>
        <div class="rw-title">${R.title}</div>
      </div>
      <div class="rw-stage"><canvas class="rw-canvas" width="520" height="520"></canvas></div>
      <div class="rw-list">${items.map((it) => `<div class="rw-item"><small>${it.k}</small><b>${it.n}</b>${it.d ? `<span>${it.d}</span>` : ''}</div>`).join('')}
        <p class="rw-note">These never go on sale. Anyone who sees them knows you beat ${T.story}.</p>
        <div class="rw-actions"><button class="btn big" data-a="equip">WEAR IT ALL</button><button class="btn ghost" data-a="close">AWESOME!</button></div>
      </div>
    </div>
  </div>`);
  root.appendChild(node);
  requestAnimationFrame(() => node.classList.add('on'));
  app.audio?.sfx?.('win_fanfare');
  app.input?.unlock?.();
  // confetti
  const rays = node.querySelector('.rw-rays');
  for (let i = 0; i < 46; i++) {
    const c = document.createElement('i');
    c.style.cssText = `left:${Math.random() * 100}%;animation-delay:${(Math.random() * 3).toFixed(2)}s;animation-duration:${(2.6 + Math.random() * 2.4).toFixed(2)}s;background:#${new THREE.Color(T.lights[i % T.lights.length]).getHexString()}`;
    rays.appendChild(c);
  }
  const preview = makePreview(node.querySelector('.rw-canvas'), app, R, T);
  return new Promise((resolve) => {
    let done = false;
    const close = (equip) => {
      if (done) return;
      done = true;
      app.audio?.sfx?.('ui_select');
      removeEventListener('keydown', onKey, true);
      preview?.dispose();
      node.style.pointerEvents = 'none';
      node.classList.remove('on');
      setTimeout(() => node.remove(), 300);
      resolve(equip);
    };
    const onKey = (e) => { if (e.code === 'Escape' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); close(e.code === 'Enter'); } };
    setTimeout(() => addEventListener('keydown', onKey, true), 400);
    node.querySelector('[data-a="equip"]').onclick = () => close(true);
    node.querySelector('[data-a="close"]').onclick = () => close(false);
  });
}

// a turntable of your Chromeleon in the outfit, holding the weapon
function makePreview(canvas, app, R, T) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { console.warn('reward preview unavailable', e); return null; }
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(2, 4, 3); scene.add(key);
  const colored = T.lights.slice(0, 3).map((c, i) => { const l = new THREE.PointLight(c, 6, 6); l.position.set(Math.cos(i * 2.1) * 2, 1.6, Math.sin(i * 2.1) * 2); scene.add(l); return l; });
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.22, 40), new THREE.MeshStandardMaterial({ color: 0x2b2f45, roughness: 0.35, metalness: 0.5 }));
  ped.position.y = -0.11; scene.add(ped);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.77, 0.025, 8, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: T.lights[0], emissive: T.lights[0], emissiveIntensity: 2 }));
  ring.position.y = 0.0; scene.add(ring);
  const look = { ...(app.profile.look || {}), ...R.gear };
  const kid = new Dripkin(look, app.profile.ink || T.ink, R.weapon);
  kid.weaponType = WEAPONS[R.weapon].type;
  scene.add(kid.root);
  const cam = new THREE.PerspectiveCamera(32, 1, 0.05, 50);
  cam.position.set(0, 1.25, 3.6); cam.lookAt(0, 0.85, 0);
  let t = 0, last = performance.now(), raf = 0, alive = true;
  const frame = (now) => {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    kid.root.rotation.y = 0.5 + t * 0.7;
    const aim = Math.sin(t * 0.9) > 0.2;
    kid.update(dt, { speed: 0, grounded: true, vy: 0, pitch: 0, aiming: aim, firing: false, wtype: kid.weaponType, charge: kid.weaponType === 'mallet' && aim ? 0.6 : 0, chroma: 0.3 });
    colored.forEach((l, i) => { const a = t * 0.8 + i * 2.1; l.position.set(Math.cos(a) * 2, 1.6, Math.sin(a) * 2); });
    renderer.render(scene, cam);
  };
  raf = requestAnimationFrame(frame);
  return {
    dispose() {
      alive = false; cancelAnimationFrame(raf);
      kid.dispose();
      ped.geometry.dispose(); ring.geometry.dispose();
      renderer.dispose();
      renderer.forceContextLoss?.();
    },
  };
}
