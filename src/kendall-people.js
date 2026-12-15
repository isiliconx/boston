import * as T from 'three';
import {createPedestrian} from './people-rig.js';
import {kw,ke,siteLocal} from './kendall-layout.js';

// Nearby pedestrian traffic is a separate layer, not cloned from a live
// train count. Bounded city cast; crosswalks follow marked geometry.
export function createKendallWalkers(group,plan,quality='medium'){
 const P=p=>[p.x,p.z],a=kw.w,b=kw.n,c=ke.w,d=ke.n;
 const paths=[
  [[-30,8.68],[-16,8.51],[-4.6,8.39],[13,8.34],[25,8.52],[46,9.28],[69,9.11],[93,9.26],[118,8.71]],
  [[107,-8.44],[89,-8.32],[59,-8.11],[33,-8.08],[11,-8.18],[-11,-8.31],[-27,-8.77]],
  [[-24,9.05],[-17,8.92],[-10.2,8.71],[a.x,7.55],P(a),P(b),[b.x,-7.44],[-3.8,-11.33],[-1.7,-15.0]],
  [[26,-9.11],[17,-8.91],[d.x,-7.03],P(d),P(c),[c.x,8.14],[16,9.21],[29,9.19],[48,8.88]],
  [[32,8.88],[21,8.9],[12.8,9.2],[7.73,10.4],[6.52,13.8],[7.4,17.1],[8.35,21.48]],
  [[12,-9.29],[5,-9.19],[2.5,-8.88],[-3.2,-9.88],[-9.5,-9.31],[-14.3,-8.83],[-20,-9.24]],
  [[30,-9.5],[23,-10.22],[18,-13.06],[15.5,-16.11],[15.2,-20.5],[15.1,-26.8],[19.5,-33.4],[23.7,-36.8]]
 ];
 const unique=[1,6,4,2,9,5,10,3],get=(v,n)=>v[((n%v.length)+v.length)%v.length];
 function makeTrack(coords){
   const ds=[0];for(let j=1;j<coords.length;j++)ds.push(ds.at(-1)+Math.hypot(coords[j][0]-coords[j-1][0],coords[j][1]-coords[j-1][1]));
   return {coords,ds,length:ds.at(-1)}
 }
 const tracks=paths.map(makeTrack);
 const count=quality==='low'?6:quality==='high'?8:7;
 const actors=Array.from({length:count},(_,i)=>{
   const actor=createPedestrian({style:unique[i],lod:quality==='low'||i>1?'far':'near',phase:i*.701,bag:[false,'sling','daypack',false,false,'tote'][i%6],wear:quality==='low'?null:'auto',initialPose:'walk'});
   actor.root.name='Kendall · street pedestrian '+i;group.add(actor.root);actor.root.visible=false;
   return {actor,clock:[48,34,12,20,19,5,14,55][i],track:get(tracks,i),pace:[1.27,1.39,1.16,1.51,1.07,1.33,1.29,1.18][i],x:0,z:0,active:false};
 });
 let last;
 const ambient=[];
 const probe=new T.Vector3();
 const floor=(x,z)=>plan.worldY(x,z)+.010;
 const footing=point=>{
   if(!point?.isVector3)return point;
   const p=siteLocal(point.x,point.z);
   return probe.set(point.x,floor(p.x,p.z),point.z);
 };
 return {ambient,update(eye,t,night,reduced,streetSeen,light){
   ambient.length=0;
   let dt=last===undefined?0:Math.min(.10,Math.max(0,t-last));last=t;
   if(reduced)dt=0;
   const view=siteLocal(eye.x,eye.z);
   for(const r of actors){
     const {actor,track,pace}=r,{coords,ds,length}=track;
     const idle=dt&&r.active?Math.min(1,Math.max(.29,Math.hypot(view.x-r.x,view.z-r.z)-.29)):1;
     r.clock+=dt*pace*idle;
     const u=(r.clock%(length+12)+length+12)%(length+12);
     let i=1;
     while(i<coords.length-1&&u>ds[i])i++;
     const [x,z]=coords[i-1],[X,Z]=coords[i],f=Math.min(1,Math.max(0,(u-ds[i-1])/(ds[i]-ds[i-1])));
     r.x=x+(X-x)*f;r.z=z+(Z-z)*f;
     const distance=Math.hypot(view.x-r.x,view.z-r.z);
     r.active=!!streetSeen&&u<length&&distance<(quality==='low'?57:83)&&distance>.65&&
       !plan.streetSolid(r.x,r.z,.035)&&!plan.holes.some(h=>plan.bounds(r.x,r.z,h));
     actor.root.visible=r.active&&actor.ready!==false;if(!actor.root.visible)continue;
     if(distance<19)ambient.push({id:'kendall/'+actors.indexOf(r),point:[r.x,r.z]});
     actor.root.position.set(r.x,floor(r.x,r.z),r.z);
     actor.root.rotation.y=Math.atan2(X-x,Z-z);
     actor.animate(dt,{pose:reduced||idle<.32?'idle':'walk',speed:pace*idle,quality:quality==='low'?'far':r===actors[0]||r===actors[1]?'near':'far',
      reduced,ground:footing,contactGround:footing,contactSun:light?.(r.x,floor(r.x,r.z)+.45,r.z)??1,lighting:night>.74?'platform-night':'outdoor'});
     actor.fadeNear?.(eye);
   }
 },dispose(){for(const {actor}of actors)actor.dispose()}};
}
