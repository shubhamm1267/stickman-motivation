import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp,mkdir,unlink,rmdir} from 'node:fs/promises';
import path from 'node:path';
import {findCaptureBoundary,detectCaptureStart} from '../server/capture-start.mjs';
const pink=[255,0,255],clean=[4,8,12];
test('capture trim follows recorded timestamps even when encoder stalls or wall clock differs',()=>{
 const pts=[0,1.7,1.716,1.75,1.78,1.8],pixels=Buffer.from([pink,pink,pink,clean,clean,clean].flat());assert.equal(findCaptureBoundary(pts,pixels),1.75);
 assert.equal(findCaptureBoundary([0,.1,.2,.3,.4,.5,.6],Buffer.from([pink,clean,pink,clean,clean,clean,clean].flat())),.3);
 assert.throws(()=>findCaptureBoundary([0,.1,.2],Buffer.from([clean,clean,clean].flat())),/Could not locate/);
});
test('actual VP8 recording marker is removed at its encoded frame boundary',async()=>{
 const base=path.resolve('tools/.tmp');await mkdir(base,{recursive:true});const dir=await mkdtemp(path.join(base,'capture-test-')),file=path.join(dir,'sample.webm');
 try{const result=spawnSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc2=size=128x192:rate=60:duration=2','-vf',"drawbox=x=0:y=0:w=32:h=32:color=magenta:t=fill:enable='lt(t,0.8)'",'-c:v','libvpx','-deadline','realtime','-threads','2','-y',file],{windowsHide:true});assert.equal(result.status,0,result.stderr?.toString());const boundary=await detectCaptureStart(file);assert(Math.abs(boundary-.8)<.025,`Boundary ${boundary}`);}finally{await unlink(file).catch(()=>{});await rmdir(dir);}
});
