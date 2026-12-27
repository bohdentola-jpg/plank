// One material for every solid thing. Patterns, wear, windows and the field markings are
// computed in the shader from position, so markings wrap over walls, planets and ceilings.
import * as T from './three.js';
import { NOISE } from './gfx.js';

const STYLES = ['city', 'concrete', 'turf', 'brick', 'metal', 'tower', 'moss', 'rock', 'train', 'billboard', 'island', 'ice', 'snow', 'iceblock', 'tile', 'grid', 'corerock', 'lava', 'crystal', 'plaza', 'halo', 'hazard', 'street', 'house', 'roof', 'plain'];

export const fieldUniforms = () => ({ uT: { value: 0 }, uKind: { value: 0 }, uL: { value: 50 }, uCap: { value: 0.3 }, uW: { value: 20 }, uLos: { value: -99 }, uFirst: { value: -99 }, uA: { value: new T.Color('#ff7a2f') }, uB: { value: new T.Color('#28c0ff') }, uField: { value: 1 }, uGlow: { value: 1 } });

/** GLSL for the city planet: ring roads, plazas and avenues between districts. */
export function cityGlsl(R, D, links) {
  const v = (d) => `vec3(${d.x.toFixed(4)},${d.y.toFixed(4)},${d.z.toFixed(4)})`;
  let s = `vec3 nn=normalize(vL); float road=1e3; float plaza=0.0; vec3 pc=vec3(0.6); float along=0.0;`;
  D.forEach((q) => { s += `{ float r=acos(clamp(dot(nn,${v(q.dir)}),-1.0,1.0))*${R.toFixed(1)}; float e=abs(r-31.0); if(e<road){road=e; along=atan(dot(nn,${v(q.e)}),dot(nn,${v(q.n)}))*31.0;} if(r<27.0){plaza=1.0; pc=vec3(${q.rgb.join(',')});} }`; });
  links.forEach(([a, b]) => { const c = D[a].dir.clone().cross(D[b].dir), ang = c.length(); c.normalize(); const dots = D[a].dir.dot(D[b].dir), ta = D[a].e; void ang; void ta;
    s += `{ float e=abs(dot(nn,${v(c)}))*${R.toFixed(1)}; float da=dot(nn,${v(D[a].dir)}), db=dot(nn,${v(D[b].dir)}); if(da>${(dots - 0.0).toFixed(4)}&&db>${dots.toFixed(4)}&&da<cos(31.0/${R.toFixed(1)})&&db<cos(31.0/${R.toFixed(1)})&&e<road){ road=e; along=acos(da)*${R.toFixed(1)}; } }`; });
  return s;
}

