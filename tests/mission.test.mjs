import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {localStory,storySchema,fingerprint} from '../server/story.mjs';
import {nextBrief} from '../server/automatic.mjs';
import {repetitionReason} from '../server/novelty.mjs';
const bundle=await build({entryPoints:['src/studio/mission.ts'],bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
const {missionScenes,stageAt}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const layout={cargoCount:3,obstacleCount:18,terrainRelief:1.2,propScale:1.1,workload:1};
function fixture(){return{...localStory({arena:'cart',laneCount:2,duration:32,outcome:'all_finish'}),world:'workshop',weather:'clear',weatherCues:[],events:[],motionCues:[],mission:{objective:'Repair the wagon, then bring the supplies home',stages:[{at:0,duration:16,arena:'cart',world:'workshop',material:'wood',objective:'Repair the loaded wagon',obstacle:'The square wheels drag',payoff:'Round wheels move the supplies',layout,events:[{at:5,lane:1,kind:'repair',strength:1}]},{at:16,duration:16,arena:'delivery',world:'city',material:'wood',objective:'Carry the supplies to the doorway',obstacle:'An awkward cargo load',payoff:'Supplies reach the doorway',layout:{...layout,cargoCount:2},events:[]}]}};}

test('missions require contiguous, different physical tasks with valid stage-local interactions',()=>{
 const s=fixture();assert(storySchema.safeParse(s).success);
 for(const change of [x=>x.mission.stages[1].at++,x=>x.mission.stages[1].duration--,x=>x.mission.stages[1].arena='cart',x=>x.mission.stages[0].events[0].at=17,x=>x.mission.stages[0].events[0].kind='collapse']){const copy=structuredClone(s);change(copy);assert(!storySchema.safeParse(copy).success);}
});
test('scene changes preserve actor identity and map clocks without premature ending cards',()=>{
 const root=fixture(),scenes=missionScenes(root);assert.equal(scenes.length,2);assert.equal(stageAt(scenes,15.999),0);assert.equal(stageAt(scenes,16),1);
 assert.equal(scenes[0].story.arena,'cart');assert.equal(scenes[1].story.arena,'delivery');assert(scenes[0].story.suppressEnding);assert(!scenes[1].story.suppressEnding);
 assert.deepEqual(scenes[0].story.lanes.map(l=>l.trait),scenes[1].story.lanes.map(l=>l.trait));assert.equal(scenes[0].story.events[0].at,5);assert.equal(scenes[1].story.beats[0].at,0);assert.equal(scenes[1].story.objective,root.mission.stages[1].objective);
});
test('mechanical novelty rejects noun-swapped identical mission geometry',()=>{
 const root=fixture(),copy=structuredClone(root);copy.title='Another title';copy.moral='A changed lesson';assert.match(repetitionReason(copy,[root]),/Mission repeats/);
 copy.mission.stages[1].arena='bridge';copy.mission.stages[1].world='river';assert(!repetitionReason(copy,[{...root,hook:'A completely different opening',moral:'A completely different lesson',beats:[]}]).startsWith('Mission repeats'));
});
test('one-click briefs require a generated mission rather than a fixed task caption',()=>{
 for(let i=0;i<50;i++){const brief=nextBrief([]);assert.equal(brief.dynamicMission,true);assert(brief.laneCount<=3);assert(brief.prompt.length<=1600);}
});

test('mission fingerprint ignores downloaded asset metadata but tracks actual task changes',()=>{
 const root=fixture(),before=fingerprint(root);root.mission.stages[1].assetModels=['cached-object'];root.mission.stages[1].assetSurfaces={wood:'cached-texture'};assert.equal(fingerprint(root),before);root.mission.stages[1].layout={...root.mission.stages[1].layout,cargoCount:5};assert.notEqual(fingerprint(root),before);
});
