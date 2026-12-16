import {PARK_EXIT6 as P} from './park-exit6-layout.js';
import {parkBeltDistance,parkBeltPosition,parkBeltProfile,parkBeltSpeed} from './park-exit6-profile.js';
import {compileStreetNavigation} from './street-navigation.js';

const f=Object.freeze,C=Math.cos(Math.PI/4),clamp=(x,a,b)=>Math.min(b,Math.max(x,a)),mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>x*x*(3-2*x),ring=[[-1,0],[1,0],[0,-1],[0,1],[-C,-C],[-C,C],[C,-C],[C,C],[0,0]];
export const parkExit6Control=(x,y)=>P.frame.modelGeo(...land(x,y));
// Existing MassGIS Spring 2025 public orthophoto registered in Web Mercator
// at z20, origin tile 317301/387847. Downstream world values in metres.
const NN=2**28;
function land(x,y){return [360*(317301*256+x)/NN-180,Math.atan(Math.sinh(Math.PI*(1-2*(387847*256+y)/NN)))*180/Math.PI];}
const m=parkExit6Control;const line=a=>f(a.map(q=>m(...q)));
const rect=(a,b,c,d)=>f([[a,c],[b,c],[b,d],[a,d]].map(f));
export const PARK_EXIT6_STREET=f({
 eastCurb:line([[566,951],[621,870],[674,794],[722,727],[778,653],[812,607],[864,535]]),
 eastWall:line([[623,990],[669,904],[713,841],[748,784],[787,729],[864,632],[895,574]]),
 westCurb:line([[430,927],[484,854],[538,780],[600,701],[670,608],[719,545],[772,474]]),
 westSide:line([[320,906],[394,802],[474,692],[601,562],[664,495]]),
 walk:line([[577,940],[622,877],[674,808],[719,747],[772,673],[813,619],[854,567],[886,584],[851,633],[798,711],[747,789],[715,839],[652,925],[621,973]]),
 kioskBounds:f([-1.385,1.385,-4.80,.14]),
 geometrySource:'https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery',
 // Crosswalks outside this bounded sidewalk slice stay visual, not shortcuts.
 crosswalkElevationSurveyed:false, streetsPlayable:false
});
export const parkExit6StreetY=(x,s)=>{
 // Ground-map sample targets retained as dimensional proxies, relative to
 // measured kiosk sill. Changes blend over a few metres, not a screen cut.
 const local=s-P.length,g=clamp((Math.abs(local)-.22)/4.1,0,1);
 return ease(g)*clamp(-local*.019+x*.006,-.474,.495);
};
const bbox=(a,b,x,s)=>a[0]<=x&&b[0]>=x&&a[1]<=s&&b[1]>=s;
const streetNav=compileStreetNavigation({surfaces:[PARK_EXIT6_STREET.walk, rect(-.79,.79,P.length-.09,P.length+1.56)],
 solids:[rect(-1.43,-.642,P.length-4.81,P.length+.18),rect(.642,1.43,P.length-4.81,P.length+.18)]});
const paidFloor=f([-2.72,1.68,-14.21,-4.79]),approach=f([-2.31,1.30,-5.28,-.012]);
const bend=f([-.73,.73,-2.09,.255]);
const signedState=(p,k)=>p.zone===k;
export const parkExit6Walk=f({
 start:f([-1.42,-12.16]),corner:f([-1.12,-7.94]),gate:f([P.gateX,-5.66]),beyond:f([P.gateX,-4.50]),
 toe:f([.0,-.69]),belt:f([0,1.32]),upper:f([0,P.length-.54]),
 drip:f([0,P.length+.74]),sidewalk:f([1.03,P.length+2.24]),lookBack:f([2.72,P.length+4.27])
});
const gateNear=(p,r=.22)=>Math.abs(p.x-P.gateX)<P.slitHalf-r+.10;
const nearby=(p,d)=>Math.abs(p.s-P.gateS)<d&&gateNear(p);
export function parkExit6Where(p){
 return p.zone==='street'?'Tremont Street · Exit 6':p.zone==='belt'?'Exit 6 · moving escalator 375':
  p.zone==='unpaid'?'Exit 6 · unpaid lower landing':'Park Street Under · Ashmont / Braintree side';
}
export const parkExit6Y=p=>signedState(p,'belt')?parkBeltProfile(P.length,P.rise,p.s):p.zone==='street'?parkExit6StreetY(p.x,p.s):-P.rise;

