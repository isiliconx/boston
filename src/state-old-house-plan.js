import {statePathways} from './state-pathways.js';
import {compileStreetNavigation,streetBand,streetRect} from './street-navigation.js';

// Reconstructed local volume. Graph distances/riser counts are agency data,
// but these coordinates are design control points, never a surveyed plan.
export const STATE_OLD_HOUSE_LEVEL=Object.freeze({street:0,branch:-2.958,blue:-5.394,oak:-7.134});
const freeze=o=>Object.freeze(o);
const S=STATE_OLD_HOUSE_LEVEL;
export const OLD_HOUSE_GATES=freeze({x:-3.47,centerZ:4.28,width:2.61,
 layout:'illustrative shared-room test opening',in:'state-122',out:'state-121'});
export const OLD_HOUSE_PORTALS=freeze({
 north:freeze({id:'door-state-state',position:[0,0],yaw:0,width:1.52,y:S.street}),
 south:freeze({id:'door-state-devonshire',position:[1.07,10.999],yaw:Math.PI,width:2.62,y:S.street})
});
const w=(id,a,b,width,y0,y1=y0,more={})=>freeze({id,a,b,width,y0,y1,...more});
const publicCells=freeze([
 w('unpaid-concourse',[OLD_HOUSE_GATES.x,4.28],[-.102,4.28],2.9,S.street,S.street,{unpaid:true}),
 w('north-entry',[-.025,4.29],[0,0],1.51,S.street,S.street,{unpaid:true,door:'north'}),
 w('south-entry',[-.027,4.34],[1.07,10.999],2.57,S.street,S.street,{unpaid:true,door:'south'}),
 w('paid-hub',[-3.44,4.28],[-7.63,4.28],3.02,S.street,S.street,{unpaid:false})
]);
const source=statePathways();
function flight(id,a,b,width,lo,hi,up,down){
 const actual=[...source.adjacency.values()].flat().find(x=>x.id===up);
 if(!actual||actual.risers<=0||actual.mode!==2)throw Error('No matching State flight '+up);
 return w(id,a,b,width,lo,hi,{stairs:actual.risers,up,down});
}
const paidCells=freeze([
 // Each pair has its own landing and signed ascent. They are not one
 // staircase that flips the player between directions.
 w('to-oak-bowdoin',[-7.60,4.28],[-7.61,1.12],2.18,S.street),
 w('to-passage-wonderland',[-6.32,4.30],[-6.28,7.32],2.27,S.street),
 flight('oak-mini',[-12.78,1.12],[-7.61,1.12],2.01,S.branch,S.street,'state-107','state-108'),
 flight('passage-mini',[-11.53,7.32],[-6.28,7.32],2.03,S.branch,S.street,'state-113','state-114'),
 w('oak-branch',[-12.67,1.12],[-19.27,1.12],2.20,S.branch),
 w('wonderland-branch',[-11.48,7.32],[-16.85,7.32],2.20,S.branch),
 flight('bowdoin-branch',[-14.01,-3.35],[-14.01,.95],1.86,S.blue,S.branch,'state-233','state-234'),
 flight('oak-grove-branch',[-26.55,1.12],[-19.23,1.12],2.09,S.oak,S.branch,'state-093','state-094'),
 flight('wonderland-stairs',[-12.83,11.73],[-12.83,7.42],2.03,S.blue,S.branch,'state-237','state-238'),
 flight('forest-hills-passage-stairs',[-21.16,7.32],[-16.84,7.32],2.02,S.blue,S.branch,'state-091','state-092')
]);
export const STATE_OLD_HOUSE_CELLS=freeze([...publicCells,...paidCells]);

/** Sidewalks and fare-room collision for the two physically separate doors.
 * This isolated fixture owns no station track, train, sky or live movement. */
export function oldStateUnpaidWalk(){
 const solids=[
  streetRect(-31.9,.31,-.85,1.29),streetRect(.84,.31,2.54,1.29),
  streetRect(-31.9,10.26,-.26,10.75),streetRect(2.40,10.26,2.54,10.75),
  // Museum floors separated by physical walls, not an imaginary rail exit.
  streetRect(-31.8,1.40,-3.67,10.13),
  streetRect(2.63,.69,3.1,10.35)];
 const surfaces=publicCells.map(c=>streetBand(c.a,c.b,c.width/2));
 surfaces.push(
  streetRect(-4.9,2.77,-.01,5.78),
  // Open-side overlap supplies physically viable shoulder clearance at the
  // doors. Removing an overlap is caught by both unit walking directions.
  streetRect(-.756,-.44,.756,.67),streetRect(-.241,10.1,2.381,11.47),
  streetRect(-7.0,-4.0,3.65,-.14),
  streetRect(-7.0,11.14,7.2,14.4));
 const barrierTop=streetRect(OLD_HOUSE_GATES.x-.03,2.74,OLD_HOUSE_GATES.x+.03,3.93);
 const barrierBottom=streetRect(OLD_HOUSE_GATES.x-.03,4.66,OLD_HOUSE_GATES.x+.03,5.82);
 return compileStreetNavigation({surfaces,solids:[...solids,barrierTop,barrierBottom]});
}
