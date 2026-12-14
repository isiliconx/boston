import * as T from 'three';

// Gate to street. Dimensions are in the continuous hall basis: +s is -Z.
// The number of risers after each bank is independent of the platform stairs.
const sides=[-1,1];
const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x));
const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const sign=(k,key,line,sub,color='#136840')=>k.decal('street-'+key,940,222,({ctx,w,h,fill,label})=>{
 fill('#182124',0,0,w,h);fill(color,0,3,w,129);fill('#f1f0e8',0,136,w,83);
 label(line,w/2,74,91,'#fbfaf4',w-29,700);
 label(sub,w/2,180,53,'#131d20',w-26,700);
});
function throughGate(k,p,o){
 const {m,box,plate}=k,g=p.gate,t=p.top,s=g+.835;
 const guide=k.decal('landmark-way',840,148,({fill,label,w,h})=>{
  fill('#191e1e',0,0,w,h);fill('#14634d',0,0,115,h);
  label('↑',57,69,115,'#fff',105);label(p.gateway.def.label,472,75,77,'#fcfbf1',667);
 });
 box(0,t+2.149,g-.293,1.824,.357,.079,m.tar);
 plate(0,t+2.149,g-.334,1.791,.315,guide);
 for(const d of sides){
  box(d*.893,t+2.325,g-.293,.033,.302,.033,m.dull);
  for(let i=0;i<4;i++)box(d*.362,t+.009,g-1.35+i*.31,.036,.008,.202,m.silver);
 }
 const gateParts=[];
 const green=k.decal('transit-pass',382,137,({label,fill,w,h})=>{
  fill('#124b3b',0,0,w,h);label('↑  EXIT',w/2,70,86,'#ebffed');
 });
 for(const d of sides){
  // Each leaf retracts into the cabinet. Both directions share one real
  // gap, rather than switching to a second photo of the far side.
  const a=new T.Group();a.name='Visitor gate · glass leaf';a.position.set(d*.313,t,-s);k.scene.add(a);
  gateParts.push(a);
  rigid(k,a,0,.821,0,.304,1.226,.022,m.chromeGlass);
  rigid(k,a,-d*.145,.821,0,.016,1.26,.037,m.tar);
  rigid(k,a,0,1.43,0,.301,.025,.023,m.metal);
  rigid(k,a,0,1.286,.016,.209,.073,.006,green);
  rigid(k,a,0,1.286,-.016,.209,.073,.006,m.green);
 }
 return {gateParts,update(x,y){
   const progress=ease(2.41,.89,Math.hypot(y-s,.73*x));
   for(const [i,m]of gateParts.entries())m.position.x=(i?1:-1)*(.158+progress*.311);
 }};
}
function rigid(k,group,x,y,z,w,h,d,mat){
 const geo=k.hingeGeometry??=new T.BoxGeometry(1,1,1);
 if(!geo.attributes.color)geo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*3).fill(1),3));
 const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
 group.add(mesh);return mesh;
}
function doubleDoor(k,p,width,height,mullion,mat,frame=0){
 const {m}=k,q=p.gateway;
 const pairs=[];
 for(const d of sides){
  const a=new T.Group(),w=width*.5;
  a.name='Street door · pivot';a.position.set(d*w,q.level,-q.heel+frame);k.scene.add(a);
  const bar=(x,y,z,b,h,t,m)=>rigid(k,a,-d*x,y,z,b,h,t,m);
  for(const side of [.033,w-.033])bar(side,height*.5,0,.066,height,.068,mat);
  for(const y of [.057,mullion,height-.052])bar(w*.5,y,0,w,.104,.067,mat);
  bar(w*.5,(height+mullion)*.5,0,w-.126,height-mullion-.102,.015,m.chromeGlass);
  if(q.def.id==='state'){
   bar(w*.5,mullion*.5,0,w-.107,mullion-.067,.052,mat);
   bar(w*.5,mullion*.5,0,w-.25,mullion-.228,.067,m.blackSteel);
   bar(w*.5,(height+mullion)*.5,0,.026,height-mullion,.023,mat);
   bar(w*.5,mullion+(height-mullion)*.66,0,w,.023,.023,mat);
  }else bar(w*.5,mullion*.5,0,w-.108,mullion-.089,.015,m.chromeGlass);
  bar(w*.5,mullion,.066,w-.052,.047,.043,m.metal);
  bar(w-.097,mullion+.143,-.081,.035,.277,.049,m.silver);
  for(const a of [.23,height-.274])bar(.019,a,.04,.046,.119,.04,m.metal);
  pairs.push(a);
 }
 return {update(x,s){
  const z=s-q.heel,amount=ease(2.38,1.04,Math.hypot(z,x*.675));
  for(const [i,g]of pairs.entries())g.rotation.y=(i?1:-1)*-1.443*amount;
 }};
}
// The last stair at Copley rises at right angles to the tiled landing.
// Map all points, including treads, rails, UV-bearing panels and the cast
// iron entrance, through the same rigid upper flight frame.
function turnedKit(k,p){
 const q=p.gateway;if(!q.turn)return k;
 const {radius,before,after}=q.turn;
 const pt=(x,y,s)=>[radius+s-after,y,before+radius-x];
 const yaw=-Math.PI/2,rot=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw);
 function rotation(a){
  if(!a)return yaw;
  if(typeof a==='number')return a+yaw;
  return rot.clone().multiply(a);
 }
 const quad=(mat,points,uv,light)=>k.quad(mat,points.map(v=>pt(...v)),uv,light);
 const linear=method=>(x,y,s,u,v,t,...args)=>k[method](...pt(x,y,s),...pt(u,v,t),...args);
 return {...k,quad,
  box(x,y,s,w,h,d,m,r,c){k.box(...pt(x,y,s),w,h,d,m,rotation(r),c)},
  beam:linear('beam'),tube:linear('tube'),
  dot(x,y,s,w,h,d,m){k.dot(...pt(x,y,s),d,h,w,m)},
  plate(x,y,s,w,h,m,r){k.plate(...pt(x,y,s),w,h,m,rotation(r))},
  across:(m,s,l,r,y,z,L)=>quad(m,[[l,y,s],[r,y,s],[r,z,s],[l,z,s]],[[l,y],[r,y],[r,z],[l,z]],L),
  wall:(m,x,a,b,y,z,l=0,h=2.7,L)=>quad(m,[[x,y+l,a],[x,z+l,b],[x,z+h,b],[x,y+h,a]],[[a,l],[b,l],[b,h],[a,h]],L),
  horizontal:(m,a,b,l,r,y,z=y,L)=>quad(m,[[l,y,a],[r,y,a],[r,z,b],[l,z,b]],[[l,a],[r,a],[r,b],[l,b]],L)
 };
}

