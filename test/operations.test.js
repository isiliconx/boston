import test from 'node:test';
import assert from 'node:assert/strict';
import net from '../data/network.json' with {type:'json'};
import {createFrame,createMetricFrame,mapGeometry} from '../src/geometry.js';
import terrain from '../data/city-terrain.json' with {type:'json'};
import alignment from '../data/transit-rail.json' with {type:'json'};
import {Run,scenario} from '../src/service.js';

for(const p of net.paths){
  test(p.id+' • all stops, grade and terminal',()=>{
    const f=createMetricFrame(p,terrain,alignment),events=[];
    const corrected=alignment.profiles[p.id],geo=mapGeometry(p);
    // GTFS measures a smoothed schedule corridor; the independently mapped
    // running rail may be tens of metres to one side under the city.
    assert.ok(Math.abs(f.lengthMeters/p.length-1)<.015);
    assert.ok(p.stops.length>=2);
    for(let d=0;d<p.length;d+=corrected.step){
      const u=f.fromNative(d),v=f.point(u),gx=geo.at(d);
      assert.ok(Number.isFinite(f.yaw(u)));
      assert.ok(Math.abs(f.pitch(u))<.047);
      assert.ok(f.spacing(u)>=4.34);
      assert.ok(Math.abs(f.toNative(u)-d)<1e-7);
      const a=geo.at(d-8),b=geo.at(d+8),tangent=Math.atan2(b.x-a.x,a.z-b.z);
      const off=corrected.offsets[d/corrected.step],x=gx.x+off*Math.cos(tangent),z=gx.z+off*Math.sin(tangent);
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
