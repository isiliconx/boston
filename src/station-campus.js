import {DoubleSide} from 'three';
import {surface,glow} from './station-materials.js';

// The BU Central median has its own hardware: the curved standing-seam
// roof has a red underside and a narrow scroll at the back. All additions
// stay over the existing shelter or behind the walkable corridor.
const hardware={side:DoubleSide,userData:{stationHardwareCaster:true}};
const topper={side:DoubleSide,userData:{stationRoofCaster:true}};
export function campusRoof(b,x,y,d,width,length,h,side){
 const frame=surface('steel','#732d29',.048,hardware);
 const brow=surface('steel','#aeb5bb',.047,topper);
 const seam=surface('steel','#525957',.04,hardware);
 const glazing=surface('steel','#3e594c',.038,hardware);
 const feet=width*.50+.16,half=length*.5+.19;
 // Form the rain edge over the glass and the longer front cantilever as
 // one continuous curved shell: no pointy gable or triangular end board.
 const section=Array.from({length:11},(_,i)=>{
  const f=i*.1;
  return [x+side*(1-2*f)*feet,y+h+.124+.32*Math.sin(f*Math.PI*.93)+.086*f];
 });
 b.strip(d-half,d+half,section,brow,{tileU:2.5,tileD:2.8});
 for(const t of [0,1]){
  const [xx,yy]=section[t*10];
  b.box(t?brow:seam,xx,yy-.013,d,.064,.091,half*2+.024);
 }
 // The foot of each rib finishes over the matching post in the back wall.
 for(let j=0;j<=10;j++){
  const z=d-half+j*.2*half;
  for(let i=0;i<section.length-1;i++){
   const [ax,ay]=section[i],[bx,by]=section[i+1];
   b.rod(seam,[ax,ay+.009,z],[bx,by+.009,z],.022);
   if(j%5===0){
    b.rod(frame,[ax,ay-.058,z],[bx,by-.058,z],.079);
    if(j!==5)b.rod(brow,[ax,ay-.024,z],[bx,by-.024,z],.086);
   }
  }
 }
 const back=x+side*(width*.5-.035);
 for(let i=0;i<=6;i++){
  const z=d+(i/6-.5)*(length-.11);
  b.box(i%3?glazing:frame,back,y+h*.503,z,i%3?.069:.106,h+.036,i%3?.037:.088);
  if(i%3===0){
   b.box(frame,back,y+.218,z,.116,.436,.125);
   b.rod(frame,[back,y+h-.348,z],[x,y+h+.076,z],.067);
   b.box(frame,back,y+h+.106,z,.087,.242,.093);
  }
 }
 for(const a of [.347,1.38,2.14])b.box(glazing,back,y+a,d,.09,.038,length);
 for(const z of [d+half,d-half]){
  b.rod(frame,[x+side*(feet-.066),y+h+.055,z-.021],[x+side*(feet-.066),y+h+.055,z+.023],.153);
  b.rod(seam,[x+side*(feet-.066),y+h+.055,z-.024],[x+side*(feet-.066),y+h+.055,z+.026],.096);
 }
 const lamp=glow('#f0ebd8',.97);
 for(const t of [-1,1])b.box(lamp,x,y+h-.078,d+half*.502*t,.124,.023,half*.71);
}

export function campusRailing(b,deck,begin,end,y){
 const {side}=deck;
 const x=(d,w=.063)=>deck.back(d,b.frameAt(d).spacing??4.35)-side*w;
 const cast=surface('steel','#262e2c',.035,hardware);
 const tie=surface('steel','#46504b',.037,hardware);
 const base=surface('concrete','#b1a899',.04,topper);
 const drain=surface('plain','#3e3c37',.029,hardware);
 const pitch=(end-begin-.47)/Math.ceil((end-begin-.47)/2.045);
 const n=Math.round((end-begin-.47)/pitch);
 for(let i=0;i<n;i++){
  const d0=begin+.235+i*pitch,d1=d0+pitch;
  const cut=i%3===1;
  // Cast curb with occasional scuppers low on the road side. Give the
  // rail thickness from *both* directions, including its top highlights.
  b.strip(d0+.003,d1-.003,[[.137,0],[.137,.243],[.116,.264],[.023,.264],[.005,.248],[.005,-.019]].map(([inset,h])=>
    (d,s)=>[deck.back(d,s)-side*inset,y+h]),base,{tileU:.81,tileD:2.57});
  const post=d=>{
   const p=x(d);
   b.box(cast,p,y+.812,d,.065,1.153,.067);
   b.box(tie,p,y+.326,d,.081,.136,.087);
   b.box(cast,p,y+1.361,d,.086,.062,.088);
   b.orb(cast,p,y+1.413,d,.077,.087,.077);
  };
  post(d0);if(i+1===n)post(d1);
  if(cut)b.box(drain,x((d0+d1)*.5,.009),y+.091,(d0+d1)*.5,.022,.178,.279);
  for(const h of [.369,1.146,1.277]){
   b.rod(cast,[x(d0),y+h,d0],[x(d1),y+h,d1],h>1.2?.046:.029);
  }
  const count=Math.ceil(pitch/.134);
  for(let j=1;j<count;j++){
   const d=d0+pitch*j/count,xx=x(d);
   b.box(cast,xx,y+.847,d,.023,.963,.023);
   b.box(tie,xx,y+1.343,d,.027,.048,.027);
  }
 }
 // Narrow city-style acorn standards rise from the same back edge. A
 // point source for every bulb would be excessive; the glass alone glows.
 const glass=glow('#ffedd2',1.09);
 for(const f of [.083,.342,.66,.916]){
  const d=begin+(end-begin)*f,p=x(d,.121);
  b.cyl(cast,p,y+1.99,d,.089,3.98);
  b.cyl(cast,p,y+.45,d,.153,.826);
  b.cyl(cast,p,y+.844,d,.203,.058);
  b.cyl(cast,p,y+3.935,d,.159,.20);
  b.orb(glass,p,y+4.192,d,.377,.473,.377);
  b.cyl(tie,p,y+4.398,d,.222,.064);
  b.orb(cast,p,y+4.481,d,.062,.148,.062);
  for(const s of [-1,1])b.rod(cast,[p,y+3.948,d+s*.043],[p,y+4.116,d+s*.178],.027);
 }
}
