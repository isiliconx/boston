// Optional, read-only service audit. Capture public reports once, then replay
// the same file against both builds. No renderer or physical walker is involved.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,appendFileSync,mkdirSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {fetchFleet} from '../../src/transit.js';
import {PlatformService,boardRun} from '../../src/platform-service.js';
import {PlatformPA} from '../../src/platform-pa.js';
import {createMetricFrame} from '../../src/geometry.js';
import {Run,lineOf,trainLabel} from '../../src/service.js';
import {FLEET,chooseFleet} from '../../src/trainSpec.js';
import network from '../../data/network.json' with {type:'json'};
import terrain from '../../data/city-terrain.json' with {type:'json'};
import rail from '../../data/transit-rail.json' with {type:'json'};

const [mode,file,number]=process.argv.slice(2);
if(!file||!['--capture','--replay'].includes(mode)){
  throw Error('Use --capture .tmp/feed.ndjson 81 or --replay .tmp/feed.ndjson');
}
if(mode==='--capture') {
  const count=Number(number);
  assert(Number.isInteger(count)&&count>=1&&count<=121,'Use 1 to 121 polls');
  assert(/^\.tmp\/[A-Za-z0-9_-]+\.ndjson$/.test(file),'Save the raw sample in .tmp only');
  mkdirSync('.tmp',{recursive:true});
  writeFileSync(file,'',{flag:'wx'});
  let previous=[],errors=0;
  for(let index=0;index<count;index++){
    const began=performance.now();
    try{
      // Intentionally stress gaps with a tighter per-request timeout than
      // the client. The player is NOT expected to share this dropout rate.
      const response=await fetchFleet(network,{previous,signal:AbortSignal.timeout(11500)});
      const {vehicles,fetchedAt,counts}=response;
      const fleet=vehicles.map(({id,pathId,d,speed,status,updated,route,direction,stopId,stationId,tripId,headsign})=>
        ({id,pathId,d,speed,status,updated,route,direction,stopId,stationId,tripId,headsign}));
      appendFileSync(file,JSON.stringify({index,fetchedAt,counts,fleet})+'\n');
      console.log(index+1,new Date(fetchedAt*1000).toISOString(),fleet.length);
      previous=vehicles;errors=0;
    }catch(e){
      console.warn('Missed poll',index+1,e.status??e.message);
      if(e.status||++errors===3)throw e;
    }
    if(index+1<count)await delay(Math.max(0,15000+began-performance.now()));
  }
}else{
  const samples=readFileSync(file,'utf8').trim().split('\n').map(s=>JSON.parse(s));
  assert(samples.length>0&&samples.length<=121);
  const start=samples[0].fetchedAt,end=samples.at(-1).fetchedAt;
  assert(Number.isFinite(start)&&Number.isFinite(end)&&end-start<=3600);
  for(const [i,s] of samples.entries()){
    assert(Number.isFinite(s.fetchedAt)&&(!i||s.fetchedAt>samples[i-1].fetchedAt));
    assert(s.fleet.length<=300&&s.fleet.every(v=>v.id&&v.pathId&&v.route&&Number.isFinite(v.updated)&&Number.isFinite(v.d)));
  }
  // Journey imports the interface's preview catalog. The following test
  // uses only its service methods and therefore supplies an empty catalog.
  globalThis.PREVIEW_ASSETS={};
  const {Journey}=await import('../../src/journey.js');
  // Optional backward compatibility ONLY for pre-registration recordings:
  // these have path-relative distances but no raw GPS. Never apply this
  // correction to the current feed or a recording made by this version.
  const legacy=number==='--legacy-71';
  if(number!=null&&!legacy)throw Error('Unknown replay option');
  let registeredStops=0,rebased=0,interpolated=0;
  if(legacy)for(const s of samples)for(const v of s.fleet){
    const path=network.paths.find(p=>p.id===v.pathId);
    if(v.status==='STOPPED_AT'){
      const mark=path?.stops.find(t=>t.id===v.stopId);
      if(mark&&v.d===mark.gtfsProjectionD){v.d=mark.d;registeredStops++}
    }
    const q=path?.turnback;
    if(!q)continue;
    const delta=path.length-q.priorLength;
    const oldOrigin=q.departure?0:q.priorLength;
    const currentOrigin=q.departure?0:path.length;
    const before=Math.abs(v.d-oldOrigin);
    if(before>=q.priorJoin){
      if(q.departure){v.d+=delta;rebased++}
      continue;
    }
    if(v.status==='STOPPED_AT'&&v.stopId===q.stopId&&Math.abs(v.d-q.priorD)<.001){
      v.d=currentOrigin;rebased++;continue;
    }
    const next=path.stops.at(q.departure?1:-2);
    const priorNext=q.departure?next.d-delta:next.d;
    if(v.status==='STOPPED_AT'&&v.stopId===next.id&&Math.abs(v.d-priorNext)<.003){
      v.d=next.d;rebased++;continue;
    }
    // Lost the old GPS position inside the replaced end segment. Use
    // proportional progress only on this short piece and report its count.
    const ratio=(before-Math.abs(q.priorD-oldOrigin))/(q.priorJoin-Math.abs(q.priorD-oldOrigin));
    v.d=currentOrigin+(q.departure?1:-1)*Math.max(0,ratio)*(q.priorJoin+delta);
    interpolated++;
  }
  const service=new PlatformService({network});
  const frames=new Map(),paths=new Map(network.paths.map(p=>[p.id,p]));
  const getFrame=path=>{
    if(!frames.has(path.id))frames.set(path.id,createMetricFrame(path,terrain,rail));
    return frames.get(path.id);
  };
  const key=(route,direction,stop)=>lineOf(route)+'/'+direction+'/'+stop;
  const id=v=>v.id+'/'+(v.tripId??'')+'/'+v.stopId;
  const active=new Set(samples.flatMap(s=>s.fleet.map(v=>v.pathId)));
  const places=new Map(),seen=new Set(),fresh=new Set(),open=new Set(),pairs=new Set();
  // One entry per displayed trajectory, not per report. A signal gap can
  // end a trajectory; a later report can start another for the same train.
  const entries=new WeakSet(),reached=new WeakSet(),runIns=new WeakSet();
  const motion={origin:0,alreadyStopped:0,runIns:0,runInsToBoarding:0,confirmedAtEntry:0};
  let moments=0,denied=0;
  const actualNow=Date.now;
  let now=start;
  Date.now=()=>Math.round(now*1000);
  try{
    for(const p of network.paths){
      if(!active.has(p.id))continue;
      const frame=getFrame(p);
      for(const stop of frame.path.stops.slice(0,-1)){
        const k=key(p.route,p.direction,stop.id);
        if(places.has(k))continue;
        const run={path:frame.path,frame,stop,light:p.route.startsWith('Green')||p.route==='Mattapan',vehicle:{id:'off-platform'}};
        places.set(k,{stop,wait:service.wait({run,mode:'live',now})});
      }
    }

    // An observer stays at each directional platform. Replay actual receipt
    // times, rather than evenly spacing successes or filling missing polls.
    const tick=(fleet,dt)=>{
      for(const [k,a] of places){
        const q=a.wait.update({fleet,dt,now});
        const train=a.wait.active;
        if(q.visible&&train&&!entries.has(train)){
          entries.add(train);
          if(q.stopIndex===0)motion.origin++;
          else if(now===start&&q.phase==='boarding')motion.alreadyStopped++;
          else{
            assert(q.phase==='approach'&&q.door===0&&q.d<a.stop.d-1,
              'Through trains must enter short of the berth with doors closed');
            runIns.add(train);motion.runIns++;
            if(train.call.confirmed)motion.confirmedAtEntry++;
          }
        }
        if(!q.canBoard)continue;
        assert(q.visible&&q.speed===0&&Math.abs(q.d-a.stop.d)<.001,'Board only at rest at the berth');
        if(runIns.has(train)&&!reached.has(train)){
          reached.add(train);motion.runInsToBoarding++;
        }
        const v=q.vehicle,live=fleet.find(z=>z.id===v.id&&z.tripId===v.tripId);
        assert(q.phase==='boarding'&&q.door>=.92&&live&&live.status==='STOPPED_AT');
        assert(live.pathId===q.path.id&&live.updated===v.updated&&now-live.updated<45);
        assert(key(live.route,live.direction,live.stopId)===k&&!live.manual&&!live.isScheduled);
        moments++;
        if(open.has(id(v)))continue;
        // Ask the real transfer code without consuming this observer's wait.
        const fork=()=>Object.assign(Object.create(Object.getPrototypeOf(a.wait)),a.wait);
        const claim=fork().board({now});assert(claim?.live);
        const ride=boardRun(claim,getFrame(q.path));
        assert(ride.live&&ride.docked&&ride.confirmedLiveBerth&&ride.stop.id===a.stop.id);
        assert.equal(fork().board({now:live.updated+45}),null);
        denied++;
        if(a.previous&&a.previous!==v.id)pairs.add(k);
        a.previous=v.id;open.add(id(v));
      }
    };
    for(const [i,s] of samples.entries()){
      for(const v of s.fleet){
        if(v.status!=='STOPPED_AT'||!v.stopId)continue;
        const a=places.get(key(v.route,v.direction,v.stopId));
        const m=a?.wait.matchesByPath.get(v.pathId);
        if(!m)continue;
        seen.add(id(v));
        if(s.fetchedAt-v.updated<45&&Math.abs(v.d-m.stop.d)<45)fresh.add(id(v));
      }
      while(i&&now<s.fetchedAt-.25){now+=.25;tick(samples[i-1].fleet,.25)}
      const elapsed=s.fetchedAt-now;now=s.fetchedAt;
      tick(s.fleet,elapsed);
    }

    // A second cohort starts already on each confirmed train. Allow four
    // seconds to exit before testing the ownership and expiry of its model.
    // Score only observations with at least two more minutes in the sample.
    const starts=new Set();
    const exits={eligible:0,lostBeforeMoving:0,retained:0,resumed:0,movedWhileVisible:0,removedBeforeMoving:0};
    for(const [index,s] of samples.entries()){
      for(const v of s.fleet){
        if(v.status!=='STOPPED_AT'||!v.stopId||s.fetchedAt-v.updated>38||starts.has(id(v)))continue;
        const p=paths.get(v.pathId);
        if(!p)continue;
        const i=p.stops.findIndex(q=>q.id===v.stopId);
        if(i<0||i===p.stops.length-1||Math.abs(p.stops[i].d-v.d)>=45)continue;
        const frame=getFrame(p),stop=frame.path.stops[i];
        now=s.fetchedAt;
        const r=new Run(p,frame,v,'ride');
        if(!r.commandOpen||!r.confirmedLiveBerth||!r.docked)continue;
        starts.add(id(v));now+=4;
        if(now+120>end)continue;
        exits.eligible++;r.advance(4);
        const stock=FLEET[chooseFleet(p.route,trainLabel(v),v.fleet)];
        const j=Object.create(Journey.prototype);
        j.g={run:r,event(){},renderStatic(){}};
        j.a={outside:true,station:stop};
        // Replay a listener standing on the platform, outside any transfer passage.
        j.transfers={active:false};j.platformPA=new PlatformPA();
        j.w={train:{total:stock.length*stock.cars},setIncoming(){},discardDeparted(){this.departedDisposed=true}};
        j.wait=service.wait({run:r,stop,mode:'live',departedId:v.id,now});
        j.island=null;j.gone=false;j.exitedAt=4;j.elapsed=4;j.scheduleNow=now;
        let src=index,lost=false,held=false,resumed=false,moved=false;
        const until=Math.min(now+150,end);
        while(now<until&&!j.gone){
          while(src<samples.length-1&&samples[src+1].fetchedAt<=now+.00001){
            const obs=samples[++src].fleet.find(o=>o.id===v.id&&o.tripId===v.tripId);
            if(obs)r.observe(obs);
          }
          const dt=Math.min(.1,until-now,src<samples.length-1?samples[src+1].fetchedAt-now:Infinity);
          if(!(dt>0))break;
          j.elapsed+=dt;now+=dt;j.scheduleNow=now;r.advance(dt);
          j.serviceStep(dt,{now,fleet:samples[src].fleet});
          moved||=r.d-stop.d>2&&r.speed>.5&&!j.w.departedDisposed;
          if(r.liveReportAge>=45&&!moved){
            lost=true;
            held||=!!j.info.lastReport&&!j.w.departedDisposed;
            assert(!j.original&&!r.commandOpen,'An expired berth cannot stay open');
          }
          if(lost&&r.liveReportAge<45)resumed=true;
        }
        if(lost)exits.lostBeforeMoving++;
        if(held)exits.retained++;
        if(resumed)exits.resumed++;
        if(moved)exits.movedWhileVisible++;
        if(!moved&&j.w.departedDisposed)exits.removedBeforeMoving++;
      }
    }
    exits.unresolved=exits.eligible-exits.movedWhileVisible-exits.removedBeforeMoving;
    console.log(JSON.stringify({
      first:new Date(start*1000).toISOString(),last:new Date(end*1000).toISOString(),received:samples.length,
      reports:samples.reduce((sum,s)=>sum+s.fleet.length,0),registeredStops,rebased,interpolated,
      service:{directionalPlatforms:places.size,reportedStops:seen.size,freshStops:fresh.size,offered:open.size,
        eligibleTicks:moments,expiredTransfersDenied:denied,platformsWithDistinctTrains:pairs.size},motion,exits
    },null,2));
  }finally{Date.now=actualNow}
}
