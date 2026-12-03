// Sip — launch "floosh".
//
// A wall of water rushes across the screen (left → right, surging along the
// bottom first), the droplet mark turns white as the water swallows it, springs
// up with the wordmark, and then the water drains away to reveal the app that is
// already rendered underneath.
//
//   import { playSplash } from './splash.js';
//   await playSplash();               // ~2.4s, first launch
//   await playSplash({ short: true }); // ~1.3s, later launches
//
// Self-contained: injects its own <style>, owns a single fixed overlay, removes
// everything when it resolves. Tap/click anywhere to fast-forward to the drain.

const DROP_PATH =
  'M50 3 C50 3 46.5 15 36 30 C25.5 45 16 55.5 16 67 C16 85 31 97 50 97 ' +
  'C69 97 84 85 84 67 C84 55.5 74.5 45 64 30 C53.5 15 50 3 50 3 Z';

const TIMELINES = {
  full: {
    floodStart: 120, floodEnd: 1000,
    markStart: 660, wordStart: 780, tagStart: 940, rings: [680, 860],
    drainStart: 1700, end: 2400, safety: 4500,
  },
  short: {
    floodStart: 30, floodEnd: 560,
    markStart: 400, wordStart: null, tagStart: null, rings: [420, 560],
    drainStart: 820, end: 1300, safety: 3000,
  },
};

const LAUNCH_MARK_SIZE = 72; // matches the static launch screen (droplet centred)

const FONT_STACK =
  'ui-rounded, "SF Pro Rounded", "SipSplashRounded", "Nunito", system-ui, -apple-system, "Segoe UI", sans-serif';

const CSS = `
.sip-splash{position:fixed;inset:0;z-index:9999;overflow:hidden;touch-action:none;
  -webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;cursor:pointer;
  contain:strict;transition:opacity .4s ease}
.sip-splash canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.sip-splash__word,.sip-splash__tag{position:absolute;left:0;right:0;margin:0;text-align:center;
  font-family:${FONT_STACK};line-height:1;opacity:0;will-change:transform,opacity,filter;white-space:nowrap;
  pointer-events:none}
.sip-splash__word{color:#fff;font-weight:850;letter-spacing:-.025em;
  text-shadow:0 8px 28px rgba(0,22,80,.30),0 1px 0 rgba(255,255,255,.15)}
.sip-splash__tag{color:rgba(235,247,255,.82);font-weight:700;letter-spacing:.16em}
`;

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInCubic = (t) => t * t * t;
const smooth = (t) => t * t * (3 - 2 * t);

// Under-damped spring step response (0 → 1 with a little overshoot).
function spring(t, zeta = 0.52, freq = 2.3) {
  if (t <= 0) return 0;
  const w = TAU * freq;
  const wd = w * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + ((zeta * w) / wd) * Math.sin(wd * t));
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mq = (q) => !!(globalThis.matchMedia && globalThis.matchMedia(q).matches);

function prefersDark() {
  const theme = document.documentElement.dataset.theme;
  if (theme === 'dark') return true;
  if (theme === 'light') return false;
  return mq('(prefers-color-scheme: dark)');
}

export function playSplash({ short = false, reducedMotion = mq('(prefers-reduced-motion: reduce)') } = {}) {
  return new Promise((resolve) => {
    const env = { raf: 0, nodes: [], timers: [], font: null };
    let settled = false;
    const cleanup = () => {
      if (env.raf) cancelAnimationFrame(env.raf);
      env.timers.forEach(clearTimeout);
      for (const n of env.nodes) n.remove();
      if (env.font) {
        try { document.fonts.delete(env.font); } catch { /* ignore */ }
      }
    };
    const finish = () => {
      if (settled) return;
      settled = true;
      try { cleanup(); } catch { /* never leave the overlay stuck */ }
      resolve();
    };
    const T = short ? TIMELINES.short : TIMELINES.full;
    env.timers.push(setTimeout(finish, T.safety));
    try {
      if (!document.body) { finish(); return; }
      (reducedMotion ? runReduced : runFull)(env, finish, T);
    } catch (err) {
      console.warn('[splash]', err);
      finish();
    }
  });
}

// ---------------------------------------------------------------------------

function mountBase(env, bg) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  env.nodes.push(style);

  const root = document.createElement('div');
  root.className = 'sip-splash';
  root.setAttribute('aria-hidden', 'true');
  root.style.background = bg;
  const canvas = document.createElement('canvas');
  root.appendChild(canvas);
  document.body.appendChild(root);
  env.nodes.push(root);
  return { root, canvas };
}

