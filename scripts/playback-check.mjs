import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve('.'),browser=await chromium.launch({channel:'msedge',headless:true,env:{...process.env,TEMP:path.join(root,'tools/.tmp'),TMP:path.join(root,'tools/.tmp')},args:['--autoplay-policy=no-user-gesture-required']});
try{
 const page=await browser.newPage();await page.goto('http://127.0.0.1:3001',{waitUntil:'networkidle'});await page.locator('video').waitFor();
 const report=await page.locator('video').evaluate(async video=>{
  await new Promise((resolve,reject)=>{if(video.readyState>=4)return resolve();video.addEventListener('canplaythrough',resolve,{once:true});setTimeout(()=>reject(Error('Video did not preload')),15000);});
  const ctx=new AudioContext();await ctx.resume();const source=ctx.createMediaElementSource(video),analyser=ctx.createAnalyser();source.connect(analyser);analyser.connect(ctx.destination);analyser.fftSize=256;
  const wave=new Float32Array(analyser.fftSize),frames=[],waiting=[];let firstAudio=null,playing=false,ended=false;
  video.addEventListener('playing',()=>playing=true);video.addEventListener('waiting',()=>{if(playing)waiting.push(video.currentTime);});
  const requested=performance.now();const frame=(now,meta)=>{frames.push({wall:now-requested,time:meta.mediaTime});if(!ended)video.requestVideoFrameCallback(frame);};video.requestVideoFrameCallback(frame);
  const audio=()=>{analyser.getFloatTimeDomainData(wave);const rms=Math.sqrt(wave.reduce((s,v)=>s+v*v,0)/wave.length);if(firstAudio===null&&rms>.005)firstAudio=(performance.now()-requested)/1000;if(!ended)requestAnimationFrame(audio);};audio();await video.play();await new Promise(r=>setTimeout(r,6000));video.pause();ended=true;await ctx.close();
  return{frames:frames.length,firstFrameMs:frames[0]?.wall,firstAudibleAudioSeconds:firstAudio,maxWallFrameGapMs:Math.max(...frames.slice(1).map((f,i)=>f.wall-frames[i].wall)),maxMediaFrameGapSeconds:Math.max(...frames.slice(1).map((f,i)=>f.time-frames[i].time)),waitingAfterPlayback:waiting,preload:video.preload};
 });
 await writeFile('artifacts/playback-check.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));assert.equal(report.preload,'auto');assert(report.firstFrameMs<300);assert(report.firstAudibleAudioSeconds!==null&&report.firstAudibleAudioSeconds<.25);assert(report.maxWallFrameGapMs<250);assert.deepEqual(report.waitingAfterPlayback,[]);
}finally{await browser.close();}
