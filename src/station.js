import * as T from 'three';
import {surface,glow,transparentGlass,random,hash} from './station-materials.js';
import {archPoints,maker} from './station-geometry.js';
import {bench,column,commuter,elevator,kendallBand,lamp,poster,receptacle,signKit,stair} from './station-details.js';
import {stationSpecials,surfaceFeatures} from './station-specials.js';
import {gaugeEnvelope,lineColor,lightRail,platformHalfLength,profile,stationHalfLength} from './station-profiles.js';
export {platformHalfLength,stationHalfLength};

const ds={side:T.DoubleSide}, vertex={...ds,vertexColors:true};
const lineName=route=>route==='Mattapan'?'Mattapan Trolley':route.split('-')[0]+' Line';
const minTrackY=-.56;
const radius=2.135;
const turnMargin=(frame,d,side,route)=>{
  const c=frame.curve;
  if(!c)return 0;
  const coach=lightRail(route)?5.85:route==='Blue'?7.35:route==='Orange'?9.8:10.45;
  const outside=Math.max(0,side*c(d-coach*.47),side*c(d),side*c(d+coach*.47));
  return Math.min(lightRail(route)?1.55:1.34,outside*coach**2*.57);
};
const crossSection=(frame,route,d,primaryOnly=false)=>{
  const crown=Math.max(gaugeEnvelope(route).boreY,5.24);
  const spacing=frame(d).spacing??4.35;
  const le=turnMargin(frame,d,-1,route),ri=turnMargin(frame,d,1,route);
  if(route.startsWith('Green')&&!primaryOnly){
    const left=-spacing-radius-le*.94,right=radius+ri*.94;
    return [archPoints(0,1,crown).map(([x,y])=>[x*((right-left)*.5)+(right+left)*.5,y+(y>0&&y<crown?.17*(1-Math.abs(x)):0)])];
  }
  const profiles=primaryOnly?[0]:[-spacing,0];
  return profiles.map(x=>archPoints(0,radius,crown).map(([a,y])=>[x+a*(a<0?(radius+Math.min(le*.78,x===0&&!primaryOnly?spacing*.5-radius+.08:1.25))/radius:(radius+Math.min(ri*.78,x!==0&&!primaryOnly?spacing*.5-radius+.08:1.25))/radius),y]));
};
function endBulkhead(b,d,left,right,top,mat,route,primaryOnly=false){
  const wall=(xa,xb)=>b.plate(d,[[xa,minTrackY],[xb,minTrackY],[xb,top],[xa,top]],null,mat);
  let x=left;
  for(const arc of crossSection(b.frameAt,route,d,primaryOnly)) {
    wall(x,arc[0][0]);
    const lip=surface('concrete','#696a63',.055,ds);
    for(let i=1;i<arc.length-2;i++){
      const [xa,ya]=arc[i], [xb,yb]=arc[i+1];
      b.plate(d,[[xa,ya],[xb,yb],[xb,top],[xa,top]],null,mat);
      b.plate(d,[[xa,ya],[xb,yb],[xb,yb+.115],[xa,ya+.115]],null,lip);
    }
    x=arc.at(-1)[0];
  }
  wall(x,right);
}
function platformSpecs(frame,d0,edge,side,p,route){
  const width=p.narrow?2.1:p.kind==='tram'?2.65:p.kind==='trolley'?2.32:p.kind==='aquarium'?5.6:4.7;
  const caseWidth=p.kind==='atrium'?6.2:width;
  const island=side<=0&&!p.single;
  const gap=(d,side)=>edge+turnMargin(frame,d,side,route);
  const pos=(a,arr)=>(d,s)=>!arr?(a===0?gap(d,1):gap(d,1)+caseWidth):(a===0 ? -gap(d,-1) : -(s-gap(d,1)));
  const platforms=[];
  if(p.single) {
    if(side<0)platforms.push({side:-1,edge:d=>-gap(d,-1),back:d=>-gap(d,-1)-caseWidth,inside:false});
    else platforms.push({side:1,edge:pos(0,false),back:pos(1,false),inside:false});
  } else {
    if(side>=0){
      platforms.push({side:1,edge:pos(0,false),back:pos(1,false),inside:false});
      platforms.push({side:-1,edge:(d,s)=>-s-gap(d,-1),back:(d,s)=>-s-gap(d,-1)-caseWidth,inside:false,opposite:true});
    }
    if(island)platforms.push({side:-1,edge:pos(0,true),back:pos(1,true),inside:true});
  }
  const spacing=frame(d0).spacing??4.35;
  const walls=(d,s)=>{
    const xs=platforms.flatMap(p=>[p.edge(d,s),p.back(d,s)]);
    return [Math.min(...xs,(p.single?0:-s)-Math.max(2.58,radius+.12+turnMargin(frame,d,-1,route))),Math.max(...xs,2.58,radius+.12+turnMargin(frame,d,1,route))];
  };
  return {platforms,spacing,walls};
}
const lampShade=(x,y,d)=>.78+.22*(.5+.5*Math.cos(d*.72))-.11*Math.max(0,1-y);
const tileDims=tex=>tex==='brick'?{tileU:.84,tileD:1.75}:tex==='smalltile'?{tileU:1.39,tileD:1.39}:{tileU:.69,tileD:1.79};
const railY=route=>Math.max(gaugeEnvelope(route).boreY,5.24);
function lampHousing(b,x,y,d,p,bright){
  lamp(b,x,y,d,p.kind==='glx'?.18:.278,p.kind==='park'?3.45:2.84,{bright,warm:p.kind==='atrium'||p.kind==='historic'});
}
function columnBeam(b,x,y,d,p,bright){
  const metal=surface('steel',p.column,bright);
  const bond=surface('steel','#777971',bright);
  b.box(metal,x,y,d,.45,.24,4.0);
  b.box(bond,x,y+.108,d,.53,.065,4.0);
  b.box(metal,x,y-.108,d,.53,.051,4.0);
}
function smallShelter(b,x,y,d,w,l,p,side,bright,post=true){
  const steel=surface('steel',p.column,bright),alum=surface('steel','#d2d6cb',bright),
    glass=transparentGlass('#97b6ad');
  const h=2.57,z=d;
  b.box(steel,x,y+h,z,w+.27,.145,l+.14);
  b.box(alum,x,y+h+.082,z,w+.36,.055,l+.19);
  b.box(glass,x+side*w*.465,y+(h-.31)*.5+.21,z,.044,h-.32,l-.10);
  for(const f of [-1,1]){
    const dz=f*(l*.5-.055);
    b.box(glass,x,y+(h-.33)*.5+.21,z+dz,w-.12,h-.42,.033);
    b.box(steel,x-side*(w*.5-.035),y+h*.5,z+dz,.074,h,.072);
    b.box(steel,x+side*(w*.5-.035),y+h*.5,z+dz,.074,h,.072);
    b.box(steel,x,y+1.14,z+dz,w,.051,.059);
  }
  for(let f=-1;f<=1;f++)b.box(steel,x+side*(w*.5-.035),y+h*.50,z+f*(l*.5-.055),.071,h,.072);
  for(const a of [0,.27,1.17,h-.03])b.box(alum,x+side*(w*.5-.035),y+a,z,.078,.046,l);
  if(post) bench(b,x+side*w*.17,y,z,side,{modern:true,bright});
  lamp(b,x,y+h-.13,z,.18,Math.min(1.13,l*.5),{bright:false});
}
function largeShelter(b,deck,begin,end,p,ky,bright,y,maxD) {
  const hasRib=p.shelter==='rib',slant=p.shelter==='slant',peak=p.shelter==='peak',taper=p.shelter==='taper';
  const steel=surface('steel',p.column,bright),frameColor=surface('steel','#879397',bright),roof=surface('steel',hasRib?'#8e9a91':'#aeb3ad',bright,ds),
   flashed=surface('steel','#5c6868',bright,ds);
  const ceil=p.roof??4.55;
  const side=deck.side;
  const bounds=(d,s)=>{
    const a=deck.edge(d,s),z=deck.back(d,s),l=Math.abs(a-z), inset=deck.inside?.07:.21;
    const taperAt=taper?1-.2*(Math.abs(d-maxD)/(end-begin)*2)**2:1;
    return [a+side*inset,z-side*(inset+l*(1-taperAt))];
  };
  const setY=(k)=>ceil+(peak?.50*(1-Math.abs(k-.5)*2):slant?.41*(k-.45):hasRib?.31*Math.sin(k*Math.PI):0);
  const pts=Array.from({length:(peak||hasRib)?9:2},(_,i,arr)=>i/((peak||hasRib)?8:1));
  const cr=pts.map(k=>(d,s)=>{const [a,z]=bounds(d,s);return [T.MathUtils.lerp(a,z,k),setY(k)]});
  b.strip(begin,end,cr,roof,{tileU:2.8,tileD:4.8});
  for(const k of [0,1])b.strip(begin,end,[(d,s)=>{const [a,z]=bounds(d,s);return [k?z:a,setY(k)-.17]},cr[k?cr.length-1:0]],flashed);
  if(p.kind==='charles') {
    const glass=transparentGlass('#a2bdb5');
    const screen=(d,s)=>deck.back(d,s)-side*.18;
    b.strip(begin,end,[(d,s)=>[screen(d,s),y+.90],(d,s)=>[screen(d,s),ceil-.25]],glass);
    b.strip(begin,end,[(d,s)=>[screen(d,s),y+.11],(d,s)=>[screen(d,s),y+.90]],flashed);
    for(let d=begin;d<end;d+=1.55)b.box(steel,screen(d,b.frameAt(d).spacing??4.35),y+(ceil-y)*.5,d,.061,ceil-y,.074);
  }
  const center=(d,s)=>(deck.edge(d,s)+deck.back(d,s))*.5;
  for(let d=begin+1.7;d<end-1.1;d+=(p.kind==='glx'?7.6:8.8)){
    const s=b.frameAt(d).spacing??4.35,[a,z]=bounds(d,s),centerX=center(d,s);
    const supports=deck.inside?[centerX]:[centerX+side*Math.min(1.24,Math.abs(z-a)*.32)];
    for(const x of supports)column(b,x,y,d,ceil-.13,p,bright);
    b.rod(frameColor,[a,ceil-.181,d],[z,ceil-.181,d],.101);
    for(let k=0;k<cr.length-1;k++){
      const [x1,y1]=cr[k](d,s),[x2,y2]=cr[k+1](d,s);
      b.rod(steel,[x1,y1-.064,d],[x2,y2-.064,d],.095);
    }
    lampHousing(b,centerX-side*.32,ceil-.24,d+1.1,p,false);
  }
}
function stairwell(b,deck,d,y,p,bright,signs,bounds,kind){
  const s=b.frameAt(d).spacing??4.35;const mid=(deck.edge(d,s)+deck.back(d,s))*.5;
  const wide=Math.abs(deck.back(d,s)-deck.edge(d,s));
  if(wide<2.9)return;
  const side=deck.side;
  let x=mid+side*Math.min(.55,wide*.123);
  const actual=wide>=4.7?1.66:1.42;
  if(kind==='lift'){
    elevator(b,x,y,d,side,bright,p.glass||p.kind==='glx');
    return;
  }
  stair(b,[x-actual*.5,x+actual*.5],y,d,side,p,bright);
  b.box(surface('plain','#353c3d',bright),x,y+2.66,d-.23,actual+.45,.35,.08);
  b.sign(signs.exit,x,y+2.66,d-.181,actual+.41,.313,0);
}
function finishUndergroundHall(b,route,p,stop,begin,end,lo,hi,platforms,walls,hl,roof,kit,y){
  const conc=surface('concrete','#9a988c',.18,vertex);
  const ceilMat=p.kind==='aquarium'?surface('steel','#d9d9d1',.54,vertex):p.kind==='north'||p.kind==='south'?surface('steel','#b7b5a8',.32,vertex):p.kind==='park'?surface('concrete','#585950',.17,vertex):p.kind==='state'?surface('steel','#5e5d54',.15,vertex):conc;
  const tile=surface(p.wallTex??'glaze',p.wall,.27,vertex);
  const skirting=surface('concrete',p.kind==='aquarium'?'#4e6066':'#575a53',.14,vertex);
  const accent=surface(p.wallTex??'glaze',p.kind==='aquarium'?'#2f5267':lineColor(route),.23,vertex);
  const cornice=surface('concrete','#686f69',.15,vertex);
  const left=(d,s)=>walls(d,s)[0]-.04,right=(d,s)=>walls(d,s)[1]+.04;
  const archRise=p.curve?2.17:0;
  const baseRoof=roof-archRise;
  const halfExtends=[lo,hi];
  const isIsland=platforms.some(x=>x.inside);
  const archH=(x,l,r)=>Math.sqrt(Math.max(0,1-((x-(l+r)*.5)/((r-l)*.5))**2))*archRise+baseRoof;
  const pipe=surface('steel',p.kind==='state'?'#a2836e':'#6a645d',.15,ds);
  const cable=surface('plain','#383735',.071,ds);
  const upperY=p.kind==='atrium'?4.69:baseRoof-.41;
  const spans=p.kind==='aquarium'?17:4;
  const roofPts=Array.from({length:spans+1},(_,i)=>(d,s)=>{
    const l=left(d,s),r=right(d,s),x=T.MathUtils.lerp(l,r,i/spans);
    return [x,archH(x,l,r)];
  });
  b.strip(lo,hi,roofPts,ceilMat,{tileU:4.8,tileD:3.87,shade:(x,y,d)=>.76+.24*Math.cos(d*.43)**2});
  for(const f of [-1,1]){
    const x=f===1?right:left;
    const put=(a,z,from,to,mat,opts={})=>b.strip(from,to,[(d,s)=>[x(d,s),a],(d,s)=>[x(d,s),z]],mat,{shade:lampShade,...opts});
    put(minTrackY,y+.12,lo,hi,skirting,{tileU:1.35,tileD:2.06,swapUV:true});
    put(y+.12,upperY,lo,hi,tile,{...tileDims(p.wallTex),swapUV:true});
    put(upperY,baseRoof+.015,lo,hi,conc,{tileU:1.83,tileD:2.9,swapUV:true});
    b.strip(lo,hi,[(d,s)=>[x(d,s)-f*.019,y+.18],(d,s)=>[x(d,s)-f*.019,y+.43]],accent,{swapUV:true,tileU:.55,tileD:1.44,shade:lampShade});
    if(p.kind!=='atrium'){
      const dy=p.kind==='historic'?2.07:p.kind==='kendall'?2.17:2.71;
      b.strip(lo,hi,[(d,s)=>[x(d,s)-f*.021,y+dy],(d,s)=>[x(d,s)-f*.021,y+dy+.145]],accent,{swapUV:true,tileU:.53,tileD:1.8,shade:lampShade});
      b.strip(lo,hi,[(d,s)=>[x(d,s)-f*.064,y+dy+.193],(d,s)=>[x(d,s)-f*.064,y+dy+.248]],cornice,{swapUV:true});
    }
    for(let z=lo+.5;z<hi;z+=2.4){
      const s=b.frameAt(z).spacing??4.35;
      const wx=x(z,s)-f*.12, wy=baseRoof-.224;
      b.box(pipe,wx,wy,z,.097,.075,.135);
    }
    for(const [shift,dy] of [[.145,.21],[.23,.28],[.35,.355]]){
      b.strip(lo,hi,[(d,s)=>[x(d,s)-f*shift,baseRoof-dy],
        (d,s)=>[x(d,s)-f*(shift+.035),baseRoof-dy+.047],
        (d,s)=>[x(d,s)-f*(shift+.061),baseRoof-dy]],pipe,{tileU:.235,tileD:3});
    }
    if((p.kind==='aquarium'||p.kind==='south'||p.feature==='mosaic')&&(f===1||!p.single)) {
      for(let d=begin+7;d<end-5;d+=p.kind==='south'?41:p.kind==='aquarium'?8.5:25){
        let h=p.kind==='aquarium'?1.23:p.kind==='south'?1.80:.59, w=p.kind==='aquarium'?8.12:p.kind==='south'?7.65:2.72;
        b.sign(kit.tileArt,x(d,b.frameAt(d).spacing??4.35)-f*.07,y+1.88,d,w,h,-f*Math.PI*.5);
      }
    }
    for(let d=begin+7.6;d<end-3;d+=11.4){
      const s=b.frameAt(d).spacing??4.35;
      const wx=x(d,s), yBeam=p.kind==='atrium'?4.28:baseRoof-.46;
      if(p.kind==='atrium'&&p.wallTex==='brick'){
        b.box(skirting,wx-f*.30,yBeam+.2,d,.43,.28,3.6);
        b.box(conc,wx-f*.21,(yBeam+roof)*.5,d,.36,roof-yBeam,.49);
      }
      b.box(cable,wx-f*.08,yBeam-.24,d,.09,.18,.135);
      b.box(glow('#e3b86e',.53),wx-f*.135,yBeam-.243,d,.038,.029,.034);
      if(f===1&&!isIsland)columnBeam(b,platforms[0].edge(d,s)+.78,yBeam,d,p,.12);
    }
  }
  b.strip(lo,hi,[(d,s)=>[left(d,s),minTrackY],(d,s)=>[right(d,s),minTrackY]],surface('tar','#5b5549',.057,ds),{tileU:5.9,tileD:3.6});
  // The portals share the exact tunnel aperture; the arch does not cap the tracks.
  for(const e of halfExtends){
    const s=b.frameAt(e).spacing??4.35;
    endBulkhead(b,e,left(e,s),right(e,s),Math.max(roof,railY(route)+.08),conc,route,p.single);
  }
  if(p.kind==='gov') {
    const mid=stop.d+hl*.30, side=platforms[0].side, deck=platforms[0],pAngle=p.single?.4:.7;
    const dark=surface('steel','#68797a',.18),g=transparentGlass('#b6d0cc');
    for(let i=0;i<4;i++){
      const d=mid+i*.90,s=b.frameAt(d).spacing??4.35;
      const x=deck.back(d,s)-side*.18;
      b.box(g,x,y+4.41,d,.045,2.15,.9);
      b.rod(dark,[x,y+3.33,d-.433],[x-side*.21,y+5.55,d-.433],.061);
      b.rod(dark,[x,y+3.33,d-.433],[x,y+3.33,d+.433],.061);
    }
  }
}
function addPlatformDeck(b,route,kind,p,deck,stop,begin,end,y,inside,bright){
  const {side,edge,back}=deck;
  const floor=surface(p.floorTex??'concrete',p.floor,bright,vertex);
  const nose=surface('concrete',inside?'#635e55':'#8b8980',bright*.68,vertex);
  const trackLedge=surface('tar','#4c4842',bright*.36,vertex);
  const alert=surface('tactile',inside?'#e4b834':'#e3b72a',Math.max(.02,bright*.94),vertex);
  const edgeTh=.48;
  const left=(d,s)=>[edge(d,s),y];
  const inset=(d,s)=>[edge(d,s)+side*edgeTh,y];
  const right=(d,s)=>[back(d,s),y];
  const insetBack=(d,s)=>[back(d,s)-side*(deck.inside?edgeTh:.02),y];
  b.strip(begin,end,[inset,insetBack],floor,{tileU:1.41,tileD:1.72,shade:lampShade});
  b.strip(begin,end,[(d,s)=>[edge(d,s)+side*.019,y+.006],(d,s)=>[edge(d,s)+side*edgeTh,y+.006]],alert,{tileU:.49,tileD:.49,shade:lampShade});
  b.strip(begin,end,[(d,s)=>[edge(d,s),y-.02],(d,s)=>[edge(d,s)-side*.012,y-.17]],nose,{tileU:.15,tileD:1.30,shade:lampShade});
  b.strip(begin,end,[(d,s)=>[edge(d,s)+side*.085,minTrackY],(d,s)=>[edge(d,s)+side*.085,y-.14]],trackLedge,{tileU:1.25,tileD:2.3,shade:lampShade});
  if(deck.inside){
    b.strip(begin,end,[(d,s)=>[back(d,s)-side*edgeTh,y+.005],(d,s)=>[back(d,s)-side*.016,y+.005]],alert,{tileU:.49,tileD:.49,shade:lampShade});
    b.strip(begin,end,[(d,s)=>[back(d,s)-side*.085,minTrackY],(d,s)=>[back(d,s),y-.009]],trackLedge,{tileU:1.25,tileD:2.3,shade:lampShade});
  } else if(!inside) {
    b.strip(begin,end,[(d,s)=>[back(d,s),-1.12],(d,s)=>[back(d,s),y]],nose,{tileU:1.3,tileD:1.75,shade:lampShade});
    const guard=surface('steel',p.column,bright*.52), cement=surface('concrete','#91978b',bright*.4,ds);
    if(p.kind!=='charles'){
      b.strip(begin,end,[(d,s)=>[back(d,s),y],(d,s)=>[back(d,s),y+.14]],cement,{tileU:.14,tileD:3.0});
      for(let d=begin+.2;d<end;d+=2.15){
        const x=back(d,b.frameAt(d).spacing??4.35);
        b.box(guard,x,y+.59,d,.047,1.18,.05);
      }
      for(const h of [.26,.66,1.14])b.strip(begin,end,[(d,s)=>[back(d,s),y+h],(d,s)=>[back(d,s),y+h+.032]],guard,{tileU:.08,tileD:2.1});
    }
  }
  for(const d of [begin,end]){
    const s=b.frameAt(d).spacing??4.35,a=edge(d,s),z=back(d,s);
    b.plate(d,[[a,minTrackY],[z,minTrackY],[z,y],[a,y]],null,nose);
  }
  if(p.miniHigh&&!deck.opposite){
    const ct=stop.d+(end-begin)*.23,l=3.6;
    let a=ct-l*.5,dz=ct+l*.5;
    b.strip(a,dz,[(d,s)=>[edge(d,s)+side*.03,y+.56],(d,s)=>[edge(d,s)+side*1.08,y+.56]],floor,{tileU:1.10,tileD:1.6,shade:lampShade});
    for(const ord of [-1,1]){
      const z0=ct+ord*l*.5,z1=z0+ord*2.6;
      const hAt=d=>y+.56*(1-Math.min(1,Math.abs(d-z0)/Math.abs(z1-z0)));
      b.strip(Math.min(z0,z1),Math.max(z0,z1),[(d,s)=>[edge(d,s)+side*.03,hAt(d)],(d,s)=>[edge(d,s)+side*1.08,hAt(d)]],floor,{shade:lampShade});
    }
    b.strip(a,dz,[(d,s)=>[edge(d,s)+side*.025,y+.565],(d,s)=>[edge(d,s)+side*.32,y+.565]],alert,{tileU:.49,tileD:.49,shade:lampShade});
  }
}
function platformFurnish(b,route,stop,headsign,p,deck,begin,end,roof,y,inside,kit,seed,bright,quality){
  const {side,edge,back}=deck,L=end-begin,mid=(begin+end)*.5;
  const rng=random(hash(stop.name+route+String(seed)));
  const meta=surface('steel',p.kind==='historic'?'#426753':'#505b58',bright);
  const benchModern=['aquarium','gov','glx','modern','canopy','north','charles'].includes(p.kind);
  const wall=surface('plain','#1d2828',bright*.3);
  const gxs=(d)=>{const s=b.frameAt(d).spacing??4.35; const a=edge(d,s),z=back(d,s);return [a,z,Math.abs(z-a)];};
  const dims=(d)=>{
    const [a,z,w]=gxs(d);return [a,z,w,(a+z)*.5];
  };
  const hSign=inside?(p.kind==='atrium'?y+2.81:Math.min(roof-.47,y+2.96)):y+2.74;
  const canopyFrac=p.canopy??.63;
  const canBeg=mid-L*canopyFrac*.5,canEnd=mid+L*canopyFrac*.5;
  if(!inside&&p.shelter&&p.shelter!=='none'){
    const [a,z,w,xc]=dims(mid);
    if(p.shelter==='small'&&w>1.43){
      smallShelter(b,xc+side*.18,y,mid,Math.min(1.43,w*.72),Math.min(5.05,L*.32),p,side,bright);
      if(p.kind==='trolley'&&L>28)smallShelter(b,xc,y,mid+L*.28,Math.min(1.43,w*.66),4.1,p,side,bright);
    }else if(p.shelter!=='small'&&w>1.0)largeShelter(b,deck,canBeg,canEnd,p,kit,bright,y,mid);
  }
  if(inside){
    const colY=p.kind==='atrium'?4.45:p.curve?roof-.80:roof;
    const colStep=p.kind==='state'?6.35:p.kind==='aquarium'?12.1:p.kind==='north'?8.40:7.40;
    for(let d=begin+4.1;d<end-1;d+=colStep){
      const [a,z,w,xc]=dims(d);
      if(w<.87)continue;
      const center=deck.inside?xc:a+side*(p.kind==='atrium'?2.18:p.kind==='aquarium'?1.58:.85);
      if(!['aquarium','kendall','atrium','south'].includes(p.kind)||deck.inside&&p.kind==='south')column(b,center,y,d,colY,p,bright);
      if(p.kind==='atrium'&&p.wallTex==='brick'){
        const frame=surface('steel','#756154',.14,ds);
        b.box(frame,center+side*.19,colY-.08,d,.38,.44,colStep-.045);
      }
      
    }
    const lampStep=p.kind==='atrium'?5.1:p.kind==='aquarium'?4.6:5.36;
    if(!['aquarium','kendall','north','south'].includes(p.kind)&&!(p.kind==='atrium'&&p.wallTex!=='brick'))for(let d=begin+1.4;d<end;d+=lampStep){
      const [a,z,w,xc]=dims(d);
      const lampY=p.kind==='atrium'?4.17:p.curve?roof-1.19:roof-.28;
      lampHousing(b,deck.inside?xc:a+side*(w*.475),lampY,d,p,true);
      if(!deck.inside&&w>3.75&&p.kind!=='atrium'&&p.kind!=='historic')
        lamp(b,a+side*w*.77,lampY+.024,d,.15,1.90,{bright:true,warm:p.kind==='historic'});
    }
  }
  for(let d=begin+L*.1;d<end-2.5;d+=Math.min(L*.33,28)){
    const [a,z,w,xc]=dims(d);
    const planeX=deck.inside?a+side*Math.min(.64,w*.35):z-side*(inside?.06:.12);
    const h=inside?y+2.31:y+2.23,g=inside?3.64:Math.min(3.24,L*.32);
    if(!inside||deck.inside){
      b.box(meta,planeX,h,d,.07,.61,g);
      if(!inside){
        for(const m of [-.33,.33])b.box(meta,planeX,y+1.16,d+g*m,.078,2.32,.086);
      }
    }
    b.sign(inside&&p.kind!=='state'&&!deck.inside?kit.plaque:kit.sign,planeX-side*.057,h,d,g-.04,.57,-side*Math.PI*.5);
    if(w>=1.68&&!deck.opposite&&p.feature!=='band'&&p.kind!=='atrium'){
      const cx=z-side*.44;
      if(!deck.inside||w>3.18)bench(b,cx,y,d+2.5,side,{modern:benchModern,bright});
      receptacle(b,cx,y,d+4.3,bright);
    }
    if(w>2.15&&!deck.inside&&d+7.6<end)poster(b,z-side*.094,y+1.54,d+6.1,side,kit,bright);
  }
  for(const d of inside?[begin+L*.24,begin+L*.61,begin+L*.84]:[mid-L*.12,mid+L*.20]){
    const [a,z,w,xc]=dims(d); if(w<2.0)continue;
    const x=xc;
    const wBoard=Math.min(w-.19,3.01);
    if(inside) {
      b.box(wall,x,hSign,d,wBoard,.64,.085);
      for(const hx of [-.7,.7])b.rod(meta,[x+hx,hSign+.31,d],[x+hx,Math.min(roof,hSign+1.1),d],.038);
      for(const face of [-1,1]){
        b.sign(kit.sign,x,hSign+.04,d+face*.051,wBoard-.12,.55,face===1?0:Math.PI);
        b.sign(kit.display,x,hSign-.53,d+face*.063,wBoard*.87,.30,face===1?0:Math.PI);
      }
    }else if(w>2.9){
      b.box(meta,x+side*.42,y+1.31,d,.09,2.63,.10);
      b.sign(kit.display,x+side*.371,y+2.4,d,1.11,.22,-side*Math.PI*.5);
    }
  }
  if(p.stair&&L>42&&!deck.opposite){
    stairwell(b,deck,begin+L*.67,y,p,bright,kit,null,'steps');
    stairwell(b,deck,begin+L*.28,y,p,bright,kit,null,'lift');
  }
  if(p.feature==='band'&&!deck.opposite){
    const [a,z,w,xc]=dims(mid);
    if(w>2.2)kendallBand(b,z-side*.52,y,mid-L*.17,bright);
  }
  const people=quality==='low'?0:Math.min(p.kind==='trolley'?4:15,Math.floor(L/6.7));
  for(let i=0;i<people;i++){
    const z=begin+5+L*.88*((i+.25+rng()*.63)/Math.max(1,people));
    const [a,zz,w,xc]=dims(z);
    if(w<1.68||p.stair&&(Math.abs(z-begin-L*.28)<2.2|| z>begin+L*.65&&z<begin+L*.68+5.8))continue;
    const dEdge=Math.min(w-.71,.77+rng()*Math.min(w*.39,1.26)),xe=a+side*dEdge;
    commuter(b,xe,y,z,i+seed*763,bright*.65,side);
  }
}
export function createStation({route,stop,type,frame,headsign:displayHead='By order of service',direction,quality='high'}) {
  if(!route||!stop?.name||!frame)throw new TypeError('Station requires route, named stop and frame');
  const d=stop.d, inside=type==='tunnel', p=profile(route,stop,type,direction,displayHead);
  const {edge,height:y}=gaugeEnvelope(route);
  const side=stop.side??1, base=frame(d).position.clone();
  const b=maker(frame,base), {platforms,walls}=platformSpecs(b.frameAt,d,edge,side,p,route);
  b.frameAt.curve=frame.curve;
  const hl=platformHalfLength(route,stop),half=stationHalfLength(route,stop);
  const begin=d-hl,end=d+hl;
  const roof=Math.max(p.roof??5.65,inside?railY(route)+.13:0);
  const bright=inside?.17:.045;
  const kit=signKit(route,stop,displayHead,p,frame.path);
  for(const deck of platforms) {
    addPlatformDeck(b,route,type,p,deck,stop,begin,end,y,inside,bright);
    const toward=deck.opposite?frame.path?.stops[0]?.name??displayHead:displayHead;
    const signs=deck.opposite?signKit(route,stop,toward,p):kit;
    platformFurnish(b,route,stop,toward,p,deck,begin,end,roof,y,inside,signs,deck.inside?3:deck.opposite?2:1,bright,quality);
  }
  if(inside){
    finishUndergroundHall(b,route,p,stop,begin,end,d-half,d+half,platforms,walls,hl,roof,kit,y);
    stationSpecials(b,route,p,stop,begin,end,d-half,d+half,roof,y,platforms,walls);
  } else surfaceFeatures(b,route,stop,type,p,platforms,begin,end,y,kit);
  const active=platforms.find(x=>!x.opposite&&x.side===side)??platforms[0];
  const lamps=[];
  if(quality!=='low'){
    for(const offset of inside?[-hl*.64,0,hl*.64]:[-hl*.21,hl*.22]){
      const z=d+offset,s=b.frameAt(z).spacing??4.35;
      const x=active.edge(z,s)+active.side*.32;
      lamps.push(b.light(p.kind==='atrium'?'#fff1d3':'#e1efff',inside?(p.kind==='aquarium'?29.5:p.kind==='kendall'?22.5:23):0,inside?14.5:10.5,x,inside?roof-.55:3.37,z));
    }
  }
  const result=b.finalize();
  result.group.name=`${stop.name} · ${lineName(route)}`;
  result.group.userData.station={name:stop.name,route,type,d,side,direction,half,platformHalfLength:hl,kind:p.kind,
    locationFidelity:p.kind==='old'||p.kind==='tram'||p.kind==='canopy'?'representative':'photo-referenced approximation'};
  result.update=({night=0}={})=>{
    if(!inside)for(const l of lamps)l.intensity=(p.canopy??.31)>0?Math.max(0,night-.36)*24:0;
  };
  return result;
}

