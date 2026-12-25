import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {nextBrief} from '../server/automatic.mjs';
import {generateOptionsSchema,storySchema,localStory} from '../server/story.mjs';
const bundle=await build({entryPoints:['src/studio/mission.ts'],bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
const {missionScenes,stageAt}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const layout={cargoCount:2,obstacleCount:16,terrainRelief:1,propScale:1,workload:1};
const stage=(at,duration,arena='cart')=>({at,duration,arena,world:'workshop',material:'wood',objective:'Repair the cart wheels',obstacle:'Square wheels resist rolling',payoff:'Round wheels carry the load',layout,events:[]});

test('generation defaults to one example and accepts two only when selected',()=>{
 assert.equal(generateOptionsSchema.parse({}).exampleCount,1);assert.equal(nextBrief([]).exampleCount,1);assert.equal(nextBrief([],{exampleCount:2}).exampleCount,2);
 for(const value of [0,3,'2',null])assert(!generateOptionsSchema.safeParse({exampleCount:value}).success);
});
test('one example occupies the whole film without a midpoint scene reset',()=>{
 const root={...localStory({arena:'cart',laneCount:2,duration:32}),exampleCount:1,mission:{objective:'Move the workshop load',stages:[stage(0,32)]}};
 assert(storySchema.safeParse(root).success);const scenes=missionScenes(root);assert.equal(scenes.length,1);assert.equal(scenes[0].story.duration,32);assert.equal(scenes[0].story.arena,'cart');
 for(const t of [0,3,15.9,16,25,31.9])assert.equal(stageAt(scenes,t),0);
 root.mission.stages=[stage(0,16),stage(16,16,'delivery')];assert(!storySchema.safeParse(root).success,'A hidden second example is rejected');
 root.exampleCount=2;assert(storySchema.safeParse(root).success);assert.equal(stageAt(missionScenes(root),16),1);
});
