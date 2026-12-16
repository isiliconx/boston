import data from '../data/south-pathways.json' with {type:'json'};
import {project} from './geometry.js';

const locks=[6,7],steps=[2,4],freeze=Object.freeze;
const reference=data.nodes['door-sstat-main'];
const at=project(reference[0],reference[1]);
const local=(lon,lat)=>{
 if(lon===null||lat===null)return null;
 const q=project(lon,lat);return freeze([q.x-at.x,q.z-at.z]);
};
const nodes=new Map(Object.entries(data.nodes).map(([k,[lon,lat,level,kind,description]])=>[k,freeze({
 id:k,level,kind,description,geo:lon===null||lat===null?null:freeze([lon,lat]),at:local(lon,lat)
})]));
const byId=new Map(),adjacency=new Map([...nodes.keys()].map(k=>[k,[]]));
for(const [id,from,to,mode,both,metres,risers,facility]of data.edges){
 const edge=freeze({id,from,to,mode,both,metres,risers,facility});
 byId.set(id,edge);adjacency.get(from).push(edge);
 if(both)adjacency.get(to).push(freeze({...edge,from:to,to:from,risers:risers===null?null:-risers}));
}
const edges=ids=>ids.map(id=>byId.get('sstat-'+id));
const measured=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const scope=freeze({
 top:'node-sstat-bldgstair-ground',bottom:'node-sstat-bldgstair-lobby',
 publicDoor:'door-sstat-main',southGate:'node-sstat-south-fareunpaid',
 mainBank:freeze(['sstat-023','sstat-024']),gateSharedBy:freeze(['Red','Silver']),
 localWalk:freeze(['sstat-645','sstat-018','sstat-066','sstat-023','sstat-289','sstat-427','sstat-397']),
 directNorthExit:freeze(['sstat-385','sstat-025','sstat-027']),directSouthExit:freeze(['sstat-386','sstat-028','sstat-030']),
 subCorridorKnownShape:false,railEnvelopeKnownToElevator:false,operatingAssociationsVerified:true
});
function example(codes){
 const sequence=edges(codes),path=[];
 for(let i=0;i<sequence.length;i++){
  const e=sequence[i];
  if(!e)return null;
  if(i&&path[i-1].to!==e.from){
   if(e.both&&path[i-1].to===e.to)path.push(freeze({...e,from:e.to,to:e.from,risers:e.risers===null?null:-e.risers}));
   else return null;
  }else path.push(e);
 }
 return path;
}
export function southTerminalEvidence(){
 const [stairs,reverse,up,down,lift,liftDown,streetWalk,unpaidWalk]=edges(['018','015','016','019','017','020','645','066']);
 const code=e=>freeze({id:e.id,mode:e.mode,metres:e.metres,risers:e.risers,facility:e.facility,
  from: nodes.get(e.from),to:nodes.get(e.to)});
 const [a,b]=[nodes.get(unpaidWalk.from),nodes.get(unpaidWalk.to)],chord=measured(a.at,b.at);
 return freeze({scope,playableBoundary:'photographed unpaid corridor only',door:nodes.get(scope.publicDoor),
  stairs:code(stairs),reverse:code(reverse),up:code(up),down:code(down),lift:code(lift),liftDown:code(liftDown),streetWalk:code(streetWalk),
  unpaidRegistration:freeze({edge:unpaidWalk.id,metres:unpaidWalk.metres,chord,residual:chord-unpaidWalk.metres,straightSurveyFit:false}),
  terminalRoute:freeze(example(scope.localWalk.map(id=>id.slice(6)))),
  levels:freeze(Object.fromEntries(Object.entries(data.levels).map(([k,p])=>[k,freeze(p)])))});
}
export function southRoute(from,to,{paidOnly=false,stepFree=false}={}){
 if(!nodes.has(from)||!nodes.has(to))return null;
 const todo=[{at:from,cost:0,path:[]}],visited=new Set();
 while(todo.length>0){
  todo.sort((a,b)=>a.cost-b.cost);
  const q=todo.shift();
  if(q.at===to)return q.path;
  if(visited.has(q.at))continue;
  visited.add(q.at);
  for(const e of adjacency.get(q.at)){
   if(visited.has(e.to)||paidOnly&&locks.includes(e.mode)||stepFree&&steps.includes(e.mode))continue;
   const weight=e.mode===5?2.8:e.metres!==null?e.metres/1.4:e.risers!==null?Math.abs(e.risers)*.34:.45;
   todo.push({at:e.to,cost:q.cost+weight,path:[...q.path,e]});
  }
 }
 return null;
}
export const SOUTH_FEED=freeze({source:data.source,version:data.feed,checksum:data.zipSHA256,counts:freeze(data.counts)});
export const southNode=id=>nodes.get(id)??null;
export const southPath=id=>byId.get(id)??null;
