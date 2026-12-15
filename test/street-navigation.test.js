import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileStreetNavigation,streetRect} from '../src/street-navigation.js';
import {streetGraph,metres,segmentAt} from '../src/landmark-paths.js';
import {streetMotion,reverseStreet} from '../src/landmark-motion.js';
import {district as common} from '../src/landmark-common.js';
import {district as copley} from '../src/landmark-copley.js';
import {district as state} from '../src/landmark-state.js';
import {district as wharf} from '../src/landmark-wharf.js';

const yaw=23.2*Math.PI/180;
const xy=([u,v])=>[Math.cos(yaw)*u+Math.sin(yaw)*v,-Math.sin(yaw)*u+Math.cos(yaw)*v];
const cases=[
 [common,[-27,-39],[-56,-43],[4,-46],[-14,-46],6],
 [copley,xy([129,70]),xy([144,66]),xy([142,34]),xy([148,25]),13],
 [state,[11.27,2.98],[13,-2],[0,-2],[-1.3,6],3],
 [wharf,[108,-8],[109,-24],[303,-62.5],[333,-61],10]
];
function feet(navigation,graph,from) {
 return {
  hall:{streetProfile:{navigation,graph,district:{floor:()=>0},local:(x,z)=>[x,z],
   heading:()=>0,home:([x,s])=>({x,s}),def:{width:0,head:0},streetYaw:Math.PI}},
  street:{stage:'outside',point:from,age:0,ground:0,meters:0,arrived:-1,target:0},auto:false
 };
}
for(const [district,from,to,before,blocked,beyond] of cases) {
 const graph=streetGraph(district),nav=compileStreetNavigation(district.navigation());
 test(district.id+': manual character walks freely outside the old route',()=>{
  assert(graph.nearest(to).score>beyond);
  const direction=to.map((v,i)=>(v-from[i])/metres(from,to));const steps=Math.ceil(metres(from,to)*30/1.61);
  const s=feet(nav,graph,from),dt=metres(from,to)/steps/1.61;
  for(let i=0;i<steps;i++)streetMotion(s,{dt,right:direction[0],forward:direction[1],pan:0});
  assert(metres(s.street.point,to)<.015,JSON.stringify(s.street.point));
  assert.equal(s.auto,false);
 });
 test(district.id+': real fountain, seawall, building or fence blocks travel',()=>{
  assert(nav.passable(before));
  assert(!nav.passable(blocked));
  const end=nav.move(before,blocked);
  assert(nav.passable(end));
  assert(metres(end,blocked)>1);
 });
 test(district.id+': off-itinerary player can ask the guide to go back to the entrance',()=>{
  const s=feet(nav,graph,to);
  reverseStreet(s);let pan=Math.PI,dt=1/30;
  for(let i=0;i<450/dt&&s.street.stage==='outside';i++){
   const step=streetMotion(s,{pan,dt});
   pan=step.pan;
   assert(nav.passable(s.street.point),JSON.stringify(s.street.point));
  }
  assert.equal(s.street.stage,'entry');
  assert.deepEqual(s.street.point,[0,0]);
 });
 test(district.id+': original tour centerline stays on the walkable world support',()=>{
  for(const {a,b,main} of graph.edges)if(main)
   for(let i=0;i<=Math.ceil(metres(a,b)*2);i++){
    const p=segmentAt(a,b,i/Math.ceil(metres(a,b)*2));
    assert(nav.passable(p),JSON.stringify(p));
   }
 });
}
test('Swept pedestrian circle slides without traversing a narrow railing during a long frame',()=>{
 const nav=compileStreetNavigation({surfaces:[streetRect(0,0,16,16)],barriers:[[[6,2],[6,12]]]});
 const p=nav.move([5,2.5],[9,10]);
 assert(nav.passable(p));
 assert(p[0]<5.68 && p[1]>8.4);
 assert(!nav.clear([5,2.5],[9,10]));
 const path=nav.route(p,[9,10]);assert(path.length>=2);
 assert.deepEqual(path.at(-1),[9,10]);
 assert(path.every((q,i)=>nav.clear(path[i-1]??p,q)));
});
