import {SOUTH_DEWEY_CROSSING_LAYOUT as D} from './south-dewey-crossing-layout.js';
import {southPointIn,southDisk} from './south-mezzanine-layout.js';
import {southGround} from './south-terminal-motion.js';
import {southOutmainSidewalkY} from './south-mezzanine-motion.js';

const f=Object.freeze,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t;
const xy=o=>[o.x,o.z],cross=Object.values(D.crossings),A=D.anchors;
const dist=(x,z,a)=>Math.hypot(x-a.x,z-a.z),ring=(p)=>f(p.map(q=>f(q.slice())));
const corner=(p)=>ring(p.map(q=>Array.isArray(q)?q:xy(q)));
const rects=f(Object.fromEntries(Object.entries(D.sidewalks).map(([id,r])=>[id==='greenway'?'dewey':id,corner(r)])));
const financialCurbJoin=corner([[-20.07,64.65],[-17.17,65.30],[-16.10,66.68],[-16.27,68.11],[-18.62,67.69],[-20.38,67.02]]);

const joins=f([
 f({x:19.2,z:69.21,r:1.32,side:'reserve'}),f({x:3.46,z:80.21,r:1.38,side:'dewey'}),
 f({x:-18.27,z:61.77,r:1.55,side:'financial'}),f({x:-17.67,z:66.86,r:1.31,side:'financial'}),
 f({x:-16.01,z:67.47,r:1.54,side:'financial'}),f({x:5.02,z:46.53,r:1.31,side:'terminal'})
]);
// All street legs are explicit marked spans, not a walk-anywhere
// polygon over mixed traffic. Width and join pads join the actual curb
// cuts rather than placing an invisible gate across the sidewalk.
const half=[1.98,1.90,1.86,1.76],wide=(l,i)=>l===cross[0]&&i===1?1.90:half[cross.indexOf(l)];
const span=(x,z,a,b)=>{
 const dx=b.x-a.x,dz=b.z-a.z,m=dx*dx+dz*dz,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/m,0,1);
 return {t,d:Math.hypot(x-a.x-t*dx,z-a.z-t*dz),x:a.x+t*dx,z:a.z+t*dz};
};
function closestLeg(x,z,l) {
 let near=null;
 for(let i=0;i<l.center.length-1;i++){
  const a=l.center[i],b=l.center[i+1],c=span(x,z,a,b);
  if(!near||c.d<near.d)near={...c,a,b,i,crossing:l,width:wide(l,i)};
 }
 return near;
}
export function nearestSouthCross(x,z) {
 let best=null;for(const l of cross){const q=closestLeg(x,z,l);if(!best||q.d<best.d)best=q;}return best;
}
const tracedObstacles=f([
 // Bounded other station structures: remain visible/placeholders only
 // here. No hidden Red connection or false doorway on the curb.
 f({x:31.35,z:62.15,r:1.83,key:'reserve-headhouse',turn:-1.03,size:.97}),
 f({x:-1.02,z:95.71,r:1.75,key:'dewey-headhouse',turn:2.18,size:.87}),
 // Street sign bases are compact. Survey does not identify closeup heads.
 ...D.signalBaseCandidates.map(v=>f({x:v.x,z:v.z,r:.12,key:'pole'}))
]);
export const SOUTH_DEWEY_OBSTACLES=tracedObstacles;
export const SOUTH_DEWEY_SIDEWALKS=f(rects);
export const SOUTH_DEWEY_FINANCIAL_CURB_JOIN=financialCurbJoin;
export function southDeweySurface(x,z) {
 const nearest=nearestSouthCross(x,z);
 if(nearest.d<nearest.width)return 'crosswalk';
 const area=Object.keys(rects).find(k=>southPointIn(rects[k],x,z));
 return area??(southPointIn(financialCurbJoin,x,z)?'financial':null)??joins.find(q=>dist(x,z,q)<q.r)?.side??null;
}
const extraBlocked=(x,z)=>tracedObstacles.some(o=>{
 if(o.turn===undefined)return dist(x,z,o)<o.r;
 const dx=x-o.x,dz=z-o.z,c=Math.cos(o.turn),s=Math.sin(o.turn),row=(dx*s+dz*c)/o.size;
 const side=(dx*c-dz*s)/o.size;
 return row>=-.18&&row<=8.26&&Math.abs(side)<=1.93;
});
export const southDeweyWalkable=(x,z,r=.22)=>southDisk((x,z)=>!!southDeweySurface(x,z)&&!extraBlocked(x,z),x,z,r);
const cGrade=f([
 f([.123,.024,.078,.058,.172]), // crown sample is intentionally not player grade.
 f([.032,.042,.082,.117,.195]),f([.062,.046,.065,.127,.218]),f([.226,.087,.108,.186])
]);
const groundRegion=f([{x:5.2,z:42.5,y:.082},{x:27.2,z:65.0,y:.157},{x:-24.93,z:64.06,y:.226},{x:-6.1,z:91.4,y:.234}]);
const grades=Object.values(A).filter(q=>Number.isFinite(q.y));
function smooth(a,b,t){const c=clamp(t,0,1);return mix(a,b,c*c*(3-2*c));}
function approx(x,z,defaultY){
 let gain=.027,sum=defaultY*.027;
 for(const q of groundRegion){const d=dist(x,z,q),w=.65/(7+d*d);gain+=w;sum+=w*q.y;}
 for(const q of grades){
  const d=dist(x,z,q);if(d>=23)continue;
  const u=Math.min(1,(23-d)/7),w=.52*u*u*(3-2*u)/(.69+d*d);gain+=w;sum+=w*q.y;
 }
 return sum/gain;
}
export function southDeweyGrade(x,z) {
 let flat=approx(x,z,.19);
 if(z<42.83){
  const orig=x>8.25?southOutmainSidewalkY(x,z):southGround({x,z,zone:'ground'});
  flat=smooth(orig,flat,(z-38.24)/4.55);
 }
 // Blend neighboring curb profiles at the actual shared corners; the
 // closest crosswalk may change without changing ground height abruptly.
 let sum=0,weight=0,max=0;
 for(let k=0;k<cross.length;k++){
  const q=closestLeg(x,z,cross[k]),t=clamp(1-q.d/(q.width+1.86),0,1);
  const v=t*t*(3-2*t);if(!v)continue;
  const w=v*v*v*v,levels=cGrade[k],y=mix(levels[q.i],levels[q.i+1],q.t);
  sum+=w*y;weight+=w;max=Math.max(max,v);
 }
 return weight>0?smooth(flat,sum/weight,Math.min(1,max*1.52)):flat;
}
export function southDeweyRegion(p) {
 if(p.zone!=='dewey-surface')return null;
 const s=southDeweySurface(p.x,p.z);
 return s==='crosswalk'?'Marked street crossing':s==='terminal'?'South Station · forecourt':s==='reserve'?'Federal Reserve · Summer Street':
  s==='financial'?'Financial Center · Summer Street':'Dewey Square · Greenway';
}
const terminalThreshold=p=>p.z<=38.2&&p.x>-16.2&&p.x<24.02;
export function stepSouthDewey(p,v,dt,r=.22){
 const owned=p.zone==='dewey-surface',approach=['ground','east-apron'].includes(p.zone)&&p.z>=37.75;
 if(!owned&&!approach)return null;
 const n=Math.max(1,Math.ceil(Math.hypot(v.x,v.z)*dt/.031));
 let s=p,changed=false;
 for(let i=0;i<n;i++)for(const [a,b]of [[v.x*dt/n,0],[0,v.z*dt/n]]){
  if(a===0&&b===0)continue;
  const x=s.x+a,z=s.z+b;
  if(s.zone!=='dewey-surface'){
   if(z<38.20||!southDeweyWalkable(x,z,r))continue;
   s={x,z,zone:'dewey-surface',belt:null};changed=true;continue;
  }
  if(z<38.20&&terminalThreshold({x,z})&&southDeweyWalkable(x,z,r)){
   s={x,z,zone:x>7.6?'east-apron':'ground',belt:null};changed=true;continue;
  }
  if(southDeweyWalkable(x,z,r)){s={x,z,zone:'dewey-surface',belt:null};changed=true;}
 }
 return owned||changed?{...s,carried:false}:null;
}
const routes=D.journeys;
export const southDeweyWay=f({
 terminalApron:xy(A.terminalApron),terminalReady:f([3.49,45.46]),southBranch:f([-1.84,49.66]),
 reserveRamp:xy(A.reserveSummerRamp),fed:f([23.58,66.12]),reserveOverlook:f([24.73,69.07]),
 northReady:f([19.60,69.80]),northDewey:xy(A.deweyAtlanticRamp),dewey:xy(A.deweyPlaza),
 turnDewey:xy(A.deweySafePlaza),parkView:f([-6.70,95.57]),grove:xy(A.deweyGroveWalk),groveLink:f([-1.2,115.9]),parkWalk:f([5.7,118.4]),groveLook:f([15.220797283240667,120.58846146850603]),
 terminalSummer:f(cross[0].center.map(xy)),northAtlantic:f(cross[1].center.map(xy)),
 terminalAtlantic:f(cross[2].center.map(xy)),financialTurn:xy(A.financialCorner),financialFill:f([-18.17,66.59]),
 financialSummer:f(cross[3].center.map(xy)),greenwayRamp:f([3.82,83.19]),
});
