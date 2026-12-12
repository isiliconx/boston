import test from 'node:test';
import assert from 'node:assert/strict';
import {bridgeTower} from '../src/bridge-tower.js';
import {BRIDGE_CURB} from '../src/bridge-profile.js';
import {BoxGeometry,Vector3} from 'three';

const cube=new BoxGeometry();
function tower(sign){
 const parts=[],materials={};
 for(const n of ['granite','mould','lip','metal','window','bar','ledge'])materials[n]=n;
 const b={
  box(mat,x,y,d,w,h,l,a=0,geom=cube){
   assert.ok(mat&&[x,y,d,w,h,l,a].every(Number.isFinite)&&Math.min(w,h,l)>0);
   parts.push({mat,x,y,d,w,h,l,a,geom});
  },
  beam(mat,a,c,w,h=w){
   const len=Math.hypot(...a.map((n,i)=>n-c[i]));
   assert.ok(len>.008&&Math.min(w,h)>0);
   b.box(mat,(a[0]+c[0])*.5,(a[1]+c[1])*.5,(a[2]+c[2])*.5,w,len,h);
  }
 };
 bridgeTower(b,materials,sign*16.40,0,sign);
 return parts;
}

test('Both Longfellow river faces have finite granite forms, road clearance, four-sided reveals and a rounded dome',()=>{
 for(const sign of [-1,1]){
  const pieces=tower(sign);
  const glazed=pieces.filter(x=>x.mat==='window');
  assert.equal(glazed.length,8);
  assert.equal(pieces.filter(x=>x.mat==='metal').length,12);
  const crown=pieces.find(p=>p.geom.type==='LatheGeometry'&&p.y>11.99&&p.y<12.04);
  assert.ok(crown.geom.parameters.segments>=16);
  let apex=-Infinity,count=0,nearest=Infinity;
  for(const p of pieces){
   const pos=p.geom.getAttribute('position');
   count+=(p.geom.index?.count??pos.count)/3;
   for(let i=0;i<pos.count;i++){
    const q=new Vector3().fromBufferAttribute(pos,i);
    const x=p.x+q.x*p.w*Math.cos(p.a)+q.z*p.l*Math.sin(p.a);
    const h=p.y+q.y*p.h;
    if(h>-.5)nearest=Math.min(x*sign,nearest);
    if(p.geom.type==='ExtrudeGeometry')assert.ok(x*sign>18);
    apex=Math.max(apex,h);
   }
  }
  assert.ok(apex>14&&apex<15);
  assert.ok(nearest>BRIDGE_CURB,'tower intrusion into road: '+nearest);
  assert.ok(count<8400,'ornament triangle count '+count);
  for(const pane of glazed){
   const plate=pieces.find(p=>p.mat==='metal'&&p.y===pane.y&&p.a===pane.a);
   const delta=(pane.x-plate.x)*Math.sin(pane.a)-(pane.d-plate.d)*Math.cos(pane.a);
   assert.ok(delta-pane.l/2>plate.l/2,'window must not be hidden in iron panel');
  }
 }
});
