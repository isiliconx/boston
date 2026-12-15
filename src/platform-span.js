// A second stop ID need not imply a passage, let alone a door. Pair the
// independently running platform frames at an OPEN band of paving, without
// changing the train's geographic rail, timetable, door side or floor. This
// is a local station reconstruction, not a correction to the survey.
// Deliberately keyed to an actual documented edge, never to a station name.
const rows=[
 ['north',['north-227','north-228'],4.64,5.25,8.0],
 ['kenmore',['kencl-007','kencl-010'],1.83,4.64,11.0],
 ['kenmore',['kencl-023','kencl-026'],3.55,4.64,8.0],
 ['park',['pktrm-414','pktrm-376'],2.52,4.13,0],
 ['haymarket',['haecl-156','haecl-148'],2.18,3.90,2.0],
 ['government',['gover-005','gover-050'],6.15,5.43,7],
 ['blue',['gover-086','gover-087'],2.05,4.17,-8.0],
 ['maverick',['mvbcl-028','mvbcl-029'],2.05,3.97,-11.0],
 ['lechmere',['lech-060','lech-061'],2.19,3.91,0],
 ['ruggles',['rugg-127','rugg-128'],3.83,4.20,4.0],
];
const plans=new Map(rows.flatMap(([style,ids,center,ceiling,offset])=>ids.map((id,index)=>
 [id,Object.freeze({style,ids,center,ceiling,offset:index===0||style==='kenmore'||style==='north'||style==='park'?offset:-offset})])));
export function platformSpan(e){
 return e?.kind==='passage'&&e.key?.startsWith('berth/')&&plans.get(e.first)||null;
}
export function pairedSpan(q,r){
 const a=platformSpan(q),b=platformSpan(r);
 return a&&b&&a.ids===b.ids&&q.first!==r.first&&q.face===0&&r.face===0?a:null;
}
// The view plane lies inside the far surround of the EXISTING platform,
// not in the track, behind a wall or at the sign. Separate digital
// track frames can have different altitudes and directions.
export function bandPosition(edge,back,side){
 const w=Math.abs(edge-back),inward=Math.min(w-1.30,1.93);
 return edge+side*Math.max(1.37,inward);
}
export function bandLength(width){
 return Math.min(1.43,Math.max(.65,width-1.93-.64));
}


export function centerSign(side,q){
 const label=q?.label;
 if(!label||side.line!=='Green')return side;
 const text=label.sub.replaceAll('Cleveland Circle','Cleveland Cir.').replaceAll('Street','St');
 const multi=text.includes(' · ');
 const title=q.spanStyle==='kenmore'?(label.marker.startsWith('7115')?'Green Line B':'Green Line C / D'):
  q.spanStyle==='park'?label.title:q.spanStyle==='north'?'Green Line D / E':side.lineName;
 const short=q.spanStyle==='government'&&side.west?'Copley & West':text;
 return {...side,lineName:title,direction:short,branch:multi||title!==side.lineName?null:side.branch};
}
