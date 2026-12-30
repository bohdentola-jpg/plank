import { gridOf } from './js/atlas.js'; import { ITEMS, CROPS } from './js/items.js';
const D=(names,z=3)=>{const d=document.createElement('div');for(const n of names){const G=gridOf(n),c=G.canvas();c.style.width=G.w*z+'px';c.style.height=G.h*z+'px';c.title=n;d.append(c)}document.body.append(d)};
D(Object.keys(ITEMS).map(k=>'item:'+k)); D(Object.keys(CROPS).map(k=>'seed:'+k));
for(const a of Object.keys(CROPS)) {}
{const n=[];for(const a of Object.keys(CROPS))for(let i=1;i<5;i++)n.push(`crop:${a}:${i}`);D(n)}
{const n=[];for(const a of ['hen','whitehen','cow','sheep','horse','greyhorse','dog','cat','lark','rabbit'])for(let i=0;i<4;i++)n.push(`pet:${a}:${i}`);D(n)}
D(['weed:0','weed:1','board','stump','branch','rock:0','rock:1','bush:0','berrybush:0','berrybush:1','morel','mint','reeds:0','reeds:1'].map(k=>'flora:'+k));
D(['leaf:0','leaf:1','snow','smoke:0','smoke:2','spark','heart','note:0','bang','ask','zzz','marker','bobber','crack'].map(k=>'fx:'+k));
D(['sun','cloud','rain','storm','snow','fog','coin','hoe','axe','hammer','hand','pot','can','book','bag','gear','house','fishrod'].map(k=>'ui:'+k));
