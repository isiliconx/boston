const clamp=(v,a,b)=>Math.min(b,Math.max(a,Number.isFinite(v)?v:a));
const FLATTEN={concrete:'concrete',tile:'tile',rubber:'rubber',metal:'metal',gravel:'gravel'};
const SURFACE_PATTERNS={
  concrete:{asset:'steps-stone',brightness:3550,level:1,rate:1},
  tile:{asset:'steps-tile',brightness:6100,level:.90,rate:1.03},
  rubber:{asset:'steps-rubber',brightness:3340,level:.61,rate:.94},
  metal:{asset:'steps-stone',brightness:6700,level:.76,rate:1.045},
  gravel:{asset:'steps-stone',brightness:8300,level:.81,rate:1.14},
};

export function listenerSpace(state={}){
  const view=state.view;
  const platform=view==='platform', cab=view==='cab', passenger=view==='passenger';
  const mounted=cab||passenger;
  const ext=!mounted;
  const exteriorScene=platform||view==='trackside'||view==='orbit'||view==='exterior';
  const outdoors=1-clamp(state.tunnel,0,1);
  const distance=exteriorScene&&Number.isFinite(state.trainDistance)?clamp(state.trainDistance,0,260):null;
  const d=distance??(platform?11:ext?9:0);
  const pan=exteriorScene?clamp(state.trainPan,-1,1):0;
  const radial=distance==null?0:clamp(state.trainRadialVelocity,-48,48);
  const wall=platform&&state.platformObstruction? .52:1;
  const visibility=distance==null?1:1/(1+Math.pow(d/10.4,1.45));
  const platformGain=platform?1:.94;
  const angular=mounted?1:outdoors>.60?Math.sqrt(1-.15*Math.abs(pan)):1;
  return {
    platform,cab,passenger,ext,mounted,trainDistance:d,
    trackGain:visibility*wall*angular*platformGain,
    trackPan:pan*(platform?.90:.76),
    doppler:343/(343-radial),
    cutoff:mounted?7600:clamp(7600/(1+d/21),1150,7600)*wall,
    ambience:platform? (.72+.28*outdoors):ext?.47:.34*clamp(state.door,0,1),
    crowd:platform?clamp(Number.isFinite(state.crowd)?state.crowd:.52,0,1):.0,
  };
}

export function walkingSurface(s){
  const key=FLATTEN[s.surface]||(s.view==='passenger'?'rubber':s.section==='street'?'concrete':s.tunnel>.5?'tile':'concrete');
  return {...SURFACE_PATTERNS[key],key};
}

export function createStepPlan(){
  let pending=0,previousDistance=null,previousView='',wasWalking=false,foot=0;
  return (state,dt)=>{
    const walking=(state.view==='passenger'||state.view==='platform')&&!state.muted&&!state.paused;
    const speed=clamp(state.walkSpeed,0,4.7);
    const meters=Number.isFinite(state.stepDistance)?state.stepDistance:null;
    if(previousView!==state.view&&!['passenger','platform'].includes(previousView)){
      pending=0;previousDistance=null;wasWalking=false;
    }
    previousView=state.view;
    const covered=meters==null||previousDistance==null?speed*dt:clamp(meters-previousDistance,0,.9);
    previousDistance=meters;
    if(!walking){pending=0;wasWalking=false;return null}
    if(speed<.16){pending*=.72;wasWalking=false;return null}
    if(!wasWalking)pending=Math.min(.24,pending+.16);
    wasWalking=true;pending+=covered;
    const stride=.395+.108*Math.sqrt(speed);
    if(pending<stride)return null;
    pending%=stride;foot^=1;
    return {pan:foot?.15:-.15,speed,...walkingSurface(state)};
  };
}
