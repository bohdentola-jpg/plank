// Ball physics for the arena. Pure logic (no three.js) so matches can be
// simulated headlessly — see tools/sim.mjs.
//
// World axes: +y up. The blue goal is at z = +H, the red goal at z = -H.

export const ARENA = {
  W: 9,          // half width, wall to wall
  H: 18,         // half length, goal line to goal line
  CUT_X: 4.9,    // the long corner cuts run from (CUT_X, H) …
  CUT_Z: 11.5,   // … to (W, CUT_Z)
  RAMP: 1.45,    // radius of the quarter-pipe where floor meets wall
  TOP: 1.55,     // height of the solid wall (ropes above)
  GOAL: 3.2,     // goal half width
  BAR: 3.7,      // underside of the crossbar
  POCKET: 4.8,   // depth of the scoop behind the goal line
  SCOOP: 1.5,    // radius of the scoop's curved base
};

export const GRAVITY = 24;
export const PLAYER_R = 0.58;
export const STAR_R = 1.05;

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

// Corner-cut plane: outward normal (CX, CZ) and offset.
const cdx = ARENA.W - ARENA.CUT_X, cdz = ARENA.H - ARENA.CUT_Z;
const cl = Math.hypot(cdx, cdz);
export const CUT_NX = cdz / cl, CUT_NZ = cdx / cl;
export const CUT_C = CUT_NX * ARENA.W + CUT_NZ * ARENA.CUT_Z;

// The end-wall ramp flattens out as it reaches the goal mouth.
export const rampAt = (x) => ARENA.RAMP * smooth((Math.abs(x) - ARENA.GOAL) / 1.5);
export const scoopAt = (depth) => ARENA.SCOOP * smooth(depth / 1.6);

export function makeBody({ r, a = r, mass = 1, bounce = 0.45, drag = 0.45 }) {
  // `a` is the half-length along the body's local x axis; r the other two.
  const rm = (a + 2 * r) / 3;
  return {
    p: [0, r, 0], v: [0, 0, 0], w: [0, 0, 0], q: [0, 0, 0, 1],
    r, a, rm, mass, inv: 1 / mass, invI: 1 / (0.4 * mass * rm * rm),
    bounce, drag, grounded: false, hit: 0,
  };
}

// Body x-axis in world space.
function axis(b) {
  const [x, y, z, w] = b.q;
  return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)];
}

// How far the ball extends from its centre towards direction n, and where that
// contact point is. This is what makes a football wobble and hop as it rolls.
function support(b, nx, ny, nz, out) {
  if (b.a === b.r) { out[0] = nx * b.r; out[1] = ny * b.r; out[2] = nz * b.r; return b.r; }
  const ax = axis(b), c = ax[0] * nx + ax[1] * ny + ax[2] * nz;
  const r2 = b.r * b.r, k = (b.a * b.a - r2) * c;
  const h = Math.sqrt(r2 + k * c);
  out[0] = (nx * r2 + ax[0] * k) / h;
  out[1] = (ny * r2 + ax[1] * k) / h;
  out[2] = (nz * r2 + ax[2] * k) / h;
  return h;
}

const sp = [0, 0, 0];

