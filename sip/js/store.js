// App state: local accounts, per-user data, actions and derived stats.
// Everything lives in localStorage for now. `cloud.js` is where a real backend plugs in later.
import { useEffect, useReducer } from '../vendor/preact.js';
import { uid, dayKey, addDays, startOfDay, defaultImperial, hashStr, pick, startOfWeek } from './util.js';
import { effectiveMl } from './hydration.js';
import { ACHIEVEMENTS, AVATAR_COLORS } from './catalog.js';

const K = {
  accounts: 'sip.accounts.v1',
  session: 'sip.session.v1',
  user: (id) => `sip.user.${id}.v1`,
  launches: 'sip.launches',
};

function load(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function save(key, v) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { console.warn('[sip] save failed', e); }
}

/* ---------------- reactive core ---------------- */
let state = {
  account: null,
  data: null,
  now: Date.now(),
  ui: { tab: 'today' },
  install: null, // deferred beforeinstallprompt event
};
const listeners = new Set();
export const getState = () => state;
export function setState(patch) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  listeners.forEach((fn) => fn(state));
}
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function useStore(selector = (s) => s) {
  const [, force] = useReducer((x) => x + 1, 0);
  useEffect(() => subscribe(() => force()), []);
  return selector(state);
}
export function setUI(patch) { setState((s) => ({ ui: { ...s.ui, ...patch } })); }

/** Mutate the signed-in user's data and persist it. */
export function update(fn) {
  if (!state.account) return;
  const data = structuredClone(state.data);
  fn(data);
  save(K.user(state.account.id), data);
  setState({ data });
}

/* ---------------- accounts ---------------- */
const normEmail = (e) => String(e || '').trim().toLowerCase();
export const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e).trim());
export const accountExists = (email) => !!load(K.accounts, {})[normEmail(email)];
export const accountName = (email) => load(K.accounts, {})[normEmail(email)]?.name;

async function hashPassword(password, salt) {
  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 120000, hash: 'SHA-256' }, key, 256);
    return 'p2$' + [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    // Insecure context (plain http on a LAN) — weaker, but still not plaintext.
    let h = salt + password;
    for (let i = 0; i < 2000; i++) h = hashStr(h + i).toString(36) + h.slice(0, 32);
    return 'h1$' + h.slice(0, 48);
  }
}

function makeHandle(name, email) {
  const base = (name || email.split('@')[0]).toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 14) || 'sipper';
  return base + (hashStr(email) % 90 + 10);
}
function makeCode(id) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let h = hashStr(id), s = '';
  for (let i = 0; i < 5; i++) { s += chars[h % chars.length]; h = Math.floor(h / chars.length) + hashStr(s + id); }
  return s;
}

function newUserData(account) {
  const imperial = defaultImperial();
  return {
    v: 1,
    onboarded: false,
    createdAt: Date.now(),
    profile: {
      name: account.name,
      handle: makeHandle(account.name, account.email),
      sex: null, age: 28, heightCm: 172, weightKg: 72,
      wake: '07:00', sleep: '23:00',
      avatar: { color: '#2E8CFF', acc: 'none' },
    },
    answers: {},
    goal: { target: 2500, min: 2050, max: 2950, parts: [], workoutDayExtra: 0, custom: false },
    dayGoals: {},
    logs: [],
    settings: {
      units: imperial ? 'oz' : 'ml',
      heightUnit: imperial ? 'ft' : 'cm',
      weightUnit: imperial ? 'lb' : 'kg',
      theme: 'auto', accent: 'ocean',
      sound: true, haptics: true,
      strictness: 'persistent',
      notifications: false,
      bottle: { cap: 'ocean', liquid: 'water' },
      presets: imperial ? [237, 355, 591] : [150, 250, 500],
    },
    social: { code: makeCode(account.id), friends: [], pending: [], splashes: {}, splashCount: 0, league: { tier: 1, week: dayKey(startOfWeek()), results: [] } },
    achievements: {},
    seen: {},
  };
}

