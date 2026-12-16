import {installRailSheetFinish} from './train-body-response.js';
import {fitBodyImage} from './body-image.js';
import {electronicSigns} from './saloon.js';
import * as T from 'three';
import { Batch, clamp } from './trainGeo.js';
import { FLEET, normalizeRoute, chooseFleet, serialFor, insideFloor, carSideX } from './trainSpec.js';
import { trainMaterials, trainAtlas, releaseTrainPatterns } from './trainPaint.js';
import { bodyHalf,cabOffset,roofY,overheadEquipment,sectionBody,underside } from './trainBody.js';
import { endFace,frontOffset,restingWipers } from './trainFace.js';
import {setCrrcLampNight} from './train-lamps.js';
import {movePocket,pocketDoor,pocketMaterials,bowdoinButton} from './train-door.js';
import {buildRunningGear,bindRunningGear} from './train-running.js';
import {mountDrawbars,lineUpDrawbars} from './train-coupling.js';
import { cabin,sectionInterior,articulationInterior } from './trainInterior.js';
export { FLEET } from './trainSpec.js';

const templates=new Map();
function noseRoof(b,m,p,end) {
  const X=carSideX(p,p.shoulder);
  const zBase=end*(bodyHalf(p)-p.nose);
  const there=(x,y)=>end*(bodyHalf(p)-frontOffset(p,x,y));
  for(let j=0;j<18;j++){
    const u=-1+2*j/18,v=-1+2*(j+1)/18;
    const x=u*X,x2=v*X,y1=roofY(p,u),y2=roofY(p,v);
    b.quad(m.roof,[x,y1,zBase],[x,y1,there(x,y1)],[x2,y2,there(x2,y2)],[x2,y2,zBase]);
  }
}
function buildCollector(p,m) {
  if(!p.pantograph&&!p.pole)return null;
  const g=new T.Group();g.name='collector';
  const b=new Batch(),y=p.id==='blue'?p.H-.059:p.H+.014;
  const z=p.heritage?1.19:p.articulated?-2.81:.73;
  g.position.set(0,y,z);
  if(p.pole) {
    b.rod(m.primer,[-.31,0,0],[.31,0,0],.066,11);
    b.rod(m.chrome,[0,.02,0],[.025,1.224,4.89],.039,8);
    b.rod(m.primer,[.025,1.224,4.89],[.025,1.233,5.023],.065,9);
    b.rod(m.wheel,[-.06,1.258,5.022],[.110,1.258,5.022],.029,8);
    b.rod(m.rubber,[.065,-.02,.27],[.026,.31,1.24],.013,5);
  } else {
    const h=p.id==='blue'?.93:1.075;
    b.round(m.primer,0,.015,0,.91,.125,.72,.048);
    for(const s of [-1,1]){
      for(const e of [-1,1]){
        b.rod(m.polymer,[s*.313,.035,e*.329],[s*.313,.22,e*.329],.071,8);
        for(let j=0;j<4;j++)
          b.rod(m.roof,[s*.313,.047+j*.039,e*.329],[s*.313,.061+j*.039,e*.329],.084,8);
      }
      b.rod(m.primer,[s*.29,.181,-.251],[s*.141,h*.68,.72],.052,7);
      b.rod(m.wheel,[s*.14,h*.672,.72],[s*.19,h*.974,-.31],.041,7);
      b.rod(m.roof,[s*.255,.175,.271],[s*.137,h*.697,.62],.026,6);
      b.rod(m.wheel,[s*.14,h*.696,.625],[s*.184,h*.93,-.252],.025,6);
    }
    b.rod(m.primer,[-.653,h,-.31],[.653,h,-.31],.027,8);
    b.rod(m.wheel,[-.569,h+.014,-.365],[.569,h+.014,-.365],.018,6);
    b.rod(m.wheel,[-.569,h+.014,-.285],[.569,h+.014,-.285],.018,6);
    b.rod(m.wheel,[-.646,h,-.322],[-.743,h-.085,-.322],.020,6);
    b.rod(m.wheel,[.646,h,-.322],[.743,h-.085,-.322],.020,6);
  }
  return b.finish(g);
}
function makeTemplate(p,serial,headsign,branch,role,detail,path,linkedFront,linkedRear) {
  const high=detail==='high', low=detail==='low';
  const m=trainMaterials(p),at=trainAtlas(p,serial,headsign,branch,low?.25:high?1:.50,path);
  const root=new T.Group(), B=bodyHalf(p), outer=B-p.nose;
  const cabFront=role==='lead'||p.heritage||p.articulated,cabBack=(!p.heritage&&role==='tail')||p.articulated;
  const doorNames=[],pockets=!low&&pocketDoor(p)?pocketMaterials():null;
  const ranges=p.articulated?[[-outer,-p.artLength*.5], [p.artLength*.5,outer]]:[[-outer,outer]];
  for(const [j,[lo,hi]] of ranges.entries()){
    const g=new T.Group(), batch=new Batch();g.name='body-segment-'+j;
    const doors=[];
    const f=j===0&&cabFront,tail=j===ranges.length-1&&cabBack;
    sectionBody({detail:low?'low':high?'high':'medium',staticBatch:batch,m,p,atlas:at,doors,lo,hi,cabFront:f,cabBack:tail});
    if(!low) {
      sectionInterior({b:batch,m,p,atlas:at,lo,hi,cabFront:f,cabBack:tail,detail:high});
      if(f) {
        cabin({b:batch,m,p,atlas:at,front:true,detail:high});
      }
      if(tail)cabin({b:batch,m,p,atlas:at,front:false,detail:false});
    }
    else {
      const cabinMid=(lo+hi)*.5,L=hi-lo;
      for(const s of [-1,1]) {
        batch.box(m.ivory,s*p.width*.331,p.shoulder-.143,cabinMid,p.width*.313,.055,L*.966);
        batch.box(m.lamps,s*p.width*.269,p.shoulder-.174,cabinMid,.056,.015,L*.961);
        batch.box(m.seat,s*p.width*.351,p.floor+.36,cabinMid,.412,.124,L*.90);
      }
    }
    if(!low)underside(batch,m,p,lo,hi);
    if(j===0){
      noseRoof(batch,m,p,-1);
      endFace({detail:low?'low':high?'high':'medium',b:batch,p,m,atlas:at,front:true,operating:cabFront,linked:linkedFront,lights:role==='lead'?'lead':'off'});
    }
    if(j===ranges.length-1) {
      noseRoof(batch,m,p,1);
      endFace({detail:low?'low':high?'high':'medium',b:batch,p,m,atlas:at,front:false,operating:cabBack,linked:linkedRear,lights:role==='tail'||p.heritage?'tail':'off'});
    }
    overheadEquipment(batch,m,p,lo,hi,!low);
    if(j===0) {
      const collector=buildCollector(p,m);
      if(collector)g.add(collector);
    }
    for(const [i,d] of doors.entries()){
      const group=new T.Group();
      const name='door:'+j+':'+i;group.name=name;
      if(d.fold){
        const {x,z,pin}=d.fold;
        const outer=new T.Group();outer.name='fold-outer';outer.position.set(x,0,z);
        const hinge=new T.Group();hinge.name='fold-inner';hinge.position.set(0,0,pin-z);
        const a=d.batch.finish(),b=d.inner.finish();
        a.position.set(-x,0,-z);b.position.set(-x,0,-pin);
        hinge.add(b);outer.add(a,hinge);group.add(outer);
      }else d.batch.finish(group,d.pocket?pockets.mesh:null);
      let buttonName=null;
      if(p.id==='blue'&&!low&&d.dir===1){
        buttonName='passenger-release:'+d.s+':'+d.z;
        const button=bowdoinButton(batch,m,at,{p,s:d.s,z:d.z,sideX:y=>carSideX(p,y),detail:high});
        button.name=buttonName;g.add(button);
      }
      doorNames.push({name,dir:d.dir,s:d.s,z:d.z,distance:d.distance,pocket:d.pocket,fold:!!d.fold,buttonName});
      g.add(group);
    }
    batch.finish(g);
    if(j===0&&role==='lead'&&!low){
      const w=new Batch(),arms=new T.Group();
      arms.name='wipers-at-rest';restingWipers(w,m,p);w.finish(arms);g.add(arms);
    }
    root.add(g);
  }
  if(p.articulated) {
    const bellows=new T.Group();
    bellows.name='articulation';
    const b=new Batch();
    articulationInterior(b,m,p,!low);
    b.finish(bellows);root.add(bellows);
  }
  const running=buildRunningGear(root,p,m,low);
  if(!low)fitBodyImage(m,p);
  installRailSheetFinish(m,p,detail);
  root.name=p.series+' / '+serial;
  return {root,doorNames,m,at,pockets,running,refs:0,serial};
}
const releaseMaterial=material=>material.dispose();
function disposeTemplate(template,release) {
  template.root.traverse(o=>{if(o.isMesh)o.geometry.dispose();if(o.isInstancedMesh)o.dispose();});
  template.pockets?.dispose();release(template.running.material);template.running.depth.dispose();
  template.at.texture?.dispose();release(template.at.material);if(template.at.destination)release(template.at.destination);
  for(const m of Object.values(template.m))release(m);
}

