// Dewey — Sip's droplet mascot. Moods, accessories, and an extremely judgmental vocabulary.
import { html } from '../vendor/preact.js';
import { rng, pick } from './util.js';

const BODY = 'M60 4C66 18 104 56 104 90C104 116 84 134 60 134C36 134 16 116 16 90C16 56 54 18 60 4Z';

function shade(hex, amt) {
  // amt > 0 lightens toward white, < 0 darkens toward black
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return `rgb(${r},${g},${b})`;
}

const EYES = {
  open: (lx, ly, squint = 0) => html`
    <g class="d-eyes">
      <ellipse cx="46" cy="90" rx="10" ry=${12 - squint} fill="#fff" />
      <ellipse cx="74" cy="90" rx="10" ry=${12 - squint} fill="#fff" />
      <circle cx=${47 + lx * 3} cy=${91 + ly * 3} r=${squint ? 4.6 : 5.6} fill="#0B1B33" />
      <circle cx=${73 + lx * 3} cy=${91 + ly * 3} r=${squint ? 4.6 : 5.6} fill="#0B1B33" />
      <circle cx=${45.2 + lx * 3} cy=${88.6 + ly * 3} r="1.9" fill="#fff" />
      <circle cx=${71.2 + lx * 3} cy=${88.6 + ly * 3} r="1.9" fill="#fff" />
    </g>`,
  happy: () => html`<g fill="none" stroke="#0B1B33" stroke-width="4" stroke-linecap="round">
      <path d="M37 93Q46 81 55 93" /><path d="M65 93Q74 81 83 93" /></g>`,
  sleep: () => html`<g fill="none" stroke="#0B1B33" stroke-width="3.6" stroke-linecap="round">
      <path d="M37 90Q46 97 55 90" /><path d="M65 90Q74 97 83 90" /></g>`,
};

const BROWS = {
  none: null,
  worried: html`<g stroke="#0B1B33" stroke-width="3.4" stroke-linecap="round" fill="none"><path d="M37 74Q44 73 52 69" /><path d="M83 74Q76 73 68 69" /></g>`,
  angry: html`<g stroke="#0B1B33" stroke-width="4" stroke-linecap="round" fill="none"><path d="M36 71L54 79" /><path d="M84 71L66 79" /></g>`,
  furious: html`<g stroke="#0B1B33" stroke-width="5" stroke-linecap="round" fill="none"><path d="M35 69L55 80" /><path d="M85 69L65 80" /></g>`,
  raised: html`<g stroke="#0B1B33" stroke-width="3" stroke-linecap="round" fill="none"><path d="M38 72Q46 67 54 71" /><path d="M66 71Q74 67 82 72" /></g>`,
};

const MOUTHS = {
  smile: html`<path d="M50 108Q60 119 70 108" fill="none" stroke="#0B1B33" stroke-width="3.6" stroke-linecap="round" />`,
  small: html`<path d="M53 110Q60 115 67 110" fill="none" stroke="#0B1B33" stroke-width="3.4" stroke-linecap="round" />`,
  grin: html`<g><path d="M46 105Q60 128 74 105Z" fill="#0B1B33" stroke="#0B1B33" stroke-width="2" stroke-linejoin="round" /><path d="M52 115Q60 111 68 115Q66 121 60 121Q54 121 52 115Z" fill="#FF7A93" /></g>`,
  wavy: html`<path d="M49 112Q54.5 107 60 112T71 112" fill="none" stroke="#0B1B33" stroke-width="3.4" stroke-linecap="round" />`,
  frown: html`<path d="M50 115Q60 106 70 115" fill="none" stroke="#0B1B33" stroke-width="3.6" stroke-linecap="round" />`,
  yell: html`<g><path d="M47 104h26v5a10 10 0 0 1-10 10h-6a10 10 0 0 1-10-10z" fill="#0B1B33" /><rect x="50" y="104" width="20" height="4" rx="1.5" fill="#fff" /><path d="M54 116Q60 112 66 116" fill="#FF7A93" /></g>`,
  o: html`<ellipse cx="60" cy="112" rx="3.6" ry="4.2" fill="#0B1B33" />`,
};

const MOODS = {
  ecstatic: { eyes: 'happy', brows: 'none', mouth: 'grin', cheeks: 0.55, extra: 'sparkles' },
  happy:    { eyes: 'open', brows: 'none', mouth: 'smile', cheeks: 0.4 },
  content:  { eyes: 'open', brows: 'raised', mouth: 'small', cheeks: 0.25 },
  worried:  { eyes: 'open', brows: 'worried', mouth: 'wavy', cheeks: 0, extra: 'sweat' },
  angry:    { eyes: 'open', squint: 2, brows: 'angry', mouth: 'frown', cheeks: 0 },
  furious:  { eyes: 'open', squint: 3.5, brows: 'furious', mouth: 'yell', cheeks: 0, extra: 'steam', heat: true },
  sleepy:   { eyes: 'sleep', brows: 'none', mouth: 'o', cheeks: 0.25, extra: 'zzz' },
  sad:      { eyes: 'open', brows: 'worried', mouth: 'frown', cheeks: 0, extra: 'tear' },
};

