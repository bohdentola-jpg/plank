// Everything that is not the track or the car: sky, ground, props, birds, light.
import * as THREE from 'three';
import { UNIT } from './track.js';
import { clamp, ss, rng, hash, noise, fbm } from './noise.js';
import { country } from './country.js';

const col = h => new THREE.Color(h);
export const THEMES = {
  coast: { top: 0x1583cf, mid: 0x3fb4ea, hor: 0x8deefa, low: 0x8eeaf6, fog: 0x93e9f4, near: 45, far: 660, sky: 0xeef8ff, ground: 0xbccbc4, hemi: 1.9, sun: 0xfff6e4, sunI: 1.9, road: ['#b4b5bc', '#a2a3ab', '#c3c4ca'], curb: ['#d8131a', '#fbfbf0'], water: 0x1f8fb8, wtop: 0x35a5c8 },
  hills: { top: 0x2b93e0, mid: 0x74c4f2, hor: 0xc9eefb, low: 0xc4ecf6, fog: 0xc2eaf6, near: 60, far: 560, sky: 0xf2fbff, ground: 0x9fc27a, hemi: 1.85, sun: 0xfff4da, sunI: 2.1, road: ['#a9abb3', '#999ba4', '#b8bac1'], curb: ['#d8131a', '#fbfbf0'], water: 0x2f9fd0 },
  forest: { top: 0x4a8fc8, mid: 0xa9d0de, hor: 0xffe9c4, low: 0xf6dfb4, fog: 0xf3dfb8, near: 50, far: 500, sky: 0xfff6e6, ground: 0xb09a5c, hemi: 1.8, sun: 0xffe3b0, sunI: 2.3, road: ['#a5a1a0', '#949090', '#b6b1ae'], curb: ['#d9641c', '#fff6e0'], water: 0x2f86a8 },
  desert: { top: 0x3c9bd8, mid: 0xa9dbea, hor: 0xffe7bd, low: 0xf9d3a0, fog: 0xfad9ab, near: 20, far: 580, sky: 0xfff3dc, ground: 0xc79a6a, hemi: 1.95, sun: 0xfff0d0, sunI: 2.3, road: ['#cfc4b6', '#bfb2a2', '#dcd2c5'], curb: ['#1fa593', '#fff6e0'] },
  blossom: { top: 0x4aa3ea, mid: 0xa4d8f7, hor: 0xffe6f0, low: 0xfbdcea, fog: 0xf7dfec, near: 55, far: 540, sky: 0xfff4fa, ground: 0xa9c487, hemi: 1.9, sun: 0xfff0e2, sunI: 2.0, road: ['#aeaab6', '#9e9aa8', '#bdb9c4'], curb: ['#ef5f9a', '#fffafc'], water: 0x3fa9cf },
  snow: { top: 0x4f93e6, mid: 0xb4dcfb, hor: 0xeaf7ff, low: 0xd3ebfa, fog: 0xd8eefb, near: 15, far: 540, sky: 0xf2f9ff, ground: 0xa9c3dc, hemi: 2.0, sun: 0xffffff, sunI: 1.9, road: ['#c3cad6', '#b2bac8', '#d4dae4'], curb: ['#2f6fe0', '#ffffff'], water: 0x3f9ec4 },
  city: { top: 0x15103f, mid: 0x54288c, hor: 0xff7fb4, low: 0x7a3a98, fog: 0x7c3f9e, near: 30, far: 620, sky: 0xcdb8ff, ground: 0x5b3a8c, hemi: 2.1, sun: 0xffd0ec, sunI: 1.5, road: ['#8f90ae', '#80819f', '#a2a3bf'], curb: ['#ff3d9a', '#eafcff'], stars: 1 },
  space: { top: 0x0a1036, mid: 0x1a2a6a, hor: 0x2f4f9a, low: 0x4aa0c0, fog: 0x1c2a63, near: 120, far: 1000, sky: 0xdfe4ff, ground: 0x8f86d8, hemi: 2.3, sun: 0xffffff, sunI: 1.7, road: ['#ffffff', '#ffffff', '#ffffff'], curb: ['#ffd76a', '#fff6d8'], stars: 1, nebula: 1 },
};

// ---- textures ---------------------------------------------------------------
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
const tex = (c, o = {}) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; Object.assign(t, o); return t; };

