
/**
 * Independent low-amplitude posture phrases. A held weight shift is unlike
 * synchronized head-bobbing: resolve into a supporting leg, hold, then return.
 * This never writes to an anchor or acts during a stair, train-door or grip IK.
 */
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=x=>(x=clamp(x),x*x*(3-2*x));
const pulse=(x,begin,attack,hold,leave)=>
 ease((x-begin)/attack)*(1-ease((x-begin-attack-hold)/leave));

export function posturePhrase(t,phase,{still=false,walking=false,reading=false,seated=false,locked=false}={}){
 if(still||locked)return {yaw:0,pitch:0,weight:0,heel:0,shoulder:0};
 const period=9.8+2.25*Math.abs(Math.sin(phase*11.73)),
  time=((t+phase*7.31)%period+period)%period,side=Math.sin(phase*16.843)<0?-1:1;
 const event=pulse(time,period*.23,.39,1.31,.71),
  drift=pulse(time,period*.49,.79,2.2,.82),
  glance=pulse(time,period*.060,.27,.61,.48),
  breath=Math.sin(t*1.67+phase*.88)+Math.sin(t*.97+.42*phase)*.38;
 if(walking)return {yaw:side*event*.105,pitch:glance*.042,weight:0,heel:0,shoulder:0};
 if(reading)return {yaw:side*glance*.066,pitch:-.028*event,weight:side*.007*drift,heel:0,shoulder:breath*.0039};
 if(seated)return {yaw:side*.103*event,pitch:.026*glance,weight:0,heel:0,shoulder:breath*.0034};
 return {yaw:side*(.172*event-.143*glance),pitch:.066*glance-.035*event,
  weight:side*(.023*drift+.005*breath),heel:.005*drift,shoulder:side*.009*drift+breath*.0052};
}
