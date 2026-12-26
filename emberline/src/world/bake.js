// Light baking: lamp light and sky visibility per unique surface point.
// Runs on every spare core through workers, or in slices on the page when
// workers are not available. Pure arrays in, bytes out.
const CS = 4, GN = 256, HALF = CS * GN / 2, LG = 12, F = 10, LF = 8;
const cell = (v) => Math.max(0, Math.min(GN - 1, Math.floor((v + HALF) / CS)));
const DIRS = [[.0, 1, 0], [.8, .55, .2], [-.6, .6, .55], [.1, .35, -.93], [-.85, .1, -.5], [.55, .15, .82]].map((d) => { const l = Math.hypot(...d); return d.map((v) => v / l); });

export function pack(phys, lamps, ext) {
  const S = phys.boxes.filter((b) => !b.glass && !b.soft && !b.off), B = new Float32Array(S.length * F), cnt = new Int32Array(GN * GN + 1);
  const span = S.map((b) => [cell(b.x - b.ex), cell(b.x + b.ex), cell(b.z - b.ez), cell(b.z + b.ez)]);
  S.forEach((b, i) => { B.set([b.x, b.z, b.y0, b.y1, b.hx, b.hz, b.c, b.s, b.ramp ? b.ramp[0] : 1e9, b.ramp ? b.ramp[1] : 0], i * F); const q = span[i]; for (let x = q[0]; x <= q[1]; x++) for (let z = q[2]; z <= q[3]; z++) cnt[x * GN + z + 1]++; });
  for (let i = 0; i < GN * GN; i++) cnt[i + 1] += cnt[i];
  const at = cnt.slice(), idx = new Int32Array(cnt[GN * GN]);
  span.forEach((q, i) => { for (let x = q[0]; x <= q[1]; x++) for (let z = q[2]; z <= q[3]; z++) idx[at[x * GN + z]++] = i; });
  const L = new Float32Array(lamps.length * LF); lamps.forEach((l, i) => L.set([l.x, l.y, l.z, l.R, l.I, l.r, l.g, l.b], i * LF));
  let T = null; if (phys.terrain) { const st = 2, x0 = Math.floor(ext.x0) - 40, z0 = Math.floor(ext.z0) - 40, nx = Math.min(700, Math.ceil((ext.x1 + 40 - x0) / st) + 1), nz = Math.min(700, Math.ceil((ext.z1 + 40 - z0) / st) + 1), h = new Float32Array(nx * nz); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) h[i * nz + j] = phys.terrain.h(x0 + i * st, z0 + j * st); T = { x0, z0, st, nx, nz, h }; }
  return { B, cnt, idx, L, T };
}

