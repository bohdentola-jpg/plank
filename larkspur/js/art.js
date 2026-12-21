// All drawing is procedural: characters, buildings, trees, props, items, furniture.
// Units: 1 = one tile. Callers scale the context so that 1 unit = T pixels.
import { shade, mix, rgba, hash2, TAU } from './util.js';

// ------------------------------------------------------------------ primitives
export function ell(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, TAU);
}
export function fillEll(ctx, x, y, rx, ry, c, rot = 0) {
  ell(ctx, x, y, rx, ry, rot);
  ctx.fillStyle = c;
  ctx.fill();
}
export function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function fillRR(ctx, x, y, w, h, r, c) { rr(ctx, x, y, w, h, r); ctx.fillStyle = c; ctx.fill(); }
function line(ctx, pts, c, w, cap = 'round') {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.strokeStyle = c;
  ctx.lineWidth = w;
  ctx.lineCap = cap;
  ctx.lineJoin = 'round';
  ctx.stroke();
}
function poly(ctx, pts, c) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  if (c) { ctx.fillStyle = c; ctx.fill(); }
}
export function shadow(ctx, x, y, rx, ry, a = 0.22) {
  fillEll(ctx, x, y, rx, ry, `rgba(30,40,40,${a})`);
}

// ------------------------------------------------------------------ characters
// spec: { species, fur, fur2, nose, outfit:{type,c,c2}, hat, hatC, extra }
// pose: { face:'down'|'up'|'left'|'right', walk, moving, expr, mouth, blink, act, actT, sit, tool }
const EYE = '#2a2420';

export function drawCharacter(ctx, spec, pose) {
  const face = pose.face || 'down';
  const side = face === 'left' ? -1 : face === 'right' ? 1 : 0;
  const back = face === 'up';
  const ph = pose.walk || 0;
  const mv = pose.moving ? 1 : 0;
  const bob = mv ? -Math.abs(Math.sin(ph)) * 0.045 : Math.sin((pose.time || 0) * 2.2) * 0.008;
  const big = spec.species === 'bear' ? 1.12 : spec.species === 'mouse' ? 0.9 : 1;
  ctx.save();
  if (spec.scale) ctx.scale(spec.scale, spec.scale);
  if (pose.sit) ctx.translate(0, -0.12);
  if (!pose.noShadow) shadow(ctx, 0, 0, 0.3 * big, 0.1, pose.sit ? 0 : 0.22);
  // feet
  const fy = mv ? Math.sin(ph) * 0.05 : 0;
  const footC = spec.species === 'goose' ? '#e58a3a' : spec.feet || shade(spec.fur, -0.35);
  if (!pose.sit) {
    fillEll(ctx, -0.11 * big, -0.03 + Math.min(0, fy), 0.085, 0.055, footC);
    fillEll(ctx, 0.11 * big, -0.03 + Math.min(0, -fy), 0.085, 0.055, footC);
  } else {
    fillEll(ctx, -0.1, 0.02, 0.08, 0.05, footC);
    fillEll(ctx, 0.1, 0.02, 0.08, 0.05, footC);
  }
  ctx.translate(0, bob);
  // tail behind (when facing down/side) or in front (facing up)
  if (!back) drawTail(ctx, spec, side, ph, mv);
  // arms behind body when facing up
  const swing = mv ? Math.sin(ph) * 0.5 : 0;
  // body
  drawBody(ctx, spec, side, back, big);
  if (back) drawTail(ctx, spec, side, ph, mv);
  drawArms(ctx, spec, side, back, swing, big, pose);
  // head
  ctx.save();
  ctx.translate(0, -0.8 * big);
  if (pose.act === 'nod') ctx.translate(0, Math.sin((pose.actT || 0) * 12) * 0.02);
  drawHead(ctx, spec, pose, side, back);
  ctx.restore();
  ctx.restore();
}

function drawTail(ctx, spec, side, ph, mv) {
  const s = spec.species;
  const wag = Math.sin((ph || 0) * 1.0) * 0.04 * (mv ? 1 : 0.3);
  const tx = side ? -side * 0.22 : 0.0;
  if (s === 'otter') {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(tx - 0.07, -0.18);
    ctx.quadraticCurveTo(tx - side * 0.3 + wag, -0.08, tx - side * 0.42 + wag, -0.02 - (side ? 0 : -0.02));
    ctx.quadraticCurveTo(tx - side * 0.28, -0.14, tx + 0.07, -0.22);
    ctx.fillStyle = shade(spec.fur, -0.1);
    ctx.fill();
    ctx.restore();
  } else if (s === 'mouse') {
    line(ctx, [tx, -0.15, tx - side * 0.25 + wag, -0.05, tx - side * 0.38, -0.16 + wag], shade(spec.fur, 0.1), 0.035);
  } else if (s === 'hare') {
    fillEll(ctx, tx, -0.2, 0.08, 0.075, '#f5f1ea');
  } else if (s === 'badger' || s === 'bear' || s === 'deer') {
    fillEll(ctx, tx, -0.2, 0.06, 0.05, s === 'deer' ? '#f4ece0' : shade(spec.fur, -0.1));
  } else if (s === 'goose') {
    poly(ctx, [tx - 0.12, -0.25, tx + 0.12, -0.25, tx - side * 0.05, -0.08], shade(spec.fur, -0.15));
  }
}

function outfitPath(ctx, big, sx) {
  // trapezoid body with rounded hem
  const top = -0.58 * big, bot = -0.05, wt = 0.2 * big * sx, wb = 0.27 * big;
  ctx.beginPath();
  ctx.moveTo(-wt, top + 0.04);
  ctx.quadraticCurveTo(-wt, top - 0.02, -wt + 0.08, top - 0.02);
  ctx.lineTo(wt - 0.08, top - 0.02);
  ctx.quadraticCurveTo(wt, top - 0.02, wt, top + 0.04);
  ctx.lineTo(wb, bot - 0.05);
  ctx.quadraticCurveTo(wb, bot + 0.01, wb - 0.06, bot + 0.01);
  ctx.lineTo(-wb + 0.06, bot + 0.01);
  ctx.quadraticCurveTo(-wb, bot + 0.01, -wb, bot - 0.05);
  ctx.closePath();
}

function drawBody(ctx, spec, side, back, big) {
  const o = spec.outfit || { type: 'tee', c: '#6a8caf' };
  const sx = spec.species === 'goose' ? 0.9 : 1;
  // fur under clothes (belly shows on some)
  outfitPath(ctx, big, sx);
  ctx.fillStyle = o.c;
  ctx.fill();
  ctx.save();
  outfitPath(ctx, big, sx);
  ctx.clip();
  // shading: right side darker
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0.08, -0.7, 0.4, 0.7);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(-0.3, -0.7, 0.12, 0.7);
  const c2 = o.c2 || shade(o.c, -0.2);
  if (o.type === 'sweater') {
    for (let y = -0.5; y < 0; y += 0.07) line(ctx, [-0.3, y, 0.3, y], rgba(c2, 0.35), 0.012);
    fillRR(ctx, -0.3, -0.12, 0.6, 0.08, 0.02, c2);
  } else if (o.type === 'cardigan') {
    if (!back) {
      fillRR(ctx, -0.06, -0.6, 0.12, 0.6, 0.03, o.c3 || '#f1ead8');
      for (const y of [-0.45, -0.32, -0.19]) fillEll(ctx, 0.08, y, 0.018, 0.018, c2);
      line(ctx, [-0.07, -0.58, -0.07, 0], c2, 0.014);
      line(ctx, [0.07, -0.58, 0.07, 0], c2, 0.014);
    }
  } else if (o.type === 'jacket') {
    if (!back) {
      line(ctx, [0, -0.56, 0, 0], c2, 0.02);
      fillRR(ctx, -0.2, -0.24, 0.12, 0.1, 0.02, c2);
      fillRR(ctx, 0.08, -0.24, 0.12, 0.1, 0.02, c2);
      poly(ctx, [-0.13, -0.6, 0, -0.45, 0.13, -0.6], shade(o.c, 0.12));
    }
  } else if (o.type === 'apron') {
    if (!back) {
      fillRR(ctx, -0.16, -0.46, 0.32, 0.46, 0.05, o.c2 || '#f2ede2');
      line(ctx, [-0.16, -0.46, -0.2, -0.6], o.c2 || '#f2ede2', 0.03);
      line(ctx, [0.16, -0.46, 0.2, -0.6], o.c2 || '#f2ede2', 0.03);
      fillRR(ctx, -0.08, -0.26, 0.16, 0.09, 0.02, shade(o.c2 || '#f2ede2', -0.1));
    } else {
      line(ctx, [-0.2, -0.3, 0.2, -0.3], o.c2 || '#f2ede2', 0.03);
    }
  } else if (o.type === 'overalls') {
    fillRR(ctx, -0.3, -0.34, 0.6, 0.4, 0.04, c2);
    if (!back) {
      fillRR(ctx, -0.15, -0.44, 0.3, 0.14, 0.03, c2);
      fillEll(ctx, -0.12, -0.42, 0.025, 0.025, '#d9c27a');
      fillEll(ctx, 0.12, -0.42, 0.025, 0.025, '#d9c27a');
      fillRR(ctx, -0.07, -0.29, 0.14, 0.09, 0.02, shade(c2, -0.12));
    }
    line(ctx, [-0.12, -0.44, -0.14, -0.6], c2, 0.04);
    line(ctx, [0.12, -0.44, 0.14, -0.6], c2, 0.04);
  } else if (o.type === 'smock') {
    for (let k = 0; k < 7; k++) {
      const px = (hash2(k, 3, 9) - 0.5) * 0.45, py = -0.1 - hash2(k, 4, 9) * 0.42;
      fillEll(ctx, px, py, 0.025, 0.018, ['#4c79b8', '#d86c4e', '#e3c04b', '#5f9b62'][k % 4]);
    }
    if (!back) line(ctx, [-0.12, -0.58, 0, -0.5, 0.12, -0.58], c2, 0.02);
  } else if (o.type === 'flannel') {
    for (let x = -0.3; x < 0.3; x += 0.1) line(ctx, [x, -0.7, x, 0.05], rgba(c2, 0.55), 0.03);
    for (let y = -0.55; y < 0.05; y += 0.1) line(ctx, [-0.35, y, 0.35, y], rgba(c2, 0.45), 0.03);
    if (!back) line(ctx, [0, -0.58, 0, 0], shade(o.c, -0.3), 0.012);
  } else if (o.type === 'coat') {
    if (!back) {
      line(ctx, [0.02, -0.58, 0.02, 0], c2, 0.018);
      for (const y of [-0.44, -0.3, -0.16]) fillEll(ctx, 0.08, y, 0.02, 0.02, c2);
      poly(ctx, [-0.14, -0.6, 0, -0.46, 0.14, -0.6], shade(o.c, 0.15));
    }
  } else if (o.type === 'tee') {
    if (!back) poly(ctx, [-0.08, -0.6, 0, -0.52, 0.08, -0.6], shade(o.c, -0.15));
  }
  ctx.restore();
  // goose neck
  if (spec.species === 'goose') fillRR(ctx, -0.08, -0.78, 0.16, 0.25, 0.08, spec.fur);
}

function drawArms(ctx, spec, side, back, swing, big, pose) {
  const o = spec.outfit || { c: '#6a8caf' };
  const sleeve = o.type === 'apron' ? spec.fur : o.type === 'overalls' ? (o.c3 || o.c) : o.c;
  const hand = spec.species === 'human' ? spec.skin : spec.species === 'goose' ? spec.fur : spec.hand || shade(spec.fur, 0.05);
  const arm = (x, ang, front) => {
    ctx.save();
    ctx.translate(x, -0.5 * big);
    ctx.rotate(ang);
    fillRR(ctx, -0.055, -0.02, 0.11, 0.27, 0.055, shade(sleeve, front ? 0 : -0.12));
    fillEll(ctx, 0, 0.26, 0.06, 0.055, hand);
    ctx.restore();
  };
  const act = pose.act;
  if (side) {
    // one arm visible in front
    let a = swing * 0.8;
    if (act === 'fish' || act === 'cast') a = -side * 1.1;
    if (act === 'net') a = -side * (2.2 - (pose.actT || 0) * 4);
    if (act === 'dig') a = -side * (0.6 + Math.sin((pose.actT || 0) * 14) * 0.5);
    if (act === 'shake') a = -side * (1.3 + Math.sin((pose.actT || 0) * 30) * 0.15);
    if (act === 'paint') a = -side * (1.0 + Math.sin((pose.time || 0) * 3) * 0.15);
    arm(side * 0.02, a, true);
    drawTool(ctx, pose, side, a, big);
  } else {
    let l = 0.12 + swing * 0.5, r = -0.12 - swing * 0.5;
    if (pose.sit) { l = -0.5; r = 0.5; }
    if (act === 'wave') r = -2.4 + Math.sin((pose.actT || 0) * 14) * 0.35;
    if (act === 'garden') { l = -0.6 + Math.sin((pose.time || 0) * 4) * 0.2; r = 0.6; }
    if (act === 'fish' || act === 'cast') { l = back ? 2.6 : -0.6; r = back ? -2.6 : 0.6; }
    if (act === 'net') { const k = 2.3 - (pose.actT || 0) * 4.5; l = back ? 0.5 : 0.3; r = back ? k : -k; }
    if (act === 'dig' || act === 'shake' || act === 'paint') { l = 0.7; r = -0.7; }
    arm(-0.24 * big, l, !back);
    arm(0.24 * big, r, !back);
    drawTool(ctx, pose, 0, r, big);
  }
}

function drawTool(ctx, pose, side, ang, big) {
  const t = pose.tool;
  if (!t) return;
  ctx.save();
  ctx.translate(side ? side * 0.02 : 0.24 * big, -0.5 * big);
  ctx.rotate(ang);
  ctx.translate(0, 0.26);
  if (t === 'rod') {
    line(ctx, [0, 0, 0, 0.75], '#7a5a34', 0.03);
    fillEll(ctx, 0, 0.12, 0.035, 0.05, '#3e3a36');
  } else if (t === 'net') {
    line(ctx, [0, 0, 0, 0.6], '#9b7a4a', 0.03);
    ell(ctx, 0, 0.72, 0.13, 0.13);
    ctx.fillStyle = 'rgba(240,240,235,0.45)';
    ctx.fill();
    ctx.strokeStyle = '#d8d2c2';
    ctx.lineWidth = 0.025;
    ctx.stroke();
  } else if (t === 'shovel') {
    line(ctx, [0, -0.05, 0, 0.5], '#8a6a40', 0.035);
    poly(ctx, [-0.08, 0.48, 0.08, 0.48, 0.07, 0.66, 0, 0.72, -0.07, 0.66], '#9aa3a8');
  } else if (t === 'brush') {
    line(ctx, [0, 0, 0, 0.22], '#b0563a', 0.02);
    fillEll(ctx, 0, 0.23, 0.015, 0.025, '#3b5d9c');
  } else if (t === 'trowel') {
    line(ctx, [0, 0, 0, 0.1], '#7a5a34', 0.03);
    poly(ctx, [-0.04, 0.1, 0.04, 0.1, 0, 0.22], '#9aa3a8');
  } else if (t === 'notebook') {
    fillRR(ctx, -0.07, -0.02, 0.14, 0.17, 0.01, '#f4efe0');
    line(ctx, [-0.04, 0.04, 0.04, 0.04], '#8a8578', 0.008);
    line(ctx, [-0.04, 0.08, 0.04, 0.08], '#8a8578', 0.008);
  }
  ctx.restore();
}

