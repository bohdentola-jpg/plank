// The hydration model: how much you need, how you're pacing, and how Dewey feels about it.
import { clamp, round50, parseHM, minutesOfDay } from './util.js';

/* Drink types. `factor` = how much of the volume counts toward hydration. */
export const DRINKS = {
  water:     { label: 'Water',      factor: 1.0,  color: '#3FB8FF', icon: 'water' },
  sparkling: { label: 'Sparkling',  factor: 1.0,  color: '#7FD8FF', icon: 'sparkling' },
  tea:       { label: 'Tea',        factor: 0.9,  color: '#C9A15A', icon: 'tea' },
  coffee:    { label: 'Coffee',     factor: 0.8,  color: '#8B5E3C', icon: 'coffee' },
  milk:      { label: 'Milk',       factor: 0.9,  color: '#E9E4DA', icon: 'milk' },
  juice:     { label: 'Juice',      factor: 0.85, color: '#FFB547', icon: 'juice' },
  sports:    { label: 'Electrolyte', factor: 1.05, color: '#5BE3A8', icon: 'sports' },
};
export const effectiveMl = (log) => Math.round(log.ml * (DRINKS[log.type]?.factor ?? 1));

/* ---------------- the quiz ---------------- */
// Each question: id, title, sub, options [{id, label, sub, icon}], multi?, showIf(answers)
export const QUIZ = [
  {
    id: 'job', title: 'What does a normal day look like?', sub: 'Your work or school routine.',
    options: [
      { id: 'desk', label: 'Mostly at a desk', sub: 'Office, school, gaming', icon: 'desk' },
      { id: 'feet', label: 'On my feet', sub: 'Retail, teaching, nursing', icon: 'walk' },
      { id: 'physical', label: 'Physical work', sub: 'Trades, outdoors, warehouse', icon: 'hammer' },
    ],
  },
  {
    id: 'workoutFreq', title: 'How often do you work out?', sub: 'Anything that makes you sweat counts.',
    options: [
      { id: 'rarely', label: 'Rarely', sub: 'Couch is cardio', icon: 'couch' },
      { id: 'some', label: '1–2× a week', sub: 'Weekend warrior', icon: 'bike' },
      { id: 'often', label: '3–4× a week', sub: 'Pretty consistent', icon: 'run' },
      { id: 'daily', label: '5+ times a week', sub: 'Gym is home', icon: 'dumbbell' },
    ],
  },
  {
    id: 'workoutIntensity', title: 'How intense are your workouts?', sub: 'Think about how much you sweat.',
    showIf: (a) => a.workoutFreq && a.workoutFreq !== 'rarely',
    options: [
      { id: 'light', label: 'Light', sub: 'Walks, yoga, stretching', icon: 'leaf' },
      { id: 'moderate', label: 'Moderate', sub: 'Jogging, lifting, cycling', icon: 'run' },
      { id: 'intense', label: 'Intense', sub: 'HIIT, sports, drenched shirts', icon: 'flame' },
    ],
  },
  {
    id: 'workoutMinutes', title: 'How long is a typical session?', sub: '',
    showIf: (a) => a.workoutFreq && a.workoutFreq !== 'rarely',
    options: [
      { id: 30, label: '~30 min', icon: 'timer' },
      { id: 45, label: '~45 min', icon: 'timer' },
      { id: 60, label: '~1 hour', icon: 'timer' },
      { id: 90, label: '90 min +', icon: 'timer' },
    ],
  },
  {
    id: 'climate', title: 'What’s the weather like where you are?', sub: 'Heat and humidity make you lose more.',
    options: [
      { id: 'cool', label: 'Cool', sub: 'Hoodie season', icon: 'snow' },
      { id: 'mild', label: 'Mild', sub: 'Pretty comfortable', icon: 'cloudsun' },
      { id: 'hot', label: 'Hot & dry', sub: 'Sun’s out', icon: 'sun' },
      { id: 'humid', label: 'Hot & humid', sub: 'Air you can wear', icon: 'humid' },
    ],
  },
  {
    id: 'diet', title: 'What does your plate usually look like?', sub: 'Pick all that apply.', multi: true,
    options: [
      { id: 'produce', label: 'Lots of fruit & veggies', sub: 'Food that hydrates you back', icon: 'apple' },
      { id: 'balanced', label: 'Pretty balanced', icon: 'plate' },
      { id: 'salty', label: 'Salty or takeout-heavy', sub: 'Chips, ramen, fast food', icon: 'salt' },
      { id: 'protein', label: 'High protein', sub: 'Shakes, chicken, eggs', icon: 'egg' },
    ],
  },
  {
    id: 'caffeine', title: 'Coffee, tea, or energy drinks per day?', sub: '',
    options: [
      { id: 0, label: 'None', icon: 'zero' },
      { id: 1, label: '1–2 cups', icon: 'coffee' },
      { id: 3, label: '3–4 cups', icon: 'coffee' },
      { id: 5, label: '5+ cups', sub: 'Vibrating slightly', icon: 'bolt' },
    ],
  },
  {
    id: 'alcohol', title: 'How often do you drink alcohol?', sub: 'No judgement. Dewey just needs to know.',
    options: [
      { id: 'never', label: 'Never or rarely', icon: 'zero' },
      { id: 'weekly', label: 'A few drinks a week', icon: 'cheers' },
      { id: 'often', label: 'Most days', icon: 'cheers' },
    ],
  },
  {
    id: 'special', title: 'Anything else Dewey should know?', sub: 'These change how much you need.',
    options: [
      { id: 'none', label: 'Nope, all good', icon: 'check' },
      { id: 'pregnant', label: 'Pregnant', icon: 'heart' },
      { id: 'nursing', label: 'Breastfeeding', icon: 'heart' },
      { id: 'sick', label: 'Recovering from being sick', icon: 'thermo' },
    ],
  },
];