function Accessory({ id, color }) {
  switch (id) {
    case 'headband':
      return html`<g clip-path="url(#dclip)"><rect x="0" y="58" width="120" height="11" fill="#FF4D6A" /><rect x="0" y="62" width="120" height="3" fill="#fff" opacity=".9" /></g>
        <path d="M95 60l12-6-2 10 9 2-14 3z" fill="#FF4D6A" />`;
    case 'shades':
      return html`<g><path d="M33 82h26v8a9 9 0 0 1-9 9h-8a9 9 0 0 1-9-9z" fill="#0B1B33" /><path d="M61 82h26v8a9 9 0 0 1-9 9h-8a9 9 0 0 1-9-9z" fill="#0B1B33" />
        <path d="M57 85h6" stroke="#0B1B33" stroke-width="3" /><path d="M37 85l6 0M65 85l6 0" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".55" /></g>`;
    case 'cap':
      return html`<g><path d="M37 46Q38 16 60 12Q82 16 83 46Q60 40 37 46Z" fill=${color || '#FF4D6A'} />
        <path d="M60 42Q92 36 108 47Q90 53 60 47Z" fill=${shade(color || '#FF4D6A', -0.25)} /><circle cx="60" cy="13" r="3" fill=${shade(color || '#FF4D6A', -0.25)} /></g>`;
    case 'bow':
      return html`<g transform="translate(40 40) rotate(-18)"><path d="M0 0L-15-9L-15 9Z" fill="#FF5FA2" /><path d="M0 0L15-9L15 9Z" fill="#FF5FA2" /><circle r="4.5" fill="#FF8DBE" /></g>`;
    case 'crown':
      return html`<g><path d="M42 30L46 10L53 21L60 4L67 21L74 10L78 30Z" fill="#FFC531" stroke="#E0A100" stroke-width="2" stroke-linejoin="round" />
        <circle cx="60" cy="23" r="2.8" fill="#FF4D6A" /><circle cx="49" cy="25" r="2" fill="#3FC5FF" /><circle cx="71" cy="25" r="2" fill="#3FC5FF" /></g>`;
    default: return null;
  }
}

function Extra({ id }) {
  switch (id) {
    case 'sweat': return html`<path class="d-sweat" d="M95 62s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z" fill="#BDEBFF" stroke="#7CCBFF" stroke-width="1.5" />`;
    case 'tear': return html`<path class="d-sweat" d="M40 100s-4 5-4 8a4 4 0 0 0 8 0c0-3-4-8-4-8z" fill="#BDEBFF" />`;
    case 'steam': return html`<g class="d-steam" fill="none" stroke="#9FB3C8" stroke-width="3.5" stroke-linecap="round">
        <path d="M14 40q-6-6 0-12t0-12" /><path d="M106 40q6-6 0-12t0-12" /></g>
      <g transform="translate(88 40)" stroke="#FF3B57" stroke-width="3.2" stroke-linecap="round" fill="none" class="d-vein">
        <path d="M-6-2q3 0 3-3M2-5q0 3 3 3M5 3q-3 0-3 3M-3 6q0-3-3-3" /></g>`;
    case 'sparkles': return html`<g class="d-sparkle" fill="#FFD84D">
        <path d="M14 34l2.6 6.4L23 43l-6.4 2.6L14 52l-2.6-6.4L5 43l6.4-2.6z" />
        <path d="M104 22l2 4.8 4.8 2-4.8 2-2 4.8-2-4.8-4.8-2 4.8-2z" />
        <path d="M108 70l1.5 3.5L113 75l-3.5 1.5L108 80l-1.5-3.5L103 75l3.5-1.5z" /></g>`;
    case 'zzz': return html`<g class="d-zzz" fill="#7C93B5" font-family="ui-rounded, Nunito, system-ui" font-weight="900">
        <text x="92" y="44" font-size="16">z</text><text x="102" y="28" font-size="12">z</text><text x="110" y="16" font-size="9">z</text></g>`;
    default: return null;
  }
}

/**
 * <Dewey mood="happy" size={120} color="#3FA9FF" acc="none" />
 * `bob` adds the idle float; `look` = [x, y] pupil direction in -1..1.
 */
