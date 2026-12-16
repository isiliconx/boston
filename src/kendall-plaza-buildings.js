import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {plazaMasses} from './kendall-plaza-massing.js';

const hash=n=>{const r=Math.sin(n*71.571+.754)*118311.521;return r-Math.floor(r)};
const mix=(a,b,t)=>a+(b-a)*t;
const span=(t,a,b)=>t>=a&&t<=b;
const stoneColors=['#f0e9d9','#b3a594','#8a8071'];
function masonryTile(){
 // One metre of individually mottled running-bond brick, linear gray
 // relief separate from its sRGB mineral color. No photographic texture.
 const N=512,rows=12,cols=5;
 const color=document.createElement('canvas'),bump=color.cloneNode();color.width=color.height=bump.width=bump.height=N;
 const gc=color.getContext('2d'),gb=bump.getContext('2d'),pix=gc.createImageData(N,N),ht=gb.createImageData(N,N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   const u=(x/N+.001)*cols,row=y/N*rows,a=Math.floor(row),v=u+(a%2)*.5,b=Math.floor(v),
      xx=v-b,yy=row-a,f=Math.min(xx,1-xx)/.027,g=Math.min(yy,1-yy)/.066,
      edge=Math.min(1,Math.max(0,Math.min(f,g))),k=Math.min(1,Math.max(0,(edge-.25)*1.63)),
      p=(x+y*N)*4,r=hash(a*60+b*3.19),noise=(hash(x+y*N*.999)-.5)*6,
      s=Math.sin(x*.035+y*.05)*Math.sin(x*.089-y*.006);
   pix.data[p]=mix(144,154+r*21+s*3,k)+noise;pix.data[p+1]=mix(130,94+r*18+s*2,k)+noise;
   pix.data[p+2]=mix(118,85+r*14+s*2,k)+noise;pix.data[p+3]=255;
   const h=52+173*k+noise*1.35+s*7;ht.data[p]=ht.data[p+1]=ht.data[p+2]=h;ht.data[p+3]=255;
 }
 gc.putImageData(pix,0,0);gb.putImageData(ht,0,0);
 const maps=[color,bump].map(c=>{const t=new T.CanvasTexture(c);t.anisotropy=8;t.wrapS=t.wrapT=T.RepeatWrapping;return t});
 maps[0].colorSpace=T.SRGBColorSpace;return maps;
}
function reflected(m,opacityBoost=0){
 const key=m.customProgramCacheKey();
 m.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',
    '#include <lights_fragment_end>\nfloat fPlaza = pow(1.0 - max(dot(normalize(vViewPosition),normal),0.0),4.0);\n'
    +'reflectedLight.directSpecular *= .11;\nreflectedLight.indirectSpecular *= .64 + 1.55 * fPlaza;');
   if(opacityBoost)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',
    'diffuseColor.a += '+opacityBoost.toFixed(2)+' * fPlaza;\n#include <opaque_fragment>');
 };
 m.customProgramCacheKey=()=>key+'plaza glass '+opacityBoost;
 return m;
}
export function makeKendallPlazaBuildings(worldY){
 const group=new T.Group();group.name='Kendall Plaza · two surveyed building footprints, photo-fit elevations';
 const mats=[],chunks=new Map();
 const [map,bumpMap]=masonryTile();
 const m=(name,color,roughness,opts={})=>{const a=new T.MeshStandardMaterial({name,color,roughness,side:T.FrontSide,...opts});mats.push(a);return a};
 const brick=m('Marriott • weathered rose/red face brick',0xe2c7b9,.87,{map,bumpMap,bumpScale:.0039});
 const darkBrick=m('255 Main • darker reddish-brown face brick',0xc6a59a,.89,{map,bumpMap,bumpScale:.004});
 const stone=stoneColors.map((c,i)=>m('Kendall precast limestone grit '+i,c,.86));
 const roof=m('Kendall stone gray membrane',0x6e706d,.92),cap=m('Brown metal parapet cap',0x5e5750,.73,{metalness:.23});
 const steel=m('Kendall factory dark champagne framing',0x3d423e,.66,{metalness:.27});
 const steelLite=m('Kendall Plaza aluminum edge',0x666a64,.52,{metalness:.42});
 const roofSteel=m('Kendall Plaza weathered dark green lattice',0x383c37,.68,{metalness:.32});
 const frames=m('Kendall Plaza hotel guest window charcoal',0x253132,.62,{metalness:.19});
 const brownCloth=m('Retail awnings • weathered dark canvas',0x4f3f37,.99);
 const burgundyCloth=m('Retail awnings • ocher/rust canvas',0x874d3b,.99);
 const wood=m('Plaza lobby matte rift oak',0x66482f,.84);
 const floor=m('Atrium • honed stone pale mottled floor',0x6c6150,.85);
 const back=m('Atrium depth walls/ceiling',0x4c463a,.84,{emissive:0x4f402c,emissiveIntensity:.095});
 const green=m('Kendall Plaza cafe chair green',0x5b6349,.74,{metalness:.11});
 const light=m('Kendall evening lobby fixtures',0xf5e1bc,.62,{emissive:0xf2bd77,emissiveIntensity:1.4});
 const glass=reflected(m('Atrium clear laminated glazing',0xb5c7ca,.27,{side:T.DoubleSide,depthWrite:false,transparent:true,opacity:.17,envMapIntensity:1.18}),.31);
 const roofGlass=reflected(m('Winter garden angled lightly tinted glass',0x46565a,.30,{side:T.DoubleSide,depthWrite:false,transparent:true,opacity:.42,envMapIntensity:1.02}),.31);
 const windows=[0x53707b,0x6c7b7d,0x89928a,0x354950,0x627376,0x798280,0x999591,0x485156].map((c,i)=>reflected(m('Recessed coated window / muted drape '+i,c,.33+hash(i)*.21,{envMapIntensity:.93})));
 const push=(material,geo)=>{if(!chunks.has(material))chunks.set(material,[]);chunks.get(material).push(geo)};
 const boxG=new T.BoxGeometry(),q=new T.Quaternion(),pivot=new T.Vector3(0,1,0),M=new T.Matrix4(),p=new T.Vector3(),s=new T.Vector3();
 function box(material,x,y,z,w,h,d,yaw=0){
   if(Math.min(w,h,d)<.006)return;
   M.compose(p.set(x,y,z),q.setFromAxisAngle(pivot,yaw),s.set(w,h,d));
   push(material,boxG.clone().applyMatrix4(M));
 }
 function quad(mat,a,b,c,d,uv){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute([a,b,c,d].flat(),3));
   g.setAttribute('uv',new T.Float32BufferAttribute(uv??[0,0,1,0,1,1,0,1],2));
   g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();push(mat,g);
 }
 function face(a,b){
   const w=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/w,uz=(b[1]-a[1])/w,nx=-uz,nz=ux,yaw=-Math.atan2(uz,ux);
   const xy=(t,h,d=0)=>[a[0]+t*ux+d*nx,h,a[1]+t*uz+d*nz];
   const block=(m,t,h,d,width,height,depth)=>box(m,...xy(t,h,d),width,height,depth,yaw);
   const band=(m,t0,t1,h0,h1,d=0,dt=d)=>{
     if(t1-t0>.009&&h1-h0>.009)quad(m,xy(t0,h0,d),xy(t1,h0,d),xy(t1,h1,dt),xy(t0,h1,dt),
        [t0*.91,h0*.91,t1*.91,h0*.91,t1*.91,h1*.91,t0*.91,h1*.91]);
   };
   return {a,b,w,xy,block,band,nx,nz,yaw};
 }
 function roofPlane(ring,h){
   const shape=new T.Shape(ring.map(([x,z])=>new T.Vector2(x,-z)));
   push(roof,new T.ShapeGeometry(shape).rotateX(-Math.PI/2).translate(0,h,0));
 }
 function facades(ring,cb){const sum=ring.reduce((v,[x,z],i)=>v+x*ring[(i+1)%ring.length][1]-z*ring[(i+1)%ring.length][0],0);
   for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];cb(sum<0?face(a,b):face(b,a),i)}
 }
 const yHotel=worldY(16,-53),yOffice=worldY(55,-14),H=plazaMasses[1],C=plazaMasses[2],O=plazaMasses[4],MEC=plazaMasses[5];
 for(const [i,d] of [[1,yHotel],[2,yHotel],[4,yOffice],[5,yOffice]])roofPlane(plazaMasses[i].ring,plazaMasses[i].top+d);
 function masonryTower({ring,top},base,kind){
   const facade=kind==='hotel'?brick:darkBrick,hotel=kind==='hotel',service=kind==='service',fl=hotel?3.19:3.51;
   const start=base+(hotel?8.19:service?57.42:.11),end=base+top;
   facades(ring,(f,side)=>{
     const {w,band,block}=f,front=side===0;
     const step=hotel?3.90:2.69,n=Math.max(1,Math.round(w/step)),pitch=w/n;
     if(service||w<1.90){band(facade,0,w,start-.13,end);block(cap,w*.5,end-.09,0,w,.18,.17);return}
     let level=0;
     for(let h=start;h<end-.05;h+=fl,level++){
       const topY=Math.min(end,h+fl),sill=h+(hotel?.50:1.13),hei=hotel?2.07:1.44,heads=sill+hei;
       if(heads+.14>topY){band(facade,0,w,h,topY);continue}
       const atrium=!hotel&&front&&level<4;
       band(facade,0,w,h,sill);band(facade,0,w,heads,topY);
       for(let i=0;i<n;i++){
         const lo=i*pitch,hi=(i+1)*pitch,x=(lo+hi)*.5;
         const bay=hotel&&front&&(i>=2&&i<=6||i>=8&&i<=9),strip=hotel&&front&&i===7||!hotel&&side===2&&i>=.34*n&&i<=.55*n;
         const glassWidth=Math.min(pitch*.69,strip?1.91:hotel?1.48:1.29);
         const bed=(pitch-glassWidth)*.5,depth=bay?.59:strip?-.28:-.155;
         // Smaller paired apertures stay deeply recessed in brick. The five
         // projecting hotel room stacks retain side lights and a common sill.
         band(facade,lo,lo+bed,sill,heads);band(facade,hi-bed,hi,sill,heads);
         if(bay){
           block(facade,x,sill-.226,.27,glassWidth+.25,.50,.59);
           block(facade,x,heads+.197,.27,glassWidth+.25,.48,.59);
           for(const delta of [-1,1]){
             block(frames,x+delta*(glassWidth*.5+.030),(sill+heads)*.5,.21,.069,hei,.71);
             // dark anodized frame and a thin turned side pane live outboard
             // only on the setback stacks; no reflection sheet spans brick.
             block(windows[(i+level+2)%8],x+delta*(glassWidth*.5+.080),(sill+heads)*.5,.30,.023,hei-.12,.50);
           }
           block(frames,x,(sill+heads)*.5,depth+.014,glassWidth-.028,hei,.047);
         }else{
           block(frames,x,(sill+heads)*.5,depth-.03,glassWidth+.04,hei+.02,.055);
           for(const delta of [-1,1])block(facade,x+delta*(glassWidth*.5+.013),(sill+heads)*.5,-.073,.054,hei,.172);
           if(front)block(stone[2],x,sill,-.015,glassWidth+.089,.093,.235);
         }
         const W=windows[strip?3:Math.floor(hash(i*1.55+Math.floor(level/2)*.32+side*2.85)*8)];
         band(W,x-glassWidth*.5+.055,x+glassWidth*.5-.055,sill+.048,heads-.038,depth+.047);
         if(hotel)block(frames,x,(sill+heads)*.5,depth+.065,.049,hei-.076,.040);
         if(atrium&&x>38&&x<55)block(steel,x,heads-.04,depth+.041,glassWidth,.075,.056);
       }
     }
     block(cap,w*.5,end-.043,0,w+.08,.115,.207);
   });
 }
 masonryTower(H,yHotel,'hotel');
 masonryTower(C,yHotel,'service');
 masonryTower(O,yOffice,'office');
 masonryTower(MEC,yOffice+0.0004,'service');
 // Slab ends exposed around the winter gardens. Lower solids aren't placed
 // behind clear storefronts: the bays are modeled several metres deep.
 function interior(f,t0,t1,y,ceiling,depth,cafe){
   const {w,block,band}=f,t=(t0+t1)/2,span=t1-t0;
   block(floor,t,y-.065,-depth*.5,span,.13,depth);
   block(back,t,y+ceiling*.5,-depth,span,ceiling,.21);
   block(back,t,y+ceiling+.055,-depth*.5,span,.11,depth);
   for(let x=t0+.64;x<t1-.3;x+=1.78){
     block(wood,x,y+1.91,-depth+.14,.123,3.82,.22);
     block(light,x,y+ceiling-.065,-depth*.48,.056,.033,depth*.44);
   }
   if(!cafe){block(wood,t+.19*span,y+.63,-depth*.75,span*.24,1.26,.66);return}
   for(let x=t0+.77;x<t1-.44;x+=2.25){
     for(const d of [-1.75,-3.44]){
       block(wood,x,y+.755,d,.69,.050,.61);
       block(steel,x,y+.380,d,.048,.75,.052);
       block(green,x+.54,y+.443,d,.338,.078,.385);
       block(green,x+.69,y+.69,d,.035,.42,.377);
       block(steel,x+.55,y+.224,d,.045,.44,.045);
     }
   }
 }
 function winterGarden(f,y,hotel){
   const {w,band,block,xy}=f,step=hotel?2.83:2.21,ridge=hotel?9.45:10.12,eave=hotel?5.88:6.18,neck=hotel?3.95:3.02;
   const n=Math.max(1,Math.round(w/step)),bw=w/n;
   interior(f,0,w,y,4.44,hotel?5.7:5.2,!hotel);
   const triangulatedGlass=(t0,t1)=>band(roofGlass,t0,t1,y+eave,y+ridge,.10,-neck);
   for(let i=0;i<n;i++){
     const a=i*bw,b=(i+1)*bw,c=(a+b)*.5,j=(b-a)*.5;
     const door=hotel?i===Math.floor(n*.41)||i===Math.floor(n*.41)+1:i===n-2||i===2;
     block(stone[0],a+.035,y+2.47,.02,hotel?.29:.232,4.94,.42);
     block(steel,c,y+2.35,-.125,.040,4.50,.133);
     block(steel,c,y+(door?2.64:2.91),-.125,b-a-.25,.049,.097);
     block(stone[1],c,y+.059,-.121,b-a-.23,.118,.15);
     for(const off of [-1,1]){
       band(glass,c+off*j*.52-j*.455,c+off*j*.52+j*.455,y+.14,y+4.54,-.139);
       if(door)block(steelLite,c+off*.105,y+1.08,-.065,.024,.26,.080);
     }
     band(roofGlass,a+.11,b-.10,y+4.62,y+eave,.088,.11);
     triangulatedGlass(a+.06,b-.057);
     const pp=xy(a+.039,y+eave+.025,.15),qq=xy(a+.039,y+ridge+.027,-neck+.04);
     const v=new T.Vector3(...qq).sub(new T.Vector3(...pp)),dd=v.length();
     const geom=boxG.clone().scale(.086,dd,.075).applyQuaternion(new T.Quaternion().setFromUnitVectors(pivot,v.normalize())).translate((pp[0]+qq[0])*.5,(pp[1]+qq[1])*.5,(pp[2]+qq[2])*.5);
     push(roofSteel,geom);
     if(!hotel&&i%4!==2){
       band(i%3===0?burgundyCloth:brownCloth,a+.16,b-.20,y+2.53,y+3.20,.8,-.06);
       block(brownCloth,c,y+2.52,.793,b-a-.36,.103,.047);
     }
   }
   block(stone[1],w*.5,y+4.66,.035,w,.186,.267);
   block(back,w*.5,y+eave+.12,-neck-.15,w,.25,.30);
   block(roofSteel,w*.5,y+eave+.02,.126,w,.138,.133);
   block(roofSteel,w*.5,y+ridge-.037,-neck+.06,w,.143,.133);
   for(let i=1;i<7;i++){
     if(!hotel&&i%2===0)continue;
     const t=i/7;
     block(roofSteel,w*.5,y+mix(eave,ridge,t)+.055,mix(.10,-neck,t)+.035,w,.062,.073);
   }
   if(!hotel){
     const t=w*.26;
     // A recessed counter and lamp behind 255 Main's west retail glass.
     block(wood,t,y+.63,-3.97,2.75,1.18,.76);block(stone[1],t,y+1.26,-3.96,2.91,.073,.86);
   }
 }
 const hotelFront=face([-12.94,-49.33],[39.80,-49.33]);
 winterGarden(hotelFront,yHotel,true);
 hotelFront.band(brick,1.4,47.7,yHotel+8.26,yHotel+9.72,-4.15);
 hotelFront.block(stone[1],26.0,yHotel+9.64,-4.02,47.8,.373,.24);
 // Window openings in the red-brick portals are real recesses, not black
 // opacity panels. Gray limestone/metal caps break the vertical elevation.
 for(const pos of [2.6,40.15,49.95]){
   const w=pos>47?5.53:4.42;
   hotelFront.band(brick,pos-w*.5,pos-w*.5+.69,yHotel+.11,yHotel+6.12,.41);
   hotelFront.band(brick,pos+w*.5-.69,pos+w*.5,yHotel+.11,yHotel+6.12,.41);
   hotelFront.band(brick,pos-w*.5,pos+w*.5,yHotel+4.27,yHotel+6.15,.41);
   hotelFront.block(stone[1],pos,yHotel+6.19,.34,w+.14,.138,.36);
 }
 // Continuous back and Broadway returns close the lower envelope, leaving
 // the documented plaza-facing winter garden visually transparent.
 facades(plazaMasses[0].ring,(f,i)=>{
   if(i<4)return;
   f.band(brick,0,f.w,yHotel-.11,yHotel+10.63);
   f.block(stone[1],f.w*.5,yHotel+4.77,.12,f.w,.15,.28);
 });
 roofPlane(plazaMasses[0].ring,yHotel+10.6);
 const eastRetail=face([35.99,-45.51],[35.98,-13.28]);winterGarden(eastRetail,yOffice,false);
 const mainRetail=face([36.0,-13.24],[47.53,-13.24]);
 interior(mainRetail,0,mainRetail.w,yOffice,4.12,5.4,true);
 for(let i=0;i<5;i++){
   const a=mainRetail.w*i/5,b=mainRetail.w*(i+1)/5,c=(a+b)/2,w=b-a;
   mainRetail.block(stone[0],a+.13,yOffice+1.87,.025,.265,3.74,.287);
   mainRetail.band(glass,a+.279,b-.109,yOffice+.17,yOffice+3.61,-.058);
   mainRetail.block(steel,c,yOffice+2.29,.011,w-.265,.052,.097);
   if(i!==4)mainRetail.band(brownCloth,a+.14,b-.10,yOffice+2.67,yOffice+3.43,.64,.026);
 }
 mainRetail.band(darkBrick,0,mainRetail.w,yOffice+3.67,yOffice+10.60,.0);
 mainRetail.band(windows[2],mainRetail.w*.20,mainRetail.w*.66,yOffice+5.19,yOffice+7.66,.012);
 facades(plazaMasses[3].ring,(f,i)=>{if(i>0&&i<5)f.band(darkBrick,0,f.w,yOffice-.02,yOffice+10.60)});
 roofPlane(plazaMasses[3].ring,yOffice+10.63);
 const addSign=(name,txt,w,h,at,font,fg='#a4483a')=>{
   const c=document.createElement('canvas');c.width=1024;c.height=192;
   const gc=c.getContext('2d');gc.clearRect(0,0,c.width,c.height);gc.fillStyle=fg;gc.textAlign='center';gc.textBaseline='middle';gc.font=font;
   gc.fillText(txt,512,93,1004);
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;mats.push(new T.MeshStandardMaterial({name,map,side:T.FrontSide,transparent:true,depthWrite:false,roughness:.80,alphaTest:.045}));
   const o=new T.Mesh(new T.PlaneGeometry(w,h),mats.at(-1));o.position.set(...at);group.add(o);return map;
 };
 const signs=[
  addSign('Marriott architectural lettering','Marriott',5.17,.69,[10.25,yHotel+4.37,-48.85],'700 138px Georgia'),
  addSign('Marriott tower lettering','Marriott',9.3,1.31,[15.5,yHotel+78.2,-55.07],'700 138px Georgia','#d7c7b7'),
  addSign('255 Main engraved address','255 MAIN',3.01,.379,[69.45,yOffice+3.77,-13.17],'650 114px Arial','#ded9ca')
 ];
 // Opaque facades are batched by material; clear glazing is separated into
 // spatial batches by insertion order rather than one draw for every pane.
 for(const [material,arr] of chunks){
   const cap=material.transparent?34:2100;
   for(let i=0;i<arr.length;i+=cap){
    const parts=arr.slice(i,i+cap),g=parts.length===1?parts[0]:mergeGeometries(parts,false),mesh=new T.Mesh(g,material);
    mesh.name=material.name;mesh.receiveShadow=true;mesh.castShadow=false;
    group.add(mesh);
    if(parts.length>1)for(const p of parts)p.dispose();
   }
 }
 boxG.dispose();
 return {group,dispose(){
  group.traverse(o=>{if(o.isMesh)o.geometry.dispose()});for(const a of mats)a.dispose();for(const a of [map,bumpMap,...signs])a.dispose();
  group.removeFromParent();group.clear();
 }};
}
