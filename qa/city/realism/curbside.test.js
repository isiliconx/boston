import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createMetricFrame,sectionAt} from '../../../src/geometry.js';
import {platformNavigation} from '../../../src/station-navigation.js';
import {FLEET} from '../../../src/trainSpec.js';
import {Traveler,doorways,BODY} from '../../../src/walking.js';
const data=f=>JSON.parse(readFileSync(new URL('../../../data/'+f+'.json',import.meta.url)));
const network=data('network'),terrain=data('city-terrain'),rail=data('transit-rail');
const stops=new Set(['Fenwood Road','Riverway']);

test('All Fenwood and Riverway Green E stopping patterns board from a low, protected curb',()=>{
 let count=0;
 for(const path of network.paths.filter(p=>p.route==='Green-E')){
  const frame=createMetricFrame(path,terrain,rail);
  for(const stop of frame.path.stops.filter(s=>stops.has(s.name))){
   count++;
   const nav=platformNavigation({route:path.route,stop,type:sectionAt(frame.path,stop.d).type,frame});
   const sample=nav.sample(stop.d,stop.side);
   assert.equal(nav.street,true);
   assert.ok(sample.y>=0.07&&sample.y<0.16);
   assert.ok(Math.abs(sample.edge)>4.05);
   assert.equal(nav.canStand(stop.d,0,{side:stop.side,radius:BODY}),false);
   for(const type of ['type7','type8','type9']){
    const profile=FLEET[type];
    const train={cars:Array.from({length:2},()=>({profile,length:profile.length})),total:profile.length*2,passenger:{x:0,z:-2.27}};
    const doors=doorways({train,d:stop.d,nav,side:stop.side});
    const a=new Traveler();
    assert.ok(doors.length>0);
    const state={train,d:stop.d,speed:0,nav,side:stop.side,stop,valid:true,door:1};
    a.stand(train);a.sync(state);
    assert.equal(a.crossing(doors[0]),true);
    assert.ok(a.cross.duration>1.78);
    let landed=false;
    for(let k=0;k<140;k++){
     const e=a.go(.05);
     if(e.outcome){assert.equal(e.outcome.kind,'alight');a.accept(e.outcome);landed=true;break;}
    }
    assert.equal(landed,true);assert.ok(nav.canStand(a.d,a.x,{side:stop.side,radius:BODY}));a.sync({...state,door:0});assert.equal(a.interact(),'waiting');
    a.sync(state);
    for(let k=0;k<15;k++)a.go(.04);
    assert.equal(a.interact(),'crossing');
    assert.ok(a.target.door.street);
    assert.ok(a.target.path.every(x=>nav.canStand(x.d,x.x,{side:stop.side,radius:BODY})));
    for(let k=0;k<110&&!a.cross;k++)a.go(.013);
    assert.ok(a.cross,'boarding started at the marked curb');
    a.sync({...state,door:0,valid:false});const e=a.go(.05);
    assert.equal(e.outcome.kind,'missed');assert.equal(a.outside,true);
    assert.ok(nav.canStand(a.d,a.x,{side:stop.side,radius:BODY}));
   }
  }
 }
 assert.ok(count>=10);
});
