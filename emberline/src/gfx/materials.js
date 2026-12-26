// World materials: MeshStandard with baked light, sky visibility, macro
// variation, puddles, snow cover, terrain blending and interior-mapped windows.
import * as THREE from 'three';
import { texSet, MATS } from './texgen.js';

// Height fog with a sun halo, shared by every built-in material.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogV;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogV = mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
 uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying vec3 vFogV;
 // fogNear = density at y=0, fogFar = height falloff
 float fogAmount(vec3 v, vec3 cam, out vec3 dir){ float d=length(v); dir=(vec4(v/d,0.)*viewMatrix).xyz; float a=dir.y*fogFar; float k=abs(a*d)<1e-3?d:(1.-exp(-a*d))/a; return 1.-exp(-fogNear*exp(-fogFar*max(cam.y,-5.))*k); }
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 vec3 fdir; float fa=fogAmount(vFogV,cameraPosition,fdir); vec3 fcol=fogColor;
 #if defined(STANDARD) && NUM_DIR_LIGHTS > 0
  float sd=max(dot(fdir,normalize((vec4(directionalLights[0].direction,0.)*viewMatrix).xyz)),0.);
  fcol+=directionalLights[0].color*(.10*pow(sd,6.)+.05*pow(sd,40.));
 #endif
 gl_FragColor.rgb=mix(gl_FragColor.rgb,fcol,fa);
#endif`;

export const env = { uWet: { value: 0 }, uSnow: { value: 0 }, uTime: { value: 0 }, uNight: { value: 0 }, uPower: { value: 1 }, uWind: { value: 1 } };

const PARS_V = `
attribute vec4 aL; varying vec4 vL; varying vec3 vWP; varying vec3 vWN;
#ifdef BLEND2
 attribute float aMix; varying float vMix;
#endif
`;
const PARS_F = `
varying vec4 vL; varying vec3 vWP; varying vec3 vWN; uniform float uWet,uSnow,uTime,uNight,uPower;
#ifdef BLEND2
 varying float vMix; uniform sampler2D map2,nrm2,orm2; uniform float uTile2;
#endif
float wh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float wn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y); }
float gPud=0.; float gSnow=0.;
`;

