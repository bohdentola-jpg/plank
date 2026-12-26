// HDR frame: MSAA scene target -> AO, bloom, sun shafts -> motion blur + film response.
import * as THREE from 'three';
import { Pass, rt, GLSL, U } from './gfx.js';
const DEPTH = 'uniform sampler2D tD;uniform mat4 iP;vec3 vpos(vec2 u){float z=texture2D(tD,u).r;vec4 p=iP*vec4(u*2.-1.,z*2.-1.,1.);return p.xyz/p.w;}';
export class Post {
  constructor(r, q) { this.r = r; this.q = q; this.exposure = .4; this.mblur = 1; this.prevVP = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.flash = 0;
    this.ao = new Pass(`${DEPTH}uniform vec2 px;uniform float prj;void main(){vec3 p=vpos(vUv);if(-p.z>260.){gl_FragColor=vec4(1);return;}
      vec3 a=vpos(vUv+vec2(px.x,0.))-p,b=p-vpos(vUv-vec2(px.x,0.)),c=vpos(vUv+vec2(0.,px.y))-p,d=p-vpos(vUv-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
      float R=.75-p.z*.012,o=0.,ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,sr=min(R*prj/-p.z,.18);
      for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,an=ph+f*19.;vec2 u=vUv+vec2(cos(an),sin(an))*sr*sqrt(f)*vec2(px.x/px.y,1.);vec3 v=vpos(u)-p;float l=dot(v,v);o+=max(0.,dot(v,n)-.02+p.z*.0009)/(l+.05)*smoothstep(R*R*2.,0.,l);}
      gl_FragColor=vec4(vec3(clamp(1.-o*.26*sqrt(R),0.,1.)),1.);}`, { tD: { value: null }, iP: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, prj: { value: 1 } });
    this.aoB = new Pass(`${DEPTH}uniform sampler2D t;uniform vec2 d;void main(){float z=vpos(vUv).z,s=0.,w=0.;for(int i=-3;i<=3;i++){vec2 u=vUv+d*float(i);float k=exp(-abs(vpos(u).z-z)*(6./(1.-z*.08)))*(1.-abs(float(i))*.18);s+=texture2D(t,u).r*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}`, { t: { value: null }, d: { value: new THREE.Vector2() }, tD: this.ao.u.tD, iP: this.ao.u.iP });
    this.dn = new Pass('uniform sampler2D t;uniform vec2 px;uniform float first;vec3 s(vec2 o){vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(60.));return first>.5?c/(1.+max(c.r,max(c.g,c.b))*.06):c;}void main(){vec3 c=s(vec2(0))*.125+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125+(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125+(s(vec2(0,-2))+s(vec2(0,2))+s(vec2(-2,0))+s(vec2(2,0)))*.0625;gl_FragColor=vec4(c,1.);}', { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = new Pass('uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,vUv).rgb*4.;for(int i=0;i<4;i++){float a=float(i);vec2 s=vec2(mod(a,2.)*2.-1.,step(2.,a)*2.-1.);c+=texture2D(t,vUv+s*px).rgb+2.*texture2D(t,vUv+(i<2?vec2(s.x,0.):vec2(0.,s.x))*px).rgb;}gl_FragColor=vec4(c/16.*k,1.);}', { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.rays = new Pass('uniform sampler2D t,tD;uniform vec3 s;void main(){vec2 d=(s.xy-vUv)/36.;vec3 c=vec3(0);vec2 u=vUv+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));float w=1.;for(int i=0;i<36;i++){float z=step(.99999,texture2D(tD,u).r);c+=min(texture2D(t,u).rgb,vec3(14.))*z*w;w*=.965;u+=d;}gl_FragColor=vec4(c/36.*s.z,1.);}', { t: { value: null }, tD: this.ao.u.tD, s: { value: new THREE.Vector3() } });
    this.out = new Pass(`${GLSL}uniform sampler2D t,tD,tAO,tB,tR;uniform mat4 iVP,pVP;uniform vec2 px;uniform float ex,mb,fl,sat,boost;uniform vec3 cp;
      // AgX-style film curve: rolls highlights to white instead of clipping hue
      vec3 agx(vec3 c){c=mat3(.842479,.0423283,.0423757,.0784336,.878469,.0784336,.0792237,.0791661,.879143)*c;c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);vec3 x2=c*c,x4=x2*x2;c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
        float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.36));c=l+(c-l)*sat;c=mat3(1.19688,-.0528969,-.0529716,-.0980209,1.1519,-.0980434,-.0990297,-.0989612,1.15107)*c;return max(c,0.);}
      vec3 S(vec2 u){return texture2D(t,u).rgb;}
      void main(){vec2 u=vUv;vec2 q=u-.5;
        if(uRain>.05){vec2 g=u*vec2(px.y/px.x,1.)*13.;vec2 i=floor(g),r=h22(i);float ph=fract(uTime*.13*(r.x+.4)+r.y),sz=.34*(1.-ph)*step(.55,h21(i+7.))*uRain;vec2 f=fract(g)-.5-(r-.5)*.5;f.y+=ph*.25;float l=length(f*vec2(1.,.8));if(l<sz)u+=f*.09*(1.-l/sz);}
        vec4 c0=texture2D(t,u);float z=texture2D(tD,u).r;vec3 c=c0.rgb;float still=c0.a;
        if(mb>0.&&still>.5){vec4 w=iVP*vec4(u*2.-1.,z*2.-1.,1.);w/=w.w;vec4 p=pVP*w;vec2 v=(u-(p.xy/p.w*.5+.5))*mb;float L=length(v);v*=min(1.,.045/max(L,1e-5));
          if(L*.5>px.y){float j=h21(gl_FragCoord.xy+fract(uTime)*61.)-.5,n=1.;for(int i=0;i<9;i++){vec2 a=u+v*((float(i)+.5+j)/9.-.5);vec4 s=texture2D(t,a);float k=step(.5,s.a);c+=s.rgb*k;n+=k;}c/=n;}}
        else {vec3 b=S(u+vec2(px.x,0.))+S(u-vec2(px.x,0.))+S(u+vec2(0.,px.y))+S(u-vec2(0.,px.y));c=max(c+(c-min(b*.25,c*4.))*.16,0.);}
        float ao=texture2D(tAO,u).r;c*=mix(vec3(1),mix(vec3(ao*ao*.4+ao*.6),vec3(1),.12),step(z,.99999));
        float ca=dot(q,q)*.004*(1.+boost*2.);vec3 bl=vec3(texture2D(tB,u+q*ca).r,texture2D(tB,u).g,texture2D(tB,u-q*ca).b);c=mix(c,bl,.035)+bl*.008;c+=texture2D(tR,u).rgb;
        c*=ex*(1.-.62*dot(q,q)*(1.+.4*boost));c+=fl;c=agx(c);c=pow(c,vec3(.985,1.,1.01));
        c+=(h21(gl_FragCoord.xy+fract(uTime*7.3)*311.)-.5)*.014;gl_FragColor=vec4(c,1.);}`,
      { ...U, t: { value: null }, tD: this.ao.u.tD, tAO: { value: null }, tB: { value: null }, tR: { value: null }, iVP: { value: new THREE.Matrix4() }, pVP: { value: this.prevVP }, px: { value: new THREE.Vector2() }, ex: { value: 1 }, mb: { value: 1 }, fl: { value: 0 }, sat: { value: 1.32 }, boost: { value: 0 }, cp: { value: new THREE.Vector3() } });
  }
  size(w, h) {
    for (const t of [this.hdr, this.a1, this.a2, this.ry, ...(this.b || [])]) t?.dispose(); this.hdr?.depthTexture?.dispose(); this.w = w; this.h = h;
    const d = new THREE.DepthTexture(w, h, THREE.UnsignedInt248Type, undefined, undefined, undefined, undefined, undefined, undefined, THREE.DepthStencilFormat);
    this.hdr = rt(w, h, { depthBuffer: true, stencilBuffer: true, samples: this.q.msaa, depthTexture: d });
    const W = w >> 1, H = h >> 1; this.a1 = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }); this.a2 = this.a1.clone(); this.ry = rt(w >> 2, h >> 2); this.b = []; for (let i = 1; i < 7; i++) this.b.push(rt(Math.max(2, w >> i), Math.max(2, h >> i)));
    this.out.u.px.value.set(1 / w, 1 / h); this.ao.u.px.value.set(1 / w, 1 / h); this.ao.u.tD.value = d;
  }
  render(scene, cam, target = null) {
    const r = this.r, q = this.q; r.setRenderTarget(this.hdr); r.clear(); r.render(scene, cam);
    this.ao.u.iP.value.copy(cam.projectionMatrixInverse); this.ao.u.prj.value = cam.projectionMatrix.elements[5] * .5;
    if (q.ao) { this.ao.render(r, this.a1); this.aoB.u.t.value = this.a1.texture; this.aoB.u.d.value.set(2 / this.w, 0); this.aoB.render(r, this.a2); this.aoB.u.t.value = this.a2.texture; this.aoB.u.d.value.set(0, 2 / this.h); this.aoB.render(r, this.a1); } else { r.setClearColor(0xffffff, 1); r.setRenderTarget(this.a1); r.clear(); r.setClearColor(0, 1); }
    let src = this.hdr; this.b.forEach((t, i) => { this.dn.u.t.value = src.texture; this.dn.u.px.value.set(1 / src.width, 1 / src.height); this.dn.u.first.value = i ? 0 : 1; this.dn.render(r, t); src = t; });
    const ac = r.autoClear; r.autoClear = false; for (let i = this.b.length - 2; i >= 0; i--) { this.up.u.t.value = this.b[i + 1].texture; this.up.u.px.value.set(1 / this.b[i + 1].width, 1 / this.b[i + 1].height); this.up.u.k.value = .82; this.up.render(r, this.b[i]); } r.autoClear = ac;
    const s = U.uSun.value.clone().multiplyScalar(1000).add(cam.position).project(cam), vis = s.z < 1 && U.uSun.value.y > -.02 ? THREE.MathUtils.smoothstep(1.7 - Math.hypot(s.x, s.y), 0, 1) : 0;
    this.rays.u.t.value = this.b[1].texture; this.rays.u.s.value.set(s.x * .5 + .5, s.y * .5 + .5, vis * .13); this.rays.render(r, this.ry);
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const o = this.out.u; o.iVP.value.copy(this.vp).invert(); o.t.value = this.hdr.texture; o.tAO.value = this.a1.texture; o.tB.value = this.b[0].texture; o.tR.value = this.ry.texture; o.ex.value = this.exposure; o.mb.value = this.mblur; o.fl.value = this.flash;
    this.out.render(r, target); this.prevVP.copy(this.vp);
  }
}
