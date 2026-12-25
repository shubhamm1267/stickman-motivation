import {chromium} from 'playwright';
import {build} from 'esbuild';
import {mkdir,writeFile} from 'node:fs/promises';
import {localStory,decorate} from '../server/story.mjs';
import {programRecipe} from '../src/studio/task-program-core.mjs';
const catalog=Object.fromEntries([0,1,2,3,4,2505,12506,24507,39508,49999].map(id=>{const r=programRecipe(id);return[String(id),{...r,worlds:[r.world],goal:'Move the cargo onto the destination marker'}];}));
import assert from 'node:assert/strict';
await mkdir('artifacts/program-review',{recursive:true});
const bundle=await build({stdin:{contents:`import {StudioEngine} from './src/studio/engine';window.makeReview=async(story)=>{const canvas=document.createElement('canvas');const engine=new StudioEngine(canvas,story,720,'balanced');const snapshots=[];for(const t of [3,9,15,22]){engine.render(t,false);snapshots.push(canvas.toDataURL('image/png'));await new Promise(r=>requestAnimationFrame(r));}engine.dispose();return snapshots;};`,resolveDir:process.cwd(),loader:'ts'},bundle:true,platform:'browser',format:'iife',write:false,logLevel:'silent'});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--ignore-gpu-blocklist']});
try{
 const page=await browser.newPage({viewport:{width:1000,height:1300}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:3001');await page.addScriptTag({content:bundle.outputFiles[0].text});
 const overview=[];
 for(const name of Object.keys(catalog)){
  const story=decorate({...localStory({arena:'program',taskProgram:catalog[name].program,laneCount:2,duration:32}),world:catalog[name].worlds[0],weather:'clear',events:[],shots:[],beats:[{at:0,text:catalog[name].goal,focus:-1,day:1},{at:12,text:'CONTROL THE MOVEMENT',focus:-1,day:1},{at:25,text:'FINISH WITH CONTROL',focus:-1,day:1}]},'qa');
  const snapshots=await page.evaluate(s=>window.makeReview(s),story);
  for(let i=0;i<snapshots.length;i++)await writeFile(`artifacts/program-review/${name}-${i}.png`,Buffer.from(snapshots[i].split(',')[1],'base64'));
  overview.push({name,image:snapshots[1]});
 }
 assert.deepEqual(errors,[]);
 await page.setContent(`<body style="margin:0;background:#18232a;color:white;font:16px Arial"><div style="display:grid;grid-template-columns:repeat(4,240px);gap:8px">${overview.map(v=>`<div>${v.name}<img width="240" src="${v.image}"></div>`).join('')}</div></body>`);
 await page.screenshot({path:'artifacts/program-review/overview.png',fullPage:true});
 console.log('Rendered ten program configurations at four timeline points without browser errors.');
}finally{await browser.close();}
