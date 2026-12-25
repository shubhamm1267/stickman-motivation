import {build} from 'esbuild';
import {chromium} from 'playwright';
import {randomUUID} from 'node:crypto';
import {unlink,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {localStory,decorate} from '../server/story.mjs';
const root=path.resolve(import.meta.dirname,'..'),name=`qa-scene-${randomUUID()}.mjs`,file=path.join(root,'exports',name);await mkdir(path.join(root,'artifacts'),{recursive:true});
await build({entryPoints:[path.join(root,'src/studio/engine.ts')],bundle:true,platform:'browser',format:'esm',outfile:file,define:{'process.env.NODE_ENV':'"production"'},logLevel:'silent'});
const browser=await chromium.launch({channel:'msedge',headless:true,env:{...process.env,TEMP:path.join(root,'tools/.tmp'),TMP:path.join(root,'tools/.tmp')},args:['--ignore-gpu-blocklist']});
const cases=[['pullups','nightgym','rock'],['climb','glacier','ice'],['delivery','city','rock'],['mining','desert','sand'],['river','river','rock'],['lava','volcano','basalt']];const report=[];
try{
 const page=await browser.newPage({viewport:{width:720,height:1280}});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500));});
 await page.route('**/scene-check',r=>r.fulfill({contentType:'text/html',body:'<html><head><style>@font-face{font-family:"Studio Condensed";src:url("/assets/BarlowCondensed-Bold.ttf");font-weight:700}body{margin:0;background:black}canvas{display:block}</style></head><body><canvas></canvas></body></html>'}));
 await page.goto('http://127.0.0.1:3001/scene-check');
 for(const [arena,world,material]of cases){
  const story=decorate({...localStory({arena,duration:32,laneCount:arena==='mining'?4:2}),world,material,weather:'clear',weatherCues:['nightgym','workshop','cavern'].includes(world)?[]:[{at:5,kind:world==='glacier'?'snow':world==='volcano'?'dust':'rain',transition:2,wind:.6}],sceneDesign:{style:arena==='cart'?'industrial':arena==='delivery'?'street':arena==='boulder'?'arcade':'terraces',palette:'amber',lanterns:2},props:arena==='lava'?['boulder','torch']:world==='forest'?['stump','mossrock']:['boulder','crate'],motionCues:arena==='sprint'?[{at:7,duration:2,lane:1,motion:'jump'}]:[],shots:[{at:7,duration:3.5,focus:1,zoom:1.9,kind:'detail'}],events:arena==='cart'?[{at:5,lane:1,kind:'repair',strength:1},{at:9,lane:0,kind:'impact',strength:.6}]:arena==='mining'?[{at:1,lane:0,kind:'light_off',strength:1},{at:4,lane:0,kind:'flicker',strength:1},{at:7,lane:0,kind:'light_on',strength:1}]:arena==='lava'?[{at:1,lane:0,kind:'extinguish',strength:1},{at:6,lane:0,kind:'ignite',strength:1}]:arena==='river'?[{at:5,lane:1,kind:'splash',strength:.7}]:arena==='bridge'?[{at:5,lane:1,kind:'collapse',strength:.7},{at:5.2,lane:1,kind:'stumble',strength:.5}]:arena==='pullups'?[{at:5,lane:1,kind:'injury',strength:.5}]:[]},'qa');
  const info=await page.evaluate(async({story,name})=>{window.qaEngine?.dispose();const{StudioEngine}=await import(`/exports/${name}`);await document.fonts.load('700 48px "Studio Condensed"');window.qaEngine=new StudioEngine(document.querySelector('canvas'),story,720,'balanced');await window.qaEngine.loadAssets();window.qaEngine.render(3);for(let i=1;i<=15;i++)window.qaEngine.render(3+i/60);return{warnings:window.qaEngine.warnings};},{story,name});
  const label=`${arena}-${material}`;await page.locator('canvas').screenshot({path:path.join(root,`artifacts/contact-${label}.png`)});
  await page.evaluate(()=>{window.qaEngine.render(8.4);for(let i=1;i<12;i++)window.qaEngine.render(8.4+i/60);});await page.locator('canvas').screenshot({path:path.join(root,`artifacts/contact-${label}-close.png`)});report.push({arena,world,material,...info});console.log(`Scene checked: ${label} ${info.warnings.length?'WARNINGS '+JSON.stringify(info.warnings):'OK'}`);
  await page.evaluate(()=>{window.qaEngine.dispose();window.qaEngine=null;});await page.requestGC();
 }
 await writeFile(path.join(root,'artifacts/contact-scene-checks.json'),JSON.stringify({scenes:report,errors},null,2));if(errors.length)throw Error(JSON.stringify(errors));
}finally{await browser.close();await unlink(file);}
