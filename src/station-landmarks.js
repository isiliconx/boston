import * as T from 'three';
import {surface,glow,textureSign,random} from './station-materials.js';
import {lamp} from './station-details.js';
import {harvardColumnSites} from './station-navigation.js';

const DS={side:T.DoubleSide}, VC={...DS,vertexColors:true};
const lerp=T.MathUtils.lerp;


function fadedHarvardLettering(){
  const label=(short)=>textureSign(936,short?135:95,(c,w,h)=>{
    c.fillStyle=short?'#7b332d':'#93382b';c.fillRect(0,0,w,h);
    if(!short){c.fillStyle='#d4c3a0';c.fillRect(0,h*.74,w,h*.26)}
    c.fillStyle='#e7ded0';c.font='bold 54px Arial';c.textBaseline='middle';c.textAlign='center';
    c.fillText('HARVARD',w*.5,h*(short?.53:.39));
    const wear=c.createLinearGradient(0,0,0,h);
    wear.addColorStop(0,'rgba(179,154,115,.20)');wear.addColorStop(.36,'rgba(179,154,115,0)');wear.addColorStop(1,'rgba(31,21,17,.18)');
    c.fillStyle=wear;c.fillRect(0,0,w,h);
  },.24,{roughness:.34,clearcoat:.54});
  return {top:label(false),low:label(true)};
}

// Original aquatic ceramic abstractions, not reproductions of the installed art.
// One letter panel and two image-only panels, used less often than the route band.
export function harborCeramics(){
  return Array.from({length:3},(_,variant)=>textureSign(1056,224,(c,w,h)=>{
    c.fillStyle='#c2c9c4';c.fillRect(0,0,w,h);
    c.fillStyle='#d6d6c7';c.fillRect(0,19,w,h-38);
    if(variant===1){
      c.fillStyle='#657d87';c.font='bold 56px Arial';c.textAlign='center';c.textBaseline='middle';
      c.fillText('AQUARIUM',w*.50,h*.5);
      c.fillStyle='#849292';
      c.fillRect(0,h-25,w,13);c.fillRect(0,12,w,15);
    }else{
      const rng=random(95+variant), colors=['#415360','#526b78','#8e9a93','#cdccb9','#657c7e','#364953'];
      for(let i=0;i<8;i++){
        const laneWidth=w/8, x=i*laneWidth, mid=x+laneWidth*.47;
        c.fillStyle=colors[(i+variant)%colors.length];c.fillRect(x+1,20,laneWidth-2,h-40);
        c.fillStyle=colors[(i+3)%colors.length];c.beginPath();c.moveTo(x+1,h-20);
        c.bezierCurveTo(mid+(rng()-.5)*120,53,mid+28,24,x+laneWidth-2,20);c.lineTo(x+laneWidth-2,h-21);
        c.closePath();c.fill();
        c.strokeStyle='#b0b8aa';c.lineWidth=5;c.beginPath();c.moveTo(x+1,94+i%3*6);
        c.bezierCurveTo(x+30,35+i*3,x+80,169-i*3,x+laneWidth-2,64);c.stroke();
      }
    }
    c.strokeStyle='#414e5128';c.lineWidth=1;
    for(let x=7;x<w;x+=16){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();}
    for(let y=6;y<h;y+=16){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}
  },.247,{clearcoat:.39,clearcoatRoughness:.33,roughness:.53}));
}

