import * as T from 'three';
import {surface,glow,textureSign} from './station-materials.js';

const ds={side:T.DoubleSide};
const tube8=new T.CylinderGeometry(.5,.5,1,8,1,true);
const tube5=new T.CylinderGeometry(.5,.5,1,5,1,true);
const along=(a,b,t)=>a+(b-a)*t;
const hash=i=>{const a=Math.sin(13.843+i*78.319)*43569.41;return a-Math.floor(a)};

const reserved=(b,side,d,r)=>b.portals?.some(q=>q.side===side
  && [q.block,q.mouth].some(o=>o&&o.minD-r<d&&d<o.maxD+r));

export function drainSites(b,deck,begin,end,kind){
 const out=[];
 const cycle=kind==='kendall'?11.63:14.79;
 for(let i=0,d=begin+(kind==='kendall'?7.82:5.87);d<end-2.;i++,d+=cycle){
  const at=d+(hash(i+deck.side*.26)-.5)*2.4;
  const s=b.frameAt(at).spacing??4.35;
  if(reserved(b,deck.side,at,.87))continue;
  const bw=deck.back(at,s),ed=deck.edge(at,s);
  if(Math.abs(bw-ed)<2.3)continue;
  out.push({d:at,x:bw-deck.side*(kind==='kendall'?.278:.343),width:.238,length:.503,variant:i%3});
 }
 return out;
}
export function platformDrainage(b,deck,begin,end,y,kind,quality){
 const ring=surface('iron','#676861',.083,{roughness:.56,metalness:.47,patina:'iron'});
 const voidMat=surface('plain','#242321',.019);
 const mineral=surface('graniteEdge',kind==='kendall'?'#93836c':'#956a58',.097,ds);
 for(const {d,x,width,length,variant} of drainSites(b,deck,begin,end,kind)){
   const plate=variant!==1;
   // At walking level the grate sits in a shallow, flush transfer plate.
   // Not solid collision or an obstacle, and wholly behind the walking line.
   b.box(mineral,x,y+.0007,d,width+.056,.0038,length+.048);
   b.box(ring,x,y+.0021,d,width,.0039,length);
   b.box(voidMat,x,y+.0028,d,width-.024,.0031,length-.023);
   for(let j=-4;j<=4;j++)b.box(ring,x,y+.005,d+j*(plate?.051:.039),width-.028,.002,plate?.022:.018);
   if(quality==='high')for(const f of [-1,1])for(const k of [-1,1])
    b.cyl(ring,x+f*(width*.46),y+.005,d+k*(length*.44),.012,.004);
 }
}
// The same painted casting, metal stock and pier concrete occur in
// several subassemblies. Reuse them so the extra details can batch with
// existing hardware instead of adding one draw per kind of clamp.
export function kendallFinishes(){
 return {
  crown:surface('concrete','#d6cfc4',.279,{...ds,vertexColors:true,patina:'paint'}),
  unlit:surface('concrete','#887c6c',.103,{...ds,patina:'paint'}),
  cream:surface('concrete','#d7cab6',.237,{...ds,patina:'paint'}),
  iron:surface('iron','#424341',.099,{roughness:.58,metalness:.40,patina:'iron'}),
  steel:surface('steel','#a7a8a0',.158,{...ds,roughness:.45,metalness:.61,patina:'iron'}),
  red:surface('steel','#882e2c',.142,ds)
 };
}
export function kendallOverhead(b,deck,begin,end,roof,y,quality){
 if(quality==='low')return;
 const side=deck.side;
 const {steel,iron:dark,cream:cast,red}=kendallFinishes();
 // Pendant housings under the cable run, clear of the sign boards.
 const lens=surface('glaze','#222831',.128,{roughness:.204,clearcoat:.92,clearcoatRoughness:.151,metalness:.414});
 const lip=surface('steel','#cdcdc6',.207,{roughness:.328,metalness:.446});
 for(let z=begin+7.87;z<end-2.7;z+=24.9){
  if(reserved(b,side,z,1.15))continue;
  const s=b.frameAt(z).spacing??4.35,px=deck.back(z,s)-side*1.306,hy=roof-.948;
  b.cyl(cast,px,hy+.228,z,.104,.493);
  b.cyl(steel,px,hy+.078,z,.212,.077);
  b.cyl(lip,px,hy+.007,z,.291,.098);
  b.cyl(dark,px,hy-.042,z,.281,.025);
  b.orb(lens,px,hy-.028,z,.242,.266,.242);
  if(quality==='high'){
   for(const t of [-1,1])b.cyl(steel,px+t*.129,hy-.049,z,.014,.016);
  }
 }
 const center=(d,s)=>deck.back(d,s)-side*.93;
 for(let g=quality==='high'?0:1;g<(quality==='high'?5:4);g++){
  const thick=g===0?.044:g===3?.024:.031;
  const x=(d,s)=>center(d,s)+side*.071*(g-2);
  const yn=roof-.585+.022*Math.sin(g*3.2);
  const points=Array.from({length:7},(_,i)=>(d,s)=>{
   const th=i*Math.PI/3;
   return [x(d,s)+thick*.5*Math.cos(th),yn+thick*.5*Math.sin(th)];
  });
  b.strip(begin,end,points,g===2?red:steel,{tileU:.24,tileD:3.6,step:1.86});
 }
 for(let d=begin+1.81,k=0;d<end-.43;k++,d+=3.12){
   const s=b.frameAt(d).spacing??4.35,x=center(d,s),by=roof-.633;
   b.box(dark,x,by,d,.458,.041,.057);
   for(const a of [-1,1]){
     b.rod(steel,[x+a*.201,by,d],[x+a*.201,roof-.105,d],.017);
     b.box(cast,x+a*.201,roof-.109,d,.087,.052,.090);
   }
   if(k%8!==3||reserved(b,side,d,.46))continue;
   const wx=deck.back(d,s)-side*.084, hy=y+2.77, yy=roof-.354;
   b.box(dark,wx,hy,d,.103,.204,.187);
   b.box(steel,wx-side*.055,hy+.012,d,.015,.173,.159);
   const core=[wx,hy+.104,d];
   const run=[[wx,hy+.46,d],[wx-side*.061,yy-.027,d],[wx-side*.284,yy,d],[x,yy,d]];
   const points=[core,...run];
   for(let i=1;i<points.length;i++)b.rod(steel,points[i-1],points[i],.027);
   b.box(dark,wx-side*.075,hy-.051,d,.022,.081,.082);
 }
}
export function aquariumWayfinding(b,deck,begin,end,roof,y,headsign,quality){
 if(quality==='low')return;
 const travel=/wonderland/i.test(headsign)?'OUTBOUND / WONDERLAND':'INBOUND / BOWDOIN';
 const side=deck.side, number=travel[0]==='O'?'2':'1';
 const rim=surface('iron','#4e5556',.101,{roughness:.62,metalness:.48,patina:'iron'});
 const rod=surface('steel','#9a9d9b',.12,{roughness:.43,patina:'iron'});
 const signMaterial=textureSign(768,245,(c,w,h)=>{
   c.fillStyle='#4c514e';c.fillRect(0,0,w,h);c.fillStyle='#dadbd0';c.fillRect(8,7,w-16,h-14);
   c.fillStyle='#153d6a';c.fillRect(144,8,w-153,101);
   c.fillStyle='#161c20';c.font='bold 91px Arial';c.fillText(number,35,153);
   c.fillStyle='#e2e3db';c.font='bold 65px Arial';c.fillText('BLUE LINE',164,82);
   c.fillStyle='#1d2428';c.font='bold 43px Arial';c.fillText(travel,162,180,580);
 },.164,{roughness:.43,clearcoat:.34,clearcoatRoughness:.26});
 for(const d of [begin+12.52,end-12.17]){
  if(reserved(b,side,d,.49))continue;
  const s=b.frameAt(d).spacing??4.35;
  const x=along(deck.edge(d,s),deck.back(d,s),.39);
  const by=Math.min(roof-2.716,y+2.76);
  b.box(rim,x,by,d,1.669,.531,.055);
  // Positive chainage is negative local Z. Both sides of this wayfinding
  // blade face out of the .055 m cabinet, never through its backing.
  for(const f of [-1,1])b.sign(signMaterial,x,by,d+f*.031,1.655,.517,f>0?Math.PI:0);
  for(const f of [-1,1])b.rod(rod,[x+f*.61,by+.258,d],[x+f*.61,by+.605,d],.037);
 }
}

