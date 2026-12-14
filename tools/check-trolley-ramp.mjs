import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';

// Used by terminal-walk.mjs with RAMP_STOP. These are the journey's
// gamepad inputs, not assigned camera positions or a rendered flythrough.
export async function probeTrolleyRamp(page,out){
 const start=await page.evaluate(()=>{
  const g=window.__railTest.game,j=g.journey,a=j.a,w=g.world;
  for(let step=0;step<80&&!a.outside;step++)j.advance(.1);
  if(!a.outside||!a.nav.mini)throw Error('Not beside a trolley ramp: '+a.station?.name);
  const nav=a.nav,mini=nav.mini,d0=a.station.d;
  let maxRise=0,steps=0;
  window.rampStep=(goal,pan,tilt)=>{
   let stall=0;
   const target=[nav.end-.93,mini.toe+mini.ramp*.59,mini.tip-.582,nav.end-.93][goal];
   window.turn(0);
   while(Math.abs(a.d-target)>.048){
    const delta=target-a.d;
    const q=nav.sample(a.d);
    // Pass between the tactile strip and the end of the waiting shelter,
    // then take the open lane up the ramp between the two handrails.
    const center=q.boardingRamp?(q.edge+q.back)*.5:q.edge+(a.d<d0+2.91?.332:.847);
    const currentX=a.x,currentD=a.d,currentY=a.y;
    const steer=center-a.x;
    const keepAway=Math.abs(a.d-d0+1.07)<.59&&a.d<d0;
    j.joy.forward=Math.sign(delta)*Math.min(Math.abs(delta)*12,1);
    j.joy.right=keepAway?0:Math.max(-1,Math.min(1,steer*7.7));
    j.advance(1/30);steps++;
    if(!a.outside||j.transfers.active||a.cross||a.nav!==nav)throw Error('Unexpected transfer at '+a.d);
    maxRise=Math.max(maxRise,Math.abs(a.y-currentY));
    stall=Math.hypot(a.d-currentD,a.x-currentX)<.0001?stall+1:0;
    if(steps>1080||stall>10)throw Error('Blocked at '+[goal,a.d-d0,a.x,q.edge,center].join(' '));
   }
   j.joy.forward=j.joy.right=0;
   window.turn(pan,tilt);
   w.render(g.params());g.updateHUD();
   return {image:w.canvas.toDataURL('image/jpeg',.95).split(',')[1],
    sample:{steps,maxRise,d:a.d-d0,x:a.x,y:a.y,gl:w.renderer.getContext().getError()}};
  };
  return {name:a.station.name,start:a.d-d0,extent:nav.walkEnd-d0};
 });
 console.log('Start',start);
 const samples=[];
 for(const [i,[yaw,tilt]] of [[0,-.156],[0,-.136],[Math.PI,-.173],[Math.PI,-.045]].entries()){
  const {sample,image}=await page.evaluate(args=>window.rampStep(...args),[i,yaw,tilt]);
  console.log(i,sample);
  assert.equal(sample.gl,0);
  assert(sample.maxRise<.006);
  samples.push(sample);
  writeFileSync(out+'/'+i+'.jpg',Buffer.from(image,'base64'));
 }
 assert.equal(samples[0].y,.22);assert.equal(samples[2].y,.78);assert.equal(samples[3].y,.22);
 assert(samples[1].y>.51&&samples[1].y<.59);
 assert(Math.abs(samples[0].d-samples[3].d)<.1);
 writeFileSync(out+'/ramp.json',JSON.stringify({start,samples}));
 console.log('PASS: continuous climb and return, no camera or player repositioning.');
}
