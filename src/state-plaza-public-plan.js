import {at,east,south,STATE_HOUSE_SOUTH_DOOR as SOUTH,STATE_HOUSE_OUTLINE} from './landmark-state-house.js';
import {statePlazaGrade,OLD_HOUSE_STREET_THRESHOLDS} from './state-plaza-grade.js';
import {compileStreetNavigation,insideStreetPolygon,streetBand,streetRect} from './street-navigation.js';

// Local house u/v aligns with the brick building, not the nominal stop pin.
// The physical doorway replaces the visual filling in this independent study.
export const houseLocal=([x,z])=>[east*x-south*z,south*x+east*z];
const B=(x0,z0,x1,z1)=>streetRect(x0,z0,x1,z1).map(p=>at(...p));
const Z=11.94, depth=.121;
// Top-down surfaces include the walk around the house; no need to stay on a pre-authored ribbon.
export const STATE_PUBLIC_PLAZA=[[-38.0,-1.82],[-30.17,-.08],[-22.12,-.97],[-6.61,-2.26],[13.55,-3.02],[19.41,-1.42],
 [20.41,3.67],[15.62,6.99],[10.53,11.62],[4.82,15.25],[-.4,18.32],[-18.78,18.96],[-34.21,17.73],[-39.24,12.6],[-40.36,6.84]];
// Coverage beyond the island is a research fixture, not a mapped game route.
export const STATE_NORTH_FORECOURT=[[-40.4,-9.94],[-24.7,-10.4],[-10.4,-10.75],[7.86,-11.75],[15.2,-14.49],
 [21.32,-17.57],[16.28,-28.65],[8.2,-29.24],[-17.7,-31.0],[-34.4,-25.89],[-40.9,-15.6]];
