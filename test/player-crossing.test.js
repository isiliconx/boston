import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group,Vector3} from 'three';
import {createMetricFrame,mix,sectionAt} from '../src/geometry.js';
import {World} from '../src/world.js';
import {animateTrain} from '../src/consists.js';
import {FLEET} from '../src/trainSpec.js';
import {platformNavigation} from '../src/station-navigation.js';
import {trainStair} from '../src/train-stairs.js';
import {stairOpenHalfWidth} from '../src/npc-stairs.js';
import {BODY,ROAD_CROSSING_Y,Traveler,doorways,playerCrossingPath,samplePlayerCrossing,walkingFloor} from '../src/walking.js';
const read=n=>JSON.parse(readFileSync(new URL('../data/'+n+'.json',import.meta.url)));
const network=read('network'),terrain=read('city-terrain'),rail=read('transit-rail');
function makeTrain(key){
  const profile=FLEET[key],cars=Array.from({length:profile.cars},()=>{
    const group=new Group(),sections=profile.articulated?[new Group(),new Group()]:[];
    if(sections.length)group.add(...sections);
    return {group,sections,profile,length:profile.length};
  });
  const train={cars,total:cars.reduce((n,c)=>n+c.length,0),passenger:{z:0},update({articulation}){
    for(const [j,c]of cars.entries())if(c.sections.length){
      c.sections[0].rotation.y=articulation[j]*.5;c.sections[1].rotation.y=-articulation[j]*.5;
    }
  }};
  return train;
}
function fixture(id,key,name){
  const native=network.paths.find(p=>p.id===id);
  assert.ok(native,id);
  const frame=createMetricFrame(native,terrain,rail),path=frame.path,stop=path.stops.find(s=>s.name===name);
  assert.ok(stop,name);
  const nav=platformNavigation({route:path.route,stop,type:sectionAt(path,stop.d).type,frame});
  const train=makeTrain(key),state={train,nav,stop,d:stop.d,door:1,side:nav.preferredSide,valid:true,speed:0,source:'own'};
  animateTrain(train,frame,1,state.d,{time:0,door:1,side:state.side,speed:0,view:'passenger'});
  return {world:{run:{frame}},state,doors:doorways(state)};
}
function position(world,pose){
  const a=World.prototype.travelerPose.call(world,pose);
  if(!pose.into)return a.position;
  const b=World.prototype.travelerPose.call(world,pose.into);
  const y=mix(a.position.y,b.position.y,pose.heightBlend??pose.t);
  a.position.lerp(b.position,pose.t);a.position.y=y;return a.position;
}
const platform=door=>({...door.landing,place:'platform'});
const berth=(s,door)=>({train:s.train,d:s.d,x:door.x,z:door.z,car:door.car,place:'car'});
const trajectory=(s,d)=>playerCrossingPath(s,d,berth(s,d),platform(d));

test('Player feet and eye path use the actual steps, while low-floor entries invent none',()=>{
  for(const [id,key,name,steps]of [
    ['Green-C-832-1','type7','Coolidge Corner',3],['Green-E-886-0','type8','Medford/Tufts',2],
    ['Mattapan-_-0','pcc','Cedar Grove',2],['Green-D-855-0','type9','Riverside',0],
    ['Blue-6-0','blue','Orient Heights',0],
  ]){
    const {state,doors,world}=fixture(id,key,name);
    const door=doors.find(d=>d.car===0&&(steps?d.stair:!d.stair))??doors.find(d=>steps?d.stair:!d.stair);
    assert.ok(door,key);
    const actual=trainStair(FLEET[key],door.z0,door.side),path=trajectory(state,door);
    const pts=path.points.filter(p=>p.surface.startsWith('tread'));
    assert.equal(pts.length,steps);
    if(actual)for(const [i,tread]of actual.treads.entries()){
      const pos=pts[pts.length-1-i];
      assert.equal(pos.y,tread.y);
      assert.ok(pos.x*door.side>=tread.minX&&pos.x*door.side<=tread.maxX);
      assert.ok(Math.abs(pos.z-tread.z)<tread.width*.5-.12);
    }
    const dt=path.duration/180;
    let before=null;
    for(let i=0;i<=180;i++){
      const eye=position(world,samplePlayerCrossing(path,i*dt));
      if(before)assert.ok(eye.distanceTo(before)<.035,key+' has a discontinuous eye path');
      before=eye;
    }
    for(const k of path.knots){
      const p=samplePlayerCrossing(path,k);
      const y=position(world,p).y;
      assert.ok(Number.isFinite(y));
      // Glass/sill/tread boundaries are not seam resets in either direction.
      if(k>.0001&&k<path.duration-.0001)assert.ok(position(world,samplePlayerCrossing(path,k-.0001)).distanceTo(position(world,samplePlayerCrossing(path,k+.0001)))<.0012);
    }
  }
});