export function kendallTube(b,x,y,d,length,cycle,quality){
 const red=surface('steel',cycle%10===2?'#793c37':'#984537',.097,{metalness:.51,roughness:.44,patina:'iron'});
 const dark=surface('iron','#373633',.056,{metalness:.38,roughness:.63,patina:'iron'});
 const steel=surface('steel','#958981',.121,{metalness:.56,roughness:.42,patina:'iron'});
 const t=cycle%13===2?glow('#f8ecd1',1.58):glow('#fff6df',2.26);
 const lo=d-length*.5,hi=d+length*.5;
 b.practical?.(x,y-.044,d,.102,length-.18,{warm:cycle%13===2,power:cycle%13===2?.88:1.09});
 b.rod(red,[x,y+.014,lo],[x,y+.014,hi],.119,tube8);
 // Two pale tubes under the red enamel carrier, inside its dark narrow lip.
 for(const a of quality==='low'?[0]:[-1,1]){
   const k=x+a*.0235;
   b.rod(t,[k,y-.036,lo+.095],[k,y-.036,hi-.079],quality==='low'?.067:.0337,tube5);
   for(const z of [lo+.076,hi-.069])
    b.rod(dark,[k,y-.036,z-.028],[k,y-.036,z+.028],.041,tube5);
 }
 for(const z of [lo+.042,hi-.045]){
  b.box(dark,x,y+.019,z,.128,.072,.060);
  if(quality==='high')b.box(steel,x,y+.056,z,.105,.028,.021);
 }
}
export function kendallFareBand(b,deck,begin,end,y){
 const cross=surface('graniteEdge','#66635a',.100,{...ds,roughness:.66});
 const border=surface('graniteEdge','#78716a',.086,{...ds,roughness:.71});
 const side=deck.side;
 const portals=(b.portals??[]).filter(q=>q.side===side&&q.block&&Number.isFinite(q.d));
 const at=portals.find(q=>q.kind==='exit')??portals[0];
 if(!at)return;
 const start=Math.max(begin+.22,at.block.minD-.68),end0=Math.min(end-.24,at.block.maxD+.26);
 if(end0-start<.4)return;
 const from=(d,s,offset)=>[deck.edge(d,s)+side*(.533+offset),y+.0028];
 const back=(d,s)=>[deck.back(d,s)-side*.057,y+.0028];
 b.strip(start,start+.284,[(d,s)=>from(d,s,0),back],cross,{tileU:.84,tileD:.98,step:.63});
 b.strip(end0-.231,end0,[(d,s)=>from(d,s,0),back],cross,{tileU:.84,tileD:.98,step:.63});
 b.strip(start,end0,[(d,s)=>from(d,s,0),(d,s)=>from(d,s,.163)],border,
  {tileU:.71,tileD:2.1,step:.64});
}

