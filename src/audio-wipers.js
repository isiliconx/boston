const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,Number.isFinite(n)?n:min));
const mode=n=>n===1||n==='On'||n==='on'?1:n===2||n==='Off'||n==='off'?2:0;

// One cycle is a full outbound-and-return wipe, not a motor RPM or a free-running audio clock.
export function wiperEnvelope(previous,phase,wiperMode,wet,dt){
  if(!Number.isFinite(phase)||!Number.isFinite(previous)||!(dt>0))return null;
  const a=clamp(previous),b=clamp(phase),m=mode(wiperMode);
  const wrap=a>.70&&b<.20;
  const d=wrap?1-a+b:b-a;
  if(d<=.0005||d>.35)return null;
  const park=wrap&&b===0&&(m===2||m===0&&wet<=.11);
  const turn=a<.5&&b>=.5&&!wrap;
  const start=a===0&&b>0;
  const contact=Math.abs(Math.sin(b*Math.PI*2));
  const blade=.11+.89*Math.pow(contact,.86);
  const pace=clamp(d/dt,.36,1.37);
  return {park,turn,start,motion:park?0:blade,pace,damp:clamp(wet),pan:-.30+.54*(.5-.5*Math.cos(b*Math.PI*2)),returning:b>=.5};
}
