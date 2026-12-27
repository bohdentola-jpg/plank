// All sound is synthesized: crowd, hits, abilities, and a small step-sequenced score.
const mt = (n) => 440 * 2 ** ((n - 69) / 12);
const SONGS = {
  menu: { bpm: 104, root: 45, prog: [0, -4, 3, -2], bass: '1..1..1.1..1..1.', kick: '1...1...1...1...', snare: '....1.......1..1', hat: '..1...1...1...1.', arp: [0, 7, 12, 15, 19, 15, 12, 7], arpV: 0.05, pad: 0.05 },
  match: { bpm: 128, root: 40, prog: [0, 0, 3, 5, 0, 0, -4, -2], bass: '1.11.11.1.11.111', kick: '1...1...1...1.1.', snare: '....1.......1...', hat: '1.1.1.1.1.1.1.11', arp: [0, 12, 7, 12, 15, 12, 10, 7], arpV: 0.028, pad: 0.025 },
  city: { bpm: 88, root: 43, prog: [0, 5, -3, 2], bass: '1.....1...1.....', kick: '1.....1...1.....', snare: '....1.......1...', hat: '1.1.111.1.1.1.11', arp: [0, 4, 7, 11, 14, 11, 7, 4], arpV: 0.04, pad: 0.05 },
  dark: { bpm: 112, root: 38, prog: [0, 1, 0, -2], bass: '1..1..1...1.1...', kick: '1...1...1...1...', snare: '........1.......', hat: '..1...1...1..11.', arp: [0, 3, 7, 12, 10, 7, 3, 2], arpV: 0.035, pad: 0.045 },
};
class Audio {
  constructor() { this.vol = { sfx: 0.8, music: 0.5 }; this.x = null; this.song = null; this.step = 0; this.next = 0; this.heat = 0; }
  start() {
    if (this.x) { if (this.x.state === 'suspended') this.x.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const x = this.x = new C(), cp = x.createDynamicsCompressor(); cp.connect(x.destination);
    this.sfx = x.createGain(); this.sfx.connect(cp); this.mus = x.createGain(); this.mus.connect(cp); this.crowdG = x.createGain(); this.crowdG.gain.value = 0; this.crowdG.connect(this.sfx);
    const n = this.nb = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const [f, q, g] of [[420, 0.6, 0.55], [950, 0.8, 0.35], [1900, 1.2, 0.12]]) { const s = x.createBufferSource(); s.buffer = n; s.loop = true; s.playbackRate.value = 0.7 + Math.random() * 0.3; const b = x.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const v = x.createGain(); v.gain.value = g; s.connect(b).connect(v).connect(this.crowdG); s.start(); }
    // delay for the arps
    const dl = this.dl = x.createDelay(1); dl.delayTime.value = 0.29; const fb = x.createGain(); fb.gain.value = 0.35; dl.connect(fb).connect(dl); dl.connect(this.mus);
    this.apply(); this.next = x.currentTime + 0.1; setInterval(() => this.tick(), 40);
  }
  apply() { if (!this.x) return; this.sfx.gain.value = this.vol.sfx; this.mus.gain.value = this.vol.music; }
  music(id) { if (this.song !== id) { this.song = id; this.step = 0; } }
  crowd(v, t = 0.4) { if (this.x) this.crowdG.gain.setTargetAtTime(v, this.x.currentTime, t); }
  osc(type, f0, f1, t, g, at = 0, out = this.sfx, atk = 0.004) { const x = this.x; if (!x) return; const o = x.createOscillator(), v = x.createGain(), s = Math.max(at, x.currentTime); o.type = type; o.frequency.setValueAtTime(f0, s); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), s + t); v.gain.setValueAtTime(0.0001, s); v.gain.exponentialRampToValueAtTime(g, s + atk); v.gain.exponentialRampToValueAtTime(0.0001, s + t); o.connect(v).connect(out); o.start(s); o.stop(s + t + 0.02); return v; }
  noise(f0, f1, t, g, at = 0, q = 0.8, type = 'bandpass', out = this.sfx) { const x = this.x; if (!x) return; const s = x.createBufferSource(), b = x.createBiquadFilter(), v = x.createGain(), a = Math.max(at, x.currentTime); s.buffer = this.nb; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, a); b.frequency.exponentialRampToValueAtTime(Math.max(30, f1), a + t); v.gain.setValueAtTime(g, a); v.gain.exponentialRampToValueAtTime(0.0001, a + t); s.connect(b).connect(v).connect(out); s.start(a, Math.random()); s.stop(a + t + 0.02); }
  tick() {
    const x = this.x; if (!x || !this.song || x.state !== 'running') return; const S = SONGS[this.song]; if (!S) return;
    if (this.next < x.currentTime - 0.3) this.next = x.currentTime + 0.05;
    while (this.next < x.currentTime + 0.14) {
      const i = this.step % 16, bar = (this.step / 16 | 0), t = this.next, r = S.root + S.prog[bar % S.prog.length], sp = 60 / S.bpm / 4, M = this.mus, full = bar % 16 >= 2;
      if (S.kick[i] === '1') this.osc('sine', 150, 42, 0.2, 0.5, t, M);
      if (full && S.snare[i] === '1') { this.noise(1900, 1200, 0.15, 0.2, t, 0.6, 'bandpass', M); this.osc('triangle', 210, 140, 0.09, 0.14, t, M); }
      if (full && S.hat[i] === '1') this.noise(9000, 8000, 0.035, 0.055, t, 1, 'highpass', M);
      if (S.bass[i] === '1') { const f = mt(r + (i === 14 ? 12 : 0)); this.osc('sawtooth', f, f, sp * 1.7, 0.075, t, M); this.osc('sine', f / 2 < 30 ? f : f / 2, f / 2 < 30 ? f : f / 2, sp * 1.9, 0.16, t, M); }
      if (i % 2 === 0 && bar % 8 >= 1) { const f = mt(r + 24 + S.arp[(i / 2 + bar * 3) % 8]); this.osc('square', f, f, sp * 1.6, S.arpV, t, bar % 2 ? this.dl : M); }
      if (i === 0) for (const k of [0, 7, S === SONGS.city ? 16 : 15]) { const f = mt(r + 12 + k); this.osc('triangle', f, f * 1.002, sp * 15, S.pad, t, M, sp * 3); }
      this.next += sp; this.step++;
    }
  }
  play(n, k = 1) {
    if (!this.x) return; const T = this.x.currentTime;
    switch (n) {
      case 'ui': this.osc('triangle', 620, 930, 0.07, 0.12); break;
      case 'ok': this.osc('triangle', 520, 520, 0.09, 0.14); this.osc('triangle', 780, 780, 0.14, 0.14, T + 0.06); break;
      case 'back': this.osc('triangle', 520, 330, 0.12, 0.12); break;
      case 'buy': for (let i = 0; i < 4; i++) this.osc('square', mt(76 + i * 4), mt(76 + i * 4), 0.1, 0.06, T + i * 0.05); break;
      case 'snap': this.noise(700, 300, 0.1, 0.35); this.osc('square', 190, 120, 0.08, 0.1); break;
      case 'throw': this.noise(700, 2600, 0.26, 0.28, 0, 1.3); break;
      case 'catch': this.noise(1700, 700, 0.07, 0.5); this.osc('sine', 260, 520, 0.12, 0.2); break;
      case 'bigcatch': this.play('catch'); for (let i = 0; i < 5; i++) this.osc('triangle', mt(69 + [0, 4, 7, 12, 16][i]), mt(69 + [0, 4, 7, 12, 16][i]), 0.5, 0.09, T + i * 0.05); break;
      case 'hit': this.noise(420, 90, 0.2, 0.7 * k); this.osc('sine', 130, 38, 0.26, 0.7 * k); this.noise(2600, 1400, 0.05, 0.25 * k); break;
      case 'jump': this.osc('sine', 210, 420, 0.13, 0.13); break;
      case 'land': this.noise(240, 90, 0.09, 0.22 * k); break;
      case 'dive': this.noise(500, 1500, 0.2, 0.2); break;
      case 'boost': this.noise(260, 1400, 0.4, 0.3, 0, 0.7); this.osc('sawtooth', 70, 160, 0.35, 0.09); break;
      case 'ghost': for (const d of [0, 0.06, 0.12]) this.osc('sine', 1300, 500, 0.4, 0.07, T + d); break;
      case 'titan': this.osc('sawtooth', 55, 110, 0.6, 0.22); this.noise(140, 420, 0.5, 0.3); break;
      case 'sling': this.osc('sawtooth', 130, 900, 0.32, 0.12); this.noise(500, 3200, 0.36, 0.3); break;
      case 'magnet': this.osc('square', 90, 700, 0.5, 0.06); this.osc('sine', 180, 1400, 0.5, 0.1); break;
      case 'rewind': this.osc('triangle', 1600, 200, 0.35, 0.16); this.noise(4000, 400, 0.35, 0.16); break;
      case 'pad': this.osc('sine', 160, 1100, 0.4, 0.22); break;
      case 'smash': this.noise(1400, 160, 0.5, 0.7); this.noise(300, 60, 0.4, 0.6); for (let i = 0; i < 5; i++) this.noise(2500, 1500, 0.05, 0.2, T + 0.08 + Math.random() * 0.3); break;
      case 'crack': this.noise(5200, 2400, 0.06, 0.5); this.noise(3000, 700, 0.22, 0.3, T + 0.03); this.osc('sine', 900, 240, 0.2, 0.12); break;
      case 'whistle': { for (const f of [2300, 2380]) { const v = this.osc('square', f, f, 0.42 * k, 0.05); void v; } this.noise(2400, 2300, 0.4 * k, 0.14, 0, 9); break; }
      case 'td': for (const [f, d] of [[50, 0], [57, 0], [62, 0], [54, 0.32], [59, 0.32], [66, 0.32], [57, 0.64], [62, 0.64], [69, 0.64]]) { this.osc('sawtooth', mt(f), mt(f), d === 0.64 ? 1.5 : 0.34, 0.11, T + d); } break;
      case 'bad': this.osc('sawtooth', 196, 185, 0.3, 0.12); this.osc('sawtooth', 146, 130, 0.5, 0.12, T + 0.26); break;
      case 'first': for (const [f, d] of [[67, 0], [72, 0.1], [76, 0.2]]) this.osc('square', mt(f), mt(f), 0.18, 0.06, T + d); break;
      case 'void': this.osc('sine', 700, 60, 1.1, 0.2); break;
      case 'tick': this.osc('square', 1000, 1000, 0.04, 0.06); break;
      case 'coin': this.osc('square', 990, 990, 0.06, 0.07); this.osc('square', 1320, 1320, 0.2, 0.07, T + 0.06); break;
      case 'ring': this.osc('sine', mt(76 + (k % 8) * 2), mt(76 + (k % 8) * 2), 0.3, 0.16); break;
      case 'roar': if (this.x) { const g = this.crowdG.gain; g.cancelScheduledValues(T); g.setTargetAtTime(0.9 * k, T, 0.12); g.setTargetAtTime(this.bed || 0.12, T + 2.2, 1.4); } break;
    }
  }
}
export const audio = new Audio();