function migrate(data) {
  // Future schema migrations go here.
  data.social ||= { code: makeCode(state.account?.id || uid()), friends: [], pending: [], splashes: {}, splashCount: 0, league: { tier: 1, week: dayKey(startOfWeek()), results: [] } };
  data.seen ||= {};
  data.dayGoals ||= {};
  return data;
}

function enter(account) {
  save(K.session, { id: account.id, email: account.email });
  const data = migrate(load(K.user(account.id), null) || newUserData(account));
  save(K.user(account.id), data);
  setState({ account: { id: account.id, email: account.email, name: account.name, createdAt: account.createdAt }, data, ui: { tab: 'today' } });
}

export async function signUp({ email, name, password }, { commit = true } = {}) {
  const accounts = load(K.accounts, {});
  const e = normEmail(email);
  if (accounts[e]) throw new Error('An account with that email already exists.');
  const salt = uid() + uid();
  const account = { id: uid(), email: e, name: name.trim(), salt, hash: await hashPassword(password, salt), createdAt: Date.now() };
  accounts[e] = account;
  save(K.accounts, accounts);
  if (commit) enter(account);
  return account;
}

export const enterAccount = (account) => enter(account);

export async function signIn({ email, password }, { commit = true } = {}) {
  const accounts = load(K.accounts, {});
  const account = accounts[normEmail(email)];
  if (!account) throw new Error('No account found for that email.');
  const hash = await hashPassword(password, account.salt);
  if (hash !== account.hash) throw new Error('That password isn’t right.');
  if (commit) enter(account);
  return account;
}

export async function resetPassword(email, password) {
  const accounts = load(K.accounts, {});
  const account = accounts[normEmail(email)];
  if (!account) throw new Error('No account found for that email.');
  account.salt = uid() + uid();
  account.hash = await hashPassword(password, account.salt);
  save(K.accounts, accounts);
}

export function restoreSession() {
  const s = load(K.session, null);
  if (!s) return false;
  const account = load(K.accounts, {})[s.email];
  if (!account || account.id !== s.id) return false;
  enter(account);
  return true;
}

export function signOut() {
  try { localStorage.removeItem(K.session); } catch {}
  setState({ account: null, data: null, ui: { tab: 'today' } });
}

export function deleteAccount() {
  const acc = state.account;
  if (!acc) return;
  const accounts = load(K.accounts, {});
  delete accounts[acc.email];
  save(K.accounts, accounts);
  try { localStorage.removeItem(K.user(acc.id)); } catch {}
  signOut();
}

export function bumpLaunches() {
  const n = (load(K.launches, 0) || 0) + 1;
  save(K.launches, n);
  return n;
}

// Keep multiple tabs/windows in sync.
addEventListener('storage', (e) => {
  if (state.account && e.key === K.user(state.account.id) && e.newValue) {
    try { setState({ data: migrate(JSON.parse(e.newValue)) }); } catch {}
  }
});

/* ---------------- drinks ---------------- */
export function addDrink(ml, type = 'water', t = Date.now()) {
  const before = derive(state.data, state.now);
  const log = { id: uid(), t, ml: Math.round(ml), type };
  update((d) => {
    d.logs.push(log);
    d.logs.sort((a, b) => a.t - b.t);
    d.dayGoals[dayKey(new Date(t))] = d.goal.target;
  });
  const after = derive(state.data, Date.now());
  const unlocked = checkAchievements();
  return {
    log,
    goalJustHit: dayKey(new Date(t)) === dayKey() && before.todayMl < state.data.goal.target && after.todayMl >= state.data.goal.target,
    unlocked,
  };
}
export function removeDrink(id) { update((d) => { d.logs = d.logs.filter((l) => l.id !== id); }); }
export function restoreDrink(log) { update((d) => { d.logs.push(log); d.logs.sort((a, b) => a.t - b.t); }); }
export function editDrink(id, patch) { update((d) => { const l = d.logs.find((x) => x.id === id); if (l) Object.assign(l, patch); d.logs.sort((a, b) => a.t - b.t); }); }

