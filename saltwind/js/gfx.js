// Shared GPU state: atmosphere, clouds, terrain shadowing, and the material patch every surface goes through.
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunE: { value: new THREE.Color() }, uKey: { value: new THREE.Vector3(0, 1, 0) },
  uSky: { value: null }, uCloudA: { value: null }, uCloudB: { value: null }, uCloudMix: { value: 0 }, uWeather: { value: null }, uCover: { value: 0.45 }, uCloudOff: { value: new THREE.Vector2() },
  uH: { value: null }, uN: { value: null }, uBio: { value: null }, uTSh: { value: null }, uLayC: { value: null }, uLayN: { value: null },
  uWet: { value: 0 }, uRain: { value: 0 }, uNight: { value: 0 }, uHaze: { value: 1 }, uCube: { value: null }, uCar: { value: new THREE.Vector4(0, -99, 0, 0) },
  uLamp: { value: null }, uLA: { value: new THREE.Vector4(0, 0, 1, 0) }, uLB: { value: new THREE.Vector4(0, 0, 1, 0) },
};
export const SIZE = 5120, CELL = 2.5, N = 2048;

export const GLSL = /* glsl */`
#ifndef SW_LIB
#define SW_LIB
uniform float uTime,uCover,uWet,uRain,uNight,uHaze,uCloudMix; uniform vec3 uSun,uSunE,uKey; uniform vec2 uCloudOff;
uniform sampler2D uSky,uWeather,uTSh;
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm3(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}
vec2 skyUV(vec3 d){
  vec2 s=normalize(uSun.xz+vec2(1e-5,0.)),v=d.xz/max(length(d.xz),1e-4);
  float el=asin(clamp(d.y,-1.,1.))/1.5707963;
  return vec2(acos(clamp(dot(s,v),-1.,1.))/3.14159265,.5+.5*sign(el)*sqrt(abs(el)));
}
vec3 skyRad(vec3 d){vec3 c=texture2D(uSky,skyUV(d)).rgb;float o=smoothstep(.66,.94,uCover);return mix(c,dot(c,vec3(.25,.5,.25))*vec3(.92,.99,1.07)*.9,o*.88);}
float cover(vec2 p){vec4 w=texture2D(uWeather,p/9000.);float c=w.r*.68+texture2D(uWeather,p/2600.).g*.32;return smoothstep(1.-uCover,1.-uCover+.46,c+.05);}
float cloudShadow(vec3 p){vec2 q=p.xz+uKey.xz/max(uKey.y,.12)*(1100.-p.y)+uCloudOff;return 1.-.78*smoothstep(.1,.75,cover(q));}
float terrShadow(vec3 p){return texture2D(uTSh,p.xz/${SIZE}.+.5).r;}
vec3 aerial(vec3 c,vec3 wp){
  vec3 v=wp-cameraPosition;float d=length(v);v/=max(d,.001);
  float hz=exp(-max(0.,min(wp.y,cameraPosition.y))/420.);
  vec3 ext=exp(-d*uHaze*vec3(.62,.95,1.55)*(4.2e-5+7.5e-5*hz));
  float low=(1.-exp(-d*uHaze*1.1e-4*exp(-max(0.,wp.y)/70.)))*.55;
  vec3 s=skyRad(normalize(vec3(v.x,max(v.y,.0)+.035,v.z)));
  return c*ext*(1.-low)+s*(1.-ext*(1.-low));
}
#endif
`;

/** Routes a built-in material through the shared lighting: 2-cascade shadows, terrain and cloud shadow, aerial haze.
 *  o.vertPars/o.vert (after begin_vertex), o.nrm (after beginnormal), o.fragPars, o.color (after map), o.rough, o.normal, o.emissive, o.end, o.cube, o.still, o.uniforms */
