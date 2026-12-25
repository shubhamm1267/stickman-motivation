import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
const root=path.resolve(import.meta.dirname,'..'),dir=path.join(root,'data/music');await mkdir(dir,{recursive:true});
function run(exe,args){return new Promise((resolve,reject)=>{const p=spawn(exe,args,{windowsHide:true});let output='',error='';p.stdout.on('data',b=>output+=b);p.stderr.on('data',b=>error+=b);p.on('error',reject);p.on('close',code=>code===0?resolve(output):reject(Error(error.slice(-1000))));});}
const sources=process.argv.slice(2);if(!sources.length)sources.push(path.join(os.homedir(),'Downloads','WhatsApp Video 2026-12-19 at 10.08.05 AM.mp4'),path.join(os.homedir(),'Downloads','WhatsApp Video 2026-12-19 at 10.08.15 AM.mp4'));
const tracks=[];for(const [i,source]of sources.entries()){
 const id=`reference-${i+1}`,file=path.join(dir,`${id}.m4a`);
 await run(process.env.FFMPEG_PATH||'ffmpeg',['-hide_banner','-y','-i',source,'-vn','-map','0:a:0','-c:a','aac','-b:a','192k',file]);
 const metadata=JSON.parse(await run(process.env.FFPROBE_PATH||'ffprobe',['-v','error','-show_format','-of','json',file]));
 tracks.push({id,name:i===0?'Reference 1 · Diamond mine':i===1?'Reference 2 · Pull-up progression':`Reference ${i+1}`,url:`/media/music/${id}.m4a`,duration:Number(metadata.format.duration),source:path.basename(source),kind:'Original reference mix — music and any existing SFX',license:'User-provided reference audio'});console.log(`Imported ${tracks.at(-1).name}: ${tracks.at(-1).duration.toFixed(2)}s`);
}await writeFile(path.join(dir,'manifest.json'),JSON.stringify({tracks},null,2));
