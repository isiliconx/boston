import {southNode,southTerminalEvidence} from './south-pathways.js';
const evidence=southTerminalEvidence();
const f=Object.freeze,clamp=(a,lo,hi)=>Math.max(lo,Math.min(hi,a));
const unit=t=>clamp(t,0,1);
const heights={street:0,concourse:-4.472};
const X0=evidence.stairs.from.at[0],Z0=evidence.stairs.from.at[1];
const VX=evidence.stairs.to.at[0]-X0,VZ=evidence.stairs.to.at[1]-Z0;
const RUN=Math.hypot(VX,VZ),sin=VX/RUN,cos=-VZ/RUN;
const toLocal=([east,south])=>{
 const x=east-X0,z=south-Z0;return f([cos*x+sin*z,sin*x-cos*z]);
};
const bands=f([
 f({name:'down',x:2.03,half:.595,head:-2.03,foot:11.72,engage:-2.016,release:11.704,speed:.47,pathway:evidence.down.id,direction:1}),
 f({name:'up',x:-2.05,half:.595,head:-2.34,foot:11.69,engage:-2.326,release:11.674,speed:.47,pathway:evidence.up.id,direction:-1})
]);
const stair=f({x:0,half:1.17,head:0,foot:RUN,risers:evidence.stairs.risers*-1,rise:-heights.concourse/26,centralRail:.045});
const ENTRY_X=cos*(-X0)+sin*(-Z0);
const H=-heights.concourse,edge=f({x:3.24,before:-2.59,after:12.16}),corridor=f({x:0,z:14.52,half:1.875,length:30,maxPreview:41.5,door:1.36});
const base=[-6.80,6.8,-11.72,-1.85],apron=[-9.65,9.65,-2.04,13.25];
const nearPass=[-6.20,6.20,-12.98,-10.97],foyer=[-12.10,12.10,11.00,27.72],plaza=[-15.10,15.10,19.0,23.68],sideArcade=[3.30,8.48,-5.40,23.4];
const platformWaiting=[-11.9,25.79,-11.75,-4.25],publicEastGallery=[5.56,25.79,-11.75,-4.25];
const pavement=[-17.0,17.0,23.28,37.0],gateRange=[ENTRY_X-1.32,ENTRY_X+1.32,23.18,30.0],streetEntry=sin*(-X0)-cos*(-Z0);
const under=f([[-3.214,3.214,stair.foot-.31,15.04],[-corridor.half,corridor.half,14.19,44.52]].map(f));
const elevatorAt=toLocal(southNode('node-6476-ground').at),elevatorUnder=toLocal(southNode('node-6476-lobby').at);
const extraStreetRail=f([
 f([-3.28,-3.15,-2.50,12.24]),f([3.15,3.28,-2.50,12.24]),f([-3.25,3.25,12.13,12.25]),
 f([-3.33,-2.68,-2.36,-1.76]),f([2.65,3.33,-2.36,-1.76]),
]);
export const SOUTH_TERMINAL=f({streetEntry,entryX:ENTRY_X,stair,bands,edge,under,corridor,heights:f(heights),
 transform:f({x:X0,z:Z0,sin,cos}),anchors:f({upHead:toLocal(evidence.up.to.at),upToe:toLocal(evidence.up.from.at),downHead:toLocal(evidence.down.from.at),downToe:toLocal(evidence.down.to.at)}),variant:'Main terminal only',fixedRiserMeasured:false,trackJoined:false,
 elevatorAnchor:elevatorAt,elevatorLowerAnchor:elevatorUnder,demoEnd:'unpaid corridor return point',sillProxyNAVD88:4.354});
export function southFlightToMap(x,z){return {east:X0+cos*x+sin*z,south:Z0+sin*x-cos*z};}
export function southMapToFlight(east,south){const x=east-X0,z=south-Z0;return {x:cos*x+sin*z,z:sin*x-cos*z};}

