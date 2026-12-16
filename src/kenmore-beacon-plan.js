import {KENMORE_WEST_CURB,KENMORE_WEST_APRON,KENMORE_WEST_FRONT,spliceWesternStreet} from './kenmore-west-plan.js';
// Kenmore local east/south metres. The MBTA point marks the entrance; it
// does not tell us which way the stair faces. Read its top from the spring
// 2025 MassGIS orthophoto against the two dated ground photographs.
export const BEACON_MOUTH=Object.freeze([-.25,-43.25]);
export const BEACON_HEADING=69;
const angle=BEACON_HEADING*Math.PI/180;
export const BEACON_OUT=Object.freeze([Math.sin(angle),-Math.cos(angle)]);
export const beaconPoint=(along,across=0)=>[BEACON_MOUTH[0]+along*BEACON_OUT[0]-across*BEACON_OUT[1],
 BEACON_MOUTH[1]+along*BEACON_OUT[1]+across*BEACON_OUT[0]];
const PRIOR_CURB = [
 [-78,-17.4],[-60.2,-22.9],[-39.13,-29.60],[-27.12,-32.58],[-17.75,-35.55],[-8,-38.07],[-3.75,-39.51],
 [1.54,-41.72],[8.27,-43.92],[14.2,-46.1],[23.6,-49.8],[31.6,-53.0],[37.6,-55.3],[44,-57.1],
 [51.4,-56.6],[58.2,-58.9],[66.4,-61.2],[78.2,-64.3]
];
const PRIOR_APRON = [
 [-78,-21.6],[-60.2,-27.6],[-39.13,-33.57],[-31.97,-35.66],[-24.80,-37.53],[-17.09,-39.51],[-11.57,-41.27],
 [-6.83,-43.37],[-2.1,-45.68],[2.1,-46.78],[7.83,-48.54],[12.46,-50.19],[16.2,-51.45],
 [27.9,-55.8],[38.2,-60.1],[44,-62],[51.4,-61.2],[58.2,-63.2],[66.4,-65.8],[78.2,-69.1]
];
const PRIOR_FRONT = [
 [-78,-25.9],[-60.2,-30.8],[-39.30,-36.1],[-28.90,-39.36],[-19.3,-42.38],[-9.90,-45.2],
 [.1,-48.25],[10.9,-51.5],[17.3,-59.7],[25.9,-62.9],[34.1,-65.9],[44,-68.4],
 [51.4,-68.3],[58.2,-69.7],[66.4,-72.2],[78.2,-75.8]
];
export const BEACON_CURB=Object.freeze(spliceWesternStreet(KENMORE_WEST_CURB,PRIOR_CURB,-38.5));
export const BEACON_APRON=Object.freeze(spliceWesternStreet(KENMORE_WEST_APRON,PRIOR_APRON,-38.5));
export const BEACON_FRONT=Object.freeze(spliceWesternStreet(KENMORE_WEST_FRONT,PRIOR_FRONT,-38.5));
export const BEACON_RED_PAVERS=Object.freeze([...BEACON_CURB,...[...BEACON_APRON].reverse()]);
export const BEACON_CONCRETE=Object.freeze([...BEACON_APRON,...[...BEACON_FRONT].reverse()]);
// Two marked crossing halves visible in state aerial north of the busway.
export const BEACON_NORTH_CROSSING=Object.freeze([[33.55,-55.48],[33.08,-37.42]]);
export const BEACON_REFUGE=Object.freeze([[27.23,-34.89],[29.54,-36.32],[33.14,-36.21],[35.02,-37.26],[35.96,-37.31],[35.3,-32.1],[33.94,-31.01],[30.87,-32.69],[28.52,-33.21]]);
export const beaconStairSides=width=>{
 const q=width*.5;
 return [-q-.114,q+.114].map(n=>[beaconPoint(-5.65,n),beaconPoint(-.11,n)]);
};
export function beaconCurbZ(x){
 for(let j=1;j<BEACON_CURB.length;j++){
  const [u,z]=BEACON_CURB[j-1],[v,zz]=BEACON_CURB[j];
  if(x<=v&&x>=u)return z+(zz-z)*(x-u)/(v-u);
 }
 return x<BEACON_CURB[0][0]?BEACON_CURB[0][1]:BEACON_CURB.at(-1)[1];
}
