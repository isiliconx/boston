import data from '../data/station-visits.json' with {type:'json'};

export const STATION_VISIT_SOURCE=Object.freeze(data.source);
const own=(record,key)=>Object.hasOwn(record,key)?record[key]:null;
function node(id){
 const [name,lat,lon,level,levelIndex,stationId,locationType]=data.nodes[id];
 return {id,name,lat,lon,level,levelIndex,stationId,locationType};
}
function step(id,reverseId){
 const [fromId,toId,mode,distanceMeters,stairCount,label,sign,facility,maxSlope]=data.edges[id];
 const from=node(fromId),to=node(toId);
 const ramp=mode===1&&maxSlope?{direction:maxSlope>0?'up':'down',maxSlope}:null;
 return {id,reverseId,from,to,mode,distanceMeters,stairCount,label,sign,facility,ramp,level:to.level,levelIndex:to.levelIndex};
}
function doorwayName(s){
 return s.replace(/^([0-9]+)\s*\|\s*/,'Exit $1 · ');
}

/**
 * Recorded walk from this exact rail platform to the paid side of one gate,
 * or the interior edge of a genuinely public threshold. Does not model
 * passing a gate or joining another station/track.
 */
export function stationVisits(path,stop){
 const platform=stop?.id,stationId=own(data.parent,platform);
 const index=path?.stops?.findIndex(s=>s.id===platform&&s.parentId===stationId)??-1;
 if(!stationId||stationId!==stop.parentId||index<0)return [];
 return data.platforms[platform].map(row=>{
  const [entranceId,thresholdId,gateId,walkSeconds,walkMeters,returnSeconds,returnMeters,out,back,egress,sourceDeck,exitOnly,entryMapped]=row;
  const entrance=node(entranceId),thresholdInfo=node(thresholdId),gate=gateId?step(gateId,null):null;
  const source=node(platform),mode=gate?(exitOnly?'exit-only':'fare-gate'):'public-threshold';
  const threshold={...thresholdInfo,label:thresholdInfo.name,mode,gateId,paidSide:!!gate};
  const steps=out.map((id,i)=>step(id,back.at(-i-1)));
  const returnSteps=back.map((id,i)=>step(id,out.at(-i-1)));
  const ascend=steps.reduce((total,s)=>total+Math.max(0,s.stairCount??0),0),
   descend=steps.reduce((total,s)=>total-Math.min(0,s.stairCount??0),0);
  const street=doorwayName(entrance.name);
  return {id:'visit/'+platform+'/'+entranceId+(sourceDeck?'/'+sourceDeck:''),kind:'visit',path,stop,index,from:stop,route:path.route,
   station:stop.name,stationId,source,sourceDeck,direction:path.direction,headsign:path.headsign,title:street,
   detail:exitOnly?'To the paid side of the exit-only gate. Return to this platform.':gate?
    'To the paid side of the gate. Return to this platform.':'To the public station threshold. Return to this platform.',
   access:gate?'fare':'public',entrance,threshold,steps,returnSteps,walkMeters,walkSeconds,returnMeters,returnSeconds,ascend,descend,
   level:threshold.level,levelIndex:threshold.levelIndex,fromLevelIndex:source.levelIndex,
   // Station walks end here. Only a separately modeled, reversible street
   // extension may continue along a validated entrance path.
   referenceBeyondThreshold:gate?{gateId,portalPathIds:egress,entryMapped}:null};
 });
}