export const STATE_PLAZA_NORTH_CROSS=[[-36.28,.26],[-35.22,-13.35]];
export const STATE_PLAZA_BUILDING=STATE_HOUSE_OUTLINE;
const innerBoundary=[
 [[-6.17,.16],[-.765,.16]], [[.765,.16],[2.27,.16]],
 [[2.27,.16],[2.30,11.78]], [[2.30,11.78],[SOUTH.u+SOUTH.width/2,11.78]],
 [[SOUTH.u-SOUTH.width/2,11.78],[-6.17,11.78]],
 [[-6.17,11.78],[-6.17,.16]]
];
export const STATE_PUBLIC_ROOM_BOUNDARIES=Object.freeze(innerBoundary.map(w=>Object.freeze(w)));
export const STATE_FARE_MOCKUP_GLASS=Object.freeze({
 northWall: [[-5.93,3.74],[-2.26,3.74]],
 eastPartition: [[.547,3.77],[.547,8.88]]
});
const solid={
 westFacade:B(-31.9,-.167,-.765,.167),eastNorth:B(.765,-.167,2.50,.167),
 southBrickW:B(-31.9,Z-.167,SOUTH.u-SOUTH.width/2,Z+.167),southBrickE:B(SOUTH.u+SOUTH.width/2,Z-.167,2.50,Z+.167),
 eastFacade:B(2.31,0,2.60,Z),
 falseMuseumDoors:B(-31.79,.15,-6.10,11.78)
};
export const SOUTH_OPEN_LANE=Object.freeze({u:SOUTH.u,v:SOUTH.v});
const gateU=[-2.33,-1.46,-.55,.405], gateV=3.74;
export const STATE_PLAZA_GATE_CENTERS=Object.freeze(gateU.map(u=>Object.freeze(at(u,gateV))));
const southLeaves=[[-.803,11.834,1.25,.86],[.634,11.834,-1.39,-.86]].map(([u,v,yaw,n])=>{
 const a=at(u,v), b=at(u+n*Math.cos(yaw),v-n*Math.sin(yaw));
 return streetBand(a,b,.036);
});
export const STATE_FARE_CLOSED_WINGS=Object.freeze(gateU.slice(0,-1).map(u=>Object.freeze(at(u+.25,gateV))));
export const STATE_FARE_PRIVATE_MASONRY=Object.freeze([Object.freeze([[-6.02,6.62],[.61,6.62]]),Object.freeze([[.61,4.34],[.61,10.42]])]);
const gateFurniture=gateU.map(u=>B(u-.116,gateV-.48,u+.116,gateV+.48));
const gateWings=gateU.slice(0,-1).map(u=>B(u+.10,gateV-.018,u+.40,gateV+.018));
const gateNook=Object.values(STATE_FARE_MOCKUP_GLASS).map(w=>streetBand(at(...w[0]),at(...w[1]),.053));
const houseRoomSurfaces=[
 B(-6.02,.20,2.20,11.82), B(-.765,-.46,.765,.76),B(SOUTH.u-SOUTH.width/2,11.37,SOUTH.u+SOUTH.width/2,12.44)
];
export const OLD_HOUSE_SAFE_NORTH_TARGET=Object.freeze(at(0,2.86));
export const OLD_HOUSE_SAFE_SOUTH_TARGET=Object.freeze(at(1.06,8.63));
export const OLD_HOUSE_VIEWING_POINTS=Object.freeze({
 northOutside:at(0,-1.42),northInside:OLD_HOUSE_SAFE_NORTH_TARGET,turnRoom:at(1.34,3.0),
 southInside:OLD_HOUSE_SAFE_SOUTH_TARGET,southOutside:at(1.16,Z+1.39),eastExposed:[4.15,13.92]
});
export function oldHousePublicInteriorGrade(u,v){
 // 0.127 m between outside aprons does not imply a concrete step. Fit
 // the slight plane through the south public passage; raise no rails.
 const t=Math.max(0,Math.min(1,(v-2.2)/8.9));
 return OLD_HOUSE_STREET_THRESHOLDS[1].level*t*t*(3-2*t);
}
const contact=(u,v)=>{
 if(v>=-.061&&v<=Z+.061){
  if(u>=-6.11&&u<=2.44)return oldHousePublicInteriorGrade(u,v);
 }
 return null;
};
export function statePublicGround(x,z){
 const [u,v]=houseLocal([x,z]),f=contact(u,v);
 if(f!==null)return f;
 const p=[x,z],island=insideStreetPolygon(p,STATE_PUBLIC_PLAZA),north=insideStreetPolygon(p,STATE_NORTH_FORECOURT);
 const raw=statePlazaGrade(x,z,island?'island':north?'northSide':'roads');
 const ease=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t));
 // A threshold apron meets the full width of the sill. A narrow centre
 // blend would put a concealed step at the edge of a wide opening.
 for(const [delta,distance,width,level] of [[u,-v,1.53,0],[u-SOUTH.u,v-Z,SOUTH.width,OLD_HOUSE_STREET_THRESHOLDS[1].level]]){
  if(distance<.061||distance>=1.83)continue;
  const w=(1-ease((Math.abs(delta)-width*.5)/.51))*(1-ease((distance-.062)/1.76));
  if(w>0)return raw+(level-raw)*w;
 }
 return raw;
}
export function makeStatePublicWalk(){
 const nav=compileStreetNavigation({
  surfaces:[STATE_PUBLIC_PLAZA,STATE_NORTH_FORECOURT,streetBand(...STATE_PLAZA_NORTH_CROSS,1.27),...houseRoomSurfaces],
  solids:[...Object.values(solid),...STATE_PUBLIC_ROOM_BOUNDARIES.map(([a,b])=>streetBand(at(...a),at(...b),depth/2)),
   ...gateFurniture,...gateWings,...gateNook,...southLeaves,
   ...STATE_FARE_PRIVATE_MASONRY.map(([a,b])=>streetBand(at(...a),at(...b),.071))]
 });
 return {...nav,ground:statePublicGround,playableTrack:false,roomAccess:'unpaid',thresholds:OLD_HOUSE_STREET_THRESHOLDS};
}
