// Trading cards: fictional players, fictional brands, drawn on canvas.
import { RNG, niceRound } from './util.js';
import { shade } from './tex.js';

const FIRST = ['Darnell', 'Rusty', 'Hank', 'Tomas', 'Elijah', 'Moose', 'Cal', 'Duane', 'Rico', 'Lyle', 'Otis', 'Jerome', 'Benny', 'Wade', 'Kip', 'Marcus', 'Vic', 'Andre', 'Sully', 'Grady', 'Felix', 'Dex', 'Ozzie', 'Reggie', 'Tucker', 'Abe', 'Jules', 'Ty', 'Nate', 'Hollis', 'Booker', 'Lou', 'Mickey', 'Rafael', 'Shane', 'Curtis', 'Boone', 'Emmett', 'Kenji', 'Pedro'];
const LAST = ['Kimbrough', 'Delacroix', 'Whitfield', 'Okafor', 'Brannigan', 'Vasquez', 'Pruitt', 'Lindqvist', 'Mahoney', 'Castellano', 'Dupree', 'Hargrove', 'Sato', 'Fontaine', 'McCready', 'Abernathy', 'Quist', 'Ramos', 'Toliver', 'Beckett', 'Ostrowski', 'Haverford', 'Nakamura', 'Greer', 'Lockhart', 'Bellamy', 'Ruiz', 'Stroud', 'Calloway', 'Szabo', 'Winslow', 'Pemberton', 'Kowalski', 'Ashby', 'Montoya', 'Faraday', 'Larkin', 'Dunmore'];

const TEAMS = {
  baseball: [['Harbor City', 'Gulls', '#1f3a7a', '#e8b33a'], ['Red Bluff', 'Miners', '#8a1f1f', '#e8e2d0'], ['Prairie', 'Comets', '#2a5a3a', '#e8c040'], ['Ironton', 'Foundrymen', '#2b2b2b', '#e06a2a'], ['Bayport', 'Pelicans', '#2a8aa8', '#f4f1ea'], ['Twin Pines', 'Lumberjacks', '#5a3a1f', '#d8c08a']],
  basketball: [['Lakeview', 'Herons', '#5a2a8a', '#f2c14e'], ['Steel Valley', 'Forge', '#3a3d40', '#e85a2a'], ['Coral Bay', 'Sharks', '#1f8a8a', '#f4f1ea'], ['Summit', 'Peaks', '#1f3a7a', '#c0392b']],
  football: [['Rockport', 'Rams', '#1f2f5a', '#d4a017'], ['Mesa', 'Scorpions', '#a83a1f', '#1d1d1d'], ['Northfield', 'Huskies', '#3a4a5a', '#e8e2d0'], ['Gulf Coast', 'Mariners', '#1f6a8a', '#e8a33a']],
  hockey: [['Frostburg', 'Yetis', '#2a5a8a', '#e8e8f0'], ['Copper Falls', 'Grizzlies', '#6a3a1f', '#e8b33a'], ['Kingsbridge', 'Royals', '#4a1f6a', '#d4a017']],
};
const POS = { baseball: ['P', 'C', '1B', 'SS', 'CF', 'RF', '3B'], basketball: ['G', 'F', 'C'], football: ['QB', 'RB', 'WR', 'LB', 'TE', 'CB'], hockey: ['C', 'LW', 'RW', 'D', 'G'] };
const BRANDS = ['Ace Deck', 'Crown Series', 'Bullpen Classic', 'Hardwood Heroes', 'Gridline', 'Breakaway', 'Prime Cut', 'Summit'];
const BRAND_SPORT = { 'Bullpen Classic': 'baseball', 'Hardwood Heroes': 'basketball', Gridline: 'football', Breakaway: 'hockey' };

export const RARITY = {
  base: { name: 'Base', v: [0.1, 2] },
  star: { name: 'Star', v: [5, 40] },
  rookie: { name: 'Rookie', v: [15, 300] },
  parallel: { name: 'Numbered', v: [40, 600] },
  auto: { name: 'Autograph', v: [150, 3000] },
  grail: { name: 'Grail', v: [4000, 60000] },
};

function eraOf(year) {
  if (year < 1965) return 'vintage';
  if (year < 1980) return 'seventies';
  if (year < 2000) return 'junk';
  return 'chrome';
}

