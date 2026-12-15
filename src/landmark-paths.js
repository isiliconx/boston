import {compileStreetNavigation} from './street-navigation.js';
import source from '../data/station-visits.json' with {type:'json'};

// Only double-mapped public doors. Station visits still finish at the gate.
// The visitor may continue on the independently modeled street side.
export const LANDINGS=Object.freeze({
 'door-pktrm-tremontw':{id:'common',label:'Boston Common',line:'Park Street · Exit 1',street:'Park Street',flights:[19,19],head:8.52,width:2.49,run:.296,lip:1.77},
 'door-coecl-bpl':{id:'copley',label:'Copley Square',line:'Copley · Boylston St',street:'Boylston Street',flights:[14,15,15],head:5.48,width:2.29,run:.297,lip:.53},
 'door-state-devonshire':{id:'state',label:'Old State House',line:'State · Exit 1',street:'Devonshire Street',flights:[],head:0,width:1.154,run:.30,lip:0},
 'door-aqucl-atlantic':{id:'wharf',label:'Long Wharf',line:'Aquarium · Waterfront',street:'Atlantic Avenue',flights:[20,21,20],head:9.85,width:1.64,run:.295,lip:3.61}
});
export function landingOf(option){
 const door=option?.entrance?.id,r=option?.referenceBeyondThreshold;
 return r?.entryMapped&&!option?.threshold?.exitOnly&&option?.threshold?.mode==='fare-gate'&&Object.hasOwn(LANDINGS,door)?LANDINGS[door]:null;
}
const walkByDistrict=new WeakMap();
function pedestrianNavigation(district){
 const land=district.navigation;
 if(!land)return null;
 if(!walkByDistrict.has(district)){
  walkByDistrict.set(district,compileStreetNavigation(typeof land==='function'?land():land));
 }
 return walkByDistrict.get(district);
}
export function streetProfile(option,profile,district){
 const def=landingOf(option);
 if(!def||def.id!==district?.id)return null;
 const edges=option.referenceBeyondThreshold.portalPathIds.map(id=>source.edges[id]);
 const steps=edges.reduce((total,e)=>total+(e[4]||0),0);
 if(steps!==def.flights.reduce((n,q)=>n+q,0)||edges.some(e=>![1,2].includes(e[2])))return null;
 const gate=profile.gate-profile.end,start=profile.end,rise=.171,parts=[];
 let turn=null;
 let m=0,s=0,y=0;
 function add(run,count=0){
  const h=count*rise,length=Math.hypot(run,h);
  parts.push({s0:s,s1:s+run,d0:m,d1:m+length,y0:y,y1:y+h,count,length});
  m+=length;s+=run;y+=h;
 }
 const flat=edges[0][3];
 add(gate+flat);
 for(const [i,n]of def.flights.entries()){
  if(def.id==='copley'&&i===2){
   // A person approaching the final stair turns right around a tiled
   // landing. The radius is reconstructed, not a surveyed measurement.
   const radius=2.12,length=radius*Math.PI*.5;
   turn={radius,before:start+s,after:start+s+length};
   add(length);
  }else if(i)add(1.76);
  add(n*def.run,n);
 }
 if(steps)add(def.lip);
 const a=parts[0].s1;
 const outLen=Math.hypot(...district.out);
 const out=district.out.map(v=>v/outLen),right=[-out[1],out[0]];
 const yaw=Math.atan2(out[0],-out[1]);
 const at=d=>{
  const p=parts.find(q=>q.d1>=d)??parts.at(-1);
  const f=clamp((d-p.d0)/p.length);
  return {y:p.y0+(p.y1-p.y0)*f,s:p.s0+(p.s1-p.s0)*f,stairs:!!p.count};
 };
 const home=d=>({x:dot(d,right),s:dot(d,out)});
 const local=(x,z)=>[x*right[0]+z*out[0],x*right[1]+z*out[1]];
 const heading=s=>!turn?0:-clamp((s-turn.before)/turn.radius,0,Math.PI/2);
 const place=(x,s)=>{
  if(!turn||s<=turn.before)return {x,s};
  const phi=-heading(s),r=turn.radius-x;
  return {x:turn.radius-r*Math.cos(phi)+Math.max(0,s-turn.after),s:turn.before+r*Math.sin(phi)};
 };
 const origin=place(0,start+s);
 const streetYaw=yaw+heading(start+s);
 return {def,steps,start,parts,rise,flat,gate,first:a,at,yaw,streetYaw,heading,place,origin,turn,local,home,right,out,district,
   travel:m,run:s,height:y,level:profile.top+y,heel:start+s,end:profile.top,
   graph:streetGraph(district),navigation:pedestrianNavigation(district)};
}

