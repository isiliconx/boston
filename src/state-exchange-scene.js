import * as T from 'three';
import {landmarkKit,disposeDistrict} from './landmark-kit.js';
import {masonry,mapped,print,stateNoise} from './landmark-state-materials.js';
import {STATE_EXCHANGE as S,exchangeStreetHeight as streetY} from './state-exchange-motion.js';
import {makeExchangeFareArt} from './state-exchange-fare-art.js';
import {makeStateExchangeStreetArt} from './state-exchange-street-art.js';
import {streetFleet} from './landmark-street-fleet.js';

const L=S.lifts,Y=S.lower,H=S.steps.foot,W=S.steps.width*.5;
const down=z=>S.lower*Math.min(1,Math.max(0,z/H));

const tex=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
function terrazzo(inside){
 const a=tex(1024,1024),b=tex(1024,1024),g=a.getContext('2d'),n=b.getContext('2d'),r=stateNoise(inside?69398:78219);
 g.fillStyle=inside?'#8b7c77':'#887a70';g.fillRect(0,0,1024,1024);n.fillStyle='#909090';n.fillRect(0,0,1024,1024);
 for(let i=0;i<125000;i++){
  const x=r()*1024,y=r()*1024,w=.48+r()*2.32,h=.30+r()*1.95;
  const a=i%7;
  g.fillStyle=['#d6cbbc','#38312f','#bcb0a5','#665953','#8e8176','#bfb9b6','#eeeae2'][a];
  g.globalAlpha=.43+r()*.45;
  g.beginPath();g.ellipse(x,y,w*.6,h*.68,r()*3,0,Math.PI*2);g.fill();
  if(i%3===0){n.globalAlpha=.27;n.fillStyle=a<2?'#696969':'#b9b9b9';n.fillRect(x,y,w,h);}
 }
 g.globalAlpha=1;
 for(let i=0;i<74;i++){
  const x=r()*1024,y=r()*1024,k=12+r()*75,grad=g.createRadialGradient(x,y,0,x,y,k);
  grad.addColorStop(0,i%3?'rgba(27,19,19,.11)':'rgba(213,209,199,.13)');grad.addColorStop(1,'rgba(34,24,21,0)');
  g.fillStyle=grad;g.fillRect(x-k,y-k,k*2,k*2);
 }
 return new T.MeshStandardMaterial({map:mapped(T,a),bumpMap:mapped(T,b,{color:false}),bumpScale:inside?.0044:.0063,roughness:inside?.66:.70,metalness:.065});
}
function brushed(seed,paint=0xede8e1){
 const a=tex(512,512),g=a.getContext('2d'),r=stateNoise(seed);
 g.fillStyle='#acada9';g.fillRect(0,0,512,512);
 for(let i=0;i<13200;i++){
  g.fillStyle=i%3?'rgba(24,25,26,.054)':'rgba(236,235,230,.067)';
  g.fillRect(r()*512,r()*512,.29+r()*.32,18+r()*375);
 }
 return new T.MeshPhysicalMaterial({color:paint,map:mapped(T,a),metalness:.81,roughness:.36,
   anisotropy:.58,anisotropyRotation:Math.PI*.5,envMapIntensity:.98,clearcoat:.09,clearcoatRoughness:.43});
}
function perforation(){
 const a=tex(256,256),g=a.getContext('2d');
 g.fillStyle='#302f30';g.fillRect(0,0,256,256);
 for(let j=0;j<47;j++)for(let i=0;i<41;i++){
  const x=i*6.42+(j%2)*3.2,y=j*5.55;
  g.fillStyle='#141418';g.beginPath();g.arc(x,y,1.15,0,Math.PI*2);g.fill();
  g.fillStyle='rgba(144,141,124,.29)';g.fillRect(x-.53,y+1.06,1.38,.42);
 }
 return new T.MeshStandardMaterial({map:mapped(T,a),roughness:.69,metalness:.12,side:T.DoubleSide});
}
function wayfinding(lift){
 return print(T,940,320,(g,w,h)=>{
  g.fillStyle='#eae9e2';g.fillRect(0,0,w,h);
  g.strokeStyle='#b1afa6';g.lineWidth=7;g.strokeRect(4,4,w-8,h-8);
  g.fillStyle='#151519';g.font='700 91px Arial';g.textAlign='center';
  g.fillText(lift?'ELEVATOR':'STATE',w*.55,96);
  g.font='600 62px Arial';g.fillText(lift?'♿':'➜',84,98);
  for(const [i,t,bg]of [[0,'TO WONDERLAND','#2866aa'],[1,'ALL TRAINS','#d76529']]){
   const x=149,y=130+i*77;g.fillStyle=bg;g.beginPath();g.roundRect(x,y,w-185,63,14);g.fill();
   g.fillStyle='white';g.font='700 49px Arial';g.fillText(t,w*.563,y+49);
  }
  g.font='bold 50px Arial';g.fillStyle='#202023';g.fillText('✈',89,183);
 });
}
function placard(){
 return print(T,576,750,(g,w,h)=>{
  g.fillStyle='#e1dfd6';g.fillRect(0,0,w,h);
  g.strokeStyle='#313139';g.lineWidth=8;g.strokeRect(6,6,w-12,h-12);
  g.fillStyle='#122b51';g.fillRect(9,9,w-18,130);
  g.fillStyle='#fffcf1';g.font='600 54px Arial';g.fillText('ELEVATOR 975',35,92);
  g.fillStyle='#181a1f';g.font='700 44px Arial';g.fillText('Exchange Place',35,205);
  g.font='36px Arial';for(const [i,t]of ['Street level','Concourse','Blue Line towards','Wonderland','Orange Line connections'].entries())g.fillText(t,35,270+i*69);
  g.fillStyle='#1d1c1f';g.font='bold 45px Arial';g.fillText('MBTA',38,714);
 });
}
function patchBatch(group){
 const data=new Map();
 function quad(m,p,uv){
  if(!data.has(m))data.set(m,{p:[],uv:[]});
  const a=data.get(m);
  for(const i of [0,2,1,1,2,3]){a.p.push(...p[i]);a.uv.push(...uv[i]);}
 }
 function finish(){
  for(const [m,b]of data){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));geo.computeVertexNormals();
   const node=new T.Mesh(geo,m);node.receiveShadow=true;group.add(node);
  }
 }
 return {quad,finish};
}
export function makeStateExchangeScene({running=true,quality='medium'}={}){
 const kit=landmarkKit('State · Exchange Place 53 State',quality),{group,box,cyl,rod,mat}=kit,rand=stateNoise(781394),mesh=patchBatch(group);
 const groundStone=terrazzo(false),shaftStone=terrazzo(true);
 groundStone.side=shaftStone.side=T.DoubleSide;
 const steel=brushed(31648),darkSteel=brushed(72887,0xc3c2be),cutStone=shaftStone.clone();
 cutStone.color.set(0xaeb0b4);
 const graphite=mat(0x303431,.59,.33),gasket=mat(0x272b26,.89),floor=mat(0x6b6760,.89),
 joint=mat(0x504947,.79),strap=mat(0xaab2ae,.42,.56),grout=mat(0x7e7469,.83),
 shaft=mat(0x4d4a46,.88),casing=mat(0xa3a39b,.69,.12),soffit=mat(0x9c9b90,.54,.42),wall=mat(0xa9a89d,.75);
 const lowerTile=masonry(T,{kind:'slate'});lowerTile.color.set(0xc3bcb1);lowerTile.side=T.DoubleSide;
 const sidewalk=masonry(T,{kind:'pave',muted:true});sidewalk.side=T.DoubleSide;sidewalk.color.set(0xd2c9bb);
 const asphalt=masonry(T,{kind:'road'});asphalt.side=T.DoubleSide;asphalt.color.set(0xaca8a0);
 const window=(opacity,color,roughness=.106)=>new T.MeshPhysicalMaterial({color,transparent:true,opacity,roughness,
  metalness:.29,envMapIntensity:.96,clearcoat:.65,clearcoatRoughness:.11,depthWrite:false,side:T.DoubleSide});
 const glazing=window(.27,0x8fb7a0),glassDoors=window(.39,0x7a988a),atriumGlass=window(.20,0x7fae9b);
 const deepGlass=window(.58,0x466378,.146),guard=window(.20,0xa7c3ad,.15);
 const lamp=new T.MeshStandardMaterial({color:0xf0ede0,emissive:0xffefd5,emissiveIntensity:1.72,roughness:.24});
 const jade=new T.MeshStandardMaterial({color:0xc2d9b5,emissive:0x89e9b0,emissiveIntensity:.58});
 const red=new T.MeshStandardMaterial({color:0xd24c48,emissive:0xb92418,emissiveIntensity:.28});
 const perforated=perforation();
 const plate=(m,x,y,z,w,h,rotation=Math.PI)=>{const a=new T.Mesh(new T.PlaneGeometry(w,h),m);a.position.set(x,y,z);a.rotation.y=rotation;group.add(a);return a};
 const point=(x,y,z,color,i,d)=>{const a=new T.PointLight(color,i,d,1.75);a.position.set(x,y,z);group.add(a)};
 function surface(x1,x2,z1,z2,m,grade=streetY,size=.9,off=0){
  const n=Math.ceil((x2-x1)/Math.min(size,1.15)),l=Math.ceil((z2-z1)/Math.min(size,1.15));
  for(let j=0;j<l;j++)for(let i=0;i<n;i++){
   const a=x1+(x2-x1)*i/n,b=x1+(x2-x1)*(i+1)/n,c=z1+(z2-z1)*j/l,d=z1+(z2-z1)*(j+1)/l;
   const q=[[a,c],[b,c],[a,d],[b,d]],p=q.map(([x,z])=>[x,grade(x,z)+off,z]);
   mesh.quad(m,p,q.map(([x,z])=>[x/size,z/size]));
  }
 }
 // The stair and shaft are real apertures. Nothing is drawn at either
 // threshold, and the surrounding sidewalk is flush with the model sill.
 surface(-4.25,3.80,-15.20,0,groundStone);
 surface(.81,3.80,0,14.60,groundStone);
 surface(-1.54,-.81,0,.53,groundStone);
 surface(-4.25,-1.54,0,L.upper,groundStone);
 surface(-4.30,.812,6.12,14.62,groundStone);
 surface(3.80,13.30,-34.0,37,asphalt,streetY,1.45);
 surface(13.30,17.55,-34,37,sidewalk,streetY,1.19);
 for(const z of [-26,14.6]){
  surface(-4.60,3.80,z,z+10.8,sidewalk,streetY,1.09);
  surface(17.55,28,z,z+21,asphalt,streetY,1.7);
 }
 for(let z=-32.4;z<37;z+=.822){
  for(const x of [3.785,13.323]){
   box(x,streetY(x+(x<9?-.20:.21),z)-.049,z,.164,.16,.814,shaftStone);
   if(rand()<.12)box(x+(x<9?.13:-.13),streetY(x+(x<9?.13:-.13),z)+.006,z,.23,.016,.57,graphite);
  }
 }
 const paint=mat(0xb8a469,.89),chalk=mat(0xbbb9ae,.86);
 for(const x of [8.43,8.58])for(let z=-31;z<35;z+=1.28){
  if(z>11.1&&z<15.3)continue;
  box(x,streetY(x,z)+.004,z,.075+(rand()-.5)*.012,.006,1.276,paint);
 }
 for(let i=0;i<8;i++){
  const x=4.18+i*1.04,z=11.90;
  box(x,streetY(x,z)+.004,z,.63,.007,1.79,chalk);
 }
 // Large joined granite units and cut drainage slots, not a uniform plane.
 for(let z=-14;z<14.4;z+=.99){
  box(1.470,streetY(1.47,z)+.006,z,4.655,.008,.007,grout);
  for(let x=-3.16;x<3.8;x+=.927){
   if(z>=0&&x<1.0)continue;
   box(x,streetY(x,z+.50)+.006,z+.50,.008,.009,.99,grout);
  }
 }
 for(let i=0;i<22;i++){
  const z=-1.38+i*.14;
  box(1.775,streetY(1.775,z)+.012,z,.212,.011,.031,graphite);
 }
 // Street-facing exterior arcade: narrow layered curtainwall and a
 // separate reflected lobby backdrop. Actual sightlines remain transparent.
 for(let z=-12.0;z<14.8;z+=1.48){
  const light=rand();
  box(-4.33,3.35,z,.056,6.65,1.463,atriumGlass);
  box(-4.376,3.35,z-.735,.104,6.71,.045,graphite);
  for(const y of [0.313,1.62,3.16,5.13]){
   box(-4.256,y,z,.062,.034,1.437,strap);
   box(-4.222,y,z-.684,.074,.098,.10,steel);
  }
  box(-6.32,2.96,z,.28,5.92,1.48,mat(light>.60?0x7a7c66:0x636b62,.75));
  box(-5.40,.098,z,1.9,.196,1.464,shaftStone);
  if(light>.33)box(-5.464,4.70,z,.125,.072,1.236,lamp);
  if(light<.33)box(-5.18,.41,z,1.1,.38,.89,mat(0x513a2e,.66));
 }
 box(-1.391,5.315,.20,6.30,.089,32.36,soffit);
 for(let z=-13.8;z<16.0;z+=1.66)for(let x=-4.2;x<1.9;x+=1.17){
  const shade=rand();
  box(x+.49,5.22,z,1.163,.118,1.648,shade>.55?steel:darkSteel);
  box(x+1.075,5.158,z,.010,.012,1.656,graphite);
  if(shade>.72){cyl(x+.41,5.126,z,.085,.085,.055,strap,16);cyl(x+.41,5.096,z,.059,.059,.012,lamp,16);}
 }
 for(const w of S.streetWall.slice(4,9)){
  const x=(w[0]+w[1])*.5,z=(w[2]+w[3])*.5;
  box(x,2.580,z,w[1]-w[0],5.16,w[3]-w[2],graphite);
  for(const y of [.52,2.35,4.38])box(x,y,z,.122,.036,.632,steel);
  box(x,.107,z,w[1]-w[0]+.1,.214,w[3]-w[2]+.085,shaftStone);
  for(const edge of [-1,1]){
   const xx=x+edge*.097;
   box(xx,2.57,z,.035,4.9,.566,glazing);
   for(const zz of [-.258,.259])box(xx,2.59,z+zz,.066,5.16,.035,graphite);
   for(const y of [.51,2.30,4.35])box(xx,y,z,.055,.043,.573,graphite);
  }
 }
 for(let z=-19.55;z<21.30;z+=1.38){
  box(-6.02,5.35,z,3.05,.38,1.379,soffit);
  for(let i=0;i<11;i++){
   const y=6.17+i*2.64;
   box(-5.06,y,z,.109,2.624,1.364,deepGlass);
   box(-4.991,y-1.30,z,.064,.059,1.381,graphite);
   box(-4.985,y,z-.678,.071,2.646,.041,graphite);
  }
 }
 // 19 separate granite treads with inset slip-resistant bronze nosing,
 // repeated by geometry and retaining their sidewall + underside.
 const tread=H/S.steps.count;
 for(let i=0;i<S.steps.count;i++){
  const z=(i+.5)*tread,y=(i+1)*-S.steps.rise;
  box(0,y-.087,z,S.steps.width+.006,.174,tread+.007,cutStone);
  box(0,y+.006,z-tread*.40,S.steps.width-.062,.012,.060,darkSteel);
  for(let k=0;k<4;k++)box(0,y+.014,z-tread*.36+k*.011,S.steps.width-.104,.004,.005,graphite);
  for(const edge of [-1,1]){
   const x=edge*(W+.12),over=i<10?.38:.05;
   box(x,(over+y-.052)*.5,z,.245,over-y+.106,tread+.012,shaftStone);
   box(edge*(W+.003),(over+y)*.5,z-tread*.49,.006,over-y,.006,joint);
  }
 }
 for(const edge of [-1,1]){
  const x=edge*(W-.132);
  for(const y of [.68,.95]){
   rod([x,y,.11],[x,y+Y,H-.04],.027,steel,10);
   rod([x,y,.11],[x,y-.08,-.28],.026,steel,10);
   rod([x,y+Y,H-.04],[x,y+Y,H+.38],.025,steel,10);
  }
  for(let i=.42;i<H;i+=1.09){
   const y=down(i);
   for(const d of [.68,.95]){
    rod([edge*(W+.001),y+d-.08,i],[x,y+d,i],.013,strap,7);
    box(edge*(W+.001),y+d-.08,i,.024,.063,.071,graphite);
   }
  }
 }
 // Cast-metal soffit goes over the latter stairs; actual daylight is still
 // framed above the granite culvert when looking up.
 const lintel=3.46,soffitEye=-.805;
 for(let z=lintel;z<6.24;z+=.43){
  box(0,soffitEye+.046,z+.213,S.steps.width+.195,.092,.430,perforated);
  box(0,soffitEye-.006,z+.004,S.steps.width+.118,.013,.027,graphite);
  if(z>4.45&&z<4.98)box(.03,soffitEye-.018,z,.69,.029,.070,lamp);
 }
 box(0,soffitEye*.5,lintel,S.steps.width+.193,-soffitEye,.130,shaftStone);
 // Thick slab over the lower bearing room; no floating cuts where the
 // glass guard ends and the real street surface continues.
 box(0,-.259,5.44,S.steps.width+.202,.517,3.96,shaftStone);
 // Bolted shallow green panes on the building side; the opposite side
 // uses a radiused low stone plinth with a thin stainless glass cap.
 for(let z=.22;z<6.06;z+=.905){
  box(-W-.145,2.583,z,.046,5.15,.889,glazing);
  for(const y of [1.08,2.25,3.95]){
   box(-W-.117,y,z-.414,.081,.054,.119,steel);
   for(const dz of [-.043,.044])cyl(-W-.081,y+.033,z-.414+dz,.011,.011,.008,graphite,6);
  }
 }
 const curve=(z)=>W+.055+(z<1.65?.083*Math.sin((z+.07)/1.7*Math.PI):0);
 for(let z=.024;z<6.05;z+=.24){
  const x=curve(z),x2=curve(z+.24),mt=.004+.014*rand(),y=.38;
  box(x,y*.48,z,.134,y,.244,shaftStone,Math.atan((x2-x)/.24));
  box(x,.590,z,.016,.494,.240,guard,Math.atan((x2-x)/.24));
  rod([x,.84,z-.12],[x2,.84,z+.12],.017,strap,8);
  if(Math.round(z/.24)%4===1)box(x,.582,z,.042,.510,.034,steel);
  if(mt>.012)box(x-.047,.342,z,.008,.055,.115,strap);
 }
 box(.03,.239,6.08,1.75,.49,.158,shaftStone);
 box(.03,.641,6.08,1.67,.415,.029,guard);
 rod([-.79,.844,6.08],[.856,.844,6.08],.017,strap,8);
 const stairSign=wayfinding(false);
 plate(stairSign,.02,1.046,6.064,1.24,.422);plate(stairSign,.02,1.046,6.091,1.24,.422,0);
 point(-1.13,3.85,-.75,0xfff0d1,8.5,6.3);
 point(.12,.12,4.92,0xf6eacf,4.9,4.4);
 // Two real hoistway elevations and one translated car. The closed
 // brushed leaves are pieces of architecture even when the car is absent.
 const timeNeutral=mat(0x68645f,.69,.44),ribbed=mat(0x7c7e7b,.58,.43),tra=mat(0x333830,.84);
 const dynamicUnit=new T.BoxGeometry();
 function moving(w,h,d,m,x,y,z,parent=group){
  const a=new T.Mesh(dynamicUnit,m);a.scale.set(w,h,d);a.position.set(x,y,z);
  parent.add(a);return a;
 }
 const makeLeaves=(parent,x,y,z,windows=true)=>{
  const parts=[-1,1].map(edge=>{
   const a=new T.Group();a.position.set(x+edge*L.clear*.5,y+1.057,z);parent.add(a);
   const ww=L.clear-.007;
   const glassWidth=windows?.113:0,bar=(ww-glassWidth)*.5;
   if(windows){
    for(const k of [-1,1]){
     moving(bar,2.116,.050,steel,k*(glassWidth*.5+bar*.5),0,0,a);
     moving(glassWidth,.250,.050,steel,0,k*.932,0,a);
    }
    moving(glassWidth+.003,1.614,.035,glassDoors,0,-.008,0,a);
    for(const k of [-1,1])moving(.011,1.629,.059,graphite,k*glassWidth*.503,-.008,0,a);
   }else moving(ww,2.116,.045,steel,0,0,0,a);
   return [a,edge];
  });
  return openness=>{for(const [a,edge]of parts)a.position.x=x+edge*L.clear*(.50+openness)};
 };
 function setback(x,y,z,invert=false){
  for(const a of [-1,1]){
   box(x+a*.797,y+1.097,z,.498,2.21,.147,darkSteel);
   box(x+a*.572,y+1.069,z+(invert?.04:-.04),.042,2.146,.18,steel);
   box(x+a*.547,y+1.068,z+(invert?.061:-.061),.012,2.142,.12,gasket);
  }
  box(x,y+2.705,z,2.096,1.183,.164,darkSteel);
  box(x,y+2.139,z+(invert?.052:-.053),1.16,.085,.223,steel);
  for(let i=0;i<5;i++)box(x,y+.003+i*.002,z+(invert?.043:-.043)+i*.012,1.139,.003,.016,strap);
  for(const edge of [-1,1])box(x+edge*.825,y+1.094,z+(invert?.085:-.085),.20,.13,.015,graphite);
 }
 const us=L.upper,ls=L.lower,ax=L.x;
 setback(ax,0,us);setback(ax,Y,ls,true);
 const outsideDoors=makeLeaves(group,ax,0,us+.034);
 const belowDoors=makeLeaves(group,ax,Y,ls-.034);
 for(const side of [-1,1]){
  box(ax+side*(L.half+.071),-.1,(us+ls)*.5,.154,7.41,ls-us,shaft);
  for(const ry of [-3.484,-.36,.40,2.91])box(ax+side*(L.half-.011),ry,(us+ls)*.5,.034,.101,ls-us,graphite);
 }
 box(ax,Y-.228,(ls+us)*.5,1.921,.161,ls-us,shaft);
 box(ax,3.243,(ls+us)*.5,1.914,.105,ls-us,shaft);
 box(ax,Y*.5-.085,us-.079,1.79,-Y+.09,.101,shaft);
 box(ax,1.15,ls+.069,1.79,2.305,.10,shaft);
 box(ax,2.735,us-.086,1.30,.46,.061,steel);
 box(ax,3.981,us-.008,2.076,1.450,.112,darkSteel);
 for(const y of [.242,.73,1.478,2.142,2.454,3.092,3.915])
  box(ax,y,us-.086,2.061,.006,.006,gasket);
 const elevSign=wayfinding(true),elevInformation=placard();
 plate(elevSign,ax,2.745,us-.122,1.16,.395);
 plate(elevInformation,ax+.891,1.368,us-.095,.265,.342);
 plate(elevSign,ax,Y+2.375,ls+.129,.83,.282,0);
 // Face-frame, ventilation louver, call controls and indicator lamps
 // use the same signs that the user sees before an interaction prompt.
 for(const side of [-1,1]){
  box(ax+side*1.004,.101,us-.089,.345,.197,.158,shaftStone);
  box(ax+side*1.032,2.316,us+.066,.112,4.64,.277,steel);
 }
 box(ax,4.319,us+.026,2.172,.378,.127,glazing);
 const dialZ=us-.104,dialY=3.509;
 for(let i=0;i<52;i++){
  const a=i*Math.PI/26,b=(i+1)*Math.PI/26;
  rod([ax+Math.cos(a)*.248,dialY+Math.sin(a)*.248,dialZ],
      [ax+Math.cos(b)*.248,dialY+Math.sin(b)*.248,dialZ],.044,steel,8);
 }
 const cavity=new T.Mesh(new T.CircleGeometry(.23,40),new T.MeshStandardMaterial({color:0x272923,roughness:.92,side:T.DoubleSide}));
 cavity.position.set(ax,dialY,dialZ+.025);group.add(cavity);
 for(let i=-3;i<4;i++){const off=i*.063;box(ax,dialY+off,dialZ-.022,Math.sqrt(.228**2-off**2)*2,.023,.047,steel);}
 function button(x,y,z,reverse){
  box(x,y,z,.157,.239,.034,steel);
  box(x,y+.021,z+(reverse?.029:-.029),.061,.063,.018,graphite);
  box(x,y+.021,z+(reverse?.043:-.043),.029,.030,.012,jade);
  box(x,y-.064,z+(reverse?.028:-.028),.100,.020,.008,timeNeutral);
 }
 button(ax-.797,1.031,us-.119,false);
 button(ax+.792,Y+1.031,ls+.112,true);
 box(ax-.854,1.645,us-.112,.079,.084,.051,red);
 const cab=new T.Group();cab.name='Elevator 975 · continuously moving passenger car';group.add(cab);
 const zMid=(us+ls)*.5,depth=ls-us;
 moving(1.741,.115,depth-.014,shaftStone,ax,-.056,zMid,cab);
 moving(1.722,.081,depth-.029,ribbed,ax,2.313,zMid,cab);
 for(const edge of [-1,1]){
  const x=ax+edge*(L.half-.044);
  moving(.088,2.291,depth-.065,steel,x,1.144,zMid,cab);
  for(const h of [.082,1.052,1.087,2.144])moving(.108,.031,depth-.056,h===1.052?steel:tra,x,h,zMid,cab);
  for(const z of [us+.42,ls-.47])moving(.108,1.05,.010,timeNeutral,x,1.64,z,cab);
  moving(.039,.030,depth-.24,steel,x-edge*.043,.933,zMid,cab);
  moving(.079,.133,depth-.110,graphite,x,.077,zMid,cab);
 }
 for(const z of [us+.17,ls-.179]){
  moving(.315,.045,.297,lamp,ax,.0+2.242,z,cab);
 }
 for(let i=0;i<3;i++)moving(1.35,.024,.147,lamp,ax,2.245,zMid+(i-1)*.44,cab);
 moving(.051,.562,.131,ribbed,ax+.786,1.29,us+.783,cab);
 for(let i=0;i<6;i++)moving(.008,.042,.047,i===3?jade:graphite,ax+.756,1.107+(i%3)*.075,us+.735+(i>2?.091:0),cab);
 for(const z of [us+.066,ls-.064]){
  for(const side of [-1,1])moving(.292,2.275,.057,darkSteel,ax+side*.694,1.137,z,cab);
  moving(1.697,.152,.084,steel,ax,2.186,z,cab);
  moving(1.098,.008,.055,strap,ax,.000,z,cab);
 }
 const carStreet=makeLeaves(cab,ax,0,us+.083),carHall=makeLeaves(cab,ax,0,ls-.083);
 const cabLight=new T.PointLight(0xffefd7,4.5,3.6,1.55);cabLight.position.set(ax,2.137,zMid);cab.add(cabLight);
 // The lower corridor follows only the traced two paths to the real
 // fare-control pocket. Turn locations and the post-fare endpoint are
 // deliberately not represented as a measured platform geometry.
 for(const [i,[a,b,c,d]]of S.lowerFloors.entries()){
  surface(a,b,c,d,lowerTile,()=>Y,1.48,.001+i*.0002);
  box((a+b)*.5,Y-.119,(c+d)*.5,b-a,.237,d-c,floor);
  const roofY=i===5?2.68:2.54;
  if(i>0)box((a+b)*.5,Y+roofY+.065,(c+d)*.5,b-a,.13,d-c,soffit);
 }
 const panelWall=(x,z,w,d,bottom=Y,high=2.58)=>{
  box(x,bottom+high*.5,z,w,high,d,wall);
  box(x,bottom+.096,z,w+.012,.189,d+.012,shaftStone);
  const alongX=w>d,len=Math.max(w,d);
  for(let u=-len*.5+.445;u<len*.5;u+=.46)
   box(x+(alongX?u:0),bottom+1.32,z+(alongX?0:u),alongX?.007:w+.010,2.241,alongX?d+.010:.007,grout);
  for(let a=.20;a<high;a+=.282)box(x,bottom+a,z,w+.009,.008,d+.009,grout);
 };
 for(const row of [[.884,5.82,.146,1.49],[-3.01,6.612,7.56,.124],[-3.55,5.09,5.48,.13],
  [-.982,3.95,.145,2.16],[-4.67,2.937,4.79,.124],[-3.56,4.943,4.442,.124],
  [-7.94,3.42,.134,1.0],[-8.663,5.38,.126,4.69],[-5.534,5.038,.131,.12],
  [-4.151,9.78,.143,5.666],[-9.38,9.78,.139,5.669],[-6.748,12.645,5.214,.142],
  [-4.894,6.917,1.44,.143],[-8.951,6.92,.727,.142]])panelWall(...row);
 for(const [x,z]of [[-.198,5.57],[-2.92,5.88],[-5.07,5.89],[-2.043,3.62],[-4.11,3.81],[-6.941,4.38],[-6.91,6.66]]){
  box(x,Y+2.482,z,1.056,.056,.112,graphite);
  box(x,Y+2.439,z,1.013,.028,.083,lamp);
  point(x,Y+2.243,z,0xffede0,4.3,3.7);
 }
 for(let x=-7.7;x<-.40;x+=.68){
  box(x,Y+2.51,6.24,.028,.020,.51,graphite);
  if(x<-1.4)rod([x-.326,Y+2.469,6.28],[x+.33,Y+2.469,6.28],.013,strap,8);
 }
 const rear=wayfinding(false);plate(rear,-6.49,Y+1.891,12.566,1.01,.348);
 // Continue the canyon past the first intersection. The far faces are
 // skyline enclosure outside play, not a fabricated route onto the T.
 for(const [xx,zz,ww,dd,hh,m]of [
   [-10.0,26.7,16.8,8.8,22.7,wall],[-15.3,48.4,17,23.6,50.4,soffit],
   [27.8,58.4,18.3,18.2,31.2,wall],[-4.0,-38.1,12.9,25.3,32.5,wall],
   [22.25,-62.4,16.9,23.2,37.8,soffit],[-22.4,-48.7,16.2,18.9,54.9,wall],
   [-2.93,23.7,2.78,3.11,18.6,soffit]]){
  const top=streetY(xx,zz);
  box(xx,top+hh*.50,zz,ww,hh,dd,m);
  for(let y=2.2;y<hh-.77;y+=2.91){
   for(const e of [-1,1]){
    const z=zz+e*(dd*.50+.026),x=xx+e*(ww*.50+.029);
    for(let a=-ww*.5+.72;a<ww*.5-.40;a+=1.53){
     box(xx+a,top+y,z,.80,1.42,.058,graphite);
     box(xx+a,top+y,z+e*.031,.63,1.23,.022,deepGlass);
    }
    for(let a=-dd*.5+.86;a<dd*.5-.52;a+=1.62){
     box(x,top+y,zz+a,.042,1.52,.96,graphite);
     box(x+e*.031,top+y,zz+a,.025,1.27,.77,deepGlass);
    }
    box(xx,top+y-.80,z,ww,.092,.114,shaftStone);
    box(x,top+y-.82,zz,.112,.092,dd,shaftStone);
   }
  }
 }
 surface(-33,42,36.98,78.0,asphalt,streetY,1.8);
 surface(-25,36,-78,-33.99,asphalt,streetY,1.8);
 // The red sidewalk shades visible through the actual pavilion in the
 // dated references, unbranded and out of the playable collision field.
 const umbrella=mat(0x762e2a,.84),edgeRed=mat(0x5f2427,.89);
 for(const [x,z]of [[2.4,23.6],[5.30,24.9],[8.0,26.5]]){
  const h=streetY(x,z)+2.22;
  cyl(x,h-.97,z,.020,.02,2.19,graphite,9);
  cyl(x,h-.152,z,1.09,1.12,.076,edgeRed,10);
  cyl(x,h,z,.035,1.094,.29,umbrella,10);
  for(let i=0;i<10;i++){const a=i*Math.PI*.2;rod([x,h+.116,z],[x+Math.cos(a)*1.069,h-.163,z+Math.sin(a)*1.069],.009,edgeRed,5);}
 }
 const f=makeExchangeFareArt(group),street=makeStateExchangeStreetArt({quality});group.add(street.root);
 // Anchored parked curbside detail only. No active lane traffic, transport
 // telemetry, or collision-prone vehicle crossings in this offline study.
 const streetCars=[{x:12.05,z:16.7,paint:0x929997,parked:true},{x:11.98,z:22.0,paint:0x3b4753,parked:true},
   {x:4.99,z:-19.87,paint:0x5a5553,parked:true}];
 const fleet=streetFleet(group,streetCars,'Exchange Place · parked',quality);
 for(const [i,a]of streetCars.entries())fleet.set(i,a.x,streetY(a.x,a.z)+.003,a.z,i===2?-Math.PI/2:Math.PI/2);

 mesh.finish();kit.finish();
 function update(s,clock=0,camera){
  const q=s.lift,n=q.at==='street'?q.open:0,k=q.at==='hall'?q.open:0;
  cab.position.y=q.y;
  outsideDoors(n);belowDoors(k);carStreet(n);carHall(k);
  f(s.fare);street.update?.(0);fleet.update({camera});
 }
 return {root:group,update,dispose(){fleet.dispose();disposeDistrict(group)}};
}