export function createTunnel({route,start,end,frame,portalStart=false,portalEnd=false,quality='high'}) {
  if(end<start || !frame)throw new RangeError('Invalid tunnel span');
  const base=frame((start+end)*.5).position.clone(), b=maker(frame,base);
  b.frameAt.curve=frame.curve;
  const green=route.startsWith('Green');
  const crown=railY(route), shell=surface('concrete',green?'#645d50':'#6d7473',.053,vertex);
  const baseConc=surface('concrete','#4c4b43',.072,vertex);
  const silt=surface('tar','#4d4940',.068,ds);
  const cable=surface('plain','#343737',.039,ds);
  const bracket=surface('steel','#67655a',.052,ds);
  const band=surface('concrete','#5d604f',.060,ds);
  const limestone=surface('concrete','#a0a297',.08,ds);
  const kMat=surface('plain','#293130',.06);
  const glowWarm=glow('#ffdab5',1.19);
  const dark=surface('plain','#252c2c',.042);
  const xCenter=(d,f)=>f===0?0:-(b.frameAt(d).spacing??4.35);
  const layout=new Map();
  const layoutAt=d=>{
    if(!layout.has(d))layout.set(d,crossSection(b.frameAt,route,d));
    return layout.get(d);
  };
  for(const bore of green?[0]:[-1,0]){
    const arc=d=>layoutAt(d)[green?0:bore+1];
    const pathRow=arc(start).map((p,i)=>d=>arc(d)[i]);
    const extent=(d,f)=>f<0?arc(d)[0][0]:arc(d).at(-1)[0];
    b.strip(start,end,pathRow,shell,{
      tileU:3.4,tileD:3.8,step:1.43,
      shade:(x,y,d)=>.76+.24*Math.cos(d*.32)**2,
    });
    b.strip(start,end,[(d,s)=>[extent(d,-1),minTrackY],(d,s)=>[extent(d,1),minTrackY]],silt,{tileU:4.16,tileD:3.96});
    const walk=(d,s)=>extent(d,1);
    b.strip(start,end,[(d,s)=>[walk(d,s)-.40,-.09],(d,s)=>[walk(d,s),-.09]],baseConc,{tileU:.69,tileD:2.5,shade:()=>.8});
    b.strip(start,end,[(d,s)=>[walk(d,s)-.4,minTrackY],(d,s)=>[walk(d,s)-.4,-.09]],baseConc,{tileU:.69,tileD:2.5,shade:()=>.75});
    for(const [height,dx] of [[.91,.087],[1.04,.071],[1.14,.092],[1.23,.094],[2.49,.115],[3.10,.100]]){
      const xx=(d)=>extent(d,1)-dx;
      b.strip(start,end,[(d,s)=>[xx(d),height-.019],(d,s)=>[xx(d)-.025,height],(d,s)=>[xx(d),height+.021]],height>2?bracket:cable,{tileU:2,tileD:3.5,step:1.28});
    }
    const countRing=Math.floor(start/4.0)-1;
    for(let n=countRing;n<=Math.ceil(end/4.0);n++){
      const d=n*4.0;
      if(d<start+.1||d>end-.13)continue;
      const c0=arc(d),cx=(c0[0][0]+c0.at(-1)[0])*.5;
      b.strip(d,d+.065,c0.map(([x,y])=>[x>cx?x-.009:x+.009,y-.012]),band,{step:.9,tileU:2.7,tileD:.23});
      const x=extent(d,1)-.087;
      b.box(bracket,x,1.07,d,.178,.41,.051);
      b.box(bracket,x,3.035,d,.131,.26,.051);
      if(n%4===0) {
        b.box(kMat,x-.023,2.98,d,.208,.17,.45);
        b.box(glowWarm,x-.125,2.975,d,.022,.082,.36);
        if(n%8===0&&bore===0&&quality!=='low')b.light('#ffe8c9',3.6,5.6,x-.40,2.84,d);
        b.box(dark,x-.053,.42,d+.176,.17,.36,.13);
      }
      if(n%7===0) {
        b.box(limestone,x-.071,2.16,d,.078,.095,.294);
        b.box(cable,x-.106,2.171,d,.021,.020,.187);
      }
    }
    for(const [portal,d] of [[portalStart,start],[portalEnd,end]])if(portal){
      const x=xCenter(d,bore);
      const face=surface('concrete','#858479',.06,ds);
      const a=arc(d);
      for(let i=1;i<a.length-2;i++) {
        const [xa,ya]=a[i],[xb,yb]=a[i+1];
        b.plate(d,[[xa,ya],[xb,yb],[xb,crown+.88],[xa,crown+.88]],null,face);
      }
      for(const f of [-1,1]) {
        const off=extent(d,f)+f*.082;
        b.box(face,off,2.18,d,.18,5.54,.26);
      }
      if(bore===0){
        for(const [h,col] of [[2.19,'#313231'],[2.49,'#db4c36']])b.box(glow(col,.89),extent(d,1)-.22,h,d,.114,.112,.148);
      }
    }
  }
  const report=b.finalize();
  report.group.name=`Tunnel · ${lineName(route)} · ${Math.round(start)}–${Math.round(end)} m`;
  return report;
}
