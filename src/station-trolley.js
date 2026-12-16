// Mattapan access: see docs/terminal-tracks.md for the MBTA guide and
// photographs. No bridge, lift movement or step-free trip is implied.
import {DoubleSide} from 'three';
import {frameSteel,glow,polishedSteel,smokedSteel,surface,textureSign,transparentGlass} from './station-materials.js';
import {liftBay,miniHighRange,rampFloor} from './trolley-access.js';
const ds={side:DoubleSide};

function accessPlate(b){
 if(b.trolleyPlate)return b.trolleyPlate;
 return b.trolleyPlate=textureSign(160,160,(c,w,h)=>{
  c.fillStyle='#174a93';c.fillRect(0,0,w,h);
  c.lineWidth=4;c.strokeStyle='white';c.strokeRect(5,5,w-10,h-10);
  c.fillStyle='#fff';c.beginPath();c.arc(62,34,12,0,Math.PI*2);c.fill();
  c.lineCap='round';c.lineJoin='round';c.lineWidth=9;
  c.beginPath();c.arc(64,99,35,Math.PI*.12,Math.PI*1.38);c.stroke();
  c.beginPath();c.moveTo(63,53);c.lineTo(70,86);c.lineTo(103,86);
  c.lineTo(119,119);c.lineTo(132,113);c.moveTo(69,65);c.lineTo(96,65);c.stroke();
 },.29);
}

export function trolleyBoardingRamp(b,deck,begin,end,y){
 const r=miniHighRange(begin,end,deck),{sign,offset,width,high,tip,toe}=r;
 const face=sign===1?0:Math.PI;
 const metal=smokedSteel(),bright=frameSteel(),rail=polishedSteel();
 const tread=surface('steel','#938f81',.121,{...ds,roughness:.73,metalness:.28});
 const boundary=surface('steel','#3e3933',.099,ds);
 const timber=surface('platformTimber','#a18663',.118,{...ds,roughness:.81,patina:'mineral'});
 const warning=surface('tactile','#c5a54b',.153,ds);
 const blue=accessPlate(b);
 const x=(d,f,s=b.frameAt(d).spacing??4.35)=>deck.edge(d,s)+deck.side*(offset+width*f);
 const at=(d,u,h=0)=>[x(d,u),y+h+rampFloor(r,d),d];
 const row=(u,h=0)=>(d,s)=>[x(d,u,s),y+h+rampFloor(r,d)];
 for(const [a,z,count] of [[toe,high,5],[high,tip,2]]){
  const lo=Math.min(a,z),hi=Math.max(a,z),landing=a===high;
  b.strip(lo,hi,[row(0,-.111),row(0),row(1),row(1,-.111)],timber,{tileU:1.22,tileD:2.06,step:.47});
  b.strip(lo,hi,[row(.028,-.109),row(.972,-.109)],metal,{step:.55});
  if(landing)b.strip(lo,hi,[row(.017,.004),row(.155,.004)],warning,{tileU:.34,tileD:.34,step:.39});
  for(const f of [.015,.985]){
   if(landing&&f<.5)continue; // track side of the high landing
   b.strip(lo,hi,[row(f,-.119),row(f,.138)],boundary,{step:.49});
   b.strip(lo,hi,[row(f,.114),row(f+(f<.5?.031:-.031),.114)],bright,{step:.49});
   for(let i=0;i<=count;i++){
    const d=a+(z-a)*i/count;
    if(!landing||i>0){
     b.box(metal,x(d,f),y+rampFloor(r,d)+.494,d,.068,1.10,.066);
     b.box(rail,x(d,f),y+rampFloor(r,d)+1.048,d,.076,.022,.077);
     b.box(timber,x(d,f),y+(rampFloor(r,d)-.42)*.5,d,.067,.42+rampFloor(r,d),.078);
    }
    if(!i)continue;
    const last=a+(z-a)*(i-1)/count;
    const grab=f+(f<.5?.028:-.028);
    for(const h of [.518,.893,1.027]){
     const v=h===.893?grab:f;
     b.rod(h===.893?rail:metal,at(last,v,h),at(d,v,h),h===.893?.039:.055);
    }
    b.rod(bright,at(d,f,.893),at(d,grab,.893),.024);
   }
  }
  for(let i=0;i<count;i++){
   const d=a+(z-a)*i/count;
   b.rod(metal,at(d,.01,-.075),at(d,.99,-.075),.074);
   if(i)b.rod(boundary,at(d,.018,.002),at(d,.982,.002),.009);
  }
 }
 const toeLip=toe+(tip-toe)*.066;
 b.strip(Math.min(toe,toeLip),Math.max(toe,toeLip),[row(.009,.003),row(.991,.003)],tread,{tileU:.72,tileD:.49,step:.16});
 b.rod(bright,at(toe,.024,.004),at(toe,.976,.004),.017);
 for(const f of [.015,.985]){
  b.box(metal,x(high,f),y+r.rise+1.101,high,.051,.473,.047);
  b.box(bright,x(high,f),y+r.rise+1.278,high,.228,.228,.036);
  b.sign(blue,x(high,f),y+r.rise+1.278,high-sign*.021,.213,.213,face);
 }
 // A folded bridge panel and bolted stop at the far end, not a rail
 // crossing. Posts and balusters are outside the collision opening.
 const cap=x(tip,.5);
 b.box(boundary,cap,y+r.rise+.538,tip,width,1.072,.045);
 b.box(metal,cap,y+r.rise+.561,tip-sign*.025,width-.108,.937,.019);
 for(const h of [.098,.44,.929,1.07])b.box(bright,cap,y+r.rise+h,tip-sign*.056,width-.042,.042,.04);
 for(const f of [.092,.908])b.box(rail,x(tip,f),y+r.rise+.521,tip-sign*.066,.041,.894,.026);
}

