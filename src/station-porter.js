import * as T from 'three';
import {surface,glow,textureSign,random} from './station-materials.js';

const VC={side:T.DoubleSide,vertexColors:true},DS={side:T.DoubleSide};
let map;
function squarePavers(){
 if(map)return map;
 map=textureSign(768,768,(c,w,h)=>{
  const r=random(60775),n=18,p=w/n;
  const colors=[[108,92,80],[98,85,78],[123,94,77],[135,90,70],[124,83,65],[77,73,69],[93,89,81],[128,113,95]];
  c.fillStyle='#302b26';c.fillRect(0,0,w,h);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const [rs,gs,bs]=colors[Math.trunc(r()*colors.length)],d2=r()*23-11,xx=x*p,yy=y*p,tone=.97+r()*.09;
   const fill=(k,o)=>{const scale=Math.pow(tone,k),L=[rs,gs,bs].map(v=>Math.round(Math.min(255,(v+d2+o)*scale)));return 'rgb('+L.join(',')+')';};
   c.fillStyle=fill(.5,5);c.fillRect(xx+1.66,yy+1.69,p-3.19,p-3.20);
   c.fillStyle=fill(1,0);c.fillRect(xx+2.28,yy+2.21,p-4.53,p-4.16);
   c.strokeStyle=fill(1,-11);c.lineWidth=.68;
   c.beginPath();c.moveTo(xx+2.2,yy+p-2.4);c.lineTo(xx+p-2.12,yy+p-2.4);c.stroke();
   for(let i=0;i<93;i++){
    const bright=r()<.56;
    c.fillStyle=bright?'#d4ccac21':'#3d312a3d';c.fillRect(xx+3+r()*(p-6),yy+3+r()*(p-6),.5+r()*1.4,.4+r()*.82);
   }
   if(r()<.12){
    c.strokeStyle='#493d362f';c.lineWidth=.67;c.beginPath();c.moveTo(xx+2,yy+5+r()*(p-11));c.lineTo(xx+p*.36,yy+p*.53);c.lineTo(xx+p-4,yy+p*.55);c.stroke();
   }
  }
 },.23,{roughness:.44,clearcoat:.46,clearcoatRoughness:.45,side:T.DoubleSide,vertexColors:true});
 map.map.wrapS=map.map.wrapT=T.RepeatWrapping;
 map.map.needsUpdate=true;
 return map;
}

