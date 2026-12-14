import {Group} from 'three';

// Keep the material, geometry flags, environment, lights and output transform
// identical to the imminent draw. A WebGL program compiled for the screen
// cannot serve the linear HDR target used for Balanced and High.
export function canPrepare(renderer){
 return !!renderer?.extensions?.has?.('KHR_parallel_shader_compile')&&
   !!renderer.compile&&!renderer.getContext().isContextLost();
}
export function queuePrograms(renderer,scene,camera,target=null,root=scene){
 if(!canPrepare(renderer))return [];
 const previous=renderer.getRenderTarget();
 const known=new Set(renderer.info.programs??[]);
 // A read-only selection; never clone, reparent or reveal hidden city tiles.
 // The target scene supplies its own lights once, even if root is scene.
 const selection=new Group();
 selection.traverse=visit=>Array.isArray(root)?root.forEach(visit):root.traverseVisible(o=>{if(o.material)visit(o)});
 try{
  renderer.setRenderTarget(target);
  renderer.compile(selection,camera,scene);
  renderer.getContext().flush();
 }finally{
  renderer.setRenderTarget(previous);
 }
 return (renderer.info.programs??[]).filter(p=>!known.has(p)&&typeof p.isReady==='function');
}

// Warm a few material/geometry pairs at a time. Never queue a timer that
// keeps the scene alive if the rider turns around or leaves for the map.
export function passageBatches(scene){
 const draw=[];
 // Include the two walking actors, even when they start around a corner.
 scene.traverse(o=>{if(o.material)draw.push(o)});
 const batch=Math.max(3,Math.ceil(draw.length/42));
 return function take(){
  return draw.length?draw.splice(0,batch):null;
 };
}

// A canceled ride can release its materials between any two loader updates.
// Do not poll a deleted program or force a synchronous LINK_STATUS query.
export async function finishPrograms(jobs,active,progress){
 if(!jobs?.length)return;
 const pending=new Set(jobs),count=pending.size;
 const start=performance.now();let previous=-1;
 while(active()&&pending.size&&performance.now()-start<22000){
  for(const p of pending)if(!p.program||p.isReady())pending.delete(p);
  if(previous!==pending.size){previous=pending.size;progress(count-previous,count)}
  if(pending.size)await new Promise(ok=>setTimeout(ok,33));
 }
}

// Three's material-only compile path does not set a mesh's local clipping
// state (r180). A street batch that straddles the entrance would warm the
// zero-plane program and then still need its five-plane program. Warm
// those batches once, in the real clipped draw, not this generic queue.
export function openingDrawList(scene,street){
 const clipped=new Set(),models=[];
 street?.traverse(o=>{if(cutSurface(o))clipped.add(o)});
 scene.traverse(o=>{if(o.material&&!clipped.has(o))models.push(o)});
 return models;
}
function cutSurface(o){
 const m=o.material;
 return o.isMesh&&(Array.isArray(m)?m.some(a=>a.clippingPlanes?.length):m?.clippingPlanes?.length);
}
export function primeCuts(root,draw){
 const restore=[];
 root.traverse(o=>{
  if(o.frustumCulled&&cutSurface(o)){restore.push(o);o.frustumCulled=false}
 });
 try{return draw()}finally{for(const mesh of restore)mesh.frustumCulled=true}
}

// Material.dispose() relinquishes the renderer's reference to its GPU
// programs. Once the last train using a program has gone, the next arriving
// train can otherwise force a synchronous recompile *in the doorway*.
// Keep only the last material for a compiled program. Do not retain meshes,
// car groups, draw calls or GPU buffers, and never edit Three's reference
// counters. Texture owners still dispose their textures at the usual time.
// The optional read-only probe degrades to ordinary disposal on renderers
// that don't expose compatible program metadata.
export function platformPrograms(renderer,limit=44){
 const kept=new Set(),held=new Set();
 const release=m=>{
  if(kept.has(m))return;
  const props=renderer?.properties;
  const programs=props?.has?.(m)&&props.get(m)?.programs;
  if(kept.size<limit&&programs?.values){
   for(const p of programs.values())if(p?.program&&p.usedTimes===1&&!held.has(p)){
    held.add(p);kept.add(m);
   }
   if(kept.has(m))return;
  }
  m.dispose();
 };
 return {release,get count(){return kept.size},dispose(){
  for(const m of kept)m.dispose();
  kept.clear();held.clear();
 }};
}
