// These directional child pairs share a single physical center island in
// the MBTA Pathways graph AND pass the bidirectional metric check. A pair
// receives no extra passage just because the opposite edge has a stop ID.
export const MEDFORD_DECKS=Object.freeze({
 // Verified shared platform, using the mean rail height and averaged
 // opposing slopes. The 37 m core leaves room for a smooth terrain tie.
 'place-gilmn':{stops:['70506','70505'],y:10.120276,slope:-.000207,core:37,tie:118,maxLift:.565},
 'place-esomr':{stops:['70514','70513'],y:6.100121,slope:.004234},
 'place-mgngl':{stops:['70508','70507'],y:10.529495,slope:.003887},
 'place-balsq':{stops:['70510','70509'],y:8.762027,slope:.005,tie:88}
});
export function medfordDeck(path,stop,type){
 const m=Object.hasOwn(MEDFORD_DECKS,stop.parentId)?MEDFORD_DECKS[stop.parentId]:null;
 return type==='surface'&&/^Green-[BCE]$/.test(path.route)&&
  m?.stops[path.direction]===stop.id&&stop.side===-1&&stop.layout==='island'?m:null;
}
const record=(route,stops,level,type='surface',windows,grade,spacing)=>Object.freeze({
 route,type,stops:Object.freeze(stops),level,windows,grade:grade&&Object.freeze({y:grade[0],southSlope:grade[1]}),spacing
});
// JFK is two neighboring physical islands, never a shared berth. Bind
// each fitting and crossing to the branch and the exact directional IDs.
const JFK_DECKS=Object.freeze({
 'Red-3':record('Red',['70095','70096'],0,'surface',null,[2.04914,-.005]),
 'Red-1':record('Red',['70085','70086'],0,'surface',null,[2.64053,-.005])
});
export function jfkDeck(path,stop){
 const r=Object.hasOwn(JFK_DECKS,path?.id?.slice(0,-2))?JFK_DECKS[path.id.slice(0,-2)]:null;
 return stop?.parentId==='place-jfk'&&r?.stops[path.direction]===stop.id&&stop.side===-1&&stop.layout==='island'?r:null;
}
export const LEVEL_DECKS=Object.freeze({
 'place-nqncy':record('Red',['70097','70098'],0),
 'place-wlsta':record('Red',['70099','70100'],1),
 'place-shmnl':record('Red',['70087','70088'],0),
 // Imported plan traces already surround these center islands. Sample
 // the measured relationship of the fitted rail faces instead of moving
 // either running rail; the opposite deck edge follows their curvature.
 // Same documented underground Orange island. Hold the lower
 // reconstructed datum, so neither approach loses existing cover.
 'place-grnst':record('Orange',['70002','70003'],-1,'surface',null,[10.9000,.00460],Object.freeze([
   Object.freeze([12.4502,12.7414,12.898,12.9379,12.9006,12.8254,12.737,12.645,12.5497,12.4467,12.3261,12.1718,11.9652,11.693,11.3545,10.9601]),
   Object.freeze([10.8932,11.2955,11.645,11.929,12.1459,12.3071,12.4316,12.5365,12.6325,12.7248,12.8139,12.8918,12.9362,12.9086,12.7665,12.4873])
 ])),
 'place-bbsta':record('Orange',['70014','70015'],-1,'tunnel',Object.freeze([
   Object.freeze([-59,-30]),Object.freeze([29,59])
 ]),[-2.14504,-.005],Object.freeze([
   Object.freeze([11.8787,11.8586,11.7966,11.6772,11.4886,11.2317,10.9181,10.5491,10.1243,9.6489,9.1476,8.6253,8.0863,7.5271,6.9422,6.3469]),
   Object.freeze([6.1661,6.7868,7.403,7.997,8.5704,9.1276,9.6649,10.1655,10.6106,10.9941,11.3136,11.56,11.7279,11.8257,11.8707,11.88])
 ])),
 'place-qnctr':record('Red',['70101','70102'],-1,'surface',null,[13.757445,-.00082],Object.freeze([
   Object.freeze([12.9084,12.9398,12.9643,12.9902,13.0265,13.0571,13.0743,13.0645]),
   Object.freeze([13.0509,13.0737,13.0674,13.0417,13.0068,12.9745,12.9517,12.9241])
 ])),
 'place-rcmnl':record('Orange',['70008','70009'],-1,'surface',null,[7.065975,.005],Object.freeze([
   Object.freeze([13.3292,13.5939,13.7958,13.9439,14.0439,14.0958,14.0987,14.0542,13.9629,13.8199,13.6157,13.3427,13.0012,12.5974,12.1377,11.6257]),
   Object.freeze([11.6307,12.143,12.6028,13.0073,13.3495,13.6226,13.8262,13.9678,14.0574,14.0998,14.0942,14.039,13.9353,13.7823,13.5727,13.2971])
 ])),
 'place-masta':record('Orange',['70012','70013'],-1,'surface',null,undefined,Object.freeze([
   Object.freeze([13.056,13.1551,13.2454,13.3504,13.412,13.2846,12.8312,12.0893]),
   Object.freeze([11.6514,12.5059,13.1126,13.3872,13.3908,13.2943,13.194,13.111])
 ])),
 'place-qamnl':record('Red',['70103','70104'],1,'surface',null,[13.309605,.005]),
 'place-welln':record('Orange',['70032','70033'],-.5),
 // Active west island. At its center the fitted rails are 7.12 m apart,
 // rather than the generic 7.70 m envelope. This adjusts the opposite
 // platform edge and synthetic companion rail, never either service frame.
 'place-ccmnl':record('Orange',['70028','70029'],-1,'surface',Object.freeze([
   Object.freeze([-34,34]),Object.freeze([-34,34])
 ]),null,7.12),
 // The optional pair takes the original modeled rail heights' midpoint
 // and the mean opposing approach slope. It is not a survey elevation.
 'place-davis':record('Red',['70063','70064'],-2,'tunnel',null,[-5.149,.00138]),
 'place-brdwy':record('Red',['70081','70082'],-2,'tunnel',null,[-8.941,.00199]),
 'place-sull':record('Orange',['70030','70031'],-1,'surface',null,[3.513,-.00449]),
 'place-jaksn':record('Orange',['70006','70007'],-1,'tunnel',null,[9.448,.005]),
 // The two fitted faces only align at the south end. Walk along the
 // platform to the matched portion instead of changing the rails or feet.
 'place-sbmnl':record('Orange',['70004','70005'],-1,'tunnel',Object.freeze([
   Object.freeze([-59,-36]),Object.freeze([36,59])
 ]))
});

// Exact route, parent, direction, and platform layout are all required.
// In particular neither an interchange's unrelated track nor a side
// platform inherits the adjustment merely by its level or name.
function islandFit(path,stop,type){
 const r=(Object.hasOwn(LEVEL_DECKS,stop.parentId)?LEVEL_DECKS[stop.parentId]:null)??jfkDeck(path,stop);
 return r?.type===type&&r.route===path.route&&[0,1].includes(path.direction)&&
  r.stops[path.direction]===stop.id&&stop.side===-1&&stop.layout==='island'?r:null;
}
export function islandDatum(path,stop,type){
 const r=islandFit(path,stop,type);
 return r?.grade?{y:r.grade.y,slope:(path.direction===0?1:-1)*r.grade.southSlope}:null;
}
export function islandSpacing(path,stop,type){
 return islandFit(path,stop,type)?.spacing??null;
}
