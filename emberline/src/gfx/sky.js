// Procedural sky dome + image-based lighting + sun rig.
import * as THREE from 'three';
import { shadowR } from './materials.js';

const FS = `
varying vec3 vD; uniform vec3 uSun,uTop,uMid,uHor,uSunC,uCloudL,uCloudD,uGround; uniform float uCover,uStars,uTime,uDisc,uGlow;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
void main(){ vec3 d=normalize(vD); float y=d.y; float sd=max(dot(d,uSun),0.);
  vec3 c=mix(uHor,uMid,smoothstep(0.,.18,y)); c=mix(c,uTop,smoothstep(.1,.75,y));
  c+=uSunC*uGlow*(.32*pow(sd,5.)*(1.-smoothstep(0.,.6,y))+.22*pow(sd,40.));
  if(uStars>0.&&y>0.){ vec3 a=abs(d); vec2 q=(d.xz/(y+.35))*210.; vec2 id=floor(q); float r=h(id); vec2 f=fract(q)-.5; float s=smoothstep(.12,.0,length(f+(vec2(h(id+3.),h(id+5.))-.5)*.7))*step(.982,r); c+=uStars*s*vec3(.8,.9,1.)*(.4+1.6*h(id+9.))*smoothstep(.02,.3,y); }
  c+=uSunC*uDisc*smoothstep(.99965,.99985,sd)*step(0.,y+.02);
  if(y>.004){ vec2 p=d.xz/(y+.09)*1.05+uTime*vec2(.004,.0015); float f=fb(p*1.1); float f2=fb(p*1.1+uSun.xz*.22+.05); float cv=smoothstep(1.-uCover,1.-uCover+.34,f); float lit=clamp((f-f2)*3.2+.5,0.,1.);
    vec3 cc=mix(uCloudD,uCloudL,lit)+uSunC*uGlow*.35*pow(sd,8.)*(1.-cv*.6); float hi=smoothstep(.45,.8,fb(p*vec2(.5,2.6)+7.))*.35*(1.-uCover*.6);
    c=mix(c,uCloudL,hi*smoothstep(.04,.3,y)); c=mix(c,cc,cv*smoothstep(.01,.16,y)); }
  if(y<0.)c=mix(uHor,uGround,smoothstep(0.,-.12,y));
  gl_FragColor=vec4(max(c,0.),1.); }`;

const C = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);
// Sky presets double as whole-map lighting presets.
export const SKIES = {
  dusk:   { el: 7, az: 215, top: C(0x24365c, .85), mid: C(0x8c7480, .85), hor: C(0xeaa068, 1.05), sun: C(0xff9b55), sunI: 4.4, glow: 1.3, cover: .52, cl: C(0xf2996a, 1.0), cd: C(0x3f3448, .7), stars: .15, fog: [C(0xb08a78, .62), .0030, .022], envI: .8, grade: { lift: [.012, .004, .02], gain: [1.06, .98, .92], sat: 1.0, exp: 1.1 } },
  noon:   { el: 52, az: 130, top: C(0x2d66b8, .8), mid: C(0x6fa3d8, .95), hor: C(0xc9d9e2, 1.05), sun: C(0xfff0d8), sunI: 5.2, glow: .6, cover: .4, cl: C(0xffffff, 1.3), cd: C(0x8b9bb0, .9), stars: 0, fog: [C(0xb4c8d6, .8), .0016, .016], envI: .85, grade: { lift: [.004, .006, .012], gain: [1.03, 1, .96], sat: 1.04, exp: .82 } },
  golden: { el: 16, az: 60, top: C(0x33619c, .8), mid: C(0x9db4c4, .9), hor: C(0xf5cf97, 1.05), sun: C(0xffc98a), sunI: 5.4, glow: 1, cover: .44, cl: C(0xffe2bd, 1.2), cd: C(0x7f7d8c, .8), stars: 0, fog: [C(0xd8b98c, .7), .0026, .018], envI: .85, grade: { lift: [.008, .006, .012], gain: [1.06, 1, .9], sat: 1.12, exp: .92 } },
  storm:  { el: 34, az: 300, top: C(0x39444f, .5), mid: C(0x5a6872, .58), hor: C(0x8b9aa2, .66), sun: C(0xbfd0dc), sunI: 1.5, glow: .25, cover: .92, cl: C(0x9aa8b2, .72), cd: C(0x3a434c, .6), stars: 0, fog: [C(0x74838c, .6), .0062, .016], envI: 1.05, grade: { lift: [.0, .008, .014], gain: [.95, 1, 1.05], sat: .92, exp: 1.2 } },
  jungle: { el: 40, az: 40, top: C(0x3f6fa0, .72), mid: C(0x94b2ae, .85), hor: C(0xd2dcc0, .95), sun: C(0xffeecb), sunI: 5.4, glow: .8, cover: .56, cl: C(0xf7f6ea, 1.1), cd: C(0x7f8d8c, .8), stars: 0, fog: [C(0x9db39a, .62), .0052, .05], envI: .8, grade: { lift: [.002, .01, .008], gain: [1.02, 1.01, .94], sat: 1.06, exp: .98 } },
  snow:   { el: 12, az: 330, top: C(0x33507c, .72), mid: C(0x8fa6c4, .85), hor: C(0xdcd8dc, .95), sun: C(0xffdcc0), sunI: 3.6, glow: .9, cover: .6, cl: C(0xf0eef4, 1), cd: C(0x7d8aa2, .8), stars: 0, fog: [C(0xb9c6d8, .78), .0056, .02], envI: .8, grade: { lift: [.006, .01, .022], gain: [.97, 1, 1.05], sat: .98, exp: .84 } },
  under:  { el: 60, az: 40, top: C(0x55606c, .5), mid: C(0x6a7074, .55), hor: C(0x7a746c, .55), sun: C(0xffffff), sunI: 0.0001, glow: 0, cover: 0, cl: C(0x888888), cd: C(0x444444), stars: 0, fog: [C(0x2a2c2c, .4), .011, .0], envI: 1.2, night: 1, grade: { lift: [.0, .008, .014], gain: [1.02, 1, .97], sat: 1.05, exp: 1.45 } },
  night:  { el: 36, az: 250, top: C(0x060a18, .5), mid: C(0x121c34, .55), hor: C(0x2a3350, .62), sun: C(0x9db8ff), sunI: .85, glow: .3, cover: .5, cl: C(0x3a4666, .42), cd: C(0x0c1222, .4), stars: 1.1, fog: [C(0x1c2740, .5), .0036, .02], envI: .85, night: 1, grade: { lift: [.0, .006, .02], gain: [.96, 1, 1.1], sat: 1.05, exp: 1.6 } },
  dawn:   { el: 5, az: 100, top: C(0x2b4a86, .8), mid: C(0xb98fa0, .9), hor: C(0xffbe85, 1.15), sun: C(0xffb070), sunI: 4.8, glow: 1.5, cover: .46, cl: C(0xffc6a0, 1.15), cd: C(0x5d5470, .8), stars: .1, fog: [C(0xd99a80, .66), .0028, .02], envI: .85, grade: { lift: [.012, .006, .016], gain: [1.06, 1, .95], sat: 1.12, exp: .98 } },
};

