import packet from '../data/park-green-geometry.json' with {type:'json'};
import {getTerrain} from './city-terrain.js';
const [S,C]=packet.sineCosine;
const east=(packet.origin[0]+71.06)*82200,south=(42.356-packet.origin[1])*111100;
export const parkRailLocal=(x,z)=>[C*(x-east)+S*(z-south),C*(z-south)-S*(x-east)];
export const parkRailWorld=(x,s)=>[east+C*x-S*s,south+S*x+C*s];
const datumX=(-71.062947+71.06)*82200,datumZ=(42.356-42.356591)*111100;
export const parkGreenDeckDatum=terrain=>getTerrain(terrain,datumX,datumZ)-13;
export const PARK_GREEN_GAME_RAIL_HEIGHT=-.34;
const TRACKS=Object.freeze({'70196':2,'70197':1,'70198':2,'70199':1,'70200':4});
export function parkRevenueTrack(path,stop){
 const i=path?.route?.match(/^Green-([BCDE])$/)?.[1];
 if(!i||stop?.parentId!=='place-pktrm')return null;
 if(path.direction===1&&stop.id==='70200')return 4;
 if(path.direction!==0||stop.id!==({B:'70196',C:'70197',D:'70198',E:'70199'})[i])return null;
 return TRACKS[stop.id];
}
const unit=x=>Math.max(0,Math.min(1,x)),blend=x=>{const u=unit(x);return u*u*u*(10+u*(-15+6*u));};
export function mappedParkRunningX(track,s){
 const line=packet.running[track]?.vertices;if(!line||s<line[0][1]-1||s>line.at(-1)[1]+1)return null;
 let i=0;while(i<line.length-2&&line[i+1][1]<s)i++;
 const [x,a]=line[i],[X,b]=line[i+1];return x+(X-x)*(s-a)/(b-a);
}
export const parkRailWeight=s=>blend((s+133)/13)*(1-blend((s-91)/115));
export function applyParkRail(v,track){
 const [x,s]=parkRailLocal(v.x,v.z),w=parkRailWeight(s);if(w<=0)return v;
 const q=mappedParkRunningX(track,s);if(q===null)return v;
 [v.x,v.z]=parkRailWorld(x+(q-x)*w,s);
 return v;
}