const surrounds=([a,b,c,d],x,z,r)=>a<x-r&&b>x+r&&c<z-r&&d>z+r;
const hit=([a,b,c,d],x,z,r)=>a<x+r&&b>x-r&&c<z+r&&d>z-r;
const ring=[[-1,0],[0,-1],[1,0],[0,1],[-.707,-.707],[-.707,.707],[.707,.707],[.707,-.707],[0,0]];
const union=(rect,x,z,r)=>ring.every(([i,j])=>rect.some(([a,b,c,d])=>x+i*r>=a&&x+i*r<=b&&z+j*r>=c&&z+j*r<=d));
const lowerFoot=band=>band.foot-.05;
export function southFixedStepY(z){return -H*clamp(Math.ceil(z/(stair.foot/stair.risers))/stair.risers,0,1);}
const sm=t=>t*t*(3-2*t);
function makeBelt(b){
 const rampStart=b.head+.49,rampEnd=b.foot-.47,rampLength=rampEnd-rampStart,curve=.875;
 const rise=z=>{
  const q=clamp(z-rampStart,0,rampLength),near=Math.min(q,rampLength-q);
  const par=near<curve?near*near/(curve*2):near-curve*.5;
  return -H*(q>rampLength*.5?1-par/(rampLength-curve):par/(rampLength-curve));
 };
 const zs=[b.head],ss=[0];
 for(let z=b.head;z<b.foot-.000001;){
  const next=Math.min(b.foot,z+.018);
  zs.push(next);ss.push(ss.at(-1)+Math.hypot(next-z,rise(next)-rise(z)));z=next;
 }
 function lookup(q,a,v){
  const qb=clamp(q,a[0],a.at(-1));let lo=0,hi=a.length-1;
  while(hi-lo>1){const i=(lo+hi)>>1;if(a[i]>qb)hi=i;else lo=i}
  return v[lo]+(v[hi]-v[lo])*((qb-a[lo])/(a[hi]-a[lo]));
 }
 const arc=z=>lookup(z,zs,ss),zAt=s=>lookup(s,ss,zs),length=ss.at(-1),pitch=.39;
 const plates=(time=0,running=true)=>{
  const phase=((running?time:0)*b.direction*b.speed%pitch+pitch)%pitch,rows=[];
  for(let s=-pitch+phase;s<length+pitch;s+=pitch){
   const a=Math.max(0,s-pitch*.5),c=Math.min(length,s+pitch*.5);
   if(c-a<.007)continue;
   const z1=zAt(a),z2=zAt(c),y=rise(zAt(s));rows.push({z1,z2,y,h:.061+rise(z1)-rise(z2)});
  }
  return rows;
 };
 return f({...b,rampStart,rampEnd,rise,arc,zAt,length,pitch,plates});
}
export const southBelts=f(bands.map(makeBelt));
const strip=(z,b)=>z>=b.head&&z<=b.foot;
const fixedY=z=>heights.concourse*unit(z/stair.foot);
export function southGround(p){
 if(p.zone==='steps')return fixedY(p.z);
 if(p.zone==='down'||p.zone==='up')return southBelts.find(e=>e.name===p.zone).rise(p.z);
 if(p.zone==='unpaid')return heights.concourse;
 // Pavement meets the sill at a measured exterior proxy, not the stair.
 const y=unit((p.z-streetEntry)/5);
 return -.096*sm(y)+.051*sm(unit((Math.abs(p.x-ENTRY_X)-1.2)/10))*sm(y);
}
export const southWalk=f({open:f([ENTRY_X,streetEntry+4.06]),door:f([ENTRY_X,streetEntry+.67]),inside:f([ENTRY_X,20.5]),sideA:f([4.52,15.1]),sideB:f([4.52,-5.04]),turn:f([0,-4.47]),top:f([-.55,-.68]),
 toe:f([-.55,10.34]),threshold:f([0,15.40]),corridor:f([0,23.65]),far:f([0,37.45]),
 downHead:f([bands[0].x,bands[0].head-.74]),upToe:f([bands[1].x,bands[1].foot+.71])});
