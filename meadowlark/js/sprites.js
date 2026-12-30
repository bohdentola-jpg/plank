// The people of the valley: paper-doll pixel sprites (32×48) and tintype
// portraits (64×72), drawn in code from a "look" so any family can be made.
import * as THREE from 'three';
import { Grid, cv, tone, mix, dark, light, texture } from './pixel.js';

export const SKIN = ['#f7d6b8', '#ecc19a', '#d8a47c', '#bb8158', '#95613f', '#6f4631', '#4e3126'];
export const HAIR = { black: '#2c242b', umber: '#4b3127', chestnut: '#7b4b2c', auburn: '#9d4b27', copper: '#c56a2e', honey: '#dcae55', sandy: '#b9955d', silver: '#a5a1a6', white: '#e0dcd6' };
export const DYE = { indigo: '#3f5d86', navy: '#33415f', madder: '#a8402f', brick: '#8d4b3b', butternut: '#bb8c4b', walnut: '#6d4c36', sage: '#80966a', moss: '#566d3e', plum: '#6f4664', rose: '#c98088', mustard: '#d09d38', cream: '#e9ddc3', slate: '#707f89', charcoal: '#48454e', teal: '#407f7b', lilac: '#a18eb9' };
export const OUTFITS = { dress: 'Day dress', apron: 'Dress & apron', skirt: 'Blouse & skirt', suspenders: 'Shirt & suspenders', vest: 'Waistcoat', overalls: 'Bib overalls', coat: 'Frock coat', work: 'Work shirt & trousers' };
export const HATS = { none: 'Bareheaded', straw: 'Straw hat', felt: 'Felt hat', bonnet: 'Sunbonnet', cap: 'Flat cap', kerchief: 'Kerchief', bowler: 'Bowler', ribbon: 'Hair ribbon' };
export const HAIRSTYLES = { short: 'Short', parted: 'Parted', curly: 'Curly', bun: 'Bun', braid: 'One braid', braids: 'Two braids', long: 'Long & loose', coils: 'Coils', bald: 'Bald' };
export const BEARDS = { none: 'Clean-shaven', stubble: 'Stubble', moustache: 'Moustache', full: 'Full beard', chops: 'Side whiskers', long: 'Long beard' };
export const PATTERNS = { plain: 'Plain', gingham: 'Gingham', calico: 'Calico', stripe: 'Stripe', plaid: 'Plaid' };

const SKIRTED = new Set(['dress', 'apron', 'skirt']);
const BUILD = {
  adult: { leg: 13, torso: 11, head: 12, hw: 6 },
  elder: { leg: 12, torso: 11, head: 12, hw: 6 },
  youth: { leg: 11, torso: 10, head: 12, hw: 5 },
  child: { leg: 8, torso: 8, head: 11, hw: 4 },
};
export const FW = 32, FH = 48;

function weave(look, base) { // returns (x,y,shade) → colour, with the chosen pattern
  const t = tone(base), acc = tone(look.accent ? DYE[look.accent] : light(base, 0.5));
  const k = look.pattern || 'plain';
  return (x, y, s) => {
    let u = t;
    if (k === 'gingham' && ((x >> 1) + (y >> 1)) % 2) u = { l: light(t.l, 0.3), m: t.l, d: t.m, dd: t.d };
    else if (k === 'calico' && (x * 3 + y * 5) % 11 === 0) u = acc;
    else if (k === 'stripe' && (x + 32) % 3 === 0) u = acc;
    else if (k === 'plaid' && (x % 5 === 0 || y % 5 === 0)) u = x % 5 === 0 && y % 5 === 0 ? acc : { l: t.m, m: t.d, d: t.dd, dd: t.dd };
    return s < 0.22 ? u.l : s < 0.66 ? u.m : s < 0.88 ? u.d : u.dd;
  };
}
const HEADROWS = [[4, 7], [2, 9], [1, 10], [0, 11], [0, 11], [0, 11], [0, 11], [0, 11], [0, 11], [1, 10], [2, 9], [4, 7]];

