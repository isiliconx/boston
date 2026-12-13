import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Mesh,Scene,PointLight} from 'three';
import {RailScene} from '../src/railworks.js';
import {canPrepare,queuePrograms,finishPrograms,passageBatches} from '../src/program-prep.js';

function setup(){
 const scene=new Scene(),sub=new Group(),sun=new PointLight(),a=new Mesh(),b=new Mesh(),outside=new Mesh();
 scene.add(sub,sun,outside);sub.add(a,b);b.visible=false;
 const previous={},target={},cam={},old={program:{},isReady:()=>true};
 const program={program:{},isReady:()=>true};
 const renderer={info:{programs:[old]},target:previous,extensions:{has:id=>id==='KHR_parallel_shader_compile'},
  getRenderTarget(){return this.target},setRenderTarget(t){this.target=t},
  getContext(){return {isContextLost:()=>false,flush:()=>{renderer.flushed=true}}},
  compile(selection,camera,stage){
   assert.equal(stage,scene);assert.equal(camera,cam);assert.equal(this.target,target);
   const meshes=[],lights=[];
   stage.traverseVisible(n=>{if(n.isLight)lights.push(n)});
   selection.traverseVisible(n=>{if(n.isLight)lights.push(n)});
   selection.traverse(n=>meshes.push(n));
   assert.deepEqual(meshes,[a]);assert.deepEqual(lights,[sun]);
   this.info.programs.push(program);
  }
 };
 return {scene,sub,a,b,previous,target,cam,old,program,renderer};
}

test('prep selects actual visible geometry without moving it and restores the framebuffer',()=>{
 const {scene,sub,a,b,previous,target,cam,program,renderer}=setup();
 assert.deepEqual(queuePrograms(renderer,scene,cam,target,sub),[program]);
 assert.equal(renderer.flushed,true);assert.equal(renderer.target,previous);
 assert.equal(a.parent,sub);assert.equal(b.parent,sub);assert.equal(b.visible,false);
});
test('a rejected material cannot leak a render target into the next frame',()=>{
 const {scene,sub,previous,target,cam,renderer}=setup();
 renderer.compile=()=>{throw Error('bad material')};
 assert.throws(()=>queuePrograms(renderer,scene,cam,target,sub),/bad material/);
 assert.equal(renderer.target,previous);
});
test('missing parallel extension and lost contexts leave ordinary rendering alone',()=>{
 for(const lost of [false,true]){
  const {scene,renderer,cam}=setup();
  if(lost)renderer.getContext=()=>({isContextLost:()=>true});
  else renderer.extensions.has=()=>false;
  assert.equal(canPrepare(renderer),false);
  assert.deepEqual(queuePrograms(renderer,scene,cam),[]);
  assert.ok(!renderer.flushed);
 }
});
test('canceling a ride never polls disposed graphics programs',async()=>{
 const records=[];let polls=0,active=true;
 const live={program:{},isReady(){polls++;return false}},disposed={isReady(){throw Error('released')}};
 await finishPrograms([live,disposed],()=>active,(x,n)=>{records.push([x,n]);active=false});
 assert.equal(polls,1);assert.deepEqual(records,[[1,2]]);
});
test('each linked material contributes at most once to the progress indicator',async()=>{
 const records=[];let polls=0;
 const live={program:{},isReady(){polls++;return polls>1}};
 await finishPrograms([live,live],()=>true,(x,n)=>records.push([x,n]));
 assert.equal(polls,2);assert.deepEqual(records,[[0,1],[1,1]]);
});


test('batching queues each passage actor, including ones that first appear on the landing',()=>{
 const root=new Group(),hidden=new Group();hidden.visible=false;
 for(let i=0;i<180;i++)(i%3?root:hidden).add(new Mesh());
 root.add(hidden);
 const warm=passageBatches(root),seen=new Set();let groups=0;
 for(let part;(part=warm());){
  assert.ok(part.length&&part.length<=5);
  for(const mesh of part)seen.add(mesh);
  groups++;
 }
 assert.equal(seen.size,180);assert.equal(groups,36);assert.equal(warm(),null);
 assert.equal(hidden.visible,false);
});

test('detached transfer geometry stages once, is adopted without duplication and is reclaimed',()=>{
 const origin=new Group(),destination=new Group();
 const rail=new RailScene(origin,{stops:[],sections:[],length:800},null,'medium');
 let disposed=0;
 rail.chunks=[[-110,-97],[1,42],[0,20],[26,50],[450,512]].map(([a,b])=>({
  a,b,make:()=>({group:new Group(),dispose(){disposed++}})
 }));
 const first=rail.stageNext(14);
 assert.equal(origin.children.length,1);assert.equal(destination.children.length,0);
 assert.equal(rail.chunks[1].entity.group,first);
 rail.stageNext(14);rail.stageNext(14);
 assert.equal(rail.stageNext(14),null);
 assert.equal(rail.active.size,3);assert.equal(origin.children.length,3);
 rail.attach(destination);
 assert.equal(origin.children.length,0);assert.equal(destination.children.length,3);
 assert.ok(destination.children.includes(first));assert.equal(disposed,0);
 rail.dispose();rail.dispose();
 assert.equal(disposed,3);assert.equal(destination.children.length,0);
});
test('turning back clears a partially staged transfer without touching the source platform',()=>{
 const stage=new Group();
 const rail=new RailScene(stage,{stops:[],sections:[],length:400},null,'high');
 let released=0;
 rail.chunks=[{a:90,b:108,make(){return {group:new Group(),dispose(){released++}}}}];
 rail.stageNext(100);rail.dispose();
 assert.equal(released,1);assert.equal(stage.children.length,0);
});