/**
 * Daily need in ml. Blends a weight-based estimate (~33 ml/kg) with a body-surface-area
 * estimate (~1.5 L/m²), then layers routine adjustments on top.
 * Not medical advice — but grounded in common sports-medicine rules of thumb.
 */
export function computeNeeds(p, a = {}) {
  const w = clamp(p.weightKg || 70, 30, 250);
  const h = clamp(p.heightCm || 170, 120, 230);
  const bsa = Math.sqrt((h * w) / 3600);
  let base = 0.5 * (w * 33) + 0.5 * (bsa * 1500);
  if (p.age >= 65) base *= 0.95;
  else if (p.age && p.age < 18) base *= 0.92;

  const parts = [{ id: 'body', label: 'Your body', ml: base, icon: 'body' }];

  const sessions = { rarely: 0, some: 1.5, often: 3.5, daily: 5.5 }[a.workoutFreq] ?? 0;
  const rate = { light: 6, moderate: 10, intense: 14 }[a.workoutIntensity] ?? 9; // ml per minute
  const minutes = Number(a.workoutMinutes) || 45;
  const perSession = sessions ? round50(rate * minutes) : 0;
  const workoutDaily = sessions ? (sessions * perSession) / 7 : 0;
  if (workoutDaily) parts.push({ id: 'workout', label: 'Workouts', ml: workoutDaily, icon: 'run' });

  const job = { desk: 0, feet: 250, physical: 600 }[a.job] ?? 0;
  if (job) parts.push({ id: 'job', label: a.job === 'physical' ? 'Physical work' : 'On your feet', ml: job, icon: 'walk' });

  const climatePct = { cool: -0.04, mild: 0, hot: 0.12, humid: 0.18 }[a.climate] ?? 0;
  const climate = base * climatePct;
  if (climate) parts.push({ id: 'climate', label: climatePct > 0 ? 'Heat' : 'Cool climate', ml: climate, icon: climatePct > 0 ? 'sun' : 'snow' });

  const diet = new Set(a.diet || []);
  let dietMl = 0;
  if (diet.has('produce')) dietMl -= 150;
  if (diet.has('salty')) dietMl += 250;
  if (diet.has('protein')) dietMl += 200;
  if (dietMl) parts.push({ id: 'diet', label: dietMl < 0 ? 'Water-rich food' : 'Salt & protein', ml: dietMl, icon: dietMl < 0 ? 'apple' : 'salt' });

  const caff = { 0: 0, 1: 0, 3: 150, 5: 300 }[a.caffeine] ?? 0;
  if (caff) parts.push({ id: 'caffeine', label: 'Caffeine', ml: caff, icon: 'coffee' });

  const alc = { never: 0, weekly: 100, often: 250 }[a.alcohol] ?? 0;
  if (alc) parts.push({ id: 'alcohol', label: 'Alcohol', ml: alc, icon: 'cheers' });

  const special = { pregnant: 300, nursing: 700, sick: 400 }[a.special] ?? 0;
  if (special) parts.push({ id: 'special', label: { pregnant: 'Pregnancy', nursing: 'Breastfeeding', sick: 'Recovery' }[a.special], ml: special, icon: 'heart' });

  const raw = parts.reduce((s, x) => s + x.ml, 0);
  const target = clamp(round50(raw), 1500, 4500);
  const min = clamp(round50(target * 0.82), 1200, target - 200);
  const max = clamp(round50(target * 1.18 + workoutDaily * 0.4), target + 250, 5200);
  return {
    target, min, max,
    workoutDayExtra: perSession,
    parts: parts.map((x) => ({ ...x, ml: Math.round(x.ml) })),
  };
}