// pose: { t:type, f:frame, tool }
export function drawPerson(look, dir, pose = {}) {
  const G = new Grid(FW, FH), B = BUILD[look.age] || BUILD.adult;
  const f = pose.f || 0, type = pose.t || 'idle';
  const sk = tone(SKIN[look.skin ?? 1]), hr = tone(HAIR[look.hair] || HAIR.umber);
  const top = weave(look, DYE[look.top] || DYE.cream), bot = weave({ ...look, pattern: SKIRTED.has(look.outfit) ? look.pattern : 'plain' }, DYE[look.bottom] || DYE.walnut);
  const boot = tone('#4a342b'), lea = tone('#7a5233');
  const skirt = SKIRTED.has(look.outfit), side = dir === 'side', up = dir === 'up';
  const child = look.age === 'child';
  const hw = B.hw + (look.build === 'stout' ? 1 : look.build === 'slim' ? -1 : 0);

  let bob = 0, lean = 0, crouch = 0;
  if (type === 'walk') bob = f % 2 ? -1 : 0;
  if (type === 'idle') bob = f === 1 ? 1 : 0;
  if (type === 'swing') { bob = f === 0 ? -1 : f === 2 ? 1 : 0; lean = side ? [-1, 0, 2][f] : 0; }
  if (type === 'reach') { crouch = 3 + f; lean = side ? 2 : 0; }
  if (type === 'dance') bob = f % 2 ? -2 : 0;
  if (type === 'sit') crouch = child ? 3 : 6;

  const feet = 46 + (type === 'dance' && f % 2 ? -1 : 0), cx = 16;
  const hip = feet - B.leg + 1 + crouch, sho = hip - B.torso + bob, headTop = sho - B.head - 0;
  const tx = cx + (lean ? Math.sign(lean) * Math.min(1, Math.abs(lean)) : 0), hx = cx + lean;

  // ---- legs ----
  const legs = (x, w, y0, y1, dy, back) => {
    for (let y = y0; y <= y1 - dy; y++) for (let i = 0; i < w; i++) {
      const by = y1 - dy - y, isBoot = by < (child ? 2 : 4);
      const c = isBoot ? (i === 0 ? boot.l : i < w - 1 ? boot.m : boot.d) : bot(x + i, y, back ? 0.9 : i / w + 0.1);
      G.set(x + i, y, back && !isBoot ? dark(c, 0.15) : back ? boot.d : c);
    }
    if (side) G.set(x + w, y1 - dy, boot.m);
  };
  const stride = type === 'walk' ? [0, 1, 0, -1][f] : type === 'dance' ? [1, 0, -1, 0][f] : type === 'swing' ? 1 : 0;
  const lw = child ? 3 : 4;
  if (type === 'sit' && !skirt) {
    if (side) { G.rect(cx - 2, hip - 1, 9, 4, bot(0, 0, 0.5)); G.rect(cx + 4, hip + 2, 3, feet - hip - 2, bot(0, 0, 0.6)); G.rect(cx + 4, feet - 2, 4, 3, boot.m); }
    else { G.rect(cx - 5, hip - 1, 4, feet - hip - 2, bot(0, 0, 0.3)); G.rect(cx + 1, hip - 1, 4, feet - hip - 2, bot(0, 0, 0.6)); G.rect(cx - 5, feet - 3, 4, 4, boot.m); G.rect(cx + 1, feet - 3, 4, 4, boot.m); }
  } else if (skirt) {
    const len = child ? feet - 3 : feet - 2, sway = stride;
    if (side) { G.rect(cx - 2 - stride * 2, feet - 1, 4, 2, boot.d); G.rect(cx - 1 + stride * 2, feet - 1, 5, 2, boot.m); }
    else { G.rect(cx - 5, feet - 1 - (stride > 0 ? 1 : 0), 4, 2, boot.m); G.rect(cx + 1, feet - 1 - (stride < 0 ? 1 : 0), 4, 2, boot.m); }
    if (child) G.rect(cx - (side ? 2 : 4), feet - 3, side ? 4 : 8, 2, '#efe6d2');
    for (let y = hip - 1; y <= len; y++) {
      const k = (y - hip + 1) / Math.max(1, len - hip + 1);
      const w = (side ? hw - 2 : hw - 1) + Math.round(Math.pow(k, 0.7) * (child ? 2.5 : 3.4)) + (type === 'sit' ? 1 : 0);
      const ox = Math.round(sway * k * (side ? -0.8 : 0.6));
      for (let x = -w; x < w; x++) {
        let s = (x + w) / (2 * w);
        const fold = (x + 40 + Math.round(k * 2)) % 4 === 0 && k > 0.25;
        if (fold) s += 0.3;
        if (y === len) s = Math.max(s, 0.8);
        G.set(cx + x + ox, y, bot(cx + x, y, s));
      }
    }
    if (look.outfit === 'apron') {
      const ap = tone('#f0e8d6');
      if (!up) for (let y = hip - 1; y <= len - 3; y++) {
        const k = (y - hip + 1) / (len - hip), w = side ? 3 : Math.round(hw - 2 + k * 2);
        const x0 = side ? cx + 1 : cx - w, x1 = side ? cx + 2 + Math.round(k * 4) : cx + w - 1;
        for (let x = x0; x <= x1; x++) G.set(x, y, y === len - 3 ? ap.d : x === x0 ? ap.l : x === x1 || (x + y * 0) % 5 === 2 && k > 0.4 ? ap.d : ap.m);
      } else { G.rect(cx - 2, hip - 1, 4, 2, ap.m); G.rect(cx - 2, hip + 1, 1, 5, ap.l); G.rect(cx + 1, hip + 1, 1, 6, ap.d); }
    }
  } else if (side) {
    const s = stride * (child ? 2 : 3);
    legs(cx - 2 - s, lw, hip, feet, type === 'walk' && stride < 0 ? 1 : 0, true);
    legs(cx - 2 + s, lw, hip, feet, type === 'walk' && stride > 0 ? 1 : 0, false);
    G.rect(cx - 3, hip - 1, 7, 2, bot(0, 0, 0.5));
  } else {
    const l1 = stride > 0 ? 2 : 0, l2 = stride < 0 ? 2 : 0;
    legs(cx - lw - 1, lw, hip, feet, l1, false);
    legs(cx + 1, lw, hip, feet, l2, false);
    G.rect(cx - lw - 1, hip - 1, lw * 2 + 2, 2, bot(0, 0, 0.6));
    G.col(cx, hip + 1, hip + 2, bot(0, 0, 0.95));
  }

  // ---- arms ----
  const sleeve = look.outfit === 'coat' ? weave({}, DYE[look.bottom] || DYE.charcoal) : look.outfit === 'overalls' || look.outfit === 'work' || look.outfit === 'suspenders' || look.outfit === 'vest' || skirt ? top : top;
  const rolled = look.outfit === 'suspenders' || look.outfit === 'overalls' || look.outfit === 'work';
  const alen = B.torso - (child ? 1 : 0);
  const arm = (x0, y0, x1, y1, shade) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = Math.round(x0 + (x1 - x0) * u), y = Math.round(y0 + (y1 - y0) * u);
      const bare = u > (rolled ? 0.55 : 0.78);
      const horiz = Math.abs(x1 - x0) > Math.abs(y1 - y0);
      for (let k = -1; k <= 1; k++) {
        if (bare && k === 1 && u < 0.8 && !child) continue;
        const px = horiz ? x : x + k, py = horiz ? y + k : y;
        G.set(px, py, bare ? (k < 0 ? sk.l : k === 0 ? sk.m : sk.d) : sleeve(px, py, shade + (k + 1) * 0.28));
      }
    }
    return [x1, y1];
  };
  let armsFront = [];
  const sw = type === 'walk' ? [0, 1, 0, -1][f] : 0;
  const lx = tx - hw - (side ? 0 : 1), rx = tx + hw;
  const A = (a) => arm(...a);
  const sy = sho + 2;
  let hands = null;
  if (side) {
    const mx = tx;
    if (type === 'swing') { const h = [[mx - 1, sy - 9], [mx + 8, sy - 3], [mx + 8, sy + 6]][f]; armsFront.push([mx, sy, h[0], h[1], 0.2]); hands = h; }
    else if (type === 'reach') { armsFront.push([mx, sy, mx + 7, sy + 7 + f, 0.2]); hands = [mx + 7, sy + 7 + f]; }
    else if (type === 'pour' || type === 'stir' || type === 'fish') { const h = [mx + 7, sy + 4 + (type === 'stir' ? f : 0)]; armsFront.push([mx, sy, h[0], h[1], 0.2]); hands = h; }
    else if (type === 'carry') { hands = [mx + 6, sy + 5]; armsFront.push([mx, sy, mx + 6, sy + 5, 0.2]); }
    else if (type === 'wave') armsFront.push([mx, sy, mx + 4 + f, sy - 8, 0.2]);
    else if (type === 'dance') armsFront.push([mx, sy, mx + 6, sy + [-5, 0, -5, 0][f], 0.2]);
    else { A([mx - sw * 2, sy, mx - sw * 4, sy + alen - 1, 0.75]); armsFront.push([mx, sy, mx + sw * 4, sy + alen - 1, 0.2]); }
  } else {
    const d = up ? -1 : 1;
    const both = (l, r) => { armsFront.push([lx, sy, l[0], l[1], 0.1]); armsFront.push([rx, sy, r[0], r[1], 0.45]); };
    if (type === 'swing') { const h = [[tx + 2, sy - 11], [tx + 3, sy - 2], [tx + 1, sy + 8]][f]; both([h[0] - 2, h[1] + 1], h); hands = h; }
    else if (type === 'reach') { both([tx - 3, sy + 9 + f], [tx + 3, sy + 9 + f]); hands = [tx, sy + 10 + f]; }
    else if (type === 'pour' || type === 'stir' || type === 'fish') { const o = type === 'stir' ? (f ? 1 : -1) : 0; both([tx - 3 + o, sy + 6], [tx + 3 + o, sy + 6]); hands = [tx + 2 + o, sy + 6]; }
    else if (type === 'carry') { both([tx - 4, sy + 6], [tx + 4, sy + 6]); hands = [tx, sy + 5]; }
    else if (type === 'wave') { A([lx, sy, lx, sy + alen - 1, 0.1]); armsFront.push([rx, sy, rx + 3 + f, sy - 8, 0.45]); }
    else if (type === 'dance') { const a = f % 2; both([lx - 3, sy + (a ? 3 : -6)], [rx + 3, sy + (a ? -6 : 3)]); }
    else if (type === 'sit') both([lx + 1, sy + alen - 3], [rx - 1, sy + alen - 3]);
    else { A([lx, sy + 0, lx, sy + alen - 1 + sw * d, 0.1]); A([rx, sy, rx, sy + alen - 1 - sw * d, 0.45]); }
  }

  // ---- torso ----
  const thw = side ? hw - 2 : hw, coat = look.outfit === 'coat' ? weave({}, DYE[look.bottom] || DYE.charcoal) : null;
  for (let y = sho + 0; y < hip; y++) {
    const k = (y - sho) / (hip - sho);
    const w = thw - (k < 0.12 ? 1 : 0) - (skirt && k > 0.6 ? 1 : 0);
    for (let x = -w; x < w; x++) {
      const s = (x + w) / (2 * w) * 0.9 + (k > 0.85 ? 0.15 : 0);
      G.set(tx + x, y, (coat || top)(tx + x, y, s));
    }
  }
  const T = (x, y, c) => G.set(tx + x, y, c);
  if (look.outfit === 'suspenders') {
    const c = lea;
    if (side) { G.col(tx, sho, hip - 1, c.m); } else if (up) for (let i = 0; i < B.torso; i++) { const q = Math.round(i * 3.5 / B.torso); T(-4 + q, sho + i, c.m); T(3 - q, sho + i, c.d); }
    else { G.col(tx - 4, sho, hip - 1, c.m); G.col(tx + 3, sho, hip - 1, c.d); }
    G.row(hip - 1, tx - thw, tx + thw - 1, dark(DYE[look.bottom] || DYE.walnut, 0.3));
  }
  if (look.outfit === 'overalls') {
    const b = tone(DYE[look.bottom] || DYE.indigo), y0 = sho + 4;
    for (let y = y0; y < hip + 1; y++) for (let x = side ? -thw + 1 : -4; x < (side ? thw : 4); x++) T(x, y, x < -2 ? b.l : x > 2 ? b.d : b.m);
    if (!side) { G.col(tx - 4, sho, y0, b.m); G.col(tx + 3, sho, y0, b.d); if (!up) { T(-4, y0, '#e6c46a'); T(3, y0, '#e6c46a'); G.row(y0 + 2, tx - 2, tx + 1, b.d); G.row(y0 + 5, tx - 2, tx + 1, b.dd); } } else G.col(tx, sho, y0, b.m);
  }
  if (look.outfit === 'vest') {
    const v = tone(DYE[look.accent] || DYE.walnut);
    for (let y = sho; y < hip; y++) for (let x = -thw; x < thw; x++) {
      if (!up && !side && (x === -1 || x === 0) && y < sho + 5) continue;
      if (side && x > 1 && y < sho + 4) continue;
      T(x, y, x < -thw + 2 ? v.l : x > thw - 3 ? v.d : v.m);
    }
    if (!up && !side) { for (let i = 0; i < 3; i++) T(0, sho + 5 + i * 2, '#e6c46a'); T(-3, sho + 7, '#e6c46a'); T(-2, sho + 8, '#e6c46a'); }
    if (up) G.row(hip - 3, tx - 3, tx + 2, v.dd);
  }
  if (coat && !up) {
    const sh = tone(DYE.cream), ti = tone(DYE[look.accent] || DYE.madder);
    if (!side) { for (let i = 0; i < 6; i++) for (let x = -2 + (i >> 1); x < 2 - (i >> 1); x++) T(x, sho + i, sh.m); G.rect(tx - 1, sho + 1, 2, 2, ti.m); T(-2, sho + 1, ti.l); T(1, sho + 1, ti.d); for (let i = 0; i < 2; i++) T(1, sho + 7 + i * 2, '#e6c46a'); }
    else { G.rect(tx + 2, sho, 2, 4, sh.m); T(3, sho + 1, ti.m); }
  }
  if (coat && !skirt) for (let y = hip; y < hip + 6; y++) for (let x = -thw; x < thw; x++) { if (!up && !side && Math.abs(x + 0.5) < 1 + (y - hip) * 0.4) continue; if (side && x > 1) continue; T(x, y, coat(tx + x, y, (x + thw) / (2 * thw) + 0.1)); }
  if (skirt) {
    const lace = '#f3ebda', w = tone(look.outfit === 'skirt' ? DYE.walnut : DYE[look.accent] || DYE.cream);
    if (!up) { if (side) { G.rect(tx + 1, sho, 3, 1, lace); } else { G.row(sho, tx - 3, tx + 2, lace); T(-1, sho + 1, lace); T(0, sho + 1, look.accent ? tone(DYE[look.accent]).m : lace); } }
    if (look.outfit === 'apron') {
      const ap = tone('#f0e8d6');
      if (!up) { for (let y = sho + 3; y < hip; y++) for (let x = side ? 0 : -3; x < 3; x++) T(x, y, x === (side ? 0 : -3) ? ap.l : x === 2 ? ap.d : ap.m); if (!side) { G.col(tx - 4, sho, sho + 3, ap.m); G.col(tx + 3, sho, sho + 3, ap.d); } }
      else { G.line(tx - 4, sho, tx - 1, hip - 2, ap.m); G.line(tx + 3, sho, tx, hip - 2, ap.d); }
    } else G.row(hip - 1, tx - thw + 1, tx + thw - 2, w.d);
    if (!up && !side && look.outfit !== 'apron') for (let i = 0; i < 3; i++) T(0, sho + 3 + i * 2, w.d);
  }
  if (look.shawl) {
    const s = weave({ pattern: 'plaid', accent: 'cream' }, DYE[look.shawl] || DYE.plum);
    for (let y = sho - 0; y < sho + 6; y++) { const w = thw + 1; for (let x = -w; x < w; x++) { if (!up && !side && y > sho + 2 && Math.abs(x + 0.5) < (y - sho - 2)) continue; T(x, y, s(tx + x, y, (x + w) / (2 * w))); } }
    if (!up) T(0, sho + 2, '#e6c46a');
  }
  if (look.neck && !coat && !skirt) { const n = tone(DYE[look.neck]); if (!up) { G.row(sho - 0, tx - 3, tx + 2, n.m); if (!side) { G.row(sho + 1, tx - 2, tx + 1, n.m); T(-1, sho + 2, n.d); T(0, sho + 2, n.d); } } else { G.row(sho, tx - 3, tx + 2, n.m); G.row(sho + 1, tx - 1, tx, n.d); } }

  // ---- head ----
  const hh = B.head, X = (x, y, c) => G.set(hx - 6 + x, headTop + y, c);
  const row = (y) => HEADROWS[Math.min(11, Math.round(y * 11 / (hh - 1)))];
  const style = look.style || 'short', hat = look.hat || 'none', acc = tone(DYE[look.accent] || DYE.madder);
  const hatc = tone(hat === 'straw' ? '#e2c069' : hat === 'bonnet' || hat === 'kerchief' ? DYE[look.hatColor || look.top] || DYE.cream : DYE[look.hatColor] || DYE.walnut);
  const hairc = (x, y) => ((y === 1 || y === 2) && x > 1 && x < 7 && (x + y) % 4 ? hr.l : x > 9 ? hr.dd : (x + (y >> 2)) % 4 === 0 ? hr.d : x > 7 ? hr.d : hr.m);

  // long hair falls behind the shoulders (over them when seen from behind)
  const longHair = () => {
    if (style === 'long') { const L = child ? 13 : 17; for (let y = 4; y < L; y++) { if (side) for (let x = -1; x < 5; x++) X(x, y, hairc(x, y)); else for (let x = -1; x < 13; x++) { if (!up && x > 1 && x < 10) continue; X(x, y, hairc(x, y)); } } }
    if (style === 'braid') { const L = child ? 17 : 20; for (let y = 9; y < L; y++) for (let k = 0; k < 3; k++) { const x = (side ? 0 : up ? 5 : 11) + k; X(x, y, (y + k) % 3 === 0 ? hr.dd : k === 0 ? hr.l : hr.m); } const bx = side ? 0 : up ? 5 : 11; G.rect(hx - 6 + bx, headTop + L, 3, 1, acc.m); X(bx + 1, L + 1, hr.m); }
    if (style === 'braids') { const L = child ? 15 : 18; for (const bx of side ? [1] : [-1, 11]) { for (let y = 7; y < L; y++) for (let k = 0; k < 2; k++) X(bx + k, y, (y + k) % 3 === 0 ? hr.dd : k ? hr.d : hr.l); X(bx, L, acc.m); X(bx + 1, L, acc.d); X(bx, L + 1, hr.m); } }
  };
  if (!up && style !== 'braids' && style !== 'braid') longHair();
  if (!up && !side && (hat === 'bonnet')) for (let y = 1; y < hh + 2; y++) { X(-1, y, hatc.d); X(12, y, hatc.dd); }
  // neck
  if (!up) G.rect(hx - 2 + (side ? -1 : 0), headTop + hh - 1, 4, 2, sk.d); else G.rect(hx - 2, headTop + hh - 1, 4, 2, sk.d);
  // skull
  for (let y = 0; y < hh; y++) { const [a, b] = row(y); for (let x = a; x <= b; x++) X(x, y, up ? sk.m : x > b - 2 ? sk.d : x === a && y < hh - 2 ? sk.l : sk.m); }
  if (side) { X(12, 8, sk.m); X(11, hh - 2, null); X(10, hh - 1, null); }

  const eyeY = hh - 5, blink = pose.blink;
  const iris = '#33222a';
  if (!up) {
    if (side) {
      if (blink) X(9, eyeY + 1, sk.dd); else { X(9, eyeY, iris); X(9, eyeY + 1, iris); X(10, eyeY, '#fff6e6'); }
      X(9, eyeY - 2, hr.d); X(10, eyeY - 2, hr.d); X(8, eyeY + 2, mix(sk.m, '#e06a5a', 0.4)); X(10, eyeY + 3, sk.dd);
    } else {
      for (const [ex, wx] of [[3, 4], [8, 7]]) {
        if (blink) { X(ex, eyeY + 1, sk.dd); X(wx, eyeY + 1, sk.dd); } else { X(ex, eyeY, iris); X(ex, eyeY + 1, iris); X(wx, eyeY, '#fff6e6'); X(wx, eyeY + 1, '#e9d9d0'); }
        X(ex, eyeY - 2, hr.d); X(wx, eyeY - 2, hr.d);
      }
      X(2, eyeY + 2, mix(sk.m, '#e06a5a', 0.4)); X(9, eyeY + 2, mix(sk.m, '#e06a5a', 0.4));
      X(5, eyeY + 1, sk.l); X(6, eyeY + 1, sk.d); X(5, eyeY + 3, sk.dd); X(6, eyeY + 3, sk.dd);
      if (type === 'dance' || type === 'wave' || pose.smile) { X(4, eyeY + 2, sk.dd); X(7, eyeY + 2, sk.dd); }
    }
  }
  // beard
  const beard = look.beard || 'none';
  if (!up && beard !== 'none') {
    const m = eyeY + 2;
    if (beard === 'stubble') { const s = mix(sk.m, hr.m, 0.35); if (side) { for (let x = 6; x < 11; x++) X(x, hh - 2, s); } else for (let x = 2; x < 10; x++) { X(x, hh - 2, s); if (x > 3 && x < 8) X(x, hh - 1, s); } }
    if (beard === 'moustache' || beard === 'full' || beard === 'long') { if (side) { X(9, m, hr.m); X(10, m, hr.m); X(11, m, hr.d); } else { for (let x = 3; x < 9; x++) X(x, m, x < 5 ? hr.l : hr.m); X(3, m + 1, hr.m); X(8, m + 1, hr.d); } }
    if (beard === 'full' || beard === 'long') {
      if (side) { for (let y = m - 1; y < hh + 1; y++) for (let x = 5; x < 11; x++) if (y > m || x < 7) X(x, y, x < 7 ? hr.m : hr.d); }
      else { for (let y = m - 1; y <= hh; y++) for (let x = 0; x < 12; x++) { const [a, b] = y < hh ? row(y) : [4, 7]; if (x < a || x > b) continue; if (y <= m && x > 1 && x < 10) continue; if (y === m + 1 && (x === 5 || x === 6)) continue; X(x, y, x < 4 ? hr.l : x > 8 ? hr.dd : (x + y) % 3 ? hr.m : hr.d); } }
      if (beard === 'long') for (let y = hh; y < hh + 5; y++) { const w = 3 - ((y - hh) >> 1); for (let x = -w; x < w; x++) X((side ? 9 : 6) + x, y, x < 0 ? hr.m : hr.d); }
    }
    if (beard === 'chops') { if (side) G.rect(hx - 6 + 5, headTop + eyeY - 1, 2, 5, hr.m); else { G.rect(hx - 6, headTop + eyeY - 1, 2, 5, hr.m); G.rect(hx + 4, headTop + eyeY - 1, 2, 5, hr.d); } }
  }
  // hair on the head
  const cover = hat === 'straw' || hat === 'felt' || hat === 'cap' || hat === 'bowler';
  if (style !== 'bald') {
    const puff = style === 'curly' ? 1 : 0;
    if (up) {
      const bottom = style === 'short' || style === 'parted' ? hh - 3 : style === 'curly' ? hh - 1 : hh - 2;
      for (let y = -puff; y <= bottom; y++) { const [a, b] = row(Math.max(0, y)); for (let x = a - puff; x <= b + puff; x++) X(x, y, puff && (x * 7 + y * 3) % 6 === 0 && x < 7 && y < 5 ? hr.l : puff && (x * 5 + y * 3) % 7 === 0 ? hr.dd : hairc(x, y)); }
    } else if (side) {
      const back = style === 'short' || style === 'parted' ? hh - 3 : hh - 1;
      for (let y = -puff; y <= back; y++) { const [a, b] = row(Math.max(0, y)); const front = y < 2 ? b : y < 4 ? b - 1 : y < 6 ? 6 : 4; for (let x = a - puff; x <= front; x++) X(x, y, puff && (x * 7 + y * 3) % 6 === 0 && x < 7 && y < 5 ? hr.l : puff && (x * 5 + y * 3) % 7 === 0 ? hr.dd : hairc(x, y)); }
      X(6, eyeY + 1, sk.m); X(6, eyeY + 2, sk.d); X(5, eyeY + 1, sk.d);
    } else {
      for (let y = -puff; y < 4; y++) { const [a, b] = row(Math.max(0, y)); for (let x = a - puff; x <= b + puff; x++) { if (y === 3) { const gap = style === 'parted' ? x > 3 && x < 10 : style === 'short' ? (x > 2 && x < 5) || (x > 6 && x < 9) : x > 2 && x < 9; if (gap) continue; } X(x, y, puff && (x * 7 + y * 3) % 6 === 0 && x < 7 && y < 5 ? hr.l : puff && (x * 5 + y * 3) % 7 === 0 ? hr.dd : hairc(x, y)); } }
      if (style === 'parted') { X(4, 0, sk.d); X(4, 1, sk.d); X(4, 2, sk.d); }
      const sideLen = style === 'short' || style === 'parted' ? 5 : style === 'curly' ? hh - 3 : hh - 4;
      for (let y = 3; y <= sideLen; y++) { X(0 - puff, y, hr.m); X(0, y, hr.m); X(11, y, hr.d); X(11 + puff, y, hr.dd); if (y < 6) { X(1, y, hr.m); X(10, y, hr.d); } }
    }
    if (style === 'bun') { if (side) { G.ball(hx - 7, headTop + 7, 2.4, 2.6, hr.m); X(1, 6, hr.dd); X(1, 7, hr.dd); } else if (up) G.ball(hx - 0.5, headTop + 5, 3.5, 3, hr.m); else if (!cover && hat !== 'bonnet') G.ball(hx - 0.5, headTop - 2, 3, 2.4, hr.m); }
    if (style === 'coils') for (const [bx, by] of side ? [[-6, 1]] : [[-7, 1], [6, 1]]) if (!cover || !side) G.ball(hx + bx, headTop + by + (cover ? 6 : 0), 2.6, 2.6, hr.m);
    if (up || style === 'braids' || style === 'braid') longHair();
  }
  if (look.glasses && !up) { const g = '#d9b45a'; if (side) { X(8, eyeY, g); X(8, eyeY + 1, g); X(11, eyeY, g); X(9, eyeY + 2, g); X(10, eyeY + 2, g); X(7, eyeY, g); X(6, eyeY, g); } else { for (const x0 of [2, 7]) { X(x0, eyeY, g); X(x0 + 3, eyeY, g); X(x0 + 1, eyeY + 2, g); X(x0 + 2, eyeY + 2, g); X(x0, eyeY + 1, g); X(x0 + 3, eyeY + 1, g); X(x0 + 1, eyeY - 1, g); X(x0 + 2, eyeY - 1, g); } } }

  // ---- hats ----
  const brim = (y, a, b) => { for (let x = a; x <= b; x++) X(x, y, x < a + 3 ? hatc.l : x > b - 3 ? hatc.d : hatc.m); };
  if (hat === 'straw' || hat === 'felt') {
    const w = hat === 'straw' ? 5 : 4, bend = side ? 0 : 0;
    for (let y = -4; y < 1; y++) { const a = y === -4 ? 3 : 2, b = y === -4 ? 8 : 9; for (let x = a; x <= b; x++) X(x, y, y >= -1 ? acc.m : x < 4 ? hatc.l : x > 7 ? hatc.d : hat === 'straw' && (x + y) % 2 ? hatc.l : hatc.m); }
    if (hat === 'felt') { X(5, -4, hatc.dd); X(6, -4, hatc.dd); }
    brim(1, -w + 1, 11 + w - 1); brim(2, -w, 11 + w); for (let x = -w + 1; x < 11 + w; x++) if (x < 0 || x > 11 || up) X(x, 3, hatc.dd); else X(x, 3, dark(G.get(hx - 6 + x, headTop + 3) || sk.m, 0.35));
    void bend;
  }
  if (hat === 'cap') { for (let y = -2; y < 2; y++) for (let x = y === -2 ? 2 : 0; x <= (y === -2 ? 9 : 11); x++) X(x, y, x < 3 ? hatc.l : x > 8 ? hatc.d : (x + y) % 4 === 0 ? hatc.d : hatc.m); if (side) brim(2, 7, 14); else if (!up) brim(2, 1, 10); else brim(1, 0, 11); X(5, -3, hatc.d); }
  if (hat === 'bowler') { for (let y = -4; y < 1; y++) { const a = y === -4 ? 4 : y === -3 ? 2 : 1, b = 11 - a; for (let x = a; x <= b; x++) X(x, y, y === 0 ? acc.d : x < 4 ? hatc.l : x > 7 ? hatc.d : hatc.m); } brim(1, -2, 13); }
  if (hat === 'bonnet') {
    if (up) { for (let y = -2; y <= hh + 2; y++) { const [a, b] = row(clampRow(y, hh)); const e = y > hh - 1 ? 0 : 1; for (let x = a - e; x <= b + e; x++) X(x, y, y === hh - 2 ? hatc.dd : x < 4 ? hatc.l : x > 8 ? hatc.d : (x + 20) % 3 === 0 ? hatc.d : hatc.m); } }
    else if (side) { for (let y = -2; y <= hh + 1; y++) { const [a, b] = row(clampRow(y, hh)); const front = y < 3 ? b + 2 : 7; for (let x = a - 1; x <= front; x++) { if (y > hh - 2 && x > 4) continue; X(x, y, x > front - 2 ? hatc.l : (x + 20) % 3 === 0 ? hatc.d : hatc.m); } } for (let y = 3; y < hh; y++) { X(8, y, y < 6 ? hatc.dd : null || G.get(hx + 2, headTop + y)); } X(7, hh, acc.m); X(8, hh + 1, acc.m); }
    else { for (let y = -2; y < 3; y++) { const [a, b] = y < 0 ? [3 + y * 0 - (y === -1 ? 2 : 0), 8 + (y === -1 ? 2 : 0)] : row(y); for (let x = a - 1; x <= b + 1; x++) X(x, y, y === 2 ? hatc.dd : x < 4 ? hatc.l : x > 8 ? hatc.d : hatc.m); } for (let y = 2; y < hh - 1; y++) { X(-1, y, hatc.l); X(0, y, hatc.m); X(11, y, hatc.d); X(12, y, hatc.d); } X(4, hh, acc.m); X(5, hh, acc.l); X(6, hh, acc.m); X(7, hh, acc.m); X(4, hh + 1, acc.d); X(7, hh + 1, acc.d); }
  }
  if (hat === 'kerchief') { for (let y = -1; y < 3; y++) { const [a, b] = row(Math.max(0, y)); for (let x = a; x <= (side ? Math.min(b, 9) : b); x++) X(x, y, (x + y * 2) % 5 === 0 ? acc.l : x < 4 ? hatc.l : x > 8 ? hatc.d : hatc.m); } if (up) { for (let y = 3; y < 8; y++) for (let x = 1 + (y - 3); x < 11 - (y - 3); x++) X(x, y, x > 7 ? hatc.d : hatc.m); } if (side) { X(-1, 4, hatc.m); X(-2, 5, hatc.d); X(-1, 5, hatc.m); X(-2, 6, hatc.d); } }
  if (hat === 'ribbon') { if (up) { G.rect(hx - 3, headTop + 3, 6, 2, acc.m); X(5, 3, acc.dd); X(6, 3, acc.dd); X(3, 5, acc.d); X(8, 5, acc.d); } else if (side) { G.rect(hx - 6, headTop + 1, 3, 3, acc.m); X(1, 2, acc.dd); } else { G.rect(hx + 1, headTop - 1, 5, 2, acc.m); X(9, 0, acc.dd); X(7, 1, acc.d); X(11, 1, acc.d); } }

  armsFront.forEach(A);
  if (pose.tool && hands) drawTool(G, pose.tool, hands, dir, type, f);
  G.outline();
  return G;
}
const clampRow = (y, hh) => Math.max(0, Math.min(hh - 1, y));

