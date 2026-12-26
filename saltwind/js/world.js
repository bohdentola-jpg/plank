// Island: loads the baked data, draws terrain, roads and sea, and answers "what is under this point?"
import * as THREE from 'three';
import { U, SIZE, CELL, N, patch, GLSL } from './gfx.js';
const HALF = SIZE / 2, clamp = THREE.MathUtils.clamp, ss = THREE.MathUtils.smoothstep;
export const LAYERS = ['grass', 'rock', 'sand', 'dirt', 'snow', 'forest', 'asphalt', 'plaster', 'bark'];

export async function pixels(url, w, h) {
  const res = await fetch(url); if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const b = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = new OffscreenCanvas(w || b.width, h || b.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0, c.width, c.height); return x.getImageData(0, 0, c.width, c.height);
}

export const LAYER_GLSL = /* glsl */`
precision highp sampler2DArray;uniform sampler2DArray uLayC,uLayN;uniform sampler2D uN,uBio;
struct Lay{vec3 c;vec3 n;};
Lay lay(float k,vec2 uv,vec2 dx,vec2 dy){Lay l;l.c=textureGrad(uLayC,vec3(uv,k),dx,dy).rgb;l.n=textureGrad(uLayN,vec3(uv,k),dx,dy).rgb;l.n.xy=l.n.xy*2.-1.;return l;}
// two offset scales, mixed by noise, so the tile never reads as a grid
Lay lay2(float k,vec2 p,float s,vec2 dx,vec2 dy){Lay a=lay(k,p/s,dx/s,dy/s);float s2=s*3.7;mat2 r=mat2(.8,.6,-.6,.8);Lay b=lay(k,r*p/s2+.37,r*dx/s2,r*dy/s2);float m=smoothstep(.3,.7,vn(p/(s*2.3)))*.55+.12;a.c=mix(a.c,b.c,m);a.n=mix(a.n,b.n,m);return a;}
void add(inout Lay o,Lay l,float w){o.c+=l.c*w;o.n+=l.n*w;}
vec3 macroTint(vec2 p){float a=vn(p/170.+3.),b=vn(p/47.+9.),c=vn(p/520.+1.);return mix(vec3(.80,.95,.72),vec3(1.32,1.16,.78),smoothstep(.25,.8,a*.45+b*.2+c*.35))*(.86+.28*b);}
vec4 nrmAt(vec2 p){return texture2D(uN,p/${SIZE}.+.5+${.5 / N});}
`;

