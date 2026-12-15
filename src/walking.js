// Physical passenger navigation. Units throughout: metres along the current track,
// signed metres from its centre, or a car-local X/Z pair. No scene objects move
// to meet the avatar; an alighting passenger has a fixed track frame of their own.
import {clamp,mix,smooth} from './geometry.js';
import {carSideX,insideFloor,sideDoors} from './trainSpec.js';
import {trainAisleStair,trainStair} from './train-stairs.js';
import {RELEASE_RATE} from './bowdoin-doors.js';

export const BODY=.205;
const DOOR_OPEN=.89,PACE=1.55;
const dist=(a,b)=>Math.hypot(a.d-b.d,a.x-b.x);
export const carCenter=(train,d,index)=>{
  let t=d+train.total*.5;
  for(let j=0;j<index;j++)t-=train.cars[j].length;
  return t-train.cars[index].length*.5;
};
export function walkingFloor(p,z){
  const stair=trainAisleStair(p,Math.sign(z)),at=Math.abs(z);
  if(!stair)return p.floor;
  const t=stair.treads[0];
  if(!t)return mix(stair.lower,stair.upper,smooth(stair.lowerEnd-.255,stair.upperStart+.255,at));
  const mid=(t.minZ+t.maxZ)*.5;
  // Ease eye height between the actual deck levels, with zero vertical
  // velocity at the exact centre of the intermediate tread.
  return at<mid?mix(stair.lower,t.y,smooth(t.minZ-.228,mid,at)):
    mix(t.y,stair.upper,smooth(mid,t.maxZ+.228,at));
}
export function cabinRange(p){
  const max=p.length*.5-(p.heritage?1.91:p.articulated?1.88:2.43);
  const left=p.heritage?-.073:p.articulated?-.417:p.id==='blue'?-.407:-.553;
  return {minZ:-max,maxZ:max,left,right:p.heritage?.305:-left};
}
function inside(car,x,z){
  const p=car.profile,b=cabinRange(p);
  // Narrow at the accordion, at transverse seating, and up against the
  // bulkhead. A door vestibule itself remains usable with the doors closed.
  z=clamp(z,b.minZ,b.maxZ);
  let limit=x<0?-b.left:b.right;
  if(p.articulated&&Math.abs(z)<p.artLength*.5+.24)limit=.35;
  if(p.heavyOld||p.id==='red18')limit=.448;
  const s=x<0?-1:1;
  for(const a of sideDoors(p,s)){
    const dx=Math.abs(a-z),half=p.doorW*.5, stair=trainStair(p,a,s);
    if(dx<half-.06)limit=mix(limit,p.width*.5-.34,1-smooth(half-.31,half-.06,dx));
    // The actual opening in the floor is not part of free walking. Stop the
    // capsule before the first riser even if it approaches at an angle.
    if(stair&&dx<stair.width*.5+BODY)limit=Math.min(limit,stair.inner-BODY-.013);
  }
  return {x:clamp(x,-limit,limit),z};
}
function clear(nav,a,b,side,radius=BODY){
  const n=Math.ceil(dist(a,b)/.065);
  for(let j=1;j<=n;j++)if(!nav.canStand(mix(a.d,b.d,j/n),mix(a.x,b.x,j/n),{side,radius}))return false;
  return true;
}
// Corridor route for the optional "Walk to door" action. Free walking never
// needs pathfinding. The graph follows the actual navigation spans, not a
// guessed rectangle around a station; it cannot bypass a barrier or leave it.
export function pathToDoor(nav,at,to,side){
  if(clear(nav,at,to,side))return [to];
  const d0=Math.min(at.d,to.d),d1=Math.max(at.d,to.d);
  const lo=Math.max(nav.start+BODY,d0-3.2),hi=Math.min((nav.walkEnd??nav.end)-BODY,d1+3.2);
  const cols=[at.d,to.d,lo,hi];
  for(const b of nav.obstructions){
    if(b.opposite||b.side!==side||b.minD>hi||b.maxD<lo)continue;
    cols.push(clamp(b.minD-BODY-.046,lo,hi),clamp(b.maxD+BODY+.046,lo,hi));
  }
  for(let d=lo+1.4;d<hi;d+=1.4)cols.push(d);
  const rows=[...new Set(cols)].sort((a,b)=>a-b).map(d=>{
    const nodes=[];
    for(const [a,b]of nav.walkSpans(d,{side,radius:BODY})){
      for(const x of new Set([a+.028,(a+b)/2,b-.028,clamp(to.x,a,b),clamp(at.x,a,b)])){
        if(x<a||x>b)continue;
        nodes.push({x,d,edges:[],score:Infinity});
      }
    }
    return nodes;
  });
  const line=(a,b)=>{
    if(!clear(nav,a,b,side))return;
    const w=dist(a,b);a.edges.push([b,w]);b.edges.push([a,w]);
  };
  const all=rows.flat(),origin=all.find(n=>dist(n,at)<.001),end=all.find(n=>dist(n,to)<.001);
  if(!origin||!end)return null;
  for(let i=0;i<rows.length;i++){
    const row=rows[i].sort((a,b)=>a.x-b.x);
    for(let j=0;j<row.length;j++){
      if(j)line(row[j],row[j-1]);
      if(i)for(const other of rows[i-1])line(row[j],other);
    }
  }
  const open=new Set([origin]);origin.score=0;
  while(open.size){
    let u=null,best=Infinity;
    for(const n of open){const g=n.score+dist(n,to);if(g<best){u=n;best=g}}
    if(u===end)break;
    open.delete(u);
    for(const [v,w]of u.edges)if(v.score>u.score+w+1e-6){v.score=u.score+w;v.from=u;open.add(v)}
  }
  if(!end.from)return null;
  const path=[];
  for(let k=end;k&&k!==origin;k=k.from)path.unshift({d:k.d,x:k.x});
  const result=[];
  let last=at;
  for(let j=0;j<path.length;j++){
    if(j===path.length-1||!clear(nav,last,path[j+1],side)){last=path[j];result.push(last)}
  }
  return result;
}
export function doorways({train,d,nav,side},index){
  const exits=[];if(!train||!nav)return exits;
  for(let i=index??0;i<(index===undefined?train.cars.length:index+1);i++){
    const car=train.cars[i];if(!car)continue;
    const p=car.profile,mid=carCenter(train,d,i),range=cabinRange(p);
    for(const s of side===0?[1,-1]:[side||nav.preferredSide]){
      for(const z0 of sideDoors(p,s)){
        // Front stepwells can overlap the driver's partition. Walk through the
        // usable end of that opening, not through a solid part of the cab.
        const stair=trainStair(p,z0,s),z=clamp(z0,range.minZ,range.maxZ);
        if(Math.abs(z-z0)>p.doorW*.5-.16||stair&&Math.abs(z-z0)>stair.width*.5-.122)continue;
        const a=mid-z,q=nav.sample(a,s);
        if(!q?.inBounds||q.boardingRamp)continue;
        const target=nav.clamp(a,q.edge+s*.64,{side:s,radius:BODY});
        if(!target||Math.abs(a-target.d)>.24||Math.abs(target.x-q.edge)>1.10)continue;
        // A narrow canopy support must not be crossed straight through.
        const near={d:a,x:q.edge+s*(BODY+.02)};
        if(!nav.canStand(near.d,near.x,{side:s,radius:BODY})||!clear(nav,near,target,s))continue;
        const aim=s*(stair?Math.min(p.width*.5-.63,stair.inner-BODY-.026):p.width*.5-.63);
        const x=inside(car,aim,z).x;
        exits.push({car:i,z,z0,d:a,x,side:s,landing:target,stair,
          half:p.doorW*.5,edge:q.edge,street:!!q.street,step:!!stair||q.street||Math.abs(walkingFloor(p,z)-target.y)>.25});
      }
    }
  }
  return exits;
}
// Segment topology is always car to platform. Reusing this exact curve in
// reverse keeps standing, E, pressure crossing and door-close retreat in the
// same physical space rather than inventing separate enter/exit animations.
// Street mesh: the rail-matched roadway datum is -0.196 m plus its .055 m asphalt lift.
export const ROAD_CROSSING_Y=-.141;
export function playerCrossingPath(state,door,carPoint,platformPoint){
  const p=state.train.cars[door.car].profile, stair=door.stair,s=door.side, nav=state.nav;
  const points=[{...carPoint,y:walkingFloor(p,carPoint.z),surface:'cabin'}];
  const car=(x,y,z=door.z,surface='sill')=>({...carPoint,x,y,z,surface});
  const deck=(d,x,y,surface='platform')=>({place:'platform',d,x,y,surface});
  const add=q=>{
    const a=points.at(-1);
    if(a.place!==q.place||Math.hypot(a.x-q.x,a.y-q.y,(a.z??a.d)-(q.z??q.d))>.008)points.push(q);
  };
  let gateX,lower;
  if(stair){
    add(car(s*(stair.inner-.132),stair.floor,door.z,'cabin'));
    for(const [i,t]of stair.treads.slice().reverse().entries())add(car(s*(t.minX+t.maxX)*.5,t.y,door.z,'tread-'+(stair.treads.length-i)));
    gateX=stair.plane*s;lower=stair.outer*s;
  }else{
    const y=insideFloor(p,door.z),edge=carSideX(p,y)+.012;
    add(car(edge*s,y));
    gateX=edge*s;lower=gateX;
  }
  const gate=points.length-1;
  const e=door.edge,target={...platformPoint,surface:'platform'};
  if(door.street){
    const roadway=Number.isFinite(door.roadY)?door.roadY:ROAD_CROSSING_Y;
    const begin=s*Math.min(e*s-.46,Math.max(lower*s+.47,gateX*s+.255));
    const limit=e-s*.127;
    add(deck(door.d,begin,roadway,'road'));
    if((limit-begin)*s>.08)add(deck(door.d,limit,roadway,'road'));
    const curb=e+s*.105;
    add(deck(door.d,curb,nav.floorAt(door.d,curb,s)??target.y,'curb'));
  }else if(stair){
    const x=e+s*.211;
    add(deck(door.d,x,nav.floorAt(door.d,x,s)??target.y,'platform'));
  }
  add(target);

  const knots=[0],lengths=[0];
  for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j];
    const bx=b.place==='car'?door.d+door.z-b.z:b.d;
    const ax=a.place==='car'?door.d+door.z-a.z:a.d;
    const planar=Math.hypot(b.x-a.x,bx-ax),dy=Math.abs(b.y-a.y),step=a.surface.startsWith('tread')||b.surface.startsWith('tread'),
      road=a.surface==='road'&&b.surface==='road';
    const dist=Math.hypot(planar,dy),t=road?Math.max(.05,dist/1.95):
      step?Math.max(.22,planar/1.30,dy*.93):
      Math.max(.075,dist/(door.street?1.52:1.62),dy*.82);
    lengths.push(lengths[j-1]+dist);knots.push(knots[j-1]+t);
  }
  const length=lengths.at(-1),nominal=knots.at(-1),duration=Math.max(nominal,door.street?1.65:stair?1.10:.76);
  const ratio=duration/Math.max(.001,nominal);
  for(let i=1;i<knots.length;i++)knots[i]*=ratio;
  const timeAtX=(x,otherwise)=>{
    for(let i=0;i<points.length-1;i++){
      const a=points[i],b=points[i+1],m=(x-a.x)*s,n=(b.x-a.x)*s;
      if(m>=-.002&&m<=n+.002&&n>.005)return mix(knots[i],knots[i+1],clamp(m/n,0,1));
    }
    return otherwise;
  };
  const sampledGate=timeAtX(gateX,knots[gate]);
  // Clear both the torso and the full inward fold projection, and finish
  // on top of the car floor (not merely on a stair below the leaf).
  const inboard=Math.min(gateX*s-(p.heritage?.414:.236),stair?stair.inner-BODY-.010:Infinity)*s;
  const clearInside=timeAtX(inboard,0);
  const clearTime=Math.min(duration,sampledGate+.27);
  return {points,knots,lengths,length,duration,gate:sampledGate,clearInside,clearTime};
}

