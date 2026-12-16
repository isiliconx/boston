import test from 'node:test';
import assert from 'node:assert/strict';
import {statePlazaGrade,stateGradeEvidence,OLD_HOUSE_STREET_THRESHOLDS as doors} from '../src/state-plaza-grade.js';

test('the two Old State House doors align to separately evidenced graded aprons',()=>{
 const {source,thresholds,impliesRailElevation,exactSillSurvey}=stateGradeEvidence();
 assert.match(source.tileURL,/19TCG330690\.zip$/);
 assert.equal(impliesRailElevation,false);assert.equal(exactSillSurvey,false);
 assert.deepEqual(doors,thresholds);
 assert.equal(doors[0].id,'door-state-state');assert.equal(doors[1].id,'door-state-devonshire');
 for(const p of doors)assert(Math.abs(statePlazaGrade(...p.point,'island')-p.level)<1e-9);
 assert(Math.abs(doors[1].level-doors[0].level-.127)<1e-8);
});
test('original public surface slopes are distinct from a flat slab or old rail survey',()=>{
 assert(statePlazaGrade(-27.8,-.10,'island')>1.11);
 assert(statePlazaGrade(19.1,-8,'roads')<-.77);
 assert(statePlazaGrade(16,-14.8,'northSide')<-.68);
 assert(statePlazaGrade(-34.7,7.5,'island')>1.55);
 const seq=[[-4.7,-1.77],[.2,-1.6],[6,-2.08],[18.3,-1.9],[19,2.8],[17.1,6.7],[12.8,9.25],[6.1,10.55],[1.2,13.1]];
 for(let j=1;j<seq.length;j++){
  const a=seq[j-1],b=seq[j],L=Math.hypot(b[0]-a[0],b[1]-a[1]);let y=statePlazaGrade(...a,'island');
  for(let i=1,n=Math.ceil(L/.05);i<=n;i++){
   const p=a.map((v,k)=>v+(b[k]-v)*i/n),h=statePlazaGrade(...p,'island');
   assert(Math.abs(h-y)<.016,p+' moved '+(h-y));y=h;
  }
 }
});
