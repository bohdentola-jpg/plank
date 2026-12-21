// Draws the world: cached terrain chunks, living water, sorted sprites, light and weather.
import { G, PLANK } from './world.js';
import { SEASON, drawTree, drawRock, drawBuilding, drawProp, drawHouseboat, drawFerry, drawCharacter, drawGroundItem, drawFishShadow, drawBugSprite, drawFurniture, shadow, fillEll } from './art.js';
import { ITEMS } from './data.js';
import { clamp, lerp, hash2, shade, mix, rgba, TAU } from './util.js';

const CH = 12; // tiles per chunk

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.light = document.createElement('canvas');
    this.lctx = this.light.getContext('2d');
    this.chunks = new Map();
    this.sprites = new Map();
    this.cam = { x: 30, y: 40 };
    this.weatherP = [];
    this.clouds = [0, 1, 2].map((i) => ({ x: Math.random() * 60, y: Math.random() * 50, r: 6 + Math.random() * 5, v: 0.25 + Math.random() * 0.2 }));
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.cv.clientWidth || window.innerWidth, h = this.cv.clientHeight || window.innerHeight;
    this.dpr = dpr;
    this.w = w;
    this.h = h;
    this.cv.width = Math.round(w * dpr);
    this.cv.height = Math.round(h * dpr);
    const T = clamp(Math.round(Math.min(w, h) / 8.4), 40, 76);
    if (T !== this.T) { this.T = T; this.chunks.clear(); this.sprites.clear(); }
    this.light.width = Math.ceil(w / 2);
    this.light.height = Math.ceil(h / 2);
  }

  invalidate() { this.chunks.clear(); this.sprites.clear(); }

  toWorld(sx, sy) { return { x: this.cam.x + (sx - this.w / 2) / this.T, y: this.cam.y + (sy - this.h / 2) / this.T }; }
  toScreen(wx, wy) { return { x: (wx - this.cam.x) * this.T + this.w / 2, y: (wy - this.cam.y) * this.T + this.h / 2 }; }

  follow(x, y, dt, snap, map) {
    const k = snap ? 1 : 1 - Math.exp(-dt * 6);
    this.cam.x = lerp(this.cam.x, x, k);
    this.cam.y = lerp(this.cam.y, y - 0.4, k);
    const hw = this.w / 2 / this.T, hh = this.h / 2 / this.T;
    if (map.kind === 'home') {
      this.cam.x = map.w / 2;
      this.cam.y = map.h / 2 - 0.3;
    } else {
      this.cam.x = clamp(this.cam.x, hw - 2, map.w - hw + 2);
      this.cam.y = clamp(this.cam.y, hh - 2, map.h - hh + 2);
    }
  }

  // ---------------------------------------------------------------- sprites
  sprite(key, w, h, ax, ay, fn) {
    let s = this.sprites.get(key);
    if (s) return s;
    const c = document.createElement('canvas');
    const sc = this.T * this.dpr;
    c.width = Math.ceil(w * sc);
    c.height = Math.ceil(h * sc);
    const x = c.getContext('2d');
    x.scale(sc, sc);
    x.translate(ax, ay);
    fn(x);
    s = { c, w, h, ax, ay };
    this.sprites.set(key, s);
    return s;
  }
  blit(ctx, s, x, y, skew = 0) {
    if (skew) {
      ctx.save();
      ctx.translate(x, y);
      ctx.transform(1, 0, skew, 1, 0, 0);
      ctx.drawImage(s.c, -s.ax, -s.ay, s.w, s.h);
      ctx.restore();
    } else ctx.drawImage(s.c, x - s.ax, y - s.ay, s.w, s.h);
  }

  // ---------------------------------------------------------------- terrain
  chunk(map, cx, cy, season, flags) {
    const key = map.kind + ':' + cx + ',' + cy + ':' + season + ':' + map.version;
    let c = this.chunks.get(key);
    if (c) { this.chunks.delete(key); this.chunks.set(key, c); return c; }
    c = document.createElement('canvas');
    const sc = this.T * this.dpr;
    c.width = Math.ceil(CH * sc);
    c.height = Math.ceil(CH * sc);
    const x = c.getContext('2d');
    x.scale(sc, sc);
    x.translate(-cx * CH, -cy * CH);
    if (map.kind === 'home') drawHomeTerrain(x, map, season);
    else drawIslandTerrain(x, map, cx * CH, cy * CH, season);
    this.chunks.set(key, c);
    while (this.chunks.size > 14) this.chunks.delete(this.chunks.keys().next().value);
    return c;
  }

  // ---------------------------------------------------------------- frame
  draw(g, t) {
    const { ctx, T, dpr } = this;
    const map = g.map;
    const season = g.season;
    const pal = SEASON[season];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = map.kind === 'home' ? '#2a211b' : pal.deep;
    ctx.fillRect(0, 0, this.w, this.h);
    // world transform
    const ox = this.w / 2 - this.cam.x * T, oy = this.h / 2 - this.cam.y * T;
    ctx.setTransform(dpr * T, 0, 0, dpr * T, ox * dpr, oy * dpr);
    const vx0 = this.cam.x - this.w / 2 / T - 1, vx1 = this.cam.x + this.w / 2 / T + 1;
    const vy0 = this.cam.y - this.h / 2 / T - 1, vy1 = this.cam.y + this.h / 2 / T + 3;
    // chunks
    const cx0 = Math.max(0, Math.floor(vx0 / CH)), cx1 = Math.min(Math.ceil(map.w / CH) - 1, Math.floor(vx1 / CH));
    const cy0 = Math.max(0, Math.floor(vy0 / CH)), cy1 = Math.min(Math.ceil(map.h / CH) - 1, Math.floor(vy1 / CH));
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      const c = this.chunk(map, cx, cy, season, g.flags);
      ctx.drawImage(c, cx * CH, cy * CH, CH, CH);
    }
    if (map.kind === 'island') this.drawWater(ctx, map, t, vx0, vy0, vx1, vy1, pal, g.hour);
    if (map.kind === 'home') this.drawHomeWindow(ctx, g, t);

    // flat ground things
    for (const o of g.ground) {
      if (o.x < vx0 || o.x > vx1 || o.y < vy0 || o.y > vy1) continue;
      if (o.type === 'shell' || o.type === 'dig' || o.type === 'fruit') {
        ctx.save();
        ctx.translate(o.x, o.y);
        drawGroundItem(ctx, o, t, season);
        ctx.restore();
      }
    }
    // fish shadows
    for (const f of g.fish) {
      if (f.x < vx0 || f.x > vx1 || f.y < vy0 || f.y > vy1) continue;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.ang);
      ctx.globalAlpha = f.alpha;
      drawFishShadow(ctx, f.size, t, f.phase);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // cloud shadows
    if (map.kind === 'island' && g.weather !== 'rain' && g.hour > 7 && g.hour < 18) {
      for (const cl of this.clouds) {
        cl.x += cl.v * 0.016;
        if (cl.x > map.w + 12) cl.x = -12;
        const gr = ctx.createRadialGradient(cl.x, cl.y, 0, cl.x, cl.y, cl.r);
        gr.addColorStop(0, 'rgba(20,40,50,0.08)');
        gr.addColorStop(1, 'rgba(20,40,50,0)');
        ctx.fillStyle = gr;
        ctx.fillRect(cl.x - cl.r, cl.y - cl.r, cl.r * 2, cl.r * 2);
      }
    }

    // sorted drawables
    const list = [];
    const inView = (o, pad = 3) => o.x > vx0 - pad && o.x < vx1 + pad && o.y > vy0 - 1 && o.y < vy1 + 6;
    for (const o of map.objects) if (inView(o, o.type === 'building' ? 6 : 3)) list.push(o);
    for (const o of g.ground) if ((o.type === 'weed' || o.type === 'flower') && inView(o)) list.push(o);
    if (g.flags.lanterns && map.lanterns) for (const o of map.lanterns) if (inView(o)) list.push(o);
    for (const n of g.npcs) if (n.visible && n.map === map.kind && inView(n)) list.push(n);
    for (const b of g.bugs) if (b.mode !== 'fly' && inView(b)) list.push(b);
    if (g.mode !== 'title') list.push(g.player);
    list.sort((a, b) => (a.y + (a.sortBias || 0)) - (b.y + (b.sortBias || 0)));
    const night = g.hour >= 18.5 || g.hour < 6;
    for (const o of list) {
      ctx.save();
      ctx.translate(o.x, o.y);
      this.drawThing(ctx, o, g, t, season, night);
      ctx.restore();
    }
    // bobber + line
    const bob = g.bobber;
    if (bob) {
      const p = g.player;
      const hx = p.x + (p.face === 'left' ? -0.55 : p.face === 'right' ? 0.55 : 0.2), hy = p.y - (p.face === 'up' ? 1.5 : 1.25);
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.quadraticCurveTo((hx + bob.x) / 2, Math.max(hy, bob.y) + 0.3, bob.x, bob.y - bob.z - 0.05);
      ctx.strokeStyle = 'rgba(245,245,240,0.6)';
      ctx.lineWidth = 0.015;
      ctx.stroke();
      if (bob.state !== 'fly') {
        const dip = bob.dip || 0;
        fillEll(ctx, bob.x, bob.y, 0.14 + dip * 0.05, 0.05, 'rgba(255,255,255,0.25)');
        ctx.save();
        ctx.translate(bob.x, bob.y + dip * 0.08);
        fillEll(ctx, 0, -0.06, 0.07, 0.07, '#d9502f');
        fillEll(ctx, 0, -0.03, 0.07, 0.035, '#f2efe8');
        ctx.restore();
      } else fillEll(ctx, bob.x, bob.y - bob.z, 0.06, 0.06, '#d9502f');
    }
    // flying bugs
    for (const b of g.bugs) if (b.mode === 'fly' && inView(b)) { ctx.save(); ctx.translate(b.x, b.y - b.alt); drawBugSprite(ctx, b, t); ctx.restore(); }
    // particles
    this.drawParticles(ctx, g.particles, t);
    // target marker
    if (g.target && g.target.mark && !g.ui.busy) {
      const m = g.target.mark;
      const by = m.y - m.h - 0.18 + Math.sin(t * 5) * 0.06;
      ctx.beginPath();
      ctx.moveTo(m.x - 0.11, by - 0.1);
      ctx.lineTo(m.x + 0.11, by - 0.1);
      ctx.lineTo(m.x, by + 0.04);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.strokeStyle = 'rgba(30,40,45,0.5)';
      ctx.lineWidth = 0.03;
      ctx.stroke();
      ctx.fill();
    }
    if (g.tapMark && g.tapMark.life > 0) {
      const tm = g.tapMark;
      ctx.beginPath();
      ctx.ellipse(tm.x, tm.y, 0.3 * (1.2 - tm.life * 0.4), 0.12 * (1.2 - tm.life * 0.4), 0, 0, TAU);
      ctx.strokeStyle = `rgba(255,255,255,${tm.life * 0.7})`;
      ctx.lineWidth = 0.04;
      ctx.stroke();
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawLight(g, t);
    this.drawWeather(g, t);
  }

  drawThing(ctx, o, g, t, season, night) {
    switch (o.type) {
      case 'tree': {
        const fruit = o.kind === 'pear' || o.kind === 'apple' ? Math.min(3, g.fruitOn(o)) : 0;
        const variant = Math.floor(o.seed * 4);
        const key = `tree:${o.kind}:${season}:${fruit}:${variant}`;
        const s = this.sprite(key, 1.8, 2.4, 0.9, 2.15, (x) => drawTree(x, { kind: o.kind, seed: (variant + 0.5) / 4 }, season, fruit));
        const shake = g.shakes.get(o.id) || 0;
        const skew = Math.sin(t * 0.9 + o.seed * 10) * 0.015 + (shake > 0 ? Math.sin(shake * 40) * 0.1 * shake : 0);
        this.blit(ctx, s, 0, 0, skew);
        break;
      }
      case 'rock': {
        const s = this.sprite(`rock:${o.big ? 1 : 0}:${season}`, 1, 0.8, 0.5, 0.65, (x) => drawRock(x, o, season));
        this.blit(ctx, s, 0, 0);
        break;
      }
      case 'building': {
        const b = o.b;
        ctx.translate(-b.w / 2, 0);
        const lit = night && g.isHome(b.owner);
        drawBuilding(ctx, b, season, { lit, lighthouseOn: g.flags.lighthouse && night });
        break;
      }
      case 'houseboat': drawHouseboat(ctx, season, t); break;
      case 'ferry': drawFerry(ctx, season, t); break;
      case 'npc':
      case 'player':
        drawCharacter(ctx, o.spec, o.pose(t));
        if (o.bubble && o.bubble.life > 0) drawBubble(ctx, o.bubble, t);
        break;
      case 'bug': drawBugSprite(ctx, o, t); break;
      case 'weed':
      case 'flower': drawGroundItem(ctx, o, t, season); break;
      case 'furniture': drawFurniture(ctx, o.kind, t); break;
      case 'lantern_post': drawProp(ctx, o, season, t, { night }); break;
      default: drawProp(ctx, o, season, t, { night: night || g.weather === 'rain' && g.hour > 16 });
    }
  }

  drawWater(ctx, map, t, x0, y0, x1, y1, pal, hour) {
    const sx0 = Math.max(0, Math.floor(x0)), sx1 = Math.min(map.w - 1, Math.ceil(x1));
    const sy0 = Math.max(0, Math.floor(y0)), sy1 = Math.min(map.h - 1, Math.ceil(y1));
    const nightDim = hour >= 19 || hour < 6 ? 0.45 : 1;
    const foam = new Path2D();
    const spark = [new Path2D(), new Path2D(), new Path2D()];
    for (let y = sy0; y <= sy1; y++) for (let x = sx0; x <= sx1; x++) {
      if (!map.isWater(x, y)) continue;
      const deep = map.g(x, y) === G.DEEP;
      const h = hash2(x, y, 31);
      if (!deep || h < 0.5) {
        const ph = h * 10;
        const a = Math.sin(t * 1.1 + ph);
        if (a > 0.2) {
          const px = x + hash2(x, y, 32) * 0.7 + Math.sin(t * 0.3 + ph) * 0.1, py = y + 0.15 + hash2(x, y, 33) * 0.7;
          const len = 0.12 + a * 0.12;
          const p = spark[a > 0.8 ? 2 : a > 0.5 ? 1 : 0];
          p.moveTo(px, py);
          p.lineTo(px + len, py);
        }
      }
      if (map.landDist[map.i(x, y)] > 1) continue;
      const w = 0.07 + 0.05 * Math.sin(t * 1.6 + x * 0.7 + y * 0.45);
      const L = (xx, yy) => map.isLand(xx, yy);
      if (L(x, y - 1)) { foam.moveTo(x + 0.05, y + w); foam.lineTo(x + 0.95, y + w); }
      if (L(x, y + 1)) { foam.moveTo(x + 0.05, y + 1 - w); foam.lineTo(x + 0.95, y + 1 - w); }
      if (L(x - 1, y)) { foam.moveTo(x + w, y + 0.05); foam.lineTo(x + w, y + 0.95); }
      if (L(x + 1, y)) { foam.moveTo(x + 1 - w, y + 0.05); foam.lineTo(x + 1 - w, y + 0.95); }
    }
    ctx.lineCap = 'round';
    const sc = mix(pal.water, '#ffffff', 0.55);
    for (let k = 0; k < 3; k++) {
      ctx.strokeStyle = rgba(sc, (0.18 + k * 0.16) * nightDim);
      ctx.lineWidth = 0.035;
      ctx.stroke(spark[k]);
    }
    ctx.strokeStyle = `rgba(255,255,255,${0.5 * nightDim})`;
    ctx.lineWidth = 0.06;
    ctx.stroke(foam);
  }

  drawHomeWindow(ctx, g, t) {
    // window on the back wall shows the sky outside
    const sky = skyColor(g.hour, g.weather);
    for (const wx of [6.3]) {
      const gr = ctx.createLinearGradient(0, 0.45, 0, 1.55);
      gr.addColorStop(0, sky[0]);
      gr.addColorStop(1, sky[1]);
      ctx.fillStyle = '#7a5434';
      ctx.fillRect(wx - 0.08, 0.37, 1.56, 1.26);
      ctx.fillStyle = gr;
      ctx.fillRect(wx, 0.45, 1.4, 1.1);
      if (g.weather === 'snow' || g.weather === 'rain') {
        ctx.strokeStyle = g.weather === 'snow' ? 'rgba(255,255,255,0.8)' : 'rgba(220,235,245,0.5)';
        ctx.lineWidth = 0.02;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const px = wx + ((k * 0.37 + t * (g.weather === 'snow' ? 0.05 : 0.4)) % 1.4), py = 0.45 + ((k * 0.53 + t * (g.weather === 'snow' ? 0.15 : 1.6)) % 1.1);
          ctx.moveTo(px, py);
          ctx.lineTo(px + (g.weather === 'snow' ? 0.01 : -0.03), py + (g.weather === 'snow' ? 0.01 : 0.1));
        }
        ctx.stroke();
      }
      ctx.strokeStyle = '#f2ead6';
      ctx.lineWidth = 0.06;
      ctx.beginPath();
      ctx.moveTo(wx + 0.7, 0.45); ctx.lineTo(wx + 0.7, 1.55);
      ctx.moveTo(wx, 1.0); ctx.lineTo(wx + 1.4, 1.0);
      ctx.stroke();
      ctx.fillStyle = '#e9d9b8';
      ctx.fillRect(wx - 0.15, 1.58, 1.7, 0.1);
    }
  }

  drawParticles(ctx, ps, t) {
    for (const p of ps) {
      const a = clamp(p.life / p.max, 0, 1);
      switch (p.type) {
        case 'snowpuff': fillEll(ctx, p.x, p.y, p.size, p.size, `rgba(250,252,255,${a})`); break;
        case 'leaf': ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot + t * 3); fillEll(ctx, 0, 0, 0.07, 0.035, p.color); ctx.restore(); break;
        case 'splash': fillEll(ctx, p.x, p.y, p.size, p.size, `rgba(230,245,250,${a})`); break;
        case 'ripple':
          ctx.beginPath(); ctx.ellipse(p.x, p.y, (1 - a) * p.size + 0.05, ((1 - a) * p.size + 0.05) * 0.4, 0, 0, TAU);
          ctx.strokeStyle = `rgba(255,255,255,${a * 0.6})`; ctx.lineWidth = 0.025; ctx.stroke(); break;
        case 'dust': fillEll(ctx, p.x, p.y, p.size * (1.5 - a), p.size * (1.5 - a) * 0.6, `rgba(${p.c || '150,120,90'},${a * 0.4})`); break;
        case 'smoke': fillEll(ctx, p.x, p.y, p.size * (2 - a), p.size * (2 - a), `rgba(220,220,225,${a * 0.35})`); break;
        case 'heart': drawHeart(ctx, p.x, p.y, 0.12, `rgba(220,90,90,${a})`); break;
        case 'note': drawNote(ctx, p.x, p.y, `rgba(60,70,80,${a})`); break;
        case 'spark': fillEll(ctx, p.x, p.y, 0.04, 0.04, `rgba(255,240,180,${a})`); break;
        case 'dirt': fillEll(ctx, p.x, p.y, p.size, p.size, p.color || `rgba(120,90,60,${a})`); break;
      }
    }
  }

  // ---------------------------------------------------------------- light
  drawLight(g, t) {
    const { ctx, lctx, light, T } = this;
    const amb = ambient(g.hour, g.weather);
    const indoors = g.map.kind === 'home';
    let a = amb[3];
    if (indoors) a = Math.min(a, 0.42) * 0.85 + 0.05;
    if (a < 0.02) return;
    const lw = light.width, lh = light.height;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);
    lctx.fillStyle = `rgba(${amb[0]},${amb[1]},${amb[2]},${a})`;
    lctx.fillRect(0, 0, lw, lh);
    const darkness = clamp((a - 0.15) / 0.4, 0, 1);
    const lights = g.lights || [];
    if (darkness > 0) {
      lctx.globalCompositeOperation = 'destination-out';
      const sc = 0.5;
      for (const L of lights) {
        const s = this.toScreen(L.x, L.y);
        const r = L.r * T * sc;
        const x = s.x * sc, y = s.y * sc;
        if (x < -r || y < -r || x > lw + r || y > lh + r) continue;
        const gr = lctx.createRadialGradient(x, y, 0, x, y, r);
        const st = (L.s ?? 1) * (L.flicker ? 0.92 + Math.sin(t * 11 + L.x) * 0.05 + Math.sin(t * 17) * 0.03 : 1);
        gr.addColorStop(0, `rgba(0,0,0,${st})`);
        gr.addColorStop(0.5, `rgba(0,0,0,${st * 0.55})`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = gr;
        lctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // lighthouse beam
      if (g.beam) {
        const s = this.toScreen(g.beam.x, g.beam.y);
        const x = s.x * sc, y = s.y * sc, len = 40 * T * sc;
        const ang = g.beam.ang;
        lctx.save();
        lctx.translate(x, y);
        lctx.rotate(ang);
        const gr = lctx.createLinearGradient(0, 0, len, 0);
        gr.addColorStop(0, 'rgba(0,0,0,0.85)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = gr;
        lctx.beginPath();
        lctx.moveTo(0, 0);
        lctx.lineTo(len, -len * 0.09);
        lctx.lineTo(len, len * 0.09);
        lctx.closePath();
        lctx.fill();
        lctx.restore();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(light, 0, 0, lw, lh, 0, 0, this.w, this.h);
    // warm glow
    if (darkness > 0) {
      ctx.globalCompositeOperation = 'lighter';
      for (const L of lights) {
        if (!L.warm) continue;
        const s = this.toScreen(L.x, L.y);
        const r = L.r * T * 0.7;
        if (s.x < -r || s.y < -r || s.x > this.w + r || s.y > this.h + r) continue;
        const gr = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
        gr.addColorStop(0, `rgba(255,170,80,${0.22 * darkness * (L.warm || 1)})`);
        gr.addColorStop(1, 'rgba(255,170,80,0)');
        ctx.fillStyle = gr;
        ctx.fillRect(s.x - r, s.y - r, r * 2, r * 2);
      }
      if (g.beam) {
        const s = this.toScreen(g.beam.x, g.beam.y);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(g.beam.ang);
        const len = 26 * T;
        const gr = ctx.createLinearGradient(0, 0, len, 0);
        gr.addColorStop(0, `rgba(255,236,170,${0.3 * darkness})`);
        gr.addColorStop(1, 'rgba(255,236,170,0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(len, -len * 0.08);
        ctx.lineTo(len, len * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        const gr2 = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, T * 1.6);
        gr2.addColorStop(0, `rgba(255,245,200,${0.6 * darkness})`);
        gr2.addColorStop(1, 'rgba(255,245,200,0)');
        ctx.fillStyle = gr2;
        ctx.fillRect(s.x - T * 1.6, s.y - T * 1.6, T * 3.2, T * 3.2);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  drawWeather(g, t) {
    const { ctx } = this;
    const w = g.map.kind === 'home' ? null : g.weather;
    const P = this.weatherP;
    if (w !== 'rain' && w !== 'snow') { P.length = 0; return; }
    const want = w === 'rain' ? 150 : 110;
    while (P.length < want) P.push({ x: Math.random() * this.w, y: Math.random() * this.h, s: 0.6 + Math.random() * 0.7, k: Math.random() * 10 });
    if (P.length > want) P.length = want;
    const dt = g.dt;
    if (w === 'rain') {
      ctx.strokeStyle = 'rgba(210,225,240,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const p of P) {
        p.x -= 120 * dt * p.s;
        p.y += 820 * dt * p.s;
        if (p.y > this.h) { p.y = -20; p.x = Math.random() * (this.w + 100); }
        if (p.x < -20) p.x += this.w + 40;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + 3 * p.s, p.y - 16 * p.s);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      for (const p of P) {
        p.y += 40 * dt * p.s;
        p.x += Math.sin(t * 0.8 + p.k) * 18 * dt;
        if (p.y > this.h) { p.y = -5; p.x = Math.random() * this.w; }
        ctx.moveTo(p.x, p.y);
        ctx.arc(p.x, p.y, 1.3 * p.s + 0.4, 0, TAU);
      }
      ctx.fill();
    }
  }
}

export function drawBubble(ctx, b, t) {
  const y = -1.75 + Math.sin(t * 3) * 0.03;
  ctx.save();
  ctx.globalAlpha = clamp(b.life * 2, 0, 1);
  ctx.beginPath();
  ctx.ellipse(0.35, y, 0.26, 0.19, 0, 0, TAU);
  ctx.moveTo(0.2, y + 0.15);
  ctx.lineTo(0.1, y + 0.32);
  ctx.lineTo(0.33, y + 0.17);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fill();
  ctx.fillStyle = '#3a3a3a';
  if (b.kind === 'dots') for (let k = 0; k < 3; k++) fillEll(ctx, 0.23 + k * 0.12, y, 0.025, 0.025, '#3a3a3a');
  else if (b.kind === 'heart') drawHeart(ctx, 0.35, y + 0.01, 0.09, '#d0504a');
  else if (b.kind === 'note') drawNote(ctx, 0.35, y + 0.05, '#3a3a3a');
  else if (b.kind === 'zz') { ctx.font = '600 0.17px Figtree, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('z z', 0.35, y); }
  else if (b.kind === 'bang') { ctx.fillRect(0.33, y - 0.11, 0.04, 0.14); fillEll(ctx, 0.35, y + 0.09, 0.025, 0.025, '#3a3a3a'); }
  ctx.restore();
}
export function drawHeart(ctx, x, y, s, c) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.4);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
  ctx.fillStyle = c;
  ctx.fill();
}
export function drawNote(ctx, x, y, c) {
  fillEll(ctx, x - 0.05, y + 0.05, 0.05, 0.04, c, -0.3);
  ctx.fillStyle = c;
  ctx.fillRect(x - 0.005, y - 0.15, 0.02, 0.2);
  ctx.fillRect(x - 0.005, y - 0.15, 0.08, 0.03);
}

// ---------------------------------------------------------------- lighting curve
const KEYS = [
  [0, [16, 22, 56, 0.56]], [4.6, [16, 22, 56, 0.56]], [5.6, [70, 60, 110, 0.42]], [6.4, [255, 150, 120, 0.2]], [7.6, [255, 215, 170, 0.06]],
  [9, [0, 0, 0, 0]], [16, [0, 0, 0, 0]], [17.3, [255, 170, 90, 0.1]], [18.6, [210, 100, 100, 0.22]], [19.6, [90, 60, 120, 0.38]], [20.8, [26, 30, 72, 0.52]], [24, [16, 22, 56, 0.56]],
];
export function ambient(hour, weather) {
  let a = KEYS[0], b = KEYS[KEYS.length - 1];
  for (let i = 0; i < KEYS.length - 1; i++) if (hour >= KEYS[i][0] && hour < KEYS[i + 1][0]) { a = KEYS[i]; b = KEYS[i + 1]; break; }
  const k = (hour - a[0]) / (b[0] - a[0] || 1);
  const c = a[1].map((v, i) => lerp(v, b[1][i], k));
  if (weather === 'rain' || weather === 'cloudy' || weather === 'snow') {
    const add = weather === 'rain' ? 0.15 : weather === 'snow' ? 0.05 : 0.05;
    const grey = weather === 'snow' ? [150, 165, 185] : [86, 94, 112];
    const na = Math.min(0.7, c[3] + add);
    for (let i = 0; i < 3; i++) c[i] = lerp(grey[i], c[i], c[3] / (na || 1));
    c[3] = na;
  }
  return [Math.round(c[0]), Math.round(c[1]), Math.round(c[2]), c[3]];
}
export function skyColor(hour, weather) {
  let top, bot;
  if (hour < 5 || hour >= 21) { top = '#121a3a'; bot = '#2a3560'; }
  else if (hour < 7) { top = '#5a6aa0'; bot = '#f2a88a'; }
  else if (hour < 17) { top = '#7db4dc'; bot = '#cfe6f2'; }
  else if (hour < 19.5) { top = '#6a7ab0'; bot = '#f0a070'; }
  else { top = '#283060'; bot = '#6a5a8a'; }
  if (weather === 'rain' || weather === 'cloudy') { top = mix(top, '#8a96a2', 0.5); bot = mix(bot, '#a8b2ba', 0.5); }
  if (weather === 'snow') { top = mix(top, '#c8d2dc', 0.4); bot = mix(bot, '#e8eef2', 0.4); }
  return [top, bot];
}

// ---------------------------------------------------------------- terrain painting
export function blob(ctx, map, x0, y0, x1, y1, test, r, color, dx = 0, dy = 0) {
  ctx.beginPath();
  for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) {
    const inside = test(x, y);
    const n = test(x, y - 1), s = test(x, y + 1), w = test(x - 1, y), e = test(x + 1, y);
    const X = x + dx, Y = y + dy;
    if (inside) {
      const a = !n && !w ? r : 0, b = !n && !e ? r : 0, c = !s && !e ? r : 0, d = !s && !w ? r : 0;
      ctx.moveTo(X + a, Y);
      ctx.lineTo(X + 1 - b, Y);
      if (b) ctx.arcTo(X + 1, Y, X + 1, Y + b, b);
      ctx.lineTo(X + 1, Y + 1 - c);
      if (c) ctx.arcTo(X + 1, Y + 1, X + 1 - c, Y + 1, c);
      ctx.lineTo(X + d, Y + 1);
      if (d) ctx.arcTo(X, Y + 1, X, Y + 1 - d, d);
      ctx.lineTo(X, Y + a);
      if (a) ctx.arcTo(X, Y, X + a, Y, a);
      ctx.closePath();
    } else {
      // fillets in concave corners
      const f = (cx, cy, sx, sy) => {
        // corner point (cx,cy); (sx,sy) points into this empty tile
        const ox = cx + sx * r, oy = cy + sy * r;
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy + sy * r);
        const aA = Math.atan2(0, -sx), aB = Math.atan2(-sy, 0);
        let diff = aB - aA;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        ctx.arc(ox, oy, r, aA, aB, diff < 0);
        ctx.closePath();
      };
      if (n && w) f(X, Y, 1, 1);
      if (n && e) f(X + 1, Y, -1, 1);
      if (s && w) f(X, Y + 1, 1, -1);
      if (s && e) f(X + 1, Y + 1, -1, -1);
    }
  }
  ctx.fillStyle = color;
  ctx.fill();
}

function drawIslandTerrain(ctx, map, x0, y0, season) {
  const pal = SEASON[season];
  const x1 = x0 + CH - 1, y1 = y0 + CH - 1;
  const g = (x, y) => map.g(x, y);
  ctx.fillStyle = pal.deep;
  ctx.fillRect(x0 - 1, y0 - 1, CH + 2, CH + 2);
  // deep water texture
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (g(x, y) !== G.DEEP) continue;
    if (hash2(x, y, 40) < 0.3) { ctx.fillStyle = rgba(shade(pal.deep, 0.06), 0.8); ctx.fillRect(x + hash2(x, y, 41) * 0.5, y + hash2(x, y, 42) * 0.8, 0.4, 0.04); }
  }
  const notDeep = (x, y) => g(x, y) !== G.DEEP;
  const shallow = (x, y) => map.isLand(x, y) || (map.in(x, y) && map.isWater(x, y) && map.landDist[map.i(x, y)] <= 1 && g(x, y) !== G.DEEP);
  const land = (x, y) => map.isLand(x, y);
  const grass = (x, y) => { const t = g(x, y); return t === G.GRASS || t === G.PATH || t === G.CLIFF; };
  const high = (x, y) => map.in(x, y) && map.elev[map.i(x, y)] === 1;
  const path = (x, y) => g(x, y) === G.PATH;
  blob(ctx, map, x0, y0, x1, y1, notDeep, 0.5, pal.water);
  blob(ctx, map, x0, y0, x1, y1, shallow, 0.5, mix(pal.water, '#bfe8e0', 0.22));
  // river/pond water slightly greener
  blob(ctx, map, x0, y0, x1, y1, (x, y) => { const t = g(x, y); return t === G.RIVER || t === G.POND; }, 0.3, rgba(mix(pal.water, '#5aa890', 0.35), 0.5));
  // sand
  blob(ctx, map, x0, y0, x1, y1, land, 0.42, shade(pal.sand, -0.1), 0, 0.09);
  blob(ctx, map, x0, y0, x1, y1, land, 0.42, pal.sand);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (g(x, y) !== G.SAND) continue;
    for (let k = 0; k < 4; k++) {
      const px = x + hash2(x, y, 50 + k) * 0.9 + 0.05, py = y + hash2(x, y, 60 + k) * 0.9 + 0.05;
      ctx.fillStyle = rgba(shade(pal.sand, k === 0 ? -0.25 : -0.1), 0.6);
      ctx.fillRect(px, py, 0.035, 0.035);
    }
    if (hash2(x, y, 70) < 0.08) { ctx.fillStyle = '#b9b2a4'; ctx.beginPath(); ctx.ellipse(x + 0.5, y + 0.5, 0.07, 0.045, 0, 0, TAU); ctx.fill(); }
  }
  // grass
  const lip = season === 'winter' ? '#b9c9d4' : shade(pal.grass, -0.28);
  blob(ctx, map, x0, y0, x1, y1, grass, 0.42, lip, 0, 0.14);
  blob(ctx, map, x0, y0, x1, y1, grass, 0.42, pal.grass);
  // grass texture
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const t = g(x, y);
    if (t !== G.GRASS) continue;
    const n = 3 + Math.floor(hash2(x, y, 80) * 3);
    for (let k = 0; k < n; k++) {
      const px = x + 0.1 + hash2(x, y, 81 + k) * 0.8, py = y + 0.15 + hash2(x, y, 91 + k) * 0.75;
      if (season === 'winter') {
        ctx.fillStyle = 'rgba(150,175,195,0.35)';
        ctx.fillRect(px, py, 0.12, 0.025);
        if (k === 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(px + 0.05, py - 0.1, 0.03, 0.03); }
      } else {
        ctx.strokeStyle = rgba(shade(pal.grass, -0.18), 0.8);
        ctx.lineWidth = 0.025;
        ctx.beginPath();
        ctx.moveTo(px - 0.04, py - 0.08);
        ctx.lineTo(px, py);
        ctx.lineTo(px + 0.05, py - 0.09);
        ctx.stroke();
      }
    }
    if (season !== 'winter' && hash2(x, y, 100) < 0.05 && !map.block[map.i(x, y)]) {
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = pal.flowers[(k + Math.floor(hash2(x, y, 101) * 4)) % pal.flowers.length];
        ctx.beginPath();
        ctx.arc(x + 0.25 + k * 0.22, y + 0.4 + (k % 2) * 0.2, 0.045, 0, TAU);
        ctx.fill();
      }
    }
    // light patches for depth
    if (hash2(x, y, 110) < 0.18) {
      ctx.fillStyle = rgba(pal.grass2, 0.5);
      ctx.beginPath();
      ctx.ellipse(x + 0.5, y + 0.5, 0.45, 0.28, 0, 0, TAU);
      ctx.fill();
    }
  }
  // plateau
  blob(ctx, map, x0, y0, x1, y1, high, 0.42, 'rgba(40,50,40,0.25)', 0.1, 0.1);
  blob(ctx, map, x0, y0, x1, y1, high, 0.42, season === 'winter' ? '#f3f7fa' : shade(pal.grass, 0.07));
  // cliff faces
  for (let y = y0 - 1; y <= y1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) {
    if (g(x, y) !== G.CLIFF) continue;
    const L = g(x - 1, y) === G.CLIFF, Rr = g(x + 1, y) === G.CLIFF;
    const rx0 = x + (L ? 0 : 0.06), rx1 = x + 1 - (Rr ? 0 : 0.06);
    const gr = ctx.createLinearGradient(0, y, 0, y + 0.9);
    gr.addColorStop(0, '#a89276');
    gr.addColorStop(1, '#7e6a54');
    ctx.fillStyle = 'rgba(40,40,30,0.25)';
    ctx.fillRect(rx0, y + 0.82, rx1 - rx0, 0.16);
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(rx0, y - 0.05);
    ctx.lineTo(rx1, y - 0.05);
    ctx.lineTo(rx1, y + 0.78);
    ctx.quadraticCurveTo((rx0 + rx1) / 2, y + 0.92, rx0, y + 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,55,40,0.45)';
    ctx.lineWidth = 0.025;
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
      const px = x + 0.2 + hash2(x, y, 120 + k) * 0.6;
      ctx.moveTo(px, y + 0.1 + k * 0.05);
      ctx.lineTo(px + 0.05, y + 0.45);
      ctx.lineTo(px - 0.02, y + 0.7);
    }
    ctx.moveTo(rx0, y + 0.35);
    ctx.lineTo(rx1, y + 0.38);
    ctx.stroke();
    ctx.fillStyle = season === 'winter' ? '#f3f7fa' : shade(pal.grass, 0.07);
    ctx.beginPath();
    ctx.moveTo(rx0 - 0.02, y - 0.06);
    ctx.lineTo(rx1 + 0.02, y - 0.06);
    ctx.lineTo(rx1 + 0.02, y + 0.06);
    for (let k = 4; k >= 0; k--) ctx.quadraticCurveTo(rx0 + (rx1 - rx0) * (k + 0.5) / 5, y + 0.16, rx0 + (rx1 - rx0) * k / 5, y + 0.06);
    ctx.closePath();
    ctx.fill();
  }
  // ramp steps
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!map.in(x, y) || !map.ramp[map.i(x, y)]) continue;
    ctx.fillStyle = shade(pal.path, -0.05);
    ctx.fillRect(x, y - 0.1, 1, 1.1);
    ctx.strokeStyle = rgba(shade(pal.path, -0.3), 0.7);
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    for (let k = 0; k < 4; k++) { ctx.moveTo(x, y + 0.1 + k * 0.24); ctx.lineTo(x + 1, y + 0.1 + k * 0.24); }
    ctx.stroke();
  }
  // path
  blob(ctx, map, x0, y0, x1, y1, path, 0.5, shade(pal.path, -0.12), 0, 0.06);
  blob(ctx, map, x0, y0, x1, y1, path, 0.5, pal.path);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (g(x, y) !== G.PATH) continue;
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = rgba(shade(pal.path, k ? -0.15 : 0.15), 0.7);
      ctx.beginPath();
      ctx.ellipse(x + 0.15 + hash2(x, y, 130 + k) * 0.7, y + 0.15 + hash2(x, y, 140 + k) * 0.7, 0.05, 0.03, 0, 0, TAU);
      ctx.fill();
    }
  }
  // planks
  for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) {
    if (!map.in(x, y)) continue;
    const p = map.plank[map.i(x, y)];
    if (!p) continue;
    const pl = (xx, yy) => map.in(xx, yy) && map.plank[map.i(xx, yy)];
    const horiz = map.isLand(x - 1, y) || map.isLand(x + 1, y) || (pl(x - 1, y) && map.isLand(x - 2, y)) || (pl(x + 1, y) && map.isLand(x + 2, y));
    drawPlanks(ctx, x, y, p, horiz, pl, map, season);
  }
}

