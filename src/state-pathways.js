import data from '../data/state-pathways.json' with {type:'json'};
import {project} from './geometry.js';

// Junction topology from the MBTA service feed. Its platform coordinates are
// repeated station pins; the model must not treat these positions as rails.
export const STATE='place-state';
export const STATE_DATUM=Object.freeze([-71.057316,42.358809]);
export const STATE_PLATFORM_IDS=Object.freeze(['70022','70023','70041','70042']);
const origin=project(...STATE_DATUM);
const known=([lo,la])=>lo===null||la===null?null:(p=>[p.x-origin.x,p.z-origin.z])(project(lo,la));
const zone=e=>e.includes('unpaid')||e.startsWith('door-state-')?'unpaid':'paid';
const side=e=>e.includes('bowdoin')?'Bowdoin':e.includes('wonderland')?'Wonderland':e.includes('oakgrove')?'Oak Grove':e.includes('foresthills')?'Forest Hills':null;
export function statePathways(){
 const nodes=new Map(Object.entries(data.nodes).map(([id,a])=>[id,Object.freeze({id,raw:a,
  position:known(a),level:a[2],label:a[4],isStreet:a[3]===2,zone:zone(id),side:side(id)})]));
 const adjacency=new Map([...nodes.keys()].map(k=>[k,[]]));
 const record=(row,reverse=false)=>{
  const [id,a,b,mode,bi,m,risers,facility,gradient]=row,from=reverse?b:a,to=reverse?a:b;
  adjacency.get(from)?.push(Object.freeze({id,from,to,mode,metres:m,risers:reverse&&risers!==null?-risers:risers,
   facility,maxSlope:reverse&&gradient!==null?-gradient:gradient,both:bi}));
 };
 for(const row of data.edges){record(row);if(row[4])record(row,true);}
 const shortest=(from,to,{stepFree=false,paidOnly=false}={})=>{
  if(!nodes.has(from)||!nodes.has(to))return null;
  const seen=new Set(),pending=[{at:from,d:0,via:[]}];
  while(pending.length){
   pending.sort((a,b)=>a.d-b.d);const {at,d,via}=pending.shift();
   if(at===to)return via;
   if(seen.has(at))continue;seen.add(at);
   for(const x of adjacency.get(at)){
    if(seen.has(x.to)||paidOnly&&[6,7].includes(x.mode)||stepFree&&[2,4].includes(x.mode))continue;
    const f=x.mode===5?12:x.metres!==null?x.metres/1.43:x.risers!==null?Math.abs(x.risers)*.53:1;
    pending.push({at:x.to,d:d+f,via:[...via,x]});
   }
  }
  return null;
 };
 return {origin,nodes,adjacency,shortest,levels:data.levels,source:data.source,snapshot:data.snapshot};
}