export const setProfile = (patch) => update((d) => { Object.assign(d.profile, patch); });
export const setSettings = (patch) => update((d) => { Object.assign(d.settings, patch); });
export const setAnswers = (answers) => update((d) => { d.answers = answers; });
export const setGoal = (goal) => update((d) => { d.goal = { ...d.goal, ...goal }; d.dayGoals[dayKey()] = d.goal.target; });
export const markSeen = (key) => update((d) => { d.seen[key] = Date.now(); });
export const completeOnboarding = () => update((d) => { d.onboarded = true; });

/* ---------------- derived stats ---------------- */
export function totalsByDay(logs) {
  const m = new Map();
  for (const l of logs) {
    const k = dayKey(new Date(l.t));
    m.set(k, (m.get(k) || 0) + effectiveMl(l));
  }
  return m;
}

const cache = new WeakMap();
/** Everything the UI needs, memoized per data object (+ minute). */
export function derive(data, now = Date.now()) {
  if (!data) return null;
  const minute = Math.floor(now / 60000);
  const hit = cache.get(data);
  if (hit && hit.minute === minute) return hit.value;

  const totals = totalsByDay(data.logs);
  const today = dayKey(new Date(now));
  const todayMl = totals.get(today) || 0;
  const goalFor = (k) => data.dayGoals[k] || data.goal.target;
  const todayLogs = data.logs.filter((l) => dayKey(new Date(l.t)) === today);
  const lastDrinkAt = data.logs.length ? data.logs[data.logs.length - 1].t : null;

  // streaks
  let goalDays = 0, bestPct = 0;
  for (const [k, v] of totals) {
    const g = goalFor(k);
    if (v >= g) goalDays++;
    bestPct = Math.max(bestPct, v / g);
  }
  const todayDone = todayMl >= data.goal.target;
  let current = 0;
  let d = todayDone ? new Date(now) : addDays(new Date(now), -1);
  for (;;) {
    const k = dayKey(d);
    if ((totals.get(k) || 0) >= goalFor(k)) { current++; d = addDays(d, -1); } else break;
    if (current > 3650) break;
  }
  // best streak — walk sorted days
  let best = 0, run = 0, prev = null;
  const keys = [...totals.keys()].sort();
  for (const k of keys) {
    const ok = totals.get(k) >= goalFor(k);
    if (!ok) { run = 0; prev = k; continue; }
    const contiguous = prev && dayKey(addDays(startOfDay(new Date(k + 'T12:00')), -1)) === prev;
    run = contiguous && run ? run + 1 : 1;
    prev = k;
    best = Math.max(best, run);
  }
  best = Math.max(best, current);
  const totalMl = [...totals.values()].reduce((a, b) => a + b, 0);
  const streakAtRisk = !todayDone && current > 0;

  const value = { totals, today, todayMl, todayLogs, lastDrinkAt, goalDays, bestPct, streak: current, bestStreak: best, todayDone, totalMl, streakAtRisk, goalFor };
  cache.set(data, { minute, value });
  return value;
}

export function statsCtx() {
  const d = derive(state.data, Date.now());
  return {
    ...d, logs: state.data.logs,
    friends: state.data.social.friends.length,
    splashes: state.data.social.splashCount || 0,
  };
}

/** Award any newly earned achievements. Returns the list of new ones. */
export function checkAchievements() {
  if (!state.data) return [];
  const ctx = statsCtx();
  const fresh = ACHIEVEMENTS.filter((a) => !state.data.achievements[a.id] && a.test(ctx));
  if (fresh.length) update((d) => { for (const a of fresh) d.achievements[a.id] = Date.now(); });
  return fresh;
}

/* ---------------- week helpers ---------------- */
export function weekDays(ref = new Date()) {
  const s = startOfWeek(ref);
  return Array.from({ length: 7 }, (_, i) => addDays(s, i));
}