export const clamp=(v,l=0,r=1)=>Math.max(l,Math.min(r,v));
const dot=(p,v)=>p[0]*v[0]+p[1]*v[1];
export const metres=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
export const segmentAt=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
function project(x,a,b){
 const q=[b[0]-a[0],b[1]-a[1]],l=dot(q,q);
 const t=l===0?0:clamp(dot([x[0]-a[0],x[1]-a[1]],q)/l);
 const p=segmentAt(a,b,t);
 return {t,p,d:metres(p,x)};
}
export function streetGraph(district){
 const {route,width=1.65,paths=[]}=district;
 const edges=[],nodes=[],edgesAt=[];
 const addNode=p=>{
  const i=nodes.findIndex(q=>metres(q,p)<.001);
  if(i>=0)return i;
  nodes.push(p);edgesAt.push([]);return nodes.length-1;
 };
 const connect=(a,b)=>{
  if(a===b)return;
  const w=metres(nodes[a],nodes[b]);edgesAt[a].push([b,w]);edgesAt[b].push([a,w]);
 };
 const layers=[{points:route,width},...paths.map(p=>Array.isArray(p)?{points:p,width}:p)];
 const metric=[0];
 for(const [k,path]of layers.entries())for(let i=1;i<path.points.length;i++){
  const a=path.points[i-1],b=path.points[i],length=metres(a,b),u=addNode(a),v=addNode(b);
  if(k===0)metric.push(metric.at(-1)+length);
  if(!length)continue;
  const e={a,b,length,u,v,r:path.width??width,main:k===0,first:metric[i-1]??0};
  edges.push(e);connect(u,v);
 }
 // Paths ending on the middle of another promenade, not only at a vertex,
 // are valid junctions. Follow the actual projection, not a diagonal shortcut.
 for(const [k,path]of layers.entries())if(k)for(const x of [path.points[0],path.points.at(-1)]){
  const u=addNode(x);let closest=null;
  for(const e of edges)if(e.u!==u&&e.v!==u){
   const q=project(x,e.a,e.b);
   if(q.d<e.r+.24&&(!closest||closest.d>q.d))closest={...q,e};
  }
  if(closest){
   const v=addNode(closest.p);
   connect(u,v);connect(v,closest.e.u);connect(v,closest.e.v);
  }
 }
 function nearest(x,main=false){
  let best=null;
  for(const e of edges){
   if(main&&!e.main)continue;
   const q=project(x,e.a,e.b);
   const score=q.d-(main?0:e.r);
   if(!best||score<best.score)best={e,...q,score,at:e.first+q.t*e.length};
  }
  return best;
 }
 function limit(p){
  const n=nearest(p);
  return !n||n.d<=n.e.r?p:segmentAt(n.p,p,n.e.r/n.d);
 }
 function plan(from,to){
  const f=nearest(from),b=nearest(to);
  if(!f||!b)return [];
  if(f.e===b.e)return [to];
  const n=nodes.length,dist=Array(n).fill(Infinity),prev=Array(n).fill(-1),seen=new Set();
  for(const v of [f.e.u,f.e.v])dist[v]=metres(nodes[v],f.p);
  while(seen.size<n){
   let at=-1,d=Infinity;
   for(let j=0;j<n;j++)if(!seen.has(j)&&dist[j]<d){d=dist[j];at=j}
   if(at===-1)break;
   seen.add(at);
   for(const [j,l]of edgesAt[at])if(dist[j]>d+l){dist[j]=d+l;prev[j]=at}
  }
  let best=-1,cost=Infinity;
  for(const v of [b.e.u,b.e.v]){
   const d=dist[v]+metres(nodes[v],b.p);
   if(d<cost){best=v;cost=d}
  }
  if(best<0)return [];
  const path=[b.p,to];
  for(let i=best;i!==-1;i=prev[i])path.unshift(nodes[i]);
  path.unshift(f.p);
  return path.filter((x,i)=>metres(x,i?path[i-1]:from)>.002);
 }
 let scan=0;
 const stops=district.stops.map(s=>{
  const i=route.findIndex((q,i)=>i>=scan&&metres(q,s.at)<.01);
  if(i>=0)scan=i;
  return {...s,index:i,atMetres:i<0?nearest(s.at,true).at:metric[i]};
 });
 return {edges,nodes,metric,stops,nearest,limit,plan,total:metric.at(-1)};
}
