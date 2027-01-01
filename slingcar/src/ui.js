import * as THREE from 'three';
import { buildCar } from './cars.js';
import { buildYSling, buildCoins, buildPile } from './sling.js';

export const $ = id => document.getElementById(id);
export const fmt = n => n < 10000 ? String(Math.floor(n)) : n < 1e6 ? (n / 1e3).toFixed(n < 1e5 ? 1 : 0) + 'K' : (n / 1e6).toFixed(1) + 'M';
const ui = $('ui');
export const setState = s => { ui.dataset.state = s; };

// ---- little 3D pictures for the cards and the banner --------------------------
let R, scene, cam; const shown = {};
function picture(key, canvas, make, view) {
  if (shown[canvas.id] === key) return; shown[canvas.id] = key;
  if (!R) { R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setPixelRatio(1); scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight(0xffffff, 0xb9a88f, 2.0)); const d = new THREE.DirectionalLight(0xffffff, 2.3); d.position.set(-3, 6, 5); scene.add(d); cam = new THREE.PerspectiveCamera(28, 1, .1, 60); }
  const w = canvas.width, h = canvas.height, o = make(); R.setSize(w, h, false); R.setClearColor(0, 0); cam.aspect = w / h; cam.fov = view.fov || 28; cam.position.set(...view.from); cam.lookAt(...view.at); cam.updateProjectionMatrix();
  scene.add(o); R.render(scene, cam); scene.remove(o);
  const g = canvas.getContext('2d'); g.clearRect(0, 0, w, h);
  if (view.bg) { const q = g.createLinearGradient(0, 0, 0, h); view.bg.forEach((c, i) => q.addColorStop(i / (view.bg.length - 1), c)); g.fillStyle = q; g.fillRect(0, 0, w, h); const [x, y, rx, ry] = view.shadow; g.save(); g.translate(w * x, h * y); g.scale(rx, ry); const s = g.createRadialGradient(0, 0, 0, 0, 0, w / 2); s.addColorStop(0, 'rgba(0,0,0,.34)'); s.addColorStop(.6, 'rgba(0,0,0,.2)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.beginPath(); g.arc(0, 0, w / 2, 0, 7); g.fill(); g.restore(); }
  g.drawImage(R.domElement, 0, 0);
}

const KINDS = [['sling', 'Slingshot', '#ef8433', '#ee8d35'], ['car', 'Car', '#62d0fb', '#52b4f9'], ['income', 'Income', '#70f26d', '#62d796']];
export function buildCards(onBuy) {
  $('cards').innerHTML = KINDS.map(([k, n, a, b]) => `<button class="card" id="card-${k}" style="--a:${a};--b:${b}"><div class="h"><span class="t">${n}</span></div><b class="n"></b><div class="p"><canvas id="pic-${k}" width="256" height="250"></canvas>${k === 'income' ? '<b class="x t"></b>' : ''}</div><div class="pips">${'<i></i>'.repeat(5)}</div><div class="b"><span class="t">UPGRADE</span><div class="c"><svg viewBox="0 0 64 64"><use href="#coin"/></svg><b class="t"></b></div></div></button>`).join('');
  for (const [k] of KINDS) $('card-' + k).addEventListener('click', () => onBuy(k));
}
export function updateCard(k, { level, price, poor, max, extra }) {
  const c = $('card-' + k), q = s => c.querySelector(s); q('.n').textContent = level; q('.c b').textContent = max ? 'MAX' : fmt(price); c.classList.toggle('poor', poor && !max); c.classList.toggle('max', max);
  c.querySelectorAll('.pips i').forEach((e, i) => e.classList.toggle('on', max || i <= (level - 1) % 5)); if (extra) q('.x').textContent = extra;
}
export function play(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
export const toast = s => { $('toast').textContent = s; play($('toast'), 'go'); };

export function updatePictures({ goal, gold, slingTier, incomeTier }) {
  const turn = (o, y, p = 0) => { const g = new THREE.Group(); o.rotation.y = y; g.add(o); g.rotation.x = p; return g; };
  picture('b' + goal, $('carIcon'), () => turn(buildCar(goal), Math.PI - .62), { from: [0, 4.6, 11.5], at: [0, .72, 0], fov: 21 });
  picture('c' + gold, $('pic-car'), () => turn(buildCar(5, gold), Math.PI + .72), { from: [0, 3.9, 11.5], at: [0, .62, 0], fov: 19.5, bg: ['#5f93ad', '#8dbccf', '#bfe0e6'], shadow: [.5, .7, .86, .26] });
  picture('s' + slingTier, $('pic-sling'), () => turn(buildYSling(slingTier), .5), { from: [0, 1.2, 9], at: [.12, .05, 0], fov: 22.5, bg: ['#dca935', '#f0c04a', '#f8dc74'], shadow: [.44, .9, .6, .14] });
  picture('i' + incomeTier, $('pic-income'), () => buildCoins(incomeTier), { from: [0, 2.6, 8], at: [.1, 1.0, 0], fov: 28, bg: ['#1f7557', '#2b8c68', '#3aa97f'], shadow: [.53, .8, .7, .16] });
  picture('pile', $('pile'), buildPile, { from: [0, 3.4, 8.4], at: [-.05, .95, 0], fov: 25 });
}

export function drawGauge(v) {
  const C = ['#1f6b3f', '#2f9a4c', '#9ccb3f', '#ffe23c', '#f59a35', '#ea5a3a'], P = (a, r) => [60 + Math.cos(a) * r, 60 + Math.sin(a) * r].map(x => x.toFixed(1)).join(' ');
  const a0 = Math.PI * .84, a1 = Math.PI * 2.16, st = (a1 - a0) / 6; let s = `<path d="M${P(Math.PI * .8, 57)} A57 57 0 1 1 ${P(Math.PI * 2.2, 57)} Z" fill="#fff" stroke="#0b0b0d" stroke-width="5" stroke-linejoin="round"/>`;
  C.forEach((c, i) => { const p = a0 + i * st + .05, q = a0 + (i + 1) * st - .05; s += `<path d="M${P(p, 50)} A50 50 0 0 1 ${P(q, 50)} L${P(q, 36)} A36 36 0 0 0 ${P(p, 36)}Z" fill="${c}"/>`; });
  $('gauge').innerHTML = s + `<text x="60" y="69" text-anchor="middle" font-size="31" fill="#0b0b0d">${v}</text><text x="60" y="89" text-anchor="middle" font-size="18" fill="#0b0b0d">km/h</text>`;
}

// ---- payout: coins hang in the air around the flag, then fly into the purse --------
const discs = [], spot = e => { const a = e.getBoundingClientRect(), b = ui.getBoundingClientRect(); return [a.left - b.left + a.width / 2, a.top + a.height / 2]; };
export function burstCoins(x, y, n = 12) {
  clearCoins(); const u = ui.clientWidth / 100;
  for (let i = 0; i < n; i++) {
    const e = document.createElement('i'), a = (i + .5) / n * 6.283 + (i % 3 - 1) * .2, r = (17 + (i * 7 % 5) * 2.6) * u, tx = x + Math.cos(a) * r * 1.25, ty = y + Math.sin(a) * r * .72; e.className = 'disc'; e.innerHTML = '<i></i>'; e.firstChild.style.animationDelay = -i * .17 + 's'; ui.append(e); discs.push({ e, x: tx, y: ty });
    e.animate([{ transform: `translate(${x}px,${y}px) scale(.2)` }, { transform: `translate(${tx}px,${ty}px) scale(1)` }], { duration: 420, easing: 'cubic-bezier(.2,1.5,.5,1)', fill: 'forwards' });
  }
}
export function clearCoins() { for (const d of discs) d.e.remove(); discs.length = 0; }
export function flyCoins(done) { // done(how many still on their way)
  const [x, y] = spot(document.querySelector('#purse svg')), all = discs.splice(0); let left = all.length;
  all.forEach((d, i) => { d.e.animate([{ transform: `translate(${d.x}px,${d.y}px)` }, { transform: `translate(${x}px,${y}px) scale(.8)` }], { duration: 380 + i * 26, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' }).onfinish = () => { d.e.remove(); done(--left); }; });
}

// ---- the round black wipe ------------------------------------------------------------
export async function iris(between) {
  const e = $('iris'), big = Math.ceil(Math.hypot(innerWidth, innerHeight) + 20) + 'px', go = (a, b, easing) => e.animate([{ width: a, height: a }, { width: b, height: b }], { duration: 380, easing, fill: 'forwards' }).finished.catch(() => {});
  e.style.visibility = 'visible'; await go(big, '0px', 'ease-in'); await between(); await go('0px', big, 'ease-out'); e.style.visibility = '';
}
