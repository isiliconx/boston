import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMetricFrame,sectionAt} from '../src/geometry.js';
import {platformNavigation,platformSpecs} from '../src/station-navigation.js';
import {createIslandTransfer,islandMatches} from '../src/island.js';
import {FLEET} from '../src/trainSpec.js';
import {getTerrain} from '../src/city-terrain.js';
import {gaugeEnvelope,profile,stationHalfLength} from '../src/station-profiles.js';

const read=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const network=read('network'),terrain=read('city-terrain'),alignment=read('transit-rail');
const path=id=>network.paths.find(p=>p.id===id);
const stop=(p,name)=>p.stops.find(s=>s.name===name);
const frames=new Map();
function frame(p){
  if(!frames.has(p.id))frames.set(p.id,createMetricFrame(p,terrain,alignment));
  return frames.get(p.id);
}
function model(p,name){
  const f=frame(p),s=stop(f.path,name);
  return {frame:f,stop:s,nav:platformNavigation({route:p.route,stop:s,type:sectionAt(f.path,s.d).type,frame:f})};
}
function transfer(a,b){
  return createIslandTransfer({fromFrame:a.frame,fromStop:a.stop,toFrame:b.frame,toStop:b.stop});
}
const orange0=path('Orange-3-0'),orange1=path('Orange-3-1');
const red=['Red-3-0','Red-3-1','Red-1-0','Red-1-1'].map(path);
const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const near=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);

test('Only one verified physical island with exact directional GTFS child IDs matches',()=>{
  for(const [name,a,b] of [['Assembly','70278','70279'],['Malden Center','70034','70035']]){
    const from=stop(orange0,name),to=stop(orange1,name);
    assert.equal(from.id,a);assert.equal(to.id,b);
    for(const [src,station,target,id] of [[orange0,from,orange1,b],[orange1,to,orange0,a]]){
      const matches=islandMatches(network,src,station);
      assert.deepEqual(matches.map(({path,stop,index,direction})=>[path.id,stop.id,index,direction]),
        [[target.id,id,target.stops.findIndex(s=>s.id===id),target.direction]]);
      const terminus={...target,stops:target.stops.slice(0,matches[0].index+1)};
      assert.deepEqual(islandMatches({paths:[src,terminus]},src,station),[]);
      assert.deepEqual(islandMatches(network,src,{...station,id}),[]);
      assert.deepEqual(islandMatches(network,src,{...station,side:1}),[]);
    }
  }
  for(const [id,name] of [['Red-3-0','Kendall/MIT'],['Red-3-0','JFK/UMass'],['Orange-3-0','Wellington'],
    ['Green-E-C1-0','Ball Square'],['Red-3-0','Porter'],['Blue-6-0','Maverick']]){
    assert.deepEqual(islandMatches(network,path(id),stop(path(id),name)),[]);
  }
  assert.equal(transfer(model(orange0,'Assembly'),model(orange1,'Malden Center')),null);
});

