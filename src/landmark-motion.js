import {clamp,metres,segmentAt} from './landmark-paths.js';

const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const look=(a,b,yaw)=>wrap(yaw+Math.atan2(a[0]-b[0],a[1]-b[1]));
const dist=(a,path)=>path.reduce((s,p,i)=>s+metres(p,path[i-1]||a),0);
const turn=(value,target,speed)=>wrap(value+clamp(wrap(target-value),-speed,speed));
const neutral=-.052;
export const streetFloor=(p,a)=>p.district.floor?.(...a)??0;

export function startStreet(s,guided=false){
 if(!s.hall?.streetProfile||s.street)return;
 s.atGate=false;s.street={stage:'entry',d:0,x:s.x,point:[0,0],target:0,arrived:-1,
  focus:0,meters:0,trail:null,wait:0,age:0,ground:0};
 s.back=false;s.auto=guided;s.turning=false;s.step=s.hall.length;
}
export function toggleStreet(s){
 const r=s.street;
 if(!r)return;
 if(s.auto){s.auto=false;r.wait=0;r.trail=null;r.nextVertex=null;return}
 if(r.stage==='outside'&&r.arrived>=0){
  if(r.arrived===s.hall.streetProfile.graph.stops.length-1){reverseStreet(s);return}
  r.target=r.arrived+1;r.arrived=-1;r.sighting=null;
 }
 s.auto=true;s.turning=false;r.trail=null;r.wait=0;
}
export function reverseStreet(s){
 const r=s.street;if(!r)return;
 s.back=!s.back;s.auto=true;s.turning=false;r.trail=null;r.wait=0;r.arrived=-1;r.sighting=null;r.focus=0;r.nextVertex=null;
}
function walkEntry(s,inp){
 const {dt,pan,forward,right,brisk}=inp;
 const r=s.street,p=s.hall.streetProfile,prev=r.d,last=r.x;
 const a=p.at(prev),step=a.stairs?(brisk?1.61:1.12):(brisk?2.73:s.auto?1.91:1.61);
 const gain=step/Math.max(1,Math.hypot(forward,right));
 const axis=p.heading(p.start+a.s),relative=pan-axis;
 let yaw=pan,dz=(Math.sin(relative)*right+Math.cos(relative)*forward)*gain,
  dx=(Math.cos(relative)*right-Math.sin(relative)*forward)*gain;
 if(s.auto){
  const target=wrap(axis+(s.back?Math.PI:0));
  yaw=turn(pan,target,dt*2.83);
  dx=clamp(-r.x/dt,-step,step);
  dz=(s.back?-1:1)*step*clamp(1-Math.abs(wrap(yaw-target))*.73)*clamp(1-Math.abs(last)*2.5);
 }
 const d=clamp(prev+dz*dt,0,p.travel);
 const through=p.at(d).s;
 // The centred gate lane opens to a wider promenade. On the way back, a
 // shoulder coming up against a cabinet slides along it, never through it.
 const half=x=>x<3.02?.197:x<4.42?.197+(x-3.02)*.232:p.run-x<1.25?.375:.521;
 const nx=last+dx*dt,l=half(through);
 const wouldSqueeze=Math.abs(nx)>l&&Math.abs(last)>l+.002;
 r.x=clamp(nx,-Math.max(l,Math.abs(last)),Math.max(l,Math.abs(last)));
 if(!wouldSqueeze)r.d=d;
 const bend=p.heading(p.start+p.at(r.d).s)-axis;
 yaw=wrap(yaw+bend);
 if(!s.auto&&Math.abs(r.d-prev)>.001){
  s.back=r.d<prev;
 }
 const travelled=Math.hypot(r.x-last,r.d-prev);
 r.meters+=travelled;
 if(r.d<=1e-5&&dz<-.01){
  s.x=r.x;s.street=null;s.step=s.hall.length;s.atGate=false;s.back=true;s.itinerary=false;
 }else if(r.d>=p.travel-.00001&&dz>.01){
  r.point=p.local(r.x,0);r.ground=0;r.stage='outside';r.trail=null;s.back=false;r.age=0;
 }
 return {pan:yaw,displacement:travelled};
}

