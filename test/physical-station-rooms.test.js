import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import network from '../data/network.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import {createMetricFrame,sectionAt} from '../src/geometry.js';
import {platformNavigation} from '../src/station-navigation.js';
import {stationVisits} from '../src/station-visits.js';
import {visitProfile} from '../src/visit-profile.js';
import {platformBasis} from '../src/continuous-view.js';
import {wantsPhysicalRoom,roomBounds,installPhysicalRoom} from '../src/physical-station-rooms.js';

const cases=['Red-3-0','Red-3-1'].flatMap(path=>{
 const frame=createMetricFrame(network.paths.find(p=>p.id===path),terrain,alignment);
 const stop=frame.path.stops.find(p=>p.name==='Central');
 const nav=platformNavigation({route:'Red',stop,frame,type:sectionAt(frame.path,stop.d).type});
 return nav.portals.filter(q=>wantsPhysicalRoom(frame,q)).map(q=>{
  const o=stationVisits(frame.path,stop).find(v=>v.id===q.options[0]);
  return {frame,stop,nav,q,p:visitProfile(o,{start:q})};
 });
});
test('Central native exit rooms do not overlap, include all mapped fare rooms, retain source level',()=>{
 assert.deepEqual(cases.map(({q})=>q.key).sort(),['062','063','064','065','066','067'].map(id=>'gate/cntsq-'+id));
 for(let i=0;i<cases.length;i++){
  const {frame,q,p}=cases[i],here=roomBounds(frame,q,p);
  assert(q.face===0&&q.run.n===0&&Math.abs(p.floor(q.run.length))<.0001);
  for(const peer of cases.slice(i+1)){
   const there=roomBounds(peer.frame,peer.q,peer.p);
   const distance=Math.hypot(...here.map(([lo,hi],i)=>Math.max(0,there[i][0]-hi,lo-there[i][1])));
   assert(distance>1.50,JSON.stringify({room:q.key,peer:peer.q.key,distance}));
  }
 }
});
test('Native rooms share one ordinary mesh depth pass and restore disposal ownership',()=>{
 const {frame,q,p}=cases[0],source=new T.Scene(),active=new T.Scene(),profile=p;
 const object=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());
 const sun=new T.DirectionalLight(),bulb=new T.PointLight();
 source.add(sun,bulb,object);
 let disposed=0;
 const state={connection:{start:q},hall:{scene:source,profile,dispose(){
  assert.equal(object.parent,source);assert.equal(bulb.parent,source);disposed++;
 }}};
 const mount=installPhysicalRoom(active,frame,state);
 assert.equal(mount.root.parent,active);assert.equal(object.parent,mount.root);
 assert.equal(bulb.parent,mount.root);assert.equal(sun.parent,source);
 const anchor=new T.Vector3(0,1.61,-q.run.length);
 assert(object.localToWorld(anchor.clone()).distanceTo(anchor.applyMatrix4(platformBasis(frame,q)))<.0002);
 assert.equal(mount.root.children.filter(p=>p.isMesh).length,1);
 mount.dispose();assert.equal(active.children.length,0);assert.equal(disposed,1);
});
