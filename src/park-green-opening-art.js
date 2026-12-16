import * as T from 'three';
import {landmarkKit} from './landmark-kit.js';
import {mapped,print,stateNoise} from './landmark-state-materials.js';

// Pi.1415926535, 20 Dec 2019 (both photos). Do not infer service direction
// from camera azimuth. This module draws fixed fixtures only.
// East side: https://commons.wikimedia.org/wiki/File:Stairs_to_Park_Street_sub-passage_from_Green_Line_side_platform,_December_2019.JPG
// Camera 42.355831,-71.062752, heading 225°.
// West island: https://commons.wikimedia.org/wiki/File:Stairs_to_Park_Street_sub-passage_from_southbound_Green_Line_platform,_December_2019.JPG
// Camera 42.355920,-71.063042, heading 202.5°.
// Local +Z descends. When looking toward +Z, photo-left is local +X.
// Numeric side=-1 mirrors; all visual dimensions are reconstructed.
export const PARK_GREEN_OPENING_VIEWS=Object.freeze({
 east:Object.freeze({lat:42.355831,lon:-71.062752,heading:225}),
 west:Object.freeze({lat:42.355920,lon:-71.063042,heading:202.5})
});
function wallTile(){
 const m=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.58,metalness:.083,clearcoat:.21,clearcoatRoughness:.32,bumpScale:.009});
 if(typeof document==='undefined'){m.color.setHex(0x39483d);return m;}
 const N=512,r=stateNoise(11417),canvas=()=>{const c=document.createElement('canvas');c.width=c.height=N;return c};
 const a=canvas(),b=canvas(),g=a.getContext('2d'),h=b.getContext('2d');
 g.fillStyle='#7e8275';g.fillRect(0,0,N,N);h.fillStyle='#5f5f5f';h.fillRect(0,0,N,N);
 const colors=['#3b4841','#3f4d43','#444c40','#3b453b','#45504a','#465148','#303d36','#50584d','#514f44','#37413a'];
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
  const a=x*64,b=y*64,c=colors[Math.floor(r()*colors.length)];
  g.fillStyle=c;g.fillRect(a+2,b+2,60,60);h.fillStyle='#a5a5a5';h.fillRect(a+2,b+2,60,60);
  g.fillStyle='rgba(219,218,192,.18)';g.fillRect(a+2,b+2,58,2);g.fillRect(a+2,b+2,2,60);
  h.fillStyle='#bcbcbc';h.fillRect(a+3,b+3,57,2);
  g.fillStyle='rgba(2,13,8,.19)';g.fillRect(a+4,b+59,56,2);
  for(let j=0;j<145;j++){
   const R=r(),X=a+4+r()*55,Y=b+4+r()*55;
   g.fillStyle=R>.6?'rgba(210,203,156,.12)':'rgba(9,17,13,.10)';g.fillRect(X,Y,1+r(),1.1);
  }
 }
 m.map=mapped(T,a);m.bumpMap=mapped(T,b,{color:false});return m;
}
export function makeParkGreenOpeningArt({side=1,kind='east',width=2.20,length=5.92,quality='medium',
 rise=2.75,groundAt}={}){
 if(!['east','west'].includes(kind))throw new RangeError('Expected east or west Park Green stair opening');
 const s=side===-1?-1:1,e=kind==='east',w=width/2,L=length,X=(x)=>s*x;
 const yAt=groundAt??(z=>-rise*Math.max(0,Math.min(1,z/L)));
 const k=landmarkKit('Park Street · Green '+(e?'east side':'west island')+' open descent',quality),
  {group,mat,box,rod,cyl}=k;
 const wall=wallTile(),coping=mat(0x686d61,.78,.09),sub=mat(0x5b6155,.85),
  dark=mat(0x2e3631,.76,.05),black=mat(0x252e28,.72,.16),iron=mat(0x353f37,.67,.39),
  steel=mat(0x9ba5a1,.32,.71),steelDull=mat(0x7c8280,.43,.62),bronze=mat(0x594c3c,.77,.23),
  glass=mat(0x2c3a3a,.24,.43),amber=mat(0x8b5d39,.61),lightWood=mat(0xac7649,.63);
 const tone=new T.MeshStandardMaterial({color:0xd6deca,emissive:0xc6deb0,emissiveIntensity:.41,roughness:.52});
 const tileP=[],tileUV=[];
 function panel(A,B,C,D){
  // y and z widths are real metres; square old glaze remains square across
  // the switch from tall wall to narrow stair parapet.
  const list=[A,B,C,D],emit=i=>{const p=list[i];tileP.push(...p);tileUV.push((Math.abs(A[0]-B[0])>.03?p[0]:p[2])*1.53,p[1]*1.53);};
  for(const i of [0,1,2,2,1,3,2,1,0,3,1,2])emit(i);
 }
 function soilBox(x,y,z,a,b,c,m){box(X(x),y,z,a,b,c,m);}
 function rail(a,b,r,m,sides=8){const A=[X(a[0]),a[1],a[2]],B=[X(b[0]),b[1],b[2]];rod(A,B,r,m,sides);}
 function pole(x,z,lo,hi,r,m){cyl(X(x),(lo+hi)/2,z,r,r,hi-lo,m,8);}
 function plaque(m,x,y,z,W,H,yaw=Math.PI){
  const mesh=new T.Mesh(new T.PlaneGeometry(W,H),m);mesh.rotation.y=yaw*s;mesh.position.set(X(x),y,z);group.add(mesh);
 }
 function textPanel(lines,w=960,h=292){
  if(typeof document==='undefined')return null;
  return print(T,w,h,(g,w,h)=>{
   let y=0;
   for(const {bg,fg,text,frac,align='left',size=.16}of lines){
    const row=frac*h;
    g.fillStyle=bg;g.fillRect(0,y,w,row+.25);g.fillStyle=fg;g.font='bold '+Math.round(h*size)+'px Arial';g.textBaseline='middle';g.textAlign=align;
    g.fillText(text,align==='center'?w*.5:w*.058,y+row*.53,w*.91);y+=row;
   }
   g.strokeStyle='rgba(29,37,28,.77)';g.lineWidth=4;g.strokeRect(1,1,w-2,h-2);
  });
 }
 const openingStart=.11,endWall=Math.max(.20,L-.11),knee=.748,wallZ=e?L+1.38:L+.30,corner=w+.027;
 for(const q of [-1,1]){
  const tall=e&&q===1,x=q*corner;
  const lo=tall?-.45:openingStart,hi=tall?wallZ:endWall;
  const top=tall?3.27:knee,N=Math.max(1,Math.ceil((hi-lo)/.54));
  for(let i=0;i<N;i++){
   const a=lo+(hi-lo)*i/N,b=lo+(hi-lo)*(i+1)/N,A=yAt(Math.max(0,a))-.080,B=yAt(Math.max(0,b))-.080;
   for(const ex of [0,.245]){
    if(tall&&ex>0)continue;
    const at=X(x+q*ex);
    panel([at,A,a],[at,B,b],[at,top,a],[at,top,b]);
   }
  }
  if(!tall){
   soilBox(x+q*.119,knee+.018,(openingStart+endWall)/2,.250,.056,endWall-openingStart+.044,coping);
   soilBox(x+q*.046,knee-.026,(openingStart+endWall)/2,.079,.048,endWall-openingStart+.048,sub);
   const x1=X(x),x2=X(x+q*.245);
   panel([x1,-.013,openingStart],[x2,-.013,openingStart],[x1,knee,openingStart],[x2,knee,openingStart]);
   for(const y of [.149,.389,.616]){
    soilBox(x+q*.120,y,openingStart-.014,.225,.012,.018,dark);
   }
  }
  // The short returned rail on the top knee is outward, leaving the
  // center entrance open. Slightly inset slope rail begins after sill.
  const clear=q*(w-.079),endZ=Math.max(.76,L-.24);
  rail([q*(w+.182),knee+.09,.119],[q*(w-.025),knee+.139,.175],.027,steel,10);
  rail([q*(w-.025),knee+.139,.175],[clear,.905,.38],.028,steel,10);
  for(let j=0;j<Math.ceil(endZ/.42);j++){
   const a=.38+j*.42,b=Math.min(endZ,a+.42);
   if(b>a)rail([clear,yAt(a)+.969,a],[clear,yAt(b)+.969,b],.026,steel,10);
  }
  for(let p=.51;p<endZ;p+=1.13){
   const h=yAt(p)+.967;
   rail([clear,h,p],[q*(w+.031),h-.16,p],.016,steelDull,7);
   soilBox(q*(w+.030),h-.153,p,.027,.072,.064,steelDull);
  }
 }
 const railSide=e?-1:1;
 const start=.35,finish=Math.max(.4,L-.37),rx=railSide*(corner+.16);
 for(const Y of [knee+.145,knee+.255,knee+.369])
  rail([rx,Y,start],[rx,Y,finish],.014,Y>knee+.3?steelDull:iron,quality==='low'?6:8);
 for(let z=start;z<=finish+.001;z+=Math.min(1.02,Math.max(.52,(finish-start)/4))){
  pole(rx,z,knee+.034,knee+.381,.019,iron);
  soilBox(rx,knee+.037,z,.090,.011,.064,steelDull);
 }
 if(e){
  // The outside bench is parallel to the knee, not across the exit.
  const bx=-(w+.565),bz=Math.max(1.45,L*.62);
  for(const p of [-.405,.42]){
   soilBox(bx,.215,bz+p,.33,.043,.086,black);
   soilBox(bx,.249,bz+p,.075,.498,.084,black);
   soilBox(bx-.035,.028,bz+p,.304,.053,.094,iron);
  }
  for(let j=0;j<4;j++){
   const bx2=bx+(j-1.5)*.098;
   soilBox(bx2,.504,bz,.092,.047,1.091,j%2?lightWood:amber);
   soilBox(bx2,.530,bz-.531,.082,.013,.022,amber);
  }
  const wSign=textPanel([
   {bg:'#dedad0',fg:'#333b33',text:'STAIRS  ·  CONNECTIONS',frac:.25,align:'center',size:.18},
   {bg:'#ac3341',fg:'#f9f3e8',text:'RED LINE TRAINS',frac:.35,size:.23},
   {bg:'#bb6d38',fg:'#f9f3e8',text:'ORANGE LINE TRAINS',frac:.4,size:.215}
  ]);
  if(wSign){
   soilBox(w+.018,1.918,L*.267,.052,.31,.88,steelDull);
   plaque(wSign,w-.015,1.918,L*.267,.853,.293,-Math.PI/2);
   const q=textPanel([
    {bg:'#276247',fg:'#f7f6e7',text:'GREEN LINE',frac:.49,size:.20},
    {bg:'#e9e7dc',fg:'#303732',text:'STAIRS TO TRACKS 1 & 2',frac:.51,size:.19}
   ],1280,274);
   if(q)plaque(q,-.11,2.71,.56,Math.min(2.31,width+.12),.405);
  }
  // Decorative cabinet depicts the doors visible next to the bench.
  // Default enclosures sit wholly to one side; no elevator nav affordance.
  const ex=-(w+1.035),ez=L-.11;
  soilBox(ex,1.185,ez,1.49,2.37,.38,steelDull);
  soilBox(ex,1.137,ez-.209,1.24,2.18,.062,black);
  for(const d of [-.274,.274]){
   soilBox(ex+d,1.117,ez-.247,.538,2.128,.062,steel);
   soilBox(ex+d,1.52,ez-.283,.049,.246,.012,glass);
   soilBox(ex+d,1.801,ez-.275,.064,.015,.015,steelDull);
  }
  for(const d of [-.671,.671])soilBox(ex+d,1.17,ez-.249,.098,2.34,.093,steelDull);
  soilBox(ex-.826,.95,ez-.267,.112,.216,.031,steelDull);
  soilBox(ex-.826,1.018,ez-.287,.042,.034,.011,tone);
  soilBox(ex,2.306,ez-.275,1.429,.031,.071,bronze);
  soilBox(ex,2.292,ez-.285,1.380,.016,.060,tone);
 }else{
  // Clad columns outside both aisles. Not in the player strip or tracks.
  for(const [x,z]of [[w+.714,.81],[-w-.76,L*.68]]){
   soilBox(x,1.62,z,.414,3.24,.451,steelDull);
   for(const d of [-.203,.203])soilBox(x+d,1.63,z+.224,.018,3.23,.015,steel);
   soilBox(x,.094,z,.432,.188,.471,bronze);
  }
  // The green wayfinding board is on the far-facing wall in the photo.
  // A separate small offset pedestal holds the board clear of the lower
  // route; we don't invent a closing body or crosspass portal.
  const wSign=textPanel([
   {bg:'#287253',fg:'#f2f7ed',text:'GREEN LINE',frac:.27,size:.194},
   {bg:'#e3e6dc',fg:'#202b24',text:'TRACK 4',frac:.27,size:.222},
   {bg:'#d3dbd4',fg:'#293c34',text:'GOVERNMENT CENTER',frac:.23,size:.124},
   {bg:'#e6e7dd',fg:'#27392d',text:'NORTH STATION',frac:.23,size:.118}
  ]);
  const z=L-.46,x=-(w+.34),h=yAt(z)+1.99;
  soilBox(x,h,z,.531,.648,.061,steelDull);
  if(wSign)plaque(wSign,x,h,z-.035,.514,.615);
  soilBox(x,h-.54,z,.054,.50,.07,steelDull);
 }
 const meshGeometry=new T.BufferGeometry();meshGeometry.setAttribute('position',new T.Float32BufferAttribute(tileP,3));
 meshGeometry.setAttribute('uv',new T.Float32BufferAttribute(tileUV,2));meshGeometry.computeVertexNormals();
 const tile=new T.Mesh(meshGeometry,wall);tile.castShadow=true;tile.receiveShadow=true;group.add(tile);
 k.finish();
 const bounds=Object.freeze({minZ:-.45,maxZ:Math.max(wallZ,L+.23),railClearHalf:w-.107,deckBuilt:false,stepsBuilt:false,
  floorSpan:Object.freeze([-w,w]),wallSide:e?s:null,railSide:railSide*s,
  fixtureRange:Object.freeze(e?[X(-(w+1.95)),X(w+.25)].sort((a,b)=>a-b):[-w-.99,w+.95])});
 return {root:group,bounds};
}
