import {test} from 'node:test';
import assert from 'node:assert/strict';
import {composeDepthSections} from '../src/public-outdoor-seam.js';
test('two sections share the same eye, depth target, sky, and restored GL state',()=>{
 const records=[],target={depth:'shared depth'};
 const eye={},near={background:'city sky',fog:'real fog',environment:'HDR',environmentIntensity:.6};
 const staged={background:'fake sky',fog:'local fog',environment:'unused',environmentIntensity:1.4};
 const renderer={clippingPlanes:['original'],autoClear:true,localClippingEnabled:false,
  shadowMap:{autoUpdate:true,needsUpdate:true},
  render(scene,camera){records.push({target,scene,eye:camera,clear:this.autoClear,planes:[...this.clippingPlanes],bg:scene.background,fog:scene.fog,local:this.localClippingEnabled})}};
 let released=false;
 composeDepthSections(renderer,eye,near,staged,{fromPlanes:[1],toPlanes:[2],before(){
  renderer.localClippingEnabled=true;return ()=>released=true;
 }});
 assert.deepEqual(records.map(x=>x.target),[target,target]);
 assert.deepEqual(records.map(x=>x.eye),[eye,eye]);
 assert.deepEqual(records.map(x=>x.bg),['city sky',null]);
 assert.deepEqual(records.map(x=>x.clear),[true,false]);
 assert.deepEqual(records.map(x=>x.fog),['real fog','real fog']);
 assert.deepEqual(renderer.clippingPlanes,['original']);
 assert.equal(renderer.localClippingEnabled,false);
 assert.equal(renderer.autoClear,true);
 assert.deepEqual(renderer.shadowMap,{autoUpdate:true,needsUpdate:true});
 assert.equal(staged.fog,'local fog');
 assert.equal(staged.background,'fake sky');
 assert.equal(released,true);
});
test('render exception cannot leak geometric clip or stage state',()=>{
 const renderer={clippingPlanes:[],autoClear:false,localClippingEnabled:false,shadowMap:{autoUpdate:true,needsUpdate:true},
  render(){throw Error('context')}};
 const staged={background:'fog',environmentIntensity:.98},near={environmentIntensity:.62};
 let restore=0;
 assert.throws(()=>composeDepthSections(renderer,{},near,staged,{fromPlanes:[1],toPlanes:[2],before(){return ()=>restore++}}),/context/);
 assert.equal(restore,1);
 assert.equal(renderer.autoClear,false);
 assert.equal(staged.background,'fog');
 assert.equal(staged.environmentIntensity,.98);
 assert.deepEqual(renderer.clippingPlanes,[]);
});
