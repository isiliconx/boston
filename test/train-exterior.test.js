import test from 'node:test';
import assert from 'node:assert/strict';
import {FLEET} from '../src/trainSpec.js';
import {trainMaterials,trainAtlas} from '../src/trainPaint.js';
import {createTrain} from '../src/train.js';
import {utdcFace,utdcPanes} from '../src/train-utdc.js';
import {endFace,windshieldWipers,bladePose} from '../src/trainFace.js';

test('all fleet profiles keep static wipers except the dynamic lead face',()=>{
  for(const p of Object.values(FLEET)){
    const m=trainMaterials(p),atlas=trainAtlas(p,'1904','TEST');
    const expected=p.heritage?4:p.id==='red17'?1:2, pivots=windshieldWipers(p);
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

test('01717 uses a top-hung driver blade that stays on the glazing, plus separate roll and class lights',()=>{
  const train=createTrain({route:'Red',label:'01717-01718',headsign:'Ashmont',variant:{cars:2}});
  try{
    assert.equal(train.fleet,'red17');
    const [lead,tail]=train.cars,m=lead.materials;
    assert(lead.group.getObjectByName('wipers-at-rest')?.visible);
    assert(!tail.group.getObjectByName('wipers-at-rest'));
    const [anchor]=windshieldWipers(lead.profile),[left,bottom,right,top]=utdcPanes()[2];
    assert(anchor.h<0&&anchor.y>top);
    for(let i=0;i<=64;i++){
      const {from,to}=bladePose(anchor,i/64);
      for(const [x,y] of [from,to])assert(x>left+.012&&x<right-.012&&y>bottom+.012&&y<top-.012);
    }
    assert.equal(m.utdcClass?.name,'01700 classification lights');
    assert.notEqual(m.utdcClass,m.taillight);
    const lamps=[],rolls=[];
    lead.group.traverse(mesh=>{
      if(mesh.material?.name==='01700 translucent red destination roll')rolls.push(mesh.material);
      if(mesh.material===m.headlight)lamps.push(mesh.geometry.attributes.position);
    });
    assert(rolls.length&&rolls.every(m=>!m.userData.ledNight));
    const near=[0,0];
    for(const row of lamps)for(let i=0;i<row.count;i++){
      const x=row.getX(i),y=row.getY(i);
      if(Math.abs(Math.abs(x)-utdcFace.lampX)<.112&&Math.abs(y-utdcFace.lampY)<.112)near[Number(x>0)]++;
    }
    assert(near[0]&&near[1]);
    for(const night of [0,.4,1])train.update({view:'exterior',speed:11,time:1+night,night,wet:1});
  }finally{train.dispose()}
});
