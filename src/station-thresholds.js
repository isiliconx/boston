import {openingAxis,openingPoint} from './station-openings.js';
import {surface,glow,textureSign,frameSteel,polishedSteel,wornSteel} from './station-materials.js';

const colors={Red:'#b22030',Orange:'#d65318',Blue:'#175993',Green:'#00684b',Mattapan:'#aa2231',exit:'#1d2628'};
const trim=s=>s.replace('Government Center','Gov’t Center').replace(' / ','  •  ').replace('Downtown Crossing','Downtown Xing');
function destination(q){
 const l=q.label;
 if(q.special==='ramp')return ['Harvard Square',q.stopId==='70067'?'Buses  •  Exit  •  Alewife':'Buses  •  Exit  •  Inbound'];
 if(q.special==='church')return ['Exit','Church St  •  Harvard Yard'];
 if(q.special==='link')return ['Red Line',q.stopId==='70067'?'Alewife':'Ashmont  •  Braintree'];
 if(l.marker==='70094')return ['Red Line','Alewife'];
 if(l.marker==='70261')return ['Trolley','Mattapan'];
 if(l.sub.includes('Downtown Crossing')&&l.line==='Orange')return ['Orange Line',l.sub.split(' · ').at(-1)+' via Winter St'];
 return [l.title,trim(l.sub)];
}
function arrow(g){
 g.beginPath();
 for(const [x,y]of [[-11,39],[-11,-8],[-30,13],[-43,-1],[0,-44],[43,-1],[30,13],[11,-8],[11,39]])g.lineTo(x,y);
 g.closePath();g.fill();
}
// The front sign describes a climb or descent. Its two repeaters instead
// point along the wall to the actual entry. Reuse two small enamel inserts
// per station, rather than tripling every sign's texture footprint.
function pointTo(b,side,night){
 const arrows=b.openArrow??=new Map();
 if(!arrows.has(side)){
  arrows.set(side,textureSign(126,104,(g,W,H)=>{
   g.fillStyle='#161a1c';g.fillRect(0,0,W,H);
   g.translate(W/2,H/2);g.rotate(side*Math.PI/2);g.fillStyle='#f4f0df';arrow(g);
  },night?.78:.32,{roughness:.37}));
 }
 return arrows.get(side);
}
function enamel(q,night,high){
 const [title,dest]=destination(q);
 const color=colors[q.label.line]??colors.exit;
 const ceramic='#f4f0df',ink='#181a1d';
 const printed=textureSign(high?896:640,high?210:150,(g,W,H)=>{
  g.scale(W/896,H/210);
  g.fillStyle='#161a1d';g.fillRect(0,0,896,210);
  g.fillStyle=ceramic;g.fillRect(4,4,888,202);
  g.fillStyle=color;g.fillRect(4,4,888,94);
  g.fillStyle='#161a1c';g.fillRect(4,94,134,112);
  if(q.label.line==='exit'){g.fillStyle=color;g.fillRect(4,4,134,202)}
  const text=(label,x,y,size,w,fill)=>{
   g.fillStyle=fill;g.font=`bold ${size}px Helvetica, Arial, sans-serif`;
   g.textAlign='left';g.textBaseline='middle';g.fillText(label,x,y,w);
  };
  text(title,155,54,77,711,ceramic);
  text(dest,154,156,67,722,ink);
  // Arrow shaft and stem use square ends, like the silk-screened signs.
  g.fillStyle=ceramic;g.save();
  g.translate(71,q.label.line==='exit'?105:149);
  if(q.sign<0)g.rotate(Math.PI);
  arrow(g);g.restore();
  if(q.label.line!=='exit'){
   g.fillStyle=ceramic;g.beginPath();g.arc(71,48,37,0,Math.PI*2);g.fill();
   g.fillStyle=ink;g.fillRect(46,30,50,12);g.fillRect(65,41,12,31);
  }
  g.fillStyle='rgba(254,252,231,.12)';g.fillRect(4,5,888,3);
  g.fillStyle='rgba(33,35,34,.31)';g.fillRect(4,202,888,3);
 },night?.78:.32,{roughness:.37});
 printed.userData.stationOpening={key:q.key,d:q.d,x:q.x,side:q.side,face:q.face,sign:q.sign,line:q.label.line,title,dest};
 return printed;
}