function loadFont(env) {
  try {
    if (typeof FontFace !== 'function' || !document.fonts) return;
    const url = new URL('../fonts/nunito.woff2', import.meta.url).href;
    const ff = new FontFace('SipSplashRounded', `url(${url}) format("woff2")`, { weight: '200 1000', display: 'block' });
    document.fonts.add(ff);
    env.font = ff;
    ff.load().catch(() => {});
  } catch { /* fall back to system fonts */ }
}

function sizeCanvas(canvas, ctx, W, H) {
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(W * dpr));
  canvas.height = Math.max(1, Math.round(H * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Droplet mark --------------------------------------------------------------

const DROP = typeof Path2D === 'function' ? new Path2D(DROP_PATH) : null;

function makeMarkPaints(ctx) {
  const blue = ctx.createLinearGradient(0, 4, 0, 97);
  blue.addColorStop(0, '#62D6FF');
  blue.addColorStop(0.55, '#2E8BFF');
  blue.addColorStop(1, '#1E5BEF');
  const white = ctx.createLinearGradient(0, 4, 0, 97);
  white.addColorStop(0, '#FFFFFF');
  white.addColorStop(1, '#E6F6FF');
  const inner = ctx.createLinearGradient(0, 45, 0, 97);
  inner.addColorStop(0, '#A9E6FF');
  inner.addColorStop(1, '#5CC0FF');
  return { blue, white, inner };
}

// variant: 'blue' (launch screen) | 'white' (in the water)
function drawDroplet(ctx, paints, cx, cy, size, variant, alpha, fill, t, rot = 0) {
  if (!DROP || alpha <= 0.001 || size <= 0) return;
  const s = size / 100;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  if (rot) ctx.rotate(rot);
  ctx.scale(s, s);
  ctx.translate(-50, -50);

  if (variant === 'blue') {
    ctx.shadowColor = 'rgba(30,107,255,0.28)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 9;
    ctx.fillStyle = paints.blue;
    ctx.fill(DROP);
  } else {
    ctx.shadowColor = 'rgba(0,18,72,0.34)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = paints.white;
    ctx.fill(DROP);
    ctx.shadowColor = 'transparent';
    // the mark fills with a little water as it appears
    if (fill > 0.002) {
      const level = lerp(99, 58, fill);
      ctx.save();
      ctx.clip(DROP);
      ctx.beginPath();
      ctx.moveTo(0, 100);
      for (let x = 0; x <= 100; x += 5) {
        ctx.lineTo(x, level + Math.sin(x * 0.11 + t * 5.2) * 2.6 + Math.sin(x * 0.27 - t * 7.3) * 0.9);
      }
      ctx.lineTo(100, 100);
      ctx.closePath();
      ctx.fillStyle = paints.inner;
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  // glossy highlight
  ctx.fillStyle = variant === 'blue' ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.ellipse(34.5, 63, 6.2, 11.5, 0.32, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(37.5, 80, 2.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Reduced motion: logo on the launch background, then a 400ms crossfade.

function runReduced(env, finish) {
  const dark = prefersDark();
  const bg = dark ? '#050E1C' : '#F2F8FF';
  const { root, canvas } = mountBase(env, bg);
  loadFont(env);
  const ctx = canvas.getContext('2d');
  const W = root.clientWidth || innerWidth;
  const H = root.clientHeight || innerHeight;
  sizeCanvas(canvas, ctx, W, H);
  const paints = makeMarkPaints(ctx);
  drawDroplet(ctx, paints, W / 2, H / 2, LAUNCH_MARK_SIZE, 'blue', 1, 0, 0);
  env.timers.push(setTimeout(() => { root.style.opacity = '0'; }, 220));
  env.timers.push(setTimeout(finish, 640));
}

// ---------------------------------------------------------------------------
// Full / short floosh.

const LAYERS = [
  // foam lip — leads the wave
  { lag: 0.0, phase: [0.0, 1.7, 4.1], rough: 1.45 },
  // aqua
  { lag: 0.034, phase: [0.8, 3.4, 2.3], rough: 1.0 },
  // royal
  { lag: 0.082, phase: [2.2, 0.5, 5.2], rough: 0.85 },
  // deep body
  { lag: 0.165, phase: [3.6, 2.7, 0.9], rough: 0.7 },
];

function runFull(env, finish, T) {
  const dark = prefersDark();
  const bg = dark ? '#050E1C' : '#F2F8FF';
  const { root, canvas } = mountBase(env, bg);
  loadFont(env);

  // short launches are mark-only; the wordmark needs time to be read
  const word = document.createElement('div');
  word.className = 'sip-splash__word';
  word.textContent = 'Sip';
  if (T.wordStart != null) root.appendChild(word);
  let tag = null;
  if (T.tagStart != null) {
    tag = document.createElement('div');
    tag.className = 'sip-splash__tag';
    tag.textContent = 'hydration, with attitude';
    root.appendChild(tag);
  }

  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, G = null, paints = null;

  const rand = mulberry32(0x5195eed);
  const spray = [];
  const SPRAY_MAX = 150;

  function geometry() {
    const ref = Math.sqrt(W * H);
    const lean = clamp(0.55 * W, 120, 0.5 * H);
    const amp = 0.026 * ref;
    const g = {
      ref, lean, amp,
      lags: LAYERS.map((l) => l.lag * ref),
      k1: TAU / (0.62 * H), k2: TAU / (0.26 * H), k3: TAU / (0.095 * H),
      step: Math.max(8, Math.min(14, H / 70)),
    };
    g.S0 = -amp * 2.4;
    g.S1 = W + g.lags[3] + lean + amp * 2.6;

    // body gradient (deep water)
    const body = ctx.createLinearGradient(0, 0, W * 0.25, H);
    body.addColorStop(0, '#2A70FA');
    body.addColorStop(0.42, '#1A4FD2');
    body.addColorStop(1, '#0A2A6B');
    g.body = body;
    const foamGrad = ctx.createLinearGradient(0, 0, 0, H);
    foamGrad.addColorStop(0, dark ? 'rgba(214,242,255,0.92)' : 'rgba(170,228,255,0.95)');
    foamGrad.addColorStop(1, dark ? 'rgba(190,232,255,0.9)' : 'rgba(150,218,255,0.95)');
    g.foam = foamGrad;
    const aqua = ctx.createLinearGradient(0, 0, 0, H);
    aqua.addColorStop(0, '#5ED3FF');
    aqua.addColorStop(1, '#36B4FF');
    g.aqua = aqua;
    const royal = ctx.createLinearGradient(0, 0, 0, H);
    royal.addColorStop(0, '#3585FF');
    royal.addColorStop(1, '#1D62F0');
    g.royal = royal;
    // light from above
    const top = ctx.createLinearGradient(0, 0, 0, H * 0.42);
    top.addColorStop(0, 'rgba(140,220,255,0.30)');
    top.addColorStop(1, 'rgba(140,220,255,0)');
    g.topGlow = top;

    // ray sprite (soft vertical beam fading downward)
    const rs = document.createElement('canvas');
    rs.width = 64;
    rs.height = 256;
    const rc = rs.getContext('2d');
    const rg = rc.createLinearGradient(0, 0, 0, 256);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    rc.fillStyle = rg;
    rc.beginPath();
    rc.moveTo(22, 0);
    rc.lineTo(42, 0);
    rc.lineTo(64, 256);
    rc.lineTo(0, 256);
    rc.closePath();
    rc.fill();
    g.ray = rs;
    g.rays = [0.12, 0.34, 0.58, 0.8].map((fx, i) => ({
      x: fx * W, w: (0.1 + 0.07 * ((i * 7) % 3)) * Math.max(W, 260), a: 0.07 + 0.025 * (i % 2),
      ang: -0.22 + 0.11 * i, sway: 0.5 + 0.3 * i,
    }));

    // bubbles
    const n = Math.round(clamp((W * H) / 7000, 36, 90));
    const r2 = mulberry32(0xb0bb1e);
    g.bubbles = Array.from({ length: n }, () => {
      const small = r2() < 0.7;
      return {
        x: r2() * W, y: r2() * (H + 80), r: small ? 1.2 + r2() * 2.4 : 3.5 + r2() * 4.5,
        v: 70 + r2() * 190, wob: 2 + r2() * 7, f: 1.5 + r2() * 3, p: r2() * TAU,
      };
    });
    // droplets left on the glass during the drain
    const r3 = mulberry32(0xd40f);
    g.drops = Array.from({ length: Math.round(clamp(W / 16, 16, 48)) }, () => ({
      x: 10 + r3() * (W - 20), y: H * (0.04 + r3() * 0.9), r: 1.8 + Math.pow(r3(), 1.6) * 4.6,
      g: 120 + r3() * 700, born: -1,
    }));
    // foam fleck seeds
    g.flecks = Array.from({ length: 44 }, () => ({ u: r2(), d: r2(), r: 1.2 + r2() * 3.2, p: r2() * TAU }));

    // logo layout
    const hasTag = !!tag;
    const sizeF = clamp(Math.min(W, H) * 0.25, 86, 134);
    const wordPx = Math.round(sizeF * 0.64);
    const tagPx = Math.round(clamp(W * 0.034, 12.5, 16));
    const gap = sizeF * 0.2;
    const hasWord = T.wordStart != null;
    const groupH = sizeF + (hasWord ? gap + wordPx * 0.78 : 0) + (hasTag ? 14 + tagPx : 0);
    const topY = H / 2 - groupH / 2 - H * 0.02;
    g.sizeF = sizeF;
    g.markCY = topY + sizeF / 2;
    g.wordTop = topY + sizeF + gap - wordPx * 0.14;
    g.tagTop = topY + sizeF + gap + wordPx * 0.78 + 14 - tagPx * 0.12;
    word.style.fontSize = wordPx + 'px';
    word.style.top = g.wordTop + 'px';
    if (tag) {
      tag.style.fontSize = tagPx + 'px';
      tag.style.top = g.tagTop + 'px';
    }
    return g;
  }

  function ensureSize() {
    const w = root.clientWidth || innerWidth;
    const h = root.clientHeight || innerHeight;
    if (w === W && h === H && G) return;
    W = w;
    H = h;
    sizeCanvas(canvas, ctx, W, H);
    paints = makeMarkPaints(ctx);
    G = geometry();
  }

  // --- flood front ---------------------------------------------------------
  const floodDur = T.floodEnd - T.floodStart;
  const floodEase = (p) => {
    // a heartbeat of anticipation, then a heavy rush that settles
    const q = clamp(p);
    const a = 0.06;
    if (q < a) return 0.012 * smooth(q / a);
    const r = (q - a) / (1 - a);
    return 0.012 + 0.988 * (1 - Math.pow(1 - r, 2.1));
  };
  const frontS = (vt) => lerp(G.S0, G.S1, floodEase((vt - T.floodStart) / floodDur));

  function frontX(layer, y, S, t) {
    const L = LAYERS[layer];
    const yn = y / H;
    let x = S - G.lags[layer] - G.lean * Math.pow(clamp(1 - yn, 0, 1.2), 1.35);
    const a = G.amp * L.rough;
    x += a * Math.sin(y * G.k1 + t * 6.2 + L.phase[0]);
    x += a * 0.55 * Math.sin(y * G.k2 - t * 10.5 + L.phase[1]);
    x += a * 0.3 * Math.sin(y * G.k3 + t * 17.0 + L.phase[2]);
    return x;
  }

  function layerPath(layer, S, t) {
    const pad = 30;
    const step = G.step;
    const p = new Path2D();
    p.moveTo(-pad - G.ref, -pad);
    let px = frontX(layer, -pad, S, t), py = -pad;
    p.lineTo(px, py);
    for (let y = -pad + step; y <= H + pad + step; y += step) {
      const x = frontX(layer, y, S, t);
      p.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      px = x;
      py = y;
    }
    p.lineTo(px, py);
    p.lineTo(-pad - G.ref, H + pad);
    p.closePath();
    return p;
  }

  function edgePath(layer, S, t) {
    const pad = 30;
    const step = G.step;
    const p = new Path2D();
    let px = frontX(layer, -pad, S, t), py = -pad;
    p.moveTo(px, py);
    for (let y = -pad + step; y <= H + pad + step; y += step) {
      const x = frontX(layer, y, S, t);
      p.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      px = x;
      py = y;
    }
    return p;
  }

  // --- drain surface ---------------------------------------------------------
  const drainDur = T.end - T.drainStart;
  function drainState(vt) {
    const tau = Math.max(0, vt - T.drainStart) / 1000;
    const p = clamp((vt - T.drainStart) / drainDur);
    const A = 0.02 * G.ref;
    const slope0 = clamp((0.075 * G.ref) / W, 0.04, 0.16);
    const slope = slope0 * Math.exp(-2.4 * tau) * Math.cos(TAU * 1.45 * tau + 0.5);
    const endY = H + A * 2.2 + Math.abs(slope0) * W * 0.25 + 24;
    const level = lerp(-A * 3 - slope0 * W * 0.5, endY, 0.16 * p + 0.84 * Math.pow(p, 2.15));
    return { tau, p, A, slope, level };
  }
  function surfaceY(x, d, t) {
    return (
      d.level +
      d.slope * (x - W / 2) +
      d.A * Math.sin(x * (TAU / (0.95 * W + 120)) + t * 6.5) +
      d.A * 0.5 * Math.sin(x * (TAU / (0.36 * W + 50)) - t * 9.5 + 1.3) +
      d.A * 0.22 * Math.sin(x * (TAU / 70) + t * 14)
    );
  }
  function drainPaths(d, t) {
    const pad = 20;
    const step = Math.max(8, W / 60);
    const water = new Path2D();
    const edge = new Path2D();
    let px = -pad, py = surfaceY(-pad, d, t);
    water.moveTo(px, py);
    edge.moveTo(px, py);
    for (let x = -pad + step; x <= W + pad + step; x += step) {
      const y = surfaceY(x, d, t);
      const mx = (px + x) / 2, my = (py + y) / 2;
      water.quadraticCurveTo(px, py, mx, my);
      edge.quadraticCurveTo(px, py, mx, my);
      px = x;
      py = y;
    }
    water.lineTo(px, py);
    edge.lineTo(px, py);
    water.lineTo(W + pad, H + pad + 400);
    water.lineTo(-pad, H + pad + 400);
    water.closePath();
    return { water, edge };
  }

  // --- interior (rays, glow, bubbles) -------------------------------------
  function drawInterior(t, top = 0) {
    ctx.save();
    ctx.translate(0, top);
    ctx.fillStyle = G.topGlow;
    ctx.fillRect(0, -H * 0.3, W, H * 0.72);
    ctx.restore();
    // light rays
    for (const r of G.rays) {
      const ang = r.ang + Math.sin(t * r.sway + r.x) * 0.05;
      ctx.save();
      ctx.globalAlpha = r.a;
      ctx.translate(r.x + Math.sin(t * 0.9 + r.sway) * 10, top - 80);
      ctx.rotate(ang);
      ctx.drawImage(G.ray, -r.w / 2, 0, r.w, H * 0.95);
      ctx.restore();
    }
    // bubbles
    ctx.lineWidth = 1.1;
    for (const b of G.bubbles) {
      const span = H + 80;
      let y = (b.y - b.v * t) % span;
      if (y < 0) y += span;
      y -= 40;
      const x = b.x + Math.sin(t * b.f + b.p) * b.wob;
      const a = 0.22 + 0.25 * (b.r / 8);
      ctx.strokeStyle = `rgba(220,244,255,${a})`;
      ctx.fillStyle = `rgba(200,236,255,${a * 0.35})`;
      ctx.beginPath();
      ctx.arc(x, y, b.r, 0, TAU);
      ctx.fill();
      ctx.stroke();
      if (b.r > 3) {
        ctx.fillStyle = `rgba(255,255,255,${a + 0.2})`;
        ctx.beginPath();
        ctx.arc(x - b.r * 0.35, y - b.r * 0.35, b.r * 0.22, 0, TAU);
        ctx.fill();
      }
    }
  }

  // --- spray -------------------------------------------------------------
  function emitSpray(S, vel, dts, t) {
    if (dts <= 0 || vel <= 40) return;
    const rate = 420 * clamp(vel / 1100, 0.25, 1.4) * clamp(H / 800, 0.7, 1.3);
    let n = rate * dts + rand();
    while (n-- >= 1 && spray.length < SPRAY_MAX) {
      const y = rand() * H;
      const x = frontX(0, y, S, t);
      if (x < -8 || x > W + 8) continue;
      const life = 0.3 + rand() * 0.5;
      const big = rand() < 0.14;
      spray.push({
        x: x - 2, y,
        vx: Math.min(vel, 1500) * (1.0 + rand() * 0.35) + rand() * 50,
        vy: -(140 + rand() * 520) * (0.6 + 0.6 * (1 - y / H)),
        r: big ? 2.4 + rand() * 2.4 : 0.7 + Math.pow(rand(), 1.5) * 1.8,
        life, age: 0,
      });
    }
  }
  function stepSpray(dts) {
    for (let i = spray.length - 1; i >= 0; i--) {
      const s = spray[i];
      s.age += dts;
      if (s.age >= s.life) { spray.splice(i, 1); continue; }
      s.vy += 1700 * dts;
      s.vx *= 1 - 0.9 * dts;
      s.x += s.vx * dts;
      s.y += s.vy * dts;
    }
  }
  function drawSpray() {
    ctx.lineCap = 'round';
    for (const s of spray) {
      const k = 1 - s.age / s.life;
      const a = Math.min(1, k * 1.8);
      const r = s.r * (0.55 + 0.45 * k);
      // motion-stretched: a short streak trailing along the velocity
      const sp = Math.hypot(s.vx, s.vy) || 1;
      const len = Math.min(r * 1.15, sp * 0.0035);
      const sx = (s.vx / sp) * len, sy = (s.vy / sp) * len;
      const col = dark ? `rgba(170,228,255,${0.85 * a})` : `rgba(52,168,255,${0.82 * a})`;
      ctx.strokeStyle = col;
      ctx.lineWidth = r * 2;
      ctx.beginPath();
      ctx.moveTo(s.x - sx, s.y - sy);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
      if (s.r > 1.8) {
        ctx.fillStyle = `rgba(255,255,255,${0.9 * a})`;
        ctx.beginPath();
        ctx.arc(s.x - r * 0.25, s.y - r * 0.3, r * 0.34, 0, TAU);
        ctx.fill();
      }
    }
  }

  // --- logo ----------------------------------------------------------------
  let hitAt = -1; // when the wave reached the mark
  function markState(vt) {
    const ts = (vt - T.markStart) / 1000;
    const k = spring(ts, 0.5, 2.1);
    const size = lerp(LAUNCH_MARK_SIZE, G.sizeF, k);
    let cy = lerp(H / 2, G.markCY, spring(ts, 0.62, 1.9));
    let alpha = 1;
    let scale = 1;
    const out = clamp((vt - (T.drainStart - 90)) / 300);
    if (out > 0) {
      const e = easeInCubic(out);
      alpha = 1 - smooth(out);
      cy -= 26 * e + 8 * out;
      scale = 1 + 0.06 * out;
    }
    const fill = clamp(spring((vt - T.markStart - 90) / 1000, 0.45, 1.6), 0, 1.15);
    // knocked by the wave, then bobs back into place
    let cx = W / 2, rot = 0;
    if (hitAt >= 0) {
      const h = (vt - hitAt) / 1000;
      const env = Math.exp(-4.2 * h);
      cx += 18 * env * Math.sin(TAU * 1.9 * h);
      cy -= 9 * env * Math.sin(TAU * 1.5 * h + 0.4);
      rot = 0.2 * env * Math.sin(TAU * 1.9 * h + 0.9);
    }
    return { cx, cy, size: size * scale, alpha, fill, out, rot };
  }

  function drawRings(vt, ms) {
    for (const r0 of T.rings) {
      const tau = (vt - r0) / 820;
      if (tau <= 0 || tau >= 1) continue;
      const e = easeOutCubic(tau);
      const radius = ms.size * 0.5 + ms.size * 1.9 * e;
      ctx.strokeStyle = `rgba(210,240,255,${0.5 * Math.pow(1 - tau, 1.6) * ms.alpha})`;
      ctx.lineWidth = 0.8 + 2.2 * (1 - tau);
      ctx.beginPath();
      ctx.ellipse(ms.cx, ms.cy + ms.size * 0.12, radius, radius * 0.96, 0, 0, TAU);
      ctx.stroke();
    }
  }

  function updateText(vt, ms) {
    const fadeOut = ms.out;
    const wt = T.wordStart == null ? -1 : (vt - T.wordStart) / 1000;
    if (wt <= 0) {
      word.style.opacity = '0';
    } else {
      const k = spring(wt, 0.58, 2.2);
      const o = clamp(wt / 0.22) * (1 - smooth(fadeOut));
      const blur = 14 * (1 - clamp(wt / 0.32)) + 5 * fadeOut;
      const ty = 16 * (1 - k) - 30 * easeInCubic(fadeOut);
      const sc = 0.82 + 0.18 * k;
      const track = lerp(0.14, -0.025, clamp(k));
      word.style.opacity = o.toFixed(3);
      word.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none';
      word.style.transform = `translate3d(0,${ty.toFixed(2)}px,0) scale(${sc.toFixed(4)})`;
      word.style.letterSpacing = track.toFixed(3) + 'em';
    }
    if (tag) {
      const tt = (vt - T.tagStart) / 1000;
      if (tt <= 0) {
        tag.style.opacity = '0';
      } else {
        const e = easeOutCubic(clamp(tt / 0.45));
        tag.style.opacity = (e * (1 - smooth(clamp(fadeOut * 1.3)))).toFixed(3);
        tag.style.transform = `translate3d(0,${(10 * (1 - e) - 24 * easeInCubic(fadeOut)).toFixed(2)}px,0)`;
        tag.style.letterSpacing = lerp(0.3, 0.16, e).toFixed(3) + 'em';
      }
    }
  }

  // --- frame ---------------------------------------------------------------
  let bgCleared = false;

  function draw(vt, dts) {
    ensureSize();
    const t = vt / 1000;
    ctx.clearRect(0, 0, W, H);
    const ms = markState(vt);

    if (vt < T.drainStart) {
      const covered = vt >= T.floodEnd;
      if (!covered) {
        const S = frontS(vt);
        const S2 = frontS(vt + 8);
        const vel = (S2 - S) / 0.008;

        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        if (hitAt < 0 && frontX(0, ms.cy, S, t) > ms.cx - ms.size * 0.45) hitAt = vt;
        if (vt <= T.floodStart) drawDroplet(ctx, paints, ms.cx, ms.cy, ms.size, 'blue', 1, 0, t, ms.rot);

        if (vt > T.floodStart) {
          const p0 = layerPath(0, S, t);
          const p1 = layerPath(1, S, t);
          const p2 = layerPath(2, S, t);
          const p3 = layerPath(3, S, t);
          const e1 = edgePath(1, S, t);
          const e2 = edgePath(2, S, t);
          const e3 = edgePath(3, S, t);
          // each layer casts a soft shadow onto the one ahead of it
          const shade = (edge, a) => {
            ctx.strokeStyle = `rgba(0,84,210,${a * 0.5})`;
            ctx.lineWidth = 30;
            ctx.stroke(edge);
            ctx.strokeStyle = `rgba(0,84,210,${a})`;
            ctx.lineWidth = 14;
            ctx.stroke(edge);
          };
          ctx.fillStyle = G.foam;
          ctx.fill(p0);
          shade(e1, 0.07);
          ctx.fillStyle = G.aqua;
          ctx.fill(p1);
          drawDroplet(ctx, paints, ms.cx, ms.cy, ms.size, 'blue', 1, 0, t, ms.rot);
          shade(e2, 0.1);
          ctx.fillStyle = G.royal;
          ctx.fill(p2);
          shade(e3, 0.12);
          ctx.fillStyle = G.body;
          ctx.fill(p3);

          // interior light + bubbles only inside the deep body
          ctx.save();
          ctx.clip(p3);
          drawInterior(t);
          ctx.restore();

          // lips of each layer
          ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(160,220,255,0.22)';
          ctx.lineWidth = 6;
          ctx.stroke(e3);
          ctx.strokeStyle = 'rgba(255,255,255,0.20)';
          ctx.lineWidth = 6;
          ctx.stroke(e2);
          ctx.strokeStyle = 'rgba(255,255,255,0.34)';
          ctx.lineWidth = 1.6;
          ctx.stroke(e2);
          ctx.strokeStyle = 'rgba(255,255,255,0.42)';
          ctx.lineWidth = 1.4;
          ctx.stroke(e1);
          const e0 = edgePath(0, S, t);
          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 9;
          ctx.stroke(e0);
          ctx.strokeStyle = 'rgba(255,255,255,0.95)';
          ctx.lineWidth = 2.4;
          ctx.stroke(e0);

          // foam flecks riding the crest
          for (const f of G.flecks) {
            const y = (f.u + Math.sin(t * 2 + f.p) * 0.01) * H;
            const x = frontX(0, y, S, t) - (G.lags[1] + 4) * f.d - 2;
            ctx.fillStyle = `rgba(255,255,255,${0.55 + 0.4 * (1 - f.d)})`;
            ctx.beginPath();
            ctx.arc(x, y, f.r, 0, TAU);
            ctx.fill();
          }

          // the mark turns white where the water has swallowed it
          ctx.save();
          ctx.clip(p2);
          drawDroplet(ctx, paints, ms.cx, ms.cy, ms.size, 'white', 1, 0, t, ms.rot);
          ctx.restore();

          emitSpray(S, vel, dts, t);
          // spray the wave has caught up with is swallowed
          for (let i = spray.length - 1; i >= 0; i--) {
            const sp = spray[i];
            if (sp.x < frontX(0, sp.y, S, t) - 3) spray.splice(i, 1);
          }
        }
      } else {
        if (!bgCleared) {
          root.style.background = 'transparent';
          bgCleared = true;
        }
        spray.length = 0;
        ctx.fillStyle = G.body;
        ctx.fillRect(0, 0, W, H);
        drawInterior(t);
        drawRings(vt, ms);
        drawDroplet(ctx, paints, ms.cx, ms.cy, ms.size, 'white', ms.alpha, ms.fill, t, ms.rot);
      }
      stepSpray(dts);
      drawSpray();
    } else {
      // drain: water level falls with a sloshing, foamy surface
      if (!bgCleared) {
        root.style.background = 'transparent';
        bgCleared = true;
      }
      const d = drainState(vt);
      const { water, edge } = drainPaths(d, t);
      // the glass stays wet for a moment above the falling surface (water covers the rest)
      const sheenH = Math.min(140, H * 0.18);
      const sheenTop = d.level - sheenH - d.A * 2 - Math.abs(d.slope) * W * 0.5;
      if (sheenTop < H) {
        const sheen = ctx.createLinearGradient(0, sheenTop, 0, sheenTop + sheenH + d.A * 2);
        const sa = 0.16 * (1 - d.p * 0.6);
        sheen.addColorStop(0, 'rgba(63,170,255,0)');
        sheen.addColorStop(1, `rgba(63,170,255,${sa})`);
        ctx.fillStyle = sheen;
        ctx.fillRect(0, sheenTop, W, sheenH + d.A * 6 + Math.abs(d.slope) * W);
      }
      ctx.fillStyle = G.body;
      ctx.fill(water);
      ctx.save();
      ctx.clip(water);
      drawInterior(t, Math.max(0, d.level));
      // bright band just under the surface
      const bandTop = d.level - d.A * 2 - Math.abs(d.slope) * W * 0.5;
      const band = ctx.createLinearGradient(0, bandTop, 0, bandTop + Math.max(70, H * 0.16));
      band.addColorStop(0, 'rgba(110,212,255,0.75)');
      band.addColorStop(0.35, 'rgba(80,180,255,0.28)');
      band.addColorStop(1, 'rgba(80,180,255,0)');
      ctx.fillStyle = band;
      ctx.fillRect(0, bandTop, W, Math.max(70, H * 0.16) + 4);
      drawRings(vt, ms);
      drawDroplet(ctx, paints, ms.cx, ms.cy, ms.size, 'white', ms.alpha, ms.fill, t, ms.rot);
      ctx.restore();

      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,255,255,0.30)';
      ctx.lineWidth = 9;
      ctx.stroke(edge);
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 2.4;
      ctx.stroke(edge);

      // droplets left clinging to the glass, sliding down and fading out
      const endFade = clamp((T.end - vt) / 260);
      for (const dr of G.drops) {
        if (dr.born < 0) {
          if (surfaceY(dr.x, d, t) > dr.y + 10) dr.born = vt;
          else continue;
        }
        const age = (vt - dr.born) / 1000;
        const y = dr.y + 0.5 * dr.g * age * age;
        if (y > surfaceY(dr.x, d, t) - dr.r) continue;
        const a = clamp(age / 0.08) * endFade;
        if (a <= 0.01) continue;
        const tail = Math.min(26, 0.5 * dr.g * age * age);
        if (tail > 1) {
          ctx.strokeStyle = dark ? `rgba(150,215,255,${0.22 * a})` : `rgba(60,160,255,${0.18 * a})`;
          ctx.lineWidth = dr.r * 0.9;
          ctx.beginPath();
          ctx.moveTo(dr.x, y - tail);
          ctx.lineTo(dr.x, y);
          ctx.stroke();
        }
        ctx.fillStyle = dark ? `rgba(150,215,255,${0.6 * a})` : `rgba(40,150,255,${0.55 * a})`;
        ctx.beginPath();
        ctx.arc(dr.x, y, dr.r, 0, TAU);
        ctx.fill();
        ctx.fillStyle = `rgba(255,255,255,${0.9 * a})`;
        ctx.beginPath();
        ctx.arc(dr.x - dr.r * 0.32, y - dr.r * 0.34, dr.r * 0.32, 0, TAU);
        ctx.fill();
      }
      stepSpray(dts);
      drawSpray();
    }
    updateText(vt, ms);
  }

  // --- loop + skip -----------------------------------------------------------
  let vt = 0;
  let last = -1;
  let skipping = false;
  const onDown = () => { skipping = true; };
  root.addEventListener('pointerdown', onDown, { passive: true });

  const frame = (ts) => {
    env.raf = 0;
    try {
      const now = Number.isFinite(ts) ? ts : performance.now();
      const dt = last < 0 ? 0 : clamp(now - last, 0, 64);
      last = now;
      const speed = skipping ? (vt < T.drainStart - 60 ? 4.5 : 1.35) : 1;
      const step = dt * speed;
      vt += step;
      if (vt >= T.end) { finish(); return; }
      draw(vt, step / 1000);
      env.raf = requestAnimationFrame(frame);
    } catch (err) {
      console.warn('[splash]', err);
      finish();
    }
  };

  draw(0, 0); // paint synchronously: no blank first frame
  env.raf = requestAnimationFrame(frame);
}
