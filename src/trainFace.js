import {FrontSide} from 'three';
import {utdcFace,utdcPanes,utdcFront} from './train-utdc.js';
import {frame,rrect,silk,mix,clamp} from './trainGeo.js';
import {bodyHalf,roofY} from './trainBody.js';
import {carSideX} from './trainSpec.js';
import {passengerEnd} from './train-bulkhead.js';
import {externalStyle,exteriorMaterials,frontOffset,faceBolt,faceStitch,bufferShroud,endSafetyRails,crrcSafetyFork,crrcDropStep,crrcCoupler} from './trainExterior.js';
import {crrcFaceLayout,crrcLamps} from './train-lamps.js';
import {couplingY,couplingZ} from './train-coupling.js';
import {pccNoseTrim,pccRoofHardware} from './pcc-trim.js';
export {frontOffset} from './trainExterior.js';

function skinOutline(p) {
  const shell=[];
  for(const s of [1,-1]) {
    const ys=[p.sill,p.threshold,p.windowBottom,p.windowTop,p.shoulder];
    if(s<0)ys.reverse();
    for(const y of ys)shell.push([s*carSideX(p,y),y]);
    if(s>0)for(let i=1;i<=17;i++){
      const a=1-i/9;
      shell.push([a*carSideX(p,p.shoulder),roofY(p,a)]);
    }
  }
  return shell;
}
function faceLamp(b,m,p,Z,x,y,r=.096,key='headlight',seg=18,framed=true) {
  const z=Z(x,y), direction=z<0?-1:1;
  const rod=(mat,a,c,rad,rad2=rad)=>b.rod(mat,[x,y,z+direction*a],[x,y,z+direction*c],rad,seg,rad2);
  if(framed){
    rod(m.exteriorDark,.011,.045,r*1.25,r*1.13);
    rod(m.exteriorGrey,.043,.067,r*1.105,r*.989);
  }
  rod(m.exteriorDark,.058,.076,r*.925,r*.893);
  rod(m[key],.075,.084,r*.83,r*.80);
  if(r>.073){
    for(let i=-2;i<=2;i++) {
      const a=i*r*.237, h=.79*Math.sqrt(r*r-a*a);
      b.rod(key==='headlight'?m.silver:m.chrome,[x+a,y-h,z+direction*.085],[x+a,y+h,z+direction*.086],.0023,4);
    }
    if(framed)for(const k of [-1,1])faceBolt(b,m,Z,direction,x+k*r*1.10,y,.010,.066);
  }
}
// Parked and moving blades share their stops. A top hinge travels
// down toward the windscreen; a sill-mounted hinge travels up.
export function bladePose({x,y,w,h,s},phase) {
  const swing=1-2*phase;
  const armX=x+s*w*.382*swing,armY=y+h*(.456+.099*(1-swing*swing));
  const rake=s*w*.095*swing;
  return {armX,armY,rake,from:[armX-rake,armY-h*.246],to:[armX+rake,armY+h*.333]};
}
function wiper(b,m,p,Z,x,y,w,h,s) {
  const dir=Z(x,y)<0?-1:1;
  if(p.id==='red17'){
    const {armX,armY,from,to}=bladePose({x,y,w,h,s},0);
    const at=(u,v,d)=>[u,v,Z(u,v)+dir*d];
    b.rod(m.rubber,at(x,y,.072),at(armX,armY,.079),.017,7);
    b.rod(m.chrome,at(x,y,.076),at(armX,armY,.083),.008,6);
    b.rod(m.rubber,at(...from,.060),at(...to,.060),.012,6);
    return;
  }
  const a=[x,y,Z(x,y)+dir*.032];
  const x2=x+s*w*.47,y2=y+h*.52;
  const end=[x2,y2,Z(x2,y2)+dir*.048];
  b.rod(m.rubber,a,end,.017,7);
  b.rod(m.chrome,a,[mix(x,x2,.81),mix(y,y2,.81),mix(a[2],end[2],.81)],.009,6);
  b.rod(m.rubber,[x2+s*.087,y2+h*.35,Z(x2,y2)+dir*.058],[x2-s*.082,y2-h*.13,Z(x2,y2)+dir*.056],.014,6);
}
const rect=(x0,y0,x1,y1,r=.045)=>[x0,y0,x1,y1,r];
function faceWindows(p,front=true,simplified=false) {
  const hw=p.width*.5;
  const isPCC=p.heritage, isBlue=p.id==='blue', isT7=p.id==='type7', isT8=p.id==='type8', isT9=p.id==='type9';
  if(p.id==='red17'&&!simplified)return utdcPanes();
  let wins=[];
  if(isPCC){
    const wb=p.windowBottom-.018,wt=p.windowTop-.015;
    wins=front?[rect(-hw*.843,wb+.054,-hw*.584,wt-.082,.053),rect(-hw*.546,wb,-.041,wt,.091),rect(.044,wb,hw*.551,wt,.091),rect(hw*.591,wb+.054,hw*.844,wt-.082,.055)]:
      [rect(-hw*.77,wb+.08,-hw*.325,wt-.06,.062),rect(-hw*.284,wb+.06,hw*.284,wt,.064),rect(hw*.325,wb+.08,hw*.77,wt-.06,.061)];
  } else if(p.articulated) {
    const wb=isT9?1.482:isT8?1.55:1.705,wt=isT9?2.979:isT8?2.856:2.802;
    if(isT7)wins=[rect(-hw*.75,wb,-.03,wt,.103),rect(.029,wb,hw*.75,wt,.103)];
    else if(isT8)wins=[rect(-hw*.775,wb,hw*.775,wt,.143)];
    else wins=[rect(-hw*.804,wb,hw*.804,wt,.153)];
  } else {
    const wb=p.windowBottom-.058,wt=p.windowTop+.017;
    wins=[
      rect(-hw*(isBlue?.826:.842),wb,-hw*.335,wt,isBlue?.04:.081),
      rect(-hw*.242,wb+.036,hw*.242,wt-.038,.081),
      rect(hw*.335,wb,hw*(isBlue?.826:.842),wt,isBlue?.04:.081),
    ];
    if(simplified)wins=[rect(-hw*.225,wb,hw*.225,wt,.054)];
  }
  return wins;
}
function wiperAnchors(p,wins,front=true) {
  if(p.id==='red17'){
    const a=utdcFace.blade;
    return [front?a:{...a,x:-a.x,s:-a.s}];
  }
  const hw=p.width*.5;
  if(p.articulated&&wins.length===1)return [
    {x:-hw*.26,y:wins[0][1]+.06,w:hw*.46,h:.79,s:-1},
    {x:hw*.53,y:wins[0][1]+.09,w:hw*.44,h:.78,s:-1}
  ];
  return wins.flatMap(([a,b,c,d],i)=>i===1&&!p.articulated&&!p.heritage?[]:[
    {x:(a+c)*.49,y:b+.035,w:c-a,h:d-b,s:i%2?1:-1}
  ]);
}
export function windshieldWipers(p) { return wiperAnchors(p,faceWindows(p)); }
// Other trains seen from a platform don't have an interactive desk.
// Keep a parked pair (or single arm) until the player takes the controls.
export function restingWipers(b,m,p){
  const Z=(x,y)=>frontOffset(p,x,y)-bodyHalf(p);
  for(const a of windshieldWipers(p))wiper(b,m,p,Z,a.x,a.y,a.w,a.h,a.s);
}
export function endFace({b,p,m,atlas,front=true,operating=false,lights='off',detail='high',linked=false}) {
  exteriorMaterials(m,p,detail);
  const lowDetail=detail==='low';
  const sign=front?-1:1, H=bodyHalf(p), hw=p.width*.5, mid=p.threshold;
  const isCRRC=p.id==='red'||p.id==='orange', isBlue=p.id==='blue';
  const isLegacy=p.id==='red18'||p.heavyOld, isPCC=p.heritage, isT7=p.id==='type7', isT8=p.id==='type8', isT9=p.id==='type9';
  // Batch the fixed clear lenses separately from the lights whose cab role can change.
  if(isT9&&!m.exteriorAuxLens)m.exteriorAuxLens=Object.assign(m.exteriorLens.clone(),{name:'CAF fixed auxiliary clear lenses'});
  const simplified=!operating&&!p.articulated&&!p.heritage;
  const utdc=p.id==='red17'&&!simplified?utdcFace:null;
  const crrc=isCRRC?crrcFaceLayout(p):null;
  const Z=(x,y,off=0)=>sign*(H-frontOffset(p,x,y)+off);
  const pr=offset=>Object.assign((x,y)=>[x,y,Z(x,y,offset)],{resolution:isCRRC?(simplified?[.405,.735]:lowDetail?[.160,.560]:[.132,.41]):simplified?[.447,.846]:lowDetail?[.409,.675]:[p.heritage?.155:.229,.590]});
  const pane=(w,off,k,f=.026)=>{
    const [a,c,b0,d,r]=w;
    if(!simplified&&!lowDetail) {
      const outer=rrect(a-f*1.64,c-f*1.64,b0+f*1.64,d+f*1.64,r+f,5);
      const inner=rrect(a+f*.18,c+f*.18,b0-f*.18,d-f*.18,r*.95,5);
      b.shape(isPCC||isT7||isBlue||isLegacy?m.exteriorGrey:m.exteriorDark,outer,[inner],pr(off-.017));
    }
    frame(b,k,a-f,c-f,b0+f,d+f,r+f,f*1.95,pr(off));
    b.shape(m.glass,rrect(a+f*.46,c+f*.46,b0-f*.46,d-f*.46,r),[],pr(off-.020));
    if(operating&&!lowDetail){
      // The inside gasket meets the same opening, but is part of the
      // liner behind the glass rather than paint on the exterior nose.
      frame(b,m.doorInset,a-.033,c-.033,b0+.033,d+.033,r+.024,.033,pr(-.066));
      frame(b,m.rubber,a-.006,c-.006,b0+.006,d+.006,r+.006,.017,pr(-.039));
      // Connect the two seals through the reveal. The opening stays at
      // the edge of the glazing; no colored exterior paint can be seen
      // through a gap between overlapping gaskets at a driver's angle.
      const inner=rrect(a+.014,c+.014,b0-.014,d-.014,Math.max(.02,r-.012),5);
      const i0=pr(-.041),i1=pr(off-.011);
      for(let i=0;i<inner.length;i++){
        const u=inner[i],v=inner[(i+1)%inner.length];
        b.quad(m.rubber,i0(...u),i1(...u),i1(...v),i0(...v));
      }
    }
  };
  const wins=faceWindows(p,front,simplified);
  const hull=skinOutline(p), holes=wins.map(a=>rrect(...a));
  const baseFace=isCRRC?m.exteriorColor:isPCC||isT7||isT8||isT9?m.shell:m.face;
  b.shape(baseFace,hull,holes,pr(.004));
  // The back of these panels is the inside cabin fascia; keep its holes in
  // the same coordinates as the exterior glazing and moving wiper pivots.
  if(operating&&!lowDetail)b.shape(m.polymer,hull.map(([x,y])=>[x*.998,y]),holes,pr(-.061));
  if(isCRRC||isT8||isT9||p.id==='red18') {
    const low=isCRRC?p.sill+.032:p.id==='red18'?p.windowBottom-.096:p.sill+.214;
    const xmax=hw*(isCRRC?(p.id==='orange'?.953:.943):isT9?.93:.902);
    const top=p.id==='red18'?p.windowTop+.105:isT9?3.067:p.shoulder-.041;
    const xlo=isCRRC?hw*.776:xmax*.94;
    const crown=p.id==='red18'||isT9?0:(p.H-p.shoulder)*.69;
    const mask=[[-xlo,low],[xlo,low],[xmax,low+.125],[xmax-.012,top-.065],[xmax-.109,top+.008],
      [xmax*.48,top+crown],[0,top+crown*1.24],[-xmax*.48,top+crown],
      [-xmax+.109,top+.008],[-xmax+.012,top-.065],[-xmax,low+.125]];
    // Blue/01800 window bands expand slightly below the glass opening;
    // the outboard aperture never cuts across the border of the applique.
    b.shape(isCRRC?m.face:m.exteriorDark,mask,holes,pr(isCRRC?.023:.015));
    if(!simplified&&!lowDetail)
      faceStitch(b,isCRRC?m.exteriorDark:m.exteriorGrey,pr(.030),mask.slice(1),isCRRC?.009:.007);
    if(isT8||isT9) {
      const y=isT8?1.509:1.432;
      const w=hw*(isT8?.56:.485),w0=hw*(isT8?.82:.329);
      const v=isT8?.56:.49;
      const w1=isT8?w0*.86:w0;
      const panel=[[-w0,.745],[w0,.745],[w1,y-v],[w,y-.041],[w*.94,y],[-w*.94,y],[-w,y-.041],[-w1,y-v]];
      b.shape(m.exteriorColor,panel,[],pr(.029));
      faceStitch(b,m.exteriorGrey,pr(.045),panel.slice(3,6),.009);
    }
    if(isCRRC){
      if(!simplified){
        // Small painted corner infills interrupt the black apron just above
        // the drop steps. Project them to the same curved steel front.
        for(const s of [-1,1]){
          const y=p.sill+.018,hi=y+(p.id==='orange'?.169:.191);
          const tab=[[hw*.774,y],[carSideX(p,y)*.994,y],[carSideX(p,hi)*.994,hi],
            [hw*.854,hi],[hw*.829,hi-.043],[hw*.775,hi-.043]].map(([x,y])=>[s*x,y]);
          b.shape(m.exteriorColor,tab,[],pr(.039));
          if(!lowDetail){
            faceStitch(b,m.exteriorDark,pr(.045),tab.slice(3),.008);
            faceBolt(b,m,Z,sign,s*hw*.882,y+.102,.005,.043);
          }
        }
        const buffer=(x,y)=>[x,y,Z(x,y)+sign*.058];
        const length=hw*.827, y=p.sill+.086;
        const rail=Array.from({length:18},(_,i)=>[mix(-length,length,i/17),y]);
        faceStitch(b,m.exteriorDark,buffer,rail,.137);
        for(const off of [-.035,.002,.039]){
          const path=rail.map(([x,y])=>[x,y+off]);
          faceStitch(b,m.exteriorGrey,(x,y)=>[x,y,Z(x,y)+sign*.067],path,.023);
          faceStitch(b,m.crrcZinc,(x,y)=>[x,y,Z(x,y)+sign*.073],path.map(([x,y])=>[x,y+.007]),.006);
        }
        if(!lowDetail)for(let i=-4;i<=4;i++)faceBolt(b,m,Z,sign,i*length*.211,y-.060,.009,.071);
        b.shape(m.exteriorDark,rrect(-hw*.28,mid+.038,hw*.28,p.windowTop+.056,.083),[rrect(...wins[1])],pr(.025));
        b.shape(m.crrcDoor,rrect(-hw*.263,mid+.061,hw*.263,p.windowTop+.040,.069),[rrect(...wins[1])],pr(.032));
        frame(b,m.exteriorGrey,-hw*.283,mid+.047,hw*.283,p.windowTop+.058,.066,.008,pr(.037));
        for(const s of [-1,1]){
          const x=s*hw*.322,z=Z(x,mid+.55)+sign*.077;
          b.rod(m.chrome,[x,mid+.076,z],[x,mid+1.40,z],.012,8);
          for(const y of [mid+.085,mid+1.393])faceBolt(b,m,Z,sign,x,y,.018,.078);
          crrcSafetyFork(b,m,p,Z,sign,s,lowDetail);
          if(!lowDetail)for(const yy of [p.windowTop-.097,p.windowBottom+.058]){
            faceBolt(b,m,Z,sign,s*hw*.888,yy,.006,.036);
          }
        }
      }
    }
  }
  if(isBlue||isLegacy) {
    if(isBlue&&!simplified) {
      for(const k of [0,2]) {
        const [a,c,d,e,r]=wins[k],outer=rrect(a-.104,c-.096,d+.092,e+.070,.098,6);
        b.shape(m.exteriorDark,outer,[rrect(a,c,d,e,r)],pr(.016));
        faceStitch(b,m.exteriorGrey,pr(.031),[...outer,outer[0]],.007);
      }
    }
    const low=isBlue?mid+.009:externalStyle(p).band[0];
    const hi=isBlue?mid+.499:externalStyle(p).band[1];
    const lim=y=>carSideX(p,y)*.988;
    const stripe=[[-lim(low),low],[lim(low),low],[lim(hi),hi],[-lim(hi),hi]];
    b.shape(m.exteriorColor,stripe,[],pr(.017));
    faceStitch(b,m.exteriorGrey,pr(.026),[[-lim(hi),hi],[lim(hi),hi]],.015);
    if(utdc)utdcFront(b,m,p,Z,sign,wins,pr,lowDetail);
    const x=hw*.256;
    if(!utdc)frame(b,m.exteriorDark,-x,mid+.037,x,p.windowTop+.048,.064,.017,pr(.029));
    if(!simplified&&!utdc)for(const s of [-1,1]){
      const a=s*(x+.020),y=mid+.65,z=Z(a,y)+sign*.051;
      b.rod(m.chrome,[a,y-.48,z],[a,y+.44,z],.011,7);
      if(!lowDetail&&(isBlue||p.id==='red18'))endSafetyRails(b,m,p,Z,sign,s);
      else {
        const o=s*hw*.916,zi=Z(o,mid+.47)+sign*.045;
        b.rod(m.exteriorGrey,[o,mid-.041,zi],[o,mid+.64,zi],.018,6);
        b.rod(m.exteriorGrey,[s*hw*.56,mid+.44,Z(s*hw*.56,mid+.44)+sign*.054],[o,mid+.44,zi],.018,6);
      }
    }
    if(!simplified&&!lowDetail&&!utdc)bufferShroud(b,m,p,Z,sign);
  }
  if(isPCC) {
    const y=externalStyle(p).band[1];
    const lower=[[-carSideX(p,p.sill),p.sill],[carSideX(p,p.sill),p.sill],[carSideX(p,mid),mid],[carSideX(p,y),y],[-carSideX(p,y),y],[-carSideX(p,mid),mid]];
    const dense=[];for(let i=0;i<lower.length;i++){
      const L=lower[i],R=lower[(i+1)%lower.length];
      for(let j=0;j<10;j++)dense.push([mix(L[0],R[0],j*.1),mix(L[1],R[1],j*.1)]);
    }
    b.shape(m.pccOrange,dense,[],pr(.022));
    pccNoseTrim(b,m,p,Z,sign,roofY,front,!lowDetail);
  }
  if(isT7) {
    const y=wins[0][1]-.055,x=hw*.985;
    b.shape(m.exteriorColor,[[-carSideX(p,p.sill)*.996,p.sill+.018],[carSideX(p,p.sill)*.996,p.sill+.018],[x,y],[-x,y]],[],pr(.024));
    faceStitch(b,m.exteriorGrey,pr(.033),[[-x,y],[x,y]],.016);
    const badge=-sign*hw*.572,Y=y-.485;
    silk(b,atlas,'accessible',[badge,Y,Z(badge,Y)+sign*.054],.145,.145,[sign,0,0]);
  }
  if(p.articulated&&!lowDetail)bufferShroud(b,m,p,Z,sign);
  for(const win of wins)pane(win,.041,m.rubber,p.heritage?.019:.024);
  if(simplified)passengerEnd({b,m,p,atlas,sign,H,Z,window:wins[0],low:lowDetail});
  if(!simplified) {
    const textureRight=[sign,0,0];
    const y=utdc?.signY??crrc?.sign.y??p.windowTop+(isT9?.448:isT8?.259:isT7?.246:isPCC?.169:isBlue?.298:.241);
    const w=utdc?.signWidth??crrc?.sign.w??hw*(isT9?1.48:isPCC?1.09:isT7?1.32:isBlue?.956:isLegacy?.862:1.02),h=utdc?.signHeight??crrc?.sign.h??(isT9?.218:isPCC?.194:.181);
    if(!isPCC||front){
      const rim=rrect(-w*.5-.032,y-h*.5-.031,w*.5+.032,y+h*.5+.031,.035,5);
      const edge=rrect(-w*.5-.017,y-h*.5-.016,w*.5+.017,y+h*.5+.016,.030,5);
      b.shape(m.exteriorDark,rim,[],pr(.036));
      faceStitch(b,isPCC?m.exteriorGrey:m.rubber,pr(.042),[...rim,rim[0]],.011);
      faceStitch(b,m.exteriorGrey,pr(.056),[...edge,edge[0]],.006);
      // Project the display into the same curve rather than laying a plane
      // in front of the outer bezel. Its texture/graphic remain unchanged.
      const [u0,v0,u1,v1]=atlas.rects.destination;
      for(let j=0;j<8;j++){
        const L=j/8,R=(j+1)/8,x0=sign*(-w*.5+w*L),x1=sign*(-w*.5+w*R),a=y-h*.5,c=y+h*.5;
        const proj=pr(.068);
        b.quad(atlas.destination??atlas.material,proj(x0,a),proj(x1,a),proj(x1,c),proj(x0,c),[[mix(u0,u1,L),v0],[mix(u0,u1,R),v0],[mix(u0,u1,R),v1],[mix(u0,u1,L),v1]]);
      }
    }
    const serialY=utdc?.serialY??crrc?.serial.y??(isBlue?p.windowTop-.112:isT7?wins[0][1]-.28:isT8?1.025:isT9?1.117:isPCC?1.432:isLegacy?p.windowTop+.165:mid+.64);
    const serialX=utdc?-sign*utdc.serialX:isBlue||isLegacy?-sign*hw*(isLegacy?.691:.585):isT7?-sign*hw*.548:0;
    const serW=utdc ? .306 : crrc?.serial.w??(isPCC?.356:isBlue||isLegacy?.372:.305);
    if(isCRRC){
      b.box(m.exteriorDark,serialX,serialY,Z(0,serialY)+sign*.046,serW+.017,crrc.serial.h+.013,.019);
      for(const s of [-1,1])faceBolt(b,m,Z,sign,s*(serW*.5-.013),serialY+.043,.005,.078);
    }
    // The Blue Line's outside glass decal shouldn't be read backward
    // from the driver's seat. Share the atlas but face it toward the platform.
    const serialFace=isBlue?{rects:atlas.rects,material:m.blueSerial??=Object.assign(atlas.material.clone(),
      {side:FrontSide,name:'outside Blue Line fleet numeral'})}:atlas;
    silk(b,serialFace,'serial',[serialX,serialY,Z(serialX,serialY)+sign*.076],serW,utdc ? .128 : crrc?.serial.h??.179,textureRight);
    if(!p.articulated&&!p.heritage&&wins.length===3){
      // The inside marker belongs on the header: it should not block
      // the leftward rail/platform view from the seat.
      const wy=operating?wins[1][3]+.072:wins[1][3]-.138;
      const wz=Z(0,wy)-sign*(operating?.074:.042);
      b.box(m.rubber,0,wy,wz,.254,.081,.006);
      for(const k of [-1,1])silk(b,atlas,'exit',[0,wy,wz+sign*k*.004],.249,.075,[sign*k,0,0]);
      if(isCRRC){
        for(const y of [wins[1][3]-.30,wins[1][1]-.077]) {
          const x=-sign*.254,z=Z(x,y)+sign*.070;
          b.rod(m.exteriorDark,[x,y,z-sign*.028],[x,y,z],.017,8);
          b.rod(m.chrome,[x,y,z],[x+sign*.100,y,z],.011,7);
        }
        const y=wins[1][1]-.061;
        silk(b,atlas,'exit',[0,y,Z(0,y)+sign*.041],.211,.036,textureRight);
      }
    }
    if(!(front&&lights==='lead'))for(const {x,y,w,h,s} of wiperAnchors(p,wins,front))wiper(b,m,p,Z,x,y,w,h,s);
  }
  if(isPCC) {
    const ly=front?1.198:1.438;
    faceLamp(b,m,p,Z,0,ly,front?.092:.064,front?(lights==='lead'?'headlight':'exteriorLens'):'taillight',18);
    pccRoofHardware(b,m,p,Z,front,!lowDetail);
  } else if(simplified){
    for(const s of [-1,1]){
      const x=s*hw*.60,y=mid+.17;
      faceLamp(b,m,p,Z,x,y,.074,'exteriorLens',11,false);
      faceLamp(b,m,p,Z,x*1.28,y+.040,.037,'exteriorRedLens',10,false);
    }
  } else if(isCRRC){
    crrcLamps(b,m,p,Z,sign,lights,detail);
  } else {
    for(const s of [-1,1]){
      const x=s*hw*(isT9?.640:isT8?.743:isT7?.652:.62);
      const y=isBlue?mid+.239:isT7?mid+.286:isT8?.997:isT9?1.056:mid+.199;
      const head=lights==='lead'?'headlight':'exteriorLens', tail=lights==='tail'?'taillight':'exteriorRedLens';
      if(isBlue) {
        faceLamp(b,m,p,Z,x,y,.077,head);
        faceLamp(b,m,p,Z,s*hw*.775,y+.005,.047,tail,14);
        if(!simplified)faceLamp(b,m,p,Z,s*hw*.683,p.windowTop+.186,.034,lights==='lead'?'amber':'exteriorRedLens',12);
      } else if(utdc){
        // The older car can show red classification lamps and white
        // headlights together. Keep those independent of the actual tail.
        if(lights==='lead')m.utdcClass??=Object.assign(m.taillight.clone(),{
          name:'01700 classification lights',emissiveIntensity:3.21});
        const mark=lights==='lead'?'utdcClass':tail;
        faceLamp(b,m,p,Z,s*utdc.lampX,utdc.lampY,.107,head);
        faceLamp(b,m,p,Z,s*utdc.redX,utdc.lampY,.052,mark,14);
        faceLamp(b,m,p,Z,s*utdc.redX,utdc.highY,.071,mark,14);
        if(s===-sign)faceLamp(b,m,p,Z,s*.587,utdc.serialY,.038,lights==='lead'?'amber':'exteriorLens',12);
        else faceLamp(b,m,p,Z,s*.602,utdc.highY,.053,'exteriorLens',14);
      } else if(isLegacy) {
        faceLamp(b,m,p,Z,x*1.05,y,.088,head);
        faceLamp(b,m,p,Z,x*.59,y+.018,.048,tail,16);
        faceLamp(b,m,p,Z,x*.880,p.windowTop+.235,.045,tail,16);
      } else if(isT7) {
        b.shape(m.exteriorDark,rrect(x-.079,y-.103,x+.079,y+.289,.076),[],pr(.020));
        faceLamp(b,m,p,Z,x,y,.068,head,18);
        faceLamp(b,m,p,Z,x,y+.175,.066,tail,16);
      } else if(isT8) {
        faceLamp(b,m,p,Z,x,y,.092,head);
        faceLamp(b,m,p,Z,x,y+.196,.062,tail,14);
        faceLamp(b,m,p,Z,x*.96,p.windowTop+.272,.045,tail,14);
      } else if(isT9) {
        faceLamp(b,m,p,Z,x,y,.103,head);
        faceLamp(b,m,p,Z,x*.91,y+.256,.065,tail,14);
        faceLamp(b,m,p,Z,x*1.30,y+.253,.049,'exteriorAuxLens',14);
        faceLamp(b,m,p,Z,x*.82,3.498,.047,tail,14);
        faceLamp(b,m,p,Z,x*1.12,3.475,.056,lights==='lead'?'headlight':'exteriorLens',14);
      }
    }
  }
  // Front-only glazed rear-view housings from the CAF and PCC profiles.
  // Folded tight to the side rather than modeling unseen extenders in a walkway.
  if(!lowDetail&&!simplified&&(isT9||isPCC)) {
    for(const s of isPCC?[-sign]:[-1,1]){
      const y=isPCC?2.278:2.138,x=s*hw*.933;
      const z=Z(x,y)-sign*(isPCC?.17:.105);
      b.rod(m.exteriorDark,[s*hw*.888,y+.144,z-sign*.10],[x,y+.089,z],.017,7);
      b.round(m.exteriorDark,x,y,z,.093,isPCC?.216:.285,.132,.026);
      b.round(m.chrome,x,y,z-sign*.061,.078,isPCC?.182:.252,.026,.018);
    }
  }
  if(!p.heritage) {
    if(linked){
      const cy=couplingY(p),cz=couplingZ(p);
      b.box(m.primer,0,cy,sign*(cz-.105),p.articulated?.316:.416,.136,.252);
      b.round(m.wheel,0,cy,sign*(cz-.049),.286,.139,.132,.023);
      for(const s of [-1,1])
        b.rod(m.exteriorOxide,[s*.12,cy,sign*(cz-.027)],[s*.12,cy,sign*(cz+.027)],.016,7);
    }else if(isCRRC&&!simplified){
      crrcCoupler(b,m,p,H,sign,lowDetail);
      for(const s of [-1,1])crrcDropStep(b,m,p,H,Z,sign,s,lowDetail);
    }else{
      b.round(m.primer,0,p.articulated?.43:mid-.43,sign*(H+.064),p.articulated?.48:.62,.158,.414,.038);
      b.round(m.wheel,0,p.articulated?.425:mid-.422,sign*(H+.26),.278,.182,.151,.034);
      const cy=p.articulated?.425:mid-.423;
      b.box(m.exteriorOxide,-.03,cy,sign*(H+.336),.182,.109,.017);
      b.box(m.exteriorDark,-.049,cy,sign*(H+.347),.112,.063,.028);
      if(!lowDetail&&!simplified)for (const s of [-1,1]) {
        b.rod(m.exteriorGrey,[s*.095,cy+.025,sign*(H+.310)],[s*.095,cy+.025,sign*(H+.344)],.027,8);
        b.rod(m.exteriorOxide,[s*.185,cy-.039,sign*(H+.092)],[s*.185,cy-.039,sign*(H+.157)],.038,8);
      }
    }
    if(!simplified)for(const s of [-1,1]){
      b.rod(m.wheel,[s*.172,p.articulated?.42:mid-.402,sign*(H-.193)],[s*.175,p.articulated?.39:mid-.416,sign*(H+.11)],.059,6);
      const hoses=p.articulated?[[s*.23,.62,sign*(H-.15)],[s*.43,.46,sign*(H-.06)],[s*.35,.26,sign*(H+.055)],[s*.29,.36,sign*(H+.234)]]:
        [[s*.23,mid-.26,sign*(H-.15)],[s*.43,mid-.41,sign*(H-.06)],[s*.35,mid-.57,sign*(H+.055)],[s*.29,mid-.53,sign*(H+.234)]];
      b.tube(m.rubber,hoses,.027,6);
    }
  }
}
