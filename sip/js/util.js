// Small shared helpers: dates, units, formatting, seeded randomness.

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const round50 = (ml) => Math.round(ml / 50) * 50;
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/* ---------------- dates ---------------- */
const pad = (n) => String(n).padStart(2, '0');
export function dayKey(d = new Date()) {
  const x = d instanceof Date ? d : new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}
export function fromDayKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
export function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
/** Monday-based week start. */
export function startOfWeek(d = new Date()) {
  const x = startOfDay(d);
  const dow = (x.getDay() + 6) % 7;
  return addDays(x, -dow);
}
export function minutesOfDay(d = new Date()) {
  return d.getHours() * 60 + d.getMinutes();
}
/** "07:30" -> 450 */
export function parseHM(s) {
  const [h, m] = String(s || '0:0').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}
export function fmtHM(mins, h12 = uses12h()) {
  mins = ((mins % 1440) + 1440) % 1440;
  const h = Math.floor(mins / 60), m = mins % 60;
  if (!h12) return `${pad(h)}:${pad(m)}`;
  const hh = h % 12 || 12;
  return `${hh}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
}
export function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
export function uses12h() {
  try {
    return new Intl.DateTimeFormat([], { hour: 'numeric' }).resolvedOptions().hour12 !== false;
  } catch { return true; }
}
export function weekdayShort(d) {
  return d.toLocaleDateString([], { weekday: 'short' });
}
export function relTime(ts, now = Date.now()) {
  const s = Math.round((now - ts) / 1000);
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}
export function partOfDay(d = new Date()) {
  const h = d.getHours();
  if (h < 5) return 'night';
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  if (h < 21) return 'evening';
  return 'night';
}

/* ---------------- units ---------------- */
export const ML_PER_OZ = 29.5735;
export function defaultImperial() {
  const loc = (navigator.language || 'en-US');
  return /^en-(US|LR)|^my/i.test(loc);
}
/** Format a volume. unit: 'ml' | 'oz'. */
export function fmtVol(ml, unit = 'ml', { short = false, liters = true } = {}) {
  if (unit === 'oz') {
    const oz = ml / ML_PER_OZ;
    const v = oz >= 20 ? Math.round(oz) : Math.round(oz * 10) / 10;
    return `${v.toLocaleString()}${short ? '' : ' oz'}`;
  }
  if (liters && ml >= 1000) {
    const l = ml / 1000;
    return `${(Math.round(l * 100) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}${short ? '' : ' L'}`;
  }
  return `${Math.round(ml).toLocaleString()}${short ? '' : ' ml'}`;
}
/** Number + unit split, for big display numbers. */
export function volParts(ml, unit = 'ml') {
  if (unit === 'oz') return { num: Math.round(ml / ML_PER_OZ), unit: 'oz' };
  return { num: Math.round(ml), unit: 'ml' };
}
export const cmToFtIn = (cm) => {
  const totalIn = cm / 2.54;
  let ft = Math.floor(totalIn / 12);
  let inch = Math.round(totalIn - ft * 12);
  if (inch === 12) { ft += 1; inch = 0; }
  return { ft, inch };
};
export const kgToLb = (kg) => kg * 2.20462;
export const lbToKg = (lb) => lb / 2.20462;

/* ---------------- seeded randomness ---------------- */
export function hashStr(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}
export function rng(seed) {
  let a = typeof seed === 'string' ? hashStr(seed) : seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length) % arr.length];

/* ---------------- platform ---------------- */
export const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function download(filename, content, type = 'text/plain') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
}

export function cx(...parts) {
  return parts.filter(Boolean).join(' ');
}
