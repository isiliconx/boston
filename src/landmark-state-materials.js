
/** Original, metre-calibrated surface synthesis for Old State House. */
export function stateNoise(seed=81){
 let n=seed>>>0;
 return ()=>{n=(Math.imul(1664525,n)+1013904223)|0;return (n>>>0)/4294967296};
}
const css=([r,g,b])=>'rgb('+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v)))).join(',')+')';
function canvas(w,h=w){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')]}
export function mapped(T,c,{tile=true,color=true,repeat=[1,1]}={}){
 const tex=new T.CanvasTexture(c);
 if(color)tex.colorSpace=T.SRGBColorSpace;
 if(tile)tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.repeat.set(...repeat);tex.anisotropy=8;
 return tex;
}
export function masonry(T,{kind='brick',w=512,h=512,muted=false}={}){
 const [c,g]=canvas(w,h),[b,bg]=canvas(w,h),rand=stateNoise(981);
 const brick=kind==='brick',slate=kind==='slate',pave=kind==='pave',road=kind==='road';
 const base=road?[63,65,66]:slate?[51,54,58]:pave?[83,83,83]:muted?[132,125,115]:[126,66,54];
 const mortar=road?base:slate?[37,39,41]:pave?[57,54,52]:muted?[102,96,89]:[135,119,109];
 g.fillStyle=css(mortar);g.fillRect(0,0,w,h);
 bg.fillStyle='#474747';bg.fillRect(0,0,w,h);
 const cols=brick?8:slate?9:pave?7:road?1:5,rows=brick?22:slate?13:pave?6:road?1:6;
 const xstep=w/cols,ystep=h/rows;
 for(let row=0;row<rows;row++){
  const offset=(row%2)*xstep*.5;
  const gap=brick?2.4:slate?2.8:pave?2:road?0:2.8;
  for(let j=-1;j<cols;j++){
   const jitter=road?0:(rand()-.5)*(brick?4.2:10);
   const x=j*xstep+offset+gap/2,y=row*ystep+gap/2,ww=xstep-gap,hh=ystep-gap;
   const a=rand();const v=base.map((p,i)=>p+jitter+(a-.5)*(road?4:brick?31:14)*(i===0?1:.72));
   const style=g.createLinearGradient(0,y,0,y+hh);
   style.addColorStop(0,css(v.map(p=>p+10)));style.addColorStop(.26,css(v));style.addColorStop(1,css(v.map(p=>p-7)));
   for(const shift of [0,w]){
    if(x+shift>=w)continue;
    // A gradient baked into a pavement tile repeated as a conspicuous
    // band all the way up Congress Street. Aggregate is isotropic.
    g.fillStyle=road?css(base):style;g.fillRect(x+shift,y,ww,hh);
    const bump=bg.createLinearGradient(0,y,0,y+hh);
    bump.addColorStop(0,'#8a8a8a');bump.addColorStop(.13,'#bbb');bump.addColorStop(.83,'#b0b0b0');bump.addColorStop(1,'#898989');
    bg.fillStyle=road?'#919191':bump;bg.fillRect(x+shift,y,ww,hh);
    if(!road){g.strokeStyle='rgba(40,27,18,.23)';g.lineWidth=.65;g.strokeRect(x+shift+.45,y+.4,ww-.9,hh-.8)}
   }
  }
 }
 for(let i=0;i<(road?42000:13000);i++){
  const x=rand()*w,y=rand()*h,size=rand()*(road?1.4:brick?2:3)+.35,q=rand();
  g.fillStyle=q<.52?'rgba(25,21,19,.13)':'rgba(223,215,203,.14)';g.fillRect(x,y,size,size*(rand()+.3));
  if(i%4===0){bg.fillStyle=q<.52?'rgba(25,25,25,.10)':'rgba(218,218,218,.12)';bg.fillRect(x,y,size,Math.max(.5,size*.4))}
 }
 if(road)for(let i=0;i<360;i++){
  const x=rand()*w,y=rand()*h,r=rand()*53+2;
  // Wrap the wear as well as the albedo, including the four corners.
  for(const ox of [-w,0,w])for(const oy of [-h,0,h]){
   const a=x+ox,b=y+oy;if(a+r<0||b+r<0||a-r>w||b-r>h)continue;
   const f=g.createRadialGradient(a,b,.1,a,b,r);
   f.addColorStop(0,i%3?'rgba(8,12,10,.085)':'rgba(186,162,132,.046)');
   f.addColorStop(1,'rgba(30,30,28,0)');g.fillStyle=f;g.fillRect(a-r,b-r,r*2,r*2);
  }
 }
 if(!road)for(let i=0;i<140;i++){
  const x=rand()*w,y=rand()*h,sz=rand()*22+6;
  const f=g.createRadialGradient(x,y,0,x,y,sz);
  f.addColorStop(0,slate?'rgba(83,83,78,.31)':'rgba(64,42,33,.22)');f.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=f;g.fillRect(x-sz,y-sz,sz*2,sz*2);
 }
 return new T.MeshStandardMaterial({map:mapped(T,c),bumpMap:mapped(T,b,{color:false}),bumpScale:road?.011:slate?.007:.012,roughness:slate?.72:.93});
}
export function print(T,w,h,paint){
 const [c,g]=canvas(w,h);paint(g,w,h);
 return new T.MeshBasicMaterial({map:mapped(T,c,{tile:false}),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,toneMapped:false,side:T.DoubleSide});
}
