import * as T from 'three';
import {createPedestrian} from './people-rig.js';
import {attachCabinArms} from './people-arms.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(t,a=0,b=1)=>Math.max(a,Math.min(b,t));
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
const PLAYER_MARGIN=.65;
const LANE=1.025;
const STEP_FLAT=.52;
const BAY=2.21;
const POSITION_EPS=.0035;
const hallFlights=path=>path.flights??[
 {start:path.k0,end:path.k1,count:path.n1},
 {start:path.k2,end:path.k3,count:path.n2}
].filter(f=>f.count>0&&f.end>f.start);

export function hallTreadY(path,s){
  const flight=hallFlights(path).find(f=>s>=f.start&&s<f.end);
  if(!flight)return path.floor(s);
  const {start:a,end:b,count:n}=flight,t=clamp((s-a)/(b-a),0,.9999999);
  return path.floor(lerp(a,b,(Math.floor(t*n)+1)/n));
}
export function hallLanePoint(path,s,x,y=path.floor(s)){
  const {x:c,rx,rz}=path.axes(s);
  return V(c+x*rx,y,-s+x*rz);
}

/**
 * One travel lane and a distinct side entry in each platform bay. The stair
 * IK reads the rendered stair dimensions instead of a duplicate rise/run.
 * Along the bay, follow a smooth bend around the real column row before
 * turning down the aisle. Nobody crosses the yellow strip.
 */