function copleyLanding(k,p,part){
 const {m,box,plate,tube,across,wall,horizontal}=k;
 const {radius:r,before:a}=p.gateway.turn,t=p.top+part.y0,w=1.775,b=a+r+w;
 horizontal(m.sand,a,b,-w,r,t);
 // The ceiling is low under the Victorian headhouse. The top boxes have
 // thickness only behind the cover, not in the open final flight.
 horizontal(m.paint,a,b,-w,r,t+2.493);
 across(m.paint,a,-w,w,t+2.491,t+3.13);
 wall(m.porcelain,-w,a,b,t,t,-.12,2.537);
 wall(m.porcelain,r,a,b-2*w,t,t,-.12,2.537);
 across(m.brick,b,-w,r,t-.096,t+2.569);
 across(m.porcelain,a,w,r,t-.096,t+2.54);
 for(const y of [.092,1.972]){
  wall(y>1?m.green:m.blackTile,-w+.007,a,b,t,t,y-.084,y+.09);
  box((r-w)/2,t+y,b-.026,r+w,.137,.049,y>1?m.vermilion:m.blackTile);
 }
 for(const v of [a+.72,a+1.859,a+3.176]){
  box(.064,t+2.444,v,2.566,.087,.187,m.metal);
  for(const d of sides)box(.064,t+2.393,v+.04*d,2.419,.028,.053,m.tubeCool);
 }
 const right=k.decal('copley-arrow',1102,228,({w,h,fill,label})=>{
  fill('#1f2828',0,0,w,h);fill('#105036',0,0,261,h);
  label('EXIT',132,121,96,'#fbfbf6',215);
  label('Boylston Street',605,116,98,'#fbfbf6',587);
  label('→',981,101,181,'#fbfbf6',171);
 });
 box(.18,t+1.99,b-.055,2.457,.527,.06,m.blackSteel);
 plate(.18,t+1.99,b-.092,2.393,.493,right);
 const metal=k.decal('copley-green',1126,168,({w,h,label,fill})=>{
  fill('#136743',0,0,w,103);fill('#eeeae1',0,104,w,63);
  label('COPLEY',563,57,86,'#f7f4eb',w-117);label('TO PARK STREET     ›     INBOUND',562,135,43,'#151c21');
 });
 box(-w+.037,t+1.757,a+1.885,.069,.398,2.529,m.tar);
 plate(-w+.076,t+1.757,a+1.885,2.435,.361,metal,Math.PI/2);
 for(let i=0;i<13;i++){
  box(-w+.051,t+2.185,a+1.092+i*.05,.052,.233,.027,m.dull);
 }
 box(r-.81,t+.769,b-.02,.07,.308,.032,m.dull);
 for(const x of [-w+.116,-.749,w-.116]){
  const rad=r-x;
  for(const h of x===-.749?[.927]:[.684,.921]){
   const point=i=>[r-rad*Math.cos(i*Math.PI/24),t+h,a+rad*Math.sin(i*Math.PI/24)];
   // Keep the landing open. The central rail rounds off with a closed
   // return rather than cutting across the walking route.
   if(x===-.749){
    for(const i of [0,12]){
     const [X,Y,S]=point(i);
     const u=X-(i?.291:0),v=S+(i?0:.297);
     tube(X,Y,S,u,Y,v,.029,m.silver);tube(u,Y,v,u,t+.06,v,.026,m.blackSteel);
     box(u,t+.038,v,.121,.073,.123,m.dull);
    }
   }else if(x>0){
    for(let i=0;i<12;i++)tube(...point(i),...point(i+1),.023,m.silver);
   }else{
    tube(x,t+h,a,x,t+h,b-.113,.023,m.silver);
    tube(x,t+h,b-.113,r,t+h,b-.113,.023,m.silver);
    for(let i=0;i<4;i++)tube(-w,t+h,a+.45+i,x,t+h,a+.45+i,.014,m.blackSteel);
   }
  }
 }
}
function walkStairs(k,p,c){
 const {box,m,wall,horizontal,across,tube,beam,plate}=k;
 const q=p.gateway,{def,run,start,parts}=q,t=p.top;
 const wharf=def.id==='wharf',common=def.id==='common',old=def.id==='copley';
 const left=wharf?-1.43:-1.775,right=wharf?1.26:1.775;
 const brick=wharf?m.brick:old?m.biscuit:m.porcelain;
 const transition=start+q.first;
 const reveal=(l,r,h)=>{
  for(const [a,b] of [[-p.room,l],[r,p.room]]){
   across(c.wall,transition,a,b,t,t+p.roomHeight);
   box((a+b)*.5,t+.164,transition-.033,b-a,.325,.058,c.base);
  }
  across(m.paint,transition,l,r,t+h,t+p.roomHeight);
  box(0,t+h-.123,transition-.102,r*2,.358,.148,m.tar);
  plate(0,t+h-.122,transition-.179,r*2-.073,.311,k.decal('street-destination',1387,139,({fill,label,w,h})=>{
   fill('#171d20',0,0,w,h);
   label('↑  '+def.label+'     /     '+def.street,w*.5,73,79,'#fcfaf2',w-30);
  }));
 };
 if(!q.steps){
  // The signed timber opening is within a working historic building.
  // Do not wrap a second floating blade across its brick lintel.
  for(const [a,b] of [[-p.room,-1.14],[1.14,p.room]])across(c.wall,transition-.298,a,b,t,t+p.roomHeight);
  across(c.wall,transition-.298,-1.14,1.14,t+2.89,t+p.roomHeight);
  return;
 }
 reveal(left,right,2.952);
 const opening=q.heel-def.head;
 const cover=q.heel-(old?5.4:wharf?9.34:7.96);
 const mid=wharf?null:-.749;
 const base=k,upper=turnedKit(base,p);
 for(const part of parts.slice(1)){
  if(q.turn&&Math.abs(start+part.s0-q.turn.before)<.001){copleyLanding(base,p,part);continue}
  const k=q.turn&&start+part.s0>=q.turn.after-.001?upper:base;
  const {box,m,wall,horizontal,across,tube,beam}=k;
  const {y0,y1,count}=part;
  const a=part.s0+start,b=part.s1+start,low=t+y0,high=t+y1,run=b-a;
  if(count){
   for(let i=0;i<count;i++){
    const stepY=low+q.rise*(i+1),s=a+def.run*i;
    across(wharf?m.sienna:m.step,s,left,right,stepY-q.rise,stepY,[.34,.38,.783,.735]);
    horizontal(m.step,s,s+def.run,left,right,stepY,stepY,[1,1,.747,.74]);
    box((left+right)*.5,stepY+.003,s+.036,right-left-.044,.008,.056,(i===0||i===count-1)?m.yellow:m.nosing);
    for(const edge of [.012,.043,.079])box((left+right)*.5,stepY+.008,s+edge,right-left-.071,.005,.007,m.dull);
    for(const x of [left+.128,right-.128]){
     const bw=.25;
     box(x,stepY+.004,s+.168,bw,.009,.237,m.runner);
    }
   }
  }else{
   horizontal(m.step,a,b,left,right,low,high);
   if(b>=q.heel-.01)for(let i=0;i<4;i++)box(0,low+.004,a+.135+i*.041,right-left-.21,.008,.029,i===2?m.yellow:m.nosing);
  }
  for(const x of [left,right]){
   const f=(s)=>low+clamp((s-a)/run)*(high-low),cap=Math.min(cover,b);
   if(a<cap){
    wall(brick,x,a,cap,low,f(cap),-.33,3.158);
    wall(wharf?m.blackTile:m.sand,x*.997,a,cap,low,f(cap),-.21,.184);
    wall(wharf?m.redDark:c.accent,x*.997,a,cap,low,f(cap),1.93,2.098);
   }
   const openAt=Math.max(a,cover);
   if(openAt<b){
    k.quad(brick,[[x,f(openAt)-.205,openAt],[x,high-.205,b],[x,q.level+.16,b],[x,q.level+.16,openAt]],
      [[openAt,f(openAt)-.205],[b,high-.205],[b,q.level+.16],[openAt,q.level+.16]],[.62,.75,1,1]);
   }
   const u=x-Math.sign(x)*.112;
   for(const lh of [.684,.921])tube(u,low+lh,a,u,high+lh,b,.023,m.silver);
   for(let j=0,n=Math.ceil(run/1.2);j<n;j++){
    const d=a+j*run/n;
    tube(x,f(d)+.78,d,u,f(d)+.78,d,.018,m.tar);
    tube(u,f(d)+.676,d,u,f(d)+.91,d,.014,m.tar);
   }
  }
  if(mid!=null&&a<q.heel-def.lip){
   tube(mid,low+.928,a,mid,high+.928,b,.027,m.silver);
   for(let j=0,n=Math.ceil(run/1.29);j<n;j++){
    const f=(j+.14)/n;
    box(mid,low+(high-low)*f+.442,a+f*run,.056,.948,.063,m.blackSteel);
   }
  }
  const cap=Math.min(cover,b);
  if(a<cap){
   const y=low+3.119,z=y+((cap-a)/run)*(high-low);
   horizontal(wharf?m.soot:m.ceiling,a,cap,left,right,y,z);
   for(let j=0,n=Math.ceil((cap-a)/2.01);j<n;j++){
    const f=(j+.504)/n,s=a+f*(cap-a),h=y+f*(z-y);
    box(0,h-.168,s,1.43,.123,.234,m.silver);
    box(0,h-.23,s,1.314,.034,.185,m.bulb);
    for(const x of [-.567,.567])tube(x,h-.17,s,x,h,s,.015,m.tar);
   }
   for(const x of [left+.21,right-.21])beam(x,y-.125,a,x,z-.125,cap,.073,.119,m.dull);
  }
 }
 // Overhead closing plane is at least head height above the final tread.
 const last=parts.find(v=>v.s0+start<=cover&&v.s1+start>=cover);
 if(last){
  const h=t+last.y0+(last.y1-last.y0)*(cover-start-last.s0)/(last.s1-last.s0);
  if(q.level>h+3.119)across(m.sand,cover,left,right,h+3.119,q.level+.169);
 }
 if(!wharf)upper.box(0,q.level+.11,opening,def.width*2,.36,.306,m.sand);
}