function trailTo(p,r,back){
 const {graph}=p,stop=graph.stops[r.target];
 const target=back?[0,0]:stop.at;
 const near=graph.nearest(r.point,true);
 // Use the authored sequence on a guided outward walk. Doubling back for
 // a monumental façade is intentional, not a loop to optimize away.
 if(!back&&near.d<=.3&&near.at<=stop.atMetres+.1&&stop.index>=0){
  const i=r.nextVertex??graph.metric.findIndex(d=>d>near.at+.004);
  const path=i>=0?p.district.route.slice(i,stop.index+1):[];
  if(!path.length||metres(path.at(-1),target)>.002)path.push(target);
  return path;
 }
 const suggested=graph.plan(r.point,target);
 if(!p.navigation)return suggested;
 if(suggested.length&&suggested.every((q,i)=>p.navigation.clear(suggested[i-1]??r.point,q)))return suggested;
 return p.navigation.route(r.point,target);
}
export function streetMotion(s,{dt,forward=0,right=0,pan=0,tilt=0,brisk=false}){
 const r=s.street,p=s.hall.streetProfile;
 const manual=Math.hypot(forward,right)>.06;
 if(dt<=0)return {displacement:0};
 r.age+=dt;
 if(manual){
  s.auto=false;s.turning=false;r.wait=0;r.focus=0;r.trail=null;r.nextVertex=null;r.sighting=null;
  s.itinerary=false;
 }
 if(r.stage==='entry')return walkEntry(s,{dt,forward,right,pan,brisk});
 const {graph}=p;
 let point=r.point,yaw=pan,up=tilt,stop=graph.stops[r.target],notice=null;
 const gain=brisk?2.95:s.auto?1.87:1.61;
 if(s.auto){
  if(!r.trail){
   r.trail=trailTo(p,r,s.back);
   r.goalLength=dist(point,r.trail);
  }
  const target=r.trail[0];
  if(target){
   const d=metres(point,target);
   const heading=look(point,target,p.streetYaw);
   yaw=turn(pan,heading,dt*2.45);
   const speed=gain*clamp(1-Math.abs(wrap(yaw-heading))*.79);
   const n=Math.min(d,speed*dt);
   point=n>=d-1e-7?target:segmentAt(point,target,n/d);
   if(n>=d-1e-7)r.trail.shift();
   up+=(-.044-neutral-up)*(1-Math.exp(-dt*3.4));
  }
  if(!r.trail.length){
   if(s.back){
    if(metres(point,[0,0])<.12){
     r.stage='entry';r.x=0;r.d=p.travel;r.point=[0,0];r.age=0;r.ground=0;
    }else{s.auto=false;r.trail=null}
   }else if(metres(point,stop.at)<.21){
    if(r.arrived!==r.target){r.arrived=r.target;r.wait=0;r.focus=0;notice=stop}
    const aim=look(point,stop.look,p.streetYaw),pitch=(stop.pitch??.115)-neutral;
    yaw=turn(yaw,aim,dt*1.15);
    up+=clamp(pitch-up,-dt*.56,dt*.56);
    r.focus+=dt;
    if(Math.abs(wrap(yaw-aim))<.07||r.focus>3.9)r.wait+=dt;
    if(r.wait>=(s.itinerary?5.3:1.14)){
     if(!s.itinerary||r.arrived===graph.stops.length-1){s.auto=false;s.itinerary=false}
     else{
      r.nextVertex=stop.index+1;r.target++;r.arrived=-1;r.trail=null;r.focus=0;r.wait=0;
     }
    }
   }else{s.auto=false;r.trail=null}
  }
 }else if(manual){
  const v=dt*gain/Math.max(1,Math.hypot(forward,right));
  const dir=pan-p.heading(p.heel);
  const inc=p.local(v*(Math.cos(dir)*right-Math.sin(dir)*forward),v*(Math.sin(dir)*right+Math.cos(dir)*forward));
  const want=[point[0]+inc[0],point[1]+inc[1]];
  const next=p.navigation?p.navigation.move(point,want):graph.limit(want);
  let u=p.home(next),from=p.home(point);
  if(u.s<0&&from.s>=-.025&&Math.abs(u.x)<.379&&u.s<from.s){
   r.stage='entry';r.d=p.travel;r.x=u.x;s.back=true;r.arrived=-1;r.age=0;
   point=p.local(u.x,0);
  }else{
   // At the street side, the small dead zone spans only the body of the
   // headhouse, not the rest of the plaza behind it.
   const half=p.def.width+.19,lo=p.def.id==='wharf'?3.92:half;
   const flank=p.def.id==='state'?.57:p.def.head+.19;
   if(u.s<0&&u.s>-flank&&u.x>-half&&u.x<lo){
    if(from.s>=-.005)u.s=0;
    else if(from.x<=-half)u.x=-half;
    else if(from.x>=lo)u.x=lo;
    else u.s=-flank;
    point=p.local(u.x,u.s);
   }else point=next;
   if(r.arrived>=0&&metres(point,graph.stops[r.arrived].at)>1.65){
    r.target=Math.min(r.arrived+1,graph.stops.length-1);r.arrived=-1;
   }
   const passing=graph.stops.findIndex(q=>metres(q.at,point)<1.15);
   if(passing>=0&&passing!==r.arrived){
    r.arrived=r.target=passing;notice=graph.stops[passing];
   }
   s.back=false;
  }
 }
 const walked=metres(point,r.point);
 r.point=point;r.meters+=walked;
 const actual=streetFloor(p,point);
 r.ground+=clamp(actual-r.ground,-dt*1.07,dt*1.07);
 return {pan:yaw,tilt:up,displacement:walked,notice};
}