export function rollCard(rng, quality = 1, floor = null) {
  const q = quality;
  const odds = [
    ['grail', 0.0011 * q * q],
    ['auto', 0.006 * q],
    ['parallel', 0.022 * q],
    ['rookie', 0.05 * Math.sqrt(q)],
    ['star', 0.1],
  ];
  let rarity = 'base';
  let r = rng.next();
  for (const [k, p] of odds) {
    if (r < p) { rarity = k; break; }
    r -= p;
  }
  if (floor) {
    const order = ['base', 'star', 'rookie', 'parallel', 'auto', 'grail'];
    if (order.indexOf(rarity) < order.indexOf(floor)) rarity = floor;
  }
  const brand = rng.pick(BRANDS);
  const sport = BRAND_SPORT[brand] || rng.pick(['baseball', 'baseball', 'basketball', 'football', 'hockey']);
  // the junk-wax era is most of what's out there
  const year = rng.weighted([
    { y: () => rng.int(1952, 1964), w: 0.6 },
    { y: () => rng.int(1965, 1979), w: 1.6 },
    { y: () => rng.int(1980, 1999), w: 6 },
    { y: () => rng.int(2000, 2024), w: 2.6 },
  ]).y();
  const team = rng.pick(TEAMS[sport]);
  const card = {
    id: 'c' + Date.now().toString(36) + rng.int(0, 1e6).toString(36),
    seed: rng.int(1, 1e9),
    sport, year, brand, rarity,
    player: `${rng.pick(FIRST)} ${rng.pick(LAST)}`,
    team: `${team[0]} ${team[1]}`,
    c1: team[2], c2: team[3],
    pos: rng.pick(POS[sport]),
    num: rng.int(1, 660),
    jersey: rng.int(1, 99),
    skin: rng.pick(['#f1c9a5', '#e0ac7e', '#c68a5a', '#8d5a3b', '#5e3a24', '#f4d6bd']),
    hair: rng.pick(['#1b1b1b', '#3a2414', '#6b4220', '#b8862e', '#8a8a8a']),
  };
  const era = eraOf(year);
  card.era = era;
  let [lo, hi] = RARITY[rarity].v;
  let v = rng.skew(lo, hi, rarity === 'base' ? 1.5 : 2.4);
  if (era === 'vintage') v *= rarity === 'base' ? rng.range(4, 14) : rng.range(1.5, 3);
  else if (era === 'seventies') v *= rarity === 'base' ? rng.range(1.5, 4) : rng.range(1.1, 1.6);
  else if (era === 'junk') v *= rarity === 'base' ? 0.5 : 0.8;
  if (rarity === 'parallel') card.serial = rng.pick([99, 50, 25, 10, 5]);
  if (rarity === 'parallel') v *= { 99: 1, 50: 1.4, 25: 2, 10: 3.2, 5: 4.5 }[card.serial];
  if (rarity === 'grail') card.serial = era === 'chrome' ? 1 : null;
  card.value = v < 10 ? Math.max(0.1, Math.round(v * 20) / 20) : niceRound(v);
  card.grade = rarity === 'base' ? null : rng.weighted([{ g: 'NM', w: 5 }, { g: 'EX', w: 3 }, { g: 'MINT 9', w: 1.4 }, { g: 'GEM 10', w: 0.3 }]).g;
  if (card.grade === 'GEM 10') card.value = niceRound(card.value * 2.2);
  if (card.grade === 'MINT 9') card.value = niceRound(card.value * 1.4);
  return card;
}

export function rollCards(n, quality, rng, floor = null) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(rollCard(rng, quality, i === 0 ? floor : null));
  return out;
}

export function cardTitle(c) {
  const tag = c.rarity === 'rookie' ? ' RC' : c.rarity === 'auto' ? ' Auto' : c.serial ? ` /${c.serial}` : '';
  return `${c.year} ${c.brand} ${c.player}${tag}`;
}

export function rarityLabel(c) {
  if (c.rarity === 'grail') return c.serial === 1 ? 'One of one' : 'Vintage legend';
  if (c.rarity === 'parallel') return `Numbered /${c.serial}`;
  return RARITY[c.rarity].name;
}

// ---------------------------------------------------------------- drawing
const W = 300, H = 420;

