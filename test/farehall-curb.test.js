import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene} from 'three';
import network from '../data/network.json' with {type:'json'};
import {stationVisits} from '../src/station-visits.js';
import {visitProfile} from '../src/visit-profile.js';
import {fareOutlookLayout,createFareOutlook} from '../src/farehall-outlook.js';
import {curbParking} from '../src/farehall-curb.js';
import {roadVehicleOverlaps} from '../src/road-traffic-clearance.js';
import {fareKit} from '../src/farehall-kit.js';
const read=k=>JSON.parse(readFileSync(new URL('../data/'+k+'.json',import.meta.url)));
const data={...read('city-world'),terrain:read('city-terrain')};

test('the two parking lots occupy measured rows on the public side, nowhere near either track or another vehicle',t=>{
 let n=0,clear=Infinity,layovers=0;
 const seen=new Set();
 for(const path of network.paths)if(path.primary)for(const stop of path.stops){
  if(!['Riverside','Wellington'].includes(stop.name)||seen.has(stop.id))continue;
  seen.add(stop.id);
  const option=stationVisits(path,stop)[0],profile=visitProfile(option);
  for(const quality of ['low','medium','high']){
   const spec={profile,option,data,quality};
   const layout=fareOutlookLayout(spec);
   const plan=curbParking(layout,profile,option,layout.grade);
   assert.ok(plan.cars.length>=24);
   for(const [i,c]of plan.cars.entries()){
    const {x,y,z}=c.ride.position;
    assert.ok((x>9||z<-profile.rear-6)&&Math.abs(y-layout.grade(x,z))<.021);
    assert.ok(Math.abs(c.ride.orientation.length()-1)<1e-6);
    clear=Math.min(clear,c.away);n++;
    for(const d of plan.cars.slice(0,i))
     assert.ok(!roadVehicleOverlaps(c.ride,c.model,d.ride,d.model,.05));
   }
   for(const bus of plan.buses){
    assert.ok(bus.clearance>10);layovers++;
    for(const d of plan.cars)
     assert.ok(Math.hypot(d.ride.position.x-bus.x,d.ride.position.z-bus.z)>bus.l*.5+3);
    for(const other of plan.buses)if(other!==bus)
     assert.ok(Math.hypot(other.x-bus.x,other.z-bus.z)>(bus.l+other.l)*.5);
   }
   assert.equal(curbParking(layout,profile,{...option,path:null},layout.grade).cars.length,0);
   if(quality==='low'){
    const scene=new Scene(),kit=fareKit(scene,quality);
    const plot=createFareOutlook({...spec,kit,scene});
    assert.ok(plot.stats.parked>=21);
    assert.equal(plot.stats.layover,profile.id==='welln'?4:0);
    plot.update({night:1,wet:.8});kit.finish();
    plot.dispose();kit.dispose();
    assert.equal(scene.children.length,0);
   }
  }
 }
 t.diagnostic(n+' poses, '+layovers+' bus poses, '+clear.toFixed(2)+' m minimum footprint-to-service-path clearance');
 assert.equal(seen.size,4);assert.ok(clear>11&&layovers===24);
});
