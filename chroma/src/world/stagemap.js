// Top-down stage map drawn on a 2D canvas straight from the layout data:
// the lobby / private-room preview, and a quick way to eyeball a layout.
import { allEntries } from './stages/common.js';

const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');
function shade(hexCol, k) {
  const c = typeof hexCol === 'number' ? hexCol : parseInt(String(hexCol).slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f((c >> 16) & 255)},${f((c >> 8) & 255)},${f(c & 255)})`;
}

// def: a stage definition. Team A (the viewer, by default) at the bottom.
export function drawStageMap(canvas, def, { teamA = '#ff2e88', teamB = '#3cf03c', pad = 10, flip = false, label = false } = {}) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const hb = def.half;
  const sw = hb.maxX - hb.minX, sh = hb.maxZ - hb.minZ;
  // the long axis (z) runs up the canvas when it is portrait, across when landscape
  const portrait = H >= W;
  const k = portrait ? Math.min((W - pad * 2) / sw, (H - pad * 2) / sh) : Math.min((W - pad * 2) / sh, (H - pad * 2) / sw);
  const s = flip ? -1 : 1;
  // seen from above like the in-game map (not mirrored): portrait = +z up, landscape = +z right
  const P = (x, z) => portrait ? [W / 2 - x * k * s, H / 2 - z * k * s] : [W / 2 + z * k * s, H / 2 - x * k * s];
  const bg = def.map?.bg ?? (def.water != null ? def.water : 0x2a2f45);
  ctx.fillStyle = shade(bg, 0.55);
  ctx.fillRect(0, 0, W, H);
  const es = allEntries(def).filter((e) => e.opts.render !== false && e.opts.collide !== false);
  const lo = def.map?.lo ?? Math.min(...es.map((e) => e.max[1]));
  const hi = Math.max(...es.map((e) => e.max[1]));
  const tone = (y) => 0.5 + 0.75 * Math.max(0, Math.min(1, (y - lo) / Math.max(1, hi - lo)));
  es.sort((a, b) => a.max[1] - b.max[1] || (a.kind === 'ramp') - (b.kind === 'ramp'));
  for (const e of es) {
    const [x0, , z0] = e.min, [x1, , z1] = e.max;
    const [ax, ay] = P(x0, z0), [bx, by] = P(x1, z1);
    const rx = Math.min(ax, bx), ry = Math.min(ay, by), rw = Math.abs(bx - ax), rh = Math.abs(by - ay);
    const base = e.opts.topColor ?? e.opts.color ?? def.map?.colors?.[e.opts.mat] ?? 0xd8d4cc;
    const thin = Math.min(x1 - x0, z1 - z0) < 0.35;
    if (thin) { ctx.fillStyle = 'rgba(20,22,30,.55)'; ctx.fillRect(rx, ry, Math.max(1, rw), Math.max(1, rh)); continue; }
    if (e.kind === 'ramp') {
      const r = e.opts.rise;
      const [gx0, gy0] = P(r === '-x' ? x1 : r === '+x' ? x0 : (x0 + x1) / 2, r === '-z' ? z1 : r === '+z' ? z0 : (z0 + z1) / 2);
      const [gx1, gy1] = P(r === '+x' ? x1 : r === '-x' ? x0 : (x0 + x1) / 2, r === '+z' ? z1 : r === '-z' ? z0 : (z0 + z1) / 2);
      const gr = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
      gr.addColorStop(0, shade(base, tone(e.min[1])));
      gr.addColorStop(1, shade(base, tone(e.max[1])));
      ctx.fillStyle = gr;
    } else ctx.fillStyle = shade(base, tone(e.max[1]));
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = 'rgba(15,18,28,.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
  }
  // spawn pads
  for (const [z, c] of [[-def.spawnZ, teamA], [def.spawnZ, teamB]]) {
    const [x, y] = P(0, z);
    ctx.fillStyle = c;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, Math.max(4, 3 * k), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  if (label) {
    ctx.font = `bold ${Math.round(Math.min(W, H) * 0.06)}px sans-serif`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(def.name, 6, 6);
  }
  return canvas;
}

export { hex as mapHex };
