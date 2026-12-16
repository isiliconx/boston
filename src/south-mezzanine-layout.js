// Approximate registration of the MassDOT 2014 existing-conditions drawing.
// This is not a survey or a replacement for the modern GTFS directed topology.
import {SOUTH_TERMINAL as S,southMapToFlight} from './south-terminal-motion.js';
import {southNode,southPath} from './south-pathways.js';

const f=Object.freeze,point=(x,z)=>f([x,z]),small=1e-8;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),mix=(a,b,p)=>a+(b-a)*p;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
export const SOUTH_DRAWING=f({
 source:'https://www.mass.gov/doc/appendix-9-part-2-pedestrian-circulation-analysis-technical-report/download#page=20',
 dimensions:point(1233,1595),year:2014,absoluteSurvey:false,railJoin:false,
 controls:f([
  f({fig:2,pixel:point(820,650),id:'node-sstat-bldgstair-lobby'}),
  f({fig:2,pixel:point(427,568),id:'node-sstat-finctrstair-lobby'}),
  f({fig:2,pixel:point(724,471),id:'node-sstat-outmainstair-lobby'}),
  ...[[446,918,'420stair-rl'],[579,918,'919stair-rl'],[701,918,'398stair-rl'],[793,918,'382stair-rl'],
      [443,1040,'400stair-rl'],[581,1040,'!918-rl'],[697,1040,'390stair-rl'],[791,1040,'389stair-rl']].map(([x,y,id])=>
   f({fig:3,pixel:point(x,y),id:id.startsWith('!')?'node-'+id.slice(1):'node-sstat-'+id}))
 ])
});
export function registerSouthDrawing(fig) {
 const refs=SOUTH_DRAWING.controls.filter(r=>r.fig===fig).map(r=>({...r,w:southNode(r.id)?.at}));
 if(refs.length<3||refs.some(r=>!r.w))throw new RangeError('Unregistered South Station drawing');
 const mean=k=>refs.reduce((a,r)=>[a[0]+r[k][0]/refs.length,a[1]+r[k][1]/refs.length],[0,0]);
 const [u,v]=mean('pixel'),[w,k]=mean('w');let a=0,b=0,base=0;
 for(const {pixel:[x,y],w:[q,s]} of refs){const dx=x-u,dy=y-v,dq=q-w,ds=s-k;base+=dx*dx+dy*dy;a+=dx*dq+dy*ds;b+=dx*ds-dy*dq;}
 a/=base;b/=base;
 const shift=point(w-a*u+b*v,k-b*u-a*v),mapped=([x,y])=>point(a*x-b*y+shift[0],b*x+a*y+shift[1]);
 const residuals=f(refs.map(r=>dist(r.w,mapped(r.pixel))));
 return f({fig,metresPerPixel:Math.hypot(a,b),clockwiseDeg:Math.atan2(b,a)*180/Math.PI,rmsM:Math.sqrt(residuals.reduce((a,b)=>a+b*b,0)/refs.length),residuals,mapped});
}
const local=id=>{const p=southMapToFlight(...southNode(id).at);return point(p.x,p.z);};
export function oriented(origin,along) {
 const length=Math.hypot(...along),s=along[0]/length,c=along[1]/length;
 return f({origin,s,c,yaw:Math.atan2(s,c),
  world:(x,z)=>point(origin[0]+c*x+s*z,origin[1]-s*x+c*z),
  local:(x,z)=>point((x-origin[0])*c-(z-origin[1])*s,(x-origin[0])*s+(z-origin[1])*c)});
}
const street=local('door-sstat-outmain'),toe=local('node-sstat-outmainstair-lobby');
const V=oriented(street,point(toe[0]-street[0],toe[1]-street[1]));
const measuredGround=f({mainNAVD88:4.353685,outmainNAVD88:4.379281,southeastNAVD88:4.288804,samplesPerSite:9,rawInteriorElevations:false});
const y=measuredGround.outmainNAVD88-measuredGround.mainNAVD88,H=y-S.heights.concourse;
const foot=dist(street,toe),head=1.85,middle=point(6.13,7.12),N=southPath('sstat-008').risers;
const n1=15,n2=N-n1,stepAt=[];
for(const [a,b,n] of [[head,middle[0],n1],[middle[1],foot,n2]])for(let j=0;j<n;j++)stepAt.push(mix(a,b,j/n));
const treadGrade=z=>z<head?0:-H*stepAt.filter(a=>a<z-small).length/N;
function smoothGrade(z){
 if(z<head)return 0;
 if(z<=middle[0])return -H*.5*clamp((z-head)/(middle[0]-head),0,1);
 return -H*(.5+.5*clamp((z-middle[1])/(foot-middle[1]),0,1));
}
export const SOUTH_OUTMAIN=f({frame:V,street,toe,y,H,foot,head,middle,N,stepAt:f(stepAt),treadGrade,smoothGrade,
 width:2.18,centerRail:.064,nominalRiser:H/N,landed:6.2,groundProxy:measuredGround,
 ids:f(['sstat-007','sstat-008']),physicalJoin:'unpaid concourse outline, reconstructed',topologyVerified:true});

