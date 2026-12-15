import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMetricFrame,sectionAt,kendallBridgeApproach} from '../src/geometry.js';
import {getTerrain} from '../src/city-terrain.js';
import {platformHalfLength} from '../src/station-profiles.js';
import {Run,scenario} from '../src/service.js';

const read=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const {paths}=read('network'),terrain=read('city-terrain'),alignment=read('transit-rail');
const frameFor=path=>createMetricFrame(path,terrain,alignment);
const getPath=id=>paths.find(path=>path.id===id);
const separated=type=>type==='tunnel'||type==='surface';
const grade=(frame,d)=>Math.tan(frame.pitch(d));
const launch=(path,frame,index)=>{
  const run=new Run(path,frame,scenario(path,index),'drive');
  run.advance(2);
  assert.ok(run.toggleDoors());
  run.advance(2);
  assert.ok(!run.interlock);
  return run;
};

test('Grade fit preserves all XY, protected elevated/street heights and low platform tangents',()=>{
  let checked=0;
  for(const path of paths){
    const f=frameFor(path),base=createMetricFrame(path,terrain,alignment,{fitStationGrades:false});
    assert.equal(f.lengthMeters,base.lengthMeters);
    for(let d=0;d<=f.lengthMeters;d++){
      const a=f.point(d),b=base.point(d),type=sectionAt(f.path,d).type;
      assert.equal(a.x,b.x);assert.equal(a.z,b.z);
      assert.ok(Math.abs(a.y-f.point(d+1).y)<.047,path.id+' rail grade at '+d);
      if(['bridge','street','viaduct'].includes(type)&&![-1,0,1].some(o=>kendallBridgeApproach(f.path,d+o,f.point(d+o).x)))assert.equal(a.y,b.y,path.id+' preserved '+type);
    }
    for(const s of f.path.stops){
      if(!separated(sectionAt(f.path,s.d).type))continue;
      checked++;
      const half=platformHalfLength(path.route,s);
      for(let d=s.d-half;d<s.d+half;d+=1){
        assert.ok(Math.abs(grade(f,d))<.0092,path.id+' berth grade at '+s.name);
      }
    }
  }
  assert.ok(checked>400);
});

test('Kendall/MIT shares a covered level datum and can start in P1 and decelerate in B1 on both Red branches both ways',()=>{
  for(const id of ['Red-3-0','Red-3-1','Red-1-0','Red-1-1']){
    const p=getPath(id),f=frameFor(p),i=p.stops.findIndex(s=>s.name==='Kendall/MIT'),d=f.path.stops[i].d;
    const old=createMetricFrame(p,terrain,alignment,{fitStationGrades:false});
    assert.ok(Math.abs(grade(old,d))>.03);
    const cover=frame=>{
      let min=Infinity;
      for(let offset=-67;offset<=67;offset++){
        const v=frame.point(d+offset);
        min=Math.min(min,getTerrain(terrain,v.x,v.z)-v.y);
      }
      return min;
    };
    assert.ok(cover(f)>6.75,id+' minimum modeled platform cover');
    for(let offset=-68;offset<=68;offset++)assert.ok(Math.abs(f.point(d+offset).y+6.42)<1e-8,id+' physical deck at '+offset);
    if(p.direction===1)assert.ok(cover(f)>cover(old)+.2,id+' improved cover on the previously shallow track');
    const run=launch(p,f,i);
    assert.equal(run.launchNotch,1);
    run.setLever(1);run.advance(4);
    assert.ok(run.d-d>1,id+' P1 advance');
    const speed=run.speed;
    run.setLever(-1);run.advance(2);
    assert.ok(run.speed<speed-.2,id+' B1 decelerates');
  }
});

test('All eligible separated berths permit P1 departure and B1 deceleration',()=>{
  for(const p of paths){
    const f=frameFor(p);
    for(let i=0;i<f.path.stops.length-1;i++){
      const s=f.path.stops[i];
      if(!separated(sectionAt(f.path,s.d).type))continue;
      const run=launch(p,f,i);
      run.setLever(1);run.advance(4);
      assert.ok(run.d>s.d+.65,p.id+' P1 at '+s.name);
      const speed=run.speed;
      run.setLever(-1);run.advance(2);
      assert.ok(run.speed<speed-.12,p.id+' B1 at '+s.name);
    }
  }
});

test('Steep street stays steep and offers finite higher notch suggestions',()=>{
  const p=getPath('Green-B-812-0'),f=frameFor(p),i=p.stops.findIndex(s=>s.name==='Warren Street');
  const run=launch(p,f,i);
  assert.ok(grade(f,run.d)>.039);
  run.setLever(1);run.advance(2);
  assert.equal(run.speed,0);
  assert.equal(run.launchNotch,2);
  assert.equal(run.message,'Uphill grade · use P2');
  run.setLever(run.launchNotch);run.advance(3);
  assert.ok(run.speed>.2);
  const rev=getPath('Green-B-812-1'),g=frameFor(rev),other=launch(rev,g,rev.stops.findIndex(s=>s.name==='Warren Street'));
  other.setLever(1);other.advance(2);
  other.setLever(-1);other.advance(1);
  assert.equal(other.holdingBrakeNotch,2);
  assert.equal(other.message,'Downhill grade · use B2');
  const speed=other.speed;
  other.setLever(-other.holdingBrakeNotch);other.advance(2);
  assert.ok(other.speed<speed);
});

test('Gravity integrates a varying grade over the correct rolling-stock footprint',()=>{
  const p=getPath('Red-3-0'),d=p.stops.find(x=>x.name==='Kendall/MIT').d;
  const f={pitch:s=>Math.abs(s-d)<1?.04:0,curve:()=>0};
  const narrow=new Run(p,f,{...scenario(p),d,status:'IN_TRANSIT_TO',speed:4},'drive');
  assert.equal(narrow.gradeSamples.length,12);
  assert.ok(Math.max(...narrow.gradeSamples.map(([offset])=>offset))>60);
  assert.equal(narrow.gradeLoad(d),0,'a tiny uphill section under the center of the consist is not a full-consist grade');
  f.pitch=()=>.04;
  assert.ok(Math.abs(narrow.gradeLoad(d)-Math.sin(.04)*9.80665)<1e-12);
  f.pitch=()=>-.04;
  assert.ok(Math.abs(narrow.gradeLoad(d)+Math.sin(.04)*9.80665)<1e-12);
});
