import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mapped,print,stateNoise,masonry} from './landmark-state-materials.js';

const make=(color,roughness=.72,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
function box(g,m,x,y,z,w,h,d){
 const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.receiveShadow=true;g.add(o);return o;
}
function pipe(g,m,a,b,r){
 const x=new T.Vector3(...a),y=new T.Vector3(...b),v=y.clone().sub(x);
 const o=new T.Mesh(new T.CylinderGeometry(r,r,v.length(),10),m);
 o.position.copy(x).lerp(y,.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());g.add(o);return o;
}
const canvas=(w,h=w)=>{
 const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')];
};
function surface(kind){
 const n=768,[c,g]=canvas(n),[h,b]=canvas(n),ra=stateNoise(kind.length*6476),img=g.createImageData(n,n);
 const basis=kind==='black'?[38,38,35]:kind==='wall'?[193,192,180]:kind==='terrazzo'?[190,176,157]:[180,172,154];
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const k=(j*n+i)*4,xx=i/n,yy=j/n;
  const noise=(ra()-.5)*(kind==='terrazzo'?37:13)+Math.sin(xx*57+yy*11)*1.2+Math.sin(xx*11-yy*6)*2;
  for(let q=0;q<3;q++)img.data[k+q]=basis[q]+noise;
  img.data[k+3]=255;
 }
 g.putImageData(img,0,0);b.fillStyle='#9d9d9d';b.fillRect(0,0,n,n);
 for(let i=0;i<(kind==='terrazzo'?21400:2400);i++){
  const x=ra()*n,y=ra()*n,w=ra()*1.85+.3,d=ra()*1.80+.3;
  const a=ra()>(kind==='black'?.055:.46);
  g.fillStyle=a?'rgba(52,44,36,.19)':'rgba(251,236,210,.42)';g.fillRect(x,y,w,d);
  if(i%3===0){b.fillStyle=a?'rgba(42,42,42,.11)':'rgba(210,210,210,.26)';b.fillRect(x,y,w,d);}
 }
 if(kind==='wall'){
  const step=96;
  g.strokeStyle='#9c9a8b';g.lineWidth=1.3;b.strokeStyle='#666';b.lineWidth=2.6;
  for(let j=0;j<n/step;j++){
   g.beginPath();g.moveTo(0,j*step+.5);g.lineTo(n,j*step+.5);
   b.beginPath();b.moveTo(0,j*step+.5);b.lineTo(n,j*step+.5);
   for(let i=-1;i<6;i++){
    const x=i*192+96*(j%2)+.5;
    g.moveTo(x,j*step+2);g.lineTo(x,(j+1)*step-2);b.moveTo(x,j*step+1);b.lineTo(x,(j+1)*step-1);
   }
   g.stroke();b.stroke();
  }
 }
 if(kind==='black'){
  for(let j=0;j<72;j++){
   const x=5+ra()*n*.985,y=ra()*n,sz=ra()*15+.18;
   g.strokeStyle=j%3===0?'rgba(181,164,133,.14)':'rgba(104,98,84,.08)';g.lineWidth=ra()*.8+.12;
   g.beginPath();g.moveTo(x,y);g.lineTo(x+sz*.65,y+sz);g.stroke();
  }
 }
 const m=new T.MeshStandardMaterial({map:mapped(T,c),bumpMap:mapped(T,h,{color:false}),bumpScale:kind==='wall'?.006:kind==='black'?.0026:.0018,
  roughness:kind==='wall'?.50:kind==='black'?.69:.65,metalness:kind==='black'?.17:.02});
 return m;
}
function plane(g,m,x,y,z,w,h,{yaw=0,pitch=0,scale=0}={}){
 const q=new T.PlaneGeometry(w,h);
 if(scale){
  const uv=q.attributes.uv;
  for(let i=0;i<4;i++)uv.setXY(i,uv.getX(i)*w/scale,uv.getY(i)*h/scale);
 }
 const o=new T.Mesh(q,m);o.rotation.set(pitch,yaw,0,'YXZ');o.position.set(x,y,z);o.receiveShadow=true;g.add(o);return o;
}
const groupAt=(p,name,y=0)=>{
 const o=new T.Group();o.name=name;o.position.y=y;p.add(o);return o;
};
function sign(title,lines,w=768,h=242){
 return print(T,w,h,(g,W,H)=>{
  g.fillStyle='#dad5c0';g.fillRect(0,0,W,H);
  g.fillStyle='#222120';g.font='bold 55px Arial';g.fillText(title,W*.043,H*.28);
  for(const [i,[str,tint]] of lines.entries()){
   const y=H*(.367+i*.278);
   g.fillStyle='#9f9a84';g.fillRect(0,y,W,1.7);
   g.fillStyle=tint;g.beginPath();g.roundRect(W*.24,y+H*.025,W*.74,H*.23,H*.09);g.fill();
   g.fillStyle='#fff5df';g.textAlign='center';g.font='bold 41px Arial';g.fillText(str,W*.604,y+H*.196);g.textAlign='start';
  }
 });
}
function notice(title,tint='#70664b',head='#aa9d7a'){
 return print(T,384,500,(g,W,H)=>{
  g.fillStyle='#cfc9b3';g.fillRect(0,0,W,H);
  g.strokeStyle='#8d8472';g.strokeRect(3,3,W-6,H-6);
  g.fillStyle=tint;g.font='bold 29px Georgia';g.textAlign='center';g.fillText(title,W*.5,59,W*.87);
  g.fillStyle=head;g.fillRect(40,84,W-80,112);
  g.strokeStyle=tint;g.strokeRect(41,85,W-82,110);
  g.fillStyle=tint;
  for(let i=0;i<15;i++)g.fillRect(45,232+i*11,W-88-(i%4===3?81:i%5*5),i%4===0?3:2);
  g.font='12px Arial';g.fillText('SOUTH STATION',W*.5,454);
 });
}
function lights(g,z,H,wide=false){
 const white=make(0xe1e5e1,.47);white.emissive.setHex(0xe1f6f4);white.emissiveIntensity=2;
 const steel=make(0x99968c,.56,.3),len=wide?1.29:.87;
 box(g,steel,-.17,H-.065,z,.29,.095,len+.06);
 box(g,white,-.17,H-.118,z,.249,.022,len);
 const o=new T.PointLight(0xe7efea,wide?9.2:8.3,4.2,2);o.position.set(-.21,H-.16,z);g.add(o);
}
function batch(group){
 const byMat=new Map();
 for(const o of group.children){
  if(!o.isMesh||o.material.transparent)continue;
  const key=o.material.id+':'+o.receiveShadow;
  if(!byMat.has(key))byMat.set(key,[]);
  byMat.get(key).push(o);
 }
 for(const list of byMat.values()){
  if(list.length<2)continue;
  const c=list.map(o=>{o.updateMatrix();return o.geometry.clone().applyMatrix4(o.matrix);});
  const geo=mergeGeometries(c);c.forEach(o=>o.dispose());
  if(!geo)continue;
  const o=new T.Mesh(geo,list[0].material);o.receiveShadow=list[0].receiveShadow;group.add(o);
  list.forEach(form=>{group.remove(form);form.geometry.dispose();});
 }
}