export function samplePlayerCrossing(path,seconds){
  const {points,knots,duration,lengths}=path;
  const t=clamp(seconds,0,duration);
  let j=knots.findIndex((at,i)=>i>0&&t<=at);
  if(j<1)j=points.length-1;
  const u=clamp((t-knots[j-1])/Math.max(.001,knots[j]-knots[j-1]),0,1);
  const from=points[j-1],into=points[j];
  // Never ease a tall riser as a snap. Ease the vertical movement on each
  // side of the plant while X/Z retains an even walking pace.
  const h=smooth(0,1,u);
  return {...from,into,t:u,heightBlend:h,
    pathDistance:mix(lengths[j-1],lengths[j],u),support: u<.5?from.surface:into.surface};
}

const alongside=s=>!!(s?.valid&&s.train&&s.nav&&s.speed<.08);
const localAmount=(s,door)=>s.release.amount(door.car,door.side,door.z0??door.z);
const eligible=(s,door)=>alongside(s)&&(s.release?(door?localAmount(s,door):0)>=DOOR_OPEN:s.door>=DOOR_OPEN);
const angleDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

// Look a stride ahead along the real walk path. At corners the aim point
// moves onto the next segment *before* the feet get there. At a gate it
// continues through the opening, rather than snapping ninety degrees as
// soon as the last waypoint in the aisle is removed.
function walkAim(person,target){
  const door=target.door,out=person.outside;
  const across=(door.across?-door.side:door.side)*(out?-1:1);
  let remaining=1.27,x=person.x,z=out?person.d:-person.z;
  const start=z;
  for(const p of target.path){
    const tx=p.x,tz=out?p.d:-p.z;
    const n=Math.hypot(tx-x,tz-z);
    if(n>remaining){
      const f=remaining/n;
      x+=(tx-x)*f;z+=(tz-z)*f;
      remaining=0;break;
    }
    x=tx;z=tz;remaining-=n;
  }
  x+=across*remaining;
  return Math.atan2(person.x-x,z-start);
}
function easeHead(state,from,to,dt){
  // Pointer / touch input always wins over an assisted walk, even in
  // mid-crossing. Free movement and manual pressure crossings have no aim.
  if(state==null||state.free)return from;
  if(state.last!=null&&Math.abs(angleDiff(state.last,from))>.0001){
    state.free=true;return from;
  }
  let v=state.velocity||0;
  const n=Math.max(1,Math.ceil(dt*120)),h=dt/n;
  for(let i=0;i<n;i++){
    const delta=angleDiff(from,to);
    const desired=clamp(6.3*delta,-2.65,2.65);
    v+=clamp(desired-v,-12*h,12*h);
    from+=v*h;
  }
  state.velocity=v;
  state.last=from;
  return from;
}