export function makeHallCrowdWalk(path,dir=1){
  const lane=LANE*dir,units=[];
  const start=-1.44,end=path.limit+1.44;
  const at=(s,l=lane,y=path.floor(s))=>hallLanePoint(path,s,l,y);
  const startDeck=new T.CurvePath();
  const endDeck=new T.CurvePath();
  startDeck.add(new T.LineCurve3(at(-BAY,dir*8.33),at(-BAY,dir*1.85)));
  startDeck.add(new T.QuadraticBezierCurve3(at(-BAY,dir*1.85),at(-BAY,lane),at(start)));
  endDeck.add(new T.QuadraticBezierCurve3(at(end),at(path.limit+BAY,lane),at(path.limit+BAY,dir*1.85)));
  endDeck.add(new T.LineCurve3(at(path.limit+BAY,dir*1.85),at(path.limit+BAY,dir*8.33)));
  const startLength=startDeck.getLength(),endLength=endDeck.getLength();
  const n=Math.ceil((end-start)/.045),table=[{s:start,d:startLength}];
  let d=startLength,prev=at(start);
  for(let i=1;i<=n;i++){
    const s=lerp(start,end,i/n),cur=at(s);d+=cur.distanceTo(prev);
    table.push({s,d});prev=cur;
  }
  const endCol=d,length=d+endLength;
  function axis(distance){
    const x=clamp(distance,0,length);
    if(x<startLength){
      const pos=startDeck.getPointAt(x/startLength);
      return {pos,s:-pos.z};
    }
    if(x>endCol){
      const pos=endDeck.getPointAt((x-endCol)/endLength);
      return {pos,s:-pos.z};
    }
    let lo=0,hi=table.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(table[m].d>x)hi=m;else lo=m;}
    const s=lerp(table[lo].s,table[hi].s,(x-table[lo].d)/(table[hi].d-table[lo].d));
    return {pos:at(s),s};
  }
  function metric(s){
    if(s<=start)return startLength;
    if(s>=end)return endCol;
    const t=(s-start)/(end-start)*n,i=Math.floor(t);
    return lerp(table[i].d,table[i+1].d,t-i);
  }
  function footUnit(distance,isTread){
    const {s}=axis(distance);
    units.push({distance,s,tread:isTread,y:isTread?hallTreadY(path,s):path.floor(s)});
  }
  const flights=hallFlights(path);
  let seg=0;
  function every(lo,hi){
    if(hi-lo<.05)return;
    const amount=Math.max(1,Math.round((hi-lo)/STEP_FLAT));
    for(let j=0;j<amount;j++)footUnit(lerp(lo,hi,(j+.5)/amount),false);
  }
  for(const {start:a,end:b,count} of flights){
    every(seg,metric(a));
    for(let i=0;i<count;i++)footUnit(metric(lerp(a,b,(i+.5)/count)),true);
    seg=metric(b);
  }
  every(seg,length);
  units.sort((a,b)=>a.distance-b.distance);
  const contacts=(dir>0?units:units.slice().reverse()).map((unit,index)=>{
    const p=axis(unit.distance).pos;
    const tangent=axis(unit.distance+.08).pos.sub(axis(unit.distance-.08).pos).normalize().multiplyScalar(dir);
    const side=index%2===0?1:-1;
    p.addScaledVector(V(tangent.z,0,-tangent.x),side*.088);
    p.y=unit.y+POSITION_EPS;
    return {p,d:dir>0?unit.distance:length-unit.distance,s:unit.s,tread:unit.tread};
  });
  function between(x){
    let lo=0,hi=contacts.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(contacts[m].d>x)hi=m;else lo=m;}
    return hi;
  }
  function sample(travel,withFeet=true){
    travel=clamp(travel,0,length);
    const distance=dir>0?travel:length-travel;
    const at=axis(distance);
    const tangent=axis(distance+.16).pos.sub(axis(distance-.16).pos).multiplyScalar(dir);
    const yaw=Math.atan2(tangent.x,tangent.z);
    const stair=path.stairAt(at.s);
    if(!withFeet)return {...at,yaw,stair};
    // The nearest planted foot defines the phase window. Switches use the
    // midpoint between consecutive contacts, including the short first step
    // from a flat landing to a full stair flight.
    const nearby=between(travel),use=Math.max(2,Math.min(contacts.length-1,travel<(contacts[nearby-1].d+contacts[nearby].d)*.5?nearby:nearby+1));
    const next=contacts[use],plant=contacts[use-1],prior=contacts[use-2];
    const lo=(prior.d+plant.d)*.5,hi=(plant.d+next.d)*.5;
    const phase=clamp((travel-lo)/Math.max(.01,hi-lo));
    const rise=next.p.y-prior.p.y;
    const ascend=rise>.055,descend=rise<-.055;
    const progress=ease(ascend?(phase-.27)/.68:descend?(phase-.025)/.77:(phase-.13)/.73);
    const swing=prior.p.clone().lerp(next.p,progress);
    const floor=hallTreadY(path,lerp(prior.s,next.s,progress))+POSITION_EPS;
    // Raise the foot progressively before a climb; advance past the nosing
    // before lowering on descent. Motion spans the whole transfer of weight.
    const lift=ascend?ease(phase/.79):descend?ease((phase-.29)/.71):progress;
    swing.y=Math.max(floor,lerp(prior.p.y,next.p.y,lift)+Math.sin(Math.PI*phase)*((ascend||descend)?.072:.063));
    const lead=use%2;
    const feet=[],soleGround=[];
    feet[lead]=swing;feet[1-lead]=plant.p.clone();soleGround[lead]=floor;soleGround[1-lead]=plant.p.y;
    return {...at,yaw,stair,feet,soleGround,support:1-lead,phase};
  }
  return {lane,dir,length,metric,sample,contacts,playerMargin:PLAYER_MARGIN};
}

function contactAtlas(){
  const n=32,rgba=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=(y*n+x)*4,a=2*x/(n-1)-1,b=2*y/(n-1)-1;
    rgba[k]=rgba[k+1]=rgba[k+2]=255;
    rgba[k+3]=clamp((1-a*a-b*b)**2*(a*a+b*b<1?1:0))*135;
  }
  const texture=new T.DataTexture(rgba,n,n);
  texture.magFilter=texture.minFilter=T.LinearFilter;
  texture.needsUpdate=true;return texture;
}