test('Flagged Huntington curbs use the rendered road datum, not a bridge in mid-air',()=>{
  let cases=0;
  for(const native of network.paths.filter(p=>p.route==='Green-E'&&p.primary)){
    for(const name of ['Fenwood Road','Riverway']){
      if(!native.stops.some(s=>s.name===name))continue;
      for(const key of ['type7','type8','type9']){
        const {state,doors,world}=fixture(native.id,key,name);
        assert.ok(state.nav.street);
        const door=doors.find(d=>d.street&&d.car===0);assert.ok(door);
        const p=trajectory(state,door),road=p.points.filter(v=>v.surface==='road'),curb=p.points.find(v=>v.surface==='curb');
        assert.equal(road.length,2);
        assert.ok(Math.abs(road[0].x-road[1].x)>1.6);
        assert.ok(road.every(v=>v.y===ROAD_CROSSING_Y));
        assert.ok(.16<curb.y-ROAD_CROSSING_Y&&curb.y-ROAD_CROSSING_Y<.30);
        const i=p.points.indexOf(road[0]),mid=(p.knots[i]+p.knots[i+1])*.5;
        const q=samplePlayerCrossing(p,mid);
        const expected=world.run.frame.point(door.d,door.edge,ROAD_CROSSING_Y+1.61).y;
        assert.ok(Math.abs(position(world,q).y-expected)<1e-6);
        assert.ok(p.duration>2.2&&p.duration<7);
        cases++;
      }
    }
  }
  assert.ok(cases>=6);
});

function justStart(f,door,board,source='own'){
  const a=new Traveler(),state={...f.state,source};
  a.stand(state.train,door.car,door.x,door.z);
  if(board)a.accept({kind:'alight',door,state});
  a.sync(state);
  assert.ok(a.crossing(door));
  return {a,state};
}
test('Assisted aisle turns anticipate the sill, stay bounded at several frame rates, and yield to a drag',()=>{
  const f=fixture('Red-3-0','red','Kendall/MIT'),state=f.state;
  const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  let checked=0,maxRate=0,maxAccel=0;
  for(const board of [false,true])for(const fps of [10,24,60,144])for(const offset of [-1.1,0,1.1]){
    const door=f.doors.find(q=>q.car===1&&Math.abs(q.z)<4);
    assert.ok(door);
    const a=new Traveler();
    a.stand(state.train,door.car,0,door.z+offset);
    if(board){
      a.accept({kind:'alight',door,state});
      const at=state.nav.clamp(door.d+offset,door.landing.x+door.side*.28,{side:door.side,radius:BODY});
      assert.ok(at);Object.assign(a,at);
    }
    a.sync(state);
    assert.equal(a.interact(),'crossing');
    let pan=0,prev=0,complete=null;
    for(let k=0;k<6*fps;k++){
      const r=a.go(1/fps,{pan}),v=delta(pan,r.pan)*fps;
      maxRate=Math.max(maxRate,Math.abs(v));
      maxAccel=Math.max(maxAccel,Math.abs(v-prev)*fps);
      pan=r.pan;prev=v;
      if(r.outcome){complete=r.outcome;break}
    }
    assert.equal(complete?.kind,board?'board':'alight');
    const wanted=(board?1:-1)*door.side*Math.PI/2;
    assert.ok(Math.abs(delta(pan,wanted))<.11,'finish facing through the opening');
    checked++;
  }
  assert.ok(maxRate<2.651&&maxAccel<12.1);
  console.log('assisted walks',checked,'peak yaw °/s',Math.round(maxRate*180/Math.PI));
  const a=new Traveler();
  a.stand(state.train,0,0,0); a.sync(state); a.interact();
  let pan=a.go(.05,{pan:0}).pan+.37;
  for(let k=0;k<90;k++){
    const r=a.go(1/30,{pan});
    assert.equal(r.pan,pan,'drag relinquishes camera assistance until the next E');
    if(r.outcome){assert.equal(r.outcome.kind,'alight');return}
  }
  assert.fail('drag should not stop walking');
});
test('Closed stairwells are bounded. E and walking pressure still start open-gate travel',()=>{
  for(const [id,key,name]of [['Green-C-832-1','type7','Coolidge Corner'],['Mattapan-_-0','pcc','Cedar Grove']]){
    const f=fixture(id,key,name),door=f.doors.find(d=>d.car===0&&d.stair);
    const a=new Traveler();
    a.stand(f.state.train,door.car,door.x,door.z);
    a.sync({...f.state,door:0,valid:false});
    for(let k=0;k<120;k++){
      a.go(.031,{right:door.side,brisk:true});
      assert.ok(a.x*door.side<=door.stair.inner-BODY+.0001);
      assert.ok(!a.cross);
    }
    a.sync(f.state);
    a.go(.031,{right:door.side});
    assert.ok(a.cross,'free motion should enter an open stepwell');
    const first=position(f.world,a.describe(f.state.train,f.state.d));
    a.go(.010);const second=position(f.world,a.describe(f.state.train,f.state.d));
    assert.ok(first.distanceTo(second)<.047,'pressure-entry camera snap');
    a.cancel();
    assert.equal(a.interact(),'crossing');
    for(let k=0;k<120&&!a.cross;k++)a.go(.03);
    assert.ok(a.cross,'E still walks into an open stepwell');
  }
});

