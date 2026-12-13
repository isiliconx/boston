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
