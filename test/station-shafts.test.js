import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import network from '../data/network.json' with {type:'json'};
import terrain from '../data/city-terrain.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import {createMetricFrame,sectionAt} from '../src/geometry.js';
import {platformNavigation} from '../src/station-navigation.js';
import {openingPoint} from '../src/station-openings.js';
import {runningRailGaugeCenter} from '../src/rail-detail.js';
import {RailScene} from '../src/railworks.js';
import {cutTerrainShafts,surfaceShaftTiles,platformShafts} from '../src/station-shafts.js';

const sketch=()=>new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
 getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:()=>({width:120}),
 createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}})},
 {get:(r,k)=>r[k]??(()=>{})});
function select(id,stopId,key,side){
 const native=network.paths.find(p=>p.id===id),frame=createMetricFrame(native,terrain,alignment);
 const path=frame.path,stop=path.stops.find(s=>s.id===stopId),type=sectionAt(path,stop.d).type;
 const nav=platformNavigation({route:path.route,frame,stop,type,direction:path.direction,headsign:path.headsign});
 const q=nav.portals.find(p=>p.key===key&&p.side===side);
 assert.ok(q?.run&&q.run.rise<-.6,'test fixture should have an actual descending flight');
 return {frame,path,stop,type,q};
}
const drop=new T.Vector3(0,-1,0);
function down(scene,frame,d,x,high=3){
 return new T.Raycaster(frame.point(d,x,high),drop,.0001,8).intersectObject(scene,true);
}
test('Government Center integrated RailScene clears all stair treads and lower landing, retaining rails and ballast',t=>{
 const old=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>sketch()})};
 t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
 const {frame,path,q,stop,type}=select('Green-B-812-0','70202','berth/70039',-1);
 const r=q.run,scene=new T.Scene(),rail=new RailScene(scene,path,frame,'low');
 t.after(()=>rail.dispose());
 // Materialized station and neighboring sections, exactly the pieces
 // that RailScene renders from the approach and under the stair mouth.
 for(const c of rail.chunks)if(c.b>q.d-13&&c.a<q.d+13)rail.build(c);
 scene.updateMatrixWorld(true);
 const bed=hit=>hit.object.material.name==='tunnel drainage concrete';
 const alongside=(s,x)=>{const pt=openingPoint(q,s,x);return down(scene,frame,pt.d,pt.x)};
 for(let i=0;i<r.n;i++){
   const s=r.lead+(r.length-r.lead)*(i+.5)/r.n,pt=openingPoint(q,s);
   const shot=down(scene,frame,pt.d,pt.x,q.y+.028);
   const tread=q.y+r.rise*(i+1)/r.n;
   assert.ok(shot.length);
   assert.ok(Math.abs(shot[0].point.y-frame.point(pt.d).y-tread)<.07,'a hidden slab cannot be above tread '+(i+1));
   assert.ok(!shot.some(h=>bed(h)&&h.point.y>frame.point(pt.d).y+tread),'no continuous track-base slice across this tread');
 }
 const pocket=openingPoint(q,r.length+.49);
 const lower=down(scene,frame,pocket.d,pocket.x,q.y-.025);
 assert.ok(lower.length,'the lower landing has modeled geometry');
 assert.ok(!lower.some(h=>bed(h)&&h.point.y>frame.point(pocket.d).y+q.y+r.rise),'no near-level concrete rail base in the lower bay');
 assert.ok(alongside(-1,0).some(bed),'the approach still carries rail formation');
 const gauge=down(scene,frame,q.d,runningRailGaugeCenter);
 assert.ok(gauge.some(h=>h.object.material.name==='running rail crown'||h.object.material.name==='rail web'));
 assert.ok(gauge.some(h=>h.object.material.name==='tunnel ballast'||h.object.material.name==='poured track slab'));
 const cuts=platformShafts(path,frame,stop,type);
 assert.ok(cuts.some(c=>c.kind==='lower landing'));
});

test('shaft cuts coarse sloped outdoor terrain only in touched world tiles and retain tread-side paving',()=>{
 const {frame,path,q}=select('Red-3-0','70105','gate/brntn-078',-1),size=96;
 const scene=new T.Group(),tiles=surfaceShaftTiles(path,frame,size);
 assert.ok(tiles.size>=1&&tiles.size<60);
 const start=openingPoint(q,q.run.length-.48),above=frame.point(start.d,start.x,-.699),
  ix=Math.floor(above.x/size),iz=Math.floor(above.z/size),key=ix+','+iz;
 const shafts=tiles.get(key);
 assert.ok(shafts?.length);
 const slab=new T.PlaneGeometry(size,size,2,2).rotateX(-Math.PI/2).translate(size*.5,above.y,size*.5);
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide}),original=new T.Mesh(slab,mat);
 original.position.set(ix*size,0,iz*size);scene.add(original);scene.updateMatrixWorld(true);
 assert.ok(down(scene,frame,start.d,start.x).length,'the city grid previously crossed the shaft');
 const cut=cutTerrainShafts(slab,shafts);
 assert.ok(cut&&cut!==slab);
 const newScene=new T.Group(),mesh=new T.Mesh(cut,mat);
 mesh.position.copy(original.position);newScene.add(mesh);newScene.updateMatrixWorld(true);
 assert.equal(down(newScene,frame,start.d,start.x).length,0);
 const railAdjacent=openingPoint(q,q.run.length-.48,q.width*.5+.65);
 assert.ok(down(newScene,frame,railAdjacent.d,railAdjacent.x).length,'steady ground outside shaft untouched');
 const handoff=cutTerrainShafts(slab,surfaceShaftTiles(path,frame,size).get(key));
 assert.deepEqual(handoff.attributes.position.array,cut.attributes.position.array,'fresh or handed-off tiles use identical cuts');
 handoff.dispose();cut.dispose();slab.dispose();mat.dispose();
});
