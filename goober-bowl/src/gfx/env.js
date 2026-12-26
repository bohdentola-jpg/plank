// Sky domes and image-based lighting built from each world's palette.
import * as THREE from 'three';
import { App } from '../core/app.js';
import { rimLight, rimPower } from './look.js';
import { mix } from '../core/util.js';

const grad = (cols, extra = []) => { const s = new THREE.Scene(); const g = new THREE.SphereGeometry(10, 24, 16), c = []; const C = cols.map(x => new THREE.Color(x)); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10, k = y > 0 ? C[1].clone().lerp(C[0], Math.min(1, y * 1.2)) : C[1].clone().lerp(C[2], Math.min(1, -y * 3)); c.push(k.r, k.g, k.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))); for (const [x, y, z, w, h, col, k] of extra) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); } return s; };
let st; export const studioEnv = () => st ??= (() => { const t = App.pm.fromScene(grad(['#dfeaff', '#b9c4e8', '#7a6a90'], [[4, 6, 5, 4, 3, '#ffffff', 9], [-7, 3, 2, 2, 5, '#bcd0ff', 5], [0, 5, -7, 6, 2, '#ffe0c0', 4]]), .03).texture; return t; })();
export function worldEnv(w) { const p = w.pal, n = ['night', 'void', 'ship', 'lava', 'aurora'].includes(w.time); return App.pm.fromScene(grad([p.sky[0], mix(p.sky[1], p.sky[2], .5), p.ground], [[-4, 7, 3, 4, 3, '#fff4e0', n ? 5 : 11], [6, 4, -5, 3, 4, p.glow, n ? 4 : 2.5]]), .03).texture; }

const LIGHT = { day: ['#fff3da', 2.5, '#ffffff', .95], dusk: ['#ffcf9a', 2.2, '#ffd9c0', .9], night: ['#cfd8ff', 1.9, '#b9b4ff', 1.05], under: ['#c8fff4', 2.0, '#8fe0ff', 1.15], aurora: ['#d6eaff', 2.0, '#a8d8ff', 1.1], lava: ['#ffb27a', 2.0, '#ff9a6a', 1.0], void: ['#ffffff', 2.4, '#8a8aa8', .7], ship: ['#e6ffd8', 2.0, '#9ab0e0', 1.1] };
export function lights(scene, w, size = 34, map = 2048) {
  const [sc, si, hc, hi] = LIGHT[w.time] ?? LIGHT.day; const sun = new THREE.DirectionalLight(sc, si * (w.time === 'day' || w.time === 'dusk' ? .94 : 1.3)); sun.position.set(-16, 30, -13); sun.castShadow = true; const q = App.q; sun.shadow.mapSize.set(q ? map : 1024, q ? map : 1024); Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 110 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 3; scene.add(sun, sun.target);
  const h = new THREE.HemisphereLight(hc, mix(w.pal.ground, '#8080a0', .35), hi * (w.time === 'day' || w.time === 'dusk' ? .62 : 1.25)); scene.add(h); scene.environment = worldEnv(w); scene.environmentIntensity = w.time === 'day' ? .4 : .55; rimLight.value.set(mix(w.pal.sky[2], '#ffffff', .35)); rimPower.value = ['night', 'void', 'ship', 'aurora', 'under', 'lava'].includes(w.time) ? .8 : .5; return { sun, h };
}
const skyFrag = `varying vec3 d;uniform vec3 a,b,c,g,ac;uniform float t,star,cloud,aur,sunk,neb,flip;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,m=.5;for(int i=0;i<4;i++){s+=n(p)*m;p=p*2.03+7.1;m*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=v.y;vec3 k=mix(c,b,smoothstep(-.02,.28,y));k=mix(k,a,smoothstep(.2,.85,y));
 vec2 q=v.xz/(abs(y)+.22);
 if(neb>0.){float f=fb(q*1.3+3.);float f2=fb(q*2.2-f*2.);k+=mix(g,ac,f2)*pow(f*f2*2.4,2.)*neb*smoothstep(-.1,.3,y);}
 if(star>0.){vec3 p=v*90.;vec3 i=floor(p);float r=h(i.xy+i.z*17.3);vec3 f=fract(p)-.5;float s=step(.975,r)*smoothstep(.32,.0,length(f))*(.6+.4*sin(t*2.+r*400.));k+=vec3(s)*star*smoothstep(-.05,.25,y);}
 if(aur>0.){float w=fb(vec2(q.x*1.2+t*.05,q.y*.4));float s=smoothstep(.45,.75,w)*smoothstep(.05,.35,y)*smoothstep(1.,.35,y);k+=mix(vec3(.2,1.,.65),vec3(.6,.35,1.),sin(q.x*2.+t*.2)*.5+.5)*s*aur*(.7+.3*sin(q.x*30.+t));}
 if(cloud>0.){float f=fb(q*1.15+vec2(t*.012,0.));float f2=fb(q*1.15+vec2(t*.012,0.)+.06);float m=smoothstep(.5,.6,f)*smoothstep(.03,.22,y);vec3 cc=mix(mix(c,vec3(1.),.75),mix(b,vec3(1.),.35),smoothstep(-.03,.05,f2-f));k=mix(k,cc,m*cloud);}
 if(sunk>0.){vec3 sd=normalize(vec3(-.45,.42,.78));float s=dot(v,sd);k+=vec3(1.,.9,.7)*(smoothstep(.9965,.998,s)*1.2+pow(max(s,0.),60.)*.35)*sunk;}
 gl_FragColor=vec4(k,1.);
 #include <colorspace_fragment>
}`;
const SKY = { day: { cloud: 1, sunk: 1 }, dusk: { cloud: .6, sunk: .8, star: .35 }, night: { star: 1, neb: .9 }, under: { cloud: .22 }, aurora: { star: .9, aur: .9 }, lava: { cloud: .4, neb: .5 }, void: { star: 1.4 }, ship: { star: 1.2, neb: .7 } };
export function sky(w, r = 400) { const o = SKY[w.time] ?? SKY.day, V = c => ({ value: new THREE.Color(c) }); const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { a: V(w.pal.sky[0]), b: V(w.pal.sky[1]), c: V(w.pal.sky[2]), g: V(w.pal.glow), ac: V(w.pal.accent), t: { value: 0 }, star: { value: o.star ?? 0 }, cloud: { value: o.cloud ?? 0 }, aur: { value: o.aur ?? 0 }, sunk: { value: o.sunk ?? 0 }, neb: { value: o.neb ?? 0 }, flip: { value: 0 } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: skyFrag }); const s = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), m); s.renderOrder = -10; s.userData.tick = t => { m.uniforms.t.value = t; }; return s; }