/* ---------------- pace & mood ---------------- */
/** Fraction (0..1) of today's goal you "should" have had by now. Aims to finish an hour before bed. */
export function expectedFraction(profile, now = new Date()) {
  const wake = parseHM(profile.wake || '07:00');
  let sleep = parseHM(profile.sleep || '23:00');
  if (sleep <= wake) sleep += 1440;
  let t = minutesOfDay(now);
  if (t < wake && t + 1440 < sleep) t += 1440; // after midnight but before bedtime
  const end = sleep - 60;
  if (t <= wake) return 0;
  if (t >= end) return 1;
  const f = (t - wake) / (end - wake);
  // Slightly front-loaded: a little extra in the morning.
  return clamp(f * 0.85 + (1 - Math.pow(1 - f, 2)) * 0.15, 0, 1);
}
export function isSleepTime(profile, now = new Date()) {
  const wake = parseHM(profile.wake || '07:00');
  const sleep = parseHM(profile.sleep || '23:00');
  const t = minutesOfDay(now);
  return sleep > wake ? (t >= sleep || t < wake) : (t >= sleep && t < wake);
}

/**
 * The status that drives Dewey, the pace chip and notifications.
 * mood: ecstatic | happy | content | worried | angry | furious | sleepy
 */
export function hydrationStatus({ intake, goal, profile, lastDrinkAt, now = new Date() }) {
  const target = goal.target;
  const f = expectedFraction(profile, now);
  const expected = target * f;
  const behind = Math.max(0, Math.round(expected - intake));
  const ahead = Math.max(0, Math.round(intake - expected));
  const gapMin = lastDrinkAt ? (now - lastDrinkAt) / 60000 : Infinity;
  const asleep = isSleepTime(profile, now);
  const pct = target ? intake / target : 0;
  let mood;
  if (pct >= 1) mood = 'ecstatic';
  else if (asleep) mood = 'sleepy';
  else if (behind <= 0) mood = 'happy';
  else if (behind < target * 0.1) mood = 'content';
  else if (behind < target * 0.25) mood = 'worried';
  else if (behind < target * 0.42) mood = 'angry';
  else mood = 'furious';
  // A long dry spell bumps the mood a notch, even if you're technically on pace.
  if (!asleep && pct < 1 && gapMin > 180 && f > 0.15) {
    mood = { happy: 'content', content: 'worried', worried: 'angry' }[mood] || mood;
  }
  return { mood, expected: Math.round(expected), behind, ahead, pct, gapMin, asleep, fraction: f };
}

export const MOOD_ORDER = ['ecstatic', 'happy', 'content', 'worried', 'angry', 'furious'];
