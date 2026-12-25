import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {directorBlueprints,nextBlueprint} from '../server/director-library.mjs';
import {audioCatalog,chooseDirectorSample} from '../server/director-audio.mjs';
import {localStory,storySchema} from '../server/story.mjs';
const require=createRequire(import.meta.url);
const {contact,armSlots}=require('../tools/director-reference/skills/directing-stickman-videos/scripts/b-acting.cjs');
const bundle=await build({stdin:{contents:"export * from './src/studio/director-performance';export * from './src/studio/rig';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
const {actingAt,blink,facePoint,rollingFoot,cameraAt,CharacterRig}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));

test('all 36 source narrative structures rotate before reusing a structure',()=>{
 assert.equal(directorBlueprints.length,36);const history=[];
 for(let i=0;i<36;i++){const next=nextBlueprint(history);assert(!history.some(v=>v.narrativeBlueprint===next.id));history.unshift({narrativeBlueprint:next.id});}
});
test('gaze and facial acting are bounded and return to the task after the reaction',()=>{
 const cues=[{at:2,duration:1,lane:1,mood:'surprise',gazeX:-1,gazeY:.8,intensity:1}];
 assert.equal(actingAt(cues,0,2.5).mood,'focus');assert.equal(actingAt(cues,1,2.5).mood,'surprise');assert.equal(actingAt(cues,1,4).mood,'focus');
 for(let t=0;t<20;t+=.01){assert(blink(t)>=0&&blink(t)<=1);const p=facePoint(.4,.2);assert(Math.abs(Math.hypot(...p)-1.012)<1e-9);}
});
test('world camera keys interpolate continuously inside safe authored limits',()=>{
 const keys=[{at:0,x:-.6,y:0,distance:27},{at:10,x:.8,y:.2,distance:25}];
 for(let t=-1;t<11;t+=.01){const p=cameraAt(keys,t);assert(p.distance>=25&&p.distance<=27);assert(p.x>=-.6&&p.x<=.8);}
 assert.equal(cameraAt(keys,0).x,-.6);assert.equal(cameraAt(keys,10).x,.8);
});
test('heel and toe rolling clears the floor and stays continuous across stance/swing boundaries',()=>{
 for(const p of [.1,.48,.58,1]){const a=rollingFoot((p-1e-7)*.64),b=rollingFoot((p+1e-7)*.64);if(p!==1)assert(Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1])<1e-5);assert(Math.abs(a.angle-b.angle)<1e-5);}
 for(let p=0;p<1;p+=.001)assert(rollingFoot(p*.64).point[1]>=0);
});
test('studio face and clothing leave the actual pickaxe hand contact unchanged',()=>{
 const studio=new CharacterRig(),line=new CharacterRig('#ffffff',{style:'line',shirt:'#648b96'});
 armSlots([],['left','right']);
 for(let t=0;t<2;t+=1/60){const pose={arena:'mining',cycle:t,rest:0,quit:0,fall:0,injury:0,t,fatigue:1};studio.pose(pose);line.pose(pose);contact(studio.handWorldPosition().toArray().slice(0,2),line.handWorldPosition().toArray().slice(0,2),1e-8,'Studio hand');assert(studio.worldBounds().min.toArray().every(Number.isFinite));}
 for(const mood of ['focus','strain','surprise','sad','relief']){studio.pose({arena:'climb',cycle:.3,rest:0,quit:0,fall:0,injury:0,t:3,fatigue:1,mood});const positions=studio.head.children[0].children[0].geometry.attributes.position.array;assert([...positions].every(Number.isFinite));}
});
test('director sounds use the complete indexed CC0 SFX subset and select task-appropriate contact sounds',()=>{
 assert.equal(audioCatalog.length,696);assert(audioCatalog.every(s=>s.license.id==='CC0-1.0'&&!s.license.attribution_required));
 assert.equal(chooseDirectorSample('impact','river',42).category,'water-splash');assert.equal(chooseDirectorSample('impact','delivery',7).category,'footstep');assert.equal(chooseDirectorSample('unknown','mining'),undefined);
});
test('story validation rejects out-of-film acting, overlapping reactions and unsafe camera excursions',()=>{
 const root={...localStory({arena:'river',laneCount:2}),cameraPath:[{at:0,x:0,y:0,distance:26},{at:20,x:.5,y:.1,distance:25}],actingCues:[{at:4,duration:1,lane:0,mood:'surprise',gazeX:0,gazeY:0,intensity:1}]};assert(storySchema.safeParse(root).success);
 for(const change of [s=>s.cameraPath[1].distance=4,s=>s.cameraPath[0].at=1,s=>s.actingCues.push({...s.actingCues[0],at:4.5}),s=>s.actingCues[0].lane=3]){const copy=structuredClone(root);change(copy);assert(!storySchema.safeParse(copy).success);}
});