function roundRect(x, X, Y, w, h, r) {
  x.beginPath();
  x.moveTo(X + r, Y);
  x.arcTo(X + w, Y, X + w, Y + h, r);
  x.arcTo(X + w, Y + h, X, Y + h, r);
  x.arcTo(X, Y + h, X, Y, r);
  x.arcTo(X, Y, X + w, Y, r);
  x.closePath();
}

function drawPlayer(x, c, cx, cy, s, rng) {
  // shoulders + jersey
  x.save();
  x.translate(cx, cy);
  x.scale(s, s);
  x.fillStyle = c.c1;
  x.beginPath();
  x.moveTo(-95, 140);
  x.bezierCurveTo(-95, 60, -70, 40, -30, 34);
  x.lineTo(30, 34);
  x.bezierCurveTo(70, 40, 95, 60, 95, 140);
  x.closePath();
  x.fill();
  // collar + trim
  x.strokeStyle = c.c2;
  x.lineWidth = 6;
  x.beginPath();
  x.moveTo(-28, 36);
  x.quadraticCurveTo(0, 62, 28, 36);
  x.stroke();
  // number
  x.fillStyle = c.c2;
  x.font = 'bold 46px "Saira Stencil One", Impact, sans-serif';
  x.textAlign = 'center';
  x.fillText(String(c.jersey), 0, 118);
  // neck
  x.fillStyle = shade(c.skin, -0.12);
  x.fillRect(-15, 8, 30, 32);
  // head
  x.fillStyle = c.skin;
  x.beginPath();
  x.ellipse(0, -18, 33, 40, 0, 0, Math.PI * 2);
  x.fill();
  // ear
  x.beginPath();
  x.ellipse(-32, -14, 7, 11, 0, 0, Math.PI * 2);
  x.ellipse(32, -14, 7, 11, 0, 0, Math.PI * 2);
  x.fill();
  // face
  x.fillStyle = '#1b1b1b';
  x.beginPath();
  x.arc(-12, -18, 3.4, 0, 7);
  x.arc(12, -18, 3.4, 0, 7);
  x.fill();
  x.strokeStyle = shade(c.skin, -0.35);
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(-9, 4);
  x.quadraticCurveTo(0, 10 + (rng.next() - 0.5) * 6, 9, 4);
  x.stroke();
  x.beginPath();
  x.moveTo(0, -12);
  x.lineTo(-3, -2);
  x.lineTo(3, -2);
  x.stroke();
  // headwear
  if (c.sport === 'baseball') {
    x.fillStyle = c.c1;
    x.beginPath();
    x.ellipse(0, -40, 36, 26, 0, Math.PI, 0);
    x.fill();
    x.fillRect(-36, -42, 72, 8);
    x.beginPath();
    x.ellipse(18, -36, 30, 8, 0.1, 0, Math.PI);
    x.fill();
    x.fillStyle = c.c2;
    x.font = 'bold 20px Georgia, serif';
    x.fillText(c.team[0], 0, -46);
  } else if (c.sport === 'football' || c.sport === 'hockey') {
    x.fillStyle = c.sport === 'football' ? c.c1 : '#1d1d1d';
    x.beginPath();
    x.ellipse(0, -28, 42, 42, 0, Math.PI * 0.95, Math.PI * 0.05);
    x.fill();
    x.fillRect(-42, -30, 12, 34);
    x.fillRect(30, -30, 12, 34);
    x.strokeStyle = c.sport === 'football' ? '#cfcfcf' : '#9aa';
    x.lineWidth = 4;
    x.beginPath();
    x.moveTo(-30, -4);
    x.lineTo(30, -4);
    x.moveTo(-28, 8);
    x.lineTo(28, 8);
    x.moveTo(0, -6);
    x.lineTo(0, 14);
    x.stroke();
    if (c.sport === 'football') {
      x.fillStyle = c.c2;
      x.fillRect(-4, -70, 8, 40);
    }
  } else {
    x.fillStyle = c.hair;
    x.beginPath();
    x.ellipse(0, -42, 34, 20, 0, Math.PI, 0);
    x.fill();
    x.fillStyle = c.c2;
    x.fillRect(-34, -44, 68, 9);
  }
  x.restore();
}