export class World {
  async load(base, tick) {
    const im = await pixels(base + 'height.png'), d = im.data, H = this.H = new Float32Array(N * N); this.meta = await (await fetch(base + 'world.json')).json();
    const { hmin, hmax } = this.meta, k = (hmax - hmin) / 65535, D = new Uint8Array(N * N);
    for (let i = 0, j = 0; i < H.length; i++, j += 4) { H[i] = hmin + (d[j] * 256 + d[j + 1]) * k; D[i] = d[j + 2]; }
    tick(.2); const bi = await pixels(base + 'biome.png'), B = this.B = bi.data, nb = N / 2, T = new Uint8Array(N * N * 4);
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const i = z * N + x, a = H[z * N + Math.max(0, x - 1)], b = H[z * N + Math.min(N - 1, x + 1)], c = H[Math.max(0, z - 1) * N + x], e = H[Math.min(N - 1, z + 1) * N + x], nx = (a - b) / (2 * CELL), nz = (c - e) / (2 * CELL), l = 1 / Math.sqrt(nx * nx + nz * nz + 1); T[i * 4] = (nx * l * .5 + .5) * 255; T[i * 4 + 1] = (nz * l * .5 + .5) * 255; T[i * 4 + 2] = B[((z >> 1) * nb + (x >> 1)) * 4 + 2]; T[i * 4 + 3] = D[i]; }
    this.D = D; const tex = (data, n, f, t, lin) => { const q = new THREE.DataTexture(data, n, n, f, t); q.minFilter = lin ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter; q.magFilter = lin ? THREE.LinearFilter : THREE.NearestFilter; q.generateMipmaps = lin; q.anisotropy = lin ? 4 : 1; q.needsUpdate = true; return q; };
    U.uH.value = tex(H, N, THREE.RedFormat, THREE.FloatType, false); U.uN.value = tex(T, N, THREE.RGBAFormat, THREE.UnsignedByteType, true); U.uBio.value = tex(new Uint8Array(B.buffer), nb, THREE.RGBAFormat, THREE.UnsignedByteType, true);
    tick(.35); const S = 1024, n = LAYERS.length, C = new Uint8Array(S * S * 4 * n), M = new Uint8Array(S * S * 4 * n); let done = 0;
    await Promise.all(LAYERS.flatMap((l, i) => [['c', C], ['n', M]].map(async ([s, o]) => { o.set((await pixels(`${base}${l}_${s}.webp`)).data, i * S * S * 4); tick(.35 + .55 * ++done / (n * 2)); })));
    const arr = (data, srgb) => { const t = new THREE.DataArrayTexture(data, S, S, n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; t.needsUpdate = true; return t; };
    U.uLayC.value = arr(C, true); U.uLayN.value = arr(M, false); this.indexRoads();
  }
  height(x, z) { const u = clamp(x / CELL + N / 2, 0, N - 1.001), v = clamp(z / CELL + N / 2, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, H = this.H, k = j * N + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + N] * (1 - a) + H[k + N + 1] * a) * b; }
  biome(x, z, c) { const n = N / 2, i = clamp((x / 5 + n / 2) | 0, 0, n - 1), j = clamp((z / 5 + n / 2) | 0, 0, n - 1); return this.B[(j * n + i) * 4 + c] / 255; }
  roadGap(x, z) { const i = clamp(Math.round(x / CELL + N / 2), 0, N - 1), j = clamp(Math.round(z / CELL + N / 2), 0, N - 1); return this.D[j * N + i] / 4 - 8; }
  slope(x, z) { const e = 2.5; return Math.hypot(this.height(x + e, z) - this.height(x - e, z), this.height(x, z + e) - this.height(x, z - e)) / (2 * e); }

  indexRoads() {
    this.hc = 24; this.hg = Math.ceil(SIZE / this.hc); const cells = this.cells = new Map(); this.roads = this.meta.roads;
    this.roads.forEach((r, ri) => {
      const p = r.p, n = r.n = p.length / 4; r.i = ri; r.len = 0; r.s = new Float32Array(n + 1); r.tx = new Float32Array(n); r.tz = new Float32Array(n); r.k = new Float32Array(n);
      const m = r.closed ? n : n - 1; r.segs = m;
      for (let i = 0; i < m; i++) { const j = (i + 1) % n, dx = p[j * 4] - p[i * 4], dz = p[j * 4 + 2] - p[i * 4 + 2], L = Math.hypot(dx, dz); r.s[i + 1] = r.len += L;
        const pad = r.w / 2 + 3, x0 = Math.floor((Math.min(p[i * 4], p[j * 4]) - pad + HALF) / this.hc), x1 = Math.floor((Math.max(p[i * 4], p[j * 4]) + pad + HALF) / this.hc), z0 = Math.floor((Math.min(p[i * 4 + 2], p[j * 4 + 2]) - pad + HALF) / this.hc), z1 = Math.floor((Math.max(p[i * 4 + 2], p[j * 4 + 2]) + pad + HALF) / this.hc);
        for (let a = z0; a <= z1; a++) for (let b = x0; b <= x1; b++) { const k = a * this.hg + b; (cells.get(k) || cells.set(k, []).get(k)).push(ri, i); } }
      for (let i = 0; i < n; i++) { const a = r.closed ? (i + n - 1) % n : Math.max(0, i - 1), b = r.closed ? (i + 1) % n : Math.min(n - 1, i + 1), dx = p[b * 4] - p[a * 4], dz = p[b * 4 + 2] - p[a * 4 + 2], L = Math.hypot(dx, dz); r.tx[i] = dx / L; r.tz[i] = dz / L; }
      for (let i = 0; i < n; i++) { const a = r.closed ? (i + n - 1) % n : Math.max(0, i - 1), b = r.closed ? (i + 1) % n : Math.min(n - 1, i + 1); r.k[i] = (r.tx[a] * r.tz[b] - r.tz[a] * r.tx[b]) / 8; }
    });
    this.q = { road: -1, i: 0, t: 0, lat: 0, e: 99, y: 0, bank: 0, s: 0 };
  }
  /** nearest road under a point; fills and returns a shared record. `skip` ignores one road. */
  road(x, z, q = this.q, skip = -1) {
    q.road = -1; q.e = 99; const c = this.cells.get(Math.floor((z + HALF) / this.hc) * this.hg + Math.floor((x + HALF) / this.hc)); if (!c) return q;
    for (let u = 0; u < c.length; u += 2) { const ri = c[u]; if (ri === skip) continue; const r = this.roads[ri], p = r.p, i = c[u + 1], j = (i + 1) % r.n, ax = p[i * 4], az = p[i * 4 + 2], ex = p[j * 4] - ax, ez = p[j * 4 + 2] - az, L2 = ex * ex + ez * ez, t = clamp(((x - ax) * ex + (z - az) * ez) / L2, 0, 1), dx = x - ax - ex * t, dz = z - az - ez * t, e = Math.hypot(dx, dz) - r.w / 2;
      if (e < q.e) { const L = Math.sqrt(L2), lat = (dx * -ez + dz * ex) / L; q.road = ri; q.i = i; q.t = t; q.lat = lat; q.e = e; q.bank = p[i * 4 + 3] + (p[j * 4 + 3] - p[i * 4 + 3]) * t; q.y = p[i * 4 + 1] + (p[j * 4 + 1] - p[i * 4 + 1]) * t + lat * q.bank; q.s = r.s[i] + L * t; } }
    return q;
  }
  /** driving surface height; writes the ground kind (0 tarmac, 1 gravel, 2 grass, 3 sand, 4 snow, 5 rock) to this.kind */
  ground(x, z) {
    const h = this.height(x, z), q = this.road(x, z); this.kind = h < 4.5 ? 3 : h > 440 ? 4 : 2;
    if (q.road < 0 || q.e > 2.5) return h; const k = this.roads[q.road].kind; if (q.e < .2) this.kind = k === 1 ? 1 : 0; else if (this.kind === 2) this.kind = 1;
    return q.e < 0 ? q.y : q.y + (h - q.y) * ss(q.e, 0, 2.5);
  }
  at(road, s, lat, out) { // point along a road by distance
    const r = this.roads[road]; if (r.closed) s = ((s % r.len) + r.len) % r.len; else s = clamp(s, 0, r.len - .01); let a = 0, b = r.segs; while (b - a > 1) { const m = (a + b) >> 1; r.s[m] <= s ? a = m : b = m; } const j = (a + 1) % r.n, t = (s - r.s[a]) / (r.s[a + 1] - r.s[a]), p = r.p, L = (o) => p[a * 4 + o] + (p[j * 4 + o] - p[a * 4 + o]) * t, tx = r.tx[a] + (r.tx[j] - r.tx[a]) * t, tz = r.tz[a] + (r.tz[j] - r.tz[a]) * t;
    out.x = L(0) - tz * lat; out.z = L(2) + tx * lat; out.y = L(1) + lat * L(3); out.tx = tx; out.tz = tz; out.k = r.k[a] + (r.k[j] - r.k[a]) * t; out.i = a; return out;
  }

  build(scene, q) { this.group = new THREE.Group(); scene.add(this.group); this.buildTerrain(); this.buildRoads(); this.buildSea(); }
  buildTerrain() {
    const M = 128, h = M / 2, P = new Float32Array((M + 1) * (M + 1) * 3); let o = 0; for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { P[o++] = i - h; P[o++] = 0; P[o++] = j - h; }
    const pos = new THREE.BufferAttribute(P, 3), nor = new THREE.BufferAttribute(new Float32Array(P.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3);
    const geo = (hx, hz) => { const I = []; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { if (hx >= 0 && i >= h / 2 + hx && i < h / 2 + hx + h && j >= h / 2 + hz && j < h / 2 + hz + h) continue; const a = j * (M + 1) + i, b = a + 1, c = a + M + 1, d = c + 1; I.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1)); return g; };
    const full = geo(-1), rings = [geo(0, 0), geo(1, 0), geo(0, 1), geo(1, 1)];
    const mk = (lv) => patch(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), {
      uniforms: { uLv: { value: lv } },
      vertPars: `precision highp sampler2D;uniform sampler2D uH;uniform vec3 uLv;float hf(ivec2 i){return texelFetch(uH,clamp(i,ivec2(0),ivec2(${N - 1})),0).r;}`,
      vert: `{float s=uLv.x;vec2 w=position.xz*s+uLv.yz;ivec2 st=ivec2(int(s/${CELL}+.5)),i=ivec2(round(w/${CELL}))+${N / 2};float h=hf(i);
        vec2 e=abs(position.xz)/${h}.;float m=smoothstep(.72,.97,max(e.x,e.y));ivec2 od=(ivec2(position.xz+${h}.5))&1;
        if(m>0.&&(od.x+od.y)>0){ivec2 k=od*st;k.y=od.x==1&&od.y==1?-k.y:k.y;h=mix(h,.5*(hf(i-k)+hf(i+k)),m);}
        transformed=vec3(w.x,h,w.y);}`,
      fragPars: LAYER_GLSL + 'vec3 gN;float gR;float gAO;',
      color: `{vec2 p=vWP.xz,dx=dFdx(p),dy=dFdy(p);vec4 nt=nrmAt(p);vec3 n;n.xz=nt.xy*2.-1.;n.y=sqrt(max(.02,1.-dot(n.xz,n.xz)));float rd=nt.w*63.75-8.;vec4 bio=texture2D(uBio,p/${SIZE}.+.5);gAO=nt.z;
        float ns=fbm3(p/23.),nb=fbm3(p/130.+5.),h=vWP.y,sl=1.-n.y;
        float wr=smoothstep(.13,.25,sl+(ns-.5)*.12),wsn=smoothstep(395.,455.,h+(nb-.5)*110.+(ns-.5)*30.)*smoothstep(.42,.22,sl+(ns-.5)*.15);
        float wsa=smoothstep(6.4,3.2,h+(ns-.5)*3.4)*(1.-wr),wf=smoothstep(.30,.62,bio.r+(ns-.5)*.35)*(1.-wr);
        float wd=clamp(smoothstep(.55,1.,bio.g+(ns-.5)*.6)*.6+smoothstep(2.6,.2,rd+(ns-.5)*3.2)*step(.0,h),0.,1.)*(1.-wr)*(1.-wsa);
        wd=max(wd,smoothstep(.06,.14,sl+(ns-.5)*.1)*.55*(1.-wr));
        wr*=1.-wsn;wsa*=1.-wsn;wf*=(1.-wsn)*(1.-wsa)*(1.-wd);wd*=1.-wsn;float wg=max(0.,1.-wr-wsa-wf-wd-wsn);float tot=wr+wsa+wf+wd+wsn+wg;
        Lay o;o.c=vec3(0);o.n=vec3(0);vec3 mt=macroTint(p);
        if(wg>.01){Lay l=lay2(0.,p,3.1,dx,dy);float dd=clamp(length(vWP-cameraPosition)/260.,0.,1.);l.c*=mt*mix(1.,.92,dd);add(o,l,wg);}
        if(wf>.01){Lay l=lay2(5.,p,3.6,dx,dy);l.c*=.8;add(o,l,wf);}
        if(wsa>.01){Lay l=lay2(2.,p,4.2,dx,dy);l.c*=mix(vec3(.55,.52,.5),vec3(1),smoothstep(.15,1.5,h));add(o,l,wsa);}
        if(wd>.01)add(o,lay2(3.,p,3.3,dx,dy),wd);
        if(wsn>.01)add(o,lay2(4.,p,6.,dx,dy),wsn);
        if(wr>.01){vec3 b=abs(n);vec2 a=b.x>b.z?vWP.zy:vWP.xy;vec2 ax=dFdx(a),ay=dFdy(a);Lay l=lay2(1.,a,11.,ax,ay),l2=lay2(1.,p,11.,dx,dy);float k=smoothstep(.55,.8,b.y);l.c=mix(l.c,l2.c,k);l.n=mix(l.n,l2.n,k);
          vec2 aB=a*.21+3.;Lay lb=lay(1.,aB/11.,ax*.21/11.,ay*.21/11.);l.c=l.c*(.45+lb.c*3.2);l.n.xy+=lb.n.xy*1.3;float str=vn(vec2(h*.11+ns*2.,3.))*.5+vn(vec2(h*.43+ns*1.5,9.))*.3;l.c*=(.62+str*.9)*mix(vec3(1.),vec3(1.12,.98,.86),nb);l.n*=vec3(1.5,1.5,1.);add(o,l,wr);}
        o.c/=tot;o.n/=tot;
        {float tw=smoothstep(300.,215.,length(p-vec2(1420.,420.))+(nb-.5)*90.)*smoothstep(9.,5.5,rd+(ns-.5)*5.)*(1.-wr)*(1.-wsa);if(tw>.01){vec2 g=p*2.6;g.x+=.5*mod(floor(g.y),2.);vec2 id=floor(g),f=abs(fract(g)-.5);float far=clamp(length(vWP-cameraPosition)/45.,0.,1.),j=smoothstep(.40,.47,max(f.x,f.y))*(1.-far),v=h21(id);Lay l=lay2(6.,p,1.7,dx,dy);vec3 c=mix(vec3(.30,.275,.235),vec3(.24,.225,.205),mix(v,.5,far))*(.72+l.c*2.4);c=mix(c,vec3(.075,.08,.045),j*.8);o.c=mix(o.c,c,tw);o.n=mix(o.n,vec3(l.n.xy*.5+(v-.5)*.10*(1.-far),.78),tw);}}
        diffuseColor.rgb=o.c;gR=o.n.z;
        float fade=1./(1.+length(vWP-cameraPosition)*.0016);gN=normalize(n+vec3(o.n.x,0.,o.n.y)*.95*fade);
        diffuseColor.rgb*=mix(1.,.62,wf*smoothstep(.3,.9,bio.r));
        float wt=uWet*(1.-wsn);float pd=smoothstep(.62,.72,fbm3(p/3.7)+n.y*.1-.1)*step(sl,.02);diffuseColor.rgb*=1.-.42*wt;gR=mix(gR,mix(.55,.08,pd*wd),wt*.8);
        float shore=smoothstep(1.4,.2,h);gR=mix(gR,.25,shore);}`,
      rough: 'roughnessFactor=gR;', normal: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);', ao: 'gAO*mix(1.,.55,smoothstep(.4,.9,texture2D(uBio,vWP.xz/5120.+.5).r))',
    });
    this.lv = []; for (let k = 0; k < 6; k++) { const v = new THREE.Vector3(CELL * 2 ** k, 0, 0), m = new THREE.Mesh(k ? rings[0] : full, mk(v)); m.frustumCulled = false; m.receiveShadow = true; m.userData = { v, rings, k }; m.layers.enable(1); m.renderOrder = 2 + k; this.group.add(m); this.lv.push(m); }
  }
  update(cam) {
    let ix = 0, iz = 0; for (const m of this.lv) { const { v, k, rings } = m.userData, g = v.x * 2, x = Math.floor(cam.x / g) * g, z = Math.floor(cam.z / g) * g; v.y = x; v.z = z; if (k) m.geometry = rings[(ix - x > .5 * v.x ? 1 : 0) + (iz - z > .5 * v.x ? 2 : 0)]; ix = x; iz = z; }
    this.sea.position.set(cam.x, 0, cam.z);
  }
  buildRoads() {
    const mat = this.roadMat = patch(new THREE.MeshStandardMaterial({ roughness: 1 }), {
      vertPars: 'attribute vec4 aux;varying vec4 vA;varying vec2 vR;', vert: 'vA=aux;vR=uv;',
      proj: 'mvPosition.xyz*=1.-.0035-aux.w*.00012;mvPosition.xyz-=normalize(mvPosition.xyz)*(.02+aux.w*.002);gl_Position=projectionMatrix*mvPosition;',
      fragPars: LAYER_GLSL + 'varying vec4 vA;varying vec2 vR;vec3 gN;float gR;float gPd;float ln(float x,float w){float a=fwidth(x)*.75+.001;return smoothstep(w+a,w-a,abs(x))*min(1.,w/a+.15);}',
      color: `{vec2 p=vWP.xz,dx=dFdx(p),dy=dFdy(p);float hw=vA.x,lat=vR.x,al=abs(lat),dirt=step(.5,vA.y)*step(vA.y,1.5),town=step(1.5,vA.y),ns=fbm3(p/4.),nb=vn(p/31.);
        vec4 nt=nrmAt(p);vec3 n=normalize(vNormal);n=inverseTransformDirection(n,viewMatrix);Lay l;
        float ed=smoothstep(hw+.5,hw-.35,al+(ns-.5)*1.3);
        if(dirt>.5){l=lay2(3.,p,2.7,dx,dy);float rut=exp(-pow((al-.95)/.42,2.));l.c*=mix(1.12,.74,rut)*(.85+.3*nb);l.n.xy*=mix(1.3,.45,rut);l.n.z=mix(l.n.z,.7,rut);float mid=smoothstep(.5,.12,al)*smoothstep(.45,.65,ns)+(1.-ed);Lay g=lay2(0.,p,3.1,dx,dy);l.c=mix(l.c,g.c*macroTint(p),clamp(mid,0.,1.)*.8);}
        else{l=lay2(6.,p,2.4,dx,dy);float pat=smoothstep(.60,.63,vn(vec2(vR.y/9.,floor(lat/2.7)*7.)))*step(.5,vn(vec2(vR.y/23.,5.)));l.c*=mix(1.,.72,pat)*(.82+.36*nb);
          float ln_=hw>9.?0.:abs(al-hw*.5);float tr=exp(-pow((ln_-.82)/.34,2.));l.c*=1.-.16*tr;l.n.z-=.07*tr;l.n.xy*=1.-.4*tr;
          float oil=exp(-pow(ln_/.35,2.));l.c*=1.-.13*oil*step(hw,9.);
          float wear=smoothstep(.22,.5,ns*.6+vn(p*5.)*.4)*.55+.42,mk=0.;
          if(town<.5)mk=ln(al-(hw-.38),.065);
          float ds=mod(vR.y,9.),dash=smoothstep(0.,.06,ds)*smoothstep(3.06,3.,ds);float cur=smoothstep(.007,.011,vA.z<0.?0.:fract(vA.z)*.1);
          if(hw>9.){mk=max(mk,ln(lat,.18)*smoothstep(0.,.06,mod(vR.y,14.))*smoothstep(8.06,8.,mod(vR.y,14.)));}
          else mk=max(mk,mix(ln(lat,.06)*dash,max(ln(lat-.12,.05),ln(lat+.12,.05)),cur));
          mk*=step(0.,vA.z)*wear;l.c=mix(l.c,vec3(.74,.73,.68),mk);l.n.z=mix(l.n.z,.5,mk*.7);
          float dirtE=1.-ed;Lay g=lay2(3.,p,2.7,dx,dy);l.c=mix(l.c,g.c,dirtE);l.n=mix(l.n,g.n,dirtE);}
        float pud=smoothstep(.52,.66,fbm3(p/5.5+20.)+.10*exp(-pow((al-hw*.5)/1.3,2.))-.06*vn(p*1.7));gPd=pud*uWet;
        l.c*=1.-uWet*mix(.38,.55,pud);l.n.z=mix(l.n.z,mix(.30,.03,pud),uWet);l.n.xy*=1.-gPd*.97;
        if(gPd>.1&&uRain>.1){vec2 g=p*3.;vec2 i=floor(g),r=h22(i);float ph=fract(uTime*1.6+r.x*9.);vec2 f=fract(g)-.3-.4*r;float d=length(f);l.n.xy+=normalize(f+1e-4)*sin((d-ph*.5)*40.)*smoothstep(.12,.0,abs(d-ph*.45))*(1.-ph)*.35*uRain;}
        float fade=1./(1.+length(vWP-cameraPosition)*.012);gN=normalize(n+vec3(l.n.x,0.,l.n.y)*.8*fade);diffuseColor.rgb=l.c;gR=clamp(l.n.z,.02,1.);diffuseColor.a=1.;}`,
      rough: 'roughnessFactor=gR;', normal: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);', cube: true, cubeW: '.9*gPd*up*smoothstep(90.,30.,length(vWP-uCar.xyz))', ao: 'nrmAt(vWP.xz).z',
    });
    mat.onBeforeCompile = ((f) => (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('varying vec4 vA;', 'uniform vec4 uCar;varying vec4 vA;'); })(mat.onBeforeCompile);
    const q = {}, CH = 64; for (const r of this.roads) for (let c = 0; c < r.segs; c += CH) {
      const m = Math.min(CH, r.segs - c), P = [], Nn = [], Uv = [], A = [], I = [], hw = r.w / 2, off = [-hw - 1.3, -hw, -hw * .5, 0, hw * .5, hw, hw + 1.3], nv = off.length;
      for (let i = 0; i <= m; i++) { const k = (c + i) % r.n, p = r.p, x = p[k * 4], y = p[k * 4 + 1], z = p[k * 4 + 2], b = p[k * 4 + 3], tx = r.tx[k], tz = r.tz[k]; this.road(x, z, q, r.i); const other = q.road >= 0 && q.e < 1.5 && (this.roads[q.road].kind !== 1 || r.kind === 1);
        const kj = r.closed ? (k + 1) % r.n : Math.min(r.n - 1, k + 1), kg = r.closed ? (k + r.n - 1) % r.n : Math.max(0, k - 1), g = (p[kj * 4 + 1] - p[kg * 4 + 1]) / 8;
        for (const o of off) { const ed = Math.abs(o) > hw; P.push(x - tz * o, y + o * b - (ed ? .42 : 0), z + tx * o); const n = new THREE.Vector3(-tx * g + tz * b, 1, -tz * g - tx * b).normalize(); Nn.push(n.x, n.y, n.z); Uv.push(o, r.s[c + i]); A.push(hw, r.kind, other ? -1 : Math.min(.99, Math.abs(r.k[k]) * 10), r.i); } }
      for (let i = 0; i < m; i++) for (let j = 0; j < nv - 1; j++) { const a = i * nv + j; I.push(a, a + 1, a + nv, a + 1, a + nv + 1, a + nv); }
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); ge.setAttribute('aux', new THREE.Float32BufferAttribute(A, 4)); ge.setIndex(I);
      const me = new THREE.Mesh(ge, mat); me.receiveShadow = true; me.renderOrder = 1; me.layers.enable(1); this.group.add(me);
    }
  }
  buildSea() {
    const R = 110, S = 160, P = [], I = []; for (let i = 0; i <= R; i++) { const r = i === 0 ? 0 : .8 * (Math.exp(i / R * 9.5) - 1) + i * .5; for (let j = 0; j < S; j++) { const a = (j + (i & 1) * .5) / S * Math.PI * 2; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
    for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + (j + 1) % S, c = a + S, d = b + S; I.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    this.sea = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: U, vertexShader: `uniform float uTime;varying vec3 vWP;varying vec3 vW;
      void wv(vec2 d,float l,float a,float s,vec2 p,inout vec3 o){float k=6.28318/l,f=k*(dot(d,p)-s*uTime);o.y+=a*sin(f);o.xz+=d*a*.7*cos(f);}
      void main(){vec3 w=(modelMatrix*vec4(position,1.)).xyz;float fd=1./(1.+length(position.xz)*.0016);vec3 o=vec3(0);wv(normalize(vec2(1.,.4)),46.,.30,6.,w.xz,o);wv(normalize(vec2(.6,-1.)),27.,.18,4.6,w.xz,o);wv(normalize(vec2(-.3,1.)),15.,.09,3.4,w.xz,o);wv(normalize(vec2(-1.,-.2)),9.,.05,2.8,w.xz,o);w+=o*fd;vWP=w;vW=o;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `${GLSL}precision highp sampler2D;uniform sampler2D uH,uCloudA;varying vec3 vWP;varying vec3 vW;
      float hb(vec2 p){vec2 g=clamp(p/${CELL}+${N / 2}.,0.,${N - 2}.);ivec2 i=ivec2(g);vec2 f=g-vec2(i);return mix(mix(texelFetch(uH,i,0).r,texelFetch(uH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uH,i+ivec2(0,1),0).r,texelFetch(uH,i+ivec2(1,1),0).r,f.x),f.y);}
      vec2 wn(vec2 p,float t){vec2 g=vec2(0);float a=.085;mat2 m=mat2(.8,.6,-.6,.8);float l=5.3;for(int i=0;i<5;i++){float e=.35;vec2 q=p/l+t*(.35+.12*float(i))*vec2(.7,.4);float c=vn(q);g+=a*vec2(vn(q+vec2(e,0.))-c,vn(q+vec2(0.,e))-c)/e;p=m*p;l*=.55;a*=.86;t=-t*1.12;}return g;}
      void main(){vec3 v=normalize(cameraPosition-vWP);float d=length(cameraPosition-vWP);float bed=hb(vWP.xz),dep=max(0.,vWP.y-bed);float fade=1./(1.+d*.0045);
        vec2 g=wn(vWP.xz,uTime)*fade*(1.+uRain*.7);g+=vec2(dFdx(vW.y),0.)*0.;float swell=.07*fade;g+=swell*vec2(cos(vWP.x*.14+vWP.z*.055-uTime*.8),cos(vWP.z*.2-vWP.x*.12-uTime*.9));vec3 n=normalize(vec3(-g.x,1.,-g.y));
        float nv=max(dot(n,v),.02);float F=.02+.98*pow(1.-nv,5.);F=mix(F,min(F,.62),smoothstep(300.,3000.,d));vec3 r=reflect(-v,n);r.y=abs(r.y)+.01;r=normalize(r);vec3 sk=skyRad(r);vec2 cu=vec2(fract(atan(r.z,r.x)/6.2831853),sqrt(asin(r.y)/1.5707963));vec4 cl=textureLod(uCloudA,cu,0.);sk=sk*cl.a+cl.rgb;
        // the island mirrored in the bay
        float t=6.,hit=0.;vec3 hp;for(int i=0;i<14;i++){vec3 p=vWP+r*t;if(p.y>820.)break;if(hb(p.xz)>p.y){hit=1.;hp=p;break;}t*=1.5;}
        float sh=terrShadow(vWP)*cloudShadow(vWP);vec3 key=mix(uSunE,vec3(.17,.21,.30),step(uSun.y,-.045))*mix(1.,.2,smoothstep(.62,.95,uCover));vec3 irr=key*max(uKey.y,0.)*sh*.3183+skyRad(vec3(0,1,0))*.8;
        if(hit>.5)sk=mix(sk,aerial(vec3(.05,.065,.03)*irr*2.,hp),smoothstep(0.,40.,t)*.85);
        vec3 ext=vec3(.42,.085,.062);vec3 bedc=vec3(.52,.44,.30)*(.8+.4*vn(vWP.xz*.6));float ca=pow(1.-abs(vn(vWP.xz*.9+g*9.+uTime*.35)*2.-1.),5.)*exp(-dep*.4)*sh;vec3 und=bedc*(1.+ca*1.8)*exp(-ext*dep*2.2)*irr+vec3(.004,.034,.042)*irr*(1.-exp(-ext*dep*1.1))*1.9;und+=vec3(.0,.05,.045)*irr*max(0.,vW.y)*.5;
        vec3 h=normalize(uKey+v);float nh=max(dot(n,h),0.),a=mix(.055,.16,smoothstep(20.,1500.,d));float a2=a*a;float D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.));vec3 spec=key*D*F*.25*sh;
        vec3 c=mix(und,sk,F)+min(spec,vec3(60.));
        float ph=fract(uTime*.09+vn(vWP.xz/40.));float sd=dep-(.35+.55*sin(uTime*.55+vn(vWP.xz/33.)*9.));float fo=smoothstep(1.15,.1,abs(sd))*smoothstep(.42,.72,fbm3(vWP.xz*1.4+vec2(uTime*.12,0.)))+smoothstep(.28,.0,dep)*.7;
        float crest=smoothstep(.36,.60,vW.y)*smoothstep(.55,.8,fbm3(vWP.xz*.45+uTime*.1))*.45;fo=clamp(fo+crest*fade,0.,1.);c=mix(c,vec3(.82,.86,.88)*irr*1.15,fo);
        gl_FragColor=vec4(aerial(c,vWP),1.);}` }));
    this.sea.frustumCulled = false; this.sea.renderOrder = 4; this.group.add(this.sea);
  }
}
