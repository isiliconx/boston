import test from 'node:test';
import assert from 'node:assert/strict';
import {FLEET} from '../src/trainSpec.js';
import {trainMaterials,trainAtlas} from '../src/trainPaint.js';
import {endFace,windshieldWipers} from '../src/trainFace.js';

test('all fleet profiles keep static wipers except the dynamic lead face',()=>{
  for(const p of Object.values(FLEET)){
    const m=trainMaterials(p),atlas=trainAtlas(p,'1904','TEST');
    const expected=p.heritage?4:2, pivots=windshieldWipers(p);
    assert.equal(pivots.length,expected,p.id);
    assert.ok(pivots.every(({x,y,w,h,s})=>[x,y,w,h,s].every(Number.isFinite)));
    for(const [front,lights] of [[true,'lead'],[true,'off'],[true,'tail'],[false,'tail']]){
      let staticArms=0;
      // Capture only the long rubber arm of each original windshield wiper.
      const b={add(geometry){geometry.dispose()},shape(){},box(){},round(){},quad(){},tube(){},rod(material,_origin,_end,radius,segments){
        if(material!==m.rubber||radius!==.017||segments!==7)return;
        staticArms++;
      }};
      endFace({b,m,p,atlas,front,operating:true,lights});
      const n=front&&lights==='lead'?0:p.heritage&&!front?3:expected;
      assert.equal(staticArms,n,p.id+' '+front+' '+lights);
    }
    atlas.material.dispose();
    for(const mat of Object.values(m))mat.dispose();
  }
});
