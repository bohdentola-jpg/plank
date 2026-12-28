// Charger scope overlay. The lens itself (black surround, iris-in, vignette, edge
// squeeze and chromatic fringe) is drawn by the post pass from camera.userData.scope;
// this draws the crisp parts on top: a duplex crosshair with mil-dots and stadia
// ticks, a charge ring that flashes white at full charge, the ink level and a range
// readout that says whether the target is inside the current charge's reach.
// One shared element for every mode; PlayerControl drives it each frame.
import { clamp } from '../util.js';

export const SCOPE_R = 0.44; // lens radius as a fraction of the screen's smaller side

const CSS = `
#scope { position: fixed; inset: 0; z-index: 21; pointer-events: none; opacity: 0; display: none; font-family: var(--lfont);  font-weight: 900;}
#scope.on { display: block; }
#scope .sc-lens { position: absolute; left: 50%; top: 50%; width: 0; height: 0; }
#scope svg { position: absolute; overflow: visible; }
#scope svg path:not(.sc-ink):not(.sc-ink-bg), #scope .sc-ctr, #scope .sc-flash { vector-effect: non-scaling-stroke; }
#scope .sc-x { stroke: #10101a; stroke-width: 1.3; }
#scope .sc-post { stroke: #10101a; stroke-width: 5; }
#scope .sc-dot { fill: #10101a; }
#scope .sc-halo { stroke: rgba(255,255,255,.55); stroke-width: 3.2; }
#scope .sc-tick { stroke: #10101a; stroke-width: 1.4; }
#scope .sc-ctr { fill: var(--sc-team, #ff2e88); stroke: #fff; stroke-width: .8; }
#scope .sc-ring-bg { stroke: rgba(16,16,26,.35); }
#scope .sc-ring { stroke: var(--sc-team, #ff2e88); filter: drop-shadow(0 0 3px var(--sc-team, #ff2e88)); transition: stroke .08s; }
#scope.full .sc-ring { stroke: #fff; filter: drop-shadow(0 0 6px var(--sc-team, #ff2e88)) drop-shadow(0 0 2px #fff); }
#scope .sc-ink-bg { stroke: rgba(16,16,26,.35); }
#scope .sc-ink { stroke: var(--sc-team, #ff2e88); }
#scope.low .sc-ink { stroke: #ff5d5d; }
#scope .sc-flash { fill: none; stroke: #fff; stroke-width: 4; opacity: 0; }
#scope.flash .sc-flash { animation: scflash .35s ease-out; }
@keyframes scflash { 0% { opacity: 1; transform: scale(.55); } 100% { opacity: 0; transform: scale(2.6); } }
#scope.target .sc-ctr { fill: var(--sc-enemy, #3cf03c); }
#scope.target .sc-x, #scope.target .sc-tick { stroke: #3a0d18; }
#scope .sc-read { position: absolute; left: 0; top: 0; transform: translate(-50%, 0); white-space: nowrap; font-size: 15px; color: #fff; letter-spacing: .5px; -webkit-text-stroke: 3px rgba(10,10,20,.85); paint-order: stroke fill; }
#scope .sc-read small { font-family: var(--bfont); font-weight: 900; font-size: 10px; letter-spacing: 1px; opacity: .85; margin-left: 4px; }
#scope.far .sc-read { color: #ff8a8a; }
#scope .sc-mag { position: absolute; left: 0; top: 0; transform: translate(-50%, -100%); font-family: var(--bfont); font-weight: 900; font-size: 11px; letter-spacing: 2px; color: rgba(255,255,255,.8); -webkit-text-stroke: 2.5px rgba(10,10,20,.8); paint-order: stroke fill; }
body.chroma-scoped .hud-reticle, body.chroma-scoped #plaza-reticle, body.chroma-scoped #story-hud .sh-ret, body.chroma-scoped .mh-power { opacity: 0 !important; }
`;

let el = null, parts = null;

