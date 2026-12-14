import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {district} from '../src/landmark-copley.js';
import {layby,roadAxis} from '../src/landmark-copley-curb.js';
import {streetGraph,metres} from '../src/landmark-paths.js';
import {windSlopes,windTexture} from '../src/harbor-wind.js';

test('both independent harbor slope fields have no seam colour, saturation or wind bias',()=>{
 const w=windSlopes();
 assert.deepEqual(w,windSlopes());
 let moment=0;
 for(let c=0;c<4;c++){
  const s=w.filter((_,i)=>i%4===c);
  const avg=s.reduce((a,b)=>a+b,0)/s.length;
  const deviation=Math.sqrt(s.reduce((a,b)=>a+(b-avg)**2,0)/s.length);
  assert.ok(Math.abs(avg-127.5)<1&&deviation>14&&deviation<84);
  assert.ok(s.filter(v=>!v||v===255).length<s.length*.04);
  if(c===0)for(let i=0;i<s.length;i++)moment+=(s[i]-127.5)*(w[i*4+2]-127.5);
 }
 assert.ok(Math.abs(moment)*4/w.length<590);
 const m=windTexture(T);
 assert.equal(m.wrapS,T.RepeatWrapping);assert.equal(m.wrapT,T.RepeatWrapping);
 assert.equal(m.minFilter,T.LinearMipmapLinearFilter);assert.equal(m.generateMipmaps,true);
 m.dispose();
});

test('Dartmouth curb vehicles are wholly on asphalt, outside every walk, approach and crossing',t=>{
 const graph=streetGraph(district),a=23.2*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 const loc=(u,v)=>[c*u+s*v,-s*u+c*v];
 let nearest=Infinity,hits=0;
 for(const [i,car] of layby.entries()){
  const ca=Math.cos(car.angle),sa=Math.sin(car.angle);
  const go=(x,z)=>[car.u+x*ca+z*sa,car.v-x*sa+z*ca];
  for(const p of layby.slice(i+1))assert.ok(Math.hypot(p.u-car.u,p.v-car.v)>5.76);
  for(let m=-15;m<=15;m++)for(const sign of [-1,1]){
   const [u,v]=go(m*2.31*car.scale/15,sign*1.1);
   const x=loc(u,v);
   assert.ok(Math.abs(u-roadAxis(v))<6.63);
   assert.ok(v>13.5&&!(v>75.27&&v<102.82));
   assert.ok(district.floor(...x)<-.1);
   for(const e of graph.edges){
    const mix=Math.max(0,Math.min(1,((x[0]-e.a[0])*(e.b[0]-e.a[0])+(x[1]-e.a[1])*(e.b[1]-e.a[1]))/e.length**2));
    nearest=Math.min(nearest,metres(x,e.a.map((q,j)=>q+(e.b[j]-q)*mix))-e.r);
    hits++;
   }
  }
 }
 assert.ok(nearest>.45,'nearest walk '+nearest);
 t.diagnostic(hits+' swept curb / path comparisons, narrowest margin '+nearest.toFixed(2)+' m');
});


test('the harbor mirror redraws with the clock paused for time, weather and focal edits',async()=>{
 const {harborMirrorCache}=await import('../src/harbor-wind.js');
 const {PerspectiveCamera,Vector3}=await import('three');
 const cam=new PerspectiveCamera(66,1.78,.05,2000),sun=new Vector3(.34,.75,-.32);
 const draw=harborMirrorCache('medium');
 assert.equal(draw(cam,14,sun,0,'clear'),true);
 assert.equal(draw(cam,14.1,sun,0,'clear'),false);
 assert.equal(draw(cam,14.2,sun,0,'clear'),true);
 sun.set(.57,-.24,-.38);
 assert.equal(draw(cam,14.2,sun,.92,'clear'),true);
 assert.equal(draw(cam,14.2,sun,.92,'clear'),false);
 assert.equal(draw(cam,14.2,sun,.92,'clouds'),true);
 cam.setFocalLength(50);
 assert.equal(draw(cam,14.2,sun,.92,'clouds'),true);
 assert.equal(draw(cam,14.2,sun,.92,'clouds'),false);
 cam.rotateY(.05);
 assert.equal(draw(cam,14.2,sun,.92,'clouds'),true);
 cam.position.z=.28;
 assert.equal(draw(cam,14.2,sun,.92,'clouds'),true);
 assert.equal(draw(cam,14.15,sun,.92,'clouds'),true);
});
