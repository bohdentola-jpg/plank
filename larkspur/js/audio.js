// Synthesised sound: a quiet generative score, the sea, rain, footsteps and voices.
let ctx = null, master, musicBus, sfxBus, voiceBus, ambBus, noiseBuf;
const S = { music: 0.55, sfx: 0.8, voices: true, on: true };
let nextBeat = 0, beat = 0, chordIdx = 0, melodyNote = 4, lastMelodyAt = 0;
let mood = { hour: 12, indoors: false, weather: 'clear', season: 'summer', seaNear: 0.5 };
const seaNodes = {}, rainNodes = {};

export function settings() { return S; }
export function setSetting(k, v) {
  S[k] = v;
  if (!ctx) return;
  musicBus.gain.setTargetAtTime(S.on ? S.music * 0.5 : 0, ctx.currentTime, 0.2);
  sfxBus.gain.setTargetAtTime(S.on ? S.sfx : 0, ctx.currentTime, 0.1);
  voiceBus.gain.setTargetAtTime(S.on && S.voices ? 0.5 : 0, ctx.currentTime, 0.1);
  ambBus.gain.setTargetAtTime(S.on ? 0.9 : 0, ctx.currentTime, 0.2);
}

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { ctx = new AC(); } catch { ctx = null; return; }
  master = ctx.createGain();
  master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 3;
  master.connect(comp).connect(ctx.destination);
  const mk = () => { const g = ctx.createGain(); g.connect(master); return g; };
  musicBus = mk(); sfxBus = mk(); voiceBus = mk(); ambBus = mk();
  // soft room reverb for the music
  const conv = ctx.createConvolver();
  const len = ctx.sampleRate * 2.2;
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  conv.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.35;
  musicBus._rev = ctx.createGain();
  musicBus._rev.connect(conv).connect(wet).connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < nd.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; nd[i] = w * 0.5 + last * 3; }
  setSetting('on', S.on);
  startAmbience();
  nextBeat = ctx.currentTime + 0.3;
  // keep it alive on iOS when the page comes back
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx.state !== 'running') ctx.resume(); });
}

function noiseSrc() {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  s.loopStart = Math.random();
  return s;
}

function startAmbience() {
  // sea: lowpassed noise, slow swell
  const sea = noiseSrc();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 600;
  const g = ctx.createGain();
  g.gain.value = 0;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoG = ctx.createGain();
  lfoG.gain.value = 300;
  lfo.connect(lfoG).connect(lp.frequency);
  sea.connect(lp).connect(g).connect(ambBus);
  sea.start();
  lfo.start();
  seaNodes.g = g;
  // rain: bandpassed noise
  const rain = noiseSrc();
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 1200;
  const rg = ctx.createGain();
  rg.gain.value = 0;
  rain.connect(hp).connect(rg).connect(ambBus);
  rain.start();
  rainNodes.g = rg;
}

export function setMood(m) {
  Object.assign(mood, m);
  if (!ctx) return;
  const t = ctx.currentTime;
  const seaLevel = mood.indoors ? 0.02 : 0.05 + 0.22 * mood.seaNear;
  seaNodes.g.gain.setTargetAtTime(seaLevel, t, 0.8);
  rainNodes.g.gain.setTargetAtTime(mood.weather === 'rain' ? (mood.indoors ? 0.05 : 0.16) : 0, t, 1.2);
}