export function makeSouthTerminalLiftArt({quality='medium'}={}){
 const root=new T.Group();root.name='South Station terminal · elevator 6476';
 const U=0,L=-4.472,H=2.43,half=1.20,doorHalf=.595,travel=doorHalf*2+.045;
 const black=surface('black'),cream=surface('cream'),cmu=surface('wall'),terrazzo=surface('terrazzo'),
  brick=masonry(T,{kind:'brick',muted:true,w:768,h:768}),ceiling=make(0xc4c1b6,.78),trim=make(0x302d27,.65,.16),
  steel=make(0x83817a,.39,.58),silver=make(0xa3a6a4,.37,.58),brown=make(0x645047,.62,.18),
  brass=make(0x8c713a,.38,.72),matRed=make(0x88463b,.68),dust=make(0x777063,.85),utility=make(0x888477,.72,.23);
 const levels=[{id:'ground',y:U,end:3.90,m:cream},{id:'lobby',y:L,end:9.38,m:cmu}],leaves=new Map(),indicators=[];
 const display=print(T,90,112,(g,w,h)=>{g.fillStyle='#2b2026';g.fillRect(0,0,w,h);g.fillStyle='#ea569d';g.font='bold 85px monospace';g.textAlign='center';g.fillText('1',w*.48,h*.8);});
 const displayLower=print(T,90,112,(g,w,h)=>{g.fillStyle='#2b2026';g.fillRect(0,0,w,h);g.fillStyle='#ea569d';g.font='bold 85px monospace';g.textAlign='center';g.fillText('B',w*.48,h*.8);});
 for(const {id,y,end,m} of levels){
  const lower=id==='lobby',g=groupAt(root,id,y);
  const wallFront=(a,b)=>plane(g,m,(a+b)*.5,H*.5,.010,b-a,H,{scale:1.65});
  wallFront(-half,-doorHalf);wallFront(doorHalf,half);
  plane(g,m,0,(2.052+H)*.5,.009,doorHalf*2,H-2.052,{scale:1.65});
  const door=new T.Group();
  door.name='Landing single-slide leaf';
  // Open toward the left pocket. The dark shaft remains physically lined
  // behind the two independent sills. No opposite opening is represented.
  plane(door,black,0,1.01,-.030,2*doorHalf+.038,2.022,{scale:1.87});
  box(door,trim,0,.035,-.027,2*doorHalf+.038,.054,.016);
  box(door,black,0,1.008,-.047,2*doorHalf+.038,2.020,.027);
  g.add(door);leaves.set(id,door);
  for(const a of [-1,1]){
   box(g,trim,a*(doorHalf+.034),1.039,.029,.068,2.075,.092);
   box(g,brown,a*(half+doorHalf)*.5,.067,.016,half-doorHalf-.022,.128,.068);
   const e=a===-1?(lower?7.53:2.20):end;
   plane(g,m,a*half,H*.5,e*.5,e,H,{yaw:-a*Math.PI*.5,scale:1.65});
   box(g,brown,a*(half-.012),.055,e*.5,.028,.10,e);
   if(!lower&&a===1){
    plane(g,cream,a*(half-.002),.416,e*.5,e,.841,{yaw:-a*Math.PI*.5,scale:1.52});
    box(g,brown,a*(half-.007),.858,e*.5,.016,.019,e);
   }
  }
  if(lower){
   // A short finish wraps the physically open left turn. It does not
   // close the z=end apron or create an ambiguous black exit.
   box(g,trim,-half,.95,7.53,.044,1.90,.027);
   for(const [j,z] of [3.26,4.82].entries()){
    const a=j===0?-1:1;
    plane(g,black,a*(half-.007),1.009,z,.79,2.018,{yaw:-a*Math.PI*.5,scale:1.85});
    box(g,trim,a*(half-.026),2.037,z,.052,.065,.916);
    for(const v of [-.428,.428])box(g,trim,a*(half-.025),1.021,z+v,.051,2.044,.053);
    box(g,brass,a*(half-.047),.972,z+.245,.020,.109,.032);
    pipe(g,brass,[a*(half-.057),.972,z+.25],[a*(half-.068),.971,z+.10],.011);
   }
   for(const [i,z] of [5.86,6.62,7.31].entries()){
    box(g,brown,-half+.019,1.392,z,.035,.412-i*.050,.316);
    plane(g,notice(i?'South Station':'Boston Terminal'),-half+.039,1.392,z,.282,.376-i*.05,{yaw:Math.PI*.5});
   }
   const brickZ=.112,mid=half-.148;
   plane(g,brick,mid,1.186,brickZ,.406,2.37,{scale:1.3});
   box(g,dust,mid,.35,.153,.390,.694,.078);
   box(g,utility,mid,1.47,.260,.281,.693,.201);
   box(g,steel,mid+.112,1.46,.365,.021,.425,.036);
   for(const v of [-.093,-.050,.004,.056])pipe(g,steel,[mid+v,.089,.272],[mid+v,1.126,.272],.011);
   pipe(g,black,[mid-.106,2.302,.25],[mid-.152,1.88,.264],.023);
   pipe(g,steel,[-1.16,2.277,.102],[1.09,2.277,.102],.012);
   box(g,matRed,.17,2.243,.103,.113,.147,.077);
  }else{
   // Real restricted staff door and small sign, not an egress label.
   plane(g,black,-half+.006,1.024,.85,.84,2.047,{yaw:Math.PI*.5,scale:1.6});
   for(const z of [.405,1.30])box(g,trim,-half+.02,1.039,z,.040,2.078,.054);
   box(g,trim,-half+.02,2.072,.851,.040,.052,.924);
   box(g,brass,-half+.035,.837,1.173,.029,.076,.041);
   box(g,brass,-half+.050,.84,1.167,.025,.038,.045);
   box(g,brown,-half+.025,.098,.849,.033,.178,.846);
   plane(g,sign('RESTRICTED AREA',[['STAFF ONLY','#753432']],768,290),-half+.022,1.38,.864,.582,.216,{yaw:Math.PI*.5});
   pipe(g,brass,[-.993,.033,.265],[-.993,.678,.265],.026);
   const base=new T.Mesh(new T.CylinderGeometry(.109,.143,.036,24),brass);
   base.position.set(-.993,.018,.265);g.add(base);
   plane(g,notice('Elevator notice'),-.882,1.354,.021,.181,.234);
   plane(g,matRed,0,.003,1.38,1.40,.82,{pitch:-Math.PI*.5});
  }
  box(g,trim,0,2.079,.029,2*(doorHalf+.072),.057,.105);
  box(g,silver,0,.014,.021,2*doorHalf,.022,.067);
  for(let i=0;i<4;i++)box(g,dust,0,.026,.006+i*.012,2*doorHalf-.037,.006,.003);
  box(g,silver,0,2.177,.004,.51,.052,.028);
  plane(g,lower?sign('↟  ELEVATOR 6476',[],768,210):sign('♿  ELEVATOR',[['SILVER LINE · SL1 / SL2','#6a6571'],['RED LINE · ALL TRAINS','#a43a32']]),lower?-.827:0,lower?2.139:2.235,.025,lower?.65:1.72,lower?.184:.259);
  const panelX=.798;
  box(g,silver,panelX,1.15,.055,.091,.49,.039);
  box(g,steel,panelX,1.324,.077,.057,.077,.018);
  const readout=plane(g,display,panelX,1.318,.088,.044,.056);
  indicators.push(readout);
  for(const u of [.969,1.048,1.125])pipe(g,silver,[panelX,u,.071],[panelX,u,.095],.0118);
  pipe(g,brass,[panelX,1.125,.095],[panelX,1.125,.098],.0071);
  box(g,steel,-.818,1.058,.035,.162,.127,.045);
  for(let j=0;j<4;j++)for(let i=0;i<5;i++)box(g,trim,-.865+i*.018,1.029+j*.016,.058,.003,.003,.003);
  plane(g,terrazzo,0,0,end*.5,half*2,end,{pitch:-Math.PI*.5,scale:2.12});
  plane(g,ceiling,0,H,end*.5,half*2,end,{pitch:Math.PI*.5});
  if(lower)lights(g,.91,H,true);lights(g,lower?3.60:2.82,H);
  if(lower){
   const gran=make(0x6d6252,.74),ink=make(0x77736d,.89),dirty=make(0x534f4a,.82);
   for(let z=.11;z<5.18;z+=.298)box(g,ink,0,.0012,z,2.388,.0025,.003);
   for(let x=-.901;x<1.17;x+=.298)box(g,ink,x,.00118,2.65,.003,.0025,5.321);
   for(const [x,z,r]of [[.45,1.48,.18],[-.53,3.81,-.36],[.82,5.32,.69],[-.42,5.0,.56]]){
    box(g,dirty,x,.0023,z,.125,.002,.018).rotation.y=r;
    box(g,gran,x+.049,.0024,z+.02,.187,.001,.010).rotation.y=r+.08;
   }
  }
  if(lower){if(quality!=='low')lights(g,5.20,H);lights(g,7.79,H);}
  batch(g);
 }
 // Lower shaft extends behind both appearance shells. Cab has its own
 // synchronized slider and always retains a closed back and side walls.
 box(root,trim,0,(L+H)*.5,-1.951,2.57,H-L+.33,.092);
 for(const a of [-1,1])box(root,dust,a*1.238,(L+H)*.5,-.981,.086,H-L+.34,1.92);
 const cab=groupAt(root,'Moving lift 6476 car');
 const cabPaint=make(0x9a9584,.59,.11),rubber=make(0x484440,.93),panel=make(0xbfb7a0,.57,.19);
 box(cab,rubber,0,-.052,-.961,1.82,.103,1.916);
 box(cab,cabPaint,0,1.083,-1.885,1.84,2.171,.061);
 for(const a of [-1,1]){
  box(cab,panel,a*.887,1.056,-.983,.075,2.11,1.81);
  box(cab,trim,a*.835,.077,-.983,.028,.153,1.815);
  box(cab,steel,a*.826,.945,-.971,.037,.078,1.587);
  box(cab,steel,a*.911,1.099,-.063,.618,2.194,.082);
 }
 box(cab,ceiling,0,2.185,-.944,1.848,.121,1.889);
 box(cab,silver,0,.013,-.028,doorHalf*2,.024,.054);
 const cabDoor=new T.Group();cab.add(cabDoor);
 box(cabDoor,black,0,.997,-.107,doorHalf*2+.038,2,.035);
 const cabinLight=make(0xdadad1,.49);cabinLight.emissive.setHex(0xd4e5dd);cabinLight.emissiveIntensity=1.5;
 box(cab,cabinLight,0,2.114,-.973,.578,.037,1.30);
 const fill=new T.PointLight(0xfff4d7,3.56,3.2,2);fill.position.set(0,1.957,-.84);cab.add(fill);
 box(cab,steel,.841,1.097,-.385,.024,.597,.139);
 for(const y of [.937,1.006,1.066,1.153]){
  pipe(cab,silver,[.823,y,-.385],[.832,y,-.385],.011);
 }
 batch(cab);
 function update(state){
  const y=Number.isFinite(state?.y)?state.y:0;
  const at=state?.at==='lobby'?'lobby':'ground';
  const stop=at==='ground'?U:L;
  const open=Math.abs(y-stop)<.008?Math.max(0,Math.min(1,Number(state?.open)||0)):0;
  for(const [id,mesh] of leaves)mesh.position.x=id===at?-travel*open:0;
  for(const face of indicators)face.material=at==='lobby'?displayLower:display;
  cab.position.y=y;cabDoor.position.x=-travel*open;
 }
 update({y:0,open:0,at:'ground'});
 return {root,update};
}
