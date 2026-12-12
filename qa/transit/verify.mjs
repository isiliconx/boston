import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decodeFleet,decodeServiceAlerts,distanceMeters,fetchFleet,fetchServiceAlerts,scheduledFleet} from '../../src/transit.js';
const load = name => JSON.parse(readFileSync(new URL('../../data/'+name,import.meta.url)));
const network=load('network.json'), timetable=load('transit-schedule.json');
const primary=network.paths.filter(p=>p.primary);
const ids=new Set();
assert.equal(primary.length,18);
for (const p of network.paths) {
  assert(!ids.has(p.id),p.id);ids.add(p.id);
  assert(p.points.length > 20);
  assert(Math.abs(p.points.slice(1).reduce((sum,q,i)=>sum+distanceMeters(p.points[i],q),0)-p.length)<.001);
  assert.equal(p.sections[0].start,0);
  assert.equal(p.sections.at(-1).end,p.length);
  p.sections.forEach((s,i)=>{
    assert(Number.isFinite(s.end)&&s.end>s.start);
    assert(['bridge','tunnel','surface','viaduct','street'].includes(s.type));
    if (i) assert.equal(s.start,p.sections[i-1].end);
  });
  p.stops.forEach((s,i)=>{
    assert(s.name && s.id && s.d>=0 && s.d<=p.length);
    assert(s.arrive <= s.depart);
    assert([0,1,-1].includes(s.side));
    if (i) {
      assert(s.d > p.stops[i-1].d);
      assert(s.arrive >= p.stops[i-1].depart);
    }
  });
}
assert.equal(new Set(primary.flatMap(p=>p.stops.map(s=>s.parentId))).size,124);
for (const [route,dest] of Object.entries({
  Red:['Alewife','Ashmont','Braintree'],
  Orange:['Oak Grove','Forest Hills'],
  Blue:['Wonderland','Bowdoin'],
  'Green-B':['Government Center','Boston College'],
  'Green-C':['Government Center','Cleveland Circle'],
  'Green-D':['Union Square','Riverside'],
  'Green-E':['Medford/Tufts','Heath Street'],
  Mattapan:['Ashmont','Mattapan']
})) {
  assert.deepEqual(new Set(primary.filter(p=>p.route===route).map(p=>p.headsign)),new Set(dest));
}
let schedules=0;
for (const g of timetable.groups) {
  const p=network.paths.find(p=>p.id===g.pathId);
  assert(p);
  assert(timetable.services[g.serviceId]);
  assert.equal(g.times.length,2*p.stops.length);
  assert(g.times.every((t,i)=>!i||t>=g.times[i-1]));
  assert(g.departures.every((t,i)=>!i||t>=g.departures[i-1]));
  schedules+=g.departures.length;
}
assert.equal(schedules,35008);

const when = s=>Date.parse(s)/1000;
const snap = s=>scheduledFleet(network,timetable,when(s));
const service=snap('2026-12-21T14:30:00Z');
assert.equal(service.vehicles.length,100);
assert.equal(service.vehicles.filter(v=>v.route==='Blue').length,9);
assert.equal(snap('2026-12-12T17:30:00Z').vehicles.filter(v=>v.route==='Blue').length,2);
assert(snap('2026-12-12T06:30:00Z').vehicles.some(v=>v.route==='Mattapan'));
assert.equal(snap('2027-05-10T14:30:00Z').vehicles.length,0);
const overnight=snap('2026-12-12T06:30:00Z');
assert(overnight.vehicles.every(v=>v.id.startsWith('schedule-'+Date.UTC(2026,11,11)+'-')));
const dstPath={...primary[0],stops:primary[0].stops.slice(0,2)};
const dstSchedule={services:{spring:{start:20270314,end:20270314,days:64,exceptions:{}}},
  groups:[{pathId:dstPath.id,serviceId:'spring',departures:[300,7500],times:[0,0,300,300]}]};
const springAt=s=>scheduledFleet({paths:[dstPath]},dstSchedule,when(s));
assert(springAt('2027-03-14T04:06:00Z').vehicles.length===1); // GTFS Day begins before local midnight
assert(springAt('2027-03-14T06:06:00Z').vehicles.length===1);
assert(springAt('2027-03-14T07:06:00Z').vehicles.length===0);
const decodedAlerts=decodeServiceAlerts({data:[null,{id:'kent',attributes:{effect:'STATION_CLOSURE',header:'Kent Street station closure',severity:7,active_period:[{start:'2026-12-14T08:00:00Z',end:null}],informed_entity:[{route:'Green-C',direction_id:1,stop:'place-kntst'}]}}]},{now:when('2026-12-12T07:32:00Z')});
assert.equal(decodedAlerts[0].phase,'upcoming');
assert.deepEqual(decodedAlerts[0].entities,[{route:'Green-C',stop:'place-kntst',direction:1}]);


const red=network.paths.find(p=>p.id==='Red-1-1');
const davis=red.stops.find(s=>s.name==='Davis');
const entity=(id,updated,pattern,mode='REVENUE')=>({
  type:'vehicle',id,
  attributes:{latitude:davis.lat,longitude:davis.lon,bearing:280,updated_at:new Date(updated*1000).toISOString(),direction_id:1,current_status:'STOPPED_AT',label:'1911',revenue:mode,speed:null},
  relationships:{route:{data:{id:'Red'}},stop:{data:{id:davis.id}},trip:{data:{id:pattern}}}
});
const trip = (id,pattern) => ({type:'trip',id,attributes:{headsign:'Alewife'},relationships:{route_pattern:{data:{id:pattern}}}});
const now=when('2026-12-12T07:33Z');
const mocked={data:[entity('accurate',now-10,'A'),entity('stale',now-500,'A'),entity('ambiguous',now-10,'undefined'),entity('yard',now-10,'A','NON_REVENUE'),entity('future',now+500,'A')],included:[trip('A','Red-1-1')]};
const decoded=decodeFleet(network,mocked,{now});
assert.deepEqual(decoded.counts,{received:5,stale:1,unmapped:1,invalid:1,nonRevenue:1});
assert.equal(decoded.vehicles[0].pathId,red.id);
assert.equal(decoded.vehicles[0].d,davis.d);
assert.equal(decoded.vehicles[0].speed,0);
assert.equal(decoded.vehicles[0].speedSource,'stop status');
assert.throws(()=>decodeFleet(network,{},{}),/invalid vehicle/);
await assert.rejects(fetchFleet(network,{fetchImpl:async()=>new Response('{}',{status:429,headers:{'Retry-After':'15'}})}),e=>e.status===429&&e.retryAfter===15);
console.log(`Verified ${network.paths.length} directional patterns, ${primary.length} principal routes, 124 distinct GTFS parent stops, and ${schedules} published scheduled rail trips.`);
if (process.argv.includes('--live')) {
  const f=await fetchFleet(network,{signal:AbortSignal.timeout(30_000)});
  const alerts=await fetchServiceAlerts({signal:AbortSignal.timeout(30_000)});
  console.log(JSON.stringify({source:f.source,checkedAt:new Date(f.fetchedAt*1000).toISOString(),counts:f.counts,usable:f.vehicles.length,activeAlerts:alerts.map(a=>a.headline)},null,2));
}
