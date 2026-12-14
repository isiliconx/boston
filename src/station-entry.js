import {landingOf} from './landmark-paths.js';
import {stationVisits} from './station-visits.js';

// Branch services may share one platform at a station. Offer each physical
// departure side once; the selected train still has a specific destination.
// We never start a train at an arrival-only / terminating berth.
export function stationEntries(variants=[]){
 const entries=new Map();
 for(const {path,index} of variants){
  const stop=path?.stops[index];
  if(!stop||index===path.stops.length-1||entries.has(stop.id))continue;
  const options=stationVisits(path,stop);
  const doors=new Set(options.map(o=>o.entrance.id));
  const street=options.map(landingOf).find(Boolean);
  entries.set(stop.id,{path,index,stop,exits:doors.size,street,paid:options.some(o=>o.access==='fare')});
 }
 return Array.from(entries.values());
}

// A map start uses the same open-door interaction as E. The player is free
// to override it. A closing train is never reset, held, or replayed for them.
export function stationStart(ride,view,walking){
 if(!ride.automatic||ride.live||ride.schedule||!ride.docked||!ride.commandOpen||
    walking||view!=='passenger')return 'cancel';
 return ride.door>=.94?'alight':'wait';
}
