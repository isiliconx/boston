import {statePathways} from './state-pathways.js';
const {nodes,adjacency}=statePathways();
const e=adjacency.get('door-state-cityhall')[0];
const freeze=Object.freeze,clip=(x,a,b)=>Math.max(a,Math.min(b,x));
const X=4.24, Z=-18.38, W=1.66, RUN=6.38,RISERS=Math.abs(e.risers),Y=RISERS*.171;
const R=Z+RUN,LAND=R+.86;
const CR=freeze({z1:R-.14,z2:R+1.80,x1:1.36,x2:5.33});
const FAR_LEFT=1.324;
const STREET=freeze({x1:-13.40,x2:14.2,z1:-35.1,z2:-9.73});
const OUTER_SOLID=freeze([
 [-13.40,-8.65,-34.9,-9.70], // opposite façade
 [5.24,14.2,Z-.75,R+2.9], // setback office glass beside stair
 [.40,1.594,Z+.15,R-.70], // arcade post
 [1.23,2.01,-34.2,-33.23],
 [1.23,2.01,-27.65,-26.68]
].map(freeze));
const HOLE=freeze([X-W/2,X+W/2,Z,R+.64]);
const base=8.212;
const apron=freeze([0,-1.8,base,.044]);
const graded=freeze([
 [-11,-15,8.330],[-7,-15,8.320],[0,-15,8.309],[4,-15,8.302],[11,-15,8.323],
 [-11,-10,8.280],[-7,-10,8.260],[0,-10,8.250],[4,-10,8.235],[11,-10,8.212],
 [-11,-6,8.261],[-7,-6,8.223],[0,-6,8.211],[4,-6,8.218],[7,-6,8.086],[11,-6,7.465],
 [-11,-3,8.246],[-7,-3,8.227],[0,-3,8.206],[4,-3,8.208],[7,-3,7.906],[11,-3,7.294],
 [0,-1.8,8.212],[-4,0,8.220],[2.6,0,8.216],[4,0,8.199],[7,0,7.869],
 [-11,4,8.202],[-7,4,8.219],[-4,4,8.236],[2.6,4,8.210],[4,4,8.185],[7,4,7.890],
 [-11,9,8.206],[-7,9,8.204],[-4,9,8.230],[2.6,9,8.214],[4,9,8.203],[7,9,7.980]
].map(freeze));
export const CITY_HALL_STREET=freeze({
 street:e.from,edge:e.id,risers:RISERS,height:Y,run:RUN,rise:.171,anchor:freeze(nodes.get(e.from).raw.slice(0,2)),
 modelYaw:0,viewHeadingObserved:180,sillSurveyed:false,landingSurveyed:false,terrainDatumNAVD88:base,apron,
 stair:freeze({x:X,z:Z,to:R,width:W,landingEnd:LAND}),streetBounds:STREET,connector:CR,cut:HOLE,outerSolids:OUTER_SOLID,
 lower:freeze({eastOpening:[R-.14,R+1.80],width:1.94}),routeClaims:freeze({joinsPrivateHall:true,joinsTrain:false,knownExactStreetInteriorTurn:false})
});
const overlaps=(x,z,r,[a,b,c,d])=>x+r>a&&x-r<b&&z+r>c&&z-r<d;
const rectangle=(x,z,r,[a,b,c,d])=>x-r>=a&&x+r<=b&&z-r>=c&&z+r<=d;
const weight=(r)=>1/(r*r+.25)**2;
export function cityHallStreetHeight(x,z){
 let h=0,w=0;
 for(const [i,j,k]of graded){
  const v=weight(Math.hypot(i+x*-1+X,j+Z-z));h+=k*v;w+=v;
 }
 let g=h/w-base;
 const d=Math.hypot(Math.max(0,Math.abs(x-X)-W*.5),Math.abs(Z-z));
 const t=clip((d-.33)/1.7,0,1);g*=t*t*(3-2*t);
 return Y+g;
}
export function cityHallUpperStairY(z){return z>=R?0:z<=Z?Y:Y*(1-(z-Z)/RUN);}
export const cityHallStreetWaypoints=freeze({
 outside:freeze([X,-21.81]),top:freeze([X,Z-.48]),toe:freeze([X,R+.41]),
 turning:freeze([X,R+1.049]),sideHall:freeze([1.77,R+1.049]),
 hallTurn:freeze([.59,R+1.049]),towardReader:freeze([.59,-9.94]),plaza:freeze([-5.76,-24.1])
});
export function makeCityHallStreetMotion(){
 function aboveClear(x,z,r){
  if(!rectangle(x,z,r,[STREET.x1,STREET.x2,STREET.z1,STREET.z2]))return false;
  if(OUTER_SOLID.some(b=>overlaps(x,z,r,b)))return false;
  return !overlaps(x,z,r,HOLE)||z<Z+.5&&x-r>=HOLE[0]&&x+r<=HOLE[1];
 }
 function shaftClear(x,z,r){
  return rectangle(x,z,r,[X-W/2,X+W/2,Z-.79,LAND+.62]);
 }
 function lowerClear(x,z,r,nav){
  const tunnel=[FAR_LEFT-0.001,CR.x2,CR.z1,CR.z2];
  if(rectangle(x,z,r,tunnel))return true;
  if(z>=R-.02&&z<=LAND+.51&&x-r>=X-W/2&&x+r<=X+W/2)return true;
  return nav.passable(x,z,r);
 }
 return {aboveClear,shaftClear,lowerClear};
}
const motion=makeCityHallStreetMotion();
export function moveCityHallStreet(p,v,dt,nav,fare,ticket,r=.22){
 const g=motion,s={x:p.x,z:p.z,storey:p.storey??'hall'};
 const y=(q)=>q.storey==='street'?cityHallStreetHeight(q.x,q.z):q.storey==='upper-stair'?cityHallUpperStairY(q.z):nav.ground(q.x,q.z);
 function local(x,z){
  if(s.storey==='street'){
   if(z>Z+.00001&&z<R+.22&&Math.abs(x-X)<.7&&s.z<=Z){
    if(g.shaftClear(x,z,r)){s.storey='upper-stair';return true}
    return false;
   }
   return g.aboveClear(x,z,r);
  }
  if(s.storey==='upper-stair'){
   if(z<Z&&s.z>=Z&&g.aboveClear(x,z,r)){s.storey='street';return true}
   if(z>R&&s.z<=R&&g.shaftClear(x,z,r)){s.storey='hall';return true}
   return g.shaftClear(x,z,r);
  }
  if(z<R&&s.z>=R&&Math.abs(x-X)<.7&&g.shaftClear(x,z,r)){
   s.storey='upper-stair';return true;
  }
  return g.lowerClear(x,z,r,nav)&&fare.fits(x,z,r,ticket);
 }
 if(s.storey==='hall'&&s.x<2.159&&s.z> -8.1){
  const q=nav.move(s,v,dt,r,(x,z,r)=>fare.fits(x,z,r,ticket));return {...q,storey:'hall'};
 }
 if(local(s.x+v.x*dt,s.z))s.x+=v.x*dt;
 if(local(s.x,s.z+v.z*dt))s.z+=v.z*dt;
 return {...s,y:y(s),belt:false};
}
export function cityHallWorldGround(p,nav){
 return p.storey==='street'?cityHallStreetHeight(p.x,p.z):p.storey==='upper-stair'?cityHallUpperStairY(p.z):nav.ground(p.x,p.z);
}
