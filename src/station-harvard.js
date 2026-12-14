import * as T from 'three';
import {surface,glow,textureSign,random} from './station-materials.js';
import {harvardColumnSites} from './station-navigation.js';

const DS={side:T.DoubleSide},VC={...DS,vertexColors:true};
const lerp=T.MathUtils.lerp;
function fasciaWords(bottom=false){
 return textureSign(928,bottom?101:150,(c,w,h)=>{
  c.fillStyle=bottom?'#ab3439':'#a63437';c.fillRect(0,0,w,h);
  if(!bottom){c.fillStyle='#ded9c9';c.fillRect(0,h*.77,w,h*.23);}
  c.fillStyle='#eae9df';c.font=(bottom?'750 63':'700 52')+'px Arial';
  c.textBaseline='middle';c.textAlign='center';c.fillText('HARVARD',w*.5,h*(bottom?.54:.40));
  const wash=c.createLinearGradient(0,0,0,h);wash.addColorStop(0,'#f5e4b316');
  wash.addColorStop(.53,'#ffffff00');wash.addColorStop(1,'#2c1d1a24');
  c.fillStyle=wash;c.fillRect(0,0,w,h);
 },.33,{clearcoat:.47,clearcoatRoughness:.25,roughness:.39});
}
function boardFace(upper){
 return textureSign(1340,292,(c,w,h)=>{
  c.fillStyle='#912e37';c.fillRect(0,0,w,h*.36);
  c.fillStyle='#dfdcd2';c.fillRect(0,h*.36,w,h*.64);
  c.font='740 83px Arial';c.textAlign='center';c.textBaseline='middle';
  c.fillStyle='#f4f4e9';c.fillText('RED LINE',w*.50,h*.185);
  c.font=(upper?'750 95':'720 83')+'px Arial';c.fillStyle='#252522';
  c.fillText(upper?'OUTBOUND TO ALEWIFE':'INBOUND TO ASHMONT / BRAINTREE',w*.50,h*.68,w*.949);
 },.47,{roughness:.51});
}
function wallPosters(){
 return Array.from({length:4},(_,i)=>textureSign(420,578,(c,w,h)=>{
  const r=random(937+i*47), colors=['#313f3b','#71454c','#35485b','#6e5835'];
  c.fillStyle='#cfc7ac';c.fillRect(0,0,w,h);c.fillStyle=colors[i];c.fillRect(13,11,w-26,84);
  c.fillStyle='#f4e9d3';c.font='bold 38px Arial';c.fillText(['Harvard Square','Red Line','On the Charles','Rider information'][i],25,69);
  c.strokeStyle='#746c60';c.lineWidth=4;
  if(i===1){
   c.strokeStyle='#ae3b40';c.lineWidth=8;c.beginPath();c.moveTo(80,151);c.lineTo(88,456);c.lineTo(211,503);c.stroke();
   const labels=['Alewife','Porter','Harvard','Central','Kendall/MIT','Boston'];
   for(let j=0;j<labels.length;j++){
    c.fillStyle='#ab353c';c.beginPath();c.arc(80+j*(j===5?23:2),151+67*j,10,0,2*Math.PI);c.fill();
    c.fillStyle='#443d32';c.font=(j===2?'bold ':'')+'27px Arial';c.fillText(labels[j],119+(j===5?77:0),162+67*j);
   }
  }else{
   for(let j=0;j<32;j++){
    const xx=16+j*13.4, yy=h*.72-28-r()*149;
    c.fillStyle=colors[(j+i)%colors.length];c.globalAlpha=.21+r()*.63;
    c.fillRect(xx,yy,8+r()*9,h*.74-yy);
   }
   c.globalAlpha=1;c.fillStyle='#594b3d';c.fillRect(19,h-132,w-38,2);
   c.font='25px Arial';c.fillText(['CAMBRIDGE','MBTA','BOSTON','HARVARD'][i],24,h-63);
  }
 },.25,{roughness:.64}));
}

