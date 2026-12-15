// One negative flight owns one physical excavation, reused by the rail
// sections and the streamed surface tiles. Its dimensions are navigation's,
// not inferred from train or station collision radii.
import {platformNavigation} from './station-navigation.js';
import {sectionAt} from './geometry.js';
import {cutStationGeometry,stationVoids} from './station-voids.js';

const byFrame=new WeakMap();
export function platformShafts(path,frame,stop,type=sectionAt(path,stop.d).type){
 let byStop=byFrame.get(frame);
 if(!byStop)byFrame.set(frame,byStop=new WeakMap());
 if(!byStop.has(stop)){
   const {portals}=platformNavigation({route:path.route,stop,type,frame,direction:path.direction,headsign:path.headsign});
   byStop.set(stop,stationVoids(portals,0,type==='tunnel').filter(v=>v.kind==='stair floor'||v.kind==='lateral floor'||v.kind==='lower landing'));
 }
 return byStop.get(stop);
}

// Project a short shaft into world/tile coordinates at its own midpoint,
// not with the city's current eye transform. Correct yaw, projected bounds
// at bends and actual altitude keep neighboring land and transfers intact.
export function surfaceShaftTiles(path,frame,size){
 const tiles=new Map();
 if(!frame?.point||!frame.yaw)return tiles;
 for(const stop of path.stops){
   const type=sectionAt(path,stop.d).type;
   if(type!=='surface')continue;
   for(const cut of platformShafts(path,frame,stop,type)){
     const d=(cut.low[2]+cut.high[2])*.5,origin=frame.point(d),yaw=frame.yaw(d);
     const c=Math.cos(yaw),s=Math.sin(yaw);
     const corners=[];
     for(const t of [cut.low[2],d,cut.high[2]])for(const x of [cut.low[0],cut.high[0]])corners.push(frame.point(t,x));
     const along=p=>d-(p.x-origin.x)*s-(p.z-origin.z)*c,across=p=>(p.x-origin.x)*c-(p.z-origin.z)*s;
     const xs=corners.map(across),ds=corners.map(along);
     // Paths on a straight segment use the exact approach footprint,
     // including the surviving slab right up to the first riser.
     const projected={low:[Math.min(...xs)-.003,cut.low[1],Math.min(...ds)-.003],
       high:[Math.max(...xs)+.003,cut.high[1],Math.max(...ds)+.003]};
     const a=Math.floor((Math.min(...corners.map(p=>p.x))-.08)/size),b=Math.floor((Math.max(...corners.map(p=>p.x))+.08)/size);
     const u=Math.floor((Math.min(...corners.map(p=>p.z))-.08)/size),v=Math.floor((Math.max(...corners.map(p=>p.z))+.08)/size);
     const span=cut.high[2]-cut.low[2];
     const grade=span>.01?(frame.point(cut.high[2]).y-frame.point(cut.low[2]).y)/span:0;
     for(let ix=a;ix<=b;ix++)for(let iz=u;iz<=v;iz++){
       const k=ix+','+iz;
       if(!tiles.has(k))tiles.set(k,[]);
       tiles.get(k).push({originX:origin.x-ix*size,originZ:origin.z-iz*size,originY:origin.y,c,s,d,grade,cut:projected});
     }
   }
 }
 return tiles;
}

export function cutTerrainShafts(geometry,shafts){
 let g=geometry;
 for(const {originX,originZ,originY,c,s,d,grade,cut} of shafts){
   const p=g.getAttribute('position'),coords=new Float64Array(p.count*3);
   for(let i=0;i<p.count;i++){
     const x=p.getX(i)-originX,z=p.getZ(i)-originZ,t=-(x*s+z*c);
     coords[i*3]=x*c-z*s;
     coords[i*3+1]=p.getY(i)-originY-t*grade;
     coords[i*3+2]=d+t;
   }
   const next=cutStationGeometry(g,coords,[cut]);
   if(next!==g&&g!==geometry)g.dispose();
   if(!next)return null;
   g=next;
 }
 return g;
}
