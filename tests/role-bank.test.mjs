import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {roles,roleProfiles} from '../server/roles.mjs';
import {nextBrief} from '../server/automatic.mjs';
import {localStory,storySchema} from '../server/story.mjs';
import {practiceCandidates,selectMotions,validateCaptures} from '../server/motion-bank.mjs';

test('automatic rotation covers the shared role catalog instead of fixing two protagonists',()=>{
 const history=[],seen=new Set();
 for(let i=0;i<60;i++){const brief=nextBrief(history);assert.equal(brief.traits.length,brief.laneCount);for(const trait of brief.traits)seen.add(trait);history.unshift({arena:brief.arena,outcome:brief.outcome,lanes:brief.traits.map(trait=>({trait}))});}
 assert(roles.length>90);assert.equal(seen.size,roles.length);
 for(const trait of roles){const story=localStory({arena:'sprint',laneCount:2,traits:[trait,trait==='courage'?'focus':'courage'],outcome:'all_finish'});assert(storySchema.safeParse(story).success);assert.equal(story.lanes[0].trait,trait);assert(story.lanes.every(l=>l.quitAt===1));}
});

const compiled=await build({entryPoints:['src/studio/timing.ts'],bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
const {laneState}=await import(`data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`);
test('all role behaviours stay finite, rest without rewinding and stop on quitting',()=>{
 for(const trait of roles){let previous=0;const lane={trait,cadence:1,quitAt:.7,effort:1};for(let t=0;t<32;t+=.05){const state=laneState(lane,t,32);assert(Number.isFinite(state.cycle),trait);assert(state.cycle>=previous-1e-8,trait+' rewound');previous=state.cycle;assert(state.restAmount>=0&&state.restAmount<=1);}assert.equal(laneState(lane,27,32).cycle,laneState(lane,31,32).cycle);}
 assert.notEqual(roleProfiles.overthinking.restPeriod,roleProfiles.focus.restPeriod);
});

test('catalog search paginates all recordings; automatic practice rejects props and unavailable captures',()=>{
 const capture={id:'cmu:13_29',label:'jumping jacks',category:'exercise',automaticCandidate:true,requiresContact:false,status:'ready',duration:38,bounds:[-.1,2]};
 const catalog={total:3,ready:2,clips:[capture,{...capture,id:'cmu:13_30',requiresContact:true},{...capture,id:'cmu:13_31',status:'indexed'}]};
 assert.equal(selectMotions(catalog,{query:'jumping',offset:1,limit:1}).clips[0].id,'cmu:13_30');assert.equal(selectMotions(catalog,{readyOnly:true}).matches,2);assert.equal(practiceCandidates(catalog).length,1);
 assert.doesNotThrow(()=>validateCaptures({arena:'practice',duration:20,lanes:[{captureId:capture.id}]},catalog));
 assert.throws(()=>validateCaptures({arena:'practice',duration:20,lanes:[{captureId:'cmu:13_30'}]},catalog));
 assert.throws(()=>validateCaptures({arena:'climb',lanes:[{captureId:capture.id}]},catalog));
});
