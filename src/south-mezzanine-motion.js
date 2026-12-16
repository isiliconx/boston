import {SOUTH_TERMINAL as T,southGround} from './south-terminal-motion.js';
import {SOUTH_OUTMAIN as O,SOUTH_MEZZANINE as M,southDisk,southUnpaid,southPaid,southToe} from './south-mezzanine-layout.js';
const f=Object.freeze,clamp=(a,b,c)=>Math.max(b,Math.min(c,a));
const idled=f({held:null,from:null,phase:'closed',open:0,clock:0});
export const newSouthFare=()=>idled;
const deckY=T.heights.concourse,alpha=.58,gateWidth=M.width;
const underPass=a=>southUnpaid(...a)||southToe(...a);
const sall=(x,z)=>underPass([x,z])||(z<35.4&&z>31&&Math.abs(x)<1.875);
const hall=(x,z)=>sall(x,z)||southPaid(x,z);
const inner=(x,z)=>O.frame.local(x,z);
const pp=(x,z)=>M.gate.local(x,z);
const fits=(a,l,r)=>(Math.abs(a-l.x)+r+.018<l.width*.5);
const available=(l,paid)=>paid?l.direction!=='entry':l.direction!=='exit';
const bankAt=x=>M.lanes.find(l=>Math.abs(x-l.x)<l.width*.5-.04)??null;
const groundApproach=(x,z)=>z>=T.streetEntry+.46&&z<=39.48&&x>=-16.7&&x<=24.03;
const podium=(x,z)=>{
 const [a,b]=inner(x,z);
 return b<=1.86&&b>=-.46&&Math.abs(a)<=1.18||b<-.46&&b>=-4.22&&Math.abs(a)<=1.72;
};
const primaryEast=(x,z)=>z>=T.streetEntry+.53&&z<=30.43&&x>=8.2&&x<=24.03;
const exterior=(x,z)=>groundApproach(x,z)||podium(x,z)||primaryEast(x,z);
const blockLines=f([
 // Canopy stone foot: the street cannot pass through the stair roof.
 f({a:1.12,b:2.04,c:.49,d:9.25}),
 f({a:-2.04,b:-1.12,c:.49,d:9.25}),
 f({a:-2.01,b:2.01,c:8.68,d:9.47})
]);
const cabinet = (p,r)=>M.lanes.some(l=>fits(p,l,r));
export function southOutmainSidewalkY(x,z) {
 const [a,b]=inner(x,z),t=clamp((x-5.1)/9.4,0,1),sch=t*t*(3-2*t);
 const grade=clamp(-b*.017,0,.084)+(Math.max(0,Math.abs(a)-.96)*.004);
 return southGround({x,z,zone:'ground'})*(1-sch)+(O.y-grade)*sch;
}
function westLanding(p) {
 if(p.zone==='outmain-upper')return O.y;
 return southOutmainSidewalkY(p.x,p.z);
}
export function southExtensionY(p) {
 if(p.zone==='east-apron'||p.zone==='outmain-upper')return westLanding(p);
 if(p.zone==='outmain-steps')return O.y+O.smoothGrade(inner(p.x,p.z)[1]);
 if(p.zone==='main-passage'||p.zone==='paid-mezz')return deckY;
 return null;
}
const nearUpper=(x,z)=>{
 const [a,b]=inner(x,z);
 return Math.abs(a)<2.64&&b>-4.51&&b<9.87;
};
export function southExtensionLight(p){
 if(p.zone==='east-apron')return 1;
 if(p.zone==='outmain-upper')return .73;
 if(p.zone==='outmain-steps')return clamp(1-(inner(p.x,p.z)[1]-O.head)*.107,0,.71);
 return null;
}
function gateStatus(p,travel){
 if(p.zone!=='main-passage'&&p.zone!=='paid-mezz')return null;
 const [x,z]=pp(p.x,p.z),l=bankAt(x);
 return Math.abs(z)<1.52&&l?{paid:p.zone==='paid-mezz',lane:l,active:travel.held===l.id}:null;
}
function crossing(p,state){
 if(state.held===null)return false;
 const [x,z]=pp(p.x,p.z),l=M.lanes.find(x=>x.id===state.held);
 return ['main-passage','paid-mezz'].includes(p.zone)&&!!l&&Math.abs(x-l.x)<l.width*.5+.29&&Math.abs(z)<.695;
}
export function openSouthFare(p,g){
 const at=gateStatus(p,g);
 if(!at||!available(at.lane,at.paid)||(g.held!==null&&g.held!==at.lane.id))return g;
 const from=at.paid?'paid':'unpaid';
 if(g.phase==='closing'&&g.from===from)return {...g,phase:'opening'};
 if(g.phase==='held')return {...g,clock:0};
 if(g.phase==='closed')return {held:at.lane.id,from,phase:'opening',open:0,clock:0};
 return g;
}
export function southFareAction(p,g){
 const at=gateStatus(p,g);
 if(!at)return null;
 if(!available(at.lane,at.paid))return at.paid?'Entry lane · exits alongside':'Exit lane · enter alongside';
 if(g.held!==null&&g.held!==at.lane.id)return 'A fare lane is already open';
 if(at.active&&g.open>=.92)return at.paid?'Walk through to exit':'Walk through now';
 return at.paid?'E · Open exit gate':'E · Tap a simulated fare';
}
const next=(g,k,extras={})=>({...g,phase:k,...extras});
function updateSouthFare(p,g,dt){
 if(g.phase==='opening'){
  const open=clamp(g.open+dt/alpha,0,1);
  return next(g,open>=1?'held':'opening',{open,clock:0});
 }
 if(g.phase==='held')return crossing(p,g)?{...g,clock:0}:g.clock+dt>3.02?next(g,'closing'):{...g,clock:g.clock+dt};
 if(g.phase==='closing'){
  if(crossing(p,g))return next(g,'opening');
  const open=Math.max(0,g.open-dt/alpha);return open>0?{...g,open}:idled;
 }
 return g;
}
const stairLane=(a,r)=>Math.abs(a)+r<O.width*.5&&Math.abs(a)-r>O.centerRail;
function openLane(p,x,z,r,g,same){
 const l=M.lanes.find(l=>l.id===g.held),side=p.zone==='paid-mezz'?'paid':'unpaid';
 if(!l||!fits(x,l,r))return false;
 if(same){if(Math.abs(z)<.69&&g.open<.90)return false;return Math.abs(z)>.37||g.from===side||g.held===l.id&&g.open>=.90;}
 return g.open>=.93&&g.from===side;
}
const current=(p,x,z,zone=p.zone)=>({x,z,zone,belt:null});
function extendOne(p,x,z,r,g,terminalOnly) {
 const [a,b]=inner(x,z),[A,B]=inner(p.x,p.z);
 const section=p.zone;
 if(section==='ground'){
  if(!(exterior(x,z)&&z>T.streetEntry+.42))return null;
  // Preserve the existing walk through the actual railroad door and stair.
  if(Math.abs(x-T.entryX)<1.29&&z<=T.streetEntry+4.45)return null;
  return southDisk(exterior,x,z,r)?current(p,x,z,'east-apron'):null;
 }
 if(section==='east-apron'){
  if(Math.abs(x-T.entryX)<1.09&&z<T.streetEntry+4.52&&z>T.streetEntry+.55)
   return terminalOnly(x,z,r)?current(p,x,z,'ground'):false;
  if(nearUpper(x,z)) {
   if(b>-.001&&B<=0&&Math.abs(a)+r<.775)return current(p,x,z,'outmain-upper');
   if(b+r>-.027&&b<.44&&Math.abs(a)+r>=.775&&Math.abs(a)<1.20||blockLines.some(q=>a+r>q.a&&a-r<q.b&&b+r>q.c&&b-r<q.d)||
         (b>.27&&b<8.42&&Math.abs(a)+r<1.14))return false;
  }
  return southDisk(exterior,x,z,r)?current(p,x,z):false;
 }
 if(section==='outmain-upper'){
  if(b<0&&B>=0&&Math.abs(a)+r<.775&&southDisk(exterior,x,z,r))return current(p,x,z,'east-apron');
  if(b>O.head&&B<=O.head&&stairLane(a,r))return current(p,x,z,'outmain-steps');
  if(b>O.head||b<-.004||Math.abs(a)+r>O.width*.5||
       b<r+.035&&Math.abs(a)+r>=.775||b>O.head-.105&&Math.abs(a)+r>=O.width*.5)return false;
  return current(p,x,z);
 }
 if(section==='outmain-steps'){
  if(!stairLane(a,r))return false;
  if(b<O.head&&B>=O.head)return current(p,x,z,'outmain-upper');
  if(b>O.foot&&B<=O.foot)return current(p,x,z,'main-passage');
  return b>=O.head-small&&b<=O.foot+small?current(p,x,z):false;
 }
 if(section==='unpaid'){
  if(z>33.81&&southDisk(hall,x,z,r))return current(p,x,z,'main-passage');
  return null;
 }
 if(section==='main-passage'||section==='paid-mezz'){
  if(section==='main-passage'&&z<33.80&&z>31.5&&Math.abs(x)+r<1.875)return current(p,x,z,'unpaid');
  if(section==='main-passage'&&b<O.foot&&B>=O.foot&&stairLane(a,r))return current(p,x,z,'outmain-steps');
  if(section==='main-passage'&&b>=O.foot&&b<=O.foot+r+.15&&stairLane(a,r))return current(p,x,z);
  if(section==='main-passage'&&b<O.foot&&b>O.foot-.32&&Math.abs(a)+r<1.10)return false;
  const [u,v]=pp(x,z),before=pp(p.x,p.z)[1],paid=section==='paid-mezz';
  const otherSide=paid?v<0:v>0;
  if(Math.abs(u)<gateWidth*.5+r&&Math.abs(v)<.63+r){
   if(!cabinet(u,r))return false;
   if(otherSide&&((paid&&before>=0)||(!paid&&before<=0))){
    return openLane(p,u,v,r,g,false)?current(p,x,z,paid?'main-passage':'paid-mezz'):false;
   }
   if(Math.abs(v)<r+.039&&!openLane(p,u,v,r,g,true))return false;
  }
  const validPoint=paid?southPaid:sall;
  if(southDisk(validPoint,x,z,r)||Math.abs(v)<r+.045&&Math.abs(u)<gateWidth*.5&&cabinet(u,r)&&
       g.open>=.93&&fits(u,M.lanes.find(l=>l.id===g.held)??{x:Infinity,width:0},r)&&southDisk(hall,x,z,r))
   return current(p,x,z);
  return false;
 }
 return null;
}
const small=.000001;
// Returns the complete scoped step or null so the rail-terminal flights and
// 6476 keep their physically separate collision/boarding state.
export function stepSouthExtension(p,v,dt,old,r,terminalOnly){
 const g=updateSouthFare(p,old,dt);
 const owns=['east-apron','outmain-upper','outmain-steps','main-passage','paid-mezz'].includes(p.zone)||
    p.zone==='unpaid'&&p.z>=33.72||p.zone==='ground'&&p.z>=T.streetEntry+.41;
 if(!owns)return {result:null,fare:g};
 const size=Math.max(1,Math.ceil(Math.hypot(v.x,v.z)*dt/.032));
 let out={...p,belt:null},handled=false;
 for(let i=0;i<size;i++) for(const [dx,dz] of [[v.x*dt/size,0],[0,v.z*dt/size]]){
  if(!dx&&!dz)continue;
  const q=extendOne(out,out.x+dx,out.z+dz,r,g,terminalOnly);
  if(q===null){
   if(!handled&&!['east-apron','outmain-upper','outmain-steps','main-passage','paid-mezz'].includes(out.zone))return {result:null,fare:g};
   if(terminalOnly(out.x+dx,out.z+dz,r))out={...out,x:out.x+dx,z:out.z+dz};
  }
  else {handled=true;if(q)out=q;}
 }
 return {result:handled||size===1&&(!v.x&&!v.z)&&!['ground','unpaid'].includes(p.zone)?
   {...out,y:southExtensionY(out)??(out.zone==='unpaid'?deckY:null)}:null,fare:g};
}
