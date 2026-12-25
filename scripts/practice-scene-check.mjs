import {build} from 'esbuild';
import {chromium} from 'playwright';
import {randomUUID} from 'node:crypto';
import {unlink,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {localStory,decorate} from '../server/story.mjs';
const root=path.resolve(import.meta.dirname,'..'),name=`qa-practice-${randomUUID()}.mjs`,file=path.join(root,'exports',name);
await mkdir(path.join(root,'artifacts/practice-review'),{recursive:true});
await build({entryPoints:[path.join(root,'src/studio/engine.ts')],bundle:true,platform:'browser',format:'esm',outfile:file,define:{'process.env.NODE_ENV':'"production"'},logLevel:'silent'});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:{width:720,height:1280}}),errors=[],bins=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/assets/motions/')&&r.url().endsWith('.bin'))bins.push(r.url());});
 await page.route('**/practice-check',r=>r.fulfill({contentType:'text/html',body:'<html><head><style>@font-face{font-family:"Studio Condensed";src:url("/assets/BarlowCondensed-Bold.ttf");font-weight:700}body{margin:0;background:black}canvas{display:block}</style></head><body><canvas></canvas></body></html>'}));
 await page.goto('http://127.0.0.1:3001/practice-check');
 const story=decorate({...localStory({arena:'practice',duration:20,laneCount:2,traits:['curiosity','resilience'],captureIds:['cmu:13_29','cmu:14_06'],outcome:'all_finish'}),world:'nightgym',weather:'clear',weatherCues:[],sceneDesign:{style:'industrial',palette:'teal',lanterns:1},props:['lantern'],shots:[],events:[],motionCues:[],title:'LEARN THE MOVEMENT',hook:'A DIFFERENT KIND OF PRACTICE',moral:'TRY. OBSERVE. ADJUST.'},'qa-fixture');
 const warnings=await page.evaluate(async({story,name})=>{const{StudioEngine}=await import(`/exports/${name}`);await document.fonts.load('700 48px "Studio Condensed"');window.qaEngine=new StudioEngine(document.querySelector('canvas'),story,720,'balanced');await window.qaEngine.loadAssets();return window.qaEngine.warnings;},{story,name});
 for(const t of [.1,1,3,5,9,13,17]){await page.evaluate(t=>window.qaEngine.render(t),t);await page.locator('canvas').screenshot({path:path.join(root,`artifacts/practice-review/${t}.png`)});}
 await page.evaluate(()=>window.qaEngine.dispose());
 if(errors.length||bins.length!==2)throw Error(JSON.stringify({errors,bins}));
 await writeFile(path.join(root,'artifacts/practice-review/report.json'),JSON.stringify({fixture:true,story,warnings,bins,errors},null,2));console.log(JSON.stringify({warnings,capturesLoaded:bins.length,errors}));
}finally{await browser.close();await unlink(file);}

