import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import catalog from '../src/studio/activity-catalog.json' with {type:'json'};
import {automaticArenas,nextBrief} from '../server/automatic.mjs';
import {localStory,storySchema} from '../server/story.mjs';
const bundle=await build({stdin:{contents:"export * from './src/studio/activities';export * from './src/studio/activity-props';",resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
const {activityFrame,defaultChallenge,ActivityProps}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));

test('all 16 new activities have finite continuous poses and fixed limb lengths across full cycles',()=>{
 for(const name of Object.keys(catalog))for(const variant of ['controlled','paused','endurance']){
  let prior;
  for(let i=0;i<=600;i++){
   const f=activityFrame(name,i/60,i/600,i/60,{...defaultChallenge,variant}),p=f.pose.points;
   assert.equal(p.length,15);assert(p.flat().every(Number.isFinite),name);
   for(const [a,b,len]of [[3,4,.4],[4,5,.4],[6,7,.4],[7,8,.4],[9,10,.43],[10,11,.43],[12,13,.43],[13,14,.43]])assert(Math.abs(distance(p[a],p[b])-len)<1e-5,`${name}: segment ${a}-${b} = ${distance(p[a],p[b])}`);
   if(prior)assert(Math.max(...p.map((v,j)=>distance(v,prior[j])))<.09,`${name}: pose discontinuity`);
   prior=p;
  }
 }
});
test('push-up/plank palms and toes, dips grips and hanging grips stay planted',()=>{
 for(const name of ['pushups','plank','dips','hang']){
  const first=activityFrame(name,0,0,0).pose.points;
  for(let t=0;t<28;t+=.07){const p=activityFrame(name,t,t/28,t).pose.points;for(const j of (name==='pushups'||name==='plank'?[5,8,11,14]:[5,8]))assert(distance(first[j],p[j])<1e-9,name);}
 }
});
test('moving props share the actual wrist targets; procedural buffers remain finite',()=>{
 for(const name of Object.keys(catalog)){
  const prop=new ActivityProps(name);
  for(let t=0;t<12;t+=.1){const frame=activityFrame(name,t,t/12,t);prop.update(frame);prop.group.updateMatrixWorld(true);
   prop.group.traverse(o=>{assert(o.matrixWorld.elements.every(Number.isFinite),name);if(o.geometry?.attributes.position)assert([...o.geometry.attributes.position.array].every(Number.isFinite),name);});
   if(prop.bar){const p=frame.pose.points;assert(distance(prop.bar.position.toArray(),p[5].map((v,i)=>(v+p[8][i])/2))<1e-9);}
  }
  prop.dispose();
 }
});
test('all 27 automatic task families rotate before reusing an opening task',()=>{
 const history=[];
 for(let i=0;i<automaticArenas.length;i++){const brief=nextBrief(history);assert(!history.some(s=>s.arena===brief.arena));history.unshift({arena:brief.arena,world:brief.world});}
 assert.equal(new Set(history.map(s=>s.arena)).size,27);
 for(const name of Object.keys(catalog)){const story=localStory({arena:name,laneCount:2});assert(storySchema.safeParse(story).success);delete story.challenge;assert(!storySchema.safeParse(story).success);}
});
test('activity stages preserve challenge parameters and reject broken-contact event overrides',()=>{
 const story=localStory({arena:'deadlift',laneCount:2});story.events=[{at:4,lane:0,kind:'fall',strength:.5}];assert(!storySchema.safeParse(story).success);
 const base=localStory({arena:'dance',laneCount:2});base.motionCues=[{at:2,duration:2,lane:0,motion:'dance'}];assert(!storySchema.safeParse(base).success,'Dance choreography is a task, never an unrelated imported override');
});
