// Manual longitudinal dynamics, in SI units. An effort is the acceleration
// the power/brake controller would produce before drag and gravity.
export const rollingDrag=speed=>speed>.015?.022+.00028*speed**2:0;

function limitedSegment(state,a,j,t,cap){
  const v0=state.speed;
  const crossing=j===0?0:-a/j;
  if(crossing>1e-9&&crossing<t-1e-9){
    limitedSegment(state,a,j,crossing,cap);
    limitedSegment(state,0,j,t-crossing,cap);
    return;
  }
  const a1=a+j*t;
  const velocity=s=>v0+a*s+.5*j*s*s;
  const distance=s=>v0*s+.5*a*s*s+j*s*s*s/6;
  if((v0===0&&a<=0&&a1<=0)||(v0===cap&&a>=0&&a1>=0)){
    state.distance+=v0*t;
    return;
  }
  const v1=velocity(t);
  if(v1>=0&&v1<=cap){
    state.distance+=distance(t);
    state.speed=v1;
    return;
  }
  const bound=v1<0?0:cap;
  let lo=0,hi=t;
  // Only a speed-bound crossing requires a solve; each segment is monotone.
  for(let i=0;i<22;i++){
    const p=(lo+hi)*.5;
    if(v1<0?velocity(p)<bound:velocity(p)>bound)hi=p;else lo=p;
  }
  const hit=(lo+hi)*.5;
  state.distance+=distance(hit)+bound*(t-hit);
  state.speed=bound;
}

export function manualMotion({speed,effort,notch,traction,brake,grade,jerk,cap,dt}){
  const requested=notch===-5?-2.05:notch<0?notch*brake/4:notch*traction/4;
  // Neutral and brake remove motor drive. Residual brake release and
  // the application of a new effort still follow the normal jerk limit.
  const initial=notch<=0&&effort>0?0:effort;
  const ramp=Math.sign(requested-initial)*jerk;
  const rampTime=Math.min(dt,Math.abs(requested-initial)/jerk);
  const endEffort=initial+ramp*rampTime;
  // This simulator does not model rolling backward or a parked train
  // moving off without power. Hold the existing stopped-train contract.
  if(speed<=.01&&notch<=0)
    return {speed:0,distance:0,acceleration:-speed/dt,effort:0};

  const integrate=drag=>{
    const state={speed,distance:0},free=-grade-drag;
    if(rampTime>0)limitedSegment(state,initial+free,ramp,rampTime,cap);
    if(rampTime<dt)limitedSegment(state,requested+free,0,dt-rampTime,cap);
    return state;
  };
  const predicted=integrate(rollingDrag(speed));
  const actual=integrate(rollingDrag((speed+predicted.speed)*.5));
  if(actual.speed<.005&&requested<=rollingDrag(actual.speed)+grade)actual.speed=0;
  return {...actual,acceleration:(actual.speed-speed)/dt,effort:actual.speed===0&&notch<=0?0:endEffort};
}

// Release the service brake over the final metres instead of snapping the
// whole train to its marker at walking speed. With u=t/T the velocity is
// v(u)=v0 (1-u)^2 (1+k u). Choose k and T from entry acceleration and
// remaining distance. Both velocity and acceleration then end at zero.
// A bad handoff (e.g. power almost at the marker) is never forced onto a
// curve that needs reverse travel, extra adhesion, or excessive jerk.
export function approachRelease(v,a,r,jerk,brake){
 if(!(v>.035&&r>.0002&&r<=2.65&&a<=0))return null;
 const disc=v*v+4*a*r/3;
 if(disc<=0)return null;
 const duration=4*r/(v+Math.sqrt(disc)),k=2+a*duration/v;
 if(k<-.999999||k>2||duration>6.35)return null;
 const peakJerk=Math.max(Math.abs(2-4*k),Math.abs(2+2*k))*v/(duration*duration);
 if(peakJerk>jerk+.000001)return null;
 const accel=u=>v/duration*((k-2)+2*(1-2*k)*u+3*k*u*u);
 if(-Math.min(a,accel(k>.5?(2*k-1)/(3*k):0))>brake+.000001)return null;
 return {duration,k,value(t){
  if(t>=duration-1e-9)return {speed:0,a:0,travel:r,done:true};
  const u=Math.max(0,t/duration);
  return {speed:v*(1-u)**2*(1+k*u),a:accel(u),
    travel:v*duration*u*(1+u*((k-2)*.5+u*((1-2*k)/3+u*k*.25))),done:false};
 }};
}
