// All sound is synthesised, nothing to download. Starts on the first touch.
let ac, out, roll, rollG, wind, windG, rollF, creak, creakG, on = true;
const now = () => ac.currentTime;

export const sound = {
  get on() { return on; },
  set(v) { on = v; if (out) out.gain.setTargetAtTime(v ? .8 : 0, now(), .03); },
  start() {
    if (ac) { if (ac.state !== 'running') ac.resume?.(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { ac = new A(); } catch { return; }
    out = ac.createGain(); out.gain.value = on ? .8 : 0; const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination);
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = l * .6 + w * .4; d[i] = l; } this.noise = b;
    const loop = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; const F = ac.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(F); F.connect(g); g.connect(out); s.start(); return [F, g]; };
    [rollF, rollG] = loop('lowpass', 200, .8); [wind, windG] = loop('bandpass', 700, .6);
    creak = ac.createOscillator(); creak.type = 'sawtooth'; creak.frequency.value = 70; const cf = ac.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 500; cf.Q.value = 3; creakG = ac.createGain(); creakG.gain.value = 0; creak.connect(cf); cf.connect(creakG); creakG.connect(out); creak.start();
  },
  drive(speed, ground) { if (!ac) return; const t = now(), s = Math.min(1, speed / 42); rollG.gain.setTargetAtTime(ground ? .05 + s * .5 : 0, t, .04); rollF.frequency.setTargetAtTime(130 + s * 900, t, .05); windG.gain.setTargetAtTime(s * s * .3 + (ground ? 0 : s * .1), t, .1); wind.frequency.setTargetAtTime(420 + s * 1100, t, .1); },
  quiet() { if (!ac) return; rollG.gain.setTargetAtTime(0, now(), .1); windG.gain.setTargetAtTime(0, now(), .15); creakG.gain.setTargetAtTime(0, now(), .02); },
  stretch(p, moving) { if (!ac) return; creakG.gain.setTargetAtTime(moving ? .1 + p * .1 : 0, now(), .03); creak.frequency.setTargetAtTime(55 + p * 110, now(), .03); },
  tone(f0, f1, len, type = 'sine', vol = .3, at = 0) { if (!ac) return; const t = now() + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .02); },
  hiss(f, len, vol, q = 1, type = 'bandpass', at = 0) { if (!ac) return; const t = now() + at, s = ac.createBufferSource(), F = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = this.noise; F.type = type; F.frequency.value = f; F.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(F); F.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + len + .02); },
  launch(p) { this.tone(260 + p * 160, 60, .34, 'sawtooth', .22); this.tone(130, 620 + p * 300, .28, 'triangle', .3); this.hiss(900, .5, .5 * p + .15, .7); },
  thud(k) { k = Math.min(1, k); this.tone(150, 42, .2, 'sine', .25 + k * .5); this.hiss(320, .16, .2 + k * .5, .8, 'lowpass'); },
  scrape(k) { this.hiss(2600 + Math.random() * 1500, .12, .07 + k * .12, 2); },
  clang() { this.tone(620, 300, .32, 'square', .12); this.tone(933, 420, .26, 'square', .08); this.thud(.9); },
  coin(i = 0) { this.tone(988, 988, .07, 'square', .07, i * .05); this.tone(1319, 1319, .16, 'square', .07, i * .05 + .06); },
  upgrade() { [523, 659, 784].forEach((f, i) => this.tone(f, f * 1.01, .16, 'triangle', .25, i * .05)); this.hiss(4000, .2, .1, 1); },
  evolve() { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => { this.tone(f, f, .34, 'triangle', .26, i * .075); this.tone(f * 2, f * 2, .2, 'sine', .1, i * .075); }); this.hiss(6000, .9, .16, .6, 'highpass', .35); },
  nope() { this.tone(180, 130, .14, 'square', .1); },
  tap() { this.tone(700, 900, .05, 'triangle', .14); },
  fall() { this.tone(620, 90, .9, 'triangle', .2); },
  win() { [523, 523, 523, 659, 784, 1047].forEach((f, i) => { const t = [0, .12, .24, .36, .5, .68][i]; this.tone(f, f, i > 4 ? .8 : .2, 'triangle', .3, t); this.tone(f / 2, f / 2, .25, 'square', .07, t); }); this.hiss(5000, 1.4, .18, .5, 'highpass', .6); },
};