test('Close interruptions settle to a safe side instead of snapping; only an already-cleared own train may finish boarding',()=>{
  const f=fixture('Mattapan-_-0','pcc','Cedar Grove'),door=f.doors.find(d=>d.car===0&&d.stair);
  let cleared=0,returned=0,egress=0,total=0;
  for(const boarded of [false,true])for(const src of ['own','incoming']){
    if(!boarded&&src==='incoming')continue;
    for(let cut=0;cut<=1.0001;cut+=.04){
      const {a,state}=justStart(f,door,boarded,src),c=a.cross;
      const us=Math.min(c.duration-1e-4,c.duration*cut);
      if(us>0)a.go(us);
      let last=position(f.world,a.describe(state.train,state.d)),out;
      for(let t=0;t<4&&!out;){
        const dt=.015;t+=dt;
        a.sync({...state,valid:false,door:Math.max(0,1-t*.56)});
        out=a.go(dt).outcome;
        if(out?.kind==='alight'||out?.kind==='board')a.accept(out);
        const next=position(f.world,a.describe(state.train,state.d));
        if(a.cross&&door.stair){
          const P=f.state.train.cars[door.car].group.worldToLocal(next.clone());
          const X=P.x*door.side;
          if(X>door.stair.plane-.115&&X<door.stair.plane+.115){
            const residual=stairOpenHalfWidth(FLEET.pcc,Math.max(0,1-t*.56))-Math.abs(P.z-door.z0);
            assert.ok(residual>.15,`retreat contacts folding leaf at ${src}/${boarded}/${cut}/${t}`);
          }
        }
        assert.ok(next.distanceTo(last)<.11,`eye snapped ${src}/${boarded}/${cut}/${out?.kind}`);
        last=next;
      }
      assert.ok(out&&!a.cross);
      if(out.clearedDoor){assert.equal(out.kind,'board');assert.equal(src,'own');cleared++;}
      if(out.kind==='missed')returned++;
      if(out.kind==='alight')egress++;
      if(src==='incoming')assert.equal(out.kind,'missed');
      total++;
    }
  }
  assert.ok(cleared>0&&returned>40&&egress>0);
  console.log('tested',total,'early closes; safe inboard own board',cleared,'clear alight',egress,'returned',returned);
});

test('No long curb boarding starts inside the scheduled safety buffer',()=>{
  const native=network.paths.find(p=>p.route==='Green-E'&&p.primary&&p.stops.some(s=>s.name==='Riverway'));
  const f=fixture(native.id,'type7','Riverway'),door=f.doors.find(d=>d.car===0&&d.street);
  const a=new Traveler();a.stand(f.state.train,door.car,door.x,door.z);
  a.accept({kind:'alight',door,state:f.state});
  a.sync({...f.state,source:'incoming',remainingDwell:1.4});
  assert.equal(a.canCross,false);
  assert.equal(a.interact(),'waiting');
  assert.equal(a.crossing(door),false);
  a.sync({...f.state,source:'incoming',remainingDwell:8});
  assert.ok(a.canCross);
  assert.ok(a.crossing(door));
});

test('A deliberate board request during the post-alight safety hold is queued, not dropped',()=>{
  const f=fixture('Mattapan-_-0','pcc','Cedar Grove'),door=f.doors.find(d=>d.car===0&&d.stair);
  const {a,state}=justStart(f,door,false);
  const done=a.go(a.cross.duration+.01).outcome;
  assert.equal(done.kind,'alight');a.accept(done);a.sync(state);
  assert.ok(a.hold>.39);
  assert.equal(a.interact(),'crossing');
  for(let i=0;i<25&&!a.cross;i++)a.go(.026);
  assert.ok(a.cross,'new E request should survive the safety hold and start boarding');
});