export function harvardStation(b,begin,end,roof,y,deck,p,quality,walls){
  const {side}=deck, upper=p.harvard==='upper';
  const edge=(d,s)=>deck.edge(d,s),rear=(d,s)=>deck.back(d,s);
  const dx=(d,s,r)=>lerp(edge(d,s),rear(d,s),r);
  const sand=surface('concrete','#b2a28b',.177,DS);
  const rib=surface('concrete','#ab9b86',.175,DS);
  const upperTrim=surface('concrete','#9b8f7b',.21,VC);
  const wallBrick=surface('brick',upper?'#914d3f':'#9a5747',.178,{...VC,roughness:.54,clearcoat:.27,clearcoatRoughness:.21});
  const enamel=surface('glaze','#9b4538',.235,VC);
  const fineRed=surface('glaze','#543322',.19,DS);
  const upperPanel=surface('concrete','#a99c8a',.237,DS);
  const frame=surface('steel','#645a4b',.145,DS);
  const ceilingBlack=surface('plain','#383129',.064,DS);
  const steel=surface('steel','#a2a29a',.16,DS);
  const diffuser=glow('#fff3d1',1.30);
  const conduit=surface('steel','#8b8378',.18,DS);
  const near=(d,s)=>walls(d,s)[side===1?0:1]+side*.052;
  const trackCover=(d,s)=>near(d,s)+side*.025;
  const trimAt=(d,s)=>rear(d,s)-side*.026;
  const step=upper?2.19:3.16,start=begin+.50;
  for(let d=start;d<end-.52;d+=step){
    const s=b.frameAt(d).spacing??4.35,a=near(d,s),z=rear(d,s),k=Math.abs(z-a),center=(z+a)*.5;
    if(upper){
      const high=roof-.302, low=roof-.548;
      b.box(ceilingBlack,center,high+.051,d,k-.09,.14,step-.18);
      b.box(upperPanel,center,high-.028,d,k-.63,.061,step-.44);
      b.box(rib,center,low+.129,d-step*.5,k-.12,.31,.171);
      for(const [sideOffset,dx] of [[.20,.81],[.62,.90]]) {
        const x=sideOffset<.5?edge(d,s)-side*.47:lerp(edge(d,s),rear(d,s),sideOffset);
        b.box(frame,x,high-.084,d,dx+.17,.087,.96);
        b.box(diffuser,x,high-.143,d,dx,.032,.82);
        b.practical(x,high-.159,d,dx,.82,{warm:true,power:.91});
        if(quality==='high'){
          for(const xx of [-1,1])b.box(steel,x+xx*(dx*.5+.024),high-.134,d,.025,.036,.88);
          for(const zz of [-1,1])b.box(steel,x,high-.132,d+zz*.441,dx,.035,.023);
        }
      }
    }else{
      const xx=dx(d,s,.42);
      b.box(rib,dx(d,s,.49),roof-.242,d,Math.abs(rear(d,s)-edge(d,s))+.14,.46,.21);
      if(d<begin+(end-begin)*.46||d>end-(end-begin)*.18){
        const y0=4.69;
        b.box(ceilingBlack,center,y0+.14,d,k-.14,.30,step);
        b.box(upperPanel,center,y0-.013,d,k-.18,.035,step-.044);
        lamp(b,xx+.61*side,y0-.12,d,.19,step-.079,{bright:true,warm:true});
        lamp(b,-side*1.31,y0-.091,d,.155,step-.12,{bright:true,warm:true});
      }else{
        lamp(b,xx,5.62,d,.215,2.82,{bright:true,warm:true});
        b.rod(conduit,[xx,5.73,d],[xx,roof-.162,d],.036);
        b.box(steel,xx,5.78,d+.91,.377,.102,.24);
      }
    }
    if(Math.round((d-start)/step)%2===0&&d<end-1.1){
      b.box(frame,trackCover(d,s)+side*.054,y+2.07,d,.12,.12,step*2-.11);
      b.box(diffuser,trackCover(d,s)+side*.113,y+2.008,d,.036,.051,step*2-.17);
      b.practical(trackCover(d,s)+side*.15,y+2.01,d,.11,step*2-.11,{warm:true,wallSide:side,power:.32});
    }
  }
  const sideTint=(x,v,d)=>b.irradiance(x,v,d,{role:'wall',side:-side});
  const hallBlend=(x,v,d)=>b.irradiance(x,v,d,{role:'wall',side});
  // The other wall belongs to the vehicle bore. It is not a mirrored passenger platform.
  const trackWall=surface('concrete','#aaa092',.19,VC);
  b.strip(begin,end,Array.from({length:11},(_,i)=>(d,s)=>[trackCover(d,s),lerp(-.30,upper?roof-.79:4.46,i/10)]),trackWall,
    {swapUV:true,tileU:4.11,tileD:6.3,step:.72,shade:sideTint});
  for(const h of [.17,1.26,2.57,3.55])b.strip(begin,end,[(d,s)=>[trackCover(d,s)+side*.007,h],(d,s)=>[trackCover(d,s)+side*.007,h+.012]],ceilingBlack,
    {tileU:.19,tileD:3.1});
  for(let d=begin+1;d<end-1;d+=2.36){
    const s=b.frameAt(d).spacing??4.35;
    b.box(ceilingBlack,trackCover(d,s)+side*.008,1.99,d,.019,4.30,.015);
  }
  if(upper){
    const curved=Array.from({length:9},(_,i)=>(d,s)=>{
      const a=i*Math.PI/16;
      return [near(d,s)+side*(.64-.64*Math.cos(a)),roof-.82+.55*Math.sin(a)];
    });
    b.strip(begin,end,curved,upperTrim,{tileU:1.47,tileD:2.54,step:1.2,shade:sideTint});
  }
  for(const [y0,y1,mat] of [[0,.28,wallBrick],[.28,.40,enamel],[.40,.73,wallBrick],[.73,.82,enamel],[2.08,2.31,enamel],[2.31,2.36,wallBrick]]){
    b.strip(begin,end,[(d,s)=>[trimAt(d,s),y+y0],(d,s)=>[trimAt(d,s),y+y1]],mat,
      {tileU:.75,tileD:1.65,swapUV:true,step:.83,shade:hallBlend});
  }
  const ell=(d,s)=>rear(d,s)-side*.276;
  b.strip(begin,end,[(d,s)=>[trimAt(d,s),y+.80],(d,s)=>[ell(d,s),y+.814],(d,s)=>[ell(d,s),y+.739]],fineRed,
    {tileU:.73,tileD:1.68,swapUV:true});
  b.strip(begin,end,[(d,s)=>[trimAt(d,s),y+2.066],(d,s)=>[trimAt(d,s)-side*.202,y+1.973],
    (d,s)=>[trimAt(d,s)-side*.202,y+1.943]],fineRed,{tileU:.85,tileD:1.81,swapUV:true});
  const labels=fadedHarvardLettering();
  for(let d=begin+7.95;d<end-2.3;d+=12.6){
    const s=b.frameAt(d).spacing??4.35;
    b.sign(labels.top,trimAt(d,s)-side*.012,y+2.197,d,2.66,.218,-side*Math.PI*.5);
    b.sign(labels.low,trimAt(d,s)-side*.012,y+.337,d,2.18,.112,-side*Math.PI*.5);
  }
  const posterPanel=textureSign(640,400,(c,w,h)=>{
    c.fillStyle='#cdc2a4';c.fillRect(0,0,w,h);
    c.fillStyle='#5d392c';c.fillRect(18,18,w-36,106);c.font='bold 39px Arial';c.fillStyle='#e9e0ca';
    c.fillText('HARVARD SQUARE',40,82);
    c.fillStyle='#403d30';c.font='bold 62px Arial';c.fillText('CAMBRIDGE',34,203);
    for(let i=0;i<19;i++){
      const xx=i*35, yy=306+Math.sin(i*1.9)*11;
      c.fillRect(xx,yy,25,66);c.clearRect(xx+8,yy+8,5,9);
    }
    c.fillStyle='#ded5bc';c.fillRect(0,h-23,w,23);
    c.font='11px Arial';c.fillStyle='#4d4130';c.fillText('RED LINE  •  HARVARD YARD  •  BRATTLE STREET  •  CHURCH STREET',22,h-8);
  },.13);
  for(let d=begin+5.9;d<end-4;d+=9.3){
    const s=b.frameAt(d).spacing??4.35,x=trackCover(d,s)+side*.025;
    b.box(frame,x,y+1.54,d,.061,.809,1.280);
    b.sign(posterPanel,x+side*.042,y+1.54,d,1.209,.738,side*Math.PI*.5);
  }
  // Narrow continuous trim and mechanical conduit on the over-track soffit.
  for(const ix of [-.22,.08,.19]){
    const cx=(d,s)=>-side*.63+ix;
    b.strip(begin,end,[(d,s)=>[cx(d,s)-.026,roof-.632],(d,s)=>[cx(d,s),roof-.662],(d,s)=>[cx(d,s)+.026,roof-.634]],conduit,
      {tileU:.17,tileD:2.71});
  }
  if(!upper){
    const wrapped=surface('steel','#88908e',.18,{roughness:.25,metalness:.54}), band=surface('steel','#b5aea1',.16);
    const foot=surface('plain','#41413b',.19);
    for(const at of harvardColumnSites(begin,end)){
      const s=b.frameAt(at).spacing??4.35, x=dx(at,s,.43);
      b.cyl(wrapped,x,(y+4.696)*.5,at,.605,4.696-y);
      b.cyl(foot,x,y+.042,at,.635,.072);
      for(const h of [1.02,3.44,4.54])b.cyl(band,x,h+y*.03,at,.61,.026);
      b.box(frame,x,4.52,at,.652,.098,.657);
    }
    const [a,z]=[begin+(end-begin)*.373,begin+(end-begin)*.786];
    const guard=surface('steel','#a39a88',.18,DS), guide=surface('plain','#6a5241',.14,DS);
    for(let d=a;d<z;d+=1.68){
      const s=b.frameAt(d).spacing??4.35, x=rear(d,s)-side*.28;
      b.box(guard,x,5.08,d,.049,1.17,.056);
      b.box(sand,x-side*.03,4.53,d,.38,.148,.119);
    }
    for(const h of [4.55,4.91,5.52])b.strip(a,z,[(d,s)=>[rear(d,s)-side*.28,h],(d,s)=>[rear(d,s)-side*.28,h+.045]],guard,
      {tileU:.10,tileD:3.2});
    b.strip(a,z,[(d,s)=>[rear(d,s)-side*.26,4.43],(d,s)=>[rear(d,s)+side*.71,4.43]],sand);
    b.strip(a,z,[(d,s)=>[rear(d,s)-side*.26,4.384],(d,s)=>[rear(d,s)-side*.26,4.432]],guide);
  }
}
