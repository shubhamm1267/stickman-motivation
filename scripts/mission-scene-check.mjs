import {build} from 'esbuild';
import {chromium} from 'playwright';
import {randomUUID} from 'node:crypto';
import {mkdir,writeFile,unlink} from 'node:fs/promises';
import path from 'node:path';
import {localStory,decorate,storySchema} from '../server/story.mjs';
const root=path.resolve('.'),name=`qa-mission-${randomUUID()}.mjs`,file=path.join(root,'exports',name);
await mkdir('artifacts/mission-review',{recursive:true});
await build({entryPoints:['src/studio/engine.ts'],bundle:true,platform:'browser',format:'esm',outfile:file,define:{'process.env.NODE_ENV':'"production"'},logLevel:'silent'});
const layout={cargoCount:4,obstacleCount:18,terrainRelief:1.2,propScale:1.1,workload:.9};
const story=decorate(storySchema.parse({...localStory({arena:'cart',laneCount:2,duration:32,traits:['curiosity','resilience'],outcome:'all_finish'}),title:'THE LAST SUPPLY RUN',hook:'THE DELIVERY STARTS WITH A REPAIR',moral:'SOLVE THE NEXT REAL PROBLEM.',world:'workshop',weather:'clear',weatherCues:[],events:[],motionCues:[],props:['crate','lantern'],sceneDesign:{style:'industrial',palette:'teal',lanterns:1},mission:{objective:'Repair the wagon, then bring the supplies home',stages:[{at:0,duration:16,arena:'cart',world:'workshop',material:'wood',objective:'Repair the loaded wagon',obstacle:'The square wheels drag',payoff:'Round wheels move the supplies',layout:{...layout,architecture:'industrial',palette:'teal'},events:[{at:5,lane:1,kind:'repair',strength:1}]},{at:16,duration:16,arena:'delivery',world:'city',material:'wood',objective:'Carry the supplies to the doorway',obstacle:'An awkward cargo load',payoff:'Supplies reach the doorway',layout:{...layout,architecture:'street',palette:'amber'},events:[]}]}}),'qa-fixture');
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:{width:720,height:1280}}),errors=[],samples=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/mission-check',r=>r.fulfill({contentType:'text/html',body:'<html><head><style>@font-face{font-family:"Studio Condensed";src:url("/assets/BarlowCondensed-Bold.ttf");font-weight:700}body{margin:0;background:black}canvas{display:block}</style></head><body><canvas></canvas></body></html>'}));
 await page.goto('http://127.0.0.1:3001/mission-check');
 await page.evaluate(async({story,name})=>{const{StudioEngine}=await import(`/exports/${name}`);await document.fonts.load('700 48px "Studio Condensed"');window.qaEngine=new StudioEngine(document.querySelector('canvas'),story,720,'balanced');await window.qaEngine.loadAssets();await window.qaEngine.warmup();window.originalRenderer=window.qaEngine.renderer;},{story,name});
 for(const t of [.1,5.8,15.9,16,16.2,22,28,30]){
  const info=await page.evaluate(t=>{const e=window.qaEngine;e.render(t);return{t,hook:e.story.hook,title:e.story.title,alpha:e.context.globalAlpha,arena:e.story.arena,objective:e.story.objective,chapter:e.story.chapter,sameRenderer:e.renderer===window.originalRenderer,cargoCount:e.story.layout.cargoCount};},t);
  samples.push(info);await page.locator('canvas').screenshot({path:`artifacts/mission-review/${t}.png`});
 }
 if(samples[2].arena!=='cart'||samples[3].arena!=='delivery'||samples.some(s=>!s.sameRenderer)||errors.length)throw Error(JSON.stringify({samples,errors}));
 await page.evaluate(()=>window.qaEngine.dispose());await writeFile('artifacts/mission-review/report.json',JSON.stringify({fixture:true,story,samples,errors},null,2));console.log(JSON.stringify({scenes:2,rendererContexts:1,transitionAt:16,errors}));
}finally{await browser.close();await unlink(file);}
