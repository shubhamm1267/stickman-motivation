import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..'),dir=path.join(root,'public/assets');await mkdir(dir,{recursive:true});
const headers={'User-Agent':'AfterHoursStickmanStudio/1.0 (local animation studio; Poly Haven CC0 assets)'};
async function json(url){const r=await fetch(url,{headers,signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error(`${url}: HTTP ${r.status}`);return r.json();}
const manifest={provider:'Poly Haven',credit:'3D assets from Poly Haven (https://polyhaven.com), CC0. Support: https://polyhaven.com/support-us',assets:[]};
async function download(url,file){let bytes;try{bytes=await readFile(path.join(dir,file));}catch{const r=await fetch(url,{headers,signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error(`Download HTTP ${r.status}`);bytes=Buffer.from(await r.arrayBuffer());await writeFile(path.join(dir,file),bytes);}return{bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};}
function findURL(obj,predicate){if(!obj||typeof obj!=='object')return;for(const [key,v]of Object.entries(obj)){if(v&&typeof v==='object'&&typeof v.url==='string'&&predicate(v.url))return v.url;const child=findURL(v,predicate);if(child)return child;}}
for(const [id,roles]of [['concrete_floor_02',['diffuse','normal']],['studio_small_09',['hdri']]]){
 try{const files=await json(`https://api.polyhaven.com/files/${id}`);for(const role of roles){const url=findURL(files,url=>role==='hdri'?/1k\.hdr$/.test(url):role==='diffuse'?/diff_1k\.jpg$/.test(url):/nor_gl_1k\.(jpg|png)$/.test(url));if(!url)throw Error(`No ${role} 1K file found for ${id}`);const file=`${id}-${role}.${url.split('.').pop()}`;const receipt=await download(url,file);manifest.assets.push({id,name:id.replaceAll('_',' '),role,license:'CC0',source:`https://polyhaven.com/a/${id}`,downloadUrl:url,localUrl:`/assets/${file}`,...receipt});console.log(`Installed ${id} ${role} (${receipt.bytes} bytes)`);}}catch(e){console.error(e.message);process.exitCode=1;}
}
await writeFile(path.join(dir,'manifest.json'),JSON.stringify(manifest,null,2));
try{await download('https://raw.githubusercontent.com/google/fonts/main/ofl/barlowcondensed/BarlowCondensed-Bold.ttf','BarlowCondensed-Bold.ttf');const r=await fetch('https://raw.githubusercontent.com/google/fonts/main/ofl/barlowcondensed/OFL.txt');if(r.ok)await writeFile(path.join(dir,'FONT-LICENSE.txt'),await r.text());console.log('Installed Barlow Condensed (SIL OFL)');}catch(e){console.error(e.message);process.exitCode=1;}
