import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createFrame} from '../src/geometry.js';
import {createStation,platformNavigation,platformHalfLength} from '../src/station.js';
import {parkRedEdgeSigns} from '../src/station-park.js';
import {platformSpecs} from '../src/station-navigation.js';
import {gaugeEnvelope,profile} from '../src/station-profiles.js';

const {paths}=JSON.parse(readFileSync(new URL('../data/network.json',import.meta.url)));
const byId=id=>paths.find(p=>p.id===id);
const park=p=>p.stops.find(s=>s.parentId==='place-pktrm');
const near=(a,b,tolerance=.001)=>assert.ok(Math.abs(a-b)<tolerance,`${a} != ${b}`);
const ctx=()=>new Proxy({
 createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
 createRadialGradient:()=>({addColorStop(){}}),
 createLinearGradient:()=>({addColorStop(){}}),
 measureText:()=>({width:120}),
},{get:(target,key)=>target[key]??(()=>{})});
const setDocument=t=>{
 const old=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>ctx()})};
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
};
function meshInstances(mesh){
 const m=new T.Matrix4();
 return Array.from({length:mesh.count},(_,i)=>{
   mesh.getMatrixAt(i,m);
   return new T.Vector3().setFromMatrixPosition(m).applyMatrix4(mesh.matrixWorld);
 });
}

test('Park Street lower-level directions track the physical near and far rail, not the chosen branch',()=>{
 for(const id of ['Red-3-0','Red-3-1','Red-1-0','Red-1-1']){
  const path=byId(id),stop=park(path),frame=createFrame(path),type='tunnel';
  const p=profile('Red',stop,type),env=gaugeEnvelope('Red'),{platforms}=platformSpecs(frame,stop.d,env.edge,stop.side,p,'Red');
  for(const d of [stop.d-30,stop.d,stop.d+40])for(const deck of platforms){
   const s=frame.spacing(d),a=deck.edge(d,s),b=deck.back(d,s),signs=parkRedEdgeSigns(deck,d,s,path.direction);
   assert.equal(signs.length,deck.inside?2:1);
   assert.equal(signs[0].direction,deck.opposite?1-path.direction:path.direction);
   near(signs[0].x-deck.side*(signs[0].w*.5+.16),a);
   if(deck.inside){assert.equal(signs[1].direction,1-path.direction);near(signs[1].x+deck.side*(signs[1].w*.5+.16),b);}
   for(const s of signs)assert.ok(s.x-s.w*.5>Math.min(a,b)&&s.x+s.w*.5<Math.max(a,b));
  }
 }
});

test('Park Street hanging wayfinding follows the exact modeled stair mouths in both layers',t=>{
 setDocument(t);
 for(const id of ['Red-3-0','Red-1-1','Green-B-812-0','Green-C-832-0','Green-D-855-1','Green-E-C1-1']){
  const path=byId(id),stop=park(path),frame=createFrame(path);
  const options={route:path.route,type:'tunnel',frame,stop,headsign:path.headsign,direction:path.direction};
  const nav=platformNavigation(options),stairs=nav.obstructions.filter(o=>o.kind==='stair enclosure');
  assert.ok(stairs.length>0);
  const red=path.route==='Red',expected=red?'GREEN LINE':'RED LINE',height=gaugeEnvelope(path.route).height;
  const station=createStation(options),{group}=station,parts=group.children.filter(c=>c.material?.userData?.parkWayfinding);
  group.updateMatrixWorld(true);
  const mouth=parts.find(p=>p.material.userData.category==='stair-mouth');
  const hints=parts.find(p=>p.material.userData.category==='stair-approach');
  assert.equal(mouth.material.userData.line,expected);
  assert.equal(mouth.material.userData.arrow,red?'straight':'down');
  assert.equal(mouth.count,stairs.length*2);
  assert.equal(hints.count,stairs.length*2);
  assert.equal(hints.material.userData.line,expected);
  const half=platformHalfLength(path.route,stop),stairD=stop.d-half+half*2*.67;
  const mark=(x,y,d)=>new T.Vector3(x,y,0).applyQuaternion(frame(d).quaternion).add(frame(d).position);
  const mouthPoints=meshInstances(mouth),guidePoints=meshInstances(hints);
  for(const o of stairs){
   const x=(o.minX+o.maxX)*.5;
   for(const change of [-.038,.038]){
    const exact=mark(x,height+2.73,stairD-.43+change);
    assert.ok(mouthPoints.some(q=>q.distanceTo(exact)<.002),id+' sign is above its navigation stair');
   }
   for(const side of [-1,1]){
    const exact=mark(x,height+2.88,stairD+side*(8.4+.038));
    assert.ok(guidePoints.some(q=>q.distanceTo(exact)<.002));
   }
   const front=mark(x,height+2.73,stairD-.468);
   let visible=false;
   for(const shift of [-6,-4.2,-2.6,-1.8])for(const inset of [-.84,-.47,0,.47,.84]){
    const d=stairD+shift,q=nav.sample(d,o.side),xx=x+inset;
    if(visible||!nav.canStand(d,xx,{radius:.23,side:o.side}))continue;
    const eye=mark(xx,q.floor+1.61,d),delta=front.clone().sub(eye);
    const r=new T.Raycaster(eye,delta.clone().normalize(),.002,delta.length()+.025);
    if(r.intersectObject(group,true)[0]?.object===mouth)visible=true;
   }
   assert.ok(visible,id+' has a clear passenger-height view of '+expected+' from the stair approach');
  }
  assert.ok(group.children.some(x=>x.material?.userData?.parkHeritage===(red?'red':'green')));
  assert.ok(group.children.some(x=>x.material?.userData?.platformDisplay?.opposite===false),'existing live/timetable display retained');
  if(red)assert.deepEqual(parts.filter(p=>p.material.userData.category==='rail-direction')
   .map(p=>p.material.userData.destination).sort(),['ALEWIFE','ASHMONT / BRAINTREE']);
  station.dispose();
 }
});
