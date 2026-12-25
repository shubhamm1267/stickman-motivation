import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
// Bundle TypeScript in memory so the tested state equations are the actual browser code.
const compiled=await build({entryPoints:['src/studio/timing.ts'],bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
const {laneState,laneScore}=await import(`data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`);
test('quit actors freeze work cycles and scores across later day cards',()=>{
 const lane={label:'TEST',trait:'obsession',cadence:1.7,quitAt:.3,effort:1};const story={duration:32,beats:[{at:0,day:1},{at:7,day:30},{at:17,day:100},{at:25,day:365}]};
 assert.equal(laneState(lane,20,32).cycle,laneState(lane,29,32).cycle);assert.equal(laneScore(lane,story,20),laneScore(lane,story,29));
});
test('discipline has scheduled rest and resumes working',()=>{const lane={label:'TEST',trait:'discipline',cadence:1,quitAt:1,effort:1};assert.equal(laneState(lane,8.5,32).resting,true);assert.equal(laneState(lane,11,32).active,true);assert(laneState(lane,12,32).cycle>laneState(lane,8.5,32).cycle);});

test("opening starts moving immediately",()=>{const lane={trait:"discipline",cadence:1,quitAt:1,effort:1};assert(laneState(lane,.1,32).active);assert(laneState(lane,.1,32).cycle>laneState(lane,0,32).cycle);});