function drawTool(G, tool, [x, y], dir, type, f) {
  const w = tone('#a9763f'), m = tone('#a7adb5'), side = dir === 'side';
  if (type === 'swing') {
    const ang = side ? [-2.3, -0.7, 0.55][f] : [-1.75, -1.2, 1.2][f];
    const L = side && f ? (f === 2 ? 8 : 7) : 12, x1 = Math.round(x + Math.cos(ang) * L), y1 = Math.round(y + Math.sin(ang) * L), xb = Math.round(x - Math.cos(ang) * 4), yb = Math.round(y - Math.sin(ang) * 4);
    G.line(xb, yb, x1, y1, (u) => (u < 0.5 ? w.d : w.m));
    const nx = Math.round(-Math.sin(ang)), ny = Math.round(Math.cos(ang));
    if (tool === 'axe') { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) G.set(x1 + nx * i - j * Math.sign(Math.cos(ang) || 1), y1 + ny * i - (j ? 1 : 0), i === 3 ? m.l : m.d); }
    else if (tool === 'hoe') for (let i = -1; i < 5; i++) { G.set(x1 + nx * i, y1 + ny * i, m.m); G.set(x1 + nx * i + 1, y1 + ny * i, m.l); }
    else if (tool === 'pick') for (let i = -4; i < 5; i++) G.set(x1 + nx * i, y1 + ny * i + (Math.abs(i) > 2 ? 1 : 0), Math.abs(i) > 2 ? m.l : m.m);
    else { G.rect(x1 - 2, y1 - 1, 5, 3, m.m); G.row(y1 - 1, x1 - 2, x1 + 2, m.l); }
  } else if (tool === 'can') {
    const c = tone('#7f96a0'), s = 1;
    G.rect(x - 1 + s, y - 1, 6, 6, c.m); G.col(x - 1 + s, y - 1, y + 4, c.l); G.col(x + 4 + s, y - 1, y + 4, c.d); G.line(x + 5 + s, y + 2, x + 8 + s, y - 1, c.m); G.row(y - 3, x + s, x + 3 + s, c.d); G.set(x + s - 1, y - 2, c.d); G.set(x + 4 + s, y - 2, c.d);
  } else if (tool === 'rod') { G.line(x, y, side ? x + 8 : x + 5, y - 14, w.m); }
  else if (tool === 'spoon') { G.line(x, y - 2, x + (side ? 2 : 0), y + 6, w.m); G.set(x + 1, y + 6, w.l); }
  else if (tool === 'basket') { const b = tone('#b98a4a'); for (let j = 0; j < 5; j++) for (let i = -4; i < 5 - (j > 3 ? 1 : 0); i++) G.set(x + i, y + j - 1, (i + j) % 2 ? b.m : j === 0 ? b.l : b.d); G.set(x - 2, y - 2, '#c0453a'); G.set(x, y - 2, '#d9a441'); G.set(x + 2, y - 2, '#6f8f4a'); G.set(x - 1, y - 2, '#c0453a'); G.set(x + 1, y - 2, '#6f8f4a'); }
}

