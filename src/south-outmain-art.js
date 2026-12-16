import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {masonry,mapped,print,stateNoise} from './landmark-state-materials.js';

// This is the southeastern pyramid alongside the railroad headhouse
// (GTFS door-sstat-outmain / 2, sstat-007 / 008), not the nearly identical
// northeast/Federal Reserve door 3 from June 2025 and September 2022.
// Exterior: Commons Southeast headhouse at South Station, June 2025.
// Interior: Commons South Station Red Line southeast headhouse Oct 2024 2.
// Local forward +z is down the steps. Feet, pavement, treads and collision
// belong to the caller; section geometry below the photographed enclosure is
// reconstructed, not surveyed. No corridor, fare gate or rail joins here.
export const SOUTH_OUTMAIN_ART=Object.freeze({
 anchor:Object.freeze([-71.055071,42.352363]),heading:296.15,clearWidth:2.18,stairStart:1.85,stairRun:9.594,drop:5.13,
 coveredLength:8.25,outerHalf:1.97,entryClearWidth:1.55,entryHeight:2.20,riserCount:30,middleLanding:Object.freeze([6.13,7.12])
});
function translucentGlass(quality){
 const make=(color,opacity,roughness,metalness)=>new T.MeshPhysicalMaterial({
  color,roughness,metalness,transparent:opacity<1,opacity,side:T.DoubleSide,
  clearcoat:.54,clearcoatRoughness:.27,depthWrite:opacity===1
 });
 const clear=make(0x84a6b2,.29,.26,.21), glazed=[
  make(0xadbabd,1,.61,.14),make(0xb3bcb7,1,.65,.13),make(0xc1c5bd,1,.68,.13),make(0xabb5b5,1,.68,.15)
 ];
 if(typeof document!=='undefined'){
  const size=quality==='low'?128:256,c=document.createElement('canvas');c.width=c.height=size;
  const g=c.getContext('2d'),r=stateNoise(5028),d=g.createImageData(size,size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const i=4*(y*size+x),dist=Math.min(x,y,size-1-x,size-1-y);
   const v=197+(r()-.5)*11+14*(y/size)-32*Math.exp(-dist*.147)+Math.sin(x*.061+y*.018)*2.3;
   d.data[i]=v+1;d.data[i+1]=v+4;d.data[i+2]=v+3;d.data[i+3]=255;
  }
  g.putImageData(d,0,0);
  const tex=mapped(T,c,{tile:false});for(const m of glazed)m.map=tex;
 }
 return {clear,glazed};
}
export function makeSouthOutmainArt(options={}){
 const {quality='medium',clearWidth=SOUTH_OUTMAIN_ART.clearWidth,stairStart=SOUTH_OUTMAIN_ART.stairStart,
  stairRun=SOUTH_OUTMAIN_ART.stairRun,drop=SOUTH_OUTMAIN_ART.drop,
  middleLanding=SOUTH_OUTMAIN_ART.middleLanding,gradeY,floorAt,centerRail=true}=options;
 const end=stairStart+stairRun;
 const lo=middleLanding?.[0]??stairStart,hi=middleLanding?.[1]??stairStart;
 const grade=gradeY??floorAt??(z=>-drop*Math.max(0,Math.min(1,(z-stairStart-Math.max(0,Math.min(z-lo,hi-lo)))/(stairRun-(hi-lo)))));
 const yy=z=>{const y=grade(z);return Number.isFinite(y)?y:0;};
 const k=landmarkKit('South Station · Entrance 2 · Summer & Atlantic',quality),{group,mat,box,rod,cyl}=k;
 const half=clearWidth*.5,outer=Math.max(SOUTH_OUTMAIN_ART.outerHalf,half+.52),l=SOUTH_OUTMAIN_ART.coveredLength;
 const steel=mat(0x333631,.56,.53),dark=mat(0x272b29,.58,.33),bolts=mat(0x66635a,.64,.57);
 const nickel=mat(0x9d9c8e,.57,.51),door=mat(0xaaa898,.57,.43),iron=mat(0x545856,.61,.49);
 const brass=mat(0x877858,.51,.51),louverShadow=mat(0x5d5542,.64,.42);
 const liner=mat(0x7f7668,.93),seal=mat(0x332f26,.89);
 const base=typeof document==='undefined'?mat(0x77726a,.92):masonry(T,{kind:'pave',w:512,h:512,muted:true});
 const block=typeof document==='undefined'?mat(0x908679,.92):masonry(T,{kind:'granite',w:512,h:512,muted:true});
 const lamp=new T.MeshStandardMaterial({color:0xdcd3b7,emissive:0xe8c688,emissiveIntensity:.45,roughness:.51});
 const {glazed,clear}=translucentGlass(quality);
 const mixing=(v,w,t)=>v.map((x,i)=>x+(w[i]-x)*t);
 const surfaces=new Map();
 function panel(m,a,b,c,d,both=false,world=false){
  let q=surfaces.get(m);if(!q)surfaces.set(m,q={p:[],u:[]});
  const points=[a,b,c,d],tex=[[0,0],[1,0],[0,1],[1,1]];
  const put=i=>{
   const v=points[i];q.p.push(...v);q.u.push(...(world?[v[2]*.47,v[1]*.32]:tex[i]));
  };
  for(const i of [0,1,2,2,1,3])put(i);
  if(both&&m.side!==T.DoubleSide)for(const i of [2,1,0,3,1,2])put(i);
 } function faceTag(m,x,y,z,w,h,yaw=Math.PI){const p=new T.Mesh(new T.PlaneGeometry(w,h),m);p.position.set(x,y,z);p.rotation.y=yaw;group.add(p);}
 const crest=(z)=>.72+(4.72-.72)*Math.max(0,1-z/l),size=z=>outer-.35*z/l;
 const pos=(s,z,u)=>[s*size(z)*(1-u),.705+(crest(z)-.705)*u,z];
 const zs=[-.045,1.12,2.38,3.67,4.97,6.23,7.43,l];
 const us=[0,.205,.456,.714,1];
 for(const s of [-1,1]){
  // Low cast granite continuous to the stone stairwell; thick steel sill.
  for(let j=0;j<zs.length-1;j++){
   const a=zs[j],b=zs[j+1],x1=s*size(a),x2=s*size(b);
   panel(base,[x1,-.079,a],[x2,-.079,b],[x1,.657,a],[x2,.657,b],true,true);
   rod([x1,.677,a],[x2,.677,b],.035,steel,8);
   box(x1,.326,a,.054,.659,.028,seal);
  }
  for(let j=0;j<zs.length-1;j++)for(let i=0;i<us.length-1;i++){
   const a=zs[j],b=zs[j+1],u=us[i],v=us[i+1];
   const aa=a+.019,bb=b-.019;
   const p=pos(s,aa,u+.01),q=pos(s,bb,u+.01),r=pos(s,aa,v-.01),w=pos(s,bb,v-.01);
   const shell=i===0?clear:glazed[(j+i+s+11)%glazed.length];
   panel(shell,p,q,r,w);
   rod(pos(s,a,u),pos(s,b,u),i===0?.035:.027,steel,8);
  }
  for(let j=0;j<zs.length;j++){
   const z=zs[j],a=pos(s,z,0),b=pos(s,z,1);
   rod(a,b,j===0?.10:.074,steel,8);
   const ex=mixing(a,b,.48);
   rod([a[0]*.998,a[1]-.057,a[2]+.021],[ex[0],ex[1]-.057,ex[2]+.023],.030,nickel,7);
   for(let i=0;i<15;i++){
    const hit=mixing(a,b,(i+.22)/15);
    cyl(hit[0]-s*.046,hit[1]-.014,hit[2]-.055,.013,.016,.022,bolts,7);
   }
   if(j>0&&j<zs.length-1&&crest(z)>1.34){
    const r=pos(s,z,.44),w=pos(-s,z,.44);
    rod(r,w,.041,steel,8);
   }
  }
  for(let j=0;j<zs.length-1;j++)rod(pos(s,zs[j],1),pos(s,zs[j+1],1),.063,steel,8);
 }
 // The entrance face retains an upper glazed triangular sign screen;
 // below the lintel, the center is a real unobstructed opening.
 for(const s of [-1,1]){
  const w=outer*.46,a=s*w,b=s*.019;
  panel(glazed[s>0?2:1],[a,2.39,-.04],[b,2.39,-.04],[s*.065,4.58,-.04],[b,4.60,-.04]);
  rod([s*w,2.389,-.052],[0,4.70,-.041],.048,steel,7);
  rod([s*w,3.05,-.065],[0,3.05,-.065],.031,steel,7);
 }
 const opening=Math.max(1.24,clearWidth-.55),jamb=opening*.50,frontX=outer-.36;
 box(0,2.278,-.025,2*frontX+.12,.136,.188,door);
 for(const s of [-1,1]){
  box(s*(jamb+.042),1.128,-.030,.084,2.256,.155,door);
  box(s*frontX,1.129,-.015,.114,2.258,.192,nickel);
  box(s*(jamb+frontX)*.50,.405,.013,frontX-jamb-.08,.75,.071,door);
  panel(clear,[s*(jamb+.09),.81,.04],[s*(frontX-.087),.81,.04],[s*(jamb+.09),2.15,.04],[s*(frontX-.087),2.15,.04]);
  // Held-open doors are folded against the enclosure jambs, not invisible.
  const x=s*(jamb+.110),a=.055,b=.827;
  for(const z of [a,b])box(x,1.100,z,.073,2.115,.075,nickel);
  for(const y of [.061,.79,2.142])box(x,y,(a+b)*.50,.074,.090,b-a,door);
  panel(clear,[x,.862,a+.039],[x,.862,b-.035],[x,2.088,a+.039],[x,2.088,b-.035]);
  box(x,.411,(a+b)*.50,.061,.654,b-a-.107,door);
  for(const h of [.88,1.47])box(x+s*.050,h,a+.012,.060,.065,.102,steel);
  rod([x-s*.082,.93,b-.112],[x-s*.082,1.22,b-.112],.015,nickel,9);
  // Stainless street-side hoops that physically guard the glass corner.
  const q=s*(outer-.072);
  for(const h of [.17,.72]){
   rod([q,h,-.785],[q,h,.129],.023,nickel,8);
   rod([q,h,-.785],[s*(outer-.38),h,-.785],.023,nickel,8);
  }
  rod([q,.15,-.785],[q,.72,-.785],.023,nickel,8);
  rod([q,.10,.129],[q,.72,.129],.024,nickel,8);
 }
 if(typeof document!=='undefined'){
  const label=print(T,1024,194,(g,w,h)=>{
   g.fillStyle='#d6d2bd';g.fillRect(0,0,w,h);g.textAlign='center';g.textBaseline='middle';
   g.fillStyle='#202222';g.font='bold 49px Arial';g.fillText('SOUTH STATION',w*.50,43);
   g.fillStyle='#b83831';g.fillRect(64,70,w-128,50);
   g.fillStyle='#f5ebdd';g.font='bold 37px Arial';g.fillText('RED LINE  ·  ALL TRAINS',w*.5,95);
   g.fillStyle='#656866';g.fillRect(64,125,w-128,49);
   g.fillStyle='#f6efdc';g.font='bold 34px Arial';g.fillText('SILVER LINE  ·  SL1 / SL2 / SL3',w*.5,150);
  });
  box(0,2.60,-.055,2.49,.512,.126,nickel);faceTag(label,0,2.60,-.123,2.45,.482);
  const e=print(T,240,280,(g,w,h)=>{
   g.fillStyle='#c8c5b4';g.fillRect(0,0,w,h);g.strokeStyle='#60413c';g.lineWidth=5;g.strokeRect(8,8,w-16,h-16);
   g.textAlign='center';g.textBaseline='middle';g.fillStyle='#63514a';g.font='bold 27px Arial';
   for(const [i,r]of ['NO BICYCLES','ON STAIRS','KEEP HANDRAILS','CLEAR'].entries())g.fillText(r,w/2,56+48*i,w-30);
  });
  faceTag(e,-outer+.13,.49,-.802,.195,.23);
 }
 // Internal block walls, continuous brass ventilation grilles and
 // graphite double rail photographed on the actual 2 entrance in 2024.
 const liningEnd=Math.min(l-.07,end-.06);
 const sampled=(start,to,maxStep)=>{
  const marks=[start,lo,hi,to].filter(x=>x>=start&&x<=to).sort((a,b)=>a-b),p=[start];
  for(let j=1;j<marks.length;j++){
   const a=p.at(-1),b=marks[j],n=Math.ceil((b-a)/maxStep);
   for(let i=1;i<=n;i++)p.push(a+(b-a)*i/n);
  }
  return p;
 };
 const wallSteps=sampled(.18,end,.71),railSteps=sampled(stairStart-.55,end+.09,.43);
 for(const s of [-1,1]){
  const x=s*(half+.034);
  for(let j=1;j<wallSteps.length;j++){
   const a=wallSteps[j-1],b=wallSteps[j],A=yy(a),B=yy(b);
   const atop=a<liningEnd?.57:A+2.77,btop=b<liningEnd?.57:B+2.77;
   panel(block,[x,A-.235,a],[x,B-.235,b],[x,atop,a],[x,btop,b],true,true);
   if(a<liningEnd){
    box(x+s*.018,.470,(a+b)/2,.063,.236,b-a-.009,brass);
    for(let i=0;i<6;i++)box(x-s*.020,.383+i*.032,(a+b)/2,.016,.011,b-a-.035,louverShadow);
    box(x-s*.035,.588,(a+b)/2,.109,.031,b-a-.021,steel);
   }
  }
  const rr=x-s*.084;
  for(let j=1;j<railSteps.length;j++){
   const z=railSteps[j-1],b=railSteps[j];
   for(const h of [.65,.915])rod([rr,yy(z)+h,z],[rr,yy(b)+h,b],.025,iron,9);
  }
  for(let z=stairStart-.33;z<end+.15;z+=1.05){
   const y=yy(z);
   for(const h of [.65,.915]){
    rod([rr,y+h,z],[x+s*.012,y+h-.153,z],.014,iron,6);
    box(x+s*.018,y+h-.153,z,.035,.071,.068,steel);
   }
  }
 }
 if(centerRail){
  const ctr=sampled(stairStart+.34,end-.12,.36);
  for(let j=1;j<ctr.length;j++){
   const z=ctr[j-1],Z=ctr[j],a=yy(z),b=yy(Z);
   rod([0,a+.94,z],[0,b+.94,Z],.029,nickel,9);
   if(j%3===1)rod([0,a+.91,z],[0,a+.05,z],.022,iron,7);
  }
 }
 const lintelZ=Math.min(l+.17,end-.10),top=yy(lintelZ)+2.49;
 // Solid granite far wall below the last glass ribs; from upstairs it
 // hides the sky where the outside pavement passes over the lower flight.
 panel(block,[-half-.12,top-.013,lintelZ],[half+.12,top-.013,lintelZ],
  [-half-.12,.708,lintelZ],[half+.12,.708,lintelZ],true,true);
 for(const s of [-1,1]){
  panel(base,[s*half,.51,.17],[s*outer,.672,.17],[s*half,.51,l-.025],
   [s*size(l),.673,l-.025],true);
 }
 box(0,top+.143,lintelZ,clearWidth+.25,.286,.43,steel);
 for(let z=lintelZ+.22;z<end;z+=.58){
  const B=Math.min(z+.58,end),y=yy(z)+2.52,Y=yy(B)+2.52;
  panel(liner,[-half-.115,y,z],[half+.115,y,z],[-half-.115,Y,B],[half+.115,Y,B],true);
 }
 for(let z=lintelZ+.78;z<end;z+=2.20)box(0,yy(z)+2.50,z,1.05,.042,.14,lamp);
 for(const [m,{p,u}] of surfaces){
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(u,2));geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,m);mesh.castShadow=!m.transparent;mesh.receiveShadow=true;group.add(mesh);
 }
 k.finish();
 return {root:group,update(night=0){lamp.emissiveIntensity=.45+night*.56;},dispose(){disposeDistrict(group);}};
}