const front=Math.PI;
function parkStreet(k,p){
 const {m,box,plate,wall,across,quad,dot,beam}=k;
 const {level:t,heel:f,def}=p.gateway;
 const z=f-def.head,w=def.width,len=f-z,mid=(f+z)*.5;
 const door=doubleDoor(k,p,1.941,2.297,1.03,m.tar,.108);
 // The three narrow panes and the red and green twin sign distinguish the
 // west headhouse from the glazed entrance across Tremont.
 const marquee=k.decal('park-street',1536,203,({ctx,w,h,label,fill})=>{
  fill('#b32220',0,0,w/2,97);fill('#176844',w/2,0,w/2,97);fill('#edeae0',0,98,w,h-98);
  for(const d of [.25,.75])label('PARK STREET',w*d,52,79,'#f1f0e2',w*.464);
  label('ALL TRAINS',w/2,150,76,'#1e2222',w*.79);
  label('♿',67,150,76,'#275079');label('↑',1407,150,92,'#141920');
 });
 const inward=sign(k,'park-exit','Boston Common','PARK STREET     ↑     EXIT','#293337');
 // An original hand-drawn information case; an actual city map would be
 // misleading here, as only the authored walking paths are modeled.
 const info=k.decal('park-info',640,693,({ctx,w,h,fill,label})=>{
  fill('#e1e2da',0,0,w,h);fill('#1e4f40',0,0,w,91);label('BOSTON COMMON',320,49,55,'#f8f8f6');
  ctx.fillStyle='#9fb891';ctx.beginPath();ctx.moveTo(72,215);ctx.lineTo(469,115);ctx.lineTo(585,416);ctx.lineTo(361,561);ctx.lineTo(98,455);ctx.closePath();ctx.fill();
  ctx.lineWidth=8;ctx.strokeStyle='#f1edd8';
  for(const points of [[[93,289],[307,317],[530,301]],[[469,115],[508,224],[523,349],[575,416]],[[108,450],[265,344],[475,240]],[[363,545],[309,317],[330,183]],[[220,186],[215,361],[423,507]]]){
   ctx.beginPath();ctx.moveTo(...points[0]);for(const a of points.slice(1))ctx.lineTo(...a);ctx.stroke();
  }
  label('BEACON STREET',268,146,19,'#273633');label('TREMONT STREET',506,531,19,'#273633');
  label('State House',409,104,21,'#273633');label('Park Street',562,467,21,'#273633');
  label('Visitor Information',w/2,609,33,'#263032');fill('#253c30',11,641,w-22,7);
  label('Boston Parks and Recreation',w/2,668,21,'#34403a');
 });
 for(const d of sides){
  const x=d*w;
  wall(m.paint,x, z,f,t,t,-.296,2.419);
  wall(m.sand,d*1.803,z,f,t,t,-.154,2.37);
  box(d*(w-.334),t+1.05,mid,.658,2.13,len,m.sand);
  for(const [y,h,l]of [[.09,.19,.06],[.258,.121,.031],[.333,.047,.024],[2.19,.141,.079],[2.32,.067,.049],
                               [3.255,.107,.078],[3.44,.212,.118],[3.667,.142,.189]]){
   box(x,t+y,mid,l*2,h,len+.107,m.paint);
  }
  for(const s of [z+.289,f-.289]){
   box(d*(w-.29),t+1.815,s,.712,3.817,.599,m.paint);
   for(const y of [.319,3.238,3.351,3.667])box(d*(w-.299),t+y,s,.799,.074,.701,m.sand);
   dot(d*(w-.281),t+3.477,s+(s>mid?.315:-.315),.081,.081,.032,m.sand);
  }
  for(let j=0;j<4;j++){
   const s=z+.556+j*(len-1.112)/3;
   box(x-.264*d,t+2.846,s,.566,1.014,.168,m.paint);
  }
  for(let j=0;j<6;j++){
   const s=z+1.173+j*(len-1.219)/6,r=.502;
   box(x-d*.09,t+2.806,s,.056,.716,1.046,m.glass);
   for(const a of [-r,0,r]){
    box(x-d*.014,t+2.804,s+a,.069,.806,.033,m.tar);
    box(x-d*.014,t+2.804+a*.729,s,.069,.034,1.07,m.tar);
   }
   for(let b=0;b<6;b++)for(const h of [2.62,2.983]){
    const a=s-r+r/3*(b+.5);
    for(const l of sides)beam(x,h-.164,a-.078*l,x,h+.164,a+.078*l,.018,.026,m.tar);
   }
  }
  for(let n=0;n<48;n++)box(x+d*.081,t+3.533,z+.101+n*.178,.111,.134,.092,m.sand);
 }
 for(const s of [z,f]){
  const signZ=s===f?1:-1;
  box(0,t+3.429,s,4.456,.319,.242,m.paint);
  for(const n of [3.294,3.626,3.731])box(0,t+n,s,5.108,.074,.312,m.sand);
  for(let j=0;j<31;j++)box(-2.392+j*.159,t+3.563,s+.153*signZ,.086,.104,.091,m.sand);
 }
 across(m.sand,z,-w,w,t-.078,t+3.399);
 box(0,t+1.69,z-.044,1.543,1.654,.086,m.tar);
 plate(0,t+1.69,z-.091,1.501,1.608,info);
 for(const side of sides){
  const x=side*1.402;
  box(x,t+1.193,f-.119,.761,2.308,.044,m.chromeGlass);
  for(const d of sides)box(x+d*.395,t+1.193,f-.119,.071,2.403,.098,m.tar);
  for(const y of [.077,1.03,2.289])box(x,t+y,f-.119,.819,.101,.098,m.tar);
  box(side*1.893,t+1.243,f,.197,2.403,.219,m.paint);
  box(side*1.59,t+3.006,f,.388,.52,.113,m.tar);
  box(side*2.153,t+1.518,f+.036,.351,.282,.046,m.blackSteel);
  box(side*2.153,t+1.519,f+.065,.235,.114,.008,m.dull);
 }
 for(let j=-1;j<=1;j++){
  box(j*1.091,t+2.994,f,1.072,.54,.049,m.chromeGlass);
  box(j*1.091-.547,t+2.994,f,.042,.543,.098,m.tar);
 }
 box(0,t+2.515,f,3.667,.438,.152,m.tar);
 plate(0,t+2.523,f+.081,3.56,.401,marquee,front);plate(0,t+2.523,f-.081,3.51,.402,inward);
 box(0,t+3.714,mid,w*2+.391,.194,len+.373,m.blackSteel);
 const h=t+3.796,peak=t+4.758;
 // Hipped, standing-seam metal roof.
 for(const d of sides){
  const a=d*(w+.179),u=z+2.217,v=f-2.217;
  quad(m.lead,[[a,h,z-.181],[a,h,f+.181],[0,peak,v],[0,peak,u]],[[0,0],[0,len],[2.7,len-2.1],[2.7,2.1]]);
  const e=d>0?f+.181:z-.181;
  quad(m.lead,[[-w-.179,h,e],[w+.179,h,e],[.002,peak,d>0?v:u],[-.002,peak,d>0?v:u]],[[0,0],[5,0],[2.501,2.8],[2.499,2.8]]);
  for(let j=0;j<=17;j++){
   const s=z-.181+j*(len+.362)/17;
   beam(a,h+.034,s,0,peak+.034,clamp(s,u,v),.048,.053,m.blackSteel);
  }
  for(let j=-4;j<=4;j++){
   beam(j*.521,h+.018,e,0,peak+.016,d>0?v:u,.032,.048,m.blackSteel);
  }
 }
 box(0,peak+.054,mid,.124,.079,len-4.26,m.tar);
 for(let i=0;i<3;i++)box(0,t+3.584,f-1.398-2.281*i,1.54,.062,.168,m.bulb);
 return door;
}
function copley(k,p){
 const {m,box,dot,beam,wall,plate}=k;
 const {heel:f,def,level:t}=p.gateway;
 const z=f-def.head,w=def.width,L=def.head,mid=(z+f)*.5;
 const iron=m.tar,trim=m.blackSteel;
 const signFace=sign(k,'copley','COPLEY','TO PARK STREET AND BEYOND');
 // Cast corner piers, a glazed fanlight and a shallow swept canopy. The
 // headhouse has no pivoting doors across the tread of its open stair.
 function curl(x,y,s,turn,r,front=false){
  const pt=(v)=>{
   const u=Math.cos(v)*r*(1-v/9.1)*turn;
   return [x+(front?u:0),y+r*(1-v/9.1)*Math.sin(v),s+(front?0:u)];
  };
  for(let i=0;i<11;i++)beam(...pt(i*.58),...pt(i*.58+.58),.027,.022,iron);
 }
 for(const d of sides){
  const x=d*(w-.058);
  box(d*(w-.246),t+.101,mid,.523,.589,L,m.sand);
  box(d*(w-.152),t+.638,mid,.272,.489,L,iron);
  wall(m.chromeGlass,x,z,f,t,t,.877,3.258);
  for(const h of [.416,.868,2.729,3.212,3.496]){
   box(x,t+h,mid,.148,.083,L+.176,iron);
   box(x+d*.063,t+h+.057,mid,.047,.028,L+.201,trim);
  }
  for(const a of [z+.255,f-.255]){
   const u=d*(w-.309);
   box(u,t+.203,a,.655,.577,.67,m.paint);
   box(u,t+1.907,a,.488,2.883,.468,iron);
   for(const l of sides){
    box(u+l*.237,t+1.953,a+.23,.058,3.004,.058,trim);
    for(const y of [.97,2.498,3.352])curl(u+l*.111,t+y,a+.27,l,.101,true);
   }
   for(const y of [.419,.826,2.61,3.189,3.432])box(u,t+y,a,.59,.052,.563,trim);
   dot(u,t+3.576,a,.119,.086,.12,iron);
   box(u,t+3.712,a,.092,.271,.092,iron);
   dot(u,t+3.867,a,.069,.113,.069,trim);
  }
  for(let b=0;b<=6;b++){
   const a=z+.5+b*(L-1)/6;
   box(x,t+2.089,a,.11,2.674,.071,iron);
   if(b===6)continue;
   const c=a+(L-1)/12;
   for(let i=1;i<4;i++)box(x,t+1.899,a+i*(L-1)/24,.026,1.712,.016,trim);
   for(let j=0;j<6;j++)box(x,t+1.077+j*.292,c,.019,.014,(L-1)/6,iron);
   for(const h of [1.044,2.543,2.945])for(const u of sides)curl(x+d*.05,t+h,c+u*.144,u,.115);
   for(const h of [1.067,2.514,2.934])box(x,t+h,c,.031,.207,.024,trim);
   box(x,t+2.972,c,.024,.28,.28,iron,k.tilt(.785,0,0));
  }
  box(x,t+3.355,mid,.094,.343,2.803,iron);
  plate(x+d*.059,t+3.35,mid,2.685,.293,signFace,d*Math.PI*.5);
  for(const a of [f-.347,f+.12,f+.468])curl(d*(w-.323),t+2.523,a,1,.23);
  beam(d*1.861,t+2.142,f-.072,d*1.861,t+2.679,f+.784,.124,.119,iron);
 }
 box(0,t+3.269,mid,w*2+.018,.135,L,m.lead);
 box(0,t+3.192,mid,w*2-.2,.075,L-.1,m.paint);
 for(const s of [z+.869,mid,f-.818])box(0,t+3.147,s,1.512,.033,.184,m.tubeCool);
 box(0,t+1.677,z,w*2,3.416,.163,m.biscuit);
 box(0,t+1.92,z+.092,2.89,1.328,.051,m.tar);
 plate(0,t+1.926,z+.129,2.748,1.116,signFace,front);
 const crown=x=>t+2.668+.383*(1-(x/2.115)**2);
 for(let j=0;j<22;j++){
  const a=-2.119+j*.193,b=a+.193;
  beam(a,crown(a),f+.343,b,crown(b),f+.343,.088,.961,iron);
  beam(a,crown(a)+.044,f+.852,b,crown(b)+.044,f+.852,.079,.075,trim);
  if(j%2===0)box(a,t+2.761,f,.032,.649,.047,iron);
 }
 box(0,t+2.804,f,3.78,.681,.019,m.chromeGlass);
 box(0,t+2.429,f,3.718,.136,.092,trim);
 for(const i of [-.855,.855]){
  const out=i<0?'OUT':'IN';
  const letter=k.decal('iron-'+out,320,78,({ctx,w,h,fill})=>{
   fill('#191e21',0,0,w,h);ctx.font='bold 61px Georgia';ctx.fillStyle='#b7af96';ctx.fillText(out,w/2,h/2+3);
  });
  box(i,t+2.44,f,.624,.151,.141,iron);plate(i,t+2.44,f+.076,.556,.132,letter,front);
 }
 for(let j=0;j<9;j++){
  const x=(-4+j)*.421;
  for(const d of sides)curl(x+.08*d,t+2.568,f,d,.084,true);
 }
}


