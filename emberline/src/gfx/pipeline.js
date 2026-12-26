// HDR frame: MSAA scene -> AO -> bloom -> god rays -> filmic grade.
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
const T = () => ({ value: null });

export class Pipeline {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, alpha: false });
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.info.autoReset = false;
    this.fs = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.fs.frustumCulled = false;
    this.fscene = new THREE.Scene(); this.fscene.add(this.fs); this.fcam = new THREE.Camera();
    this.scale = 1; this.samples = 4; this.useAO = true; this.useBloom = true; this.useRays = true;
    this.fx = { hurt: 0, low: 0, flash: 0, ca: 0.0, vig: 0.2, fade: 0, scope: 0, desat: 0 };

    this.ao = mk(`uniform sampler2D tD; uniform mat4 uIP; uniform vec2 uPx; uniform float uProj;
      vec3 P(vec2 u){ float d=texture2D(tD,u).x; vec4 p=uIP*vec4(vec3(u,d)*2.-1.,1.); return p.xyz/p.w; }
      void main(){ float d=texture2D(tD,vUv).x; if(d>=.99999){ gl_FragColor=vec4(1.); return; }
        vec3 p=P(vUv); vec3 r=P(vUv+vec2(uPx.x,0.)),l=P(vUv-vec2(uPx.x,0.)),u=P(vUv+vec2(0.,uPx.y)),b=P(vUv-vec2(0.,uPx.y));
        vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l, dy=abs(u.z-p.z)<abs(p.z-b.z)?u-p:p-b; vec3 n=normalize(cross(dx,dy));
        float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832; float R=.75; float rs=clamp(R*uProj/-p.z,.004,.12); float o=0.;
        for(int i=0;i<12;i++){ float k=(float(i)+.5)/12.; float a=ph+float(i)*2.39996; vec2 q=vUv+vec2(cos(a)*uPx.x/uPx.y,sin(a))*rs*k; vec3 v=P(q)-p; float vv=dot(v,v),vn=dot(v,n)-.012*-p.z*.12; o+=max(vn,0.)/(vv+.02)*max(0.,1.-vv/(R*R*1.6)); }
        float a=clamp(1.-o*.17,0.,1.); a=mix(a,1.,smoothstep(45.,90.,-p.z)); gl_FragColor=vec4(a,-p.z,0.,1.); }`,
      { tD: T(), uIP: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uProj: { value: 1 } });
    this.aoBlur = mk(`uniform sampler2D tA; uniform vec2 uPx; void main(){ vec2 c=texture2D(tA,vUv).xy; float s=0.,w=0.; for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){ vec2 a=texture2D(tA,vUv+vec2(x,y)*uPx).xy; float k=exp(-abs(a.y-c.y)*4./(1.+c.y*.15)); s+=a.x*k; w+=k; } gl_FragColor=vec4(s/max(w,1e-3),c.y,0.,1.); }`, { tA: T(), uPx: { value: new THREE.Vector2() } });
    this.pre = mk(`uniform sampler2D tC,tV; uniform vec2 uPx; void main(){ vec3 s=vec3(0.); for(int x=0;x<2;x++)for(int y=0;y<2;y++){ vec2 u=vUv+(vec2(x,y)-.5)*uPx; vec4 v=texture2D(tV,u); vec3 c=v.rgb+texture2D(tC,u).rgb*(1.-v.a); c=min(c,vec3(24.)); float l=max(c.r,max(c.g,c.b)); s+=c*smoothstep(.9,2.4,l)/(1.+l*.12); } gl_FragColor=vec4(s*.25,1.); }`, { tC: T(), tV: T(), uPx: { value: new THREE.Vector2() } });
    this.down = mk(`uniform sampler2D tC; uniform vec2 uPx; void main(){ vec3 s=texture2D(tC,vUv).rgb*4.; s+=texture2D(tC,vUv+uPx).rgb+texture2D(tC,vUv-uPx).rgb+texture2D(tC,vUv+vec2(uPx.x,-uPx.y)).rgb+texture2D(tC,vUv+vec2(-uPx.x,uPx.y)).rgb; gl_FragColor=vec4(s/8.,1.); }`, { tC: T(), uPx: { value: new THREE.Vector2() } });
    this.up = mk(`uniform sampler2D tC; uniform vec2 uPx; uniform float uK; void main(){ vec3 s=vec3(0.); s+=texture2D(tC,vUv+vec2(-2.,0.)*uPx).rgb+texture2D(tC,vUv+vec2(2.,0.)*uPx).rgb+texture2D(tC,vUv+vec2(0.,2.)*uPx).rgb+texture2D(tC,vUv+vec2(0.,-2.)*uPx).rgb; s+=2.*(texture2D(tC,vUv+vec2(-1.,1.)*uPx).rgb+texture2D(tC,vUv+vec2(1.,1.)*uPx).rgb+texture2D(tC,vUv+vec2(1.,-1.)*uPx).rgb+texture2D(tC,vUv+vec2(-1.,-1.)*uPx).rgb); gl_FragColor=vec4(s/12.*uK,1.); }`, { tC: T(), uPx: { value: new THREE.Vector2() }, uK: { value: 1 } });
    this.up.blending = THREE.CustomBlending; this.up.blendSrc = this.up.blendDst = THREE.OneFactor; this.up.transparent = true;
    this.rays = mk(`uniform sampler2D tC,tD; uniform vec2 uS; uniform float uA; void main(){ vec2 d=(uS-vUv)/28.; vec2 u=vUv; float w=1.; vec3 s=vec3(0.); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); u+=d*j; for(int i=0;i<28;i++){ float k=step(.99999,texture2D(tD,u).x); s+=min(texture2D(tC,u).rgb,vec3(6.))*k*w*smoothstep(.55,.0,distance(u,uS)); w*=.955; u+=d; } gl_FragColor=vec4(s/28.*uA,1.); }`, { tC: T(), tD: T(), uS: { value: new THREE.Vector2() }, uA: { value: 0 } });
    this.final = mk(`uniform sampler2D tC,tV,tA,tB,tR; uniform vec3 uLift,uGain; uniform float uSat,uExp,uAO,uBl,uTime,uHurt,uLow,uFlash,uCA,uVig,uFade,uDesat,uAsp; uniform vec2 uPx;
      vec3 S(vec2 u){ vec4 v=texture2D(tV,u); vec3 c=texture2D(tC,u).rgb; if(uAO>0.)c*=mix(1.,texture2D(tA,u).x,uAO); return v.rgb+c*(1.-v.a); }
      vec3 aces(vec3 x){ const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777); const mat3 b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uTime)*43758.5453); }
      void main(){ vec2 q=vUv-.5; float r2=dot(q,q); vec2 u=vUv; float ca=(uCA+.0005)*r2*4.; vec3 c;
        vec3 m=S(u); c=vec3(S(u+q*ca).r,m.g,S(u-q*ca).b);
        vec3 bl=(S(u+vec2(uPx.x,0.))+S(u-vec2(uPx.x,0.))+S(u+vec2(0.,uPx.y))+S(u-vec2(0.,uPx.y)))*.25; c=max(c+clamp((c-bl)*.35,-.25,.25),0.);
        c+=texture2D(tB,u).rgb*uBl+texture2D(tR,u).rgb; c*=uExp; c=aces(c*1.7); c=pow(c,vec3(1./2.2));
        c=c*uGain+uLift*(1.-c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uSat*(1.-uDesat)); c=mix(c,c*c*(3.-2.*c),.22);
        c*=1.-uVig*smoothstep(.12,.75,r2*1.6); float e=smoothstep(.10,.55,r2*(1.+.25*sin(uTime*5.)*uLow)); c=mix(c,vec3(.42,.02,.01)*l*1.4,e*clamp(uHurt+uLow*.55,0.,.85));
        c+=(h(gl_FragCoord.xy)-.5)*.028; c=mix(c,vec3(1.),uFlash); c*=1.-uFade; gl_FragColor=vec4(c,1.); }`,
      { tC: T(), tV: T(), tA: T(), tB: T(), tR: T(), uLift: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3(1, 1, 1) }, uSat: { value: 1 }, uExp: { value: 1 }, uAO: { value: .9 }, uBl: { value: .16 }, uTime: { value: 0 }, uHurt: { value: 0 }, uLow: { value: 0 }, uFlash: { value: 0 }, uCA: { value: 0 }, uVig: { value: .3 }, uFade: { value: 0 }, uDesat: { value: 0 }, uAsp: { value: 1 }, uPx: { value: new THREE.Vector2() } });
    this.black = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.black.needsUpdate = true;
    this.t = 0;
  }

  setQuality(q) {
    const Q = {
      low: { samples: 0, ao: false, rays: false, px: 0.8 }, medium: { samples: 2, ao: true, rays: false, px: 1 },
      high: { samples: 4, ao: true, rays: true, px: 1.25 }, ultra: { samples: 4, ao: true, rays: true, px: 2 },
    }[q];
    this.samples = Q.samples; this.useAO = Q.ao; this.useRays = Q.rays; this.maxPx = Q.px; this.resize();
  }

  resize() {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, this.maxPx || 1);
    this.r.setPixelRatio(pr); this.r.setSize(w, h, false);
    const W = Math.max(64, Math.round(w * pr * this.scale)), H = Math.max(64, Math.round(h * pr * this.scale));
    this.W = W; this.H = H; this.aspect = w / h;
    for (const t of this.rts || []) t.dispose();
    const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    const dt = new THREE.DepthTexture(W, H); dt.type = THREE.UnsignedIntType;
    this.rt = new THREE.WebGLRenderTarget(W, H, { ...HF, samples: this.samples, depthBuffer: true, depthTexture: dt });
    this.vm = new THREE.WebGLRenderTarget(W, H, { ...HF, samples: this.samples, depthBuffer: true });
    const w2 = W >> 1, h2 = H >> 1;
    this.a1 = new THREE.WebGLRenderTarget(w2, h2, HF); this.a2 = new THREE.WebGLRenderTarget(w2, h2, HF);
    this.gr = new THREE.WebGLRenderTarget(W >> 2, H >> 2, HF);
    this.b = [];
    for (let i = 0, x = w2, y = h2; i < 6 && y > 4; i++, x >>= 1, y >>= 1) this.b.push(new THREE.WebGLRenderTarget(x, y, HF));
    this.rts = [this.rt, this.vm, this.a1, this.a2, this.gr, ...this.b];
  }

  pass(mat, target, clear = true) {
    this.fs.material = mat; this.r.setRenderTarget(target); this.r.autoClear = clear; this.r.render(this.fscene, this.fcam); this.r.autoClear = true;
  }

  render(scene, cam, vScene, vCam, sky, dt) {
    const { r } = this; this.t = (this.t + dt) % 100;
    r.info.reset();
    r.setRenderTarget(this.rt); r.setClearColor(0, 1); r.clear(); r.render(scene, cam);
    const drew = !!vScene;
    r.setRenderTarget(this.vm); r.setClearColor(0, 0); r.clear();
    if (drew) { const sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.render(vScene, vCam); r.shadowMap.autoUpdate = sm; }
    const f = this.final.uniforms, px = (t) => new THREE.Vector2(1 / t.width, 1 / t.height);
    if (this.useAO) {
      const u = this.ao.uniforms; u.tD.value = this.rt.depthTexture; u.uIP.value.copy(cam.projectionMatrixInverse); u.uPx.value.copy(px(this.a1)); u.uProj.value = cam.projectionMatrix.elements[5] * 0.5;
      this.pass(this.ao, this.a1);
      this.aoBlur.uniforms.tA.value = this.a1.texture; this.aoBlur.uniforms.uPx.value.copy(px(this.a1)); this.pass(this.aoBlur, this.a2);
    }
    this.pre.uniforms.tC.value = this.rt.texture; this.pre.uniforms.tV.value = this.vm.texture; this.pre.uniforms.uPx.value.copy(px(this.rt)); this.pass(this.pre, this.b[0]);
    for (let i = 1; i < this.b.length; i++) { this.down.uniforms.tC.value = this.b[i - 1].texture; this.down.uniforms.uPx.value.copy(px(this.b[i - 1])); this.pass(this.down, this.b[i]); }
    for (let i = this.b.length - 1; i > 0; i--) { this.up.uniforms.tC.value = this.b[i].texture; this.up.uniforms.uPx.value.copy(px(this.b[i])); this.up.uniforms.uK.value = 0.9; this.pass(this.up, this.b[i - 1], false); }
    let rayTex = this.black;
    if (this.useRays && sky && !sky.p.night) {
      const s = cam.position.clone().addScaledVector(sky.dir, 100).project(cam), fw = new THREE.Vector3(); cam.getWorldDirection(fw);
      const a = Math.max(0, fw.dot(sky.dir));
      if (a > 0.25) { const u = this.rays.uniforms; u.tC.value = this.rt.texture; u.tD.value = this.rt.depthTexture; u.uS.value.set(s.x * .5 + .5, s.y * .5 + .5); u.uA.value = 0.22 * Math.min(1, (a - 0.25) * 2); this.pass(this.rays, this.gr); rayTex = this.gr.texture; }
    }
    f.tC.value = this.rt.texture; f.tV.value = this.vm.texture; f.tA.value = this.a2.texture; f.tB.value = this.b[0].texture; f.tR.value = rayTex;
    f.uAO.value = this.useAO ? 0.9 : 0; f.uTime.value = this.t; f.uPx.value.copy(px(this.rt));
    const g = sky?.grade; if (g) { f.uLift.value.set(...g.lift); f.uGain.value.set(...g.gain); f.uSat.value = g.sat; f.uExp.value = g.exp * (this.expo || 1); }
    const x = this.fx; f.uHurt.value = x.hurt; f.uLow.value = x.low; f.uFlash.value = x.flash; f.uCA.value = x.ca; f.uVig.value = x.vig; f.uFade.value = x.fade; f.uDesat.value = x.desat;
    this.pass(this.final, null);
  }
}