function eyes(ctx, spec, pose, side, ey, spread, size) {
  const expr = pose.expr || 'neutral';
  const blink = pose.blink;
  const ex = side * 0.1;
  const c = spec.eye || EYE;
  for (const s of side ? [side * 0.6, -side * 0.35] : [-1, 1]) {
    const x = ex + s * spread * (side ? 1 : 1);
    const r = size * (side && s < 0 ? 0.85 : 1);
    if (blink || expr === 'happy' || expr === 'laugh') {
      ctx.beginPath();
      if (expr === 'happy' || expr === 'laugh') ctx.arc(x, ey + r * 0.4, r * 0.9, Math.PI * 1.1, Math.PI * 1.9);
      else { ctx.moveTo(x - r, ey); ctx.lineTo(x + r, ey); }
      ctx.strokeStyle = c;
      ctx.lineWidth = 0.022;
      ctx.lineCap = 'round';
      ctx.stroke();
    } else if (expr === 'annoyed') {
      fillEll(ctx, x, ey + r * 0.2, r * 0.8, r * 0.55, c);
      line(ctx, [x - r * 1.2, ey - r * 0.7, x + r * 1.2, ey - r * 0.5 * (s < 0 ? -1 : 1) - r * 0.3], c, 0.02);
    } else {
      const sc = expr === 'surprised' ? 1.25 : 1;
      let lx = 0, ly = 0;
      if (expr === 'think') { lx = 0.012 * (side || 1); ly = -0.015; }
      if (expr === 'shy') { lx = 0.018; ly = 0.01; }
      fillEll(ctx, x + lx, ey + ly, r * 0.72 * sc, r * sc, c);
      fillEll(ctx, x + lx - r * 0.25, ey + ly - r * 0.4, r * 0.28, r * 0.28, 'rgba(255,255,255,0.9)');
      if (expr === 'sad') line(ctx, [x - r * 1.1, ey - r * 1.3 - (s > 0 ? 0 : 0.01), x + r * 1.1, ey - r * 1.6 + (s > 0 ? 0.02 : 0)].map((v, i) => (i % 2 === 1 && s > 0 ? v : v)), c, 0.018);
    }
  }
  if (expr === 'shy' || expr === 'laugh' || (spec.blush && expr === 'happy')) {
    fillEll(ctx, ex - spread - 0.02, ey + size * 2.2, 0.05, 0.025, 'rgba(230,110,110,0.35)');
    fillEll(ctx, ex + spread + 0.02, ey + size * 2.2, 0.05, 0.025, 'rgba(230,110,110,0.35)');
  }
}