export function patchWorld(m, o = {}) {
  m.defines ||= {};
  if (o.blend) m.defines.BLEND2 = 1;
  if (o.facade) m.defines.FACADE = 1;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, env);
    if (o.blend) Object.assign(s.uniforms, { map2: { value: o.blend.map }, nrm2: { value: o.blend.normalMap }, orm2: { value: o.blend.orm }, uTile2: { value: m.userData.tile / o.blend.tile } });
    if (o.facade) Object.assign(s.uniforms, { uCell: { value: new THREE.Vector4(...o.facade.cell) }, uLit: { value: o.facade.lit ?? 0.35 }, uFrame: { value: new THREE.Color(o.facade.frame ?? 0x222426) }, uGlass: { value: new THREE.Color(o.facade.glass ?? 0x0b1216) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + PARS_V)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vL=aL; vWN=normalize(mat3(modelMatrix)*normal);
        #ifdef BLEND2
         vMix=aMix;
        #endif
        #ifdef USE_INSTANCING
         vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
        #else
         vWP=(modelMatrix*vec4(transformed,1.)).xyz;
        #endif`);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>' + PARS_F + (o.facade ? FACADE_PARS : ''));
    f = f.replace('#include <map_fragment>', `
      #include <map_fragment>
      #ifdef BLEND2
        vec4 t2=texture2D(map2,vMapUv*uTile2); float hA=texture2D(map,vMapUv).a, k2=smoothstep(.35,.65,vMix+(t2.a-hA)*.35); diffuseColor.rgb=mix(diffuseColor.rgb,t2.rgb,k2);
      #endif
      { float mv=wn(vWP.xz*.09+vWP.y*.07)*.6+wn(vWP.xz*.41+vWP.y*.3)*.4; diffuseColor.rgb*=.82+.36*mv; }
      ${o.facade ? FACADE_MAIN : ''}`);
    f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      #ifdef BLEND2
        roughnessFactor=mix(roughnessFactor,texture2D(orm2,vMapUv*uTile2).g,k2);
      #endif
      float upN=vWN.y, sk=smoothstep(.45,.9,vL.a);
      if(uWet>0.){ float w=uWet*sk; float pd=smoothstep(.52,.66,wn(vWP.xz*.23)*.7+wn(vWP.xz*1.1)*.3)*step(.95,upN); gPud=pd*w; diffuseColor.rgb*=1.-.42*w; roughnessFactor=mix(roughnessFactor,mix(roughnessFactor*.55,.04,pd),w); }
      if(uSnow>0.){ gSnow=uSnow*sk*smoothstep(.55,.85,upN+.35*(wn(vWP.xz*1.7)-.5)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.95),gSnow); roughnessFactor=mix(roughnessFactor,.75,gSnow); }
      ${o.facade ? 'roughnessFactor=mix(roughnessFactor,.06,fWin); ' : ''}`);
    f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor*=1.-gSnow;' + (o.facade ? 'metalnessFactor=mix(metalnessFactor,.0,fWin);' : ''));
    f = f.replace('#include <normal_fragment_maps>', `
      #ifdef BLEND2
        vec3 mapN=mix(texture2D(normalMap,vNormalMapUv).xyz,texture2D(nrm2,vNormalMapUv*uTile2).xyz,k2)*2.-1.; mapN.xy*=normalScale; normal=normalize(tbn*mapN);
      #else
        #include <normal_fragment_maps>
      #endif
      normal=normalize(mix(normal,nonPerturbedNormal,max(gPud,gSnow*.6)));
      ${o.facade ? 'normal=normalize(mix(normal,nonPerturbedNormal,fWin));' : ''}`);
    f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.facade ? 'totalEmissiveRadiance+=fEm;' : ''}`);
    f = f.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      { float far=smoothstep(uShadowR*.75,uShadowR,distance(vWP.xz,cameraPosition.xz)); reflectedLight.directDiffuse*=mix(1.,smoothstep(.25,.7,vL.a),far); reflectedLight.directSpecular*=mix(1.,smoothstep(.25,.7,vL.a),far); }
      irradiance*=vL.a; iblIrradiance*=vL.a; radiance*=mix(.12,1.,vL.a); irradiance+=vL.rgb*vL.rgb*14.;`)
      .replace('float gPud=0.;', 'float gPud=0.; uniform float uShadowR;');
    s.uniforms.uShadowR = shadowR;
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'w' + (o.blend ? 'b' : '') + (o.facade ? 'f' : '');
  return m;
}
export const shadowR = { value: 80 };

// Interior mapping: fake 3-D rooms behind every window of a facade.
const FACADE_PARS = `
uniform vec4 uCell; uniform float uLit; uniform vec3 uFrame,uGlass; float fWin=0.; vec3 fEm=vec3(0.);
`;
const FACADE_MAIN = `
{ vec2 wuv=vMapUv*FTILE; vec2 cs=uCell.xy; vec2 id=floor(wuv/cs); vec2 f=fract(wuv/cs); vec2 lo=vec2(.5-uCell.z*.5,.5-uCell.w*.5), hi=1.-lo;
  vec2 aw=fwidth(wuv/cs)+1e-4; vec2 in2=smoothstep(lo-aw,lo+aw,f)*(1.-smoothstep(hi-aw,hi+aw,f)); float win=in2.x*in2.y; float fd=1.-smoothstep(.25,.7,max(aw.x,aw.y));
  float wallN=step(abs(vWN.y),.5); win*=wallN;
  if(win>0.){
    vec2 q=(f-lo)/(hi-lo); vec2 mull=abs(fract(q*vec2(2.,1.))-.5); float fr=max(smoothstep(.47,.485,mull.x),max(1.-smoothstep(.0,.03,q.y),smoothstep(.97,1.,q.y))); fr=max(fr,1.-smoothstep(.0,.02,min(q.x,1.-q.x)));
    vec3 vd=normalize(vWP-cameraPosition); vec3 N=normalize(vWN); vec3 T=normalize(vec3(-N.z,0.,N.x)); if(dot(T,dFdx(vWP))*dFdx(wuv.x)+dot(T,dFdy(vWP))*dFdy(wuv.x)<0.)T=-T;
    vec3 r=vec3(dot(vd,T),vd.y,-dot(vd,N)); r.z=max(r.z,.001); float depth=cs.x*1.15; vec3 p=vec3(f*cs,0.); vec3 inv=1./(abs(r)+1e-4)*sign(r+1e-6);
    vec3 b0=(vec3(0.)-p)*inv,b1=(vec3(cs,depth)-p)*inv; vec3 tm=max(b0,b1); float t=min(tm.x,min(tm.y,tm.z)); vec3 h=p+r*t; float rnd=wh(id+floor(vWN.xz*3.+.5)*7.); float rnd2=wh(id*1.7+9.);
    vec3 wc=mix(vec3(.55,.5,.44),vec3(.36,.42,.46),rnd2); vec3 rc=wc; if(tm.y<=tm.x&&tm.y<=tm.z)rc=r.y>0.?vec3(.8):vec3(.24,.17,.12); else if(tm.z<=tm.x){ float pic=step(.35,fract(h.x/cs.x*2.+rnd))*step(.35,h.y/cs.y)*step(h.y/cs.y,.7); rc=mix(wc*.9,wc*.35+vec3(.1,.05,.02)*rnd2,pic); if(h.y<cs.y*.32&&fract(h.x*.7+rnd)>.3)rc*=.35; }
    float ao=1.-.55*smoothstep(.3,1.2,h.z/depth); float cur=step(.55,rnd2)*step(rnd2*.9,q.y>.0?1.-abs(q.x-.5)*2.:0.); vec3 cc=mix(vec3(.62,.58,.5),vec3(.3,.34,.4),fract(rnd*7.)); rc=mix(rc,cc,(1.-cur)*step(.7,rnd)*.9);
    float on=step(1.-uLit*mix(.35,1.,uNight),fract(rnd*13.7+rnd2))*uPower; vec3 lc=mix(vec3(1.,.72,.42),vec3(.72,.86,1.),step(.72,rnd2));
    vec3 amb=rc*ao; fEm=amb*lc*on*mix(.35,1.5,uNight)*(1.-fr)*win*mix(.55,1.,fd); diffuseColor.rgb=mix(diffuseColor.rgb,mix(mix(uGlass,amb*.10,.55),uFrame,fr*fd),win); fWin=win*(1.-fr*fd);
  } }`;

const made = new Map();
export function disposeMats() { for (const m of made.values()) m.dispose(); made.clear(); }

let R = null, texSize = 1024;
export function initMaterials(renderer, size) { R = renderer; texSize = size; }

// name: a texgen material, or one of the special ids below.
const SPECIAL = {
  glasstower: { base: 'metal', facade: { cell: [1.6, 3.6, 0.94, 0.9], lit: 0.42, frame: 0x1b2126, glass: 0x0a1820 }, color: 0x59646c },
  office: { base: 'panel', facade: { cell: [2.6, 3.5, 0.74, 0.56], lit: 0.4, frame: 0x2a2c2e }, },
  apartment: { base: 'brick', facade: { cell: [3.0, 3.2, 0.42, 0.52], lit: 0.5, frame: 0xb9b2a4 } },
  stucco: { base: 'plaster', facade: { cell: [3.4, 3.2, 0.32, 0.5], lit: 0.45, frame: 0x4b3a2a } },
  factory: { base: 'corrugated', facade: { cell: [6, 6, 0.7, 0.24], lit: 0.3, frame: 0x30302e } },
};
export const lazyMats = {}; // name -> factory, for canvas-painted sets
export function worldMat(name) {
  if (made.has(name)) return made.get(name);
  if (lazyMats[name]) { const x = lazyMats[name](); made.set(name, x); return x; }
  let m;
  const std = (setName, o = {}) => {
    const t = texSet(R, setName, texSize);
    const x = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.orm, metalnessMap: t.orm, aoMap: t.orm, metalness: 1, roughness: 1, vertexColors: true, ...o });
    x.userData.tile = t.tile;
    return x;
  };
  if (SPECIAL[name]) {
    const s = SPECIAL[name];
    m = std(s.base, s.color ? { color: s.color } : {});
    patchWorld(m, { facade: s.facade });
    const obc = m.onBeforeCompile, tile = m.userData.tile;
    m.onBeforeCompile = (sh, r) => { obc(sh, r); sh.fragmentShader = sh.fragmentShader.replace(/FTILE/g, tile.toFixed(3)); };
    m.customProgramCacheKey = () => 'fac' + tile;
  } else if (name.startsWith('blend:')) {
    const [a, b] = name.slice(6).split('+');
    m = std(a); patchWorld(m, { blend: texSet(R, b, texSize) });
  } else if (name === 'glass') {
    m = new THREE.MeshStandardMaterial({ color: 0x9fb4b8, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false });
  } else if (name.startsWith('glow:')) { // unlit HDR emitter, "glow:ffaa66:3"
    const [, c, k] = name.split(':');
    m = new THREE.MeshBasicMaterial({ color: new THREE.Color('#' + c).multiplyScalar(+k || 2), vertexColors: true });
  } else if (name.startsWith('paint')) { // smooth car / prop paint
    const t = texSet(R, 'metal', texSize);
    m = patchWorld(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.25, clearcoat: name === 'paintc' ? 1 : 0.2, clearcoatRoughness: 0.08, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.12, 0.12) }));
    m.userData.tile = 2;
  } else { m = patchWorld(std(name)); }
  made.set(name, m);
  return m;
}
export const surfOf = (mat) => {
  if (/metal|steel|corrug|rust|plate|paint|factory|glasst/.test(mat)) return 'metal';
  if (/plank|wood|bark/.test(mat)) return 'wood';
  if (/grass|jungle|mud|sand|gravel/.test(mat)) return 'dirt';
  if (/snow/.test(mat)) return 'snow';
  if (/carpet|fabric|leather|rubber/.test(mat)) return 'soft';
  if (/tile/.test(mat)) return 'tile';
  return 'concrete';
};
export { MATS };