export function createInterchangeCrowd({path,scene,quality,reduced=false,makeActor=createPedestrian}){
  if(quality==='low'||reduced||path.surface||!path.change&&!path.park)return {update(){},dispose(){},people:[]};
  const group=new T.Group();group.name='Transfer commuters';scene.add(group);
  const shadowAtlas=contactAtlas(),shadowGeo=new T.PlaneGeometry(.153,.261);
  const commuters=[
    {dir:1,style:8,bag:'sling',pace:1.18,place:.238,phase:2.17},
    {dir:-1,style:4,bag:'daypack',pace:1.25,place:.763,phase:3.78}
  ];
  const people=commuters.map((spec)=>{
    const walk=makeHallCrowdWalk(path,spec.dir),s0=path.limit*spec.place,d=walk.metric(s0);
    const offset=spec.dir===1?d:walk.length-d;
    const actor=makeActor({style:spec.style,lod:'far',phase:spec.phase,bag:spec.bag,shadow:false,initialPose:'walk',wear:null});
    group.add(actor.root);actor.root.visible=false;
    const soles=[0,1].map(()=>{
      const m=new T.MeshBasicMaterial({map:shadowAtlas,color:0x20180f,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
      const shadow=new T.Mesh(shadowGeo,m);shadow.visible=false;shadow.rotation.x=-Math.PI/2;
      group.add(shadow);return shadow;
    });
    return {walk,actor,offset,distance:offset,pace:spec.pace,soles,arms:null,armRig:null};
  });
  const flights=hallFlights(path);
  let time=0,prev=null,disposed=false;
  function update({dt,eye,reduced:nowReduced=false}={}){
    if(disposed)return;
    const now=globalThis.performance?.now?.()??Date.now();
    const elapsed=Number.isFinite(dt)?dt:(prev==null?0:(now-prev)*.001);
    prev=now;
    const delta=nowReduced?0:clamp(elapsed,0,.16);time+=delta;
    for(const person of people){
      const {actor,walk,offset,pace,soles}=person;
      const prior=walk.sample(person.distance,false);
      const slow=(a,b)=>ease((prior.s-a+.31)/.57)*(1-ease((prior.s-b+.22)/.56));
      const stairEase=flights.reduce((m,f)=>Math.max(m,slow(f.start,f.end)),0);
      const speed=pace*(1-.34*stairEase);
      person.distance+=delta*speed;
      if(person.distance>walk.length+1.85)person.distance=-1.85;
      const distance=person.distance;
      if(nowReduced||distance<.15||distance>walk.length-.15){
        actor.root.visible=false;for(const sole of soles)sole.visible=false;continue;
      }
      const rough=walk.sample(distance,false),visibleRange=quality==='high'?20:16;
      const d2=eye?.isVector3?rough.pos.distanceToSquared(eye):0;
      const visible=d2<visibleRange**2;
      actor.root.visible=actor.ready&&visible;
      if(!visible){for(const sole of soles)sole.visible=false;continue;}
      const s=walk.sample(distance);
      actor.root.position.copy(s.pos);
      actor.root.rotation.set(0,s.yaw,0);
      const distToEye=Math.sqrt(d2),near=distToEye<(quality==='high'?8.2:5.4);
      const climbing=(path.floor(s.s+.10)-path.floor(s.s-.10))*walk.dir>0;
      actor.animate(delta,{pose:'walk',speed,quality:near?'near':'far',absoluteFeet:s.feet,
        shortStep:s.stair,lighting:'platform-tunnel',lookDown:s.stair?(climbing?.126:.178):.044,
        sway:.005*Math.sin(time*3.45+offset)});
      if(actor.rig&&actor.upper&&person.armRig!==actor.rig){
        person.armRig=actor.rig;person.arms=attachCabinArms(actor.rig,actor.upper);
      }
      // Absolute stair-foot targets bypass the rig's ordinary walking arm
      // layer. Reuse that solver after the stair IK, not the donor's wide
      // elbow flare, so arms stay relaxed and clear of the handrail.
      person.arms?.({relaxed:true,walking:true,phase:time+offset,dt:delta});
      actor.root.visible=actor.ready;actor.fadeNear?.(eye);
      for(let i=0;i<soles.length;i++){
        const sole=soles[i],f=s.feet[i],floor=s.soleGround[i],gap=Math.max(0,f.y-floor);
        sole.visible=actor.root.visible&&gap<.05&&distToEye>.44;
        sole.position.set(f.x,floor+.0015,f.z);
        sole.rotation.set(-Math.PI/2,0,-s.yaw,'YXZ');
        sole.material.opacity=(i===s.support?.42:.23)*clamp(1-13*gap);
      }
    }
  }
  update({dt:0});
  return {update,people,dispose(){
    if(disposed)return;disposed=true;
    for(const {actor,soles} of people){
      actor.dispose();for(const s of soles)s.material.dispose();
    }
    shadowGeo.dispose();shadowAtlas.dispose();group.removeFromParent();group.clear();
  }};
}
