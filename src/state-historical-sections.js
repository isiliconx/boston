import data from '../data/state-historical-sections.json' with {type:'json'};
const feetToMetres=.3048, source=(ref,page)=>`${data.sources[ref]}#page=${page}`;
const interval=(value,radius)=>Object.freeze([value-radius,value+radius]);
const signed=(a,b)=>a[0]>b[1]?'higher':a[1]<b[0]?'lower':'indeterminate';
function scaleSection(sheet){
 const {pixelY:y,scale,toleranceFeet}=sheet;
 const metresPerPixel=scale.feet*feetToMetres/(scale.pixelX[1]-scale.pixelX[0]);
 const heights=Object.fromEntries(Object.entries(y).map(([k,p])=>[k,(y.streetCrown-p)*metresPerPixel]));
 const spread=toleranceFeet*feetToMetres;
 const {northRail:n,southRail:s}=heights,delta=n-s;
 return Object.freeze({
  id:sheet.id,title:sheet.title,stationFeet:sheet.stationFeet,
  source:source(sheet.source,sheet.page),anchor:'original-street-crown',
  heights:Object.freeze(heights),tolerance:spread,
  northAboveSouth:delta,northAboveSouthRange:interval(delta,spread),
  northDeckBelowSouthPlatform:heights.southPlatform===undefined?null:heights.southPlatform-n,
  northBoreAboveNorthRail:heights.northBoreCrown-n,
  historicalTrackOrder:signed(interval(delta,spread),[0,0]),stack:sheet.stack
 });
}
const sections=Object.freeze(data.scaledSections.map(scaleSection));
const school=data.printedMeasurements.schoolRailDepth;
export function stateHistoricalSections(){
 return Object.freeze({
  usableForModernRail:false,usableForGameplay:false,
  sections,school:Object.freeze({originalRailDepths:Object.freeze({north:school.northTrackFeet*feetToMetres,south:school.southTrackFeet*feetToMetres}),source:source(school.source,school.page)}),
  printed:Object.freeze(Object.fromEntries(Object.entries(data.printedMeasurements).map(([id,v])=>{
   const {source:ref,page,...raw}=v;
   return [id,Object.freeze({...raw,source:source(ref,page)})];
  }))),
  circulation:Object.freeze(data.circulation.map(({source:ref,page,...r})=>Object.freeze({...r,source:source(ref,page)})))
 });
}
// An engineering filter, never a coordinate transform. It rejects a model
// that makes the original through bores maintain a uniform stacking order.
// No interpolation between surveys, no platform grade and no calibrated
// NAVD88 value is provided by these plates.
export function checkHistoricOrangeTrackOrder(estimateNorthAboveSouth){
 const results=sections.map(s=>{
  const candidate=estimateNorthAboveSouth(s.stationFeet);
  const order=Number.isFinite(candidate)?Math.sign(candidate):null;
  const expected=s.historicalTrackOrder==='higher'?1:s.historicalTrackOrder==='lower'?-1:null;
  return Object.freeze({id:s.id,stationFeet:s.stationFeet,expected,order,matches:order!==null&&expected!==null&&order===expected});
 });
 return {matches:results.every(r=>r.matches),results,certifiesModernGeometry:false};
}
