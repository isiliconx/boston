import {STATE_CITYHALL_FLIGHT as F} from './state-cityhall-flight.js';
import {CITY_HALL_STREET as S} from './state-cityhall-street.js';
import {statePathways} from './state-pathways.js';
import {stateRailRegistration} from './state-rail-registration.js';

const rail=stateRailRegistration('70023'),p=statePathways();
const edge=new Map([...p.adjacency.values()].flat().map(q=>[q.id,q]));
const [lon,lat]=S.anchor;
const x0=(lon+71.06)*82200-S.stair.x,z0=(42.356-lat)*111100-S.stair.z;
const yStreet=S.terrainDatumNAVD88;
const sectionAt=z=>{
 const xs=[];
 for(let i=1;i<rail.platform.length;i++){
  const [a,b]=[rail.platform[i-1],rail.platform[i]];
  if((a[1]<z)!==(b[1]<z))xs.push(a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]));
 }
 return xs.sort((a,b)=>a-b);
};
function candidate(tag,id,x,z){
 const at=[x+x0,z+z0];
 const around=sectionAt(at[1]);
 const route=edge.get(id),dist=Math.hypot(at[0]-rail.marker[0],at[1]-rail.marker[1]);
 return {tag,sourceEdge:id,routeLength:route.metres,point:at,straightToUnverifiedMarker:dist,
  widthFit:around.length===2?[at[0]-around[0],around[1]-at[0]]:null,
  railOffset:at[0]-rail.lateral(at[1]),mappedEdge:around.length===2?around[0]-rail.lateral(at[1]):null,
  measuredLanding:false};
}
const slope=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
export function auditStateCityHallNorthRegistration(){
 const candidates=[
  candidate('Oak Grove stair base','state-096',(F.stairX[0]+F.stairX[1])*.5,F.run),
  candidate('374 lower landing','state-098',(F.beltX[0]+F.beltX[1])*.5,F.beltToe),
 ];
 return {
  nativePlatform:'70023',localDirection:'illustrative model south (+z)',
  streetDatumProxy:yStreet,impliedLandingNAVD88:yStreet-S.height-F.lower.risers*F.stairRise,
  marker:rail.marker.slice(),extent:rail.platformExtent.slice(),
  alongAxisAngle:slope(rail.platform[0],rail.platform[4]),candidates,
  obstacles:[
   'Existing OpenStreetMap platform assignment is not an approved curb survey.',
   'The source walking lengths are between route nodes; comparing to a track marker is only a screening diagnostic.',
   'The exact lower stair band and coach or signed landing are not registered.',
  ],
  anchorOnly:true,projectCanAttach:false,
 };
}
