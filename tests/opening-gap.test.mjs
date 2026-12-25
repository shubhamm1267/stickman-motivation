import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openingFrameGap} from '../server/capture-start.mjs';

test('opening health ignores preparation and detects encoded holds despite good average render FPS',()=>{
 const times=[0,1.5,2,2.017,2.034,2.4,2.417,5.5,6];
 assert(Math.abs(openingFrameGap(times,2)-.366)<1e-9);
 assert(openingFrameGap([0,1.5,2,2.017,2.034,5.1],2)<.018);
 assert.equal(openingFrameGap([0],2),null);
});
