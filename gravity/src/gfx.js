// Renderer, bloom + grade, skies and planets.
import * as T from './three.js';
import { V, clamp } from './util.js';

const FS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export const NOISE = `
float hash1(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vnoise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
 return mix(mix(mix(hash1(i),hash1(i+vec3(1,0,0)),f.x),mix(hash1(i+vec3(0,1,0)),hash1(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash1(i+vec3(0,0,1)),hash1(i+vec3(1,0,1)),f.x),mix(hash1(i+vec3(0,1,1)),hash1(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return vnoise(p)*0.55+vnoise(p*2.03+7.1)*0.28+vnoise(p*4.1+3.7)*0.17; }`;

export class Gfx {
  constructor(holder) {
    const r = this.r = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.autoClear = true;
    holder.appendChild(r.domElement); this.holder = holder;
    this.scale = Math.min(window.devicePixelRatio || 1, 1.75); this.q = 2; this.ft = 16; this.slowT = 0;
    this.fx = { speed: 0, flash: 0, sat: 1, vig: 0.32, fade: 0, chroma: 0 };
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.qs = new T.Scene(); this.qs.add(this.quad); this.qc = new T.Camera();
    const sm = (f, u) => new T.ShaderMaterial({ vertexShader: FS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false });
    this.mBright = sm(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.0);
      for(int i=0;i<4;i++){ vec2 o=vec2(i==0||i==3?-1.0:1.0, i<2?-1.0:1.0)*px; vec3 s=min(texture2D(t,vUv+o).rgb,vec3(24.0)); c+=s/(1.0+max(s.r,max(s.g,s.b))); }
      c*=0.25; c=c/(1.0-min(max(c.r,max(c.g,c.b)),0.96)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(1.15,3.0,l),1.0); }`, { t: { value: null }, px: { value: new T.Vector2() } });
    this.mDown = sm(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=texture2D(t,vUv).rgb*4.0;
      c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb; gl_FragColor=vec4(c/8.0,1.0); }`, { t: { value: null }, px: { value: new T.Vector2() } });
    this.mUp = sm(`varying vec2 vUv; uniform sampler2D t,b; uniform vec2 px; void main(){ vec3 c=vec3(0.0);
      c+=texture2D(t,vUv+vec2(-2.0,0.0)*px).rgb+texture2D(t,vUv+vec2(2.0,0.0)*px).rgb+texture2D(t,vUv+vec2(0.0,2.0)*px).rgb+texture2D(t,vUv+vec2(0.0,-2.0)*px).rgb;
      c+=2.0*(texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb);
      gl_FragColor=vec4(texture2D(b,vUv).rgb+c/12.0*0.85,1.0); }`, { t: { value: null }, b: { value: null }, px: { value: new T.Vector2() } });
    this.mOut = sm(`varying vec2 vUv; uniform sampler2D t,b; uniform float speed,flash,sat,vig,fade,time,chroma,aspect,bloom;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 d=vUv-0.5; float r2=dot(d,d); vec3 c;
        float ca=(chroma+speed*0.4)*r2*0.03;
        if(speed>0.02){ c=vec3(0.0); for(int i=0;i<6;i++){ float k=1.0-float(i)*0.012*speed*r2*4.0; c+=texture2D(t,0.5+d*k).rgb; } c/=6.0; }
        else c=texture2D(t,vUv).rgb;
        if(ca>0.0005){ c.r=texture2D(t,0.5+d*(1.0+ca)).r; c.b=texture2D(t,0.5+d*(1.0-ca)).b; }
        c+=texture2D(b,vUv).rgb*bloom;
        if(speed>0.02){ float a=atan(d.y,d.x*aspect); float ln=h(vec2(floor(a*70.0),floor(time*24.0))); c+=smoothstep(0.93,1.0,ln)*smoothstep(0.12,0.34,r2)*speed*0.5; }
        c*=1.0-vig*smoothstep(0.1,0.62,r2);
        c=1.0-exp(-c*1.22); c=mix(c,c*c*(3.0-2.0*c),0.22); float l=dot(c,vec3(0.3,0.59,0.11)); c=mix(vec3(l),c,sat*1.06);
        c=mix(c,vec3(1.0),flash); c*=1.0-fade;
        c=mix(c*12.92,1.055*pow(max(c,vec3(0.0)),vec3(1.0/2.4))-0.055,step(0.0031308,c));
        c+=(h(vUv+fract(time))-0.5)/200.0; gl_FragColor=vec4(c,1.0); }`,
      { t: { value: null }, b: { value: null }, speed: { value: 0 }, flash: { value: 0 }, sat: { value: 1 }, vig: { value: 0.3 }, fade: { value: 0 }, time: { value: 0 }, chroma: { value: 0 }, aspect: { value: 1 }, bloom: { value: 0.42 } });
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = Math.max(2, this.holder.clientWidth || innerWidth), h = Math.max(2, this.holder.clientHeight || innerHeight);
    this.w = w; this.h = h;
    this.r.setPixelRatio(1); const W = Math.round(w * this.scale), H = Math.round(h * this.scale);
    this.r.setSize(W, H, false); this.r.domElement.style.width = w + 'px'; this.r.domElement.style.height = h + 'px';
    this.main?.dispose(); this.down?.forEach((d) => d.dispose()); this.up?.forEach((d) => d.dispose());
    const o = { type: T.HalfFloatType, magFilter: T.LinearFilter, minFilter: T.LinearFilter, generateMipmaps: false };
    this.main = new T.WebGLRenderTarget(W, H, { ...o, samples: this.q >= 1 ? 4 : 0 });
    this.down = []; this.up = [];
    let a = W, b = H; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.down.push(new T.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); if (i < 5) this.up.push(new T.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); }
    this.W = W; this.H = H;
  }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.qs, this.qc); }

  /** views: [{ scene, camera, before }] — two entries means split screen. */
  render(views, dt, time) {
    const r = this.r, n = views.length;
    r.setRenderTarget(this.main); r.autoClear = true;
    views.forEach((v, i) => {
      v.before?.();
      const x = Math.floor(this.W * i / n), w = Math.floor(this.W / n);
      this.main.viewport.set(x, 0, w, this.H); this.main.scissor.set(x, 0, w, this.H); this.main.scissorTest = n > 1;
      r.setRenderTarget(this.main);
      const a = w / this.H; if (Math.abs(v.camera.aspect - a) > 1e-3) { v.camera.aspect = a; v.camera.updateProjectionMatrix(); }
      r.render(v.scene, v.camera);
    });
    this.main.viewport.set(0, 0, this.W, this.H); this.main.scissorTest = false;
    const px = (m, t) => m.uniforms.px.value.set(1 / t.width, 1 / t.height);
    this.mBright.uniforms.t.value = this.main.texture; px(this.mBright, this.main); this.pass(this.mBright, this.down[0]);
    for (let i = 1; i < 6; i++) { this.mDown.uniforms.t.value = this.down[i - 1].texture; px(this.mDown, this.down[i - 1]); this.pass(this.mDown, this.down[i]); }
    let src = this.down[5];
    for (let i = 4; i >= 0; i--) { this.mUp.uniforms.t.value = src.texture; this.mUp.uniforms.b.value = this.down[i].texture; px(this.mUp, src); this.pass(this.mUp, this.up[i]); src = this.up[i]; }
    const u = this.mOut.uniforms; u.t.value = this.main.texture; u.b.value = this.up[0].texture; u.time.value = time % 100; u.aspect.value = this.W / this.H;
    for (const k of ['speed', 'flash', 'sat', 'vig', 'fade', 'chroma']) u[k].value = this.fx[k];
    this.pass(this.mOut, null);
    this.adapt(dt);
  }
  /** Drop quality in steps if the machine cannot hold frame rate. */
  adapt(dt) {
    if (this.noAdapt || dt <= 0 || dt > 0.4) return;
    this.ft += (dt * 1000 - this.ft) * 0.05;
    this.slowT = this.ft > 24 ? this.slowT + dt : 0;
    if (this.slowT > 2.5 && this.q > -2) {
      this.q--; this.slowT = 0; this.ft = 16;
      this.scale *= 0.78; if (this.q < 1) this.r.shadowMap.enabled = this.q >= 0; this.onQuality?.(this.q); this.resize();
    }
  }
}