function concrete([a, b, c]) { // blotchy two-tone concrete
  const N = 256, A = col(a), B = col(b), D = col(c);
  const tile = (x, y, f) => { const P = N / f, u = x / f, v = y / f, i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, s = p * p * (3 - 2 * p), t = q * q * (3 - 2 * q), h = (m, n) => hash((m % P) + f * 3.1, (n % P) + f * 7.7); return (h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t; };
  return tex(canvas(N, N, g => {
    const im = g.createImageData(N, N), k = new THREE.Color();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const big = tile(x, y, 64) * .5 + tile(x, y, 32) * .5, fine = tile(x, y, 8) * .45 + tile(x, y, 4) * .35 + hash(x, y) * .2, v = big * .45 + fine * .55;
      k.copy(A); if (v > .56) k.lerp(D, .75); else if (v < .43) k.lerp(B, .8); k.lerp(B, (1 - big) * .25);
      const o = (y * N + x) * 4, h = k.getHex(); im.data[o] = h >> 16; im.data[o + 1] = (h >> 8) & 255; im.data[o + 2] = h & 255; im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }));
}
const tiles = () => tex(canvas(256, 256, g => { // bevelled squares for the rainbow road
  g.fillStyle = '#ece9f5'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = i * 64, y = j * 64, b = 5, T = (p, c) => { g.fillStyle = c; g.beginPath(); p.forEach(([a, d], n) => n ? g.lineTo(x + a, y + d) : g.moveTo(x + a, y + d)); g.fill(); };
    T([[0, 0], [64, 0], [64 - b, b], [b, b]], '#ffffff'); T([[0, 0], [b, b], [b, 64 - b], [0, 64]], '#f4f0ff'); T([[64, 0], [64, 64], [64 - b, 64 - b], [64 - b, b]], '#b9b2d6'); T([[0, 64], [b, 64 - b], [64 - b, 64 - b], [64, 64]], '#aaa3cb');
  }
}));
const holes = () => tex(canvas(128, 128, g => { // punched steel, holes are transparent
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.globalCompositeOperation = 'destination-out';
  for (let j = -1; j < 5; j++) for (let i = -1; i < 5; i++) { g.beginPath(); g.ellipse(i * 32 + (j & 1 ? 16 : 0) + 8, j * 32 + 16, 11.6, 11.6, 0, 0, 7); g.fill(); }
}));
const dots = () => tex(canvas(128, 128, g => { g.fillStyle = '#d2d2d2'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; for (let j = -1; j < 5; j++) for (let i = -1; i < 5; i++) { g.beginPath(); g.ellipse(i * 32 + (j & 1 ? 16 : 0) + 8, j * 32 + 16, 10, 10, 0, 0, 7); g.fill(); } }));
const stripes = ([a, b]) => tex(canvas(4, 128, g => { g.fillStyle = a; g.fillRect(0, 0, 4, 64); g.fillStyle = b; g.fillRect(0, 64, 4, 64); }));
const chequer = () => tex(canvas(128, 32, g => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#15161b' : '#fff'; g.fillRect(i * 8, j * 8, 8, 8); } }), { magFilter: THREE.NearestFilter });

// adds a little of a material's own colour back, so bright rims stay bright on their shaded side
const glowing = (m, k) => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ${k.toFixed(2)};`); }; return m; };

// ---- track meshes -------------------------------------------------------------
export function trackMeshes(track, theme) {
  const T = THEMES[theme], G = new THREE.Group(), moving = [];
  const mats = {
    road: new THREE.MeshLambertMaterial({ vertexColors: true, map: track.rainbow ? tiles() : concrete(T.road) }),
    curb: new THREE.MeshLambertMaterial({ vertexColors: true, map: stripes(T.curb) }),
    paint: glowing(new THREE.MeshLambertMaterial({ vertexColors: true }), .2),
    mesh: new THREE.MeshLambertMaterial({ vertexColors: true, map: holes(), alphaTest: .5, side: THREE.DoubleSide }),
  };
  for (const k in track.buckets) {
    const b = track.buckets[k]; if (!b.idx.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); g.setIndex(b.idx);
    const m = new THREE.Mesh(g, mats[k]); m.receiveShadow = true; m.castShadow = k !== 'curb'; if (k === 'mesh') m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mats.mesh.map, alphaTest: .5 }); G.add(m);
  }
  const gold = track.rainbow, dotT = dots(), lam = (c, o) => gold && !o ? new THREE.MeshPhongMaterial({ color: c, shininess: 60, specular: 0x8a6a30 }) : new THREE.MeshLambertMaterial({ color: c, ...o });
  const place = (o3, F, p) => { o3.matrixAutoUpdate = false; const b = F.f.map(c => -c); o3.matrix.set(F.r[0], F.u[0], b[0], p[0], F.r[1], F.u[1], b[1], p[1], F.r[2], F.u[2], b[2], p[2], 0, 0, 0, 1); o3.matrixWorldNeedsUpdate = true; };
  for (const o of track.obstacles) {
    const base = new THREE.Group(); place(base, o.F, o.c); const spin = new THREE.Group(); base.add(spin); G.add(base);
    const shadow = m => { m.castShadow = true; m.receiveShadow = true; return m; };
    if (o.type === 'fan') {
      const t = dotT.clone(); t.needsUpdate = true; t.repeat.set(o.r / 2.2, .45);
      const m = lam(o.color, gold ? null : { map: t, emissive: col(o.color).multiplyScalar(.12) });
      for (let i = 0; i < o.arms; i++) { const a = new THREE.Group(); a.rotation.z = i / o.arms * Math.PI * 2; const b = shadow(new THREE.Mesh(gold ? new THREE.CylinderGeometry(.34, .34, o.r, 10).rotateZ(Math.PI / 2) : new THREE.BoxGeometry(o.r, o.r > 9 ? 1.3 : .85, .5), m)); b.position.x = o.r / 2; a.add(b); if (gold && o.ring) { const s = shadow(new THREE.Mesh(new THREE.SphereGeometry(.8, 14, 10), m)); s.position.x = o.r; a.add(s); } spin.add(a); }
      spin.add(shadow(new THREE.Mesh(gold ? new THREE.SphereGeometry(.85, 16, 12) : new THREE.CylinderGeometry(.75, .75, .7, 16).rotateX(Math.PI / 2), m)));
      if (o.ring) { const r = shadow(new THREE.Mesh(gold ? new THREE.TorusGeometry(o.r + .1, .42, 10, 44) : new THREE.CylinderGeometry(o.r + .55, o.r + .55, 1.1, 44, 1, true).rotateX(Math.PI / 2), gold ? m : lam(o.color, { side: THREE.DoubleSide }))); spin.add(r); if (!gold) { const f = new THREE.RingGeometry(o.r - .1, o.r + .55, 44); for (const s of [-1, 1]) { const q = new THREE.Mesh(f, lam(o.color, { side: THREE.DoubleSide })); q.position.z = s * .55; spin.add(q); } } }
    } else if (o.type === 'sweep') {
      const t = stripes(['#ffffff', '#' + col(o.color).getHexString()]); t.rotation = Math.PI / 2; t.repeat.set(1, 2.5);
      for (let i = 0; i < o.arms; i++) { const a = new THREE.Group(); a.rotation.y = i / o.arms * Math.PI * 2; const b = shadow(new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, o.r, 12).rotateZ(Math.PI / 2), lam(0xffffff, { map: t }))); b.position.x = o.r / 2; a.add(b); const s = shadow(new THREE.Mesh(new THREE.SphereGeometry(.42, 12, 10), lam(o.color))); s.position.x = o.r; a.add(s); spin.add(a); }
      const p = shadow(new THREE.Mesh(new THREE.CylinderGeometry(.5, .7, 1.5, 14), lam(0x4a5160, {}))); base.add(p);
    } else {
      const m = lam(o.color), y0 = -(o.len + 2.6), bar = shadow(new THREE.Mesh(new THREE.BoxGeometry(o.span * 2 + .7, .6, .6), m)); base.add(bar);
      for (const s of [-1, 1]) { const q = shadow(new THREE.Mesh(new THREE.BoxGeometry(.6, -y0 + .3, .6), m)); q.position.set(s * o.span, y0 / 2 + .15, 0); base.add(q); }
      const rope = shadow(new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, o.len, 8), lam(0x3b4150, {}))); rope.position.y = -o.len / 2;
      const ball = shadow(new THREE.Mesh(new THREE.IcosahedronGeometry(o.r, 2), new THREE.MeshPhongMaterial({ color: gold ? 0xe9b64c : 0x3b4150, shininess: 70 }))); ball.position.y = -o.len;
      const belt = shadow(new THREE.Mesh(new THREE.TorusGeometry(o.r, .16, 8, 24).rotateX(Math.PI / 2), m)); belt.position.y = -o.len; spin.add(rope, ball, belt);
    }
    moving.push({ o, spin });
  }
  for (const d of track.decor) if (d.type === 'arch') {
    const g = new THREE.Group(); place(g, d.F, [d.F.x, d.F.y, d.F.z]); G.add(g);
    const ct = chequer(), w = 9.2; ct.repeat.set(1, 1);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1, 9, 1), lam(s < 0 ? 0xf2564a : 0xf2564a, {})); p.position.set(s * w, 3.2, 0); p.castShadow = true; g.add(p); const b = new THREE.Mesh(new THREE.SphereGeometry(.85, 14, 10), lam(0xffd23e, {})); b.position.set(s * w, 8.2, 0); g.add(b); }
    const ban = new THREE.Mesh(new THREE.BoxGeometry(w * 2, 2.3, .5), lam(0xffffff, { map: ct })); ban.position.y = 6.5; ban.castShadow = true; g.add(ban);
  }
  return {
    group: G,
    update(t) { for (const { o, spin } of moving) { const a = o.ph + o.w * t; if (o.type === 'fan') spin.rotation.z = a; else if (o.type === 'sweep') spin.rotation.y = -a; else spin.rotation.z = o.amp * Math.sin(a); } },
  };
}

// ---- sky -------------------------------------------------------------------------
function makeSky(T) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: col(T.top) }, mid: { value: col(T.mid) }, hor: { value: col(T.hor) }, low: { value: col(T.low) }, stars: { value: T.stars || 0 }, neb: { value: T.nebula || 0 } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 top,mid,hor,low; uniform float stars,neb;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*n(p); p=p*2.1+7.; a*=.5; } return s; }
      void main(){ vec3 v=normalize(d); float y=v.y; vec2 q=v.xz/(abs(y)+.28);
        vec3 c=mix(hor,mid,smoothstep(.02,.22,y)); c=mix(c,top,smoothstep(.16,.62,y)); c=mix(c,low,smoothstep(.03,-.12,y));
        float ang=atan(v.x,-v.z);
        if(neb<.5) c=mix(c,mix(hor,vec3(1.),.35),smoothstep(.52,.86,fb(q*vec2(1.1,3.2)+3.))*smoothstep(.05,.3,y)*(stars>.5?.18:.55));
        else { float p1=exp(-pow((ang+.62+.1*sin(y*5.))*3.2,2.)), p2=exp(-pow((ang-.95)*2.2,2.)); float cl=fb(vec2(ang*3.,y*4.)+2.);
          c+=vec3(.55,.2,.42)*p1*(.35+cl)*smoothstep(-.5,.3,y); c+=vec3(.3,.18,.55)*p2*cl; c=mix(c,vec3(.45,.85,.9),smoothstep(-.12,-.75,y)*(.35+.5*cl)); }
        if(stars>.5){ vec2 g=vec2(ang*42.,y*60.); vec2 i=floor(g); float r=h(i); vec2 o=vec2(h(i+3.),h(i+5.))*.6+.2; float s=smoothstep(.16*r,.0,length(fract(g)-o))*step(.9,r); c+=s*smoothstep(-.05,.3,y+neb)*vec3(1.,.97,.92); }
        gl_FragColor=vec4(c,1.); 
        #include <colorspace_fragment>
      }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 24), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

// ---- world -----------------------------------------------------------------------
export function buildWorld(theme, track, seed = 1) {
  const T = THEMES[theme], G = new THREE.Group(), R = rng(seed * 977 + 5), S = track.samples, flat = new THREE.Object3D();
  const sky = makeSky(T); G.add(sky);
  const coarse = S.filter((_, i) => i % 14 === 0), yEnd = S[S.length - 1].y, floor = yEnd - 46;
  const info = (x, z) => { let b = null, d = 1e12; for (const F of coarse) { const q = (x - F.x) ** 2 + (z - F.z) ** 2; if (q < d) { d = q; b = F; } } return { F: b, d: Math.sqrt(d), side: (x - b.x) * b.r[0] + (z - b.z) * b.r[2] }; };

  // ground height, always kept well clear of the track
  const land = {
    coast: (x, z, q) => { const rel = q.F.y - floor, m = fbm(x / 230 + 3, z / 230), bias = -q.side / 190 * Math.cos(q.F.s / 380), k = ss(.34, .74, m + bias), hill = fbm(x / 120, z / 120 + 40); return -9 + k * (18 + rel * (.25 + hill * .95)); },
    desert: (x, z, q) => (q.F.y - floor) * .45 + fbm(x / 130, z / 130) * 46 + Math.abs(Math.sin(x / 31 + fbm(x / 60, z / 60) * 5)) * 7,
    snow: (x, z, q) => { const m = fbm(x / 210 + 9, z / 210), k = ss(.36, .62, m + q.side / 300 * Math.cos(q.F.s / 400)), p = 1 - Math.abs(fbm(x / 105, z / 105 + 7) * 2 - 1); return -9 + k * (12 + (q.F.y - floor) * (.2 + p * p * 1.3)); },
    city: () => 0,
  }[track.land ? '' : theme];
  const height = (x, z, q = info(x, z)) => { const h = floor + land(x, z, q), cap = q.F.y - (theme === 'coast' ? 62 : 30) - ss(70, 30, q.d) * 14 + Math.max(0, q.d - 75) * (theme === 'coast' ? .4 : .55); return Math.min(h, cap); };

  // f(i, obj) places one copy, return false to skip, or a colour. Copies are kept in sections along the road, and only the
  // sections near the car get drawn, so a long map costs no more than a short one.
  const SECTION = 400, sections = [], many = clamp(track.metres / 1300, 1, 4);
  const inst = (geo, mat, n, f, cast) => {
    const bins = new Map();
    for (let i = 0; i < n; i++) { flat.position.set(0, 0, 0); flat.rotation.set(0, 0, 0); flat.scale.set(1, 1, 1); const r = f(i, flat); if (r === false) continue; flat.updateMatrix(); const k = Math.floor(info(flat.position.x, flat.position.z).F.s / SECTION); if (!bins.has(k)) bins.set(k, []); bins.get(k).push([flat.matrix.clone(), r && r.isColor ? r : null]); }
    for (const [k, list] of bins) { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([a, c], i) => { m.setMatrixAt(i, a); if (c) m.setColorAt(i, c); }); m.frustumCulled = false; m.castShadow = !!cast; G.add(m); sections.push([m, k * SECTION]); }
  };
  const near = s => { for (const [m, a] of sections) m.visible = a + SECTION > s - 260 && a < s + T.far * 1.5 + 60; };
  const spot = (near, far) => { const F = S[Math.floor(R() * S.length)], s = (R() < .5 ? -1 : 1) * (near + R() * R() * (far - near)), a = (R() - .5) * 60; return [F.x + F.r[0] * s + F.f[0] * a, F.z + F.r[2] * s + F.f[2] * a]; };
  const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });

  if (land) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const F of coarse) { x0 = Math.min(x0, F.x); x1 = Math.max(x1, F.x); z0 = Math.min(z0, F.z); z1 = Math.max(z1, F.z); }
    const M = 430; x0 -= M; x1 += M; z0 -= M; z1 += M;
    if (theme !== 'city') {
      const cell = 17, nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell), pos = [], cl = [], idx = [], c = new THREE.Color();
      const P = { coast: [0x8fd14a, 0xb9dd55, 0x6fbf45, 0xf0e2a6], desert: [0xe9a85e, 0xf3c07c, 0xd98c4a, 0xe9a85e], snow: [0xf4faff, 0xdcebf8, 0xa9bfd6, 0xd5e6f2] }[theme].map(col);
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const x = x0 + i * cell, z = z0 + j * cell, q = info(x, z), far = q.d > M + 60, h = far ? floor - 9 : height(x, z, q); pos.push(x, h, z);
        const n = fbm(x / 46, z / 46, 3), up = h - floor; c.copy(P[0]).lerp(P[1], ss(.4, .65, n)); c.lerp(P[2], ss(.55, .3, n) * .8);
        if (theme === 'coast') c.lerp(P[3], ss(5, 1.5, up)); if (theme === 'snow') c.lerp(P[2], ss(.5, .7, noise(x / 17, z / 17)) * ss(10, 50, up) * .8); if (theme === 'desert') c.lerp(P[2], ss(.5, .9, Math.abs(Math.sin(h / 5))) * .35);
        cl.push(c.r, c.g, c.b);
        if (i < nx && j < nz && !(far && q.d > M + 100)) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); G.add(m);
    }
    if (T.water) { const w = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 1600, z1 - z0 + 1600).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: T.water, shininess: 30, specular: 0x6fb0c8 })); w.position.set((x0 + x1) / 2, floor, (z0 + z1) / 2); G.add(w); }

    if (theme === 'coast') {
      const cone = new THREE.ConeGeometry(.42, 1.25, 6).translate(0, .78, 0), ball = new THREE.IcosahedronGeometry(.5, 1).translate(0, .62, 0);
      const tree = (i, o) => { const [x, z] = spot(26, 250), h = height(x, z); if (h < floor + 6 || fbm(x / 60 + 5, z / 60, 2) < .42) return false; const s = 6 + R() * 6; o.position.set(x, h - .5, z); o.scale.set(s, s * (.9 + R() * .4), s); return col(0x3f9a4a).lerp(col(0x7cc24d), R()); };
      inst(cone, L(0xffffff), 1100 * many, tree); inst(ball, L(0xffffff), 700 * many, tree);
      const house = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), roof = new THREE.ConeGeometry(.86, .6, 4).rotateY(Math.PI / 4).translate(0, 1.3, 0), H = [];
      for (let i = 0; i < 900 * many && H.length < 90 * many; i++) { const [x, z] = spot(40, 260), h = height(x, z); if (h > floor + 2 && h < floor + 15) H.push([x, h, z, R() * 3, 7 + R() * 5]); }
      const put = (i, o) => { const [x, y, z, r, s] = H[i]; o.position.set(x, y - .5, z); o.rotation.y = r; o.scale.set(s, s * .8, s * 1.2); };
      if (H.length) { inst(house, L(0xfffaf0), H.length, put); inst(roof, L(0xffffff), H.length, (i, o) => { put(i, o); return col([0xe8735a, 0x5aa6d8, 0xf0b94a][i % 3]); }); }
      ribbon(0xc9ced2, 7, 64);
    }
    if (theme === 'desert') {
      const blob = (n, seg) => { const g = new THREE.CylinderGeometry(.74, 1, 1, seg, 7).translate(0, .5, 0), p = g.attributes.position, c = [], A = [0xc4562e, 0xe08a4c, 0xb04a2a, 0xeaa468].map(col); for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i)), k = r > .01 ? 1 + (noise(Math.cos(a) * 2 + n * 9 + 5, Math.sin(a) * 2 + y * 1.5 + 5) - .5) * .5 : 1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); const q = A[Math.floor(y * 7.01) % 4]; c.push(q.r, q.g, q.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
      for (let v = 0; v < 3; v++) inst(blob(v, 11), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 34 * many, (i, o) => { const [x, z] = spot(70, 300), q = info(x, z), w = 14 + R() * 26; if (q.d < w + 34) return false; const y = height(x, z, q) - 6, h = Math.min(30 + R() * 110, q.F.y - y + 30 + q.d * .15); o.position.set(x, y, z); o.scale.set(w, h, w * (.7 + R() * .6)); o.rotation.y = R() * 6; });
      const cg = merge([[new THREE.CylinderGeometry(.16, .18, 1.4, 7), 0, .7, 0], [new THREE.CylinderGeometry(.1, .1, .5, 6).rotateZ(Math.PI / 2), .3, .65, 0], [new THREE.CylinderGeometry(.1, .1, .5, 6), .52, .88, 0], [new THREE.CylinderGeometry(.1, .1, .4, 6).rotateZ(Math.PI / 2), -.28, .45, 0], [new THREE.CylinderGeometry(.1, .1, .5, 6), -.46, .68, 0]]);
      inst(cg, L(0xffffff), 420 * many, (i, o) => { const [x, z] = spot(24, 200); const s = 5 + R() * 5; o.position.set(x, height(x, z) - .4, z); o.scale.setScalar(s); o.rotation.y = R() * 6; return col(0x3f9a5c).lerp(col(0x7fb35a), R()); });
      inst(new THREE.IcosahedronGeometry(1, 0), L(0xffffff), 260 * many, (i, o) => { const [x, z] = spot(20, 220), s = 1.5 + R() * 5; o.position.set(x, height(x, z), z); o.scale.set(s, s * .7, s); o.rotation.set(R() * 3, R() * 3, 0); return col(0xd8804c).lerp(col(0xf0b47a), R()); });
      ribbon(0x8d7a6c, 7, 58);
    }
    if (theme === 'snow') {
      const pine = merge([[new THREE.ConeGeometry(.5, .8, 7), 0, .6, 0, 0x3a7f78], [new THREE.ConeGeometry(.4, .7, 7), 0, 1.0, 0, 0x5f9f9a], [new THREE.ConeGeometry(.28, .6, 7), 0, 1.4, 0, 0xf4fbff]]);
      inst(pine, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 1300 * many, (i, o) => { const [x, z] = spot(26, 250), h = height(x, z); if (h < floor + 5 || fbm(x / 60 + 5, z / 60, 2) < .4) return false; const s = 6 + R() * 6; o.position.set(x, h - .5, z); o.scale.setScalar(s); });
      inst(new THREE.CylinderGeometry(1, 1.1, 1, 7), L(0xffffff), 260 * many, (i, o) => { const [x, z] = spot(10, 260); if (height(x, z) > floor - 3) return false; const s = 4 + R() * 16; o.position.set(x, floor + .3, z); o.scale.set(s, 1.6 + R() * 1.5, s * (.6 + R() * .6)); o.rotation.y = R() * 6; return col(0xffffff).lerp(col(0xbfe4f7), R()); });
      inst(new THREE.ConeGeometry(1, 1, 5).translate(0, .4, 0), L(0xffffff), 40 * many, (i, o) => { const [x, z] = spot(50, 280); if (height(x, z) > floor - 3) return false; const s = 10 + R() * 18; o.position.set(x, floor, z); o.scale.set(s, s * (.8 + R() * .9), s * .8); o.rotation.set((R() - .5) * .3, R() * 6, (R() - .5) * .3); return col(0xe8f6ff).lerp(col(0x9fd4f2), R()); });
    }
    if (theme === 'city') {
      const win = tex(canvas(128, 256, (g, w, h) => { g.fillStyle = '#2a1c58'; g.fillRect(0, 0, w, h); const q = rng(99); for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { const r = q(); g.fillStyle = r < .38 ? '#3a2a70' : r < .6 ? '#ffd98a' : r < .74 ? '#ff8ad0' : r < .88 ? '#7fe9ff' : '#fff3d6'; g.globalAlpha = r < .38 ? 1 : .55 + q() * .45; g.fillRect(x * 16 + 3, y * 16 + 3, 10, 9); g.globalAlpha = 1; } }));
      const pos = [], uv = [], cl = [], idx = [], neon = [0xff4fb0, 0x38e1ff, 0xb78bff, 0xffd24a].map(col);
      const quad = (a, b, c, d, u, v, k) => { const n = pos.length / 3; pos.push(...a, ...b, ...c, ...d); uv.push(0, 0, u, 0, u, v, 0, v); for (let i = 0; i < 4; i++) cl.push(k.r, k.g, k.b); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
      const boxes = [], tint = new THREE.Color();
      for (let i = 0; i < 640 * many; i++) {
        const [x, z] = spot(38, 330), q = info(x, z), w = 12 + R() * 18, d = 12 + R() * 18; if (q.d < Math.max(w, d) * .75 + 26) continue;
        const top = Math.min(q.F.y - 30 + R() * 50 + Math.max(0, q.d - 60) * .35, floor + 190), h = top - floor; if (h < 15) continue; tint.setHSL(.72 + R() * .12, .4, .55 + R() * .3);
        const X = x - w / 2, Z = z - d / 2, a = floor, b = top, U = w / 20, W = d / 20, V = h / 40;
        quad([X, a, Z + d], [X + w, a, Z + d], [X + w, b, Z + d], [X, b, Z + d], U, V, tint); quad([X + w, a, Z], [X, a, Z], [X, b, Z], [X + w, b, Z], U, V, tint); quad([X + w, a, Z + d], [X + w, a, Z], [X + w, b, Z], [X + w, b, Z + d], W, V, tint); quad([X, a, Z], [X, a, Z + d], [X, b, Z + d], [X, b, Z], W, V, tint);
        boxes.push([x, b, z, w, d, neon[i % 4]]);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx);
      G.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: win, vertexColors: true })));
      const unit = new THREE.BoxGeometry(1, 1, 1);
      inst(unit, new THREE.MeshBasicMaterial({ color: 0xffffff }), boxes.length, (i, o) => { const [x, y, z, w, d, n] = boxes[i]; o.position.set(x, y + .4, z); o.scale.set(w + .8, 1.1, d + .8); return n; });
      inst(unit, new THREE.MeshBasicMaterial({ color: 0x2b1a5c }), boxes.length, (i, o) => { const [x, y, z, w, d] = boxes[i]; o.position.set(x, y + .9, z); o.scale.set(w - .6, 1.2, d - .6); });
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 1200, z1 - z0 + 1200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2c1a5e })); fl.position.set((x0 + x1) / 2, floor, (z0 + z1) / 2); G.add(fl);
      for (const [c, off] of [[0xff6ad0, 34], [0x49e3ff, -40]]) ribbon(c, 5, off, true);
    }
  }
  if (track.land) country({ theme, T, track, G, R, inst, merge, many, mat: L, texture: (w, h, f) => tex(canvas(w, h, f)) });
  if (theme === 'space') {
    for (let v = 0; v < 3; v++) {
      const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .72 + noise(x * 1.6 + v * 7 + 9, y * 1.6 + z * 1.3 + 9) * .62; p.setXYZ(i, x * k, y * k * .85, z * k); } g.computeVertexNormals();
      inst(g, L(0xffffff), 150 * many, (i, o) => { const F = S[Math.floor(R() * S.length)], a = R() * 6.28, d = 20 + R() * R() * 190, s = 1 + R() * R() * 9; if (d < s + (F.s < 260 ? 45 : 17)) return false; o.position.set(F.x + F.r[0] * Math.cos(a) * d, F.y + Math.sin(a) * d * .8 - 4, F.z + F.r[2] * Math.cos(a) * d); o.scale.setScalar(s); o.rotation.set(R() * 6, R() * 6, R() * 6); return col(0xe9e6f2).lerp(col([0xf0c6e4, 0xbfc9f2, 0xd9d4de][i % 3]), R()); });
    }
    const kinds = [[60, 90, 0xff9a62, 0xffd9a0], [40, 120, 0x5ad1c8, 0], [90, 110, 0xb77bff, 0xffc4f0]], n = Math.max(3, Math.round(S.length / 1400));
    for (let i = 0; i < n; i++) {
      const F = S[Math.round(i / (n - 1) * (S.length - 1))], sx = i % 2 ? 330 : -300, [y, r, c, rc] = kinds[i % 3];
      const p = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), new THREE.MeshLambertMaterial({ color: c, fog: false })); G.add(p);
      for (let out = sx, k = 0; k < 40; k++, out += Math.sign(sx) * 25) { p.position.set(F.x + F.r[0] * out + F.f[0] * 480, F.y + y, F.z + F.r[2] * out + F.f[2] * 480); if (!coarse.some(q => Math.hypot(q.x - p.position.x, q.y - p.position.y, q.z - p.position.z) < r * (rc ? 1.95 : 1) + 130)) break; } // never in the way of the road
      if (rc) { const q = new THREE.Mesh(new THREE.RingGeometry(r * 1.35, r * 1.95, 48), new THREE.MeshBasicMaterial({ color: rc, side: THREE.DoubleSide, transparent: true, opacity: .65, fog: false })); q.position.copy(p.position); q.rotation.set(1.25, .35, 0); G.add(q); }
    }
  }

  function merge(list) { // [[geometry, x, y, z, colour?], ...]
    const pos = [], nor = [], cl = [], c = new THREE.Color(0xffffff);
    for (const [g0, x, y, z, k] of list) { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal; c.set(k ?? 0xffffff); for (let i = 0; i < p.count; i++) { pos.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); nor.push(n.getX(i), n.getY(i), n.getZ(i)); cl.push(c.r, c.g, c.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); return g;
  }
  function ribbon(color, w, off, glow) { // a little road draped over the ground below
    const pos = [], idx = []; let n = 0;
    for (let i = 0; i < S.length; i += 5) { const F = S[i], o = off + Math.sin(i / 90) * 30, c = [F.x + F.r[0] * o, F.z + F.r[2] * o]; let y = -1e9; if (glow) y = floor + 1; else for (const k of [-1, 0, 1]) y = Math.max(y, height(c[0] + F.r[0] * k * 8, c[1] + F.r[2] * k * 8) + 1.2); if (T.water) y = Math.max(y, floor + 3); for (const s of [-1, 1]) pos.push(c[0] + F.r[0] * s * w / 2, y, c[1] + F.r[2] * s * w / 2); if (n) idx.push(2 * n - 2, 2 * n - 1, 2 * n + 1, 2 * n - 2, 2 * n + 1, 2 * n); n++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    G.add(new THREE.Mesh(g, glow ? new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })));
  }

  if (land && theme !== 'city') { // the track's shadow on the land and sea far below
    const pos = [], idx = [], kx = .42, kz = .34; let last = -9;
    for (let i = 0; i < S.length; i += 3) {
      const F = S[i]; if (!F.solid) continue; const w = (F.w || 7) / 2 + 2.2, n = pos.length / 3;
      for (const k of [-1, 0, 1]) { const x = F.x + F.r[0] * k * w, z = F.z + F.r[2] * k * w; let y = floor; for (let q = 0; q < 4; q++) y = Math.max(height(x - kx * (F.y - y), z - kz * (F.y - y)), floor); pos.push(x - kx * (F.y - y), y + 1.5, z - kz * (F.y - y)); }
      if (i - last <= 6 && last >= 0) idx.push(n - 3, n - 2, n, n, n - 2, n + 1, n - 2, n - 1, n + 1, n + 1, n - 1, n + 2); last = i;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: theme === 'snow' ? 0x3a5a86 : theme === 'desert' ? 0x5a2f1c : 0x123a2c, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); m.renderOrder = 1; G.add(m);
  }

  // birds: little flocks that sit on the track and scatter when you come by
  let birds = null;
  if (theme !== 'city' && theme !== 'space') {
    const white = new THREE.MeshLambertMaterial({ color: theme === 'desert' ? 0x6a4a3a : 0xffffff, flatShading: true, side: THREE.DoubleSide, emissive: theme === 'desert' ? 0 : 0x667788 }), N = 15;
    const body = new THREE.ConeGeometry(.16, 1.1, 5).rotateX(-Math.PI / 2), wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.28, 0, 0, .25, .75, .05, -.12, .75, .05, -.12, 0, 0, .25, .72, .05, .22, .75, .05, -.12, .72, .05, .22, 1.35, 0, .3], 3)); wg.computeVertexNormals();
    const mk = g => { const m = new THREE.InstancedMesh(g, white, N); m.frustumCulled = false; m.castShadow = true; G.add(m); return m; }, B = mk(body), W0 = mk(wg), W1 = mk(wg);
    const list = Array.from({ length: N }, () => ({ p: new THREE.Vector3(0, -9999, 0), v: new THREE.Vector3(), t: R() * 9, out: 1e9 })); let next = 0;
    const o = new THREE.Object3D(), w = new THREE.Object3D(); o.rotation.order = 'YXZ';
    birds = (dt, car) => {
      const s = car.s || 0;
      if (Math.abs(s - next) > 900 || (s < 5 && next > 250)) next = 0;
      if (s > next - 130) { // five of them sit down on the next stretch
        const at = next ? next + 10 : 66 * UNIT, i = track.indexAt(Math.min(at, track.endS)), F = S[i], k = [...list].sort((a, b) => b.out - a.out).slice(0, 5); next = Math.max(s, at) + 90 + R() * 90;
        if (F.solid) k.forEach((b, j) => { const A = S[Math.min(S.length - 1, i + Math.round(R() * 14))], q = (j / 4 - .5) * Math.min(9, (F.w || 7) * .8) + (R() - .5); b.p.set(A.x + A.r[0] * q, A.y + A.r[1] * q + .28, A.z + A.r[2] * q); b.v.set((R() - .5) * .02, 0, -.02); b.out = 0; });
      }
      list.forEach((b, i) => {
        b.t += dt; const dx = b.p.x - car.p[0], dy = b.p.y - car.p[1], dz = b.p.z - car.p[2], d = Math.hypot(dx, dy, dz);
        if (d < 15 && !b.out) { b.v.set(dx / d * 7 + (R() - .5) * 9, 5 + R() * 5, dz / d * 9 + (R() - .5) * 5); b.out = .01; } if (b.out) b.out += dt;
        b.p.addScaledVector(b.v, dt); const sp = b.v.length(), sit = !b.out; o.position.copy(b.p); o.scale.setScalar(sit ? .62 : .85); o.rotation.set(sit ? 0 : clamp(b.v.y / (sp + .1), -.6, .6), sit ? i * 1.7 : Math.atan2(-b.v.x, -b.v.z), 0); o.updateMatrix(); B.setMatrixAt(i, o.matrix);
        const f = sit ? 1.35 : Math.sin(b.t * 17) * .8; w.matrixAutoUpdate = true; w.rotation.set(0, 0, f); w.scale.set(1, 1, 1); w.updateMatrix(); W0.setMatrixAt(i, o.matrix.clone().multiply(w.matrix)); w.scale.set(-1, 1, 1); w.rotation.set(0, 0, -f); w.updateMatrix(); W1.setMatrixAt(i, o.matrix.clone().multiply(w.matrix));
      });
      for (const m of [B, W0, W1]) m.instanceMatrix.needsUpdate = true;
    };
  }

  const sun = new THREE.DirectionalLight(T.sun, T.sunI), dirV = new THREE.Vector3(.42, 1, .34).normalize();
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = c.bottom = -34; c.right = c.top = 34; c.near = 1; c.far = 160; sun.shadow.bias = -.0006; sun.shadow.normalBias = .05;
  G.add(sun, sun.target, new THREE.HemisphereLight(T.sky, T.ground, T.hemi));
  return {
    group: G, theme: T, fog: new THREE.Fog(T.fog, T.near * 1.6, T.far * 1.5),
    update(dt, camera, car, focus) {
      sky.position.copy(camera.position); const t = 68 / 2048; // snap so shadow edges don't crawl
      sun.target.position.set(Math.round(focus.x / t) * t, Math.round(focus.y / t) * t, Math.round(focus.z / t) * t); sun.position.copy(sun.target.position).addScaledVector(dirV, 80);
      near(car.s || 0); birds?.(dt, car);
    },
  };
}
// a strip of light across the road at your best distance
export function bestLine() {
  const pos = [], col4 = [], idx = [], q = (a, b, y0, y1, z0, z1, k0, k1) => { const n = pos.length / 3; pos.push(a, y0, z0, b, y0, z0, b, y1, z1, a, y1, z1); for (const k of [k0, k0, k1, k1]) col4.push(.35, .93, 1, k); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  q(-1, 1, 0, .85, 0, 0, .85, 0); q(-1, 1, .05, .05, .16, -.16, .95, .95);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col4, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; m.renderOrder = 2;
  return { mesh: m, put(track, best) { let i = track.indexAt(best); const S = track.samples; while (i > 0 && !S[i].solid) i--; const F = S[i]; m.visible = best > 5; m.matrixAutoUpdate = false; const k = Math.min(F.w || 6, 9) / 2 + .8; m.matrix.set(F.r[0] * k, F.u[0], -F.f[0], F.x, F.r[1] * k, F.u[1], -F.f[1], F.y, F.r[2] * k, F.u[2], -F.f[2], F.z, 0, 0, 0, 1); } };
}
// the flag that marks where a run ended
export function endFlag() {
  const g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 2.15, 12).translate(0, 1.075, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x777777, fog: false, depthTest: false, transparent: true })), cloth = new THREE.Mesh(new THREE.BoxGeometry(.6, .5, .05).translate(-.36, 1.87, 0), new THREE.MeshLambertMaterial({ color: 0xff1a1a, emissive: 0x900808, fog: false, depthTest: false, transparent: true }));
  cloth.renderOrder = 8; pole.renderOrder = 9; g.add(cloth, pole); // always in front: it often stands where a tunnel or wall begins
  g.visible = false; let t = 9;
  return { group: g, top: new THREE.Vector3(), plant(p, yaw) { g.position.copy(p); g.rotation.set(0, yaw, 0); g.visible = true; t = 0; this.top.copy(p).y += 2.15; }, hide() { g.visible = false; }, update(dt) { if (!g.visible) return; t += dt; const k = Math.min(1, t / .16), a = 1.9 * Math.exp(-6.5 * t) * Math.cos(t * 13); g.rotation.z = a; g.scale.setScalar(.2 + .8 * k); } };
}
export function disposeTree(g) { g.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); } o.shadow?.map?.dispose?.(); }); }
