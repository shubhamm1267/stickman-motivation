import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const code=await build({entryPoints:['src/studio/frame-clock.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {nextFrameDeadline}=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].text).toString('base64'));
test('60 Hz RAF jitter does not accidentally discard display frames',()=>{
 let next=1000/60,count=0;
 for(let i=1;i<=1800;i++){const now=i*1000/60+Math.sin(i*1.7)*.55,d=nextFrameDeadline(now,next);if(d!==undefined){next=d;count++;}}
 assert.equal(count,1800);
});
test('120 Hz displays stay capped and a real stall advances without catch-up replay',()=>{
 let next=1000/60,count=0;for(let i=1;i<=120;i++){const d=nextFrameDeadline(i*1000/120,next);if(d!==undefined){next=d;count++;}}assert.equal(count,60);
 const d=nextFrameDeadline(4000,1000);assert(d>4000);assert(d<=4000+1000/60+.001);assert.equal(nextFrameDeadline(4000,d),undefined);
});
