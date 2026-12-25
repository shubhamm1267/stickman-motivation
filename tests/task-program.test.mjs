import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {PROGRAM_COUNT,programRecipe,programSignature,validateProgram,programState,programDuration} from '../src/studio/task-program-core.mjs';
import {localStory,storySchema} from '../server/story.mjs';
import {nextProgram} from '../server/task-program.mjs';
import {nextVideoBrief,nextProgramBrief} from '../server/automatic.mjs';
const bundle=await build({entryPoints:['src/studio/task-program.ts'],bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
const {programPose,TaskProgramStage}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
test('50,000 distinct physical configurations pass executable preconditions',()=>{
 const seen=new Set();for(let id=0;id<PROGRAM_COUNT;id++){const r=programRecipe(id);assert.deepEqual(validateProgram(r.program),[],String(id));seen.add(r.world+programSignature(r.program));}assert.equal(seen.size,50000);
});
test('commands reject carrying empty hands, unreachable grips and routes through cargo',()=>{
 const p=programRecipe(0).program;
 for(const mutate of [p=>p.steps[0].kind='carry',p=>p.startX=3,p=>p.steps[0].toX=2,p=>p.steps[1].object='missing']){const c=structuredClone(p);mutate(c);assert(validateProgram(c).length);}
});
test('seeking reconstructs the same object state and completing a plan places cargo',()=>{
 for(let id=0;id<50000;id+=97){const p=programRecipe(id).program,a=programState(p,10);programState(p,26);assert.deepEqual(programState(p,10),a);const last=programState(p,30);assert.equal(last.held,null);assert(last.complete);assert(Math.abs(last.objects.cargo.x-last.objects.goal.x)<.0003);}
});
test('program contacts are continuous and limbs keep their lengths',()=>{
 for(const id of [0,1,2,3,4,505,1005,2005,3005,4005]){const p=programRecipe(id).program;let previous;
  for(let t=0;t<28;t+=1/120){const f=programState(p,t),pose=programPose(f),points=pose.points;assert(points.flat().every(Number.isFinite));
   for(const [a,b,len]of [[3,4,.4],[4,5,.4],[6,7,.4],[7,8,.4],[9,10,.43],[10,11,.43],[12,13,.43],[13,14,.43]]){const d=Math.hypot(...points[a].map((v,i)=>v-points[b][i]));assert(Math.abs(d-len)<1e-5,`${id} ${t} limb ${a}-${b}: ${d}`);}
   if(previous){const delta=Math.max(...points.map((p,i)=>Math.hypot(...p.map((v,j)=>v-previous[i][j]))));assert(delta<.10,`${id} ${t}: pose jump ${delta}`);}previous=points;
  }
 }
});
test('one/two example plans scale command clocks and never reuse a used configuration',()=>{
 for(const n of [1,2]){const b=nextProgramBrief([],{exampleCount:n});assert.equal(b.programPlans.length,n);for(const p of b.programPlans)assert.deepEqual(validateProgram(p.taskProgram,n===1?32:16),[]);}
 const used=Array.from({length:49999},(_,id)=>id);assert.equal(nextProgram([],used).program.id,49999);assert.throws(()=>nextProgram([],used.concat(49999)),/All 50,000/);
});

test('one and two program missions survive story validation and legacy activities remain in rotation',()=>{
 for(const n of [1,2]){const brief=nextProgramBrief([],{exampleCount:n}),root=localStory({arena:'program',taskProgram:programRecipe(brief.taskProgram.id).program,laneCount:2,duration:32});
 const stages=brief.programPlans.map((p,i)=>({at:i*32/n,duration:32/n,arena:'program',...p,objective:'Move cargo onto the destination',obstacle:'Maintain controlled handling',payoff:'Cargo rests on the marker',layout:{cargoCount:1,obstacleCount:12,terrainRelief:1,propScale:1,workload:1},events:[]}));
 assert(storySchema.safeParse({...root,taskProgram:brief.taskProgram,exampleCount:n,mission:{objective:'Deliver the load',stages}}).success);
 }
 assert.equal(nextVideoBrief([]).arena,'program');assert.notEqual(nextVideoBrief([{arena:'program'}]).arena,'program');
});