/* --------------------------------------------------------------- skies */
export const SKIES = {
  sunset: { a: '#241f63', b: '#b8487c', c: '#ffab5c', g: '#6b3b5e', sun: '#ffd9a0', star: 0.35, neb: 0.25, neb1: '#ff7a9a', amb: 0.9, key: '#ffc890', keyI: 3.0, sky: '#a98be0', gnd: '#6b4a52', fog: '#e08d78' },
  neon: { a: '#0b0a26', b: '#3d1763', c: '#ff4d8d', g: '#1a0f33', sun: '#ff9ac0', star: 0.6, neb: 0.4, neb1: '#5a2fd0', amb: 0.95, key: '#c9b0ff', keyI: 2.2, sky: '#8a6cff', gnd: '#a0306a', fog: '#6a2b78' },
  candy: { a: '#16357c', b: '#3f9fc9', c: '#ffd0b8', g: '#2f6f9f', sun: '#fff0cc', star: 0.4, neb: 0.35, neb1: '#ff9fd0', amb: 1.0, key: '#fff0d0', keyI: 3.0, sky: '#9fdcff', gnd: '#6f7f9f', fog: '#8fc8e0' },
  desert: { a: '#2d52a8', b: '#e88f6a', c: '#ffe0a0', g: '#a8653f', sun: '#fff0c0', star: 0.1, neb: 0.1, neb1: '#ffb07a', amb: 0.95, key: '#ffd9a0', keyI: 3.2, sky: '#a8c0f0', gnd: '#a06a48', fog: '#f0b483' },
  void: { a: '#130a38', b: '#3b2380', c: '#c257a8', g: '#1c1050', sun: '#ffe0ff', star: 1.0, neb: 0.9, neb1: '#4f7dff', amb: 0.95, key: '#ffe6ff', keyI: 2.7, sky: '#a88cff', gnd: '#5a3f9f', fog: '#4a2f8a' },
  aurora: { a: '#041230', b: '#0c3a63', c: '#79c6e2', g: '#0f2f4f', sun: '#e8f8ff', star: 0.9, neb: 0.2, neb1: '#2fd0a0', amb: 1.0, key: '#dff0ff', keyI: 2.4, sky: '#8fc8ff', gnd: '#5f86a8', fog: '#7fb6d0', aurora: 1 },
  blackhole: { a: '#0a0616', b: '#22102e', c: '#5a1f2a', g: '#160a18', sun: '#ffb070', star: 1.0, neb: 0.5, neb1: '#ff5a2a', amb: 0.8, key: '#ffcfa0', keyI: 2.8, sky: '#c07a90', gnd: '#7a3020', fog: '#30141f' },
  black: { a: '#04050b', b: '#070912', c: '#0a0d18', g: '#04050a', sun: '#000000', star: 0, neb: 0, neb1: '#000000', amb: 0.55, key: '#ffe2c0', keyI: 1.5, sky: '#8c92b8', gnd: '#5a4a4a', fog: '#05060c' },
  space: { a: '#0a1440', b: '#27308a', c: '#8f5fc0', g: '#0c1038', sun: '#fff2d0', star: 1.0, neb: 0.75, neb1: '#ffb35a', amb: 1.0, key: '#fff0d8', keyI: 3.0, sky: '#a8b8ff', gnd: '#5a4f9a', fog: '#2a3080' },
  city: { a: '#2a2a7a', b: '#d0608a', c: '#ffbe78', g: '#7a4a78', sun: '#ffe6b0', star: 0.4, neb: 0.3, neb1: '#ff8fb0', amb: 1.0, key: '#ffd8a8', keyI: 2.9, sky: '#b0a0f0', gnd: '#8a5f6a', fog: '#d08a90' },
};
const col = (h) => new T.Color(h);

