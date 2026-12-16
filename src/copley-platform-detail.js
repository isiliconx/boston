import * as T from 'three';
import {surface,textureSign} from './station-materials.js';
import {lamp,poster} from './station-details.js';

const shared={side:T.DoubleSide};
const material=(kind,color,ambient)=>surface(kind,color,ambient,shared);
export function copleyTrackDetail(b,lo,hi,roof,decks,kit){
 const concrete=material('concrete','#a59d88',.23),green=material('steel','#23664b',.25),
  skirting=material('steel','#3d5748',.12),iron=material('steel','#22292a',.15),oldRed=material('steel','#733124',.17),
  galvanized=material('steel','#a5a59a',.22);
 const x=d=>-(b.frameAt(d).spacing??3.72)*.5;
 const top=roof-.29;
 const fields=['PARK ST & NORTH','TO KENMORE, RIVERSIDE & HEATH STREET'];
 const signs=fields.map(label=>textureSign(1040,228,(c,w,h)=>{
    c.fillStyle='#e9e8df';c.fillRect(0,0,w,h);c.fillStyle='#166345';c.fillRect(0,0,w,143);
    c.fillStyle='#f2f3ec';c.font='bold 107px Arial';c.textBaseline='middle';c.textAlign='center';c.fillText('COPLEY',w*.5,76);
    c.fillStyle='#151c18';c.font='700 45px Arial';c.fillText('GREEN LINE – '+label,w*.5,184,w-46);
 },.64));
 const step=2.69;
 for(let d=lo+3.14,i=0;d<hi-1.35;d+=step,i++){
  const m=x(d),split=1.99+.11*Math.sin(i*.44);
  b.box(skirting,m,.109,d,.424,.218,.48);
  b.box(green,m,(split+.21)*.5,d,.373,split-.21,.407);
  b.box(concrete,m,(top+split)*.5,d,.369,top-split,.403);
  for(const [dy,w,length] of [[.52,.467,.53],[.30,.60,.63],[.13,.746,.71]]){
   b.box(concrete,m,roof-dy,d,w,.18,length);
  }
  const tile=i%14;
  if([3,4,5,8,10].includes(tile)){
   const a=d+step*.5,xc=x(a);
   b.box(iron,xc,1.63,a,.087,1.89,step-.012);
   b.box(iron,xc,2.62,a,.160,.134,step+.1);
   if(tile>=3&&tile<=5)for(const f of [-1,1]){
    if(tile===4)b.sign(signs[f===-1?0:1],xc+f*.061,2.99,a,2.59,.54,-f*Math.PI*.5);
    poster(b,xc+f*.05,.89,a,-f,kit,false);
   }
  }
  for(const a of [-.49,-.35,-.15,.04,.25,.41])
   b.box(galvanized,m+a,roof-.37,d,.038,.085,.077);
  if(i%3===0)b.box(oldRed,m+.92,roof-.164,d,.288,.066,1.37);
 }
 const route=(a,z,dy,id)=>[
  x(a)+z+Math.sin(a*.119+id)*.025,roof-dy-Math.exp(-Math.pow((a-lo-18-(id%3)*4)/5,2))*.22,a
 ];
 for(const [i,[z,dY,r]] of [[-.77,.310,.033],[-.65,.358,.022],[-.39,.296,.030],[-.26,.258,.053],[.02,.216,.029],[.21,.338,.021],[.35,.244,.053],[.64,.275,.021],[.85,.231,.028],[1.38,.269,.070]].entries()){
  const m=i===9?oldRed:i===3||i===6?galvanized:iron;
  for(let d=lo+.01;d<hi-.04;d+=1.96)b.rod(m,route(d,z,dY,i),route(Math.min(hi,d+1.98),z,dY,i),r*2);
 }
 for(const deck of decks){
  for(let d=deck.begin+.96;d<deck.end-.65;d+=2.52){
   const s=b.frameAt(d).spacing??3.72,edge=deck.edge(d,s),width=Math.abs(deck.back(d,s)-edge);
   const tr=edge+deck.side*Math.min(1.12,width*.64);
   lamp(b,tr,roof-.185,d,.288,2.31,{bright:true});
  }
 }
}
