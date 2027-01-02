// The CPU plays by the same rules you do: it can only swipe. It reads the star
// ball (a little late), decides where it wants to be, and flicks towards it.
import { ARENA, swipe } from './physics.js';

export const LEVELS = {
  easy:   { label: 'Easy',   speed: 8.2,  every: 0.34, react: 0.34, wobble: 0.50, aim: 1.9 },
  medium: { label: 'Medium', speed: 11.2, every: 0.24, react: 0.20, wobble: 0.26, aim: 1.1 },
  hard:   { label: 'Hard',   speed: 15.0, every: 0.15, react: 0.08, wobble: 0.10, aim: 0.5 },
};

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export function makeBrain(level, side, rnd = Math.random) {
  return { lv: LEVELS[level] || LEVELS.medium, side, rnd, wait: 0.15, push: 0, dx: 0, dz: 0, seen: [], t: 0, stuck: 0, aimX: 0 };
}

// side: +1 defends z = +H, -1 defends z = -H.
export function think(ai, me, star, dt) {
  const { lv, side, rnd } = ai;
  ai.t += dt;
  ai.seen.push([ai.t, star.p[0], star.p[2], star.v[0], star.v[2]]);
  while (ai.seen.length > 2 && ai.seen[1][0] <= ai.t - lv.react) ai.seen.shift();

  // A swipe lands over about a tenth of a second, like a finger does.
  if (ai.push > 0) {
    const f = Math.min(dt, ai.push) / 0.1;
    swipe(me, ai.dx * f, ai.dz * f);
    ai.push -= dt;
  }
  ai.wait -= dt;
  if (ai.wait > 0) return;
  ai.wait = lv.every * (0.75 + rnd() * 0.5);

  const s = ai.seen[0], mx = me.p[0], mz = me.p[2];
  const gap = Math.hypot(s[1] - mx, s[2] - mz);
  const lead = clamp(gap / lv.speed, 0, 0.55);
  const lim = ARENA.W - star.r;
  const bx = clamp(s[1] + s[3] * lead, -lim, lim);
  const bz = clamp(s[2] + s[4] * lead, -ARENA.H - 2, ARENA.H + 2);

  // Aim at a spot in the far goal, and work out which way the ball must go.
  if (rnd() < 0.3) ai.aimX = (rnd() * 2 - 1) * lv.aim;
  let gx = ai.aimX - bx, gz = -side * (ARENA.H + 0.8) - bz;
  let gl = Math.hypot(gx, gz) || 1; gx /= gl; gz /= gl;

  const tx = bx - mx, tz = bz - mz, tl = Math.hypot(tx, tz) || 1;
  const line = (tx * gx + tz * gz) / tl;      // 1 = ball is between me and the goal
  const reach = star.r + me.r;
  let wx, wz, speed = lv.speed, shoot = false;

  const threat = bz * side > 4 && star.v[2] * side > 1.5;
  if (line > 0.72) {
    // Lined up: drive straight through the ball.
    const k = reach * 0.75;
    wx = bx - gx * k * (1 - line) * 3 - mx; wz = bz - gz * k * (1 - line) * 3 - mz;
    speed *= 1.45;
    shoot = true;
  } else if (threat && mz * side < bz * side) {
    // Caught upfield: sprint for the goal mouth, passing beside the ball.
    const off = (mx >= bx ? 1 : -1) * reach * 1.5;
    wx = clamp(bx + off, -lim, lim) - mx; wz = bz + side * reach * 1.6 - mz;
    speed *= 1.15;
  } else {
    // Circle round to get behind it without knocking it the wrong way.
    const px = -gz, pz = gx;
    const at = (mx - bx) * px + (mz - bz) * pz;
    const turn = at >= 0 ? 1 : -1;
    const wide = line < 0 ? reach * 1.35 : reach * 0.5;
    wx = clamp(bx - gx * reach * 1.5 + px * turn * wide, -ARENA.W + 0.8, ARENA.W - 0.8) - mx;
    wz = bz - gz * reach * 1.5 + pz * turn * wide - mz;
  }

  // Wedged against a wall with it? Pop off and come again.
  const slow = Math.hypot(star.v[0], star.v[2]) < 1.2 && gap < reach + 0.5;
  ai.stuck = slow ? ai.stuck + lv.every : 0;
  if (ai.stuck > 1.2) { wx = -mx; wz = side * 4 - mz; if (ai.stuck > 1.9) ai.stuck = 0; }

  const wl = Math.hypot(wx, wz) || 1;
  const go = shoot ? speed : Math.min(speed, 3 + wl * 4);
  const a = (rnd() - 0.5) * 2 * lv.wobble;
  const c = Math.cos(a), n = Math.sin(a);
  const ux = (wx * c - wz * n) / wl, uz = (wx * n + wz * c) / wl;
  let dx = ux * go - me.v[0], dz = uz * go - me.v[2];
  const dl = Math.hypot(dx, dz), max = lv.speed * (shoot ? 1 : 0.7);
  if (dl > max) { dx *= max / dl; dz *= max / dl; }
  ai.dx = dx; ai.dz = dz; ai.push = 0.1;
}
