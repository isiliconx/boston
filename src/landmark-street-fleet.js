import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
// One instanced fleet per local street network. No connection to the
// long-distance vehicle generator that follows the tracks on train rides.
export function streetFleet(K,group,mat,cars,label){
 const geo=new Map();const push=(g,key,x=0,y=0,z=0,a=0)=>{
  if(g.index){const old=g;g=g.toNonIndexed();old.dispose()}
  g.rotateX(a);g.translate(x,y,z);
  if(!geo.has(key))geo.set(key,[]);geo.get(key).push(g);
 };
 const gbox=(key,x,y,z,a,b,c)=>push(new K.BoxGeometry(a,b,c),key,x,y,z);
 function hull(key,rows){
  const Vs=[];
  const tri=(A,B,C)=>{
   Vs.push(...A,...C,...B);
  };
  const sequence=([x,w,lo,Y,c,roof])=>[[x,lo,-w*.76],[x,Y,-w],[x,roof,-w*c],[x,roof,w*c],[x,Y,w],[x,lo,w*.76]];
  const list=rows.map(sequence);
  for(let i=1;i<list.length;i++){
   const a=list[i-1],b=list[i];
   for(let j=0;j<a.length;j++){
    const k=(j+1)%a.length;tri(a[j],b[j],b[k]);tri(a[j],b[k],a[k]);
   }
  }
  for(let i=1;i<list[0].length-1;i++){
   tri(list[0][0],list[0][i],list[0][i+1]);
   tri(list.at(-1)[0],list.at(-1)[i+1],list.at(-1)[i]);
  }
  const g=new K.BufferGeometry();g.setAttribute('position',new K.Float32BufferAttribute(Vs,3));g.computeVertexNormals();g.setAttribute('uv',new K.Float32BufferAttribute(new Float32Array(Vs.length/3*2),2));
  push(g,key);
 }
 // Four-door body, curved bumpers and roof width taper, wheels sit in separate
 // shadowed arches underneath the sculpted rocker and fender edges.
 hull('paint',[[-2.27,.671,.333,.626,.86,.74],[-2.19,.83,.286,.706,.9,.835],[-1.93,.885,.307,.75,.95,.867],[-1.39,.879,.351,.751,.983,.872],[-.84,.857,.421,.77,.99,.901],[.50,.865,.361,.76,.99,.892],[1.14,.887,.294,.752,.94,.844],[1.89,.881,.31,.683,.91,.78],[2.22,.679,.38,.61,.9,.686]]);
 hull('glass',[[-1.49,.757,.85,.862,.91,.88],[-.83,.724,.877,1.129,.99,1.342],[-.54,.719,.887,1.213,.98,1.397],[.499,.716,.895,1.22,.98,1.398],[.971,.728,.861,1.116,.97,1.287],[1.47,.771,.845,.845,.97,.858]]);
 hull('paint',[[-.99,.652,1.224,1.25,.91,1.273],[-.63,.667,1.288,1.31,.95,1.411],[.48,.658,1.312,1.33,.94,1.431],[.86,.615,1.256,1.278,.92,1.323]]);
 for(const s of [-1,1]){
  for(const x of [-1.408,1.425]){
   const z=s*.755;
   push(new K.CylinderGeometry(.331,.331,.194,14), 'rubber', x,.32,z,Math.PI/2);
   push(new K.CylinderGeometry(.225,.225,.078,13), 'wheel', x,.32,s*.853,Math.PI/2);
   push(new K.CylinderGeometry(.076,.076,.04,10), 'brushed', x,.32,s*.898,Math.PI/2);
   for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5,g=new K.BoxGeometry(.053,.155,.022);
    g.rotateZ(a);push(g,'brushed',x-.118*Math.sin(a),.32+.118*Math.cos(a),s*.9);
   }
  }
  gbox('rubber',.33,1.048,s*.719,.086,.337,.052);
  gbox('rubber',-.45,1.075,s*.716,.097,.342,.045);
  gbox('rubber',.946,.952,s*.744,.08,.229,.038);
  gbox('brushed',-.043,.875,s*.828,.27,.033,.045);
  gbox('brushed',-.748,.875,s*.818,.24,.034,.035);
  gbox('paint',.774,.987,s*.947,.219,.112,.202);
  gbox('glass',.672,.989,s*.961,.019,.077,.159);
  gbox('rear',-2.214,.683,s*.581,.089,.134,.402);
  gbox('head',2.03,.691,s*.587,.196,.102,.416);
  gbox('amber',2.031,.675,s*.778,.192,.078,.049);
  gbox('trim',-.27,.372,s*.812,2.33,.064,.044);
 }
 gbox('rubber',2.205,.502,0,.061,.151,1.34);
 for(let i=0;i<5;i++)gbox('trim',2.249,.446+i*.039,0,.036,.014,1.14-i*.050);
 gbox('plate',2.272,.49,0,.018,.119,.305);
 gbox('plate',-2.298,.514,0,.022,.123,.305);
 gbox('rubber',-2.27,.354,0,.061,.114,1.33);
 gbox('trim',-2.302,.42,0,.026,.017,1.28);
 const license=mat(0xe9dfc6,.65),paint=mat(0xffffff,.26,.27);paint.side=K.DoubleSide;
 const glass=mat(0x46545c,.24,.42);glass.side=K.DoubleSide;
 const rear=mat(0x9c1510,.43,.15),head=mat(0xd6d8d2,.24,.19);
 rear.emissive.setHex(0xf21c17);head.emissive.setHex(0xffefd6);
 const mats={paint,glass,rear,head,plate:license,trim:mat(0x3b4042,.48,.44),
  rubber:mat(0x232323,.88),wheel:mat(0x53595b,.47,.39),brushed:mat(0xa5a7a5,.37,.54),amber:mat(0xc38836,.3)};
 const batches=[];
 const saveGeo=new K.PlaneGeometry(5.35,2.53);saveGeo.rotateX(-Math.PI/2);
 const contact=new K.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:`varying vec2 cp; void main(){cp=uv;vec4 world=modelMatrix*instanceMatrix*vec4(position,1.0);gl_Position=projectionMatrix*viewMatrix*world;}`,
  fragmentShader:`varying vec2 cp;void main(){vec2 d=abs(cp-.5)*2.;float core=pow(pow(d.x,3.)+pow(d.y,3.),.37);gl_FragColor=vec4(.024,.024,.016,.54*(1.-smoothstep(.52,.995,core)));}`
 });
 const shadows=new K.InstancedMesh(saveGeo,contact,cars.length);
 shadows.name=label+' road contact';shadows.frustumCulled=false;shadows.renderOrder=4;
 group.add(shadows);
 for(const [key,rows] of geo){
  const g=mergeGeometries(rows,false);rows.forEach(x=>x.dispose());
  const m=new K.InstancedMesh(g,mats[key],cars.length);m.name=label+' '+key;
  m.frustumCulled=false;m.castShadow=['paint','glass','rubber'].includes(key);m.receiveShadow=true;
  m.instanceMatrix.setUsage(K.DynamicDrawUsage);
  if(key==='paint')for(let i=0;i<cars.length;i++)m.setColorAt(i,new K.Color(cars[i].paint));
  group.add(m);batches.push(m);
 }
 return {rear,head,batches,shadows,dispose(){
  batches.forEach(m=>m.geometry.dispose());saveGeo.dispose();contact.dispose();
 }};
}
