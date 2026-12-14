import {trainAtlas} from './trainPaint.js';
import {createOperator} from './operator.js';

// A reversing Green car uses the same trucks, doors and track frame in
// both directions. Only trade the working ends. The material pointers are
// replaced on this instance; other trains often share the source template.
export function setWorkingEnd(train,info,quality='medium'){
 if(!train)return;
 if(info?.travelDirection!==-1){
  train.restoreReverseCab?.();return;
 }
 if(train.restoreReverseCab)return;
 const cars=train.cars;
 if(!cars?.length||!cars.every(car=>car.profile.articulated))return;
 const restore=[],temporary=[];
 function swap(mesh,material){
  if(!material||material===mesh.material)return;
  restore.push([mesh,mesh.material]);mesh.material=material;
 }
 for(const [index,car] of cars.entries()){
  let out;
  const m=car.materials;
  if(index===0)car.sections[0].traverse(o=>{
   if(!o.isMesh)return;
   if(o.material===m.headlight)swap(o,m.exteriorLens);
   else if(o.material===m.exteriorRedLens)swap(o,m.taillight);
  });
  if(index===cars.length-1)car.sections[1].traverse(o=>{
   if(!o.isMesh)return;
   if(o.material===m.exteriorLens)swap(o,m.headlight);
   else if(o.material===m.taillight)swap(o,m.exteriorRedLens);
  });
  if(typeof document!=='undefined')car.group.traverse(o=>{
   if(!o.isMesh||o.material?.name!=='vehicle lettering')return;
   if(!out){
    out=trainAtlas(car.profile,car.serial,'NOT IN SERVICE','',.5,info.path);
    temporary.push(out);
   }
   swap(o,out.material);
  });
 }
 const forward=train.operator;
 const relief=createOperator(train,quality,true);
 train.operator=relief;
 train.restoreReverseCab=()=>{
  train.operator=forward;relief.dispose();
  for(const [o,m] of restore)o.material=m;
  for(const atlas of temporary){
   atlas.material.dispose();atlas.destination?.dispose();atlas.texture?.dispose();
  }
  delete train.restoreReverseCab;
 };
}

export function startsEmpty(info){
 return !!info?.emptyStock||!!(info?.mode==='schedule'&&info.stopIndex===0&&info.shuntLead>0&&
   (info.phase==='waiting'||info.phase==='approach'));
}

export function consistAim(info,train){
 const dir=info.travelDirection===-1?-1:1;
 const lead=info.d+dir*train.total*.5;
 return {lead,front:lead+27*dir};
}

// The archived approach is already reserved by the service model.
// An independently drawn moving consist can also own the crossover.
// Check its physical length, rather than its pop-up marker or report age.
export function reversingBlocked(wait,world){
 const end=wait?.reversalBlockEnd;
 if(!Number.isFinite(end))return false;
 const facing=world.opposing?.active;
 if(!facing)return false;
 for(const item of facing.values()){
  if(!item.train||item.projectionOnly)continue;
  const delta=item.d-wait.berth;
  if(!Number.isFinite(delta))return true;
  const half=(item.train.total||46)*.5;
  // The other platform is parallel and clear. Only the approach and
  // crossover east of the island can foul an inbound empty-stock move.
  if(delta+half>=95&&item.d-half<=end-23)return true;
 }
 return false;
}
