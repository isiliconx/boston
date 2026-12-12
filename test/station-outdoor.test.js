import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {createFrame,sectionAt} from '../src/geometry.js';
import {createStation,platformNavigation} from '../src/station.js';

const network=JSON.parse(fs.readFileSync(new URL('../data/network.json',import.meta.url)));
const noop=()=>{};
const context=()=>new Proxy({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createRadialGradient:()=>({addColorStop:noop}),
  createLinearGradient:()=>({addColorStop:noop}),
  measureText:()=>({width:120})
},{get:(obj,k)=>obj[k]??noop});
function position(frame,d,x,y){
  const f=frame(d);
  return new T.Vector3(x,y,0).applyQuaternion(f.quaternion).add(f.position);
}
function fixture(route,name,quality){
  const path=network.paths.find(x=>x.route===route&&x.stops.some(y=>y.name===name));
  const stop=path.stops.find(s=>s.name===name),frame=createFrame(path),type=sectionAt(path,stop.d).type;
  const o={route,stop,frame,type,quality,direction:path.direction,headsign:path.headsign};
  const station=createStation(o);
  station.group.updateMatrixWorld(true);
  return {station,nav:platformNavigation(o),frame};
}

test('exposed poured decks preserve navigation and bound their structure shadows',t=>{
  // CPU-only mesh validation, not a canvas/image or performance test.
  const old=globalThis.document;
  globalThis.document={createElement:()=>{const c=context();return {width:0,height:0,getContext:()=>c}}};
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
  let rays=0,fences=0;
  for(const [route,name,quality] of [
    ['Orange','Assembly','high'],['Orange','Assembly','low'],['Orange','Oak Grove','medium'],
    // Side-platform drains reference both edges, unlike the island pair.
    ['Red','Charles/MGH','medium'],['Red','Charles/MGH','high'],['Red','Charles/MGH','low'],['Green-E','Lechmere','low'],['Mattapan','Ashmont','low'],
    ['Red','Kendall/MIT','low']
  ]){
    const {station,nav,frame}=fixture(route,name,quality);
    const {group}=station,casters=group.children.filter(m=>m.castShadow);
    const inside=group.userData.station.type==='tunnel';
    assert.equal(casters.length,['Assembly','Charles/MGH'].includes(name)&&quality==='high'?1:0);
    const deck=group.children.find(m=>m.material?.name==='Exposed platform cast surface');
    assert.equal(Boolean(deck),!inside);
    if(deck)assert.ok(deck.geometry.index.count>200);
    for(const side of nav.sides){
      for(let n=0;n<12;n++){
        const d=nav.start+.43+(nav.length-.86)*n/11;
        const info=nav.sample(d,side);
        const walk=nav.clamp(d,(info.edge+info.back)*.5,{side,radius:.22});
        assert.ok(walk?.y!=null,name+' clamped walking point');
        const f=frame(walk.d), to=new T.Vector3(0,-1,0).applyQuaternion(f.quaternion);
        const from=position(frame,walk.d,walk.x,walk.y+.16);
        const hit=new T.Raycaster(from,to,.001,.232).intersectObject(group,true)[0];
        assert.ok(hit&&Math.abs(hit.distance-.16)<.023,name+' rendered walking height');
        rays++;
      }
    }
    if(name==='Assembly'){
      // Top rail's instanced extent projected back into each end's track frame.
      const rail=group.children.find(m=>m.isInstancedMesh&&m.material?.color?.getHexString()==='65716e');
      assert.ok(rail&&rail.count===2);
      for(let i=0;i<rail.count;i++){
        const M=new T.Matrix4();rail.getMatrixAt(i,M);
        const center=new T.Vector3().setFromMatrixPosition(M).applyMatrix4(rail.matrixWorld);
        const d=i===0?nav.start:nav.end, inward=i===0?-1:1, f=frame(d);
        const local=center.sub(f.position).applyQuaternion(f.quaternion.clone().invert());
        assert.ok(local.z*inward<-.066,'barrier sits outside walkable interval');
        assert.ok(nav.sample(d,nav.preferredSide).width>2.9);
        fences++;
      }
    }
    station.dispose();
  }
  t.diagnostic(`${rays} rendered walking-height rays, ${fences} end barriers, selective canopy shadow count`);
});
