import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
async function source(file){const built=await build({entryPoints:[file],bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});return import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);}
const {solveIK,miningStroke,cameraDirection,runningFoot,actorEvent,impactShake}=await source('src/studio/motion.ts');
const {ballistic}=await source('src/studio/effects.ts');
test('arm IK keeps both segments the correct length throughout a tool swing',()=>{for(let cycle=0;cycle<1;cycle+=.002){const stroke=miningStroke(cycle),root=[stroke.lean,1.34-.06*stroke.swing],target=[.12+stroke.swing*.1-Math.sin(stroke.angle)*-.24,1.35+Math.cos(stroke.angle)*-.24];const elbow=solveIK(root,target,.4,.4,1);assert(Math.abs(Math.hypot(elbow[0]-root[0],elbow[1]-root[1])-.4)<.00001);assert(Math.abs(Math.hypot(elbow[0]-target[0],elbow[1]-target[1])-.4)<.00001);}});
test('tool contact and material fracture share one hit threshold',()=>{assert.equal(miningStroke(.61).hit,0);assert.equal(miningStroke(.63).hit,1);assert.equal(miningStroke(1.61).hit,1);assert.equal(miningStroke(1.63).hit,2);assert(miningStroke(.62).impact>.5);});
test('sand falls and debris settles on the floor without tunneling',()=>{for(let t=0;t<5;t+=.01)assert(ballistic(1.5,.5,t,0,.25).y>=-.00001);assert.equal(ballistic(1.5,.5,5,0,.25).settled,true);assert.equal(ballistic(1.5,.5,5,0,.25).y,0);});
test('stance feet stay on the ground, swing feet clear it',()=>{assert.equal(runningFoot(.2)[1],0);assert(runningFoot(.8)[1]>.2);});
test('camera pushes in smoothly and restores the full comparison',()=>{const s={duration:32,beats:[],shots:[{at:8,duration:3,focus:1,zoom:2,kind:'detail'}]};assert.equal(cameraDirection(s,7).zoom,1);assert(cameraDirection(s,9).zoom>1.9);assert.equal(cameraDirection(s,12).zoom,1);assert.equal(cameraDirection(s,30).focus,-1);});
test('stumbles and small injury marks are transient and recover',()=>{const s={events:[{at:8,lane:1,kind:'fall',strength:.8},{at:9,lane:1,kind:'injury',strength:.5}]};assert(actorEvent(s,1,8.6).fall>.5);assert.equal(actorEvent(s,0,8.6).fall,0);assert.equal(actorEvent(s,1,13).fall,0);assert.equal(actorEvent(s,1,13).injury,0);});

test('camera shake is zero before impact and decays completely',()=>{const s={arena:'sprint',events:[{at:4,kind:'impact',strength:1}]};assert(Object.values(impactShake(s,3)).every(v=>v===0));assert(Math.abs(impactShake(s,4.05).x)>0);assert(Object.values(impactShake(s,5)).every(v=>v===0));});
