import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {storySchema,localStory} from '../server/story.mjs';
// Bundle Three too: data: modules cannot resolve bare imports.
async function bundled(file){const b=await build({entryPoints:[file],bundle:true,platform:'node',format:'esm',write:false});return import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));}
const {weatherState}=await bundled('src/studio/weather.ts');
const {motionTravelTime,blendMotion}=await bundled('src/studio/motion-library.ts');
test('weather transitions blend continuously and replay deterministically',()=>{
 const story={weather:'clear',weatherCues:[{at:3,kind:'rain',transition:2,wind:1},{at:8,kind:'snow',transition:2,wind:-.5}]};
 assert.equal(weatherState(story,2).rain,0);assert.equal(weatherState(story,4).rain,.5);assert.equal(weatherState(story,6).rain,1);assert.equal(weatherState(story,9).snow,.5);assert.equal(weatherState(story,11).rain,0);
 const expected=weatherState(story,4);weatherState(story,30);assert.deepEqual(weatherState(story,4),expected);assert(Math.abs(weatherState(story,3.00001).rain)<.0001);assert(weatherState(story,11).fog<.025);
});
test('story rejects overlapping weather or transitions beyond closing card',()=>{
 const s=localStory({arena:'river',duration:32});s.weatherCues=[{at:3,kind:'rain',transition:4,wind:.5},{at:6,kind:'clear',transition:2,wind:0}];assert.equal(storySchema.safeParse(s).success,false);s.weatherCues[1].at=8;assert.equal(storySchema.safeParse(s).success,true);s.weatherCues[1].at=29;assert.equal(storySchema.safeParse(s).success,false);
});
test('standing mocap pauses travel while locomotion continues',()=>{
 const cues=[{at:3,duration:4,lane:0,motion:'balance'},{at:9,duration:2,lane:0,motion:'walk'}];assert.equal(motionTravelTime(cues,0,4).time,3);assert.equal(motionTravelTime(cues,0,6).time,3);assert.equal(motionTravelTime(cues,0,10).time,6);assert.equal(motionTravelTime(cues,1,6).time,6);
});
test('mocap crossfade respects boundaries and interpolates every joint',()=>{
 const a={points:Array.from({length:15},()=>[0,0,0]),clip:'base',time:0,front:false,grounded:true},b={...a,clip:'action',points:Array.from({length:15},()=>[2,4,6])};assert.equal(blendMotion(a,b,0),a);assert.equal(blendMotion(a,b,1),b);assert.deepEqual(blendMotion(a,b,.5).points[14],[1,2,3]);
});
test('six CMU action clips have real finite sampled joints, attribution and no synthetic T-pose',async()=>{
 const bank=JSON.parse(await readFile('public/assets/motions/cmu-library.json','utf8')),sources=JSON.parse(await readFile('public/assets/motions/CMU-SOURCES.json','utf8'));assert.equal(Object.keys(bank.clips).length,6);assert.equal(sources.clips.length,6);
 for(const c of Object.values(bank.clips)){assert(c.frames.length>60);assert(c.duration>1);assert.match(c.sha256,/^[0-9a-f]{64}$/);for(const f of c.frames){assert.equal(f.length,15);assert(f.flat().every(Number.isFinite));}assert.notDeepEqual(c.frames[0],c.frames[30]);}assert(sources.clips.every(c=>c.skippedTPose));assert.match(sources.credit,/NSF EIA-0196217/);
});

test('bar and tool contact scenes reject imported actions that would detach hands',()=>{for(const arena of ['mining','pullups']){const s=localStory({arena,duration:32});s.motionCues=[{at:4,duration:2,lane:0,motion:'crouch'}];assert.equal(storySchema.safeParse(s).success,false);s.motionCues=[];assert.equal(storySchema.safeParse(s).success,true);}});
