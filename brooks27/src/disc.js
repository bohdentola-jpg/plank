// Disc flight. Units: yards, seconds. Lift/drag follow measured frisbee
// coefficients (Hummel 2003): CL = .15 + 1.4a, CD = .08 + 2.72(a + 4deg)^2.
export const G = 10.72;
const K = 0.178, A0 = 0.0698;

/** f: {x,y,z,vx,vy,vz, az, np (nose pitch), bk (bank, + = right edge down), spin (+1/-1), ham} */
export function normalOf(f, o = [0, 0, 0]) {
  const Fx = Math.sin(f.az), Fz = Math.cos(f.az), cn = Math.cos(f.np), sn = Math.sin(f.np), cb = Math.cos(f.bk), sb = Math.sin(f.bk);
  o[0] = -sn * Fx * cb - Fz * sb; o[1] = cn * cb; o[2] = -sn * Fz * cb + Fx * sb; return o;
}
const N = [0, 0, 0];
export function stepDisc(f, dt, wx = 0, wz = 0) {
  if (f.ham) {
    f.ft = (f.ft || 0) + dt; const v = Math.hypot(f.vx, f.vy, f.vz), k = 0.0125 * v; const Fx = Math.sin(f.az), Fz = Math.cos(f.az);
    const lat = f.spin * 1.9 * Math.min(1, f.ft); // hammers drift toward the throwing-hand side as they flatten
    f.vx += (-k * f.vx - Fz * -lat + wx * .05) * dt; f.vz += (-k * f.vz + Fx * -lat + wz * .05) * dt; f.vy += (-G * .8 - k * f.vy * .5) * dt;
    f.bk = f.spin * (-1.35 - Math.min(1.5, f.ft * 1.1));
  } else {
    const ax = f.vx - wx, az = f.vz - wz, ay = f.vy, v2 = ax * ax + ay * ay + az * az, v = Math.sqrt(v2) || 1e-6;
    normalOf(f, N); const vn = (ax * N[0] + ay * N[1] + az * N[2]) / v; const a = -Math.asin(Math.max(-1, Math.min(1, vn)));
    const as = Math.max(-.6, Math.min(.6, a)); const CL = .15 + 1.4 * as, CD = .08 + 2.72 * (as + A0) ** 2;
    let lx = N[0] - vn * ax / v, ly = N[1] - vn * ay / v, lz = N[2] - vn * az / v; const l = Math.hypot(lx, ly, lz) || 1; const L = K * v2 * CL / l, D = K * v * CD;
    f.vx += (lx * L - ax * D) * dt; f.vy += (ly * L - ay * D - G) * dt; f.vz += (lz * L - az * D) * dt;
    f.bk += f.spin * .30 * (v / 15 - 1) * dt * (v < 15 ? 1 : .45);   // turn when fast, fade when slow
  }
  f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
}

export function launch(from, az, speed, elev, bank, spin, ham) {
  const c = Math.cos(elev) * speed;
  return { x: from.x, y: from.y, z: from.z, vx: Math.sin(az) * c, vy: Math.sin(elev) * speed, vz: Math.cos(az) * c, az, np: elev * .72 + .045, bk: ham ? -1.35 * spin : bank, spin, ham: !!ham, ft: 0 };
}
/** Find launch parameters that drop the disc to height yc at (tx,tz). */
export function solve(from, tx, tz, { loft = .4, bank = 0, spin = 1, ham = false, yc = .95, vmax = 31, wx = 0, wz = 0 } = {}) {
  const dx = tx - from.x, dz = tz - from.z, d = Math.max(1.5, Math.hypot(dx, dz)), az0 = Math.atan2(dx, dz);
  const elev = ham ? .55 - Math.min(.12, d * .002) : .035 + loft * .20 + Math.min(.10, d * .0016) + Math.max(0, 1.2 - from.y) * .05;
  let az = az0 - (ham ? 0 : 0), lo = 5, hi = vmax, sp = ham ? Math.sqrt(d * G * .9) * 1.05 : Math.min(vmax, 8 + d * .36), best = null, bestE = 1e9, t = 0;
  for (let it = 0; it < 13; it++) {
    const f = launch(from, az, sp, elev, bank, spin, ham); let k = 0, r = 0;
    for (; k < 300; k++) { stepDisc(f, 1 / 40, wx, wz); if (f.y <= yc && f.vy < 0) break; r = Math.hypot(f.x - from.x, f.z - from.z); if (r > d * 1.7 + 6) break; }
    r = Math.hypot(f.x - from.x, f.z - from.z); const a = Math.atan2(f.x - from.x, f.z - from.z); let ea = az0 - a; ea = Math.atan2(Math.sin(ea), Math.cos(ea));
    const e = Math.hypot(f.x - tx, f.z - tz); if (e < bestE) { bestE = e; t = (k + 1) / 40; best = { az, sp, elev, t, e, bank, spin, ham, loft }; }
    if (e < .35) break;
    az += ea * .9; if (r < d) lo = sp; else hi = sp;
    const g = sp * Math.pow(d / Math.max(1, r), ham ? .5 : .62); sp = g > lo && g < hi ? g : (lo + hi) / 2;
    if (hi - lo < .02) break;
  }
  return best;
}
/** Quick time-of-flight estimate used by AI. */
const TOF = {};
export function tof(d, loft, ham = false) {
  const key = ham ? 'h' : loft < .25 ? 0 : loft < .6 ? 1 : 2; if (!TOF[key]) { TOF[key] = []; for (let i = 0; i <= 18; i++) { const s = solve({ x: 0, y: 1.2, z: 0 }, 0, 2 + i * 5, { loft: [.1, .4, .8][key] ?? .4, ham, vmax: 40 }); TOF[key].push(s.t); } }
  const u = Math.max(0, Math.min(17.99, (d - 2) / 5)), i = Math.floor(u); return TOF[key][i] + (TOF[key][i + 1] - TOF[key][i]) * (u - i);
}
