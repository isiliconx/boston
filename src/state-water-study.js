import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {print,masonry,stateNoise} from './landmark-state-materials.js';
import {statePathways} from './state-pathways.js';

const {nodes,adjacency}=statePathways(),edge=new Map([...adjacency.values()].flat().map(x=>[x.id,x]));
const street=nodes.get('door-state-water'),inbound=edge.get('state-077'),outbound=edge.get('state-078'),toGate=edge.get('state-006'),exitGate=edge.get('state-047');
export const WATER_ENTRY=Object.freeze({
 id:street.id,position:Object.freeze(street.position),branch:'Forest Hills',
 entranceEdges:Object.freeze([inbound.id,outbound.id]),risers:Math.abs(inbound.risers),rise:.172,tread:.278,
 woodCopperShell:Object.freeze({width:3.56,roofMax:3.29,head:3.56}),
 mockupPaid:false,fare:Object.freeze({enter:'state-046',exit:exitGate.id,stairsToUnpaid:toGate.metres}),
 sceneModes:Object.freeze(['day-reference-open','dated-night-reference-closed']),
 openingSchedule:null,nightReferenceDate:'2024-08-22',dayReferenceDate:'2015-10'
});
const level=-WATER_ENTRY.risers*WATER_ENTRY.rise,lip=.82,steps=lip+WATER_ENTRY.risers*WATER_ENTRY.tread;
const gateEnd=.16,gateCenter=-.076;
function leafZ(x){const u=Math.min(1,Math.abs(x)/1.45);return gateCenter+(gateEnd-gateCenter)*u;} 
export const waterStudySchedule=()=>({current:'unknown',localScenario:true,neverReadsClock:true});
export const waterStudyCollision=(variant='day-reference-open')=>{
 const closed=variant==='dated-night-reference-closed';
 const solids=WATER_ENTRY.sceneModes.includes(variant)?[ // axis-aligned physical dimensional previews
  {id:'west-enclosure',bounds:[-1.86,-1.47,-.22,8.5]},
  {id:'east-enclosure',bounds:[1.47,1.86,-.22,8.5]},
  ...(closed?[{id:'folded-leaves-closed',bounds:[-1.45,1.45,gateCenter-.031,gateEnd+.031]}]:
     [{id:'open-gate-stack-left',bounds:[-1.42,-1.344,-.108,.642]},
      {id:'open-gate-stack-right',bounds:[1.344,1.42,-.108,.642]}])
 ]:null;
 if(!solids)throw Error('Not an observed reference variant: '+variant);
 return {
  closed,solids,
  passageConfirmedToTrain:false,
  height(x,z){
   if(z<lip)return 0;
   const along=Math.min(1,(z-lip)/(steps-lip));
   return level*along;
  },
  passable(x,z,r=.22){
   if(z<-4.1||z>steps+1.39||Math.abs(x)>3.56)return false;
   if(z>.58&&Math.abs(x)>1.42-r)return false;
   return !solids.some(({id,bounds:[a,b,c,d]})=>x+r>a&&x-r<b&&(id==='folded-leaves-closed'?Math.abs(z-leafZ(x))<r+.035:z+r>c&&z-r<d));
  }
 };
};

