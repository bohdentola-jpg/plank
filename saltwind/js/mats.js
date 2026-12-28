// Car materials, and small geometry helpers shared by bodies, wheels and cabins.
import * as THREE from 'three';
import { patch } from './gfx.js';
export const V3 = THREE.Vector3;
/** 4x4 from position, Euler rotation, scale */
export const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz));
/** Joins [geometry, matrix|null, [r,g,b] linear tint] entries into one indexed geometry with position, normal, uv, color and ao. */
export function merge(list) {
  let nv = 0, ni = 0; for (const [g] of list) { const c = g.attributes.position.count; nv += c; ni += g.index ? g.index.count : c; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Float32Array(nv * 2), C = new Float32Array(nv * 3), A = new Float32Array(nv), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let o = 0, k = 0;
  const v = new V3(), nm = new THREE.Matrix3();
  for (const [g, m, c] of list) {
    const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, gc = g.attributes.color, a = g.attributes.ao, flip = m && m.determinant() < 0; if (m) nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { const j = o + i; v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m); v.toArray(P, j * 3); v.fromBufferAttribute(n, i); if (m) v.applyMatrix3(nm).normalize(); v.toArray(N, j * 3); if (t) { T[j * 2] = t.getX(i); T[j * 2 + 1] = t.getY(i); } for (let q = 0; q < 3; q++) C[j * 3 + q] = (gc ? gc.array[i * gc.itemSize + q] : 1) * (c ? c[q] : 1); A[j] = a ? a.getX(i) : 1; }
    const cnt = g.index ? g.index.count : p.count; for (let i = 0; i < cnt; i += 3) for (let q = 0; q < 3; q++) { const w = flip ? 2 - q : q; I[k++] = o + (g.index ? g.index.getX(i + w) : i + w); } o += p.count;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('ao', new THREE.BufferAttribute(A, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
}
/** Box with rounded edges and smooth normals */
export function rbox(w, h, d, r = .01, seg = 3) {
  const g = new THREE.BoxGeometry(1, 1, 1, seg * 2 + 1, seg * 2 + 1, seg * 2 + 1), p = g.attributes.position, n = g.attributes.normal, a = [w / 2, h / 2, d / 2], v = new V3(), s = new V3(), R = Math.min(r, w / 2, h / 2, d / 2);
  const map = (u) => { const i = Math.round((u + .5) * (seg * 2 + 1)); return i <= seg ? [-1, i / seg - 1] : [1, (i - seg - 1) / seg]; };
  for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)].map(map); s.set(...q.map((e) => e[1])); const e = [n.getX(i), n.getY(i), n.getZ(i)], ax = e.findIndex((u) => Math.abs(u) > .5); const t = [0, 1, 2].filter((u) => u !== ax), arr = s.toArray(), A = Math.tan(arr[t[0]] * Math.PI / 4), B = Math.tan(arr[t[1]] * Math.PI / 4), o = [0, 0, 0]; o[ax] = Math.sign(e[ax]); o[t[0]] = A; o[t[1]] = B; v.set(...o).normalize(); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, q[0][0] * (a[0] - R) + v.x * R, q[1][0] * (a[1] - R) + v.y * R, q[2][0] * (a[2] - R) + v.z * R); }
  return g;
}
const AO = { vertPars: 'attribute float ao;varying float vAO;varying vec3 vO;', vert: 'vAO=ao;vO=position;', fragPars: 'varying float vAO;varying vec3 vO;', ao: 'vAO' };
/** Physical material wired to the game's sky, live reflections and per-vertex ambient occlusion ("ao" attribute required on the geometry) */
export const carMat = (o, p = {}) => patch(new THREE.MeshPhysicalMaterial(o), { cube: true, still: true, noTerr: false, ...AO, ...p, vertPars: AO.vertPars + (p.vertPars || ''), vert: AO.vert + (p.vert || ''), fragPars: AO.fragPars + (p.fragPars || '') });
const cache = {}, D = THREE.DoubleSide;
// coated glass and clear plastic: reflections are added on top of what shows through
const clear = (o, a, rim) => { const m = carMat({ metalness: 0, roughness: .01, transparent: true, depthWrite: false, specularIntensity: 1, ior: 1.55, ...o }, { cubeW: '1.', end: `{float f=pow(1.-saturate(dot(normalize(vViewPosition),normal)),4.);gl_FragColor.a=clamp(${a}+f*${rim},0.,1.);}` }); m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; return m; };
const DEF = {
  gloss: () => carMat({ color: 0x060607, roughness: .10, clearcoat: 1, clearcoatRoughness: .03, vertexColors: true, side: D }),          // piano black
  grey: () => carMat({ color: 0x4a4d50, roughness: .68, vertexColors: true, side: D }, { cubeW: '.4' }), trim: () => carMat({ color: 0x141516, roughness: .62, vertexColors: true, side: D }, { cubeW: '.5' }),                                 // satin black plastic
  rubber: () => carMat({ color: 0x0b0b0c, roughness: .82, vertexColors: true, side: D }, { cubeW: '.3' }),
  dark: () => carMat({ color: 0x050506, roughness: .95, side: D }, { cubeW: '.1' }),                                                     // wheel wells, underbody
  chrome: () => carMat({ color: 0xdfe1e4, metalness: 1, roughness: .05, vertexColors: true, side: D }, { cubeW: '1.' }),
  alu: () => carMat({ color: 0xa9adb3, metalness: 1, roughness: .30, vertexColors: true, side: D }),
  gunmetal: () => carMat({ color: 0x2b2d31, metalness: .85, roughness: .30, clearcoat: .8, clearcoatRoughness: .06, vertexColors: true, side: D }),
  silver: () => carMat({ color: 0xb4b8be, metalness: .9, roughness: .24, clearcoat: .8, clearcoatRoughness: .05, vertexColors: true, side: D }),
  black: () => carMat({ color: 0x0d0e10, metalness: .5, roughness: .30, clearcoat: .9, clearcoatRoughness: .06, vertexColors: true, side: D }),
  iron: () => carMat({ color: 0x6f7174, metalness: .95, roughness: .36, vertexColors: true, side: D }),                                   // brake discs
  caliper: () => carMat({ color: 0xffffff, roughness: .32, clearcoat: 1, clearcoatRoughness: .08, vertexColors: true }),                  // vertex colour carries the paint
  tyre: () => carMat({ color: 0x131314, roughness: .86, vertexColors: true }, { cubeW: '.35' }),
  leather: () => carMat({ color: 0xffffff, roughness: .55, vertexColors: true, side: D }, { cubeW: '.12' }),
  fabric: () => carMat({ color: 0xffffff, roughness: .95, sheen: .4, sheenRoughness: .6, vertexColors: true, side: D }, { cubeW: '.05' }),
  plastic: () => carMat({ color: 0xffffff, roughness: .6, vertexColors: true, side: D }, { cubeW: '.12' }),
  metalIn: () => carMat({ color: 0xffffff, metalness: 1, roughness: .28, vertexColors: true, side: D }, { cubeW: '.4' }),
  screen: () => carMat({ color: 0x000000, roughness: .12, vertexColors: true }, { cubeW: '.3', emissive: 'totalEmissiveRadiance+=vColor.rgb*(.10+.05*uNight);' }),
  plate: () => carMat({ color: 0xffffff, roughness: .45, vertexColors: true, side: D }, { cubeW: '.5' }),                                // number plates, coloured badges
  glass: () => clear({ color: 0x020303, side: THREE.FrontSide }, '.42', '.40'),
  privacy: () => clear({ color: 0x010202, side: THREE.FrontSide }, '.80', '.18'),
  lens: () => clear({ color: 0x000000, side: THREE.FrontSide }, '.05', '.30'),
  lensR: () => clear({ color: 0x5a0405, side: THREE.FrontSide }, '.38', '.25'),
  lensA: () => clear({ color: 0x5a2004, side: THREE.FrontSide }, '.55', '.25'),
  refl: () => carMat({ color: 0xe8eaed, metalness: 1, roughness: .12, side: D }, { cubeW: '.9' }),                                      // lamp reflector bowls
  reflR: () => carMat({ color: 0x5c0507, roughness: .22, clearcoat: 1, clearcoatRoughness: .04, side: D }, { cubeW: '.5' }),                  // passive red bumper reflectors
  bezel: () => carMat({ color: 0x0c0d0f, metalness: .3, roughness: .28, side: D }, { cubeW: '.6' }),                                     // lamp housings
  carbon: () => carMat({ color: 0x0e0f11, metalness: .3, roughness: .38, clearcoat: 1, clearcoatRoughness: .03, side: D }, { color: '{vec2 q=vec2(vO.x+vO.y*.6,vO.z+vO.y*.8)*260.;float t=mod(floor(q.x)+floor(q.y),4.);float w=t<2.?.5+.5*sin(fract(q.x)*3.1416):.35+.3*sin(fract(q.y)*3.1416);diffuseColor.rgb*=.5+1.6*w*smoothstep(3.,.4,length(fwidth(q)));}' }),
};
/** Shared material by name: gloss trim rubber dark chrome alu gunmetal silver black iron caliper tyre leather fabric plastic metalIn screen plate glass privacy lens lensR lensA refl reflR bezel carbon */
export const mat = (n) => cache[n] ||= n.startsWith('mesh-') ? meshMat(n) : DEF[n]();
// grille insert: wire pattern with rounded wires and depth, filtered so that it never shimmers
function meshMat(n) {
  const [, v, k, p, w] = n.split('-'), P = p / 1e4, W = w / 1e4, F = { hex: 'vec2 a=vec2(1.,1.7320508)*P;vec2 g=mod(q,a)-a*.5,h=mod(q+a*.5,a)-a*.5;g=dot(g,g)<dot(h,h)?g:h;vec2 b=abs(g);return vec3(P*.5-max(b.x,b.x*.5+b.y*.8660254),b.x>b.x*.5+b.y*.8660254?vec2(sign(g.x),0.):vec2(.5,.866)*sign(g));', dia: 'q=mat2(.7071,.5,-.7071,.5)*q;vec2 g=mod(q,P)-P*.5,b=P*.5-abs(g);return b.x<b.y?vec3(b.x,.7*sign(g.x),.7*sign(g.x)):vec3(b.y,-.7*sign(g.y),.7*sign(g.y));', sq: 'vec2 g=mod(q,P)-P*.5,b=P*.5-abs(g);return b.x<b.y?vec3(b.x,sign(g.x),0.):vec3(b.y,0.,sign(g.y));', hole: 'vec2 a=vec2(1.,1.7320508)*P;vec2 g=mod(q,a)-a*.5,h=mod(q+a*.5,a)-a*.5;g=dot(g,g)<dot(h,h)?g:h;return vec3(max(0.,W*.5-(length(g)-(P-W)*.5)),0.,0.);', bar: 'float g=mod(q.y,P)-P*.5;return vec3(P*.5-abs(g),0.,sign(g));', vbar: 'float g=mod(q.x,P)-P*.5;return vec3(P*.5-abs(g),sign(g),0.);' }[k];
  const ax = { f: 'vec2(vO.z,vO.y)', s: 'vec2(vO.x,vO.y)', t: 'vec2(vO.x,vO.z)' }[v], ux = { f: ['vec3(0.,0.,1.)', 'vec3(0.,1.,0.)'], s: ['vec3(1.,0.,0.)', 'vec3(0.,1.,0.)'], t: ['vec3(1.,0.,0.)', 'vec3(0.,0.,1.)'] }[v];
  return carMat({ color: 0x1b1c1e, metalness: .4, roughness: .42, side: D }, { cubeW: '.6', fragPars: `const float P=${P.toFixed(5)},W=${W.toFixed(5)};varying mat3 vNM;float wK;vec3 cell(vec2 q){${F}}`, vertPars: 'varying mat3 vNM;', vert: 'vNM=normalMatrix;', normal: `{vec2 q=${ax};vec3 c=cell(q);float fw=max(length(fwidth(q)),1e-6),t=clamp(c.x/(W*.5),0.,1.);wK=mix(1.-smoothstep(W*.5-fw*.5,W*.5+fw*.5,c.x),min(1.,2.1*W/P),smoothstep(.25,.8,fw/P));vec3 b=vNM*(${ux[0]}*-c.y+${ux[1]}*-c.z);normal=normalize(normal-b*t*.85*(1.-smoothstep(.1,.4,fw/P)));}`, end: 'gl_FragColor.rgb*=wK*.97+.03;' });
}
const FLAKE = '{float k=1150.;vec3 c=floor(vO*k);float fw=length(fwidth(vO))*k;vec3 r=vec3(h21(c.xy+c.z*7.1),h21(c.yz+c.x*3.7),h21(c.zx+c.y*5.3))-.5;normal=normalize(normal+r*FL*smoothstep(2.2,.35,fw));}';
/** One car's paint. flake 0 = solid colour, 1 = heavy metallic */
export function paintMat(color, flake = .6) {
  // pigment lies under the clear coat: deeper than the swatch, and darker still when seen edge-on ("flop")
  const m = carMat({ color, metalness: .2 + .45 * flake, roughness: .40 - .06 * flake, clearcoat: 1, clearcoatRoughness: .01, side: D }, { cubeW: '.75', color: 'if(!gl_FrontFacing)diffuseColor.rgb=vec3(.012);else{float f=saturate(dot(normalize(vViewPosition),normalize(vNormal)));diffuseColor.rgb*=mix(.42,.86,f*f);}', rough: 'if(!gl_FrontFacing){metalnessFactor=0.;roughnessFactor=.95;}', normal: FLAKE.replace('FL', (.30 * flake).toFixed(3)) });
  return m;
}
/** Glowing lamp parts. ch: 0 daytime strip and low beam, 1 tail, 2 brake, 3 indicator/reverse.  lamp = {value: Vector4} owned by the car */
export function lampMat(kind, lamp) { const c = { drl: ['vec3(1.,.97,.92)', 'lamp.x', 0xf2f4f6], low: ['vec3(1.,.95,.86)', 'max(0.,lamp.x-.25)*1.6', 0xe8ecf0], tail: ['vec3(1.,.03,.018)', '(lamp.y+lamp.z*.35)*1.6', 0x6a0508], brake: ['vec3(1.,.035,.02)', 'lamp.z', 0x4a0406], amber: ['vec3(1.,.36,.02)', 'lamp.w', 0xb35208] }[kind]; return carMat({ color: c[2], roughness: .3, side: D }, { uniforms: { lamp }, fragPars: 'uniform vec4 lamp;', cubeW: '.4', emissive: `totalEmissiveRadiance+=${c[0]}*(${c[1]});` }); }