// ---------- per-person sheet, frames painted on demand ----------
const COLS = 16, ROWS = 8;
export class Sheet {
  constructor(look) {
    this.look = look;
    [this.canvas, this.g] = cv(COLS * FW, ROWS * FH);
    this.tex = texture(this.canvas, false);
    this.slots = new Map();
  }
  frame(dir, t, f, tool, blink) {
    const k = `${dir}|${t}|${f}|${tool || ''}|${blink ? 1 : 0}`;
    let i = this.slots.get(k);
    if (i === undefined) {
      if (this.slots.size >= COLS * ROWS) { this.slots.clear(); this.g.clearRect(0, 0, this.canvas.width, this.canvas.height); }
      i = this.slots.size;
      drawPerson(this.look, dir, { t, f, tool, blink }).blit(this.g, (i % COLS) * FW, Math.floor(i / COLS) * FH);
      this.slots.set(k, i);
      this.tex.needsUpdate = true;
    }
    return [(i % COLS) / COLS, 1 - (Math.floor(i / COLS) + 1) / ROWS];
  }
  redraw(look) { this.look = look; this.slots.clear(); this.g.clearRect(0, 0, this.canvas.width, this.canvas.height); this.tex.needsUpdate = true; }
}
export const SHEET_REP = new THREE.Vector2(1 / COLS, 1 / ROWS);