export function Dewey({ mood = 'happy', size = 120, color = '#2E8CFF', acc = 'none', accColor, bob = true, look = [0, 0], blind = false, class: cls = '', style = '' }) {
  const m = MOODS[mood] || MOODS.happy;
  const top = m.heat ? '#FF9A8B' : shade(color, 0.55);
  const mid = m.heat ? shade('#FF5A5F', 0.1) : shade(color, 0.12);
  const bot = m.heat ? '#D93A5A' : shade(color, -0.18);
  const gid = 'dg' + mood + color.replace('#', '');
  const eyes = blind ? EYES.happy() : m.eyes === 'open' ? EYES.open(look[0], look[1], m.squint || 0) : EYES[m.eyes]();
  return html`<svg class=${`dewey mood-${mood} ${bob ? 'bob' : ''} ${cls}`} style=${style} width=${size} height=${size * 146 / 120} viewBox="0 -6 120 146" aria-label=${`Dewey looks ${mood}`} role="img">
    <defs>
      <linearGradient id=${gid} x1="0.25" y1="0" x2="0.7" y2="1">
        <stop offset="0" stop-color=${top} /><stop offset="0.5" stop-color=${mid} /><stop offset="1" stop-color=${bot} />
      </linearGradient>
      <clipPath id="dclip"><path d=${BODY} /></clipPath>
    </defs>
    <g class="d-body">
      <ellipse cx="60" cy="138" rx="30" ry="4" fill="rgba(10,30,70,.14)" class="d-shadow" />
      <path d=${BODY} fill=${`url(#${gid})`} />
      <path d=${BODY} fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.5" />
      <ellipse cx="38" cy="66" rx="6.5" ry="15" transform="rotate(28 38 66)" fill="#fff" opacity=".55" />
      <circle cx="31" cy="88" r="3" fill="#fff" opacity=".45" />
      ${m.cheeks ? html`<ellipse cx="33" cy="104" rx="7" ry="4" fill="#FF6F91" opacity=${m.cheeks} /><ellipse cx="87" cy="104" rx="7" ry="4" fill="#FF6F91" opacity=${m.cheeks} />` : null}
      <g class="d-face">
        ${acc === 'shades' ? null : eyes}
        ${BROWS[m.brows]}
        ${MOUTHS[m.mouth]}
      </g>
      <${Accessory} id=${acc} color=${accColor} />
      <${Extra} id=${m.extra} />
    </g>
  </svg>`;
}

/* ---------------- the voice ---------------- */
const L = {
  morning: {
    chill: ['Good morning! A glass before coffee?', 'New day, empty bottle. Let’s fill it.', 'Morning, {name}. Start with a few sips.'],
    persistent: ['Morning. First sip of the day? I’ll wait.', 'Rise and hydrate. The bottle’s looking at you.', 'You’ve been up for a bit and I’ve seen zero water.'],
    unhinged: ['Rise and hydrate. Nobody likes a crispy human.', 'Good morning. You are currently 60% water and dropping.', 'I watched you sleep. You looked thirsty.'],
  },
  ecstatic: {
    chill: ['Goal reached! You’re glowing. It’s the hydration.', 'That’s the whole bottle. Proud of you, {name}.', 'Fully hydrated. Take a bow.'],
    persistent: ['Goal crushed. I’ll allow you to feel smug.', 'Fully hydrated. The plants are jealous.', 'Look at that. You CAN follow instructions.'],
    unhinged: ['YOU DID IT. I’m crying. It’s fine, I’m made of tears.', 'Peak hydration. I would evaporate for you.', 'Goal hit. I take back like 40% of the things I said.'],
  },
  happy: {
    chill: ['Right on pace. Keep sipping.', 'You’re doing great, {name}.', 'Smooth sailing. Nice work.'],
    persistent: ['On pace. Don’t let it go to your head.', 'Look at you, drinking water like an adult.', 'Ahead of pace. Who are you?'],
    unhinged: ['On pace. Suspiciously good. What are you planning?', 'I’m proud of you. Don’t make it weird.', 'Hydrated AND on time? Marry me. Kidding. Drink more.'],
  },
  content: {
    chill: ['Just a little behind. Easy fix.', 'Maybe grab a glass soon?', 'A few sips and you’re right back on track.'],
    persistent: ['{behind} behind. I noticed. I always notice.', 'Small sip now, fewer guilt trips later.', 'You’re slipping. Slightly. I’m keeping score.'],
    unhinged: ['{behind} behind. I’m not mad. I’m just… evaporating.', 'Tick tock, {name}. The bottle remembers.', 'I can hear your kidneys sighing from here.'],
  },
  worried: {
    chill: ['{behind} behind pace. A big glass would help.', 'Your body’s politely asking for water.', 'Let’s catch up — one bottle should do it.'],
    persistent: ['{behind} behind. Your houseplants get more water than you.', 'A cactus called. It’s worried about you.', 'This is me, gently but firmly, saying drink.'],
    unhinged: ['{behind} behind. I’ve started drafting your eulogy. Kidding. Mostly.', 'Your cells filed a complaint. I’m their lawyer.', 'I’ve seen raisins with more moisture.'],
  },
  angry: {
    chill: ['It’s been a while. Refill time?', '{behind} to catch up. You’ve got this.', 'Hey {name}, water break?'],
    persistent: ['Drink water. This is not a suggestion.', '{behind} behind. I’m writing this down.', 'You opened the app. Great. Now open a bottle.'],
    unhinged: ['I know where you sleep, {name}. In a bed. A DEHYDRATED bed.', 'Drink water or I tell everyone you think coffee counts.', 'I am one more empty hour away from a villain arc.'],
  },
  furious: {
    chill: ['Big gap today. Let’s start with one glass.', 'No pressure, but… some pressure. Drink up.', 'It’s not too late to turn today around.'],
    persistent: ['{behind} behind. You’re basically a raisin now.', 'Final warning before I get dramatic.', 'Even the bottle is embarrassed.'],
    unhinged: ['THIS IS AN INTERVENTION. Phone down. Water up.', 'I’ve seen deserts with better hydration habits.', 'Every hour you don’t drink, a droplet loses its wings.'],
  },
  sleepy: {
    chill: ['Rest up. Fresh bottle tomorrow.', 'Night, {name}. Sip when you wake.'],
    persistent: ['Sleep tight. I’ll be watching your water tomorrow.', 'Lights out. Bottle’s on standby.'],
    unhinged: ['Goodnight. I’ll be waiting. In the dark. Full of water.', 'Sleep well. I don’t sleep. I just wait.'],
  },
  sleepyShort: {
    chill: ['You ended {behind} short. Tomorrow’s a new bottle.'],
    persistent: ['{behind} short today. We’ll talk about this tomorrow.'],
    unhinged: ['{behind} short. I will remember this. Forever. I’m water, I have time.'],
  },
  streak: {
    chill: ['Your {streak}-day streak is still alive — finish strong!'],
    persistent: ['Your {streak}-day streak is sweating. Literally.', '{streak} days. Don’t you dare break it now.'],
    unhinged: ['Your {streak}-day streak is about to die and it will be YOUR fault.', '{streak} days of greatness. Gone. Unless you drink. Right now.'],
  },
};

/** Pick a line for the current moment. `seed` keeps it stable; bump `nonce` to get a different line. */
export function deweyLine({ status, strictness = 'persistent', name = 'friend', behindText = '', leftText = '', streak = 0, todayMl = 0, hour = new Date().getHours(), nonce = 0, seed = '' }) {
  let bucket = status.mood;
  if (status.asleep && status.pct < 1 && hour >= 12 && todayMl > 0) bucket = 'sleepyShort';
  else if (!status.asleep && status.mood !== 'ecstatic' && todayMl === 0 && hour < 12) bucket = 'morning';
  else if (streak > 0 && status.pct < 1 && hour >= 18 && !status.asleep && status.mood !== 'happy') bucket = 'streak';
  const pool = (L[bucket] || L.happy)[strictness] || L.happy.persistent;
  const r = rng(`${seed}|${bucket}|${Math.floor(hour / 2)}|${nonce}`);
  const firstName = String(name).split(' ')[0];
  return pick(pool, r)
    .replaceAll('{name}', firstName)
    .replaceAll('{behind}', bucket === 'sleepyShort' ? (leftText || behindText) : behindText)
    .replaceAll('{streak}', String(streak));
}

/** Notification copy (title + body) — used for reminders and calendar alarms. */
export const NUDGES = {
  chill: [
    ['Water break?', 'A few sips now keeps the afternoon slump away.'],
    ['Quick refill', 'Your bottle misses you a little.'],
    ['Dewey here', 'Gentle reminder: you’re mostly water. Top up.'],
  ],
  persistent: [
    ['Dewey is waiting', 'Drink water. This is not a suggestion.'],
    ['A cactus called', 'It’s worried about you. Drink something.'],
    ['Hydration check', 'You’re behind. I noticed. I always notice.'],
    ['Hey.', 'Open a bottle, not just the app.'],
  ],
  unhinged: [
    ['DRINK. WATER.', 'I know where you sleep. It’s a dehydrated bed.'],
    ['This is an intervention', 'Phone down. Water up. Now.'],
    ['Dewey is evaporating', 'Every hour you don’t drink, a droplet loses its wings.'],
    ['I’m not mad', 'I’m just disappointed. And thirsty. For you.'],
    ['Villain arc loading…', 'One more dry hour and I start making decisions.'],
  ],
};
