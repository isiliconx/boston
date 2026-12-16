import test from 'node:test';
import assert from 'node:assert/strict';
import {stateHistoricalSections,checkHistoricOrangeTrackOrder} from '../src/state-historical-sections.js';
import {STATE_RENDERED_RAIL_HEIGHTS as rendered} from '../src/state-rail-registration.js';

test('the original Milk and Ames sections exhibit opposite Orange rail order',()=>{
 const audit=stateHistoricalSections(),[milk,ames]=audit.sections;
 assert.equal(audit.usableForModernRail,false);
 assert.equal(audit.usableForGameplay,false);
 assert.equal(milk.stationFeet,3291);
 assert.equal(ames.stationFeet,4190);
 assert.equal(milk.historicalTrackOrder,'lower');
 assert.equal(ames.historicalTrackOrder,'higher');
 assert(milk.northAboveSouth<-3.6&&milk.northAboveSouth>-3.9);
 assert(ames.northAboveSouth>.65&&ames.northAboveSouth<.8);
 assert(milk.northDeckBelowSouthPlatform>4.7);
 assert(milk.northBoreAboveNorthRail>4.3);
 assert(ames.heights.northPlatform>ames.heights.northRail);
 assert(audit.school.originalRailDepths.north-audit.school.originalRailDepths.south>4.5);
});
test('invert excavation depths never become rail depths or inferred terrain altitudes',()=>{
 const {sections,printed,circulation}=stateHistoricalSections();
 assert(sections.every(s=>s.anchor==='original-street-crown'&&s.heights.streetCrown===0));
 assert.equal(printed.stateSection6.invertBottomBelowStreetFeet,46);
 assert.equal(printed.amesSection7.masonryBottomBelowSidewalkFeet,48);
 assert(Math.abs(sections[1].heights.southRail)>12&&Math.abs(sections[1].heights.southRail)<13);
 assert.equal(circulation[0].end,'washington-southbound');
 assert.equal(circulation[0].over,'washington-northbound');
 assert(circulation.every(c=>c.built.includes('not-current-layout')));
});
test('a uniform platform-tier offset cannot stand in for through-running rail or route clearance',()=>{
 const flat=checkHistoricOrangeTrackOrder(()=>rendered.oak-rendered.forest);
 assert.equal(flat.matches,false);
 assert.deepEqual(flat.results.map(r=>r.matches),[true,false]);
 assert.equal(checkHistoricOrangeTrackOrder(()=>null).matches,false);
 const correct=checkHistoricOrangeTrackOrder(s=>s===3291?-3.7:.74);
 assert.equal(correct.matches,true);
 assert.equal(correct.certifiesModernGeometry,false);
});
