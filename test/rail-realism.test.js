import test from 'node:test';
import assert from 'node:assert/strict';
import {contactInsulator,drainCover,portalBlend,railHardwareFamilies,runningRailGaugeCenter,sleeperAppearance,sleeperForms} from '../src/rail-detail.js';
import {gravelPockets,pitch} from '../src/gravel.js';

test('authored fastening toes/rubber/plates stay above bed and below the simulated wheel tread',()=>{
  for(const [kind,pair] of Object.entries(railHardwareFamilies)){
    const near=pair.detail,far=pair.far;
    assert.ok(near.getAttribute('position').count>far.getAttribute('position').count,kind);
    assert.ok(near.getAttribute('position').count/3<=160,'bounded near-tier geometry '+kind);
    assert.ok(far.getAttribute('position').count/3<=36,'bounded far-tier geometry '+kind);
    for(const g of [near,far]){
      assert.equal(g.attributes.position.count,g.attributes.color.count);
      assert.ok(g.boundingBox.min.y>-.19&&g.boundingBox.max.y<-.08,kind);
      assert.ok(g.boundingBox.min.x>-.20&&g.boundingBox.max.x<.20,kind);
      assert.ok(Math.abs(g.boundingBox.min.z)<pitch*.5&&Math.abs(g.boundingBox.max.z)<pitch*.5,kind);
    }
  }
  assert.equal(runningRailGaugeCenter,.75);
  assert.ok(drainCover.boundingBox.max.y<.035);
  assert.ok(contactInsulator.detail.attributes.position.count>contactInsulator.far.attributes.position.count);
  for(const g of Object.values(contactInsulator)){
    assert.ok(g.boundingBox.max.y<.087&&g.boundingBox.min.y>-.167);
    assert.ok(g.boundingBox.max.x<.079&&g.boundingBox.max.z<.061);
  }
  for(const g of Object.values(sleeperForms)){
    assert.equal(g.boundingBox.max.y,.5);
    assert.equal(g.boundingBox.min.y,-.5);
    assert.ok(g.attributes.position.count/3<=32);
  }
});

test('ballast samples are identical across arbitrary streaming seams, keep safe height and separate each track',()=>{
  const pick=(a,b,flags,side=false)=>{
    const result=[];
    gravelPockets(a,b,side,(...v)=>result.push(v),flags);
    return result;
  };
  for(const flags of [{},{tunnel:true},{tunnel:true,fine:true},{bridge:true}]){
    const all=pick(-.417,17.025,flags);
    const split=[...pick(-.417,4.137,flags),...pick(4.137,10.6,flags),...pick(10.6,17.025,flags)];
    const order=arr=>arr.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    assert.deepEqual(order(all),order(split));
    assert.notDeepEqual(all,pick(-.417,17.025,flags,true));
    for(const [d,x,y,w,h,l,spin,tint,oxide] of all){
      assert.ok(d>=-.417&&d<17.025);
      assert.ok(Math.abs(x)<=1.665&&y+h<-.184);
      assert.ok(w>.015&&h>.005&&l>.010&&Number.isFinite(spin));
      assert.ok(tint>=0&&tint<=1&&oxide>=0&&oxide<=1);
    }
  }
});

test('slab shoes, sleeper cohort, and lighting transition are visually deterministic',()=>{
  let older=0,fresh=0,concrete=0;
  for(let i=0;i<1200;i++){
    const d=i*pitch,opts={light:true};
    const a=sleeperAppearance(i,d,opts);
    assert.deepEqual(a,sleeperAppearance(i,d,opts));
    older+=Number(a.kind==='spike');fresh+=Number(a.replacement);concrete+=Number(a.concrete);
    assert.equal(sleeperAppearance(i,d,{poured:true}).kind,'resilient');
  }
  assert.ok(older>0&&fresh>0&&concrete>0);
  assert.equal(portalBlend(100,100,200),1);
  assert.equal(portalBlend(150,100,200),0);
  assert.equal(portalBlend(200,100,200),1);
  assert.equal(portalBlend(114,100,200),portalBlend(186,100,200));
  assert.equal(portalBlend(0,-Infinity,Infinity),0,'an underground line terminus is not an open portal');
});
