// Cosmetics, accents and achievements — the "collect them all" layer.

export const ACCENTS = {
  ocean:   { label: 'Ocean',   a: '#1E6BFF', b: '#3FC5FF' },
  lagoon:  { label: 'Lagoon',  a: '#00A3A3', b: '#3EE6C8' },
  glacier: { label: 'Glacier', a: '#4B57F5', b: '#93B8FF' },
  coral:   { label: 'Coral',   a: '#FF5A5F', b: '#FFA26B' },
  grape:   { label: 'Grape',   a: '#7C4DFF', b: '#D08BFF' },
  lime:    { label: 'Lime',    a: '#14A34A', b: '#A3E35B' },
};

export const CAPS = [
  { id: 'ocean',    label: 'Ocean',    color: '#1E6BFF', req: null },
  { id: 'midnight', label: 'Midnight', color: '#17213A', req: null },
  { id: 'snow',     label: 'Snow',     color: '#F3F6FA', req: null },
  { id: 'coral',    label: 'Coral',    color: '#FF6359', req: { streak: 3 } },
  { id: 'mint',     label: 'Mint',     color: '#22CC98', req: { streak: 7 } },
  { id: 'grape',    label: 'Grape',    color: '#8A4DFF', req: { goals: 10 } },
  { id: 'sunny',    label: 'Sunny',    color: '#FFC21A', req: { streak: 14 } },
  { id: 'gold',     label: 'Gold',     color: '#C9A04A', req: { streak: 30 } },
];

export const LIQUIDS = [
  { id: 'water',    label: 'Water',    c1: '#5FD0FF', c2: '#1E6BFF', req: null },
  { id: 'glacier',  label: 'Glacier',  c1: '#BDEBFF', c2: '#4F8DFF', req: null },
  { id: 'cucumber', label: 'Cucumber', c1: '#C2F7CF', c2: '#2FBF71', req: { goals: 3 } },
  { id: 'lemon',    label: 'Lemon',    c1: '#FFF4A8', c2: '#F2B90F', req: { streak: 5 } },
  { id: 'berry',    label: 'Berry',    c1: '#FFB8D6', c2: '#E0457B', req: { goals: 15 } },
  { id: 'galaxy',   label: 'Galaxy',   c1: '#C3AEFF', c2: '#3A2A9E', req: { streak: 21 } },
];

export const AVATAR_COLORS = ['#3FA9FF', '#1E6BFF', '#22CC98', '#FF6359', '#FFB020', '#8A4DFF', '#FF5FA2', '#00B3B3', '#5B6CFF', '#F27A1A'];
export const ACCESSORIES = [
  { id: 'none', label: 'None', req: null },
  { id: 'headband', label: 'Headband', req: null },
  { id: 'shades', label: 'Shades', req: null },
  { id: 'cap', label: 'Cap', req: { goals: 1 } },
  { id: 'bow', label: 'Bow', req: { goals: 5 } },
  { id: 'crown', label: 'Crown', req: { streak: 7 } },
];

export function isUnlocked(req, stats) {
  if (!req) return true;
  if (req.streak && (stats.bestStreak || 0) < req.streak) return false;
  if (req.goals && (stats.goalDays || 0) < req.goals) return false;
  return true;
}
export function reqText(req) {
  if (!req) return '';
  if (req.streak) return `${req.streak}-day streak`;
  if (req.goals) return req.goals === 1 ? 'Hit your goal once' : `Hit your goal ${req.goals}×`;
  return '';
}

/* Achievements. `test(ctx)` gets { totalMl, goalDays, bestStreak, logs, friends, splashes, todayMl, target, now } */
export const ACHIEVEMENTS = [
  { id: 'first',    title: 'First Sip',        desc: 'Log your very first drink.',            icon: 'drop',   tint: '#3FA9FF', test: (c) => c.logs.length > 0 },
  { id: 'goal1',    title: 'Quenched',         desc: 'Hit your daily goal.',                  icon: 'target', tint: '#1E6BFF', test: (c) => c.goalDays >= 1 },
  { id: 'early',    title: 'Early Bird',       desc: 'Drink before 8 AM.',                    icon: 'sunrise', tint: '#FFB020', test: (c) => c.logs.some((l) => new Date(l.t).getHours() < 8) },
  { id: 'streak3',  title: 'On a Roll',        desc: '3-day streak.',                         icon: 'flame',  tint: '#FF6359', test: (c) => c.bestStreak >= 3 },
  { id: 'streak7',  title: 'Week of Water',    desc: '7-day streak.',                         icon: 'flame',  tint: '#FF3B6B', test: (c) => c.bestStreak >= 7 },
  { id: 'over',     title: 'Overachiever',     desc: 'Reach 125% of your goal in a day.',     icon: 'rocket', tint: '#8A4DFF', test: (c) => c.bestPct >= 1.25 },
  { id: 'l10',      title: 'Bathtub-ish',      desc: 'Drink 10 liters all-time.',             icon: 'tub',    tint: '#00B3B3', test: (c) => c.totalMl >= 10000 },
  { id: 'friend',   title: 'Buddy System',     desc: 'Add your first friend.',                icon: 'users',  tint: '#22CC98', test: (c) => c.friends >= 1 },
  { id: 'splash',   title: 'Splash Zone',      desc: 'Splash a friend who’s slacking.',       icon: 'wave',   tint: '#3FC5FF', test: (c) => c.splashes >= 1 },
  { id: 'streak30', title: 'Hydro Homie',      desc: '30-day streak.',                        icon: 'crown',  tint: '#C9A04A', test: (c) => c.bestStreak >= 30 },
  { id: 'l100',     title: 'Small Lake',       desc: 'Drink 100 liters all-time.',            icon: 'wave',   tint: '#1E6BFF', test: (c) => c.totalMl >= 100000 },
  { id: 'goal50',   title: 'Fifty Fills',      desc: 'Hit your goal 50 times.',               icon: 'medal',  tint: '#FFB020', test: (c) => c.goalDays >= 50 },
];

/* Leagues — weekly, Duolingo-style. */
export const LEAGUES = [
  { id: 'puddle', label: 'Puddle', color: '#9DB4CC', c2: '#6F86A0' },
  { id: 'stream', label: 'Stream', color: '#5FD0FF', c2: '#2A9BE0' },
  { id: 'river',  label: 'River',  color: '#1E6BFF', c2: '#1240B8' },
  { id: 'lake',   label: 'Lake',   color: '#00B3A6', c2: '#00756C' },
  { id: 'ocean',  label: 'Ocean',  color: '#3A2A9E', c2: '#1A1260' },
];
