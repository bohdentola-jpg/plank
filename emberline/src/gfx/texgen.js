// PBR texture sets painted on the GPU: each material is a tiny GLSL height /
// colour / roughness function, rendered once into tiling, mip-mapped maps.
import * as THREE from 'three';

const LIB = /* glsl */`
precision highp float; precision highp int;
in vec2 vUv;
layout(location=0) out vec4 oA; layout(location=1) out vec4 oN; layout(location=2) out vec4 oR;
struct M { float h; vec3 c; float r; float m; float ao; };
uint hu(uvec2 v){ v = v*1664525u+1013904223u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; return v.x^v.y; }
float h1(ivec2 p,int per,int s){ p=ivec2((p.x%per+per)%per,(p.y%per+per)%per); return float(hu(uvec2(p.x+s*131,p.y+s*977))&0xffffffu)/16777215.0; }
float n1(vec2 p,int per,int s){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h1(i,per,s),h1(i+ivec2(1,0),per,s),f.x),mix(h1(i+ivec2(0,1),per,s),h1(i+ivec2(1,1),per,s),f.x),f.y); }
float fb(vec2 uv,int fr,int o,int s){ float a=.5,t=0.,n=0.; for(int i=0;i<o;i++){ t+=a*n1(uv*float(fr),fr,s+i); n+=a; fr*=2; a*=.5; } return t/n; }
float rg(vec2 uv,int fr,int o,int s){ float a=.5,t=0.,n=0.; for(int i=0;i<o;i++){ t+=a*(1.-abs(2.*n1(uv*float(fr),fr,s+i)-1.)); n+=a; fr*=2; a*=.5; } return t/n; }
// x: F1, y: F2, z: cell id
vec3 vo(vec2 uv,int fr,int s,float jit){ vec2 p=uv*float(fr); ivec2 i=ivec2(floor(p)); vec2 f=fract(p); float a=9.,b=9.,id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 g=ivec2(x,y); vec2 o=.5+(vec2(h1(i+g,fr,s),h1(i+g,fr,s+7))-.5)*jit; float d=length(vec2(g)+o-f); if(d<a){b=a;a=d;id=h1(i+g,fr,s+13);} else if(d<b)b=d; }
  return vec3(a,b,id); }
vec3 S(float r,float g,float b){ return pow(vec3(r,g,b)/255.,vec3(2.2)); }
float ss(float a,float b,float x){ return smoothstep(a,b,x); }
float cracks(vec2 uv,int fr,int s,float w){ vec2 q=uv+.06*vec2(fb(uv,6,3,s+40)-.5,fb(uv,6,3,s+50)-.5); vec3 v=vo(q,fr,s,1.); return (1.-ss(0.,w,v.y-v.x))*ss(.45,.6,fb(uv,3,3,s+60)); }
`;

