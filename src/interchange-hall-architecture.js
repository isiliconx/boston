// Finish and structural section by documented approach. The walking path
// remains the GTFS-derived route; pockets are architectural, not extra exits.
const sat=n=>Math.min(1,Math.max(0,n));
const ease=n=>{n=sat(n);return n*n*(3-2*n)};

export function interchangeArchitecture(path,option,mat){
  const {a,b,aId,bId,limit,hallWidth,headroom,k0,k3,park}=path;
  const same=(id)=>aId===id&&bId===id;
  const winter=option.via==='Winter Street Concourse';
  const winterEdge=path.pieces.find(p=>/dwnxg-38[56]/.test(p.edge?.id??''));
  const stateOrangeBlue=same('place-state')&&[a.line,b.line].includes('Blue')&&[a.line,b.line].includes('Orange');
  const usefulFlat=path.pieces.filter(p=>!p.count&&Math.abs(p.yB-p.yA)<.001)
    .sort((a,b)=>(b.end-b.start)-(a.end-a.start));
  const availableFlat=usefulFlat.find(p=>Math.min(p.end,limit-4)-Math.max(p.start,4)>2.85);
  const paintedLinkReported=(option.pathways??[]).some(e=>
    /^state-(193|195|196|261|262|263|264)$/.test(e.id));
  const cutA=path.cutStart??0,cutB=limit-(path.cutEnd??0);
  const stateCore=usefulFlat.find(p=>p.edge&&Math.min(p.end,cutB-.65)-Math.max(p.start,cutA+.65)>2.85)
    ??(!path.change?path.pieces[1]:availableFlat);
  const tunnel=stateOrangeBlue&&paintedLinkReported&&stateCore&&{
    lo:Math.max(cutA+.98,stateCore.start-.14),hi:Math.min(cutB-.98,stateCore.end+.14)
  };
  const kind=winter?'winter':same('place-dwnxg')?'downtown':same('place-state')?'state':
    same('place-north')?'north':same('place-gover')?'government':same('place-haecl')?'haymarket':
    same('place-asmnl')?'ashmont':park&&path.dip&&a.line==='Green'&&b.line==='Green'?'parkUnder':park?'parkRed':'default';
  const middle=(s)=>ease((s-Math.max(cutA,2.9)-.55)/1.15)*ease((Math.min(cutB,limit-2.9)-s-.55)/1.15);
  const landing=winterEdge||availableFlat;
  const scope=(s)=>landing?middle(s)*ease((s-landing.start)/1.15)*ease((landing.end-s)/1.15):middle(s);
  const over=(s)=>kind==='north'?Math.max(-.12,Math.min(1,(headroom(s)-2.3))):0;
  const above=(s)=>headroom(s)+(kind==='north'?(1.56+.37*over(s))*middle(s):kind==='government'?.93*middle(s):0);
  const width=(s)=>hallWidth(s)+(kind==='winter'?.81*scope(s):kind==='government'?.50*middle(s):kind==='north'?.58*middle(s):0);
  const tunnelZone=s=>tunnel&&tunnel.hi-tunnel.lo>2.3&&s>tunnel.lo&&s<tunnel.hi;
  const palette=[mat.artOxide,mat.artBlue,mat.artOchre,mat.artTeal,mat.artBrick,mat.artBlue];
  const paintBay=s=>{
    if(!tunnel)return 0;
    const x=a.line==='Orange'?s-tunnel.lo:tunnel.hi-s;
    return Math.max(0,Math.floor(x/2.07));
  };
  const artSide=a.line==='Orange'?-1:1;
  const art=(s,side)=>tunnelZone(s)&&side===artSide;
  const curveSide=(s,side)=>art(s,side)||kind==='north';
  const camber=(s,side,h)=>{
    if(kind==='north')return .72*middle(s)*ease((h-2.24)/.85);
    if(!art(s,side))return 0;
    const t=above(s),u=h/t;
    return (.32*Math.sin(Math.PI*Math.max(0,u))-.15*ease((u-.70)/.30))*ease((s-tunnel.lo)/.38)*ease((tunnel.hi-s)/.38);
  };
  function layers(s,side){
    if(art(s,side))return [[1,palette[paintBay(s)%palette.length]]];
    switch(kind){
      case 'parkRed':{
        const towardsRed=a.line==='Red'?s<k3:s>k0;
        if(!towardsRed)return [[.077,mat.blackTile],[.61,mat.greenTile],[1,mat.paint]];
        // The stripe follows the steps, unlike the asphalt-like base.
        return [[.058,mat.redDark],[.49,mat.red],[.547,mat.gold],[1,mat.paint]];
      }
      case 'parkUnder':return [[.071,mat.blackTile],[.76,mat.greenTile],[1,mat.paint]];
      case 'state':return [[.045,mat.blackTile],[.085,mat.orangeTile],[.83,mat.ivoryGrid],[1,mat.soot]];
      case 'winter':return [[.058,mat.blackTile],[.081,mat.winterStripe],[1,mat.ivoryGrid]];
      case 'downtown':return [[.046,mat.blackTile],[1,mat.ivoryGrid]];
      case 'government':return [[.048,mat.dull],[.91,mat.whiteBrick],[1,mat.paint]];
      case 'north':return [[.064,mat.blackSteel],[.37,mat.northSlab],[.69,mat.steelCloth],[1,mat.paint]];
      case 'haymarket':return [[.055,mat.blackTile],[.405,mat.buffBrick],[.44,mat.offWhite],[1,mat.buffBrick]];
      default:return [[.052,mat.blackTile],[.54,mat.offWhite],[1,mat.paint]];
    }
  }
  const flatMat=s=>kind==='state'?(tunnelZone(s)?mat.darkPaver:mat.step):kind==='winter'?mat.winterPaver:
    kind==='downtown'?mat.darkPaver:kind==='north'||kind==='government'?mat.terrazzo:
      kind==='parkUnder'||kind==='parkRed'?mat.parkPaver:mat.step;
  const soffit=s=>kind==='winter'?mat.slatSoffit:kind==='north'||kind==='government'?mat.paint:mat.soot;
  const silver=kind==='north'||kind==='government';
  const lip=silver?mat.yellowLip:mat.nosing;
  const breaks=[];
  // No one-polygon jump at the painted wall/arch or its separate paint
  // fields. The boundary lands on a structural rib across the roof.
  if(tunnel){
    breaks.push(tunnel.lo,tunnel.hi);
    for(let x=tunnel.lo+2.07;x<tunnel.hi;x+=2.07)breaks.push(x);
    for(let x=tunnel.hi-2.07;x>tunnel.lo;x-=2.07)breaks.push(x);
  }
  const lumen=kind==='government'?14:kind==='winter'?16:kind==='north'?16:13.5;
  const lightTone=silver||kind==='downtown'?0xf0f4ff:kind==='state'?0xffe8c5:0xfff2dd;
  const railHeight=kind==='north'?1.007:kind==='government'?.971:.922;
  return {kind,tunnel,tunnelZone,artSide,camber,curveSide,above,width,layers,flatMat,soffit,breaks,lip,silver,lumen,
    lightTone,railHeight,winterEdge,scope};
}