function drawPlanks(ctx, x, y, kind, horiz, pl, map, season) {
  const wood = '#a87c52', dark = '#7a5636', light = '#c09468';
  const broken = kind === PLANK.BROKEN;
  // shadow on water
  ctx.fillStyle = 'rgba(10,30,40,0.25)';
  ctx.fillRect(x + 0.06, y + 0.12, 1, 1);
  if (horiz) {
    for (let k = 0; k < 4; k++) {
      if (broken && (hash2(x, y, k) < 0.55)) continue;
      const px = x + k * 0.25;
      ctx.fillStyle = k % 2 ? wood : light;
      ctx.fillRect(px + 0.01, y, 0.23, 1);
      ctx.fillStyle = dark;
      ctx.fillRect(px + 0.23, y, 0.02, 1);
    }
    if (!pl(x, y - 1)) { ctx.fillStyle = dark; ctx.fillRect(x, y - 0.04, 1, 0.08); }
    if (!pl(x, y + 1)) { ctx.fillStyle = dark; ctx.fillRect(x, y + 0.92, 1, 0.1); }
  } else {
    for (let k = 0; k < 4; k++) {
      if (broken && hash2(x, y, k) < 0.55) continue;
      const py = y + k * 0.25;
      ctx.fillStyle = k % 2 ? wood : light;
      ctx.fillRect(x, py + 0.01, 1, 0.23);
      ctx.fillStyle = dark;
      ctx.fillRect(x, py + 0.23, 1, 0.02);
    }
    const posts = kind === PLANK.PIER && y % 2 === 0;
    if (!pl(x - 1, y)) { ctx.fillStyle = dark; ctx.fillRect(x - 0.03, y, 0.07, 1); if (posts) { ctx.fillStyle = '#5a4030'; ctx.fillRect(x - 0.08, y + 0.1, 0.16, 0.22); } }
    if (!pl(x + 1, y)) { ctx.fillStyle = dark; ctx.fillRect(x + 0.96, y, 0.07, 1); if (posts) { ctx.fillStyle = '#5a4030'; ctx.fillRect(x + 0.92, y + 0.1, 0.16, 0.22); } }
  }
  if (season === 'winter' && !broken) {
    ctx.fillStyle = 'rgba(245,248,250,0.45)';
    ctx.fillRect(x + hash2(x, y, 9) * 0.5, y + 0.2, 0.4, 0.3);
  }
}

