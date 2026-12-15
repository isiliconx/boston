// Two trains can approach the same island. Preserve the original station's
// geometry and the player's world pose until physically inside the other car.
import {islandMatches,createIslandTransfer} from './island.js';
import {platformNavigation} from './station-navigation.js';
import {createMetricFrame,sectionAt} from './geometry.js';
import {BODY,doorways,pathToDoor,playerCrossingPath} from './walking.js';

const onDeck=(sample,player)=>player.side===-1&&sample?.inside&&sample.inBounds&&
 (player.y===undefined||Number.isFinite(player.y)&&Math.abs(player.y-sample.floor)<=.10);

export function prepareIsland({network,service,run,stop,sourceNav,sourceSide,preferredPathId,mode,now,scheduleNow,terrain,alignment}){
 const match=islandMatches(network,run.path,stop,{sourceSide,preferredPathId})[0];
 if(!match||!sourceNav?.sample(stop.d,-1)?.inside)return null;
 const frame=createMetricFrame(match.path,terrain,alignment),path=frame.path,other=path.stops[match.index];
 const transfer=createIslandTransfer({fromFrame:run.frame,fromStop:stop,toFrame:frame,toStop:other,sourceSide});
 if(!transfer)return null;
 const nav=platformNavigation({route:path.route,stop:other,type:sectionAt(path,other.d).type,frame});
 // No train is invented at the other edge. This is a track and a service
 // query; the original train keeps its own Run and clock throughout.
 const track={frame,path,stop:other,vehicle:run.vehicle,live:run.live,light:run.light};
 const wait=service.wait({run:track,stop:other,mode,now,scheduleNow});
 return {transfer,wait,frame,path,nav,stop:other,sourceNav,sourceStop:stop,sourceFrame:run.frame,
    selected:false,info:null,stock:null,doors:[]};
}

export function routeAcross(island,player,other){
 const {sourceNav:nav,transfer}=island;
 if(!onDeck(nav.sample(player.d,-1,player.x),player)||!nav.canStand(player.d,player.x,{side:-1,radius:BODY}))return null;
 // This is an ordinary, collision-tested walk, never a view change or jump.
 const options=[];
 for(const [start,end] of transfer.forward){
  for(const d of [(start+end)*.5,start+.35,end-.35]){
   const q=nav.sample(d,-1);
   const x=other?q.back+.66:q.edge-.66;
   if(!q.inside||!transfer.project({d,x}))continue;
   options.push({d,x,y:q.floor});
  }
 }
 options.sort((a,b)=>Math.abs(a.d-player.d)-Math.abs(b.d-player.d));
 for(const p of options){
   const path=pathToDoor(nav,player,p,-1);
   if(path?.length)return path;
 }
 return null;
}

export function farSide(island,player){
 const nav=island.sourceNav,q=nav.sample(player.d,-1,player.x);
 if(!onDeck(q,player))return false;
 const range=Math.abs(player.x-q.back),gap=Math.abs(player.x-q.edge);
 return island.selected?range<gap+.39:range+.39<gap;
}

export function returnDoors(island,train){
 if(island.stock===train)return island.doors;
 const {transfer,nav,stop,sourceNav}=island;
 const result=[];
 for(const door of doorways({train,d:stop.d,nav,side:-1})){
  if(door.street)continue;
  if(door.stair&&!transfer.stepLip({d:door.d,x:door.edge-.211,y:nav.floorAt(door.d,door.edge-.211,-1)}))continue;
  const q=transfer.unproject({d:door.d,x:door.edge-.37});
  if(!q)continue;
  const deck=sourceNav.sample(q.d,-1,q.x);
  const landing={d:q.d,x:q.x,y:deck.floor,side:-1};
  const p=transfer.entry(landing,door);
  if(!p)continue;
  result.push({...door,d:landing.d,landing,edge:deck.back,native:door,across:true});
 }
 island.stock=train;island.doors=result;
 return result;
}

export function returnCrossing(island,state,door,car,platform){
 const {transfer,nav,sourceFrame}=island;
 const exact=transfer.entry(platform,door.native);
 if(!exact)return null;
 // Use B's physical door and rail-relative coordinates to calculate walkway
 // duration, and A's actual floor for the standing endpoint. The quaternion
 // stays in A's basis throughout; the view is re-expressed only once aboard.
 const path=playerCrossingPath({...state,nav},door.native,car,
   {place:'platform',d:exact.d,x:exact.x,y:exact.y});
 const yaw=sourceFrame.yaw(door.d);
 for(const [i,pt] of path.points.entries()){
  if(pt.place==='platform'){
   const nativeLip=door.native.stair&&i<path.points.length-1;
   const q=nativeLip&&transfer.stepLip(pt);
   if(nativeLip&&!q)return null;
   path.points[i]={...platform,...(q||{}),surface:'platform'};
  }
  else {pt.islandYaw=yaw;pt.islandD=door.d+pt.z-door.z}
 }
 return path;
}