for(const name of ['Assembly','Malden Center'])test(name+' exact world point, orientation and walking clearance survive reversal',()=>{
  const a=model(orange0,name),b=model(orange1,name),t=transfer(a,b);
  assert.ok(t);
  assert.ok(t.forward.some(([lo,hi])=>hi-lo>=4));
  assert.ok(t.reverse.some(([lo,hi])=>hi-lo>=4));
  assert.ok(t.canWalkAcross(a.stop.d));
  assert.ok(t.canWalkAcross(b.stop.d,true));
  let mapped=0,maxFloor=0,blocked=0;
  for(const [from,to,fwd,back] of [[a,b,t.project,t.unproject],[b,a,t.unproject,t.project]]){
    for(let offset=-21;offset<=21;offset+=.4){
      const d=from.stop.d+offset,s=from.nav.sample(d,-1);
      for(let x=s.minX+.25;x<s.maxX-.249;x+=.22){
        const src={d,x,y:s.floor,yaw:1.37};
        const dst=fwd(src);
        if(!dst){blocked++;continue}
        mapped++;maxFloor=Math.max(maxFloor,Math.abs(dst.verticalOffset));
        const expected=from.frame.point(src.d,src.x,src.y),observed=to.frame.point(dst.d,dst.x,dst.y);
        assert.ok(expected.distanceTo(observed)<1e-5);
        assert.ok(angle(from.frame.yaw(src.d)+src.yaw,to.frame.yaw(dst.d)+dst.yaw)<1e-9);
        const reverse=back(dst);
        assert.ok(reverse,'approval is reversible');
        near(reverse.d,src.d);near(reverse.x,src.x);near(reverse.y,src.y);
        assert.ok(angle(reverse.yaw,src.yaw)<1e-9);
      }
    }
  }
  assert.ok(mapped>5000);
  assert.ok(blocked>100,'fixture or deck conflicts are refused rather than clamped');
  assert.ok(maxFloor>.035&&maxFloor<.10,'retain exact feet height despite unequal decks');
  assert.equal(t.project({d:a.stop.d,x:0,yaw:0}),null,'never stand on the rails');
  assert.equal(t.project({d:a.stop.d+25,x:-5}),null,'never silently expand the surveyed overlap');
  assert.equal(t.project({d:a.stop.d,x:-5,y:7}),null,'do not project a roof/mezzanine position as a walker');
});

test('Actual Orange car-door positions support reversible near-edge geometry in both directions',()=>{
  const car=FLEET.orange;
  for(const name of ['Assembly','Malden Center']){
    const a=model(orange0,name),b=model(orange1,name),t=transfer(a,b);
    for(const [target,fromTarget,rev] of [[a,t.project,true],[b,t.unproject,false]]){
      let matched=0;
      for(let i=0;i<car.cars;i++)for(const z of car.doors){
        const d=target.stop.d+(car.cars*.5-i-.5)*car.length+z;
        if(Math.abs(d-target.stop.d)>20)continue;
        const edge=target.nav.sample(d,-1).edge;
        const pose=fromTarget({d,x:edge-.38,yaw:.9});
        if(!pose)continue;
        const actual={d,edge,half:car.doorW*.5,side:-1};
        const enter=t.entry(pose,actual,rev);
        assert.ok(enter);
        near(enter.edgeDistance,.38);near(enter.doorOffset,0);
        assert.equal(t.entry(pose,{...actual,d:d+2},rev),null);
        assert.equal(t.entry(pose,{...actual,side:1},rev),null);
        assert.equal(t.entry(pose,{...actual,edge:edge+.6},rev),null);
        matched++;
      }
      assert.ok(matched>=2,`${name} has reachable real door coordinates in each direction`);
    }
  }
});

test('Park Street Red matches only the audited dual berth from the center-platform doors',()=>{
  for(const p of red){
    const s=stop(p,'Park Street'),other=1-p.direction,opposite=String(70075+other);
    assert.equal(s.side,0);
    for(const sourceSide of [undefined,0,1])assert.deepEqual(islandMatches(network,p,s,{sourceSide}),[]);
    const matches=islandMatches(network,p,s,{sourceSide:-1});
    assert.equal(matches.length,2);
    assert.equal(matches[0].path.id,p.id.slice(0,-1)+other,'same branch first');
    assert.ok(matches.every(m=>m.stop.id===opposite&&m.direction===other));
    const preferredPathId=matches[1].path.id;
    assert.deepEqual(islandMatches(network,p,s,{sourceSide:-1,preferredPathId}),matches.slice(1));
    assert.deepEqual(islandMatches(network,p,s,{sourceSide:-1,preferredPathId:'Green-B-812-0'}),[]);
    assert.deepEqual(islandMatches(network,p,{...s,id:opposite},{sourceSide:-1}),[]);
    assert.deepEqual(islandMatches(network,p,{...s,layout:'island'},{sourceSide:-1}),[]);
    assert.deepEqual(islandMatches(network,{...p,id:`Red-8-${p.direction}`},s,{sourceSide:-1}),[]);
  }
});