function mouth(ctx, pose, x, y, w, c = '#3a2a26') {
  const expr = pose.expr || 'neutral';
  const open = pose.mouth;
  if (open || expr === 'laugh' || expr === 'surprised') {
    const h = expr === 'surprised' ? 0.035 : open ? 0.03 : 0.025;
    fillEll(ctx, x, y + 0.005, w * 0.55, h, '#6b2f2f');
    return;
  }
  ctx.beginPath();
  if (expr === 'happy' || expr === 'shy') ctx.arc(x, y - 0.012, w * 0.6, Math.PI * 0.2, Math.PI * 0.8);
  else if (expr === 'sad') ctx.arc(x, y + 0.03, w * 0.5, Math.PI * 1.2, Math.PI * 1.8);
  else if (expr === 'annoyed') { ctx.moveTo(x - w * 0.45, y + 0.005); ctx.lineTo(x + w * 0.45, y - 0.005); }
  else if (expr === 'think') { ctx.moveTo(x - w * 0.3, y); ctx.lineTo(x + w * 0.35, y - 0.008); }
  else ctx.arc(x, y - 0.02, w * 0.4, Math.PI * 0.3, Math.PI * 0.7);
  ctx.strokeStyle = c;
  ctx.lineWidth = 0.02;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawHead(ctx, spec, pose, side, back) {
  const s = spec.species;
  if (s === 'human') return drawHuman(ctx, spec, pose, side, back);
  const fur = spec.fur, fur2 = spec.fur2 || shade(fur, 0.5);
  const dark = shade(fur, -0.25);
  // ears behind
  if (s === 'hare') {
    for (const k of [-1, 1]) {
      const tilt = k * 0.12 + (side ? -side * 0.15 : 0) + (pose.expr === 'sad' ? k * 0.5 : 0);
      ctx.save();
      ctx.translate(k * 0.11 + side * 0.03, -0.2);
      ctx.rotate(tilt);
      fillEll(ctx, 0, -0.27, 0.075, 0.27, fur);
      if (!back) fillEll(ctx, 0, -0.26, 0.04, 0.2, '#e9b8b0');
      ctx.restore();
    }
  } else if (s === 'mouse') {
    for (const k of [-1, 1]) {
      const ox = k * 0.24 + side * 0.04;
      fillEll(ctx, ox, -0.2, 0.17, 0.16, fur);
      if (!back) fillEll(ctx, ox, -0.19, 0.11, 0.1, '#eeb6ae');
    }
  } else if (s === 'deer') {
    for (const k of [-1, 1]) {
      ctx.save();
      ctx.translate(k * 0.26 + side * 0.03, -0.14);
      ctx.rotate(k * 0.9);
      fillEll(ctx, 0, -0.07, 0.07, 0.15, fur);
      if (!back) fillEll(ctx, 0, -0.06, 0.035, 0.1, '#f3e6d6');
      ctx.restore();
    }
  } else if (s === 'bear' || s === 'badger' || s === 'otter') {
    const er = s === 'otter' ? 0.06 : s === 'badger' ? 0.075 : 0.1;
    const ey = s === 'otter' ? -0.16 : -0.24;
    for (const k of [-1, 1]) {
      const ox = k * (s === 'otter' ? 0.25 : 0.22) + side * 0.04;
      fillEll(ctx, ox, ey, er, er, s === 'badger' ? '#2b2b2b' : dark);
      if (!back) fillEll(ctx, ox, ey + 0.01, er * 0.55, er * 0.55, s === 'badger' ? '#f2efe8' : shade(fur, 0.2));
    }
  }
  // head shape
  const hw = s === 'goose' ? 0.25 : s === 'bear' ? 0.33 : s === 'otter' ? 0.3 : 0.31;
  const hh = s === 'goose' ? 0.26 : s === 'mouse' ? 0.27 : 0.29;
  fillEll(ctx, 0, 0, hw, hh, fur);
  // soft shading
  ctx.save();
  ell(ctx, 0, 0, hw, hh);
  ctx.clip();
  fillEll(ctx, hw * 0.55, hh * 0.35, hw * 0.8, hh * 0.9, 'rgba(0,0,0,0.07)');
  fillEll(ctx, -hw * 0.35, -hh * 0.5, hw * 0.45, hh * 0.3, 'rgba(255,255,255,0.12)');
  if (back) {
    if (s === 'badger') {
      fillRR(ctx, -0.07, -0.35, 0.14, 0.5, 0.06, '#f2efe8');
    }
    ctx.restore();
    if (spec.hat) drawHat(ctx, spec, side, back);
    return;
  }
  const sx = side * 0.12;
  if (s === 'badger') {
    // white face with black stripes over the eyes
    fillEll(ctx, sx, 0.02, 0.26, 0.3, '#f2efe8');
    for (const k of [-1, 1]) {
      ctx.save();
      ctx.translate(sx + k * 0.12, -0.02);
      ctx.rotate(k * -0.25);
      fillEll(ctx, 0, -0.04, 0.075, 0.24, '#2b2b2b');
      ctx.restore();
    }
    fillRR(ctx, sx - 0.05, -0.32, 0.1, 0.36, 0.05, '#f2efe8');
  } else if (s === 'otter') {
    fillEll(ctx, sx, 0.11, 0.2, 0.15, fur2);
  } else if (s === 'bear') {
    fillEll(ctx, sx * 1.1, 0.09, 0.15, 0.12, fur2);
  } else if (s === 'deer') {
    fillEll(ctx, sx * 1.1, 0.12, 0.15, 0.13, fur2);
    for (const [px, py] of [[-0.18, -0.16], [-0.1, -0.22], [0.16, -0.18]]) fillEll(ctx, px + sx * 0.4, py, 0.022, 0.018, 'rgba(255,250,240,0.6)');
  } else if (s === 'mouse' || s === 'hare') {
    fillEll(ctx, sx, 0.1, 0.15, 0.11, fur2);
  } else if (s === 'goose') {
    fillEll(ctx, sx * 0.8, 0.12, 0.16, 0.1, fur2);
  }
  ctx.restore();
  // eyes
  const ey = s === 'goose' ? -0.04 : -0.03;
  const spread = s === 'goose' ? 0.1 : s === 'bear' ? 0.13 : 0.12;
  const size = s === 'hare' || s === 'deer' ? 0.045 : 0.04;
  if (s === 'badger' && !(pose.expr === 'happy' || pose.blink || pose.expr === 'laugh')) {
    // eyes sit in the dark stripes: draw light rims
    for (const k of side ? [side * 0.6, -side * 0.35] : [-1, 1]) fillEll(ctx, side * 0.1 + k * spread, ey, 0.04, 0.048, 'rgba(255,255,255,0.15)');
  }
  eyes(ctx, spec, pose, side, ey, spread, size);
  if (spec.lashes) for (const k of side ? [side * 0.6] : [-1, 1]) line(ctx, [side * 0.1 + k * spread + k * 0.03, ey - 0.04, side * 0.1 + k * spread + k * 0.06, ey - 0.07], EYE, 0.012);
  // nose / beak / muzzle details
  const nx = side * 0.2;
  if (s === 'goose') {
    ctx.save();
    ctx.translate(nx * 0.9, 0.09);
    const bw = side ? 0.2 : 0.12;
    rr(ctx, side < 0 ? -bw - 0.02 : side > 0 ? -0.02 : -bw / 2, -0.04, side ? bw + 0.04 : bw, 0.09, 0.04);
    ctx.fillStyle = '#e8893a';
    ctx.fill();
    line(ctx, [side ? side * -0.02 : -bw / 2 + 0.01, 0.0, side ? side * (bw - 0.02) : bw / 2 - 0.01, 0.0], '#b8622a', 0.012);
    fillEll(ctx, side ? side * (bw - 0.03) : 0, -0.02, 0.025, 0.018, '#2a2420');
    ctx.restore();
    if (pose.mouth) fillEll(ctx, nx * 0.9, 0.15, 0.05, 0.02, '#8b3a2a');
  } else {
    const noseC = spec.nose || (s === 'hare' || s === 'mouse' ? '#d98a8a' : '#2a2420');
    const ny = s === 'otter' ? 0.06 : s === 'bear' ? 0.05 : s === 'deer' ? 0.07 : 0.05;
    const nw = s === 'otter' ? 0.06 : s === 'bear' ? 0.055 : s === 'deer' ? 0.05 : 0.035;
    fillEll(ctx, nx * (s === 'otter' ? 1.1 : 1), ny, nw, nw * 0.7, noseC);
    fillEll(ctx, nx - 0.015, ny - 0.015, nw * 0.35, nw * 0.2, 'rgba(255,255,255,0.4)');
    mouth(ctx, pose, nx * 0.9, ny + 0.075, 0.1);
    if (s === 'otter' || s === 'mouse') {
      for (const k of [-1, 1]) {
        if (side && k !== side) continue;
        line(ctx, [nx + k * 0.06, ny + 0.02, nx + k * 0.2, ny - 0.0], 'rgba(60,50,40,0.5)', 0.008);
        line(ctx, [nx + k * 0.06, ny + 0.04, nx + k * 0.19, ny + 0.06], 'rgba(60,50,40,0.5)', 0.008);
      }
    }
  }
  if (spec.glasses) {
    ctx.strokeStyle = '#3a3a3a';
    ctx.lineWidth = 0.014;
    for (const k of side ? [side * 0.6] : [-1, 1]) { ell(ctx, side * 0.1 + k * spread, ey, 0.065, 0.055); ctx.stroke(); }
    if (!side) line(ctx, [-spread + 0.065, ey, spread - 0.065, ey], '#3a3a3a', 0.012);
  }
  if (spec.pencil && !back) {
    ctx.save();
    ctx.translate(0.24, -0.17);
    ctx.rotate(-0.7);
    fillRR(ctx, -0.02, -0.12, 0.04, 0.22, 0.01, '#e5b93c');
    poly(ctx, [-0.02, 0.1, 0.02, 0.1, 0, 0.14], '#e9cfa0');
    ctx.restore();
  }
  if (spec.hat) drawHat(ctx, spec, side, back);
}

function drawHat(ctx, spec, side, back) {
  const c = spec.hatC || '#3b4a5a';
  const h = spec.hat;
  if (h === 'cap') {
    // knitted fisherman's cap, rolled brim
    ctx.beginPath();
    ctx.ellipse(0, -0.17, 0.27, 0.15, 0, Math.PI, 0);
    ctx.fillStyle = c;
    ctx.fill();
    fillRR(ctx, -0.28, -0.2, 0.56, 0.08, 0.04, shade(c, -0.15));
    for (let x = -0.22; x <= 0.22; x += 0.07) line(ctx, [x, -0.19, x, -0.13], rgba(shade(c, 0.2), 0.5), 0.01);
  } else if (h === 'straw') {
    fillEll(ctx, 0, -0.18, 0.44, 0.12, '#d9bf72');
    fillEll(ctx, 0, -0.2, 0.42, 0.09, '#e3cb83');
    ctx.beginPath();
    ctx.ellipse(0, -0.22, 0.24, 0.16, 0, Math.PI, 0);
    ctx.fillStyle = '#dcc27a';
    ctx.fill();
    fillRR(ctx, -0.24, -0.26, 0.48, 0.05, 0.02, '#8a5a3a');
  } else if (h === 'beanie') {
    ctx.beginPath();
    ctx.ellipse(0, -0.14, 0.3, 0.2, 0, Math.PI, 0);
    ctx.fillStyle = c;
    ctx.fill();
    fillRR(ctx, -0.3, -0.18, 0.6, 0.09, 0.04, shade(c, -0.15));
    fillEll(ctx, 0, -0.35, 0.06, 0.05, shade(c, 0.25));
  } else if (h === 'kerchief') {
    ctx.beginPath();
    ctx.ellipse(0, -0.12, 0.3, 0.2, 0, Math.PI, 0);
    ctx.fillStyle = c;
    ctx.fill();
    for (let k = 0; k < 6; k++) fillEll(ctx, -0.2 + k * 0.08, -0.2 - (k % 2) * 0.05, 0.015, 0.015, 'rgba(255,255,255,0.7)');
    if (back) poly(ctx, [-0.06, -0.02, 0.06, -0.02, 0, 0.1], c);
  } else if (h === 'beret') {
    fillEll(ctx, -0.04, -0.22, 0.27, 0.12, c);
    fillEll(ctx, -0.04, -0.25, 0.22, 0.08, shade(c, 0.12));
    fillEll(ctx, -0.02, -0.33, 0.02, 0.025, shade(c, -0.2));
  }
}

function drawHuman(ctx, spec, pose, side, back) {
  const skin = spec.skin || '#e8c4a0';
  const hair = spec.hair || '#3b2a20';
  const style = spec.hairStyle || 'short';
  // hair behind head
  if (style === 'long') fillRR(ctx, -0.3, -0.12, 0.6, 0.42, 0.14, shade(hair, -0.08));
  if (style === 'bob') fillRR(ctx, -0.32, -0.15, 0.64, 0.33, 0.14, shade(hair, -0.08));
  // ears
  if (!back) for (const k of side ? [-side] : [-1, 1]) fillEll(ctx, k * 0.29 + side * 0.04, 0.02, 0.05, 0.07, shade(skin, -0.05));
  fillEll(ctx, 0, 0, 0.29, 0.29, skin);
  ctx.save();
  ell(ctx, 0, 0, 0.29, 0.29);
  ctx.clip();
  fillEll(ctx, 0.18, 0.12, 0.25, 0.3, 'rgba(0,0,0,0.06)');
  ctx.restore();
  // hair top
  const hs = side * 0.06;
  if (back) {
    fillEll(ctx, 0, -0.02, 0.305, 0.3, hair);
    if (style === 'tied') { fillEll(ctx, 0, 0.12, 0.08, 0.1, shade(hair, -0.1)); }
    if (style === 'long') fillRR(ctx, -0.3, -0.05, 0.6, 0.38, 0.14, hair);
  } else {
    ctx.beginPath();
    ctx.ellipse(hs, -0.08, 0.31, 0.24, 0, Math.PI, 0);
    ctx.fillStyle = hair;
    ctx.fill();
    if (style === 'short') {
      poly(ctx, [-0.3 + hs, -0.08, -0.1 + hs, -0.1, -0.2 + hs, 0.0], hair);
      poly(ctx, [0.3 + hs, -0.08, 0.05 + hs, -0.12, 0.22 + hs, -0.02], hair);
    } else if (style === 'curly') {
      for (let k = 0; k < 7; k++) fillEll(ctx, -0.27 + k * 0.09 + hs, -0.12 + Math.sin(k * 1.7) * 0.03, 0.07, 0.07, hair);
    } else if (style === 'bob' || style === 'long') {
      poly(ctx, [-0.31 + hs, -0.08, 0.0 + hs, -0.14, -0.28 + hs, 0.12], hair);
      poly(ctx, [0.31 + hs, -0.08, 0.02 + hs, -0.14, 0.28 + hs, 0.12], hair);
    } else if (style === 'tied') {
      poly(ctx, [-0.3 + hs, -0.06, 0.06 + hs, -0.14, -0.15 + hs, -0.02], hair);
      fillEll(ctx, side ? -side * 0.26 : 0.0, -0.28, 0.08, 0.07, shade(hair, -0.1));
    }
    fillEll(ctx, -0.12 + hs, -0.2, 0.1, 0.04, 'rgba(255,255,255,0.14)');
    eyes(ctx, spec, pose, side, 0.03, 0.11, 0.035);
    fillEll(ctx, side * 0.14, 0.1, 0.018, 0.014, shade(skin, -0.18));
    mouth(ctx, pose, side * 0.12, 0.17, 0.09, '#7a4a3a');
    if (!pose.expr || pose.expr === 'neutral' || pose.expr === 'happy') {
      fillEll(ctx, -0.16 + side * 0.1, 0.13, 0.04, 0.02, 'rgba(230,120,110,0.18)');
      fillEll(ctx, 0.16 + side * 0.1, 0.13, 0.04, 0.02, 'rgba(230,120,110,0.18)');
    }
  }
  if (spec.hat) drawHat(ctx, spec, side, back);
}

// Head-and-shoulders portrait into a square canvas
export function drawPortrait(ctx, size, spec, pose, bg) {
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  if (bg) {
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, shade(bg, 0.25));
    g.addColorStop(1, bg);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const s = size / 1.15;
  ctx.translate(size / 2, size * 1.33);
  ctx.scale(s, s);
  drawCharacter(ctx, { ...spec, scale: 1 }, { ...pose, face: 'down', moving: false });
  ctx.restore();
}

// ------------------------------------------------------------------ seasons
export const SEASON = {
  spring: { grass: '#86c45e', grass2: '#9bd170', sand: '#ecdcae', path: '#d7bd8c', leaf: ['#5aa04a', '#4a8a3e', '#86c062'], blossom: true, water: '#4aa6b9', deep: '#2b7098', flowers: ['#f4f2ee', '#f0c94c', '#e78fb3', '#b99ae0'] },
  summer: { grass: '#73b955', grass2: '#86c564', sand: '#ebd7a6', path: '#d4b685', leaf: ['#3f8a3d', '#2f7434', '#66aa4e'], water: '#45a2b8', deep: '#276b95', flowers: ['#f4f2ee', '#f2cd3a', '#e3634f', '#6f8fe0'] },
  autumn: { grass: '#a9b25c', grass2: '#b9bd6c', sand: '#e6d3a3', path: '#cfae7c', leaf: ['#d9852f', '#bf5a2a', '#e7b545'], water: '#4596aa', deep: '#2a6388', flowers: ['#e6b13a', '#d06a3a', '#a07ac4'] },
  winter: { grass: '#eef2f4', grass2: '#f9fbfc', sand: '#e0d5c0', path: '#c2a98c', leaf: ['#2f5e48', '#244c3b', '#3f6f56'], water: '#3f8aa0', deep: '#235d7d', flowers: ['#f6f8f6', '#dfe8ee'], snow: true },
};

// ------------------------------------------------------------------ trees
export function drawTree(ctx, tree, season, fruit, shakeT = 0, time = 0) {
  const pal = SEASON[season];
  const sd = tree.seed || 0.5;
  const sway = Math.sin(time * 0.9 + sd * 10) * 0.012 + (shakeT > 0 ? Math.sin(shakeT * 40) * 0.05 * shakeT * 2 : 0);
  shadow(ctx, 0.05, 0.02, 0.55, 0.2, 0.2);
  if (tree.kind === 'pine') return drawPine(ctx, sd, pal, sway, season);
  const bare = season === 'winter' && tree.kind !== 'pine';
  // trunk
  ctx.save();
  poly(ctx, [-0.09, 0.02, 0.09, 0.02, 0.07, -0.65, -0.07, -0.65], '#7a5838');
  poly(ctx, [0.02, 0.02, 0.09, 0.02, 0.07, -0.65, 0.02, -0.65], '#664830');
  if (bare) {
    ctx.translate(sway * 3, 0);
    const br = [[0, -0.6, -0.35, -1.25], [0, -0.7, 0.35, -1.3], [-0.2, -0.95, -0.5, -1.15], [0.2, -1.0, 0.45, -1.55], [0, -0.75, 0.0, -1.6], [-0.1, -1.2, -0.3, -1.55]];
    for (const b of br) line(ctx, b, '#6e5036', 0.05);
    for (const b of br) line(ctx, [b[2] - 0.03, b[3] - 0.005, b[2] + 0.06, b[3] - 0.02], '#f5f8fa', 0.035);
    fillEll(ctx, 0, -1.05, 0.62, 0.55, 'rgba(110,90,70,0.10)');
    ctx.restore();
    return;
  }
  ctx.translate(sway * 3, 0);
  const lc = tree.kind === 'oak' ? pal.leaf : season === 'autumn' ? ['#c9a23a', '#a8812f', '#dfc150'] : pal.leaf;
  const blobs = [[-0.32, -0.95, 0.38], [0.3, -0.98, 0.37], [0, -1.28, 0.42], [-0.12, -0.78, 0.36], [0.16, -0.8, 0.34]];
  for (const [x, y, r] of blobs) fillEll(ctx, x + 0.03, y + 0.05, r, r * 0.92, lc[1]);
  for (const [x, y, r] of blobs) fillEll(ctx, x, y, r * 0.96, r * 0.88, lc[0]);
  for (const [x, y, r] of blobs) fillEll(ctx, x - r * 0.25, y - r * 0.3, r * 0.5, r * 0.4, lc[2]);
  // leaf texture flecks
  for (let k = 0; k < 10; k++) {
    const a = hash2(k, 1, sd * 1000) * TAU, d = hash2(k, 2, sd * 1000) * 0.5;
    fillEll(ctx, Math.cos(a) * d, -1.02 + Math.sin(a) * d * 0.7, 0.05, 0.035, rgba(shade(lc[0], 0.25), 0.6));
  }
  if (pal.blossom && tree.kind !== 'oak') for (let k = 0; k < 14; k++) {
    const a = hash2(k, 4, sd * 900) * TAU, d = 0.15 + hash2(k, 5, sd * 900) * 0.45;
    fillEll(ctx, Math.cos(a) * d, -1.0 + Math.sin(a) * d * 0.75, 0.045, 0.04, k % 3 ? '#f6e1e6' : '#ffffff');
  }
  if (fruit > 0) {
    const spots = [[-0.32, -0.78], [0.28, -0.86], [0.02, -1.12], [-0.18, -1.15], [0.3, -1.2]];
    for (let k = 0; k < Math.min(fruit, spots.length); k++) {
      const [x, y] = spots[k];
      if (tree.kind === 'pear') {
        fillEll(ctx, x, y + 0.02, 0.07, 0.09, '#c9c24a');
        fillEll(ctx, x, y - 0.05, 0.05, 0.05, '#c9c24a');
        fillEll(ctx, x - 0.02, y - 0.02, 0.02, 0.03, 'rgba(255,255,255,0.35)');
      } else {
        fillEll(ctx, x, y, 0.075, 0.07, '#b4442f');
        fillEll(ctx, x - 0.025, y - 0.02, 0.02, 0.02, 'rgba(255,255,255,0.35)');
      }
    }
  }
  ctx.restore();
}

function drawPine(ctx, sd, pal, sway, season) {
  poly(ctx, [-0.07, 0.02, 0.07, 0.02, 0.06, -0.4, -0.06, -0.4], '#6e5036');
  ctx.save();
  ctx.translate(sway * 2, 0);
  const tiers = [[-0.3, 0.55], [-0.72, 0.46], [-1.1, 0.36], [-1.44, 0.25]];
  for (let k = 0; k < tiers.length; k++) {
    const [y, w] = tiers[k];
    poly(ctx, [-w, y, w, y, 0, y - 0.62], pal.leaf[1]);
    poly(ctx, [-w, y, 0.05, y, 0, y - 0.62], pal.leaf[0]);
    poly(ctx, [-w * 0.6, y - 0.12, -0.05, y - 0.05, -0.02, y - 0.5], rgba(pal.leaf[2], 0.5));
    if (season === 'winter') {
      ctx.beginPath();
      ctx.moveTo(-w * 0.85, y - 0.05);
      ctx.quadraticCurveTo(-w * 0.4, y - 0.18, 0, y - 0.6);
      ctx.quadraticCurveTo(w * 0.4, y - 0.15, w * 0.8, y - 0.04);
      ctx.quadraticCurveTo(w * 0.2, y - 0.2, 0, y - 0.45);
      ctx.quadraticCurveTo(-w * 0.3, y - 0.1, -w * 0.85, y - 0.05);
      ctx.fillStyle = '#f5f8fa';
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawRock(ctx, o, season) {
  shadow(ctx, 0.04, 0.02, 0.4, 0.14, 0.2);
  const s = o.big ? 1 : 0.75;
  ctx.save();
  ctx.scale(s, s);
  poly(ctx, [-0.4, 0, -0.36, -0.28, -0.12, -0.46, 0.2, -0.42, 0.4, -0.22, 0.38, 0], '#9a9a94');
  poly(ctx, [0.05, -0.44, 0.2, -0.42, 0.4, -0.22, 0.38, 0, 0.02, 0], '#80807a');
  poly(ctx, [-0.36, -0.28, -0.12, -0.46, 0.05, -0.44, -0.1, -0.3], '#b5b5ae');
  if (season === 'winter') {
    ctx.beginPath();
    ctx.moveTo(-0.36, -0.28);
    ctx.quadraticCurveTo(-0.1, -0.55, 0.22, -0.43);
    ctx.quadraticCurveTo(0.35, -0.32, 0.38, -0.24);
    ctx.quadraticCurveTo(0.05, -0.34, -0.36, -0.28);
    ctx.fillStyle = '#f4f7f9';
    ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ buildings
export const HOUSES = {
  cottage: { wall: '#efe9dc', wall2: '#ddd4c2', roof: '#5f6f7c', door: '#6f8f6a', trim: '#f7f3ea', stone: false },
  juniper: { wall: '#e8cf7f', wall2: '#d5b96a', roof: '#a8483a', door: '#3f5e7a', trim: '#f6eed6' },
  hollis: { wall: '#bfb6a6', wall2: '#a59c8c', roof: '#b08a4a', door: '#7a4a2a', trim: '#e9e1d0', stone: true, thatch: true },
  bram: { wall: '#3b3734', wall2: '#2c2927', roof: '#4c5560', door: '#3e6f9a', trim: '#d8d2c4', planks: true },
  fennel: { wall: '#f1ede4', wall2: '#ddd6c6', roof: '#6b8a52', door: '#b0663a', trim: '#f6f2ea', round: true },
  ines: { wall: '#f4f1ec', wall2: '#e2ddd4', roof: '#c26a44', door: '#2f3f4f', trim: '#ffffff', studio: true },
  shop: { wall: '#e9e0cc', wall2: '#d6cbb4', roof: '#4a5c52', door: '#2f4a3e', trim: '#f6f0e2' },
};

export function drawBuilding(ctx, b, season, opts = {}) {
  if (b.kind === 'lighthouse') return drawLighthouse(ctx, b, season, opts);
  const S = HOUSES[b.kind];
  const w = b.w, wallH = b.kind === 'shop' ? 1.35 : 1.2;
  const roofH = b.h + 0.55;
  // origin: bottom-left of footprint
  shadow(ctx, w / 2 + 0.15, -0.02, w / 2 + 0.3, 0.22, 0.22);
  // front wall
  const x0 = 0.12, x1 = w - 0.12, yb = 0, yt = -wallH;
  fillRR(ctx, x0, yt, x1 - x0, wallH, 0.04, S.wall);
  ctx.save();
  rr(ctx, x0, yt, x1 - x0, wallH, 0.04);
  ctx.clip();
  if (S.planks) for (let y = yt + 0.12; y < 0; y += 0.15) line(ctx, [x0, y, x1, y], S.wall2, 0.02);
  if (S.stone) for (let k = 0; k < 26; k++) {
    const px = x0 + hash2(k, 1, 3) * (x1 - x0), py = yt + hash2(k, 2, 3) * wallH;
    fillRR(ctx, px - 0.09, py - 0.05, 0.18, 0.1, 0.04, k % 2 ? S.wall2 : shade(S.wall, 0.08));
  }
  fillRR(ctx, x0, -0.14, x1 - x0, 0.14, 0, rgba(S.wall2, 0.8));
  ctx.restore();
  // door
  const dx = w / 2;
  const dw = b.kind === 'shop' ? 0.52 : 0.42, dh = 0.78;
  fillRR(ctx, dx - dw / 2 - 0.05, -dh - 0.05, dw + 0.1, dh + 0.05, 0.05, S.trim);
  fillRR(ctx, dx - dw / 2, -dh, dw, dh, 0.04, S.door);
  line(ctx, [dx - dw / 2 + 0.07, -dh + 0.12, dx + dw / 2 - 0.07, -dh + 0.12], shade(S.door, -0.15), 0.02);
  fillEll(ctx, dx + dw / 2 - 0.08, -dh / 2, 0.025, 0.025, '#d9c27a');
  if (b.kind === 'shop') fillRR(ctx, dx - dw / 2 + 0.07, -dh + 0.08, dw - 0.14, 0.3, 0.02, opts.lit ? '#ffd98a' : '#a9c4cc');
  // windows
  const win = (cx, cy, ww, wh, round) => {
    fillRR(ctx, cx - ww / 2 - 0.04, cy - wh / 2 - 0.04, ww + 0.08, wh + 0.08, round ? ww : 0.03, S.trim);
    const g = ctx.createLinearGradient(cx, cy - wh / 2, cx, cy + wh / 2);
    if (opts.lit) { g.addColorStop(0, '#ffe7a8'); g.addColorStop(1, '#f2b65e'); }
    else { g.addColorStop(0, '#b9d4dc'); g.addColorStop(1, '#7fa2ae'); }
    fillRR(ctx, cx - ww / 2, cy - wh / 2, ww, wh, round ? ww : 0.02, g);
    line(ctx, [cx, cy - wh / 2, cx, cy + wh / 2], S.trim, 0.03);
    if (!round) line(ctx, [cx - ww / 2, cy, cx + ww / 2, cy], S.trim, 0.03);
    // window box with flowers (not winter)
    if (season !== 'winter' && b.kind !== 'bram' && b.kind !== 'shop') {
      fillRR(ctx, cx - ww / 2 - 0.04, cy + wh / 2 + 0.03, ww + 0.08, 0.08, 0.02, '#8a5a3a');
      for (let k = 0; k < 4; k++) fillEll(ctx, cx - ww / 2 + 0.04 + k * (ww / 3.3), cy + wh / 2 + 0.01, 0.04, 0.035, SEASON[season].flowers[k % SEASON[season].flowers.length]);
    }
  };
  if (b.kind === 'shop') {
    win(0.85, -0.72, 0.9, 0.55);
    win(w - 0.85, -0.72, 0.9, 0.55);
    // goods in windows
    for (let k = 0; k < 4; k++) {
      fillEll(ctx, 0.55 + k * 0.2, -0.55, 0.06, 0.07, ['#c9c24a', '#b4442f', '#e3c04b', '#6f8f6a'][k]);
      fillRR(ctx, w - 1.2 + k * 0.18, -0.68, 0.1, 0.18, 0.02, ['#c26a44', '#4c79b8', '#e9e1d0', '#8a5a3a'][k]);
    }
    // awning
    const ay = -wallH - 0.02;
    for (let k = 0; k < 10; k++) {
      const ax = 0.05 + k * ((w - 0.1) / 10);
      poly(ctx, [ax, ay, ax + (w - 0.1) / 10, ay, ax + (w - 0.1) / 10, ay + 0.28, ax, ay + 0.28], k % 2 ? '#f2ede2' : '#3f6b57');
    }
    for (let k = 0; k < 10; k++) {
      const ax = 0.05 + k * ((w - 0.1) / 10) + (w - 0.1) / 20;
      fillEll(ctx, ax, ay + 0.28, (w - 0.1) / 20, 0.05, k % 2 ? '#f2ede2' : '#3f6b57');
    }
  } else if (S.studio) {
    win(0.75, -0.68, 0.7, 0.6);
    win(w - 0.6, -0.72, 0.38, 0.42);
  } else if (S.round) {
    win(0.6, -0.72, 0.36, 0.36, true);
    win(w - 0.6, -0.72, 0.36, 0.36, true);
  } else {
    win(0.62, -0.72, 0.4, 0.42);
    win(w - 0.62, -0.72, 0.4, 0.42);
  }
  // roof
  const ry0 = yt + 0.08, ry1 = yt - roofH + 0.6;
  const ox = 0.28;
  const roofPts = [-ox, ry0, w + ox, ry0, w - 0.15, ry1, 0.15, ry1];
  poly(ctx, [-ox, ry0 + 0.06, w + ox, ry0 + 0.06, w - 0.15, ry1 + 0.06, 0.15, ry1 + 0.06], shade(S.roof, -0.35));
  poly(ctx, roofPts, S.roof);
  ctx.save();
  poly(ctx, roofPts);
  ctx.clip();
  const rowsH = ry0 - ry1;
  if (S.thatch) {
    for (let k = 0; k < 60; k++) {
      const px = hash2(k, 7, 1) * (w + 0.6) - 0.3, py = ry1 + hash2(k, 8, 1) * rowsH;
      line(ctx, [px, py, px + 0.03, py + 0.18], rgba(shade(S.roof, -0.2), 0.6), 0.02);
    }
    fillRR(ctx, -0.5, ry0 - 0.12, w + 1, 0.14, 0.05, shade(S.roof, -0.12));
  } else {
    for (let y = ry1 + 0.16; y < ry0; y += 0.16) {
      line(ctx, [-0.5, y, w + 0.5, y], rgba(shade(S.roof, -0.25), 0.6), 0.018);
      const off = ((y * 10) | 0) % 2 ? 0.1 : 0;
      for (let x = -0.4 + off; x < w + 0.4; x += 0.2) line(ctx, [x, y - 0.16, x, y], rgba(shade(S.roof, -0.2), 0.35), 0.012);
    }
  }
  // light across the roof
  const g = ctx.createLinearGradient(0, ry1, w, ry0);
  g.addColorStop(0, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = g;
  ctx.fillRect(-0.5, ry1, w + 1, rowsH);
  if (season === 'winter') {
    ctx.beginPath();
    ctx.moveTo(-0.5, ry1 - 0.1);
    ctx.lineTo(w + 0.5, ry1 - 0.1);
    ctx.lineTo(w + 0.5, ry1 + rowsH * 0.62);
    for (let x = w + 0.5; x > -0.5; x -= 0.25) ctx.quadraticCurveTo(x - 0.12, ry1 + rowsH * (0.7 + 0.08 * Math.sin(x * 7)), x - 0.25, ry1 + rowsH * 0.62);
    ctx.closePath();
    ctx.fillStyle = '#f5f8fa';
    ctx.fill();
    fillRR(ctx, -0.5, ry1 + rowsH * 0.6, w + 1, 0.04, 0.02, 'rgba(160,185,200,0.5)');
  }
  ctx.restore();
  line(ctx, [0.15, ry1, w - 0.15, ry1], shade(S.roof, 0.18), 0.05);
  // chimney
  if (b.kind !== 'shop' || true) {
    const cx = b.kind === 'shop' ? w - 1 : w * 0.72;
    fillRR(ctx, cx - 0.12, ry1 - 0.38, 0.24, 0.55, 0.02, b.kind === 'bram' ? '#5a514a' : '#a3604a');
    fillRR(ctx, cx - 0.15, ry1 - 0.42, 0.3, 0.08, 0.02, '#6a4a3a');
    if (season === 'winter') fillRR(ctx, cx - 0.15, ry1 - 0.47, 0.3, 0.06, 0.03, '#f5f8fa');
    b._chimney = { x: cx, y: ry1 - 0.45 };
  }
  // details per house
  if (b.kind === 'shop') {
    fillRR(ctx, w / 2 - 0.95, ry0 - 0.5, 1.9, 0.36, 0.04, '#2f4a3e');
    fillRR(ctx, w / 2 - 0.9, ry0 - 0.46, 1.8, 0.28, 0.03, '#36574a');
    ctx.fillStyle = '#f2ead6';
    ctx.font = '600 0.2px Figtree, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Provisions', w / 2, ry0 - 0.315);
  }
  if (b.kind === 'juniper') {
    fillRR(ctx, w - 0.62, -0.38, 0.5, 0.3, 0.03, '#f4efe0');
    ctx.fillStyle = '#4a3a2a';
    ctx.font = 'italic 600 0.09px Newsreader, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('The Leaflet', w - 0.37, -0.23);
  }
  if (b.kind === 'bram') {
    // buoys and a coil of rope
    fillEll(ctx, 0.35, -0.35, 0.09, 0.11, '#d9502f');
    fillEll(ctx, 0.35, -0.38, 0.09, 0.03, '#f2ede2');
    fillEll(ctx, w - 0.3, -0.12, 0.16, 0.07, '#b89a62');
    fillEll(ctx, w - 0.3, -0.12, 0.08, 0.03, '#8a7448');
  }
  if (b.kind === 'hollis') {
    // climbing plant by the door
    for (let k = 0; k < 9; k++) fillEll(ctx, w / 2 - 0.32 - hash2(k, 1, 2) * 0.12, -0.15 - k * 0.1, 0.07, 0.05, season === 'winter' ? '#6b7f6a' : season === 'autumn' ? '#c9722f' : '#4f8a45');
  }
  if (b.kind === 'cottage' && opts.homeStyle) {
    // nothing extra yet
  }
}

function drawLighthouse(ctx, b, season, opts) {
  const cx = b.w / 2;
  shadow(ctx, cx + 0.2, -0.02, 1.2, 0.3, 0.25);
  // base
  fillRR(ctx, cx - 1.0, -0.5, 2.0, 0.55, 0.06, '#9a948a');
  fillRR(ctx, cx - 1.0, -0.5, 2.0, 0.12, 0.04, '#b2aca2');
  // tower (tapered)
  const yb = -0.45, yt = -4.6;
  poly(ctx, [cx - 0.72, yb, cx + 0.72, yb, cx + 0.48, yt, cx - 0.48, yt], '#f2efe8');
  poly(ctx, [cx + 0.1, yb, cx + 0.72, yb, cx + 0.48, yt, cx + 0.06, yt], '#dcd7cd');
  // red bands
  for (const [a, h] of [[-1.7, 0.5], [-3.3, 0.5]]) {
    const t0 = (a - yb) / (yt - yb), t1 = (a - h - yb) / (yt - yb);
    const w0 = 0.72 - 0.24 * t0, w1 = 0.72 - 0.24 * t1;
    poly(ctx, [cx - w0, a, cx + w0, a, cx + w1, a - h, cx - w1, a - h], '#b8443a');
    poly(ctx, [cx + 0.08, a, cx + w0, a, cx + w1, a - h, cx + 0.06, a - h], '#9c3830');
  }
  // door + window
  fillRR(ctx, cx - 0.22, -1.15, 0.44, 0.72, 0.18, '#3c4a56');
  fillRR(ctx, cx - 0.1, -2.6, 0.2, 0.3, 0.08, '#43525e');
  // gallery
  fillRR(ctx, cx - 0.7, yt - 0.08, 1.4, 0.14, 0.03, '#2f3438');
  for (let k = 0; k <= 8; k++) line(ctx, [cx - 0.66 + k * 0.165, yt - 0.08, cx - 0.66 + k * 0.165, yt - 0.34], '#2f3438', 0.02);
  line(ctx, [cx - 0.68, yt - 0.34, cx + 0.68, yt - 0.34], '#2f3438', 0.03);
  // lantern room
  const lit = opts.lighthouseOn;
  fillRR(ctx, cx - 0.36, yt - 0.82, 0.72, 0.62, 0.04, lit ? '#fff2c0' : '#7d98a3');
  if (lit) fillEll(ctx, cx, yt - 0.5, 0.18, 0.2, '#ffffff');
  for (const k of [-0.18, 0, 0.18]) line(ctx, [cx + k, yt - 0.82, cx + k, yt - 0.2], '#2f3438', 0.02);
  // cap
  poly(ctx, [cx - 0.46, yt - 0.8, cx + 0.46, yt - 0.8, cx, yt - 1.2], '#2f3438');
  fillEll(ctx, cx, yt - 1.22, 0.05, 0.05, '#2f3438');
  if (season === 'winter') {
    poly(ctx, [cx - 0.46, yt - 0.8, cx - 0.1, yt - 1.12, cx + 0.2, yt - 1.05, cx - 0.1, yt - 0.92], '#f5f8fa');
  }
  b._lamp = { x: cx, y: yt - 0.5 };
}

// ------------------------------------------------------------------ props
export function drawProp(ctx, o, season, t, opts = {}) {
  const snow = season === 'winter';
  switch (o.type) {
    case 'board': {
      shadow(ctx, 0, 0, 0.5, 0.12);
      line(ctx, [-0.38, 0, -0.38, -0.95], '#6a4a30', 0.07);
      line(ctx, [0.38, 0, 0.38, -0.95], '#6a4a30', 0.07);
      fillRR(ctx, -0.5, -1.1, 1.0, 0.62, 0.04, '#8a6040');
      fillRR(ctx, -0.45, -1.05, 0.9, 0.52, 0.03, '#b88a5a');
      fillRR(ctx, -0.38, -0.98, 0.3, 0.38, 0.01, '#f4efe0');
      fillRR(ctx, -0.02, -1.0, 0.36, 0.24, 0.01, '#f6e3a8');
      fillRR(ctx, 0.02, -0.72, 0.28, 0.16, 0.01, '#e9f0f4');
      for (const [x, y] of [[-0.23, -0.97], [0.16, -0.99], [0.16, -0.71]]) fillEll(ctx, x, y, 0.02, 0.02, '#c8443a');
      for (let k = 0; k < 4; k++) line(ctx, [-0.34, -0.9 + k * 0.07, -0.13, -0.9 + k * 0.07], '#9a9282', 0.012);
      poly(ctx, [-0.58, -1.08, 0.58, -1.08, 0.45, -1.22, -0.45, -1.22], '#5a3a26');
      if (snow) fillRR(ctx, -0.5, -1.26, 1.0, 0.07, 0.03, '#f5f8fa');
      break;
    }
    case 'bench': {
      shadow(ctx, 0.5, 0.05, 0.8, 0.14);
      line(ctx, [-0.25, 0.02, -0.25, -0.3], '#3a3a3a', 0.05);
      line(ctx, [1.25, 0.02, 1.25, -0.3], '#3a3a3a', 0.05);
      fillRR(ctx, -0.4, -0.36, 1.8, 0.12, 0.03, '#9a6a40');
      fillRR(ctx, -0.4, -0.62, 1.8, 0.2, 0.03, '#8a5c36');
      line(ctx, [-0.4, -0.52, 1.4, -0.52], '#7a5030', 0.015);
      if (snow) fillRR(ctx, -0.4, -0.66, 1.8, 0.06, 0.03, '#f5f8fa');
      break;
    }
    case 'lamp':
    case 'lantern_post': {
      shadow(ctx, 0, 0, 0.2, 0.07);
      line(ctx, [0, 0, 0, -1.45], '#2f3438', 0.06);
      line(ctx, [0, -1.45, 0.18, -1.55], '#2f3438', 0.04);
      const on = opts.night;
      fillRR(ctx, 0.08, -1.62, 0.2, 0.26, 0.04, '#2f3438');
      fillRR(ctx, 0.11, -1.58, 0.14, 0.18, 0.03, on ? '#ffe39a' : '#c9d6da');
      if (snow) fillRR(ctx, 0.06, -1.67, 0.24, 0.05, 0.02, '#f5f8fa');
      break;
    }
    case 'sign': {
      shadow(ctx, 0, 0, 0.35, 0.1);
      line(ctx, [0, 0, 0, -0.9], '#6a4a30', 0.07);
      fillRR(ctx, -0.55, -1.12, 1.1, 0.34, 0.05, '#7a5636');
      fillRR(ctx, -0.5, -1.08, 1.0, 0.26, 0.04, '#a77a4e');
      ctx.fillStyle = '#f6efe0';
      ctx.font = 'italic 600 0.2px Newsreader, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(o.text || '', 0, -0.94);
      if (snow) fillRR(ctx, -0.55, -1.16, 1.1, 0.06, 0.03, '#f5f8fa');
      break;
    }
    case 'easel': {
      shadow(ctx, 0, 0, 0.3, 0.08);
      line(ctx, [-0.2, 0, 0, -1.05], '#8a6040', 0.035);
      line(ctx, [0.2, 0, 0, -1.05], '#8a6040', 0.035);
      line(ctx, [0, -0.9, 0.05, 0.02], '#7a5030', 0.03);
      fillRR(ctx, -0.3, -0.98, 0.6, 0.48, 0.02, '#f4f0e6');
      const g = ctx.createLinearGradient(0, -0.94, 0, -0.56);
      g.addColorStop(0, '#9cc3d6');
      g.addColorStop(0.55, '#5f97b8');
      g.addColorStop(0.56, '#d8c79a');
      g.addColorStop(1, '#c9b07a');
      fillRR(ctx, -0.26, -0.94, 0.52, 0.4, 0.01, g);
      line(ctx, [0.08, -0.72, 0.12, -0.86, 0.16, -0.72], '#f2efe8', 0.03);
      line(ctx, [-0.34, -0.52, 0.34, -0.52], '#7a5030', 0.04);
      break;
    }
    case 'crates': {
      shadow(ctx, 0.05, 0.02, 0.5, 0.14);
      for (const [x, y, s] of [[-0.25, 0, 0.5], [0.22, 0, 0.42], [-0.05, -0.45, 0.42]]) {
        fillRR(ctx, x - s / 2, y - s, s, s, 0.03, '#a4784a');
        ctx.strokeStyle = '#7a5634';
        ctx.lineWidth = 0.025;
        rr(ctx, x - s / 2 + 0.03, y - s + 0.03, s - 0.06, s - 0.06, 0.02);
        ctx.stroke();
        line(ctx, [x - s / 2 + 0.04, y - 0.04, x + s / 2 - 0.04, y - s + 0.04], '#7a5634', 0.025);
      }
      if (snow) fillRR(ctx, -0.28, -0.9, 0.46, 0.06, 0.03, '#f5f8fa');
      break;
    }
    case 'nets': {
      shadow(ctx, 0, 0.02, 0.5, 0.12);
      line(ctx, [-0.4, 0, -0.4, -1.0], '#6a4a30', 0.05);
      line(ctx, [0.4, 0, 0.4, -1.0], '#6a4a30', 0.05);
      line(ctx, [-0.45, -0.98, 0.45, -0.98], '#6a4a30', 0.05);
      ctx.beginPath();
      ctx.moveTo(-0.38, -0.96);
      ctx.quadraticCurveTo(0, -0.2, 0.38, -0.96);
      ctx.fillStyle = 'rgba(90,110,100,0.55)';
      ctx.fill();
      for (let k = 0; k < 6; k++) line(ctx, [-0.35 + k * 0.14, -0.96, -0.2 + k * 0.08, -0.45], 'rgba(60,70,60,0.5)', 0.012);
      fillEll(ctx, -0.1, -0.55, 0.07, 0.08, '#e0703a');
      fillEll(ctx, 0.15, -0.62, 0.07, 0.08, '#f0e6d0');
      break;
    }
    case 'mothtrap': {
      shadow(ctx, 0, 0, 0.35, 0.1);
      line(ctx, [-0.3, 0, -0.3, -1.0], '#8a6a44', 0.035);
      line(ctx, [0.3, 0, 0.3, -1.0], '#8a6a44', 0.035);
      fillRR(ctx, -0.32, -1.0, 0.64, 0.75, 0.02, 'rgba(246,244,236,0.92)');
      line(ctx, [0, -1.0, 0, -1.22], '#2f3438', 0.03);
      fillEll(ctx, 0, -1.25, 0.08, 0.08, opts.night ? '#e8f0ff' : '#c9d6da');
      if (opts.night) for (let k = 0; k < 4; k++) fillEll(ctx, -0.2 + hash2(k, 1, 4) * 0.4, -0.85 + hash2(k, 2, 4) * 0.5, 0.035, 0.02, '#8a7a62');
      break;
    }
    case 'well': {
      shadow(ctx, 0, 0.02, 0.55, 0.16);
      fillEll(ctx, 0, -0.3, 0.45, 0.2, '#7c7a74');
      fillRR(ctx, -0.45, -0.3, 0.9, 0.32, 0.05, '#9a978e');
      for (let k = 0; k < 5; k++) fillRR(ctx, -0.42 + k * 0.17, -0.25 + (k % 2) * 0.12, 0.15, 0.1, 0.03, '#8a877f');
      fillEll(ctx, 0, -0.3, 0.36, 0.13, '#2f3a3e');
      line(ctx, [-0.4, -0.3, -0.4, -1.1], '#6a4a30', 0.05);
      line(ctx, [0.4, -0.3, 0.4, -1.1], '#6a4a30', 0.05);
      poly(ctx, [-0.6, -1.0, 0.6, -1.0, 0, -1.4], '#7a4a3a');
      if (snow) poly(ctx, [-0.5, -1.06, 0.5, -1.06, 0, -1.4], '#f5f8fa');
      line(ctx, [-0.4, -0.85, 0.4, -0.85], '#5a3a26', 0.04);
      line(ctx, [0, -0.85, 0, -0.5], '#b89a62', 0.015);
      fillRR(ctx, -0.07, -0.55, 0.14, 0.12, 0.02, '#8a6040');
      break;
    }
    case 'bollard': {
      fillRR(ctx, -0.1, -0.35, 0.2, 0.42, 0.05, '#5a4636');
      fillEll(ctx, 0, -0.35, 0.1, 0.04, '#6c5644');
      break;
    }
    case 'fence': {
      if (o.h) {
        line(ctx, [-0.5, -0.3, 0.5, -0.3], '#9a7a52', 0.05);
        line(ctx, [-0.5, -0.15, 0.5, -0.15], '#9a7a52', 0.05);
        fillRR(ctx, -0.05, -0.45, 0.1, 0.47, 0.03, '#8a6a44');
      } else {
        fillRR(ctx, -0.05, -0.45, 0.1, 0.47, 0.03, '#8a6a44');
        line(ctx, [0, -0.3, 0, -0.15], '#9a7a52', 0.08);
        line(ctx, [0, -0.85, 0, -0.45], '#9a7a52', 0.05);
      }
      if (snow) fillEll(ctx, 0, -0.46, 0.07, 0.03, '#f5f8fa');
      break;
    }
    case 'bed': {
      // garden bed row
      fillRR(ctx, -0.48, -0.3, 0.96, 0.32, 0.06, '#6e4e34');
      fillRR(ctx, -0.45, -0.28, 0.9, 0.22, 0.05, '#7d5a3c');
      if (snow) { fillRR(ctx, -0.45, -0.3, 0.9, 0.16, 0.06, '#f2f6f8'); break; }
      const fc = SEASON[season].flowers;
      for (let k = 0; k < 4; k++) {
        const x = -0.33 + k * 0.22;
        line(ctx, [x, -0.18, x, -0.42], '#4f8a45', 0.025);
        fillEll(ctx, x - 0.04, -0.3, 0.05, 0.025, '#5a9a4a', -0.5);
        fillEll(ctx, x, -0.45, 0.065, 0.06, fc[(k + (o.hue || 0)) % fc.length]);
        fillEll(ctx, x, -0.45, 0.025, 0.025, '#f2cd3a');
      }
      break;
    }
    case 'stove': {
      // fireplace on the back wall (interior)
      fillRR(ctx, -0.9, -1.6, 1.8, 1.62, 0.06, '#9a8f84');
      for (let k = 0; k < 14; k++) fillRR(ctx, -0.85 + (k % 4) * 0.43, -1.55 + Math.floor(k / 4) * 0.4, 0.4, 0.36, 0.04, k % 3 ? '#a89d92' : '#8f857a');
      fillRR(ctx, -0.5, -0.85, 1.0, 0.82, 0.3, '#2a2422');
      const f = 0.5 + Math.sin(t * 9) * 0.1 + Math.sin(t * 13) * 0.05;
      fillEll(ctx, 0, -0.2, 0.3, 0.08, '#4a2a1a');
      for (const [x, s] of [[-0.12, 1], [0.1, 0.8], [0, 1.2]]) {
        ctx.beginPath();
        ctx.moveTo(x - 0.1 * s, -0.18);
        ctx.quadraticCurveTo(x - 0.08 * s, -0.4 * s * f - 0.2, x, -0.55 * s * f - 0.15);
        ctx.quadraticCurveTo(x + 0.08 * s, -0.4 * s * f - 0.2, x + 0.1 * s, -0.18);
        ctx.fillStyle = s > 1 ? '#ffd36a' : '#f0883a';
        ctx.fill();
      }
      fillRR(ctx, -1.0, -1.7, 2.0, 0.14, 0.03, '#6e4e34');
      break;
    }
  }
}

export function drawHouseboat(ctx, season, t) {
  const bob = Math.sin(t * 1.3) * 0.03;
  ctx.save();
  ctx.translate(0, bob);
  fillEll(ctx, 0, 0.05, 1.9, 0.35, 'rgba(20,50,70,0.25)');
  poly(ctx, [-1.8, -0.45, 1.8, -0.45, 1.6, 0.05, -1.6, 0.05], '#3e5a6e');
  poly(ctx, [-1.8, -0.45, 1.8, -0.45, 1.75, -0.3, -1.75, -0.3], '#e9e1d0');
  fillRR(ctx, -1.6, -0.65, 3.2, 0.22, 0.03, '#7a5636');
  // cabin
  fillRR(ctx, -1.3, -1.55, 2.3, 0.95, 0.05, '#d8c49a');
  for (let y = -1.45; y < -0.62; y += 0.13) line(ctx, [-1.3, y, 1.0, y], 'rgba(140,110,70,0.35)', 0.015);
  for (const x of [-0.9, -0.2]) {
    fillEll(ctx, x, -1.08, 0.17, 0.17, '#f4efe0');
    fillEll(ctx, x, -1.08, 0.13, 0.13, '#86a8b5');
  }
  fillRR(ctx, 0.35, -1.38, 0.45, 0.75, 0.04, '#2f5a4a');
  fillEll(ctx, 0.72, -1.0, 0.025, 0.025, '#d9c27a');
  poly(ctx, [-1.45, -1.5, 1.15, -1.5, 1.0, -1.85, -1.3, -1.85], '#5a4a3a');
  if (season === 'winter') fillRR(ctx, -1.35, -1.9, 2.4, 0.12, 0.05, '#f5f8fa');
  // pot plants on deck
  for (const x of [-1.5, 1.35]) {
    fillRR(ctx, x - 0.1, -0.85, 0.2, 0.2, 0.03, '#b0663a');
    fillEll(ctx, x, -0.92, 0.14, 0.1, season === 'winter' ? '#6b7f6a' : '#4f8a45');
  }
  fillRR(ctx, 1.05, -1.75, 0.08, 0.5, 0.02, '#2f3438');
  ctx.restore();
}

export function drawFerry(ctx, season, t) {
  const bob = Math.sin(t * 1.1 + 1) * 0.04;
  ctx.save();
  ctx.translate(0, bob);
  fillEll(ctx, 0, 0.08, 1.5, 0.3, 'rgba(20,50,70,0.25)');
  poly(ctx, [-1.4, -0.5, 1.6, -0.5, 1.2, 0.05, -1.2, 0.05], '#f2efe8');
  poly(ctx, [-1.35, -0.25, 1.5, -0.25, 1.4, -0.15, -1.3, -0.15], '#2f5a7a');
  poly(ctx, [-1.2, 0.05, 1.2, 0.05, 1.3, -0.08, -1.3, -0.08], '#b8443a');
  fillRR(ctx, -0.8, -1.25, 1.2, 0.78, 0.06, '#e9e1d0');
  fillRR(ctx, -0.7, -1.12, 0.35, 0.3, 0.03, '#86a8b5');
  fillRR(ctx, -0.25, -1.12, 0.35, 0.3, 0.03, '#86a8b5');
  fillRR(ctx, -0.9, -1.35, 1.4, 0.14, 0.04, '#2f5a7a');
  if (season === 'winter') fillRR(ctx, -0.9, -1.4, 1.4, 0.07, 0.03, '#f5f8fa');
  fillRR(ctx, 0.15, -1.75, 0.12, 0.42, 0.02, '#b8443a');
  fillRR(ctx, 0.15, -1.75, 0.12, 0.08, 0.02, '#2f3438');
  ctx.fillStyle = '#2f5a7a';
  ctx.font = '600 0.16px Figtree, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MARIGOLD', 0.6, -0.31);
  ctx.restore();
}

// ------------------------------------------------------------------ ground items
export function drawGroundItem(ctx, o, t, season) {
  switch (o.type) {
    case 'shell': drawItemShape(ctx, o.item, 0.42, true); break;
    case 'fruit': drawItemShape(ctx, o.item, 0.42, true); break;
    case 'dig': {
      const c = season === 'winter' ? 'rgba(90,100,110,0.55)' : 'rgba(90,60,30,0.55)';
      line(ctx, [-0.16, -0.1, 0.16, 0.1], c, 0.05);
      line(ctx, [-0.16, 0.1, 0.16, -0.1], c, 0.05);
      fillEll(ctx, 0, 0, 0.05, 0.035, c);
      break;
    }
    case 'weed': {
      const c = season === 'winter' ? '#6f7f6a' : '#4f7f3a';
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(k * 0.05, 0);
        ctx.quadraticCurveTo(k * 0.12, -0.15, k * 0.16 + Math.sin(t * 2 + k) * 0.01, -0.28 + Math.abs(k) * 0.05);
        ctx.strokeStyle = c;
        ctx.lineWidth = 0.05;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      break;
    }
    case 'flower': {
      const col = o.color || '#e98fb0';
      for (let k = 0; k < 3; k++) {
        const x = (k - 1) * 0.14, h = 0.24 + (k % 2) * 0.08;
        line(ctx, [x, 0, x + Math.sin(t * 1.5 + k) * 0.015, -h], '#5a8a45', 0.025);
        fillEll(ctx, x - 0.05, -h * 0.5, 0.05, 0.02, '#5a8a45', -0.6);
        if (o.drop) {
          fillEll(ctx, x + 0.02, -h + 0.02, 0.035, 0.05, '#f7f8f6');
        } else {
          for (let p = 0; p < 5; p++) {
            const a = p / 5 * TAU;
            fillEll(ctx, x + Math.cos(a) * 0.04, -h + Math.sin(a) * 0.035, 0.032, 0.03, col);
          }
          fillEll(ctx, x, -h, 0.022, 0.022, '#f2cd3a');
        }
      }
      break;
    }
  }
}

// ------------------------------------------------------------------ item icons
import { ITEMS } from './data.js';

export function drawItemShape(ctx, id, s = 1, ground = false) {
  const it = ITEMS[id];
  if (!it) return;
  ctx.save();
  ctx.scale(s, s);
  if (ground) { shadow(ctx, 0, 0.05, 0.3, 0.08, 0.25); ctx.translate(0, -0.15); }
  const L = it.look || {};
  switch (it.cat) {
    case 'fish': drawFishIcon(ctx, L); break;
    case 'bug': drawBugIcon(ctx, L); break;
    case 'shell': drawShellIcon(ctx, L); break;
    case 'relic': drawRelicIcon(ctx, L); break;
    case 'furniture': ctx.translate(0, 0.32); ctx.scale(0.62, 0.62); drawFurniture(ctx, it.kind, 0, true); break;
    default: drawMiscIcon(ctx, L); break;
  }
  ctx.restore();
}

function drawFishIcon(ctx, L) {
  const c = L.c, c2 = L.c2;
  ctx.save();
  let len = 0.7, ht = 0.26;
  if (L.shape === 'slim') { ht = 0.2; }
  if (L.shape === 'needle') { len = 0.85; ht = 0.11; }
  if (L.shape === 'eel') { len = 0.9; ht = 0.12; }
  if (L.shape === 'long') { len = 0.85; ht = 0.18; }
  if (L.shape === 'tall') { ht = 0.42; len = 0.6; }
  if (L.shape === 'round') { ht = 0.36; len = 0.62; }
  if (L.shape === 'flat') { ht = 0.42; len = 0.62; }
  if (L.shape === 'monk') { ht = 0.36; len = 0.75; }
  const hx = len / 2;
  // tail
  if (L.shape === 'eel') {
    ctx.beginPath();
    ctx.moveTo(-hx, 0);
    ctx.bezierCurveTo(-hx * 0.4, -ht * 1.6, hx * 0.2, ht * 1.4, hx, 0);
    ctx.bezierCurveTo(hx * 0.2, ht * 2.2, -hx * 0.4, -ht * 0.6, -hx, 0);
    ctx.fillStyle = c;
    ctx.fill();
    ctx.lineWidth = ht;
    ctx.strokeStyle = c;
    ctx.beginPath();
    ctx.moveTo(-hx, 0);
    ctx.bezierCurveTo(-hx * 0.3, -0.18, hx * 0.2, 0.18, hx * 0.92, 0);
    ctx.stroke();
    fillEll(ctx, hx * 0.82, -0.02, 0.025, 0.025, '#1d1d1d');
    ctx.restore();
    return;
  }
  poly(ctx, [-hx + 0.08, 0, -hx - 0.14, -ht * 0.7, -hx - 0.1, 0, -hx - 0.14, ht * 0.7], shade(c, -0.1));
  // fins
  if (L.shape === 'sail') poly(ctx, [-0.18, -ht * 0.6, 0.12, -ht * 0.7, -0.05, -ht * 1.9, -0.25, -ht * 1.5], shade(c, -0.15));
  else poly(ctx, [-0.12, -ht * 0.8, 0.1, -ht * 0.8, -0.02, -ht * 1.35], shade(c, -0.15));
  if (L.shape === 'gurnard') poly(ctx, [0.05, 0.02, -0.2, ht * 1.3, 0.15, ht * 0.8], '#e7a35a');
  // body
  ctx.beginPath();
  ctx.moveTo(-hx, 0);
  ctx.bezierCurveTo(-hx * 0.5, -ht * 1.1, hx * 0.6, -ht * 1.05, hx, L.shape === 'monk' ? -0.04 : 0);
  ctx.bezierCurveTo(hx * 0.6, ht * 1.05, -hx * 0.5, ht * 1.1, -hx, 0);
  ctx.closePath();
  ctx.fillStyle = c;
  ctx.fill();
  ctx.save();
  ctx.clip();
  fillEll(ctx, 0, ht * 0.8, len * 0.6, ht * 0.6, c2);
  const p = L.pat;
  if (p === 'tiger') for (let k = 0; k < 7; k++) line(ctx, [-hx * 0.6 + k * 0.08, -ht, -hx * 0.6 + k * 0.08 + 0.04, -ht * 0.1], shade(c, -0.45), 0.025);
  if (p === 'bars') for (let k = 0; k < 5; k++) line(ctx, [-hx * 0.5 + k * 0.1, -ht, -hx * 0.5 + k * 0.1, ht * 0.4], rgba(shade(c, -0.4), 0.7), 0.035);
  if (p === 'spots' || p === 'speckle' || p === 'pikespots') for (let k = 0; k < 14; k++) fillEll(ctx, (hash2(k, 1, 7) - 0.5) * len * 0.9, (hash2(k, 2, 7) - 0.65) * ht * 1.4, p === 'pikespots' ? 0.03 : 0.018, p === 'pikespots' ? 0.015 : 0.018, p === 'pikespots' ? shade(c2, 0.1) : shade(c, -0.3));
  if (p === 'redspots') for (let k = 0; k < 10; k++) fillEll(ctx, (hash2(k, 3, 7) - 0.5) * len * 0.8, (hash2(k, 4, 7) - 0.6) * ht * 1.3, 0.022, 0.022, k % 2 ? '#c8443a' : '#2a2420');
  if (p === 'xspots') for (let k = 0; k < 7; k++) { const x = (hash2(k, 5, 7) - 0.5) * len * 0.7, y = -ht * 0.4 - hash2(k, 6, 7) * ht * 0.4; line(ctx, [x - 0.015, y - 0.015, x + 0.015, y + 0.015], '#3a3a3a', 0.01); line(ctx, [x - 0.015, y + 0.015, x + 0.015, y - 0.015], '#3a3a3a', 0.01); }
  if (p === 'line' || p === 'lines') line(ctx, [-hx, -ht * 0.1, hx, -ht * 0.05], rgba(shade(c, -0.35), 0.8), 0.015);
  if (p === 'thumb') fillEll(ctx, 0, -ht * 0.1, 0.07, 0.07, '#2a2420');
  if (p === 'scales') for (let k = 0; k < 12; k++) { ctx.beginPath(); ctx.arc(-hx * 0.5 + (k % 4) * 0.12, -ht * 0.5 + Math.floor(k / 4) * 0.12, 0.05, 0, Math.PI); ctx.strokeStyle = rgba(shade(c, -0.3), 0.6); ctx.lineWidth = 0.01; ctx.stroke(); }
  if (p === 'bumps') for (let k = 0; k < 8; k++) fillEll(ctx, (hash2(k, 8, 7) - 0.5) * len * 0.7, (hash2(k, 9, 7) - 0.7) * ht, 0.025, 0.025, shade(c, 0.2));
  if (p === 'redfin') poly(ctx, [-0.05, ht * 0.7, 0.08, ht * 0.7, 0.0, ht * 1.2], '#d05a3a');
  if (p === 'spines') for (let k = 0; k < 3; k++) line(ctx, [-0.1 + k * 0.08, -ht * 0.85, -0.12 + k * 0.08, -ht * 1.3], '#4a5a3a', 0.015);
  fillEll(ctx, -0.05, -ht * 0.5, len * 0.35, ht * 0.18, 'rgba(255,255,255,0.18)');
  ctx.restore();
  // head + eye
  const ex = L.shape === 'flat' ? hx * 0.45 : hx * 0.7;
  fillEll(ctx, ex, -ht * 0.25, 0.035, 0.035, '#f4f0e6');
  fillEll(ctx, ex + 0.005, -ht * 0.25, 0.022, 0.022, '#1d1d1d');
  if (L.shape === 'flat') { fillEll(ctx, ex - 0.08, -ht * 0.45, 0.03, 0.03, '#f4f0e6'); fillEll(ctx, ex - 0.075, -ht * 0.45, 0.018, 0.018, '#1d1d1d'); }
  if (L.shape === 'monk') line(ctx, [hx * 0.55, ht * 0.15, hx, -0.02], '#3a2a20', 0.02);
  else line(ctx, [hx * 0.88, ht * 0.15, hx * 0.98, ht * 0.05], rgba(shade(c, -0.5), 0.8), 0.012);
  ctx.restore();
}

function drawBugIcon(ctx, L) {
  const c = L.c, c2 = L.c2;
  const k = L.kind;
  if (k === 'butterfly' || k === 'moth') {
    const s = L.small ? 0.75 : 1;
    ctx.save();
    ctx.scale(s, s);
    for (const d of [-1, 1]) {
      ctx.save();
      ctx.scale(d, 1);
      // forewing
      ctx.beginPath();
      ctx.moveTo(0.02, -0.05);
      ctx.bezierCurveTo(0.15, -0.38, 0.42, -0.36, 0.38, -0.12);
      ctx.bezierCurveTo(0.34, 0.0, 0.12, 0.02, 0.02, 0.0);
      ctx.fillStyle = c;
      ctx.fill();
      // hindwing
      ctx.beginPath();
      ctx.moveTo(0.02, 0.0);
      ctx.bezierCurveTo(0.24, 0.02, 0.32, 0.22, 0.18, 0.3);
      ctx.bezierCurveTo(0.08, 0.34, 0.02, 0.2, 0.02, 0.05);
      ctx.fillStyle = k === 'moth' ? shade(c, -0.12) : L.pink ? c2 : shade(c, -0.05);
      ctx.fill();
      if (L.tails) line(ctx, [0.2, 0.28, 0.24, 0.42], c2, 0.03);
      if (L.pat === 'tips') fillEll(ctx, 0.3, -0.25, 0.07, 0.05, c2);
      if (L.pat === 'eyes') { fillEll(ctx, 0.26, -0.2, 0.08, 0.07, c2); fillEll(ctx, 0.26, -0.2, 0.045, 0.04, '#e9d37a'); fillEll(ctx, 0.2, 0.17, 0.06, 0.05, '#1d2540'); }
      if (L.pat === 'band') { line(ctx, [0.12, -0.18, 0.32, -0.06], c2, 0.05); line(ctx, [0.1, 0.22, 0.22, 0.25], c2, 0.04); fillEll(ctx, 0.32, -0.26, 0.025, 0.02, '#f2f0e6'); }
      if (L.pat === 'edge') { ctx.strokeStyle = c2; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(0.38, -0.12); ctx.bezierCurveTo(0.34, 0.0, 0.2, 0.02, 0.1, 0.01); ctx.stroke(); }
      if (L.pat === 'veins') for (let v = 0; v < 4; v++) line(ctx, [0.03, -0.03, 0.12 + v * 0.07, -0.3 + v * 0.06], c2, 0.012);
      if (L.pat === 'tort') { fillEll(ctx, 0.18, -0.18, 0.04, 0.03, c2); fillEll(ctx, 0.3, -0.24, 0.05, 0.03, c2); fillEll(ctx, 0.36, -0.12, 0.02, 0.02, '#6d8fd6'); }
      if (L.pat === 'leaf') line(ctx, [0.04, -0.04, 0.3, -0.2], rgba(c2, 0.8), 0.012);
      ctx.restore();
    }
    fillRR(ctx, -0.03, -0.18, 0.06, 0.4, 0.03, '#2a2622');
    line(ctx, [-0.01, -0.18, -0.08, -0.32], '#2a2622', 0.012);
    line(ctx, [0.01, -0.18, 0.08, -0.32], '#2a2622', 0.012);
    ctx.restore();
  } else if (k === 'bee' || k === 'fly') {
    fillEll(ctx, -0.12, -0.12, 0.16, 0.08, 'rgba(230,240,245,0.75)', -0.5);
    fillEll(ctx, 0.12, -0.12, 0.16, 0.08, 'rgba(230,240,245,0.75)', 0.5);
    const len = L.long ? 0.26 : 0.17;
    fillEll(ctx, 0, 0.05, 0.12, len, c);
    if (k === 'bee' || k === 'fly') for (let s = 0; s < 3; s++) line(ctx, [-0.1, -0.02 + s * 0.08, 0.1, -0.02 + s * 0.08], c2, 0.03);
    fillEll(ctx, 0, -0.16, 0.08, 0.07, c2);
    if (L.fuzzy) fillEll(ctx, 0, 0.18, 0.1, 0.06, '#f4efe2');
  } else if (k === 'beetle' || k === 'glow' || k === 'stag') {
    for (let s = -1; s <= 1; s++) for (const d of [-1, 1]) line(ctx, [0, s * 0.1, d * 0.22, s * 0.12 + 0.05], '#2a2622', 0.02);
    if (k === 'stag') { line(ctx, [-0.05, -0.22, -0.14, -0.42, -0.06, -0.46], c2, 0.04); line(ctx, [0.05, -0.22, 0.14, -0.42, 0.06, -0.46], c2, 0.04); }
    fillEll(ctx, 0, -0.18, 0.08, 0.07, '#2a2622');
    fillEll(ctx, 0, 0.04, 0.17, 0.2, c);
    if (k !== 'glow') line(ctx, [0, -0.15, 0, 0.24], rgba('#000000', 0.4), 0.015);
    if (L.pat === 'spots') for (const [x, y] of [[-0.08, -0.02], [0.08, -0.02], [-0.09, 0.12], [0.09, 0.12], [0, -0.1], [-0.04, 0.2], [0.04, 0.2]]) fillEll(ctx, x, y, 0.03, 0.03, c2);
    if (L.pat === 'shine') fillEll(ctx, -0.05, -0.02, 0.05, 0.09, rgba(c2, 0.7));
    if (k === 'glow') fillEll(ctx, 0, 0.18, 0.12, 0.08, c2);
    fillEll(ctx, -0.06, -0.04, 0.035, 0.07, 'rgba(255,255,255,0.3)');
  } else if (k === 'cricket') {
    line(ctx, [-0.05, 0.05, -0.25, -0.15, -0.32, 0.2], c, 0.03);
    line(ctx, [0.05, 0.05, 0.25, -0.15, 0.32, 0.2], c, 0.03);
    fillEll(ctx, 0, 0.0, 0.1, 0.28, c);
    fillEll(ctx, 0, 0.05, 0.07, 0.2, c2);
    fillEll(ctx, 0, -0.26, 0.08, 0.07, c);
    line(ctx, [-0.03, -0.3, -0.18, -0.5], c, 0.012);
    line(ctx, [0.03, -0.3, 0.18, -0.5], c, 0.012);
  } else if (k === 'damsel' || k === 'dragon') {
    const wc = k === 'damsel' ? rgba(c2, 0.7) : 'rgba(220,235,245,0.75)';
    for (const d of [-1, 1]) {
      fillEll(ctx, d * 0.2, -0.12, 0.2, 0.05, wc, d * -0.15);
      fillEll(ctx, d * 0.18, 0.0, 0.18, 0.05, wc, d * 0.15);
    }
    fillRR(ctx, -0.03, -0.2, 0.06, 0.6, 0.03, c);
    fillEll(ctx, 0, -0.2, 0.07, 0.06, k === 'dragon' ? c2 : c);
  } else if (k === 'spider') {
    for (let s = 0; s < 4; s++) for (const d of [-1, 1]) line(ctx, [0, 0, d * 0.18, -0.12 + s * 0.08, d * 0.3, -0.05 + s * 0.12], '#4a3a2a', 0.018);
    fillEll(ctx, 0, 0.1, 0.15, 0.17, c);
    for (const [x, y] of [[0, 0.04], [-0.05, 0.1], [0.05, 0.1], [0, 0.16]]) fillEll(ctx, x, y, 0.02, 0.02, c2);
    fillEll(ctx, 0, -0.1, 0.08, 0.07, shade(c, -0.2));
  } else if (k === 'louse') {
    fillEll(ctx, 0, 0, 0.17, 0.25, c);
    for (let s = 0; s < 6; s++) line(ctx, [-0.15, -0.18 + s * 0.07, 0.15, -0.18 + s * 0.07], c2, 0.015);
    fillEll(ctx, -0.05, -0.08, 0.04, 0.12, 'rgba(255,255,255,0.2)');
  } else if (k === 'springtail' || k === 'gnat') {
    for (let s = 0; s < (k === 'gnat' ? 3 : 1); s++) {
      const ox = (s - 1) * 0.18 * (k === 'gnat' ? 1 : 0), oy = (s % 2) * 0.1;
      if (k === 'gnat') { fillEll(ctx, ox - 0.05, oy - 0.05, 0.07, 0.025, 'rgba(220,230,240,0.8)', -0.4); fillEll(ctx, ox + 0.05, oy - 0.05, 0.07, 0.025, 'rgba(220,230,240,0.8)', 0.4); }
      fillEll(ctx, ox, oy, k === 'gnat' ? 0.025 : 0.08, k === 'gnat' ? 0.07 : 0.12, c);
      if (k === 'springtail') { line(ctx, [ox - 0.03, oy - 0.1, ox - 0.1, oy - 0.2], c2, 0.012); line(ctx, [ox + 0.03, oy - 0.1, ox + 0.1, oy - 0.2], c2, 0.012); }
    }
  }
}

function drawShellIcon(ctx, L) {
  const c = L.c;
  switch (L.kind) {
    case 'cockle':
    case 'scallop': {
      const sc = L.kind === 'scallop' ? 1.1 : 0.9;
      ctx.save();
      ctx.scale(sc, sc);
      ctx.beginPath();
      ctx.moveTo(0, 0.2);
      ctx.bezierCurveTo(-0.38, 0.05, -0.3, -0.3, 0, -0.3);
      ctx.bezierCurveTo(0.3, -0.3, 0.38, 0.05, 0, 0.2);
      ctx.fillStyle = c;
      ctx.fill();
      for (let k = -3; k <= 3; k++) line(ctx, [0, 0.18, k * 0.08, -0.27], rgba(shade(c, -0.25), 0.7), 0.015);
      if (L.kind === 'scallop') poly(ctx, [-0.1, 0.12, 0.1, 0.12, 0.13, 0.25, -0.13, 0.25], shade(c, -0.1));
      ctx.restore();
      break;
    }
    case 'limpet':
      fillEll(ctx, 0, 0.05, 0.28, 0.2, shade(c, -0.15));
      fillEll(ctx, 0, 0.0, 0.24, 0.17, c);
      for (let k = 0; k < 8; k++) line(ctx, [0, -0.03, Math.cos(k / 8 * TAU) * 0.22, Math.sin(k / 8 * TAU) * 0.15], rgba(shade(c, -0.25), 0.6), 0.012);
      fillEll(ctx, 0, -0.03, 0.05, 0.04, shade(c, 0.2));
      break;
    case 'whelk':
      ctx.save();
      ctx.rotate(-0.5);
      fillEll(ctx, 0, 0.05, 0.16, 0.22, c);
      poly(ctx, [-0.12, -0.08, 0.12, -0.08, 0, -0.38], shade(c, -0.05));
      for (let k = 0; k < 4; k++) line(ctx, [-0.12 + k * 0.02, -0.05 - k * 0.08, 0.12 - k * 0.02, -0.08 - k * 0.08], rgba(shade(c, -0.3), 0.6), 0.015);
      fillEll(ctx, 0.04, 0.12, 0.07, 0.1, '#f2e2c8');
      ctx.restore();
      break;
    case 'razor':
      ctx.save();
      ctx.rotate(-0.6);
      fillRR(ctx, -0.06, -0.36, 0.12, 0.72, 0.05, c);
      line(ctx, [0, -0.34, 0, 0.34], rgba(shade(c, -0.3), 0.6), 0.012);
      fillRR(ctx, -0.04, -0.34, 0.03, 0.68, 0.02, 'rgba(255,255,255,0.3)');
      ctx.restore();
      break;
    case 'cowrie':
      fillEll(ctx, 0, 0, 0.2, 0.27, c);
      line(ctx, [0, -0.22, 0, 0.22], shade(c, -0.35), 0.025);
      for (let k = -3; k <= 3; k++) { line(ctx, [-0.01, k * 0.06, -0.05, k * 0.06], shade(c, -0.25), 0.01); line(ctx, [0.01, k * 0.06, 0.05, k * 0.06], shade(c, -0.25), 0.01); }
      fillEll(ctx, -0.08, -0.08, 0.04, 0.08, 'rgba(255,255,255,0.4)');
      break;
    case 'glass':
      ctx.save();
      ctx.rotate(0.3);
      rr(ctx, -0.22, -0.16, 0.44, 0.32, 0.12);
      ctx.fillStyle = rgba(c, 0.85);
      ctx.fill();
      fillRR(ctx, -0.14, -0.1, 0.18, 0.08, 0.04, 'rgba(255,255,255,0.4)');
      ctx.restore();
      break;
    case 'purse':
      ctx.save();
      ctx.rotate(0.4);
      fillRR(ctx, -0.14, -0.2, 0.28, 0.4, 0.06, c);
      for (const [x, y, dx, dy] of [[-0.12, -0.18, -0.08, -0.14], [0.12, -0.18, 0.08, -0.14], [-0.12, 0.18, -0.08, 0.14], [0.12, 0.18, 0.08, 0.14]]) line(ctx, [x, y, x + dx, y + dy], c, 0.03);
      fillRR(ctx, -0.1, -0.14, 0.06, 0.28, 0.03, 'rgba(255,255,255,0.15)');
      ctx.restore();
      break;
  }
}

function drawRelicIcon(ctx, L) {
  switch (L.kind) {
    case 'pipe':
      line(ctx, [-0.32, 0.05, 0.12, -0.02], '#ebe6da', 0.06);
      fillRR(ctx, 0.08, -0.22, 0.2, 0.28, 0.07, '#f1ece0');
      fillEll(ctx, 0.18, -0.21, 0.09, 0.03, '#8a8070');
      break;
    case 'button':
      fillEll(ctx, 0, 0, 0.22, 0.22, '#c9a24a');
      fillEll(ctx, 0, 0, 0.17, 0.17, '#b38d3a');
      line(ctx, [0, -0.1, 0, 0.09], '#7a5e22', 0.03);
      line(ctx, [-0.07, -0.05, 0.07, -0.05], '#7a5e22', 0.025);
      ctx.beginPath(); ctx.arc(0, 0.03, 0.07, 0.2, Math.PI - 0.2); ctx.strokeStyle = '#7a5e22'; ctx.lineWidth = 0.025; ctx.stroke();
      fillEll(ctx, -0.07, -0.08, 0.05, 0.03, 'rgba(255,255,255,0.35)');
      break;
    case 'coin':
      fillEll(ctx, 0, 0, 0.22, 0.22, '#a8653a');
      fillEll(ctx, 0, 0, 0.17, 0.17, '#95572f');
      fillEll(ctx, 0.02, 0, 0.08, 0.1, '#b0703f');
      fillEll(ctx, -0.07, -0.08, 0.05, 0.03, 'rgba(255,255,255,0.3)');
      break;
    case 'shard':
      poly(ctx, [-0.25, -0.15, 0.12, -0.25, 0.28, 0.05, 0.02, 0.22, -0.2, 0.12], '#f3f1ea');
      ctx.save(); poly(ctx, [-0.25, -0.15, 0.12, -0.25, 0.28, 0.05, 0.02, 0.22, -0.2, 0.12]); ctx.clip();
      line(ctx, [-0.2, 0.05, 0.2, -0.05], '#3f63a8', 0.02);
      line(ctx, [-0.05, -0.15, -0.05, 0.12], '#3f63a8', 0.015);
      fillEll(ctx, 0.12, 0.08, 0.05, 0.03, '#3f63a8');
      ctx.restore();
      break;
    case 'arrow':
      poly(ctx, [0, -0.32, 0.17, 0.12, 0.06, 0.08, 0, 0.24, -0.06, 0.08, -0.17, 0.12], '#7d7a70');
      poly(ctx, [0, -0.32, 0.17, 0.12, 0.06, 0.08, 0, 0.24], '#696760');
      for (let k = 0; k < 4; k++) line(ctx, [-0.08 + k * 0.04, -0.1 + k * 0.06, -0.02 + k * 0.04, -0.12 + k * 0.06], 'rgba(255,255,255,0.2)', 0.01);
      break;
    case 'ammonite': {
      fillEll(ctx, 0, 0, 0.27, 0.27, '#b8a888');
      ctx.beginPath();
      for (let a = 0; a < 14; a += 0.1) { const r = 0.24 * Math.exp(-a * 0.12); const x = Math.cos(a) * r, y = Math.sin(a) * r; a === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.strokeStyle = '#7d6e52'; ctx.lineWidth = 0.02; ctx.stroke();
      for (let k = 0; k < 14; k++) { const a = k * 0.45, r = 0.24 * Math.exp(-a * 0.12); line(ctx, [Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78], 'rgba(90,75,50,0.5)', 0.01); }
      break;
    }
    case 'belemnite':
      ctx.save(); ctx.rotate(0.7);
      fillRR(ctx, -0.07, -0.3, 0.14, 0.5, 0.07, '#a97a4a');
      poly(ctx, [-0.07, 0.15, 0.07, 0.15, 0, 0.34], '#9a6a3c');
      fillRR(ctx, -0.04, -0.26, 0.03, 0.4, 0.02, 'rgba(255,255,255,0.25)');
      ctx.restore();
      break;
    case 'key':
      ctx.save(); ctx.rotate(-0.6);
      ctx.beginPath(); ctx.arc(0, -0.2, 0.1, 0, TAU); ctx.strokeStyle = '#5a5550'; ctx.lineWidth = 0.05; ctx.stroke();
      line(ctx, [0, -0.1, 0, 0.3], '#5a5550', 0.05);
      line(ctx, [0, 0.22, 0.08, 0.22], '#5a5550', 0.04);
      line(ctx, [0, 0.29, 0.06, 0.29], '#5a5550', 0.04);
      ctx.restore();
      break;
    case 'bottle':
      ctx.save(); ctx.rotate(0.5);
      fillRR(ctx, -0.12, -0.12, 0.24, 0.38, 0.06, 'rgba(70,120,80,0.85)');
      fillRR(ctx, -0.05, -0.32, 0.1, 0.22, 0.03, 'rgba(70,120,80,0.85)');
      fillRR(ctx, -0.06, -0.36, 0.12, 0.05, 0.02, '#4a3a2a');
      fillRR(ctx, -0.08, -0.08, 0.04, 0.28, 0.02, 'rgba(255,255,255,0.3)');
      ctx.restore();
      break;
  }
}

function drawMiscIcon(ctx, L) {
  switch (L.kind) {
    case 'pear':
      fillEll(ctx, 0, 0.08, 0.2, 0.2, '#c9c24a');
      fillEll(ctx, 0, -0.1, 0.13, 0.15, '#c9c24a');
      fillEll(ctx, 0.06, 0.1, 0.12, 0.14, 'rgba(160,140,40,0.25)');
      line(ctx, [0, -0.24, 0.04, -0.34], '#6a4a30', 0.025);
      fillEll(ctx, 0.1, -0.3, 0.08, 0.035, '#5a9a4a', -0.4);
      fillEll(ctx, -0.07, -0.05, 0.04, 0.07, 'rgba(255,255,255,0.35)');
      break;
    case 'apple':
      fillEll(ctx, 0, 0.02, 0.24, 0.22, '#b4442f');
      fillEll(ctx, 0.08, 0.06, 0.12, 0.14, 'rgba(120,40,20,0.3)');
      line(ctx, [0, -0.16, 0.02, -0.28], '#6a4a30', 0.025);
      fillEll(ctx, 0.09, -0.25, 0.08, 0.035, '#5a9a4a', -0.4);
      fillEll(ctx, -0.08, -0.05, 0.05, 0.07, 'rgba(255,255,255,0.35)');
      break;
    case 'pinecone':
      fillEll(ctx, 0, 0, 0.15, 0.25, '#8a5a34');
      for (let y = -0.18; y < 0.2; y += 0.08) for (let x = -0.08; x <= 0.08; x += 0.08) fillEll(ctx, x + (y * 10 % 2 ? 0.04 : 0), y, 0.045, 0.03, '#6e4628');
      break;
    case 'posy':
      for (let k = -2; k <= 2; k++) line(ctx, [0, 0.3, k * 0.08, -0.08], '#4f8a45', 0.025);
      fillEll(ctx, -0.1, 0.1, 0.06, 0.025, '#5a9a4a', -0.5);
      for (const [x, y] of [[-0.15, -0.12], [0, -0.2], [0.15, -0.12], [-0.07, -0.02], [0.08, -0.03]]) {
        if (L.drop) { line(ctx, [x, y - 0.06, x, y], '#4f8a45', 0.015); fillEll(ctx, x, y + 0.03, 0.04, 0.06, L.c); }
        else { fillEll(ctx, x, y, 0.075, 0.07, L.c); fillEll(ctx, x, y, 0.025, 0.025, L.c === '#f2cd3a' || L.c === '#f2cf3a' ? '#e0a02a' : '#f2cd3a'); }
      }
      fillRR(ctx, -0.06, 0.12, 0.12, 0.06, 0.02, '#c8443a');
      break;
    case 'weed':
      for (let k = -2; k <= 2; k++) {
        ctx.save(); ctx.rotate(k * 0.3);
        fillEll(ctx, 0, -0.15, 0.06, 0.16, '#4f7f3a');
        line(ctx, [0, 0.2, 0, -0.28], '#3f6a2e', 0.02);
        ctx.restore();
      }
      break;
  }
}

// ------------------------------------------------------------------ furniture
// Origin: bottom-centre of the tile it stands on. One tile wide.
export function drawFurniture(ctx, kind, t = 0, icon = false) {
  if (!icon) shadow(ctx, 0, -0.02, 0.42, 0.12, 0.18);
  switch (kind) {
    case 'chair':
      fillRR(ctx, -0.28, -0.95, 0.56, 0.12, 0.03, '#c69a62');
      line(ctx, [-0.24, -0.9, -0.24, -0.35], '#b88a54', 0.05);
      line(ctx, [0.24, -0.9, 0.24, -0.35], '#b88a54', 0.05);
      for (let k = -1; k <= 1; k++) line(ctx, [k * 0.1, -0.85, k * 0.1, -0.45], '#c69a62', 0.03);
      fillRR(ctx, -0.3, -0.42, 0.6, 0.12, 0.03, '#d4a96e');
      line(ctx, [-0.24, -0.3, -0.24, 0], '#a87a46', 0.05);
      line(ctx, [0.24, -0.3, 0.24, 0], '#a87a46', 0.05);
      break;
    case 'stool':
      fillEll(ctx, 0, -0.4, 0.26, 0.1, '#b88a54');
      fillEll(ctx, 0, -0.42, 0.24, 0.08, '#d0a46a');
      line(ctx, [-0.16, -0.36, -0.22, 0], '#9a7040', 0.045);
      line(ctx, [0.16, -0.36, 0.22, 0], '#9a7040', 0.045);
      line(ctx, [0, -0.34, 0, -0.02], '#8a6436', 0.045);
      break;
    case 'table':
      fillRR(ctx, -0.46, -0.62, 0.92, 0.2, 0.03, '#b07a46');
      fillRR(ctx, -0.48, -0.66, 0.96, 0.1, 0.03, '#c48c54');
      line(ctx, [-0.38, -0.45, -0.38, 0], '#8a5c34', 0.06);
      line(ctx, [0.38, -0.45, 0.38, 0], '#8a5c34', 0.06);
      fillEll(ctx, 0.12, -0.72, 0.07, 0.05, '#e9e1d0');
      fillRR(ctx, -0.2, -0.82, 0.12, 0.16, 0.03, '#5a7f9a');
      break;
    case 'bed':
      fillRR(ctx, -0.46, -1.05, 0.92, 0.5, 0.04, '#3f454a');
      for (let k = -2; k <= 2; k++) line(ctx, [k * 0.16, -1.0, k * 0.16, -0.6], '#4f565c', 0.03);
      fillEll(ctx, -0.42, -1.05, 0.04, 0.04, '#c9a24a');
      fillEll(ctx, 0.42, -1.05, 0.04, 0.04, '#c9a24a');
      fillRR(ctx, -0.44, -0.62, 0.88, 0.6, 0.06, '#f2eee4');
      fillRR(ctx, -0.3, -0.7, 0.6, 0.18, 0.06, '#ffffff');
      fillRR(ctx, -0.44, -0.45, 0.88, 0.43, 0.05, '#7a96b0');
      for (let x = -0.4; x < 0.44; x += 0.15) line(ctx, [x, -0.45, x, -0.02], 'rgba(255,255,255,0.25)', 0.02);
      for (let y = -0.4; y < 0; y += 0.13) line(ctx, [-0.44, y, 0.44, y], 'rgba(40,60,80,0.18)', 0.02);
      break;
    case 'lamp':
      fillEll(ctx, 0, -0.03, 0.15, 0.05, '#3a3a3a');
      line(ctx, [0, -0.05, 0, -1.25], '#3a3a3a', 0.035);
      poly(ctx, [-0.2, -1.1, 0.2, -1.1, 0.14, -1.42, -0.14, -1.42], '#e8d6a6');
      poly(ctx, [0.02, -1.1, 0.2, -1.1, 0.14, -1.42, 0.02, -1.42], '#d8c290');
      break;
    case 'books':
      fillRR(ctx, -0.45, -1.5, 0.9, 1.5, 0.03, '#7a5434');
      fillRR(ctx, -0.4, -1.45, 0.8, 1.4, 0.02, '#5a3a22');
      for (let s = 0; s < 3; s++) {
        const y = -1.05 + s * 0.45;
        fillRR(ctx, -0.42, y, 0.84, 0.05, 0.01, '#7a5434');
        let x = -0.38;
        for (let k = 0; x < 0.36; k++) {
          const w = 0.06 + hash2(k, s, 5) * 0.06, h = 0.26 + hash2(k, s, 6) * 0.1;
          fillRR(ctx, x, y - h, w, h, 0.01, ['#a8443a', '#3f6b8a', '#c9a24a', '#4f7f4a', '#e9e1d0', '#6a4a7a'][(k + s) % 6]);
          x += w + 0.01;
        }
      }
      break;
    case 'rug':
      fillEll(ctx, 0, -0.35, 0.5, 0.32, '#a8584a');
      fillEll(ctx, 0, -0.35, 0.4, 0.25, '#d9a05a');
      fillEll(ctx, 0, -0.35, 0.29, 0.18, '#5a7f9a');
      fillEll(ctx, 0, -0.35, 0.17, 0.1, '#e9e1d0');
      break;
    case 'fern':
      fillRR(ctx, -0.17, -0.32, 0.34, 0.32, 0.05, '#b0663a');
      fillRR(ctx, -0.19, -0.36, 0.38, 0.08, 0.03, '#c27648');
      for (let k = 0; k < 9; k++) {
        const a = -Math.PI / 2 + (k - 4) * 0.33;
        ctx.save(); ctx.translate(0, -0.36); ctx.rotate(a + Math.PI / 2);
        fillEll(ctx, 0, -0.28, 0.07, 0.28, k % 2 ? '#4f8a45' : '#3f7a3a');
        ctx.restore();
      }
      break;
    case 'armchair':
      fillRR(ctx, -0.44, -1.0, 0.88, 0.7, 0.18, '#6a8a6a');
      fillRR(ctx, -0.5, -0.62, 0.22, 0.58, 0.08, '#5a7a5a');
      fillRR(ctx, 0.28, -0.62, 0.22, 0.58, 0.08, '#5a7a5a');
      fillRR(ctx, -0.3, -0.5, 0.6, 0.3, 0.06, '#7a9a7a');
      fillRR(ctx, -0.3, -0.22, 0.6, 0.18, 0.04, '#5a7a5a');
      break;
    case 'desk':
      fillRR(ctx, -0.48, -0.75, 0.96, 0.12, 0.03, '#8a5c34');
      fillRR(ctx, 0.08, -0.64, 0.38, 0.6, 0.02, '#7a4e2c');
      for (const y of [-0.55, -0.35, -0.15]) { line(ctx, [0.12, y + 0.15, 0.42, y + 0.15], '#6a4224', 0.015); fillEll(ctx, 0.27, y + 0.06, 0.03, 0.02, '#c9a24a'); }
      line(ctx, [-0.42, -0.64, -0.42, 0], '#7a4e2c', 0.06);
      fillRR(ctx, -0.35, -0.86, 0.3, 0.12, 0.01, '#f4efe0');
      line(ctx, [-0.05, -0.92, 0.08, -0.8], '#2a2a2a', 0.015);
      break;
    case 'radio':
      fillRR(ctx, -0.32, -0.6, 0.64, 0.6, 0.12, '#8a5c34');
      fillRR(ctx, -0.26, -0.52, 0.32, 0.4, 0.08, '#d9c79a');
      for (let k = 0; k < 4; k++) line(ctx, [-0.24, -0.45 + k * 0.08, 0.04, -0.45 + k * 0.08], 'rgba(90,70,40,0.4)', 0.015);
      fillEll(ctx, 0.17, -0.42, 0.06, 0.06, '#e9e1d0');
      fillEll(ctx, 0.17, -0.22, 0.05, 0.05, '#e9e1d0');
      break;
    case 'chest':
      fillRR(ctx, -0.44, -0.55, 0.88, 0.55, 0.04, '#5a7a8a');
      fillRR(ctx, -0.46, -0.62, 0.92, 0.18, 0.08, '#4a6a7a');
      line(ctx, [-0.3, -0.62, -0.3, 0], '#3a3a3a', 0.035);
      line(ctx, [0.3, -0.62, 0.3, 0], '#3a3a3a', 0.035);
      fillRR(ctx, -0.06, -0.5, 0.12, 0.12, 0.02, '#c9a24a');
      break;
    case 'lantern':
      fillRR(ctx, -0.14, -0.08, 0.28, 0.08, 0.02, '#2f3438');
      fillRR(ctx, -0.12, -0.42, 0.24, 0.34, 0.04, '#f4d58a');
      line(ctx, [-0.12, -0.42, -0.12, -0.08], '#2f3438', 0.025);
      line(ctx, [0.12, -0.42, 0.12, -0.08], '#2f3438', 0.025);
      poly(ctx, [-0.16, -0.42, 0.16, -0.42, 0, -0.55], '#2f3438');
      ctx.beginPath(); ctx.arc(0, -0.58, 0.05, Math.PI, 0); ctx.strokeStyle = '#2f3438'; ctx.lineWidth = 0.02; ctx.stroke();
      fillEll(ctx, 0, -0.24, 0.04, 0.07, '#fff6d8');
      break;
    case 'rocker':
      ctx.beginPath(); ctx.moveTo(-0.45, -0.02); ctx.quadraticCurveTo(0, 0.08, 0.45, -0.06); ctx.strokeStyle = '#8a5c34'; ctx.lineWidth = 0.05; ctx.stroke();
      line(ctx, [-0.25, 0, -0.25, -1.0], '#9a6a3e', 0.05);
      line(ctx, [0.25, 0, 0.25, -1.0], '#9a6a3e', 0.05);
      for (let k = 0; k < 4; k++) line(ctx, [-0.25, -0.65 - k * 0.1, 0.25, -0.65 - k * 0.1], '#9a6a3e', 0.03);
      fillRR(ctx, -0.3, -0.42, 0.6, 0.12, 0.03, '#b07a46');
      fillRR(ctx, -0.22, -0.48, 0.44, 0.1, 0.04, '#c8443a');
      break;
    case 'clock':
      fillRR(ctx, -0.22, -1.7, 0.44, 1.7, 0.04, '#6a4224');
      fillRR(ctx, -0.26, -1.78, 0.52, 0.12, 0.04, '#5a3a1e');
      fillEll(ctx, 0, -1.38, 0.17, 0.17, '#f4efe0');
      line(ctx, [0, -1.38, 0, -1.5], '#2a2a2a', 0.018);
      line(ctx, [0, -1.38, 0.08, -1.34], '#2a2a2a', 0.018);
      fillRR(ctx, -0.12, -1.05, 0.24, 0.7, 0.03, '#4a2e18');
      line(ctx, [0, -1.0, Math.sin(t * 3) * 0.06, -0.6], '#c9a24a', 0.015);
      fillEll(ctx, Math.sin(t * 3) * 0.06, -0.58, 0.05, 0.05, '#c9a24a');
      break;
    case 'ship':
      fillRR(ctx, -0.3, -0.42, 0.6, 0.42, 0.04, '#8a5c34');
      fillEll(ctx, 0, -0.68, 0.36, 0.22, 'rgba(180,220,210,0.4)');
      fillRR(ctx, 0.3, -0.72, 0.12, 0.08, 0.03, 'rgba(180,220,210,0.55)');
      poly(ctx, [-0.2, -0.6, 0.2, -0.6, 0.15, -0.55, -0.15, -0.55], '#6a4224');
      poly(ctx, [-0.05, -0.62, -0.05, -0.82, 0.1, -0.64], '#f4efe0');
      poly(ctx, [-0.08, -0.62, -0.08, -0.76, -0.18, -0.64], '#f4efe0');
      break;
    case 'barometer':
      line(ctx, [0, 0, 0, -0.7], '#6a4224', 0.06);
      fillEll(ctx, 0, -0.02, 0.18, 0.05, '#5a3a1e');
      fillEll(ctx, 0, -0.95, 0.3, 0.3, '#8a5c34');
      fillEll(ctx, 0, -0.95, 0.24, 0.24, '#f2ead6');
      for (let k = 0; k < 9; k++) { const a = Math.PI * (0.8 + k * 0.175); line(ctx, [Math.cos(a) * 0.2, -0.95 + Math.sin(a) * 0.2, Math.cos(a) * 0.17, -0.95 + Math.sin(a) * 0.17], '#5a5048', 0.012); }
      line(ctx, [0, -0.95, 0.02, -1.13], '#2a2a2a', 0.018);
      fillEll(ctx, 0, -0.95, 0.03, 0.03, '#c9a24a');
      break;
    case 'leaflet':
      line(ctx, [-0.2, 0, 0, -0.5], '#6a4224', 0.04);
      line(ctx, [0.2, 0, 0, -0.5], '#6a4224', 0.04);
      fillRR(ctx, -0.34, -1.15, 0.68, 0.82, 0.03, '#6a4224');
      fillRR(ctx, -0.28, -1.09, 0.56, 0.7, 0.01, '#f6f1e4');
      fillRR(ctx, -0.22, -1.02, 0.44, 0.08, 0.01, '#3a3028');
      for (let k = 0; k < 6; k++) line(ctx, [-0.22, -0.86 + k * 0.07, k % 3 === 2 ? 0.05 : 0.22, -0.86 + k * 0.07], '#a39a88', 0.015);
      break;
    case 'float':
      fillRR(ctx, -0.2, -0.2, 0.4, 0.2, 0.03, '#6a4224');
      fillEll(ctx, 0, -0.48, 0.28, 0.28, 'rgba(90,160,150,0.75)');
      for (let k = -2; k <= 2; k++) line(ctx, [k * 0.1, -0.22, k * 0.12, -0.74], 'rgba(120,90,60,0.7)', 0.012);
      line(ctx, [-0.26, -0.48, 0.26, -0.48], 'rgba(120,90,60,0.7)', 0.012);
      fillEll(ctx, -0.1, -0.6, 0.07, 0.05, 'rgba(255,255,255,0.5)');
      break;
    case 'bell':
      fillRR(ctx, -0.24, -0.5, 0.48, 0.5, 0.03, '#7a4e2c');
      line(ctx, [0, -0.5, 0, -0.9], '#3a3a3a', 0.03);
      line(ctx, [-0.18, -0.9, 0.18, -0.9], '#3a3a3a', 0.03);
      ctx.beginPath(); ctx.moveTo(-0.16, -0.55); ctx.quadraticCurveTo(-0.14, -0.86, 0, -0.86); ctx.quadraticCurveTo(0.14, -0.86, 0.16, -0.55); ctx.closePath();
      ctx.fillStyle = '#c9a24a'; ctx.fill();
      fillEll(ctx, -0.06, -0.72, 0.03, 0.08, 'rgba(255,255,255,0.4)');
      fillEll(ctx, 0, -0.55, 0.04, 0.03, '#8a6a2a');
      break;
    case 'case':
      fillRR(ctx, -0.42, -0.6, 0.84, 0.6, 0.03, '#6a4224');
      fillRR(ctx, -0.38, -0.56, 0.76, 0.52, 0.02, '#efe8d6');
      for (let k = 0; k < 6; k++) {
        const x = -0.26 + (k % 3) * 0.26, y = -0.42 + Math.floor(k / 3) * 0.24;
        fillEll(ctx, x - 0.06, y, 0.06, 0.04, ['#d9742e', '#6c8fd6', '#c9302c', '#3f9a54', '#e6e070', '#8a5a2b'][k], -0.4);
        fillEll(ctx, x + 0.06, y, 0.06, 0.04, ['#d9742e', '#6c8fd6', '#c9302c', '#3f9a54', '#e6e070', '#8a5a2b'][k], 0.4);
        line(ctx, [x, y - 0.04, x, y + 0.05], '#2a2a2a', 0.015);
      }
      fillRR(ctx, -0.38, -0.56, 0.76, 0.52, 0.02, 'rgba(200,230,240,0.18)');
      break;
    case 'painting':
      line(ctx, [-0.25, 0, 0, -1.1], '#8a6040', 0.035);
      line(ctx, [0.25, 0, 0, -1.1], '#8a6040', 0.035);
      fillRR(ctx, -0.4, -1.08, 0.8, 0.6, 0.02, '#c9a24a');
      {
        const g = ctx.createLinearGradient(0, -1.02, 0, -0.54);
        g.addColorStop(0, '#e9a87a'); g.addColorStop(0.45, '#c67a8a'); g.addColorStop(0.62, '#4a6a8a'); g.addColorStop(1, '#2f4a5a');
        fillRR(ctx, -0.35, -1.03, 0.7, 0.5, 0.01, g);
      }
      poly(ctx, [0.05, -0.6, 0.35, -0.6, 0.35, -0.68, 0.18, -0.7], '#2a3038');
      fillRR(ctx, 0.17, -0.86, 0.04, 0.18, 0.01, '#f2efe8');
      fillEll(ctx, 0.19, -0.88, 0.03, 0.02, '#fff2c0');
      line(ctx, [-0.44, -0.46, 0.44, -0.46], '#7a5030', 0.04);
      break;
    case 'seedling':
      fillRR(ctx, -0.2, -0.36, 0.4, 0.36, 0.05, '#b0663a');
      fillRR(ctx, -0.22, -0.4, 0.44, 0.08, 0.03, '#c27648');
      line(ctx, [0, -0.4, 0.06, -0.9], '#7a5838', 0.03);
      for (const [x, y, a] of [[0.12, -0.8, 0.6], [-0.06, -0.7, -0.7], [0.1, -0.6, 0.5], [0.08, -0.95, 0.2]]) fillEll(ctx, x, y, 0.1, 0.05, '#5a9a4a', a);
      break;
    default:
      fillRR(ctx, -0.3, -0.5, 0.6, 0.5, 0.05, '#aaa');
  }
}

// ------------------------------------------------------------------ fish shadow & bug sprites
export function drawFishShadow(ctx, size, t, phase) {
  const s = 0.18 + size * 0.07;
  ctx.save();
  ctx.scale(s, s);
  const wig = Math.sin(t * 8 + phase) * 0.15;
  ctx.beginPath();
  ctx.moveTo(1.0, 0);
  ctx.bezierCurveTo(0.6, -0.55, -0.6, -0.5, -0.9, wig * 0.6);
  ctx.lineTo(-1.35, -0.4 + wig);
  ctx.lineTo(-1.25, wig);
  ctx.lineTo(-1.35, 0.4 + wig);
  ctx.lineTo(-0.9, wig * 0.6);
  ctx.bezierCurveTo(-0.6, 0.5, 0.6, 0.55, 1.0, 0);
  ctx.fillStyle = 'rgba(15,35,50,0.42)';
  ctx.fill();
  ctx.restore();
}

export function drawBugSprite(ctx, bug, t) {
  const it = ITEMS[bug.id];
  const L = it.look;
  ctx.save();
  const flap = Math.sin(t * 22 + bug.phase);
  const flying = bug.mode === 'fly';
  if (flying) shadow(ctx, 0, bug.alt, 0.1, 0.035, 0.18);
  if (L.kind === 'glow') {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.35);
    g.addColorStop(0, 'rgba(220,255,140,0.9)');
    g.addColorStop(1, 'rgba(220,255,140,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-0.35, -0.35, 0.7, 0.7);
  }
  ctx.rotate(bug.ang || 0);
  const s = L.kind === 'gnat' ? 0.45 : L.kind === 'springtail' ? 0.3 : L.small ? 0.42 : 0.48;
  ctx.scale(s * (flying && (L.kind === 'butterfly' || L.kind === 'moth') ? 0.35 + Math.abs(flap) * 0.65 : 1), s);
  drawBugIcon(ctx, L);
  ctx.restore();
}

// ------------------------------------------------------------------ UI icons (inline SVG strings)
export const ICONS = {
  bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9h14l-1.2 10.2A2 2 0 0 1 15.8 21H8.2a2 2 0 0 1-2-1.8z"/><path d="M8.5 9V7a3.5 3.5 0 0 1 7 0v2"/><path d="M9 13h6"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/><path d="M6.5 8h2M15.5 8h2"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>',
  talk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4 3v-3H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M8 10h8M8 13h5"/></svg>',
  hand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12"/><path d="M11 11V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M14 11.5V7a1.5 1.5 0 0 1 3 0v7a6 6 0 0 1-6 6h-.5a6 6 0 0 1-4.6-2.2L4 15.5a1.5 1.5 0 0 1 2.2-2L8 15"/></svg>',
  rod: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 21 18 4"/><path d="M18 4c1.5 4 1.5 9 0 13"/><circle cx="18" cy="18.5" r="1.6"/><circle cx="7.5" cy="16.5" r="1.4"/></svg>',
  net: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21l8.5-8.5"/><circle cx="15.5" cy="8.5" r="5.5"/><path d="M12 5l7 7M11 9.5l5 5M15 4l5 5"/></svg>',
  shovel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4l9 9"/><path d="M3 6l3-3"/><path d="M12 12l2.2-2.2 6 6a3 3 0 0 1 0 4.2v0a3 3 0 0 1-4.2 0l-6-6z"/></svg>',
  door: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M3 21h18"/><circle cx="14.5" cy="12.5" r="1"/></svg>',
  shake: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22v-7"/><path d="M12 15c-4.5 0-7-2.5-7-6a7 7 0 0 1 14 0c0 3.5-2.5 6-7 6z"/><path d="M2.5 7.5 1 9M21.5 7.5 23 9M3 12l-1.5 1M21 12l1.5 1"/></svg>',
  read: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="13" rx="1.5"/><path d="M8 7h8M8 10.5h5M9 16v5M15 16v5"/></svg>',
  place: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 3 7.5 12 12l9-4.5z"/><path d="M3 12l9 4.5 9-4.5"/><path d="M3 16.5 12 21l9-4.5"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 11 3.5 3.5 0 0 0 7 18z"/></svg>',
  rain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 15h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 8 3.5 3.5 0 0 0 7 15z"/><path d="M8 18l-1 2.5M12 18l-1 2.5M16 18l-1 2.5"/></svg>',
  snow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M9.5 4.5 12 6l2.5-1.5M9.5 19.5 12 18l2.5 1.5"/></svg>',
  coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#d9b44a"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#b08a2a" stroke-width="1.5"/><path d="M12 8.5v7" stroke="#8a6a1e" stroke-width="1.8" stroke-linecap="round"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
};
