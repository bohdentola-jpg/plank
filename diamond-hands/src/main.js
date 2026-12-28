import * as THREE from 'three';
import { B, BLOCKS, ORES } from './blocks.js';
import { World, W, D, H, G, idx, inside, isLot, inHall, SPAWN, LOT, TRACK } from './world.js';
import { Sim } from './sim.js';
import * as Gm from './games.js';
import { LocalNet, WsNet, RoomNet } from './net.js';
import { Terrain } from './terrain.js';
import { Avatar, Floor, STATIONS, HATS, COLORS, pickMesh, glow, dispose, merge, box, label } from './models.js';
import { canvas, avgColor, sprite } from './textures.js';
import { Sfx } from './audio.js';
import { UI, $, money, awards, h } from './ui.js';

const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('dh-' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('dh-' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const TOUCH = matchMedia('(pointer: coarse)').matches;

// signs are painted to canvas once, so the pixel font has to be in first
await Promise.race([document.fonts.load('20px Jersey').catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);

THREE.ColorManagement.enabled = false;
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
let ratio = Math.min(devicePixelRatio || 1, TOUCH ? 1.5 : 2);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xffffff, 50, 95);
const camera = new THREE.PerspectiveCamera(72, 1, 0.06, 420);
camera.rotation.order = 'YXZ'; scene.add(camera);
const sfx = new Sfx(); sfx.mute(store.get('mute', false));

const terrain = new Terrain(scene), floor = new Floor(scene);

// ---- sky -----------------------------------------------------------------------------------
const skyU = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, night: { value: 0 }, glow: { value: new THREE.Color() } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: skyU,
  vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 top, low, sun, glow; uniform float night;
    float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9,78.2,37.7))) * 43758.5); }
    void main(){ vec3 n = normalize(d); vec3 c = mix(low, top, smoothstep(-.02, .5, n.y));
      float s = max(0., dot(n, sun)); c += glow * (pow(s, 6.) * .45 + pow(s, 60.) * .3);
      vec3 a = abs(n - sun); if (max(a.x, max(a.y, a.z)) < .055 && s > 0.) c = vec3(1., .96, .8);
      vec3 m = abs(n + sun); if (max(m.x, max(m.y, m.z)) < .04) c = mix(c, vec3(.92, .94, 1.), .95);
      vec3 q = floor(n * 110.); if (night > 0. && n.y > 0. && hash(q) > .9965) c += night * (.5 + .5 * hash(q + 3.));
      gl_FragColor = vec4(c, 1.); }` }));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
const clouds = new THREE.Group();
{ const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.78, fog: false }); for (let i = 0; i < 26; i++) { const n = 2 + (i * 7) % 4; for (let k = 0; k < n; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(12 + (i * 5 + k * 9) % 13, 3, 8 + (i * 3 + k * 5) % 9), mat); m.position.set(((i * 73) % 360) - 180 + k * 8, 92 + (i % 5) * 4, ((i * 131) % 360) - 180 + ((k * 7) % 11)); clouds.add(m); } } clouds.children.forEach((c) => { c.userData.x = c.position.x; }); scene.add(clouds); clouds.mat = mat; }
const KEYS = [ // phase, top, horizon, light, glow
  [0, '#4a6fb0', '#ffb27a', '#e8b49a', '#ff9a50'], [0.07, '#3f8fd8', '#bfe4f2', '#ffffff', '#ffe0a0'], [0.46, '#3f8fd8', '#bfe4f2', '#ffffff', '#ffe0a0'],
  [0.57, '#5a4fa0', '#ff8f5a', '#f2a27c', '#ff7a30'], [0.66, '#150f3a', '#3a2566', '#3d3a70', '#402060'], [0.93, '#120e34', '#2c2258', '#36346a', '#402060'], [1, '#4a6fb0', '#ffb27a', '#e8b49a', '#ff9a50'],
].map(([p, ...c]) => [p, ...c.map((q) => new THREE.Color(q))]);
const env = { light: new THREE.Color(), fog: new THREE.Color(), bright: 1 };
function daylight(ph, cave) {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] < ph) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = clamp((ph - a[0]) / (b[0] - a[0]), 0, 1);
  skyU.top.value.lerpColors(a[1], b[1], t); skyU.low.value.lerpColors(a[2], b[2], t); env.light.lerpColors(a[3], b[3], t); skyU.glow.value.lerpColors(a[4], b[4], t);
  const an = ph < Gm.NIGHT_AT ? ph / Gm.NIGHT_AT * Math.PI : Math.PI + (ph - Gm.NIGHT_AT) / (1 - Gm.NIGHT_AT) * Math.PI;
  skyU.sun.value.set(-Math.cos(an) * 0.75, Math.sin(an), -0.45).normalize();
  skyU.night.value = clamp((ph - 0.6) * 14, 0, 1) * clamp((0.99 - ph) * 16, 0, 1);
  env.bright = (env.light.r + env.light.g + env.light.b) / 3;
  env.fog.copy(skyU.low.value).lerp(new THREE.Color('#0d0a14'), cave);
  terrain.uniforms.uSky.value.copy(env.light); terrain.uniforms.uFog.value.copy(env.fog); scene.fog.color.copy(env.fog);
  const f = [lerp(52, 14, cave), lerp(104, 46, cave)]; terrain.uniforms.uFogR.value.set(...f); scene.fog.near = f[0]; scene.fog.far = f[1];
  clouds.mat.color.copy(env.light).lerp(new THREE.Color('#ffffff'), 0.25);
}

// ---- small effects --------------------------------------------------------------------------
const PMAX = 700, pGeo = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), PMAX);
pGeo.frustumCulled = false; pGeo.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(PMAX * 3).fill(1), 3); scene.add(pGeo);
const parts = []; const M4 = new THREE.Matrix4(), V0 = new THREE.Vector3(), Q0 = new THREE.Quaternion(), S0 = new THREE.Vector3();
function burst(x, y, z, color, n = 10, sp = 3, size = 0.12, life = 0.7) { for (let i = 0; i < n && parts.length < PMAX; i++) parts.push({ x: x + (Math.random() - 0.5) * 0.6, y: y + (Math.random() - 0.5) * 0.6, z: z + (Math.random() - 0.5) * 0.6, vx: (Math.random() - 0.5) * sp * 2, vy: Math.random() * sp * 1.4, vz: (Math.random() - 0.5) * sp * 2, s: size * (0.5 + Math.random()), t: life * (0.6 + Math.random() * 0.6), c: color, k: 0.7 + Math.random() * 0.4 }); }
function tickParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; if ((p.t -= dt) <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; } p.vy -= 14 * dt; p.x += p.vx * dt; p.z += p.vz * dt; const ny = p.y + p.vy * dt; if (world?.solid(Math.floor(p.x), Math.floor(ny), Math.floor(p.z))) { p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; } else p.y = ny; }
  parts.forEach((p, i) => { M4.compose(V0.set(p.x, p.y, p.z), Q0, S0.setScalar(p.s * Math.min(1, p.t * 4))); pGeo.setMatrixAt(i, M4); pGeo.instanceColor.setXYZ(i, Math.min(1, p.c[0] * p.k), Math.min(1, p.c[1] * p.k), Math.min(1, p.c[2] * p.k)); });
  pGeo.count = parts.length; pGeo.instanceMatrix.needsUpdate = true; pGeo.instanceColor.needsUpdate = true;
}
const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), new THREE.LineBasicMaterial({ color: '#1c0a12' })); outline.visible = false; scene.add(outline);
const cracks = [1, 2, 3, 4, 5].map((n) => { const c = canvas(16, 16), x = c.getContext('2d'); let r = 7; const R = () => (r = (r * 73 + 41) % 997) / 997; x.fillStyle = 'rgba(15,5,12,.75)'; for (let k = 0; k < n * 2; k++) { let a = 8, b = 8; const dx = R() - 0.5, dy = R() - 0.5; for (let i = 0; i < 4 + n * 2; i++) { x.fillRect(a | 0, b | 0, 1, 1); a += dx * 2.4 + (R() - 0.5); b += dy * 2.4 + (R() - 0.5); } } const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t; });
const crack = new THREE.Mesh(new THREE.BoxGeometry(1.006, 1.006, 1.006), new THREE.MeshBasicMaterial({ map: cracks[0], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })); crack.visible = false; scene.add(crack);
const fuses = new Map(), booms = [];
let shake = 0;

// ---- state ------------------------------------------------------------------------------------
let S = null, world = null, sim = null, net = null, joined = false, clock = 0, clockAt = 0, lastTick = performance.now();
const uid = store.get('uid', null) || (() => { const a = [...crypto.getRandomValues(new Uint8Array(9))].map((b) => b.toString(36)).join(''); store.set('uid', a); return a; })();
const profile = store.get('me', { name: '', color: COLORS[Math.random() * 7 | 0], hat: 1 });
const avatars = new Map(), goons = new Map(); let myUid = uid;
const now = () => (sim ? sim.now + Math.min(0.2, (performance.now() - lastTick) / 1000) : clock + (performance.now() - clockAt) / 1000);

const pl = { x: SPAWN.x, y: SPAWN.y, z: SPAWN.z, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, ground: false, fall: SPAWN.y, water: false, swing: 0, dig: null, third: false, bob: 0, air: 12, recall: 0, cd: 0 };
const input = { f: 0, s: 0, jump: false, run: false, dig: false, place: false, home: false, lock: false };
let mode = 'title', station = null, target = null, aimMob = null, near = null;
const app = {
  sfx, now, act: (a) => net?.action(a), get S() { return S; }, get me() { return S?.p[myUid]; }, closePanel, closeChat,
  online: () => Object.values(S.p).filter((p) => p.peer),
  inviteText: () => net.kind === 'server' ? `Anyone who opens ${location.origin} joins this table. If that says localhost, give friends the Wi-Fi address shown in the server window.`
    : net.kind === 'room' ? 'Everyone who opens this page joins the same table. The Share button is on the pause screen. Whoever owns the page, or can edit it, has to be here to run the table.' : 'You are playing solo. To play together, share this page as an artifact or run serve.py and send the address it prints.',
};
const ui = new UI(app);

// ---- messages from the host ----------------------------------------------------------------------
function loadWorld(seed, edits) {
  world = new World(seed, { light: false });
  for (let i = 0; i < edits.length; i += 2) world.put(edits[i], edits[i + 1]);
  world.light = new Uint8Array(W * D * H); world.lightAll();
  terrain.setWorld(world);
}
function spawn() { Object.assign(pl, { x: SPAWN.x + (Math.random() - 0.5) * 3, y: SPAWN.y, z: SPAWN.z + (Math.random() - 0.5) * 2, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0.06, fall: SPAWN.y, recall: 0, air: 12 }); }
function onMsg(m) {
  if (m.k === 'snap') {
    const fresh = !S || S.m.seed !== m.S.m.seed || !joined || S.m.over;
    S = m.S; clock = S.now; clockAt = performance.now();
    loadWorld(S.m.seed, m.edits);
    if (fresh) { spawn(); $('over').hidden = true; if (joined && mode === 'over') enter(); }
    const mine = Object.values(S.p).find((p) => p.peer === net.id); if (mine) myUid = mine.uid;
    if (!joined && mine) { joined = true; enter(true); }
    return;
  }
  if (!S) return;
  if (m.k === 's') {
    for (const [path, v] of m.u) { let o = S; for (let i = 0; i < path.length - 1; i++) o = o[path[i]]; const k = path[path.length - 1]; if (v === null && path[0] === 'p') delete o[k]; else o[k] = v; }
    if (!sim) { const est = clock + (performance.now() - clockAt) / 1000; clock = Math.abs(est - m.now) > 1 ? m.now : lerp(est, m.now, 0.15); clockAt = performance.now(); }
    if (S.m.over && mode !== 'over' && joined) gameOver();
  } else if (m.k === 'b') terrain.apply(m.e, m.e.length <= 4);
  else if (m.k === 'mobs') syncGoons(m.l);
  else if (!joined) return;
  else if (m.k === 'feed') ui.feed(m.text, m.tone);
  else if (m.k === 'tell') { if (m.to === myUid) ui.feed(m.text, m.tone); }
  else if (m.k === 'chat') ui.chat(m);
  else if (m.k === 'fx') onFx(m);
}
const dist = (x, y, z) => Math.hypot(x - pl.x, y - pl.y, z - pl.z);
function onFx(m) {
  const mine = m.uid === myUid;
  switch (m.e) {
    case 'got': if (mine) { const tier = ORES.indexOf(m.id); ui.float(`+${m.n} ${BLOCKS[m.id].name}`, tier >= 3 ? 'good' : ''); if (tier >= 0) sfx.ore(tier); } break;
    case 'settle': if (mine) { const d = m.win - m.bet; if (d > 0) { ui.float('+' + money(d), 'good'); sfx.win(m.win >= m.bet * 8 || d > S.m.quota * 0.3); if (m.win >= m.bet * 8) confetti(); } else if (d < 0) { ui.float('-' + money(-d), 'bad'); sfx.lose(); } else if (m.bet) ui.float('Even'); } break;
    case 'boom': { const d = dist(m.x, m.y, m.z); burst(m.x + 0.5, m.y + 0.5, m.z + 0.5, [1, 0.6, 0.2], 60, 9, 0.35, 0.9); burst(m.x + 0.5, m.y + 0.5, m.z + 0.5, [0.35, 0.3, 0.36], 60, 6, 0.4, 1.3); flash(m.x + 0.5, m.y + 0.5, m.z + 0.5); if (d < 60) { sfx.boom(clamp(1.2 - d / 50, 0.08, 1)); shake = Math.max(shake, clamp(1 - d / 26, 0, 1)); } const f = fuses.get(idx(m.x, m.y, m.z)); if (f) { dispose(f.o); fuses.delete(idx(m.x, m.y, m.z)); } break; }
    case 'fuse': { const o = glow('#ffcf4a', 1.4, 0.9); o.position.set(m.x + 0.5, m.y + 1.1, m.z + 0.5); scene.add(o); fuses.set(idx(m.x, m.y, m.z), { o, t: m.d }); if (dist(m.x, m.y, m.z) < 25) sfx.fuse(m.d); break; }
    case 'lucky': burst(m.x + 0.5, m.y + 0.5, m.z + 0.5, [1, 0.8, 0.2], 40, 5, 0.16, 1); if (dist(m.x, m.y, m.z) < 14) sfx.win(false); break;
    case 'poof': burst(m.x, m.y, m.z, [0.2, 0.2, 0.25], 26, 3, 0.25, 0.8); break;
    case 'whack': burst(m.x, m.y, m.z, [0.9, 0.85, 0.7], 8, 3, 0.1, 0.4); if (dist(m.x, m.y, m.z) < 16) sfx.whack(); break;
    case 'hurt': if (mine) { sfx.hurt(); shake = Math.max(shake, 0.35); pl.recall = 0; $('vignette').classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => $('vignette').classList.remove('on'))); } break;
    case 'die': if (mine) { spawn(); ui.banner('Knocked out', 'The casino doctor patched you up. Half your ore did not make it.'); } break;
    case 'mug': if (mine) shake = 0.6; break;
    case 'sold': if (mine) { ui.float('+' + money(m.amt), 'good'); sfx.coins(10); } break;
    case 'buy': if (mine) sfx.coins(4); break;
    case 'dbl': if (mine) { ui.onDbl?.(m.win, m.amt); for (let i = 0; i < 9; i++) setTimeout(() => sfx.reel(), i * 170); } break;
    case 'forge': if (mine) { sfx.anvil(m.win); ui.onForge?.(m); } if (mine || dist(97, G, 79) < 12) burst(97.5, G + 2.2, 79, m.win ? [1, 0.8, 0.3] : [0.9, 0.3, 0.15], 40, 4, 0.12, 0.9); break;
    case 'paid': sfx.coins(12); if (mine) ui.float('-' + money(m.amt)); burst(80.5, G + 4, 76, [1, 0.82, 0.25], 40, 4, 0.16, 1.2); break;
    case 'gift': if (mine) sfx.coins(8); break;
    case 'cashout': if (mine) sfx.chip(); break;
    case 'emote': avatars.get(m.uid)?.av.emote(m.n); if (mine) selfAv?.emote(m.n); break;
    case 'dawn': sfx.bell(); ui.banner(`Day ${m.day}`, `The House wants ${money(S.m.quota)} by the next dawn`); if (m.day > 1 && pl.y > G - 2) confetti(); break;
    case 'bought': ui.banner('You own the place', 'Seven days, one debt, paid. Play on for as long as you like.'); sfx.win(true); confetti(); break;
  }
}
function flash(x, y, z) { const s = glow('#ffc070', 16, 1); s.position.set(x, y, z); scene.add(s); booms.push({ s, t: 0.35 }); }
function confetti() { for (let i = 0; i < 5; i++) for (const c of [[1, 0.3, 0.35], [1, 0.8, 0.25], [0.35, 0.9, 0.95], [0.5, 0.95, 0.6]]) burst(pl.x + (Math.random() - 0.5) * 5, pl.y + 3.4, pl.z + (Math.random() - 0.5) * 5, c, 7, 2.6, 0.12, 1.8); }

// ---- hosting -----------------------------------------------------------------------------------------
let pendingSave = null;
function wire(n) {
  net = n;
  n.onRole = (host) => {
    if (net !== n) return;
    if (host) {
      const send = (m) => { onMsg(JSON.parse(JSON.stringify(m))); net.cast(m, m.k === 'mobs'); };
      if (S && joined) { sim = new Sim({ send, state: JSON.parse(JSON.stringify({ ...S, now: now() })), edits: [...world.edits] }); net.cast(sim.snapshot()); ui.feed('You are hosting the table now'); }
      else if (pendingSave) { for (const p of Object.values(pendingSave.S.p)) p.peer = null; const e = []; for (let i = 0; i < pendingSave.edits.length; i += 2) e.push([pendingSave.edits[i], pendingSave.edits[i + 1]]); sim = new Sim({ send, state: pendingSave.S, edits: e }); pendingSave = null; }
      else sim = new Sim({ send });
      lastTick = performance.now();
    } else sim = null;
    n.action({ a: 'hello', uid, name: profile.name, color: profile.color, hat: profile.hat });
  };
  n.onMsg = (m) => { if (net === n) onMsg(m); };
  const synced = new Map();
  n.onAction = (peer, a) => {
    if (!sim || net !== n) return;
    if (a?.a === 'hello' || a?.a === 'resync') {
      if (a.a === 'resync' && performance.now() - (synced.get(peer) || 0) < 1500) return;
      synced.set(peer, performance.now());
      if (a.a === 'hello') sim.act(peer, a);
      const snap = sim.snapshot(); if (peer === net.id) onMsg(snap); else net.sendTo(peer, snap);
    } else sim.act(peer, a);
  };
  n.onLeave = (peer) => sim?.leave(peer);
  n.onStatus = () => { if (joined && net === n) { $('lost').hidden = false; release(); } };
}
// The sim ticks from a worker so a host who switches tabs doesn't freeze everyone.
const ticker = (() => { try { return new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' }))); } catch { return null; } })();
let beatAt = 0, saveAt = 0;
function hostTick() {
  net?.pump();
  const t = performance.now(), dt = Math.min(1, (t - lastTick) / 1000);
  if (!sim) return;
  lastTick = t;
  if (net.kind === 'solo' && mode === 'pause') return;
  for (const p of Object.values(sim.S.p)) { if (!p.peer) continue; const q = p.peer === net.id ? pose() : net.poses.get(p.peer)?.p; if (q) sim.poses.set(p.uid, q); }
  sim.tick(dt);
  if (t - beatAt > 2000) { beatAt = t; net.cast({ k: 's', now: sim.now, u: [] }); }
  if (t - saveAt > 15000) { saveAt = t; save(); }
}
function save() { if (sim && !sim.S.m.over && joined) { const s = sim.snapshot(); store.set('save', { S: s.S, edits: s.edits }); } else if (sim?.S.m.over) store.set('save', null); }
if (ticker) ticker.onmessage = hostTick; else setInterval(hostTick, 50);
addEventListener('pagehide', save);
const pose = () => [+pl.x.toFixed(2), +pl.y.toFixed(2), +pl.z.toFixed(2), +pl.yaw.toFixed(2), +pl.pitch.toFixed(2), (pl.swing > 0 ? 1 : 0), ui.me && S ? ui.held() || 0 : 0];
let poseKey = '', poseAt = 0;
function sendPose(t) { if (!joined || t - poseAt < 80) return; const p = pose(), k = p.join(); if (k === poseKey && t - poseAt < 1500) return; poseKey = k; poseAt = t; net.pose(p); }

// ---- player physics ------------------------------------------------------------------------------------
const HW = 0.29, TALL = 1.78, EYE = 1.6;
const boxes = STATIONS.map((s) => [s.x - s.w / 2, s.x + s.w / 2, G + 1, G + 2.4, s.z - s.d / 2, s.z + s.d / 2]);
function hits(x, y, z) {
  for (let by = Math.floor(y); by <= Math.floor(y + TALL); by++) for (let bz = Math.floor(z - HW); bz <= Math.floor(z + HW); bz++) for (let bx = Math.floor(x - HW); bx <= Math.floor(x + HW); bx++) if (world.solid(bx, by, bz)) return true;
  if (y > G - 1 && y < G + 3) for (const b of boxes) if (x + HW > b[0] && x - HW < b[1] && y + TALL > b[2] && y < b[3] && z + HW > b[4] && z - HW < b[5]) return true;
  return false;
}
function move(dt) {
  const me = app.me, feet = world.get(Math.floor(pl.x), Math.floor(pl.y + 0.3), Math.floor(pl.z)), head = world.get(Math.floor(pl.x), Math.floor(pl.y + 1.5), Math.floor(pl.z));
  const wet = feet === B.WATER, lava = feet === B.LAVA || world.get(Math.floor(pl.x), Math.floor(pl.y - 0.05), Math.floor(pl.z)) === B.LAVA;
  const free = mode === 'play', sp = (wet || lava ? 2.8 : input.run ? 7.0 : 4.7), sn = Math.sin(pl.yaw), cs = Math.cos(pl.yaw);
  let mx = free ? input.s : 0, mf = free ? input.f : 0; const l = Math.hypot(mx, mf); if (l > 1) { mx /= l; mf /= l; }
  const tx = (mx * cs - mf * sn) * sp, tz = (-mx * sn - mf * cs) * sp, k = 1 - Math.exp(-dt * (pl.ground ? 14 : 5));
  pl.vx += (tx - pl.vx) * k; pl.vz += (tz - pl.vz) * k;
  const boots = me?.gear.boots;
  if (wet || lava) { pl.vy += ((free && input.jump ? 3.6 : -1.8) - pl.vy) * Math.min(1, dt * 6); pl.fall = pl.y; } else pl.vy = Math.max(-42, pl.vy - 26 * dt);
  if (free && input.jump && pl.ground && !wet) { pl.vy = boots ? 11.4 : 8.5; pl.ground = false; }
  const step = (ax, d) => { // sub-step so nothing tunnels
    const n = Math.max(1, Math.ceil(Math.abs(d) / 0.25)); for (let i = 0; i < n; i++) { pl[ax] += d / n; if (hits(pl.x, pl.y, pl.z)) { pl[ax] -= d / n; return true; } } return false;
  };
  const wasG = pl.ground;
  for (const [ax, v] of [['x', 'vx'], ['z', 'vz']]) if (step(ax, pl[v] * dt)) {
    // walk up single steps without jumping when on the ground
    const y0 = pl.y; if (wasG && !hits(pl.x, pl.y + 1.02, pl.z)) { pl.y += 1.02; if (step(ax, pl[v] * dt + Math.sign(pl[v]) * 0.02)) { pl.y = y0; pl[v] = 0; } else { let d = 0; while (d < 1.04 && !hits(pl.x, pl.y - 0.04, pl.z)) { pl.y -= 0.04; d += 0.04; } pl.lift = (pl.lift || 0) + (pl.y - y0); } } else pl[v] = 0;
  }
  if (step('y', pl.vy * dt)) {
    if (pl.vy < 0) { if (!pl.ground) { const f = pl.fall - pl.y; if (f > 4.2 && !boots) net.action({ a: 'hurt', why: 'fall', n: Math.ceil((f - 3.6) * 1.6) }); if (f > 1.5) sfx.place(); } pl.ground = true; pl.fall = pl.y; }
    pl.vy = 0;
  } else { pl.ground = false; pl.fall = Math.max(pl.fall, pl.y); if (pl.vy < 0 && pl.fall < pl.y) pl.fall = pl.y; }
  if (hits(pl.x, pl.y, pl.z)) pl.y += 0.12; // a block appeared inside you
  pl.lift = (pl.lift || 0) * Math.exp(-dt * 14);
  if (lava && (pl.burn = (pl.burn || 0) - dt) <= 0) { pl.burn = 0.5; net.action({ a: 'hurt', why: 'lava', n: 3 }); }
  pl.air = head === B.WATER ? pl.air - dt : 12; if (pl.air < 0) { pl.air = 1; net.action({ a: 'hurt', why: 'drown', n: 3 }); }
  if (pl.y < -5) net.action({ a: 'hurt', why: 'void', n: 20 });
  const v = Math.hypot(pl.vx, pl.vz); pl.speed = v; if (pl.ground) pl.bob += v * dt * 1.7;
}

// ---- aiming, digging, placing -----------------------------------------------------------------------------
function ray(ox, oy, oz, dx, dy, dz, max) {
  let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz); const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz);
  const t = (o, d, s) => (d === 0 ? Infinity : ((s > 0 ? Math.floor(o) + 1 : Math.floor(o)) - o) / d); let tx = t(ox, dx, sx), ty = t(oy, dy, sy), tz = t(oz, dz, sz); const ix = Math.abs(1 / dx), iy = Math.abs(1 / dy), iz = Math.abs(1 / dz);
  let n = [0, 0, 0], d = 0;
  while (d <= max) { const id = inside(x, y, z) ? world.get(x, y, z) : 0; if (id && id !== B.WATER && id !== B.LAVA) return { x, y, z, n, d, id }; if (tx < ty && tx < tz) { d = tx; tx += ix; x += sx; n = [-sx, 0, 0]; } else if (ty < tz) { d = ty; ty += iy; y += sy; n = [0, -sy, 0]; } else { d = tz; tz += iz; z += sz; n = [0, 0, -sz]; } }
  return null;
}
const dirOf = () => { const c = Math.cos(pl.pitch); return [-Math.sin(pl.yaw) * c, Math.sin(pl.pitch), -Math.cos(pl.yaw) * c]; };
function aim(dt) {
  const [dx, dy, dz] = dirOf(), ex = pl.x, ey = pl.y + EYE, ez = pl.z;
  target = ray(ex, ey, ez, dx, dy, dz, 5); aimMob = null;
  for (const g of goons.values()) { const p = g.av.group.position, cx = p.x - ex, cy = p.y + 1 - ey, cz = p.z - ez, t = cx * dx + cy * dy + cz * dz; if (t > 0 && t < 4 && Math.hypot(cx - dx * t, (cy - dy * t) * 0.6, cz - dz * t) < 0.62 && (!target || t < target.d + 0.5)) aimMob = g; }
  const lot = target && isLot(target.x, target.y, target.z), can = target && !lot && !aimMob && Number.isFinite(BLOCKS[target.id].hard);
  outline.visible = !!can; if (can) outline.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5);
  pl.cd -= dt;
  if (input.dig && aimMob) { pl.dig = null; if (pl.cd <= 0) { pl.cd = 0.38; swing(); net.action({ a: 'hit', id: aimMob.id }); } }
  else if (input.dig && can) {
    const key = idx(target.x, target.y, target.z); if (!pl.dig || pl.dig.key !== key) pl.dig = { key, t: 0, s: 0 };
    const need = BLOCKS[target.id].hard / Gm.pickSpeed(app.me.pick); pl.dig.t += dt; pl.dig.s -= dt;
    if (pl.dig.s <= 0) { pl.dig.s = 0.22; swing(); sfx.dig(BLOCKS[target.id].hard); burst(target.x + 0.5 + target.n[0] * 0.55, target.y + 0.5 + target.n[1] * 0.55, target.z + 0.5 + target.n[2] * 0.55, avgColor(target.id), 3, 1.4, 0.08, 0.4); }
    crack.visible = need > 0.12; crack.position.copy(outline.position); crack.material.map = cracks[Math.min(4, (pl.dig.t / need * 5) | 0)];
    if (pl.dig.t >= need) {
      pl.dig = null; const { x, y, z, id } = target; burst(x + 0.5, y + 0.5, z + 0.5, avgColor(id), 16, 2.4, 0.13, 0.7); sfx.pop();
      if (id !== B.TNT) terrain.apply([idx(x, y, z), 0], true); // predicted; the host puts it back if it disagrees
      net.action({ a: 'break', x, y, z });
    }
  } else { pl.dig = null; if (input.dig && pl.cd <= 0 && pl.swing <= 0) { swing(); pl.cd = 0.3; } }
  if (!pl.dig) crack.visible = false;
  if (input.place && pl.cd <= 0) { pl.cd = 0.22; place(); }
}
function swing() { pl.swing = 1; if (selfAv) selfAv.swing = 1; }
function place() {
  const id = ui.held(); if (!id || !target) return;
  if (target.id === B.TNT && id !== B.TNT) { /* fine: build on it */ }
  const x = target.x + target.n[0], y = target.y + target.n[1], z = target.z + target.n[2], cur = world.get(x, y, z);
  if ((cur && cur !== B.WATER && cur !== B.LAVA) || y >= H - 1) return;
  if (isLot(x, 60, z)) { ui.feed('No building on casino grounds'); return; }
  if (BLOCKS[id].solid && x + 1 > pl.x - HW && x < pl.x + HW && z + 1 > pl.z - HW && z < pl.z + HW && y + 1 > pl.y && y < pl.y + TALL) return;
  swing(); sfx.place(); terrain.apply([idx(x, y, z), id], true); net.action({ a: 'place', x, y, z, id });
}

// ---- other people --------------------------------------------------------------------------------------------
const lightAt = (x, y, z) => { x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); if (!world || !inside(x, y, z)) return 1; const v = world.light[idx(x, y, z)]; const d = Math.hypot(x - pl.x, y - pl.y, z - pl.z), lamp = 0.75 * Math.max(0, 1 - d / terrain.uniforms.uLamp.value); return clamp(((v >> 4) / 15) ** 1.5 * env.bright + ((v & 15) / 15) ** 1.6 + lamp + 0.08, 0.1, 1.08); };
function syncPeople(dt) {
  for (const p of Object.values(S.p)) {
    if (p.uid === myUid || !p.peer) continue;
    const q = net.poses.get(p.peer)?.p; if (!q) continue;
    const key = p.name + p.color + p.hat; let a = avatars.get(p.uid);
    if (!a || a.key !== key) { if (a) dispose(a.av.group); a = { key, av: new Avatar(p), x: q[0], y: q[1], z: q[2], yaw: q[3] }; scene.add(a.av.group); avatars.set(p.uid, a); }
    const ox = a.x, oz = a.z, f = Math.hypot(q[0] - a.x, q[1] - a.y, q[2] - a.z) > 9 ? 1 : 1 - Math.exp(-dt * 12);
    a.x += (q[0] - a.x) * f; a.y += (q[1] - a.y) * f; a.z += (q[2] - a.z) * f; let dy = q[3] - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw += dy * f;
    a.av.group.position.set(a.x, a.y, a.z); a.av.group.rotation.y = a.yaw; a.av.setPick(p.pick); a.av.light(lightAt(a.x, a.y + 1, a.z));
    if (q[5] && a.av.swing <= 0.1) a.av.swing = 1;
    a.av.update(dt, f === 1 ? 0 : Math.hypot(a.x - ox, a.z - oz) / Math.max(dt, 0.001), q[4]);
  }
  for (const [id, a] of avatars) if (!S.p[id]?.peer || id === myUid) { dispose(a.av.group); avatars.delete(id); }
}
function syncGoons(list) {
  const seen = new Set();
  for (const [id, x, y, z, yaw] of list) { seen.add(id); let g = goons.get(id); if (!g) { g = { id, av: new Avatar({ goon: true }), tx: x, ty: y, tz: z }; g.av.group.position.set(x, y, z); scene.add(g.av.group); goons.set(id, g); } Object.assign(g, { tx: x, ty: y, tz: z, yaw }); }
  for (const [id, g] of goons) if (!seen.has(id)) { dispose(g.av.group); goons.delete(id); }
}
function tickGoons(dt) { for (const g of goons.values()) { const p = g.av.group.position, ox = p.x, oz = p.z, f = 1 - Math.exp(-dt * 11); p.x += (g.tx - p.x) * f; p.y += (g.ty - p.y) * f; p.z += (g.tz - p.z) * f; g.av.group.rotation.y = g.yaw; g.av.light(lightAt(p.x, p.y + 1, p.z)); g.av.update(dt, Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, 0.001)); } }

// ---- first person hand, self avatar ----------------------------------------------------------------------------
const hand = new THREE.Group(); camera.add(hand); let handKey = null, selfAv = null, selfKey = '';
function drawHand() {
  const me = app.me, id = ui.held(), key = `${id}/${me.pick}/${me.color}`;
  if (key !== handKey) {
    handKey = key; [...hand.children].forEach((c) => dispose(c));
    const m = new THREE.MeshBasicMaterial({ vertexColors: true });
    if (id && id !== B.TORCH) { const c = avgColor(id), t = (b) => { const q = new THREE.CanvasTexture(sprite(b)); return q; }; void c; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t(id), depthTest: false, fog: false })); s.scale.setScalar(0.34); s.position.set(0, 0.02, 0); hand.add(s); }
    else if (id) { hand.add(new THREE.Mesh(merge([box(0.05, 0.3, 0.05, '#7a5230', 0, 0, 0), { ...box(0.07, 0.07, 0.07, '#ffe08a', 0, 0.18, 0), glow: true }]), m)); }
    else { const p = pickMesh(me.pick); p.scale.setScalar(0.5); p.rotation.set(-0.35, 0.5, 0.18); p.position.set(0.06, -0.02, -0.06); hand.add(p); }
    const arm = new THREE.Mesh(merge([box(0.12, 0.12, 0.42, me.color, 0.05, -0.2, 0.26), box(0.115, 0.115, 0.12, '#e6b48f', 0.05, -0.2, 0.0)]), m); if (!id || id === B.TORCH) hand.add(arm);
    hand.traverse((o) => { if (o.isMesh) o.renderOrder = 20; });
  }
  const l = Math.max(0.3, lightAt(pl.x, pl.y + 1.5, pl.z)); hand.traverse((o) => { if (o.material) o.material.color.setScalar(Math.min(1.1, l)); });
  const s = Math.sin(pl.swing * Math.PI), b = pl.speed > 0.5 ? 1 : 0;
  hand.position.set(0.36 - s * 0.14 + Math.sin(pl.bob) * 0.012 * b, -0.34 + s * 0.1 - Math.abs(Math.cos(pl.bob)) * 0.018 * b, -0.62 - s * 0.12); hand.rotation.set(-s * 1.0, 0.1 + s * 0.4, 0);
}
function drawSelf(dt, visible) {
  const me = app.me || profile, key = me.color + me.hat; if (key !== selfKey) { if (selfAv) dispose(selfAv.group); selfKey = key; selfAv = new Avatar({ ...me, name: '' }); scene.add(selfAv.group); }
  selfAv.group.visible = visible; if (!visible) { selfAv.update(dt, 0); return; }
  selfAv.group.position.set(pl.x, pl.y + (pl.lift ? -pl.lift : 0), pl.z); selfAv.group.rotation.y = pl.yaw; selfAv.setPick(me.pick || 0); selfAv.light(lightAt(pl.x, pl.y + 1, pl.z)); selfAv.update(dt, pl.speed || 0, pl.pitch);
}

// ---- camera ---------------------------------------------------------------------------------------------------------
const cam = { p: new THREE.Vector3(), t: new THREE.Vector3(), k: 0, off: 0 }, lookM = new THREE.Object3D();
function stationView() {
  const s = station, y = G + 1;
  if (s.id === 'pigs') { const P = S.t.pigs, lead = P.race ? Math.min(1, Math.max(...[0, 1, 2, 3, 4].map((i) => Gm.pigAt(P.race, i, Math.max(0, now() - P.start))))) : 0, z = TRACK.z1 - 2 - lead * (TRACK.z1 - TRACK.z0 - 6); return [[TRACK.x0 - 0.5, y + 4.2, z - 6.5], [109, y, z + 0.6]]; }
  if (s.id === 'slots') return [[s.x + 3.4, y + 1.9, s.z + 0.5], [s.x, y + 1.5, s.z]];
  if (s.id === 'players') return null;
  if (s.id === 'roulette') return [[s.x + 1.2, y + 5, s.z + 3.6], [s.x + 0.4, y + 1, s.z]];
  if (s.id === 'bj') return [[s.x, y + 3.6, s.z + 4], [s.x, y + 1.1, s.z - 0.5]];
  if (s.id === 'crash') return [[s.x, y + 2.4, s.z + 9], [s.x, y + 3, s.z]];
  if (['cashier', 'shop', 'forge'].includes(s.id)) return [[s.x - 4.6, y + 2.3, s.z + 1.4], [s.x, y + 1.5, s.z]];
  if (s.id === 'mines') return [[s.x, y + 2.2, s.z + 3.6], [s.x, y + 1.7, s.z]];
  return [[s.x + 2, y + 3.4, s.z + 7], [s.x, y + 2.5, s.z]];
}
function placeCamera(dt, t) {
  const bobY = Math.abs(Math.sin(pl.bob)) * 0.04 * clamp(pl.speed || 0, 0, 1);
  if (mode === 'title') {
    const w = innerWidth, wide = w > 760; pl.yaw = Math.PI + 0.2; pl.pitch = 0; Object.assign(pl, { x: wide ? 83 : 80.8, y: G + 1, z: wide ? 114 : 113 });
    camera.position.set(81 + Math.sin(t * 0.0002) * 0.8, G + 2.1, 119); camera.lookAt(wide ? 74.5 : 80.5, G + (wide ? 8.2 : 9), 88); setOffset(0); return;
  }
  const v = mode === 'panel' && station && stationView(); cam.k = lerp(cam.k, v ? 1 : 0, 1 - Math.exp(-dt * 9));
  if (v) { const f = cam.k < 0.05 ? 1 : 1 - Math.exp(-dt * 8); cam.p.lerp(V0.set(...v[0]), f); cam.t.lerp(V0.set(...v[1]), f); }
  const d = dirOf(), ey = pl.y + EYE - (pl.lift || 0) + bobY; let px = pl.x, py = ey, pz = pl.z;
  if (pl.third && cam.k < 0.5) { let k = 0; while (k < 4.2) { const x = pl.x - d[0] * (k + 0.3) , y = ey + 0.3 - d[1] * (k + 0.3), z = pl.z - d[2] * (k + 0.3); if (world.solid(Math.floor(x), Math.floor(y), Math.floor(z))) break; k += 0.15; } px -= d[0] * k; py += 0.3 - d[1] * k; pz -= d[2] * k; }
  camera.rotation.set(pl.pitch, pl.yaw, 0); camera.position.set(px, py, pz);
  if (cam.k > 0.002) { Q0.copy(camera.quaternion); const q = Q0.clone(); lookM.position.copy(cam.p); lookM.lookAt(cam.t); lookM.rotateY(Math.PI); camera.quaternion.copy(q.slerp(lookM.quaternion, cam.k)); camera.position.lerp(cam.p, cam.k); Q0.identity(); }
  if (shake > 0.01) { shake *= Math.exp(-dt * 4); camera.position.x += (Math.random() - 0.5) * shake * 0.3; camera.position.y += (Math.random() - 0.5) * shake * 0.3; camera.rotateZ((Math.random() - 0.5) * shake * 0.06); }
  setOffset(cam.k);
}
// Slide the picture out from under the panel.
function setOffset(k) { const w = innerWidth, hgt = innerHeight, wide = w > 760, o = Math.round(k * 100) / 100; if (o === cam.off && cam.w === w && cam.h === hgt) return; cam.off = o; cam.w = w; cam.h = hgt; if (o < 0.01) camera.clearViewOffset(); else if (wide) camera.setViewOffset(w, hgt, 215 * o, 0, w, hgt); else camera.setViewOffset(w, hgt, 0, hgt * 0.32 * o, w, hgt); camera.updateProjectionMatrix(); }

// ---- modes and input ----------------------------------------------------------------------------------------------------
function enter(first) { mode = 'play'; document.body.classList.remove('titled'); $('title').hidden = true; $('pause').hidden = true; $('over').hidden = true; $('hud').hidden = false; lock(); if (first) { ui.banner(`Day ${S.m.day}`, `The House wants ${money(S.m.quota)} by dawn. The mine is right behind you.`); sfx.bell(); setTimeout(() => ui.feed('Dig ore, sell it at the cashier, gamble, pay the vault'), 4600); } }
let resumedAt = 0;
function lock() { resumedAt = performance.now(); if (TOUCH) return; try { const r = $('view').requestPointerLock({ unadjustedMovement: false }); r?.catch?.(() => {}); } catch { /* drag to look instead */ } }
function release() { if (document.pointerLockElement) document.exitPointerLock(); }
function stopInput() { Object.assign(input, { f: 0, s: 0, jump: false, run: false, dig: false, place: false, home: false }); keys.clear(); }
function openPanel(s) { station = s; mode = 'panel'; stopInput(); if (stationView()) { const v = stationView(); if (cam.k < 0.05) { cam.p.copy(camera.position); const d = dirOf(); cam.t.set(cam.p.x + d[0] * 4, cam.p.y + d[1] * 4, cam.p.z + d[2] * 4); } void v; } document.body.classList.add('paneled'); ui.open(s); release(); sfx.click(); }
function closePanel() { if (mode !== 'panel') return; mode = 'play'; ui.close(); document.body.classList.remove('paneled'); document.activeElement?.blur?.(); lock(); }
function openChat() { mode = 'chat'; stopInput(); $('chat-form').hidden = false; release(); $('chat-in').focus(); }
function closeChat() { if (mode !== 'chat') return; mode = 'play'; $('chat-form').hidden = true; $('chat-in').blur(); lock(); }
function pause() { if (mode !== 'play') return; mode = 'pause'; stopInput(); $('pause').hidden = false; save(); }
function gameOver() { closePanel(); closeChat(); mode = 'over'; stopInput(); release(); const m = S.m; $('over-sub').textContent = `Day ${m.over.day}. You came up ${money(m.over.short)} short, and the House does not do extensions.`; $('awards').replaceChildren(...awards(S)); $('over').hidden = false; $('pause').hidden = true; sfx.lose(); sfx.boom(0.4); }
$('again').onclick = () => { net.action({ a: 'restart' }); };
$('reload').onclick = () => location.reload();
$('unpause').onclick = () => { mode = 'play'; $('pause').hidden = true; lock(); };
$('mute').onclick = () => { sfx.mute(!sfx.muted); store.set('mute', sfx.muted); $('mute').textContent = sfx.muted ? 'Unmute sound' : 'Mute sound'; }; if (sfx.muted) $('mute').textContent = 'Unmute sound';
let sens = store.get('sens', 1); $('sens').value = sens; $('sens').oninput = () => { sens = +$('sens').value; store.set('sens', sens); };
$('prompt').onclick = () => near && openPanel(near);

const keys = new Set();
const axes = () => { input.f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0); input.s = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0); input.jump = keys.has('Space'); input.run = keys.has('ShiftLeft') || keys.has('ShiftRight'); input.home = keys.has('KeyH'); };
addEventListener('keydown', (e) => {
  if (!joined || e.metaKey || e.ctrlKey || e.altKey) return;
  if (mode === 'chat') { if (e.code === 'Escape') closeChat(); return; }
  if (mode === 'panel') { if (e.code === 'Escape' || (e.code === 'Tab' && station.id === 'players') || (e.code === 'KeyE' && !(e.target instanceof HTMLInputElement))) { e.preventDefault(); closePanel(); } return; }
  if (mode === 'pause') { if (e.code === 'Escape' && !e.repeat) $('unpause').click(); return; }
  if (mode !== 'play') return;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'Quote', 'Slash'].includes(e.code)) e.preventDefault();
  keys.add(e.code); axes(); if (e.repeat) return;
  if (e.code === 'KeyE' && near) openPanel(near); else if (e.code === 'Tab') openPanel({ id: 'players' }); else if (e.code === 'KeyT' || e.code === 'Enter') { e.preventDefault(); openChat(); }
  else if (e.code === 'KeyV') pl.third = !pl.third; else if (e.code === 'KeyM') $('mute').click(); else if (e.code === 'Escape') pause(); else if (/^Digit[1-9]$/.test(e.code)) { const i = +e.code[5] - 1; if (i < ui.slots().length) ui.pickSlot(i); }
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (mode === 'play') axes(); });
addEventListener('blur', () => { keys.clear(); stopInput(); });
// Losing the pointer means the player pressed Esc, unless it happens right after we changed
// modes ourselves (the browser reports those late). A lock that lands mid-panel is handed back.
let lockedAt = 0;
document.addEventListener('pointerlockchange', () => {
  const on = !!document.pointerLockElement, t = performance.now();
  if (on && mode !== 'play' && mode !== 'title') { input.lock = false; release(); return; }
  if (!on && input.lock && mode === 'play' && t - Math.max(lockedAt, resumedAt) > 500) pause();
  if (on) lockedAt = t; input.lock = on;
});
const view = $('view'); let drag = null;
view.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => { if (mode !== 'play' || TOUCH || !(input.lock || drag)) return; look(clamp(e.movementX, -200, 200) * 0.0023, clamp(e.movementY, -200, 200) * 0.0023); if (drag) drag.m += Math.abs(e.movementX) + Math.abs(e.movementY); });
function look(dx, dy) { pl.yaw -= dx * sens; pl.pitch = clamp(pl.pitch - dy * sens, -1.54, 1.54); }
view.addEventListener('mousedown', (e) => { sfx.unlock(); if (mode !== 'play' || TOUCH) return; if (!input.lock) { lock(); drag = { m: 0 }; } if (e.button === 0) input.dig = true; if (e.button === 2) { input.place = true; pl.cd = 0; } });
addEventListener('mouseup', (e) => { drag = null; if (e.button === 0) input.dig = false; if (e.button === 2) input.place = false; });
view.addEventListener('wheel', (e) => { if (mode === 'play' && S) ui.pickSlot(ui.sel + Math.sign(e.deltaY)); }, { passive: true });
if (TOUCH) {
  document.body.classList.add('touch'); const stick = $('stick'), nub = stick.firstElementChild; let sid = null, lid = null, lx, ly;
  const drive = (t) => { const r = stick.getBoundingClientRect(); let x = (t.clientX - r.left - 60) / 50, y = (t.clientY - r.top - 60) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } input.s = x; input.f = -y; input.run = l > 1.15; nub.style.transform = `translate(${x * 38}px,${y * 38}px)`; };
  stick.style.pointerEvents = 'auto'; stick.addEventListener('touchstart', (e) => { e.preventDefault(); sid = e.changedTouches[0].identifier; drive(e.changedTouches[0]); }, { passive: false });
  view.addEventListener('touchstart', (e) => { sfx.unlock(); const t = e.changedTouches[0]; if (lid === null) { lid = t.identifier; lx = t.clientX; ly = t.clientY; } }, { passive: true });
  addEventListener('touchmove', (e) => { for (const t of e.changedTouches) { if (t.identifier === sid) drive(t); else if (t.identifier === lid && mode === 'play') { look((t.clientX - lx) * 0.006, (t.clientY - ly) * 0.006); lx = t.clientX; ly = t.clientY; } } }, { passive: true });
  const end = (e) => { for (const t of e.changedTouches) { if (t.identifier === sid) { sid = null; input.s = input.f = 0; input.run = false; nub.style.transform = ''; } if (t.identifier === lid) lid = null; } }; addEventListener('touchend', end); addEventListener('touchcancel', end);
  for (const [id, k] of [['t-jump', 'jump'], ['t-dig', 'dig'], ['t-place', 'place'], ['t-home', 'home']]) { const b = $(id); b.addEventListener('touchstart', (e) => { e.preventDefault(); sfx.unlock(); input[k] = true; }, { passive: false }); for (const ev of ['touchend', 'touchcancel']) b.addEventListener(ev, () => { input[k] = false; }); }
  $('t-table').onclick = () => openPanel({ id: 'players' });
}

// ---- frame --------------------------------------------------------------------------------------------------------------
function resize() { const w = innerWidth, hh = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.fov = w < hh ? 84 : 72; cam.w = 0; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
let last = performance.now(), slow = 0, uiAt = 0, cave = 0, warnedNight = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const raw = (t - last) / 1000, dt = clamp(raw, 0.001, 0.05); last = t;
  // drop resolution if the machine can't keep up
  if (raw > 0.028 && raw < 0.3) slow++; else slow = Math.max(0, slow - 0.5); if (slow > 90 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.8); slow = 0; resize(); }
  if (!world) return;
  const live = joined && S, T = now(), ph = live ? clamp((T - S.m.t0) / Gm.DAY_LEN, 0, 1) : 0.575;
  if (live && app.me) {
    if (mode !== 'over' && !(net.kind === 'solo' && mode === 'pause')) move(dt);
    if (mode === 'play') aim(dt); else { outline.visible = crack.visible = false; }
    pl.swing = Math.max(0, pl.swing - dt * 4.5);
    // nearest table
    near = null; if (mode === 'play' && pl.y > G - 1 && pl.y < G + 5) { let bd = 1.9; for (const s of STATIONS) { const d = Math.hypot(Math.max(0, Math.abs(pl.x - s.x) - s.w / 2), Math.max(0, Math.abs(pl.z - s.z) - s.d / 2)); if (d < bd) { bd = d; near = s; } } }
    ui.prompt(near && near.title); $('hint').hidden = TOUCH || mode !== 'play' || input.lock || !!near;
    // hold H to go home
    const out = !(isLot(Math.floor(pl.x), 60, Math.floor(pl.z)) && pl.y > G - 2);
    if (input.home && out && mode === 'play') { pl.recall += dt; if (pl.recall > 2.5) { spawn(); sfx.bell(); input.home = false; keys.delete('KeyH'); } } else pl.recall = 0;
    $('recall').hidden = pl.recall <= 0; $('recall').firstElementChild.style.width = pl.recall / 2.5 * 100 + '%';
    syncPeople(dt); tickGoons(dt); sendPose(t);
    if (ph > Gm.NIGHT_AT && warnedNight !== S.m.day) { warnedNight = S.m.day; if (ph < 0.75) ui.banner('Night falls', 'Collectors are out there looking for you. The casino is safe.', 'night'); }
    if (t - uiAt > 60) { uiAt = t; ui.hud(); ui.tick(); }
  }
  placeCamera(dt, t);
  const e = camera.position, ex = Math.floor(e.x), ey = Math.floor(e.y), ez = Math.floor(e.z), sl = inside(ex, ey, ez) ? world.light[idx(ex, ey, ez)] >> 4 : 15, indoors = inHall(e.x, e.z) && e.y > G && e.y < G + 12;
  cave = lerp(cave, indoors ? 0 : 1 - sl / 15, 1 - Math.exp(-dt * 3)); daylight(ph, cave * (e.y < G + 4 ? 1 : 0));
  terrain.uniforms.uEye.value.copy(e); terrain.uniforms.uTime.value = t / 1000; terrain.uniforms.uLamp.value = app.me?.gear.lamp ? 17 : mode === 'title' ? 0.01 : 7;
  terrain.update(e, joined ? 6 : 14);
  sky.position.copy(e); clouds.children.forEach((c) => { c.position.x = ((c.userData.x + t * 0.0012 + 180) % 360) - 180 + 80; });
  floor.mineSign.visible = mode !== 'title'; for (const q of floor.signs) q.visible = cam.k < 0.5 || mode === 'title';
  if (live) floor.update(S, T, dt); else floor.update(IDLE, t / 1000, dt);
  drawSelf(dt, mode === 'title' || pl.third || (mode === 'panel' && station.id !== 'players' && cam.k > 0.6));
  hand.visible = live && mode !== 'title' && !pl.third && cam.k < 0.3; if (hand.visible && app.me) drawHand();
  for (const [k, f] of fuses) { f.t -= dt; f.o.scale.setScalar(0.8 + Math.random() * 1.2); if (f.t < -1) { dispose(f.o); fuses.delete(k); } }
  for (let i = booms.length - 1; i >= 0; i--) { const b = booms[i]; b.t -= dt; b.s.material.opacity = Math.max(0, b.t / 0.35); if (b.t <= 0) { scene.remove(b.s); b.s.material.dispose(); booms.splice(i, 1); } }
  tickParts(dt);
  sfx.music(live ? (indoors ? 1 : clamp(1 - Math.hypot(Math.max(0, Math.abs(pl.x - 80) - 20), Math.max(0, Math.abs(pl.z - 76) - 14), Math.max(0, G - pl.y) * 2) / 16, 0, 0.7)) * (mode === 'pause' ? 0.3 : 1) : 0.6);
  renderer.render(scene, camera);
}
const IDLE = { m: { quota: 350, paid: 0, day: 1 }, p: {}, t: { slots: { m: Array(6).fill(null) }, roulette: { ph: 'idle', bets: {}, hist: [] }, crash: { ph: 'idle', bets: {} }, bj: { ph: 'idle', seats: [], dealer: [], turn: -1 }, mines: {}, pigs: { ph: 'idle', bets: {}, race: null }, flip: { offers: [], live: null } } };

// ---- title -------------------------------------------------------------------------------------------------------------------
function drawTitle() {
  $('colors').replaceChildren(...COLORS.map((c, i) => h('button' + (c === profile.color ? '.on' : ''), { type: 'button', style: { background: c }, 'aria-label': `Colour ${i + 1}`, onclick: () => { profile.color = c; drawTitle(); store.set('me', profile); } })));
  $('hat-name').textContent = HATS[profile.hat];
}
const hat = (d) => () => { profile.hat = (profile.hat + d + HATS.length) % HATS.length; drawTitle(); store.set('me', profile); };
$('hat-prev').onclick = hat(-1); $('hat-next').onclick = hat(1); $('name').value = profile.name; $('name').oninput = () => { profile.name = $('name').value; store.set('me', profile); };
$('name').onkeydown = (e) => { if (e.key === 'Enter') $('play').click(); };
let transport = 'solo', room = null, busy = false;
function crowd(names) { const n = names.length; $('who').textContent = n ? `${names.slice(0, 3).join(', ')}${n > 3 ? ` and ${n - 3} more` : ''} ${n > 1 ? 'are' : 'is'} at the table` : ''; if (!busy) $('play').textContent = n ? 'Join the table' : 'Walk in'; const s = store.get('save', null); $('resume').hidden = !(s?.S?.m && !n); if (s?.S?.m) $('resume').textContent = `Carry on from day ${s.S.m.day}`; }
async function find() {
  $('play').disabled = false; crowd([]);
  if (window.claude?.use) {
    room = await window.claude.use('room').catch(() => null);
    if (room) { transport = 'room'; const names = () => crowd(RoomNet.players(room).map((p) => String(p.presence.name || 'Someone').slice(0, 14))); room.onPeers(() => { if (!joined) names(); }); }
    return;
  }
  const poll = async () => { if (joined) return; try { const w = await WsNet.who(); transport = 'server'; crowd(w.names); setTimeout(poll, 3000); } catch { /* static hosting: solo */ } };
  poll();
}
async function start(resume) {
  if (busy) return; busy = true; sfx.unlock(); if (!TOUCH) lock();
  profile.name = $('name').value.trim() || ['Lucky', 'Ace', 'Chips', 'Moneybags', 'Snake Eyes', 'Big Slick'][Math.random() * 6 | 0]; store.set('me', profile);
  pendingSave = resume ? store.get('save', null) : null; $('play').disabled = true; $('resume').disabled = true; $('play').textContent = 'Finding your seat';
  try { wire(transport === 'room' ? new RoomNet(room) : transport === 'server' ? new WsNet() : new LocalNet()); await net.start(profile.name); } catch (e) { console.warn('playing solo:', e.message); wire(new LocalNet()); await net.start(); }
}
$('play').onclick = () => start(false); $('resume').onclick = () => start(true);

// the title shot is the front of the casino, minus the mine entrance that would stand in the way
world = new World(20261, { light: false });
for (let z = LOT.z1 + 1; z < 128; z++) for (let x = 62; x <= 98; x++) for (let y = G - 6; y < H; y++) world.b[idx(x, y, z)] = y > G ? 0 : y < G ? B.DIRT : x > 78 && x < 82 ? B.CARPET : x > 67 && x < 93 ? ((x + z) % 2 ? B.MARBLE : B.COBBLE) : B.GRASS;
world.light = new Uint8Array(W * D * H); world.lightAll(); terrain.setWorld(world); drawTitle();
requestAnimationFrame(frame); find();
// handles for the test harness and the curious
window.__dh = { pl, input, app, ui, openPanel, closePanel, get S() { return S; }, get sim() { return sim; }, get world() { return world; }, get net() { return net; }, get mode() { return mode; }, STATIONS, avatars, goons, label };
