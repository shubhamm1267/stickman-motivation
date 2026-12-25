import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {localStory,storySchema} from '../server/story.mjs';
import {nextBrief} from '../server/automatic.mjs';
import {repetitionReason} from '../server/novelty.mjs';
const code=await build({entryPoints:['src/studio/contact-poses.ts'],bundle:true,platform:'node',format:'esm',write:false});
const {pullupPose,climbingPose,groundedRecovery}=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].text).toString('base64'));
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
test('pull-up hands stay on the bar during reps and hanging recovery; knees bend in depth',()=>{
 for(let i=0;i<300;i++)for(const rest of [0,.5,1]){const p=pullupPose(i/47,rest,0,i/60).points;assert.deepEqual(p[5],[-.36,1.98,-.06]);assert.deepEqual(p[8],[.36,1.98,-.06]);assert(Math.abs(p[10][0])<.13);assert(Math.abs(p[13][0])<.13);for(const [a,b]of [[3,4],[4,5],[6,7],[7,8]])assert(Math.abs(distance(p[a],p[b])-.4)<1e-6);}
});
test('rope grips stay fixed in world space during stance and never pop at phase boundaries',()=>{
 const a=climbingPose(.10,1).points,b=climbingPose(.24,2).points;assert(Math.abs(a[5][1]+.10-b[5][1]-.24)<1e-8);
 let previous=climbingPose(0,0).points;for(let i=1;i<2700;i++){const p=climbingPose(i/1000,i/60).points;for(const j of [5,8,11,14])assert(distance(p[j],previous[j])<.007);for(const [a,b]of [[9,10],[10,11],[12,13],[13,14]])assert(Math.abs(distance(p[a],p[b])-.43)<1e-5);for(const [a,b]of [[3,4],[4,5],[6,7],[7,8]])assert(Math.abs(distance(p[a],p[b])-.4)<1e-5);assert(p[5][1]>p[2][1]+.20);assert(p[8][1]>p[2][1]+.20);previous=p;}
});
test('recovery keeps both feet on the floor instead of playing a chair animation',()=>{for(const amount of [0,.2,.5,1]){const p=groundedRecovery(12,amount).points;assert.equal(p[11][1],0);assert.equal(p[14][1],0);assert(p[0][1]>.74);}});
test('dance and unrelated imported contact overrides are rejected',()=>{for(const motion of ['dance','wave','balance','sit','rest']){const s=localStory({arena:'river'});s.motionCues=[{at:4,duration:2,lane:0,motion}];assert.equal(storySchema.safeParse(s).success,false);}});
test('two-actor scenes and all-finish outcomes work; weather must actually change outdoors',()=>{
 const s=localStory({arena:'river',laneCount:2});assert.equal(s.lanes.length,2);s.outcome='all_finish';assert.equal(storySchema.safeParse(s).success,false);s.lanes.forEach(l=>l.quitAt=1);assert.equal(storySchema.safeParse(s).success,true);s.world='forest';s.weather='clear';s.weatherCues=[];assert.equal(storySchema.safeParse(s).success,false);s.weatherCues=[{at:10,kind:'rain',wind:.4,transition:2}];assert.equal(storySchema.safeParse(s).success,true);
});
test('action rotation avoids the last ten families and catches noun-swapped repeat scripts',()=>{
 assert(repetitionReason({moral:'Sustainable discipline wins again'},[]));
 const families=['mining','pullups','sprint','river','lava','dunes','climb','bridge','cart','boulder'];for(let i=0;i<20;i++)assert.equal(nextBrief(families.map(arena=>({arena}))).arena,'delivery');
 const s=localStory({arena:'river'});assert(repetitionReason({...s,title:'A DIFFERENT TITLE'},[s]));assert.equal(repetitionReason({...localStory({arena:'climb'}),title:'NEVER BEFORE',hook:'A snapped promise becomes one carefully chosen foothold',moral:'The summit is earned through safer decisions',beats:[{text:'Test the first grip'},{text:'Choose the next hold'}]},[s]),'');
});
