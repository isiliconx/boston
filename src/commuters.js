import {crowdingForRun,exchangeTargets,visibleRiderTarget} from './crowding.js';
import {carryChoice} from './people-bags.js';
import * as T from 'three';
import { Batch, clamp, mix } from './trainGeo.js';
import { bodyHalf, cabOffset } from './trainBody.js';
import {trainStair} from './train-stairs.js';
import { insideFloor, sideDoors } from './trainSpec.js';
import {createBoarding,boardableStation,startRiderCirculation,walkRiderBerth} from './boarding.js';
import {naturalLook} from './people-stance.js';
import {isCRRC} from './appointments.js';
import {crowdRandom,createPedestrian,hashPeople,pedestrianStyles,riderLight,clothingSimilarity} from './people-rig.js';

const palette=[
  [0x9b654b,0x363333,0x323c42,0x334247,0x302c27,'phone','short'],
  [0xd09e83,0x38291f,0x69513e,0x272c32,0x42372a,'tote','bun'],
  [0x6c4334,0x241b1a,0x343c51,0x272728,0x31313a,'none','cap'],
  [0xc08e75,0x211c1b,0x514953,0x40536a,0x302c29,'book','long'],
  [0x936e57,0x272626,0x35483b,0x302d27,0x3c3a33,'phone','short'],
  [0xd8ad94,0x61513b,0x424754,0x30383b,0x302b27,'tote','cap'],
  [0x875849,0x31232a,0x5d5247,0x303238,0x3a2825,'none','bun'],
];
let weave;
function clothTexture() {
  if(weave||typeof document==='undefined')return weave??null;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const c=canvas.getContext('2d'), img=c.createImageData(128,128);
  let seed=741;
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const value=158+(((x+y%2)%3)===0?26:-4)+(((seed>>>22)&31)-15)*.38;
    const i=(y*128+x)*4;img.data[i]=img.data[i+1]=img.data[i+2]=value;img.data[i+3]=255;
  }
  c.putImageData(img,0,0);
  weave=new T.CanvasTexture(canvas);
  weave.wrapS=weave.wrapT=T.RepeatWrapping;
  weave.repeat.set(3,7);weave.anisotropy=4;
  return weave;
}
function random(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function hash(s){let h=731;for(const c of s)h=Math.imul(h,31)+c.charCodeAt(0)|0;return h>>>0;}
const V=(x,y,z)=>new T.Vector3(x,y,z);

function ringLoft(b,m,rings,{N=18,curve=null,cap=true}={}){
  const pos=[],uv=[],idx=[];
  for(let i=0;i<rings.length;i++){
    const Q=rings[i];const [x,y,z,rx,rz,ax=0]=Q;
    for(let j=0;j<=N;j++){
      const a=j/N*Math.PI*2, v=j/N;
      let px=x+rx*Math.sin(a), pz=z+rz*Math.cos(a), py=y;
      const bend=Math.sin(a)*ax;
      if(curve){[px,py,pz]=curve(px,py+bend,pz,i,a);}
      pos.push(px,py,pz);uv.push(v,i/(rings.length-1));
      if(i&&j){
        const h=i*(N+1)+j, a=h-N-2;
        idx.push(a,a+1,h,a,h,h-1);
      }
    }
  }
  if(cap){
    const at=(rings.length-1)*(N+1);
    for(let j=1;j<N-1;j++)idx.push(0,j+1,j,at,at+j,at+j+1);
  }
  const g=new T.BufferGeometry();g.setIndex(idx);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  b.add(g,m);
}
function limb(b,m,points,detail=11) {
  const coords=[],uvs=[],indices=[],pts=points.map(t=>V(...t));
  const guide=V(1,0,0);
  for(let i=0;i<points.length;i++){
    const p=pts[i],d=pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(0,i-1)]).normalize();
    const side=guide.clone().addScaledVector(d,-guide.dot(d)).normalize();
    if(side.lengthSq()<.001)side.set(0,0,1);
    const z=d.clone().cross(side).normalize();
    const [,,,[r1,r2=r1]]=points[i];
    for(let j=0;j<=detail;j++){
      const a=j/detail*Math.PI*2;
      coords.push(...p.clone().addScaledVector(side,Math.cos(a)*r1).addScaledVector(z,Math.sin(a)*r2));
      uvs.push(j/detail,i/(points.length-1));
      if(i&&j){const n=i*(detail+1)+j,a=n-detail-2;indices.push(a,a+1,n,a,n,n-1);}
    }
  }
  const end=(points.length-1)*(detail+1);
  for(let k=1;k<detail-1;k++)indices.push(0,k,k+1,end,end+k+1,end+k);
  const g=new T.BufferGeometry();g.setIndex(indices);
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.computeVertexNormals();b.add(g,m);
}
function pebble(b,m,x,y,z,rx,ry,rz,rxTurn=0,ryTurn=0,rzTurn=0,detail=12){
  const g=new T.SphereGeometry(1,detail,7).scale(rx,ry,rz);
  g.rotateX(rxTurn);g.rotateY(ryTurn);g.rotateZ(rzTurn);g.translate(x,y,z);
  b.add(g,m);
}

