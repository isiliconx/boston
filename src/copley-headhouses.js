import * as T from 'three';

export function copleyHeadhouses({plan,halls,box,quad,beam,metal,sign,root,add,palette}){
 const {glass,granite,white,steel}=palette;
 const enamel=metal('Copley · blue-black painted cast iron',0x192026,.29,.035,{metalness:.58});
 const polished=metal('Copley · worn cast iron moulding',0x394550,.31,.05,{metalness:.52});
 const frame=metal('Copley · deep charcoal structural steel',0x1b262a,.36,.035,{metalness:.48});
 const edge=metal('Copley · brushed roof flashing',0x80948e,.31,.025,{metalness:.58});
 const plinth=metal('Copley · dark granite plinth',0x595752,.77,.025);
 const lightGlass=metal('Copley · pale blue laminated glass',0xa8c8c9,.19,.035,
  {side:T.DoubleSide,transparent:true,opacity:.33,depthWrite:false});
 const latticeGlass=metal('Copley · cast-iron window glass',0xb7c4bb,.32,.017,
  {side:T.DoubleSide,transparent:true,opacity:.15,depthWrite:false});
 const transom=metal('Copley · dark translucent canopy transom',0x6c7773,.38,.035,
  {side:T.DoubleSide,transparent:true,opacity:.68,depthWrite:false});
 const red=metal('Copley · red alarm cap',0x871b21,.34,.22);
 function axis(a,[u,v]){
  const theta=-Math.atan2(v,u),at=(d,l,y)=>[a[0]+d*u-l*v,y,a[1]+d*v+l*u];
  const cub=(m,d,l,y,len,wide,height,group=root)=>{
   const [x,,z]=at(d,l,y);return box(m,x,y,z,len,height,wide,theta,group);
  };
  return {at,cub,yaw:Math.atan2(u,v),u,v};
 }
 const arch=(l,r,H)=>H+.465*(1-(l/r)**2);
 const font=(line)=>sign('COPLEY',false,line);
 const streetSigns={east:font('GREEN LINE - PARK ST & NORTH'),west:font('TO BOSTON COLLEGE, CLEVELAND CIRCLE, RIVERSIDE & HEATH ST')};
 function plate(f,d,l,Y,w,side,mat){
  const [x,,z]=f.at(d,l,Y),yaw=f.yaw+side;
  add(new T.PlaneGeometry(w,.38).rotateY(yaw).translate(x,Y,z),mat);
 }
 function spline(t,d,l,Y,R,S,mirror=1,at){
  const a=t*Math.PI*1.8,r=R*(.17+.83*t);
  return at(d+Math.cos(a)*r,Y+mirror*Math.sin(a)*r*S,l);
 }
 const scroll=(map,m,d,l,y,r,aspect=1,mir=1,radius=.018)=>{
  const fn=(t)=>spline(t,d,l,y,r,aspect,mir,(a,b,c)=>map(a,c,b));
  for(let i=0;i<12;i++)beam(m,fn(i/12),fn((i+1)/12),radius);
 };
 function finial(f,d,l,Y,S){
  f.cub(enamel,d,l,Y+.035*S,.29*S,.29*S,.07*S);
  f.cub(polished,d,l,Y+.115*S,.21*S,.21*S,.09*S);
  f.cub(enamel,d,l,Y+.24*S,.128*S,.122*S,.22*S);
  f.cub(polished,d,l,Y+.352*S,.225*S,.216*S,.071*S);
  f.cub(enamel,d,l,Y+.428*S,.162*S,.163*S,.084*S);
  for(const j of [-1,1])scroll(f.at,enamel,d+j*.123*S,l,Y+.235*S,.091*S,1.6,j,.014*S);
 }
 function historic(p){
  const f=axis(p.b,[p.u,p.v]),Y=p.h1,W=p.width*.5+.126,D=4.19,B=2.43;
  for(const side of [-1,1]){
   f.cub(granite,-2.22,side*W,Y+.109,4.37,.32,.25);
   f.cub(enamel,-2.23,side*W,Y+.34,4.24,.118,.29);
   for(const y of [.49,.68,1.10,2.42,2.56,2.64,2.73])f.cub(y===2.56||y===.68?polished:enamel,-2.22,side*W,Y+y,4.31,.085,y===2.64?.125:.050);
   f.cub(latticeGlass,-2.30,side*(W-.035),Y+1.41,3.79,.018,1.72);
   for(let panel=0;panel<7;panel++){
    const d=-.40-panel*.55;
    f.cub(enamel,d,side*W,Y+1.473,.048,.090,2.21);
    f.cub(polished,d+.17,side*W,Y+1.48,.018,.072,1.50);
    f.cub(polished,d+.30,side*W,Y+1.48,.018,.072,1.50);
    for(const y of [.98,1.23,1.51,1.80,2.11])f.cub(enamel,d+.23,side*W,Y+y,.43,.040,.016);
    for(const y of [.60,.96,2.24])for(const m of [-1,1])
     scroll(f.at,enamel,d+.228+m*.05,side*(W+.028),Y+y,.091,1.17,m,.012);
   }
   for(const d of [-4.17,-.22]){
    f.cub(enamel,d,side*W,Y+1.43,.222,.22,2.58);
    f.cub(polished,d,side*W,Y+2.72,.298,.246,.11);
    for(const y of [.56,2.18])for(const m of [-1,1])
     scroll(f.at,polished,d+m*.044,side*(W+.118),Y+y,.085,1.73,m,.015);
    finial(f,d,side*W,Y+2.76,1);
   }
   for(const d of [-3.62,-2.78,-1.86,-.84])finial(f,d,side*W,Y+2.74,.54);
   // Tall side panels belong under the rectangular pavilion, not in the stair mouth.
   plate(f,-2.21,side*(W+.067),Y+2.54,2.06,-side*Math.PI*.5,streetSigns.east);
   for(const l of [side*.89,side*.94])scroll(f.at,enamel,-.13,l,Y+2.29,.24,1.13,side,.031);
  }
  f.cub(enamel,-2.21,0,Y+2.688,4.24,W*2+.18,.086);
  f.cub(enamel,-.13,0,Y+2.19,.14,W*2,.071);
  const R=W+.23,n=14;
  for(let i=0;i<n;i++){
   const a=-R+2*R*i/n,b=-R+2*R*(i+1)/n,h1=Y+arch(a,R,B),h2=Y+arch(b,R,B);
   quad(enamel,f.at(-.47,a,h1),f.at(.52,a,h1-.058),f.at(.52,b,h2-.058),f.at(-.47,b,h2));
   for(const [D,dy,m,r] of [[.51,-.047,polished,.036],[.53,-.171,enamel,.041],[-.44,.012,enamel,.025]]){
    beam(m,f.at(D,a,h1+dy),f.at(D,b,h2+dy),r);
   }
   quad(transom,f.at(-.105,a,Y+2.21),f.at(-.105,b,Y+2.21),f.at(-.105,b,h2-.135),f.at(-.105,a,h1-.135));
   if(i%2===0)beam(enamel,f.at(-.114,a,Y+2.21),f.at(-.114,a,h1-.09),.018);
   beam(enamel,f.at(-.42,a,h1-.053),f.at(.49,a,h1-.112),.019);
  }
  finial(f,.54,0,Y+arch(0,R,B)-.018,.81);
  for(const l of [-R,R])finial(f,.51,l,Y+B-.08,.60);
 }
 function modern(p,isWest){
  const extra=isWest?2.58:1.44,w=p.width+extra,W=w*.5+.117,L=isWest?8.7:11.83;
  const q=isWest?[p.b[0]+p.v*extra*.5,p.b[1]-p.u*extra*.5]:p.b;
  const dir=isWest?[p.u,p.v]:[.320,.947];
  const f=axis(q,dir),Y=p.h1;
  const H=isWest?2.91:2.59,back=-L+.22;
  const roofY=d=>Y+H-.041*d;
  for(const s of [-1,1]){
   f.cub(plinth,(back-.11)*.5,s*W,Y+.093,Math.abs(back+.11),.262,.19);
   f.cub(frame,(back-.11)*.5,s*W,Y+1.93,Math.abs(back+.11),.078,.085);
   for(let d=back;d<=.013;d+=Math.abs(back)/4){
    f.cub(frame,d,s*W,Y+1.42,.084,.11,2.84);
    f.cub(edge,d+.073,s*W,Y+1.38,.028,.118,2.64);
    f.cub(frame,d,s*W,roofY(d)-.07,.252,.158,.168);
   }
   f.cub(glass,(back-.11)*.5,s*W,Y+1.08,Math.abs(back+.11),.020,1.99);
   for(let i=0;i<4;i++){
    const a=back+i*L/4,b=Math.min(.14,a+L/4);
    quad(glass,f.at(a,s*W,Y+1.962),f.at(b,s*W,Y+1.962),f.at(b,s*W,roofY(b)-.151),f.at(a,s*W,roofY(a)-.151));
   }
  }
  for(const l of [-W,-W*.50,0,W*.50,W]){
   beam(frame,f.at(back-.12,l,roofY(back-.12)-.03),f.at(.94,l,roofY(.94)-.034),.061);
  }
  for(let i=0;i<4;i++){
   const a=-W-.27+(2*W+.54)*i/4,b=a+(2*W+.54)/4;
   quad(lightGlass,f.at(back-.25,a,roofY(back-.25)+.055),f.at(.92,a,roofY(.92)+.055),f.at(.92,b,roofY(.92)+.055),f.at(back-.25,b,roofY(back-.25)+.055));
   beam(edge,f.at(.92,a,roofY(.92)+.049),f.at(.92,b,roofY(.92)+.049),.020);
  }
  f.cub(frame,.005,0,Y+2.11,.162,2*W,.16);
  plate(f,.089,0,Y+2.338,Math.min(w-.66,2.14),0,streetSigns.west);
  f.cub(red,.09,W-.09,Y+2.413,.092,.112,.091);
  for(const l of [-W+.18,W-.18])f.cub(steel,-.022,l,Y+1.05,.029,.048,2.06);
  // Outward stainless leaves are physically parked against the outer faces.
  for(const l of [-W+.069,W-.069]){
   f.cub(glass,.41,l,Y+1.14,.796,.032,1.65);
   for(const d of [.056,.819])f.cub(steel,d,l,Y+1.018,.058,.065,2.03);
   for(const y of [.091,.30,1.079,2.046])f.cub(steel,.42,l,Y+y,.79,.071,y===.30?.17:.053);
  }
  f.cub(white,-.97,0,roofY(-.97)-.14,.81,.079,.052);
 }
 for(const id of ['bpl','church','east']){
  const p=[...halls].reverse().find(v=>v.door===id&&v.kind==='stairs');
  if(!p)continue;
  if(id==='bpl')historic(p);else modern(p,id==='church');
 }
 const lifts=[];
 for(const p of plan.lifts){
  const f=axis(p.a,[p.u,p.v]),Y=p.hi,D=p.dn,W=p.width*.5+.058,H=3.43;
  for(const l of [-W,W]){
   f.cub(plinth,D*.5,l,Y+.073,D+.32,.204,.145);
   for(const d of [-.099,D+.099]){
    f.cub(frame,d,l,Y+H*.5,.119,.111,H);
    f.cub(frame,d+.112,l,Y+H*.5,.058,.066,H+.092);
   }
   for(const [y,h] of [[.16,.11],[1.97,.131],[3.28,.111]])f.cub(frame,D*.5,l,Y+y,D+.34,.112,h);
   f.cub(glass,D*.5,l,Y+1.028,D+.05,.022,1.73);
   f.cub(lightGlass,D*.5,l,Y+2.647,D+.05,.029,1.13);
   plate(f,D*.50,l+Math.sign(l)*.075,Y+1.91,D-.05,Math.sign(l)*Math.PI*.5,p.facility===976?streetSigns.east:streetSigns.west);
  }
  f.cub(frame,D*.5,0,Y+H,D+.29,2*W+.24,.113);
  f.cub(glass,-.08,0,Y+1.037,.022,2*W-.11,1.78);
  f.cub(lightGlass,-.08,0,Y+2.63,.024,2*W-.11,1.15);
  f.cub(frame,D+.05,0,Y+2.081,.08,2*W+.10,.105);
  for(const l of [-.71,0,.71])f.cub(frame,D+.49,l,Y+2.405,.99,.073,.096);
  f.cub(lightGlass,D+.49,0,Y+2.469,.97,1.76,.030);
  f.cub(white,D+.12,.52,Y+2.122,.09,.452,.043);
  plate(f,D+.103,0,Y+2.25,D-.17,0,p.facility===976?streetSigns.east:streetSigns.west);
  // Landings are open only when the car is on that level and its doors are released.
  function gate(y,d){
   const panels=[];
   for(const side of [-1,1]){
    const g=new T.Group();root.add(g);
    f.cub(steel,d,side*.388,y+.981,.05,.767,1.962,g);
    f.cub(frame,d+.029,side*.395,y+1.173,.016,.118,.83,g);
    panels.push([g,side]);
   }
   return [y,panels];
  }
  const gates=[gate(Y,D+.03),gate(p.h0,-.03)];lifts.push({p,f,gates});
 }
 return state=>{
  for(const {p,f,gates} of lifts){
   const lift=state?.lifts?.get(p.id),height=lift?.y??p.h0;
   for(const [y,panels] of gates){
    const opening=(lift?.open??true)&&Math.abs(y-height)<.026?.745:0;
    for(const [g,s] of panels){g.position.x=-f.v*opening*s;g.position.z=f.u*opening*s;}
   }
  }
 };
}
