import { Vector3, Quaternion } from './three.js';

export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

/** Seedable RNG so sims are reproducible in tests. */
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  const f = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => a + Math.floor(f() * (b - a + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  return f;
}

/** Remove the component of v along unit n (in place). */
export const flatten = (v, n) => v.addScaledVector(n, -v.dot(n));

/** Any unit vector perpendicular to n. */
export function perp(n, out = V()) {
  out.set(0, 0, 1);
  if (Math.abs(n.z) > 0.9) out.set(1, 0, 0);
  return flatten(out, n).normalize();
}

const _q = new Quaternion();
/** Carry a tangent vector from surface normal a to surface normal b. */
export function transport(v, a, b) {
  _q.setFromUnitVectors(a, b);
  return v.applyQuaternion(_q);
}

/** Rotate unit vector a toward unit b by fraction t, safe for opposite vectors. */
export function turnToward(a, b, t) {
  const d = a.dot(b);
  if (d < -0.995) a.add(perp(a, _p).multiplyScalar(0.2)).normalize();
  return a.lerp(b, t).normalize();
}
const _p = V();