export function baker(D) {
  const { B, cnt, idx, L, T } = D, stamp = new Int32Array(B.length / F), lg = new Map(); let st = 0;
  for (let k = 0; k < L.length / LF; k++) { const o = k * LF, x = L[o], z = L[o + 2], R = L[o + 3]; for (let i = Math.floor((x - R) / LG); i <= Math.floor((x + R) / LG); i++) for (let j = Math.floor((z - R) / LG); j <= Math.floor((z + R) / LG); j++) { const q = i * 4096 + j; (lg.get(q) || lg.set(q, []).get(q)).push(o); } }
  const th = (x, z) => { let u = (x - T.x0) / T.st, w = (z - T.z0) / T.st; if (u < 0 || w < 0 || u >= T.nx - 1 || w >= T.nz - 1) return -1e9; const i = u | 0, j = w | 0, k = i * T.nz + j, h = T.h; u -= i; w -= j; return (h[k] * (1 - w) + h[k + 1] * w) * (1 - u) + (h[k + T.nz] * (1 - w) + h[k + T.nz + 1] * w) * u; };
  function blocked(ox, oy, oz, dx, dy, dz, max) {
    st++; let ix = Math.floor((ox + HALF) / CS), iz = Math.floor((oz + HALF) / CS), t = 0; const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, ax = Math.abs(dx), az = Math.abs(dz), tdx = ax > 1e-9 ? CS / ax : 1e9, tdz = az > 1e-9 ? CS / az : 1e9;
    let tx = ax > 1e-9 ? ((ix + (sx > 0 ? 1 : 0)) * CS - HALF - ox) / dx : 1e9, tz = az > 1e-9 ? ((iz + (sz > 0 ? 1 : 0)) * CS - HALF - oz) / dz : 1e9;
    while (t < max && ix >= 0 && iz >= 0 && ix < GN && iz < GN) {
      const c = ix * GN + iz;
      for (let k = cnt[c], e = cnt[c + 1]; k < e; k++) {
        const n = idx[k]; if (stamp[n] === st) continue; stamp[n] = st; const o = n * F; let t0 = 0, t1 = max, a, b, q;
        if (dy < 1e-9 && dy > -1e-9) { if (oy < B[o + 2] || oy > B[o + 3]) continue; } else { a = (B[o + 2] - oy) / dy; b = (B[o + 3] - oy) / dy; if (a > b) { q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
        const rx = ox - B[o], rz = oz - B[o + 1], cc = B[o + 6], ss = B[o + 7], lx = rx * cc - rz * ss, lz = rx * ss + rz * cc, ux = dx * cc - dz * ss, uz = dx * ss + dz * cc, hx = B[o + 4], hz = B[o + 5];
        if (ux < 1e-9 && ux > -1e-9) { if (lx > hx || lx < -hx) continue; } else { a = (-hx - lx) / ux; b = (hx - lx) / ux; if (a > b) { q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
        if (uz < 1e-9 && uz > -1e-9) { if (lz > hz || lz < -hz) continue; } else { a = (-hz - lz) / uz; b = (hz - lz) / uz; if (a > b) { q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
        const r0 = B[o + 8]; if (r0 < 1e8) { const m = (B[o + 9] - r0) / (hz * 2), f0 = oy - (B[o + 2] + (r0 + B[o + 9]) / 2 + m * lz), fd = dy - m * uz; if (fd < 1e-9 && fd > -1e-9) { if (f0 > 0) continue; } else { const w = -f0 / fd; if (fd < 0) { if (w > t0) t0 = w; } else if (w < t1) t1 = w; if (t0 > t1) continue; } }
        if (t0 > 0 && t0 < max) return true;
      }
      if (tx < tz) { t = tx; tx += tdx; ix += sx; } else { t = tz; tz += tdz; iz += sz; }
    }
    if (T && oy > th(ox, oz)) for (let s = 1.5; s < max; s += 1.5 + s * .08) if (oy + dy * s < th(ox + dx * s, oz + dz * s)) return true;
    return false;
  }
  // P: x,y,z,nx,ny,nz,outdoors per point
  return function run(P, out, from, to) {
    for (let i = from; i < to; i++) {
      const a = i * 7, x = P[a], y = P[a + 1], z = P[a + 2], nx = P[a + 3], ny = P[a + 4], nz = P[a + 5]; let R = 0, G = 0, U = 0, sky = 1;
      const ls = lg.get(Math.floor(x / LG) * 4096 + Math.floor(z / LG));
      if (ls) for (const o of ls) { const dx = L[o] - x, dy = L[o + 1] - y, dz = L[o + 2] - z, r = L[o + 3], d2 = dx * dx + dy * dy + dz * dz; if (d2 > r * r) continue; const d = Math.sqrt(d2) + 1e-4, nl = (dx * nx + dy * ny + dz * nz) / d; let k = nl > 0 ? .3 + .7 * nl : .16; k *= L[o + 4] * 2.3 / (d2 * .62 + 1.2) * (1 - d2 / (r * r)); if (k < .006) continue; if (blocked(x, y, z, dx / d, dy / d, dz / d, d - .15)) k *= .1; R += L[o + 5] * k; G += L[o + 6] * k; U += L[o + 7] * k; }
      if (P[a + 6]) { sky = 0; for (const q of DIRS) { const s = q[0] * nx + q[1] * ny + q[2] * nz < 0 ? -1 : 1, hx = q[0] * s + nx * .35, hy = q[1] * s + ny * .35, hz = q[2] * s + nz * .35, l = Math.sqrt(hx * hx + hy * hy + hz * hz); if (!blocked(x, y, z, hx / l, hy / l, hz / l, 34)) sky += hy > -.1 ? 1 : .35; } sky = Math.min(1, .07 + sky / DIRS.length * 1.15); }
      const j = i * 4; out[j] = Math.min(255, Math.sqrt(R / 14) * 255); out[j + 1] = Math.min(255, Math.sqrt(G / 14) * 255); out[j + 2] = Math.min(255, Math.sqrt(U / 14) * 255); out[j + 3] = sky * 255;
    }
  };
}

// bake every point; resolves to a Uint8Array of 4 bytes each
export async function bakeAll(D, P, progress) {
  const n = P.length / 7, out = new Uint8Array(n * 4), want = Math.min(8, Math.max(1, (navigator.hardwareConcurrency || 4) - 1)), SZ = 4000; let next = 0, done = 0;
  const pool = []; if (n > SZ && typeof Worker !== 'undefined') for (let i = 0; i < want; i++) try { pool.push(new Worker(new URL('./bake.js', import.meta.url), { type: 'module' })); } catch { break; }
  const redo = [];
  if (pool.length) await Promise.all(pool.map((w) => new Promise((ok) => { let job = null; const end = () => { clearTimeout(tm); if (job) redo.push(job); job = null; w.terminate(); ok(); }, give = () => { if (next >= n) return end(); const a = next, b = Math.min(n, a + SZ); next = b; job = [a, b]; const p = P.slice(a * 7, b * 7); w.postMessage({ p }, [p.buffer]); }; let tm = setTimeout(end, 4000); w.onerror = (e) => { e.preventDefault?.(); end(); }; w.onmessage = (e) => { clearTimeout(tm); if (e.data.ready) return give(); out.set(e.data.o, job[0] * 4); done += job[1] - job[0]; job = null; progress(done / n); give(); }; w.postMessage({ init: D }); })));
  if (next < n) redo.push([next, n]);
  if (redo.length) { const run = baker(D); let t0 = performance.now(); for (const [a, b] of redo) for (let i = a; i < b; i += 400) { run(P, out, i, Math.min(b, i + 400)); done += 400; if (performance.now() - t0 > 40) { progress(Math.min(1, done / n)); await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); } } }
  return out;
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { let run; self.onmessage = (e) => { if (e.data.init) { run = baker(e.data.init); self.postMessage({ ready: 1 }); return; } const p = e.data.p, o = new Uint8Array(p.length / 7 * 4); run(p, o, 0, p.length / 7); self.postMessage({ o }, [o.buffer]); }; }