export class Traveler{
  constructor(){
    this.since=0;this.distance=0;this.speed=0;this.location='car';this.active=false;
    this.cross=null;this.target=null;this.car=0;this.x=0;this.z=0;
    this.frameState=null;this.doors=[];this.side=0;this.pressure=0;this.hold=0;
  }
  get outside(){return this.location==='platform'}
  get moving(){return this.speed>.02||!!this.cross}
  get boarding(){return !!this.cross&&this.outside}
  stand(train,index=0,x=0,z=train.passenger.z){
    if(this.outside)return;
    this.car=index;this.active=true;this.cancel();
    Object.assign(this,inside(train.cars[index],x,z));
  }
  sit(){
    if(this.outside||this.cross)return false;
    this.cancel();this.active=false;this.rest=null;this.speed=0;this.hold=0;return true;
  }
  cancel(){this.target=null;this.cross=null;this.pressure=0}
  sync(s){
    this.frameState=s;
    if(!s?.train||!s.nav){this.doors=[];this.last=null;return}
    const key=this.outside?-1:this.car;
    if(this.last?.train===s.train&&this.last.d===s.d&&this.last.nav===s.nav&&this.last.key===key&&this.last.side===s.side)return;
    this.last={train:s.train,d:s.d,nav:s.nav,side:s.side,key};
    this.doors=s.preparedDoors??doorways(s,this.outside?undefined:this.car);
  }
  candidates(){
    if(!this.doors.length)return [];
    const coords=this;
    const score=door=>this.outside?dist(door.landing,coords):Math.hypot(door.z-this.z,door.x-this.x);
    // A rider exactly in the centre at Park can use either door. Default
    // to the connecting island on ties; stepping right still selects the
    // outer platform. The train keeps both sets of physical leaves open.
    const island=!this.outside&&this.frameState?.side===0&&
      ['70075','70076'].includes(this.frameState.stop?.id);
    return this.doors.filter(d=>(!this.outside||d.side===this.side)&&(!this.frameState?.release||this.frameState.release.accepts(d))).map(door=>({door,distance:score(door)}))
      .sort((a,b)=>a.distance-b.distance||(island?a.door.side-b.door.side:0));
  }
  get closest(){return this.candidates()[0]}
  get canCross(){const near=this.closest;return Boolean(near&&this.canStart(near.door));}
  get canRelease(){const near=this.closest;return Boolean(near&&this.canStart(near.door,true));}
  availableTime(s){return (s?.source==='incoming'||s?.release)&&Number.isFinite(s.remainingDwell)?s.remainingDwell:Infinity;}
  durationFor(door,car,platform){
    const s=this.frameState;
    return s?.crossPath?s.crossPath(s,door,car,platform):playerCrossingPath(s,door,car,platform);
  }
  canStart(door,request=false){
    const s=this.frameState;
    if(request?!(alongside(s)&&s.release?.enabled&&s.release.accepts(door)):!eligible(s,door))return false;
    if(this.availableTime(s)===Infinity)return true;
    const a={x:door.x,z:door.z,car:door.car,place:'car',train:s.train,d:s.d};
    const b={...door.landing,place:'platform'};
    const opening=request?Math.max(0,DOOR_OPEN-localAmount(s,door))/RELEASE_RATE:0;
    return this.durationFor(door,a,b)?.duration+.91+opening<=this.availableTime(s);
  }
  // Interact never reserves a train. Leaving a platform before the walker
  // reaches the door cancels the action, even if they pressed E in time.
  interact(){
    if(!this.active||this.cross)return 'busy';
    if(this.target){this.cancel();return 'cancelled'}
    const s=this.frameState,local=s?.release;
    if(!s||this.outside&&!eligible(s)&&!local?.enabled)return 'waiting';
    for(const {door,distance}of this.candidates()){
      const open=eligible(s,door),ask=!open&&this.canStart(door,true);
      if(local?!ask&&!this.canStart(door):this.outside&&!this.canStart(door))continue;
      const path=[];
      if(this.outside){
        if(distance>24)return 'closer';
        const route=pathToDoor(s.nav,this,door.landing,this.side);
        if(!route)continue;
        path.push(...route);
      }else{
        if(Math.abs(this.z-door.z)>.23){
          if(Math.abs(this.x)>.06)path.push({x:0,z:this.z});
          path.push({x:0,z:door.z});
        }
        path.push({x:door.x,z:door.z});
      }
      if(ask&&distance<1.09)s.release.request(door);
      this.target={door,path,train:s.train,alight:open||s.opening||ask,request:ask,stop:s.stop};
      return ask?'release':open?'crossing':'position';
    }
    return this.outside?(this.canCross?'closer':'waiting'):'no-door';
  }
  crossing(door,actual=false){
    const s=this.frameState;
    if(this.hold>0||!this.canStart(door))return false;
    let car={x:door.x,z:door.z,car:door.car,place:'car',train:s.train,d:s.d};
    let floor={...door.landing,place:'platform'};
    // Keep the very first frame continuous for keyboard walking as well as E.
    if(this.outside)floor={d:this.d,x:this.x,y:this.y,place:'platform'};
    else if(actual||Math.hypot(this.x-car.x,this.z-car.z)<.088)car={...car,x:this.x,z:this.z};
    const path=this.durationFor(door,car,floor),out=this.outside;
    if(!path||path.duration+.91>this.availableTime(s))return false;
    if(out&&actual&&!door.across&&!clear(s.nav,floor,{d:door.d,x:door.edge+door.side*(BODY+.024)},door.side))return false;
    const aim=actual?null:this.target?.aim;
    this.target=null;this.cross={from:out?floor:car,to:out?car:floor,door,aim,
      train:s.train,state:s,elapsed:0,duration:path.duration,path,reverse:out,interrupt:null};
    return true;
  }
  describe(train,d){
    if(this.cross){
      const c=this.cross,t=c.reverse?c.duration-c.elapsed:c.elapsed;
      return samplePlayerCrossing(c.path,t);
    }
    if(this.outside)return {place:'platform',d:this.d,x:this.x,y:this.y};
    return {place:'car',x:this.x,z:this.z,car:this.car,train,d};
  }
  move(dx,dd,allowCross=true){
    const s=this.frameState,out=this.outside;
    const prevX=this.x,prevD=out?this.d:-this.z;
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dd)/.055));
    const moveX=dx/n,moveD=dd/n;
    for(let k=0;k<n;k++){
      if(out){
        const nav=this.nav,opts={side:this.side,radius:BODY};
        const x=this.x+moveX,d=this.d+moveD;
        if(nav.canStand(d,x,opts)){this.d=d;this.x=x}
        else if(nav.canStand(d,this.x,opts))this.d=d;
        else if(nav.canStand(this.d,x,opts))this.x=x;
        this.y=nav.floorAt(this.d,this.x,this.side);
      }else{
        const car=s?.train?.cars[this.car]||this.ownCar;
        if(!car)break;
        const wanted=inside(car,this.x+moveX,this.z-moveD);
        Object.assign(this,wanted);
      }
      // Walking along a platform can graze the edge of an open doorway.
      // Only take the boarding path when actually walking *into* the car.
      if(allowCross&&Math.abs(moveX)>.0005&&(!out||Math.abs(moveX)>=Math.abs(moveD)*.52)&&!this.hold&&(eligible(s)||alongside(s)&&s.release?.enabled)){
        const dock=this.doors.find(a=>out?
          a.side===this.side&&(a.across?-a.side:a.side)*moveX<0&&Math.abs(this.d-a.d)<a.half-.18&&Math.abs(this.x-a.edge)<.49:
          a.car===this.car&&a.side*moveX>0&&Math.abs(this.z-a.z0)<a.half-.2&&this.x*a.side>Math.abs(a.x)-.075);
        if(dock){
          if(this.crossing(dock,true))break;
          if(this.canStart(dock,true))s.release.request(dock);
        }
      }
    }
    return Math.hypot(this.x-prevX,(out?this.d:-this.z)-prevD);
  }
  go(dt,{forward=0,right=0,pan=0,brisk=false}={}){
    this.since+=dt;this.hold=Math.max(0,this.hold-dt);
    const s=this.frameState,manual=Math.hypot(forward,right);
    let length=0,outcome=null,turn=pan;
    if(this.cross){
      const c=this.cross,before=c.elapsed;
      const side=c.door.across?-c.door.side:c.door.side;
      turn=easeHead(c.aim,turn,side*(c.reverse?1:-1)*Math.PI/2,dt);
      const open=eligible(s,c.door)&&s.train===c.train;
      if(!open&&!c.interrupt){
        const canonical=c.reverse?c.duration-c.elapsed:c.elapsed;
        // A person already outboard of the closing leaf completes their
        // exit to the fixed platform. Otherwise retreat on the same path
        // rather than snapping back. A missed incoming train is never
        // boarded after the service controller stops accepting passengers.
        const decide=!c.reverse&&canonical>c.path.gate-.064?'leave':
          c.reverse&&c.state.source==='own'&&canonical<=c.path.clearInside&&(!s||s.train===c.train&&s.speed<.055)
          ?'enter':'back';
        c.interrupt=decide;
      }
      const back=c.interrupt==='back';
      const hurry=c.interrupt?1.76:1;
      c.elapsed=clamp(c.elapsed+(back?-1:1)*dt*hurry,0,c.duration);
      const order=x=>c.reverse?c.duration-x:x;
      const D=t=>samplePlayerCrossing(c.path,order(t)).pathDistance;
      length=Math.abs(D(c.elapsed)-D(before));
      if(back&&c.elapsed<=1e-5){
        this.cancel();this.hold=.32;outcome={kind:'missed',outside:this.outside};
      }else if(!back&&c.elapsed>=c.duration-1e-5){
        this.cross=null;this.hold=.45;
        outcome={kind:c.reverse?'board':'alight',clearedDoor:c.interrupt==='enter',door:{...c.door,
          landing:c.reverse?c.door.landing:{d:c.to.d,x:c.to.x,y:c.to.y,side:c.door.side},x:c.reverse?c.to.x:c.door.x,z:c.reverse?c.to.z:c.door.z},
          state:open?s:c.state};
      }
    }else if(manual>.025){
      this.target=null;
      const pace=(brisk?2.94:PACE)/Math.max(1,manual);
      length=this.move((Math.cos(pan)*right-Math.sin(pan)*forward)*pace*dt,
                       (Math.sin(pan)*right+Math.cos(pan)*forward)*pace*dt);
    }else if(this.target){
      const t=this.target,door=t.door,open=eligible(s,door),ask=t.request&&this.canStart(door,true);
      if(!t.islandWalk&&(!s||s.train!==t.train||t.alight&&!open&&(s.release?!ask:!s.opening)||t.stop!==s.stop)){
        this.cancel();outcome={kind:'missed',outside:this.outside};
      }else{
        const p=t.path[0],dx=p.x-this.x,dd=this.outside?p.d-this.d:this.z-p.z;
        const q=Math.hypot(dx,dd),step=clamp(dt*1.95/Math.max(q,.001),0,1);
        turn=easeHead(t.aim??={},turn,walkAim(this,t),dt);
        length=this.move(dx*step,dd*step,false);
        if(q<.039||length+.006>=q){
          // The short anti-backstep hold prevents accidental pressure
          // re-entry. It must not silently drop a deliberate new E command
          // made immediately after reaching the platform.
          const pressing=t.path.length===1&&!open&&ask;
          if(pressing)s.release.request(door);
          const waitingAtGate=t.path.length===1&&t.alight&&((open&&this.hold>0)||pressing);
          if(!waitingAtGate)t.path.shift();
          if(!t.path.length){
            if(t.alight&&open){
              if(!this.crossing(door)){this.target=null;outcome={kind:'missed',outside:this.outside};}
            }else {this.target=null;outcome={kind:'positioned'}}
          }
        }else if(dt>.001&&length<.0005){
          this.cancel();outcome={kind:'blocked'};
        }
      }
    }
    this.distance+=length;
    this.speed+=((dt?length/dt:0)-this.speed)*(1-Math.exp(-dt*13));
    return {outcome,pan:turn};
  }
  accept(event){
    const {kind,door,state:s}=event;
    if(kind==='alight'){
      this.location='platform';this.nav=s.nav;this.station=s.stop;
      Object.assign(this,door.landing);this.side=door.side;
    }else if(kind==='board'){
      this.location='car';this.car=door.car;this.x=door.x;this.z=door.z;
      this.ownCar=s.train.cars[door.car];this.nav=null;this.station=null;this.side=0;
    }
    this.cancel();this.last=null;this.speed=0;
  }
}
