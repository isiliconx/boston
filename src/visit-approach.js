import {stationVisits} from './station-visits.js';
import {landingChoices,lengthOfWalk} from './transfer-walk.js';
import {BODY,pathToDoor} from './walking.js';
import {SHARED_ISLANDS} from './island.js';

function validDeck(person,stop){
 const {side,nav,station}=person??{};
 if(!person?.outside||person.cross||!nav?.sides.includes(side)||!stop?.parentId||
  station?.parentId!==stop.parentId)return false;
 if(station.id===stop.id)return true;
 // A direction override is never a shortcut to the other platform. Only
 // the audited pair on one center island can share a physical navigation frame.
 const island=SHARED_ISLANDS[stop.parentId];
 return side===-1&&nav.sample(person.d,side)?.inside&&
  island?.stops.includes(station.id)&&island?.stops.includes(stop.id);
}
const deckFor=(nav,side)=>nav.sides.length>1?(side<0?'center':'outer'):null;
const onDeck=(option,person)=>!option.sourceDeck||option.sourceDeck===deckFor(person.nav,person.side);

/** Choices from the occupied deck only. 'stop' may be the other edge of an
 * island after the verified island controller selects it; the navigation frame
 * must remain the traveler's physical frame. This is deliberately cheap so
 * it is safe for an options cache; selection still checks live collision spans.
 */
export function availableVisits(path,stop,person){
 if(!validDeck(person,stop))return [];
 return stationVisits(path,stop).filter(option=>onDeck(option,person));
}

/** Route to a real modeled landing/clear span, without crossing any rail.
 * Always run again after moving the avatar or changing sides. 'stop' overrides
 * the directional service child only for a separately verified island edge.
 */
export function visitApproach(option,person,{stop=person?.station}={}){
 if(option?.kind!=='visit'||!validDeck(person,stop)||stop.id!==option.source.id||
  stop.parentId!==option.stationId||!onDeck(option,person))return null;
 const {nav,side}=person;
 if(!nav.canStand(person.d,person.x,{side,radius:BODY}))return null;
 const firstVertical=option.steps.find(edge=>edge.mode===2||edge.ramp);
 const useStair=firstVertical?.stairCount>0;
 const choices=landingChoices(nav,side,person);
 // An existing upward stair makes a useful source landmark if the route
 // heads up; same-level rooms and down-first routes enter via an open span.
 choices.sort((a,b)=>Number((b.entrance==='steps')===useStair)-Number((a.entrance==='steps')===useStair));
 for(const landing of choices){
  const path=pathToDoor(nav,person,landing,side);
  if(path?.length)return {landing,path,length:lengthOfWalk(person,path)};
 }
 return null;
}