function signature(x, X, Y, w, rng) {
  x.save();
  x.strokeStyle = '#1838a8';
  x.lineWidth = 3;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(X, Y);
  for (let i = 0; i < 6; i++) {
    x.bezierCurveTo(X + (i + 0.3) * w / 6, Y - 26 * rng.next(), X + (i + 0.6) * w / 6, Y + 20 * rng.next(), X + (i + 1) * w / 6, Y + (rng.next() - 0.5) * 10);
  }
  x.stroke();
  x.beginPath();
  x.moveTo(X + w * 0.1, Y + 16);
  x.lineTo(X + w * 0.9, Y + 10);
  x.stroke();
  x.restore();
}

export function drawCardFront(c, scale = 1) {
  const cv = document.createElement('canvas');
  cv.width = W * scale;
  cv.height = H * scale;
  const x = cv.getContext('2d');
  x.scale(scale, scale);
  const rng = new RNG(c.seed);
  const era = c.era;

  // card stock + border
  const borderCol = era === 'vintage' ? '#efe6cf' : era === 'seventies' ? c.c2 : era === 'junk' ? '#f7f7f4' : '#141414';
  x.fillStyle = borderCol;
  x.fillRect(0, 0, W, H);

  // photo window
  const px = era === 'chrome' ? 10 : 20, py = era === 'chrome' ? 10 : 20;
  const pw = W - px * 2, ph = era === 'chrome' ? H - 20 : H - 110;
  x.save();
  if (era === 'seventies') roundRect(x, px, py, pw, ph, 22);
  else {
    x.beginPath();
    x.rect(px, py, pw, ph);
  }
  x.clip();
  const g = x.createLinearGradient(0, py, 0, py + ph);
  if (era === 'vintage') {
    g.addColorStop(0, rng.pick(['#9cc3d5', '#e8c27a', '#c7d9a6', '#e3a89a']));
    g.addColorStop(1, '#f2e6c9');
  } else if (era === 'chrome') {
    g.addColorStop(0, shade(c.c1, -0.4));
    g.addColorStop(0.5, shade(c.c1, 0.2));
    g.addColorStop(1, shade(c.c1, -0.6));
  } else {
    g.addColorStop(0, rng.pick(['#7fb2d9', '#88a6c8', '#b6c9d9']));
    g.addColorStop(0.65, '#d8e2d8');
    g.addColorStop(0.66, rng.pick(['#4f7a3a', '#5d8a46', '#8a6a4a']));
    g.addColorStop(1, '#3d5a2a');
  }
  x.fillStyle = g;
  x.fillRect(px, py, pw, ph);
  if (era === 'chrome') {
    // speed streaks
    x.globalAlpha = 0.18;
    x.fillStyle = '#ffffff';
    for (let i = 0; i < 9; i++) {
      x.save();
      x.translate(rng.range(0, W), rng.range(0, H));
      x.rotate(-0.6);
      x.fillRect(-200, 0, 400, rng.range(2, 12));
      x.restore();
    }
    x.globalAlpha = 1;
  } else if (era !== 'vintage') {
    // crowd dots
    x.globalAlpha = 0.25;
    for (let i = 0; i < 140; i++) {
      x.fillStyle = rng.pick(['#fff', '#333', c.c1, c.c2]);
      x.fillRect(rng.range(px, px + pw), rng.range(py + ph * 0.35, py + ph * 0.62), 3, 3);
    }
    x.globalAlpha = 1;
  }
  drawPlayer(x, c, W / 2 + rng.range(-12, 12), py + ph * (era === 'chrome' ? 0.52 : 0.55), era === 'chrome' ? 1.25 : 1.05, rng);
  if (era === 'vintage') {
    // painted look: soft grain
    x.globalAlpha = 0.06;
    for (let i = 0; i < 900; i++) {
      x.fillStyle = rng.chance(0.5) ? '#fff' : '#000';
      x.fillRect(rng.range(0, W), rng.range(0, H), 2, 2);
    }
    x.globalAlpha = 1;
  }
  if (c.rarity === 'auto') signature(x, px + pw * 0.15, py + ph * 0.78, pw * 0.7, rng);
  x.restore();

  // frame lines
  if (era === 'junk') {
    x.fillStyle = c.c1;
    x.save();
    x.translate(px, py + ph);
    x.rotate(-0.08);
    x.fillRect(-10, -16, pw + 30, 30);
    x.restore();
    x.strokeStyle = c.c2;
    x.lineWidth = 3;
    x.strokeRect(px, py, pw, ph);
  } else if (era === 'seventies') {
    x.strokeStyle = c.c1;
    x.lineWidth = 6;
    roundRect(x, px, py, pw, ph, 22);
    x.stroke();
  } else if (era === 'vintage') {
    x.strokeStyle = '#3a2a1a';
    x.lineWidth = 1.5;
    x.strokeRect(px, py, pw, ph);
  }

  // nameplate
  x.textAlign = 'center';
  if (era === 'chrome') {
    const ng = x.createLinearGradient(0, H - 90, 0, H - 20);
    ng.addColorStop(0, 'rgba(0,0,0,0)');
    ng.addColorStop(1, 'rgba(0,0,0,0.75)');
    x.fillStyle = ng;
    x.fillRect(0, H - 120, W, 120);
    x.fillStyle = '#ffffff';
    x.font = 'bold 26px Impact, "Arial Narrow", sans-serif';
    x.fillText(c.player.toUpperCase(), W / 2, H - 46);
    x.font = '14px "Courier Prime", monospace';
    x.fillStyle = c.c2;
    x.fillText(`${c.team.toUpperCase()} · ${c.pos}`, W / 2, H - 26);
  } else if (era === 'vintage') {
    x.fillStyle = '#f9f3e3';
    x.fillRect(px + 14, H - 80, pw - 28, 46);
    x.strokeStyle = c.c1;
    x.lineWidth = 2;
    x.strokeRect(px + 14, H - 80, pw - 28, 46);
    x.fillStyle = '#2a1a0a';
    x.font = 'italic bold 22px Georgia, serif';
    x.fillText(c.player, W / 2, H - 52);
    x.font = '12px Georgia, serif';
    x.fillText(`${c.team} — ${c.pos}`, W / 2, H - 38);
  } else if (era === 'seventies') {
    x.fillStyle = c.c1;
    roundRect(x, 30, H - 86, W - 60, 56, 26);
    x.fill();
    x.fillStyle = c.c2;
    x.font = 'bold 22px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
    x.fillText(c.player.toUpperCase(), W / 2, H - 56);
    x.font = 'bold 13px "Trebuchet MS", sans-serif';
    x.fillText(c.team.toUpperCase(), W / 2, H - 38);
  } else {
    x.fillStyle = '#1b1b1b';
    x.font = 'bold 22px "Arial Narrow", Impact, sans-serif';
    x.fillText(c.player.toUpperCase(), W / 2, H - 52);
    x.fillStyle = c.c1;
    x.font = 'bold 13px "Courier Prime", monospace';
    x.fillText(`${c.team.toUpperCase()}  ${c.pos}`, W / 2, H - 32);
  }

  // brand bug
  x.save();
  x.translate(era === 'chrome' ? 52 : 46, era === 'chrome' ? 36 : 40);
  x.rotate(-0.12);
  x.fillStyle = era === 'chrome' ? '#d4a017' : '#c0392b';
  x.beginPath();
  x.ellipse(0, 0, 44, 18, 0, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#fff';
  x.font = 'bold 11px "Trebuchet MS", sans-serif';
  x.textAlign = 'center';
  x.fillText(c.brand.toUpperCase(), 0, 4);
  x.restore();
  x.fillStyle = era === 'chrome' ? '#fff' : '#2a2a2a';
  x.font = 'bold 12px "Courier Prime", monospace';
  x.textAlign = 'right';
  x.fillText(String(c.year), W - (era === 'chrome' ? 18 : 26), era === 'chrome' ? 30 : 36);

  // badges
  if (c.rarity === 'rookie' || (c.rarity === 'grail' && !c.serial)) {
    x.save();
    x.translate(W - 50, py + ph - 40);
    x.rotate(0.15);
    x.fillStyle = '#d42b2b';
    x.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, r = i % 2 ? 22 : 28;
      x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    x.fill();
    x.fillStyle = '#fff';
    x.font = 'bold 18px Impact, sans-serif';
    x.textAlign = 'center';
    x.fillText('RC', 0, 7);
    x.restore();
  }
  if (c.serial) {
    x.save();
    x.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(x, W - 98, py + 10, 80, 26, 6);
    x.fill();
    x.fillStyle = '#f2d16b';
    x.font = 'bold 16px "Courier Prime", monospace';
    x.textAlign = 'center';
    const n = c.serial === 1 ? '1/1' : `${String(1 + (c.seed % c.serial)).padStart(2, '0')}/${c.serial}`;
    x.fillText(n, W - 58, py + 29);
    x.restore();
  }
  if (c.rarity === 'grail' || c.rarity === 'parallel' || c.rarity === 'auto') {
    // foil edge
    x.strokeStyle = c.rarity === 'grail' ? '#e8c45a' : c.rarity === 'auto' ? '#c9c9d9' : '#7fd0e8';
    x.lineWidth = 5;
    x.strokeRect(4, 4, W - 8, H - 8);
  }
  // corner wear for old cards
  if (era === 'vintage' || era === 'seventies') {
    x.fillStyle = 'rgba(255,255,255,0.5)';
    for (const [cx, cy] of [[0, 0], [W, 0], [0, H], [W, H]]) {
      x.beginPath();
      x.arc(cx, cy, rng.range(2, 6), 0, 7);
      x.fill();
    }
  }
  return cv;
}

export function drawCardBack(c, scale = 1) {
  const cv = document.createElement('canvas');
  cv.width = W * scale;
  cv.height = H * scale;
  const x = cv.getContext('2d');
  x.scale(scale, scale);
  const old = c.era === 'vintage' || c.era === 'seventies';
  x.fillStyle = old ? '#c9b48e' : '#d8d6d0';
  x.fillRect(0, 0, W, H);
  x.fillStyle = old ? '#3a5a8a' : '#c0392b';
  x.fillRect(16, 16, W - 32, H - 32);
  x.fillStyle = old ? '#e6d8b8' : '#f4f1ea';
  x.fillRect(24, 24, W - 48, H - 48);
  x.fillStyle = '#1b1b1b';
  x.textAlign = 'center';
  let fs = 36;
  x.font = `${fs}px "Saira Stencil One", Impact, sans-serif`;
  while (x.measureText(c.brand.toUpperCase()).width > W - 80 && fs > 14) {
    fs -= 2;
    x.font = `${fs}px "Saira Stencil One", Impact, sans-serif`;
  }
  x.fillText(c.brand.toUpperCase(), W / 2, 84);
  x.font = 'bold 14px "Courier Prime", monospace';
  x.fillText('OFFICIAL TRADING CARD', W / 2, 108);
  // a little stats table, like the real thing
  const rng = new RNG(c.seed + 5);
  x.font = 'bold 12px "Courier Prime", monospace';
  x.textAlign = 'left';
  const cols = [44, 92, 150, 200];
  const head = c.sport === 'baseball' ? ['YR', 'G', 'HR', 'AVG'] : c.sport === 'basketball' ? ['YR', 'G', 'PTS', 'REB'] : c.sport === 'football' ? ['YR', 'G', 'YDS', 'TD'] : ['YR', 'GP', 'G', 'A'];
  head.forEach((h, i) => x.fillText(h, cols[i], 150));
  x.strokeStyle = '#1b1b1b';
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(40, 157);
  x.lineTo(W - 40, 157);
  x.stroke();
  x.font = '12px "Courier Prime", monospace';
  for (let i = 0; i < 8; i++) {
    const y = 176 + i * 19;
    const yr = String((c.year - 8 + i) % 100).padStart(2, '0');
    const row = [yr, String(rng.int(40, 162)), String(rng.int(0, 40)), c.sport === 'baseball' ? '.' + rng.int(180, 330) : String(rng.int(0, 90))];
    row.forEach((v, k) => x.fillText(v, cols[k], y));
  }
  x.textAlign = 'center';
  x.font = '38px "Saira Stencil One", Impact, sans-serif';
  x.fillText('No. ' + c.num, W / 2, H - 46);
  return cv;
}

// expected value of a set of n cards at a quality, for pricing sealed wax
export function sealedValue(n, quality, seed) {
  const r = new RNG(seed);
  let total = 0;
  const trials = 60;
  for (let t = 0; t < trials; t++) for (let i = 0; i < n; i++) total += Math.min(rollCard(r, quality).value, 200);
  return niceRound((total / trials) * 1.2 + 8);
}