export class Sky {
  constructor(renderer, scene) {
    this.r = renderer; this.scene = scene;
    this.u = {};
    for (const k of ['uSun', 'uTop', 'uMid', 'uHor', 'uSunC', 'uCloudL', 'uCloudD', 'uGround']) this.u[k] = { value: new THREE.Vector3() };
    for (const k of ['uCover', 'uStars', 'uTime', 'uDisc', 'uGlow']) this.u[k] = { value: 0 };
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, fragmentShader: FS, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }' });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat);
    this.dome.frustumCulled = false; this.dome.renderOrder = -10;
    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    this.sun.castShadow = true;
    scene.add(this.dome, this.sun, this.sun.target);
    this.dir = new THREE.Vector3(0, 1, 0);
    this.pm = new THREE.PMREMGenerator(renderer);
  }

  set(name, o = {}) {
    const p = { ...SKIES[name], ...o }; this.p = p;
    const el = p.el * Math.PI / 180, az = p.az * Math.PI / 180;
    this.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const v = (k, c) => this.u[k].value.set(c.r, c.g, c.b);
    this.u.uSun.value.copy(this.dir);
    v('uTop', p.top); v('uMid', p.mid); v('uHor', p.hor); v('uSunC', p.sun); v('uCloudL', p.cl); v('uCloudD', p.cd);
    v('uGround', o.ground || p.hor.clone().multiplyScalar(0.28));
    this.u.uCover.value = p.cover; this.u.uStars.value = p.stars; this.u.uGlow.value = p.glow; this.u.uDisc.value = p.night ? 2.2 : 26;
    this.sun.color.copy(p.sun); this.sun.intensity = p.sunI;
    // image-based light without the sun disc (the directional light covers it)
    const s = new THREE.Scene(), keep = this.dome.parent;
    const disc = this.u.uDisc.value; this.u.uDisc.value = 0;
    s.add(this.dome);
    this.envRT?.dispose();
    this.envRT = this.pm.fromScene(s, 0, 0.1, 100);
    this.u.uDisc.value = disc;
    keep.add(this.dome);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = p.envI * 1.45;
    this.scene.fog = new THREE.Fog(p.fog[0], p.fog[1], p.fog[2]);
    this.grade = p.grade;
  }

  shadows(size, radius) {
    const s = this.sun.shadow;
    if (!size) { this.sun.castShadow = false; return; }
    this.sun.castShadow = true;
    s.mapSize.set(size, size); s.map?.dispose(); s.map = null;
    const c = s.camera; c.left = c.bottom = -radius; c.right = c.top = radius; c.near = 1; c.far = 420; c.updateProjectionMatrix();
    s.bias = -0.00035; s.normalBias = radius / size * 1.6; s.radius = 2.2;
    this.radius = radius; shadowR.value = radius;
  }

  // Follow the viewer, snapped to shadow texels so edges do not crawl.
  follow(cam, fwd) {
    const r = this.radius || 60, t = this.sun.target.position;
    t.copy(cam).addScaledVector(fwd, r * 0.45);
    const texel = (r * 2) / this.sun.shadow.mapSize.x;
    const m = new THREE.Matrix4().lookAt(this.dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    const inv = m.clone().invert();
    t.applyMatrix4(inv); t.x = Math.round(t.x / texel) * texel; t.y = Math.round(t.y / texel) * texel; t.applyMatrix4(m);
    this.sun.position.copy(t).addScaledVector(this.dir, 200);
    this.sun.target.updateMatrixWorld();
  }
  tick(dt) { this.u.uTime.value += dt; }
}