// Physical coordinates in the existing fare-hall frame, even if a player
// turns round at the sill or walks across it backwards.
export function streetPose(p,r){
 if(r.stage==='entry'){
  const a=p.at(r.d),u=p.at(r.d-.205),v=p.at(r.d+.205);
  const slope=(p.at(r.d+1.35).y-p.at(r.d-1.35).y)/2.7;
  return {...p.place(r.x,p.start+a.s),axis:p.heading(p.start+a.s),y:p.end+(u.y+2*a.y+v.y)*.25+1.61,pitch:neutral+Math.asin(clamp(slope,-1,1))*.605};
 }
 const a=p.home(r.point);
 const pt=p.turn?{x:p.origin.x+a.s,s:p.origin.s-a.x}:{x:a.x,s:p.heel+a.s};
 return {...pt,y:p.level+1.61+r.ground,pitch:neutral};
}

export function streetGuide(s,pan=0){
 const p=s.hall?.streetProfile;if(!p||s.rejoining)return null;
 const {graph,def}=p,r=s.street;
 if(!r&&!s.atGate)return null;
 const outside=r?.stage==='outside',back=!!s.back,stop=graph.stops[r?.target??0],here=r&&r.arrived>=0&&!back;
 // Steer toward the next turn rather than pointing through the lobby
 // wall or across open water when the walker has left the guided path.
 const trail=outside&&!here?r.trail??graph.plan(r.point,back?[0,0]:stop.at):null;
 const remaining=!r?p.travel:!outside?back?r.d:p.travel-r.d:here?0:
  trail?.length?dist(r.point,trail):metres(r.point,back?[0,0]:stop.at);
 const len=!outside?p.travel:r.goalLength||graph.total;
 const stage=!r?'Walk through the marked gate':outside?here?'Look around':back?'To the subway':s.auto?'Following the walk':'Explore on foot':
  r.d<3.12?'Passing the gate':p.at(r.d).stairs?(back?'Down to trains':'Up to street'):back?'To the fare lobby':def.street;
 const next=trail?.find(a=>metres(r.point,a)>.22)??(back?[0,0]:stop.at);
 const bearing=outside&&!here?wrap(pan-look(r.point,next,p.streetYaw)):null;
 return {line:def.line,title:back?'To '+s.from.path.headsign:outside?stop.name:def.label,stage,here,
  feet:Math.ceil(remaining*3.28084),progress:clamp(1-remaining/Math.max(.1,len)),
  note:here?stop.note:null,auto:!r?'Go outside':s.auto?'Pause walk':here?r.arrived===graph.stops.length-1?'To station':'Next sight':'Auto-walk',
  turn:back?'Go out':'To trains',bearing};
}
