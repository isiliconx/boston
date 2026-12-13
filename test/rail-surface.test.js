import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMetricFrame,sectionAt} from '../src/geometry.js';
import {platformNavigation} from '../src/station-navigation.js';
import {runningRailGaugeCenter as gauge} from '../src/rail-detail.js';
import {embeddedStreetSection,FLANGE_DEPTH,FLANGE_OPENING,STREET_TRACK_WIDTH,
 individualRailJoints,embeddedMaterialMix} from '../src/rail-surface-profile.js';
import {huntingtonTrafficPlan,huntingtonTrafficSample,seekHuntingtonTraffic,isStreetRailCurb} from '../src/city-road-traffic.js';
import {sweptCarHalfWidth,sweptCarHalfLength} from '../src/road-traffic-clearance.js';
import * as T from 'three';
const get=k=>JSON.parse(readFileSync(new URL('../data/'+k+'.json',import.meta.url)));
const net=get('network'),terrain=get('city-terrain'),rails=get('transit-rail');
const e=net.paths.filter(p=>p.route==='Green-E'&&p.stops.some(s=>s.name==='Mission Park'));
const sections=(a,b,options)=>{const out=[];individualRailJoints(a,b,0,options,p=>out.push(p));return out;};
function height(pts,x){
 for(let i=1;i<pts.length;i++){
  const [a,ay]=pts[i-1],[b,by]=pts[i];
  if(x>=a&&x<=b)return ay+(by-ay)*(x-a)/(b-a);
 }
 throw Error('outside rail surface');
}

test('embedded Huntington geometry leaves four continuous gauge-side recesses with a flush road shoulder',()=>{
 let samples=0;assert.equal(gauge,.75);
 for(const p of e){
  const f=createMetricFrame(p,terrain,rails),s=f.path.sections.find(s=>s.type==='street'&&s.grade===3&&s.end-s.start>500);
  assert.ok(s);
  for(let d=s.start;d<=s.end;d+=.95){
   const spacing=f.spacing(d),section=embeddedStreetSection(spacing,d);
   assert.ok(section.every(([x,y],j)=>!j||x>section[j-1][0]),p.id+' xx at '+d);
   assert.equal(section[0][0],-spacing-STREET_TRACK_WIDTH);
   assert.equal(section.at(-1)[0],STREET_TRACK_WIDTH);
   assert.equal(section[0][1],-.09);
   assert.equal(section.at(-1)[1],-.09);
   assert.ok(FLANGE_OPENING>.045);
   for(const center of [-spacing,0])for(const side of [-1,1]){
    const railX=center+side*gauge;
    assert.ok(height(section,railX-side*.065)<FLANGE_DEPTH+.03,'gauge-side flange pocket is not sealed');
    assert.ok(height(section,railX+side*.056)>-.023,'field edge nearly flush with the rail tread');
    assert.ok(height(section,railX+side*.06)<-.01,'no concrete above the tread');
   }
   assert.equal(embeddedMaterialMix(spacing,0,d),0);
   assert.equal(embeddedMaterialMix(spacing,STREET_TRACK_WIDTH,d),1);
   assert.equal(embeddedMaterialMix(spacing,-spacing-STREET_TRACK_WIDTH,d),1);
   samples++;
  }
 }
 assert.ok(samples>5000);
});

test('welded visual joints are deterministic across chunk and seek boundaries',()=>{
 const whole=sections(-15,1252,{welded:true,track:0,side:1});
 const split=Array.from({length:16},(_,i)=>i*81-15).flatMap((a,i)=>sections(a,i===15?1281:a+81,{welded:true,track:0,side:1})).filter(p=>p.d<1252);
 assert.deepEqual(whole,split);
 assert.ok(whole.length>=10&&whole.length<=14);
 assert.ok(whole.every(p=>!p.bolted));
 const adjacent=sections(-15,1252,{welded:true,track:1,side:-1});
 assert.ok(whole.every((p,i)=>p.d!==adjacent[i]?.d));
 const exceptions=sections(0,1000,{welded:false});
 assert.ok(exceptions.length>24&&exceptions.every(p=>p.bolted));
});

test('new Mission Park and Back of the Hill sidewalk edges clear every moving-car mirror and bumper',()=>{
 let cases=0,reservations=0,minimum=Infinity;
 for(const p of e){
  const f=createMetricFrame(p,terrain,rails),path=f.path,plan=huntingtonTrafficPlan(path,f);
  assert.ok(plan);
  assert.equal(isStreetRailCurb('Heath Street'),false);
  assert.deepEqual(new Set(plan.curbStops.map(s=>s.name)),new Set(['Fenwood Road','Mission Park','Riverway','Back of the Hill']));
  for(const stop of path.stops.filter(s=>['Mission Park','Back of the Hill'].includes(s.name))){
   const nav=platformNavigation({route:'Green-E',stop,type:sectionAt(path,stop.d).type,frame:f});
   assert.equal(nav.street,true);
   for(const lane of plan.lanes.filter(l=>l.dir===1))for(let d=stop.d-29;d<=stop.d+29;d+=1.8){
    if(d<plan.start||d>plan.end)continue;
    const frame=f(d),inv=frame.quaternion.clone().invert();
    const plat=nav.sample(d,lane.dir===1?1:-1);
    if(!plat)continue;
    assert.ok(Number.isFinite(plat.edge));
    for(const model of new Set(lane.cars.map(c=>c.model))){
     const {position,orientation}=lane.pose(d,model);
     for(const x of [-1,1])for(const z of [-1,1]){
      const a=new T.Vector3(x*sweptCarHalfWidth(model),0,z*sweptCarHalfLength(model)).applyQuaternion(orientation)
       .add(position).sub(frame.position).applyQuaternion(inv);
      const gap=lane.dir===1?plat.edge-a.x:a.x-plat.edge;
      assert.ok(gap>.08,p.id+' '+stop.name+' vehicle and sidewalk overlap '+gap);
      minimum=Math.min(minimum,gap);cases++;
     }
    }
   }
   for(let t=2;t<515;t+=17.85){
    seekHuntingtonTraffic(plan,t,{eyeD:stop.d,trainD:stop.d+91,roadHold:true});
    for(const lane of plan.lanes)for(const car of lane.cars){
     const pose=huntingtonTrafficSample(plan,lane,car);
     assert.ok(Math.abs(pose.d-stop.d)>35+sweptCarHalfLength(car.model));
     reservations++;
    }
   }
  }
 }
 assert.ok(cases>2000&&reservations>4000);
 console.log({newStreetCurbCornerSweeps:cases,minimumSidewalkClearance:+minimum.toFixed(3),boardingReservations:reservations});
});