export function makeParkExit6Motion({running=true}={}){
 const initial=(outside=false)=>({x:outside?parkExit6Walk.lookBack[0]:parkExit6Walk.start[0],s:outside?parkExit6Walk.lookBack[1]:parkExit6Walk.start[1],zone:outside?'street':'paid',gate:0,door:0,t:0,carry:0});
 const validIn=(bounds,x,s,r)=>ring.every(([a,b])=>bbox([bounds[0],bounds[2]],[bounds[1],bounds[3]],x+a*r,s+b*r));
 function update(p,v,dt,r=.219){
  const elapsed=Math.min(.135,Math.max(0,Number.isFinite(dt)?dt:0));
  let q={...p,t:p.t+elapsed};
  const intended=Math.hypot(v.x,v.s),n=Math.max(1,Math.ceil(elapsed*Math.max(intended,.72)/.037));
  const time=elapsed/n;
  const tryStep=(x,s)=>{
   const old=q.zone,gate=P.gateS;
   if(old==='paid'){
    if(s>=gate&&q.s<gate&&gateNear({x},r)&&q.gate>.86){q.zone='unpaid';return true;}
    return validIn(paidFloor,x,s,r)||s>=paidFloor[3]-r&&s<gate&&gateNear({x},r);
   }
   if(old==='unpaid'){
    if(s<gate)return false;
    if(s>=0&&q.s<0&&Math.abs(x)+r<P.beltHalf&&running){q.zone='belt';return true;}
    if(s>=0)return false;
    if(s>-.37&&!running&&Math.abs(x)<P.beltHalf+.14)return false;
    if(s<gate+.23&&!gateNear({x},r))return false;
    return ring.every(([a,b])=>{const X=x+a*r,Z=s+b*r;return bbox([approach[0],approach[2]],[approach[1],approach[3]],X,Z)||bbox([bend[0],bend[2]],[bend[1],bend[3]],X,Z);});
   }
   if(old==='belt'){
    if(Math.abs(x)+r>P.beltHalf)return false;
    if(s<0&&q.s>=0){q.zone='unpaid';return true;}
    if(s>=P.length&&q.s<P.length&&q.door>.82&&Math.abs(x)+r<P.upperClearance){q.zone='street';return true;}
    return s>=0&&s<P.length;
   }
   // Actual exit-only threshold: once out, even a held or moving leaf
   // does not behave as an entrance. East sidewalk remains public.
   if(s<P.length+.012&&Math.abs(x)<P.upperClearance+r)return false;
   if(s>=P.length&&s<P.length+.47&&Math.abs(x)+r<P.upperClearance)return true;
   return streetNav.passable([x,s],r);
  };
  for(let i=0;i<n;i++){
   const gateTarget=(q.zone==='paid'&&nearby(q,.91)&&v.s>=0||q.zone==='unpaid'&&nearby(q,.76))?1:0;
   const doorTarget=(q.zone==='belt'&&q.s>P.length-1.47||q.zone==='street'&&q.s<P.length+1.18&&Math.abs(q.x)<.92)?1:0;
   q.gate=clamp(q.gate+Math.sign(gateTarget-q.gate)*time*(gateTarget?2.86:1.90),0,1);
   q.door=clamp(q.door+Math.sign(doorTarget-q.door)*time*(doorTarget?2.30:1.30),0,1);
   const moveX=()=>{const u=q.x+v.x*time;if(u!==q.x&&tryStep(u,q.s))q.x=u;};
   moveX();
   let next=q.s+v.s*time;
   if(q.zone==='belt'&&running){
    const old=parkBeltDistance(P.length,P.rise,q.s),before=parkBeltDistance(P.length,P.rise,clamp(next,0,P.length)),gain=parkBeltSpeed(P.length,P.rise)*time;
    const signed=next<0?-Math.abs(next):next>P.length?parkBeltDistance(P.length,P.rise,P.length)+next-P.length:before;
    const arc=signed+gain,top=parkBeltDistance(P.length,P.rise,P.length);
    next=arc<0?arc:arc>top?P.length+arc-top:parkBeltPosition(P.length,P.rise,arc);
    q.carry+=Math.max(0,Math.min(top,arc)-Math.max(old,signed));
   }
   if(next!==q.s&&tryStep(q.x,next))q.s=next;
  }
  q.y=parkExit6Y(q);
  return q;
 }
 return {initial,update,running,streetNav,clearance:P.beltHalf};
}
