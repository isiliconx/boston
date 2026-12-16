import {copleyTrackDetail} from './copley-platform-detail.js';
import {copleyCuts,copleyOppositeBerth,copleyShellLimits,isPhysicalCopley} from './copley-platform.js';
import {kendallCuts,KENDALL} from './kendall-layout.js';
import {mattapanCanopy,parkedBoardingLift,trolleyBoardingRamp} from './station-trolley.js';
import {heathShelter,pccCanopy} from './station-loops.js';
import {wantsPhysicalRoom} from './physical-station-rooms.js';
import {openingArchitecture} from './station-thresholds.js';
import {charlesPlatform} from './charles-platform.js';
import {charlesLux} from './charles-layout.js';
import * as T from 'three';
import {surface,glow,transparentGlass} from './station-materials.js';
import {referenceOutdoorKey,surfaceReferenceDetails} from './station-reference-finish.js';
import {stationIrradiance,bakeContact,wallFoot,deckEdgeShade} from './station-irradiance.js';
import {maker} from './station-geometry.js';
import {fitsLandingFurniture,stationVoids} from './station-voids.js';
import {createAuthenticTunnel,tunnelSection} from './station-tunnel.js';
import {bench,column,elevator,kendallBand,lamp,platformClock,poster,receptacle,signKit,stair} from './station-details.js';
import {harborCeramics} from './station-landmarks.js';
import {parkLandmarks,parkRedDirectionBoards,parkSigns,parkStairSigns} from './station-park.js';
import {annexHeight,annexSill,architecturalCeiling,architectureStairLabel,planArchitecture,renderAnnex,solidIntervals} from './station-annexes.js';
import {surfaceSurroundings} from './station-surface-frame.js';
import {shelterForDeck,sparePlatform} from './station-street-layout.js';
import {curbStopPole,fitStreetShelter,streetCanopyEdge,streetStationKit,streetDeckFittings,streetRearBarrier} from './station-street-kit.js';
import {bowdoinWall} from './station-bowdoin.js';
import {stationSpecials,surfaceFeatures,ballSquareCanopy} from './station-specials.js';
import {outdoorDeckMaterial,finishOutdoorDeck,outdoorTactileJoint,outdoorEndFence} from './station-outdoor.js';
import {gaugeEnvelope,lineColor,platformHalfLength,profile,stationHalfLength} from './station-profiles.js';
import {platformSpecs,platformNavigation,stairPosition} from './station-navigation.js';
export {platformHalfLength,stationHalfLength};
export {platformNavigation} from './station-navigation.js';

