import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import network from '../data/network.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import rail from '../data/transit-rail.json' with {type:'json'};
import {createMetricFrame,sectionAt} from '../src/geometry.js';
import {platformNavigation} from '../src/station-navigation.js';
import {openingChoice,arrivalOpening,canLand} from '../src/access-walk.js';
import {transferOptions} from '../src/interchanges.js';
import {makeHallProfile} from '../src/interchange-hall-profile.js';
import {framePair} from '../src/continuous-view.js';
import {spanCameras,drawPaidPlatform} from '../src/paid-platform.js';
import {pairedSpan,centerSign} from '../src/platform-span.js';

const cache=new Map;
function platform(path,id){
 const key=path.id+'/'+id;
 if(cache.has(key))return cache.get(key);
 const frame=createMetricFrame(path,terrain,rail);
 const stop=frame.path.stops.find(st=>st.id===id);
 const nav=platformNavigation({frame,stop,route:path.route,type:sectionAt(frame.path,stop.d).type});
 const result={frame,nav,path:frame.path,stop,route:path.route,landing:{side:stop.side}};
 cache.set(key,result);return result;
}
test('Shared platform is one open depth range even on the return trip',()=>{
 const expected=['70026','70206','71151','70151','71150','70150','70196','70197','70198','70199',
  '70201','70202','70039','70040','70045','70046','70203','70204','70010','70011','70501','70502'];
 const signs=new Set;
 for(const id of expected){
  const route=network.paths.find(p=>p.primary&&p.stops.some(s=>s.id===id));
  const a=platform(route,id);
  const bank=a.nav.portals.filter(q=>q.spanStyle);
  assert.equal(bank.length,1,id);
  const q=bank[0];
  assert.ok(canLand(a.nav,q));
  assert.ok(!a.nav.obstructions.some(b=>b===q.block||b.kind==='entrance'&&b.minX<=q.x&&b.maxX>=q.x&&b.minD<=q.d&&b.maxD>=q.d));
  const options=transferOptions(network,a.path,a.stop,{sourceSide:q.side,islandReady:true});
  const choice=openingChoice(q,options);
  assert.ok(choice,id);
  const b=platform(choice.path,choice.stop.id);
  const r=arrivalOpening(b,a,q,choice);
  const connection={start:q,end:r};
  const profile=makeHallProfile(a,choice,connection),hall={path:profile};
  assert.equal(profile.span?.style,q.spanStyle,id);
  assert.ok(pairedSpan(q,r));assert.equal(pairedSpan(q,q),null);assert.equal(pairedSpan(q,{...r,face:1}),null);
  assert.equal(profile.flights.length,0);assert.equal(profile.yA,profile.yB);
  assert.ok(profile.cutStart>.54&&profile.cutEnd>.54&&profile.limit<11);
  assert.equal(profile.axes(0).dx,0);assert.equal(profile.axes(profile.limit).dx,0);
  const text=centerSign(profile.b,q);
  signs.add(text.lineName);
  if(id==='70026')assert.match(text.direction,/Riverside.*Heath/);
  if(id==='70196')assert.match(text.direction,/Cleveland.*Heath/);
  const pair={start:framePair(a.frame,hall,q),end:framePair(b.frame,hall,r,true)};
  const cam=new T.PerspectiveCamera(71,1.7,.07,820);
  for(const t of [-1.4,0,profile.cutStart,profile.limit*.5,profile.limit-profile.cutEnd,profile.limit+.61]){
   cam.position.set(.22,1.61,-t);cam.rotation.set(.18,-.97,.008,'YXZ');cam.updateMatrixWorld(true);
   const views=spanCameras(cam,pair,false),reverse=spanCameras(views.main,pair,true);
   assert.ok(views.target.position.distanceTo(reverse.target.position)<1e-6);
   assert.ok(cam.position.distanceTo(reverse.hall.position)<1e-6);
   assert.ok(reverse.hall.quaternion.angleTo(cam.quaternion)<1e-6);
   const v=views.cuts[0].distanceToPoint(views.main.position),z=views.cuts[1].distanceToPoint(views.target.position);
   assert.ok(Math.abs(v-(profile.cutStart-t))<1e-6);
   assert.ok(Math.abs(z-(t-profile.limit+profile.cutEnd))<1e-6);
   assert.ok(Math.abs(views.span[0].distanceToPoint(cam.position)+v)<1e-6);
   assert.ok(Math.abs(views.span[1].distanceToPoint(cam.position)+z)<1e-6);
  }
 }
 assert.ok(signs.has('Green Line B')&&signs.has('Green Line C / D')&&signs.has('Green Line D / E'));
});
test('Depth passes preserve the original environment, shadows and plane list even on interrupted draw',()=>{
 const active=new T.Scene,strip=new T.Scene,far=new T.Scene;
 const bg=far.background=new T.Color('red'),middle=strip.background=new T.Color('green');
 const previous=[new T.Plane()];
 const frames={main:1,hall:2,target:3,cuts:[1,3],span:[0,2]};
 for(const fail of [null,1,2,3]){
  const passes=[];
  const renderer={autoClear:false,clippingPlanes:previous,shadowMap:{autoUpdate:true,needsUpdate:true},render(scene,eye){
   passes.push([eye,this.autoClear]);
   if(eye!==1)assert.equal(scene.background,null);
   if(eye===fail)throw Error('interrupted');
  }};
  const render=()=>drawPaidPlatform(renderer,frames,active,strip,far);
  if(fail)assert.throws(render,/interrupted/);
  else{render();assert.deepEqual(passes,[[1,true],[3,false],[2,false]])}
  assert.equal(renderer.autoClear,false);assert.equal(renderer.clippingPlanes,previous);
  assert.equal(far.background,bg);assert.equal(strip.background,middle);
  assert.ok(renderer.shadowMap.autoUpdate&&renderer.shadowMap.needsUpdate);
 }
});

