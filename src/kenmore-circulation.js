import evidence from '../data/kenmore-pathways.json' with {type:'json'};
import {project} from './geometry.js';

export const KENMORE='place-kencl';
export const KENMORE_DATUM=[-71.095524,42.348892];
export const KENMORE_ENTRANCES=Object.freeze({
 beacon:'door-kencl-beacon',commonwealth:'door-kencl-commonwealth',
 southElevator:'door-kencl-elevator948',busElevator:'door-kencl-elevator972',
 busStair:'door-kencl-busway-stairs',busEscalator:'door-kencl-escalator430'
});
export const KENMORE_PAID='node-kencl-farepaid';
export const KENMORE_UNPAID='node-kencl-fareunpaid';
export const KENMORE_PLATFORMS=Object.freeze({east:['70150','71150'],west:['70151','71151']});

const location=(p,origin)=>{const q=project(p[0],p[1]);return [q.x-origin.x,q.z-origin.z]};
const gate=mode=>mode===6?'enter':mode===7?'exit':null;
const op=(mode,paid)=>mode===6?!paid?true:null:mode===7?paid?false:null:paid;
const stratum=id=>id.includes('972-paid')?'paid-lift-lobby':
 id.includes('972-unpaid')?'unpaid-lift-lobby':
 id.includes('-platform')?'platform':
 id.endsWith('-landing')?'landing':
 id.startsWith('door-')?'street':'lobby';
function models(){
 const anchor=project(...KENMORE_DATUM),nodes=new Map(),edges=new Map();
 for(const [id,[lon,lat,level,kind,label]] of Object.entries(evidence.nodes)){
  nodes.set(id,Object.freeze({id,geo:[lon,lat],position:location([lon,lat],anchor),level,kind,label,stratum:stratum(id)}));
  edges.set(id,[]);
 }
 for(const [id,a,b,mode,both,meters,risers,facility,slope] of evidence.edges){
  if(!nodes.has(a)||!nodes.has(b))continue;
  edges.get(a).push(Object.freeze({id,a,b,mode,gate:gate(mode),meters,risers,facility,slope}));
  if(both)edges.get(b).push(Object.freeze({id,a:b,b:a,mode,gate:gate(mode),meters,risers:risers===null?null:-risers,facility,slope:slope===null?null:-slope}));
 }
 return {nodes,edges,anchor};
}
export function makeKenmoreCirculation(){
 const {nodes,edges,anchor}=models();
 function pathways(input,{paid=undefined,accessible=false,unrestricted=true}={}){
  if(!nodes.has(input))return new Map();
  const initial=paid??Object.values(KENMORE_PLATFORMS).flat().includes(input);
  const origin={node:input,paid:initial,time:0,steps:[]},dist=new Map(),pending=[origin];
  while(pending.length){
   pending.sort((a,b)=>a.time-b.time);
   const {node,paid,time,steps}=pending.shift(),key=node+'/'+paid;
   if(dist.has(key))continue;
   dist.set(key,{node,paid,time,steps});
   for(const e of edges.get(node)){
    if((!unrestricted&&e.gate)||accessible&&(e.mode===2||e.mode===4))continue;
    const next=op(e.mode,paid);
    if(next===null||dist.has(e.b+'/'+next))continue;
    const cost=e.mode===5?12:e.mode===4?9:e.mode===2?Math.abs(e.risers??16)*.42:e.gate?1.8:(e.meters??1.0)/1.4;
    pending.push({node:e.b,paid:next,time:time+cost,steps:[...steps,e]});
   }
  }
  return dist;
 }
 return {anchor,nodes,edges,pathways,source:evidence.source};
}
