// Every sound is synthesized with WebAudio — no files.
let ctx = null;
let master = null;
let noiseBuf = null;
let ambNodes = null;
let muted = false;
try { muted = localStorage.getItem('going-once-muted') === '1'; } catch { /* storage blocked */ }

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  master.connect(comp).connect(ctx.destination);
  const len = ctx.sampleRate * 2;
  noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function isMuted() { return muted; }
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('going-once-muted', m ? '1' : '0'); } catch { /* ignore */ }
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.05);
}

const now = () => ctx.currentTime;

function env(g, t, a, peak, d, sustain = 0) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(sustain, 0.0001), t + a + d);
}

function noise({ t = now(), dur = 0.3, type = 'bandpass', freq = 1000, q = 1, gain = 0.4, attack = 0.005, out = master, freqEnd = null }) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  src.loopStart = Math.random();
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  env(g, t, attack, gain, dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random());
  src.stop(t + attack + dur + 0.05);
  return { src, f, g };
}

function tone({ t = now(), freq = 440, type = 'sine', dur = 0.3, gain = 0.3, attack = 0.005, out = master, freqEnd = null, detune = 0 }) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  o.detune.value = detune;
  const g = ctx.createGain();
  env(g, t, attack, gain, dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + attack + dur + 0.05);
  return o;
}

