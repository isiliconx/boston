import {chartFinishing,customFinishing} from './landmark-wharf-craft.js';
import {atlanticStreet} from './landmark-wharf-atlantic.js';
import {eastShore,eastBoston,cityBehind} from './landmark-wharf-survey.js';
const C=.9781476,S=.2079117,YAW=.2094395;
const turn=(x,z,u,v)=>[x+u*C+v*S,z-u*S+v*C];
const noise=n=>{const q=Math.sin(n*383.732+.773)*19856.251;return q-Math.floor(q)};
function frameAt(k,x,z){
 return {p:(u,y,v)=>{const [X,Z]=turn(x,z,u,v);return [X,y,Z]},
  b(u,y,v,w,h,d,m,a=0){const[X,Z]=turn(x,z,u,v);k.box(X,y,Z,w,h,d,m,YAW+a)},
  cyl(u,y,v,a,b,h,m,t=12){const[X,Z]=turn(x,z,u,v);k.cyl(X,y,Z,a,b,h,m,t)},
 };
}
function batchFaces(k){
 const by=new Map(),T=k.THREE;
 const face=(m,v,uv)=>{const q=by.get(m)||{p:[],n:[],uv:[]};by.set(m,q);
  const n=new T.Vector3(...v[1]).sub(new T.Vector3(...v[0])).cross(new T.Vector3(...v[2]).sub(new T.Vector3(...v[0]))).normalize();
  for(let j=1;j<v.length-1;j++)for(const i of [0,j,j+1]){
   q.p.push(...v[i]);q.n.push(n.x,n.y,n.z);
   q.uv.push(...(uv?.[i]??[[0,0],[1,0],[1,1],[0,1]][i%4]));
  }
 };
 return {face,finish(){
  for(const [m,v] of by){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(v.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(v.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(v.uv,2));
   const mesh=new T.Mesh(g,m);mesh.castShadow=true;mesh.receiveShadow=true;k.group.add(mesh);
  }
 }};
}
function ribbon(k,m,a,b,width,y,material=m.steel){
 k.rod([a[0],y,a[1]],[b[0],y,b[1]],width,material,6);
}
function frontWindow(f,m,u,y,v,w,h,{lit=false,glass,arch=false,style='hotel'}={}){
 const {b}=f,edge=style==='hotel'?m.brick:m.granitePale;
 const pane=glass||(!lit?m.darkGlass:m.warmGlass),edge2=style==='hotel'?m.brick:m.iron;
 b(u,y,v,w+.14,h+.15,.062,edge2);
 b(u,y,v+.045,w,h,.017,pane);
 if(style==='hotel'){b(u,y+.14,v+.059,w-.045,.033,.026,m.zinc);b(u-w*.42,y,v+.061,.04,h-.053,.035,m.zinc);b(u+w*.419,y,v+.061,.04,h-.053,.035,m.zinc)}
 b(u-w/2,y,v+.064,.04,h,.032,m.iron);b(u+w/2,y,v+.064,.04,h,.032,m.iron);
 b(u,y-h*.07,v+.076,w,.031,.029,m.steel);
 b(u,y-h/2-.04,v+.086,w+.26,.08,.22,edge);
 if(style!=='hotel'){b(u,y+h*.51,v+.060,w+.14,.12,.17,m.granitePale);
  b(u-w*.53-.02,y,v+.065,.10,h,.178,m.granite);
  b(u+w*.53+.02,y,v+.065,.10,h,.178,m.granite);
 }
 if(arch)b(u,y+h*.52,v+.07,w*.84,.064,.16,m.granitePale);
}
function roofline({face},f,m,a,b,z0,z1,yA,yB){
 const {p}=f;
 const points=[p(a,yA,z0),p(b,yA,z0),p(b,yB,z1),p(a,yB,z1)];
 face(m,z1>z0?points.reverse():points);
}
function sidePane(f,m,u,y,v,w,h,n=-1,glass=m.blueGlass){
 f.b(u,y,v,.05,h+.08,w+.08,m.steel);
 f.b(u+n*.05,y,v,.020,h,w,glass);
 f.b(u+n*.09,y-h*.5,v,.18,.07,w+.13,m.granitePale)
}
export function marriott(k,m){
 const f=frameAt(k,-4,-9),{p,b}=f,mesh=batchFaces(k),{face}=mesh;
 const L=136.5,e=11.8,r=29.6,deep=-36,off=-27;
 const trim=m.steel,glass=m.blueGlass,ax=(u,y,v)=>p(u,y,v);
 const line=(a,b,r,mat=m.steel)=>k.rod(p(...a),p(...b),r,mat,7);
 function two(m,pts){face(m,pts);face(m,[...pts].reverse())}
 function arc(u,y,v,radius,spring,cols=11){
  // Recessed ground-floor Roman openings with glass, a dark inner reveal,
  // and headers with radial joints. The y coordinate denotes the spring.
  const lite=[],outer=[];
  for(let i=0;i<=cols;i++){
   const t=i*Math.PI/cols;
   lite.push(ax(u+Math.cos(t)*radius,y+Math.sin(t)*radius,v+.154));
   outer.push(ax(u+Math.cos(t)*(radius+.17),y+Math.sin(t)*(radius+.17),v+.13));
  }
  const slab=[ax(u-radius,y-spring,v+.154),ax(u+radius,y-spring,v+.154),...lite];
  // Order from bottom left through bottom right to top arch and back.
  face((u%31)<7?m.glass:m.hotelGlass,slab);
  for(let i=1;i<lite.length;i++){
   face(m.brick,[lite[i-1],outer[i-1],outer[i],lite[i]]);
   line([u+Math.cos((i-1)*Math.PI/cols)*radius,y+Math.sin((i-1)*Math.PI/cols)*radius,v+.168],
        [u+Math.cos(i*Math.PI/cols)*radius,y+Math.sin(i*Math.PI/cols)*radius,v+.168],.033,m.iron);
  }
  if(spring>0){
   for(const s of [-1,1])b(u+s*radius,y-spring*.5,v+.186,.067,spring,.087,m.iron);
  }
  for(let i=-2;i<=2;i++){
   const dx=i*radius*.29;
   b(u+dx,y+(Math.sqrt(radius*radius-dx*dx)-spring)*.5,v+.174,.046,spring+Math.sqrt(radius*radius-dx*dx),.069,m.zinc);
  }
  b(u,y+.093,v+.181,radius*1.986,.047,.070,m.zinc);
  b(u,y-spring-.056,v+.206,2*radius+.19,.097,.21,m.granite);
 }
 b(L/2,e/2,-18,L,e,36,m.brick);
 b(L/2,.29,-.055,L,.58,.31,m.plinth);
 for(let i=0;i<4;i++){
  const v=-6.18*(i+1),y=e+i*4.46;
  b(L/2,y+2.15,(deep+v)/2,L,4.35,v-deep,m.brick);
  // The glass strips look out through square-sided voids between steep
  // brick fins, stepped back at each level rather than poked through a roof.
  for(let n=0;n<21;n++){
   const a=3.24+n*6.23,vr=v+.103;
   b(a,y+2.14,vr,3.96,1.41,.093,m.hotelGlass);
   b(a,y+2.88,vr+.06,4.2,.125,.20,m.slatedark);
   b(a,y+1.42,vr+.07,4.13,.138,.21,m.slatedark);
   for(let j=-4;j<=4;j++)b(a+j*.48,y+2.15,vr+.102,.11,1.483,.107,j%2===0?m.iron:m.zinc);
   if((n+i)%3===1)b(a+1.35,y+2.12,vr+.119,.31,1.39,.07,m.curtain);
   b(a-1.81,y+.08,v+2.59,.075,.23,5.15,m.iron);
   b(a+1.81,y+.08,v+2.59,.075,.23,5.15,m.iron);
   b(a,y+.063,v+4.76,3.65,.15,.088,m.iron);
   if(i===0||(n+i)%3===2){
    const R=.314,zz=v+.225;
    two(m.granite,[p(a+.31,y+.593,zz),p(a+.30,y+.601,zz-.27),p(a+.28,y+.79,zz),p(a-.30,y+.79,zz)]);
    b(a,y+.40,zz,.66,.81,.083,m.slate);
   }
  }
  b(L/2,y-.034,v+3.1,L,.16,6.36,m.roofWarm);
  b(L/2,y+4.34,v+.035,L,.12,.13,m.slatedark);
 }
 for(let j=0;j<=21;j++){
  const u=.06+j*6.23;
  // Four bands are tied by continuous diagonal black caps over fins.
  two(m.brick,[p(u-.10,e,0),p(u-.10,r,off),p(u-.10,e,off)]);
  two(m.brick,[p(u+.10,e,off),p(u+.10,r,off),p(u+.10,e,0)]);
  line([u,e+.019,.04],[u,r+.02,off],.095,m.slatedark);
 }
 roofline(mesh,f,m.roof,0,L,deep,off,29.2,r);
 face(m.brick,[p(0,e,0),p(0,r,off),p(0,29.2,deep),p(0,e,deep)]);
 face(m.brick,[p(L,e,deep),p(L,29.2,deep),p(L,r,off),p(L,e,0)]);
 face(m.brick,[p(L,e,deep),p(L,29.2,deep),p(0,29.2,deep),p(0,e,deep)]);
 line([0,e+.025,.03],[L,e+.025,.03],.104,m.slatedark);
 for(let j=0;j<20;j++){
  const u=3.36+j*6.52;
  b(u,10.76,.098,4.81,1.28,.092,m.hotelGlass);
  for(let n=-4;n<=4;n++)b(u+n*.577,10.76,.164,.064,1.31,.065,m.zinc);
  b(u,10.09,.165,4.94,.09,.13,m.iron);b(u,11.41,.169,4.94,.088,.12,m.iron);
  for(let s of [-1,1]){
   arc(u+s*1.385,7.87,.064,1.02,.47,11);
   frontWindow(f,m,u+s*1.44,4.79,.057,.85,1.82,{glass:m.hotelGlass});
  }
  if(j%4!==0)for(const s of [-1,1])frontWindow(f,m,u+s*1.33,1.67,.059,1.37,2.50,{glass:j%6===3?m.warmGlass:m.hotelGlass});
  b(u-3.28,6.55,.12,.098,8.91,.18,m.granite);
 }
 for(let col=0;col<9;col++)for(let row=0;row<9;row++){
  const v=-2.58-col*3.19,y=2.8+row*2.91;
  if(y<e+(r-e)*(-v/27)-.97){
   sidePane(f,m,.018,y,v,1.31,1.78,-1,(row+col)%5===3?m.warmGlass:m.hotelGlass);
   b(-.091,y,v,.06,.043,1.31,m.zinc);
  }
 }
 // Branded glass canopy over the Long Wharf-side lobby.
 const U=55.3,V=6.75,length=11.28,radius=5.62;
 const cp=(u,v)=>p(u,3.75+Math.sqrt(Math.max(0,radius**2-(u-U)**2))*.283,v);
 for(let i=0;i<16;i++){
  const u=U-length*.5+i*length/16,n=u+length/16;
  two((i%3===1)?m.entranceGlass:m.hotelCanopy,[cp(u,.064),cp(n,.064),cp(n,V),cp(u,V)]);
  k.rod(cp(u,.06),cp(u,V),.038,m.zinc,8);
  k.rod(cp(u,V),cp(n,V),.067,m.iron,8);k.rod(cp(u,V*.55),cp(n,V*.55),.038,m.zinc,8)
 }
 for(const u of [49.89,60.77]){
  const up=cp(u,V),bot=p(u,.03,V);k.rod(bot,up,.11,m.iron,12);
  b(u,1.35,V+.031,.14,2.65,.14,m.zinc);
 }
 for(let i=0;i<7;i++){
  const u=U-4.5+i*1.50;
  b(u,1.47,.142,1.38,2.93,.078,m.hotelGlass);
  b(u,2.934,.191,1.52,.092,.11,m.zinc);
  b(u-.707,1.47,.191,.075,2.98,.102,m.zinc);
  b(u+.716,1.47,.191,.075,2.98,.102,m.zinc);
  b(u-.20,1.02,.223,.56,.052,.088,m.zinc);
  line([u+.21,.86,.229],[u+.21,1.17,.229],.034,m.zinc);
 }
 const sign=m.labelMaterial(['BOSTON MARRIOTT','LONG WHARF'],'#efe8d7','#512d2b',34);
 b(U,5.76,.146,6.42,1.01,.05,sign);
 for(const u of [46.4,63.8]){
  f.cyl(u,.23,2.4,.56,.48,.47,m.iron,16);
  f.cyl(u,.87,2.4,.095,.37,1.06,m.conifer,12);
 }
 for(const [u,n] of [[27.41,'STATE STREET'],[71.8,'HARBORWALK'],[87.2,'WATERFRONT TERRACE']]){
  const sign=m.labelMaterial([n],'#e7e2d2','#3b4f54',32);
  b(u,2.94,.158,3.1,.54,.041,sign);
  b(u,1.87,.27,2.43,2.63,.063,m.entranceGlass);
  for(const p0 of [-1.17,0,1.17])b(u+p0,1.8,.30,.083,2.66,.08,m.zinc);
 }
 for(const u of [16.4,22,29,45,66,78,97,105,116,128]){
  b(u,2.72,.27,.21,.44,.20,m.iron);
  b(u,2.69,.38,.10,.20,.091,m.glow);
 }
 for(let i=0;i<3;i++)b(16+i*11.2,30.52,-30.1,4.8,.91,2.8,m.zinc);
 // Layered semicircular terrace at the east (harbor) end.
 for(const [level,ra,rb,h0,h1] of [[0,11.27,17.5,0,4.2],[1,9.25,15.2,4.2,8.4],[2,5.80,10.9,8.4,12.9]]){
  const center=[L-2.48,-18.2];
  const sample=(t,y)=>p(center[0]+ra*Math.cos(t),y,center[1]+rb*Math.sin(t));
  for(let i=0;i<24;i++){
   const a=-Math.PI*.5+Math.PI*i/24,d=a+Math.PI/24;
   const ab=sample(a,h0),db=sample(d,h0),at=sample(a,h1),dt=sample(d,h1);
   two(i%3===0?m.hotelGlass:m.brick,[ab,db,dt,at]);
   const step0=sample(a,h1+.036),step1=sample(d,h1+.036);
   const floor=p(center[0],h1+.035,center[1]);
   face(m.plaza,[floor,step1,step0]);
   k.rod(step0,step1,.095,m.granite,7);k.rod(sample(a,h1+1.02),sample(d,h1+1.02),.042,m.zinc,7);
   if(i%2===0)k.rod(step0,sample(a,h1+1.01),.028,m.zinc,7);
  }
 }
 b(34,5.32,-40,51,10.65,16.2,m.brick);b(34,10.74,-40,51.2,.27,16.4,m.roof);
 for(let i=0;i<12;i++)for(let y of [3.3,6.5,8.88])b(10.55+i*4.23,y,-48.12,3.76,.85,.06,m.darkGlass);
 mesh.finish();
}
function warehouse(k,m,params){
 const {x,z,l,d,e,h,material,roof,sign,endMat=material,style='granite',bay=4.2}=params;
 const f=frameAt(k,x,z),{p,b}=f,mesh=batchFaces(k),{face}=mesh;
 b(l/2,e/2,-d/2,l,e,d,material);
 roofline(mesh,f,roof,-.22,l+.22,-d*.5,.19,h,e);
 roofline(mesh,f,roof,-.22,l+.22,-d-.18,-d*.5,e,h);
 face(endMat,[p(-.011,e,0),p(-.011,h,-d*.5),p(-.011,e,-d)]);
 face(endMat,[p(l+.011,e,-d),p(l+.011,h,-d*.5),p(l+.011,e,0)]);
 if(endMat!==material){b(-.011,e*.5,-d*.5,.032,e,d,endMat);b(l+.011,e*.5,-d*.5,.032,e,d,endMat);b(l*.5,e*.5,-d-.011,l,e,.032,endMat)}
 b(l/2,.22,.055,l+.22,.44,.18,m.plinth);
 b(l/2,e-.085,.079,l+.19,.17,.22,m.granite);
 const bays=Math.round(l/bay),floorCount=Math.ceil((e-2.6)/3.05);
 if(style==='chart')for(let i=0;i<bays;i++){
  const u=(i+.5)*l/bays;
  for(let j=0;j<floorCount;j++){
   const ground=j===0,y=ground?1.6:1.65+j*2.89;
   const w=ground?1.51:1.18,h=ground?2.64:1.55;
   frontWindow(f,m,u,y,.04,w,h,{style,lit:noise(i*19+j*3+l)>.76,glass:ground&&i%3===1?m.glass:undefined,arch:j===0});
   if(j===0){
    b(u-w*.5-.22,y,.105,.32,h,.045,j?'#333b37':0x424841);
    b(u+w*.5+.22,y,.105,.32,h,.045,m.iron);
    for(let r=-2;r<=2;r++)b(u,y+r*.42,.112,w,.018,.03,m.steel);
   }
  }
  if(i%3===0)b(u,4.43,-d-.055,1.28,1.63,.08,m.darkGlass);
 }
 for(let g=0;g<4;g++)for(let j=0;j<floorCount;j++){
  const v=(-d)*(g+.5)/4,y=1.45+j*2.89;

  sidePane(f,m,l+.025,y,v,1.18,j?1.55:2.14,1,m.darkGlass);
 }
 if(style!=='chart')for(const u of [7.83,15.66,23.48,47.35,55.14,62.96]){
  b(u,h-.127,-d*.61,.55,1.521,.61,m.brick);
  b(u,h+.65,-d*.61,.66,.16,.69,m.chart);
 }
 if(sign){
  const label=m.labelMaterial([sign],'#e8dfc9','#582f25',46,'bold');
  b(l*.50,e-1.25,.143,l*.47,1.35,.045,label);
 }
 mesh.finish();return f;
}
export function chartHouse(k,m){
 const f=warehouse(k,m,{x:165.1,z:-33.1,l:24.4,d:11.4,e:8.91,h:12.09,material:m.chart,roof:m.roof,style:'chart',bay:2.71});
 const {b,p}=f;
 // Three storefront bays, each three windows wide on the upper stories.
 for(const u of [4.06,12.17,20.30]){
  b(u,1.39,.145,1.97,2.78,.095,m.navy);
  b(u,2.83,.236,2.04,.17,.20,m.granitePale);
  b(u,1.60,.213,.035,2.62,.053,m.zinc);
  b(u,1.12,.213,1.81,.051,.064,m.zinc);
 }
 for(const u of [3.96,8.05,16.4,20.2]){
  const v=.116,y=3.29;
  for(let i=0;i<4;i++)k.rod(p(u-.098*Math.cos(i*Math.PI*.25),y-.098*Math.sin(i*Math.PI*.25),v),p(u+.098*Math.cos(i*Math.PI*.25),y+.098*Math.sin(i*Math.PI*.25),v),.018,m.iron,5)
 }
 // Small historic green vestibule at the west end, with the real gable
 // sign above it and the service courtyard set back from the public way.
 const roofMesh=batchFaces(k);
 b(-1.25,1.23,-3.72,2.65,2.46,4.33,m.paintGreen);
 roofline(roofMesh,f,m.roof,-2.66,.17,-6.01,-3.74,2.45,3.42);
 roofline(roofMesh,f,m.roof,-2.66,.17,-3.74,-1.40,3.42,2.47);
 roofMesh.face(m.paintGreen,[p(-2.659,2.454,-1.4),p(-2.659,3.41,-3.74),p(-2.659,2.454,-6.01)]);
 const label=m.labelMaterial(['CHART HOUSE'],'#edd6a3','#282b32',77,'bold');
 b(-.155,8.05,-5.67,7.14,.91,.097,label,-Math.PI*.5);
 const letter=m.labelMaterial(['SEAFOOD  •  STEAKS  •  PRIME RIB'],'#e1c691','#282b32',54);
 b(-.154,7.08,-5.67,7.14,.56,.087,letter,-Math.PI*.5);
 sidePane(f,m,-2.616,1.4,-3.54,1.73,1.43,-1,m.entranceGlass);
 b(-2.65,1.02,-2.09,.084,1.96,.75,m.entranceGlass);
 b(-2.72,.97,-2.35,.039,.095,.17,m.zinc);
 for(const u of [1.55,6.77,13.48,20.44]){
  f.cyl(u,.235,4.52,.352,.279,.47,m.iron,12);
  f.cyl(u,.91,4.52,.051,.196,1.24,m.conifer,13);
  for(let t=0;t<17;t++){
   const H=.515+.062*t,a=t*2.399,C=.1*(1-t/19),z=4.52+Math.sin(a)*C,x=u+Math.cos(a)*C;
   f.cyl(x,H,z,C*.69,C+.055,.16,t%3===1?m.foliage:m.conifer,8);
  }
 }
 for(const [u,v] of [[4.26,2.47],[8.43,3.30],[12.45,2.35],[16.4,3.40],[20.6,2.53]]){
  const o=p(u,0,v);k.cyl(o[0],.73,o[2],.65,.63,.066,m.slate,16);k.cyl(o[0],.34,o[2],.046,.063,.67,m.iron,8);
  k.cyl(o[0],1.25,o[2],.014,.022,2.49,m.iron,8);
  k.cyl(o[0],2.41,o[2],.071,1.42,.62,m.slatedark,8);
  for(let j=0;j<8;j++){
   const a=j*Math.PI*.25;
   k.rod(p(u,.07+2.62,v),p(u+1.34*Math.sin(a),2.11,v+1.34*Math.cos(a)),.016,m.zinc,5);
  }
  for(let j=0;j<3;j++){
   const a=j*2.094,ux=Math.cos(a),vz=Math.sin(a),x=u+.89*ux,z=v+.89*vz;
   b(x,.43,z,.42,.041,.43,m.iron,-a);
   b(x-.15*ux,.678,z-.15*vz,.43,.44,.050,m.darkGlass,-a);
   for(const l of [-1,1]){
    const px=x-.115*l*vz,pz=z+.115*l*ux;
    for(const J of [-1,1])k.rod(p(px+J*.13*ux,.03,pz+J*.13*vz),p(px+J*.11*ux,.434,pz+J*.11*vz),.016,m.iron,6)
   }
  }
 }
 chartFinishing(k,m,f,roofMesh);
 roofMesh.finish();
}
export function customHouseBlock(k,m){
 const f=warehouse(k,m,{x:195.2,z:-33.4,l:71.05,d:19.9,e:12.05,h:16.4,material:m.granite,endMat:m.brick,roof:m.roof,bay:4.08});
 const {b,p}=f,mesh=batchFaces(k);
 // The five-story middle rises above the two four-story wings. Small
 // hips at the caps leave a flat crown for the truncation.
 const center=[28.2,42.6],v0=-2.76,v1=-16.67;
 b((center[0]+center[1])*.5,13.77,(v0+v1)/2,center[1]-center[0],3.52,v0-v1,m.granite);
 const pRoof=[p(29.4,17.8,-4.15),p(41.4,17.8,-4.15),p(41.4,17.8,-15.11),p(29.4,17.8,-15.11)];
 const eave=[p(28.1,15.53,v0),p(42.7,15.53,v0),p(42.7,15.53,v1),p(28.1,15.53,v1)];
 for(let i=0;i<4;i++){
  const j=(i+1)%4;
  mesh.face(m.roof,[pRoof[i],pRoof[j],eave[j],eave[i]]);
 }
 mesh.face(m.roof,pRoof);
 for(const u of [30.24,33.68,37.12,40.56])frontWindow(f,m,u,14.12,v0,1.18,1.74,{style:'granite'});
 for(const u of [8.6,18.7,49.32,59.5,67.17]){
  b(u,13.43,-14.74,2.78,2.7,6.45,m.brick);
  b(u,13.6,-18.02,1.37,1.46,.10,m.darkGlass);
  mesh.face(m.brick,[p(u+1.43,14.78,-18.03),p(u,16.12,-18.03),p(u-1.43,14.78,-18.03)]);
  mesh.face(m.roof,[p(u-1.51,14.75,-18.2),p(u-1.51,14.75,-11.1),p(u,16.17,-11.1),p(u,16.17,-18.2)]);
  mesh.face(m.roof,[p(u,16.17,-18.2),p(u,16.17,-11.1),p(u+1.51,14.75,-11.1),p(u+1.51,14.75,-18.2)]);
 }
 customFinishing(k,m,f,mesh);
 // Harbor-facing end received period masonry, not street-facing glass.
 for(const y of [3.08,6.10,8.97,11.85])b(71.14,y,-9.95,.19,.12,20.18,m.granitePale);
 mesh.finish();
}
export function aquarium(k,m){
 const f=frameAt(k,140,59),mesh=batchFaces(k),{face}=mesh,{p,b}=f;
 const rail=(a,b,r,mat=m.aqIron,sides=8)=>k.rod(p(...a),p(...b),r,mat,sides);
 const two=(mat,points,uv)=>{face(mat,points,uv);face(mat,[...points].reverse(),uv?[...uv].reverse():null)};
 function quadBand(mat,a,b,c,d,y=1){
  // Adjustable panel UVs preserve foil seams along the true roof slope.
  const n=(A,B)=>Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2]);
  const u=Math.max(n(a,b),n(c,d))/2.63,v=Math.max(n(a,d),n(b,c))/2.22;
  two(mat,[p(...a),p(...b),p(...c),p(...d)],[[0,0],[u,0],[u,v],[0,v]]);
 }
 function foil(a,b,c,mat=m.aqMetal){
  const [A,B,C]=[a,b,c].map(x=>p(...x));
  const S=(a,b)=>(a.map((x,i)=>x-b[i])),u=new k.THREE.Vector3(...S(B,A)),v=new k.THREE.Vector3(...S(C,A));
  const a1=u.length()/2.7, b1=v.dot(u.clone().normalize())/2.7;
  const h=Math.sqrt(Math.max(0,v.lengthSq()/2.7**2-b1*b1));
  two(mat,[A,B,C],[[0,0],[a1,0],[b1,h]]);
 }
 // Original poured-concrete aquarium and narrow, deeply recessed ribbon
 // windows. Harbor-facing maintenance yard and roof never repeat the facade.
 b(44,6.59,12,80,13.18,43,m.aqConcrete);
 b(61.6,13.8,12,46,1.38,44,m.aqConcrete);
 b(70.7,15.7,8,28,2.48,28,m.aqConcrete);
 b(43,7.15,-9.66,76,4.35,.09,m.darkGlass);
 for(let u=7;u<82;u+=4.9){
  b(u,7.20,-9.73,.71,4.8,.29,m.aqConcrete);b(u+.24,7.02,-9.80,4.5,.10,.11,m.zinc);
  b(u+1.55,7.2,-9.82,3.46,2.92,.07,(u%3)<1.4?m.entranceGlass:m.hotelGlass);
 }
 b(42,4.51,-9.71,76,.45,.63,m.aqConcrete);
 b(42,9.41,-9.67,76,.27,.61,m.aqConcrete);
 for(const v of [-3.8,5.1,14.7,24.2])b(3.922,8.82,v,.1,1.91,7.9,m.darkGlass);
 for(const y of [1.32,5.21,10.1,12.58])b(3.902,y,12,.11,.067,42.2,m.seal);
 b(74.65,4.11,-14.84,16.54,1.32,10.3,m.aqConcrete);
 // The broad, low ticket canopy and the separate entrance blade create
 // opposing silver folds. The pointed leading corners reach over the queue.
 const ticket=[[ -31,9.23,1.1],[-17,5.14,8.31],[-7,3.62,19.57],[-6,4.2,1.0],[-10,4.53,-3.9],[-20,6.03,-8.3]];
 foil(ticket[0],ticket[1],ticket[5]);foil(ticket[1],ticket[4],ticket[5]);foil(ticket[1],ticket[2],ticket[4]);foil(ticket[2],ticket[3],ticket[4]);
 for(let i=0;i<ticket.length;i++){rail(ticket[i],ticket[(i+1)%ticket.length],.099,m.aqIron);const a=ticket[i],b=ticket[(i+1)%ticket.length];rail([a[0],a[1]+.127,a[2]],[b[0],b[1]+.127,b[2]],.066,m.zinc)}
 for(const t of [ticket[1],ticket[4],ticket[5]])rail(ticket[0],t,.056,m.zinc);
 const canopyFold=[[-17,9.05,20.4],[-5.9,6.33,32.4],[4.15,7.08,39.5],[4.10,7.73,11.8],[-1.11,5.44,14.5]];
 foil(canopyFold[0],canopyFold[1],canopyFold[4]);
 foil(canopyFold[1],canopyFold[3],canopyFold[4]);foil(canopyFold[1],canopyFold[2],canopyFold[3]);
 for(let i=0;i<canopyFold.length;i++)rail(canopyFold[i],canopyFold[(i+1)%canopyFold.length],.094,m.aqIron);
 // The first canopy has splayed white concrete columns that meet at a
 // single base. The other stays slender and sits further up the lobby.
 const roofY=(x,z)=>{
  const tri=[[0,1,5],[1,4,5],[1,2,4],[2,3,4]];
  for(const [a,b,c] of tri){
   const A=ticket[a],B=ticket[b],C=ticket[c],
    ux=B[0]-A[0],uz=B[2]-A[2],vx=C[0]-A[0],vz=C[2]-A[2],dx=x-A[0],dz=z-A[2],den=ux*vz-uz*vx;
   const u=(dx*vz-dz*vx)/den,v=(dz*ux-dx*uz)/den;
   if(u>-.002&&v>-.002&&u+v<1.002)return A[1]+(B[1]-A[1])*u+(C[1]-A[1])*v-.09;
  }
  return 0;
 };
 const feet=[[-25.42,-3.35],[-26.22,1.405],[-19.82,1.38]].map(([x,z])=>[x,roofY(x,z),z]);
 for(const [a,n] of [[[ -21.65,0,-.91],feet],[[ -9.90,0,18.41],[[-10.20,4.72,18.03]]],[[ -4.1,0,27.7],[[-4.01,6.39,27.76]]]]){
  for(const q of n)if(q[1]>0)rail(a,q,n.length===3?.29:.216,m.postConcrete,16);
 }
 // Irregular, transparent stair tower above the ticketing booth.
 const tower=[[-14.7,-3.91],[-8.01,-3.91],[-6.43,6.22],[-13.9,6.31]];
 for(let i=0;i<tower.length;i++){
  const [u,v]=tower[i],[U,V]=tower[(i+1)%tower.length],a=i%2===1?10.89:12.49,bY=(i+1)%2===1?10.89:12.49;
  quadBand(m.entranceGlass,[u,3.78,v],[U,3.78,V],[U,bY,V],[u,a,v]);
  rail([u,3.64,v],[u,a+.07,v],.11,m.zinc,9);
  rail([u,a+.036,v],[U,bY+.036,V],.13,m.zinc,9);
  for(let j=1;j<5;j++){
   const t=j/5,Y=a+(bY-a)*t,X=u+(U-u)*t,Z=v+(V-v)*t;
   rail([X,3.76,Z],[X,Y,Z],.045,m.zinc);
  }
  const A=[u,6.57,v],B=[U,6.57,V],C=[u,9.11,v],D=[U,9.11,V];
  rail(A,B,.062,m.zinc);rail(C,D,.062,m.zinc);
  rail(A,D,.081,m.aqIron);rail(C,B,.081,m.zinc);
 }
 for(let i=0;i<13;i++)b(-10.36,4.14+.485*i,-3.15+i*.622,3.4,.145,1.46,m.seal);
 // Glazed ticket counters sit behind aluminium mullions and a navy header.
 b(-9.16,1.78,5.91,.12,3.54,12.1,m.ticketInterior);
 b(-14.1,.39,5.91,9.8,.78,12.1,m.aqIron);
 b(-14,3.46,5.91,9.80,.17,12.1,m.ticketInterior);
 b(-14.07,1.83,-.16,9.77,3.66,.12,m.ticketInterior);
 b(-14.07,1.83,12.02,9.77,3.66,.12,m.ticketInterior);
 const ticketBoard=m.labelMaterial(['TODAY AT THE AQUARIUM','TICKETS    ·    MEMBERS'],'#d9e6e0','#274a6e',36);
 for(let i=0;i<3;i++){
  b(-18.46,2.76,1.4+i*3.65,2.8,.93,.086,ticketBoard,-Math.PI*.5);
  b(-17.04,1.28,1.43+i*3.5,1.8,.089,1.2,m.finish);
  b(-17.09,1.52,1.48+i*3.5,.2,.42,.62,m.blueGlass);
  b(-17.6,2.98,1.5+i*3.47,.71,.063,.80,m.glow);
 }

 for(let i=0;i<7;i++){
  const v=-.49+i*1.79;
  b(-19.035,2.23,v,.081,1.99,1.67,m.entranceGlass);
  b(-19.225,2.21,v-.83,.085,2.10,.087,m.zinc);
  b(-19.244,1.091,v,.23,.101,1.77,m.aqIron);
  b(-19.13,3.39,v,.061,.33,1.68,m.aqNavy);
  b(-18.62,1.19,v,.80,.10,1.55,m.finish);
  b(-18.82,1.65,v+.26,.085,.51,.657,m.glow);
 }
 const tickets=m.labelMaterial(['TICKETS   ·   WILL CALL'],'#e7ede8','#325577',40);
 b(-19.241,3.38,5.64,10.42,.57,.064,tickets,-Math.PI*.5);
 // Main public entrance. Seven recessed, divided panels, push bars and kickplates.
 b(1.54,3.37,20.83,.163,6.74,29.1,m.ticketInterior);
 b(3.70,4.09,37.15,.24,8.18,8.9,m.aqConcrete);
 b(3.54,3.76,37.05,.08,4.8,8.63,m.darkGlass);
 for(let i=0;i<5;i++)b(3.45,3.76,33.14+i*1.85,.13,4.85,.087,m.zinc);
 const min=8.3,max=33.0;
 for(let i=0;i<11;i++){
  const v=min+(max-min)*(i+.5)/11,W=(max-min)/11;
  b(-2.166,3.18,v,.087,6.30,W-.064,m.entranceGlass);
  b(-2.219,3.13,v-W*.5,.103,6.29,.063,m.zinc);
  b(-2.236,3.8,v,.114,.071,W+.02,m.zinc);
  b(-2.235,2.69,v,.119,.087,W+.026,m.zinc);
  if(i>1&&i<10){
   for(const d of [-1,1]){
    b(-2.286,.15,v+d*.51,.045,.32,.93,m.zinc);
    b(-2.302,1.084,v+d*.55,.097,.06,.79,m.zinc);
    b(-2.306,1.042,v+d*.102,.086,.315,.051,m.zinc);
    b(-2.292,1.72,v+d*.51,.083,.224,.30,m.aqInfo);
   }
   b(-2.29,1.35,v,.09,2.69,.076,m.zinc);
   b(-1.78,.87,v+.41,.083,.44,.41,m.glow);
  }else b(-2.288,1.15,v,.097,2.26,W+.025,m.aqPanelBlue);
 }
 b(-2.261,6.333,20.65,.212,.149,25.1,m.aqIron);
 b(-2.254,.072,20.65,.361,.115,25.13,m.aqIron);
 for(let i=0;i<11;i++)b(-1.68,5.10,9.02+i*2.23,.51,.072,.86,m.glow);
 // Right, angled cafe/gift-shop wing: silver perforated fins around sloping blue glass.
 const finFront=[[-16,.035,31],[-15.4,.038,40.6],[-12.62,7.60,38.7],[-14.09,7.93,33.29]];
 const wing=[finFront[1],[-11.2,.033,47.2],[-10.32,10.43,45.97],finFront[2]];
 quadBand(m.entranceGlass,...finFront);quadBand(m.aqMetal,...wing);
 quadBand(m.aqMetal,wing[1],[4.26,.03,42.9],[4.14,10.57,42.9],wing[2]);
 quadBand(m.aqMetal,[4.14,8.99,32.05],finFront[3],finFront[2],wing[2]);
 const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
 for(let i=0;i<=6;i++){
  const s=i/6,a=lerp(finFront[0],finFront[1],s),b=lerp(finFront[3],finFront[2],s);
  a[0]-=.065;b[0]-=.065;rail(a,b,.065,m.zinc,7);
 }
 for(const t of [0,.29,.647,1]){
  const a=lerp(finFront[0],finFront[3],t),b=lerp(finFront[1],finFront[2],t);
  a[0]-=.065;b[0]-=.065;rail(a,b,.073,m.zinc,7);
 }
 const cafe=m.labelMaterial(['CAFÉ   ·   GIFTS'],'#ecf0ee','#36595d',44,'bold');
 two(cafe,[p(-16.9,1.43,32.25),p(-16.46,1.43,35.73),p(-15.40,3.2,35.96),p(-15.85,3.2,32.65)],[[0,0],[1,0],[1,1],[0,1]]);
 for(let i=0;i<3;i++){
  b(-12.04,1.12,35.6+i*2.0,1.58,.11,1.52,m.warmGlass);
  b(-12.04,.61,35.6+i*2.0,.092,1.22,.091,m.zinc);
  b(-11.08,2.73,35.6+i*2.0,.109,.069,.52,m.glow);
 }
 // High banners are text and original geometric signs, not artwork from the reference.
 const panel=m.labelMaterial(['NEW ENGLAND AQUARIUM','PROTECTING THE BLUE PLANET'],'#eeeee3','#3c5c66',34,'bold');
 b(3.888,11.63,15.62,12.15,2.0,.061,panel,-Math.PI*.5);
 b(3.856,11.63,9.54,.092,2.15,.082,m.zinc);
 b(3.860,11.63,21.73,.092,2.15,.082,m.zinc);
 for(let n=0;n<7;n++)b(42+n*4,15.58,24,2.65,.8,4.8,m.zinc);
 // Queue railing beside rather than across the walk-in path.
 for(let row=0;row<4;row++)for(let col=0;col<=5;col++){
  const u=-27.15+col*1.15,v=6.6+row*2.02,h=.89;
  f.cyl(u,.032,v,.166,.175,.058,m.aqIron,12);
  f.cyl(u,.47,v,.025,.032,.88,m.aqIron,9);
  if(col<5)rail([u,h,v],[u+1.15,h-.014,v],.029,m.aqBelt);
 }
 for(const [u,v] of [[-26.5,19.64],[-19.9,25.60],[-10.72,29.2],[-9.28,40.14]]){
  b(u,.71,v,.31,1.42,.62,m.aqIron);
  b(u-.178,1.00,v,.028,.47,.51,m.aqInfo);
 }
 // Interim theater wall engraved with perforation courses; roof follows
 // the less prominent inland mass and grounds the planted plaza.
 b(-11.1,5.72,52.3,20.10,11.44,17.7,m.aqDarkMetal);
 b(-11.14,7.8,43.35,7.11,1.34,.12,m.labelMaterial(['SIMONS THEATRE'],'#cee4ee','#354450'));
 for(let i=0;i<8;i++)b(-20.08+i*2.53,6.1,43.46,.041,10.68,.14,m.aqIron);
 b(-15.8,1.35,43.4,3.53,2.7,.122,m.hotelGlass);
 b(-15.8,2.7,43.16,3.88,.94,.196,m.aqPanelBlue);
 for(let w=-1;w<2;w++)b(-15.8+w*1.34,1.5,43.29,.086,2.68,.106,m.zinc);
 mesh.finish();
}
function tower(k,m,x,z,w,d,h,style,a=0){
 const c=Math.cos(a),s=Math.sin(a),loc=(u,y,v,W,H,D,mat)=>k.box(x+u*c+v*s,y,z-u*s+v*c,W,H,D,mat,a);
 const transparent=style===1,glass=transparent?m.blueGlass:m.glass;
 loc(0,h*.5,0,w,h,d,style===2?m.slate:transparent?m.blueGlass:m.concrete);
 const q=h<26?3.15:3.6;
 if(Math.hypot(x,z)<310){
  for(let y=3.2;y<h-1.4;y+=q){
   for(const sign of [-1,1])loc(0,y,sign*(d*.5+.029),w-.56,2.17,.066,transparent&&Math.round(y/q)%3!==1?m.glass:glass);
   for(const sign of [-1,1])loc(sign*(w*.5+.034),y,0,.07,2.18,d-.62,transparent&&Math.round(y/q)%3!==2?m.glass:glass);
  }
  for(let u=-w/2+.65;u<w/2;u+=3.4)for(const sign of [-1,1])
   loc(u,h*.5,sign*(d*.5+.08),transparent?.088:.22,h-.76,.13,transparent?m.zinc:m.concrete);
  for(let v=-d/2+.65;v<d/2;v+=3.4)for(const sign of [-1,1])
   loc(sign*(w*.5+.077),h*.5,v,.16,h-.76,transparent?.09:.26,transparent?m.zinc:m.concrete);
 }
 loc(0,h+.33,0,w+.21,.66,d+.22,style===1?m.darkGlass:m.granitePale);
 loc(w*.09,h+1.4,0,w*.54,1.64,d*.38,m.slate);
}
export function contextBuildings(k,m){
 // Waterfront 255 State, neighboring concrete/glass shapes and the inland
 // layering that frames the wharf from the lower end of State Street.
 tower(k,m,25.3,46.4,46.7,42.5,38.5,0,.17);
 tower(k,m,62,142,37,60,29.4,0,.20);
 atlanticStreet(k,m);
 tower(k,m,-161,145,46.9,44,36,0,.22);
 tower(k,m,-205,-116,49,65,57,0,.18);
 tower(k,m,-148,195,74,51,91,1,.15);
 tower(k,m,95,237,30,38,116.7,0,.22);
 tower(k,m,149,188,33.8,26,121.2,0,.20);
 tower(k,m,-61,196,35,62,32,0,-.46);
 tower(k,m,-135,-175,59,58,24,0,.72);
 tower(k,m,-121,-215,24,34,24,0,.69);
 tower(k,m,-158,-226,34,59,28,0,.70);
 tower(k,m,-150,-117,32,37,24,0,.58);
 commercialWharf(k,m);
 // Custom House Tower, a distinct pale stepped landmark, not a generic tower.
 const fx=frameAt(k,-330,15),{b:cb}=fx;
 cb(0,9.04,0,23,18.08,32,m.granitePale);cb(0,52,0,14.9,80,16,m.granitePale);
 for(let i of [-1,1])for(let j of [-1,1])cb(i*6.92,54,j*7.47,1.9,81,1.85,m.granite);
 cb(0,91,0,17.8,6.88,19,m.granitePale);cb(0,101.3,0,13.2,13.7,14.56,m.granitePale);
 cb(0,109.6,0,11.9,3.05,12.8,m.granite);cb(0,113,0,7.7,5.13,8.5,m.granitePale);
 cb(0,117.5,0,3.7,4.12,3.96,m.granitePale);cb(0,120.1,0,1.1,3.13,1.1,m.iron);
 const clock=m.labelMaterial(['◷'],'#483f36','#c3b89e',115,'bold');
 cb(0,101.4,7.38,5.85,4.8,.046,clock);cb(6.64,101.4,0,.048,4.8,5.85,clock);
 // Distant waterfront no longer uses random white boxes. Build the
 // publicly surveyed building outlines and retain the actual East Boston
 // inlet and piers in the skyline, then use compact weathered shaded walls.
 farNeighborhood(k,m);
}
function farNeighborhood(k,m){
 const T=k.THREE;
 const mats=[0x81766e,0x788890,0x79827b,0x858376,0x8c7c71,0x697d85,0x918f82].map(c=>k.mat(c,.905));
 for(const poly of eastShore)k.slab(poly,-.13,2.28,0x777970);
 const walls=batchFaces(k),roof=batchFaces(k);
 const areas=p=>Math.abs(p.reduce((sum,[x,z],i)=>{const [a,b]=p[(i+1)%p.length];return sum+x*b-a*z},0))*.5;
 function build(arr,across){
  for(const [h,style,id,poly] of arr){
   if(poly.length<3||areas(poly)<15)continue;
   const base=across?-.09:-.02,yTop=base+h;
   const material=mats[(style+id%3)%mats.length];
   const shape=poly.map(([x,z])=>new T.Vector2(x,z)),indices=T.ShapeUtils.triangulateShape(shape,[]);
   for(const tri of indices)roof.face(across?m.slate:m.aqDarkMetal,[tri[2],tri[1],tri[0]].map(i=>[poly[i][0],yTop,poly[i][1]]));
   for(let i=0;i<poly.length;i++){
    const [x,z]=poly[i],[X,Z]=poly[(i+1)%poly.length],w=Math.hypot(X-x,Z-z);
    const wall=[ [x,base,z],[X,base,Z],[X,yTop,Z],[x,yTop,z] ];
    if(w<.19)continue;
    // Far façades use a compact repeating material atlas, not geometry for
    // each individual sash. Assign UVs by real facade dimensions.
    const ink=(h>36&&id%3===0)?m.farTower:(h>11.7?m.farMasonry:material);
    walls.face(ink,wall,[[0,0],[w/18.3,0],[w/18.3,h/15.1],[0,h/15.1]]);
    walls.face(ink,[...wall].reverse(),[[0,h/15.1],[w/18.3,h/15.1],[w/18.3,0],[0,0]]);
   }
  }
 }
 build(k.quality==='low'?eastBoston.slice(0,117):eastBoston,true);build(k.quality==='low'?cityBehind.slice(0,73):cityBehind,false);walls.finish();roof.finish();
}

