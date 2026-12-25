import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const compiled=await build({entryPoints:['src/studio/framing.ts'],bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
const {safeSectionCrop}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));

test('close-up preserves head, feet and tool through moving/raised poses',()=>{
 const view={x:0,y:180,width:720,height:210};
 for(let i=0;i<300;i++){
  const subject={x:20+i*1.7,y:190+Math.sin(i)*3,width:92,height:175+Math.sin(i*.3)*8};
  const crop=safeSectionCrop(view,subject,1.9,{x:subject.x+46,y:subject.y+90},6);
  if(!crop)continue;
  assert(crop.x<=subject.x-6+1e-7);assert(crop.y<=subject.y-6+1e-7);
  assert(crop.x+crop.width>=subject.x+subject.width+6-1e-7);
  assert(crop.y+crop.height>=subject.y+subject.height+6-1e-7);
  assert(crop.x>=view.x&&crop.y>=view.y);
  assert(crop.x+crop.width<=view.width+1e-7);
 }
});
test('raised tool or jumping head outside a lane disables its crop and preserves the original wide frame',()=>{
 assert.equal(safeSectionCrop({x:0,y:200,width:720,height:180},{x:300,y:180,width:100,height:190},1.5,{x:350,y:260}),undefined);
});
