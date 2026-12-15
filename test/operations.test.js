import test from 'node:test';
import assert from 'node:assert/strict';
import net from '../data/network.json' with {type:'json'};
import {createFrame,createMetricFrame,mapGeometry} from '../src/geometry.js';
import terrain from '../data/city-terrain.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import {Run,scenario} from '../src/service.js';

// A short-turn GTFS shape may be clipped inside its first or final platform.
// Compare with the independently sampled OSM offsets on the full shape at
// homologous stop marks, never with an extrapolated end of the cut shape.
function surveyedRun(p,frame){
  const survey=frame.throughId?net.paths.find(q=>q.id===frame.throughId):p;
  assert.equal(survey.route,p.route);assert.equal(survey.direction,p.direction);
  const first=survey.stops.findIndex(s=>s.id===p.stops[0].id);
  const marks=p.stops.map((s,i)=>{
    const t=survey.stops[first+i];
    assert.equal(t.id,s.id);assert.equal(t.side,s.side);
    return t.d-s.d;
  });
  // Independently bound the correction at each end. A detour of the same
  // name, a new alignment or skipped stop must not silently qualify.
  const mappedEastSomervilleOrigin=p.id==='Green-E-86-1'&&p.stops[0].id==='70513'&&p.stops[0].d===0&&
    survey.id==='Green-E-C1-1'&&Math.abs(survey.stops[first].d-9758.213)<.001;
  assert(marks.every((d,i)=>Math.abs(d-marks[1])<(i===0&&mappedEastSomervilleOrigin?88:70)));
  if(mappedEastSomervilleOrigin){
    // This known short shape starts in-platform. Its upstream boarding
    // marker now follows the shared OSM footprint on both live directions.
    const full=createMetricFrame(survey,terrain,alignment);
    assert(frame.point(0).distanceTo(full.point(full.path.stops[first].d))<1e-6);
  }
  assert(marks.slice(1,-1).every(d=>Math.abs(d-marks[1])<.1));
  const at=d=>{
    const k=p.stops.findIndex(s=>s.d>=d);
    if(k<=0)return d+marks[k===0?0:marks.length-1];
    const t=(d-p.stops[k-1].d)/(p.stops[k].d-p.stops[k-1].d);
    return d+marks[k-1]*(1-t)+marks[k]*t;
  };
  return {survey,at};
}

for(const p of net.paths){
  test(p.id+' • all stops, grade and terminal',()=>{
    const f=createMetricFrame(p,terrain,alignment),events=[];
    const {survey,at}=surveyedRun(p,f);
    const corrected=alignment.profiles[survey.id],geo=mapGeometry(survey);
    // GTFS measures a smoothed schedule corridor; the independently mapped
    // running rail may be tens of metres to one side under the city.
    assert.ok(Math.abs(f.lengthMeters/(at(p.length)-at(0))-1)<.015);
    assert.ok(p.stops.length>=2);
    for(let d=0;d<p.length;d+=corrected.step){
      const u=f.fromNative(d),v=f.point(u),ref=at(d),gx=geo.at(ref);
      assert.ok(Number.isFinite(f.yaw(u)));
      assert.ok(Math.abs(f.pitch(u))<.047);
      // Parallel Kendall tracks have measured/model-fit center spacing
      // around 3.7 m; the generic 4.35 m opposite-track proxy never matched.
      const kendall=p.route==='Red'&&f.path.stops.some(s=>s.parentId==='place-knncl'&&Math.abs(s.d-u)<90);
      assert.ok(f.spacing(u)>=(kendall?3.67:4.34),'track center spacing at '+d);
      assert.ok(Math.abs(f.toNative(u)-d)<1e-7);
      const a=geo.at(ref-8),b=geo.at(ref+8),tangent=Math.atan2(b.x-a.x,a.z-b.z);
      const j=Math.min(corrected.offsets.length-2,Math.floor(ref/corrected.step));
      const t=(ref-j*corrected.step)/Math.min(corrected.step,survey.length-j*corrected.step);
      const off=corrected.offsets[j]*(1-t)+corrected.offsets[j+1]*t;
      const x=gx.x+off*Math.cos(tangent),z=gx.z+off*Math.sin(tangent);
      assert.ok(Math.hypot(v.x-x,v.z-z)<5.2,'smoothed vs surveyed overlay at '+d);
      const meter=f.point(u+8).distanceTo(v)/8;
      assert.ok(meter>.97&&meter<1.005,'arc-length spacing at '+d);
    }
    const run=new Run(p,f,scenario(p),'ride',ev=>events.push(ev.kind+' '+ev.station));
    for(let t=0;t<8500&&!run.ended;t++){
      run.advance(1);
      if(run.interlock)assert.equal(run.speed,0);
    }
    assert.equal(run.missed,0);
    assert.equal(run.served,p.stops.length-1);
    assert.equal(run.ended,true);
    assert.equal(run.d,f.path.stops.at(-1).d);
    assert.deepEqual(events.filter(e=>e.startsWith('arrive ')),p.stops.slice(1).map(s=>'arrive '+s.name));
  })
}
test('Manual controls • starting interlock, throttle, coast and full stop',()=>{
  const p=net.paths[0],f=createFrame(p);
  const run=new Run(p,f,scenario(p),'drive');
  run.advance(2);
  run.setLever(4);run.advance(1);
  assert.equal(run.speed,0);
  assert.ok(run.toggleDoors());run.advance(2);
  run.setLever(4);run.advance(9);
  assert.ok(run.speed>6);
  assert.ok(!run.toggleDoors());
  run.setLever(0);run.advance(4);
  assert.ok(run.speed>4);
  run.setLever(-5);run.advance(8);
  assert.equal(run.speed,0);
  assert.ok(!run.toggleDoors());
  run.handBack();run.advance(260);
  assert.ok(run.served>0);
});
