import test from 'node:test';
import assert from 'node:assert/strict';
import {stateConnectionStudy,stateConnectionGeometryRisk,stateConnectionInterference} from '../src/state-connection-spatial.js';

test('each candidate State branch preserves its actual facility and independent landing',()=>{
 const s=stateConnectionStudy();
 assert.equal(s.usableForGameplay,false);
 assert.deepEqual(s.connectors.map(c=>[c.platform,c.stair.steps]),[['70041',14],['70042',14],['70023',24],['70022',14]]);
 assert.equal(new Set(s.connectors.map(c=>c.stair.id)).size,4);
 for(const c of s.connectors)assert(c.stair.slope>.52&&c.stair.slope<.60);
 assert(s.connectors.find(c=>c.platform==='70022').length>155);
});
test('uncertain routes expose actual grade and envelope conflicts rather than admit unsafe movement',()=>{
 const grade=stateConnectionGeometryRisk(),bore=stateConnectionInterference();
 assert(grade.some(h=>h.route==='old-house-to-oak-grove'&&h.dh>3.9));
 assert(!bore.some(h=>h.route==='old-house-to-bowdoin'||h.route==='old-house-to-wonderland'));
 assert(bore.some(h=>h.route==='old-house-to-forest-hills'&&h.track==='70042'));
 assert(bore.some(h=>h.route==='old-house-to-oak-grove'&&h.track==='70041'));
});