function buildHead(b,m,kind,face){
  // Human cranial profile, with cheeks and bridge built into the face rather
  // than fitted on as separate spheres. Eyes and brows stay small and muted.
  const N=28, head=[
    [0,-.101,.012,.035,.034],[0,-.092,.018,.047,.047],[0,-.077,.015,.060,.060],[0,-.063,.010,.068,.066],[0,-.047,.007,.073,.069],
    [0,-.027,.003,.076,.075],[0,-.015,.000,.077,.078],[0,-.003,-.002,.079,.082],[0,.012,-.005,.081,.085],[0,.028,-.005,.081,.088],
    [0,.048,-.008,.077,.083],[0,.069,-.010,.069,.074],[0,.085,-.012,.052,.058],[0,.096,-.012,.027,.036],[0,.100,-.012,.003,.008]
  ];
  const shape=(x,y,z,j,a)=>{
    const front=Math.max(0,Math.cos(a))**9;const A=Math.abs(x);
    const nose=.025*Math.exp(-((x/.020)**2)-(((y+.023)/.021)**2));
    const chin=.009*Math.exp(-((x/.037)**2)-(((y+.071)/.019)**2));
    const cheeks=.006*Math.exp(-(((A-.038)/.026)**2)-(((y+.035)/.024)**2));
    const orbit=.005*Math.exp(-(((A-.031)/.013)**2)-((y/.016)**2));
    return [x*face,y,z+front*(nose+chin+cheeks-orbit)];
  };
  ringLoft(b,m.skin,head,{N,curve:shape});
  for(const s of [-1,1]){
    pebble(b,m.skin,s*.076*face,-.020,-.006,.0145,.025,.014,0,s*.16,s*.14);
    pebble(b,m.skinShadow,s*.083*face,-.018,.001,.006,.016,.009,0,s*.14,s*.17,9);
    pebble(b,m.skin,s*.081*face,-.027,.004,.0051,.009,.007,0,0,s*.23,8);
    const x=s*.0315*face;
    pebble(b,m.lid,x,+.0004,.073,.0155,.0046,.0048,0,s*.28,s*.038,9);
    pebble(b,m.sclera,x,.0008,.074,.0116,.0023,.0039,0,s*.24,0,8);
    pebble(b,m.eyes,x+s*.002,-.0001,.077,.0042,.0029,.0019,0,s*.18,0,8);
    b.tube(m.hair,[[x-s*.014,.014,.075],[x+s*.001,.0162,.074],[x+s*.015,.014,.067]],.0013,4);
  }
  b.tube(m.skinShadow,[[-.015,-.055,.077],[0,-.057,.083],[.013,-.055,.077]],.00155,4);
  b.tube(m.lid,[[-.006,-.040,.090],[.007,-.040,.088]],.0012,4);
  const scalp=kind==='cap'?m.cloth:m.hair;
  const line=kind==='long'?.028:kind==='bun'?.044:kind==='cap'?.039:.038;
  const hair=[
    [0,line,-.008,.083,.086],[0,.058,-.009,.081,.088],[0,.076,-.010,.074,.081],
    [0,.094,-.011,.059,.067],[0,.106,-.013,.037,.043],[0,.110,-.013,.006,.01]
  ];
  const coiffure=(x,y,z,i,a)=>{
    const fringe=Math.max(0,Math.cos(a));const rear=1-fringe;
    const fall=(kind==='long'?.059:kind==='bun'?.036:kind==='cap'?.009:.042);
    if(i<=2){y-=rear*fall*(1-i/3);y+=.010*Math.sin(a*2.5)*(kind==='cap'?.12:1)*(1-i/3);}
    if(i<=1 && kind==='long') {y-=.017*Math.sin(a*2.1)**2;x*=1.03;}
    z+=.007;
    return [x*face,y,z];
  };
  ringLoft(b,scalp,hair,{N,curve:coiffure,cap:false});
  if(kind==='cap'){
    ringLoft(b,m.knit,[[0,.025,-.002,.084,.089],[0,.047,-.006,.087,.092],[0,.061,-.008,.083,.091]],{N,cap:false});
    if(face>.97)pebble(b,m.knit,0,.118,-.018,.021,.020,.023,0,0,0,11);
  }
  if(kind==='bun')pebble(b,m.hair,0,.037,-.106,.046,.040,.045,.16,0,0,12);
  if(kind==='long')for(const s of [-1,1]){
    limb(b,m.hair,[[s*.043,.044,-.045,[.034,.035]],[s*.068,-.019,-.039,[.028,.033]],
      [s*.068,-.082,-.038,[.026,.030]],[s*.061,-.144,-.052,[.020,.025]],[s*.053,-.198,-.058,[.009,.019]]],12);
  }
}

function shoe(b,m,x,z,angle,scale,pant){
  const A=(x0,y,z0)=>[x+Math.cos(angle)*x0+Math.sin(angle)*z0,y,z+Math.cos(angle)*z0-Math.sin(angle)*x0];
  pebble(b,m.sole,...A(0,.025,.072),.057*scale,.025,.142*scale,0,angle,0,13);
  pebble(b,m.shoe,...A(0,.052,.068),.055*scale,.047,.132*scale,-.049,angle,0,14);
  pebble(b,m.shoe,...A(0,.072,-.026),.047*scale,.069,.067*scale,0,angle,0,12);
  for(let i=0;i<4;i++){
    const w=.043-i*.002, dz=.042-i*.014,fy=.093;
    b.rod(m.lace,A(-w*.5,fy,dz),A(w*.5,fy+.003,dz+.008),.0025,5);
  }
  const p=A(0,.112,-.035);
  limb(b,pant,[[p[0],.087,p[2],[.053,.058]],[p[0],.144,p[2],[.062,.065]]],10);
}

function mats(style) {
  const [skin,hair,cloth,pants,shoe]=style;
  const material=(name,color,roughness=.89,extras={})=>new T.MeshStandardMaterial({name:'rider:'+name,color,side:T.DoubleSide,roughness,metalness:0,...extras});
  const weaver=clothTexture();
  const fiber={bumpMap:weaver,bumpScale:.0034};
  return {
    skin:material('skin',skin,.64),skinShadow:material('ear / lip',new T.Color(skin).multiplyScalar(.70),.68),
    lid:material('eyelid / mouth',new T.Color(skin).multiplyScalar(.46),.79),
    sclera:material('eye white',0xa99a83,.64),eyes:material('dark eyes',0x302821,.36),
    hair:material('hair',hair,.86,{bumpMap:weaver,bumpScale:.00065}),
    cloth:material('outer garment',cloth,.81,fiber),seams:material('wool seams',new T.Color(cloth).multiplyScalar(.81),.88,fiber),
    lining:material('shirt',new T.Color(cloth).lerp(new T.Color(0xb5a4a3),.61),.91,fiber),
    knit:material('hat cuff',new T.Color(cloth).multiplyScalar(.81),.91,fiber),
    pant:material('trousers',pants,.81,fiber),
    sole:material('sole rubber',0x262626,.93),shoe:material('leather',shoe,.60),lace:material('laces',0x8a8479,.82),
    bag:material('bag fabric',0x3f4139,.91,fiber), handle:material('handbag straps',0x322c27,.63),
    prop:material('prop casing',0x171c20,.40),screen:material('reading screen',0x597982,.35,{emissive:0x394e58,emissiveIntensity:.22}),
    book:material('paper',0xc6bb9f,.74),button:material('fasteners',0x9a906b,.58,{metalness:.26}),
  };
}

