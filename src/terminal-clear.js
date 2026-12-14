import {Frustum,Matrix4,Sphere} from 'three';
import {stationHalfLength} from './station-profiles.js';
import {scheduledPose,scheduledStopWindow} from './transit.js';

const frustum=new Frustum(),matrix=new Matrix4(),ball=new Sphere();
const layouts={70260:{route:'Green-E',half:23,limit:8.5},70261:{route:'Mattapan',half:7.1,limit:8}};
const FINAL_MARGIN=6, SIGHT_GRACE=.35;

function measuredMotion(frame,from,to,half,limit){
  const count=Math.ceil(to-from),step=(to-from)/count,velocities=new Float64Array(count+1),times=new Float64Array(count+1);
  for(let i=1;i<count;i++){
    const center=from+i*step;
    let curve=0;
    for(let j=-half+1;j<half;j+=4)curve=Math.max(curve,Math.abs(frame.curve(center+j)));
    velocities[i]=Math.min(limit,Math.sqrt(.62/Math.max(.0001,curve)));
  }
  for(let i=1;i<=count;i++)velocities[i]=Math.min(velocities[i],Math.sqrt(velocities[i-1]**2+1.22*step));
  for(let i=count-1;i>=0;i--)velocities[i]=Math.min(velocities[i],Math.sqrt(velocities[i+1]**2+1.20*step));
  for(let i=1;i<=count;i++)times[i]=times[i-1]+2*step/(velocities[i-1]+velocities[i]);
  return {count,step,velocities,times,duration:times[count]};
}

// Terminal runout is presentation of a completed timetable trip, never
// a new Run, an MBTA observation, or permission to board the old consist.
export function terminalClearPlan(run,stop,total){
  const {frame}=run, turn=frame?.path?.turnback, profile=layouts[stop?.id];
  if(!profile||turn?.departure!==false||turn.stopId!==stop.id||run.path.route!==profile.route||
     run.live||!run.automatic||!run.schedule||!run.vehicle?.isScheduled||run.platformOnly||
     !run.terminal||run.path.stops.at(-1)!==run.stop||stop.id!==run.stop.id||
     !Number.isFinite(total)||total<=0||!Number.isFinite(run.d)||Math.abs(run.d-stop.d)>3||run.speed>.08||
     !Number.isFinite(frame.trackDrawEnd)||typeof frame.curve!=='function'||typeof frame.point!=='function')return null;
  const half=total*.5,to=frame.trackDrawEnd-half-FINAL_MARGIN;
  const clearAt=stop.d+stationHalfLength(profile.route,stop)+half+4;
  if(!(to>=clearAt+28))return null;
  const motion=measuredMotion(frame,run.d,to,half,profile.limit);
  if(!Number.isFinite(motion.duration))return null;
  const startAt=scheduledStopWindow(run.schedule,run.path,run.path.stops.length-1).publishedArrival;
  return {run,stop,profile,half,from:run.d,to,clearAt,retireAt:to-25,motion,startAt,elapsed:0,unseen:0,phase:'dwell',retired:false};
}

export function terminalOffscreen(state,camera){
  if(!camera?.isCamera)return false;
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const {run,half}=state,reach=half+2.1;
  const count=Math.ceil(reach/3);
  // Overlapping balls cover the full roof, body, and ends along the bent rail.
  // A partially visible car never qualifies just because its centre is hidden.
  for(let i=0;i<=count;i++){
    ball.center.copy(run.frame.point(run.d-reach+2*reach*i/count,0,1.8));
    ball.radius=4.4;
    if(frustum.intersectsSphere(ball))return false;
  }
  return true;
}

export function advanceTerminalClear(state,seconds,camera,{seek=0,scheduleNow=state.run.serviceTime}={}){
  const {run,motion}=state;
  if(state.retired||!run.ended||scheduleNow<state.startAt)return state;
  run.commandOpen=false;
  run.lever=0;
  let left=Math.max(0,Math.min(seconds+seek,scheduleNow-state.startAt));
  const doorTime=run.door/.56;
  if(doorTime>0){
    run.door=Math.max(0,run.door-left*.56);
    left=Math.max(0,left-doorTime);
    state.phase='closing';
    if(run.door>0)return state;
  }
  state.elapsed=Math.min(motion.duration,state.elapsed+left);
  const {times,velocities,step,count}=motion;
  if(state.elapsed>=motion.duration){
    run.d=state.to;run.speed=run.a=0;state.phase='hold';
  }else{
    let lo=0,hi=count;
    while(hi-lo>1){const m=(lo+hi)>>1;if(times[m]<=state.elapsed)lo=m;else hi=m}
    const dt=state.elapsed-times[lo],speed=velocities[lo],a=(velocities[lo+1]-speed)/(times[lo+1]-times[lo]);
    run.d=state.from+step*lo+speed*dt+a*dt*dt*.5;
    run.speed=speed+a*dt;run.a=a;state.phase='rolling';
  }
  run.braking=run.a<-.12;
  const outside=run.d>=state.retireAt&&terminalOffscreen(state,camera);
  state.unseen=outside?state.unseen+Math.max(0,seconds):0;
  if(state.unseen>=SIGHT_GRACE){
    run.speed=run.a=0;run.braking=false;state.retired=true;state.phase='retired';
  }
  return state;
}

// The two direction patterns share the surveyed one-way loop. Hide only
// the coincident *background model*, not the scheduled call or dispatch data.
// Prefer the already visible consist where the finite rendered runway ends.
export function terminalModelConflict(state,vehicle,path,clock){
  const turn=path?.turnback;
  if(!state||state.retired||!vehicle?.isScheduled||turn?.departure!==true||turn.stopId!==state.stop.id)return false;
  const d=vehicle.schedule?scheduledPose(path,vehicle.schedule,clock).d:vehicle.d;
  if(!Number.isFinite(d))return false;
  const delta=d-path.stops[0].d;
  const {run,stop,half,profile}=state;
  const native=stop.nativeD??run.frame.toNative?.(stop.d);
  const mapped=run.frame.fromNative?.(native+delta);
  return Math.abs(mapped-run.d)<=half+profile.half+7;
}
