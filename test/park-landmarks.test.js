import {openingPoint} from '../src/station-openings.js';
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
  const nav=platformNavigation(options),red=path.route==='Red';
  const station=createStation(options),{group}=station,parts=group.children.filter(c=>c.material?.userData?.parkWayfinding);
  group.updateMatrixWorld(true);
  const boards=group.children.filter(c=>c.material?.userData?.stationOpening);
  const mark=(x,y,d)=>new T.Vector3(x,y,0).applyQuaternion(frame(d).quaternion).add(frame(d).position);
  assert.ok(nav.portals.length>=2&&nav.portals.some(x=>x.label.line===(red?'Green':'Red')));
  assert.equal(boards.length,nav.portals.length);
  const check=nav.portals.some(q=>q.kind==='steps');
  if(red)assert(check,'step-free-only access is not a substitute for the Red stairs');
  for(const q of nav.portals){
   const board=boards.find(p=>p.material.userData.stationOpening.key===q.key&&p.material.userData.stationOpening.side===q.side);
   assert(board,id+' has a printed direction at '+q.key);
   const data=board.material.userData.stationOpening;
   assert.equal(data.sign,q.sign);assert(data.title&&data.dest);
   assert.equal(data.line,q.label.line);
   const point=openingPoint(q,-.107),height=q.y+q.height+.028+(q.width+.126)*.5*210/896;
   const front=mark(point.x,height,point.d);
   assert(meshInstances(board).some(p=>p.distanceTo(front)<.002),id+' sign aligns with traversable entrance');
   assert(board.count>=2,'side-mounted repeater or perpendicular blade');
   let visible=false;
   for(const shift of [-1.35,-1.01,-.76,-.55,-.35])for(const inset of [0,-.22,.22]){
    if(visible)break;
    const pt=openingPoint(q,shift,inset);
    if(!nav.canStand(pt.d,pt.x,{radius:.205,side:q.side}))continue;
    const eye=mark(pt.x,q.y+1.61,pt.d),delta=front.clone().sub(eye);
    const ray=new T.Raycaster(eye,delta.clone().normalize(),.002,delta.length()+.025);
    const first=ray.intersectObject(group,true)[0];
    if(first?.object===board)visible=true;
   }
   assert(visible,id+' clear eye-level view of '+q.key+' on deck '+q.side);
  }
  assert.ok(group.children.some(x=>x.material?.userData?.parkHeritage===(red?'red':'green')));
  assert.ok(group.children.some(x=>x.material?.userData?.platformDisplay?.opposite===false),'existing live/timetable display retained');
  if(red)assert.deepEqual(parts.filter(p=>p.material.userData.category==='rail-direction')
   .map(p=>p.material.userData.destination).sort(),['ALEWIFE','ASHMONT / BRAINTREE']);
  station.dispose();
 }
});