import {createInterchangeHall} from '../src/interchange-hall.js';
import {apronType} from '../src/open-apron.js';
import {approachOpening,enteringOpening} from '../src/access-walk.js';
import {landingChoices} from '../src/transfer-walk.js';
import {openingAxis,openingPoint} from '../src/station-openings.js';

test('Open surface transfers use the platform sky, rail scene and signed landing in both directions',t=>{
 const ids=['70265','70271','70275','70272','70266','70187','70183','70181','70179','70177','70175','70173','70171','70169','70167','70165','70161','70164','70166','70168','70170','70172','70174','70176','70178','70180','70182','70186','70503','70511'];
 const names=new Set(),profiles=new Set();
 for(const id of ids){
  const route=network.paths.find(p=>p.primary&&p.stops.some(s=>s.id===id));
  const a=platform(route,id),choices=transferOptions(network,a.path,a.stop,{sourceSide:a.stop.side,islandReady:true});
  const pair=a.nav.portals.map(q=>[q,openingChoice(q,choices)]).find(([,choice])=>choice?.access==='surface');
  assert.ok(pair,id);
  const [q,choice]=pair;
  assert.ok(canLand(a.nav,q));
  assert.equal(q.apron,true,id);
  const source=platform(choice.path,choice.stop.id);
  const b={...source,landing:landingChoices(source.nav,source.stop.side)[0]};
  const r=arrivalOpening(b,a,q,choice);
  // The Mattapan terminal boarding end has a landing, but no additional
  // gate for going in the non-revenue direction.
  if(!r.run){assert.equal(id,'70275');assert.equal(r.d,b.landing.d);assert.ok(Number.isFinite(r.x));}
  const connection={start:q,end:r};
  const profile=makeHallProfile(a,choice,connection);
  const hall={path:profile};
  const station=a.stop.parentId;
  names.add(station);profiles.add(apronType(station));
  assert.ok(profile.apron,id);
  assert.ok(!profile.span&&!profile.change&&!profile.flights.length,id);
  assert.ok(profile.cutStart>=2&&profile.limit-profile.cutEnd-profile.cutStart>10);
  assert.ok(profile.cutEnd>2||id==='70275');
  const frames={start:framePair(a.frame,hall,q),end:framePair(b.frame,hall,r,true)};
  const cam=new T.PerspectiveCamera(71,1.6,.03,2000);
  for(const t of [0,profile.cutStart,profile.limit*.5,profile.limit-profile.cutEnd,profile.limit]){
   cam.position.set(profile.axes(t).x+.32,1.61,-t);
   cam.rotation.set(-.13,.46,.004,'YXZ');cam.updateMatrixWorld(true);
   const views=spanCameras(cam,frames,false),reverse=spanCameras(views.main,frames,true);
   assert.ok(views.target.position.distanceTo(reverse.target.position)<.00001);
   assert.ok(reverse.hall.quaternion.angleTo(cam.quaternion)<.00001);
   assert.ok(reverse.hall.position.distanceTo(cam.position)<.00001);
  }
  if(station==='place-waban'||station==='place-eliot'){
   assert.equal(apronType(station),'pad');
   const person={outside:true,nav:a.nav,station:a.stop,side:q.side,d:q.d,x:q.x};
   assert.equal(openingAxis(q).fd,0);
   assert.equal(a.nav.canStand(q.d,q.x+q.side*4,{side:q.side,radius:.21}),false);
   assert.ok(!a.nav.portals.some(t=>t.spanStyle));
   const opening=approachOpening({...person,...openingPoint(q,-.5)},q);
   assert.ok(opening?.path.length);
   const before=openingPoint(q,-.04),now={...person,...openingPoint(q,.008)};
   const key={forward:1,right:0},pan=openingAxis(q).yaw;
   assert.equal(enteringOpening(now,before,key,pan)?.q,q);
   assert.equal(enteringOpening(now,before,key,pan+Math.PI*.5),null);
   assert.equal(enteringOpening({...now,...openingPoint(q,.008,1.01)},before,key,pan),null);
   assert.equal(enteringOpening(now,before,key,pan+Math.PI),null);
  }
 }
 assert.deepEqual([...profiles].sort(),['busway','fenced','glx','island','pad','path']);
 assert.equal(names.size,17);
 t.diagnostic(ids.length+' directional links / '+names.size+' stops');
});
test('No standalone sky, portal frame or unlit straight view at a connected transfer',()=>{
 for(const id of ['place-waban','place-eliot','place-brkhl','place-bvmnl','place-fenwy','place-butlr','place-matt','place-mdftf','place-rsmnl']){
  const from={stop:{parentId:id,name:id},path:{route:'Green-D',direction:0,headsign:'Riverside'}};
  const option={...from,access:'surface',path:{route:'Green-D',direction:1,headsign:'Union Square'}};
  const q={width:2.4,height:2.44,run:{length:2.2,n:0,rise:0},face:0};
  const hall=createInterchangeHall({from,option,connection:{start:q,end:q},quality:'low'});
  try{
   hall.scene.updateMatrixWorld(true);
   assert.equal(hall.scene.background,null);
   const up=new T.Vector3(0,1,0),down=up.clone().negate();
   const eye=hall.pose(.5,0).position;
   const ray=d=>new T.Raycaster(eye,d,0,11).intersectObjects(hall.scene.children,true);
   if(['place-fenwy','place-brkhl','place-bvmnl'].includes(id))assert.ok(ray(up).some(v=>v.distance>2.3));
   else assert.ok(!ray(up).length,id);
   const ground=ray(down)[0];
   assert.ok(ground&&Math.abs(ground.distance-1.61)<.055,id);
   assert.equal(hall.scene.children.filter(o=>o.isDirectionalLight).length,1);
   assert.ok(!hall.scene.children.some(o=>o.material?.isShaderMaterial));
  }finally{hall.dispose()}
 }
});
test('An interrupted sky and city pass does not leak scene visibility or clipping',()=>{
 const main=new T.Scene(),hall=new T.Scene(),far=new T.Scene(),camera=new T.PerspectiveCamera();
 const hidden=new T.Group(),rail=new T.Group(),city=new T.Group(),lamp=new T.HemisphereLight();
 const color=main.background=new T.Color(0xbbccdd);
 hidden.visible=false;city.userData.cityGround=true;
 main.add(city,hidden,rail,lamp);
 const cut=new T.Plane(),destination=camera.clone();
 destination.position.set(37,2,-92);
 const old=[cut];
 let calls=0;
 const renderer={autoClear:false,clippingPlanes:old,shadowMap:{autoUpdate:true,needsUpdate:true},render(scene,eye){
  if(++calls!==2)return;
  assert.equal(scene,main);assert.equal(eye,destination);
  assert.equal(scene.background,null);assert.ok(!rail.visible&&!hidden.visible&&city.visible&&lamp.visible);
  throw Error('interrupted');
 }};
 const state={main:camera,hall:camera,target:destination,cuts:[cut,cut],span:[cut,cut],horizon:cut};
 assert.throws(()=>drawPaidPlatform(renderer,state,main,hall,far),/interrupted/);
 assert.equal(calls,2);
 assert.equal(main.background,color);assert.ok(rail.visible&&lamp.visible&&city.visible&&!hidden.visible);
 assert.equal(renderer.clippingPlanes,old);assert.equal(renderer.autoClear,false);
 assert.ok(renderer.shadowMap.needsUpdate&&renderer.shadowMap.autoUpdate);
});
