// All sound is synthesised: elevator bossa, motor, bangs, bells.
let ac, master, music, lp, motor, muted = false, noiseBuf, timer, step = 0, nextT = 0;
export function initAudio() {
  if (ac) { ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); master = ac.createGain(); master.gain.value = muted ? 0 : 0.7;
  const comp = ac.createDynamicsCompressor(); master.connect(comp).connect(ac.destination);
  lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; music = ac.createGain(); music.gain.value = 0.32; music.connect(lp).connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(); o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = 43; o2.frequency.value = 64.8;
  f.type = 'lowpass'; f.frequency.value = 190; motor = ac.createGain(); motor.gain.value = 0; o.connect(f); o2.connect(f); f.connect(motor).connect(master); o.start(); o2.start();
  nextT = ac.currentTime + 0.1; timer = setInterval(sched, 60);
}
export function setMuted(m) { muted = m; if (ac) master.gain.setTargetAtTime(m ? 0 : 0.7, ac.currentTime, 0.02); }
let vol = .8; export function setVolume(v) { vol = v; if (ac) master.gain.setTargetAtTime(.9 * vol, ac.currentTime, .02); }
export function pauseAudio(p) { if (ac) p ? ac.suspend() : ac.resume(); }
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
function tone(f, t, dur, { type = 'sine', vol = 0.2, to, dest = master, a = 0.005 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
function noise(t, dur, { f = 1000, q = 1, vol = 0.3, type = 'bandpass', to, dest = master } = {}) {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur); b.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(b).connect(g).connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}
// Dm9 G13 Cmaj9 A7 with a wandering vibraphone
const CH = [[50, [65, 69, 72, 76]], [43, [65, 69, 71, 76]], [48, [64, 67, 71, 74]], [45, [61, 67, 70, 76]]], COMP = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0];
let mel = 76;
function sched() {
  if (ac.state !== 'running') return;
  if (nextT < ac.currentTime - 0.5) nextT = ac.currentTime + 0.05;
  while (nextT < ac.currentTime + 0.18) {
    const s = step % 16, [root, ch] = CH[Math.floor(step / 16) % 4], t = nextT, d = music;
    if (s % 8 === 0 || s % 8 === 6) tone(hz(s % 16 === 8 ? root + 7 - 12 : root - 12), t, 0.42, { type: 'triangle', vol: 0.4, dest: d });
    if (COMP[s]) ch.forEach((n) => tone(hz(n), t, 0.3, { type: 'triangle', vol: 0.06, dest: d }));
    noise(t, 0.04, { f: 7500, vol: s % 4 === 2 ? 0.07 : 0.03, dest: d });
    if (s % 2 === 0 && Math.random() < 0.48) { const o = ch.flatMap((n) => [n + 12, n]).sort((a, b) => Math.abs(a - mel) - Math.abs(b - mel)); mel = o[Math.floor(Math.random() * 4)]; tone(hz(mel), t, 0.8, { vol: 0.17, dest: d }); tone(hz(mel) * 4, t, 0.14, { vol: 0.02, dest: d }); }
    nextT += 60 / 104 / 4 * (step % 2 ? 0.88 : 1.12); step++;
  }
}
export function mood(open, vol) { if (!ac) return; lp.frequency.setTargetAtTime(open, ac.currentTime, 0.15); music.gain.setTargetAtTime(vol, ac.currentTime, 0.2); }
export function motorOn(v) { if (ac) motor.gain.setTargetAtTime(v, ac.currentTime, 0.25); }
const S = {
  ding: (t) => { tone(1319, t, 1.1, { vol: 0.22 }); tone(1047, t + 0.22, 1.4, { vol: 0.2 }); },
  doors: (t) => { noise(t, 0.9, { f: 300, to: 130, vol: 0.4, q: 2 }); noise(t + 0.85, 0.12, { f: 160, vol: 0.7 }); },
  pick: (t) => { tone(420, t, 0.09, { to: 760, vol: 0.2, type: 'triangle' }); },
  drop: (t) => { tone(170, t, 0.12, { to: 80, vol: 0.3 }); },
  toss: (t) => { noise(t, 0.22, { f: 500, to: 1800, vol: 0.2, q: 1.5 }); },
  load: (t, kg = 5) => { tone(Math.max(55, 190 - kg * 1.6), t, 0.2, { to: 45, vol: 0.55 }); noise(t, 0.1, { f: 400, vol: 0.3 }); tone(880, t + 0.05, 0.16, { vol: 0.12, type: 'triangle' }); },
  shot: (t, n = 1) => { [0, 4, 7, 12].forEach((k, i) => tone(hz(72 + k + Math.min(n, 9)), t + i * 0.05, 0.2, { vol: 0.15, type: 'triangle' })); },
  smash: (t) => { for (let i = 0; i < 6; i++) tone(1800 + Math.random() * 3000, t + i * 0.025, 0.2, { vol: 0.09 }); noise(t, 0.28, { f: 4200, vol: 0.4 }); },
  bump: (t) => { tone(120, t, 0.1, { to: 60, vol: 0.3 }); },
  beep: (t) => { tone(930, t, 0.09, { type: 'square', vol: 0.09 }); },
  snap: (t) => { noise(t, 0.35, { f: 2600, to: 200, vol: 0.9 }); tone(660, t, 1.1, { to: 70, vol: 0.4, type: 'sawtooth' }); tone(90, t + 0.03, 0.5, { to: 30, vol: 0.8 }); },
  fall: (t) => { tone(520, t, 1.9, { to: 40, vol: 0.35, type: 'sawtooth' }); noise(t, 1.9, { f: 300, to: 2400, vol: 0.4 }); noise(t + 1.9, 1.1, { f: 130, vol: 1.2, q: 0.6 }); tone(60, t + 1.9, 1, { to: 24, vol: 0.9 }); },
  tenant: (t) => { for (const f of [185, 196, 277]) tone(f, t, 1.3, { type: 'sawtooth', vol: 0.09, a: 0.02 }); noise(t, 0.4, { f: 900, vol: 0.15 }); },
  step: (t) => { tone(95, t, 0.07, { to: 50, vol: 0.16 }); },
  ouch: (t) => { tone(310, t, 0.22, { to: 90, vol: 0.5, type: 'sawtooth' }); noise(t, 0.12, { f: 500, vol: 0.6 }); },
  growl: (t) => { tone(74, t, 1.1, { to: 48, vol: 0.5, type: 'sawtooth', a: 0.08 }); tone(79, t, 1.1, { to: 44, vol: 0.4, type: 'square', a: 0.1 }); },
  horn: (t) => { for (const f of [146, 155, 220]) tone(f, t, 0.8, { to: f * 0.8, vol: 0.14, type: 'sawtooth', a: 0.03 }); },
  clang: (t) => { for (const f of [410, 633, 1187, 1720]) tone(f, t, 0.8, { vol: 0.12, type: 'triangle' }); },
  thwack: (t) => { noise(t, 0.12, { f: 900, to: 200, vol: 0.8 }); tone(240, t, 0.18, { to: 60, vol: 0.5 }); },
  boom: (t) => { noise(t, 0.9, { f: 420, to: 50, vol: 1.1, q: 0.5 }); tone(95, t, 0.9, { to: 26, vol: 0.9 }); },
  stomp: (t) => { tone(62, t, 0.2, { to: 30, vol: 0.55 }); noise(t, 0.07, { f: 140, vol: 0.4 }); },
  squeak: (t) => { tone(1100, t, 0.09, { to: 1900, vol: 0.15 }); tone(1500, t + 0.1, 0.1, { to: 900, vol: 0.15 }); },
  heart: (t) => { tone(58, t, 0.13, { to: 38, vol: 0.5 }); tone(52, t + 0.17, 0.13, { to: 34, vol: 0.35 }); },
  quack: (t) => { tone(420, t, 0.13, { to: 260, vol: 0.2, type: 'sawtooth' }); },
  flash: (t) => { noise(t, 0.08, { f: 6000, vol: 0.6 }); tone(2600, t + 0.05, 0.9, { to: 7000, vol: 0.05 }); },
  secret: (t) => { [0, 3, 7, 10, 14, 19].forEach((k, i) => tone(hz(62 + k), t + i * 0.09, 0.7, { vol: 0.14, type: 'triangle' })); },
  cash: (t) => { noise(t, 0.05, { f: 3200, vol: 0.3 }); tone(1568, t + 0.05, 0.4, { vol: 0.16 }); tone(2093, t + 0.11, 0.6, { vol: 0.16 }); },
  crack: (t) => { for (let i = 0; i < 3; i++) tone(2400 + Math.random() * 1800, t + i * .02, .12, { vol: .07 }); noise(t, .1, { f: 3000, vol: .25 }); },
  fall1: (t) => { tone(420, t, .7, { to: 60, vol: .3, type: 'sawtooth' }); noise(t + .6, .2, { f: 180, vol: .7 }); },
  no: (t) => { tone(200, t, 0.2, { type: 'square', vol: 0.09 }); tone(150, t + 0.15, 0.3, { type: 'square', vol: 0.09 }); },
  honk: (t) => { for (const k of [0, .16]) { tone(330, t + k, .13, { to: 290, type: 'sawtooth', vol: .22 }); tone(495, t + k, .13, { to: 430, type: 'square', vol: .06 }); } },
  hum: (t) => { tone(92, t, .7, { to: 98, type: 'sawtooth', vol: .1, a: .1 }); noise(t, .7, { f: 900, vol: .08 }); },
  whistle: (t) => { for (let i = 0; i < 4; i++) tone(2300 + (i % 2) * 260, t + i * .09, .1, { vol: .16, type: 'triangle' }); },
  slip: (t) => { tone(500, t, .4, { to: 1500, vol: .2 }); noise(t + .4, .15, { f: 200, vol: .6 }); },
  rattle: (t) => { for (let i = 0; i < 7; i++) noise(t + i * 0.09, 0.07, { f: 240 + Math.random() * 300, vol: 0.4 }); },
  reveal: (t, r = 0) => { const n = [4, 6, 9, 13][r]; for (let i = 0; i < n; i++) tone(hz(60 + [0, 4, 7, 11, 14][i % 5] + 12 * Math.floor(i / 5)), t + i * 0.06, 0.55, { vol: 0.15, type: 'triangle' }); },
};
// Plays a sound at a volume and side: the first argument to every recipe is the time, so the output is swapped here.
export function sfx(name, x, vol = 1, pan = 0) {
  if (!ac || ac.state !== 'running' || !Object.hasOwn(S, name) || vol < .02) return; if (vol > .97 && !pan) return S[name](ac.currentTime + 0.005, x);
  const real = master, g = ac.createGain(), p = ac.createStereoPanner(); g.gain.value = vol; p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p).connect(real); master = g; try { S[name](ac.currentTime + 0.005, x); } finally { master = real; } setTimeout(() => g.disconnect(), 4500);
}
/* ---- voices ---- */
const voices = new Map(); let mic = null, meter = null, buf = null;
export async function openMic() { const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); initAudio(); mic = s.getAudioTracks()[0]; meter = ac.createAnalyser(); meter.fftSize = 512; buf = new Float32Array(512); ac.createMediaStreamSource(s).connect(meter); return mic; }
export function micOn(v) { if (mic) mic.enabled = v; }
const level = (an) => { an.getFloatTimeDomainData(buf ||= new Float32Array(512)); let s = 0; for (const v of buf) s += v * v; return Math.min(1, Math.max(0, Math.sqrt(s / buf.length) * 5 - .04)); };
export const loudness = () => (mic?.enabled && meter ? level(meter) : 0);
export function addVoice(pid, track) {
  if (!ac || !track) return; dropVoice(pid); const stream = new MediaStream([track]), el = new Audio(); el.srcObject = stream; el.muted = true; el.play().catch(() => {}); // Chrome only delivers remote sound once an element is playing it
  const src = ac.createMediaStreamSource(stream), lp = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner(), an = ac.createAnalyser(); an.fftSize = 512; lp.type = 'lowpass'; lp.frequency.value = 9000; g.gain.value = 0; src.connect(an); src.connect(lp).connect(g).connect(p).connect(master); voices.set(pid, { el, src, lp, g, p, an, want: 1 });
}
export function dropVoice(pid) { const v = voices.get(pid); if (!v) return; v.src.disconnect(); v.p.disconnect(); v.el.srcObject = null; voices.delete(pid); }
export function placeVoice(pid, dist, walled, pan) { const v = voices.get(pid); if (!v) return; const t = ac.currentTime; v.g.gain.setTargetAtTime(v.want * (dist > 17 ? 0 : 1.6 / (1 + dist * dist * .035)) * (walled ? .55 : 1), t, .08); v.lp.frequency.setTargetAtTime(walled ? 750 : 9000, t, .08); v.p.pan.setTargetAtTime(Math.max(-.8, Math.min(.8, pan)), t, .08); }
export const voiceLevel = (pid) => { const v = voices.get(pid); return v ? level(v.an) : 0; };
export const voiceVol = (pid, v) => { const q = voices.get(pid); if (q) { if (v !== undefined) q.want = v; return q.want; } return 1; };
