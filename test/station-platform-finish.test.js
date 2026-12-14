import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {maker} from '../src/station-geometry.js';
import {createFrame,sectionAt} from '../src/geometry.js';
import {platformNavigation} from '../src/station.js';
import {platformSpecs} from '../src/station-navigation.js';
import {platformHalfLength,profile} from '../src/station-profiles.js';
import {drainSites,kendallProfile,kendallBays} from '../src/station-platform-finish.js';

const network=JSON.parse(readFileSync(new URL('../data/network.json',import.meta.url)));

test('flush drainage placements stay on the slab and away from entry outlines',()=>{
 let sites=0,sides=new Set(),stations=new Set();
 for(const path of network.paths){
  const stop=path.stops.find(o=>o.name==='Aquarium'||o.name==='Kendall/MIT');
  if(!stop)continue;
  const frame=createFrame(path),type=sectionAt(path,stop.d).type;
  const nav=platformNavigation({route:path.route,stop,type,frame});
  const b={frameAt:frame,portals:nav.portals};
  const kind=stop.name==='Aquarium'?'aquarium':'kendall';
  for(const key of [...nav.sides,'opposite']){
   const sample=(d)=>nav.sample(d,key);
   if(!sample(stop.d)?.inBounds)continue;
   const side=sample(stop.d).side;
   const deck={side,back:d=>sample(d).back,edge:d=>sample(d).edge};
   const chosen=drainSites(b,deck,nav.start,nav.end,kind);
   assert.deepEqual(chosen,drainSites(b,deck,nav.start,nav.end,kind),'deterministic');
   for(const drain of chosen){
    const q=sample(drain.d);
    assert(q.inBounds&&Math.abs(q.edge-drain.x)>1.9);
    assert(Math.abs(q.back-drain.x)>drain.width*.5+.028);
    assert(drain.d-nav.start>3&&nav.end-drain.d>1.2);
    assert(!b.portals.some(o=>o.side===side&&[o.block,o.mouth].some(a=>a&&a.minD-.88<drain.d&&drain.d<a.maxD+.88)));
    sites++;sides.add(side);stations.add(kind);
   }
  }
 }
 assert(sites>=30);assert.deepEqual(new Set(stations),new Set(['kendall','aquarium']));
 assert.deepEqual(new Set(sides),new Set([-1,1]));
});

test('short segments and already occupied wall bays do not gain drains',()=>{
 const make=(width,portal)=>({frameAt:()=>({spacing:4.35}),portals:portal?
  [{side:1,mouth:{minD:0,maxD:15},block:{minD:0,maxD:21}}]:[]});
 const narrow={edge:()=>0,back:()=>1.9,side:1};
 const open={...narrow,back:()=>4};
 assert.deepEqual(drainSites(make(1.9,false),narrow,0,90,'kendall'),[]);
 assert.deepEqual(drainSites(make(4,false),open,0,5,'kendall'),[]);
 assert.deepEqual(drainSites(make(4,true),open,0,14,'kendall'),[]);
});

test('dense platform packing preserves hardware geometry, finish and shadow state',()=>{
 const frame=d=>({position:new T.Vector3(.18*d,0,-d),quaternion:new T.Quaternion(),spacing:4.2});
 const mat=new T.MeshStandardMaterial({color:0x9f8a7d,roughness:.55});
 mat.userData.stationRoofCaster=true;
 const setup=pack=>{
  const b=maker(frame,new T.Vector3());
  if(pack)b.compactFixtures();
  b.box(mat,2.4,1.36,2.1,.34,.16,.29,.28);
  b.cyl(mat,2.78,1.31,2.1,.205,.37);
  b.rod(mat,[2.63,.95,2.19],[2.74,1.22,2.19],.046);
  return b.finalize();
 };
 const a=setup(false),b=setup(true);
 const vertices=group=>{
  const res=[],matrix=new T.Matrix4(),v=new T.Vector3();
  for(const mesh of group.children){
   assert.equal(mesh.material,mat);
   assert.equal(mesh.castShadow,false);
   assert.equal(mesh.receiveShadow,true);
   const {position,uv}=mesh.geometry.attributes;
   for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
    if(mesh.isInstancedMesh)mesh.getMatrixAt(i,matrix);else matrix.identity();
    for(let j=0;j<position.count;j++){
     v.fromBufferAttribute(position,j).applyMatrix4(matrix);
     res.push([...v.toArray().map(x=>x.toFixed(5)),uv.getX(j),uv.getY(j)].join('/'));
    }
   }
  }
  return res.sort();
 };
 assert.equal(a.group.children.length,2);
 assert.equal(b.group.children.length,1);
 assert.deepEqual(vertices(a.group),vertices(b.group));
 a.dispose();b.dispose();mat.dispose();
});

test('Kendall haunches return to the piers, clear both rail envelopes and leave the clipped conduit intact',()=>{
 const ids=new Set();
 for(const path of network.paths){
  const stop=path.stops.find(s=>s.name==='Kendall/MIT');if(!stop)continue;
  const frame=createFrame(path),p=profile('Red',stop,'tunnel',path.direction,path.headsign);
  const half=platformHalfLength('Red',stop),bays=kendallBays(-half,half);
  const {platforms}=platformSpecs(frame,stop.d,1.61,stop.side,p,'Red');
  assert(Math.abs(bays.lo+bays.hi)<1e-7);
  assert(bays.lo<0&&bays.hi<half-5&&bays.pitch>3.8&&bays.pitch<4.6);
  assert(bays.jamb*2>1.865&&bays.pitch-bays.jamb*2>1.8,'poster cases and openings need separate bays');
  ids.add(stop.id);
  for(const deck of platforms)for(const quality of ['low','medium','high']){
   const row=kendallProfile(deck,p.roof,1.22,quality);
   for(let dz=-half;dz<=half;dz+=4.3){
    const z=stop.d+dz,s=frame(z).spacing??4.35,center=deck.opposite?-s:0;
    assert(s*.5-.31>1.68,'poster case projects inside rail envelope');
    const point=row.map(fn=>fn(z,s));
    assert(Math.abs(point.at(-1)[0]+s*.5-deck.side*.208)<1e-5);
    for(let j=1;j<point.length;j++){
     const [a,b]=point[j-1],[c,d]=point[j];
     assert((a-c)*deck.side>0);
     for(let k=0;k<=8;k++){
      const x=a+(c-a)*k/8,y=b+(d-b)*k/8;
      assert(y>3.54&&y<p.roof-.1);
      if(Math.abs(x-center)<1.68)assert(y>4.18,'roof intrudes into rail envelope');
      const wall=Math.abs(deck.back(z,s)-x);
      assert(Math.hypot(wall-.641,y-(p.roof-.85))>.120,'hanger band clips the concrete');
     }
    }
   }
  }
 }
 assert.deepEqual([...ids].sort(),['70071','70072']);
});
