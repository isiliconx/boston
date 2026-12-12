import test from 'node:test';
import assert from 'node:assert/strict';
import {platformDisplayRows} from '../src/platform-signs.js';

const station={id:'70071',name:'Kendall/MIT'};
const path={route:'Red',headsign:'Ashmont',direction:0};
const nextPath={...path,headsign:'Braintree'};
const now=1_797_094_700;
const arrival=({mode='live',phase='approach',updated=now-6,at=station,dir=0,eta=121,isScheduled=mode==='schedule'}={})=>({
  mode,phase,canWait:true,stop:at,path:nextPath,vehicle:{id:'v-1',updated,isScheduled},
  next:{id:'v-1',headsign:'Braintree',direction:dir,eta}
});
const rows=(info,mode=info?.mode)=>platformDisplayRows({station,path,info,mode,now});

test('onboard LED never prints an arrival time',()=>{
  assert.deepEqual(rows(null),{label:'KENDALL/MIT',status:'',source:'RED LINE · TO ASHMONT'});
});
test('matching live platform ETA and timetable ETA stay distinct',()=>{
  assert.deepEqual(rows(arrival()),{label:'BRAINTREE',status:'3 MIN',source:'LIVE EST · RED LINE'});
  assert.deepEqual(rows(arrival({mode:'schedule'})),{label:'BRAINTREE',status:'3 MIN',source:'SIM TIMETABLE · RED LINE'});
  assert.equal(rows(arrival({mode:'schedule'}),'live').source,'LIVE · NO FRESH REPORT');
  assert.equal(rows(arrival({isScheduled:true})).status,'');
  assert.equal(rows(arrival({updated:now-46})).source,'LIVE · NO FRESH REPORT');
});
test('an adjacent platform, wrong direction, stale gap or terminus cannot cue boarding',()=>{
  assert.equal(rows(arrival({dir:1})).status,'');
  assert.equal(rows(arrival({at:{id:'70072'}})).status,'');
  assert.equal(rows(arrival({phase:'untracked'})).status,'');
  assert.equal(rows({...arrival(),canWait:false}).source,'TERMINUS · NO ONWARD TRAIN');
  assert.equal(rows(arrival({phase:'boarding',eta:0})).status,'AT STN');
  assert.equal(rows(arrival({phase:'departing',eta:0})).status,'LEAVING');
});