export function createTrain({route='Red',label='',headsign='',variant=''}={}) {
  const r=normalizeRoute(route), fleet=chooseFleet(route,label,variant);
  const options=typeof variant==='object'&&variant?variant:{};
  const branch=r==='green'?String(route?.id??route).match(/(?:green[- ]+)([bcde])/i)?.[1]?.toUpperCase()??'':'';
  const proto=FLEET[fleet], count=clamp(Math.floor(Number(options.cars)||proto.cars),1,proto.cars);
  const liveNumbers=String(label||'').match(/\d{3,5}/g)?.map(Number)||[];
  const cars=[], internal=[];
  for(let i=0;i<count;i++) {
    let classId=fleet;
    if(i%2&&r==='green'&&fleet!=='type9') {
      if(liveNumbers[i]>=3600&&liveNumbers[i]<=3719)classId='type7';
      else if(liveNumbers[i]>=3800&&liveNumbers[i]<=3894)classId='type8';
      else classId=fleet==='type7'?'type8':'type7';
    }
    if(proto.heavyOld && i>0 && liveNumbers[i]) {
      const pairedFleet=chooseFleet('Red',String(liveNumbers[i]));
      if(FLEET[pairedFleet]?.heavyOld)classId=pairedFleet;
    }
    const profile=FLEET[classId];
    const serial=serialFor(profile,options.detail==='low'?'':label,i);
    const role=i===0?'lead':i===count-1?'tail':'middle';
    const useDetail=options.detail==='low'?'low':i===0?'high':'mid';
    // Geometry is identical on non-driving intermediate cars of the same
    // type. Keep shell batches shared; only the printed car number changes.
    const front=i>0,rear=i+1<count;
    const key=JSON.stringify([classId,role==='middle'?serialFor(profile,label,0):serial,String(headsign),branch,role,useDetail,options.path?.id,front,rear]);
    let template=templates.get(key);
    if(!template) {
      template=makeTemplate(profile,serial,headsign,branch,role,useDetail,options.path,front,rear);
      templates.set(key,template);
    }
    template.refs++;
    const group=template.root.clone(true),sections=profile.articulated?[group.getObjectByName('body-segment-0'),group.getObjectByName('body-segment-1')]:[];
    const markings=template.serial===serial?null:trainAtlas(profile,serial,headsign,branch,useDetail==='low'?.25:.5,options.path);
    if(markings)group.traverse(o=>{if(o.isMesh&&o.material===template.at.material)o.material=markings.material});
    const doors=template.doorNames.map(d=>{
      const assembly=group.getObjectByName(d.name);
      if(d.pocket)for(const leaf of assembly.children)leaf.customDepthMaterial=template.pockets.depth;
      return {...d,group:assembly,outer:d.fold?assembly.getObjectByName('fold-outer'):null,inner:d.fold?assembly.getObjectByName('fold-inner'):null,button:d.buttonName?group.getObjectByName(d.buttonName):null};
    });
    const collector=group.getObjectByName('collector');
    const running=bindRunningGear(group,profile,template.running.depth);
    const car={group,running,trucks:running.supports,signs:template.at.signs,glass:template.m.glass,materials:template.m,length:profile.length,sections,articulationLength:profile.artLength||0,profile,serial,roofHeight:profile.H,role,radius:profile.width*.5};
    cars.push(car);internal.push({template,key,car,markings,doors,collector});
  }
  const l=cars[0], at=bodyHalf(l.profile), floor=insideFloor(l.profile,at-.8), P=cabOffset(l.profile);
  const cab=new T.Vector3(l.profile.heritage?-.18:l.profile.articulated?-.26:.72,
    floor+(l.profile.articulated?1.55:l.profile.id==='red'||l.profile.id==='orange'?1.50:1.525),-at+Math.min(P-.17,l.profile.articulated?1.07:l.profile.id==='red'||l.profile.id==='orange'?1.46:1.29));
  const passengerZ=l.profile.articulated?-2.27:Math.min(3.55,l.length*.20);
  const passenger=new T.Vector3(0,insideFloor(l.profile,passengerZ)+1.54,passengerZ);
  const drawbars=mountDrawbars(cars);
  let disposed=false;
  function update({door=0,release=null,side=0,speed=0,time=0,night=0,view='exterior',articulation=0,sectionAngles=null,overhead=false,throttle=0,wet=0}={}) {
    if(disposed)return;
    const amount=clamp(door);
    for(const [i,info] of internal.entries()) {
      const {car,doors,collector,template}=info;
      const moist=clamp(Number(wet)||0), pm=template.m;
      pm.glass.userData.wet.value=moist;
      pm.glass.userData.time.value=time;
      setCrrcLampNight(pm,night);
      if(template.at.destination?.userData.ledNight)template.at.destination.userData.ledNight.value=pm.headlight.userData.crrcNight.value;
      pm.shell.roughness=.35-moist*.095;
      pm.paint.roughness=.43-moist*.095;
      pm.portDoor.emissiveIntensity=(!release&&side<=0&&amount>.015)?1.84:.013;
      pm.starDoor.emissiveIntensity=(!release&&side>=0&&amount>.015)?1.84:.013;
      const angle=clamp(Array.isArray(articulation)?(articulation[i]??0):articulation,-.68,.68);
      if(car.sections.length) {
        const bend=sectionAngles?.[i];
        car.sections[0].rotation.y=bend?clamp(bend[0],-.36,.36):angle*.5;
        car.sections[1].rotation.y=bend?clamp(bend[1],-.36,.36):-angle*.5;
      }
      for(const d of doors) {
        const open=release?release.amount(i,d.s,d.z):side===0||side===d.s?amount:0;
        if(d.button)d.button.visible=!!release?.ready(i,d.s,d.z);
        if(d.fold) {
          const angle=d.s*d.dir*open*1.48;
          d.outer.rotation.y=angle;
          d.inner.rotation.y=-2*angle;
        } else {
          d.group.position.z=d.dir*open*d.distance;
          d.group.position.x=-d.s*Math.min(1,open*8)*(d.pocket?.043:.075);
          if(d.pocket)movePocket(d,d.group.position.z);
          d.group.visible=open<.987;
        }
      }
      if(collector)collector.scale.y=car.profile.id==='blue'?(overhead?1:.21):1;
    }
    lineUpDrawbars(drawbars);
  }
  function dispose(release=releaseMaterial) {
    if(typeof release!=='function')release=releaseMaterial;
    if(disposed)return;
    disposed=true;
    train.restoreReverseCab?.();
    train.operator?.dispose();
    train.signs?.dispose();
    for(const info of internal) {
      info.car.group.removeFromParent();
      info.car.group.traverse(o=>{if(o.isInstancedMesh)o.dispose()});
      info.car.group.clear();
      if(info.markings){info.markings.material.dispose();info.markings.destination?.dispose();info.markings.texture?.dispose()}
      if(--info.template.refs===0) {
        templates.delete(info.key);
        disposeTemplate(info.template,release);
      }
    }
    internal.length=0;
    if(templates.size===0)releaseTrainPatterns();
  }
  const train={cars,cab,passenger,fleet,series:proto.series,drawbars,update,dispose};
  train.signs=electronicSigns(train,options.path);
  update();
  return train;
}
