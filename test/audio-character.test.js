import test from 'node:test';
import assert from 'node:assert/strict';
import {authoredPA,jointBeat,phraseGap,speakerCharacter} from '../src/audio-character.js';
import {railAcoustics} from '../src/audio.js';

test('mount, perspective, and the speaker cartridge affect the PA without swapping station cues',()=>{
 const a=speakerCharacter({route:'Red',view:'passenger',paDistance:.5,paPan:.44},{door:'crrc'});
 const b=speakerCharacter({route:'Red',view:'passenger',paDistance:9,paPan:-.64},{door:'crrc'});
 const c=speakerCharacter({route:'Red',view:'cab',paDistance:.5,paPan:.44},{door:'crrc'});
 const old=speakerCharacter({route:'Red',view:'passenger',paDistance:.5},{door:'vintageRed'});
 assert.ok(a.gain>b.gain&&a.lowpass>b.lowpass&&a.lowpass>c.lowpass);
 assert.ok(a.pan>.2&&b.pan<-.4);
 assert.ok(old.lowpass<a.lowpass&&old.ring>a.ring);
 assert.equal(speakerCharacter({route:'Mattapan',view:'platform'}).installed,'platform');
 assert.equal(speakerCharacter({route:'Mattapan',view:'passenger'}).installed,'street');
 assert.ok(phraseGap('arrive:Park Street',0,2)>phraseGap('next:Park Street',0,2));
 assert.ok(phraseGap('left',2,3)<phraseGap('left',0,2));
});

test('joint timing is speed based and distinguishes truck and surface geometry',()=>{
 const f=(route,speed,section,extra={})=>jointBeat(railAcoustics({route,speed,section,...extra}));
 const red=f('Red',15,'tunnel',{tunnel:1}),blue=f('Blue',15,'tunnel',{tunnel:1});
 assert.equal(red.distance,2.083);
 assert.equal(blue.distance,1.83);
 assert.ok(red.delay>blue.delay&&red.delay<f('Red',7,'tunnel').delay);
 assert.equal(f('Green-E',12,'street',{variant:'type9'}).distance,1.92);
 assert.equal(f('Mattapan',12,'surface').distance,1.67);
 assert.notEqual(f('Red',12,'bridge').ring,red.ring);
});

test('composed speech never drops the door side or routes if a whole cue is absent',()=>{
 const keys=['approach:Park Street','both','parkElevator','xgreen'];
 const authored='full:'+keys.join('|');
 assert.deepEqual(authoredPA(keys,{[authored]:[2,0,7]}),[authored]);
 assert.deepEqual(authoredPA(keys,{'approach:Park Street:both':[2,0,4]}),['approach:Park Street:both','parkElevator','xgreen']);
 assert.deepEqual(authoredPA(keys,{}),keys);
});