const S = {
  // corrugated door rolling up: rattly band noise with fast AM
  door(dur = 1.4) {
    const t = now();
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(master);
    const steps = Math.floor(dur * 26);
    for (let i = 0; i < steps; i++) {
      const tt = t + i / 26 + Math.random() * 0.01;
      const k = 1 - i / steps;
      noise({ t: tt, dur: 0.035, freq: 900 + Math.random() * 1600, q: 3, gain: 0.12 * (0.4 + k), out: master });
    }
    noise({ t, dur, freq: 320, q: 0.8, gain: 0.1, attack: 0.08, type: 'lowpass' });
    noise({ t: t + dur, dur: 0.25, freq: 180, q: 1, gain: 0.35, type: 'lowpass' });
    tone({ t: t + dur, freq: 90, dur: 0.2, gain: 0.25, freqEnd: 50 });
  },
  hinge() {
    const t = now();
    tone({ t, freq: 380, type: 'sawtooth', dur: 0.5, gain: 0.03, freqEnd: 520 });
    noise({ t: t + 0.45, dur: 0.2, freq: 200, type: 'lowpass', gain: 0.3 });
  },
  snap() {
    const t = now();
    noise({ t, dur: 0.05, freq: 3500, q: 0.7, gain: 0.7, type: 'highpass' });
    [2310, 3720, 5130].forEach((f, i) => tone({ t, freq: f, dur: 0.5 - i * 0.1, gain: 0.05, type: 'sine' }));
    tone({ t: t + 0.2, freq: 1800, dur: 0.08, gain: 0.05 });
    noise({ t: t + 0.32, dur: 0.12, freq: 600, gain: 0.25, type: 'lowpass' });
  },
  gavel() {
    const t = now();
    for (const dt of [0, 0.16]) {
      noise({ t: t + dt, dur: 0.07, freq: 900, q: 2, gain: 0.6 });
      tone({ t: t + dt, freq: 190, dur: 0.12, gain: 0.5, freqEnd: 120 });
    }
  },
  knock() {
    const t = now();
    noise({ t, dur: 0.05, freq: 700, q: 2, gain: 0.4 });
    tone({ t, freq: 160, dur: 0.08, gain: 0.35, freqEnd: 110 });
  },
  bid(pitch = 1) {
    const t = now();
    tone({ t, freq: 520 * pitch, dur: 0.09, gain: 0.18, type: 'triangle' });
    tone({ t: t + 0.06, freq: 780 * pitch, dur: 0.14, gain: 0.14, type: 'triangle' });
  },
  npcBid() {
    const t = now();
    tone({ t, freq: 330, dur: 0.1, gain: 0.12, type: 'triangle' });
    noise({ t, dur: 0.05, freq: 2500, q: 1, gain: 0.05 });
  },
  tick(hi = false) {
    const t = now();
    tone({ t, freq: hi ? 1400 : 1000, dur: 0.04, gain: 0.08, type: 'square' });
  },
  cash() {
    const t = now();
    noise({ t, dur: 0.12, freq: 2200, q: 0.6, gain: 0.25 });
    [1318, 1976, 2637].forEach((f) => tone({ t: t + 0.09, freq: f, dur: 0.7, gain: 0.08 }));
    noise({ t: t + 0.2, dur: 0.25, freq: 400, type: 'lowpass', gain: 0.25 });
  },
  coin() {
    const t = now();
    tone({ t, freq: 1975, dur: 0.08, gain: 0.1, type: 'square' });
    tone({ t: t + 0.07, freq: 2637, dur: 0.3, gain: 0.08, type: 'square' });
  },
  rustle() {
    const t = now();
    for (let i = 0; i < 5; i++) noise({ t: t + i * 0.06 + Math.random() * 0.04, dur: 0.12, freq: 1200 + Math.random() * 2000, q: 0.6, gain: 0.12 });
  },
  tape() {
    const t = now();
    noise({ t, dur: 0.35, freq: 2500, q: 0.4, gain: 0.25, freqEnd: 4000, attack: 0.02 });
  },
  plastic() {
    const t = now();
    noise({ t, dur: 0.06, freq: 2000, q: 3, gain: 0.3 });
    tone({ t, freq: 700, dur: 0.06, gain: 0.08, type: 'triangle' });
  },
  drawer() {
    const t = now();
    noise({ t, dur: 0.3, freq: 500, q: 1.5, gain: 0.2, attack: 0.04 });
    noise({ t: t + 0.3, dur: 0.08, freq: 300, type: 'lowpass', gain: 0.25 });
  },
  thud() {
    const t = now();
    tone({ t, freq: 110, dur: 0.18, gain: 0.4, freqEnd: 50 });
    noise({ t, dur: 0.1, freq: 300, type: 'lowpass', gain: 0.3 });
  },
  whoosh() {
    const t = now();
    noise({ t, dur: 0.3, freq: 400, q: 0.8, gain: 0.15, attack: 0.1, freqEnd: 2400 });
  },
  card() {
    const t = now();
    noise({ t, dur: 0.07, freq: 3000, q: 0.8, gain: 0.25, freqEnd: 1200 });
  },
  drill(dur = 0.2) {
    const t = now();
    tone({ t, freq: 140, type: 'sawtooth', dur, gain: 0.05, freqEnd: 160 });
    noise({ t, dur, freq: 3000, q: 4, gain: 0.08 });
  },
  stamp() {
    const t = now();
    tone({ t, freq: 90, dur: 0.16, gain: 0.6, freqEnd: 45 });
    noise({ t, dur: 0.06, freq: 1200, q: 0.5, gain: 0.4 });
  },
  reveal(tier = 0) {
    const t = now();
    if (tier <= 0) {
      tone({ t, freq: 220, dur: 0.15, gain: 0.12, type: 'triangle', freqEnd: 180 });
      return;
    }
    const scales = [
      [523, 659],
      [523, 659, 784],
      [523, 659, 784, 1046],
      [523, 659, 784, 1046, 1318, 1568],
    ];
    const notes = scales[Math.min(tier - 1, 3)];
    notes.forEach((f, i) => {
      tone({ t: t + i * 0.075, freq: f, dur: 0.6 + tier * 0.15, gain: 0.09, type: 'triangle' });
      tone({ t: t + i * 0.075, freq: f * 2, dur: 0.3, gain: 0.025, type: 'sine' });
    });
    if (tier >= 3) {
      noise({ t: t + 0.2, dur: 1.4, freq: 7000, q: 0.5, gain: 0.05, attack: 0.3, type: 'highpass' });
    }
    if (tier >= 4) {
      [1046, 1318, 1568, 2093].forEach((f, i) => tone({ t: t + 0.55 + i * 0.09, freq: f, dur: 1.2, gain: 0.06, type: 'sine' }));
    }
  },
  fail() {
    const t = now();
    tone({ t, freq: 300, dur: 0.18, gain: 0.12, type: 'triangle', freqEnd: 200 });
    tone({ t: t + 0.15, freq: 220, dur: 0.3, gain: 0.12, type: 'triangle', freqEnd: 140 });
  },
  ui() {
    const t = now();
    tone({ t, freq: 880, dur: 0.04, gain: 0.05, type: 'triangle' });
  },
  crowd() {
    const t = now();
    noise({ t, dur: 1.2, freq: 600, q: 0.4, gain: 0.08, attack: 0.15 });
  },
  rip() {
    const t = now();
    for (let i = 0; i < 9; i++) noise({ t: t + i * 0.025, dur: 0.03, freq: 2500 + Math.random() * 2500, q: 1.5, gain: 0.18 });
  },
  glint() {
    const t = now();
    [2637, 3136, 3951].forEach((f, i) => tone({ t: t + i * 0.06, freq: f, dur: 0.5, gain: 0.035, type: 'sine' }));
  },
  heart() {
    const t = now();
    tone({ t, freq: 62, dur: 0.14, gain: 0.5, freqEnd: 40 });
    tone({ t: t + 0.2, freq: 58, dur: 0.18, gain: 0.38, freqEnd: 38 });
  },
  scrape() {
    const t = now();
    noise({ t, dur: 0.09 + Math.random() * 0.05, freq: 1800 + Math.random() * 1400, q: 3, gain: 0.16, attack: 0.01 });
  },
  // turn the key: the starter whirrs, it catches, one blip of the throttle
  rev(k = 1) {
    const t = now();
    for (let i = 0; i < 6; i++) tone({ t: t + i * 0.085, freq: 64 + i * 3, type: 'square', dur: 0.05, gain: 0.045 });
    const t0 = t + 0.55;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 700 + 500 * k;
    f.Q.value = 3;
    const g = ctx.createGain();
    o.frequency.setValueAtTime(36, t0);
    o.frequency.exponentialRampToValueAtTime(48, t0 + 0.25);
    o.frequency.exponentialRampToValueAtTime(130 + 60 * k, t0 + 0.6);
    o.frequency.exponentialRampToValueAtTime(44, t0 + 1.4);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.14, t0 + 0.05);
    g.gain.setValueAtTime(0.14, t0 + 0.9);
    g.gain.exponentialRampToValueAtTime(0.04, t0 + 1.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.8);
    o.connect(f).connect(g).connect(master);
    o.start(t0);
    o.stop(t0 + 2.9);
    noise({ t: t0, dur: 0.4, freq: 260, type: 'lowpass', gain: 0.14 });
    noise({ t: t0 + 0.3, dur: 0.6, freq: 900, q: 2, gain: 0.04, attack: 0.1 });
  },
  // a hood or a door on its catch
  clunk() {
    const t = now();
    tone({ t, freq: 190, dur: 0.12, gain: 0.25, freqEnd: 80, type: 'triangle' });
    noise({ t, dur: 0.07, freq: 1400, q: 1.2, gain: 0.18 });
  },
  // a TV finding its channel
  static(dur = 0.45) {
    const t = now();
    noise({ t, dur, freq: 3800, type: 'highpass', gain: 0.07, attack: 0.01 });
    tone({ t, freq: 15700, dur: dur * 0.8, gain: 0.006 });
  },
  bulb() {
    const t = now();
    for (let i = 0; i < 4; i++) tone({ t: t + i * 0.07 + Math.random() * 0.03, freq: 120, type: 'square', dur: 0.03, gain: 0.03 });
    tone({ t: t + 0.3, freq: 120, type: 'sawtooth', dur: 0.4, gain: 0.012 });
  },
};