export const MATS = {
  concrete: { tile: 4, bump: 1.4, g: `
    float a=fb(uv,4,6,1), b=fb(uv,24,4,9), pit=ss(.80,.9,n1(uv*96.,96,3))*ss(.4,.7,fb(uv,8,3,5));
    float ck=cracks(uv,3,21,.022)*ss(.5,.62,fb(uv,2,3,88)); float st=ss(.45,.8,fb(uv*vec2(1.,1.),5,5,31));
    o.h=.5*a+.25*b-.35*pit-.9*ck; o.c=mix(S(148.,146.,141.),S(178.,175.,168.),a*.7+b*.5)*(1.-.28*st)*(1.-.35*pit)*(1.-.6*ck);
    o.r=.82+.14*b-.1*st; o.ao=1.-.5*ck-.3*pit;` },
  panel: { tile: 4, bump: 1.6, g: `
    vec2 p=fract(uv*vec2(2.,2.)); float e=min(min(p.x,1.-p.x),min(p.y,1.-p.y)); float sm=1.-ss(.006,.014,e);
    float a=fb(uv,4,6,1),b=fb(uv,24,4,9); float id=h1(ivec2(floor(uv*2.)),2,5);
    vec2 q=abs(p-.5)-vec2(.34); float hole=1.-ss(.012,.02,length(q)); float drip=ss(.5,.9,fb(vec2(uv.x,uv.y*.25),16,3,12))*ss(.0,.7,1.-p.y);
    o.h=.4*a+.2*b-1.2*sm-1.*hole; o.c=mix(S(150.,149.,146.),S(181.,179.,174.),a)*(.93+.1*id)*(1.-.5*sm)*(1.-.55*hole)*(1.-.22*drip);
    o.r=.78+.15*b; o.ao=1.-.6*sm-.6*hole;` },
  asphalt: { tile: 5, bump: 1.8, g: `
    vec3 v=vo(uv,110,4,1.); float a=fb(uv,3,5,2), g=1.-v.x; float ck=cracks(uv,3,8,.02)*ss(.5,.62,fb(uv,2,3,66)); float oil=ss(.62,.8,fb(uv,2,4,77));
    float patchy=ss(.55,.57,fb(uv,2,2,90));
    o.h=.55*g+.3*a-1.2*ck+.12*patchy; o.c=mix(S(58.,58.,60.),S(92.,90.,88.),g*.55*v.z+a*.45)*(1.-.35*oil)*(1.-.5*ck)*(1.-.16*patchy);
    o.r=.9-.25*oil-.1*(1.-g); o.ao=.7+.3*g-.3*ck;` },
  brick: { tile: 2.4, bump: 3.2, g: `
    vec2 p=uv*vec2(8.,24.); float row=floor(p.y); p.x+=mod(row,2.)*.5; vec2 f=fract(p); ivec2 id=ivec2(int(mod(floor(p.x),8.)),int(row));
    vec2 w=vec2(.045,.12); vec2 wob=.02*vec2(fb(uv,32,2,3)-.5,fb(uv,32,2,4)-.5); vec2 e=min(f,1.-f)+wob; float b=ss(0.,w.x,e.x-.012)*ss(0.,w.y,e.y-.05);
    float t=h1(id,24,3), n=fb(uv,48,4,7), big=fb(uv,3,4,17);
    vec3 bc=mix(S(128.,62.,46.),S(168.,92.,68.),t); bc=mix(bc,S(94.,54.,46.),ss(.82,.86,h1(id,24,9)));
    o.c=mix(S(168.,160.,148.)*(.8+.3*n),bc*(.72+.5*n),b)*(.75+.42*big); o.h=b*(.75+.25*t)+.3*n; o.r=mix(.96,.8+.15*n,b); o.ao=.55+.45*b;` },
  plaster: { tile: 6, bump: 1.0, g: `
    float a=fb(uv,5,6,1), b=fb(uv,40,3,2); float chip=ss(.75,.765,fb(uv,9,5,23)*.75+fb(uv,2,3,5)*.3); float ck=cracks(uv,4,31,.018)*ss(.5,.62,fb(uv,2,3,66)); float gr=ss(.4,.9,fb(uv,3,4,44));
    o.h=.35*a+.2*b-.9*chip-.7*ck; o.c=mix(mix(S(214.,208.,196.),S(236.,231.,220.),a),S(150.,136.,120.)*(.7+.5*b),chip)*(1.-.45*ck)*(1.-.16*gr);
    o.r=.86+.1*b; o.ao=1.-.4*chip-.3*ck;` },
  drywall: { tile: 3, bump: .35, g: `
    float a=fb(uv,3,4,1), b=fb(uv,90,2,2); o.h=.2*b+.1*a; o.c=mix(S(216.,214.,208.),S(232.,230.,225.),a); o.r=.9; ` },
  pavers: { tile: 3, bump: 2.6, g: `
    vec2 p=uv*6.; vec2 f=fract(p), e=min(f,1.-f); ivec2 id=ivec2(floor(p)); float b=ss(.0,.05,min(e.x,e.y)-.02); float t=h1(id,6,3),n=fb(uv,20,5,8);
    float gum=1.-ss(.012,.02,vo(uv,7,60,1.).x*.14); float chip=ss(.7,.74,fb(uv,14,3,71))*(1.-ss(.05,.16,min(e.x,e.y)));
    o.h=b*(.85+.15*t)+.18*n-.5*chip; o.c=mix(S(112.,107.,99.),mix(S(148.,144.,138.),S(176.,172.,164.),t)*(.76+.4*n),b)*(1.-.3*gum)*(1.-.35*chip); o.r=.86+.1*n-.15*gum; o.ao=.78+.22*b;` },
  cobble: { tile: 2.6, bump: 4., g: `
    vec3 v=vo(uv,13,5,.72); float e=v.y-v.x; float b=ss(.03,.24,e); float n=fb(uv,30,4,3);
    o.h=b*(.8+.2*v.z)+.12*n; o.c=mix(S(78.,70.,60.),mix(S(126.,120.,112.),S(166.,156.,142.),v.z)*(.7+.5*n),b); o.r=mix(.97,.62+.25*n,b); o.ao=.4+.6*b;` },
  tile: { tile: 2.4, bump: 1.5, g: `
    vec2 p=uv*4.; vec2 f=fract(p),e=min(f,1.-f); ivec2 id=ivec2(floor(p)); float b=ss(.008,.02,min(e.x,e.y)); float t=h1(id,4,2); float a=fb(uv,3,6,5);
    float vein=pow(rg(uv+.1*fb(uv,4,3,6),3,5,9),7.); o.h=b+.04*a; o.c=mix(S(156.,151.,144.),mix(S(206.,202.,195.),S(228.,225.,219.),t*.6+a*.4)*(1.-.16*vein),b); o.r=mix(.9,.2+.25*a,b); o.ao=.75+.25*b;` },
  walltile: { tile: 1.6, bump: 1.6, g: `
    vec2 p=uv*vec2(8.,16.); float row=floor(p.y); p.x+=mod(row,2.)*.5; vec2 f=fract(p),e=min(f,1.-f)*vec2(1.,.5); float b=ss(.012,.045,min(e.x,e.y)); ivec2 id=ivec2(int(mod(floor(p.x),8.)),int(row));
    float t=h1(id,16,3),a=fb(uv,3,5,4); float dirt=ss(.45,.85,a); float ck=cracks(uv,5,9,.02); o.h=b-.4*ck; o.c=mix(S(104.,98.,88.),mix(S(212.,214.,206.),S(232.,233.,226.),t),b)*(1.-.35*dirt)*(1.-.4*ck); o.r=mix(.9,.16+.4*dirt,b); o.ao=.7+.3*b;` },
  planks: { tile: 2.4, bump: 2.2, g: `
    vec2 p=uv*vec2(10.,1.); float id=floor(p.x); float off=h1(ivec2(int(id),0),10,3); float y=uv.y+off; float seg=floor(y*2.); vec2 f=vec2(fract(p.x),fract(y*2.));
    float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)*12.); float b=ss(.01,.045,e); float t=h1(ivec2(int(id),int(mod(seg,2.))),10,6);
    float g=fb(vec2(uv.x*1.,uv.y*.08+t),90,3,8), g2=n1(vec2(uv.x*140.,uv.y*6.),1400,2); float ring=.5+.5*sin((uv.x*60.+2.5*fb(vec2(uv.x,uv.y*.5),6,3,11))*6.28);
    o.h=b*(.8+.2*t)+.25*g; o.c=mix(S(62.,50.,40.),mix(S(126.,98.,72.),S(170.,138.,104.),t*.6+g*.4)*(.72+.22*ring+.25*g2),b); o.r=.62+.3*g; o.ao=.72+.28*b;` },
  metal: { tile: 2, bump: .6, g: `
    float a=fb(uv,6,5,1),b=fb(uv,60,3,2); float scr=ss(.93,.99,n1(vec2(uv.x*8.,uv.y*220.),2200,4))*.6; float rust=ss(.68,.8,fb(uv,5,6,15)); float grime=ss(.35,.9,fb(uv,3,5,19));
    o.h=.2*b-.5*rust*b-.1*scr; o.c=mix(mix(S(196.,198.,200.),S(214.,215.,216.),a)*(1.-.22*grime),S(118.,66.,34.)*(.6+.8*b),rust)+.08*scr; o.r=mix(.42+.2*a+.15*grime,.92,rust); o.m=mix(.15,.0,rust); o.ao=1.;` },
  steel: { tile: 1.5, bump: .5, g: `
    float a=fb(uv,5,5,1); float br=fb(vec2(uv.x*1.,uv.y*.04),160,2,4); float sm=ss(.5,.85,fb(uv,4,4,9));
    o.h=.15*br; o.c=mix(S(158.,160.,164.),S(192.,194.,198.),br)*(1.-.25*sm); o.r=.28+.22*br+.25*sm; o.m=.95;` },
  corrugated: { tile: 4, bump: 5., g: `
    float w=.5+.5*sin(uv.x*6.2832*20.); float a=fb(uv,5,5,1),b=fb(uv,50,3,2); float rust=ss(.66,.84,fb(uv,7,6,15)); float drip=ss(.62,.8,fb(vec2(uv.x,uv.y*.12),40,2,31));
    o.h=w*1.1+.06*b; o.c=mix(mix(S(188.,190.,190.),S(212.,212.,210.),a),S(120.,66.,36.)*(.6+.8*b),max(rust,drip*.35)); o.r=mix(.45+.15*a,.92,rust); o.m=mix(.25,0.,rust); o.ao=.65+.35*w;` },
  rust: { tile: 2.5, bump: 2., g: `
    float a=fb(uv,5,6,1),b=fb(uv,40,4,2); float p=ss(.52,.58,fb(uv,4,6,33)); o.h=.4*a+.4*b-.25*p; o.c=mix(mix(S(92.,46.,26.),S(164.,92.,48.),a)*(.65+.6*b),S(96.,100.,98.)*(.8+.3*b),p*.8); o.r=.93-.35*p; o.m=.35*p;` },
  plate: { tile: 1.2, bump: 3., g: `
    vec2 p=uv*12.; ivec2 id=ivec2(floor(p)); vec2 f=fract(p)-.5; float s=mod(float(id.x+id.y),2.); f=s>.5?f:vec2(f.y,-f.x); f=mat2(.7071,-.7071,.7071,.7071)*f; float d=length(f/vec2(.42,.12)); float b=1.-ss(.75,1.05,d);
    float a=fb(uv,4,5,2),n=fb(uv,50,2,4); o.h=b*.9+.05*n; o.c=mix(S(122.,124.,126.),S(160.,162.,164.),a*.6+b*.4)*(.8+.25*n); o.r=.5-.2*b+.25*a; o.m=.75;` },
  rooftile: { tile: 2.4, bump: 5., g: `
    vec2 p=uv*vec2(12.,8.); float col=floor(p.x); float t=h1(ivec2(int(col),int(floor(p.y))),12,3); vec2 f=fract(p); float w=sin(f.x*3.1416); float lip=1.-f.y; float n=fb(uv,40,4,5);
    o.h=w*.9+lip*.5+.1*n; o.c=mix(S(150.,74.,48.),S(196.,112.,74.),t)*(.6+.6*n)*(.55+.45*w)*(.8+.2*ss(0.,.1,f.y)); o.r=.86; o.ao=.4+.6*w;` },
  carpet: { tile: 1.5, bump: 1.2, g: `
    float n=n1(uv*190.,190,2),a=fb(uv,4,5,3); o.h=n; o.c=mix(S(110.,112.,118.),S(150.,152.,158.),n*.6+a*.4); o.r=1.; ` },
  ceiling: { tile: 2.4, bump: 1.6, g: `
    vec2 p=uv*4.; vec2 f=fract(p),e=min(f,1.-f); float b=ss(.02,.035,min(e.x,e.y)); float n=ss(.7,.8,n1(uv*150.,150,2)); float st=ss(.72,.8,fb(uv,3,4,8)); o.h=b*.9-.3*n*b; o.c=mix(S(190.,190.,188.),S(224.,222.,216.)*(1.-.2*n),b)*mix(vec3(1.),vec3(.8,.68,.5),st*.6); o.r=.95; o.ao=.8+.2*b;` },
  rubber: { tile: 1, bump: .8, g: `float n=fb(uv,60,3,2),a=fb(uv,5,4,1); o.h=.3*n; o.c=S(190.,190.,190.)*(.8+.3*a); o.r=.8+.1*n;` },
  fabric: { tile: .5, bump: 1.6, g: `
    vec2 p=uv*64.; float w=sin(p.x*6.2832)*.5+.5, v=sin(p.y*6.2832)*.5+.5; float c=mod(floor(p.x)+floor(p.y),2.); float n=fb(uv,20,3,2); o.h=mix(w,v,c)*.7+.2*n; o.c=S(205.,204.,200.)*(.82+.2*mix(w,v,c))*(.85+.25*n); o.r=.95; o.ao=.75+.25*mix(w,v,c);` },
  grass: { tile: 5, bump: 3., g: `
    float a=fb(uv,5,5,1),b=fb(uv,40,4,2),st=n1(vec2(uv.x*220.+3.*b,uv.y*70.),2200,3); float d=ss(.52,.68,fb(uv,6,4,9)); o.h=.5*b+.4*st;
    o.c=mix(mix(S(58.,74.,32.),S(104.,116.,52.),a*.5+st*.5),S(112.,92.,62.)*(.7+.5*b),d*.7); o.r=.95; o.ao=.6+.4*b;` },
  jungle: { tile: 4, bump: 3.4, g: `
    float a=fb(uv,4,5,1),b=fb(uv,36,4,2); vec3 lf=vo(uv+.03*b,26,5,1.); float leaf=ss(.5,.15,lf.x); vec3 lc=mix(S(96.,66.,34.),S(74.,84.,34.),lf.z); lc=mix(lc,S(140.,104.,54.),ss(.8,.82,lf.z)); float moss=ss(.5,.66,fb(uv,5,5,41));
    o.h=.5*b+.55*leaf*lf.z+.2*moss; o.c=mix(S(58.,44.,30.)*(.6+.7*b),lc*(.6+.6*b),leaf*.85); o.c=mix(o.c,S(66.,88.,34.)*(.6+.6*b),moss*.75); o.r=.9-.15*leaf; o.ao=.5+.5*b;` },
  mud: { tile: 5, bump: 2.6, g: `
    float a=fb(uv,3,6,1),b=fb(uv,30,4,2); float peb=ss(.32,.18,vo(uv,34,5,1.).x)*ss(.5,.7,fb(uv,7,3,8)); float wet=ss(.55,.42,a); o.h=.8*a+.2*b+.35*peb; o.c=mix(S(116.,88.,60.),S(150.,120.,84.),a)*(.7+.5*b)*(1.-.4*wet); o.c=mix(o.c,S(150.,142.,130.),peb*.7); o.r=mix(.93,.35,wet); o.ao=.7+.3*b;` },
  gravel: { tile: 3, bump: 4., g: `
    vec3 v=vo(uv,40,3,1.); float b=ss(.02,.35,v.y-v.x),n=fb(uv,40,3,6); o.h=b*(.5+.5*v.z); o.c=mix(S(66.,62.,58.),mix(S(120.,116.,110.),S(176.,170.,160.),v.z)*(.75+.4*n),b); o.r=.9; o.ao=.4+.6*b;` },
  rock: { tile: 7, bump: 5., g: `
    float a=rg(uv+.05*fb(uv,5,3,9),4,6,1),b=fb(uv,20,5,2); float st=fb(vec2(uv.x*1.,uv.y*1.+.15*a),5,5,7); float ck=cracks(uv,5,17,.05); float moss=ss(.6,.75,fb(uv,4,5,51)); o.h=1.2*a+.35*b-.7*ck;
    o.c=mix(S(98.,94.,88.),S(158.,152.,142.),a*.55+b*.45)*(.72+.5*st)*(1.-.45*ck); o.c=mix(o.c,S(92.,100.,56.)*(.6+.6*b),moss*.4); o.r=.9; o.ao=.5+.5*a;` },
  sand: { tile: 6, bump: 1.6, g: `float a=fb(uv,3,5,1),b=fb(uv,90,2,2); float rp=.5+.5*sin((uv.y*26.+2.*fb(uv,4,4,5))*6.2832); o.h=.35*rp+.4*a+.1*b; o.c=mix(S(194.,166.,122.),S(222.,198.,154.),a*.5+b*.3+.2*rp); o.r=.96;` },
  snow: { tile: 6, bump: 1.5, g: `float a=fb(uv,3,6,1),b=fb(uv,70,3,2); o.h=1.1*a+.12*b; o.c=mix(S(222.,230.,240.),S(246.,249.,253.),a*.6+b*.4); o.r=.62+.3*b; ` },
  bark: { tile: 1.6, bump: 5., g: `
    float a=rg(vec2(uv.x,uv.y*.25)+.03*fb(uv,8,3,4),12,4,1),b=fb(uv,40,3,2),m=ss(.55,.7,fb(uv,4,5,21)); o.h=a+.2*b; o.c=mix(S(62.,48.,36.),S(134.,112.,88.),a*.7+b*.3); o.c=mix(o.c,S(86.,98.,48.)*(.6+.6*b),m*.6); o.r=.95; o.ao=.4+.6*a;` },
  stone: { tile: 3.2, bump: 4., g: `
    vec2 p=uv*vec2(4.,8.); float row=floor(p.y); p.x+=mod(row,2.)*.5+.2*h1(ivec2(0,int(row)),8,2); vec2 f=fract(p),e=min(f,1.-f)*vec2(1.,.6)+.035*(vec2(fb(uv,14,3,3),fb(uv,14,3,5))-.5); float b=ss(.01,.07,min(e.x,e.y)); float t=h1(ivec2(int(mod(floor(p.x),4.)),int(row)),8,6),n=fb(uv,18,5,8); float moss=ss(.52,.7,fb(uv,4,5,31));
    float pit=ss(.75,.85,n1(uv*60.,60,9)); o.h=b*(.8+.2*t)+.45*n-.2*pit; o.c=mix(S(104.,96.,84.),mix(S(134.,126.,112.),S(170.,160.,142.),t)*(.62+.6*n),b); o.c=mix(o.c,S(78.,92.,44.)*(.6+.7*n),moss*.5); o.r=.93; o.ao=.72+.28*b;` },
  leather: { tile: .4, bump: 2., g: `vec3 v=vo(uv,40,2,1.); float n=fb(uv,8,4,3); float e=ss(0.,.25,v.y-v.x); o.h=e*.6+.3*n; o.c=S(200.,198.,194.)*(.72+.2*e+.2*n); o.r=.55+.2*n+.15*(1.-e); o.ao=.75+.25*e;` },
  polymer: { tile: .12, bump: .9, g: `float n=n1(uv*64.,64,2),a=fb(uv,6,4,3); o.h=.5*n; o.c=vec3(.82+.12*a+.06*n); o.r=.62+.2*n; ` },
  gunmetal: { tile: .16, bump: .35, g: `float n=n1(uv*110.,110,2),a=fb(uv,5,5,3),br=fb(vec2(uv.x*.06,uv.y),120,2,9); o.h=.3*n; o.c=vec3(.80+.2*a); o.r=.36+.12*n+.22*a+.06*br; o.m=.85;` },
  gunwood: { tile: .3, bump: .9, g: `float t=fb(vec2(uv.x*.12,uv.y),30,4,2); float ring=.5+.5*sin((uv.y*9.+3.*fb(vec2(uv.x*.5,uv.y),3,4,5))*6.2832); float po=ss(.72,.9,n1(vec2(uv.x*18.,uv.y*240.),2400,4)); o.h=-.4*po; o.c=mix(S(104.,56.,26.),S(172.,104.,52.),ring*.55+t*.45)*(1.-.45*po); o.r=.36+.2*t+.2*po;` },
};

