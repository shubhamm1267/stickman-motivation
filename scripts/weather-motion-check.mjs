import {build} from 'esbuild';
import {chromium} from 'playwright';
import {randomUUID} from 'node:crypto';
import {unlink,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {localStory,decorate} from '../server/story.mjs';
const root=path.resolve(import.meta.dirname,'..'),name=`qa-scene-${randomUUID()}.mjs`,file=path.join(root,'exports',name);await mkdir(path.join(root,'artifacts'),{recursive:true});
await build({entryPoints:[path.join(root,'src/studio/engine.ts')],bundle:true,platform:'browser',format:'esm',outfile:file,define:{'process.env.NODE_ENV':'"production"'},logLevel:'silent'});
const browser=await chromium.launch({channel:'msedge',headless:true,env:{...process.env,TEMP:path.join(root,'tools/.tmp'),TMP:path.join(root,'tools/.tmp')},args:['--ignore-gpu-blocklist']});
const report=[];
try{
 const page=await browser.newPage({viewport:{width:720,height:1280}});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500));});
 await page.route('**/scene-check',r=>r.fulfill({contentType:'text/html',body:'<html><head><style>@font-face{font-family:"Studio Condensed";src:url("/assets/BarlowCondensed-Bold.ttf");font-weight:700}body{margin:0;background:black}canvas{display:block}</style></head><body><canvas></canvas></body></html>'}));
 await page.goto('http://127.0.0.1:3001/scene-check');
 const story=decorate({...localStory({arena:'river',duration:32}),weather:'clear',world:'forest',material:'rock',props:['lantern'],events:[],shots:[],weatherCues:[{at:3,kind:'rain',transition:2,wind:1},{at:12,kind:'snow',transition:2,wind:-.4},{at:21,kind:'fog',transition:2,wind:0}],motionCues:['wave','balance','lift','punch','kick','laugh'].map((motion,i)=>({at:i<3?4:13,duration:5.5,lane:i%3,motion}))},'qa');
 await page.evaluate(async({story,name})=>{const{StudioEngine}=await import(`/exports/${name}`);await document.fonts.load('700 48px "Studio Condensed"');window.qaEngine=new StudioEngine(document.querySelector('canvas'),story,720,'balanced');await window.qaEngine.loadAssets();},{story,name});
 for(const t of [1,6,15,23]){
  const info=await page.evaluate(t=>{const e=window.qaEngine;e.render(t);const root=e.stage.lanes.map(l=>l.rootX),weather=e.stage.weather.layers.map(l=>({kind:l.kind,visible:l.mesh.visible,opacity:l.mesh.material.opacity}));return{t,root,weather,fog:e.scene.fog.density,warnings:e.warnings};},t);
  await page.locator('canvas').screenshot({path:path.join(root,`artifacts/weather-motion-${t}.png`)});report.push(info);console.log(JSON.stringify(info));
 }
 const paused=await page.evaluate(()=>{const e=window.qaEngine;e.render(5);const a=e.stage.lanes.map(l=>l.rootX);e.render(6);return a.every((x,i)=>Math.abs(x-e.stage.lanes[i].rootX)<.00001);});if(!paused)throw Error('Stationary mocap slid along stage');
 await page.evaluate(()=>window.qaEngine.dispose());
 await writeFile(path.join(root,'artifacts/weather-motion-checks.json'),JSON.stringify({frames:report,errors},null,2));if(errors.length)throw Error(JSON.stringify(errors));
}finally{await browser.close();await unlink(file);}
