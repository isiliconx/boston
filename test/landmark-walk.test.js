import {test} from 'node:test';
import assert from 'node:assert/strict';
import network from '../data/network.json' with {type:'json'};
import {stationVisits} from '../src/station-visits.js';
import {visitProfile} from '../src/visit-profile.js';
import {landingOf,streetProfile,metres,segmentAt} from '../src/landmark-paths.js';
import {startStreet,toggleStreet,reverseStreet,streetMotion,streetPose,streetGuide} from '../src/landmark-motion.js';
import {district as common} from '../src/landmark-common.js';
import {district as state} from '../src/landmark-state.js';
import {district as copley} from '../src/landmark-copley.js';
import {district as wharf} from '../src/landmark-wharf.js';

const districts={common,copley,state,wharf};
const sides=new Map();
const expected={common:['70075','70076','70196','70197','70198','70199','70200'],copley:['70154'],state:['70022','70023','70041','70042'],wharf:['70043','70044']};
for(const path of network.paths)for(const stop of path.stops)for(const o of stationVisits(path,stop)){
 const site=landingOf(o);
 if(site&&!sides.has(stop.id)){
  const p=visitProfile(o),q=streetProfile(o,p,districts[site.id]);
  sides.set(stop.id,{id:site.id,q,p,o});
 }
}
const near=(a,b,eps=1e-7)=>assert(Math.abs(a-b)<eps,a+' ≠ '+b);
const first=id=>sides.get(expected[id][0]);
function walk({q,p,o},guided=true,x=0){
 const s={hall:{streetProfile:q,length:p.length},step:p.length,x,atGate:true,from:{path:o.path},itinerary:guided};
 startStreet(s,guided);
 return s;
}
function runner(s,fps=30){
 let pan=0,tilt=0,prev=null;
 const q=s.hall.streetProfile;
 const stats={distance:0,eye:0,turn:0,duration:0};
 const frame=(input={})=>{
  if(Object.hasOwn(input,'pan'))pan=input.pan;
  const a=streetMotion(s,{pan,tilt,dt:1/fps,...input});
  stats.distance+=a.displacement;stats.duration+=1/fps;
  if(!s.street)return a;
  const pose=streetPose(q,s.street);
  if(!Number.isFinite(pose.x+pose.s+pose.y))throw Error('Bad walk coordinates');
  if(prev)stats.eye=Math.max(stats.eye,Math.hypot(prev.s-pose.s,prev.x-pose.x,prev.y-pose.y));
  const dt=a.pan-pan;
  stats.turn=Math.max(stats.turn,Math.abs(Math.atan2(Math.sin(dt),Math.cos(dt))));
  prev=pose;pan=a.pan;tilt=a.tilt??tilt;
  return a;
 };
 function until(test,limit=310,input={}){
  for(let i=0;i<limit*fps;i++){
   if(test())return;
   frame(input);
  }
  assert.fail('Walk stuck: '+JSON.stringify({point:s.street?.point,stage:s.street?.stage,arrival:s.street?.arrived,back:s.back}));
 }
 return {frame,until,stats,get pan(){return pan}};
}
test('Only the four two-way public approaches extend beyond the modeled fare gate',()=>{
 assert.equal(sides.size,14);
 for(const [id,stops]of Object.entries(expected)){
  assert.deepEqual([...sides].filter(([,v])=>v.id===id).map(([k])=>k).sort(),stops);
  const {o}=first(id);
  assert.equal(landingOf({...o,threshold:{...o.threshold,exitOnly:true}}),null);
  assert.equal(landingOf({...o,threshold:{...o.threshold,mode:'exit-only'}}),null);
  assert.equal(landingOf({...o,referenceBeyondThreshold:{...o.referenceBeyondThreshold,entryMapped:false}}),null);
  assert.equal(landingOf({...o,entrance:{id:'door-somewhere-else'}}),null);
 }
});
test('All fourteen approaches agree with their fare-lobby elevations, axis, and sourced stair counts',()=>{
 for(const {id,q,p}of sides.values()){
  assert.equal(q.steps,({common:38,copley:44,state:0,wharf:61})[id]);
  near(q.start,p.end);near(q.gate,p.gate-p.end);near(q.end,p.top);
  near(q.level,p.top+q.rise*q.steps);near(q.height,q.at(q.travel).y);
  near(q.at(0).s,0);near(q.at(0).y,0);near(q.at(q.travel).s,q.run);
  assert.equal(q.parts.reduce((total,z)=>total+z.count,0),q.steps);
  for(let i=1;i<q.parts.length;i++){
   const a=q.parts[i-1],b=q.parts[i];
   near(a.s1,b.s0);near(a.y1,b.y0);near(a.d1,b.d0);
  }
  for(const x of [-.34,0,.34]){
   const a=streetPose(q,{stage:'entry',d:q.travel,x});
   const b=streetPose(q,{stage:'outside',point:q.local(x,0),ground:0});
   near(a.x,b.x);near(a.s,b.s);near(a.y,b.y);
   const t=q.home(q.local(x,1.043));near(t.x,x);near(t.s,1.043);
  }
 }
});
test('The Copley iron headhouse and its lower stair meet on a right-hand quarter-turn',()=>{
 const {q}=first('copley'),{turn}=q;
 assert(turn);near(q.heading(turn.before),0);near(q.heading(turn.after),-Math.PI*.5);
 const a=q.place(0,turn.before),b=q.place(0,turn.after);
 near(b.x-a.x,turn.radius);near(b.s-a.s,turn.radius);
 near(q.place(0,q.heel).s,b.s);
});
for(const id of Object.keys(districts)){
 test(id+': walking forward and backward crosses the same sill and returns to the hall, including the bend',()=>{
  const a=first(id),s=walk(a,false),r=runner(s);
  r.until(()=>s.street.stage==='outside',45,{forward:1});
  near(r.pan,a.q.heading(a.q.heel));
  near(s.street.d,a.q.travel);r.frame({forward:1});r.frame({forward:1});
  const f=a.q.home(s.street.point);
  near(f.x,0,1e-5);assert(f.s>.084&&f.s<.12);
  r.until(()=>!s.street,46,{forward:-1});
  near(s.x,0,1e-5);near(s.step,s.hall.length);assert(s.back);
  assert(r.stats.eye<.071,'Manual step too large: '+r.stats.eye);
 });
 test(id+': all side paths connect back to the public entrance; no water, lawn or building shortcuts',()=>{
  const {q}=first(id),g=q.graph;
  for(const p of g.nodes){
   const trail=g.plan(p,[0,0]);let v=p;
   for(const to of trail){
    const n=Math.ceil(metres(v,to)*1.7);
    for(let j=0;j<n;j++){
     const point=segmentAt(v,to,j/n);
     assert(g.nearest(point).score<1e-6,'Path outside authored walk: '+point);
    }
    v=to;
   }
   assert(metres(v,[0,0])<.005,'Disconnected path: '+p);
  }
  for(const stop of g.stops)assert(stop.index>=0&&g.nearest(stop.at).score<=0);
 });
 test(id+': a guide can be paused, abandoned and reversed between sights without jumping',()=>{
  const a=first(id),s=walk(a),r=runner(s);
  r.until(()=>s.street.arrived===0);
  assert(streetGuide(s,r.pan).here);toggleStreet(s);assert(!s.auto);
  const point=s.street.point;
  for(let n=0;n<14;n++)r.frame();
  near(metres(s.street.point,point),0);
  toggleStreet(s);r.until(()=>s.street.target===1&&s.street.trail?.length>0);
  for(let n=0;n<34;n++)r.frame();
  reverseStreet(s);
  for(let n=0;n<38;n++)r.frame();
  reverseStreet(s);r.until(()=>s.street.arrived===1);
  r.frame({right:.7});assert(!s.auto&&!s.itinerary);
  reverseStreet(s);r.until(()=>!s.street);assert(s.back);
  assert(r.stats.eye<.074,'Large eye displacement: '+r.stats.eye);
 });
 test(id+': guided from the correct station side and back at 20, 30 and 60 Hz',()=>{
  for(const [platform,a] of sides)if(a.id===id)for(const hz of [20,30,60]){
   const s=walk(a),w=runner(s,hz),seen=new Set();
   w.until(()=>{if(s.street.arrived>=0)seen.add(s.street.arrived);return !s.auto;},410);
   assert.equal(seen.size,a.q.graph.stops.length,platform+' incomplete stops');
   assert.equal(s.street.arrived,a.q.graph.stops.length-1);
   near(w.stats.distance,a.q.travel+a.q.graph.total,.011);
   reverseStreet(s);w.until(()=>!s.street,410);
   assert(s.back);near(s.step,s.hall.length);
   assert(w.stats.eye*hz<2.03,platform+' stride '+w.stats.eye);
   assert(w.stats.turn*hz<3.68,platform+' view slew '+w.stats.turn);
  }
 });
}
