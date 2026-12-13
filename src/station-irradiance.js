// Static irradiance, evaluated in track-relative metres against the actual
// modeled diffusers. No extra Three light objects and no runtime per-pixel loop.
const clamp=(q,a,b)=>Math.min(b,Math.max(a,q));
const squaredExp=q=>Math.exp(-(q*q));
const SIZE=6.4,RANGE=12.8;
export function stationIrradiance(kind){
  const grid=new Map();
  const practical=(x,y,d,w,length,{warm=false,axis='long',wallSide=0,power=1}={})=>{
    const k=Math.floor(d/SIZE), points=grid.get(k)??[];
    points.push({x,y,d,dx:axis==='cross'?length*.36:w*.22,dz:axis==='cross'?w*.20:length*.365,w,length,warm,wallSide,power});
    grid.set(k,points);
  };
  const active=(x,y,d,{role='floor',side=0}={})=>{
    const start=Math.floor((d-RANGE)/SIZE),end=Math.floor((d+RANGE)/SIZE);
    let value=0,warm=0,cream=0;
    for(let k=start;k<=end;k++)for(const q of grid.get(k)??[]){
      const dx=q.x-x,dz=d-q.d,dy=q.y-y;
      if(Math.abs(dx)>9.2||Math.abs(dz)>RANGE)continue;
      const xx=Math.max(0,Math.abs(dx)-q.dx),zz=Math.max(0,Math.abs(dz)-q.dz);
      const h=Math.max(.28,Math.abs(dy)),m=.88+xx*xx+zz*zz+h*h;
      const orient=role==='wall'?Math.max(.12,-side*dx):role==='roof'?Math.max(.24,-dy):h;
      const beam=role==='roof'?.31:Math.max(.06,q.wallSide?-q.wallSide*dx:dy);
      const gain=(q.power*Math.sqrt(q.length*q.w)*beam*orient*2.4)/(m*m);
      value+=gain;
      if(q.warm)warm+=gain;
      else cream+=gain;
    }
    const age=.963+.028*Math.sin(d*.116+x*.53)+.031*Math.sin(d*.331+x*.98+d*d*.000019);
    const base=role==='floor'?.55:role==='wall'?.56:.55;
    const factor=kind==='aquarium'?1.18:kind==='kendall'?1.20:kind==='atrium'?1.09:1.04;
    const bounced=base+factor*Math.sqrt(Math.max(0,value));
    return [
      clamp(age*bounced+.080*warm,.38,1.51),
      clamp(age*bounced-.006*warm+.022*cream,.38,1.51),
      clamp(age*bounced-.113*warm+.054*cream,.37,1.51)
    ];
  };
  return {practical,active};
}
export function bakeContact(rgb,ratio){
  return rgb.map((v,i)=>v*ratio*(i===2?.975+.025*ratio:1));
}
export function wallFoot(y,d,railFloor){
  const bound=Math.max(0,y-railFloor);
  const run=.91+.04*Math.sin(d*.68+Math.sin(d*.12));
  return Math.min(1,run*(.63+.40*(1-squaredExp(bound/.54))));
}
