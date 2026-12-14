import {platformPolicy} from './platform-pa-stops.js';
import {LIVE_BOARDING_MAX_AGE} from './transit.js';

// Announce a call only once on each boarding edge. Launching a second
// announcement as the doors open can cut off the first one, and saying
// "arriving" after the train is already standing is just as distracting.
// Model the public sign rules against our projected or scheduled ETA; the
// live feed does not say what a particular loudspeaker actually played.
export class PlatformPA{
 constructor(){this.heard=new Set()}
 next(call){
  const {vehicle:v,path,stop,phase,eta,next,mode}=call??{};
  if(!v?.id||!next?.headsign||!path?.route||!stop?.id)return null;
  const policy=platformPolicy(stop.id);
  if(!policy)return null;
  const identity=stop.id+'/'+(v.tripId||v.id);
  if(this.heard.has(identity))return null;
  if(mode==='live'&&(!Number.isFinite(v.updated)||!Number.isFinite(call.crowdTime)||
    call.crowdTime-v.updated>=LIVE_BOARDING_MAX_AGE||v.updated>call.crowdTime+30))return null;
  const boarding=phase==='boarding'&&call.visible&&call.canBoard;
  if(!boarding){
   if(policy!=='approach'||(phase!=='waiting'&&phase!=='approach')||call.behindTrain||
    call.stopIndex===0||call.door>0||!(eta>0)||eta>(path.route.startsWith('Green-')?30:45))return null;
   if(mode==='live'&&v.status==='STOPPED_AT'&&(v.stopId===stop.id||
     !v.stopId&&v.stationId&&v.stationId===stop.parentId))return null;
  }
  this.heard.add(identity);
  if(this.heard.size>40)this.heard.delete(this.heard.values().next().value);
  // Keep the existing platformArrive event name for replay compatibility.
  // It now uses a boarding phrase exclusively, after boarding is possible.
  const platformTrack=!boarding&&path.route==='Red'&&next.headsign==='Alewife'
   ?stop.id==='70086'?'Ashmont':stop.id==='70096'?'Braintree':null:null;
  return {kind:boarding?'platformArrive':'platformApproach',station:stop.name,
   route:path.route,headsign:next.headsign,side:call.side,platformTrack,vehicle:v};
 }
}
