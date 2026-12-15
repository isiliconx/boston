import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import test from 'node:test';
// In a project test folder no variable is required; override for a
// read-only audit of an adjacent working tree from a different cwd.
const root=process.env.HEADWAY_SOURCE??resolve(dirname(fileURLToPath(import.meta.url)),'..');
const src=async name=>import(pathToFileURL(resolve(root,'src',name+'.js')));
const json=name=>JSON.parse(readFileSync(resolve(root,'data',name+'.json'),'utf8'));
const {createMetricFrame,sectionAt}=await src('geometry');
const {platformNavigation}=await src('station-navigation');
const {makeKendallPlan,doors,kw,ke}=await src('kendall-layout');
const {checkSiteEnter,startSiteWalk,moveKendall,bankLanes,callKendallLift,stepKendallLifts}=await src('kendall-motion');
const net=json('network'),terrain=json('city-terrain'),alignment=json('transit-rail'),world=json('city-world');
function platform(dir){
 const frame=createMetricFrame(net.paths.find(p=>p.id==='Red-3-'+dir),terrain,alignment);
 const stop=frame.path.stops.find(s=>s.parentId==='place-knncl');
 return {frame,stop,nav:platformNavigation({route:'Red',frame,stop,type:sectionAt(frame.path,stop.d).type})};
}
const south=platform(0),north=platform(1);
const make=()=>makeKendallPlan({...south,...world,target:north,terrain});
const dt=1/30,pace=1.48,gate=(plan,id)=>plan.gates.find(g=>g.id===id);
function enter(plan,id) {
 const g=gate(plan,id),s=checkSiteEnter(plan,g.from,g.mouthX,g.threshold,0,.049*g.side);
 assert(s,'Platform apron must be reachable from '+id+' without projecting the player from the map');
 return s;
}
const describe=s=>[s.x.toFixed(3),s.z.toFixed(3),s.y.toFixed(3),s.mode,s.room,s.paid];
function walk(plan,s,waypoints,exitId=null){
 let max=0,finished=null;const seen=new Set([s.mode]),fare=[];
 for(const [x,z] of waypoints){
  for(let i=0;i<5000;i++){
   const dx=x-s.x,dz=z-s.z,d=Math.hypot(dx,dz);
   if(d<.005)break;
   const w=Math.min(1,pace*dt/d),pc=s.gates;
   const next=moveKendall(plan,s,dx*w,dz*w,dt);
   max=Math.max(max,next.traveled);seen.add(s.mode);
   if(s.gates!==pc){assert.equal(s.gates,pc+1);fare.push(s.lastGate.id)}
   if(next.finished){
    finished=next.finished;
    assert.equal(exitId,finished.id,'Unexpected early platform handoff');
    return {max,seen,fare,finished};
   }
   assert(next.traveled>.0004,`Blocked at ${JSON.stringify(describe(s))}, walking to ${x},${z}`);
  }
  assert(Math.hypot(x-s.x,z-s.z)<.009);
 }
 if(exitId)assert.fail('Never reached deck '+exitId+'; stopped at '+JSON.stringify(describe(s)));
 return {max,seen,fare,finished};
}
function lane(plan,id){return bankLanes(gate(plan,id)).findLast(l=>!l.outOnly)}
function lip(plan,id,offset){const g=gate(plan,id);return [g.mouthX,g.threshold+offset*g.side]}
const southBranch=[[2.079,12.46],[2.079,30.06],[2.079,14.30]];
const northBranch=[[-5.16,-9.96],[-5.16,-16.01],[-5.16,-24.38],[-3.146,-24.38],[-3.146,-16.95]];
const crossPts=k=>[[k.w.x,k.w.z+.65],[k.n.x,k.n.z-.65]];
const street=k=>[[2.079,10],...crossPts(k),[-6.2,-11.2]];
function west(plan,id){
 const g=gate(plan,id),x=lane(plan,id).x;
 const z=id==='sm'?12.46:-9.96;
 return [[x,g.threshold+.04*g.side],[x,z],...(id==='sm'?southBranch:northBranch)];
}
function east(plan,id){
 const g=gate(plan,id),x=lane(plan,id).x;
 const z=g.z+1.18*g.side,p=plan.rooms.find(p=>p.id===id+'-stairs'),d=Math.sign(p.to-p.from);
 const foot=p.from-d*.115,turn=(id==='se'?13.8:-14.02),X=(p.x0+p.x1)*.5;
 return [[x,g.threshold+.04*g.side],[x,z],[103.70,z],[104.74,turn],[104.74,foot],[X,foot],[X,p.to+d*.32]];
}
function oppositeLeg(plan,id,path){
 const g=gate(plan,id),l=lane(plan,id);
 // Leave the lower stair flight before turning back under it. Staying
 // on its centreline would legitimately start the ascent again.
 const copy=id==='sm'?[[2.079,14.30],[2.079,30.06],[-.80,30.06],[-.80,12.46],[l.x,12.46]]:path.slice(1).reverse();
 return [...copy,[l.x,g.z-g.side*.77],[l.x,g.threshold+g.side*.73],lip(plan,id,.73),lip(plan,id,-.36)];
}
test('all four fare checks share a deck height; all outward lanes are reachable',()=>{
 const plan=make();
 assert.equal(plan.gates.length,4);
 assert(Math.max(...plan.gates.map(q=>q.y))-Math.min(...plan.gates.map(q=>q.y))<.012);
 for(const g of plan.gates){
  for(const l of bankLanes(g)){
   const s=enter(plan,g.id);
   const moves=walk(plan,s,[[l.x,g.threshold+g.side*.04],[l.x,g.z+g.side*1.05]]);
   assert.deepEqual(moves.fare,[g.out],g.id+' gate lane '+l.index);
   assert.equal(s.paid,null);
  }
 }
});
for(const [name,k] of [['west zebra crossing',kw],['east zebra crossing',ke]]){
 for(const [from,to] of [['sm','nm'],['nm','sm']])test(`Main Street via ${name}: ${from} to ${to} physically changes direction`,()=>{
  const plan=make(),s=enter(plan,from),A=gate(plan,from),B=gate(plan,to);
  const mid=street(k);if(from==='nm')mid.reverse();
  const seen=walk(plan,s,[...west(plan,from),...mid,...oppositeLeg(plan,to,west(plan,to))],B.from);
  assert.deepEqual(seen.fare,[A.out,B.in]);assert(seen.max<.118);
  assert(seen.seen.has('stairs')&&seen.seen.has('street'));
  assert.equal(seen.finished.id,B.from);
 });
}
for(const id of ['se','ne'])test(`Broadway ${id}: fare zone, protected bend and visible stair lead to street`,()=>{
 const plan=make(),s=enter(plan,id),g=gate(plan,id);
 const result=walk(plan,s,east(plan,id));
 assert.deepEqual(result.fare,[g.out]);
 assert(result.seen.has('stairs'));assert.equal(s.mode,'street');
 assert(Math.hypot(s.x-doors[id].x,s.z-doors[id].z)<.45);
 assert(Math.abs(s.y-plan.worldY(s.x,s.z))<.045);assert(result.max<.118);
});
test('lift car carries its own floor; outside cannot call it from another bay',()=>{
 const plan=make();
 for(const lift of plan.lifts){
  const s={x:lift.x,z:lift.z,y:lift.lo,room:lift.cell.id,mode:'lift'};
  assert.equal(callKendallLift(plan,{...s,x:s.x+5}),null);
  assert.equal(callKendallLift(plan,s),lift);
  let was=s.y;for(let i=0;i<1100&&lift.phase!=='open';i++){
   stepKendallLifts(plan,dt,s);
   assert(Math.abs(s.y-was)<=.043);was=s.y;
  }
  assert.equal(lift.phase,'open');assert.equal(lift.door,1);
  assert(Math.abs(s.y-lift.hi)<.013);
 }
});

test('official Kendall Square plaza can be crossed on foot east of the north headhouse',()=>{
 const p=make(),s=startSiteWalk(p,null,12,-10,p.worldY(12,-10));
 const route=[[12,-13.2],[15.8,-17.6],[16.0,-23.0],[15.7,-31.72],[23.44,-37.95],[30.7,-38.26]];
 assert(route.every(([x,z])=>!p.streetSolid(x,z)));
 assert.equal(s.mode,'street');
 const r=walk(p,s,route);
 assert.equal(s.mode,'street');assert.equal(s.gates,0);assert(r.max<.081);
 assert(p.streetSolid(42,-17),'the real building east of the plaza is still solid');
});