// Resolve one surface contact. n points away from the surface; dist is the
// centre-to-surface distance along n.
function contact(b, nx, ny, nz, dist, dt, world) {
  const ext = support(b, -nx, -ny, -nz, sp);
  const pen = ext - dist;
  if (pen < -0.015) return;
  if (ny > 0.35) b.grounded = true;
  if (pen <= 0) return;
  const push = pen > 0.25 ? 0.25 : pen;
  b.p[0] += nx * push; b.p[1] += ny * push; b.p[2] += nz * push;

  const rx = sp[0], ry = sp[1], rz = sp[2], v = b.v, w = b.w;
  let ux = v[0] + w[1] * rz - w[2] * ry;
  let uy = v[1] + w[2] * rx - w[0] * rz;
  let uz = v[2] + w[0] * ry - w[1] * rx;
  const un = ux * nx + uy * ny + uz * nz;
  if (un >= 0) return;

  const cx = ry * nz - rz * ny, cy = rz * nx - rx * nz, cz = rx * ny - ry * nx;
  const kn = b.inv + (cx * cx + cy * cy + cz * cz) * b.invI;
  const e = un < -1.6 ? b.bounce : 0;
  const jn = -(1 + e) * un / kn;
  apply(b, nx * jn, ny * jn, nz * jn, rx, ry, rz);
  if (-un > 3 && world) world.events.push({ type: 'wall', body: b, speed: -un });

  // Friction at the contact turns spin into travel (and back).
  ux = v[0] + w[1] * rz - w[2] * ry;
  uy = v[1] + w[2] * rx - w[0] * rz;
  uz = v[2] + w[0] * ry - w[1] * rx;
  const un2 = ux * nx + uy * ny + uz * nz;
  ux -= un2 * nx; uy -= un2 * ny; uz -= un2 * nz;
  const ut = Math.hypot(ux, uy, uz);
  if (ut < 1e-6) return;
  const tx = ux / ut, ty = uy / ut, tz = uz / ut;
  const dx = ry * tz - rz * ty, dy = rz * tx - rx * tz, dz = rx * ty - ry * tx;
  const kt = b.inv + (dx * dx + dy * dy + dz * dz) * b.invI;
  const jt = Math.min(ut / kt, 1.15 * Math.max(jn, GRAVITY * dt * b.mass * Math.max(0, ny)));
  apply(b, -tx * jt, -ty * jt, -tz * jt, rx, ry, rz);
}

function apply(b, jx, jy, jz, rx, ry, rz) {
  b.v[0] += jx * b.inv; b.v[1] += jy * b.inv; b.v[2] += jz * b.inv;
  b.w[0] += (ry * jz - rz * jy) * b.invI;
  b.w[1] += (rz * jx - rx * jz) * b.invI;
  b.w[2] += (rx * jy - ry * jx) * b.invI;
}

// Wall with outward horizontal normal (ox, oz), dw metres away, whose base is a
// quarter-pipe of radius R.
function rampWall(b, ox, oz, dw, R, dt, world) {
  const y = b.p[1];
  if (dw >= R && dw > b.a) return;
  if (dw < R && y < R) {
    const s = R - dw, t = R - y, L = Math.hypot(s, t) || 1e-6;
    contact(b, -ox * s / L, t / L, -oz * s / L, R - L, dt, world);
  } else contact(b, -ox, 0, -oz, dw, dt, world);
}

function edge(b, dx, dy, dz, dt, world) {
  const d = Math.hypot(dx, dy, dz);
  if (d > b.a || d < 1e-5) return;
  contact(b, dx / d, dy / d, dz / d, d, dt, world);
}

function collideArena(b, dt, world) {
  const A = ARENA, p = b.p;
  contact(b, 0, 1, 0, p[1], dt, world);

  const sx = p[0] < 0 ? -1 : 1, sz = p[2] < 0 ? -1 : 1;
  const x = Math.abs(p[0]), z = Math.abs(p[2]);

  if (z <= A.H) {
    rampWall(b, sx, 0, A.W - x, A.RAMP, dt, world);
    rampWall(b, sx * CUT_NX, sz * CUT_NZ, CUT_C - CUT_NX * x - CUT_NZ * z, A.RAMP, dt, world);
    const dw = A.H - z;
    if (dw < 2.2) {
      if (x >= A.GOAL) rampWall(b, 0, sz, dw, rampAt(x), dt, world);
      else if (p[1] >= A.BAR) contact(b, 0, 0, -sz, dw, dt, world);
      else {
        edge(b, sx * (x - A.GOAL), 0, sz * -dw, dt, world);          // post
        edge(b, 0, p[1] - A.BAR, sz * -dw, dt, world);               // crossbar
      }
    }
    return;
  }

  // Inside the goal: straight sides, then a half-round back.
  const depth = z - A.H, G = A.GOAL, back = A.POCKET - G, R = scoopAt(depth);
  if (depth <= back) rampWall(b, sx, 0, G - x, R, dt, world);
  else {
    const qz = depth - back, L = Math.hypot(x, qz) || 1e-6;
    rampWall(b, sx * x / L, sz * qz / L, G - L, R, dt, world);
  }
  contact(b, 0, -1, 0, A.BAR - p[1], dt, world);
}