const ds={side:T.DoubleSide}, vertex={...ds,vertexColors:true};
const lineName=route=>route==='Mattapan'?'Mattapan Trolley':route.split('-')[0]+' Line';
const minTrackY=-.56;
function endBulkhead(b,d,left,right,top,mat,route,primaryOnly=false){
  const arcs=tunnelSection(b.frameAt,route,d,primaryOnly);
  top=Math.max(top,...arcs.flatMap(a=>a.map(p=>p[1]+.14)));
  const wall=(xa,xb)=>b.plate(d,[[xa,minTrackY],[xb,minTrackY],[xb,top],[xa,top]],null,mat);
  let x=left;
  for(const arc of arcs) {
    wall(x,arc[0][0]);
    const lip=surface('concrete','#696a63',.055,ds);
    for(let i=1;i<arc.length-2;i++){
      const [xa,ya]=arc[i], [xb,yb]=arc[i+1];
      if(Math.abs(xb-xa)<.001)continue;
      b.plate(d,[[xa,ya],[xb,yb],[xb,top],[xa,top]],null,mat);
      b.plate(d,[[xa,ya],[xb,yb],[xb,yb+.115],[xa,ya+.115]],null,lip);
    }
    x=arc.at(-1)[0];
  }
  wall(x,right);
}
function lampShade(x,y,d){
  const pool=.69+.27*(.5+.5*Math.cos(d*1.11-.867*x));
  const age=.865+.12*(.5+.5*Math.cos(d*.277+.67*Math.sin(d*.071)+x*.44));
  return (pool-.072*Math.max(0,1-y))*age;
}
const closedGap=(x,edge,back)=>Math.min(Math.abs(x-edge),Math.abs(x-back));
const tileDims=tex=>tex==='brick'?{tileU:.84,tileD:1.75}:tex==='smalltile'?{tileU:2.1,tileD:2.1}:{tileU:.71,tileD:1.86};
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
  const steel=surface('steel',p.streetKit?.frame??p.column,bright),alum=surface('steel','#d2d6cb',bright),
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
  if(p.streetKit)fitStreetShelter(b,p.streetKit,x,y,d,w,l,h,side);
}
function largeShelter(b,deck,begin,end,p,bright,y,maxD,quality) {
  const well=p.referenceFinish==='wellington',union=p.referenceFinish==='union-square';
  const hasRib=!well&&p.shelter==='rib',slant=!well&&!union&&p.shelter==='slant',peak=!well&&p.shelter==='peak',taper=p.shelter==='taper';
  const steel=surface('steel',p.column,bright),frameColor=surface('steel','#879397',bright);
  const reflect=p.outdoorPaving==='assembly'?'#d2cfc4':hasRib?'#8e9a91':union?'#bdc0b3':'#aeb3ad';
  const roof=surface(well?'concrete':'steel',well?'#b4b0a5':reflect,bright,{...ds,userData:{stationRoofCaster:quality==='high'}});
  const flashed=surface(well?'concrete':'steel',well?'#857e6c':'#5c6868',bright,ds);
  const ceil=p.roof??4.55;
  const side=deck.side;
  const bounds=(d,s)=>{
    const a=deck.edge(d,s),z=deck.back(d,s),l=Math.abs(a-z), inset=deck.inside?.07:.21;
    const taperAt=taper?1-.2*(Math.abs(d-maxD)/(end-begin)*2)**2:1;
    return [a+side*inset,z-side*(inset+l*(1-taperAt))];
  };
  const setY=(k)=>ceil+(union?.56*Math.abs(k-.5)*2-.19:peak?.50*(1-Math.abs(k-.5)*2):slant?.41*(k-.45):hasRib?.31*Math.sin(k*Math.PI):0);
  const pts=Array.from({length:(peak||hasRib||union)?9:2},(_,i)=>i/((peak||hasRib||union)?8:1));
  const cr=pts.map(k=>(d,s)=>{const [a,z]=bounds(d,s);return [T.MathUtils.lerp(a,z,k),setY(k)]});
  b.strip(begin,end,cr,roof,{tileU:2.8,tileD:4.8});
  for(const k of [0,1])b.strip(begin,end,[(d,s)=>{const [a,z]=bounds(d,s);return [k?z:a,setY(k)-.17]},cr[k?cr.length-1:0]],flashed);
  const center=(d,s)=>(deck.edge(d,s)+deck.back(d,s))*.5;
  for(let d=begin+1.7;d<end-1.1;d+=(p.kind==='glx'?7.6:8.8)){
    const s=b.frameAt(d).spacing??4.35,[a,z]=bounds(d,s),centerX=center(d,s);
    const supports=deck.inside?[centerX]:[centerX+side*Math.min(1.24,Math.abs(z-a)*.32)];
    for(const x of supports)column(b,x,y,d,ceil-.13,p,bright);
    if(!well)b.rod(frameColor,[a,ceil-.181,d],[z,ceil-.181,d],.101);
    else{
      const rib=surface('concrete','#9e9b91',bright,{...ds,patina:'paint'});
      const fascia=surface('steel','#a56137',bright,{...ds,patina:'iron'});
      for(let at=d-1.57;at<d+4.07&&at<end-.3;at+=1.11)
        if(at>begin+.12)b.box(rib,(a+z)*.5,ceil-.155,at,Math.abs(z-a)-.024,.335,.22);
      b.box(fascia,centerX,ceil-.346,d+.86,.41,.109,1.52);
    }
    for(let k=0;k<cr.length-1;k++){
      const [x1,y1]=cr[k](d,s),[x2,y2]=cr[k+1](d,s);
      b.rod(steel,[x1,y1-.064,d],[x2,y2-.064,d],.095);
    }
    if(union){
      const shell=surface('steel','#6c746e',.06),opal=glow('#f6eccf',.91);
      for(const f of [-1,1]){
        const xx=centerX+f*Math.abs(z-a)*.241;
        b.cyl(shell,xx,ceil+.029,d+1.1,.176,.12);
        b.cyl(opal,xx,ceil-.045,d+1.1,.134,.039);
      }
    }else lampHousing(b,centerX-side*.32,ceil-.24,d+1.1,p,false);
  }
}
function stairwell(b,deck,d,y,p,bright,signs,kind,roof,park,architecture){
  const location=stairPosition(deck,d,b.frameAt(d).spacing??4.35);
  if(!location)return;
  const side=deck.side,{x,width:actual}=location;
  if(kind==='lift'){
    elevator(b,x,y,d,side,bright,p.glass||p.kind==='glx',p.parkLevel);
    return;
  }
  stair(b,[x-actual*.5,x+actual*.5],y,d,side,p,bright);
  if(park){parkStairSigns(b,park,location,d,y,roof);return}
  if(architecture){architectureStairLabel(b,architecture.style,location,d,y,roof);return}
  b.box(surface('plain','#353c3d',bright),x,y+2.66,d-.23,actual+.45,.35,.08);
  b.sign(signs.exit,x,y+2.66,d-.279,actual+.41,.313,0);
  b.sign(signs.exit,x,y+2.66,d-.181,actual+.41,.313,Math.PI);
}
function finishUndergroundHall(b,route,p,stop,begin,end,lo,hi,platforms,walls,hl,roof,kit,y,quality,architecture,copley){
  const conc=surface('concrete','#aaa79e',.151,vertex);
  const ceilMat=p.parkLevel?surface('concrete',p.parkLevel==='red'?'#8d8a83':'#605e54',.165,vertex):p.kind==='aquarium'?surface('steel','#c5c9c7',.36,vertex):p.kind==='north'||p.kind==='south'?surface('steel','#b7b7b3',.22,vertex):p.kind==='state'?surface('steel','#47493f',.115,vertex):p.kind==='kendall'?surface('concrete','#bcb8ac',.197,vertex):conc;
  const tile=surface(p.wallTex??'glaze',p.wall,p.kind==='kendall'?.24:.225,vertex);
  const skirting=surface('concrete',p.kind==='aquarium'?'#4b5659':'#555048',.09,vertex);
  const accent=surface(p.wallTex??'glaze',p.kind==='aquarium'?'#2f5267':lineColor(route),.20,vertex);
  const cornice=surface('concrete','#686f69',.15,vertex);
  const ceramics=p.kind==='aquarium'?harborCeramics():null,bowdoinPanels=[];
  const left=(d,s)=>walls(d,s)[0]-.04,right=(d,s)=>walls(d,s)[1]+.04;
  const archRise=p.curve?2.17:0;
  const baseRoof=roof-archRise;
  const halfExtends=[lo,hi];
  const isIsland=platforms.some(x=>x.inside);
  const archH=(x,l,r)=>Math.sqrt(Math.max(0,1-((x-(l+r)*.5)/((r-l)*.5))**2))*archRise+baseRoof;
  const pipe=surface('steel',p.kind==='state'?'#a2836e':'#6a645d',.15,ds);
  const cable=surface('plain','#383735',.071,ds);
  const upperY=p.kind==='atrium'?4.69:p.kind==='kendall'?y+2.46:baseRoof-.41;
  const spans=p.kind==='aquarium'?17:4;
  const roofPts=Array.from({length:spans+1},(_,i)=>(d,s)=>{
    const l=left(d,s),r=right(d,s),pad=architecture?.78:0;
    const x=T.MathUtils.lerp(l-pad,r+pad,i/spans);
    return [x,archH(x,l,r)];
  });
  b.strip(lo,hi,roofPts,ceilMat,{tileU:4.8,tileD:3.87,step:architecture?.62:undefined,shade:(x,y,d)=>b.irradiance(x,y,d,{role:'roof'})});
  for(const f of [-1,1]){
    const x=f===1?right:left;
    const bays=architecture?.bays.filter(a=>a.side===f)??[];
    const solid=bays.length?solidIntervals(lo,hi,bays):[[lo,hi]];
    const blocked=(d,pad=0)=>bays.some(a=>d>a.start-pad&&d<a.end+pad);
    if(p.kind==='bowdoin')bowdoinWall(b,begin,end,y,f,x,blocked,bowdoinPanels);
    const tint=(x,y1,d)=>bakeContact(b.irradiance(x,y1,d,{role:'wall',side:f}),wallFoot(y1,d,y));
    const put=(a,z,from,to,mat,opts={})=>b.strip(from,to,[(d,s)=>[x(d,s),a],(d,s)=>[x(d,s),z]],mat,{shade:tint,...opts});
    put(minTrackY,y+.12,lo,hi,skirting,{tileU:1.35,tileD:2.06,swapUV:true});
    const row=(from,to)=>Array.from({length:7},(_,k)=>(d,s)=>[x(d,s),from+(to-from)*k/6]);
    const wallLight=(x,y1,d)=>{
      const bottom=Math.min(1,Math.max(0,(y1-y-.14)/.57));
      const ceiling=Math.min(1,Math.max(0,(baseRoof-y1)/.33));
      return bakeContact(tint(x,y1,d),(.78+.22*bottom)*(.81+.19*ceiling));
    };
    const tileOpt={...tileDims(p.wallTex),swapUV:true,shade:wallLight};
    for(const [a,z] of solid)b.strip(a,z,row(y+.12,upperY),tile,tileOpt);
    for(const a of bays){
      const sill=annexSill(a,y),top=Math.min(upperY,annexHeight(y,roof));
      if(sill>y+.122)b.strip(a.start,a.end,row(y+.12,sill),tile,tileOpt);
      if(top<upperY-.003)b.strip(a.start,a.end,row(top,upperY),tile,tileOpt);
      renderAnnex(b,architecture.style,a,y,roof,quality);
    }
    if(p.referenceFinish==='central')for(const [a,z] of solid){
      const stripe=surface('smalltile','#a2222a',.303,{...vertex,roughness:.35,clearcoat:.39});
      b.strip(a,z,[(d,s)=>[x(d,s)-f*.024,y+.89],(d,s)=>[x(d,s)-f*.024,y+1.16]],
        stripe,{shade:wallLight,tileU:.63,tileD:1.21,swapUV:true});
    }
    const upperRows=p.kind==='kendall'&&quality!=='low'?6:2;
    b.strip(lo,hi,Array.from({length:upperRows+1},(_,i)=>(d,s)=>[x(d,s),T.MathUtils.lerp(upperY,baseRoof+.015,i/upperRows)]),
      p.kind==='kendall'?surface('concrete','#c3c0ae',.236,vertex):conc,{shade:tint,tileU:1.83,tileD:2.9,
        swapUV:true,step:p.kind==='kendall'?(quality==='low'?1.08:.52):1.9});
    if(architecture){
      // Subdivision of the adjoining wall, annex trim and curved roof may
      // use different breakpoints. A concealed overlap seals grazing views.
      b.strip(lo-.012,hi+.012,[(d,s)=>[x(d,s)-f*.276,baseRoof-.115],
        (d,s)=>[x(d,s)+f*.134,baseRoof-.115],(d,s)=>[x(d,s)+f*.134,baseRoof+.18]],conc,
      {shade:tint,tileU:1.38,tileD:2.95,step:.53});
    }
    if(p.referenceFinish==='govBlue'){
      const tray=surface('iron','#383936',.092,{roughness:.56,metalness:.45,patina:'iron'});
      const conduit=surface('steel','#514e47',.133,{roughness:.51,metalness:.58,patina:'iron'});
      const rail=(d,s)=>x(d,s)-f*.68;
      for(const [u,dy] of [[0,.32],[.143,.371],[.32,.44]]){
        b.strip(begin,end,[(d,s)=>[rail(d,s)-f*u,baseRoof-dy],(d,s)=>[rail(d,s)-f*(u+.055),baseRoof-dy-.039]],conduit,{tileD:3.54});
      }
      for(let d=begin+.88;d<end-.3;d+=3.3){
        const s=b.frameAt(d).spacing??4.35;
        b.box(tray,rail(d,s)-f*.19,baseRoof-.293,d,.65,.103,.081);
      }
    }
    if(p.kind!=='kendall'&&!p.harvard&&p.kind!=='bowdoin')for(const [a,z] of solid)b.strip(a,z,[(d,s)=>[x(d,s)-f*.019,y+.18],(d,s)=>[x(d,s)-f*.019,y+.43]],accent,{swapUV:true,tileU:.55,tileD:1.44,shade:lampShade});
    if(p.kind!=='atrium'&&p.kind!=='kendall'&&p.kind!=='bowdoin'){
      const dy=p.kind==='historic'?2.07:p.kind==='kendall'?2.17:2.71;
      for(const [a,z] of solid){
        b.strip(a,z,[(d,s)=>[x(d,s)-f*.021,y+dy],(d,s)=>[x(d,s)-f*.021,y+dy+.145]],accent,{swapUV:true,tileU:.53,tileD:1.8,shade:lampShade});
        b.strip(a,z,[(d,s)=>[x(d,s)-f*.064,y+dy+.193],(d,s)=>[x(d,s)-f*.064,y+dy+.248]],cornice,{swapUV:true});
      }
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
      let bay=f===1?0:2;
      for(let d=begin+7;d<end-5;d+=p.kind==='south'?41:p.kind==='aquarium'?11.4:25,bay++){
        const h=p.kind==='aquarium'?.92:p.kind==='south'?1.80:.59, w=p.kind==='aquarium'?(bay%3===1?5.87:8.74):p.kind==='south'?7.65:2.72;
        if(blocked(d,w*.5+.15))continue;
        b.sign(ceramics?.[bay%3]??kit.tileArt,x(d,b.frameAt(d).spacing??4.35)-f*.055,y+1.78,d,w,h,-f*Math.PI*.5);
      }
    }
    for(let d=begin+7.6;d<end-3;d+=11.4){
      if(blocked(d,1.8))continue;
      const s=b.frameAt(d).spacing??4.35;
      const wx=x(d,s), yBeam=p.kind==='atrium'?4.28:baseRoof-.46;
      if(p.kind==='atrium'&&!p.harvard&&p.wallTex==='brick'){
        b.box(skirting,wx-f*.30,yBeam+.2,d,.43,.28,3.6);
        b.box(conc,wx-f*.21,(yBeam+roof)*.5,d,.36,roof-yBeam,.49);
      }
      b.box(cable,wx-f*.08,yBeam-.24,d,.09,.18,.135);
      b.box(glow('#e3b86e',.53),wx-f*.135,yBeam-.243,d,.038,.029,.034);
      if(f===1&&!isIsland&&!p.harvard&&!copley)columnBeam(b,platforms[0].edge(d,s)+.78,yBeam,d,p,.12);
    }
  }
  b.strip(lo,hi,[(d,s)=>[left(d,s),minTrackY],(d,s)=>[right(d,s),minTrackY]],surface('tar','#5b5549',.057,ds),{tileU:5.9,tileD:3.6});
  // The portals share the exact tunnel aperture; the arch does not cap the tracks.
  for(const e of halfExtends){
    const s=b.frameAt(e).spacing??4.35;
    endBulkhead(b,e,left(e,s),right(e,s),Math.max(roof,railY(route)+.08),conc,route,p.single||stop.id==='70038'&&e===lo);
  }
  if(p.kind==='gov') {
    const mid=stop.d+hl*.30, side=platforms[0].side, deck=platforms[0];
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
function addPlatformDeck(b,p,deck,stop,begin,end,y,inside,bright,quality,direction){
  const {side,edge,back}=deck;
  const floor=inside||p.street?surface(p.floorTex??'concrete',p.floor,bright*(inside?1.38:.82),vertex):outdoorDeckMaterial(p,bright);
  if(p.street){
    const curb=surface('concrete','#8c887c',bright*.40,vertex),marker=surface('plain','#d4aa55',bright*.44,vertex);
    b.strip(begin,end,[(d,s)=>[edge(d,s),y],(d,s)=>[back(d,s),y]],floor,{tileU:1.48,tileD:1.48});
    b.strip(begin,end,[(d,s)=>[edge(d,s),-.154],(d,s)=>[edge(d,s),y-.04],(d,s)=>[edge(d,s)+side*.052,y]],curb,{tileU:1.21,tileD:2.57});
    if(p.curbApron){
      // Tie the rear of the waiting pad to the adjacent city pavement. This
      // profile eases down away from the track and is not a navigable deck.
      const seam=surface('plain','#817d72',.026,ds);
      const taper=d=>Math.min(1,(d-begin)/2.1,(end-d)/2.1);
      b.strip(begin,end,[(d,s)=>[back(d,s),y-.001],(d,s)=>[back(d,s)+side*p.curbApron*.62*taper(d),y-.019],
        (d,s)=>[back(d,s)+side*p.curbApron*taper(d),y-.060]],floor,{tileU:1.48,tileD:1.48,step:1.1});
      b.strip(begin+.07,end-.07,[(d,s)=>[back(d,s)-side*.012,y+.0008],(d,s)=>[back(d,s)+side*.009,y+.0008]],seam,{tileD:2.67});
    }
    if(p.curbNoParking)for(let d=begin+.15;d<end-1.;d+=4.9){
      b.strip(d,Math.min(end,d+3.8),[(z,s)=>[edge(z,s)-side*.003,y-.034],(z,s)=>[edge(z,s)+side*.043,y+.001]],marker,{tileU:1.21,tileD:2.57});
    }
    return;
  }
  const nose=surface('concrete',inside?'#635e55':'#9a978d',bright*.68,vertex);
  const trackLedge=surface('tar','#4c4842',bright*.36,vertex);
  const charles=p.kind==='charles';
  const alert=charles?surface('tactile','#f1c82f',.35,{...vertex,name:'Charles · lit warning strip'}):
    surface('tactile',inside?'#e4b834':'#e3b72a',Math.max(.02,bright*.94),vertex);
  if(charles){
    b.artificial.set(floor,[.085,.76]);b.artificial.set(alert,[.135,1.06]);
  }
  const edgeLight=charles?(x,y,d)=>charlesLux(d-stop.d,.27,.96):inside?deckEdgeShade(b.irradiance,y):lampShade;
  const cutLight=inside?deckEdgeShade(b.irradiance,y,1):lampShade;
  const edgeTh=.51;
  const inset=(d,s)=>[edge(d,s)+side*edgeTh,y];
  const insetBack=(d,s)=>[back(d,s)-side*(deck.inside?edgeTh:.02),y];
  const rows=inside&&quality==='low'?5:7;
  const floorRows=Array.from({length:rows},(_,i)=>(d,s)=>{
    const a=inset(d,s)[0],z=insetBack(d,s)[0];
    return [T.MathUtils.lerp(a,z,i/(rows-1)),y];
  });
  const obstacles=inside?(b.obstacles??[]).filter(o=>o.side===side&&o.opposite===!!deck.opposite):[];
  const floorShade=(x,y1,d)=>{
    if(!inside)return .84+.12*Math.sin(d*.133+x*.28)**2;
    const s=b.frameAt(d).spacing??4.35,g=closedGap(x,edge(d,s),back(d,s)),k=Math.min(1,g/.56);
    // Contact falloff is attached to the actual supports, stair cores and
    // furniture, not a periodic stripe parallel to the running tracks.
    let contact=1;
    for(const o of obstacles){
      if(d<o.minD-1.3||d>o.maxD+1.3||x<o.minX-.95||x>o.maxX+.95)continue;
      const a=Math.max(0,o.minX-x,x-o.maxX),z=Math.max(0,o.minD-d,d-o.maxD);
      contact*=1-(o.kind.includes('stair')?.25:.30)*Math.exp(-4.5*a*a-2.95*z*z);
    }
    const rear=deck.inside?1:1-.24*Math.exp(-Math.pow((x-back(d,s))/.35,2));
    return bakeContact(b.irradiance(x,y1,d,{role:'floor'}),(.68+.32*k)*contact*rear);
  };
  if(inside)b.strip(begin,end,floorRows,floor,{tileU:p.floorU??1.38,tileD:p.floorD??1.38,step:quality==='low'?.97:p.kind==='kendall'?.57:.84,shade:floorShade});
  else finishOutdoorDeck(b,p,deck,begin,end,y,floorRows,floor,quality);
  b.strip(begin,end,[(d,s)=>[edge(d,s)+side*.019,y+.006],(d,s)=>[edge(d,s)+side*edgeTh,y+.006]],alert,{tileU:.49,tileD:.49,step:charles?.72:undefined,shade:edgeLight});
  const granite=surface('graniteEdge',inside?'#8e8b7e':'#aaa399',inside?.09:.02,vertex);
  b.strip(begin,end,[(d,s)=>[edge(d,s)+side*.019,y+.002],(d,s)=>[edge(d,s)-side*.001,y-.016],
    (d,s)=>[edge(d,s)+side*.003,y-.049]],granite,{tileU:.098,tileD:2.14,shade:cutLight});
  b.strip(begin,end,[(d,s)=>[edge(d,s),y-.045],(d,s)=>[edge(d,s)+side*.009,y-.169]],nose,{tileU:.15,tileD:1.30,shade:cutLight});
  const rubberShadow=surface('plain','#231f19',inside?.035:0,ds);
  b.strip(begin,end,[(d,s)=>[edge(d,s)+side*.012,y-.171],(d,s)=>[edge(d,s)+side*.082,y-.211]],rubberShadow);
  const joint=surface('plain','#817449',inside?.065:.012,ds);
  for(let d=begin+.63;d<end-.3;d+=.83){
    if(inside){
      const s=b.frameAt(d).spacing??4.35,a=edge(d,s);
      b.box(joint,a+side*.267,y+.0071,d,.469,.0015,.013);
    }else{
      outdoorTactileJoint(b,p,deck,d,y);
      if(deck.inside)outdoorTactileJoint(b,p,deck,d,y,true);
    }
  }
  b.strip(begin,end,[(d,s)=>[edge(d,s)+side*.085,minTrackY],(d,s)=>[edge(d,s)+side*.085,y-.14]],trackLedge,{tileU:1.25,tileD:2.3,shade:cutLight});
  if(deck.inside){
    b.strip(begin,end,[(d,s)=>[back(d,s)-side*edgeTh,y+.005],(d,s)=>[back(d,s)-side*.016,y+.005]],alert,{tileU:.49,tileD:.49,shade:edgeLight});
    b.strip(begin,end,[(d,s)=>[back(d,s)-side*.085,minTrackY],(d,s)=>[back(d,s),y-.009]],trackLedge,{tileU:1.25,tileD:2.3,shade:cutLight});
  } else if(!inside) {
    b.strip(begin,end,[(d,s)=>[back(d,s),-1.12],(d,s)=>[back(d,s),y]],nose,{tileU:1.3,tileD:1.75,shade:cutLight});
    // From the curb side a single front-facing strip leaves orphan
    // posts. Use closed profiles for generic rear rails on both platforms.
    const guard=surface('steel',p.column,bright*.52,ds), cement=surface('concrete','#91978b',bright*.4,ds);
    if(p.kind!=='charles'&&!streetRearBarrier(b,p.streetLayout,deck,begin,end,y,direction)){
      b.strip(begin,end,[(d,s)=>[back(d,s),y],(d,s)=>[back(d,s),y+.14]],cement,{tileU:.14,tileD:3.0});
      for(let d=begin+.2;d<end;d+=2.15){
        const x=back(d,b.frameAt(d).spacing??4.35);
        b.box(guard,x,y+.59,d,.047,1.18,.05);
      }
      for(const h of [.26,.66,1.14]){
        const r=h>1?.023:.016;
        b.strip(begin,end,[[0,0],[1,0],[1,1],[0,1],[0,0]].map(([u,v])=>
          (d,s)=>[back(d,s)+r*(2*u-1),y+h+v*.037]),guard,{tileU:.172,tileD:2.1});
      }
    }
  }
  for(const d of [begin,end]){
    const s=b.frameAt(d).spacing??4.35,a=edge(d,s),z=back(d,s);
    b.plate(d,[[a,minTrackY],[z,minTrackY],[z,y],[a,y]],null,nose);
  }
  if(!inside){
    outdoorEndFence(b,p,deck,begin,end,y,quality);
    streetDeckFittings(b,p.streetLayout,deck,begin,end,y,direction,quality);
  }
  if(p.trolleyAccess==='ramp')trolleyBoardingRamp(b,deck,begin,end,y);
  if(p.trolleyAccess==='mobile'&&!deck.opposite)parkedBoardingLift(b,deck,(begin+end)*.5,y);
}
function platformFurnish(b,p,deck,begin,end,roof,y,inside,kit,bright,quality,park,direction,architecture,copley){
  const {side,edge,back}=deck,L=end-begin,mid=(begin+end)*.5;
  if(!inside&&p.kind==='charles')return charlesPlatform(b,deck,begin,end,y,kit,quality);
  if(!inside&&p.bareCurb){
    if(!deck.opposite)curbStopPole(b,deck,mid+8.8,y);
    return;
  }
  const meta=surface('steel',p.kind==='historic'?'#426753':'#505b58',bright);
  const benchModern=['aquarium','gov','glx','modern','canopy','north','charles'].includes(p.kind);
  const wall=surface('plain','#1d2828',bright*.3);
  const gxs=(d)=>{const s=b.frameAt(d).spacing??4.35; const a=edge(d,s),z=back(d,s);return [a,z,Math.abs(z-a)];};
  const dims=(d)=>{
    const [a,z,w]=gxs(d);return [a,z,w,(a+z)*.5];
  };
  const atAnnex=(d,margin)=>!deck.inside&&architecture?.bays.some(a=>a.side===deck.side&&d>a.start-margin&&d<a.end+margin);
  if(p.street){
    const [a,z,w,c]=dims(mid),pole=dims(mid+8.8)[1]-side*.32;
    if(p.shelter==='small'&&w>1.43)smallShelter(b,c+side*.18,y,mid,Math.min(1.43,w*.72),Math.min(5.05,L*.32),p,side,bright,false);
    b.box(meta,pole,y+1.27,mid+8.8,.073,2.55,.078);
    b.box(meta,pole,y+2.31,mid+8.8,.032,.318,.61);
    b.sign(kit.sign,pole-side*.029,y+2.31,mid+8.8,.59,.302,-side*Math.PI*.5);
    return;
  }
  if(p.heathLoop)heathShelter(b,mid,y);
  const shelterStyle=shelterForDeck(p,deck,direction),spare=sparePlatform(p,deck,direction);
  const hSign=inside?(p.kind==='atrium'?y+2.81:Math.min(roof-.47,y+2.96)):y+2.74;
  const canopyFrac=p.canopy??.63;
  const canBeg=mid-L*canopyFrac*.5,canEnd=mid+L*canopyFrac*.5;
  if(!inside&&shelterStyle&&shelterStyle!=='none'){
    const [a,z,w,xc]=dims(mid);
    if(p.ashmontPcc)pccCanopy(b,deck,canBeg,canEnd,y);
    else if(p.trolleyTerminal)mattapanCanopy(b,deck,canBeg,canEnd,y,quality);
    else if(p.ballSquare)ballSquareCanopy(b,deck,canBeg,canEnd,p,y,quality);
    else if(shelterStyle==='small'&&w>1.43){
      smallShelter(b,xc+side*.18,y,mid,Math.min(1.43,w*.72),Math.min(5.05,L*.32),p,side,bright,p.streetLayout?.shelterBench!==false);
      if(p.kind==='trolley'&&L>28)smallShelter(b,xc,y,mid+L*.28,Math.min(1.43,w*.66),4.1,p,side,bright);
    }else if(shelterStyle!=='small'&&w>1.0)largeShelter(b,deck,canBeg,canEnd,p,bright,y,mid,quality);
  }
  if(!inside&&p.streetKit)streetCanopyEdge(b,p.streetKit,deck,begin,end,y);
  if(inside){
    const colY=p.kind==='atrium'?4.45:p.curve?roof-.80:roof;
    const colStep=p.kind==='state'?6.35:p.kind==='aquarium'?12.1:p.kind==='north'?8.40:7.40;
    for(let d=begin+4.1;d<end-1;d+=colStep){
      const [a,z,w,xc]=dims(d);
      if(w<.87)continue;
      const center=deck.inside?xc:a+side*(p.kind==='atrium'?2.18:p.kind==='aquarium'?1.58:.85);
      if(!copley&&(!['aquarium','kendall','atrium','south'].includes(p.kind)||deck.inside&&p.kind==='south'))column(b,center,y,d,colY,p,bright);
      if(p.kind==='atrium'&&!p.harvard&&p.wallTex==='brick'){
        const frame=surface('steel','#756154',.14,ds);
        b.box(frame,center+side*.19,colY-.08,d,.38,.44,colStep-.045);
      }
      
    }
    const lampStep=p.kind==='atrium'?5.1:p.kind==='aquarium'?4.6:5.36;
    if(!copley&&p.parkLevel!=='red'&&!p.harvard&&!['aquarium','kendall','north','south'].includes(p.kind)&&!(p.kind==='atrium'&&p.wallTex!=='brick'))for(let d=begin+1.4;d<end;d+=lampStep){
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
    const h=inside?y+2.31:y+2.23,g=inside?3.64:spare?1.61:Math.min(3.24,L*.32);
    const signsFit=inside||[-.33,.33].every(k=>fitsLandingFurniture(b,deck,planeX,d+g*k,.09,.11));
    if(signsFit&&(!inside||deck.inside)){
      b.box(meta,planeX,h,d,.07,.61,g);
      if(!inside){
        for(const m of [-.33,.33])b.box(meta,planeX,y+1.16,d+g*m,.078,2.32,.086);
      }
    }
    if(signsFit&&p.kind!=='kendall'&&!p.harvard&&!atAnnex(d,g*.5))b.sign(inside&&p.kind!=='state'&&!deck.inside?kit.plaque:kit.sign,planeX-side*.057,h,d,g-.04,.57,-side*Math.PI*.5);
    if(!spare&&w>=1.68&&!deck.opposite&&(p.kind!=='atrium'||p.harvard)&&(p.kind!=='kendall'||d>begin+L*.27&&d<begin+L*.79)){
      const cx=z-side*.44;
      if((!deck.inside||w>3.18)&&fitsLandingFurniture(b,deck,cx+side*.078,d+2.5,.64,2.28))
        bench(b,cx,y,d+2.5,side,{modern:benchModern,bright});
      if(fitsLandingFurniture(b,deck,cx,d+4.3,.47,.47))receptacle(b,cx,y,d+4.3,bright);
    }
    if(!spare&&w>2.15&&!deck.inside&&p.kind!=='kendall'&&d+7.6<end&&!atAnnex(d+6.1,.93))poster(b,z-side*.094,y+1.54,d+6.1,side,kit,bright);
  }
  // Signs hung at a percentage of a platform can bisect a new stairwell
  // header. Move those displays to the nearest open ceiling bay instead.
  const occupied=deck.opposite?[]:b.portals.filter(q=>q.side===side);
  const clearBay=at=>occupied.every(q=>at<Math.min(q.mouth.minD,q.block.minD)-.31||at>Math.max(q.mouth.maxD,q.block.maxD)+.31);
  for(const anchor of p.parkLevel==='red'?[]:inside?[begin+L*.24,begin+L*.61,begin+L*.84]:[mid-L*.12,mid+L*.20]){
    let d=anchor;
    if(inside&&!clearBay(d)){
      let open=false;
      for(let i=1;i<=42;i++){
        const at=anchor+Math.ceil(i/2)*(i%2?.34:-.34);
        if(at>begin+1&&at<end-1&&clearBay(at)){d=at;open=true;break}
      }
      if(!open)continue;
    }
    const [a,z,w,xc]=dims(d); if(w<2.0)continue;
    const x=xc;
    const wBoard=Math.min(w-.19,3.01);
    if(inside) {
      b.box(wall,x,hSign,d,wBoard,.64,.085);
      for(const hx of [-.7,.7])b.rod(meta,[x+hx,hSign+.31,d],[x+hx,Math.min(roof,hSign+1.1),d],.038);
      b.box(wall,x,hSign-.53,d,wBoard*.895,.331,.101);
      kit.display.userData.platformDisplay={opposite:!!deck.opposite};
      for(const face of [-1,1]){
        b.sign(kit.sign,x,hSign+.04,d+face*.051,wBoard-.12,.55,face===1?Math.PI:0);
        b.sign(kit.display,x,hSign-.53,d+face*.063,wBoard*.87,.30,face===1?Math.PI:0);
      }
    }else if(w>2.9&&fitsLandingFurniture(b,deck,x+side*.42,d,.095,.11)){
      b.box(meta,x+side*.42,y+1.31,d,.09,2.63,.10);
      kit.display.userData.platformDisplay={opposite:!!deck.opposite};
      b.sign(kit.display,x+side*.371,y+2.4,d,1.11,.22,-side*Math.PI*.5);
    }
  }
  if(park&&p.parkLevel==='red')parkRedDirectionBoards(b,park,deck,begin,end,y,roof,direction,deck.opposite?null:kit.display);
  if(p.stair&&L>42&&!deck.opposite){
    if(!b.portals.some(q=>q.side===deck.side))stairwell(b,deck,begin+L*.67,y,p,bright,kit,'steps',roof,park,architecture);
    stairwell(b,deck,begin+L*.28,y,p,bright,kit,'lift',roof,park);
  }
  if(p.feature==='band'&&!deck.opposite){
    const d=mid-L*.17,s=b.frameAt(d).spacing??4.35;
    kendallBand(b,-s*.5,y+.13,d,bright);
  }

}
export function createStation({route,stop,type,frame,headsign:displayHead='By order of service',direction,quality='high'}) {
  if(!route||!stop?.name||!frame)throw new TypeError('Station requires route, named stop and frame');
  const d=stop.d, inside=type==='tunnel', model=profile(route,stop,type,direction,displayHead);
  const streetKit=type==='street'?streetStationKit(route,stop):null,
    outdoor=referenceOutdoorKey(route,stop.parentId),p=streetKit?{...model,streetKit,referenceFinish:outdoor}:outdoor?{...model,referenceFinish:outdoor}:model;
  const {edge,height}=gaugeEnvelope(route),y=p.height??height;
  const side=stop.side??1, base=frame(d).position.clone();
  const b=maker(frame,base);
  const nav=platformNavigation({route,stop,type,frame,direction,headsign:displayHead});
  b.portals=nav.portals;b.obstacles=nav.obstructions;b.rampFurnitureZones=nav.rampFurniture;
  if(p.kind==='charles')b.artificial=new Map();
  b.frameAt.curve=frame.curve;b.frameAt.path=frame.path;b.frameAt.copleyPhysical=frame.copleyPhysical;b.frameAt.point=frame.point;
  const {platforms,walls}=platformSpecs(b.frameAt,d,edge,side,p,route,stop);
  const hl=platformHalfLength(route,stop),half=stationHalfLength(route,stop);
  const begin=d-hl,end=d+hl;
  const roof=Math.max(p.roof??5.65,inside?railY(route)+.13:0);
  const physical=stop.parentId===KENDALL&&route==='Red',copley=isPhysicalCopley(frame,stop);
  const [shellStart,shellEnd]=copleyShellLimits(frame,stop,half);
  const deckRange=deck=>{const mid=copley&&deck.opposite?copleyOppositeBerth(frame,stop):d;return [mid-hl,mid+hl]};
  const voids=physical?kendallCuts(frame,stop,platforms,y):isPhysicalCopley(frame,stop)?copleyCuts(frame,stop,platforms,y):stationVoids(nav.portals,roof,inside);
  b.setVoids(voids);
  const bright=inside?.175:.036;
  const kit=signKit(route,stop,displayHead,p,frame.path);
  const park=inside&&p.parkLevel?parkSigns(p.parkLevel):null;
  const dir=direction??frame.path?.direction;
  const architecture=inside&&!copley?planArchitecture(p.architecture,begin,end,platforms,walls,d=>b.frameAt(d).spacing??4.35,dir,nav.portals):null;
  let exterior=null;
  if(inside){
    const tint=new T.Color(p.wall);
    const reflectance=T.MathUtils.clamp(.24+.56*(.2126*tint.r+.7152*tint.g+.0722*tint.b),.25,.67);
    const {practical,active,nearby}=stationIrradiance(p.kind,{reflectance});
    b.practical=practical;b.irradiance=active;b.nearby=nearby;
    if(copley){
     b.compactFixtures();
     copleyTrackDetail(b,shellStart,shellEnd,roof,platforms.map(deck=>{
       const [begin,end]=deckRange(deck);return {...deck,begin,end};
     }),kit);
    }else stationSpecials(b,route,p,stop,begin,end,shellStart,shellEnd,roof,y,platforms,walls,quality);
    if(park)parkLandmarks(b,p.parkLevel,begin,end,roof,y,platforms,walls);
    if(architecture)architecturalCeiling(b,architecture.style,begin,end,roof,platforms,quality);
  }
  for(const deck of platforms) {
    const toward=deck.opposite?frame.path?.stops[0]?.name??displayHead:displayHead;
    const signs=deck.opposite?signKit(route,stop,toward,p):kit;
    platformFurnish(b,p,deck,...deckRange(deck),roof,y,inside,signs,bright,quality,park,dir,architecture,copley);
  }
  b.setVoids([]);
  for(const q of b.portals)if(q.leadKey===q.key)openingArchitecture(b,q,p,inside,roof,quality,kit,wantsPhysicalRoom(frame,q));
  b.setVoids(voids);
  for(const deck of platforms)addPlatformDeck(b,p,deck,stop,...deckRange(deck),y,inside,bright,quality,dir);
  if(inside){
    finishUndergroundHall(b,route,p,stop,begin,end,shellStart,shellEnd,platforms,walls,hl,roof,kit,y,quality,architecture,copley);
  } else {
    surfaceFeatures(b,route,stop,type,p,platforms,begin,end,y,kit);
    for(const deck of platforms)surfaceReferenceDetails(b,p.referenceFinish,deck,...deckRange(deck),y,quality);
    exterior=surfaceSurroundings(b,route,p,stop,platforms,begin,end,y,quality);
  }
  const active=platforms.find(x=>!x.opposite&&x.side===side)??platforms[0];
  const lamps=[],areas=[],clocks=[];
  if(quality!=='low'&&inside&&['kendall','park','north','south','atrium','aquarium','historic'].includes(p.kind)){
    for(const ratio of [-.54,.31]){
      const z=d+hl*ratio,s=b.frameAt(z).spacing??4.35;
      const x=active.edge(z,s)+active.side*.95;
      clocks.push(platformClock(b,x,Math.min(roof-.85,y+2.48),z));
    }
  }
  if(quality!=='low'){
    const white=p.kind==='charles'?'#fff0d4':p.kind==='atrium'?'#fff0d2':p.kind==='historic'?'#fff2dc':'#eaf0f6';
    for(const offset of inside?[-hl*.64,0,hl*.64]:p.street?[]:p.kind==='charles'?[-28.76,0,28.76]:[-hl*.21,hl*.22]){
      const z=d+offset,s=b.frameAt(z).spacing??4.35;
      const x=active.edge(z,s)+active.side*(p.kind==='charles'?2.08:.71);
      lamps.push(b.light(white,inside?(p.kind==='aquarium'?20.5:15.4):0,inside?14.5:10.5,x,inside?roof-.75:p.kind==='charles'?y+2.34:3.37,z));
    }
    if(inside){
      const count=quality==='high'?3:2;
      for(let i=0;i<count;i++){
        const l=b.area(white,0,.22,1.30,0,roof-.4,d);
        areas.push(l);
      }
    }
  }
  const result=b.finalize();
  result.group.name=`${stop.name} · ${lineName(route)}`;
  result.group.userData.station={id:stop.id,parentId:stop.parentId,name:stop.name,route,type,d,side,direction,half,platformHalfLength:hl,kind:p.kind,
    locationFidelity:!p.parkLevel&&!architecture&&!exterior&&!streetKit&&!p.outdoorPaving&&(p.kind==='old'||p.kind==='tram'||p.kind==='canopy')?'representative':'photo-referenced approximation'};
  if(architecture)result.group.userData.architecture={key:architecture.key,
    bays:architecture.bays.map(({side,kind,viewOnly,center,start,end,depth})=>({side,kind,viewOnly,center,start,end,depth}))};
  if(exterior)result.group.userData.exterior=exterior;
  if(streetKit)result.group.userData.streetArchitecture=streetKit.form;
  const aim=new T.Euler(-Math.PI*.5,0,0),qLamp=new T.Quaternion();
  const cold=new T.Color('#eff7ff'),warm=new T.Color('#fff0da');
  result.group.userData.lightingModel=inside?'fixture diffuse interreflection + fixed local rectangles':'outdoor sky and sun';
  result.update=({night=0,d:viewerD=stop.d,hour,time}={})=>{
    for(const setClock of clocks)setClock({hour,time});
    if(b.artificial){
      const k=T.MathUtils.smoothstep(night,.08,.82);
      for(const [mat,[lo,hi]]of b.artificial)mat.emissiveIntensity=lo+(hi-lo)*k;
    }
    if(!inside)for(const l of lamps)l.intensity=(p.canopy??.31)>0?Math.max(0,night-.36)*(p.kind==='charles'?27:24):0;
    const selected=areas.length?b.nearby(viewerD,areas.length):[];
    for(let i=0;i<areas.length;i++){
      const l=areas[i],p=selected[i];
      if(!p){l.intensity=0;continue;}
      const f=frame(p.d);
      // A source fades only at the edge of the selection radius; its geometry
      // and highlight are stable while the train or passenger moves.
      const visibility=1-T.MathUtils.smoothstep(Math.abs(viewerD-p.d),19,28);
      l.position.set(p.x,p.y-.055,0).applyQuaternion(f.quaternion).add(f.position).sub(base);
      aim.z=p.axis==='cross'?Math.PI*.5:0;
      l.quaternion.copy(f.quaternion).multiply(qLamp.setFromEuler(aim));
      l.width=Math.max(.12,p.width);l.height=Math.max(.23,p.length);
      l.color.copy(p.warm?warm:cold);
      l.intensity=(9+Math.min(1.3,p.power)*8)*visibility;
    }
  };
  return result;
}

export const createTunnel=createAuthenticTunnel;
