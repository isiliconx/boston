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
 const timber=surface('timber','#766557',.106,ds);
 const warning=surface('tactile','#c5a54b',.153,ds);
 const blue=accessPlate(b);
 const x=(d,f,s=b.frameAt(d).spacing??4.35)=>deck.edge(d,s)+deck.side*(offset+width*f);
 const at=(d,u,h=0)=>[x(d,u),y+h+rampFloor(r,d),d];
 const row=(u,h=0)=>(d,s)=>[x(d,u,s),y+h+rampFloor(r,d)];
 for(const [a,z,count] of [[toe,high,5],[high,tip,2]]){
  const lo=Math.min(a,z),hi=Math.max(a,z),landing=a===high;
  b.strip(lo,hi,[row(0,-.111),row(0),row(1),row(1,-.111)],tread,{tileU:1.46,tileD:1.79,step:.47});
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


// The Mattapan terminal has deep, red steel ribs, alternating translucent
// and opaque roofing and a row of linear fittings under the back girder.
export function mattapanCanopy(b,deck,begin,end,y,quality){
 const red=surface('steel','#803528',.144,{...ds,metalness:.40,roughness:.58});
 const lip=surface('steel','#592822',.112,ds);
 const pale=surface('steel','#c4c5bb',.154,{...ds,userData:{stationRoofCaster:quality==='high'}});
 const sky=transparentGlass('#cad6dd');
 const silver=frameSteel(),light=glow('#fff0d0',1.22);
 const s=d=>b.frameAt(d).spacing??4.35,sign=deck.side;
 const x=(d,u,sp=s(d))=>deck.edge(d,sp)*(1-u)+deck.back(d,sp)*u;
 const h=f=>y+3.91-.27*f;
 const row=(u,dy=0)=>(d,sp)=>[x(d,u,sp),h(u)+dy];
 // Support centres match deckFixtures(), used by both walker and crowd.
 for(let d=begin+1.7;d<end-1.1;d+=8.8){
  const off=x(d,.5)+sign*Math.min(1.24,(Math.abs(deck.back(d,s(d))-deck.edge(d,s(d)))-.42)*.32);
  b.cyl(red,off,y+1.753,d,.275,3.51);
  for(const [k,w,t] of [[.046,.372,.091],[.181,.305,.045],[2.55,.29,.025],[2.614,.29,.022],[3.25,.32,.055]])
   b.cyl(k===.046?lip:silver,off,y+k,d,w,t);
  b.box(red,off,y+3.347,d,.381,.145,.431);
  for(const a of [-1,1]){
   b.rod(red,[off,y+2.851,d],[off,y+3.409,d+a*.893],.111);
   b.box(silver,off,y+3.305,d+a*.148,.419,.054,.036);
  }
 }
 const bays=Math.ceil((end-begin)/1.285);
 for(let k=0;k<=bays;k++){
  const a=begin+(end-begin)*k/bays;
  if(k<bays){
   const z=begin+(end-begin)*(k+1)/bays;
   for(const [lo,hi,mat] of [[0,.151,pale],[.151,.579,k%4===1?pale:sky],[.579,1,pale]]){
    b.strip(a,z,[row(lo),row(hi)],mat,{step:.58,tileU:1.43,tileD:1.15});
   }
  }
  const left=x(a,.003),right=x(a,.997);
  b.plate(a,[[left,h(0)-.138],[right,h(1)-.315],[right,h(1)],[left,h(0)]],null,red);
  b.rod(lip,[left,h(0)-.135,a],[right,h(1)-.307,a],.078);
 }
 for(const f of [0,.151,.579,.78,1]){
  const drop=f===.78?.361:.093;
  b.strip(begin,end,[row(f,-drop),row(f),row(f+.018,.012)],f===0||f===1?pale:red,{step:.78});
 }
 for(let a=begin+1.6;a<end-.64;a+=3.2){
  b.box(silver,x(a,.424),h(.424)-.261,a,.174,.107,1.474);
  b.box(light,x(a,.424),h(.424)-.318,a,.117,.041,1.403);
  for(const j of [-.621,.621])b.box(red,x(a,.424),h(.424)-.141,a+j,.089,.224,.042);
 }
}
