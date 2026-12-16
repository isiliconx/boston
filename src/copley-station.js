import * as T from 'three';
import {WALK_PITCH} from './continuous-view.js';
import {COPLEY,COPLEY_YAW,COPLEY_EAST,COPLEY_WEST,COPLEY_STREET,copleyLocal,copleyWorld,makeCopleyPlan} from './copley-layout.js';
import {copleyMouth, projectCopleyWalkFloor} from './copley-platform.js';
import {startCopleyWalk,moveCopley,requestCopleyLift,tickCopleyLifts} from './copley-motion.js';
import {makeCopleyGeometry} from './copley-geometry.js';
import {installCopleyStreet} from './copley-street.js';
import {ArrivalView} from './arrival-view.js';
import {planArrival} from './transfer-walk.js';
import {RailScene} from './railworks.js';
import {projectTrack} from './kendall-layout.js';
import {$,icon,show,setHTML,setText,toast} from './common.js';

const idToSide=(id)=>id===COPLEY_EAST?COPLEY_WEST:COPLEY_EAST;
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const move=(pan,forward,right,pace,dt)=>{
 const scale=pace*dt/Math.max(1,Math.hypot(right,forward));
 return {x:(Math.cos(pan)*right-Math.sin(pan)*forward)*scale,z:(-Math.sin(pan)*right-Math.cos(pan)*forward)*scale};
};
const dir=id=>id===COPLEY_EAST?'Park Street & North':'Kenmore & West / Heath Street';
export const isCopley=(stop,frame)=>stop?.parentId===COPLEY&&frame?.copleyPhysical===true;
export class CopleyStation{
 constructor(j){
   const {w,a}=j;
   this.j=j;this.stationID=a.station.id;this.stationParent=COPLEY;
   this.plan=makeCopleyPlan();
   this.geometry=makeCopleyGeometry(this.plan,{quality:w.quality});
   this.street=installCopleyStreet(w.scene,this.plan,w.quality,w.atmo);
   w.scene.add(this.geometry.root);
   this.previewOther();
 }
 previewOther(){
   const j=this.j,{w,g}=j,id=idToSide(this.stationID);
   this.target=null;
   const path=g.network.paths.find(p=>p.route===w.run.path.route&&p.primary&&p.stops.slice(0,-1).some(s=>s.id===id))
     ??g.network.paths.find(p=>p.primary&&p.route.startsWith('Green-')&&p.stops.slice(0,-1).some(s=>s.id===id));
   if(!path)return;
   const index=path.stops.findIndex(s=>s.id===id),option={path,index,station:'Copley',route:path.route,platformKey:id,destination:path.headsign};
   const input=g.platformInputs();
   const target=this.target=planArrival(option,{...w.data,fitCopley:true,service:j.service,mode:j.live?'live':'schedule',now:input.now,scheduleNow:j.scheduleNow});
   if(!target)return;
   const rail=new RailScene(new T.Scene(),target.run.path,target.frame,w.quality);
   this.stage={target,stagedRail:rail};
   this.preview=rail.preview=new ArrivalView(w,this.stage);
 }
 inputs(dt,input){
   const {j,target,state}=this;
   if(target)target.wait.update({...input,dt,scheduleNow:j.scheduleNow,occupied:false});
   if(state){
     tickCopleyLifts(state,dt);
     state.mode=this.mode(state);
   }
 }
 mode(state){
   const k=this.plan.cells.get(state.cell)?.kind;
   return k==='stairs'||k==='escalator'||k==='lift'?k:k?'hall':'street';
 }
 tryEnter(input,dt,fast){
   const {j,plan}=this,{a,w,g}=j;
   if(a.cross||a.target||this.state)return false;
   const frame=w.run.frame,m=copleyMouth(frame,a.station,a.nav);
   if(!m||Math.abs(a.d-m.d)>4.3)return false;
   const now=frame.point(a.d,a.x,a.y),[x,z]=copleyLocal(now.x,now.z),area=plan.cells.get(plan.deck[a.station.id]);
   if(!area||Math.abs(area.lateral(x,z))>area.width*.45)return false;
   const global=wrap(w.pan+frame.yaw(a.d)),pan=wrap(global-COPLEY_YAW),delta=move(pan,input.forward,input.right,fast?2.20:1.48,dt);
   if(delta.x*area.u+delta.z*area.v<Math.min(.009,.12*dt))return false;
   const s=startCopleyWalk(plan,area.id,[x,z])??startCopleyWalk(plan,area.id,[x+delta.x,z+delta.z]);
   if(!s||Math.hypot(s.x-x,s.z-z,s.y-now.y)>.086)return false;
   s.mode=this.mode(s);s.distance=a.distance;s.since=a.since;s.speed=a.speed;s.distance+=Math.hypot(s.x-x,s.z-z);
   this.state=w.siteState=s;w.pan=pan;a.cancel();a.sync(null);j.turnAt=null;
   g.caption=null;g.pending.length=0;g.guideDismissed=true;g.dirty=true;
   this.hud();return true;
 }
 motion(dt,input,fast){
   const {j,state:s}=this,{w,a}=j;
   if(!s)return false;
   const {x:dx,z:dz}=move(w.pan,input.forward,input.right,fast?2.20:1.48,dt);
   const old={x:s.x,z:s.z,y:s.y};
   const p=this.plan.cells.get(s.cell);
   if(p?.kind==='deck'&&s.paid===p.side&&dx*p.u+dz*p.v<-.004&&p.along(s.x,s.z)<.29){
     const target=p.side===this.stationID?{frame:w.run.frame,stop:a.station,nav:a.nav}:this.target;
     const q=copleyWorld(s.x+dx,s.z+dz);
     if(target){
       const out=projectCopleyWalkFloor(target.frame,target.stop,target.nav,q.x,q.z);
       if(out&&Math.hypot(out.point.x-q.x,out.point.z-q.z,out.point.y-s.y)<.086){
         this.leave(p.side,out);return true;
       }
     }
   }
   moveCopley(this.plan,s,dx,dz,dt);
   const step=Math.hypot(s.x-old.x,s.z-old.z,s.y-old.y);
   s.mode=this.mode(s);s.since+=dt;s.distance+=step;
   s.speed+=(step/Math.max(dt,.001)-s.speed)*(1-Math.exp(-dt*12));
   a.speed=s.speed;a.since=s.since;a.distance=s.distance;
   this.hud();return true;
 }
 pose(pose){
   const w=this.j.w,s=this.state,p=copleyWorld(s.x,s.z),{camera,run}=w;
   const phase=s.distance*Math.PI/.73,gait=w.reduced?0:Math.min(1,s.speed/1.48),pan=w.pan+COPLEY_YAW;
   camera.position.set(p.x+Math.cos(pan)*Math.cos(phase)*gait*.009,s.y+1.61-.017*gait*Math.cos(phase*2),p.z-Math.sin(pan)*Math.cos(phase)*gait*.009);
   camera.rotation.set(w.tilt+WALK_PITCH,pan,.0027*gait*Math.sin(phase),'YXZ');
   pose.eyeD=projectTrack(run.frame,w.walker.station,p.x,p.z).d;
   pose.platform=1;
   if(camera.fov!==71*w.zoom){camera.fov=71*w.zoom;camera.updateProjectionMatrix()}
   return pose;
 }
 render(env){
   const {j,preview}=this,{w}=j,s=this.state;
   this.geometry.update(s);
   this.street.update(w.camera,env,s);
   if(!preview)return;
   preview.update(w,w.camera,{...env,limitStage:true});
   if(preview.linked!==w.scene){
     w.scene.add(preview.platformPeople.root);
     if(preview.platformSigns.root)w.scene.add(preview.platformSigns.root);
     preview.linked=w.scene;
   }
   if(preview.incoming)for(const c of preview.incoming.train.cars)if(c.group.parent!==w.scene)w.scene.add(c.group);
 }
 leave(id,deck){
   const {j}=this,{w,g,a}=j,heading=w.pan+COPLEY_YAW;
   if(id!==this.stationID){
     const {run,frame,nav,wait}=this.target,{preview,stage}=this,old=stage.stagedRail;
     const train=preview.incoming;preview.incoming=null;preview.platformPeople.root.removeFromParent();
     w.waitAt(run);
     if(train){w.incoming=train;for(const c of train.train.cars)w.scene.add(c.group)}
     g.run=run;g.frame=frame;g.vehicle=run.vehicle;g.isLiveFollow=wait.mode==='live';
     g.bindCab();g.startDistance=run.d;g.via='';g.summaryShown=false;g.pending.length=0;g.caption=null;
     a.station=run.stop;a.nav=nav;a.side=run.stop.side;a.car=w.carIndex=0;a.rest=null;
     j.wait=wait;j.info=wait.output;j.gone=true;j.mutedOld=true;j.exitedAt=j.elapsed;j.terminalClear=null;
     j.island=null;w.stopNav.set(a.station,nav);
     this.stationID=id;this.preview=null;this.stage=null;this.target=null;
     preview.dispose();old.preview=null;old.dispose();
     this.previewOther();
   }
   w.pan=wrap(heading-w.run.frame.yaw(deck.d));
   a.x=deck.x;a.d=deck.d;a.y=deck.y;a.hold=.27;a.cancel();a.last=null;
   w.siteState=this.state=null;j.refresh();g.dirty=true;g.renderStatic();g.updateHUD();
 }
 nearestLift(){
   const s=this.state;if(!s)return null;
   const mode=this.mode(s);
   return this.plan.lifts.find(p=>{
      if(s.cell===p.id)return true;
      const y=mode==='street'?p.hi:p.h0;
      const dist=Math.hypot(s.x-p.a[0],s.z-p.a[1]);
      const far=Math.hypot(s.x-(p.a[0]+p.b[0])*.5,s.z-(p.a[1]+p.b[1])*.5);
      return Math.abs(s.y-y)<.225&&(dist<1.07||far<1.37);
   });
 }
 interact(){
   const p=this.nearestLift();
   if(!p||!requestCopleyLift(this.plan,this.state,p.id))return false;
   toast('Elevator '+p.facility+' · '+(this.state.cell===p.id?'selecting next level':'called'),1500);
   return true;
 }
 outside(){return this.state?.mode==='street'}
 sound(camera,night){
   const s=this.state;if(!s)return null;
   const aperture=s.mode==='street'?1:(s.mode==='stairs'||s.mode==='lift'||s.mode==='escalator')?T.MathUtils.smoothstep(s.y,COPLEY_STREET-2.25,COPLEY_STREET-.18):0;
   return this.street.sound(camera,this.j.w.pan+COPLEY_YAW,night,s,aperture);
 }
 hud(){
   const s=this.state;if(!s)return;
   show('transfers',false);show('islandTrack',false);show('skipWait',false);show('lineEnd',false);show('endWalk',false);
   const p=this.nearestLift(),button=$('useDoor');
   setHTML('useDoor',icon(p?'door':'locate',17)+'<span>'+(p?(s.cell===p.id?'Select elevator level':'Call elevator'):'Walk or turn around')+'</span>');
   button.dataset.do='siteAction';button.disabled=!p;button.classList.toggle('available',!!p);
   setText('walkingDetail',p?'E · Elevator '+p.facility+' · Street / Platform':'WASD / joystick · follow the physical signs');
   setText('nextCaption',s.mode==='street'?'Boylston Street · Copley Square':s.paid?'Paid area · '+dir(s.paid):'Unpaid concourse');
   setText('nextName','Copley');setText('distance','');
   setText('roadway',s.mode==='street'?'Use the marked Boylston crossings':'Directions have separate fare gates');
   setText('serviceStatus',s.paid?'Board '+dir(s.paid):'Library side: Park Street & North · Church side: West');
 }
 dispose(){
   const w=this.j.w;this.street.dispose();this.geometry.dispose();
   if(this.preview){this.preview.dispose();this.stage.stagedRail.preview=null;this.stage.stagedRail.dispose()}
   if(w.copley===this)w.copley=null;
   this.state=null;w.siteState=null;
 }
}