// A parked mobile platform lift. Kept entirely out of the door paths,
// covered transfer routes and the normal passenger queue.
export function parkedBoardingLift(b,deck,mid,y){
 const {d,x}=liftBay(deck,q=>b.frameAt(q).spacing??4.35,mid);
 const black=surface('iron','#343636',.077),plate=smokedSteel();
 const silver=frameSteel(),rail=polishedSteel();
 const cream=surface('steel','#dbd9c8',.151,ds);
 const orange=surface('steel','#d7ac34',.175);
 const plateBlue=accessPlate(b);
 const x1=x-.491,x2=x+.491,z1=d-.812,z2=d+.812;
 b.box(plate,x,y+.188,d,1.075,.119,1.863);
 b.box(silver,x,y+.281,d,.998,.065,1.751);
 for(const a of [x1,x2]){
  for(const z of [z1,z2]){
   b.rod(black,[a-.049,y+.089,z],[a+.049,y+.089,z],.178);
   b.rod(silver,[a-.063,y+.089,z],[a+.063,y+.089,z],.071);
   b.box(plate,a,y+.225,z,.06,.21,.154);
   b.box(silver,a,y+.785,z,.069,1.064,.063);
   b.box(orange,a,y+1.31,z,.084,.048,.082);
  }
  b.box(cream,a,y+.558,d,.037,.446,1.654);
  for(const h of [.329,.787,1.234])b.rod(rail,[a,y+h,z1],[a,y+h,z2],.046);
  b.rod(silver,[a,y+.732,d],[a,y+1.219,d],.037);
 }
 for(const z of [z1,z2]){
  b.box(silver,x,y+.621,z,.904,.608,.036);
  for(const dx of [-.363,.363])b.box(plate,x+dx,y+.62,z,.047,.597,.069);
  b.box(orange,x,y+.928,z,.904,.036,.062);
  b.rod(rail,[x1,y+1.235,z],[x2,y+1.235,z],.044);
 }
 b.box(plate,x2-.144,y+.844,z2+.075,.213,.96,.149);
 b.box(cream,x2-.144,y+1.326,z2+.069,.225,.058,.161);
 b.sign(plateBlue,x1-.026,y+.569,d,.292,.292,-Math.PI/2);
 b.sign(plateBlue,x,y+.613,z1-.022,.29,.29,0);
}


