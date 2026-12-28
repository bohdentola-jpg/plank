// Synthesized sound: digging, chips, reels, a fuse that gets on your nerves, and a lounge band.
export class Sfx {
  constructor() { this.ctx = null; this.muted = false; this.lounge = 0; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const c = this.ctx;
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.55;
    const comp = c.createDynamicsCompressor(); this.out.connect(comp).connect(c.destination);
    this.band = c.createGain(); this.band.gain.value = 0; this.band.connect(this.out);
    const n = c.sampleRate; this.nb = c.createBuffer(1, n, n); const d = this.nb.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.next = c.currentTime + 0.1; this.beat = 0;
  }
  mute(m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : 0.55; }
  tone(f, dur = 0.12, { type = 'square', g = 0.12, to = f, at = 0, out = this.out } = {}) {
    if (!this.ctx || (this.muted && out === this.out)) return;
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), a = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(a).connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, { f = 900, q = 0.8, g = 0.25, to = f, at = 0, type = 'lowpass', out = this.out } = {}) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain();
    s.buffer = this.nb; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b).connect(a).connect(out); s.start(t, Math.random()); s.stop(t + dur);
  }
  dig(hard) { this.noise(0.07, { f: hard > 0.7 ? 1500 : 700, g: 0.16, to: 300 }); this.tone(hard > 0.7 ? 190 : 110, 0.05, { type: 'triangle', g: 0.12, to: 80 }); }
  pop() { this.noise(0.12, { f: 1100, g: 0.28, to: 200 }); this.tone(150, 0.09, { type: 'triangle', g: 0.2, to: 60 }); }
  ore(tier) { [0, 1, 2].slice(0, 1 + Math.min(2, tier)).forEach((i) => this.tone(660 * 1.26 ** (i + tier * 0.6), 0.16, { type: 'triangle', g: 0.14, at: i * 0.06 })); }
  place() { this.tone(170, 0.07, { type: 'triangle', g: 0.2, to: 110 }); this.noise(0.05, { f: 800, g: 0.12 }); }
  chip() { this.tone(2300, 0.04, { type: 'sine', g: 0.1 }); this.tone(3100, 0.05, { type: 'sine', g: 0.08, at: 0.03 }); }
  click() { this.tone(520, 0.04, { g: 0.05 }); }
  reel() { this.tone(300 + Math.random() * 60, 0.025, { g: 0.035 }); }
  stop() { this.tone(210, 0.08, { g: 0.12, to: 150 }); }
  card() { this.noise(0.06, { f: 3500, g: 0.12, type: 'highpass' }); }
  coins(n = 6) { for (let i = 0; i < n; i++) this.tone(1500 + Math.random() * 1200, 0.09, { type: 'sine', g: 0.08, at: i * 0.055 }); }
  win(big) { const s = big ? [523, 659, 784, 1047, 784, 1047, 1319, 1568] : [523, 659, 784, 1047]; s.forEach((f, i) => { this.tone(f, 0.16, { g: 0.09, at: i * 0.085 }); this.tone(f / 2, 0.16, { type: 'triangle', g: 0.12, at: i * 0.085 }); }); this.coins(big ? 22 : 8); }
  lose() { [330, 311, 294, 220].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', g: 0.14, at: i * 0.13 })); }
  hurt() { this.tone(240, 0.16, { type: 'sawtooth', g: 0.14, to: 90 }); }
  fuse(d) { this.noise(d, { f: 5200, g: 0.1, type: 'highpass', to: 7600 }); }
  boom(v = 1) { this.noise(1.1, { f: 900, g: 0.9 * v, to: 50 }); this.tone(110, 0.7, { type: 'sine', g: 0.6 * v, to: 28 }); }
  bell() { [880, 1320, 1760].forEach((f, i) => this.tone(f, 1.4, { type: 'sine', g: 0.12 / (i + 1) })); }
  anvil(ok) { this.tone(1244, 0.5, { type: 'triangle', g: 0.2 }); this.tone(1865, 0.35, { type: 'sine', g: 0.12 }); if (ok) this.win(false); else this.tone(130, 0.5, { type: 'sawtooth', g: 0.14, to: 60, at: 0.12 }); }
  oink() { this.tone(320, 0.09, { type: 'sawtooth', g: 0.07, to: 210 }); this.tone(260, 0.12, { type: 'sawtooth', g: 0.07, to: 170, at: 0.12 }); }
  whack() { this.noise(0.09, { f: 700, g: 0.35 }); this.tone(120, 0.09, { g: 0.12, to: 70 }); }
  // rising tension note while the crash fuse burns
  tension(m) { this.tone(140 * Math.min(8, m) ** 0.6, 0.07, { type: 'triangle', g: 0.07 }); }
  // Swung walking bass, brushed hats and electric-piano stabs. Volume follows distance to the hall.
  music(level) {
    if (!this.ctx) return;
    const c = this.ctx; this.band.gain.setTargetAtTime(level * 0.5, c.currentTime, 0.4);
    if (level < 0.02) { this.next = Math.max(this.next, c.currentTime + 0.05); return; }
    const step = 60 / 116 / 2;
    while (this.next < c.currentTime + 0.25) {
      const b = this.beat++, bar = (b >> 3) % 8, q = b & 7, swing = q & 1 ? step * 0.3 : 0, at = this.next - c.currentTime + swing;
      const roots = [36, 36, 41, 41, 38, 43, 36, 43], r = roots[bar], hz = (n) => 440 * 2 ** ((n - 69) / 12);
      const walk = [0, null, 4, null, 7, null, bar % 2 ? 11 : 9, 10][q];
      if (walk !== null) this.tone(hz(r + walk), 0.26, { type: 'triangle', g: 0.34, at, out: this.band });
      if (q === 2 || q === 6) this.noise(0.05, { f: 7000, g: 0.09, type: 'highpass', at, out: this.band });
      if (q % 2 === 0 || q === 5) this.noise(0.03, { f: 9000, g: 0.04, type: 'highpass', at, out: this.band });
      const chord = bar === 4 ? [0, 3, 7, 10] : bar === 5 || bar === 7 ? [0, 4, 10, 14] : [0, 4, 7, 11];
      if ((q === 3 && bar % 2 === 0) || (q === 0 && bar % 2) || (q === 5 && bar === 7)) chord.forEach((n) => this.tone(hz(r + 24 + n), 0.42, { type: 'sine', g: 0.09, at, out: this.band }));
      if (bar > 3 && Math.random() < 0.3) this.tone(hz(r + 36 + chord[(Math.random() * 4) | 0]), 0.18, { type: 'sine', g: 0.07, at, out: this.band });
      this.next += step;
    }
  }
}