function build() {
  if (!document.getElementById('scope-css')) {
    const s = document.createElement('style');
    s.id = 'scope-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  el = document.createElement('div');
  el.id = 'scope';
  // the reticle is drawn in a 200-unit box (lens radius = 100) and scaled to the lens
  const dots = [], ticks = [];
  for (let i = 1; i <= 4; i++) {
    const d = i * 11;
    for (const [x, y] of [[d, 0], [-d, 0], [0, -d]]) dots.push(`<circle class="sc-dot" cx="${x}" cy="${y}" r="${i === 4 ? 1.5 : 1.15}"/>`);
  }
  // stadia (range-finding) ticks under the centre, shorter as they go down
  for (let i = 1; i <= 5; i++) { const y = i * 9, w = 13 - i * 1.8; ticks.push(`<path class="sc-tick" d="M${-w} ${y} L${w} ${y}"/>`); }
  el.innerHTML = `<div class="sc-lens">
    <svg class="sc-svg" viewBox="-100 -100 200 200">
      <path class="sc-halo" d="M-100 0 L-6 0 M6 0 L100 0 M0 -100 L0 -6 M0 6 L0 100" fill="none"/>
      <path class="sc-post" d="M-100 0 L-52 0 M52 0 L100 0 M0 100 L0 52 M0 -100 L0 -52"/>
      <path class="sc-x" d="M-52 0 L-5 0 M5 0 L52 0 M0 -52 L0 -5 M0 5 L0 52" fill="none"/>
      ${dots.join('')}${ticks.join('')}
      <circle class="sc-ctr" r="1.6"/>
      <circle class="sc-ring-bg" r="17" fill="none" stroke-width="1.15"/>
      <circle class="sc-ring" r="17" fill="none" stroke-width="1.15" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90)" stroke-linecap="round"/>
      <path class="sc-ink-bg" d="M -70 -36 A 79 79 0 0 0 -70 36" fill="none" stroke-width="1.3" stroke-linecap="round"/>
      <path class="sc-ink" d="M -70 36 A 79 79 0 0 1 -70 -36" fill="none" stroke-width="1.3" stroke-linecap="round" pathLength="100" stroke-dasharray="100 100"/>
      <circle class="sc-flash" r="30"/>
    </svg>
    <div class="sc-mag"></div>
    <div class="sc-read"></div>
  </div>`;
  document.body.appendChild(el);
  parts = {
    svg: el.querySelector('.sc-svg'), ring: el.querySelector('.sc-ring'), ink: el.querySelector('.sc-ink'),
    read: el.querySelector('.sc-read'), mag: el.querySelector('.sc-mag'),
  };
  parts.cache = {};
}

const txt = (k, node, html) => { if (parts.cache[k] !== html) { parts.cache[k] = html; node.innerHTML = html; } };

// k: 0..1 how far the scope is up; o: { charge, ink, team, enemy, target, dist, reach, fov }
export function updateScope(k, o = {}) {
  if (!el) { if (k <= 0.001) return; build(); }
  const on = k > 0.02;
  el.classList.toggle('on', on);
  document.body.classList.toggle('chroma-scoped', k > 0.3);
  if (!on) return;
  // the reticle fades in once the lens has mostly closed in
  el.style.opacity = clamp((k - 0.45) / 0.4, 0, 1).toFixed(3);
  const R = Math.min(innerWidth, innerHeight) * SCOPE_R;
  const size = Math.round(R * 2);
  if (parts.cache.size !== size) {
    parts.cache.size = size;
    parts.svg.setAttribute('width', size); parts.svg.setAttribute('height', size);
    parts.svg.style.left = `${-R}px`; parts.svg.style.top = `${-R}px`;
    parts.read.style.top = `${R * 0.58}px`;
    parts.read.style.left = `${R * 0.36}px`;
    parts.mag.style.top = `${-R * 0.6}px`;
    parts.mag.style.left = `${R * 0.14}px`;
  }
  if (o.team) el.style.setProperty('--sc-team', o.team);
  if (o.enemy) el.style.setProperty('--sc-enemy', o.enemy);
  const c = clamp(o.charge || 0, 0, 1);
  parts.ring.setAttribute('stroke-dasharray', `${(c * 100).toFixed(1)} 100`);
  parts.ink.setAttribute('stroke-dasharray', `${(clamp(o.ink ?? 1, 0, 1) * 100).toFixed(1)} 100`);
  el.classList.toggle('full', c >= 0.999);
  el.classList.toggle('low', (o.ink ?? 1) < 0.2);
  el.classList.toggle('target', !!o.target);
  const far = o.dist == null || (o.reach != null && o.dist > o.reach);
  el.classList.toggle('far', far);
  txt('read', parts.read, o.dist == null ? `— m<small>NO TARGET</small>` : `${o.dist.toFixed(1)} m<small>${far ? 'OUT OF REACH' : 'IN REACH'}</small>`);
  if (o.fov) txt('mag', parts.mag, `${(66 / o.fov).toFixed(1)}×`);
}

// a full charge: the ring snaps white and a ring flashes out from the reticle
export function scopeFlash() {
  if (!el) return;
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
}
