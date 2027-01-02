// All sound is synthesised; nothing to download.
let ac = null, out = null, roll = null, noiseBuf = null, on = true;

export function unlock() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ac) {
    ac = new AC();
    out = ac.createGain(); out.gain.value = on ? 0.9 : 0;
    const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180;
    const g = ac.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(out); src.start();
    roll = { f, g };
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
export function setSound(v) { on = v; if (out) out.gain.setTargetAtTime(v ? 0.9 : 0, ac.currentTime, 0.03); }

function tone(freq, to, dur, vol, type = 'sine', at = 0) {
  if (!ac) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
}
function hiss(freq, q, dur, vol, type = 'bandpass', at = 0, attack = 0.004) {
  if (!ac) return;
  const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

export const sfx = {
  hit(speed) { const v = Math.min(1, speed / 16); tone(250 + v * 160, 85, 0.2, 0.18 + v * 0.45); hiss(1700, 0.8, 0.06, 0.1 + v * 0.3); },
  wall(speed) { const v = Math.min(1, speed / 16); tone(130, 50, 0.16, 0.1 + v * 0.35); hiss(420, 0.7, 0.09, 0.06 + v * 0.2); },
  count() { tone(520, 520, 0.16, 0.25, 'triangle'); },
  go() { tone(780, 780, 0.1, 0.25, 'triangle'); tone(1040, 1040, 0.34, 0.28, 'triangle', 0.09); },
  goal(mine) {
    hiss(900, 0.5, 2.1, mine ? 0.34 : 0.12, 'bandpass', 0, 0.18);
    (mine ? [523, 659, 784, 1047] : [392, 349, 294, 220]).forEach((f, i) => tone(f, f, 0.3, 0.2, 'triangle', i * 0.1));
  },
  over(won) {
    (won ? [523, 523, 523, 698, 880, 1047] : [440, 415, 392, 330]).forEach((f, i) => tone(f, f, won ? 0.26 : 0.42, 0.22, 'triangle', i * (won ? 0.13 : 0.24)));
    if (won) hiss(1000, 0.4, 2.8, 0.3, 'bandpass', 0.2, 0.3);
  },
  click() { tone(620, 820, 0.06, 0.14, 'triangle'); },
  roll(speed) { if (roll) { roll.g.gain.setTargetAtTime(Math.min(0.3, speed * 0.018), ac.currentTime, 0.05); roll.f.frequency.setTargetAtTime(110 + speed * 26, ac.currentTime, 0.05); } },
};