// The view *across* the slip from Long Wharf. Use the long granite
// warehouse's actual diagonal, not the alignment of Custom House Block.
// Local axes from the bundled waterfront footprint 31963; heights are
// relative to the quay. The much smaller yacht club sits on pilings.
function commercialWharf(k,m){
 const L=Math.hypot(128.2,50.6),a=-Math.atan2(50.6,128.2),C=Math.cos(a),S=Math.sin(a);
 const p=(u,y,v)=>[76.5+u*C+v*S,y,-270.2-u*S+v*C];
 const b=(u,y,v,w,h,d,mat)=>k.box(...p(u,y,v),w,h,d,mat,a);
 const mesh=batchFaces(k),{face}=mesh;
 const panel=(u,y,v,w,h,mat)=>face(mat,[p(u-w/2,y-h/2,v),p(u+w/2,y-h/2,v),p(u+w/2,y+h/2,v),p(u-w/2,y+h/2,v)]);
 const roof=(start,end,z,d,y,r,mat)=>{
  const ridge=z-d/2;
  face(mat,[p(start,y,z),p(end,y,z),p(end,r,ridge),p(start,r,ridge)]);
  face(mat,[p(start,r,ridge),p(end,r,ridge),p(end,y,z-d),p(start,y,z-d)]);
  for(const x of [start,end]){
   const v=[p(x,y,z),p(x,r,ridge),p(x,y,z-d)];
   face(m.granite,x===start?v:v.reverse());
  }
 };
 // A granite gable and deep eaves, with a semicircular attic opening.
 b(L*.5,5.80,-9.15,L,12.1,18.3,m.granite);
 b(L*.5,11.82,-9.15,L+.28,.33,18.8,m.granitePale);
 b(L*.5,.117,-9.15,L+.12,.37,18.38,m.plinth);
 roof(-.08,L+.08,.19,18.68,11.97,16.22,m.roof);
 b(L*.5,16.24,-9.14,L+.23,.15,.34,m.zinc);
 const center=p(L+.14,12.34,-9.15);
 for(let j=0;j<12;j++){
  const point=q=>p(L+.14,12.34+Math.sin(q)*1.8,-9.15-3.01*Math.cos(q));
  face(m.darkGlass,[center,point(j*Math.PI/12),point((j+1)*Math.PI/12)]);
 }
 for(let level=0;level<3;level++){
  const y=2.31+3.36*level;
  for(const z of [-15,-11,-7,-3.2])b(L+.09,y,z,.19,1.79,1.71,m.darkGlass);
  b(L+.82,y-1.03,-9.15,1.68,.23,10.8,m.slate);
  b(L+1.61,y-.31,-9.15,.118,.10,10.8,m.iron);
  for(let j=0;j<9;j++)b(L+1.61,y-.63,-13.72+j*1.16,.091,.84,.095,m.iron);
 }
 const bays=28,pitch=L/bays;
 for(let i=0;i<bays;i++){
  const u=(i+.5)*pitch;
  // Recessed balcony stacks alternate with paired granite openings.
  for(let j=0;j<3;j++){
   const y=2.37+j*3.53,s=i%2===0;
   const pane=(i*9+j*5)%13<2?m.warmGlass:(i+j)%6===0?m.blueGlass:m.darkGlass;
   if(s){
    panel(u,y,.07,2.21,2.36,pane);panel(u,y+.01,.11,.10,2.29,m.paint);
    b(u,y-1.11,.55,3.05,.165,1.11,m.iron);
    b(u,y-.27,1.054,3.05,.09,.092,m.iron);
    for(const d of [-1.478,0,1.478])b(u+d,y-.673,1.054,.087,.89,.089,m.iron);
   }else for(const d of [-1.048,1.048]){
    panel(u+d,y,.064,1.285,1.84,pane);
    panel(u+d,y+.92,.087,1.55,.213,m.granitePale);
    panel(u+d,y-.92,.087,1.57,.156,m.granitePale);
   }
  }
  if(i%2===0){
   const tall=i%8===4,h=tall?16.45:14.05,v=tall?.48:-.56;
   b(u,(h+11.71)*.5,v-2.96,4.43,h-11.71,5.94,m.brick);
   b(u,h,v-2.96,4.77,.22,6.20,m.slate);
   panel(u,h-1.06,v+.05,3.68,1.55,m.darkGlass);
   for(const d of [-1.78,-.89,.0,.89,1.78])panel(u+d,h-1.06,v+.093,.103,1.64,m.finish);
   if(tall)b(u+1.909,h+.43,-3.9,.658,1.08,.84,m.brick);
  }
 }
 // The lower white clubhouse, gables, dark yacht-club trim and supports
 // below the first floor leave the main warehouse visible behind it.
 for(const [x,z,w,d,e,h] of [[187.7,-191.5,18.7,13.8,6.4,8.4],[204.0,-191.0,13.7,12.6,5.9,7.77],[216.4,-195.2,11.6,13.1,5.47,7.11]]){
  const ang=.202,c=Math.cos(ang),s=Math.sin(ang),q=(u,y,v)=>[x+c*u+s*v,y,z-s*u+c*v];
  const box=(u,y,v,X,Y,Z,M)=>k.box(...q(u,y,v),X,Y,Z,M,ang);
  box(0,1.43,0,w,2.86,d,m.stripe);
  box(0,(e+2.9)/2,0,w,e-2.9,d,m.paint);
  box(0,2.8,.66,w+.61,.22,d+2.07,m.stripe);
  for(const t of [-1,1]){
   const outer=t*(w*.5+.36);
   const side=[q(outer,e,d*.53),q(0,h,d*.53),q(0,h,-d*.53),q(outer,e,-d*.53)];
   face(m.paintGreen,t>0?side.reverse():side);
  }
  face(m.paint,[q(-w/2,e,d*.50),q(w/2,e,d*.50),q(0,h,d*.50)]);
  const count=Math.floor(w/2.72);
  for(let j=0;j<count;j++){
   const u=(j-(count-1)*.5)*2.72;
   box(u,1.54,d*.5+.1,1.85,1.81,.226,m.darkGlass);
   box(u,4.36,d*.5+.1,1.904,1.65,.208,m.stripe);
   box(u,4.36,d*.5+.218,1.706,1.36,.061,m.blueGlass);
   box(u-.83,.09,d*.5+1.07,.289,4.6,.312,m.wood);
  }
 }
 mesh.finish();
}