// ---------- tintype portraits ----------
export const PW = 64, PH = 72;
export function drawPortrait(look, mood = 'calm') {
  const G = new Grid(PW, PH), child = look.age === 'child', elder = look.age === 'elder', youth = look.age === 'youth';
  const sk = tone(SKIN[look.skin ?? 1]), hr = tone(HAIR[look.hair] || HAIR.umber), blushC = mix(sk.m, '#dd5f55', 0.38);
  const top = weave(look, DYE[look.top] || DYE.cream), acc = tone(DYE[look.accent] || DYE.madder);
  const coat = look.outfit === 'coat' ? weave({}, DYE[look.bottom] || DYE.charcoal) : null;
  const skirt = SKIRTED.has(look.outfit), style = look.style || 'short', hat = look.hat || 'none', beard = look.beard || 'none';
  const cx = 32, dy = child ? 8 : youth ? 3 : 0, hw = child ? 12 : 13, hh = child ? 26 : 30, ht = 15 + dy, chin = ht + hh;
  const hairPx = (x, y) => { const k = (x - cx) / 16, w = Math.sin(x * 1.1 + y * 0.16) + Math.sin(x * 0.45 - y * 0.1); return y < ht + 4 && k < 0.2 && w > -0.4 ? hr.l : k > 0.62 ? hr.dd : w > 1.1 ? hr.l : w < -0.9 ? hr.d : k > 0.35 ? hr.d : hr.m; };
  const curlPx = (x, y) => { const v = (Math.sin(x * 1.7 + Math.sin(y) * 2) + Math.cos(y * 1.6 + x * 0.4)); return v > 0.9 ? hr.l : v < -0.7 ? hr.dd : x > cx + 8 ? hr.d : hr.m; };
  const curly = style === 'curly' || style === 'coils', H = curly ? curlPx : hairPx;
  const faceHalf = (y) => { const t = (y - ht) / hh; if (t < 0.12) return hw * (0.72 + t * 2.3); if (t < 0.6) return hw; const u = (t - 0.6) / 0.4; return hw * (1 - (look.build === 'stout' ? 0.32 : 0.5) * u * u) - (u > 0.94 ? 2 : 0); };

  // back hair
  if (style === 'long') for (let y = ht + 4; y < Math.min(PH, chin + 16); y++) { const w = hw + 4 + Math.round(Math.sin(y * 0.3) * 0.8); for (let x = cx - w; x <= cx + w; x++) G.set(x, y, H(x, y)); }
  if (curly) G.disc(cx, ht + 11, hw + (style === 'curly' ? 5 : 2), 15, (a, b, x, y) => H(x, y));
  if (style === 'coils') { for (const s of [-1, 1]) G.disc(cx + s * (hw + 1), ht - 1, 7, 7, (a, b, x, y) => H(x, y)); }
  if (style === 'bun' && !['straw', 'felt', 'bowler', 'cap', 'bonnet'].includes(hat)) G.disc(cx, ht - 5, 8, 6.5, (a, b, x, y) => H(x, y));

  // shoulders
  const shw = child ? 18 : look.build === 'stout' ? 27 : look.build === 'slim' ? 22 : 25;
  for (let y = chin + 2; y < PH; y++) { const t = (y - chin - 2) / 9; const w = Math.round(8 + (shw - 8) * Math.sqrt(Math.min(1, t))); for (let x = cx - w; x <= cx + w; x++) G.set(x, y, (coat || top)(x, y, clampf((x - cx + w) / (2 * w) * 0.95 + (y - chin < 6 ? 0.05 : 0)))); }
  // neck
  for (let y = chin - 5; y < chin + 5; y++) for (let x = cx - 5; x <= cx + 4; x++) G.set(x, y, y < chin + 1 ? sk.dd : x > cx + 1 ? sk.d : sk.m);
  // clothing detail
  const V = (y0, h, c) => { for (let i = 0; i < h; i++) for (let x = -(h - i) * 0.7; x <= (h - i) * 0.7; x++) G.set(cx + x, y0 + i, c); };
  const lace = tone('#f3ebda'), brass = '#e6c46a';
  if (look.outfit === 'suspenders') { for (let y = chin + 3; y < PH; y++) for (const s of [-1, 1]) { const x = cx + s * (12 + (y - chin) * 0.05); G.rect(x - 1, y, 4, 1, '#7a5233'); G.set(x - 1, y, '#9c7146'); G.set(x + 2, y, '#553823'); } }
  if (look.outfit === 'overalls') { const b = tone(DYE[look.bottom] || DYE.indigo); for (let y = chin + 13; y < PH; y++) for (let x = cx - 13; x <= cx + 13; x++) G.set(x, y, x < cx - 9 ? b.l : x > cx + 8 ? b.d : (x + y) % 6 === 0 ? b.d : b.m); for (const s of [-12, 10]) { for (let y = chin + 4; y < chin + 14; y++) G.rect(cx + s, y, 4, 1, y % 5 ? b.m : b.d); G.rect(cx + s + 1, chin + 13, 2, 2, brass); } }
  if (look.outfit === 'vest') { const v = tone(DYE[look.accent] || DYE.walnut); for (let y = chin + 4; y < PH; y++) for (let x = cx - 18; x <= cx + 18; x++) { if (Math.abs(x - cx) < Math.max(1, 12 - (y - chin - 4))) continue; G.set(x, y, Math.abs(x - cx) === Math.max(1, 12 - (y - chin - 4)) ? v.l : x < cx - 11 ? v.l : x > cx + 9 ? v.d : (x + y) % 7 === 0 ? v.d : v.m); } for (let i = 0; i < 2; i++) G.rect(cx + 1, chin + 17 + i * 6, 2, 2, brass); }
  if (!skirt && !coat && look.outfit !== 'none') { for (let i = 0; i < 5; i++) { G.rect(cx - 8 + i, chin + 1 + i, 4, 2, top(1, 1, 0.1)); G.rect(cx + 5 - i, chin + 1 + i, 4, 2, top(1, 1, 0.6)); } if (look.outfit !== 'vest') for (let y = chin + 9; y < PH; y += 5) G.rect(cx, y, 2, 2, '#efe6d2'); }
  if (coat) { V(chin + 2, 16, lace.m); G.rect(cx - 7, chin + 1, 6, 4, lace.l); G.rect(cx + 1, chin + 1, 6, 4, lace.d); G.disc(cx - 4, chin + 6, 4, 2.6, acc.m); G.disc(cx + 4, chin + 6, 4, 2.6, acc.d); G.rect(cx - 1, chin + 5, 3, 3, acc.l); for (let i = 0; i < 14; i++) { G.rect(cx - 13 + i * 0.8, chin + 4 + i, 3, 1, coat(1, 1, 0.1)); G.rect(cx + 11 - i * 0.8, chin + 4 + i, 3, 1, coat(1, 1, 0.95)); } }
  if (skirt) { for (let x = -9; x <= 9; x++) { const y = chin + 2 + Math.round(Math.abs(x) * -0.1 + (x * x) * 0.012); G.rect(cx + x, y, 1, 4, (x & 1) ? lace.d : lace.l); G.set(cx + x, y + 4, (x & 1) ? null || lace.d : lace.m); } if (look.outfit === 'apron') { const ap = tone('#f0e8d6'); for (let y = chin + 14; y < PH; y++) for (let x = cx - 11; x <= cx + 11; x++) G.set(x, y, y < chin + 16 ? ap.l : x > cx + 7 || (x + 60) % 6 === 0 ? ap.d : ap.m); for (const s of [-12, 9]) for (let y = chin + 5; y < PH; y++) { G.rect(cx + s, y, 4, 1, s < 0 ? ap.m : ap.d); if (y % 2) G.set(cx + s + (s < 0 ? -1 : 4), y, ap.d); } } else for (let y = chin + 9; y < PH; y += 4) G.rect(cx, y, 2, 2, acc.m); G.disc(cx, chin + 5, 2.6, 2.6, brass); G.disc(cx, chin + 5, 1.4, 1.4, acc.m); }
  if (look.shawl) { const s = weave({ pattern: 'plaid', accent: 'cream' }, DYE[look.shawl] || DYE.plum); for (let y = chin + 3; y < PH; y++) for (let x = cx - shw - 1; x <= cx + shw + 1; x++) { if (!G.get(x, y) && y < chin + 9) continue; if (Math.abs(x - cx) < (y - chin - 3) * 0.55) continue; if (Math.abs(x - cx) < 6 && y < chin + 5) continue; G.set(x, y, s(x, y, clampf((x - cx + 26) / 52))); } G.disc(cx, chin + 5, 2.4, 2.4, brass); }
  if (look.neck && !skirt && !coat) { const n = tone(DYE[look.neck]); for (let y = chin; y < chin + 6; y++) for (let x = -9; x <= 9; x++) if (Math.abs(x) < 10 - (y - chin) * 0.6) G.set(cx + x, y, x < -4 ? n.l : x > 4 ? n.d : (x + y) % 5 ? n.m : n.d); G.disc(cx, chin + 7, 3, 2.5, n.m); G.line(cx - 1, chin + 9, cx - 4, chin + 13, n.d, 2); G.line(cx + 1, chin + 9, cx + 4, chin + 12, n.m, 2); }

  // face
  for (let y = ht; y < chin; y++) { const w = Math.round(faceHalf(y)); for (let x = -w; x <= w - 1; x++) { const s = x / w + (y - ht) / hh * 0.25; G.set(cx + x, y, s > 0.95 ? sk.dd : s > 0.66 ? sk.d : s < -0.62 && y < chin - 8 ? sk.l : sk.m); } }
  for (const s of [-1, 1]) { const ex = cx + (s < 0 ? -hw - 2 : hw); G.rect(ex, ht + 13, 2, 6, s < 0 ? sk.m : sk.d); G.set(ex + (s < 0 ? 1 : 0), ht + 15, sk.dd); }
  const ey = ht + (child ? 13 : 14), ex = child ? 7 : 7;
  const iris = look.eyes || (look.skin > 2 ? '#4a2f22' : ['#5b7a86', '#5a4632', '#66784a'][(look.skin * 7 + (look.hair || '').length) % 3]);
  const smile = mood === 'happy' || mood === 'love';
  for (const s of [-1, 1]) {
    const x0 = cx + (s < 0 ? -ex - 3 : ex - 3);
    if (mood === 'happy' && !child || mood === 'love') { G.row(ey + 2, x0 + 1, x0 + 4, '#3a2528'); G.set(x0, ey + 3, '#3a2528'); G.set(x0 + 5, ey + 3, '#3a2528'); }
    else {
      const h = mood === 'surprise' ? 5 : 4;
      G.rect(x0, ey, 6, h, '#fff7ea'); G.rect(x0 + (s < 0 ? 2 : 1), ey, 3, h, iris); G.rect(x0 + (s < 0 ? 3 : 2), ey + 1, 1, 2, '#1d1418'); G.set(x0 + (s < 0 ? 2 : 1), ey, '#ffffff');
      G.row(ey - 1, x0, x0 + 5, '#3a2528'); if (skirt || child) { G.set(x0 + (s < 0 ? -1 : 6), ey - 2, '#3a2528'); G.set(x0 + (s < 0 ? -1 : 6), ey - 1, '#3a2528'); }
      G.row(ey + h, x0 + 1, x0 + 4, sk.d);
    }
    const by = ey - (mood === 'surprise' ? 6 : 4), tilt = mood === 'sad' ? -s : mood === 'stern' ? s : 0, bc = hat === 'none' && style === 'bald' ? hr.m : hr.d;
    for (let i = 0; i < 6; i++) { const yy = by + Math.round(((i - 2.5) / 5) * tilt * -3) + (i === (s < 0 ? 0 : 5) ? 1 : 0); G.set(x0 + i, yy, bc); if (!skirt && !child) G.set(x0 + i, yy + 1, i % 2 ? bc : hr.m); }
    G.disc(cx + s * 9 - (s > 0 ? 1 : 0), ey + 8, 2.6, 1.6, blushC);
  }
  // nose, mouth, years
  G.col(cx, ey + 3, ey + 6, sk.d); G.row(ey + 7, cx - 2, cx + 1, sk.d); G.set(cx - 1, ey + 5, sk.l); G.set(cx + 1, ey + 6, sk.dd);
  const my = ey + (child ? 10 : 11), lip = skirt ? mix(sk.d, '#b8433c', 0.5) : sk.dd;
  if (smile) { G.row(my, cx - 4, cx + 3, '#6b2b2b'); G.row(my + 1, cx - 3, cx + 2, '#fff4e6'); G.row(my + 2, cx - 2, cx + 1, lip); G.set(cx - 5, my - 1, sk.dd); G.set(cx + 4, my - 1, sk.dd); }
  else if (mood === 'sad') { G.row(my, cx - 2, cx + 1, lip); G.set(cx - 3, my + 1, lip); G.set(cx + 2, my + 1, lip); }
  else if (mood === 'surprise') { G.disc(cx - 0.5, my + 0.5, 2, 2.2, '#6b2b2b'); }
  else { G.row(my, cx - 3, cx + 2, lip); G.set(cx + 3, my - 1, lip); G.row(my + 2, cx - 1, cx, sk.d); }
  if (elder) { for (const s of [-1, 1]) { G.set(cx + s * 12 - (s > 0), ey + 2, sk.dd); G.set(cx + s * 12 - (s > 0), ey + 4, sk.dd); G.line(cx + s * 5, my - 3, cx + s * 6, my + 1, sk.d); } G.row(ht + 7, cx - 5, cx + 4, sk.d); }
  if ((look.hair === 'copper' || look.hair === 'auburn') && look.skin < 2) for (const [a, b] of [[-8, 6], [-6, 7], [-10, 7], [6, 6], [8, 7], [4, 7]]) G.set(cx + a, ey + b, mix(sk.m, '#a8562c', 0.45));

  // beard
  if (beard === 'stubble') for (let y = my - 2; y < chin; y++) { const w = Math.round(faceHalf(y)); for (let x = -w; x < w; x++) if ((x + y) % 2 && !(Math.abs(x) < 5 && y <= my + 1) && (y > my || Math.abs(x) > 7)) G.set(cx + x, y, mix(sk.d, hr.d, 0.35)); }
  if (beard === 'full' || beard === 'long' || beard === 'chops') for (let y = ey + 5; y < chin + (beard === 'long' ? 15 : beard === 'full' ? 5 : -5); y++) { const past = Math.max(0, y - chin + 3); const w = Math.round(y < chin - 3 ? faceHalf(y) + 1 : Math.max(2, faceHalf(chin - 4) - past * (beard === 'long' ? 0.42 : 1))); for (let x = -w; x < w; x++) { const inner = beard === 'chops' ? 7 : y < my - 2 ? 10 - (y - ey - 5) * 0.4 : y < my + 3 ? 0 : -1; if (Math.abs(x + 0.5) < inner) continue; if (y >= my && y < my + 2 && Math.abs(x + 0.5) < 4) continue; G.set(cx + x, y, H(cx + x, y)); } }
  if (beard === 'moustache' || beard === 'full' || beard === 'long') for (let x = -7; x < 7; x++) { const a = Math.abs(x + 0.5), y = my - 2 + (a > 5 ? 1 : 0); G.set(cx + x, y, x < -1 ? hr.l : hr.m); G.set(cx + x, y + 1, a < 1 ? sk.d : x < 0 ? hr.m : hr.d); if (beard === 'moustache' && a > 5) G.set(cx + x, y + 2, hr.d); }

  // front hair
  if (style !== 'bald') {
    const line = (x) => { const a = Math.abs(x) / hw; if (style === 'parted') { const d = x + 5; return ht + 4 + Math.min(9, Math.abs(d) * 0.55) - (Math.abs(d) < 1 ? 3 : 0); } if (style === 'short') return ht + 6 + Math.round(Math.sin(x * 0.9) * 1.4) + (a > 0.8 ? 5 : 0); if (curly) return ht + 6 + Math.round(Math.sin(x * 1.3)) + (a > 0.78 ? 6 : 0); return ht + 4 + Math.round(Math.pow(a, 2.2) * 11); };
    for (let x = -hw - 1; x <= hw; x++) { const a = Math.abs(x + 0.5) / (hw + 1); const y0 = ht - 3 + Math.round(Math.pow(a, 3) * 7); for (let y = y0; y < line(x); y++) G.set(cx + x, y, H(cx + x, y)); }
    const sl = style === 'short' || style === 'parted' ? 13 : style === 'long' ? hh + 2 : 17;
    for (let y = ht + 5; y < ht + sl; y++) for (const s of [-1, 1]) { const x = s < 0 ? -hw - 2 : hw - 1; for (let i = 0; i < 3; i++) G.set(cx + x + i, y, H(cx + x + i, y)); }
    if (style === 'braids') for (const s of [-1, 1]) { const bx = cx + s * (hw + 2) - 2; for (let y = ht + 18; y < chin + 14; y++) for (let k = 0; k < 5; k++) { const z = (y + Math.abs(k - 2)) % 5; G.set(bx + k, y, z === 0 ? hr.dd : z === 1 ? hr.l : k > 3 ? hr.d : hr.m); } G.rect(bx, chin + 14, 5, 2, acc.m); G.rect(bx + 1, chin + 16, 3, 3, hr.m); }
    if (style === 'braid') { const bx = cx + 11; for (let y = ht + 20; y < PH; y++) for (let k = 0; k < 6; k++) { const z = (y + Math.abs(k - 2)) % 5; G.set(bx + k, y, z === 0 ? hr.dd : z === 1 ? hr.l : k > 4 ? hr.d : hr.m); } }
  }
  if (look.glasses) { const g = '#dbb65c'; for (const s of [-1, 1]) { const gx = cx + s * ex - (s > 0 ? 0 : 1) + (s < 0 ? 0 : 0); for (let a = 0; a < 26; a++) { const t = a / 26 * 6.283; G.set(Math.round(gx + Math.cos(t) * 5), Math.round(ey + 2 + Math.sin(t) * 4.6), g); } } G.row(ey + 1, cx - 2, cx + 1, g); G.row(ey + 1, cx - hw - 1, cx - ex - 6, g); G.row(ey + 1, cx + ex + 5, cx + hw, g); }

  // hats
  const hc = tone(hat === 'straw' ? '#e2c069' : hat === 'bonnet' || hat === 'kerchief' ? DYE[look.hatColor || look.top] || DYE.cream : DYE[look.hatColor] || DYE.walnut);
  const crown = (y0, y1, w, r, px) => { for (let y = y0; y < y1; y++) { const t = (y - y0) / (y1 - y0), ww = Math.round(w * (1 - r * Math.pow(1 - t, 3))); for (let x = -ww; x <= ww; x++) G.set(cx + x, y, px(x / ww, x, y)); } };
  const shade = (k) => (k < -0.55 ? hc.l : k > 0.72 ? hc.dd : k > 0.4 ? hc.d : hc.m);
  const under = (y, a) => { for (let x = -hw - 1; x <= hw; x++) for (let j = 0; j < a; j++) { const c = G.get(cx + x, y + j); if (c) G.set(cx + x, y + j, dark(c, 0.3)); } };
  if (hat === 'straw' || hat === 'felt' || hat === 'bowler') {
    const bw = hat === 'bowler' ? 18 : hat === 'straw' ? 28 : 25, by = ht + 4;
    under(by + 1, 5);
    crown(by - 17, by - 1, hat === 'bowler' ? 14 : 13, hat === 'bowler' ? 0.55 : 0.28, (k, x, y) => (y > by - 6 ? (k > 0.5 ? acc.d : k < -0.5 ? acc.l : acc.m) : hat === 'straw' && (x + y) % 3 === 0 ? hc.d : hat === 'felt' && y < by - 13 && Math.abs(x) < 4 ? hc.dd : shade(k)));
    for (let x = -bw; x <= bw; x++) { const k = x / bw, y = by - 1 + Math.round(hat === 'bowler' ? -Math.pow(Math.abs(k), 3) * 2 : (1 - k * k) * 2.5 - 1); for (let j = 0; j < 3; j++) G.set(cx + x, y + j, j === 2 ? hc.dd : hat === 'straw' && (x + j) % 3 === 0 ? hc.d : shade(k)); }
  }
  if (hat === 'cap') { under(ht + 6, 3); crown(ht - 7, ht + 4, 17, 0.45, (k, x, y) => ((x + y) % 5 === 0 || (x - y + 60) % 5 === 0 ? hc.d : shade(k))); for (let x = -14; x <= 14; x++) { const y = ht + 3 + Math.round((1 - (x / 14) ** 2) * 2); G.set(cx + x, y, shade(x / 14)); G.set(cx + x, y + 1, hc.d); G.set(cx + x, y + 2, hc.dd); } G.disc(cx, ht - 7, 2, 1, hc.d); }
  if (hat === 'bonnet') { for (let y = ht - 9; y < chin + 4; y++) { const t = (y - ht + 9) / (hh + 13); const o = Math.round(20 * Math.sin(Math.min(1, t * 1.7 + 0.22) * 1.571) - (t > 0.7 ? (t - 0.7) * 22 : 0)), i = y < ht + 3 ? -1 : Math.round(hw * Math.min(1, Math.sqrt((y - ht - 2) / 8)) + 0.5); for (let x = -o; x <= o; x++) { if (Math.abs(x) < i) continue; const e = Math.abs(x) - i; G.set(cx + x, y, e < 2 && i > 0 ? hc.dd : (x + 60) % 4 === 0 ? hc.d : shade(x / o)); } } G.disc(cx - 4, chin + 3, 4, 2.6, acc.m); G.disc(cx + 4, chin + 3, 4, 2.6, acc.d); G.rect(cx - 1, chin + 2, 3, 3, acc.l); G.line(cx - 2, chin + 5, cx - 5, chin + 11, acc.m, 2); G.line(cx + 2, chin + 5, cx + 4, chin + 10, acc.d, 2); }
  if (hat === 'kerchief') { crown(ht - 5, ht + 5, 15, 0.5, (k, x, y) => ((x + y * 2 + 90) % 7 === 0 ? acc.l : shade(k))); for (let x = -15; x <= 15; x++) { const y = ht + 4 - Math.round((1 - (x / 15) ** 2) * 1.5) + 1; G.set(cx + x, y, hc.d); } G.disc(cx + 16, ht + 7, 3, 2, hc.m); G.line(cx + 17, ht + 8, cx + 20, ht + 13, hc.d, 2); }
  if (hat === 'ribbon') { G.disc(cx + 6, ht - 4, 5, 3.4, acc.m); G.disc(cx + 15, ht - 2, 5, 3.4, acc.d); G.disc(cx + 10.5, ht - 3, 2, 2, acc.l); for (let x = -hw; x <= hw; x++) { const y = ht + 1 + Math.round((x / hw) ** 2 * 4) - 2; G.set(cx + x, y, acc.m); G.set(cx + x, y + 1, acc.d); } }
  G.outline(0.7);
  return G;
}
const clampf = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