// Photographs show the arched center wall carrying a shallow concrete
// vault, as well as a plainer run of exposed transverse beams. Use one
// bay grid in either riding direction. Shape and run lengths are visual
// estimates, not historic engineering drawings.
export function kendallBays(begin,end){
 const count=Math.max(3,Math.round((end-begin)/4.24)),pitch=(end-begin)/count;
 const wing=Math.min(Math.floor((count-1)*.5),Math.round(count*.361));
 return {count,pitch,wing,jamb:Math.min(1.056,pitch*.255),lo:begin+wing*pitch,hi:end-wing*pitch};
}
export function kendallProfile(deck,roof,y,quality){
 const side=deck.side,steps=quality==='low'?5:9;
 const crown=roof-.347,sill=y+2.653,head=y+2.357;
 const row=[],near=.306,broad=1.057,mid=.208,splay=1.323;
 // Start just behind the glazed panel ledge and end at the center pier.
 for(let i=0;i<=steps;i++){
  const a=i/steps*Math.PI*.5,dx=near+broad*(1-Math.cos(a)),h=along(sill,crown,Math.sin(a));
  row.push((z,s)=>[deck.back(z,s)-side*dx,h]);
 }
 const divisions=quality==='low'?5:13;
 for(let k=1;k<divisions;k++){
  const t=k/divisions;
  row.push((z,s)=>[along(deck.back(z,s)-side*(near+broad),-.5*s+side*(mid+splay),t),crown+.052*Math.sin(t*Math.PI)]);
 }
 for(let i=steps;i>=0;i--){
  const a=i/steps*Math.PI*.5,dx=mid+splay*(1-Math.cos(a)),h=along(head,crown,Math.sin(a));
  row.push((z,s)=>[-s*.5+side*dx,h]);
 }
 return row;
}
export function kendallVault(b,deck,begin,end,roof,y,quality,bays){
 const row=kendallProfile(deck,roof,y,quality),side=deck.side;
 const {crown:shell,cream:rib}=kendallFinishes();
 const shade=(x,h,z)=>{
  const s=b.frameAt(z).spacing??4.35,offset=Math.abs(x+s*.5);
  const phase=(z-begin)/bays.pitch;
  const web=Math.abs(phase-Math.round(phase));
  const endDist=Math.min(Math.abs(z-bays.lo),Math.abs(z-bays.hi));
  const stain=Math.exp(-Math.max(0,offset-.22)*1.69)*(.55+.17*Math.sin(z*2.7)+.21*Math.sin(z*1.26+x*.72));
  const age=1-.092*Math.exp(-web*web*171)-.29*stain
   -.17*Math.exp(-endDist*2.33)+.039*Math.sin(2.67*x+z*.42)+.022*Math.cos(z*4.31+x*2.59);
  const tone=b.irradiance(x,h,z,{role:'roof'});
  return tone.map((c,i)=>age*(.447+c*.79)*[1.016,1,.982][i]);
 };
 for(const [start,stop] of [[begin,bays.lo],[bays.hi,end]]){
  b.strip(start,stop,row,shell,{step:quality==='low'?bays.pitch/3:bays.pitch/9,tileU:2.95,tileD:bays.pitch,shade});
  for(const z of [start,stop]){
   const s=b.frameAt(z).spacing??4.35;
   const points=row.map(fn=>fn(z,s));
   for(let j=1;j<points.length;j++){
    const a=points[j-1],c=points[j];
    b.plate(z,[a,c,[c[0],roof-.015],[a[0],roof-.015]],null,rib);
   }
  }
 }
}