export function porterStation(b,begin,end,roof,y,deck,p,quality,walls){
 const {side}=deck,lower=p.porterLevel==='lower';
 const clear=(d,r=.4)=>!(b.portals??[]).some(q=>q.side===side&&Math.abs(q.d-d)<q.width*.51+r);
 const edge=(d,s)=>deck.edge(d,s),back=(d,s)=>deck.back(d,s);
 const floor=(x,h,d)=>b.irradiance(x,h,d,{role:'floor',side});
 const sky=(x,h,d)=>{
  const hue=b.irradiance(x,h,d,{role:'roof',side});
  const streak=Math.pow(.5+.5*Math.sin(d*.58+1.42*x)+.027*Math.sin(d*2.16),3);
  return hue.map((v,i)=>v*(1.07-(i===2?.22:.27)*streak));
 };
 const l=(d,s)=>walls(d,s)[0]+.05,r=(d,s)=>walls(d,s)[1]-.05;
 const peak=roof-(lower?.11:.15),support=lower?3.80:3.58;
 const section=(d,s,u)=>{
  const x=T.MathUtils.lerp(l(d,s),r(d,s),u);
  const round=support+(peak-support)*Math.pow(Math.sin(Math.PI*u),.61);
  // This is the actual renderer envelope, not an inference of the real
  // roof radius. Last few centimetres taper down behind the structural wall.
  const keep=5.35+(2.15-5.35)*T.MathUtils.smoothstep(Math.abs(x),1.74,2.56);
  const opening=(b.portals??[]).find(q=>q.side===side&&q.face===0&&Math.abs(q.d-d)<q.width*.54+.21);
  const header=opening&&Math.abs(x)>Math.abs(back(d,s))-.72?y+opening.height+.22:0;
  return [x,Math.max(round,keep,header)];
 };
 const roofLiner=surface('tunnelboard','#c1b4a0',.205,{...VC,roughness:.81,bumpScale:.012});
 const cast=surface('concrete','#b1a798',.155,DS);
 const rib=surface('steel','#b2a89a',.146,{...DS,metalness:.39,roughness:.49});
 const mid=surface('plain','#403c35',.13,DS);
 const sockets=surface('steel','#948b79',.154,DS);
 const red=surface('glaze','#9d4943',.197,{...DS,metalness:.13,roughness:.41,clearcoat:.49});
 const pale=surface('glaze','#d6d4c9',.235,DS);
 const light=glow(lower?'#e4f0d8':'#f8f3e8',1.49);
 const bulb=glow('#faf4e8',1.39);
 const rim=surface('steel','#54615b',.164,DS);
 const spans=quality==='low'?24:40;
 const arc=Array.from({length:spans+1},(_,i)=>(d,s)=>section(d,s,i/spans));
 b.strip(begin,end,arc,roofLiner,{tileU:2.91,tileD:3.31,step:.85,shade:sky});
 for(let d=begin+.63,i=0;d<end-.34;d+=2.29,i++){
  const s=b.frameAt(d).spacing??4.35;
  const ring=Array.from({length:17},(_,j)=>(d,s)=>{
   const [x,h]=section(d,s,j/16);return [x,h-.013];
  });
  b.strip(d-.026,d+.026,ring,rib,{tileU:2.43,tileD:2.84,step:.34});
  for(const u of [.118,.269,.679,.861]){
   const [x,z]=section(d,s,u);
   b.orb(mid,x,z-.031,d,.027,.020,.021);
  }
  if(i%3===1){
   const [x,h]=section(d,s,.235);
   b.cyl(sockets,x,h-.073,d,.13,.065);
   b.cyl(mid,x,h-.111,d,.093,.023);
  }
 }
 for(const ratio of [.186,.329,.499,.659,.808]){
  b.strip(begin,end,[(d,s)=>{const [x,h]=section(d,s,ratio);return [x-.015,h-.018];},
   (d,s)=>{const [x,h]=section(d,s,ratio);return [x+.012,h-.029];}],rib,
  {tileU:.15,tileD:3.24,step:.70});
 }
 // The fluorescent spine, segmented in real fixture lengths. Support
 // patches and electrical seams show against the barrel in close-up.
 for(let d=begin+.89,i=0;d<end-.55;d+=2.42,i++){
  const s=b.frameAt(d).spacing??4.35,x=T.MathUtils.lerp(l(d,s),r(d,s),.504),h=peak-.20;
  b.box(sockets,x,h,d,.263,.113,2.35);
  b.box(bulb,x,h-.065,d,.204,.045,2.292);
  b.practical(x,h-.091,d,.31,2.292,{power:1.37,warm:i%4===2});
  if(i%3===1){
   b.box(rib,x,h+.02,d+.59,.365,.124,.31);
   b.rod(rim,[x+.19,h+.02,d+.579],[x+.45,h+.148,d+.579],.035);
  }
 }
 for(let d=begin+3.92,i=0;d<end-3.45;d+=5.28,i++){
  if(!clear(d,.35))continue;
  const s=b.frameAt(d).spacing??4.35,a=back(d,s)-side*.062, x=a-side*.411;
  const z=y+(lower?2.690:2.524)+Math.sin(i*.328)*.024;
  // Bent metal tube and enameled wall lamp; not another generic tube light.
  const points=[[a,z+.356,d],[a-side*.088,z+.531,d],[a-side*.233,z+.568,d],
   [x,z+.468,d],[x,z+.223,d]];
  for(let j=1;j<points.length;j++)b.rod(rim,points[j-1],points[j],.045);
  b.cyl(rim,x,z+.128,d,.19,.196,.19);
  b.cyl(rim,x,z+.045,d,.33,.086,.33);
  b.cyl(light,x,z-.000,d,.321,.026,.321);
  b.practical(x,z-.027,d,.52,.51,{power:2.43,wallSide:side,warm:lower&&i%2===0});
  if(i%4===1){
   const pc=a-side*.032;
   b.box(cast,pc,y+.97,d+.55,.041,.388,.306);
   b.box(red,pc-side*.023,y+.97,d+.55,.042,.278,.218);
   b.box(pale,pc-side*.050,y+.96,d+.55,.011,.094,.138);
   b.rod(rim,[pc,y+1.11,d+.55],[pc,z+.313,d+.55],.019);
  }
 }
 // Checker of actual clay tones, not a checker texture slapped over the
 // safety strip. Leave the train-door approach and thresholds flush.
 const pavers=squarePavers();
 b.strip(begin,end,[(d,s)=>[edge(d,s)+side*.561,y+.007],(d,s)=>[back(d,s)-side*.012,y+.007]],pavers,
  {tileU:3.37,tileD:3.42,step:.63,shade:floor});
}
