import {southMapToFlight} from './south-terminal-motion.js';
import {southNode} from './south-pathways.js';

// Public, manually picked relative controls; no source raster in the build.
// MassGIS Spring 2025 aerial imagery, WGS84 web tiles z20, 256px, source
// mosaic origin [317322,387861]; 15cm source pixels (11cm rendered tile
// sampling). Pixel picks are approximate, not a horizontal survey. Grade
// controls are 3x3 medians on the MassGIS bare-earth 0.5m NAVD88 tile. In
// particular the island centre return includes the crown; the marked cut
// through is continuous and should be blended, not an isolated step.
const freeze=Object.freeze;
const m=2**28,origin=[317322*256,387861*256],main=southNode('door-sstat-main').geo;
const lng=x=>360*(origin[0]+x)/m-180;
const lat=y=>Math.atan(Math.sinh(Math.PI*(1-2*(origin[1]+y)/m)))*180/Math.PI;
const geographic=(lo,la,grade=null)=>{
 const east=(lo-main[0])*82200,south=(main[1]-la)*111100;
 const {x,z}=southMapToFlight(east,south);
 return freeze({lon:lo,lat:la,east,south,x,z,navd88:grade,y:grade===null?null:grade-4.354});
};
const point=([x,y,grade])=>geographic(lng(x),lat(y),grade??null);
const shape=p=>freeze(p.map(point));
const polyline=(...p)=>freeze(p);
// Northern grass/grove picks used the z19 orthophoto regridded to
// z20; it has the same x origin and a 768 px earlier y origin.
const northShape=p=>shape(p.map(([x,y])=>[x,y-768]));
const anchors=freeze({
 mainDoor:geographic(...main,4.354),terminalApron:point([691,778.5,4.430]),
 terminalSummerRamp:point([601,747,4.477]),terminalSummerRoad:point([612.5,723.5,4.378]),
 summerRefuge:point([668.5,653,4.574]),reserveSummerRoad:point([722,566,4.412]),
 reserveSummerRamp:point([740,549,4.526]),reservePlaza:point([802.5,547.5,4.525]),
 reserveAtlanticRamp:point([707,516,4.386]),deweyAtlanticRamp:point([552,461,4.549]),
 terminalAtlanticRamp:point([592,727,4.416]),financialAtlanticRamp:point([414,678,4.572]),
 financialCorner:point([385,657,4.624]),financialSummerRamp:point([424,612,4.580]),
 deweySummerRamp:point([550,452,4.540]),deweyPlaza:point([498,415,4.577]),
 deweySafePlaza:point([444,401,4.64]),deweyDoor:geographic(...southNode('door-sstat-dewey').geo),
 deweyDoorWalk:point([460,367,4.585]),deweyGroveWalk:point([400,231,5.063]),
 reserveDoor:geographic(...southNode('door-sstat-reserve').geo),
});
const A=anchors;
const summerEast=freeze({
 from:A.terminalSummerRamp,to:A.reserveSummerRamp,
 center:polyline(A.terminalSummerRamp,A.terminalSummerRoad,A.summerRefuge,A.reserveSummerRoad,A.reserveSummerRamp),
 edges:freeze([shape([[587.5,720.5],[704,550]]),shape([[640,727],[734.5,584]])]),
 islandOutline:shape([[631,640],[612,636],[609,628],[617,622],[638,632],[646,640],[644,647]]),
 islandCut:shape([[646,633],[692,654],[683,673],[637,653]]),
 curbLength:21.13,rampLength:26.65,marking:'two continuous edge lines; light crossing inset; low pass-through island'
});
const atlanticNorth=freeze({
 from:A.reserveAtlanticRamp,to:A.deweyAtlanticRamp,
 center:polyline(A.reserveAtlanticRamp,point([685,508]),point([625,487]),point([568,464]),A.deweyAtlanticRamp),
 edges:freeze([shape([[587,446],[702,489]]),shape([[565,482],[702,537]])]),
 marking:'two edge lines, no diagonal connector'
});
const atlanticSouth=freeze({
 from:A.terminalAtlanticRamp,to:A.financialAtlanticRamp,
 center:polyline(A.terminalAtlanticRamp,point([555,718]),point([496,700]),point([437,681]),A.financialAtlanticRamp),
 edges:freeze([shape([[442,657],[591,720]]),shape([[429,698],[543,749]])]),
 marking:'two edge lines; curb buildup southeast'
});
const summerWest=freeze({
 from:A.financialSummerRamp,to:A.deweySummerRamp,
 center:polyline(A.financialSummerRamp,point([454,568]),point([493,511]),A.deweySummerRamp),
 edges:freeze([shape([[397,620],[515,470]]),shape([[441,636],[539,487]])]),
 marking:'paler crossing paving/pattern, not a diagonal'
});
const roads=freeze({
 atlanticAxis:shape([[368,840],[499,657],[587,509],[761,329],[1010,191]]),
 summerAxis:shape([[23,393],[274,488],[469,565],[654,633],[905,727],[1167,855]]),
 summerReserveRedApproach:shape([[747,595],[879,653],[968,713],[1165,820],[1253,873]]),
 // It is visible on this block in the 2025 aerial; the pilot lane
 // status shown on the 2023 drawing is not extrapolated onward.
 reserveLaneStyle:'worn muted red north/east approach only; schedule and marking text unverified',
 terminalEastCurb:shape([[413,954],[470,833],[537,754],[585,734],[632,740],[680,758],[747,759],[826,769],[984,856]]),
 reserveSouthCurb:shape([[706,498],[700,528],[704,557],[721,575],[751,593],[830,637],[947,695],[1103,781]]),
 deweySouthCurb:shape([[45,292],[164,333],[278,372],[389,416],[489,437],[521,433],[542,424],[565,422],[590,444],[612,423]]),
 financialCornerCurb:shape([[246,742],[338,756],[359,721],[385,683],[392,655],[380,632],[355,612],[269,574],[150,532]])
});
const sidewalks=freeze({
 // Interior pavement polygons (curb and building edges conservatively
 // inset), not road polygons. Add the crossings/ramps separately. Pixel
 // order follows each perimeter; opening back faces are not wall claims.
 terminal:shape([[607,905],[672,894],[756,872],[755,818],[729,777],[679,751],[644,746],[598,733],[565,728],[537,749],[523,781],[546,817],[569,853]]),
 reserve:shape([[719,507],[744,484],[772,460],[822,414],[911,343],[969,307],[1035,286],[1057,319],[1017,403],[978,464],[922,522],[867,580],[810,624],[753,593],[722,574],[708,553],[705,527]]),
 financial:shape([[381,622],[394,645],[408,667],[394,689],[366,731],[337,767],[310,766],[280,747],[252,732],[265,696],[292,667],[315,631],[345,604]]),
 greenway:shape([[51,289],[106,262],[180,223],[261,168],[343,113],[406,75],[470,50],[518,44],[564,68],[611,91],[642,114],[630,161],[606,209],[587,256],[564,307],[547,352],[563,391],[570,417],[555,448],[531,456],[498,436],[440,423],[379,390],[325,377],[267,352],[205,330],[147,314],[90,303]])
});
export const SOUTH_DEWEY_CROSSING_LAYOUT=freeze({
 name:'South Station and Atlantic/Summer · two street legs',plazaSurveyed:false,
 attribution:freeze({
 aerial:'MassGIS 2025 Aerial Imagery (Spring 2025, leaf-off) · https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery',
 engineering:'Boston Transportation Department, 25 Aug 2023 PS&E, PDF p.7 · https://www.boston.gov/sites/default/files/file/2023/08/Summer%20St%20Pilot%20Plans_2.pdf#page=7',
 currentLanes:'https://www.boston.gov/departments/transportation/summer-street-multimodal-corridor-improvements',
 park:'Rose Kennedy Greenway Conservancy, existing blank plans PDF pp. 9–10 · https://www.rosekennedygreenway.org/wp-content/uploads/2026/10/2027-Dewey-Square-RFP-FINAL.pdf#page=9',
 wall:'Rose Kennedy Greenway Conservancy, wall geometry only p.10 · https://www.rosekennedygreenway.org/wp-content/uploads/2025/11/2026_Dewey-Square-Mural_FULL-RFQ-11-05-2025.pdf#page=10',
 referenceCamera:'https://commons.wikimedia.org/wiki/File:Dewey_Square_and_South_Station_at_night,_November_2026.jpg'
 }),
 anchors:A,crossings:freeze({summerEast,atlanticNorth,atlanticSouth,summerWest}),roads,sidewalks,
 journeys:freeze({
  reserve:polyline(A.mainDoor,A.terminalApron,...summerEast.center,A.reservePlaza),
  greenwayEastFirst:polyline(A.mainDoor,A.terminalApron,...summerEast.center,A.reservePlaza,...atlanticNorth.center,A.deweyPlaza,A.deweySafePlaza),
  greenwayWestFirst:polyline(A.mainDoor,A.terminalApron,...atlanticSouth.center,A.financialCorner,...summerWest.center,A.deweyPlaza,A.deweySafePlaza)
 }),
 park:freeze({
  // south side is paved; the lawn is distinctly north toward Congress,
  // with a grove/cross-path between it and the pavers. Do not fill the
  // complete park bounding box with grass or reproduce example event bars.
  entryPavement:shape([[48,278],[199,128],[281,83],[403,29],[484,13],[568,43],[644,112],[581,188],[555,241],[482,351],[541,417],[529,456],[469,433],[329,386],[159,335]]),
  groveTransition:northShape([[541,775],[569,753],[618,735],[665,727],[718,745],[764,778],[815,823],[850,875]]),
  approachPavers:northShape([[488,790],[535,780],[593,796],[655,814],[719,834],[780,854],[848,884],[819,924],[746,928],[667,901],[586,857]]),
  // Inset visible continuous grass, excluding hedge, path and tree-bed edge.
  lawn:northShape([[788,845],[796,804],[848,767],[881,703],[925,650],[972,604],[1024,558],[1069,524],[1113,512],[1143,520],
   [1171,548],[1200,578],[1224,609],[1153,656],[1066,718],[982,778],[894,833],[848,857],[814,855]]),
  atlanticHedges:northShape([[853,849],[887,822],[928,793],[961,768],[996,744],[1033,721]]),
  groveTreeCandidates:northShape([[552,776],[614,745],[679,737],[719,768],[750,793],[778,813]]),
  plazaEnding:A.deweySafePlaza,groveEnding:A.deweyGroveWalk,
  lawnIsNorth:true,plazaAreaSqFt:8000,lawnAreaSqFt:9000,
  seasonalInstallationsAssumed:false,muralReproduced:false,
  wallMetrics:freeze({width:23.165,maxHeight:21.336,leftStoneHeight:12.192,rightStoneHeight:14.630,rightWidth:9.144,crownRadius:6.706})
 }),
 // Aerial and plan show pole bases. The pedestrian signal heads, present
 // timing and each face direction are not resolved by the ortho.
 signalBaseCandidates:shape([[545,451,4.532],[717,551,4.490],[671,703,4.426]]),
 signalHeadsSurveyed:false,
 camera:freeze({location:geographic(-71.055426,42.353592),azimuth:180,focalEquivalentMM:23,viewpoint:'45 High Street, elevated',heightSurveyed:false})
});