test('Park Street Red shared grade retains full-width tunnel roof cover and exact reference plan alignment',()=>{
  const center=model(red[0],'Park Street');
  for(const p of red){
    const a=model(p,'Park Street'),{d}=a.stop,f=a.frame;
    near(f.point(d).y,center.frame.point(center.stop.d).y,1e-6);
    const spec=profile('Red',a.stop,'tunnel',p.direction);
    const walls=platformSpecs(f,d,gaugeEnvelope('Red').edge,0,spec,'Red').walls;
    const half=stationHalfLength('Red',a.stop),before=createMetricFrame(p,terrain,alignment,{fitStationGrades:false});
    let cover=Infinity;
    for(let j=-half;j<=half;j+=.5){
      assert.equal(f.point(d+j).x,before.point(d+j).x);
      assert.equal(f.point(d+j).z,before.point(d+j).z);
      if(Math.abs(j)<=67)near(Math.tan(f.pitch(d+j)),p.direction===0?-.005:.005,1e-6);
      const [left,right]=walls(d+j,f.spacing(d+j));
      for(let k=0;k<=100;k++){
        const q=f.point(d+j,left+(right-left)*k/100,spec.roof+.42);
        cover=Math.min(cover,getTerrain(terrain,q.x,q.z)-q.y);
      }
    }
    assert.ok(cover>2.4,`${p.id} modeled terrain above station crown: ${cover} m`);
  }
});

test('Park Street Red overlap is bidirectional, fixture-aware and maps real doorway geometry on all five fleet types',()=>{
  for(const p of red)for(const q of red.filter(q=>q.direction!==p.direction)){
    const a=model(p,'Park Street'),b=model(q,'Park Street');
    const options={fromFrame:a.frame,fromStop:a.stop,toFrame:b.frame,toStop:b.stop};
    assert.equal(createIslandTransfer(options),null);
    assert.equal(createIslandTransfer({...options,sourceSide:1}),null);
    const t=createIslandTransfer({...options,sourceSide:-1});
    assert.ok(t&&t.forward.some(([lo,hi])=>hi-lo>=4)&&t.reverse.some(([lo,hi])=>hi-lo>=4));
    assert.equal(t.project({d:a.stop.d,x:a.nav.sample(a.stop.d,1).edge+.66,side:1}),null);
    assert.equal(t.project({d:a.stop.d,x:0,side:-1}),null);
    let mapped=0,blocked=0;
    for(let j=-20.75;j<=20.75;j+=.25){
      const d=a.stop.d+j,s=a.nav.sample(d,-1);
      for(let x=s.edge-.28;x>=s.back+.28;x-=.2){
        const pose={d,x,y:s.floor,yaw:1.25,side:-1},m=t.project(pose);
        if(!m){blocked++;continue}
        assert.ok(Math.abs(m.verticalOffset)<.002);
        assert.ok(a.frame.point(d,x,pose.y).distanceTo(b.frame.point(m.d,m.x,m.y))<1e-5);
        const r=t.unproject(m);assert.ok(r);
        near(r.d,d);near(r.x,x);near(r.y,pose.y);near(r.yaw,pose.yaw);
        mapped++;
      }
    }
    assert.ok(mapped>4400);
    assert.ok(blocked>60,'fixture and edge conflicts refuse rather than project a walker onto a rail');
    for(const [key,car] of Object.entries(FLEET).filter(([k])=>k.startsWith('red'))){
      let usable=0;
      for(let i=0;i<car.cars;i++)for(const z of car.doors){
        const d=b.stop.d+(car.cars*.5-i-.5)*car.length+z;
        const edge=b.nav.sample(d,-1).edge,from=t.unproject({d,x:edge-.37});
        if(!from)continue;
        const d0={d,edge,half:car.doorW*.5,side:-1};
        assert.ok(t.entry(from,d0));
        assert.equal(t.entry(from,{...d0,side:1}),null);
        assert.equal(t.entry(from,{...d0,d:d+2}),null);
        usable++;
      }
      assert.ok(usable>=6,`${p.id} with ${q.id} has ${usable} reachable ${key} doors`);
    }
  }
});
