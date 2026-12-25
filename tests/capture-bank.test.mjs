import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
const compiled=await build({entryPoints:['src/studio/motion-library.ts'],bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
const {MotionLibrary}=await import(`data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`);

test('story loading fetches only selected compact captures and interpolates their original geometry',async()=>{
 const previous=global.fetch,requests=[];
 global.fetch=async url=>{requests.push(url);try{return new Response(await readFile('public'+url),{status:200});}catch{return new Response('',{status:404});}};
 try{
  const library=await MotionLibrary.load(['cmu:13_29','cmu:13_29']);assert.equal(requests.filter(u=>u.endsWith('.bin')).length,1);assert(!requests.some(u=>u.endsWith('catalog.json')));
  const meta=JSON.parse(await readFile('public/assets/motions/cmu/13_29.json','utf8'));
  const data=await readFile('public/assets/motions/cmu/13_29.bin'),pose=library.sampleCapture('cmu:13_29',0);assert.equal(pose.points.length,15);
  assert.equal(pose.points[0][1],data.readInt16LE(2)*meta.quantization);
  let movement=0;for(let t=0;t<20;t+=.1){const a=library.sampleCapture('cmu:13_29',t),b=library.sampleCapture('cmu:13_29',t+.01);for(let j=0;j<15;j++)for(let k=0;k<3;k++){assert(Number.isFinite(a.points[j][k]));movement+=Math.abs(a.points[j][k]-b.points[j][k]);}}
  assert(movement>1);assert.equal(library.sampleCapture('cmu:99_99',0),undefined);
  await assert.rejects(()=>MotionLibrary.load(['../../secret']));
  await assert.rejects(()=>MotionLibrary.load(['cmu:9999_9999']));
 }finally{global.fetch=previous;}
});
