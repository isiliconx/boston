import * as T from 'three';

// DHK's 2011 completed work presents the ornamental screens as backed
// architectural displays. No gate, tunnel opening, or collision logic here.
export function addStateDevonshireDisplays(k,{wallX,y,roof,side,start,end,wall,navy,lamp}){
 const {group,box,rod,mat}=k,centres=[-5,11.6,28.1,44.6,61.1];
 const bronze=mat(0x89794f,.49,.39),ceramic=mat(0xcec6a8,.61,.05),blue=mat(0x222a32,.37,.12);
 const relief=mat(0x65573e,.61,.28),rim=mat(0xc0a260,.43,.35);
 const back=new T.MeshStandardMaterial({color:0xbeb18b,emissive:0xe4ce83,emissiveIntensity:.26,roughness:.74});
 let last=start;
 for(const z of [...centres,end+.79]){
  const next=Math.min(end,z-.78),length=next-last;
  if(length>0)box(wallX,(y+roof)*.5,(last+next)*.5,.145,roof-y,length,wall);
  last=z+.78;
 }
 const letters=new Map();
 function token(s,x,Y,z){
  if(typeof document==='undefined')return;
  if(!letters.has(s)){
   const c=document.createElement('canvas');c.width=c.height=128;
   const p=c.getContext('2d');p.fillStyle='#bc9d62';p.textAlign='center';p.textBaseline='middle';
   p.font='bold 26px Georgia';p.fillText(s,64,66,96);
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
   letters.set(s,new T.MeshStandardMaterial({map,roughness:.45,metalness:.22,alphaTest:.3}));
  }
  const m=new T.Mesh(new T.PlaneGeometry(.199,.199),letters.get(s));
  m.name='Cast plaque lettering';m.position.set(x,Y,z);m.rotation.y=-side*Math.PI*.5;group.add(m);
 }
 for(const z of centres){
  const x=wallX-side*.141;
  // Back face is past the grille, below the locked ceiling. The alcove
  // always has a continuous wall behind it and never appears on the rails.
  box(wallX+side*.147,y+1.23,z,.091,2.46,1.56,back);
  box(wallX,y+.072,z,.34,.143,1.57,ceramic);box(wallX,y+2.482,z,.34,.11,1.58,ceramic);
  box(wallX,y+2.81,z,.147,.547,1.58,wall);
  for(const t of [-.728,-.11,.713]){
   const w=t===-.11?.212:.10;
   box(wallX-side*.039,y+1.24,z+t,.34,2.36,w,navy);
   for(let j=0;j<15;j++){
    const y0=y+(j+.52)*.157;
    box(wallX-side*.214,y0,z+t,.024,.151,w-.006,wall);
    if(t===-.11)for(const v of [-.049,.049])box(wallX-side*.229,y0,z+t+v,.012,.149,.056,j<2?navy:blue);
   }
  }
  for(const [a,b] of [[-.674,-.218],[.009,.659]]){
   const m=(a+b)*.5,w=b-a;
   const stroke=(a,b,rad=.009)=>rod([x,y+a[0],z+a[1]],[x,y+b[0],z+b[1]],rad,bronze,6);
   for(const t of [a,m,b,a+w*.235,b-w*.235])stroke([.16,t],[2.37,t],.010);
   for(const h of [.16,.35,1.025,1.425,2.081,2.34])stroke([h,a],[h,b],.012);
   for(const h of [.205,2.10])for(let j=0;j<3;j++){
    const r=a+w*j/3,s=r+w/3;stroke([h,r],[h+.134,s]);stroke([h+.134,r],[h,s]);
   }
   for(let j=0;j<20;j++){
    const a=j/10*Math.PI,b=(j+1)/10*Math.PI;
    stroke([1.223+.153*Math.sin(a),m+.129*Math.cos(a)],[1.223+.153*Math.sin(b),m+.129*Math.cos(b)],.010);
   }
   const q=wallX-side*.193,Y=y+2.674,r=.121;
   box(wallX-side*.082,Y,z+m,.193,.372,.351,ceramic);
   const medallion=new T.Mesh(new T.CylinderGeometry(r,r,.026,24),relief);
   medallion.position.set(q,Y,z+m);medallion.rotation.z=Math.PI/2;medallion.name='Cast decorative plaque';group.add(medallion);
   for(let j=0;j<24;j++){
    const a=j/12*Math.PI,b=(j+1)/12*Math.PI;
    rod([q-side*.020,Y+r*.91*Math.sin(a),z+m+r*.91*Math.cos(a)],
      [q-side*.020,Y+r*.91*Math.sin(b),z+m+r*.91*Math.cos(b)],.005,rim,5);
   }
   token(a<0?'MASS':'USA',q-side*.023,Y,z+m);
  }
  box(wallX-side*.266,y+2.395,z,.212,.030,1.26,lamp);
 }
 return {centres,closedBack:true};
}
