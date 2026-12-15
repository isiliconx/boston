import test from 'node:test';
import assert from 'node:assert/strict';
import net from '../data/network.json' with {type:'json'};
import {transferOptions} from '../src/interchanges.js';
import {makeHallProfile} from '../src/interchange-hall-profile.js';
import {interchangeArchitecture} from '../src/interchange-hall-architecture.js';

const material=new Proxy({},{get:(_,name)=>name});
function options(aStop,bStop){
 return net.paths.filter(p=>p.primary).flatMap(path=>
   path.stops.filter(s=>s.id===aStop).flatMap(stop=>[-1,1].flatMap(sourceSide=>
     transferOptions(net,path,stop,{sourceSide,islandReady:true}).filter(o=>o.stop.id===bStop)
       .map(option=>[{path,stop},option]))));
}
function of(aStop,bStop,extra=()=>true){
 const pair=options(aStop,bStop).find(([a,b])=>extra(b))??[];
 assert.equal(pair.length,2,`No recorded transfer from ${aStop} to ${bStop}`);
 const [from,option]=pair,p=makeHallProfile(from,option);
 return [p,interchangeArchitecture(p,option,material),option];
}
test('painted wall is scoped to State’s long Forest Hills–Blue connector, not every Orange–Blue stair',()=>{
 for(const [a,b] of [['70022','70042'],['70042','70022']]){
  const [p,section]=of(a,b);
  assert.equal(section.kind,'state');
  assert(section.tunnel);
  const {lo,hi}=section.tunnel,mid=(lo+hi)/2;
  assert(hi-lo>2.3);
  assert(p.stairAt(mid)===false);
  assert.equal(section.flatMat(mid),'darkPaver');
  assert(section.layers(mid,section.artSide)[0][1].startsWith('art'));
  assert.notEqual(section.layers(mid,-section.artSide)[0][1],section.layers(mid,section.artSide)[0][1]);
  assert(Math.abs(section.camber(lo,section.artSide,1.18))<.001);
  assert(Math.abs(section.camber(hi,section.artSide,1.18))<.001);
  assert(section.camber(mid,section.artSide,1.18)>.17);
 }
 const [p,section]=of('70022','70041');
 assert(p.change);
 assert(!section.tunnel);
});
test('North and Government Center broaden the interior visually without narrowing either seam or changing walk widths',()=>{
 for(const [a,b,style] of [['70026','70205','north'],['70202','70040','government']]){
  const [p,section]=of(a,b);
  assert.equal(section.kind,style);
  for(const s of [0,p.limit]) {
   assert.equal(section.width(s),p.hallWidth(s));
   assert.equal(section.above(s),p.headroom(s));
  }
  const s=p.limit*.5;
  assert(section.width(s)>p.hallWidth(s)+.44);
  assert(section.above(s)>p.headroom(s)+.70);
  assert.equal(section.lip,'yellowLip');
 }
});
test('Winter Street has a distinct passage finish, and does not gain a visual curb at a seam',()=>{
 const [p,section,option]=of('70075','70020',o=>o.via==='Winter Street Concourse');
 assert.equal(option.access,'passage');
 assert.equal(section.kind,'winter');
 assert.equal(section.soffit(p.limit*.5),'slatSoffit');
 assert.equal(section.flatMat(p.limit*.5),'winterPaver');
 assert.equal(section.scope(0),0);
 assert.equal(section.scope(p.limit),0);
});
test('architecture does not bulge into a real platform-side descending segment',()=>{
 const [from,option]=options('70202','70040')[0];
 const run={length:3.39,lead:.37,rise:-1.71,steps:10};
 const p=makeHallProfile(from,option,{start:{width:2.4,height:2.45,run}});
 assert.equal(p.cutStart,run.length);
 const a=interchangeArchitecture(p,option,material);
 for(const s of [.4,1.8,3.39]){
   assert.equal(a.above(s),p.headroom(s));
   assert.equal(a.width(s),p.hallWidth(s));
 }
 assert(a.width(p.cutStart+2)>p.hallWidth(p.cutStart+2));
});