export function sfx(name, ...args) {
  if (!ensure() || muted) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  try { S[name]?.(...args); } catch { /* never let audio break the game */ }
}

// quiet room tone under everything: wind outside, buzz indoors
export function ambience(kind) {
  if (!ensure()) return;
  if (ambNodes) {
    const old = ambNodes;
    old.g.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
    setTimeout(() => { try { old.nodes.forEach((n) => n.stop()); } catch { /* ignore */ } }, 2000);
    ambNodes = null;
  }
  if (!kind) return;
  const g = ctx.createGain();
  g.gain.value = 0;
  g.connect(master);
  const nodes = [];
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = kind === 'outdoor' ? 420 : 220;
  src.connect(f).connect(g);
  src.start();
  nodes.push(src);
  if (kind === 'outdoor') {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lg = ctx.createGain();
    lg.gain.value = 160;
    lfo.connect(lg).connect(f.frequency);
    lfo.start();
    nodes.push(lfo);
  } else {
    const hum = ctx.createOscillator();
    hum.type = 'sawtooth';
    hum.frequency.value = 60;
    const hf = ctx.createBiquadFilter();
    hf.type = 'lowpass';
    hf.frequency.value = 300;
    const hg = ctx.createGain();
    hg.gain.value = 0.05;
    hum.connect(hf).connect(hg).connect(g);
    hum.start();
    nodes.push(hum);
  }
  g.gain.setTargetAtTime(kind === 'outdoor' ? 0.12 : 0.1, ctx.currentTime, 1.2);
  ambNodes = { g, nodes };
}

export function vibrate(ms) {
  try { navigator.vibrate?.(ms); } catch { /* ignore */ }
}
