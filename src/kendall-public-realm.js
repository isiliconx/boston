import * as T from 'three';
import {createTrees} from './city-trees.js';
import {siteLocal} from './kendall-layout.js';
import {streetLight} from './street-light.js';
import records from '../data/kendall-trees.json' with {type:'json'};

// The City's inventory supplies the location, species and DBH. Crown form
// and height are approximate fair-weather geometry, not measured in the GIS.
export const kentrees=records.trees;
const doubleBed=new T.Vector3(),bright=new T.Vector3();
export function kendallTreeSlots(plan){
 return kentrees.flatMap(([id,x,z,genus,dbh])=>{
  const road=z>=plan.roadEdge(x,-1)-.27&&z<=plan.roadEdge(x,1)+.27;
  if(road||plan.streetSolid(x,z,.23)||plan.holes.some(h=>plan.bounds(x,z,h)))return [];
  const height=dbh?Math.min(10.3,2.7+Math.sqrt(dbh)*10.75):(genus==='pear'?6.17:6.8);
  return [{id,x,z,genus,dbh,y:plan.worldY(x,z),height,radius:height*(genus==='honeylocust'?.33:genus==='pear'?.255:.29)}];
 });
}
export function kendallPublicRealm(root,plan,quality,atmosphere){
 const trees=createTrees(),urban=new T.Group();
 urban.name='Cambridge tree inventory · street and plaza';
 const slots=kendallTreeSlots(plan);
 const rows=slots.map(({id,x,z,y,height,radius})=>[x,z,height,Number(id),y,radius]);
 if(quality==='low')trees.add(urban,rows,'mid');
 else {
  const near=rows.filter(([x,z])=>Math.abs(z)<13||(x>6&&x<24&&z>-26&&z<-13));
  trees.add(urban,near,'near',true);
  trees.add(urban,rows.filter(r=>!near.includes(r)),'mid',true);
 }
 root.add(urban);
 // Survey the geometry that actually bounds the street plus the nearby
 // streamed MassGIS roofs. The underground rooms inherit no solar shadow.
 const light=streetLight(root,'kendall',quality,atmosphere,plan.worldY,{opaqueRoofs:plan.roofs});
 return {light,slots,update({calendar,solar,night,weather,time,active}){
   if(!active||!solar)return;
   trees.update(calendar?.ordinal);
   doubleBed.set(solar.x,solar.y,solar.z);
   bright.copy(root.position).add(doubleBed);
   root.worldToLocal(bright);bright.normalize();
   light.update({sun:bright,weather,night,time});
 },dispose(){light.dispose();trees.dispose();urban.removeFromParent();urban.clear()}};
}

export function outsideKendall(plan,state,eye,pan,night,actors,traffic){
 if(!state)return null;
 const {x,z}=siteLocal(eye.x,eye.z);
 const surface=plan.worldY(state.x,state.z);
 // A vertical gradient is only audible at an actual sightline to street.
 // There is no open-air bed in a hall that happens to share its map point.
 const open=state.mode==='street'?1:state.mode==='stairs'||state.mode==='lift'?T.MathUtils.smoothstep(state.y-surface,-2.16,-.20):0;
 return {id:'kendall',point:[x,z],pan,night,outside:open,stairs:state.mode==='stairs',
   listeners:actors.length,pedestrians:actors,traffic,surface:open>.8?'concrete':undefined,
   moving:Math.min(1,state.speed/1.6)};
}