function handsAndArms(b,m,stance,prop,W,r) {
  const sign=r()>.59?-1:1;
  const motion=r()<.43;
  const shoulderY=stance==='seated'?.476:.496;
  const shoulderW=W*.93;
  for(const s of [-1,1]){
    let elbow, wrist;
    if(prop==='phone') {
      elbow=[s*.239,stance==='seated'?.176:.232,.138];
      wrist=[s*.091,stance==='seated'?.228:.271,.292+(s===sign?.025:0)];
    } else if(prop==='book') {
      elbow=[s*.218,.156,.127];
      wrist=[s*.123,.172,.318];
    } else if(stance==='seated'){
      elbow=[s*(s===sign&&motion?.177:.213),s===sign&&motion?.134:.167,.075];
      wrist=[s*(s===sign&&motion?.064:.144),s===sign&&motion?.088:.049,.310-(s===sign?.01:0)];
    } else {
      elbow=[s*.212,.213,.065];
      wrist=[s*.176,.037,.053];
    }
    const should=[s*shoulderW,shoulderY-.018,.011], upper=[
      [s*shoulderW*.65,shoulderY-.007,-.001,[.027,.049]],
      [s*shoulderW*.91,shoulderY-.022,.005,[.058,.078]],
      [...should,[.069,.081]],
      [mix(should[0],elbow[0],.35),mix(should[1],elbow[1],.33),mix(should[2],elbow[2],.35),[.064,.074]],
      [...elbow,[.056,.059]],
      [mix(elbow[0],wrist[0],.48),mix(elbow[1],wrist[1],.48),mix(elbow[2],wrist[2],.48),[.047,.050]],
      [...wrist,[.033,.033]],
    ];
    limb(b,m.cloth,upper,13);
    const fore=V(...wrist).sub(V(...elbow)).normalize();
    const p=V(...wrist).addScaledVector(fore,.046);
    const axis=V(0,1,0), q=new T.Quaternion().setFromUnitVectors(axis,fore);
    const g=new T.SphereGeometry(1,12,7).scale(.033,.064,.022).applyQuaternion(q).translate(...p);
    b.add(g,m.skin);
    for(let i=0;i<3;i++){
      const q=.011*(i-1);
      pebble(b,m.skin,p.x+q,p.y+.026*fore.y,p.z+fore.z*.031,.008,.020,.009,0,0,0,6);
    }
    const thumb=p.clone().add(V(-s*.027,.015,.009));
    pebble(b,m.skin,...thumb,.010,.021,.012,-.15,0,s*.28,8);
    const cr=V(...wrist).addScaledVector(fore,-.016);
    pebble(b,m.seams,...cr,.037,.027,.035,0,0,0,10);
  }
  if(prop==='phone'){
    const y=stance==='seated'?.25:.298;
    b.round(m.prop,.02,y,.354,.079,.141,.013,.009,-.30,.13,-.06);
    b.box(m.screen,.019,y+.009,.347,.066,.117,.004,-.30,.13,-.06);
  }
  if(prop==='book'){
    b.round(m.book,0,.159,.385,.192,.019,.153,.011,.29,.02,.04);
    b.box(m.prop,0,.149,.385,.205,.008,.158,.29,.02,.04);
    b.box(m.seams,0,.174,.386,.003,.002,.138,.29,.02,.04);
  }
}