function ribbon(T,group,x0,x1,z0,z1,top,material,trim=0){
 const g=new T.BufferGeometry(),verts=[],uv=[],N=28;
 for(let j=0;j<N;j++){
  const a=x0+(x1-x0)*j/N,b=x0+(x1-x0)*(j+1)/N;
  for(const [x,z]of [[a,z1],[b,z1],[a,z0],[a,z0],[b,z1],[b,z0]]){
   verts.push(x,top(x)+trim,z);uv.push((x-x0)/.83,(z-z0)/.96);
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 const o=new T.Mesh(g,material);o.castShadow=true;o.receiveShadow=true;group.add(o);return o;
}
function tympanum(group,x0,x1,y0,roof,z,mat){
 const path=new T.Shape();path.moveTo(x0,y0);path.lineTo(x1,y0);
 for(let j=24;j>=0;j--){const x=x0+(x1-x0)*j/24;path.lineTo(x,roof(x));}
 path.closePath();
 const g=new T.ShapeGeometry(path);const o=new T.Mesh(g,mat);o.position.z=z;o.rotation.y=Math.PI;group.add(o);return o;
}
function blankTexture(){
 const c=document.createElement('canvas');c.width=992;c.height=392;const g=c.getContext('2d'),r=stateNoise(8702);
 g.fillStyle='#b7b2a3';g.fillRect(0,0,c.width,c.height);
 for(let x=0;x<c.width;x+=111){g.fillStyle='rgba(55,63,57,.15)';g.fillRect(x,0,1.7,c.height);}
 for(let i=0;i<6800;i++){
  g.fillStyle=i%3?'rgba(58,51,43,.12)':'rgba(243,234,210,.24)';g.fillRect(r()*c.width,r()*c.height,r()*3+.18,r()*4+.15);
 }
 return c;
}
export function makeWaterEntryStudy({variant='day-reference-open',quality='medium'}={}){
 const physical=waterStudyCollision(variant),closed=physical.closed,k=landmarkKit('Devonshire at Water · original Winthrop entrance',quality);
 const {group,box,cyl,rod,mat}=k,rand=stateNoise(18662);
 const greens=[0x24443e,0x31524b,0x354f46,0x293a33,0x506454].map(c=>mat(c,.73,.35));
 const roofMap=masonry(T,{kind:'slate',w:512,h:512});
 const copperDetail=roofMap.bumpMap;roofMap.dispose();roofMap.map.dispose();
 const verdigris=mat(0x5d7668,.72,.33),seam=mat(0x2a3833,.70,.42),gasket=mat(0x252a25,.84,.19),copper=mat(closed?0x2f4940:0x426258,.65,.43);
 copper.side=T.DoubleSide;copper.bumpMap=copperDetail;copper.bumpScale=.0008;
 const silver=mat(0x9b9b8c,.43,.63),gold=mat(0x948364,.49,.46),stone=mat(0x6d6c67,.91);
 const glass=new T.MeshPhysicalMaterial({color:0x87a09b,opacity:.24,transparent:true,roughness:.16,depthWrite:false,side:T.DoubleSide});
 const light=new T.MeshStandardMaterial({color:0xe8e8cf,emissive:0xffeec9,emissiveIntensity:2.1});
 const floor=mat(0x777168,.92),mortar=mat(0x8a806c,.96),stepsMaterial=mat(0x858077,.86);
 const bands=[0x8a5746,0x9b6954,0x895c4e,0x925a4a,0x6f564f,0xa2715f].map(c=>mat(c,.91));
 const roof=x=>2.68+.57*Math.sqrt(Math.max(0,1-(x/1.87)**2));
 const stoneOutside=mat(closed?0x433b38:0x807369,.92);
 // Fill eligible walkbands below the joints; the shaft is an actual
 // opening and cannot be covered by this background floor.
 for(const [x,z,w,l]of [[0,-4.9,21,9.77],[-4.6,4.17,6.09,8.65],[4.6,4.17,6.09,8.65]])
  box(x,-.107,z,w,.077,l,stoneOutside);
 const front=-.235,back=3.72,outer=1.87;
 for(const [poly,y]of [[[-5.5,-4.7,5.5,-.14],-.019],[[-5.5,-.14,-1.52,8.6],-.019],[[1.52,-.14,5.5,8.6],-.019]]){
  const [x0,z0,x1,z1]=poly;
  // Through-body brick pavers with long, staggered narrow joints.
  for(let x=x0+.052;x<x1-.036;x+=.115)for(let z=z0+.091;z<z1-.01;z+=.238){
   const j=Math.round((x-x0)/.115),w=.109-over(rand()-.25)*.004,t=z+(j%2)*.085;
   if(t>=z1)continue;
   box(x,y-.024,t,w,.047,.231,bands[(rand()*6)|0],(rand()-.5)*.015);
  }
 }
 function over(v){return Math.max(0,v)}
 // Fixed jamb, surround, window bars and lower recessed decorative panels.
 for(const dir of [-1,1]){
  const x=dir*1.673;
  for(const z of [front+.105,back-.05]){
   box(x,1.276,z,.164,2.554,.17,greens[1]);box(x,.163,z,.255,.308,.233,greens[0]);
   box(x,2.427,z,.240,.112,.235,greens[2]);box(x,2.511,z,.18,.045,.19,verdigris);
   for(let j=0;j<6;j++)box(x+dir*.065,.724+j*.258,z+.085,.028,.192,.025,greens[2]);
  }
  box(x,.061,(front+back)*.5,.162,.138,back-front,greens[4]);
  box(x,1.315,(front+back)*.5,.173,.10,back-front,greens[0]);
  box(x,2.427,(front+back)*.5,.174,.139,back-front,greens[1]);
  for(let j=0;j<7;j++){
   const z=.17+j*.523;
   box(x,.678,z,.072,1.126,.485,greens[j%3]);box(x+dir*.054,.679,z,.031,.979,.376,greens[(j+2)%4]);
   for(const y of [.24,1.095])box(x+dir*.078,y,z,.021,.020,.361,greens[4]);
   box(x,1.879,z,.045,1.014,.493,glass);
   box(x,1.870,z-.246,.094,1.057,.023,greens[1]);
   box(x,1.913,z,.063,.018,.490,greens[2]);
   if(j%2)box(x,2.31,z,.063,.037,.493,greens[2]);
  }
  for(const x0 of [-.070,-.028,.034,.077])box(x,1.286,front+.015+x0,.167,1.96,.015,greens[2]);
 }
 // Copper raised hems and five real seams run the length of the vault.
 ribbon(T,group,-outer,outer,front-.16,back+.13,roof,copper);
 for(const [p0,p1,dy,m]of [[front-.15,front-.08,-.065,greens[4]],[front-.08,front+.014,-.105,greens[0]],[front+.014,front+.081,-.136,verdigris]]){
  m.side=T.DoubleSide;ribbon(T,group,-outer,outer,p0,p1,roof,m,dy);
 }
 for(const z of [front-.12,.81,1.69,2.57,3.46,back+.07]){
  for(let j=0;j<32;j++){
   const a=-outer+2*outer*j/32,b=-outer+2*outer*(j+1)/32;
   rod([a,roof(a)+.017,z],[b,roof(b)+.017,z],.012,seam,6);
  }
 }
 const archFill=mat(closed?0x7b7375:0x8e877d,.87);archFill.side=T.DoubleSide;
 tympanum(group,-1.69,1.69,2.423,x=>roof(x)-.148,front+.04,archFill);
 for(let j=0;j<40;j++){
  const x=-1.70+(j+.5)*3.4/40,y=roof(x)-.131;
  box(x,y,front-.13,.019,.036,.022,greens[2]);
  if(j%2===0)cyl(x,y-.020,front-.143,.014,.015,.027,verdigris,7);
 }
 if(typeof document!=='undefined'){
  const tex=blankTexture();
  const pane=print(T,tex.width,tex.height,(g,w,h)=>{
   g.drawImage(tex,0,0);
   g.textBaseline='middle';g.textAlign='center';g.font='bold 139px Arial';g.fillStyle='#222220';
   g.fillText('STATE',w*.5,h*.36);
   g.fillStyle='#a0492c';g.fillRect(w*.09,h*.51,w*.82,h*.30);g.fillStyle='#f0e7d6';g.font='bold 67px Arial';g.fillText('ORANGE LINE · FOREST HILLS',w*.5,h*.67,w*.78);
  });
  pane.side=T.FrontSide;
  const sign=new T.Mesh(new T.PlaneGeometry(2.11,.431),pane);sign.position.set(0,2.685,front+.032);sign.rotation.y=Math.PI;group.add(sign);
 }
 // Closed leaves are genuinely present only in the dated after-dark
 // snapshot. In daylight, the stiles park along the left and right walls.
 const blackGate=mat(0x1c241e,.68,.59);
 if(closed){
  for(let j=0;j<27;j++){
   const x=(j-13)*.109,z=leafZ(x);
   box(x,1.195,z,.026,2.375,.033,blackGate);
   if(j%4===0)box(x,1.203,z+.011,.049,2.392,.037,greens[0]);
  }
  for(const y of [.028,2.405])for(const sign of [-1,1]){
   rod([0,y,gateCenter],[sign*1.45,y,gateEnd],.026,blackGate,4);
  }
  for(const x of [-1.33,-.68,.68,1.33]){
   const sign=Math.sign(x),a=x-sign*.41,b=x+sign*.20;
   rod([a,.61,leafZ(a)],[b,.34,leafZ(b)],.015,blackGate,5);
  }
  for(const x of [-.043,.050]){
   const z=leafZ(x)-.047;
   rod([x,1.05,z],[x,1.40,z],.015,silver,8);
  }
 }else for(const x of [-1.382,1.382]){
  for(let j=0;j<6;j++)box(x,1.188,-.078+j*.135,.063,2.34,.031,blackGate);
  for(const y of [.039,2.372])box(x,y,.26,.070,.047,.754,blackGate);
 }
 // The sill continues to the first physical riser. An underside view
 // must not see a bright gap behind the curb or between the treads.
 box(0,-.117,.345,2.926,.232,.963,stone);
 box(0,-.083,lip+.009,2.931,.167,.024,stepsMaterial);
 box(0,.002,lip-.03,2.939,.013,.109,mat(0xc8b575,.83));
 for(let i=0;i<WATER_ENTRY.risers;i++){
  const y=-(i+1)*WATER_ENTRY.rise,z=lip+(i+.5)*WATER_ENTRY.tread;
  box(0,y-.084,z,2.961,.170,WATER_ENTRY.tread+.001,stepsMaterial);
  box(0,y+.004,z-.111,2.933,.012,.056,i===0?gold:silver);
  for(let j=0;j<4;j++)box(0,y+.010,z-.126+j*.018,2.88,.004,.008,gasket);
 }
 box(0,level-.045,steps+.722,2.98,.091,1.441,floor);
 function wallTile(x,y,z,w,h,l,m){box(x,y,z,w,h,l,m);}
 const glaze=[0x9a4d30,0xa7603b,0x965333,0x975638,0xba6540,0x8c5339,0xa96b4a].map(c=>mat(c,.58));
 const pale=[0xb1ac90,0xa19e84,0xa8a184,0xadac92,0xbcb298].map(c=>mat(c,.68));
 for(const side of [-1,1]){
  const x=side*1.49;
  for(let z=.66;z<steps+1.53;z+=.105)for(let y=level-.06;y<2.11;y+=.118){
   const walking=physical.height(0,z);
   if(y<walking-.17)continue;
   // The orange tile terminates at the metal sill. The upper glazing
   // must remain actual openings, not tile hidden behind glass.
   const roofSide=z>3.75?walking+2.29:1.274;
   if(y>roofSide+.06)continue;
   const color=y<(z<3.10?.61:physical.height(0,z)+1.52)?glaze:pale;
   wallTile(x,y,z,.047,.113,.101,color[(rand()*color.length)|0]);
  }
  const hand=side*1.357;
  rod([hand,1.0,.41],[hand,1.0,.83],.025,silver,10);
  rod([hand,1.0,.83],[hand,level+.99,steps],.025,silver,10);
  rod([hand,level+.99,steps],[hand,level+.99,steps+1.043],.025,silver,10);
  for(let i=0;i<=7;i++){
   const z=.94+i*.819,y=physical.height(0,z)+.94;rod([side*1.469,y-.078,z],[hand,y,z],.014,silver,7);
  }
 }
 // Leaving the glazed headhouse, the last segment turns beneath a real
 // ventilated ceiling. The far corridor is deliberately not inferred.
 const lowerRoof=mat(0x8f8b79,.87);
 for(let j=0;j<9;j++){
  const z=3.6+j*.52,y=physical.height(0,z)+2.55;
  box(0,y,z,3.071,.145,.529,lowerRoof);
  if(j%3===1)box(.45,y-.095,z,.143,.037,.478,light);
 }
 box(-1.297,1.97,1.91,.159,.059,1.214,light);box(1.327,1.95,2.23,.142,.042,1.290,light);
 box(.37,2.171,1.32,.094,.053,1.122,light);
 box(.38,level+2.25,steps+.719,.112,.049,1.246,light);
 for(const [x,y,z,intensity]of [[.12,2.05,1.39,10],[.15,.78,4.1,18],[.12,level+2.03,steps+.65,23]]){
  const q=new T.PointLight(0xffecb9,intensity,5.4,1.65);q.position.set(x,y,z);group.add(q);
 }
 if(typeof document!=='undefined'){
  const signMat=print(T,1024,280,(g,w,h)=>{
   g.fillStyle='#e9e2ce';g.fillRect(0,0,w,h);g.fillStyle='#302b24';g.textAlign='center';g.font='bold 107px Arial';g.fillText('STATE',w*.50,h*.52);
   g.fillStyle='#ae5633';g.fillRect(0,h*.64,w,h*.27);g.font='bold 57px Arial';g.fillStyle='#f7ece1';g.fillText('ORANGE LINE · FOREST HILLS',w*.50,h*.845,w*.934);
  });
  signMat.side=T.FrontSide;
  const sign=new T.Mesh(new T.PlaneGeometry(1.90,.482),signMat);sign.position.set(-1.454,1.44,1.819);sign.rotation.y=Math.PI/2;group.add(sign);
 }
 // Leave a real right-hand landing visible. The reference photo does
 // not prove the following turn, so there is no game access beyond it.
 box(-.589,level+1.104,steps+1.48,1.929,2.208,.186,mortar);
 box(1.397,level+1.156,steps+1.69,.181,2.396,.52,mortar);
 box(.884,level+.98,steps+2.03,1.14,2.061,.12,mat(0x625f58,.94));
 box(.884,level-.054,steps+1.691,1.14,.12,.61,floor);
 box(.884,level+1.984,steps+1.63,.733,.055,.119,light);
 // Historic neighboring building, two green metal storefront bands and
 // large divided glass. Its private interior is not an additional station entrance.
 const facade=mat(0x3d6254,.63,.39),court=mat(0x917d6e,.89),window=mat(0x34403d,.37,.23),shadow=mat(0x3d3a31,.91);
 // The ground plane in the descending opening is elevated relative
 // to the lower stair. The rear facade starts above the stair section.
 box(0,6.328,3.955,10.41,7.45,.193,court);
 box(-3.327,1.352,3.875,3.28,2.69,.147,shadow);
 box(3.327,1.352,3.875,3.28,2.69,.147,shadow);
 box(0,2.538,3.839,3.52,.161,.231,greens[2]);
 for(const x of [-4.6,-2.8,-1.65,0,1.65,2.8,4.6]){
  if(Math.abs(x)<1.7)box(x,4.473,3.649,.214,2.87,.318,facade);
  else box(x,3.13,3.649,.214,6.32,.318,facade);
  if(Math.abs(x)>1.6)box(x,2.52,3.40,.034,4.74,.037,greens[4]);
 }
 for(let i=-2;i<3;i++)for(let j=0;j<3;j++){
  const y=3.65+j*1.064;
  box(i*1.26,y,3.70,1.222,1.038,.024,window);
  box(i*1.26,y-.47,3.61,1.235,.047,.039,facade);
 }
 box(-3.68,1.694,3.648,2.61,3.29,.159,shadow);
 box(3.75,1.631,3.647,2.60,3.31,.158,shadow);
 // Surrounding stone returns and older window rhythm give a street
 // context beyond the exact near facade rather than a white horizon.
 const trim=mat(0x858070,.84),deep=mat(0x344240,.54,.21);
 for(const x of [-6.15,6.2]){
  box(x,4.69,2.65,1.74,9.23,6.26,court);
  for(let j=0;j<5;j++)for(let i=0;i<4;i++){
   const z=.02+i*1.36,y=1.51+j*1.64;
   box(x+Math.sign(-x)*.889,y,z,.034,1.11,.93,deep);
   box(x+Math.sign(-x)*.914,y-.56,z,.052,.066,1.04,trim);
   box(x+Math.sign(-x)*.930,y+.61,z,.064,.071,1.09,trim);
  }
 }
 for(const x of [-4.18,4.35])k.lamp(x,0,-1.92,3.54);
 // The edge-on view up the steps still sees a town street and opposite
 // ground-floor windows, not an empty far-color polygon.
 box(0,-.192,-11.18,21.22,.170,9.20,mat(0x4e4b49,.91));
 box(0,-.063,-8.85,20.8,.125,1.6,mat(0x7d7767,.92));
 for(const [x,w,h]of [[-6.4,7.1,11.84],[1.3,8.1,12.26],[8.0,5.15,9.50]]){
  box(x,h*.5,-10.563,w,h,.26,court);
  for(let j=0;j<5;j++)for(let r=0;r<3;r++){
   const u=x+(j-2)*w*.18,y=1.65+2.69*r;
   box(u,y,-10.41,w*.134,1.86,.048,deep);
   box(u,y-.95,-10.35,w*.147,.111,.069,trim);
   box(u,y+.967,-10.35,w*.152,.101,.071,trim);
   box(u,y,-10.371,.032,1.856,.031,facade);
  }
 }
 for(const [x,w] of [[-2.42,.61],[.22,2.79],[2.43,1.81]]){
  box(x,.007,-7.31,w,.008,.212,mat(0xa59a84,.93));
 }
 k.finish();
 return {root:group,entrance:WATER_ENTRY,closed:physical.closed,
  visualOnly:true,info:waterStudySchedule(),physical,
  dispose(){disposeDistrict(group)}};
}