// The platform wall behind the belt is pale glazed ceramic. On the lower
// level red tiled wall niches and columns read through the atrium rather
// than the old full-width, flush ceiling. Rear portals and their pathways
// belong to the walk geometry and must not be occluded by this finish kit.
export function harvardStation(b,begin,end,roof,y,deck,p,quality,walls){
 const upper=p.harvard==='upper',side=deck.side,L=end-begin;
 const portals=(b.portals??[]).filter(a=>a.side==null||a.side===side).map(a=>({...a,
  width:Number.isFinite(a.width)?a.width:2,height:Number.isFinite(a.height)?a.height:2.5}));
 const clear=(d,r=.35)=>!portals.some(a=>Math.abs(a.d-d)<a.width*.5+r+(a.face===0?0:1.57));
 const rearBays=portals.filter(a=>a.face===0).map(a=>[a.d-a.width*.5-.075,a.d+a.width*.5+.075]).sort((a,b)=>a[0]-b[0]);
 const rearParts=[];let prev=begin;
 for(const [start,finish]of rearBays){
  if(start>prev&&start<end)rearParts.push([prev,start]);
  prev=Math.max(prev,finish);
 }
 if(prev<end)rearParts.push([prev,end]);
 if(!rearParts.length&&!rearBays.length)rearParts.push([begin,end]);

 const edge=(d,s)=>deck.edge(d,s),back=(d,s)=>deck.back(d,s);
 const f=(d,s,k)=>lerp(edge(d,s),back(d,s),k);
 const base=(d,s)=>back(d,s)-side*.068;
 const track=(d,s)=>walls(d,s)[side===1?0:1]+side*.085;
 const baked=(x,h,d)=>b.irradiance(x,h,d,{role:'wall',side});
 const trackShade=(x,h,d)=>b.irradiance(x,h,d,{role:'wall',side:-side});
 const floorShade=(x,h,d)=>b.irradiance(x,h,d,{role:'floor',side});
 const concrete=surface('concrete','#bdb29d',.18,{...DS,roughness:.69});
 const frame=surface('steel','#67645b',.115,{...DS,roughness:.43,metalness:.48});
 const glaze=surface('glaze','#dfcc9f',.232,{...VC,roughness:.28,clearcoat:.66,clearcoatRoughness:.25});
 const wine=surface('glaze','#682f33',.215,{...VC,roughness:.40,clearcoat:.69,clearcoatRoughness:.28});
 const red=surface('glaze','#a93437',.227,{...VC,roughness:.35,clearcoat:.56,clearcoatRoughness:.25});
 const ivory=surface('glaze','#d8d0bc',.22,VC);
 const stone=surface('concrete','#c7c6b9',.177,{...VC,roughness:.56,bumpScale:.006});
 const soot=surface('plain','#37352e',.105,DS);
 const darkGlaze=surface('glaze','#4b4440',.12,{...VC,clearcoat:.38,roughness:.45});
 const panel=surface('concrete','#aeaa9d',.186,{...VC,roughness:.78,bumpScale:.008});
 const aluminum=surface('steel','#d2c9b7',.143,{...DS,metalness:.48,roughness:.28});
 const stripes=glow('#fff2dd',1.38),coffers=glow('#fffbef',1.52),cable=surface('steel','#8a8376',.136,DS);
 const bridge=surface('steel','#b7b2a2',.165,{...DS,roughness:.38,metalness:.47,clearcoat:.31});
 const yOver=upper?roof-.90:y+3.29, soffitAt=(d,s)=>edge(d,s)+side*.62;

 // Dark inset cells, cream-colored concrete beam lands, two rows of
 // recessed fixtures. In the lower scene a separate narrow soffit projects
 // over the track at the elevation of the upper slab.
 const cofferY=upper?roof-.80:roof-.32;
 const aCeiling=(d,s)=>upper?-side*.71:edge(d,s)+side*.82;
 const zCeiling=(d,s)=>base(d,s)-side*.19;
 b.strip(begin,end,[(d,s)=>[aCeiling(d,s),cofferY-.009],(d,s)=>[zCeiling(d,s),cofferY-.009]],concrete,{tileU:3.3,tileD:1.66,step:.72});
 const cells=upper?.985:1.061;
 for(let i=0,d=begin+.53;d<end-.5;i++,d+=cells){
  const s=b.frameAt(d).spacing??4.35,a=aCeiling(d,s),z=zCeiling(d,s),span=Math.abs(a-z)-.23;
  if(span<1.2)continue;
  const center=(a+z)*.5;
  b.box(concrete,center,cofferY-.036,d-cells*.46,span+.20,.157,.163);
  b.box(soot,center,cofferY-.027,d,span-.47,.049,cells-.241);
  for(const edgeEnd of [a,z])b.cyl(soot,edgeEnd+Math.sign(center-edgeEnd)*.333,cofferY-.027,d,.433,.049,cells-.242);
  for(const k of upper?[.24,.68]:[.22,.71]){
   const x=lerp(a,z,k), sh=upper?.89:.59;
   b.box(frame,x,cofferY-.070,d,sh+.090,.040,.60);
   b.box(coffers,x,cofferY-.093,d,sh,.020,.509);
   if(quality!=='low'){
    for(const j of [-1,1])
     b.box(aluminum,x+j*(sh*.5+.016),cofferY-.096,d,.020,.023,.535);
    if(i%11===4)b.box(soot,x,cofferY-.104,d+.262,sh,.013,.013);
   }
   // Dense cells use every second practical for the baked irradiance field.
   if(i%2===0)b.practical(x,cofferY-.12,d,sh,1.22,{warm:i%6===0,power:upper?1.27:1.13});
  }
 }
 // The track wall has precast joints and a rounded haunch above the long
 // white light. Keep all lighting outside the swept train envelope.
 const crown=upper?cofferY:yOver+.19, along=(d,s,t)=>[track(d,s)+side*.69*(1-Math.cos(Math.PI*t*.5)),crown-.64+.64*Math.sin(Math.PI*t*.5)];
 const haunch=Array.from({length:9},(_,i)=>(d,s)=>along(d,s,i/8));
 b.strip(begin,end,haunch,concrete,{tileU:1.34,tileD:3.06,step:.7});
 b.strip(begin,end,[(d,s)=>[track(d,s)+side*.68,crown],(d,s)=>[upper? aCeiling(d,s):soffitAt(d,s),crown]],concrete,{tileU:3.25,tileD:2.50,step:.70});
 if(!upper){
  b.strip(begin,end,[(d,s)=>[soffitAt(d,s),crown-.30],(d,s)=>[soffitAt(d,s),crown+.02]],wine,{tileU:.89,tileD:1.62,step:.69,shade:baked});
  b.strip(begin,end,[(d,s)=>[soffitAt(d,s)-side*.062,crown-.332],(d,s)=>[soffitAt(d,s)-side*.062,crown-.267]],soot,{step:.70});
  for(let d=begin+1.19;d<end-1.20;d+=1.88){
   const s=b.frameAt(d).spacing??4.35;
   const floorAt=f(d,s,.53);
   // Thin milk-glass pendants beside the slim cool-white strip.
   if(Math.round((d-begin)/1.88)%3!==0){
    b.cyl(frame,floorAt,y+3.26,d,.118,.091);
    b.rod(aluminum,[floorAt,y+3.301,d],[floorAt,y+3.80,d],.021);
    b.orb(coffers,floorAt,y+3.142,d,.269,.229,.269);
    b.cyl(aluminum,floorAt,y+3.07,d,.277,.018);
    b.practical(floorAt,y+3.07,d,.31,.36,{power:1.38,warm:false});
   }
  }
 }
 for(let d=begin+1.417;d<end-1.17;d+=2.82){
  const s=b.frameAt(d).spacing??4.35,x=track(d,s)+side*.12;
  b.box(frame,x,y+1.908,d,.132,.122,2.80);
  b.box(stripes,x+side*.074,y+1.881,d,.026,.063,2.786);
  b.practical(x+side*.098,y+1.874,d,.15,2.788,{warm:true,power:.83,wallSide:side});
 }
 b.strip(begin,end,Array.from({length:10},(_,i)=>(d,s)=>[track(d,s),lerp(-.24,crown-.61,i/9)]),panel,
  {tileU:3.76,tileD:4.87,step:.75,swapUV:true,shade:trackShade});
 for(const h of [.29,1.21,2.53,3.39])b.strip(begin,end,[(d,s)=>[track(d,s)+side*.006,h],(d,s)=>[track(d,s)+side*.006,h+.011]],soot,{tileU:.11,tileD:3.41,step:.71});
 for(let d=begin+1.33,i=0;d<end-1.16;d+=2.138,i++){
  const s=b.frameAt(d).spacing??4.35;
  b.box(soot,track(d,s)+side*.010,1.91,d,.019,3.73,.011);
  if(i%3===0)b.box(frame,track(d,s)+side*.017,.90,d+.34,.048,.146,.21);
  if(i%5===2)b.rod(frame,[track(d,s)+side*.072,.77,d],[track(d,s)+side*.072,1.37,d],.018);
 }
 const posters=wallPosters();
 for(let d=begin+5.12,i=0;d<end-2.71;d+=(i%3===2?10.27:13.83),i++){
  const s=b.frameAt(d).spacing??4.35,x=track(d,s)+side*.031;
  for(const off of i%3===0?[-.67,.61]:[.21]){
   const q=posters[(i+(off>0?1:0))%posters.length];
   b.box(soot,x,y+1.05,d+off,.041,1.035,.747);
   b.sign(q,x+side*.026,y+1.05,d+off,.695,.982,side*Math.PI/2);
  }
 }
 // Rear wall skirt: narrow raised cap and rails over the recessed glaze.
 // Keep the luminous wall read, even against older neutral train interiors.
 const nameTop=fasciaWords(false),nameLow=fasciaWords(true),board=boardFace(upper);
 for(const [start,finish]of rearParts){
  if(finish-start<.085)continue;
  const strip=(a,z,m,inset=0,cycle=.92)=>b.strip(start,finish,[
   (d,s)=>[base(d,s)-side*inset,y+a],(d,s)=>[base(d,s)-side*inset,y+z]],m,
   {tileU:cycle,tileD:1.28,step:.58,swapUV:true,shade:baked});
  strip(0,.151,darkGlaze,.144,.82);strip(.151,.341,red,.159,.91);
  strip(.341,.579,wine,.168);strip(.609,1.993,glaze,.016);
  strip(2.006,2.109,wine,.101);strip(2.109,2.193,ivory,.105);strip(2.193,2.391,red,.107);
  strip(2.392,(upper?cofferY:roof-.10)-y,glaze,.025,1.22);
  b.strip(start,finish,[(d,s)=>[base(d,s)-side*.168,y+.579],(d,s)=>[base(d,s)-side*.244,y+.588],
   (d,s)=>[base(d,s)-side*.235,y+.604],(d,s)=>[base(d,s)-side*.057,y+.733]],wine,
   {tileU:.68,tileD:1.21,step:.52,shade:baked});
  b.strip(start,finish,[(d,s)=>[base(d,s)-side*.116,y+1.013],(d,s)=>[base(d,s)-side*.135,y+1.040],
   (d,s)=>[base(d,s)-side*.105,y+1.068]],aluminum,{tileU:.102,tileD:1.64,step:.60});
  if(!upper)for(let d=start+4.72;d<finish-2.75;d+=11.12){
   const s=b.frameAt(d).spacing??4.35,x=base(d,s);
   if(!clear(d,1.55))continue;
   b.box(wine,x-side*.089,y+1.176,d,.13,1.13,2.09);
   b.box(frame,x-side*.163,y+.644,d,.15,.047,2.17);
   b.box(aluminum,x-side*.166,y+1.719,d,.15,.037,2.12);
   b.box(aluminum,x-side*.167,y+1.17,d-1.06,.151,1.16,.024);
  }
 }
 for(let d=begin+7.10;d<end-2.95;d+=10.34){
  if(!clear(d,1.6))continue;
  const s=b.frameAt(d).spacing??4.35,x=base(d,s);
  b.sign(nameTop,x-side*.112,y+2.250,d,2.264,.286,-side*Math.PI/2);
  b.sign(nameLow,x-side*.164,y+.250,d+1.04,1.332,.133,-side*Math.PI/2);
 }
 for(const t of [.206,.51,.747,.923]){
  const d=begin+L*t;if(!clear(d,2.10))continue;
  const s=b.frameAt(d).spacing??4.35,x=f(d,s,.49),height=y+2.70;
  const w=upper?2.87:3.57,down=y+3.015;
  b.box(frame,x,height,d,w,.611,.118);
  for(const n of [-1,1]){
   b.sign(board,x,height,d+n*.063,w-.048,.565,n<0?Math.PI:0);
   b.rod(cable,[x+n*.91,down,d],[x+n*.91,cofferY-.04,d],.028);
  }
 }
 // Light concrete edge inlay over charcoal running-bond pavers. Actual
 // platform walkways remain at the original high-level rail clearance.
 const aisleX=(d,s)=>f(d,s,upper?.76:.79);
 b.strip(begin,end,[(d,s)=>[aisleX(d,s)-side*.425,y+.011],(d,s)=>[aisleX(d,s),y+.011]],stone,
  {tileU:1.12,tileD:1.88,step:.67,shade:floorShade});
 for(let d=begin+4.67;d<end-1;d+=9.51){
  b.strip(d-.057,d+.057,[(d,s)=>[edge(d,s)+side*.615,y+.012],(d,s)=>[aisleX(d,s)-side*.426,y+.012]],stone,
   {tileU:1.39,tileD:1.50,shade:floorShade});
 }
 for(const h of [cofferY-.138,cofferY-.21,cofferY-.243]){
  const center=(d,s)=>lerp(aCeiling(d,s),zCeiling(d,s),.29)+(h-(cofferY-.138))*1.80;
  b.strip(begin,end,[(d,s)=>[center(d,s)-.015,h+.014],(d,s)=>[center(d,s),h],(d,s)=>[center(d,s)+.016,h+.015]],cable,
   {tileU:.10,tileD:2.40,step:.65});
 }
 if(!upper){
  // Clad cylindrical columns follow the collision study in station-navigation.
  for(const [i,d]of harvardColumnSites(begin,end).entries()){
   const s=b.frameAt(d).spacing??4.35,x=f(d,s,.43);
   const barrel=surface('steel',i%2?'#a09c90':'#929993',.22,{metalness:.62,roughness:.315});
   b.cyl(barrel,x,(y+cofferY)*.5,d,.605,cofferY-y-.04);
   b.cyl(frame,x,y+.028,d,.635,.048);
   for(const h of [y+1.02,y+2.25,y+3.08,cofferY-.29])b.cyl(aluminum,x,h,d,.613,.019);
   b.cyl(aluminum,x,cofferY-.14,d,.626,.12);
  }
  // Cross-atria plenum bridges and uprights observed from the lower deck.
  for(const u of [.25,.40,.56,.70,.85]){
   const d=begin+L*u;
   if(!clear(d,.9))continue;
   const s=b.frameAt(d).spacing??4.35,x=f(d,s,.43),a=soffitAt(d,s),z=f(d,s,.96);
   const h=y+3.83;
   b.box(bridge,(a+z)*.5,h,d,Math.abs(z-a),.64,.69);
   for(const zz of [-.353,.353]){
    b.box(frame,(a+z)*.5,h-.08,d+zz,Math.abs(z-a),.046,.034);
    b.box(aluminum,x,h+.204,d+zz,.54,.028,.029);
   }
  }
 }
}
