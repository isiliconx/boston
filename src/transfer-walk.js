import {clamp,createMetricFrame,sectionAt} from './geometry.js';
import {Run,scenario} from './service.js';
import {platformNavigation} from './station-navigation.js';
import {chooseFleet,FLEET,sideDoors} from './trainSpec.js';
import {BODY,pathToDoor} from './walking.js';

// Doors exchange people with the near edge. Transfer paths start and end
// farther inboard, beside the actual modelled staircase where there is one.
// Never route a walk through columns, seats or across a track.
export function landingChoices(nav,side,origin=null){
 if(!nav?.sides?.includes(side))return [];
 const stair=nav.obstructions.find(o=>!o.opposite&&o.side===side&&o.kind==='stair enclosure');
 const result=[],seen=new Set();
 const add=(d,x,entrance)=>{
  const p=nav.clamp(d,x,{side,radius:BODY+.047});
  if(!p||Math.abs(p.d-d)>1.25)return;
  const q=nav.sample(p.d,side,p.x);
  if(!q?.inBounds||Math.abs(q.edge-p.x)<.60)return;
  const key=p.d.toFixed(2)+'/'+p.x.toFixed(2);
  if(seen.has(key))return;
  seen.add(key);result.push({...p,entrance});
 };
 if(stair){
  const x=(stair.minX+stair.maxX)/2;
  for(const gap of [.52,.98,1.68])add(stair.minD-gap,x,'steps');
 }
 const mid=(nav.start+nav.end)*.5,len=nav.end-nav.start;
 const offsets=[0,.17,-.17,.33,-.33,.405,-.405];
 if(origin)offsets.sort((a,b)=>Math.abs(mid+a*len-origin.d)-Math.abs(mid+b*len-origin.d));
 for(const k of offsets){
  const d=mid+k*len,q=nav.sample(d,side);
  if(!q)continue;
  const inset=q.inside?.49:.67;
  add(d,q.edge+(q.back-q.edge)*inset,'passage');
 }
 return result;
}
export function lengthOfWalk(from,path){
 let d=0;
 for(const p of path){
  d+=Math.hypot(from.x-p.x,from.d-p.d);from=p;
 }
 return d;
}
export function approachTransfer(nav,person){
 for(const landing of landingChoices(nav,person.side,person)){
  const path=pathToDoor(nav,person,landing,person.side);
  if(path?.length)return {landing,path,length:lengthOfWalk(person,path)};
 }
 return null;
}

// Continue out of the circulation area to a likely boarding point, set
// well back from the platform lip. This is a walking destination, never a
// reservation: a short consist may stop elsewhere or already have departed.
export function waitingMark({nav,landing,run,stop}){
 const side=landing.side,profile=FLEET[chooseFleet(run.path.route)];
 if(!profile)return null;
 const doorMarks=[];
 for(let i=0;i<profile.cars;i++){
  const center=stop.d+((profile.cars-1)*.5-i)*profile.length;
  for(const z of sideDoors(profile,side))doorMarks.push(center-z);
 }
 const byDistance=d=>Math.abs(d-landing.d);
 for(const d of doorMarks.sort((a,b)=>byDistance(a)-byDistance(b))){
  if(byDistance(d)>8.5)break;
  const deck=nav.sample(d,side);
  if(!deck?.inBounds)continue;
  const target=nav.clamp(d,deck.edge+1.17*side,{side,radius:BODY+.07});
  if(!target||Math.abs(d-target.d)>.85||Math.abs(target.x-deck.edge)<.82)continue;
  const path=pathToDoor(nav,landing,target,side);
  if(path&&lengthOfWalk(landing,path)<10)return {path,target};
 }
 return null;
}

// A platform isn't a train. Run is the track frame and route plan used by
// the existing station renderer; no vehicle is observed, displayed or made
// boardable here. All arrivals come independently from PlatformService.
export function planArrival(option,{terrain,alignment,service,mode,now,scheduleNow}){
 const {path,index}=option;
 if(!path||path.stops[index]?.id!==option.platformKey||index>=path.stops.length-1)return null;
 const frame=createMetricFrame(path,terrain,alignment);
 const v={...scenario(path,index),id:'platform/'+option.platformKey};
 const run=new Run(path,frame,v,'ride');
 const stop=run.path.stops[index];
 Object.assign(run,{d:stop.d,next:index,side:stop.side??1,commandOpen:false,door:0,dwell:0,
  ended:true,terminal:true,serviceTime:scheduleNow,platformOnly:true});
 const nav=platformNavigation({route:path.route,frame,stop,type:sectionAt(run.path,stop.d).type});
 if(!nav)return null;
 // At a two-sided Red berth use the centre island when arriving from
 // another line, so walking across for either direction remains possible.
 const sides=nav.sides.slice().sort((a,b)=>stop.name==='Park Street'&&path.route==='Red'?a-b:b-a);
 const landing=sides.flatMap(side=>landingChoices(nav,side))[0];
 if(!landing)return null;
 const wait=service.wait({run,stop,mode,now,scheduleNow});
 if(!wait.matches.length)return null;
 return {run,stop,frame,nav,landing,wait};
}

export function passageMotion(state,{dt,forward=0,right=0,pan=0,brisk=false}){
 const manual=Math.hypot(forward,right);
 if(manual>.06){state.auto=false;state.turning=false}
 const gain=(brisk?2.75:1.59)/Math.max(1,manual);
 const dz=state.auto?(state.back?-1:1)*1.83:
  (Math.sin(pan)*right+Math.cos(pan)*forward)*gain;
 const dx=state.auto?-state.x*2.1:(Math.cos(pan)*right-Math.sin(pan)*forward)*gain;
 const end=state.hall.length,previous=state.step,x=state.x;
 state.x=clamp(x+dx*dt,-.64,.64);
 state.step=clamp(previous+dz*dt,0,end);
 const displacement=Math.hypot(state.step-previous,state.x-x);
 let outcome=null;
 if(state.step>=end-.0001)outcome='arrive';
 else if(state.step<=.0001&&dz<-.05)outcome='return';
 return {displacement,outcome};
}
