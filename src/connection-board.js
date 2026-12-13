import {livePlatformCalls} from './platform-service.js';
import {scheduledPlatformCalls} from './transit.js';

// Keep the service prediction distinct from the measured walk. A B and
// C train can have the same destination and even share a boarding stop.
export function connectingCalls(option,{timetable,paths,live=false,fleet=[],now,scheduleNow,departed}){
 const matches=new Map();
 for(const id of option.pathIds){
  const path=paths.get(id);
  if(!path||path.route!==option.route||path.direction!==option.direction)continue;
  const index=path.stops.findIndex(s=>s.id===option.platformKey);
  if(index===-1||index===path.stops.length-1)continue;
  matches.set(id,{path,index,direction:path.direction,stop:path.stops[index]});
 }
 const ignored=v=>!!departed&&departed.id===v.id&&(!departed.tripId||departed.tripId===v.tripId);
 if(live){
  return livePlatformCalls(fleet,matches,now,ignored).slice(0,2)
   .map(c=>({id:c.vehicle.id,seconds:c.eta,atStop:c.confirmed}));
 }
 return scheduledPlatformCalls(timetable,[...matches.values()],scheduleNow,{limit:4})
  .filter(c=>!ignored(c.vehicle)&&c.closeAt>scheduleNow).slice(0,2)
  .map(c=>({id:c.vehicle.id,seconds:Math.max(0,c.arrival-scheduleNow),atStop:c.arrival<=scheduleNow}));
}

const shortTime=seconds=>seconds<=8?'Due':seconds<60?Math.ceil(seconds/5)*5+' sec':Math.ceil(seconds/60)+' min';
export function connectingLabel(option,context){
 const [first,next]=connectingCalls(option,context);
 if(!first)return context.live?'No fresh report':'No trip listed';
 const main=first.atStop?'At stop':shortTime(first.seconds);
 const later=next&&first.seconds<option.walkSeconds+20?' · Then '+shortTime(next.seconds).toLowerCase():'';
 return (context.live&&!first.atStop?'Est. ':'')+main+later;
}