export function surface(look, fu, o = {}) {
  const st = Math.max(0, STYLES.indexOf(look.s));
  const m = new T.MeshStandardMaterial({ color: look.c || '#888', roughness: 0.8, metalness: 0, side: o.side ?? T.FrontSide });
  if (['ice', 'iceblock'].includes(look.s)) { m.roughness = 0.12;  }
  if (['metal', 'train', 'halo', 'hazard'].includes(look.s)) { m.roughness = 0.42; m.metalness = 0.35; }
  if (look.s === 'tower') { m.roughness = 0.35; m.metalness = 0.3; }
  if (look.s === 'crystal') { m.roughness = 0.15; m.flatShading = true; }
  if (look.s === 'plaza') m.roughness = 0.45;
  m.envMapIntensity = ['ice', 'iceblock', 'crystal'].includes(look.s) ? 0.8 : ['metal', 'train', 'tower', 'halo', 'hazard', 'plaza'].includes(look.s) ? 0.5 : 0.22;
  if (look.glow) { m.emissive = new T.Color(look.c); m.emissiveIntensity = look.glow; }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, fu, { uSeed: { value: o.seed || 0 } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vW; varying vec3 vL; varying vec3 vLN; varying float vSt; ${o.tiles ? 'attribute float aSt;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vLN = normal; vSt = ${o.tiles ? 'aSt' : '0.0'}; vec4 wp0 = vec4(position,1.0);
      #ifdef USE_INSTANCING
        wp0 = instanceMatrix * wp0; vL = wp0.xyz;
      #else
        vL = position;
      #endif
      vW = (modelMatrix * wp0).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; varying vec3 vL; varying vec3 vLN; varying float vSt; uniform float uT,uKind,uL,uCap,uW,uLos,uFirst,uField,uGlow,uSeed; uniform vec3 uA,uB;
      ${NOISE}
      float gH; vec3 gE; float gR;
      vec2 cellv(vec2 p){ vec2 i=floor(p), f=fract(p); float a=9.0,b=9.0; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=vec2(hash1(vec3(i+g,1.0)),hash1(vec3(i+g,2.0))); float d=length(g+o-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return vec2(a,b); }
      float lineAA(float x,float w){ float f=fwidth(x)+1e-4; return smoothstep(w+f,w-f*0.2,abs(x)); }`)
      .replace('#include <map_fragment>', `
      { gH=0.0; gE=vec3(0.0); gR=1.0; vec3 an=abs(vLN); vec2 uv=an.y>an.x&&an.y>an.z?vL.xz:(an.x>an.z?vL.zy:vL.xy); bool topF=vLN.y>0.6;
        float n=fbm(vL*0.35+uSeed), fn=fbm(vL*2.2); vec3 c=diffuseColor.rgb; float dist=length(vViewPosition); float near=smoothstep(60.0,12.0,dist);
        ${{
    concrete: `c*=0.72+0.5*n; vec2 v=cellv(uv*0.16); float cr=smoothstep(0.05,0.0,v.y-v.x)*step(0.42,n); c*=1.0-cr*0.55; gH=-cr*0.08+fn*0.03; vec2 g=fract(uv/7.0); float j=step(g.x,0.012)+step(g.y,0.012); c*=1.0-j*0.35; c=mix(c,vec3(0.32,0.45,0.22),cr*0.4*step(0.5,fn));`,
    turf: `c*=0.75+0.45*n+0.16*fn; float mow=step(0.5,fract(vW.x/16.0)); c*=0.9+0.17*mow; gH=fn*0.05*near;`,
    street: `c*=0.8+0.35*n; gH=fn*0.02; vec2 g=fract(uv/9.0); c*=1.0-0.25*(step(g.x,0.01)+step(g.y,0.01));`,
    brick: `vec2 b=uv*vec2(0.55,1.35); b.x+=step(1.0,mod(b.y,2.0))*0.5; vec2 f=fract(b); float mort=max(step(f.x,0.05),step(f.y,0.11)); float id=hash1(vec3(floor(b),3.0)); c*=0.72+0.4*id+0.2*n; c=mix(c,vec3(0.55,0.5,0.46),mort*0.55); gH=-mort*0.05;`,
    metal: `vec2 g=fract(uv/2.6); float seam=max(smoothstep(0.03,0.0,min(g.x,1.0-g.x)),smoothstep(0.03,0.0,min(g.y,1.0-g.y))); c*=0.85+0.3*n; c*=1.0-seam*0.45; float rv=smoothstep(0.045,0.03,length(abs(g-0.5)-0.42)); c*=1.0-rv*0.3; gH=-seam*0.05; c=mix(c,vec3(0.35,0.18,0.1),smoothstep(0.62,0.8,fn*0.6+n*0.5)*0.5); gR=0.8+n*0.5;`,
    tower: `c*=0.8+0.25*n; if(topF){ vec2 g=fract(uv/4.0); float s=step(g.x,0.02)+step(g.y,0.02); c=mix(c*1.35,vec3(0.45,0.47,0.6),0.25)*(1.0-0.3*s); gH=-s*0.03; gR=1.8; }`,
    moss: `vec3 c2=vec3(0.10,0.42,0.36), c3=vec3(0.72,0.86,0.38); c=mix(c,c2,smoothstep(0.42,0.62,n)); c=mix(c,c3,smoothstep(0.62,0.7,fbm(vL*0.22+4.0))*0.55); c*=0.82+0.35*fn; float fl=step(0.986,hash1(floor(vL*3.1)))*near*smoothstep(0.34,0.2,length(fract(vL*3.1)-0.5)); c=mix(c,vec3(1.0,0.75,0.85),fl); gH=fn*0.09*near+n*0.2;`,
    rock: `c*=0.62+0.7*n; c*=0.9+0.2*step(0.5,fract(vL.y*0.9+n*2.0)); gH=n*0.35+fn*0.12;`,
    train: `if(topF){ vec2 g=fract(uv/vec2(3.1,2.6)); float s=step(g.x,0.03)+step(g.y,0.03); c*=0.78+0.18*n; c*=1.0-s*0.35; float tr=step(0.94,fract(uv.y*0.055+0.5)); gH=-s*0.05+step(0.5,fract(uv.x*2.0))*step(abs(abs(uv.y)-7.4),0.5)*0.05; } else { float b=smoothstep(0.02,0.0,abs(vL.y-0.6)-0.22); c=mix(c,vec3(0.95,0.9,0.8),b); vec2 w=vec2(fract(uv.x/3.0),vL.y); float win=step(0.16,w.x)*step(w.x,0.84)*step(1.2,w.y)*step(w.y,2.35); c=mix(c,vec3(0.05,0.07,0.12),win); gE+=vec3(1.0,0.75,0.4)*win*0.7*step(0.35,hash1(vec3(floor(uv.x/3.0),1.0,uSeed))); gR=mix(1.0,0.3,win); }`,
    billboard: `vec2 g=uv; float w=sin(g.x*0.9+uT*2.0+sin(g.y*1.3+uT))*0.5+0.5; vec3 k=mix(c,vec3(1.0)-c*0.6,step(0.62,w)); float dt=smoothstep(0.5,0.25,length(fract(g*3.0)-0.5)); c=k*0.25; gE+=k*dt*(1.5+0.4*sin(uT*3.0))*uGlow; float ed=0.0;`,
    island: `if(vLN.y>0.35){ vec3 gr=mix(c,vec3(0.38,0.86,0.72),0.35); c=gr*(0.72+0.5*n)*(0.88+0.22*fn); gH=fn*0.06; } else { c=mix(vec3(0.42,0.33,0.5),vec3(0.62,0.42,0.42),n)*(0.6+0.6*fn); gH=n*0.5; } c=mix(c,vec3(1.0,0.9,0.7),smoothstep(0.06,0.0,abs(vLN.y-0.45))*0.35);`,
    ice: `float v=fbm(vL*0.12+3.0); c=mix(c*0.55,c*1.05,v); vec2 k=cellv(uv*0.10+v*0.6); float ve=smoothstep(0.05,0.0,k.y-k.x); c=mix(c,vec3(0.92,0.98,1.0),ve*0.35); vec2 sk=cellv(uv*vec2(0.9,0.35)); c+=smoothstep(0.03,0.0,sk.y-sk.x)*0.07*near; if(vSt>0.5){ vec2 q=cellv(uv*0.75); float cr=smoothstep(0.09,0.0,q.y-q.x); c=mix(c,vec3(0.02,0.14,0.28),cr*0.9); gH=-cr*0.15; gR=3.0; } if(!topF) c*=0.55;`,
    snow: `c*=0.9+0.16*n; gH=n*0.5+fn*0.05; gE+=vec3(0.5,0.7,1.0)*step(0.992,hash1(floor(vL*7.0)))*0.5*near;`,
    iceblock: `c*=0.65+0.6*n; vec2 q=cellv(uv*0.5); c=mix(c,vec3(1.0),smoothstep(0.06,0.0,q.y-q.x)*0.4); gE+=c*0.10;`,
    tile: `vec2 g=abs(fract(vL.xz/${(o.cell || 5).toFixed(1)}${o.odd ? '+0.5' : ''})-0.5)*2.0; float e=max(g.x,g.y); float s=smoothstep(0.93,0.97,e); c*=0.7+0.45*n; c*=1.0-s*0.6; float inr=lineAA(e-0.72,0.02); c*=1.0-inr*0.3; gH=-s*0.12; gR=0.7; if(!topF&&vLN.y>-0.6){ c*=0.6; gE+=vec3(1.0,0.4,0.12)*0.25; } if(vSt>1.5){ float p=0.5+0.5*sin(uT*16.0); c=mix(c,vec3(0.5,0.05,0.02),0.7); gE+=vec3(1.0,0.16,0.04)*(0.5+p*1.5); }`,
    grid: `c*=0.7+0.4*n; vec2 g=uv/4.0; float l=max(lineAA(fract(g.x+0.5)-0.5,0.008),lineAA(fract(g.y+0.5)-0.5,0.008)); gE+=vec3(0.10,0.75,0.66)*l*0.42; gR=0.45;`,
    corerock: `c*=0.5+0.8*n; float ve=abs(fbm(vL*0.16+9.0)-0.5); gE+=mix(c,vec3(1.0,0.45,0.15),0.6)*smoothstep(0.022,0.0,ve)*1.3*(0.7+0.3*sin(uT+vL.x*0.2)); gH=n*0.5+fn*0.08; c=mix(c,vec3(0.86,0.5,0.32),smoothstep(0.55,0.72,n)*0.4);`,
    lava: `float f=fbm(vL*0.6+vec3(0.0,uT*0.25,0.0)); c=vec3(0.3,0.06,0.02); gE+=mix(vec3(1.0,0.28,0.04),vec3(1.0,0.86,0.45),smoothstep(0.4,0.65,f))*(0.7+2.6*smoothstep(0.35,0.7,f));`,
    crystal: `c*=0.7+0.6*n; gE+=c*0.25;`,
    plaza: `vec2 g=fract(uv/3.2); float s=max(step(g.x,0.025),step(g.y,0.025)); float id=hash1(floor(vL/3.2)); c*=0.78+0.2*id+0.25*n; ${o.round ? 'c=diffuseColor.rgb*(0.82+0.3*n)*(0.94+0.1*step(0.5,fract(atan(vL.z,vL.y)*7.64))); s=0.0;' : ''} c*=1.0-s*0.3;`,
    halo: `vec2 g=vec2(atan(vL.x,vL.z)*36.0/3.14159,vL.y); float s=lineAA(fract(g.x)-0.5,0.03); c*=0.85+0.18*n; c*=1.0-s*0.4; gE+=vec3(1.0,0.75,0.3)*lineAA(abs(g.y)-6.6,0.12)*1.6;`,
    hazard: `float s=step(0.5,fract((uv.x+uv.y)*0.5)); c=mix(vec3(0.06),c,s); gE*=s;`,
    house: `c*=0.8+0.35*n; vec2 f=fract(uv*vec2(0.0,1.6)); c*=1.0-0.12*step(f.y,0.1); if(topF) c*=0.8;`,
    roof: `c*=0.75+0.4*n; vec2 b=uv*vec2(1.2,1.2); b.x+=step(1.0,mod(b.y,2.0))*0.5; vec2 f=fract(b); c*=1.0-0.3*max(step(f.x,0.06),step(f.y,0.1));`,
    city: `${look.glsl || ''} vec3 gr=mix(vec3(0.20,0.46,0.34),vec3(0.42,0.60,0.36),n); gr*=0.8+0.3*fn; vec3 pv=pc*(0.72+0.35*n); { vec2 g=fract(vL.xz/3.0); vec2 g2=fract(vL.xy/3.0); vec2 q=an.y>0.6?g:g2; pv*=1.0-0.18*max(step(q.x,0.03),step(q.y,0.03)); } c=mix(gr,pv,plaza); float rd=smoothstep(4.3,4.1,road); c=mix(c,vec3(0.17,0.16,0.24)*(0.8+0.4*n),rd); c=mix(c,vec3(0.86,0.84,0.8),smoothstep(0.22,0.12,abs(road-4.4))); c=mix(c,vec3(1.0,0.8,0.3),smoothstep(0.14,0.08,road)*step(0.5,fract(along/5.0))*0.9); gH=fn*0.04*(1.0-rd);`,
    plain: `c*=0.88+0.22*n;`,
  }[look.s] || ''}
        ${look.windows ? `if(!topF&&vLN.y>-0.6){ vec2 g=uv/vec2(2.3,3.0); vec2 f=fract(g), id=floor(g); float w=step(0.2,f.x)*step(f.x,0.8)*step(0.28,f.y)*step(f.y,0.78); float h=hash1(vec3(id,uSeed+an.x)); c=mix(c,vec3(0.05,0.06,0.12),w*0.9); vec3 lc=h>0.93?vec3(0.3,0.75,1.0):(h>0.88?vec3(1.0,0.4,0.6):vec3(1.0,0.66,0.3)); gE+=lc*w*step(0.58,h)*(0.3+0.55*fract(h*31.0))*(0.75+0.25*f.y); gR=mix(gR,0.25,w); }` : ''}
        ${look.neon ? `{ float ed=${look.s === 'tower' ? 'topF?1.0:0.0' : '0.0'}; vec3 nc=mix(vec3(1.0,0.2,0.6),vec3(0.15,0.85,1.0),step(0.5,fract(uSeed*0.37))); gE+=nc*(1.0-smoothstep(0.0,0.16,abs(1.0-an.y*an.y-0.35)))*1.8*step(0.0,vLN.y); }` : ''}
        ${look.field ? `if(uField>0.5){ float pr=uKind<0.5?(vW.x/uL+1.0)*50.0:(acos(clamp(-vW.x/length(vW),-1.0,1.0))-uCap)/(3.14159-2.0*uCap)*100.0;
          float fw=fwidth(pr)+1e-4; float inb=uKind<0.5?smoothstep(uW+3.2,uW+3.0,abs(vW.z)):1.0; ${look.s === 'grid' || look.s === 'plaza' || look.s === 'metal' || look.s === 'brick' ? 'inb=1.0;' : ''}
          if(fw<4.0){ float d10=abs(fract(pr/10.0+0.5)-0.5)*10.0; float yl=smoothstep(0.26+fw,0.26-fw*0.3,d10)*step(0.5,pr)*step(pr,99.5)*inb; float mid=step(abs(pr-50.0),1.0); c=mix(c,vec3(0.96,0.97,1.0),yl*(0.62+0.3*mid)); gE+=vec3(0.9,0.95,1.0)*yl*(0.03+0.10*mid)*uGlow*uGlow;
            float gl=(smoothstep(0.5+fw,0.5-fw*0.3,abs(pr))+smoothstep(0.5+fw,0.5-fw*0.3,abs(pr-100.0)))*inb; float ez=(smoothstep(0.0,-0.3,pr)+smoothstep(100.0,100.3,pr))*inb; vec3 ec=pr<50.0?uA:uB;
            float ch=uKind<0.5?step(0.5,fract((vW.x+abs(vW.z)*(pr<50.0?1.0:-1.0))/5.0)):step(0.5,fract(atan(vW.z,vW.y)*2.546+pr*0.04)); c=mix(c,ec*(0.55+0.45*ch),ez*0.82); gE+=ec*ez*(0.05+0.2*ch)*(0.8+0.2*sin(uT*2.5))*uGlow; gE+=mix(ec,vec3(1.0),0.3)*gl*0.9*uGlow; gR=mix(gR,0.7,ez);
            if(uLos>-50.0){ float a=smoothstep(0.42+fw,0.42-fw*0.3,abs(pr-uLos))*inb, b=smoothstep(0.42+fw,0.42-fw*0.3,abs(pr-uFirst))*inb; c=mix(c,vec3(0.2,0.55,1.0),a); gE+=vec3(0.06,0.35,1.0)*a*0.6; c=mix(c,vec3(1.0,0.8,0.1),b); gE+=vec3(1.0,0.62,0.03)*b*0.6; } } }` : ''}
        diffuseColor.rgb=c; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*gR,0.05,1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition); float hx=dFdx(gH), hy=dFdy(gH); vec3 r1=cross(py,normal), r2=cross(normal,px); float dt=dot(px,r1); vec3 g=sign(dt)*(hx*r1+hy*r2); float k=min(1.0,abs(dt)/(length(g)+1e-6)*1.2); normal=normalize(abs(dt)*normal-g*k); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gE;');
  };
  m.customProgramCacheKey = () => ['surf', st, !!look.windows, !!look.neon, !!look.field, !!o.tiles, !!o.round, o.cell, !!o.odd].join('|');
  return m;
}