function clothing(b,m,stance,r) {
  const width=.181+r()*.025, D=.116+r()*.012, neck=.049+r()*.006;
  const y0=stance==='seated'?-.019:.018;
  const layers=[
    [0,y0,-.006,.147,.097],[0,.052,-.007,.165,.114],[0,.157,-.008,.159,.111],
    [0,.246,-.004,.150,.105],[.001,.333,.005,.165,.127],[.002,.416,.009,width*.995,D*1.065],
    [0,.462,.007,width,D*.990],[0,.503,-.006,width*.776,D*.795],[0,.526,-.003,.094,D*.65],
    [0,.549,.002,neck+.003,.054]
  ];
  ringLoft(b,m.cloth,layers,{N:19,curve:(x,y,z,k,a)=>[
    x+Math.sin(a*3+k*.31)*.002,
    y+Math.sin(a*2+k*.43)*.004,
    z+Math.sin(a*5+k*.96)*((k<7)?.0035:.001)
  ]});
  ringLoft(b,m.seams,[[0,y0+.000,-.006,.149,.099],[0,y0+.029,-.006,.159,.109]],{N:18,cap:false});
  b.shape(m.lining,[[-.049,.543],[.052,.543],[.041,.453],[-.003,.417],[-.04,.459]],[],(x,y)=>[x,y,.084+(1.-y/.55)*.098]);
  b.tube(m.seams,[[-.065,.547,.043],[-.061,.500,.099],[-.030,.456,.128],[.0,.423,.143],[.047,.482,.114],[.063,.536,.050]],.006,5);
  b.tube(m.seams,[[.005,.055,.110],[.004,.169,.110],[.001,.251,.105],[.000,.339,.137],[.001,.416,.143]],.0047,5);
  if(r()>.45){
    for(const [y,w,depth] of [[.146,.156,.116],[.203,.153,.110],[.259,.154,.115],[.325,.163,.130]]){
      const points=Array.from({length:10},(_,i)=>{
        const a=(i/9-.5)*Math.PI*1.65;
        return [Math.sin(a)*w,y+Math.sin(a)*.003,Math.cos(a)*depth];
      });
      b.tube(m.seams,points,.00175,4);
    }
  } else {
    for(const s of [-1,1])b.tube(m.seams,[[s*.031,.44,.137],[s*.072,.472,.105],[s*.129,.475,.082]],.004,5);
    for(let i=0;i<3;i++)pebble(b,m.button,.007,.196+i*.058,.114+i*.008,.005,.005,.003,0,0,0,7);
  }
  limb(b,m.skin,[[0,.482,-.008,[neck*.91,.048]],[0,.552,.001,[neck,.047]],[0,.593,.008,[neck*.94,.044]],
    [0,.625,.011,[neck*.98,.040]]],11);
  return width;
}
function legs(b,m,y,stance,r){
  if(stance==='seated') {
    for(const s of [-1,1]){
      const z=.277+(s>0?.06:0)+r()*.049, x=s*(.094+r()*.029), footYaw=s*(.038+r()*.105);
      limb(b,m.pant,[[s*.078,y-.018,-.067,[.090,.103]],[s*.086,y-.024,.055,[.085,.093]],[s*.099,y-.038,.182,[.073,.079]],
        [x,y-.033,z-.04,[.066,.071]],[x,y-.083,z+.023,[.063,.063]],[x*1.019,y-.203,z+.007,[.057,.059]],
        [x*1.054,.188,z-.023,[.050,.052]],[x*1.069,.118,z-.054,[.049,.050]]],14);
      shoe(b,m,x*1.069,z-.023,footYaw,.92+r()*.12,m.pant);
    }
    limb(b,m.pant,[[0,y-.066,-.034,[.148,.112]],[0,y+.029,-.020,[.148,.094]],[0,y+.076,-.017,[.144,.093]]],18);
  } else {
    for(const s of [-1,1]){
      const z=(r()-.5)*.188, x=s*(.079+r()*.039);
      limb(b,m.pant,[[s*.081,y+.033,-.002,[.093,.107]],[s*.093,y-.221,-.001,[.087,.083]],
        [x,y-.428,z+.036,[.069,.065]],[x,.386,z+.032,[.063,.062]],[x,.224,z+.004,[.056,.059]],[x,.121,z-.022,[.055,.051]]],14);
      shoe(b,m,x,z,s*.123,1.0,m.pant);
    }
    limb(b,m.pant,[[0,y-.16,-.002,[.144,.098]],[0,y+.061,-.006,[.146,.104]],[0,y+.109,-.012,[.149,.110]]],18);
  }
}
function bag(b,m,stance) {
  if(stance==='standing'){
    b.round(m.bag,0,.282,-.161,.256,.354,.114,.04);
    b.round(m.seams,0,.214,-.216,.218,.142,.040,.024);
    b.tube(m.handle,[[-.096,.474,-.090],[-.119,.468,.021],[-.132,.388,.100],[-.137,.265,.133],[-.088,.176,.114]],.011,5);
    b.tube(m.handle,[[.093,.474,-.090],[.112,.468,.021],[.121,.388,.100],[.124,.267,.133],[.086,.176,.114]],.011,5);
    b.tube(m.seams,[[-.073,.46,-.179],[-.050,.466,-.193],[.052,.466,-.193],[.073,.46,-.179]],.007,5);
    return;
  }
  const x=.208,y=.162,z=.329;
  const body=[
    [x,.016,z,.104,.079],[x,.043,z-.009,.119,.089],[x-.005,.166,z-.01,.125,.088],
    [x+.013,.270,z-.006,.134,.088],[x+.009,.274,z-.006,.126,.078]
  ];
  ringLoft(b,m.bag,body,{N:14,curve:(xx,y,zz,i,a)=>[xx+Math.sin(a*3)*.004,y+Math.sin(a*2)*.005,zz]});
  for(const s of [-1,1]){
    b.tube(m.handle,[[x-.070,y+.097,z+s*.059],[x-.064,y+.147,z+s*.059],[x-.048,y+.187,z+s*.059],
      [x+.035,y+.194,z+s*.058],[x+.066,y+.148,z+s*.058],[x+.084,y+.089,z+s*.054]],.006,5);
  }
  b.box(m.book,x+.029,.277,z-.02,.092,.037,.051,0,.15,-.11);
}
function createPerson(params) {
  const {seed,stance,style}=params;const r=random(seed), m=mats(style), root=new T.Group();
  const upper=new T.Group(), b=new Batch(), lb=new Batch(), hb=new Batch();
  const Y=stance==='standing'?.892+r()*.031:.503+r()*.013;
  const small=.913+r()*.141;
  const slim=.91+r()*.199;
  const W=clothing(b,m,stance,r);
  const prop=stance==='standing'?(style[5]==='phone'?'phone':'none'):style[5];
  handsAndArms(b,m,stance,prop,W,r);
  legs(lb,m,Y,stance,r);
  if(prop==='tote')bag(lb,m,stance);
  if(stance==='standing')bag(b,m,stance);
  buildHead(hb,m,style[6],.908+r()*.16);
  const head=hb.finish(new T.Group());
  head.position.set((r()-.5)*.039,.681,.015+r()*.021);
  const tilt=prop==='phone'?-.21:prop==='book'?-.255:-.039-r()*.10;
  // Positive X-axis pitch rotates the +Z face down.
  head.rotation.x=-tilt;
  head.rotation.y=(r()-.5)*.75+(stance==='seated'?(r()>.49?.36:-.36):.22);
  head.rotation.z=(r()-.5)*.15;
  upper.add(head);
  b.finish(upper);lb.finish(root);
  const initialLean=stance==='seated'?-.023:(r()-.5)*.054;
  upper.rotation.x=initialLean;
  upper.rotation.z=(r()-.5)*.061;
  upper.position.y=Y;
  root.add(upper);
  root.scale.set(small*slim,small,small);
  root.name='commuter '+stance+' / '+style[6];
  root.traverse(o=>{if(o.isMesh)o.receiveShadow=true;});
  const dispose=()=>{
    root.removeFromParent();root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});
    Object.values(m).forEach(material=>material.dispose());root.clear();
  };
  return {root,upper,head,initialLean,phase:r()*Math.PI*2,pitch:head.rotation.x,headYaw:head.rotation.y,leanZ:upper.rotation.z,dispose,stance,materials:m};
}

