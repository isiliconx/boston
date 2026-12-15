import * as T from 'three';
import {doors} from './kendall-layout.js';

// Built-condition references: CRA 2026 outbound opening; NADAAA Kendall/MIT
// Gateway; Wikimedia Commons streetside photographs (Oct 2026 north, July
// 2026 south, 2023 east). Approximate construction geometry, no photo textures.
// All coordinates are site-local metres (X east along Main, Z toward campus).
export function addKendallHeadhouses({root,plan,kit,quality='medium'}){
 const {box,rod,plate,label,mat}=kit,solid=[];
 const dark=mat('325 Main • charcoal anodized aluminum',0x353637,.48,{metalness:.39});
 const dark2=mat('Kendall • graphite edge trim',0x222a30,.44,{metalness:.48});
 const warm=mat('325 Main • warm buff soffit',0xb8a893,.73);
 const plank=mat('325 Main • cedar ribbon highlights',0xb6a38c,.74);
 const grout=mat('325 Main • bronze rib shadow',0x756e60,.74);
 const granite=mat('Kendall • pale stippled granite',0x9c9387,.82);
 const gray=mat('Kendall • rubbed green-grey granite',0x666d68,.74);
 const stainless=mat('Kendall Gateway • polished stainless steel',0xaaaeb1,.27,{metalness:.72});
 const silver=mat('Kendall Gateway • composite silver shell',0xd0d3d1,.38,{metalness:.44});
 const foil=mat('Kendall Gateway • pale underside',0xc1c8cb,.34,{metalness:.44,emissive:0x5e676b,emissiveIntensity:.19});
 const stairMetal=mat('Kendall Gateway • folded slate-blue panels',0x393f4e,.53,{metalness:.38,side:T.DoubleSide});
 const glass=mat('Kendall • slightly blue low-iron laminated glazing',0xbdced0,.19,{metalness:.14,transparent:true,opacity:.20,side:T.DoubleSide,depthWrite:false});
 const northGlass=mat('325 Main • neutral pavilion glazing',0xa2b7b9,.20,{metalness:.14,transparent:true,opacity:.18,side:T.DoubleSide,depthWrite:false});
 const lamp=mat('Kendall • warm LED line',0xfff1dc,.39,{emissive:0xffe3c3,emissiveIntensity:.81});
 const red=mat('Kendall • Red Line enamel strip',0xc92636,.56);
 const soil=mat('325 Main • planter mulch',0x494137,.96);
 const pot=mat('Kendall • dark powder-coated planters',0x3b4142,.83);
 const shrub=[0x687641,0x778651,0x57673a,0x8b9056].map((c,i)=>mat('Kendall • foliage '+i,c,.88));
 const leafGeo=new T.IcosahedronGeometry(1,1),leafForms=shrub.map(()=>[]);
 const vent=mat('Kendall • trench slots',0x414348,.77,{metalness:.40});
 const clear=.001, h=(x,z)=>plan.worldY(x,z);
 const put=(name,x,base,z,w,height,depth,m,yaw)=>box(name,x,base+height*.5,z,w,height,depth,m,yaw);
 const fit=(a,b,t)=>a+(b-a)*t;
 const edge=(name,x0,z0,x1,z1,y,w,height,m)=>box(name,(x0+x1)*.5,y,(z0+z1)*.5,Math.hypot(x0-x1,z0-z1),height,w,m,-Math.atan2(z1-z0,x1-x0));
 const boundary=(name,x,z,w,d,y,hh)=>{
  solid.push({name,x0:x-w*.5,x1:x+w*.5,z0:z-d*.5,z1:z+d*.5,y,h:hh});
 };
 // Custom triangular surfaces in the same single scene as the actual city and stairs.
 function panel(name,coords,material){
  const geo=new T.BufferGeometry(),p=coords.flat(),tri=[];
  for(let j=1;j<coords.length-1;j++)tri.push(0,j+1,j);
  geo.setIndex(tri);geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(coords.flatMap(([x,y,z],i)=>[i===0||i===3?0:1,i<2?0:1]),2));
  geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,material);mesh.name=name;mesh.receiveShadow=true;root.add(mesh);return mesh;
 }
 const ticks=quality==='low'?8:17;
 function sprigBed(name,x,z,w,d,e,vol=.44){
  put(name,x,e,z,w,.47,d,pot);box(name+' inset soil',x,e+.467,z,w-.067,.024,d-.065,soil);
  const n=Math.ceil((w*d)*8);for(let i=0;i<n;i++){
   const u=(((i*0.61803399)%1)-.5)*(w-.18),v=(((i*0.3819663+.13)%1)-.5)*(d-.14);
   const s=.13+((i*37)%10)*.011;
   const plant=new T.Object3D();
   plant.scale.set(s*(1.22+(i%3)*.23),vol*(.42+(i%5)*.09),s*1.03);
   plant.position.set(x+u,e+.50+((i*13)%7)*.023,z+v);plant.rotation.set((i%9)*.42,i*.73,i*.12);
   plant.updateMatrix();leafForms[i%4].push(plant.matrix);
  }
 }
 const Alewife=label('KENDALL / MIT',{bgcolor:'#f6f4ee',color:'#252528',subtitle:'RED LINE · ALEWIFE'});
 const southbound=label('KENDALL / MIT',{bgcolor:'#f8f6f0',color:'#26282a',subtitle:'RED LINE · ASHMONT / BRAINTREE'});
 const oldNorth=label('KENDALL',{bgcolor:'#f1e9dd',color:'#292927',subtitle:'OUTBOUND TO ALEWIFE'});
 const oldSouth=label('KENDALL',{bgcolor:'#f3ede4',color:'#272a29',subtitle:'INBOUND TO ASHMONT / BRAINTREE'});
 const TWhite=mat('MBTA marker • white enamel',0xf5f4ed,.47,{emissive:0xf3f1e6,emissiveIntensity:.15});
 const TBlack=mat('MBTA marker • black lettering',0x232629,.63);
 const circle=new T.CircleGeometry(1,32);
 function roundel(name,x,y,z,r,front=1){
  const p=new T.Mesh(circle,TWhite);p.name=name;p.scale.set(r,r,1);p.position.set(x,y,z);p.rotation.y=ix(front);root.add(p);
  box(name+' T stem',x,y-r*.088,z+front*.013,r*.266,r*.79,.019,TBlack);
  box(name+' T bar',x,y+r*.31,z+front*.013,r*1.12,r*.254,.019,TBlack);
 }
 const up=label('UP PORCH',{bgcolor:'#333a3a',color:'#fff8ed',subtitle:'PUBLIC ROOF TERRACE'});
 const ix=(side)=>side>0?0:Math.PI;
 const zFace=(front,z,offset=.060)=>z+front*offset;
 function marker(name,x,z,y,width,depth,front,material){
  box(name+' blade',x,y,z,width,.39,depth,dark2);
  box(name+' Red Line strip',x,y+.207,z,width,.053,depth+.005,red);
  for(const f of [-1,1])plate(name+' enamel sign',x,y,zFace(f,z,depth*.5+clear),width-.055,.347,material,ix(f));
 }
 // 2026 north pavilion: broad light-colored UP Porch edge, canted charcoal
 // pilasters, dark glazing and an open leaf at each real stair head.
 {
  const x0=-10.64,x1=2.44,z0=-35.13,z1=-15.69,w=x1-x0,length=z1-z0,xc=(x0+x1)*.5,zc=(z0+z1)*.5;
  const roof=h(xc,zc)+3.88,y0=roof-.235;
  box('325 Main continuous cap',xc,y0+.40,zc,w+.31,.65,length+.35,warm);
  box('325 Main dark recessed ceiling',xc,y0-.072,zc,w+.17,.145,length+.22,dark2);
  box('325 Main coping',xc,y0+.753,zc,w+.39,.059,length+.38,stainless);
  for(let i=0;i<ticks;i++){
   const y=y0+.09+i*(.60/ticks);
   for(const z of [z0-.195,z1+.195])box('325 Main horizontal cladding rib',xc,y,z,w+.33,.012,.030,i%4===0?grout:plank);
   for(const x of [x0-.169,x1+.169])box('325 Main horizontal cladding rib',x,y,zc,.028,.012,length+.37,i%4===0?grout:plank);
  }
  // Tube facade frames are interrupted for both main stairs, two lifts and
  // the open pavilion connections. No rendered glass across these gaps.
  const glassWall=(name,x,z,len,alongX)=>{
   const ground=h(x,z),bottom=ground+.24,top=y0-.39;
   put(name+' plinth',x,ground-.045,z,alongX?len:.25,.261,alongX?.25:len,granite);
   box(name+' glass',x,(bottom+top)*.5,z,alongX?len:.027,top-bottom,alongX?.027:len,northGlass);
   boundary(name,x,z,alongX?len:.12,alongX?.12:len,ground,top-ground);
   for(let i=0,n=Math.ceil(len/1.48);i<=n;i++){
    const d=(i/n-.5)*len,p=x+(alongX?d:0),q=z+(alongX?0:d);
    box(name+' mullion',p,(bottom+top)*.5,q,.057,top-bottom+.042,.057,dark2);
   }
   for(const y of [bottom,top])box(name+' continuous trim',x,y,z,alongX?len:.069,.061,alongX?.069:len,dark2);
  };
  for(const [key,f,z]of [['nm',1,z1],['nh',-1,z0]]){
   const d=doors[key],gap=key==='nm'?1.80:2.12;
   const westEnd=d.x-gap,westStart=x0+.25;
   // Elevator 777 opens directly into the south apron; the glass line
   // stops at its jamb on each side rather than crossing the lift mouth.
   if(key==='nm'){
    const l=plan.lifts.find(v=>v.id===777);
    if(l){
     const lo=l.x-(l.width*.5+.24),hi=l.x+(l.width*.5+.24);
     for(const [start,end] of [[westStart,lo],[hi,westEnd]])if(end-start>.16)glassWall('777 station frontage',(start+end)*.5,z,end-start,true);
    }else if(westEnd>westStart+.15)glassWall(key+' west leaf',(westStart+westEnd)*.5,z,westEnd-westStart,true);
   }else if(westEnd>westStart+.15)glassWall(key+' west leaf',(westStart+westEnd)*.5,z,westEnd-westStart,true);
   if(x1-.19>d.x+gap)glassWall(key+' east leaf',(d.x+gap+x1-.19)*.5,z,x1-.19-d.x-gap,true);
   marker(key+' platform direction',d.x,z+f*.148,y0-.59,3.82,.107,f,Alewife);
   for(const i of [-1,1]){
    const x=d.x+i*(gap-.08),base=h(x,z);
    put('Thin open north door frame',x,base,z,.078,y0-.52-base,.16,dark);
    box('North door pull bar',x+i*.095,base+1.07,z+f*.185,.030,.26,.038,stainless);
   }
  }
  // The adjoining store side and east pavilion wall have a long charcoal
  // rhythm. Panels end well before the walk to 777, 866 and escalator 362.
  for(const [x,a,b] of [[x0,-29.82,-21.35],[x1,-32.02,-19.22]]){
   glassWall('Side curtain wall',x,(a+b)*.5,b-a,false);
  }
  for(const [x,z,tilt] of [[x0+.24,z0+.53,.31],[x1-.24,z0+.67,-.34],[x1-.24,z1-.53,-.33],[x0+.24,z1-.51,.28],[x1-.24,-25.51,-.32]]){
   const base=h(x,z);
   put('Canted pier granite footing',x,base-.04,z,.69,.27,.72,granite);
   const yB=base+.21,top=y0-.12,xb=x+tilt;
   panel('Canted pier outside',[[x-.31,yB,z-.32],[x+.31,yB,z-.32],[xb+.31,top,z-.32],[xb-.31,top,z-.32]],dark);
   panel('Canted pier inside',[[x+.31,yB,z+.32],[x-.31,yB,z+.32],[xb-.31,top,z+.32],[xb+.31,top,z+.32]],dark);
   panel('Canted pier left',[[x-.31,yB,z+.32],[x-.31,yB,z-.32],[xb-.31,top,z-.32],[xb-.31,top,z+.32]],dark);
   panel('Canted pier right',[[x+.31,yB,z-.32],[x+.31,yB,z+.32],[xb+.31,top,z+.32],[xb+.31,top,z-.32]],dark);
   boundary('Canted pier',x,z,.65,.65,base,top-base);
  }
  for(const x of [-7.40,-1.15,.61])box('Pavilion recessed line',x,y0-.16,zc,.043,.021,length-.6,lamp);
  // Roof terrace planting reads against the skyline, not as a second floor.
  const yr=y0+.79;
  for(const z of [z0-.057,z1+.058])for(let x=x0+.21;x<x1;x+=.24)put('UP Porch closely spaced black baluster',x,yr,z,.021,1.075,.025,dark2);
  for(const x of [x0-.05,x1+.05])for(let z=z0+.23;z<z1;z+=.24)put('UP Porch closely spaced black baluster',x,yr,z,.021,1.075,.025,dark2);
  for(const z of [z0-.057,z1+.058])box('UP Porch north/south top rail',xc,yr+1.073,z,w+.19,.044,.047,dark2);
  for(const x of [x0-.05,x1+.05])box('UP Porch side top rail',x,yr+1.073,zc,.047,.044,length+.19,dark2);
  sprigBed('UP Porch planted screen',-6.6,-17.82,5.67,1.05,yr,.46);
  sprigBed('UP Porch planted screen',.67,-27.10,1.48,4.32,yr,.57);
  plate('UP Porch identification',-8.03,y0+.48,z1+.213,1.73,.47,up,0);
  roundel('North street T marker',1.82,y0+.24,z1+.224,.273);
 }
 // South gateway: one thin composite canopy over three independent
 // circulation elements, not a glazed station-sized block.
 {
  const span=[[11.82,-7.4,7.9],[19.40,-8.3,9.0],[37.30,-8.0,7.65],[50.10,-7.01,6.55]];
  const y=h(0,23)+7.62;
  const p=(a,q,top)=>[fit(a[1],a[2],q),top,a[0]];
  for(let i=0;i<span.length-1;i++){
   const a=span[i],b=span[i+1];
   panel('NADAAA brushed reflective soffit',[p(a,0,y),p(b,0,y),p(b,1,y),p(a,1,y)],foil);
   panel('NADAAA low pitched shell top',[p(a,0,y+.136),p(a,1,y+.136),p(b,1,y+.136),p(b,0,y+.136)],silver);
   for(const q of [0,1])edge('NADAAA perimeter return',p(a,q,y)[0],a[0],p(b,q,y)[0],b[0],y+.067,.073,.163,silver);
  }
  for(const a of [span[0],span.at(-1)])edge('NADAAA shell lead and tail',a[1],a[0],a[2],a[0],y+.067,.071,.155,silver);
  for(let z=12.4,i=0;z<49.4;z+=.67,i++){
   const j=span.findIndex(s=>s[0]>=z),a=span[j-1],b=span[j],t=(z-a[0])/(b[0]-a[0]),x0=fit(a[1],b[1],t),x1=fit(a[2],b[2],t);
   box('East-west soffit striation',(x0+x1)*.5,y-.014,z,x1-x0-.24,.021,.023,i%4===1?lamp:stainless);
  }
  for(const [x,z,r] of [[-6.93,13.4,.074],[7.21,14.04,.081],[-7.01,20.25,.062],[4.45,21.47,.068],[-5.34,27.56,.073],[7.32,29.64,.068],[6.72,37.06,.068],[-6.8,40.22,.077],[5.65,44.1,.072],[-7.02,47.48,.068],[4.8,48.08,.070]]){
   const ground=h(x,z);
   rod('NADAAA slim stainless column',x,ground+.012,z,x,y-.008,z,r,stainless);
   put('Column street escutcheon',x,ground-.013,z,r*3.2,.032,r*3.2,stainless);
   boundary('NADAAA canopy column',x,z,r*2,r*2,ground,y-ground);
  }
  function angledStair(key,front,usableWidth,runDepth,roofTilt){
   const d=doors[key],z=d.z,b=z-front*runDepth,x=d.x,base=h(x,z),top=base+2.62,top2=top+roofTilt,span=usableWidth+.44;
   for(const side of [-1,1]){
    const xx=x+side*span*.5,bb=xx+side*.41;
    const shoulder=base+.63,shoulderFar=base+1.72;
    panel('NADAAA angular stair base',[[xx,base-.07,z],[bb,base-.30,b],[bb,shoulderFar,b],[xx,shoulder,z]],stairMetal);
    panel('NADAAA angled transparent stair flank',[[xx,shoulder,z],[bb,shoulderFar,b],[bb,top2,b],[xx,top,z]],glass);
    rod('NADAAA diagonal standing seam',xx,shoulder,z,bb,shoulderFar,b,.023,stainless);
    rod('Stair inclined outer steel mullion',xx,base+.46,z,xx,top,z,.044,stainless);
    rod('Stair inclined inner steel mullion',bb,base+.98,b,bb,top2,b,.044,stainless);
    rod('Stair brushed handrail',xx-side*.035,base+.89,z,bb-side*.035,base-.19,b,.028,stainless);
    rod('Stair shoulder seam',xx,top,z,bb,top2,b,.039,stainless);
    for(let i=1;i<4;i++){const f=i/4, px=fit(xx,bb,f),pz=fit(z,b,f);rod('Stair slender framing',px,fit(base+.46,base+1.02,f),pz,px,fit(top,top2,f),pz,.021,stainless);}
    for(let i=0;i<runDepth;i+=.30){const f=i/runDepth,px=fit(xx,bb,f),pz=fit(z,b,f),ground=h(px,pz);
     boundary('Stair flanks',px,pz,.134,.434,ground,2.63);}
   }
   panel('Canting entrance glass canopy',[[x-span*.5,top,z],[x+span*.5,top,z],[x+span*.5+.41,top2,b],[x-span*.5-.41,top2,b]],glass);
   box('Kendall entrance lintel',x,top-.11,z,span+.064,.18,.123,stainless);
   marker(key+' street direction',x,z+front*.071,top-.32,span,.081,front,southbound);
  }
  angledStair('sm',-1,3.41,6.34,.70);
  angledStair('sc',1,2.38,5.27,.28);
  sprigBed('South entrance planter',-5.45,16.86,1.04,1.12,h(-5.45,16.86),.66);
  sprigBed('South plaza planter',6.01,16.12,1.30,1.10,h(6.01,16.12),.57);
  boundary('South plaza planter',6.01,16.12,1.30,1.10,h(6.01,16.12),.65);
  boundary('South entrance planter',-5.45,16.86,1.04,1.12,h(-5.45,16.86),.65);
 }
 // The four lift towers use the same shaft/door footprint as the movement
 // model, and each front remains open for the rendered sliding cab doors.
 for(const l of plan.lifts??[]){
  const {x,z,width,depth,hi,id,face}=l,foot=hi-.076,t=hi+2.94,f=face||1;
  const w=width+.27,d=depth+.22;
  const markerHeight=hi+2.52;
  for(const side of [-1,1]){
   const xx=x+side*w*.5;
   box('Glass lift tower side',xx,(foot+t)*.5,z,.024,t-foot,d,glass);
   boundary('Glass lift tower side',xx,z,.105,d,foot,t-foot);
   for(const s of [-1,1])put('Lift frame corner',xx,foot,z+s*d*.5,.073,t-foot,.073,stainless);
   box('Lift side glazing transom',xx,hi+1.48,z,.057,.042,d,stainless);
  }
  box('Lift rear glazing',x,(foot+t)*.5,z-f*d*.5,w,t-foot,.025,glass);
  boundary('Lift rear glazing',x,z-f*d*.5,w,.105,foot,t-foot);
  box('Lift tower sheet cap',x,t,z,w+.095,.080,d+.085,stainless);
  box('Lift T fascia',x,markerHeight,z+f*d*.5,w,.372,.068,dark2);
  roundel('Lift transit marker '+id,x,markerHeight,z+f*(d*.5+.037),.172,f);
  if(id===777||id===866)roundel('Side-facing lift transit marker '+id,x,markerHeight,z-f*(d*.5+.012),.167,-f);
  box('Lift threshold LED',x,t-.14,z+f*(d*.5-.055),w-.15,.017,.044,lamp);
 }
 // Smaller older Broadway-side street stairs. Preserve the curb-facing
 // low stone walls and the distinct sign supports, rather than duplicating
 // the modern headhouses.
 for(const [key,color,sign,front]of [['ne',granite,oldNorth,1],['se',gray,oldSouth,-1]]){
  const d=doors[key],hole=plan.holes.find(a=>a.name===key+'-stairs');
  if(!hole)continue;
  const a=hole.z0,b=hole.z1,center=(a+b)*.5,len=b-a,base=h(d.x,d.z);
  const half=(hole.x1-hole.x0)*.50+.105;
  for(const j of [-1,1]){
   const x=d.x+j*half,y=h(x,center);
   put('Broadway low cut granite wing',x,y-.31,center,.265,1.18,len+.089,color);
   box('Broadway capstone joint',x,y+.877,center,.305,.077,len+.16,stainless);
   boundary('Broadway stone retaining wing',x,center,.265,len+.089,y-.31,1.18);
   rod('Broadway brushed handrail',x-j*.147,base+.686,d.z-front*.07,x-j*.147,base-.54,d.z-front*2.75,.028,stainless);
  }
  // Back wall is visible and solid. Opening at d.z is kept clear.
  const tail=front>0?a:b, yB=h(d.x,tail);
  put('Broadway stair return wall',d.x,yB-.27,tail,half*2.0,.981,.209,color);
  boundary('Broadway stair return wall',d.x,tail,half*2.0,.209,yB-.27,.981);
  const z=d.z-front*.19;
  for(const j of [-1,1]){
   const x=d.x+j*(half+.095),g=h(x,z);
   if(key==='ne')rod('Broadway brushed sign pole',x,g,z,x,g+2.97,z,.064,stainless);
   else {
    put('Old subway black interrupted jamb',x,g,z,.104,2.52,.113,dark);
    for(let i=0;i<5;i++)put('Old subway lattice upright',x+(i-2)*.021,g+2.03,z,.008,.28,.029,dark);
   }
  }
  marker(key+' raised enamel',d.x,z,base+(key==='ne'?2.745:2.378),half*1.90,.132,front,sign);
 }
 for(let i=0;i<leafForms.length;i++){
  const forms=leafForms[i];if(!forms.length)continue;
  const crown=new T.InstancedMesh(leafGeo,shrub[i],forms.length);
  crown.name='Kendall planter crowns';forms.forEach((m,j)=>crown.setMatrixAt(j,m));crown.computeBoundingSphere();root.add(crown);
 }
 return solid;
}