// A real recess even in the middle distance, not a floating route label.
// Farthest detail is a short return visible behind the frame. At walking
// distances that return is naturally hidden by the through-wall view.
export function openingArchitecture(b,q,p,inside,roof,quality,kit){
 const {yaw}=openingAxis(q),w=q.width*.5,z=q.depth,h=q.height;
 const pos=(x,y,s)=>{
  const pt=openingPoint(q,s,x);return [pt.x,q.y+y,pt.d];
 };
 const box=(m,x,y,s,u,v,k)=>b.box(m,...pos(x,y,s),u,v,k,yaw);
 const rod=(m,x,y,s,x1,y1,s1,d)=>b.rod(m,pos(x,y,s),pos(x1,y1,s1),d);
 const sign=(m,x,y,s,u,v,a=0,both=false)=>b.sign(m,...pos(x,y,s),u,v,yaw+a,both);
 const park=p.parkLevel,stationRed=p.harvard||park==='red'||p.kind==='kendall'||p.kind==='historic';
 const black=surface('iron',0x292b2a,.097),shadow=surface('plain',0x181919,.09);
 const steel=frameSteel(),polish=polishedSteel(),nickel=wornSteel();
 const wall=surface(inside?'glaze':'deckcast',p.harvard?0xe6decc:p.kind==='park'?0xe7e2d3:inside?0xd5d3c8:0x9fa6a3,inside?.24:.048);
 const accent=surface(inside?'glaze':'steel',stationRed?0x8a2629:p.kind==='aquarium'?0x286790:0x354644,inside?.22:.05);
 const floor=surface('deckcast',0x95948b,inside?.17:.075);
 const liner=surface('plain',0x414341,.19);
 const cove=glow(inside?0xfff5d9:0xe5f0ff,inside?1.82:1.05);
 const board=enamel(q,inside,quality!=='low');
 const repeater=(side,x,y,s,u,v)=>{
  sign(board,x,y,s,u,v,side*Math.PI/2);
  const t=q.label.line==='exit'?105:149;
  const dir=q.face?-side:side;
  sign(pointTo(b,dir,inside),x+side*.004,y+(.5-t/210)*v,s+side*(71/896-.5)*u,u*126/896,v*104/210,side*Math.PI/2);
 };
 const frontWidth=q.width+.126,frontHeight=Math.min(.586,frontWidth*210/896);
 const lintel=h+frontHeight+.058;
 const cap=inside&&roof-q.y>lintel+.082?Math.min(roof-q.y-.008,lintel+(q.face&&park?2.15:.82)):lintel+.065;
 const depth=Math.max(.277,z-.105);
 box(shadow,0,h*.5,z-.031,q.width+.12,h,.063);
 box(liner,0,h-.075,z-.077,q.width,.091,.082);
 box(black,0,h+.052,z*.5,q.width+.213,.106,z+.102);
 const signY=h+.028+frontHeight*.5;
 box(black,0,signY,-.044,frontWidth+.062,frontHeight+.057,.122);
 box(steel,0,h+.045,-.105,frontWidth+.069,.024,.033);
 sign(board,0,signY,-.107,frontWidth,frontHeight);
 box(steel,0,lintel+.014,z*.5-.053,q.width+.247,.071,z+.243);
 box(wall,0,h+(lintel-h)*.5,z*.5,q.width+.153,lintel-h,z-.025);
 if(cap>lintel+.124){
  box(wall,0,(cap+lintel)*.5,z*.5,q.width+.154,cap-lintel,z-.006);
  box(accent,0,lintel+.128,z*.5,q.width+.177,.112,z+.005);
  if(park&&q.face){
   // At Park the tiled stair cores run right up to the service soffit.
   // Mount conduit along it on stand-offs rather than a free-floating cap.
   const beam=surface('concrete','#aba696',.219);
   box(beam,0,cap-.094,z*.5,q.width+.25,.183,z+.06);
   for(const y of [cap-.279,cap-.387]){
    if(y<lintel+.227)continue;
    rod(nickel,-w-.13,y,-.062,w+.13,y,-.062,.033);
    for(const s of [-1,1]){
     rod(steel,s*(w+.124),y,-.062,s*(w+.124),y,z+.042,.031);
     box(black,s*w*.74,y,-.059,.033,.064,.066);
    }
   }
  }
 }
 // Header and underslung diffuser, drip rail, steel reveal, rub skirting
 // and fixing heads cast a separate silhouette at close walking height.
 for(const side of [-1,1]){
  const x=side*(w+.05);
  box(wall,x,h*.5,z*.5,.098,h,z);
  box(black,x,.137,z*.5,.119,.273,z+.031);
  box(nickel,x,.288,z*.5,.124,.031,z+.037);
  box(accent,x,1.718,z*.5,.107,.272,z+.006);
  box(steel,x,h*.5,-.019,.105,h,.053);
  box(polish,x-side*.038,h*.5,-.048,.018,h,.018);
  box(black,x-side*.056,h*.5,.035,.021,h,.122);
  box(steel,x-side*.037,h*.5,.096,.057,h,.052);
  box(nickel,x,.215,-.04,.113,.43,.063);
  if(park){
   // Polished corner stops with fired red or dark return tile behind.
   const tile=surface('glaze',park==='red'?0x99272b:0x414b45,.25);
   box(tile,x+side*.016,(h+.32)*.5,-.063,.066,h-.32,.029);
   box(polish,x+side*.055,h*.5,-.065,.014,h,.034);
   box(black,x+side*.059,.131,-.054,.017,.25,.049);
   if(q.face){
    box(tile,side*(w+.106),1.001,z*.5,.012,1.415,z-.071);
    box(steel,side*(w+.119),1.743,z*.5,.021,.051,z+.019);
   }
  }
  if(quality!=='low')for(let n=0;n<6;n++)box(black,x+side*.014,.149+n*.413,-.049,.009,.009,.009);

  for(const height of [.596,.916]){
   rod(steel,x-side*.019,height-.158,-.048,x-side*.022,height,-.046,.031);
   rod(polish,x-side*.022,height,-.046,x-side*.14,height,.146,.036);
   if(z>.73)rod(steel,x-side*.14,height,.146,x-side*.14,height+.21*q.sign,z-.135,.035);
  }
  if(z>1.35){
   const ratio=Math.min(2.13,z-.17),dy=ratio*210/896;
   box(black,side*(w+.11),2.10,z*.5,.036,dy+.071,ratio+.052);
   repeater(side,side*(w+.13),2.1,z*.5,ratio,dy+.019);
   if(quality!=='low')for(let i=0;i<Math.floor(z/.52);i++){
    box(nickel,x+side*.063,1.002,.247+.52*i,.011,1.39,.014);
   }
  }
 }
 if(q.face){
  box(wall,0,h*.5,z-.006,q.width+.192,h,.068);
  box(black,0,.118,z+.015,q.width+.209,.243,.083);
  box(accent,0,1.716,z+.023,q.width+.213,.268,.021);
  for(const d of [-1,1])box(steel,d*(w+.086),h*.5,z+.011,.033,h,.062);
  // The rear of a stair core is not another entrance. A glass-fronted
  // information case faces waiting riders, with a metal return and sill.
  if(kit?.diagram){
   const cx=w>.85?.176:0;
   box(shadow,cx,1.48,z+.048,.87,1.13,.046);
   box(nickel,cx,1.48,z+.079,.86,1.12,.056);
   box(black,cx,1.48,z+.108,.786,1.046,.013);
   sign(kit.diagram,cx,1.48,z+.118,.755,1.018,Math.PI);
   box(polish,cx,.928,z+.119,.87,.021,.057);
   for(const s of [-1,1])for(const y of [1,1.963])box(black,cx+s*.411,y,z+.109,.011,.012,.01);
   if(w>.85){
    box(nickel,-.562,1.43,z+.046,.364,.732,.04);
    box(black,-.562,1.43,z+.071,.318,.653,.022);
    for(let i=0;i<17;i++)box(steel,-.562,1.125+i*.038,z+.087,.317,.024,.018);
    box(steel,-.562,.666,z+.049,.298,.136,.042);
   }
  }
 }
 box(black,0,h-.012,.194,q.width-.12,.062,.174);
 box(cove,0,h-.044,.181,q.width-.149,.014,.124);
 box(cove,0,h-.016,-.061,q.width-.13,.029,.039);
 b.practical?.(...pos(0,h-.012,.028),.22,q.width,{axis:q.face?'cross':'long',warm:true,power:1.36});
 // Shallow relief under the dark adaptation zone of a more distant entry.
 const n=q.kind==='steps'&&depth>.9?Math.max(2,Math.floor((depth-.24)/.336)):1;
 for(let i=0;i<n;i++){
  const part=depth/n,t=part*(i+.5);
  const rise=n>1&&q.sign>0?.164*i:0;
  box(floor,0,.012+rise,t,q.width,.021,part+.005);
  if(i>0){
   box(liner,0,rise-.082,t-part*.5,q.width,.169,.035);
   box(steel,0,rise+.019,t-part*.5+.012,q.width,.015,.055);
  }
 }
 box(nickel,0,.009,-.082,q.width+.13,.016,.174);
 for(const offset of [-.086,-.062,-.023,.012])box(black,0,.018,-.082+offset,q.width+.134,.006,.008);
 // A small perpendicular blade is visible to somebody scanning along a
 // side-platform wall. The face never hangs in the head-height envelope.
 if(!q.face&&q.width>=1.2){
  const size=Math.min(1.54,frontWidth*.957);
  const x=w-.055,t=-size*.5-.105,ht=size*210/896;
  box(black,x,h-.131,t,.052,ht+.058,size+.034);
  for(const side of [-1,1])repeater(side,x+side*.028,h-.131,t,size,ht);
  box(steel,x,h+.093,t,.051,.037,size+.155);
 }
}