function createWalkingActor(seed,style){
  const r=random(seed), m=mats(style), root=new T.Group(), chest=new T.Group();
  const torso=new Batch(), face=new Batch();
  const shoulder=clothing(torso,m,'standing',r);
  bag(torso,m,'standing');
  buildHead(face,m,style[6],.963);
  const skull=face.finish();
  skull.position.set(-.010,.688,.011);
  skull.rotation.x=.078;skull.rotation.y=.063;
  torso.finish(chest);chest.add(skull);root.add(chest);

  function joint(mat,dist,R1,R2) {
    const b=new Batch();
    limb(b,mat,[[0,-.025,0,[R1*.81,R1*.84]],[0,.09,0,[R1,R1*1.04]],[0,dist*.66,0,[mix(R1,R2,.52),mix(R1,R2,.57)]],[0,dist+.020,0,[R2,R2*1.05]]],15);
    return b.finish();
  }
  const legs=[],arms=[],axis=V(0,1,0), q=new T.Quaternion(), inv=new T.Matrix4();
  for(const s of [-1,1]){
    const upper=joint(m.pant,.409,.086,.066), lower=joint(m.pant,.402,.065,.050);
    const footMesh=new Batch(); shoe(footMesh,m,0,0,s*.058,.98,m.pant);
    const foot=footMesh.finish();
    root.add(upper,lower,foot);legs.push({upper,lower,foot,s});
    const armBatch=new Batch(),a=armBatch;
    limb(a,m.cloth,[[s*.001,.026,.003,[.031,.047]],[s*.024,-.020,.008,[.070,.079]],
      [s*.042,-.112,.017,[.068,.072]],[s*.032,-.225,.053,[.052,.057]],
      [s*.024,-.353,.069,[.046,.048]],[s*.017,-.456,.093,[.035,.036]]],13);
    pebble(a,m.skin,s*.016,-.504,.097,.033,.055,.026,.15,0,s*.11,11);
    pebble(a,m.skin,-s*.010,-.482,.111,.011,.023,.011,.17,0,0,7);
    const g=a.finish();g.position.set(s*(shoulder-.015),.482,.005);chest.add(g);arms.push(g);
  }
  root.name='alighting rider';root.visible=false;
  root.traverse(o=>{if(o.isMesh)o.receiveShadow=true;});
  const P=V(),K=V(),F=V(),axisDir=V(),forward=V(),horiz=V(),feetAt=[V(),V()];
  function orient(part,a,b,len){
    const toward=axisDir.copy(b).sub(a), extent=toward.length();
    part.position.copy(a);part.scale.y=extent/len;
    part.quaternion.copy(q.setFromUnitVectors(axis,toward.multiplyScalar(1/Math.max(extent,.0001))));
  }
  function poseWalk({worldFeet,gait=0,lift=0,still=0}={}){
    root.updateWorldMatrix(true,false);inv.copy(root.matrixWorld).invert();
    let supportHeight=.907;
    for(const [i,{s}] of legs.entries()){
      const at=feetAt[i].set(s*.101,0,s*.015);
      if(worldFeet)at.copy(worldFeet[i]).applyMatrix4(inv);
      const dh=(at.x-s*.092)**2+(at.z-.024)**2;
      supportHeight=Math.min(supportHeight,at.y+.103+Math.sqrt(Math.max(.44,.809**2-dh)));
    }
    const y=supportHeight+lift*.31*(1-still);
    chest.position.y=y;chest.rotation.x=.075*(1-still)+.021*gait;
    chest.rotation.z=.026*gait*(1-still);
    skull.rotation.x=.095+.044*gait;
    for(const [i,{upper,lower,foot,s}] of legs.entries()){
      const at=feetAt[i];
      foot.position.copy(at);
      F.copy(at).add(V(0,.103,-.024));
      P.set(s*.092,y,0);
      const line=horiz.copy(F).sub(P);
      const span=clamp(line.length(),.27,.803);
      line.normalize();
      const a=.411,b=.403;
      const forwardK=.5*(span+((a*a-b*b)/span));
      const rise=Math.sqrt(Math.max(.01**2,a*a-forwardK*forwardK));
      forward.set(0,0,1).addScaledVector(line,-line.z).normalize();
      K.copy(P).addScaledVector(line,forwardK).addScaledVector(forward,rise);
      orient(upper,P,K,.409);orient(lower,K,F,.402);
      arms[i].rotation.x=s*.286*gait*(1-still)-.079;
      arms[i].rotation.z=s*.058;
    }
  }
  function dispose(){
    root.removeFromParent();root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});
    Object.values(m).forEach(x=>x.dispose());root.clear();
  }
  const poseIdle=()=>poseWalk({still:1});
  poseIdle();return {root,poseWalk,poseIdle,dispose};
}