export function makeSky(name, sunDir, planets = true) {
  const s = SKIES[name], g = new T.Group(), sd = V(...sunDir).normalize();
  const dome = new T.Mesh(new T.SphereGeometry(1400, 48, 32), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { ca: { value: col(s.a) }, cb: { value: col(s.b) }, cc: { value: col(s.c) }, cg: { value: col(s.g) }, cs: { value: col(s.sun) }, cn: { value: col(s.neb1) }, sd: { value: sd }, star: { value: s.star }, neb: { value: s.neb }, au: { value: s.aurora || 0 }, t: { value: 0 }, bh: { value: name === 'blackhole' ? 1 : 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vD; uniform vec3 ca,cb,cc,cg,cs,cn,sd; uniform float star,neb,au,t,bh; ${NOISE}
      void main(){ vec3 d=normalize(vD); float h=d.y;
        vec3 c=h>0.0?mix(mix(cc,cb,smoothstep(0.0,0.28,h)),ca,smoothstep(0.18,0.85,h)):mix(cc,cg,smoothstep(0.0,-0.35,h));
        float n=fbm(d*3.0+vec3(2.0)), n2=fbm(d*6.5+n*2.0);
        c+=cn*neb*pow(n2,2.2)*smoothstep(0.35,0.75,n)*1.6;
        // painted cloud bands
        if(star<0.7){ float cl=fbm(vec3(d.x*4.0/(abs(h)+0.35),h*14.0,d.z*4.0/(abs(h)+0.35))+t*0.01); c=mix(c,mix(cc,vec3(1.0),0.35)*1.05,smoothstep(0.52,0.78,cl)*0.55*smoothstep(-0.05,0.12,h)*smoothstep(0.75,0.2,h)); }
        vec3 q=d*170.0, id=floor(q); float r=hash1(id); vec3 f=fract(q)-0.5;
        c+=step(0.985,r)*smoothstep(0.3,0.0,length(f))*star*(0.6+0.4*sin(t*2.0+r*900.0))*mix(vec3(0.7,0.8,1.0),vec3(1.0,0.85,0.6),fract(r*77.0))*smoothstep(-0.3,0.5,h+star-0.4)*2.4;
        float sun=max(dot(d,sd),0.0); c+=cs*(pow(sun,900.0)*9.0+pow(sun,60.0)*0.55+pow(sun,8.0)*0.16)*(1.0-bh);
        if(au>0.0){ float w=fbm(vec3(d.x*3.0,t*0.05,d.z*3.0)); float band=exp(-abs(fract(w*2.6+h*0.7)-0.5)*9.0)*smoothstep(0.08,0.35,h)*smoothstep(0.95,0.4,h); c+=(mix(vec3(0.05,1.0,0.55),vec3(0.5,0.2,1.0),smoothstep(0.2,0.7,h)))*band*1.1; }
        if(bh>0.0){ vec3 bd=normalize(vec3(0.15,-0.42,-0.9)); vec3 rt=normalize(cross(bd,vec3(0.25,1.0,0.0))), up=cross(rt,bd); float z=dot(d,bd);
          if(z>0.0){ vec2 p=vec2(dot(d,rt),dot(d,up))/z; float r0=length(p); float rl=length(vec2(p.x,p.y*3.6)); float sw=fbm(vec3(atan(p.y*3.6,p.x)*3.0+t*0.25,rl*9.0-t*0.2,1.0));
            vec3 hot=mix(vec3(1.0,0.25,0.05),vec3(1.0,0.85,0.55),smoothstep(0.9,0.36,rl));
            c+=hot*smoothstep(0.30,0.42,rl)*smoothstep(1.15,0.45,rl)*(0.35+sw*1.5)*2.3*(p.y>0.0&&r0<0.24?0.0:1.0);
            c=mix(c,vec3(0.0),smoothstep(0.245,0.225,r0)*(p.y>-0.05?1.0:0.6)); c+=vec3(1.0,0.75,0.45)*exp(-abs(r0-0.255)*70.0)*2.6; } }
        gl_FragColor=vec4(c,1.0); }`,
  }));
  dome.renderOrder = -10; g.add(dome); g.userData.dome = dome;
  const P = (x, y, z, r, c1, c2, c3, ring) => g.add(makePlanet(V(x, y, z).normalize().multiplyScalar(1000), r, c1, c2, c3, sd, ring));
  if (planets) {
    if (name === 'sunset' || name === 'city') { P(-0.55, 0.42, -0.75, 210, '#e88a5a', '#f7d9a0', '#b8486a', ['#ffd9b0', '#c96a80']); P(0.8, 0.55, -0.3, 48, '#8fc0e0', '#e8f4ff', '#5f7fc0'); }
    if (name === 'neon') { P(0.45, 0.4, -0.85, 170, '#5a2fd0', '#ff6fc0', '#1f1550', ['#ff8fd0', '#6a4fe0']); }
    if (name === 'candy') { P(-0.8, 0.35, -0.55, 240, '#ff9f8a', '#ffe0b0', '#d0608f', ['#fff0d0', '#ff9fb0']); P(0.7, -0.3, 0.6, 90, '#6fd0c0', '#d0fff0', '#3f7fb0'); P(0.3, 0.8, 0.5, 40, '#c0a0ff', '#fff', '#7050c0'); }
    if (name === 'desert') { P(-0.3, 0.38, 0.87, 130, '#d8b8a0', '#fff0e0', '#a07a80'); P(0.62, 0.3, 0.72, 46, '#b8a0b8', '#ffe8e8', '#8a6a90'); }
    if (name === 'void') { P(0.2, 0.35, -0.92, 300, '#4f7dff', '#a8f0ff', '#6a2fd0', ['#d0b0ff', '#5f7fff']); P(-0.85, -0.25, 0.45, 110, '#ff7ab0', '#ffd0a0', '#8f2f80'); }
    if (name === 'aurora') P(0.65, 0.5, -0.6, 120, '#a0d8f0', '#ffffff', '#4f7fb0', ['#e0f8ff', '#7fb0d8']);
    if (name === 'space') { P(-0.6, 0.1, -0.8, 330, '#d98a3f', '#ffe6b0', '#8f3f50', ['#ffe6c0', '#b87a50']); P(0.85, 0.45, 0.2, 80, '#4f8fe0', '#c0f0ff', '#2f4fa0'); P(0.1, -0.7, 0.7, 150, '#7a4fd0', '#ff9fd0', '#3f2080'); }
  }
  g.userData.update = (t) => { dome.material.uniforms.t.value = t; };
  return g;
}

export function makePlanet(pos, r, c1, c2, c3, sd, ring) {
  const g = new T.Group(); g.position.copy(pos);
  const m = new T.Mesh(new T.SphereGeometry(r, 48, 32), new T.ShaderMaterial({ fog: false,
    uniforms: { a: { value: col(c1) }, b: { value: col(c2) }, c: { value: col(c3) }, sd: { value: sd }, k: { value: 5 / r } },
    vertexShader: 'varying vec3 vP,vN,vV; void main(){ vP=position; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vP,vN,vV; uniform vec3 a,b,c,sd; uniform float k; ${NOISE} void main(){ vec3 p=vP*k; float w=fbm(p*vec3(0.5,1.5,0.5)); float bnd=fbm(vec3(0.3,p.y*1.8+w*1.4,0.1)); vec3 q=mix(c,a,smoothstep(0.25,0.5,bnd)); q=mix(q,b,smoothstep(0.52,0.72,bnd+w*0.15));
      float l=dot(vN,sd); float f=pow(1.0-max(dot(vN,vV),0.0),2.5); gl_FragColor=vec4(q*(0.16+0.95*smoothstep(-0.25,0.7,l))+b*f*0.7*smoothstep(-0.4,0.5,l),1.0); }` }));
  g.add(m);
  if (ring) {
    const R = new T.Mesh(new T.RingGeometry(r * 1.35, r * 2.25, 96, 1), new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, fog: false,
      uniforms: { a: { value: col(ring[0]) }, b: { value: col(ring[1]) }, r: { value: r } }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `varying vec3 vP; uniform vec3 a,b; uniform float r; ${NOISE} void main(){ float d=length(vP.xy)/r; float n=vnoise(vec3(d*26.0,0.0,0.0))*0.6+vnoise(vec3(d*70.0,3.0,0.0))*0.4; float e=smoothstep(1.35,1.45,d)*smoothstep(2.25,2.05,d); gl_FragColor=vec4(mix(b,a,n)*1.1,e*smoothstep(0.25,0.6,n)*0.85); }` }));
    R.rotation.set(1.25, 0.35, 0.2); g.add(R);
  }
  return g;
}

/** Small blurred environment for reflections, baked from a sky. */
export function bakeEnv(gfx, skyName, sunDir) {
  const pm = new T.PMREMGenerator(gfx.r), sc = new T.Scene();
  const dark = skyName === 'black';
  sc.add(makeSky(dark ? 'neon' : skyName, sunDir, false));
  const strip = (x, y, z, sx, sy, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(sx, sy), new T.MeshBasicMaterial({ color: col(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m); };
  strip(0, 60, 0, 60, 18, '#ffffff', dark ? 5 : 7); strip(60, 30, 20, 40, 8, '#bfe0ff', 4); strip(-60, 26, -20, 40, 8, '#ffd0b0', 4);
  const rt = pm.fromScene(sc, 0.03, 1, 2000); pm.dispose(); gfx.r.setRenderTarget(null);
  return rt.texture;
}

let glowTex;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (glowTex = new T.CanvasTexture(c));
}