// Mattapan has a red butterfly canopy with its low point over the
// existing support line. Light/translucent sheets follow the two separate
// roof slopes; do not raise the tip of the passenger ramp.
export function mattapanCanopy(b,deck,begin,end,y,quality){
 const low=quality==='low',red=surface('steel','#782c30',.122,{...ds,metalness:.24,roughness:.55,patina:'paint'});
 const lip=surface('steel','#542024',.091,{...ds,roughness:.68,metalness:.33});
 const pale=surface('steel','#bbb9ac',.122,{...ds,roughness:.63,metalness:.27,userData:{stationRoofCaster:quality==='high'}});
 const sky=surface('plain','#c5d4d6',.22,{...ds,transparent:true,depthWrite:false,opacity:.76,roughness:.32});
 const silver=frameSteel(),black=surface('plain','#292b29',.053),light=glow('#fff0d2',1.36);
 const s=d=>b.frameAt(d).spacing??4.35,sign=deck.side;
 const sw=(d,sp=s(d))=>Math.abs(deck.back(d,sp)-deck.edge(d,sp));
 const x=(d,u,sp=s(d))=>deck.edge(d,sp)+sign*(u*sw(d,sp));
 const center=d=>.5+Math.min(1.24,(sw(d)-.42)*.32)/Math.max(.42,sw(d));
 const h=(d,f)=>y+3.58+.57*Math.abs(f-center(d))+(f>center(d)?.19:0)*Math.abs(f-center(d));
 const row=(u,dy=0)=>(d,sp)=>{const f=typeof u==='function'?u(d):u;return [x(d,f,sp),h(d,f)+dy]};
 for(let d=begin+1.7;d<end-1.1;d+=8.8){
  const mid=center(d),off=x(d,mid),Y=h(d,mid);
  b.cyl(red,off,y+1.841,d,.277,3.682);
  b.cyl(silver,off,y+.192,d,.289,.369);
  b.cyl(lip,off,y+.028,d,.372,.054);
  b.cyl(red,off,Y+.34,d,.182,.91);
  for(const a of [-1,1])b.box(silver,off,Y-.422,d+a*.141,.343,.064,.038);
 }
 const bays=Math.ceil((end-begin)/1.255);
 for(let k=0;k<=bays;k++){
  const d=begin+(end-begin)*k/bays,mid=center(d),off=x(d,mid);
  const L=x(d,-.07),R=x(d,1.064),Y=h(d,mid);
  if(k<bays){
   const z=begin+(end-begin)*(k+1)/bays;
   const left=d=>center(d)*.76;
   const right=d=>center(d)+(1-center(d))*.57;
   for(const [lo,hi,mat] of [[-.07,left,pale],[left,center,low||k%4===2?pale:sky],[center,right,pale],[right,1.064,pale]])
    b.strip(d,z,[row(lo),row(hi)],mat,{step:.62,tileU:1.42,tileD:1.14});
  }
  const path=[[L,h(d,-.07)-.081],[off,Y-.28],[R,h(d,1.064)-.077],[R,h(d,1.064)],[off,Y],[L,h(d,-.07)]];
  b.plate(d,[path[0],path[1],path[4],path[5]],null,red);
  b.plate(d,[path[1],path[2],path[3],path[4]],null,red);
  if(!low){
   b.rod(lip,[L,path[0][1],d],[off,Y-.279,d],.061);
   b.rod(lip,[off,Y-.279,d],[R,path[2][1],d],.061);
  }
 }
 for(let d=begin;d<end-.001;d+=1.31){
  const z=Math.min(end,d+1.31),a=center(d),c=center(z);
  b.rod(red,[x(d,a),h(d,a)-.146,d],[x(z,c),h(z,c)-.146,z],.205);
 }
 for(const f of [-.07,center,1.064])b.strip(begin,end,[row(f,-.122),row(f,.024)],f===center?red:pale,{step:.64});
 for(let d=begin+1.48,i=0;d<end-.61;d+=2.96,i++){
  const mid=center(d),f=mid-.123,off=x(d,f),h0=h(d,f);
  b.box(pale,off,h0-.275,d,.204,.125,1.69);
  b.box(light,off,h0-.344,d,.154,.03,1.532);
  if(!low&&i%3===0){
   const q=x(d,.046),hy=h(d,.046);
   b.rod(silver,[q,hy-.065,d],[q,hy-.24,d],.022);
   b.cyl(pale,q,hy-.252,d,.117,.086);
   b.orb(black,q,hy-.293,d,.109,.072,.109);
  }
 }
}