export function seatAnchors(car,lead) {
  const p=car.profile, half=bodyHalf(p)-p.nose, width=p.width*.5;
  const ranges=p.articulated?[[-half,-p.artLength*.5],[p.artLength*.5,half]]:[[-half,half]];
  const result=[],standing=[];
  for(const [j,[lo,hi]] of ranges.entries()){
    const cabFront=j===0&&(lead||p.articulated||p.heritage),cabBack=p.articulated&&j===1;
    const zstart=lo+(cabFront?cabOffset(p)+.03:.091),zend=hi-(cabBack?cabOffset(p)+.03:.091);
    for(const s of [-1,1]){
      const D=sideDoors(p,s).filter(a=>a>lo&&a<hi),gaps=[],padding=isCRRC(p)?.186:.10;
      let zlast=zstart;
      for(const z of D){
        if(z-p.doorW*.5>zlast)gaps.push([zlast,z-p.doorW*.5-padding]);
        zlast=Math.max(zlast,z+p.doorW*.5+padding);
      }
      if(zend>=zlast)gaps.push([zlast,zend]);
      for(const [a,c] of gaps){
        const len=c-a;if(len<.61)continue;
        const center=(a+c)*.5;
        const modern=p.id==='red'||p.id==='orange'||p.id==='type9'||p.id==='type8';
        const longitudinal=!p.heritage&&(modern||len<2.8||(p.id!=='blue'&&Math.abs(center)<2.2));
        if(longitudinal){
          const accessible=len>2.3&&(Math.abs(center)<1.01||p.articulated&&Math.abs(center)<4.9)&&s>0;
          const N=Math.floor((len+.04)/(p.id==='blue'||p.id==='red18'?.482:.47));
          const chairs=accessible?[a+.24,c-.24]:Array.from({length:N},(_,i)=>mix(a,c,(i+.5)/N));
          for(const z of chairs)result.push({x:s*(width-.275),z,y:insideFloor(p,z),s,angle:-s*Math.PI/2,section:j,stance:'seated'});
          if(accessible)standing.push({x:s*(width-.448),z:center,y:insideFloor(p,center),s,angle:-s*Math.PI*.44,section:j,stance:'standing'});
        } else {
          const N=Math.floor((len+.14)/.90);
          for(let i=0;i<N;i++){
            const z=mix(a,c,(i+.55)/N);
            const facing=Math.abs(z)>1?Math.sign(z):-1;
            result.push({x:s*(width-.419),z:z+facing*.037,y:insideFloor(p,z),s,angle:facing===1?Math.PI:0,section:j,stance:'seated'});
          }
        }
        // A window alcove is away from any door sweep or step and narrower than
        // the car center aisle. Only used when there is no accessible-bay spot.
        if(longitudinal && len>3.0 && !p.articulated && width>1.35 && !p.heritage){
          const z=center+(s>0?.31:-.26);
          standing.push({x:s*(width-.835),z,y:insideFloor(p,z),s,angle:-s*Math.PI*.13+Math.PI,section:j,stance:'standing',belowPriority:true});
        }
      }
    }
  }
  return {seated:result,standing};
}
function pickSeats(anchors,n,p,eye,rand,stand){
  const selected=[];
  if(stand&&anchors.standing.length){
    let options=anchors.standing.filter(a=>a.z<eye-1.75&&a.z>eye-8.7&&!a.belowPriority);
    if(options.length===0)options=anchors.standing.filter(a=>a.z<eye-4&&a.z>eye-10.5);
    if(options.length)selected.push({...options[Math.floor(rand()*options.length)]});
  }
  const preferences=[eye-3.05,eye-6.69,eye-9.64,eye+1.74,eye+4.49,eye-4.96];
  const avail=anchors.seated.map(q=>({...q,rank:rand()}));
  for(let i=0;selected.length<n && avail.length&&i<preferences.length;i++){
    const target=preferences[i];
    const preferred=(i%2?1:-1);
    const scores=avail.map((a,j)=>{
      const crossing=selected.some(b=>a.s===b.s&&Math.abs(a.z-b.z)<(p.heritage?.78:.99));
      const tooClose=Math.abs(eye-a.z)<1.31;
      const awkward=a.z>eye-2 && a.z<eye+.52;
      return [j,(crossing?77:0)+(tooClose?11:0)+(awkward?3:0)+Math.abs(a.z-target)+(a.s===preferred?0:1.31)+a.rank*.98];
    }).sort((a,b)=>a[1]-b[1]);
    const [j,score]=scores[0];
    if(score<17)selected.push(avail[j]);
    avail.splice(j,1);
  }
  return selected;
}
let usage=0;
function proceduralCommuters({train,run,quality='medium',boarding=false,crowding}={}) {
  const people=[];
  if(!train?.cars?.length)return {update(){},dispose(){},people};
  usage++;
  const seed=hash(String(run?.vehicle?.id??train.cars[0].serial)+String(run?.path?.id??train.fleet));
  const r=random(seed);
  const slight=quality==='low', crowded=quality==='high';
  for(const [i,car] of train.cars.slice(0,crowded?2:1).entries()){
    const lead=i===0,p=car.profile, eye=lead?train.passenger.z:3.1;
    const count=crowding?visibleRiderTarget(crowding,car,{index:i,quality}):lead?(p.heritage?2:p.articulated?(slight?2:3):slight?3:crowded?6:5):1;
    const anchors=seatAnchors(car,lead);
    const chairs=pickSeats(anchors,count,p,eye,r,lead&&!p.heritage&&!slight);
    for(const [j,seat] of chairs.entries()){
      const style=palette[(j+Math.floor(seed%palette.length)+i*3)%palette.length];
      const person=createPerson({seed:(seed+(i*17+j+1)*160481)>>>0,stance:seat.stance,style});
      // Bias posture away from the player and keep the standing rider off-center.
      person.root.position.set(seat.x,seat.y+.001,seat.z);
      person.root.rotation.y=seat.angle+((r()-.5)*.112);
      const g=car.sections?.[seat.section]??car.group;
      g.add(person.root);
      people.push({...person,seat,index:i});
    }
  }
  const board=boarding&&quality!=='low'&&boardableStation(run?.path?.route,run?.stop)
    ?createBoarding({train,run,actor:createWalkingActor(seed+731,[0xa5775b,0x3c3027,0x655348,0x303a43,0x403328,'none','bun']),enabled:true}):null;
  const motionQuery=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
  let stopped=false;
  function update({view='passenger',night=0,time=0,door=0,station}={}){
    if(stopped)return;
    const reduced=Boolean(run?.reduced||run?.reduceMotion||motionQuery?.matches);
    const velocity=clamp((run?.speed??0)/10), move=reduced?0:1, turn=Number(time)||0;
    for(const p of people){
      p.root.visible=p.index===0||view==='exterior'||view==='trackside';
      const sway=Math.sin(turn*1.77+p.phase)*move;
      const breath=Math.sin(turn*2.05+p.phase)*move;
      p.upper.rotation.z=p.leanZ+(.006+.017*velocity)*sway;
      p.upper.rotation.x=p.initialLean+(.004+.008*velocity)*breath;
      p.upper.scale.y=1+.0034*breath;
      p.head.rotation.x=p.pitch+.019*Math.sin(turn*.78+p.phase)*move;
      p.head.rotation.y=p.headYaw+(.032*Math.sin(turn*.64+p.phase+Math.PI*.5)+.058*clamp(door)*Math.sin(p.phase))*move;
      p.materials.screen.emissiveIntensity=.22+clamp(night)*.29;
    }
    board?.update({view,night,time,door,station,reduced});
  }
  function dispose(){
    if(stopped)return;stopped=true;
    board?.dispose();
    for(const p of people)p.dispose();
    people.length=0;
    if(--usage===0){weave?.dispose();weave=undefined;}
  }
  update();
  return {update,dispose,people,boarding:board};
}