function collidePair(a, b, world) {
  let nx = b.p[0] - a.p[0], ny = b.p[1] - a.p[1], nz = b.p[2] - a.p[2];
  const d = Math.hypot(nx, ny, nz) || 1e-6;
  if (d > a.a + b.a) return;
  nx /= d; ny /= d; nz /= d;
  const ra = [0, 0, 0], rb = [0, 0, 0];
  const ea = support(a, nx, ny, nz, ra), eb = support(b, -nx, -ny, -nz, rb);
  const pen = ea + eb - d;
  if (pen <= 0) return;
  const tot = a.inv + b.inv;
  for (let i = 0; i < 3; i++) {
    const n = i === 0 ? nx : i === 1 ? ny : nz;
    a.p[i] -= n * pen * a.inv / tot; b.p[i] += n * pen * b.inv / tot;
  }
  // The balls differ in size, so contacts tilt upwards. Flatten that so hits
  // drive the star ball along the floor instead of over everyone's heads.
  ny *= 0.45;
  const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
  const un = (b.v[0] - a.v[0]) * nx + (b.v[1] - a.v[1]) * ny + (b.v[2] - a.v[2]) * nz;
  if (un >= 0) return;
  const j = -(1 + (un < -1 ? 0.85 : 0)) * un / tot;
  a.v[0] -= nx * j * a.inv; a.v[1] -= ny * j * a.inv; a.v[2] -= nz * j * a.inv;
  b.v[0] += nx * j * b.inv; b.v[1] += ny * j * b.inv; b.v[2] += nz * j * b.inv;
  // A little english off the contact so struck balls come away spinning.
  const s = 0.35 * -un;
  b.w[0] += nz * s; b.w[2] -= nx * s;
  if (-un > 1.5) {
    world.events.push({
      type: 'hit', a, b, speed: -un,
      at: [a.p[0] + nx * ea, a.p[1] + ny * ea, a.p[2] + nz * ea],
    });
  }
}

function integrate(b, dt) {
  const { p, v, w, q } = b;
  v[1] -= GRAVITY * dt;
  const ld = Math.exp(-(b.grounded ? b.drag : 0.08) * dt);
  const ad = Math.exp(-(b.grounded ? b.drag : 0.25) * dt);
  for (let i = 0; i < 3; i++) { if (i !== 1) v[i] *= ld; w[i] *= ad; }
  const sp2 = Math.hypot(v[0], v[1], v[2]);
  if (sp2 > 32) for (let i = 0; i < 3; i++) v[i] *= 32 / sp2;
  const wl = Math.hypot(w[0], w[1], w[2]);
  if (wl > 55) for (let i = 0; i < 3; i++) w[i] *= 55 / wl;
  for (let i = 0; i < 3; i++) p[i] += v[i] * dt;
  const hx = w[0] * dt / 2, hy = w[1] * dt / 2, hz = w[2] * dt / 2;
  const [x, y, z, s] = q;
  q[0] = x + hx * s + hy * z - hz * y;
  q[1] = y + hy * s + hz * x - hx * z;
  q[2] = z + hz * s + hx * y - hy * x;
  q[3] = s - hx * x - hy * y - hz * z;
  const l = Math.hypot(q[0], q[1], q[2], q[3]);
  for (let i = 0; i < 4; i++) q[i] /= l;
}

export const TOP_SPEED = 17;

// One swipe's worth of push. (dx, dz) is the change in velocity being asked
// for. Most of it goes in as spin, which the floor then converts to travel.
export function swipe(b, dx, dz) {
  const want = Math.hypot(dx, dz);
  if (want < 1e-5) return;
  const ux = dx / want, uz = dz / want;
  const along = b.v[0] * ux + b.v[2] * uz;
  const room = clamp((TOP_SPEED - along) / 5, 0, 1);
  const k = room * (b.grounded ? 0.75 : 0.35);
  b.v[0] += dx * k; b.v[2] += dz * k;
  // Spin for rolling along u is (up × u) / r.
  const spin = room * 1.5 / b.rm;
  b.w[0] += dz * spin; b.w[2] -= dx * spin;
}

const SUB = 1 / 240;

export function step(world, dt) {
  const n = Math.max(1, Math.round(dt / SUB)), h = dt / n, B = world.bodies;
  for (let s = 0; s < n; s++) {
    for (const b of B) { integrate(b, h); b.grounded = false; }
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) collidePair(B[i], B[j], world);
    for (const b of B) collideArena(b, h, world);
  }
}
