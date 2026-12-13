import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BoxGeometry,Mesh,MeshBasicMaterial,Scene} from 'three';
import {createFareOutlook,fareOutlookFrame,fareOutlookLayout,lechmereOutlookSpans} from '../src/farehall-outlook.js';
import {visitProfile} from '../src/visit-profile.js';
import {stationVisits} from '../src/station-visits.js';

const read=n=>JSON.parse(readFileSync(new URL('../data/'+n+'.json',import.meta.url),'utf8'));
const n=read('network'),world=read('city-world');
const data={...world,terrain:read('city-terrain'),ground:new Uint8Array(readFileSync(new URL('../assets/city/ground.pack',import.meta.url))).buffer};
const cases=new Map(),paid=[];
for(const p of n.paths)for(const s of p.stops)for(const option of stationVisits(p,s)){
 const profile=visitProfile(option),spec={profile,option,data};
 if(!profile.paid||profile.glass)cases.set(option.id,spec);
 else if(paid.length<4)paid.push(spec);
}
const intersects=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
const bounds=points=>points.reduce(([x,z,X,Z],[a,b])=>[Math.min(x,a),Math.min(z,b),Math.max(X,a),Math.max(Z,b)],[Infinity,Infinity,-Infinity,-Infinity]);
const pads=(b,w)=>[b[0]-w,b[1]-w,b[2]+w,b[3]+w];

test('official entrance is the gate and the final approach points towards local -Z',()=>{
 const a={lat:42.36,lon:-71.08},b={lat:42.3601,lon:-71.08};
 const option={entrance:b,steps:[{from:a,to:b},{from:b,to:b}]};
 const frame=fareOutlookFrame({gate:15,top:3,paid:false},option);
 assert.ok(frame);
 assert.ok(Math.abs(frame.axis[0])<1e-6&&frame.axis[1]<-.99);
 assert.deepEqual(frame.toLocal(...Object.values(frame.entrance)),[0,-15]);
 const roundTrip=frame.toLocal(...frame.toWorld(3.5,-28));assert.ok(Math.abs(roundTrip[0]-3.5)<1e-8&&Math.abs(roundTrip[1]+28)<1e-8);
 assert.equal(fareOutlookFrame({gate:15,top:3,paid:false},{entrance:b,steps:[{from:b,to:b}]}),null);
});
test('all eligible survey snapshots have bounded scenery with the entire modeled access envelope clear',()=>{
 assert.ok(cases.size>=95);
 for(const spec of cases.values()){
  const layout=fareOutlookLayout(spec);
  assert.ok(layout,spec.option.id);
  assert.ok(layout.houses.length<=35&&layout.trees.length<=26&&layout.roads.length<=135);
  for(const {b,base,height,known} of layout.houses){
   assert.ok(!intersects(pads(b,.8),layout.core),spec.option.id);
   assert.ok(Number.isFinite(base)&&height>=3.2&&height<=126&&(known===0||known===1));
  }
  for(const {a,b,width} of layout.roads){
   assert.ok(!intersects(pads(bounds([a,b]),width*.54+.75),layout.core),spec.option.id);
  }
  const spans=lechmereOutlookSpans(layout,spec.profile,spec.option);
  if(spec.profile.id==='lech'){
   assert.ok(spans.length>=4&&spans.length<=32);
   assert.ok(spans.some(span=>span.overCore));
   const bottom=Math.max(spec.profile.top+8.38,...spans.map(span=>span.clearance));
   for(const {a,b,pier,overCore,clearance} of spans){
    assert.equal(overCore,intersects(pads(bounds([a,b]),6.38),layout.core));
    assert.ok(bottom>=clearance);
    if(pier){
     const [x,z]=[(a[0]+b[0])*.5,(a[1]+b[1])*.5];
     assert.ok(!intersects([x-5.15,z-5.15,x+5.15,z+5.15],layout.core));
    }
   }
  }else assert.equal(spans.length,0);
  for(const [x,z,h,,y,r] of layout.trees){
   const keep=Math.max(r*1.75,h*.27);
   assert.ok(Number.isFinite(y)&&!intersects([x-keep,z-keep,x+keep,z+keep],layout.core),spec.option.id);
  }
 }
 for(const r of paid)assert.equal(fareOutlookLayout(r),null);
});
test('quality and scene ownership are bounded; disposal never removes outside objects',()=>{
 const fenway=[...cases.values()].find(c=>c.option.station==='Fenway'),scene=new Scene();
 const unrelated=new Mesh(new BoxGeometry(),new MeshBasicMaterial()),counts={other:0,outlook:0};
 scene.add(unrelated);
 unrelated.material.addEventListener('dispose',()=>counts.other++);
 assert.equal(createFareOutlook({...fenway,scene,data:null}),null);
 const low=createFareOutlook({...fenway,scene,quality:'low'});
 assert.ok(low);
 assert.ok(low.stats.polygons<=24&&low.stats.roads>0&&low.stats.roads<=74&&low.stats.trees<=14&&low.stats.drawBatches<=5);
 for(const child of low.group.children)child.geometry.addEventListener('dispose',()=>counts.outlook++);
 low.update({night:1,wet:.75});
 low.dispose();low.dispose();low.update();
 assert.equal(low.group.parent,null);assert.equal(counts.outlook,low.stats.drawBatches);assert.equal(counts.other,0);
 assert.equal(unrelated.parent,scene);
 unrelated.geometry.dispose();unrelated.material.dispose();
});

test('retiring a visit during local imagery decode prevents late atlas writes',async()=>{
 const example=[...cases.values()].find(spec=>spec.option.station==='Union Square'&&fareOutlookLayout(spec)?.trees.length===0);
 assert.ok(example);
 const oldDocument=globalThis.document,oldDecoder=globalThis.createImageBitmap;
 let draws=0,closed=0;
 const pending=[];
 globalThis.document={createElement(){return {getContext:()=>({drawImage(){draws++}})}}};
 globalThis.createImageBitmap=()=>new Promise(resolve=>pending.push(resolve));
 try{
  const backdrop=createFareOutlook({...example,scene:new Scene()});
  assert.ok(backdrop&&pending.length>0&&pending.length<=4);
  backdrop.dispose();
  for(const resolve of pending)resolve({width:224,height:224,close(){closed++}});
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(closed,pending.length);
  assert.equal(draws,0);
  assert.equal(backdrop.stats.orthoTiles,0);
 }finally{
  if(oldDocument===undefined)delete globalThis.document;else globalThis.document=oldDocument;
  if(oldDecoder===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=oldDecoder;
 }
});
