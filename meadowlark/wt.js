import * as THREE from 'three'; import { makeTextures } from './js/pixel.js'; import { Stage, Rig, Light, makeSky, shared } from './js/gfx.js'; import { World, PLOTS } from './js/world.js';
import * as BL from './js/buildings.js';
await document.fonts.load('12px Holtwood');
makeTextures(); BL.makeMaterials(); const st=new Stage(document.getElementById('c')); const w=new World(st.scene);
const sky=makeSky(); st.scene.add(sky.mesh); const L=new Light(st,sky); const rig=new Rig(st.cam);
const put=(g,x,z,ry=0)=>{g.position.set(x,w.groundY(x,z),z);g.rotation.y=ry;st.scene.add(g);return g};
const ruin={walls:0,roof:0}; const mid={walls:1,roof:1,door:1,windows:1,chimney:1,stove:1,floor:1,table:1,beds:1,bench:1}; const full={...mid,roof:2,porch:1,paint:'#e8dfc8',roofColor:'#7a4038',wing:1,loft:1,garden:1,shelf:1,doorColor:'#407f7b'};
put(BL.makeHouse(ruin),41,71); put(BL.makeHouse(mid),41,84); put(BL.makeHouse(full,'h2',5),57,84); put(BL.makeBarn({}),58,70); put(BL.makeBarn({fixed:1}),68,71); 
const inn=put(BL.makeHouse(full,'h3',5),48,93); inn.userData.roof.visible=inn.userData.front.visible=false;
let i=0; for(const k of ['store','school','museum','smithy','tearoom']) put(BL.makeTown(k),148+(i++)*12,40); i=0; for(const k of ['livery','post','bandstand','hall','depot']) put(BL.makeTown(k),148+(i++)*12.5,66);
const s2=put(BL.makeTown('store'),150,54); s2.userData.roof.visible=s2.userData.front.visible=false; const s3=put(BL.makeTown('museum'),163,54); s3.userData.roof.visible=s3.userData.front.visible=false;
put(BL.makeWagon(),174,54); i=0; for(const p of Object.keys(BL.PROPS)) {put(BL.prop(p),110+(i%8)*3.4,18+((i/8)|0)*3.6);i++}
window.shot=(o,hour=10,season=0,snow=0)=>{Object.assign(rig.v,o); rig.shot={t:1,to:o}; rig.update(0); L.update(hour,season,snow,rig.v); w.setSeason(season); w.setFlowers(season); shared.uTime.value=3; w.refreshTrees(rig.v.x,rig.v.z,o.pitch<.35?115:75); BL.MAT.glass.emissiveIntensity=L.night*1.3; st.render(); st.r.getContext().finish(); return [st.r.info.render.triangles, st.r.info.render.calls]};
