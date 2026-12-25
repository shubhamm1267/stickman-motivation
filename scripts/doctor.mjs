import 'dotenv/config';
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
console.log('After Hours Studio · environment check');
for(const [name,exe,args]of [['Node',process.execPath,['--version']],['FFmpeg',process.env.FFMPEG_PATH||'ffmpeg',['-version']],['FFprobe',process.env.FFPROBE_PATH||'ffprobe',['-version']],['Python','python',['--version']]]){const r=spawnSync(exe,args,{encoding:'utf8',windowsHide:true});console.log(`${name}: ${r.status===0?(r.stdout||r.stderr).split('\n')[0]:'UNAVAILABLE'}`);}
console.log(`Gemini key: ${process.env.GEMINI_API_KEY?'configured (not printed)':'missing'}`);console.log(`Gemini model: ${process.env.GEMINI_STORY_MODEL||'not set'}`);console.log(`Freesound key: ${process.env.FREESOUND_APIKEY?'configured (not printed)':'missing'}`);
for(const name of ['PYTHON','VOICESTUDIO_PYTHON','VOICESTUDIO_LOCAL_ROOT'])if(process.env[name]?.startsWith('/workspace/'))console.log(`${name}: Linux reference path; not used by the local studio.`);
console.log(`Poly Haven assets: ${existsSync('public/assets/manifest.json')?'installed':'run npm run assets'}`);console.log(`Native particle bank: ${existsSync('public/assets/particles.json')?'installed':'run npm run native:build'}`);
if(process.argv.includes('--services')){
 if(process.env.GEMINI_API_KEY){try{const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models',{headers:{'x-goog-api-key':process.env.GEMINI_API_KEY},signal:AbortSignal.timeout(20000)});const data=await r.json();console.log(`Gemini connection: HTTP ${r.status} ${r.ok?'OK':data.error?.status||'rejected'}`);if(r.ok)console.log(`Configured model available: ${data.models?.some(m=>m.name===`models/${process.env.GEMINI_STORY_MODEL}`)}`);}catch{console.log('Gemini connection: network unavailable');}}
 if(process.env.FREESOUND_APIKEY){try{const r=await fetch('https://freesound.org/apiv2/search/text/?query=rock&filter=license:%22Creative%20Commons%200%22&page_size=1',{headers:{Authorization:`Token ${process.env.FREESOUND_APIKEY}`},signal:AbortSignal.timeout(20000)});console.log(`Freesound connection: HTTP ${r.status}`);}catch{console.log('Freesound connection: network unavailable');}}
}