function longWharf(k,p){
 const {m,box,tube,plate,beam,wall,across,horizontal}=k;
 const q=p.gateway,{level:t,heel:f}=q;
 const silver=m.fascia,door=doubleDoor(k,p,2.276,2.405,1.049,m.silver,.094);
 const aqu=sign(k,'aquarium','AQUARIUM','Ⓣ  TO TRAINS','#17568e');
 const guide=sign(k,'aquarium-lift','AQUARIUM','←  ELEVATOR     Ⓣ  TO TRAINS','#17568e');
 function pavilion(a,b,l,r,rear){
  const w=(r-l),h=b-a,x=l+w/2,s=(a+b)/2,top=t+4.431;
  const roof=y=>top-1.829*(b-y)/h;
  for(const e of [a,b]){
   const y=roof(e);
   beam(l,t,e,l+.29,y,e,.231,.196,silver);
   beam(r,t,e,r-.29,y,e,.231,.196,silver);
   box(x,y,e,w-.386,.326,.231,silver);
   const bottom=e===b?2.381:0;
   if(bottom)box(x,t+bottom,e,w-.401,.081,.109,m.lead);
   across(m.chromeGlass,e,l+.191,r-.191,t+bottom,y);
   for(let i=1;i<6;i++){
    const y0=t+bottom,u=l+w*i/6;
    box(u,(y+y0)/2,e,.059,y-y0,.084,silver);
   }
   for(let j=1;j<=2;j++)box(x,t+bottom+j*(y-t-bottom)/3,e,w-.47,.053,.064,m.lead);
  }
  for(const u of [l,r]){
   const d=u===l?1:-1;
   box(u,t+.02,s,.156,.397,h,m.sand);
   wall(m.chromeGlass,u+d*.063,a,b,t,t+1.829,.086,2.551);
   for(let i=0;i<6;i++){
    const v=a+i*h/5,y=roof(v)-.059;
    beam(u,t+.036,v,u+.211*d,y,v,.087,.107,silver);
    if(u===l)box(x,y-.117,v,w-.237,.138,.112,m.lead);
   }
   for(const y of [.186,.338,.576])
    beam(u+d*.143,roof(a)*y+t*(1-y),a,u+d*.143,roof(b)*y+t*(1-y),b,.057,.082,silver);
   beam(u+.225*d,roof(a),a,u+.225*d,roof(b),b,.173,.186,m.metal);
   for(let i=0;i<3;i++){
    const v=b-1.1-i*2.24;
    box(u+.161*d,roof(v)-.218,v,.056,.063,1.982,m.tubeCool,k.tilt(.181,0,0));
   }
  }
  horizontal(m.chromeGlass,a,b,l+.216,r-.216,roof(a),roof(b));
  for(let i=1;i<5;i++){
   const u=l+w*i/5;
   beam(u,roof(a),a,u,roof(b),b,.078,.092,silver);
  }
  if(rear){
   box(x,t+1.149,s,w-.574,2.438,h-.529,m.cladding);
   box(x,t+2.987,b,1.713,.43,.154,m.metal);
   plate(x,t+2.987,b+.084,1.647,.376,guide,front);
   return;
  }
  // Separate, non-interactive up escalator alongside the stair.
  const div=1.408;
  box(div,t+1.74,s,.27,3.519,h-.052,m.brick);
  wall(m.brick,div-.148,a,b,t,t,-.056,3.214);
  box(div,t+4.051,b-.178,.374,1.056,.398,m.brick);
  const hand=2.557;
  for(const side of sides){
   const v=hand+side*.736;
   for(const [y,r]of [[.936,.049],[.079,.044]]){
    tube(v,t+y,b-.585,v,t+y,b-3.03,r,m.blackSteel);
    tube(v,t+y,b-3.03,v,t+y-3.25,a,r,m.blackSteel);
   }
   wall(m.chromeGlass,v,b-3.03,b-.585,t,t,.067,.911);
   wall(m.chromeGlass,v,a,b-3.03,t-3.25,t,.067,.911);
   for(let j=0;j<6;j++){
    const ang=j*Math.PI/6,ang2=(j+1)*Math.PI/6;
    tube(v,t+.5+.431*Math.cos(ang),b-.585+.421*Math.sin(ang),
          v,t+.5+.431*Math.cos(ang2),b-.585+.421*Math.sin(ang2),.049,m.blackSteel);
   }
  }
  box(hand,t+.004,b-1.736,1.409,.067,2.699,m.dull);
  for(let i=0;i<19;i++){
   const step=b-3.032-(i+.5)*(h-3.032)/19,y=t-i*.171;
   box(hand,y-.084,step,1.442,.187,.361,m.runner);
   box(hand,y+.008,step+.168,1.36,.011,.024,m.yellow);
  }
  for(const d of sides){
   const h=hand+d*.546;
   box(h,t+1.262,b-.039,.996,2.338,.026,m.chromeGlass);
   for(const v of [.094,1.003,2.331])box(h,t+v,b-.039,1.061,.115,.086,silver);
   for(const l of sides)box(h+l*.49,t+1.207,b-.039,.081,2.34,.078,silver);
  }
  for(const [u,board,width]of [[0,aqu,1.834],[hand,guide,1.938]]){
   box(u,t+3.047,b+.053,width+.073,.494,.134,m.dull);
   plate(u,t+3.047,b+.128,width,.428,board,front);
  }
  plate(0,t+3.019,b-.033,1.873,.411,sign(k,'aqu-exit','LONG WHARF','↑   WATERFRONT','#21272c'));
  box(0,t+.007,b+.244,2.579,.024,.119,m.dull);
  for(let i=0;i<68;i++)box(-1.247+i*.037,t+.021,b+.244,.023,.004,.089,m.black);
 }
 pavilion(f-q.def.head,f,-1.628,3.818,false);
 pavilion(f-20.427,f-11.84,-.879,3.483,true);
 return door;
}
function stateDoors(k,p){
 const {m,box,plate}=k,{level:t,heel:f}=p.gateway;
 for(const d of sides){
  box(d*1.115,t+1.301,f-.078,.148,2.604,.184,m.blackSteel);
  box(d*1.135,t+1.285,f-.222,.103,2.603,.165,m.black);
 }
 box(0,t+2.54,f-.092,2.288,.103,.195,m.blackSteel);
 box(0,t+2.719,f-.256,2.254,.357,.17,m.tar);
 plate(0,t+2.719,f-.349,2.209,.327,sign(k,'devonshire-exit','DEVONSHIRE STREET','Old State House','#171f22'));
 box(0,t+.011,f-.032,2.17,.02,.148,m.nosing);
 return doubleDoor(k,p,2.199,2.47,.898,m.tar,.083);
}

export function buildStreetEntry(k,p,c,o){
 const gate=throughGate(k,p,o);
 walkStairs(k,p,c);
 const door=({common:parkStreet,copley,wharf:longWharf,state:stateDoors})[p.gateway.def.id](turnedKit(k,p),p);
 return {update(eye){
  if(!eye)return;
  gate.update(eye.x,-eye.z);door?.update(eye.x,-eye.z);
 },dispose(){k.hingeGeometry?.dispose()}};
}
