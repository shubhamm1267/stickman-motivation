import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
export const audioCatalog=JSON.parse(readFileSync(new URL('./director-audio-catalog.json',import.meta.url),'utf8'));
const commit='fe587eb7ffb79d36af65e1d264fb1878eefe3f0a';
const categories={impact:['impact','stone-foley','wood-foley','metal-foley'],splash:['water-splash'],whoosh:['air-movement','blade-action'],chime:['ui-feedback'],click:['switch-foley','ui-feedback'],creak:['door-wood','wood-foley'],fire:['fire']};
export function chooseDirectorSample(kind,arena,seed=0,material='rock'){
 const allowed=kind==='impact'&&['river','bridge','rowing'].includes(arena)?['water-splash']:kind==='impact'&&arena==='delivery'?['footstep']:categories[kind];
 if(!allowed)return;
 let pool=audioCatalog.filter(s=>allowed.includes(s.category)&&s.duration<=3.5&&s.bytes<=2e6);
 const keyword=({chime:'confirmation',click:'click',creak:'creak'})[kind];
 if(keyword){const matching=pool.filter(s=>(s.id+' '+s.tags.join(' ')).includes(keyword));if(matching.length)pool=matching;}
 if(kind==='impact'&&!['river','bridge','delivery','rowing'].includes(arena)){const category=['sprint','dunes','dance','jumprope','balancebeam','stepups'].includes(arena)?'footstep':arena==='kick'?'cloth-leather':arena==='cart'?'wood-foley':['pullups','dips','hang','deadlift','overheadpress','cycling'].includes(arena)?'metal-foley':['boulder','mining'].includes(arena)?'stone-foley':undefined;const specific=audioCatalog.filter(s=>s.category===category&&s.duration<=2&&s.bytes<=2e6);if(specific.length)pool=specific;}
 if(!pool.length)return;return pool[Math.abs(Math.floor(seed))%pool.length];
}
async function cacheSample(sample){
 const root=path.resolve(import.meta.dirname,'../public/assets/director/audio'),ext=path.extname(sample.path);
 if(!/^[a-z0-9-]+$/.test(sample.id)||!['.wav','.ogg','.mp3','.flac'].includes(ext))throw Error('Unsupported director sample');
 const file=path.join(root,sample.id+ext);let bytes;
 try{bytes=await readFile(file);}catch(e){if(e.code!=='ENOENT')throw e;}
 if(!bytes){const url=`https://raw.githubusercontent.com/doorlessai/stickman-video-director/${commit}/skills/directing-stickman-videos/assets/b-audio-library/`+sample.path.split('/').map(encodeURIComponent).join('/');const r=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Director sound download failed');bytes=Buffer.from(await r.arrayBuffer());}
 if(bytes.length>2e6||createHash('sha256').update(bytes).digest('hex')!==sample.sha256)throw Error('Director sound checksum mismatch');
 await mkdir(root,{recursive:true});await writeFile(file,bytes);await writeFile(path.join(root,sample.id+'.json'),JSON.stringify(sample,null,2));
 return{url:'/assets/director/audio/'+sample.id+ext,id:sample.id,author:sample.author,license:sample.license.url,source:sample.source_url};
}
export async function prepareDirectorAudio(story){
 const warnings=[],scenes=[story,...(story.mission?.stages||[])];
 await Promise.all(scenes.map(async(scene,index)=>{
  const kinds=new Set(['impact',...(story.soundCues||[]).map(c=>c.kind),...(scene.events||[]).some(e=>e.kind==='ignite')?['fire']:[]]);scene.directorSounds={};
  await Promise.all([...kinds].map(async(kind)=>{const sample=chooseDirectorSample(kind,scene.arena,story.seed+index*37+kind.length*11,scene.material);if(!sample)return;try{scene.directorSounds[kind]=await cacheSample(sample);}catch{warnings.push('Director '+kind+' sample unavailable; using existing sound fallback');}}));
 }));
 return warnings;
}
