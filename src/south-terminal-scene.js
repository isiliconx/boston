import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {mapped,masonry,print,stateNoise} from './landmark-state-materials.js';
import {SOUTH_TERMINAL as S,southBelts,southGround} from './south-terminal-motion.js';
import {SOUTH_TERMINAL_LIFT as E,makeSouthTerminalWithLift} from './south-terminal-lift-motion.js';
import {makeSouthTerminalLiftArt} from './south-terminal-lift-art.js';
import {makeSouthTerminalFacade} from './south-terminal-facade.js';
import {makeSouthTerminalUnpaidCorridor} from './south-terminal-unpaid-corridor.js';
import {makeSouthMezzanineScene} from './south-mezzanine-scene.js';
import {makeSouthDeweyStreetArt} from './south-dewey-street-art.js';
import {makeSouthDeweyBackdrop} from './south-dewey-backdrop.js';
import {makeSouthDeweyParkArt} from './south-dewey-park-art.js';
import {southDeweyGrade} from './south-dewey-walk.js';

const dim=S.stair,base=S.heights.concourse,ends=S.edge,gate=S.corridor;
function aggregate(seed,{warm=false,veins=false}={}){
 const c=document.createElement('canvas'),n=document.createElement('canvas');
 c.width=c.height=n.width=n.height=896;
 const a=c.getContext('2d'),b=n.getContext('2d'),pix=a.createImageData(896,896),bump=b.createImageData(896,896),r=stateNoise(seed);
 for(let y=0;y<896;y++)for(let x=0;x<896;x++){
  const i=(x+y*896)*4,k=r(),t=r(),u=r();
  const cloud=Math.sin(x/73+Math.sin(y/113)*.87)*Math.sin(y/99+x/218);
  const seam=veins?Math.sin(.02*x+.009*y+3*Math.sin(x/200+Math.sin(y/122)))*.6:0;
  const speck=(k-.45)*(warm?64:69)+(t>.83?36:t<.12?-28:0);
  const val=(warm?79:101)+speck+cloud*11+seam*19+u*7;
  pix.data[i]=val+(warm?70:9);pix.data[i+1]=val+(warm?23:7);pix.data[i+2]=val+(warm?9:4);pix.data[i+3]=255;
  bump.data[i]=bump.data[i+1]=bump.data[i+2]=135+(k-.49)*45+cloud*9+seam*15;bump.data[i+3]=255;
 }
 a.putImageData(pix,0,0);b.putImageData(bump,0,0);
 return new T.MeshPhysicalMaterial({map:mapped(T,c),bumpMap:mapped(T,n,{color:false}),bumpScale:.0067,
 roughness:warm?.55:.60,metalness:.09,clearcoat:.31,clearcoatRoughness:.38,side:T.DoubleSide});
}
const svgSign=(lines,theme)=>print(T,920,236,(a,w,h)=>{
 const colors=theme==='terminal'?['#d7d4c7','#262c2b','#ffd029']:theme==='contrast'?['#263036','#e7ebd6','#e8dec6']:['#dedad0','#29241f','#474043'];
 a.fillStyle=colors[0];a.fillRect(0,0,w,h);
 a.fillStyle=colors[1];a.textAlign='center';a.textBaseline='middle';
 for(const [i,line]of lines.entries()){a.font='bold '+(i===0?91:46)+'px Arial';a.fillText(line,w*.5,lines.length===1?h*.54:80+i*92,w-24);}
 if(theme==='terminal'){a.fillStyle=colors[2];a.fillRect(17,151,89,32);a.fillStyle='#1c221f';a.font='bold 28px Arial';a.fillText('EXIT',62,166);}
});
const sign=(group,m,x,y,z,width,height,rotation=Math.PI)=>{
 const mesh=new T.Mesh(new T.PlaneGeometry(width,height),m);mesh.position.set(x,y,z);mesh.rotation.y=rotation;group.add(mesh);return mesh;
};
function light(group,x,y,z,i,size=6,shade=0xffebcf){
 const a=new T.PointLight(shade,i,size,1.67);a.position.set(x,y,z);group.add(a);
}
function floorBatch(group){
 const materials=new Map();
 return {
  add(m,x0,x1,z0,z1,grad,repeat=1.0){
   if(!materials.has(m))materials.set(m,[[],[]]);
   const [v,u]=materials.get(m),row=Math.max(1,Math.ceil((x1-x0)/.71)),col=Math.max(1,Math.ceil((z1-z0)/.71));
   for(let j=0;j<col;j++)for(let i=0;i<row;i++){
    const a=x0+(x1-x0)*i/row,b=x0+(x1-x0)*(i+1)/row,c=z0+(z1-z0)*j/col,d=z0+(z1-z0)*(j+1)/col;
    for(const [x,z]of [[a,c],[a,d],[b,c],[b,c],[a,d],[b,d]]){v.push(x,grad(x,z),z);u.push(x/repeat,z/repeat);}
   }
  },
  finish(){
   for(const [m,[p,u]]of materials){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.computeVertexNormals();
    const r=new T.Mesh(g,m);r.receiveShadow=true;group.add(r);
   }
  }
 };
}
export function makeSouthTerminalScene({quality='medium',upRunning=true,downRunning=true,liftRunning=true,extend=false,dewey=false}={}){
 const k=landmarkKit('South Station · main terminal stair',quality),{group,box,rod,cyl,mat,slab}=k,rand=stateNoise(10362);
 const traveler=makeSouthTerminalWithLift({upRunning,downRunning,liftRunning}),m=traveler.station;
 const extra=extend?makeSouthMezzanineScene({quality}):null;if(extra)group.add(extra.root);
 const city=dewey?[makeSouthDeweyStreetArt({quality}),makeSouthDeweyBackdrop({quality,parkBackdrop:false}),
  makeSouthDeweyParkArt({quality,ground:southDeweyGrade})]:null;
 if(city)for(const m of city)group.add(m.root);
 const [lx,lz]=E.world;
 const gray=aggregate(23342),red=aggregate(67891,{warm:true}),goldstone=aggregate(9527,{warm:true,veins:true});
 goldstone.color.set(0xbcc2b1);
 const soft=mat(0xbeb7a9,.88),cream=mat(0xb2ad9d,.86),plaster=mat(0xc0bbb2,.71),
  brass=mat(0xb6a06c,.32,.73),bronze=mat(0x806243,.44,.63),steel=mat(0xacaaa0,.43,.67),
  gasket=mat(0x27282a,.76,.22),tread=mat(0x53524f,.69,.48),lip=mat(0xb1a55d,.58,.58),
  brassDark=mat(0x6f5d43,.60,.45),dark=mat(0x3e443e,.77,.22),rubber=mat(0x272b2b,.76);
 const glass=new T.MeshPhysicalMaterial({color:0x9da89d,opacity:.235,roughness:.155,
  clearcoat:.49,metalness:.17,transparent:true,depthWrite:false,side:T.DoubleSide});
 const window=new T.MeshPhysicalMaterial({color:0x8495a0,opacity:.36,roughness:.136,
  clearcoat:.41,metalness:.29,transparent:true,depthWrite:false,side:T.DoubleSide});
 const lum=new T.MeshStandardMaterial({color:0xf1e9d3,emissive:0xfff0da,emissiveIntensity:1.55,roughness:.20});
 const orange=new T.MeshStandardMaterial({color:0xb14524,emissive:0xc44117,emissiveIntensity:.22,roughness:.74});
 const transitBlue=new T.MeshStandardMaterial({color:0x365f7b,emissive:0x184366,emissiveIntensity:.18,roughness:.74});
 const road=masonry(T,{kind:'road'}),pavers=masonry(T,{kind:'pave',muted:true});
 pavers.color.set(0xd0c7b8);road.side=pavers.side=T.DoubleSide;
 const floors=floorBatch(group);
 const top=(x,z)=>southGround({x,z,zone:'ground'});
 const atY=y=>()=>y;
 // The upper floor is made around the stair-and-two-belt void, not a
 // covered floor that disappears against the player's view.
 const hallB=[[-12.10,12.1,-12.8,ends.before],[-10.06,-ends.x,ends.before,ends.after],
  [ends.x,10.06,ends.before,ends.after],[-12.10,12.10,ends.after,S.streetEntry+.045],
  [-dim.half,dim.half,ends.before,dim.head],[-1.51,-1.159,ends.before,dim.foot+.21],[1.16,1.435,ends.before,dim.foot+.25],[11.68,lx-1.20,-11.70,-4.12],[lx-1.2,lx+1.20,lz+1.12,-4.13],[-2.66,-1.45,ends.before,southBelts[1].head],
  [1.43,2.64,ends.before,southBelts[0].head]];
 for(const [a,b,c,d]of hallB){
  floors.add(gray,a,b,c,d,atY(0),1.20);
  box((a+b)*.5,-.187,(c+d)*.5,b-a,.34,d-c,soft);
  for(let x=Math.ceil(a/3.18)*3.18;x<b-.03;x+=3.18){
   floors.add(red,x-.165,x+.165,c,d,atY(.002),1.08);
  }
  for(let z=Math.ceil(c/3.28)*3.28;z<d-.035;z+=3.28)floors.add(red,a,b,z-.176,z+.176,atY(.002),1.08);
 }
 for(const [a,b,c,d]of [[-3.255,3.255,dim.foot,gate.z+.04],[-3.211,-2.685,7.64,dim.foot],[2.666,3.18,7.65,dim.foot]]){
  floors.add(red,a,b,c,d,atY(base),1.03);
  for(let x=-2.82;x<3.18;x+=1.16){
   if(x<=a+.025||x>=b-.025)continue;
   floors.add(gray,x-.044,x+.044,c,d,atY(base+.003),1.23);
  }
  for(let z=c+.64;z<d-.088;z+=1.19)floors.add(gray,a,b,z-.043,z+.043,atY(base+.003),1.23);
  box((a+b)*.5,base-.122,(c+d)*.5,b-a,.225,d-c,cream);
 }
 // Ground datum belongs to the mapped apron; the 2025 tower remains
 // behind the arched historic face. Local +Z deepens into the subway,
 // so face the upper entrance shell the opposite way.
  const shaft=makeSouthTerminalLiftArt({quality});shaft.root.position.set(lx,0,lz);group.add(shaft.root);
 // The east upper corridor is an actual hole in the railroad lobby's
 // peripheral wall. The elevator is not hidden behind an interactive block.
 for(let x=12.0;x<lx-1.32;x+=1.29){
  box(x,3.09,-7.948,1.282,.134,4.06,plaster);
  box(x,1.58,-4.09,1.275,3.15,.142,cream);
  box(x,.081,-4.204,1.275,.162,.122,goldstone);
  box(x,1.58,-11.77,1.282,3.15,.164,cream);
  box(x,.090,-11.65,1.276,.179,.092,goldstone);
  if(Math.round(x)%2===0){
   box(x,2.997,-6.22,.718,.052,.109,lum);
   light(group,x,2.83,-6.18,5.7,4.7,0xffe6d0);
  }
 }
 box(lx-1.66,1.282,-4.082,.853,2.561,.172,cream);
 box(lx+1.201,1.27,lz+4.36,.124,2.532,.763,cream);
 box(lx-1.17,2.457,-6.57,2.63,.142,4.88,plaster);
 box(lx,0.005,-5.32,2.29,.010,.139,bronze);
 const sightLift=svgSign(['ELEVATOR','RED LINE / SILVER LINE'],'contrast');
 sign(group,sightLift,lx-1.92,2.21,-4.21,1.61,.38,Math.PI*1.5);
 sign(group,sightLift,12.027,2.58,-8.22,1.49,.31,Math.PI*1.5);
 box(12.023,2.585,-8.22,.083,.322,1.51,bronze);
 // The photographed basement only covers the lift, narrow hall and
 // short return. Don't route through a locked service doorway or invent
 // an internal splice to the physically separate demonstration stair.
 const fEnd=lz+8.39;
 box(lx-2.268,base-.086,fEnd,2.148,.169,1.766,gray);
 box(lx-2.254,base+2.449,fEnd,2.217,.087,1.776,plaster);
 box(lx-2.265,base+1.219,lz+7.493,2.192,2.445,.121,cream);
 box(lx-2.265,base+1.219,lz+9.423,2.192,2.445,.121,cream);
 box(lx-3.42,base+.101,fEnd,.185,.20,1.77,bronze);
 for(let j=0;j<15;j++)box(lx-3.398,base+.79,lz+7.68+j*.102,.037,1.314,.017,bronze);
 for(const y of [.25,1.397])box(lx-3.398,base+y,fEnd,.043,.043,1.667,steel);
 box(lx-3.476,base+1.208,fEnd,.12,2.407,1.868,cream);
 sign(group,svgSign(['END OF PLAYABLE STUDY'],'contrast'),lx-3.367,base+1.166,fEnd,1.14,.19,Math.PI*.5);
 box(lx-2.33,base+2.381,lz+8.36,.789,.042,.172,lum);
 light(group,lx-2.35,base+2.11,lz+8.16,5.9,4.49,0xffedde);
 const facade=makeSouthTerminalFacade({quality});
 facade.root.position.set(S.entryX,0,S.streetEntry);facade.root.rotation.y=Math.PI;group.add(facade.root);
 const outside=(x0,x1,z0,z1)=>floors.add(pavers,x0,x1,z0,z1,top,1.39);
 if(extend) {
  // Open a real setback for the pyramid and keep street pavement off
  // the central flight. Cropped floor bounds are a study perimeter.
  outside(-29,8.4,S.streetEntry,dewey?39.59:40.5);
  if(!dewey)outside(8.4,31,39.63,40.5);
  outside(24.3,31,S.streetEntry,39.64);
 }else outside(-29,31,S.streetEntry,40.5);
 for(let x=-24.0;x<(extend?8.35:30);x+=3.37)floors.add(gray,x-.073,x+.073,S.streetEntry+.12,40.21,(x,z)=>top(x,z)+.006,1.2);
 for(let z=S.streetEntry+1.99;z<40.2;z+=3.64)floors.add(gray,-28.7,extend?8.4:31,z-.055,z+.055,(x,z)=>top(x,z)+.006,1.2);
 if(!dewey){
 floors.add(road,-59,59,40.5,54.08,()=>-.225,1.56);
 floors.add(pavers,-66,60,54.10,75.85,()=>-.10,1.12);
 for(let i=0;i<33;i++){
  const x=i*1.14-17.1;
  box(x,-.113,40.45,1.122,.21,.22,goldstone);
  if(i>=13&&i<22)box(x,-.220,47.22,.56,.005,11.81,i%2?soft:gray);
 }
 }
 for(let i=0;i<18;i++)for(const x of extend?[-22.0]:[-22.0,16.7,24.1]){
  const z=S.streetEntry+.84+i*.78;
  box(x,top(x,z)+.008,z,.71,.018,.039,mat(0x5a524b,.80));
 }
 // Distant buildings close the real Dewey Square sightlines when
 // walking toward the street. No modeled door through these silhouettes.
 if(!dewey)for(const [x,z,w,d,h,paint]of [[-26,61,20,10,42,0xa59987],[20,59,19,10,53,0x966e58],[-53,49,27,21,63,0x8c8d87],
  [43,52,24,22,38,0x8e8b7e],[.8,73,22,13,33,0x737875],[65,61,24,17,48,0x8d8173]]){
  box(x,h*.5,z,w,h,d,mat(paint,.79));
  for(let y=3.04;y<h-1.2;y+=2.85)for(let p=-w/2+1.28;p<w*.5-.85;p+=2.01){
   box(x+p,y,z-d/2-.04,1.42,1.52,.082,mat(0x354a52,.30,.40));
   box(x+p,y-.81,z-d/2-.115,1.68,.077,.142,cream);
  }
 }
 // Three gallery roof coffers, their stone columns and the street
 // vestibule light source really frame a room at both ends of the stair.
 const ceil=4.46;
 for(let j=0;j<11;j++){
  const z=-10.42+j*3.42;if(z>S.streetEntry-1.4)continue;
  box(0,ceil+.065,z,24.2,.23,3.419,plaster);
  box(0,ceil-.019,z+1.416,23.83,.115,.436,cream);
  if(z>0&&z<16)for(const e of [-1,1]){
   box(e*8.10,3.998,z+.26,.046,.726,3.49,soft);
   box(e*8.12,4.011,z+.26,.028,.601,3.44,gasket);
  }
  for(const x of [-10.2,-5.83,5.85,10.18]){
   box(x,ceil-.034,z,.226,.142,3.399,soft);
   cyl(x+.35,ceil-.129,z,.101,.093,.036,steel,14);
   cyl(x+.351,ceil-.153,z,.063,.068,.019,lum,14);
  }
 }
 box(0,ceil+.135,7.22,24.24,.120,40.44,plaster);
 box(0,4.20,-12.47,24.31,.62,.633,soft);
 box(0,4.31,S.streetEntry-.24,23.84,.57,.548,soft);
 for(const z of [-1.63,4.42,11.04,17.48,23.38]){
  for(const x of [-5.25,5.05]){
   cyl(x,2.217,z,.517,.583,4.34,goldstone,24);
   cyl(x,.105,z,.613,.616,.209,bronze,24);
   cyl(x,.251,z,.584,.627,.127,goldstone,24);
   cyl(x,4.271,z,.706,.493,.162,bronze,24);
   cyl(x,4.393,z,.697,.719,.083,goldstone,24);
   cyl(x,2.82,z,.531,.542,.135,gasket,24);
   if(z<18&&z>-.2)light(group,x,3.86,z,7.4,8.4,0xfff1de);
  }
 }
 // Brick-toned polished well retained as architecture at the edge of
 // the two escalators and the fixed central aisle.
 for(const e of [-1,1]){
  const x=e*ends.x;
  box(x+e*.055,-2.236,(ends.after+ends.before)*.5,.19,4.46,ends.after-ends.before,goldstone);
  box(x,.478,(ends.after+ends.before)*.5,.177,.955,ends.after-ends.before,goldstone);
  box(x,.989,(ends.after+ends.before)*.5,.236,.089,ends.after-ends.before,gray);
  rod([x,1.159,ends.before+.25],[x,1.158,ends.after-.17],.031,brass,12);
  for(let z=ends.before+.375;z<ends.after-.22;z+=1.18){
   rod([x,.997,z],[x,1.155,z],.023,bronze,9);
   box(x,.974,z,.169,.011,.012,brassDark);
  }
  for(let i=0;i<9;i++){
   const a=(i/9)*1.59,b=((i+1)/9)*1.59,xx=x-e*.309;
   const p=[xx+e*.309*Math.cos(a),1.16,ends.before+.25-.309*Math.sin(a)];
   const q=[xx+e*.309*Math.cos(b),1.16,ends.before+.25-.309*Math.sin(b)];
   rod(p,q,.031,brass,11);
  }
  // Angled window frames close the exterior side but leave the public
  // arcade around the opening wide enough for the whole street route.
  for(const [a,b] of e<0?[[-10.625,25.63]]:[[-10.63,-9.81],[-4.29,25.63]])
   box(e*11.96,2.02,(a+b)*.5,.21,4.1,b-a,soft);
  for(let z=-8.91;z<S.streetEntry-.82;z+=2.45){
   if(e>0&&z<-3.02)continue;
   const x=e*11.78;
   box(x,2.25,z,.035,3.24,2.31,window);
   box(x+e*.159,2.25,z,.09,3.28,2.34,mat(z>13.5?0x90adb9:0x485e66,.66,.12));
   if(z>13.0){
    box(x+e*.073,1.28,z+.58,.048,1.91,.933,mat(0x635948,.68));
    box(x+e*.069,2.54,z-.54,.049,.74,.93,mat(0xad9b80,.75));
    box(x-e*.069,.063,z,.11,.078,2.35,gray);
   }
   for(const zz of [-1.14,0,1.14])box(x-e*.044,2.26,z+zz,.058,3.27,.036,bronze);
   for(const y of [.62,1.22,2.58,3.89])box(x-e*.072,y,z,.062,.052,2.34,bronze);
  }
 }
 box(0,.480,ends.after,6.53,.96,.182,goldstone);
 box(0,.997,ends.after,6.54,.078,.235,gray);
 rod([-3.22,1.154,ends.after],[3.22,1.154,ends.after],.029,brass,11);
 for(let x=-3.09;x<3.12;x+=.74)rod([x,1.001,ends.after],[x,1.158,ends.after],.022,bronze,9);
 // Long luminous tapered overhang visible in the 2026 photograph.
 // Builder uses real sloped slabs, without low obstacles hanging in
 // the path at eye height under the outgoing treads.
 const soffit=new T.BufferGeometry(),soffitUv=[],soffitP=[];
 const soffitY=z=>3.629-z*.177;
 const anchor=[
  [-2.31,soffitY(-1.25),-1.25],[2.31,soffitY(-1.25),-1.25],
  [-1.08,soffitY(12.18),12.18],[1.08,soffitY(12.18),12.18]];
 for(const i of [0,1,2,1,3,2]){soffitP.push(...anchor[i]);soffitUv.push(anchor[i][0]*.3,anchor[i][2]*.3);}
 soffit.setAttribute('position',new T.Float32BufferAttribute(soffitP,3));soffit.setAttribute('uv',new T.Float32BufferAttribute(soffitUv,2));soffit.computeVertexNormals();
 const downShade=plaster.clone();downShade.side=T.DoubleSide;
 group.add(new T.Mesh(soffit,downShade));
 for(const e of [-1,1]){
  rod([e*2.337,3.85,-1.25],[e*1.082,1.478,12.17],.066,steel,10);
  rod([e*2.147,3.844,-1.24],[e*.94,1.473,12.18],.027,lum,9);
  for(let z=.3;z<12.2;z+=1.21){
   const y=soffitY(z),x=e*(2.04-(z/12.2)*1.10);
   cyl(x,y-.02,z,.074,.071,.037,lum,12);
   if(z<8&&Math.round(z)%3===1)light(group,x,y-.21,z,6.65,5.1,0xffeed3);
  }
 }
 rod([0,3.848,-1.24],[0,1.472,12.17],.012,soft,7);
 box(0,-1.156,12.20,6.51,2.40,.230,goldstone);
 box(0,1.726,12.18,2.317,.592,.225,plaster);
 // Close both real framing slots around the moving decks. These
 // below-tread riser masses remove blue through-gaps without filling
 // the physical walking holes; head and toe still stay traversable.
 for(const e of [-1,1]){
  for(let z=0.09;z<11.83;z+=.258){
   const h=base*Math.min(1,z/dim.foot);
   box(e*1.287,(base-.128+h)*.5,z,.282,Math.max(.14,h-base+.128),.272,goldstone);
   box(e*2.907,(base-.12+h)*.5,z,.357,Math.max(.14,h-base+.12),.271,goldstone);
  }
  box(e*2.87,base+.086,10.58,.725,.172,3.411,goldstone);
 }
 box(0,-.719,-12.36,24.15,.794,.301,soft);
 box(0,1.945,-12.62,24.15,3.96,.398,mat(0x6e655c,.87));
 for(let j=-4;j<=4;j++){
  const x=j*2.34;box(x,1.58,-12.381,2.18,2.44,.069,mat(j%3?0x575650:0x4f433e,.71));
  box(x,2.84,-12.351,2.19,.222,.088,bronze);
  if(j===-2||j===3)box(x,1.231,-12.307,1.46,.99,.091,mat(0x746760,.74));
 }
 // Neutral information and retail fittings add believable visual
 // activity at the scale of the photographed headhouse, not giant empty spans.
 // The T-facing west/east vestibule strip sits above the upper
 // rear gallery. Warm indoor mosaic remains visible between it and
 // the external sunlight, rather than a line of flat gray panels.
 for(const e of [-1,1]){
  const x=e*6.55;
  for(let i=-1;i<=1;i++){
   box(x+i*.71,2.337,19.86,.74,3.21,.18,mat(0x6d8f9f,.57,.25));
   box(x+i*.71,2.337,19.73,.684,3.15,.044,window);
   box(x+i*.71,1.69,19.70,.634,.045,.074,steel);
   box(x+i*.71,3.221,19.69,.655,.057,.086,bronze);
  }
  for(let i=-2;i<=1;i++)box(x+(i+.5)*.713,2.27,19.698,.045,3.44,.111,bronze);
  sign(group,svgSign([e<0?'ATLANTIC AVE':'SUMMER STREET','MAIN TERMINAL'],'terminal'),x,3.687,19.65,2.36,.254,Math.PI);
  box(x,.344,19.78,2.28,.644,.32,goldstone);
 }
 for(const [x,z,type]of [[-7.7,2.37,0],[7.91,3.60,1],[-9.61,9.85,2],[8.1,17.43,1],[-7.48,21.58,0]]){
  const n=type===0?transitBlue:type===1?orange:brassDark;
  if(type!==2){
   box(x,3.52,z,1.49,.91,.052,n);
   for(const dx of [-.54,.54])rod([x+dx,4.21,z],[x+dx,3.94,z],.014,steel,6);
   sign(group,svgSign(type===0?['SOUTH STATION','INFORMATION']:['BOSTON','CONNECTING TRAINS'],'contrast'),x,3.53,z+.037,1.39,.801,0);
  }else{
   box(x,.727,z,.48,1.458,.438,bronze);box(x,1.155,z+.215,.351,.385,.042,transitBlue);box(x,.413,z+.226,.231,.164,.024,steel);
  }
 }
 const overhead=svgSign(['EXIT','ATLANTIC AVE / SUMMER ST'],'terminal');
 sign(group,overhead,0,3.056,S.streetEntry-.79,5.57,.419,Math.PI);
 const ways=svgSign(['SOUTH STATION','RED LINE · SILVER LINE'],'contrast');
 sign(group,ways,0,2.83,-6.21,3.74,.405,0);
 // Central bronze hand rail splits the photographed fixed flight. The
 // two separate moving belts share neither a timetable nor a direction.
 const run=dim.foot/dim.risers;
 for(let j=0;j<dim.risers;j++){
  const z=(j+.5)*run,y=-(j+1)*dim.rise;
  box(0,y-.099,z,dim.half*2+.003,.196,run+.004,red);
  box(0,y+.0012,z-run*.464,dim.half*2-.022,.013,.062,bronze);
  for(let i=0;i<5;i++)box(0,y+.009,z-run*.373+i*.012,dim.half*2-.072,.005,.005,brassDark);
 }
 for(const x of [-1.06,0,1.06]){
  rod([x,.945,-.49],[x,.925,.06],.028,brass,12);
  rod([x,.925,.06],[x,base+.93,dim.foot-.06],.028,brass,12);
  rod([x,base+.93,dim.foot-.06],[x,base+.935,dim.foot+.53],.028,brass,12);
  for(let i=.09;i<dim.foot;i+=1.44){
   const y=base*Math.min(1,i/dim.foot);
   rod([x,y+.026,i],[x,y+.917,i],.023,bronze,9);cyl(x,y+.031,i,.051,.056,.055,bronze,12);
  }
 }

 const car=[];const unit=new T.BoxGeometry();
 function skill(p){return new T.Matrix4().compose(new T.Vector3(...p[0]),new T.Quaternion(),new T.Vector3(...p[1]));}
 for(const b of southBelts){
  const horiz=(z)=>b.rise(z),skirt=(e)=>b.x+e*(b.half+.075),shoulder=(e)=>b.x+e*(b.half+.128);
  for(let z=b.head;z<b.foot-.002;z+=.250){
   const q=Math.min(b.foot,z+.25),len=q-z,mid=(q+z)*.5,y=horiz(mid);
   for(const e of [-1,1]){
    box(skirt(e),y-.113,mid,.208,.239,len+.011,steel);
    box(b.x+e*(b.half-.008),y+.048,mid,.075,.108,len+.011,gasket);
   }
  }
  // Side glass is a sloped quadrilateral with a shaped tendril handrail.
  const rp=[],uv=[],dy=.812;
  for(const e of [-1,1]){
   const x=shoulder(e);
   const railY=z=>{
    const approach=Math.min(1,Math.max(0,(z-b.head)/.642),Math.max(0,(b.foot-z)/.642));
    return horiz(z)+.09+(dy-.09)*approach;
   };
   for(let z=b.head;z<b.foot-.003;z+=.253){
    const q=Math.min(b.foot,z+.253),a=[x,horiz(z)+.101,z],c=[x,railY(z)-.021,z],
     d=[x,horiz(q)+.101,q],e=[x,railY(q)-.021,q];
    if(Math.max(c[1]-a[1],e[1]-d[1])>.008)
     for(const [i,p]of [a,d,c,d,e,c].entries()){rp.push(...p);uv.push((i%3)*.5,p[1]);}
    rod([x,railY(z),z],[x,railY(q),q],.041,rubber,9);
    rod([x,horiz(z)+.097,z],[x,horiz(q)+.097,q],.024,steel,6);
    if(Math.round((z-b.head)/.253)%5===1&&z>b.head+.69&&z<b.foot-.67)
     rod([x,horiz(z)+.097,z],[x,railY(z)-.036,z],.011,bronze,7);
   }
  }
  const glassGeo=new T.BufferGeometry();glassGeo.setAttribute('position',new T.Float32BufferAttribute(rp,3));
  glassGeo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));glassGeo.computeVertexNormals();group.add(new T.Mesh(glassGeo,glass));
  for(const [z,y]of [[b.head-.027,0],[b.foot+.029,base]]){
   box(b.x,y-.049,z,1.318,.092,.407,steel);
   box(b.x,y+.003,z,1.216,.007,.042,lip);
   for(let j=-14;j<15;j++)box(b.x+j*.041,y+.004,z,.018,.006,.331,bronze);
  }
  if(!m.running[b.name]){
   for(const z of [b.head-.39,b.foot+.40]){
    const y=z<0?0:base;
    for(const dx of [-.531,.531]){
     box(b.x+dx,y+.527,z,.118,1.054,.099,gasket);
     box(b.x+dx,y+.037,z,.25,.073,.27,brassDark);
    }
    box(b.x,y+.918,z,1.16,.178,.073,orange);
    sign(group,svgSign(['TEMPORARILY STOPPED'],'contrast'),b.x,y+.918,z-.044,.80,.101,Math.PI);
   }
  }
  const n=58,rises=new T.InstancedMesh(unit,tread,n),edges=new T.InstancedMesh(unit,lip,n),grooves=new T.InstancedMesh(unit,bronze,n*12);
  for(const a of [rises,edges,grooves]){a.frustumCulled=false;a.receiveShadow=true;a.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(a);}
  car.push({b,rises,edges,grooves});
 }
 // Lower glazed opening is a walkable threshold. Nothing in the
 // unphotographed end can masquerade as a transport door or gate.
 const lower=makeSouthTerminalUnpaidCorridor({quality,width:gate.half*2,length:extend?19.07:gate.length});
 lower.root.position.set(0,base,gate.z);group.add(lower.root);
 for(const e of [-1,1]){
  box(e*3.29,base+1.18,12.03,.143,2.35,5.94,goldstone);
  box(e*3.18,base+2.375,12.74,.34,.19,3.57,plaster);
  box(e*2.57,base+1.178,14.51,1.349,2.35,.138,goldstone);
  box(e*2.15,base+1.13,13.48,.029,1.26,1.728,glass);
 }
 box(0,base+2.371,13.34,6.62,.143,2.51,plaster);
 box(0,base+2.316,13.37,2.32,.029,.122,lum);
 light(group,0,base+2.01,12.93,7.95,5.7,0xffe4cf);
 const exit=svgSign(['SOUTH STATION','AMTRAK / COMMUTER RAIL'],'contrast');
 sign(group,exit,0,base+2.232,gate.z+.24,2.21,.269,0);
 // This short layout ends at a visible temporary work-zone barrier.
 // Label that honestly as preview scope, not a permanent station wall.
 if(!extend){
 const bx=gate.maxPreview+.27;
 for(const dx of [-1.56,1.57]){
  box(dx,base+.062,bx,.37,.118,.31,brassDark);
  box(dx,base+.75,bx,.12,1.50,.106,gasket);
 }
 box(0,base+.822,bx,3.14,.103,.078,steel);
 for(let i=-16;i<=16;i++)box(i*.087,base+.817,bx,.017,1.12,.035,bronze);
 box(0,base+1.161,bx,2.01,.302,.068,orange);
 sign(group,svgSign(['END OF PLAYABLE STUDY'],'contrast'),0,base+1.16,bx-.051,1.92,.242,Math.PI);
 box(0,base+1.119,gate.z+gate.length+.08,3.73,2.24,.17,cream);
 }
 const indoorAmbience=(group)=>{for(const [x,z]of [[.18,-6],[-.66,9.35],[.32,17.4],[0,24.0]])light(group,x,3.73,z,11.4,9.7,0xffeddb);};
 indoorAmbience(group);floors.finish();k.finish();
 function update(t=0,night=0,lift=traveler.initial(),fare=null){
  shaft.update(lift);extra?.update(night,fare);
  if(city)for(const m of city)m.update({night,time:t,ordinal:213});
  facade.update?.(night);
  for(const {b,rises,edges,grooves}of car){
   const parts=b.plates(t,m.running[b.name]);
   for(const [i,p]of parts.entries()){
    const d=p.z2-p.z1,z=(p.z2+p.z1)*.5;
    rises.setMatrixAt(i,skill([[b.x,p.y-p.h*.5,z],[1.188,p.h,d+.0005]]));
    edges.setMatrixAt(i,skill([[b.x,p.y+.003,b.direction<0?p.z1+.010:p.z2-.010],[1.182,.008,.024]]));
    for(let n=0;n<12;n++)grooves.setMatrixAt(i*12+n,skill([[b.x-(5.5-n)*.094,p.y+.004,z],[.011,.009,d-.001]]));
   }
   rises.count=edges.count=parts.length;grooves.count=parts.length*12;
   for(const a of [rises,edges,grooves])a.instanceMatrix.needsUpdate=true;
  }
 }
 update(0,0);
 return {root:group,update,motion:m,traveler,dispose(){disposeDistrict(group)}};
}