function drawHomeTerrain(ctx, map, season) {
  const W = map.w, H = map.h;
  // floor
  for (let y = 2; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    for (let k = 0; k < 3; k++) {
      const c = ['#b98d5e', '#b08455', '#c29766'][(x * 3 + k + y * 2) % 3];
      ctx.fillStyle = c;
      ctx.fillRect(x, y + k / 3, 1, 1 / 3);
      ctx.fillStyle = 'rgba(90,60,30,0.35)';
      ctx.fillRect(x, y + (k + 1) / 3 - 0.015, 1, 0.015);
      if ((x + y + k) % 3 === 0) ctx.fillRect(x + 0.6, y + k / 3, 0.015, 1 / 3);
    }
  }
  ctx.fillStyle = '#b98d5e';
  ctx.fillRect(4, H - 1, 2, 0.5);
  // back wall
  const gr = ctx.createLinearGradient(0, 0, 0, 2);
  gr.addColorStop(0, '#d9ccb2');
  gr.addColorStop(1, '#ece2cc');
  ctx.fillStyle = gr;
  ctx.fillRect(1, 0, W - 2, 2);
  ctx.strokeStyle = 'rgba(160,140,110,0.25)';
  ctx.lineWidth = 0.04;
  ctx.beginPath();
  for (let x = 1.25; x < W - 1; x += 0.5) { ctx.moveTo(x, 0); ctx.lineTo(x, 1.55); }
  ctx.stroke();
  ctx.fillStyle = '#9a7a56';
  ctx.fillRect(1, 1.55, W - 2, 0.45);
  ctx.fillStyle = '#7a5a3a';
  ctx.fillRect(1, 1.95, W - 2, 0.06);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(1, 2.0, W - 2, 0.18);
  // side walls
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(0, 0, 1, H);
  ctx.fillRect(W - 1, 0, 1, H);
  ctx.fillStyle = '#6e563e';
  ctx.fillRect(0.75, 0, 0.25, H - 0.5);
  ctx.fillRect(W - 1, 0, 0.25, H - 0.5);
  // front wall with doorway
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(0, H - 0.6, 4, 0.6);
  ctx.fillRect(6, H - 0.6, W - 6, 0.6);
  ctx.fillStyle = '#6e563e';
  ctx.fillRect(1, H - 0.6, 3, 0.15);
  ctx.fillRect(6, H - 0.6, W - 7, 0.15);
  // doormat
  ctx.fillStyle = '#8a6a4a';
  ctx.fillRect(4.2, H - 1.35, 1.6, 0.7);
  ctx.strokeStyle = '#6a4a2a';
  ctx.lineWidth = 0.04;
  ctx.strokeRect(4.3, H - 1.28, 1.4, 0.56);
  // a picture rail shelf with a few things
  ctx.fillStyle = '#7a5a3a';
  ctx.fillRect(3.8, 0.9, 1.6, 0.08);
  ctx.fillStyle = '#e9e1d0';
  ctx.fillRect(4.0, 0.62, 0.22, 0.28);
  ctx.fillStyle = '#4a6a8a';
  ctx.fillRect(4.4, 0.7, 0.18, 0.2);
  ctx.fillStyle = '#a8443a';
  ctx.fillRect(4.75, 0.66, 0.12, 0.24);
}