// Backlit cases occupy the broad piers between arch openings in the
// public 2024 and 2026 views. The artwork is original, not a copy of an
// advertising campaign. Its inner frame and rail are separate from the
// printed sheets so a passing light can move across the glass.
function printedPair(type,quality){
 const w=quality==='low'?384:768,h=quality==='low'?236:472;
 return textureSign(w,h,(c,W)=>{
  c.scale(W/768,W/768);
  c.fillStyle='#232724';c.fillRect(0,0,768,472);
  for(let i=0;i<2;i++){
   c.save();c.translate(7+i*381,5);
   c.beginPath();c.rect(0,0,373,462);c.clip();
   if(type===0){
    c.fillStyle=i?'#f9eede':'#eeafe0';c.fillRect(0,0,373,462);
    c.fillStyle=i?'#e47852':'#b1364f';c.beginPath();c.arc(i?301:66,301,117,0,Math.PI*2);c.fill();
    for(let j=0;j<15;j++){
     c.fillStyle=j%2?'#324675':'#263a68';c.beginPath();c.moveTo(-2,315+j*13);
     c.bezierCurveTo(44,349+j*11,235,273+j*10,376,322+j*10);
     c.lineTo(376,328+j*10);c.bezierCurveTo(235,279+j*10,44,355+j*11,-2,321+j*13);c.fill();
    }
    c.fillStyle='#332443';c.font='bold 65px Arial';c.fillText(i?'One':'Two',28,85);
    c.fillText(i?'river.':'cities.',28,144,324);
   }else if(type===1){
    c.fillStyle=i?'#edf1e4':'#233537';c.fillRect(0,0,373,462);
    for(let n=0;n<72;n++){
     c.fillStyle=['#ffce7a','#308777','#89bca1','#286956','#407db3'][n%5];
     c.beginPath();c.ellipse(hash(n+21)*406,446-hash(n+1)*239,19+27*hash(n+6),10+23*hash(n+2),n*.89,0,Math.PI*2);c.fill();
    }
    c.fillStyle=i?'#244642':'#f2f1d9';c.font='italic 66px Georgia';c.fillText(i?'Boston':'A day',25,96);
    c.fillText(i?'Common':'on',25,159,319);
   }else{
    c.fillStyle=i?'#edca94':'#e0dbcb';c.fillRect(0,0,373,462);
    for(let j=0;j<10;j++){
     const x=40*j,y=174+147*hash(13*j);
     c.fillStyle=['#99543a','#c97442','#444e5b','#9f392b'][(i+j)%4];c.fillRect(x,y,39,290);
     c.fillStyle='#e5dacf';
     for(let k=0;k<12;k++){c.fillRect(x+7,y+20*k+8,8,12);c.fillRect(x+22,y+20*k+8,8,12)}
    }
    c.fillStyle='#263846';c.font='bold 72px Arial';c.fillText(i?'Boston.':'Walk',23,103,321);
    c.font='18px Arial';c.fillText(i?'CITY STREETS':'CAMBRIDGE',26,140);
   }
   const g=c.createLinearGradient(0,0,0,462);
   g.addColorStop(0,'rgba(14,17,18,.31)');g.addColorStop(.1,'rgba(20,24,24,.02)');
   g.addColorStop(.69,'rgba(255,237,230,.04)');g.addColorStop(1,'rgba(14,19,20,.23)');
   c.fillStyle=g;c.fillRect(0,0,373,462);c.restore();
  }
 },.456,{name:'Kendall · original platform print '+type,roughness:.293,clearcoat:.52,clearcoatRoughness:.209});
}
export function kendallPiers(b,begin,bays,quality){
 const {iron:frame,cream:reveal,steel:clip}=kendallFinishes(),cards=[];
 for(let j=1;j<bays.count;j++){
  if(j>=bays.wing&&j<=bays.count-bays.wing)continue;
  const z=begin+bays.pitch*j,center=-(b.frameAt(z).spacing??4.35)*.5;
  for(const side of [-1,1]){
   const rim=center+side*.222;
   b.box(reveal,rim,2.535,z,.034,.054,2*bays.jamb);
   b.box(frame,rim,2.505,z,.038,.012,2*bays.jamb);
   if(j%4===0||j%5===2)continue;
   const slot=(j+(side===1?1:0))%3;
   const art=cards[slot]??=printedPair(slot,quality);
   b.box(frame,center+side*.243,1.841,z,.066,1.366,1.865);
   b.sign(art,center+side*.282,1.824,z,1.771,1.086,side*Math.PI*.5);
   b.box(frame,center+side*.288,1.827,z,.021,1.105,.022);
   b.box(clip,center+side*.283,2.403,z,.013,.009,1.762);
   b.box(clip,center+side*.278,1.115,z,.009,.082,.316);
   if(quality==='high')for(const v of [-.763,-.478,.478,.763])
    b.box(clip,center+side*.281,1.212,z+v,.014,.018,.018);
  }
 }
}
