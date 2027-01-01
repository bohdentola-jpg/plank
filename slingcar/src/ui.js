import * as THREE from 'three';
import { buildCar } from './cars.js';
import { buildYSling, buildCoins } from './sling.js';

export const $ = id => document.getElementById(id);
export const fmt = n => n < 10000 ? String(Math.floor(n)) : n < 1e6 ? (n / 1e3).toFixed(n < 1e5 ? 1 : 0) + 'K' : (n / 1e6).toFixed(1) + 'M';
const ui = $('ui');
export const setState = s => { ui.dataset.state = s; $('corner').innerHTML = s === 'run' || s === 'aim' ? ICON.x : sndIcon; };
let sndIcon = '';
const ICON = { x: '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>', on: '<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg>', off: '<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/></svg>' };
export const setSound = on => { sndIcon = on ? ICON.on : ICON.off; if (!/run|aim/.test(ui.dataset.state)) $('corner').innerHTML = sndIcon; };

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
  c.querySelectorAll('.pips i').forEach((e, i) => e.classList.toggle('on', max || i < level % 5)); if (extra) q('.x').textContent = extra;
}
export function play(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
export const toast = s => { $('toast').textContent = s; play($('toast'), 'go'); };

export function updatePictures({ carId, gold, slingTier, incomeTier }) {
  const turn = (o, y, p = 0) => { const g = new THREE.Group(); o.rotation.y = y; g.add(o); g.rotation.x = p; return g; };
  picture(`c${carId}${gold}`, $('pic-car'), () => turn(buildCar(carId, gold), Math.PI + .72), { from: [0, 3.3, 11.5], at: [0, .68, 0], fov: 23, bg: ['#5f93ad', '#8dbccf', '#bfe0e6'], shadow: [.5, .7, .86, .26] });
  picture(`b${carId}${gold}`, $('carIcon'), () => turn(buildCar(carId, gold), Math.PI - .62), { from: [0, 4.6, 11.5], at: [0, .72, 0], fov: 21 });
  picture('s' + slingTier, $('pic-sling'), () => turn(buildYSling(slingTier), .5), { from: [0, 1.2, 9], at: [.12, .05, 0], fov: 25, bg: ['#dca935', '#f0c04a', '#f8dc74'], shadow: [.44, .9, .6, .14] });
  picture('i' + incomeTier, $('pic-income'), () => buildCoins(incomeTier), { from: [0, 2.6, 8], at: [.1, .95, 0], fov: 28, bg: ['#5f83a0', '#86a6ba', '#aac3cf'], shadow: [.53, .78, .8, .22] });
}

export function drawGauge(v) {
  const C = ['#1f6b3f', '#2f9a4c', '#9ccb3f', '#ffe23c', '#f59a35', '#ea5a3a'], P = (a, r) => [60 + Math.cos(a) * r, 60 + Math.sin(a) * r].map(x => x.toFixed(1)).join(' ');
  const a0 = Math.PI * .84, a1 = Math.PI * 2.16, st = (a1 - a0) / 6; let s = `<path d="M${P(Math.PI * .8, 57)} A57 57 0 1 1 ${P(Math.PI * 2.2, 57)} Z" fill="#fff" stroke="#0b0b0d" stroke-width="5" stroke-linejoin="round"/>`;
  C.forEach((c, i) => { const p = a0 + i * st + .05, q = a0 + (i + 1) * st - .05; s += `<path d="M${P(p, 50)} A50 50 0 0 1 ${P(q, 50)} L${P(q, 36)} A36 36 0 0 0 ${P(p, 36)}Z" fill="${c}"/>`; });
  $('gauge').innerHTML = s + `<text x="60" y="69" text-anchor="middle" font-size="31" fill="#0b0b0d">${v}</text><text x="60" y="89" text-anchor="middle" font-size="18" fill="#0b0b0d">km/h</text>`;
}

// coins fly from the result into the purse
export function flyCoins(from, n, done) {
  const A = from.getBoundingClientRect(), B = document.querySelector('#purse svg').getBoundingClientRect(), box = ui.getBoundingClientRect(); let left = n;
  for (let i = 0; i < n; i++) {
    const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', '0 0 64 64'); e.classList.add('fly'); e.innerHTML = '<use href="#coin"/>'; ui.append(e);
    const x = A.left - box.left, y = A.top, mx = x + (Math.random() - .5) * 130, my = y + (Math.random() - .3) * 110, tx = B.left - box.left, ty = B.top, T = (a, b) => `translate(${a}px,${b}px)`;
    e.animate([{ transform: T(x, y) + ' scale(.6)' }, { transform: T(mx, my) + ' scale(1.1)', offset: .35, easing: 'ease-in' }, { transform: T(tx, ty) + ' scale(1)' }], { duration: 560 + i * 34, easing: 'ease-out' }).onfinish = () => { e.remove(); done(--left, i); };
  }
}
