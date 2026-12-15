import * as T from 'three';
import {pavementMaps} from './hall-pavement.js';

const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const smooth=(n)=>{n=clamp(n);return n*n*(3-2*n);};
const hash=(x,y,s)=>{let n=Math.imul(x+37,374761393)^Math.imul(y-11,668265263)^Math.imul(s+1,1597334677);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
function noise(x,y,s,period){
  const ix=Math.floor(x),iy=Math.floor(y),a=smooth(x-ix),b=smooth(y-iy);
  const h=(u,v)=>hash(period?(u%period+period)%period:u,period?(v%period+period)%period:v,s);
  return (h(ix,iy)*(1-a)+h(ix+1,iy)*a)*(1-b)+(h(ix,iy+1)*(1-a)+h(ix+1,iy+1)*a)*b;
}

const PALETTES={
  oxblood:[133,35,31], russet:[128,35,31], ochre:[179,110,47], charcoal:[55,57,54], bottle:[56,64,60],
  cream:[169,164,150], pearl:[195,190,178], floor:[117,109,97], paver:[111,104,95],
  ivory:[204,201,187], white:[221,223,217], modernStone:[168,166,154],
  buff:[172,145,115], rustPaver:[135,99,87], darkPaver:[96,95,88], greyPaver:[177,174,168],
  orangeTile:[188,90,34], slats:[180,174,161], step:[113,108,98], tactile:[168,133,37], clay:[113,78,64], soot:[70,69,64], steel:[173,170,160]
};

// UVs are expressed in metres, so a repeated pattern retains its real scale
// across flight wedges, flat landings, parapets and broad platform floors.
export function createHallMaterials(quality,{surface=false,visit=false,pavement=null,architecture=null}={}){
  const textures=new Set(),materials=new Set();
  const px=quality==='high'?512:quality==='low'?224:384;
  const field=new Float32Array(px*px*5);
  for(let j=0;j<px;j++)for(let i=0;i<px;i++){
    const u=i/px,v=j/px,k=(j*px+i)*5;
    field[k]=noise(u*5,v*5,13,5)-.5;
    field[k+1]=noise(u*23,v*23,26,23)-.5;
    field[k+2]=hash(i,j,49)-.5;
    field[k+3]=noise(u*8,v*8,15,8)-.5;
    field[k+4]=Math.max(0,noise(u*53,v*53,7,53)-.67);
  }
  const set=(data,w,h,srgb,periodX,periodY)=>{
    const tx=new T.DataTexture(data,w,h,T.RGBAFormat);
    if(srgb)tx.colorSpace=T.SRGBColorSpace;
    tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(1/periodX,1/periodY);
    tx.magFilter=T.LinearFilter;tx.minFilter=T.LinearMipmapLinearFilter;
    tx.anisotropy=4;tx.generateMipmaps=true;tx.needsUpdate=true;textures.add(tx);return tx;
  };
  const paint=(key,{mode='tile',countX=12,countY=12,periodX=1.44,periodY=1.44,roughness=.42,bumpScale=.019,metalness=0}={})=>{
    const color=new Uint8Array(px*px*4),rough=new Uint8Array(color.length),bump=new Uint8Array(color.length),base=PALETTES[key];
    for(let j=0;j<px;j++)for(let i=0;i<px;i++){
      const u=i/px,v=j/px,k=(j*px+i)*5,coarse=field[k],med=field[k+1],fleck=field[k+2];
      const grain=coarse*.20+med*.14+fleck*.082;
      let r=base[0],g=base[1],b=base[2],h=.55,rr=.80,delta=grain;
      if(mode==='tile'||mode==='paver'){
        const ry=v*countY,c=Math.floor(ry),fracY=ry-c;
        const rx=u*countX+(mode==='paver'?(c%2)*.5:0),row=(Math.floor(rx)+countX)%countX,fracX=rx%1;
        const edge=Math.min(fracY,1-fracY,fracX,1-fracX);
        const joint=smooth((edge-(mode==='tile'?.013:.011))/(mode==='tile'?.020:.022));
        const ramp=smooth((edge-.02)/.115),variation=hash(row,c,23)-.5;
        const drag=Math.max(0,-coarse)*.11+(1-ramp)*.14;
        const tileGain=1+(variation*(mode==='tile'?.24:.19)+grain-drag)*(visit&&key!=='clay'?(mode==='tile'?.4:.67):1);
        const grout=['ivory','white','buff','orangeTile','slats'].includes(key)?[119,115,106]:visit&&key==='pearl'?[145,142,134]:mode==='tile'?[91,73,64]:[70,67,60];
        r=grout[0]*(1-joint)+r*tileGain*joint;
        g=grout[1]*(1-joint)+g*tileGain*joint;
        b=grout[2]*(1-joint)+b*tileGain*joint;
        h=.18+joint*(.29+ramp*.31)+(med*.043+fleck*.016);
        rr=.92*(1-joint)+joint*(.66+variation*.14+coarse*.14);
        delta=0;
      }else if(mode==='tactile'){
        const dx=u*countX%1-.5,dy=v*countY%1-.5;
        const dome=smooth((.35-Math.hypot(dx,dy))/.072);
        h=.18+dome*.64+fleck*.036;delta+=dome*.085+(1-dome)*med*.18;rr=.82-dome*.09+coarse*.10;
      }else if(mode==='mineral'){
        const pit=Math.max(0,fleck-.325);
        const patch=field[k+3],spot=field[k+4];
        h=.63+med*.19+fleck*.12-pit*.74;delta+=patch*.14+spot*.44-pit*.42;rr+=patch*.25-spot*.35;
        if(key==='cream')delta*=.58;
      }else{
        const brush=hash(i,5,79)-.5,smear=noise(u*15,v*15,5,15)-.5;
        h=.62+brush*.04;delta=brush*.05+smear*.26;rr=.64+smear*.18;
      }
      const p=(j*px+i)*4;
      color[p]=clamp(r*(1+delta),0,255);color[p+1]=clamp(g*(1+delta),0,255);color[p+2]=clamp(b*(1+delta),0,255);color[p+3]=255;
      rough[p]=rough[p+1]=rough[p+2]=clamp(rr)*255;rough[p+3]=255;
      bump[p]=bump[p+1]=bump[p+2]=clamp(h)*255;bump[p+3]=255;
    }
    return standard({map:set(color,px,px,true,periodX,periodY),roughnessMap:set(rough,px,px,false,periodX,periodY),
      bumpMap:set(bump,px,px,false,periodX,periodY),bumpScale,roughness,metalness,vertexColors:true,side:T.DoubleSide});
  };
  function standard(params){const m=new T.MeshStandardMaterial(params);materials.add(m);return m;}
  function basic(params){const m=new T.MeshBasicMaterial(params);materials.add(m);return m;}
  const mineral=(key,over={})=>paint(key,{mode:'mineral',periodX:2.37,periodY:2.37,roughness:.93,bumpScale:.022,...over});
  const metal=standard({color:0xd4ccbe,metalness:.66,roughness:.23});
  const mat={
    red:paint('oxblood'),redDark:paint('russet',{roughness:.49}),
    gold:paint('ochre',{roughness:.46}),
    blackTile:paint('charcoal',{roughness:.60}),
    greenTile:paint('bottle',{roughness:.34,countX:15,countY:15}),
    offWhite:paint('pearl',{countX:8,countY:12,roughness:.44}),
    floor:paint('floor',{mode:'paver',countX:12,countY:12,periodX:1.56,periodY:1.56,roughness:.79,bumpScale:.027}),
    bench:standard({color:0x905b37,roughness:.57}),
    paver:paint('paver',{mode:'paver',countX:8,countY:12,periodX:1.57,periodY:1.27,roughness:.84,bumpScale:.032}),
    step:mineral('step',{bumpScale:.034,periodX:1.51,periodY:1.51}), soot:mineral('soot'),
    paint:mineral('cream',{bumpScale:.008}),
    cladding:paint('steel',{mode:'steel',periodX:1.2,periodY:1.8,roughness:.33,bumpScale:.005,metalness:.60}),
    metal,dull:standard({color:0x77716b,metalness:.40,roughness:.61}),
    pale:standard({color:0xc3c0b2,roughness:.64}),
    pipe:standard({color:0x6b2d25,roughness:.64}), cable:standard({color:0x323431,roughness:.75}),
    blackSteel:standard({color:0x272826,roughness:.63,metalness:.33}),
    runner:standard({color:0x454039,roughness:.91}),
    nosing:standard({color:0x9a9382,metalness:.43,roughness:.48}),
    ballast:standard({color:0x37322d,roughness:1}),
    sleeper:standard({color:0x463a30,roughness:.96}),
    tactile:paint('tactile',{mode:'tactile',countX:12,countY:12,periodX:.89,periodY:.89,roughness:.80,bumpScale:.013}),
    vermilion:standard({color:0x9a2b25,roughness:.55}),
    green:standard({color:0x275b45,roughness:.41}),
    black:standard({color:0x181a19,roughness:.84}),
    glass:standard({color:0x607167,roughness:.18,metalness:.45}),
    bulb:basic({color:new T.Color(3.6,3.55,3.2),toneMapped:true}),
    tubeCool:basic({color:new T.Color(3.25,3.53,3.58),toneMapped:true}),
    signalRed:basic({color:new T.Color(3.9,.16,.10),toneMapped:true}),
    littleLED:basic({color:new T.Color(.22,.64,.34),toneMapped:true})
  };
  if(architecture){
    const {a,b,park}=architecture, blue=a?.line==='Blue'||b?.line==='Blue';
    const tile=(key,x,y,w,h,roughness=.42)=>paint(key,{countX:x,countY:y,periodX:w,periodY:h,roughness,bumpScale:.010});
    const paver=(key,...args)=>paint(key,{mode:'paver',countX:args[0],countY:args[1],periodX:args[2],periodY:args[3],roughness:.79,bumpScale:.018});
    mat.ivoryGrid=tile('ivory',8,16,1.44,1.44);
    mat.whiteBrick=architecture.aId==='place-gover'?tile('white',6,16,1.75,1.32,.27):mat.ivoryGrid;
    mat.buffBrick=architecture.aId==='place-haecl'?tile('buff',7,12,1.82,1.43,.50):mat.offWhite;
    mat.orangeTile=architecture.aId==='place-state'?tile('orangeTile',9,10,1.17,1.05,.38):mat.red;
    mat.parkPaver=park?paver('rustPaver',8,17,1.37,1.41):mat.floor;
    mat.darkPaver=(!park||architecture.linked)?paver('darkPaver',8,15,1.49,1.46):mat.floor;
    mat.winterPaver=architecture.linked?tile('greyPaver',13,13,1.56,1.56,.78):mat.floor;
    mat.slatSoffit=architecture.linked?tile('slats',28,1,1.86,5.19,.59):mat.paint;
    mat.terrazzo=architecture.aId==='place-north'||architecture.aId==='place-gover'?mineral('modernStone',{bumpScale:.008,roughness:.77}):mat.step;
    const coat=(color,roughness=.51)=>standard({color,roughness,vertexColors:true,side:T.DoubleSide});
    mat.winterStripe=coat(0xb12224,.36);
    mat.steelCloth=coat(0x6e7474,.40);
    mat.northSlab=coat(0xa6a499,.72);
    if(blue&&architecture.aId==='place-state'){
      mat.artOxide=coat(0x942e32);mat.artBlue=coat(0x29548b);mat.artOchre=coat(0xbb912b);
      mat.artTeal=coat(0x396e57);mat.artBrick=coat(0x9b543d);
    }
    mat.yellowLip=standard({color:0xdcaf42,roughness:.61});
    mat.rubberDeck=coat(0x333534,.88);
    mat.orangePipe=standard({color:0xc17542,roughness:.57});
    mat.polish=standard({color:0xc7c7bd,metalness:.78,roughness:.23});
    mat.whiteColumn=standard({color:0xd4d6cd,roughness:.44});
    mat.meshPost=standard({color:0x90938e,roughness:.48,metalness:.56});
    mat.salmonInset=standard({color:0xad756a,roughness:.83});
  }
  if(pavement)mat.paidFloor=pavementMaps(pavement,{px,field,hash,smooth,set,standard,side:T.DoubleSide});
  if(surface)mat.brick=paint('clay',{mode:'paver',countX:12,countY:27,periodX:2.62,periodY:1.99,roughness:.85,bumpScale:.027});
  const mask=new Uint8Array(2*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<2;x++){
    const n=(y*2+x)*4;
    mask[n]=mask[n+1]=mask[n+2]=255;
    mask[n+3]=Math.max(0,Math.exp(-(((y/63-.48)*5.6)**2))-.035)*151;
  }
  const contact=new T.DataTexture(mask,2,64,T.RGBAFormat);
  contact.magFilter=contact.minFilter=T.LinearFilter;contact.needsUpdate=true;textures.add(contact);
  mat.contact=basic({color:0x1b1712,map:contact,transparent:true,opacity:.42,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2});
  // A small generator-built ambient reflection field adds the long,
  // desaturated sheen of station light strips to steel and glazed tiles.
  const W=128,H=64,envBytes=new Uint8Array(W*H*4);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const xx=i/W,yy=j/H,pos=Math.min(Math.abs(xx-.23),Math.abs(xx-.71),Math.abs(xx-.37));
    const stripe=Math.exp(-((pos/.020)**2))*(Math.exp(-(((yy-.62)/.042)**2))*.78+Math.exp(-(((yy-.34)/.035)**2))*.22);
    const v=.15+.16*Math.sin(yy*Math.PI)+stripe*.83;
    const p=(j*W+i)*4;
    envBytes[p]=clamp(v*.99)*255;envBytes[p+1]=clamp(v)*255;envBytes[p+2]=clamp(v*.93)*255;envBytes[p+3]=255;
  }
  const environment=new T.DataTexture(envBytes,W,H,T.RGBAFormat);
  environment.mapping=T.EquirectangularReflectionMapping;environment.colorSpace=T.SRGBColorSpace;
  environment.magFilter=environment.minFilter=T.LinearFilter;environment.needsUpdate=true;textures.add(environment);
  return {mat,standard,basic,textures,materials,environment};
}