export function patch(m, o = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    const V = (a, b) => { s.vertexShader = s.vertexShader.replace(a, b); }, F = (a, b) => { s.fragmentShader = s.fragmentShader.replace(a, b); };
    V('#include <common>', `#include <common>\nvarying vec3 vWP;\n${o.vlib ? GLSL : ''}\n${o.vertPars || ''}`);
    if (o.nrm) V('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.nrm}`);
    if (o.vert) V('#include <begin_vertex>', `#include <begin_vertex>\n${o.vert}`);
    V('#include <project_vertex>', `#include <project_vertex>
      {vec4 w_=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      w_=instanceMatrix*w_;
      #endif
      vWP=(modelMatrix*w_).xyz;}${o.proj || ''}`);
    F('#include <common>', `#include <common>\nvarying vec3 vWP;\n${GLSL}
uniform sampler2D uLamp;uniform vec4 uLA,uLB;
vec3 lampAt(vec3 p){vec2 a=(p.xz-uLA.xy)/uLA.z,b=(p.xz-uLB.xy)/uLB.z;bool A=max(abs(a.x),abs(a.y))<.99;if(!A&&max(abs(b.x),abs(b.y))>=.99)return vec3(0.);vec2 u=A?a:b;float g=A?uLA.w:uLB.w;vec4 t=textureLod(uLamp,vec2(u.x*.25+(A?.25:.75),u.y*.5+.5),0.);return vec3(1.,.62,.32)*1.0*t.r*t.r*smoothstep(8.5,3.5,p.y-g-t.g*64.);}
${o.cube ? 'uniform samplerCube uCube;' : ''}\n${o.fragPars || ''}`);
    if (o.color) F('#include <color_fragment>', `#include <color_fragment>\n${o.color}`);
    if (o.rough) F('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${o.rough}`);
    if (o.normal) F('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.normal}`);
    F('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${o.emissive || ''}\nif(uNight>.01)totalEmissiveRadiance+=diffuseColor.rgb*lampAt(vWP)*uNight;`);
    const lb = THREE.ShaderChunk.lights_fragment_begin, a = lb.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), b = lb.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
    F('#include <lights_fragment_begin>', lb.slice(0, a) + `
      #if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
      {
        getDirectionalLightInfo( directionalLights[ 0 ], directLight );
        float sh_ = ${o.noTerr ? '1.' : 'terrShadow(vWP)'} * cloudShadow(vWP);
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
        if(receiveShadow && sh_>.01){
          vec3 c0=vDirectionalShadowCoord[0].xyz, c1=vDirectionalShadowCoord[1].xyz;
          vec2 e0=abs(c0.xy-.5), e1=abs(c1.xy-.5); float m0=max(e0.x,e0.y), m1=max(e1.x,e1.y);
          float s1 = m1<.5 && m0>.43 ? getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,1.,directionalLightShadows[1].shadowBias,directionalLightShadows[1].shadowRadius,vDirectionalShadowCoord[1]) : 1.;
          s1=mix(s1,1.,smoothstep(.40,.49,m1));
          if(m0<.49){ float s0=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,1.,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]); s1=mix(s0,s1,smoothstep(.43,.49,m0)); }
          sh_*=s1;
        }
        #endif
        directLight.color *= sh_;
        RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
        ${o.trans ? `{ // light through leaves and blades
          float bl=pow(saturate(dot(-geometryViewDir,directLight.direction)*.6+.4),3.)*.9+.12;
          reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.25,1.15,.45)*bl*${o.trans}*RECIPROCAL_PI; }` : ''}
      }
      #endif
    ` + lb.slice(b));
    if (o.cube) F('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      { vec3 rv=inverseTransformDirection(reflect(-geometryViewDir,mix(normal,nonPerturbedNormal,.5)),viewMatrix);
        float up=smoothstep(-.35,.05,rv.y);
        radiance=mix(radiance,textureLod(uCube,rv,material.roughness*6.).rgb,${o.cubeW || '.85'});
        #ifdef USE_CLEARCOAT
        clearcoatRadiance=mix(clearcoatRadiance,textureLod(uCube,rv,material.clearcoatRoughness*5.).rgb,.95);
        #endif
      }`);
    if (o.ao) F('#include <aomap_fragment>', `{float ao_=${o.ao};reflectedLight.indirectDiffuse*=ao_;reflectedLight.indirectSpecular*=ao_;\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect*=smoothstep(0.,.55,ao_);\n#endif\n}`);
    F('#include <fog_fragment>', `${o.end || ''}\ngl_FragColor.rgb=aerial(gl_FragColor.rgb,vWP);\ngl_FragColor.rgb=min(gl_FragColor.rgb,vec3(400.));${o.still ? 'gl_FragColor.a=TRANSP_?gl_FragColor.a:0.;'.replace('TRANSP_', m.transparent ? 'true' : 'false') : ''}`);
  };
  const key = JSON.stringify([o.vertPars, o.vert, o.nrm, o.fragPars, o.color, o.rough, o.normal, o.emissive, o.end, o.cube, o.still, o.trans, o.ao, o.proj, o.noTerr, o.vlib, m.transparent]);
  m.customProgramCacheKey = () => key;
  return m;
}

const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
export class Pass {
  constructor(frag, uniforms = {}, extra = {}) {
    this.m = new THREE.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 vUv;\n${frag}`, depthTest: false, depthWrite: false, ...extra });
    this.q = new THREE.Mesh(tri, this.m); this.q.frustumCulled = false; this.u = this.m.uniforms;
  }
  render(r, t) { r.setRenderTarget(t); r.render(this.q, qcam); }
}
export const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, ...o });

const ATMO = /* glsl */`
const float RG=6360e3,RT=6460e3;const vec3 BR=vec3(5.802,13.558,33.1)*1e-6,OZ=vec3(.65,1.881,.085)*1e-6;const float BM=6.5e-6,BMe=7.2e-6;
float sph(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return -1.;h=sqrt(h);return -b-h>0.?-b-h:-b+h;}
vec3 dens(float h){return vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25e3)/15e3));}
vec3 trans(vec3 p,vec3 l){float t=sph(p,l,RT);vec3 o=vec3(0);float dt=t/10.;for(int i=0;i<10;i++)o+=dens(max(0.,length(p+l*(float(i)+.5)*dt)-RG))*dt;return exp(-(BR*o.x+BMe*o.y+OZ*o.z));}
vec3 sunT(vec3 p,vec3 l){float mu=dot(normalize(p),l),h=length(p);float hor=-sqrt(max(0.,1.-RG*RG/(h*h)));return trans(p,l)*smoothstep(hor-.012,hor+.012,mu);}
`;

export class Atmosphere {
  constructor(r, q) {
    this.r = r; this.lut = rt(192, 128); this.lut.texture.wrapS = THREE.ClampToEdgeWrapping; U.uSky.value = this.lut.texture;
    this.sky = new Pass(`${ATMO}uniform vec3 S;uniform float night;
      void main(){float az=vUv.x*3.14159265,v=vUv.y*2.-1.,el=sign(v)*v*v*1.5707963;vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az));vec3 L=normalize(vec3(length(S.xz),S.y,0.));
        vec3 o=vec3(0.,RG+260.,0.);float g=sph(o,d,RG),t=sph(o,d,RT);bool hit=d.y<0.&&g>0.;if(hit)t=min(t,g);
        vec3 acc=vec3(0),T=vec3(1);float mu=dot(d,L),pr=.0596831*(1.+mu*mu),gg=.78,pm=.1193662*(1.-gg*gg)*(1.+mu*mu)/((2.+gg*gg)*pow(1.+gg*gg-2.*gg*mu,1.5));
        float pt=0.;for(int i=0;i<36;i++){float a=(float(i)+1.)/36.;float nt=t*a*a;float dt=nt-pt;vec3 p=o+d*(pt+dt*.5);pt=nt;float h=max(0.,length(p)-RG);vec3 q=dens(h);
          vec3 sc=BR*q.x+BM*q.y,ex=BR*q.x+BMe*q.y+OZ*q.z;vec3 st=sunT(p,L);
          float up=dot(normalize(p),L);vec3 ms=(BR*q.x+BM*q.y)*.075*smoothstep(-.16,.35,up)*mix(vec3(.75,.88,1.12),vec3(1),smoothstep(0.,.5,up));
          vec3 s=(BR*q.x*pr+BM*q.y*pm)*st+ms;vec3 e=exp(-ex*dt);acc+=T*(s-s*e)/max(ex,1e-9);T*=e;}
        acc*=22.;
        acc+=night*vec3(.0035,.0062,.0125)*(1.+1.4*exp(-abs(d.y)*5.));
        gl_FragColor=vec4(acc,1.);}`, { S: U.uSun, night: U.uNight });
    // CPU copy of the transmittance so the sun light matches the sky
    this.noise3 = makeNoise3(); this.weather = makeWeather(); U.uWeather.value = this.weather;
    const [w, h] = q.clouds; this.cw = w; this.ch = h; this.A = rt(w, h); this.B = rt(w, h); for (const t of [this.A, this.B]) t.texture.wrapS = THREE.RepeatWrapping;
    U.uCloudA.value = this.A.texture; U.uCloudB.value = this.B.texture; this.tile = 0; this.tiles = q.cloudTiles;
    this.cloud = new Pass(`${GLSL}precision highp sampler3D;uniform sampler3D uN3;uniform vec2 cam;uniform vec3 key,keyC;
      float dn(vec3 p,bool hi){float h=(p.y-900.)/1500.;if(h<0.||h>1.)return 0.;vec2 q=p.xz+uCloudOff;float c=cover(q);if(c<.02)return 0.;
        float oc=smoothstep(.66,.94,uCover);float top=mix(.07+.71*c*c,.55,oc);float prof=smoothstep(0.,.05,h)*smoothstep(top,top*.35,h)*(.55+.45*c);vec4 n=texture(uN3,vec3(q.x,p.y*1.35,q.y)/2300.);float b=mix(n.r*.75+n.g*.25,.86,oc*.72);float d=min(1.,c*1.5)*prof-(1.-b)*.95;if(d<=0.)return 0.;
        if(hi){vec4 e=texture(uN3,vec3(q.x,p.y-uTime*3.,q.y)/520.);d-=(1.-(e.g*.6+e.b*.4))*.26*(1.-d);}return max(0.,d)*.045;}
      void main(){vec2 u=vUv;float az=u.x*6.2831853,el=u.y*u.y*1.5707963;vec3 d=vec3(cos(el)*cos(az),sin(el)+.0009,cos(el)*sin(az));
        // curve the layer down to the horizon like a real sky
        float R=300000.;vec3 o=vec3(cam.x,120.,cam.y);float b=(R+o.y)*d.y;float t0=-b+sqrt(b*b+(R+900.)*(R+900.)-(R+o.y)*(R+o.y)),t1=-b+sqrt(b*b+(R+2400.)*(R+2400.)-(R+o.y)*(R+o.y));
        t1=min(t1,t0+9000.);float n=56.,dt=(t1-t0)/n,j=h21(gl_FragCoord.xy);vec3 L=vec3(0);float T=1.,mu=dot(d,key);
        float ph=mix(.0796*(1.-.3)/pow(1.3-1.0*mu,1.5)*1.6,.0796*(1.-.72*.72)/pow(1.+.5184-1.44*mu,1.5),.35)+.045;
        vec3 amb=skyRad(vec3(0,1,0))*.75+skyRad(normalize(vec3(d.x,.12,d.z)))*.55;float dist=0.,w=0.,oc_=smoothstep(.66,.94,uCover);
        for(int i=0;i<56;i++){float t=t0+(float(i)+j)*dt;vec3 p=o+d*t;p.y=length(vec2(length(d.xz)*t,R+o.y+d.y*t))-R;float s=dn(p,true);
          if(s>0.){float od=0.;for(int k=1;k<=5;k++){float l=float(k*k)*26.;od+=dn(p+key*l,k<3)*float(2*k-1)*26.;}
            float hh=clamp((p.y-900.)/1500.,0.,1.);float li=exp(-od)+.32*exp(-od*.22)+.08*exp(-od*.05);float pw=1.-.75*exp(-s*130.);
            vec3 S=keyC*li*ph*pw*2.1+amb*(.28+.72*hh)*.42*(1.+oc_*(texture(uN3,vec3(p.x+uCloudOff.x,300.,p.z+uCloudOff.y)/6500.).r*2.6-1.0));float e=exp(-s*dt);L+=T*S*(1.-e);dist+=T*(1.-e)*t;w+=T*(1.-e);T*=e;if(T<.01)break;}}
        dist=w>0.?dist/w:0.;vec3 f=exp(-dist*vec3(.62,.95,1.55)*uHaze*4.4e-5);L=L*f+skyRad(normalize(vec3(d.x,max(d.y,.03),d.z)))*(1.-f)*(1.-T);
        // high cirrus
        vec2 cq=d.xz/max(d.y,.06)*7000.+uCloudOff*.6;float ci=texture(uN3,vec3(cq/vec2(26000.,9000.),.3)).r*texture(uN3,vec3(cq/vec2(9000.,2600.),.7)).g;ci=smoothstep(.22,.75,ci)*.42*smoothstep(.03,.25,d.y);
        vec3 cc=keyC*(.05+.25*pow(max(mu,0.),8.))+amb*.3;L+=T*cc*ci;T*=1.-ci;gl_FragColor=vec4(L,T);}`,
      { ...U, uN3: { value: this.noise3 }, cam: { value: new THREE.Vector2() }, key: U.uKey, keyC: { value: new THREE.Color() } });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uDisk: { value: 1 }, uN3: { value: this.noise3 } },
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*500.,1.);gl_Position=p.xyww;}',
      fragmentShader: `${GLSL}uniform sampler2D uCloudA,uCloudB;uniform float uDisk;varying vec3 d;
      void main(){vec3 v=normalize(d);vec3 c=skyRad(v);float mu=dot(v,uSun);
        float disk=smoothstep(.99996,.99999,mu);c+=uSunE*disk*340.*uDisk*smoothstep(-.02,.01,v.y);
        if(uNight>.01&&v.y>0.){vec3 a=abs(v);vec2 q=(a.y>a.x&&a.y>a.z?v.xz/a.y:a.x>a.z?v.yz/a.x+7.:v.xy/a.z+13.)*150.;vec2 i=floor(q),r=h22(i);float s=pow(h21(i+3.),26.)*smoothstep(.16,.0,length(fract(q)-.2-.6*r));
          float mw=exp(-pow(dot(v,normalize(vec3(.5,.35,-.8)))*3.2,2.));c+=uNight*(s*mix(vec3(1.,.8,.6),vec3(.7,.85,1.2),r.x)*(1.5+2.*mw)+mw*vec3(.010,.011,.016)*(.4+fbm3(q*.05)));
          float mm=dot(v,uKey);vec3 mr=normalize(v-uKey*mm);c+=uNight*smoothstep(.99985,.99990,mm)*vec3(1.6,1.62,1.55)*(.65+.5*fbm3(v.xy*190.))*uDisk+uNight*pow(max(mm,0.),900.)*.03;}
        if(v.y>.0){vec2 u=vec2(atan(v.z,v.x)/6.2831853,sqrt(asin(v.y)/1.5707963));u.x=fract(u.x);vec4 cl=mix(textureLod(uCloudA,u,0.),textureLod(uCloudB,u,0.),uCloudMix);c=c*cl.a+cl.rgb;}
        gl_FragColor=vec4(min(c,vec3(900.)),1.);}` }));
    this.dome.frustumCulled = false; this.dome.renderOrder = 5;
    this.pm = new THREE.PMREMGenerator(r); this.envScene = new THREE.Scene(); this.envDome = this.dome.clone(); this.envDome.material = this.dome.material.clone(); this.envDome.material.uniforms = { ...U, uDisk: { value: 0 }, uN3: { value: this.noise3 } };
    this.envScene.add(this.envDome); const gd = new THREE.Mesh(new THREE.CircleGeometry(400, 24).rotateX(-Math.PI / 2).translate(0, -40, 0), new THREE.MeshBasicMaterial({ color: 0x20241a })); this.ground = gd; this.envScene.add(gd);
    this.shadowRT = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false }); U.uTSh.value = this.shadowRT.texture;
    this.ts = new Pass(`uniform sampler2D uH;uniform vec3 key;float H(vec2 p){vec2 g=p/${CELL}+${N / 2}.-.0;ivec2 i=ivec2(clamp(g,0.,${N - 2}.));return texelFetch(uH,i,0).r;}
      void main(){vec2 p=(vUv-.5)*${SIZE}.;float h=max(H(p),0.)+1.5,s=1.;vec2 d=normalize(key.xz+1e-5);float sl=key.y/max(length(key.xz),1e-4),t=14.;
        for(int i=0;i<72;i++){float y=h+sl*t;if(y>830.)break;float q=H(p+d*t);s=min(s,.5+(y-q)/(t*.028+2.));if(s<=0.)break;t*=1.055;t+=5.;}
        gl_FragColor=vec4(vec3(clamp(s,0.,1.)),1.);}`, { uH: U.uH, key: U.uKey });
    this.lastKey = new THREE.Vector3(9, 9, 9); this.lastSky = new THREE.Vector3(9, 9, 9);
  }
  /** direct sun colour after the trip through the air (mirrors ATMO on the CPU) */
  sunColor(dir, out) {
    const RG = 6360e3, RT = 6460e3, y0 = RG + 260, b = y0 * dir.y, t = -b + Math.sqrt(b * b - y0 * y0 + RT * RT); const o = [0, 0, 0], n = 24;
    for (let i = 0; i < n; i++) { const s = (i + .5) / n * t, h = Math.max(0, Math.hypot(Math.hypot(dir.x, dir.z) * s, y0 + dir.y * s) - RG); o[0] += Math.exp(-h / 8000) * t / n; o[1] += Math.exp(-h / 1200) * t / n; o[2] += Math.max(0, 1 - Math.abs(h - 25e3) / 15e3) * t / n; }
    const vis = THREE.MathUtils.smoothstep(dir.y, -.025, .02), k = (r, z) => Math.exp(-(r * 1e-6 * o[0] + 7.2e-6 * o[1] + z * 1e-6 * o[2])) * 22 * vis;
    return out.setRGB(k(5.802, .65), k(13.558, 1.881), k(33.1, .085));
  }
  update(sun, camPos, light, force) {
    const r = this.r, night = 1 - THREE.MathUtils.smoothstep(sun.y, -.16, -.02); U.uSun.value.copy(sun); U.uNight.value = night; this.sunColor(sun, U.uSunE.value);
    const over = 1 - .8 * THREE.MathUtils.smoothstep(U.uCover.value, .62, .95);
    if (sun.y > -.045) { U.uKey.value.copy(sun); if (U.uKey.value.y < .02) { U.uKey.value.y = .02; U.uKey.value.normalize(); } light.copy(U.uSunE.value).multiplyScalar(over); }
    else { U.uKey.value.set(-.45, .62, .42).normalize(); light.setRGB(.17, .21, .30).multiplyScalar(over * THREE.MathUtils.smoothstep(-sun.y, .045, .16)); }
    this.cloud.u.keyC.value.copy(light).multiplyScalar(1 / Math.max(over, .4));
    if (force || this.lastSky.distanceToSquared(sun) > 2e-6) { this.sky.render(r, this.lut); this.lastSky.copy(sun); }
    if (force || this.lastKey.distanceToSquared(U.uKey.value) > 1e-5) { this.ts.render(r, this.shadowRT); this.lastKey.copy(U.uKey.value); }
    this.cloud.u.cam.value.set(camPos.x, camPos.z);
    if (force) { for (const t of [this.A, this.B]) { t.scissorTest = false; } this.cloud.render(r, this.A); this.cloud.render(r, this.B); U.uCloudMix.value = 0; this.front = 0; this.tile = 0; this.env(); return; }
    // refresh a slice of the hidden panorama each frame, then cross-fade to it
    const n = this.tiles, back = this.front ? this.A : this.B, i = this.tile++;
    if (i < n) { const w = Math.ceil(this.cw / n); back.scissorTest = true; back.scissor.set(i * w, 0, w, this.ch); this.cloud.render(r, back); back.scissorTest = false; }
    else { const f = Math.min(1, (i - n) / (n * .5)); U.uCloudMix.value = this.front ? 1 - f : f; if (f >= 1) { this.front ^= 1; this.tile = 0; this.env(); } }
  }
  env() {
    const e = U.uSunE.value, k = Math.max(0, U.uSun.value.y), a = U.uCover.value > .7 ? .6 : 1; this.ground.material.color.setRGB(.028 * e.r * k * a + .02 * (1 - U.uNight.value), .033 * e.g * k * a + .022 * (1 - U.uNight.value), .018 * e.b * k * a + .02 * (1 - U.uNight.value));
    const old = this.envRT; this.envRT = this.pm.fromScene(this.envScene, 0, .1, 1000); if (this.scene) this.scene.environment = this.envRT.texture; old?.dispose();
  }
}

function rnd(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export { rnd };
function makeNoise3() {
  const n = 64, D = new Uint8Array(n * n * n * 4), R = rnd(4);
  const wor = (c) => { const P = new Float32Array(c * c * c * 3).map(() => R()), o = new Float32Array(n * n * n); let q = 0;
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * c, Y = y / n * c, Z = z / n * c, a = X | 0, b = Y | 0, d = Z | 0; let m = 9;
      for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const s = (((d + k + c) % c) * c * c + ((b + j + c) % c) * c + ((a + i + c) % c)) * 3, u = a + i + P[s] - X, v = b + j + P[s + 1] - Y, w = d + k + P[s + 2] - Z, l = u * u + v * v + w * w; if (l < m) m = l; }
      o[q++] = 1 - Math.min(1, Math.sqrt(m)); } return o; };
  const val = (c) => { const P = new Float32Array(c * c * c).map(() => R()), o = new Float32Array(n * n * n), s = (t) => t * t * (3 - 2 * t), g = (x, y, z) => P[(z % c) * c * c + (y % c) * c + (x % c)]; let q = 0;
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * c, Y = y / n * c, Z = z / n * c, a = X | 0, b = Y | 0, d = Z | 0, u = s(X - a), v = s(Y - b), w = s(Z - d), L = (p, r, t) => p + (r - p) * t;
      o[q++] = L(L(L(g(a, b, d), g(a + 1, b, d), u), L(g(a, b + 1, d), g(a + 1, b + 1, d), u), v), L(L(g(a, b, d + 1), g(a + 1, b, d + 1), u), L(g(a, b + 1, d + 1), g(a + 1, b + 1, d + 1), u), v), w); } return o; };
  const w1 = wor(4), w2 = wor(8), w3 = wor(16), v1 = val(4), v2 = val(8), v3 = val(16);
  for (let i = 0; i < n * n * n; i++) { const p = v1[i] * .55 + v2[i] * .3 + v3[i] * .15, w = w1[i] * .6 + w2[i] * .28 + w3[i] * .12; D[i * 4] = Math.min(255, Math.max(0, (p * .55 + w * .75 - .08) * 255)); D[i * 4 + 1] = (w2[i] * .65 + w3[i] * .35) * 255; D[i * 4 + 2] = w3[i] * 255; D[i * 4 + 3] = 255; }
  const t = new THREE.Data3DTexture(D, n, n, n); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
function makeWeather() {
  const n = 256, D = new Uint8Array(n * n * 4), R = rnd(8), s = (t) => t * t * (3 - 2 * t);
  const val = (c) => { const P = new Float32Array(c * c).map(() => R()); return (x, y) => { const X = x / n * c, Y = y / n * c, a = X | 0, b = Y | 0, u = s(X - a), v = s(Y - b), g = (i, j) => P[(j % c) * c + (i % c)]; return (g(a, b) * (1 - u) + g(a + 1, b) * u) * (1 - v) + (g(a, b + 1) * (1 - u) + g(a + 1, b + 1) * u) * v; }; };
  const f = (a) => { const o = [val(a), val(a * 2), val(a * 4), val(a * 8)]; return (x, y) => o[0](x, y) * .62 + o[1](x, y) * .28 + o[2](x, y) * .10; }, A = f(5), B = f(7);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, c = (v) => Math.min(255, Math.max(0, ((v - .5) * 1.9 + .5) * 255)); D[i] = c(A(x, y)); D[i + 1] = c(B(x, y)); D[i + 3] = 255; }
  const t = new THREE.DataTexture(D, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