const center=point(-7.42,56.46),gate=oriented(center,point(.735,.678)),width=5.38;
const gateLanes=f([
 f({id:'wide',x:-1.82,width:1.04,direction:'both',accessible:true}),
 f({id:'entry-a',x:-.70,width:.73,direction:'entry'}),
 f({id:'entry-b',x:.27,width:.72,direction:'entry'}),
 f({id:'exit-a',x:1.23,width:.72,direction:'exit'}),
 f({id:'exit-b',x:2.18,width:.71,direction:'exit'})
]);
export const SOUTH_MEZZANINE=f({y:S.heights.concourse,gate,width,lanes:gateLanes,bankEdges:f(['sstat-023','sstat-024']),
 groundVsLobbySurveyed:false,laneCountSurveyed:false,redRailAccessJoined:false,additionalEntrancesRepresented:1});

// A rectilinear walkable slice of the drawn public turn and lower room.
// Floor and walls are generated from exactly these holes/walk limits.
// Polygon points have simple visible ninety-degree turns plus a diagonal into
// the common bank. Office areas and undocumented paths are not entered.
const un=[
 [[-1.875,33.55],[1.875,33.55],[1.875,35.0],[7.22,35.0],[7.22,40.15],
  [6.82,42.62],[2.62,43.25],[-.22,44.88],[-2.81,48.62],[-6.72,49.90],
  gate.world(2.69,-2.90),gate.world(2.69,0),gate.world(-2.69,0),[-13.48,56.14],
  [-17.02,56.12],[-17.02,50.48],[-12.11,48.50],[-7.33,44.99],[-4.85,41.51],[-1.875,38.30]],
];
const paid=[[
 gate.world(-2.69,0),gate.world(2.69,0),gate.world(2.69,2.7),gate.world(4.88,2.7),
 gate.world(4.88,11.65),gate.world(3.15,11.65),gate.world(3.15,13.10),gate.world(-4.54,13.10),
 gate.world(-4.54,3.72),gate.world(-2.69,3.72)
]];
const section=(a,b,c,d)=>f([point(a,c),point(b,c),point(b,d),point(a,d)]);
const toeMouth=f(section(-1.216,1.216,foot-.12,foot+2.50).map(q=>V.world(...q)));
const link=f([point(5.33,37.09),point(7.82,37.10),point(8.31,38.39),point(8.10,40.08),point(5.47,40.07)]);
export const SOUTH_LOBBY_POLYGONS=f({
 unpaid:f(un.map(q=>f(q.map(p=>point(...p))))),paid:f(paid.map(q=>f(q.map(p=>point(...p))))),
 stairToe:toeMouth,link
});
export function southPointIn(poly,x,z) {
 let r=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[j],b=poly[i],ab=[b[0]-a[0],b[1]-a[1]],v=[x-a[0],z-a[1]];
  const cross=ab[0]*v[1]-ab[1]*v[0],dot=ab[0]*v[0]+ab[1]*v[1];
  if(Math.abs(cross)<small&&dot>=-small&&dot<=ab[0]**2+ab[1]**2+small)return true;
  if(a[1]>z!==b[1]>z&&x<ab[0]*(z-a[1])/ab[1]+a[0])r=!r;
 }
 return r;
}
const ring=f([point(0,0),point(1,0),point(-1,0),point(0,1),point(0,-1),
 point(.707,.707),point(-.707,.707),point(.707,-.707),point(-.707,-.707)]);
export const southDisk=(predicate,x,z,r)=>ring.every(([a,b])=>predicate(x+a*r,z+b*r));
export const southUnpaid=(x,z)=>SOUTH_LOBBY_POLYGONS.unpaid.some(p=>southPointIn(p,x,z));
export const southPaid=(x,z)=>SOUTH_LOBBY_POLYGONS.paid.some(p=>southPointIn(p,x,z));
export const southToe=(x,z)=>southPointIn(toeMouth,x,z)||southPointIn(link,x,z);

export const southMezzWay=f({
 threshold:point(0,35.31),corner:point(1.33,38.03),middle:point(-1.20,42.40),fork:point(-4.70,47.24),
 elbow:point(-9.3,51.5),bank:gate.world(-.70,-3.6),reader:gate.world(-.70,-.89),enter:gate.world(-.70,1.28),
 paidHall:gate.world(-.55,7.34),paidFrom:gate.world(1.23,.89),leave:gate.world(1.23,-1.24),exitClear:gate.world(1.23,-2.14),
 paidWrong:gate.world(-.70,.89),wrong:gate.world(1.23,-.90),
 toOut:point(4.95,39.18),toe:V.world(.49,foot+1.19),stairDown:V.world(.49,foot-.61),
 upper:V.world(.49,1.06),outDoor:V.world(.49,-.79),outDoorLane:V.world(.49,-1.65),
 square:point(21.1,34.6),returnWest:point(9.12,38.94),returnMain:point(6.82,35.46)
});