export function makeSouthTerminalMotion({upRunning=true,downRunning=true}={}){
 const running=f({up:upRunning,down:downRunning});
 function above(x,z,r){
  if(!union([base,nearPass,foyer,plaza,pavement,apron,gateRange,sideArcade,platformWaiting,publicEastGallery],x,z,r))return false;
  if(extraStreetRail.some(a=>hit(a,x,z,r)))return false;
  if(z>edge.before+.04&&z<edge.after&&Math.abs(x)<edge.x+r){
   if(z<stair.head+.001&&Math.abs(x)+r<stair.half)return true;
   if(southBelts.some(b=>z<b.head+.001&&Math.abs(x-b.x)+r<b.half))return true;
   return false;
  }
  if(z<streetEntry+.28&&z>streetEntry-.58&&Math.abs(x-ENTRY_X)+r>1.32)return false;
  return true;
 }
 function below(x,z,r){
  if(!union(under,x,z,r))return false;
  if(z>corridor.z-r&&z<corridor.z+r&&Math.abs(x)+r>corridor.door)return false;
  if(z>corridor.maxPreview)return false;
  if(z<12.13&&Math.abs(x)>3.05-r)return false;
  return true;
 }
 function move(p,velocity,dt,r=.22){
  const s={x:p.x,z:p.z,zone:p.zone||'ground'};
  function valid(x,z){
   if(s.zone==='ground'){
    if(s.z<=stair.head&&z>stair.head&&Math.abs(x)+r<stair.half&&Math.abs(x)-r>stair.centralRail){s.zone='steps';return true;}
    for(const b of southBelts){
     if(s.z<b.head&&z>=b.head&&Math.abs(x-b.x)+r<=b.half&&running[b.name]){
      s.zone=b.name;return true;
     }
     if(s.z<=b.head&&z>b.head-r&&z<b.head+.05&&Math.abs(x-b.x)<b.half+r&&!running[b.name])return false;
    }
    return above(x,z,r);
   }
   if(s.zone==='steps'){
    if(Math.abs(x)+r>=stair.half||Math.abs(x)-r<=stair.centralRail)return false;
    if(z<=stair.head&&s.z>stair.head&&above(x,z,r)){s.zone='ground';return true;}
    if(z>stair.foot&&s.z<=stair.foot){s.zone='unpaid';return true;}
    return true;
   }
   if(s.zone==='unpaid'){
    if(s.z>stair.foot&&z<=stair.foot&&Math.abs(x)+r<stair.half&&Math.abs(x)-r>stair.centralRail){s.zone='steps';return true;}
    for(const b of southBelts){
     if(s.z>b.foot&&z<=b.foot&&Math.abs(x-b.x)+r<=b.half&&running[b.name]){
      s.zone=b.name;return true;
     }
     if(s.z>=b.foot&&z<b.foot+r&&z>b.foot-.05&&Math.abs(x-b.x)<b.half+r&&!running[b.name])return false;
    }
    return below(x,z,r);
   }
   const b=southBelts.find(q=>q.name===s.zone);
   if(Math.abs(x-b.x)+r>b.half)return false;
   if(z<b.head&&s.z>=b.head&&above(x,z,r)){s.zone='ground';return true;}
   if(z>b.foot&&s.z<=b.foot&&below(x,z,r)){s.zone='unpaid';return true;}
   return strip(z,b);
  }
  const slots=Math.max(1,Math.ceil(dt*Math.hypot(velocity.x,velocity.z)/.041));
  for(let i=0;i<slots;i++){
   const x=s.x+velocity.x*dt/slots,z=s.z+velocity.z*dt/slots;
   if(Math.abs(s.x-x)>1e-8&&valid(x,s.z))s.x=x;
   if(Math.abs(s.z-z)>1e-8&&valid(s.x,z))s.z=z;
  }
  const belt=southBelts.find(b=>s.zone===b.name&&running[b.name]&&s.z>=b.engage&&s.z<=b.release);
  if(belt){
   const r0=belt.arc(s.z),n=r0+belt.direction*belt.speed*dt;
   // Carry extends to the horizontal comb at the destination, not onto the stair.
   const goal=belt.direction===1?belt.foot-.017:belt.head+.014;
   const z=belt.zAt(n),cross=belt.direction===1?z>=belt.release:z<=belt.engage;
   if(cross&&!velocity.z) {
    // Continue to the stable horizontal comb so the exit is not a discontinuity
    // and the person can leave the machinery without being carried backwards.
    const n0=belt.arc(goal);
    const next=belt.zAt(belt.direction===1?Math.min(n0,n):Math.max(n0,n));
    if(valid(s.x,next))s.z=next;
   }else if(valid(s.x,z))s.z=z;
  }
  return {...s,y:southGround(s),belt:belt?.name??null};
 }
 return {move,running,above,below};
}
