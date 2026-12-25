import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const result=await build({entryPoints:['src/studio/audio.ts'],bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
const {musicOnset,Soundtrack}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
test('music skips quiet leading edge but keeps internal pauses',()=>{const data=new Float32Array(1000);data.fill(.2,80,200);const buffer={length:1000,sampleRate:1000,getChannelData:()=>data};assert.equal(musicOnset(buffer),.08);data.fill(0);assert.equal(musicOnset(buffer),0);});

test('music onset handles multi-second silent intros and stereo sources',()=>{
 const quiet=new Float32Array(6000),music=new Float32Array(6000);music.fill(.2,3400,4000);
 assert.equal(musicOnset({length:6000,sampleRate:1000,numberOfChannels:2,getChannelData:i=>i?music:quiet}),3.4);
});

test('a single audio clock owns the start; repeated calls never restart the music',async()=>{
 const sound=new Soundtrack(),starts=[];sound.musicBuffer={duration:32};sound.master={gain:{setValueAtTime(){}}};
 sound.context={currentTime:5,resume:async()=>{},createBufferSource:()=>({connect(){},start:(when,offset)=>starts.push({when,offset})})};
 const [first,second]=await Promise.all([sound.startStory(),sound.startStory()]);assert.equal(first,second);assert.equal(starts.length,1);
 assert(sound.storyTime()<0);sound.context.currentTime=5.1;const t=sound.storyTime();assert(Math.abs(t-.02)<1e-9);
 sound.context.currentTime=5.09;assert.equal(sound.storyTime(),t,'Animation never rewinds even if a timestamp goes backwards');
 sound.context.currentTime=8.1;assert(Math.abs(sound.storyTime()-3.02)<1e-9);await sound.startStory();assert.equal(starts.length,1);
});
test('music is scheduled on the same explicit start deadline as the story',async()=>{
 const sound=new Soundtrack(),starts=[];sound.musicBuffer={duration:30};sound.musicOffset=.06;sound.master={gain:{setValueAtTime:(volume,time)=>starts.push({volume,time})}};
 sound.context={currentTime:5,resume:async()=>{},createBufferSource:()=>({connect(){},start:(when,offset)=>starts.push({when,offset})})};const before=performance.now(),deadline=await sound.startStory();assert(deadline>=before+79);assert.equal(starts[0].time,5.08);assert.deepEqual(starts[1],{when:5.08,offset:.06});
});

test('mission ambience follows local scene time while music keeps the global clock',()=>{
 const sound=new Soundtrack(),seen=[],music=[];
 sound.environment=(t,story)=>seen.push({t,arena:story.arena});sound.startMusic=(when,t)=>music.push(t);sound.musicBuffer={duration:60};sound.context={currentTime:5};
 const root={duration:32,seed:1,weather:'clear',lanes:[],beats:[{at:0,text:'Start'}],mission:{objective:'Repair and deliver',stages:[{at:0,duration:16,arena:'cart',world:'workshop',material:'wood',objective:'Repair',layout:{workload:1},events:[]},{at:16,duration:16,arena:'delivery',world:'city',material:'wood',objective:'Deliver',layout:{workload:1},events:[]}]}};
 sound.tick(15.9,root);sound.tick(16.2,root);
 assert.equal(seen[0].arena,'cart');assert.equal(seen[1].arena,'delivery');assert(Math.abs(seen[1].t-.2)<1e-9);assert.deepEqual(music,[15.9,16.2]);
});
