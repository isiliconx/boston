import test from 'node:test';
import assert from 'node:assert/strict';
import {drawingSize} from '../src/drawing-size.js';
// The production bundle inlines this gallery table at build time.
globalThis.PREVIEW_ASSETS={};
const {Viewfinder}=await import('../src/photo.js');
delete globalThis.PREVIEW_ASSETS;

test('A photo is independent of adaptive speed and never exceeds its quality budget',()=>{
 for(const [quality,limit] of [['low',790000],['medium',1900000],['high',3300000]]){
  for(const [w,h] of [[390,844],[844,390],[1366,768],[5120,1440],[3840,2160],[1080,2400]]){
   for(const density of [.85,1,1.5,2,3.5]){
    const shot=drawingSize(w,h,density,quality,.39,true);
    assert.deepEqual(shot,drawingSize(w,h,density,quality,1,true));
    assert.ok(shot.width*shot.height<=limit);
    assert.ok(Math.abs(shot.width/h-shot.height*w/(h*h))<(1+w/h)/h);
    for(const scale of [.39,.61,.88,1]){
     const preview=drawingSize(w,h,density,quality,scale);
     assert.ok(shot.width>=preview.width&&shot.height>=preview.height);
    }
   }
  }
 }
});

test('Shutter borrows one render and restores the moving preview before the next draw',()=>{
 const requests=[];
 const world={canvas:{width:610,height:366},frameSize:s=>drawingSize(1000,600,1,'medium',.61,s),
   resize(shutter=false){
    requests.push(shutter);
    const {width,height}=this.frameSize(shutter);Object.assign(this.canvas,{width,height});
   }};
 const g={world,dirty:false},photo=new Viewfinder(g);
 assert.equal(photo.beforeDraw(),false);assert.deepEqual(requests,[]);
 photo.pending=true;
 assert.equal(photo.beforeDraw(),true);assert.equal(g.dirty,true);
 assert.equal(world.canvas.width,1360);
 photo.pending=false;
 assert.equal(photo.beforeDraw(),true);assert.deepEqual(requests,[true,false]);
 assert.deepEqual(world.canvas,{width:610,height:366});
 assert.equal(photo.beforeDraw(),false);assert.deepEqual(requests,[true,false]);
 // Leaving the run altogether must not resize the next train's canvas.
 photo.pending=true;photo.beforeDraw();photo.close(true);
 assert.equal(photo.restore,false);
});