// ------------------------------------------------------------------ music
const SCALES = {
  day: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21],
  night: [0, 3, 5, 7, 10, 12, 15, 17, 19, 22],
};
const PROG_DAY = [[0, 4, 7, 11], [5, 9, 12, 16], [9, 12, 16, 19], [7, 11, 14, 17]];
const PROG_EVE = [[2, 5, 9, 12], [7, 11, 14, 17], [0, 4, 7, 11], [9, 12, 16, 19]];
const PROG_NIGHT = [[0, 3, 7, 10], [5, 8, 12, 15], [3, 7, 10, 14], [10, 14, 17, 20]];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function pluck(freq, when, dur, vol, bright = 1, dest = musicBus) {
  const o = ctx.createOscillator();
  const o2 = ctx.createOscillator();
  o.type = 'sine';
  o2.type = 'triangle';
  o.frequency.value = freq;
  o2.frequency.value = freq * 2.001;
  const g = ctx.createGain();
  const g2 = ctx.createGain();
  g2.gain.value = 0.18 * bright;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 1400 + 1600 * bright;
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(vol, when + 0.012);
  g.gain.exponentialRampToValueAtTime(vol * 0.3, when + 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  o.connect(f);
  o2.connect(g2).connect(f);
  f.connect(g);
  g.connect(dest);
  if (dest === musicBus) g.connect(musicBus._rev);
  o.start(when);
  o2.start(when);
  o.stop(when + dur + 0.05);
  o2.stop(when + dur + 0.05);
}

function pad(freqs, when, dur, vol) {
  for (const fr of freqs) {
    for (const det of [-4, 4]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = fr;
      o.detune.value = det;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 900;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(vol, when + dur * 0.4);
      g.gain.linearRampToValueAtTime(0, when + dur);
      o.connect(f).connect(g).connect(musicBus);
      g.connect(musicBus._rev);
      o.start(when);
      o.stop(when + dur + 0.1);
    }
  }
}

export function tick() {
  if (!ctx || !S.on || S.music <= 0) return;
  const h = mood.hour;
  const night = h >= 20.5 || h < 5.5;
  const eve = !night && h >= 17;
  const bpm = night ? 54 : eve ? 60 : 68;
  const spb = 60 / bpm;
  const root = night ? 57 : eve ? 55 : 60; // A, G, C
  const prog = night ? PROG_NIGHT : eve ? PROG_EVE : PROG_DAY;
  const scale = night ? SCALES.night : SCALES.day;
  const soft = mood.indoors ? 0.7 : 1;
  while (nextBeat < ctx.currentTime + 0.25) {
    const when = nextBeat;
    const bar = Math.floor(beat / 4), b = beat % 4;
    if (b === 0) {
      chordIdx = bar % prog.length;
      const ch = prog[chordIdx];
      pluck(mtof(root - 24 + ch[0]), when, spb * 3.6, 0.16 * soft, 0.2);
      if (bar % 2 === 0) pad(ch.map((n) => mtof(root - 12 + n)), when, spb * 8, 0.022 * soft);
    }
    const ch = prog[chordIdx];
    // arpeggio, sparse
    if (b === 1 || (b === 3 && Math.random() < 0.6)) pluck(mtof(root + ch[(beat * 3) % 4] - 12), when, spb * 2, 0.05 * soft, 0.5);
    // melody: a slow random walk on the scale, with rests
    for (const half of [0, 0.5]) {
      if (Math.random() < (night ? 0.18 : 0.28) && ctx.currentTime - lastMelodyAt > spb * 0.9) {
        melodyNote = Math.max(0, Math.min(scale.length - 1, melodyNote + Math.round((Math.random() - 0.5) * 3.2)));
        pluck(mtof(root + scale[melodyNote]), when + half * spb, spb * 2.4, 0.07 * soft, 0.9);
        lastMelodyAt = ctx.currentTime;
      }
    }
    // night: occasional cricket or owl-ish note, morning: birds
    if (!mood.indoors && b === 2) {
      if (night && mood.season === 'summer' && Math.random() < 0.5) cricket(when);
      if (h >= 5.5 && h < 10 && mood.weather !== 'rain' && Math.random() < 0.45) bird(when);
      if (!night && Math.random() < 0.08 && mood.seaNear > 0.4) gull(when);
    }
    nextBeat += spb;
    beat++;
  }
}

function bird(when) {
  const n = 2 + Math.floor(Math.random() * 4);
  const base = 2400 + Math.random() * 1400;
  for (let i = 0; i < n; i++) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    const t = when + i * 0.11;
    o.frequency.setValueAtTime(base, t);
    o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.3), t + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.025, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g).connect(ambBus);
    o.start(t);
    o.stop(t + 0.1);
  }
}
function gull(when) {
  for (let i = 0; i < 2; i++) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const t = when + i * 0.35;
    o.frequency.setValueAtTime(1100, t);
    o.frequency.exponentialRampToValueAtTime(700, t + 0.25);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1200;
    f.Q.value = 3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.012, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(f).connect(g).connect(ambBus);
    o.start(t);
    o.stop(t + 0.32);
  }
}
function cricket(when) {
  for (let i = 0; i < 3; i++) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = 4400;
    const t = when + i * 0.07;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.008, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g).connect(ambBus);
    o.start(t);
    o.stop(t + 0.06);
  }
}

// ------------------------------------------------------------------ voices
export function blip(voice, ch) {
  if (!ctx || !S.on || !S.voices) return;
  const t = ctx.currentTime;
  const code = ch.toLowerCase().charCodeAt(0);
  const vowel = 'aeiouy'.includes(ch.toLowerCase());
  const f = voice.f * (1 + (((code * 7) % 9) - 4) * voice.var) * (vowel ? 1.06 : 1);
  const o = ctx.createOscillator();
  o.type = voice.wave;
  o.frequency.setValueAtTime(f, t);
  o.frequency.linearRampToValueAtTime(f * (vowel ? 0.94 : 1.02), t + 0.06);
  const flt = ctx.createBiquadFilter();
  flt.type = 'lowpass';
  flt.frequency.value = voice.wave === 'square' ? 1100 : 2200;
  flt.Q.value = voice.q || 1;
  const g = ctx.createGain();
  const v = voice.wave === 'square' ? 0.05 : 0.11;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
  o.connect(flt).connect(g).connect(voiceBus);
  o.start(t);
  o.stop(t + 0.09);
}

