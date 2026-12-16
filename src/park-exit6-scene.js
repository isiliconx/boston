import * as T from 'three';
import {landmarkKit} from './landmark-kit.js';
import {masonry,print,stateNoise} from './landmark-state-materials.js';
import {buildDistrict as buildCommon} from './landmark-common.js';
import {PARK_EXIT6 as P,parkNode} from './park-exit6-layout.js';
import {parkExit6StreetY as ground,parkExit6Control as A,PARK_EXIT6_STREET as G} from './park-exit6-motion.js';
import {makeParkExit6EscalatorArt} from './park-exit6-escalator-art.js';
import {makeParkExit6Kiosk} from './park-exit6-kiosk.js';
import {makeParkSaintPaul} from './park-saint-paul.js';

const V=(p)=>new T.Vector2(...p),mix=(a,b,t)=>a+(b-a)*t,L=P.length;
const path=(ids)=>ids.map(q=>A(...q)),at=(a,b,q)=>[mix(a[0],b[0],q),mix(a[1],b[1],q)];
function polygon(group,outer,h,m,name,holes=[],tile=2.2){
 const index=T.ShapeUtils.triangulateShape(outer.map(V),holes.map(q=>q.map(V))),arr=[...outer,...holes.flat()],p=[],uv=[];
 const emit=([x,z])=>{p.push(x,h(x,z),z);uv.push(x/tile,z/tile);};
 const split=(a,b,c,depth=0)=>{
  const u=[a,b,c],edges=[a,b,c].map((v,i)=>Math.hypot(v[0]-u[(i+1)%3][0],v[1]-u[(i+1)%3][1])),n=edges.indexOf(Math.max(...edges));
  if(depth<8&&edges[n]>4.2){const x=u[n],y=u[(n+1)%3],z=u[(n+2)%3],m=at(x,y,.5);split(x,m,z,depth+1);split(m,y,z,depth+1);return;}
  const s=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);emit(a);emit(s>0?c:b);emit(s>0?b:c);
 };
 for(const [a,b,c]of index)split(arr[a],arr[b],arr[c]);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 const mesh=new T.Mesh(g,m);mesh.name=name;mesh.receiveShadow=true;group.add(mesh);return mesh;
}
const rect=(a,b,c,d)=>[[a,c],[b,c],[b,d],[a,d]];
const stripe=(a,b,w)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),x=dz/l*w*.5,z=-dx/l*w*.5;return [[a[0]+x,a[1]+z],[b[0]+x,b[1]+z],[b[0]-x,b[1]-z],[a[0]-x,a[1]-z]];};
function platformTile(){
 const ink=masonry(T,{kind:'pave',w:512,h:512,muted:true});ink.color.setHex(0x837d72);ink.bumpScale=.006;return ink;
}
export function makeParkExit6Scene(quality='medium'){
 const kit=landmarkKit('Park Street Under · Tremont Exit 6',quality),{group,box,rod,cyl,slab,mat,finish}=kit;
 const r=stateNoise(139166),base=-P.rise,stone=mat(0x838078,.84),metal=mat(0xa0a5a0,.44,.59),red=mat(0x61383b,.56,.15),
  offwhite=mat(0xb5ad99,.67,.06),muted=mat(0x504a43,.76),frame=mat(0x4d5350,.41,.54),dark=mat(0x222927,.79),yellow=mat(0xaca06a,.76),
  lamp=new T.MeshStandardMaterial({color:0xe6ebeb,emissive:0xe3eeec,emissiveIntensity:1.23,roughness:.47});
 const lower=masonry(T,{kind:'pave',w:768,h:768,muted:true});lower.color.setHex(0xbbb4a5);lower.bumpScale=.014;
 const mortar=platformTile();mortar.color.setHex(0xa89b84);
 const breeze=makeParkExit6EscalatorArt({length:L,rise:P.rise,half:P.beltHalf,quality});group.add(breeze.root);
 const kiosk=makeParkExit6Kiosk({quality});kiosk.root.position.z=L;group.add(kiosk.root);
 const ceilingFloor=(x,z)=>base;
 polygon(group,rect(-2.84,1.82,-14.36,-4.55),ceilingFloor,mortar,'Paid platform approach',[],2.7);
 polygon(group,[[-2.32,-5.14],[1.34,-5.14],[1.28,-1.02],[.96,.012],[-.97,.012],[-1.57,-1.07],[-2.15,-2.62]],ceilingFloor,lower,'Unpaid lower runway',[],2.5);
 function segment(a,b,h,center,m,d=.22){const yaw=Math.atan2(a[1]-b[1],b[0]-a[0]);box((a[0]+b[0])*.5,center,(a[1]+b[1])*.5,Math.hypot(b[0]-a[0],b[1]-a[1])+.03,h,d,m,yaw);}
 function plaster(a,b,h=3.04){
  segment(a,b,h,base+h*.5,offwhite,.31);
  segment(a,b,.28,base+.16,muted,.342);
  segment(a,b,.30,base+h-.38,red,.344);
  segment(a,b,.062,base+h-.54,metal,.367);
  const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.47));
  for(let j=1;j<n;j++){
   const p=at(a,b,j/n),q=at(a,b,(j+.013)/n);segment(p,q,h-.92,base+(h-.89)*.5+.28,stone,.318);
  }
 }
 plaster([-2.72,-14.34],[-2.72,-5.14]);plaster([1.71,-14.33],[1.71,-5.14]);plaster([-2.73,-14.34],[1.73,-14.34]);
 for(const a of [[[-2.48,-5.12],[-1.95,-3.20]],[[-1.95,-3.20],[-1.01,-.02]],[[1.39,-5.13],[1.17,-2.29]],[[1.17,-2.29],[1.0,-.006]]])plaster(...a,2.84);
 // A real floor-to-ceiling opening, not a flat frame painted black.
 const g=P.gateS,a=P.gateX,h=P.slitHalf;
 plaster([-2.75,g],[a-h-.15,g],2.97);plaster([a+h+.15,g],[1.71,g],2.97);
 box(a,base+2.73,g,1.44,.43,.48,offwhite);
 box(a,base+2.485,g,1.23,.13,.30,metal);
 const gate=new T.Group();gate.name='One-way exit gate, reconstructed hardware form';gate.position.set(a-h-.033,base,g);group.add(gate);
 const hroad=(w,h,d,x,y,z,m)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);gate.add(o);};
 hroad(.045,1.55,.079,.016,.79,0,frame);hroad(.045,1.55,.079,2*h+.014,.79,0,frame);
 hroad(2*h+.053,.056,.069,h+.014,.65,0,metal);hroad(2*h+.056,.056,.078,h+.014,1.13,0,metal);
 for(let x=.07;x<2*h-.01;x+=.065)hroad(.014,.56,.037,x,.88,0,metal);
 box(a-h-.136,base+.99,g,.157,1.98,.235,frame);box(a+h+.135,base+.99,g,.158,1.98,.24,frame);
 for(const x of [a-h-.135,a+h+.135])box(x,base+1.67,g-.13,.052,.16,.043,lamp);
 const sign=(text,sub,x,y,z,w,d)=>{
  const t=print(T,900,160,(c,W,H)=>{c.fillStyle='#252a28';c.fillRect(0,0,W,H);c.strokeStyle='#9a9280';c.lineWidth=3;c.strokeRect(5,5,W-10,H-10);
   c.fillStyle='#f2efdf';c.font='600 57px Arial';c.fillText(text,25,68,W-51);c.fillStyle='#c6c8b8';c.font='600 31px Arial';c.fillText(sub,26,116,W-50);});
  const o=new T.Mesh(new T.PlaneGeometry(w,d),t);o.position.set(x,y,z);o.rotation.y=Math.PI;group.add(o);
 };
 sign('EXIT 6 · TREMONT ST','UP ESCALATOR   /   EXIT ONLY',-.15,base+2.41,-8.08,2.0,.365);
 sign('TREMONT ST','EXIT ONLY',a,base+2.48,g-.154,1.09,.22);
 const yHi=base+3.01;
 box(-.52,yHi,-9.69,4.5,.24,9.44,stone);box(-.49,base+2.98,-2.50,2.88,.20,4.94,stone);
 for(const d of [-12.22,-9.39,-6.48,-3.94,-1.35]){
  box(0,base+2.84,d,.36,.15,1.37,frame);box(0,base+2.755,d,.274,.025,1.29,lamp);
  const l=new T.PointLight(0xeef4eb,6.8,6.2,1.77);l.position.set(0,base+2.60,d);group.add(l);
 }
 for(let i=0;i<43;i++){
  const x=-2.56+r()*4.1,d=-13.92+r()*8.8;
  if(Math.abs(x-P.gateX)<.28&&Math.abs(d-g)<.8)continue;
  box(x,base+.006,d,.025+r()*.028,.012,.024+r()*.029,i%8===0?yellow:muted);
 }
 // East Tremont sidewalk, the marked crossings either side only, and
 // the Common across the roadway. Cut a physical hole along the escalator
 // upper run: no opaque ground skin in the final approach or glass room.
 const road=masonry(T,{kind:'road',w:768,h:768});road.color.setHex(0xb8baba);
 const pave=masonry(T,{kind:'pave',w:768,h:768,muted:true});pave.color.setHex(0xd5d0c3);
 const grass=masonry(T,{kind:'road',w:768,h:768});grass.color.setHex(0x67804b);grass.bumpScale=.025;
 const rock=masonry(T,{kind:'granite',w:512,h:512,muted:true});rock.color.setHex(0xc8c1b6);
 const grading=(x,z)=>ground(x,z)-.015,asphalt=(x,z)=>grading(x,z)-.124,light=(x,z)=>asphalt(x,z)+.009;
 const worldEast=path([[497,1065],[566,951],[621,870],[674,794],[722,727],[778,653],[812,607],[864,535],[923,441],[973,359]]);
 const worldWest=path([[338,1057],[430,927],[484,854],[538,780],[600,701],[670,608],[719,545],[772,474],[841,378],[891,319]]);
 const wall=path([[609,1111],[669,1003],[722,923],[764,860],[811,800],[861,720],[918,635],[967,579],[1033,492],[1090,416]]);
 const hole=rect(-.962,.962,L-7.33,L-.06);
 const eastOutline=[...worldEast,...wall.slice().reverse()];
 polygon(group,eastOutline,grading,pave,'Tremont · east curb and sidewalk',[hole],2.82);
 polygon(group,[...worldWest,...worldEast.slice().reverse()],asphalt,road,'Tremont Street · compound asphalt',[],4.42);
 const parkSide=path([[281,1036],[328,928],[372,837],[410,751],[482,656],[553,558],[620,475],[711,362],[772,278],[830,254]]);
 polygon(group,[...parkSide,...worldWest.slice().reverse()],grading,pave,'Boston Common · curb and fence line',[],2.18);
 polygon(group,[...parkSide,A(659,175),A(484,134),A(202,230),A(152,963)],(x,z)=>grading(x,z)+.06,grass,'Boston Common leaf beds and close lawns',[],5.52);
 for(const side of [worldEast,worldWest]){
  for(let j=1;j<side.length;j++){
   const [p,q]=[side[j-1],side[j]],b=at(p,q,.5),rise=ground(...b),d=Math.hypot(p[0]-q[0],p[1]-q[1]);
   const count=Math.max(1,Math.round(d/1.05));
   for(let i=0;i<count;i++){const [a,z]=[at(p,q,(i+.01)/count),at(p,q,(i+.99)/count)];segment(a,z,.132,rise-.080,rock,.218);}
  }
 }
 const paint=mat(0xb9b4ab,.90),aging=mat(0x454746,.95),rail=mat(0x29332e,.55,.50);
 const crossPaint=(start,end,outer)=>{
  const p=path([start,end,outer]),N=11;for(let i=0;i<N;i++){
   const a=at(p[0],p[1],i/N),b=[a[0]+(p[2][0]-p[0][0]),a[1]+(p[2][1]-p[0][1])];
   polygon(group,stripe(a,b,.28+.033*(i%3)),light,paint,'Existing Tremont crosswalk strip');
  }
 };
 crossPaint([747,476],[850,540],[798,418]);crossPaint([350,1053],[466,1131],[369,1023]);
 const lanes=path([[382,1024],[500,866],[576,746],[676,594],[768,459],[834,353]]);
 for(let j=1;j<lanes.length;j++){
  const [a,b]=[lanes[j-1],lanes[j]],d=Math.hypot(b[0]-a[0],b[1]-a[1]);
  for(let l=2.3;l<d-1.52;l+=9.72)polygon(group,stripe(at(a,b,l/d),at(a,b,(l+2.87)/d),.108),light,paint,'Worn dashed lane divider');
 }
 for(const [a,b]of [[A(483,998),A(738,633)],[A(702,713),A(834,517)],[A(432,858),A(533,739)]])polygon(group,stripe(a,b,.044),(x,z)=>asphalt(x,z)+.004,aging,'Bitumen seam');
 const westFence=path([[448,855],[497,782],[545,724],[593,651],[648,580],[690,520],[736,456]]);
 for(let i=1;i<westFence.length;i++){
  const [a,b]=[westFence[i-1],westFence[i]],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.185);
  const h=f=>ground(...f)+.92;
  for(let j=0;j<n;j++){
   const p=at(a,b,j/n),q=at(a,b,(j+1)/n),y=h(p),d=h(q);
   rod([p[0],y,p[1]],[q[0],d,q[1]],.025,rail,8);
   rod([p[0],y-.65,p[1]],[p[0],y+.093,p[1]],j%12===0?.026:.013,rail,6);
  }
 }
 const common=landmarkKit('Boston Common · sourced neighborhood context',quality);
 // Original Common tour trees were authored in the other doorway’s
 // frame. Suppress all of those instances here rather than planting a
 // trunk in the Tremont roadway; the local leaf-off ortho supplies our
 // replacement tree locations across from and north of the kiosk.
 const parts=buildCommon({...common,tree:()=>{}});common.finish();
 // A few low canopies frame the open face, but never occupy the street
 // curb. Keep all tree positions [x, y, z, height, seed] so a PRNG tag
 // cannot accidentally become a 400-metre tall trunk.
 const d0=parkNode('door-pktrm-tremontw'),coord=P.frame.modelGeo(d0.lon,d0.lat);
 common.group.rotation.y=Math.atan2(-P.frame.east,P.frame.north);
 common.group.position.set(coord[0],1.05,coord[1]);
 common.group.children.filter(q=>q.isMesh&&!q.isInstancedMesh&&q.geometry?.attributes.position).forEach(q=>{
  // Ground in the reused Common model was built for its own view. Only
  // reuse upper masonry and monuments; preserve our audited floor.
  q.geometry.computeBoundingBox();if(q.geometry.boundingBox.max.y<.78)q.visible=false;
 });
 group.add(common.group);
 // The next architecturally specific frontage is a church, not an
 // enterable game compartment. Align its six-bay porch with the survey
 // edge facing Tremont; its sculptural pediment artwork is not copied.
 const church=makeParkSaintPaul({quality}),churchFront=[6.43,35.69];
 church.root.position.set(churchFront[0],grading(...churchFront),churchFront[1]);church.root.rotation.y=-Math.PI*.50-.116;
 group.add(church.root);
 for(const [i,a]of path([[413,742],[481,647],[514,561],[363,858],[570,497],[452,557],[398,616],[442,769],[814,685],[756,856],[604,935]]).entries()){
  if(i<8)kit.tree(a[0],grading(...a),a[1],6.2+i%4*.67,392+i*13);
  else if(i===8||i===10)kit.lamp(a[0],grading(...a),a[1],3.85);
 }
 const fixtureLights=[];
 for(const p of path([[726,747],[640,856],[584,721],[558,776],[804,623]])){
  kit.lamp(p[0],grading(...p),p[1],3.95);
  const l=new T.PointLight(0xffdaa9,0,13.3,1.8);l.position.set(p[0],grading(...p)+3.68,p[1]);group.add(l);fixtureLights.push(l);
 }
 // Upper sill and short visible transition, cut below the kiosk footprint.
 polygon(group,rect(-1.26,1.26,L-.038,L+.114),()=>0,rock,'Physical kiosk sill');
 finish();
 function update(p,{night=0,running=true}={}){
  const t=p.t||0;breeze.update({time:t,running,night});kiosk.update(night,p.door);
  gate.rotation.y=-p.gate*1.527;
  kit.update({night,time:t,ordinal:221});common.update({night,time:t,ordinal:221});parts.update({time:t,night});
  for(const q of fixtureLights)q.intensity=night*20.7;
 }
 return {root:group,update,detail:{gateStyleMeasured:false,exitOnly:true,trackJoined:false,kiosk:kiosk.doorClearance}};
}