const qualityValue=q=>q==='high'?2:q==='low'?0:1;
const P3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export function cabinStandingAnchor(car,side,z,phase){
 const p=car.profile,W=p.width*.5,s=side<0?-1:1,stair=trainStair(p,z,s);
 const crrc=p.id==='red'||p.id==='orange', far=-1;
 const walkX=s*(stair?stair.inner-.222:crrc?Math.min(.913,W-.610):Math.min(.795,W-.610));
 const standZ=z+(crrc?far*.551:phase>.50?.115:-.081);
 const y=insideFloor(p,z);
 let grip,angle;
 if(crrc){
  const railX=s*(W-.682),railZ=z+far*(p.doorW*.5+.095+.066);
  grip={x:railX,y:y+1.36+phase*.21,z:railZ};
  // Look along the car past the guard, not directly across to a mirror
  // image. The right or left palm meets the stationary vertical guard bar.
  angle=Math.atan2(railX-walkX,railZ-standZ)+s*(.19+.15*phase);
 }else angle=s*Math.PI*(.39+phase*.26);
 return {x:walkX,z:standZ,y,s,angle,grip,section:Number(p.articulated&&standZ>0),stance:'standing'};
}
// A scenic camera can start at a window rather than in the aisle. Leave
// that space empty when casting, instead of starting inside a seated rider
// and relying on the close-range fade to erase part of a head.
export function clearOfWindow(slot,windowEye){
 return !windowEye||!slot||Math.hypot(slot.x-windowEye.x,slot.z-windowEye.z)>.87;
}
export function cabinSlots(car,{lead=false,eye=0,count=6,standing=null,windowEye=null,rand=Math.random}={}){
 const p=car.profile,all=seatAnchors(car,lead);
 const standees=Array.isArray(standing)?standing:standing?[standing]:[];
 const selected=[],avail=all.seated.map(x=>({...x,rank:rand()}));
 const preferences=lead?[
   [-2.94,-1],[-4.25,1],[-6.78,1],[-7.65,-1],[-9.55,-1],[-11.80,1],
   [2.60,1],[4.52,-1],[-4.6,-1],[5.84,1],
 ]:[[-3.45,-1],[-1.55,1],[-7.15,1],[2.52,1],[4.65,-1],[-5.24,-1]];
 for(const [offset,side]of preferences){
  if(selected.length>=count)break;
  let option=-1,best=Infinity;
  for(const [i,slot]of avail.entries()){
   if(!clearOfWindow(slot,windowEye))continue;
   const z=slot.z;
   if(selected.some(a=>a.s===slot.s&&Math.abs(a.z-z)<(p.heritage?.88:.88)))continue;
   if(standees.some(o=>o.s===slot.s&&Math.abs(o.z-z)<.86))continue;
   if(p.id==='red'||p.id==='orange'){
    const rail=sideDoors(p,slot.s).some(d=>[-1,1].some(k=>Math.abs(z-d-k*(p.doorW*.5+.161))<.209));
    if(rail)continue;
   }
   const near=Math.abs(z-eye);
   const score=Math.abs(z-eye-offset)+(slot.s===side?0:1.63)+slot.rank*.93+(lead&&near<1.25?12:0);
   if(score<best){option=i;best=score;}
  }
  if(option>=0)selected.push(avail.splice(option,1)[0]);
 }
 return selected;
}
function carSeatPoint(seat){
 const p=new T.Vector3(seat.x,seat.y+.003,seat.z);
 if(seat.stance==='seated'){
  // The authored sit motion brings the hips back from the standing origin.
  p.x+=Math.sin(seat.angle)*.362;
  p.z+=Math.cos(seat.angle)*.362;
 }
 return p;
}
export function createCommuters(options={}){
 const {train,quality='medium',existing=[],openingCam,arriving=false}=options;
 let run=options.run;
 const crowding=options.crowding??crowdingForRun(run,{serviceTime:options.crowdTime??run?.serviceTime});
 const targets=exchangeTargets(crowding,quality);
 // The pose-only Node harness has no ride clock or stop. A measured test
 // can provide a crowding model explicitly without changing legacy fixtures.
 if(typeof document==='undefined')return proceduralCommuters(options);
 const people=[];
 if(!train?.cars?.length)return {people,update(){},dispose(){},pickExit(){return null;},adopt(){return false;}};
 const key=hashPeople((run?.vehicle?.id??train.cars[0].serial)+'|'+run?.path?.id),rand=crowdRandom(key);
 const q=qualityValue(quality);
 let frozen=false,last=null;
 const knownBerthSeats=new WeakMap();
 function addFromThreshold(rider,car,index,s){
  const {actor}=rider,root=actor.root,p0=root.position,settled=rider.circulation?.path.end??p0;
  const seat={x:settled.x,y:settled.y,z:settled.z,s:Math.sign(settled.x)||s,
   section:Number(car.profile.articulated&&p0.z>0),angle:root.rotation.y,stance:'standing'};
  const pose=actor.style.id!=='jordan'&&rand()>.42?'phone':'idle';
  people.push({...actor,actor,car,index,seat,phase:rand()*7,pose,claimed:false,isNew:rider.adopted===true,
   circulation:rider.circulation,boardedAtD:run?.d});
 }
 // Boarding transfers ownership of the same cabin, not a fresh roll of its
 // occupants. Only door-crossing actors were managed by the platform.
 function continueAboard(next,transferred=[]){
  run=next;
  for(const p of transferred){
   const index=train.cars.indexOf(p.car);
   if(index<0||people.some(o=>o.actor===p.actor))continue;
   addFromThreshold(p,p.car,index,run.stop?.side<0?-1:1);
  }
 }
 function berthSeats(car,index){
  if(!knownBerthSeats.has(car))knownBerthSeats.set(car,seatAnchors(car,index===0).seated);
  return knownBerthSeats.get(car);
 }
 function make(car,index,seat,n,phase){
  const styles=pedestrianStyles;
  const pref=(index*5+n*7+(key%styles.length))%styles.length;
  let chosen=pref,lowest=Infinity;
  for(let k=0;k<styles.length;k++){
   const i=(pref+k*5)%styles.length,candidate=styles[i];
   let fit=k*.12;
   for(const o of people){
    if(o.car!==car)continue;
    const dz=Math.abs(o.seat.z-seat.z),same=o.actor.style.id===candidate.id;
    if(same)fit+=Math.max(0,8.6-dz)*1.82+(candidate.id==='maya'?4.8:1.45);
    if(same&&candidate.id==='maya'&&dz<8.1&&(seat.stance==='standing'||o.seat.stance==='standing'))fit+=70;
    fit+=Math.max(0,1-dz/12)*clothingSimilarity(o.actor.style,candidate)*(o.actor.style===candidate?32:10);
   }
   if(fit<lowest){lowest=fit;chosen=i;}
  }
  const short=seat.stance==='seated';
  const activityRoll=hashPeople(key+'|prop|'+index+'|'+n)%100;
  const nearby=people.filter(o=>o.car===car&&o.activity);
  const wantsBook=short&&(activityRoll<26||(index===0&&n===1&&activityRoll%4===1));
  const activity=nearby.length>=2?null:wantsBook&&!nearby.some(o=>o.activity==='book')?'book':
   !seat.grip&&activityRoll>=42&&activityRoll<57&&!nearby.some(o=>o.activity==='coffee')?'coffee':null;
  const isPhone=!activity&&!short&&!seat.grip&&n%3!==1&&styles[chosen].id!=='jordan';
  const pose=short?'sit':isPhone?'phone':'idle';
  const carryRoll=((key+(index*8+n)*2713)>>>0)%1009/1009;
  const bag=carryChoice(carryRoll,people.filter(p=>p.car===car).map(p=>({kind:p.actor.carry,distance:Math.abs(p.seat.z-seat.z)})),{tight:true});
  const actor=createPedestrian({style:chosen,lod:index===0&&q>0?'near':'far',phase,bag,initialPose:pose,activity});
  const g=car.sections?.[seat.section]??car.group;
  g.add(actor.root);
  actor.root.position.copy(carSeatPoint(seat));
  actor.root.rotation.y=seat.angle+(rand()-.5)*(seat.grip?.04:.22);
  const lap=short&&(phase%3.1<2.2);
  const reader=!activity&&short&&lap&&['sam','maya'].includes(actor.style.id)&&phase%4.6<2.2;
  return {...actor,actor,pose,seat,index,car,phase,lap,reader,activity,claimed:false,isNew:false};
 }
 let standingRemaining=targets.alight;
 for(const [index,car] of train.cars.entries()){
  const p=car.profile,eye=index===0?train.passenger.z:Math.min(3.1,.20*car.length);
  const n=visibleRiderTarget(crowding,car,{index,quality,arriving});
  const inherited=existing.filter(r=>r.car===car);
  const s=run?.stop?.side<0?-1:1;
  const doors=sideDoors(p,s).slice().sort((a,b)=>Math.abs(a-(index===0?eye-4.1:0))-Math.abs(b-(index===0?eye-4.1:0)));
  const windowEye=(openingCam?.carIndex??0)===index&&Math.abs(openingCam?.side??0)>.45?
   {x:openingCam.side,z:train.passenger.z+(openingCam.walk??0)}:null;
  const stand=[];
  // Put a bounded sample of already-standing riders in safe door-side
  // pockets before the car is visible. Never spawn an exit at an open sill.
  if(!inherited.length&&standingRemaining>0&&(q>=1||index===0||arriving)){
   const wanted=Math.min(n,standingRemaining,index===0&&targets.alight>=3?2:1);
   for(const z of doors){
    if(stand.length>=wanted)break;
    const slot=cabinStandingAnchor(car,s,z,rand());
    if(!clearOfWindow(slot,windowEye)||stand.some(x=>Math.abs(x.z-slot.z)<1.35))continue;
    const [nearLo,nearHi]=p.articulated?[-p.length*.42,p.length*.42]:[-p.length*.45,p.length*.45];
    if(slot.z<nearLo||slot.z>nearHi)continue;
    stand.push(slot);
   }
   standingRemaining-=stand.length;
  }
  const count=Math.max(0,n-stand.length-inherited.length);
  const slots=cabinSlots(car,{lead:index===0,eye,count,standing:stand,windowEye,rand});
  slots.push(...stand);
  for(const rider of inherited)addFromThreshold(rider,car,index,s);
  for(const [k,x]of slots.entries())people.push(make(car,index,x,k,rand()*8.2));
 }

 const mono=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
 const scratch=P3(), sample=P3(), handle=P3();
 function update({view='passenger',night=0,time=0,door=0,station,eye,reduced=false}={}){
  if(frozen)return;
  const dt=last===null?.02:clamp(time-last,0,.13);last=time;
  const anchor=eye??train.cars[0].group.getWorldPosition(sample);
  const max=q===2?59:q===1?49:39;
  const lighting=riderLight(run?.path,run?.d,{cabin:true,night});
  for(const p of people){
   if(p.claimed)continue;
   const distance=p.root.getWorldPosition(scratch).distanceTo(anchor);
   const interior=view==='passenger';
   p.root.visible=distance<max&&(view!=='cab'||distance<15)&&p.car.group.visible;
   const quality=distance<(q>1?14:q>0?8.5:4.2)&&q>0?'near':'far';
   if(p.circulation){
    walkRiderBerth(p,dt,{eye,animate:p.root.visible,lighting,quality,reduced:reduced||mono?.matches});
    if(p.root.visible&&(view==='passenger'||view==='platform'))p.actor.fadeNear?.(eye);
    continue;
   }
   if(!p.root.visible)continue;
   const attention=naturalLook(time,p.phase,{reduced:reduced||mono?.matches,inTrain:true});
   const turn=p.activity==='book'?attention.yaw*.29:attention.yaw;
   const nod=p.activity==='book'?.26:p.reader?.27:p.pose==='phone'?.23:attention.pitch;
   const g=p.seat.grip;let grip=null;
   if(g){const sec=p.car.sections?.[p.seat.section]??p.car.group;grip=sec.localToWorld(handle.set(g.x,g.y,g.z));}
   p.animate(dt,{pose:p.pose,reduced:reduced||mono?.matches,quality,cabin:true,lighting,lookYaw:turn,lookDown:nod,
    grip,lap:p.lap&&distance<21,reader:p.reader,sway:Math.sin(time*1.57+p.phase)*Math.min(.009,(run?.speed??0)*.0004)*(interior?1:.85)});
   if(view==='passenger'||view==='platform')p.actor.fadeNear?.(eye);
  }
 }
 function pickExit({car,index,side,z,standing=false}){
  const pool=people.filter(p=>!p.claimed&&!p.circulation&&(!p.isNew||Number.isFinite(p.boardedAtD)&&(run.d-p.boardedAtD)>230)&&p.car===car&&p.actor.ready&&(!standing||p.pose!=='sit'))
   .map(p=>[p,(p.pose==='sit'?4.3:0)+Math.abs(p.root.position.z-z)+(p.seat.s===side?0:3.7)+(p.activity?.48:0)]).sort((a,b)=>a[1]-b[1]);
  const best=pool[0];
  if(!best||best[1]>(best[0].pose==='sit'?6.2:5.0))return null;
  return best[0];
 }
 function release(p){
  if(!p||p.claimed)return false;
  p.claimed=true;return true;
 }
 function forget(p){
  const i=people.indexOf(p);if(i>=0)people.splice(i,1);
 }
 function adopt(rider,{car,index,side,z,x,angle,stance='standing',circulation}){
  if(!(rider?.actor?.root??rider?.root)||!car||frozen)return false;
  const v=rider.actor??rider, old=people.find(t=>t.actor===v)||rider;
  const section=Number(car.profile.articulated&&z>0),g=car.sections?.[section]??car.group;
  g.attach(v.root);v.root.position.set(x,insideFloor(car.profile,z)+.003,z);
  v.root.rotation.set(0,angle,0);
  const berth=circulation?.end??v.root.position;
  const seat={s:Math.sign(berth.x)||side,x:berth.x,z:berth.z,y:berth.y,section,angle,stance};
  const phase=old.phase??rand()*9;
  if(!people.includes(old))people.push(Object.assign(old,{...v,actor:v}));
  Object.assign(old,{actor:v,car,index,seat,phase,pose:stance==='seated'?'sit':v.style.id!=='jordan'?'phone':'idle',claimed:false,isNew:true,boardedAtD:run?.d,circulation:startRiderCirculation(circulation)});
  return true;
 }
 function returnRider(p){if(p&&people.includes(p))p.claimed=false;}
 function dispose(){if(frozen)return;frozen=true;for(const p of people)p.dispose();people.length=0;}
 return {people,update,dispose,pickExit,release,forget,adopt,returnRider,berthSeats,continueAboard,crowding};
}