let _scene, _cam, _quad;
const cache = new Map();
export function clearTextures() { for (const s of cache.values()) s.rt.dispose(); cache.clear(); }

export function texSet(renderer, name, size = 1024) {
  const key = name + size;
  if (cache.has(key)) return cache.get(key);
  const def = MATS[name];
  if (!def) throw new Error('no material ' + name);
  if (!_scene) {
    _scene = new THREE.Scene(); _cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    _quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); _quad.frustumCulled = false; _scene.add(_quad);
  }
  const rt = new THREE.WebGLRenderTarget(size, size, {
    count: 3, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
    anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
  });
  rt.textures[0].colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    vertexShader: 'in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: LIB + `
      M f(vec2 uv){ M o; o.h=0.; o.c=vec3(1.); o.r=.8; o.m=0.; o.ao=1.; uv=fract(uv); ${def.g} return o; }
      void main(){ float e=1./${size}.; M a=f(vUv); float hx=f(vUv+vec2(e,0.)).h-f(vUv-vec2(e,0.)).h, hy=f(vUv+vec2(0.,e)).h-f(vUv-vec2(0.,e)).h;
        float k=${(def.bump * size / 1024 * 3.2).toFixed(3)}; vec3 n=normalize(vec3(-hx*k,-hy*k,1.));
        oA=vec4(clamp(a.c,0.,1.),clamp(a.h,0.,1.)); oN=vec4(n*.5+.5,1.); oR=vec4(clamp(a.ao,0.,1.),clamp(a.r,.04,1.),clamp(a.m,0.,1.),1.); }`,
  });
  _quad.material = mat;
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(rt); renderer.render(_scene, _cam); renderer.setRenderTarget(prev);
  mat.dispose();
  const set = { rt, map: rt.textures[0], normalMap: rt.textures[1], orm: rt.textures[2], tile: def.tile };
  cache.set(key, set);
  return set;
}