// ------------------------------------------------------------------ effects
export function sfx(name, opt = {}) {
  if (!ctx || !S.on) return;
  const t = ctx.currentTime;
  const tone = (freq, dur, type = 'sine', vol = 0.15, glide = 1, delay = 0) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t + delay);
    if (glide !== 1) o.frequency.exponentialRampToValueAtTime(freq * glide, t + delay + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t + delay);
    g.gain.linearRampToValueAtTime(vol, t + delay + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
    o.connect(g).connect(sfxBus);
    o.start(t + delay);
    o.stop(t + delay + dur + 0.05);
  };
  const noise = (dur, freq, type = 'bandpass', vol = 0.2, q = 1, delay = 0) => {
    const s = noiseSrc();
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t + delay);
    g.gain.linearRampToValueAtTime(vol, t + delay + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + delay + dur);
    s.connect(f).connect(g).connect(sfxBus);
    s.start(t + delay);
    s.stop(t + delay + dur + 0.05);
  };
  switch (name) {
    case 'step': {
      const surf = opt.surf;
      if (surf === 'wood') noise(0.06, 500, 'bandpass', 0.12, 2);
      else if (surf === 'sand') noise(0.08, 2400, 'bandpass', 0.05, 0.7);
      else if (surf === 'snow') noise(0.09, 900, 'lowpass', 0.09, 0.7);
      else if (surf === 'floor') noise(0.05, 700, 'bandpass', 0.09, 3);
      else noise(0.05, 1600, 'bandpass', 0.045, 0.8);
      break;
    }
    case 'ui': tone(880, 0.06, 'sine', 0.06); break;
    case 'open': tone(523, 0.08, 'sine', 0.07); tone(784, 0.1, 'sine', 0.06, 1, 0.05); break;
    case 'close': tone(660, 0.07, 'sine', 0.06); tone(440, 0.09, 'sine', 0.05, 1, 0.04); break;
    case 'cast': noise(0.25, 2200, 'bandpass', 0.06, 2); tone(900, 0.2, 'sine', 0.03, 0.5); break;
    case 'plop': noise(0.12, 700, 'lowpass', 0.18); tone(420, 0.12, 'sine', 0.08, 0.6); break;
    case 'nibble': tone(300, 0.07, 'sine', 0.08, 0.7); break;
    case 'bite': noise(0.3, 500, 'lowpass', 0.3); tone(220, 0.25, 'sine', 0.14, 0.5); break;
    case 'splash': noise(0.45, 900, 'lowpass', 0.25); noise(0.3, 3000, 'bandpass', 0.06, 1, 0.05); break;
    case 'catch': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.07, 1, i * 0.07)); break;
    case 'miss': tone(392, 0.18, 'triangle', 0.06); tone(330, 0.25, 'triangle', 0.06, 1, 0.12); break;
    case 'swish': noise(0.2, 1800, 'bandpass', 0.12, 1.5); break;
    case 'dig': noise(0.12, 300, 'lowpass', 0.25); noise(0.1, 1500, 'bandpass', 0.05, 1, 0.05); break;
    case 'find': [659, 784, 988].forEach((f, i) => tone(f, 0.3, 'sine', 0.07, 1, i * 0.08)); break;
    case 'rustle': for (let i = 0; i < 4; i++) noise(0.12, 2500 + i * 300, 'bandpass', 0.06, 1, i * 0.08); break;
    case 'thud': tone(110, 0.15, 'sine', 0.2, 0.6); noise(0.08, 400, 'lowpass', 0.1); break;
    case 'pick': tone(990, 0.06, 'sine', 0.06); tone(1320, 0.08, 'sine', 0.05, 1, 0.04); break;
    case 'coin': tone(1568, 0.12, 'square', 0.03); tone(2093, 0.2, 'square', 0.03, 1, 0.07); break;
    case 'door': noise(0.15, 200, 'lowpass', 0.2); tone(180, 0.15, 'triangle', 0.05, 0.8, 0.05); break;
    case 'knock': for (let i = 0; i < 3; i++) { tone(160, 0.07, 'triangle', 0.15, 0.7, i * 0.16); noise(0.04, 600, 'lowpass', 0.12, 1, i * 0.16); } break;
    case 'heart': tone(660, 0.18, 'sine', 0.06); tone(880, 0.3, 'sine', 0.06, 1, 0.1); break;
    case 'light': [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 1.4, 'sine', 0.05, 1, i * 0.18)); break;
    case 'place': tone(240, 0.1, 'triangle', 0.1); noise(0.06, 500, 'lowpass', 0.1); break;
  }
}
