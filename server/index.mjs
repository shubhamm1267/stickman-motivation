import activityCatalog from '../src/studio/activity-catalog.json' with {type:'json'};
import {prepareDirectorAudio} from './director-audio.mjs';
import {motionCatalog,selectMotions,practiceCandidates,validateCaptures} from './motion-bank.mjs';
import {roles,roleProfiles} from './roles.mjs';
import {repetitionReason} from './novelty.mjs';
import {inspectCaptureStart} from './capture-start.mjs';
import express from 'express';
import multer from 'multer';
import {mkdir,writeFile,rename,unlink,stat,readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {requestSchema,storySchema,decorate,localStory,generateOptionsSchema} from './story.mjs';
import {ROOT,DATA,PUBLIC,readJSON,geminiStory,searchSounds,cacheSound} from './services.mjs';
import {catalog,prepareStoryAssets} from './asset-library.mjs';
import {nextBrief,nextProgramBrief,nextVideoBrief} from './automatic.mjs';

for(const dir of [DATA,path.join(DATA,'uploads'),path.join(ROOT,'exports')])await mkdir(dir,{recursive:true});
const app=express();app.disable('x-powered-by');
// Local workstation API: reject cross-site mutations and unexpected hosts.
app.use((req,res,next)=>{const host=(req.headers.host||'').split(':')[0];if(!['127.0.0.1','localhost'].includes(host))return res.status(403).json({error:'Local access only'});const origin=req.headers.origin;if(origin&&!/^http:\/\/(localhost|127\.0\.0\.1):(4200|3001)$/.test(origin))return res.status(403).json({error:'Origin rejected'});next();});
app.use(express.json({limit:'100kb'}));
app.use('/media/sounds',express.static(path.join(DATA,'sounds')));app.use('/exports',express.static(path.join(ROOT,'exports')));
app.use('/assets',express.static(path.join(PUBLIC,'assets')));
app.use('/media/music',express.static(path.join(DATA,'music')));
app.get('/api/music',async(req,res)=>res.json(await readJSON(path.join(DATA,'music','manifest.json'),{tracks:[]})));
const historyPath=path.join(DATA,'stories.json');let history=await readJSON(historyPath,[]);let generationBusy=false;
const jobs=new Map();let encodingBusy=false;
function run(executable,args){return new Promise((resolve,reject)=>{const p=spawn(executable,args,{windowsHide:true});let out='',err='';p.stdout.on('data',b=>out+=b);p.stderr.on('data',b=>err=(err+b).slice(-12000));p.on('error',()=>reject(new Error(`${path.basename(executable)} unavailable. Run npm run doctor.`)));p.on('close',code=>code===0?resolve(out):reject(new Error(`Media process failed (${code}): ${err.slice(-1500)}`)));});}
const ffmpeg=process.env.FFMPEG_PATH||'ffmpeg',ffprobe=process.env.FFPROBE_PATH||'ffprobe';
async function generateFresh(input,source){let story,feedback='';for(let attempt=0;attempt<3;attempt++){
 try{story=decorate(source==='gemini'?await geminiStory({...input,validationFeedback:feedback},history):localStory(input),source);}catch(e){if(e.name!=='ZodError'||attempt===2)throw e;const issues=e.issues.map(v=>({path:v.path,message:v.message}));console.warn('Retrying invalid Gemini storyboard:',JSON.stringify(issues));feedback+=' Fix these storyboard validation errors on retry: '+JSON.stringify(issues);continue;}
 const repeated=repetitionReason(story,history);if(!history.some(s=>s.fingerprint===story.fingerprint)&&!repeated)break;feedback+=' Invent a different visual story: '+(repeated||'Narrative already used');story=null;}
 if(!story)throw new Error('Repeated narrative detected. Please generate again.');history=[story,...history];await writeFile(historyPath,JSON.stringify(history,null,2));return story;}

app.post('/api/generate',async(req,res)=>{
 if(generationBusy)return res.status(409).json({error:'A video plan is already being generated'});generationBusy=true;
 try{const story=await generateFresh(nextVideoBrief(history,generateOptionsSchema.parse(req.body||{})),'gemini');const prepared=await prepareStoryAssets(story);story.assetModels=prepared.models;story.assetSurfaces=prepared.surfaces;story.assetWarnings=prepared.warnings;if(story.mission)for(const [index,stage]of story.mission.stages.entries()){if(index===0){stage.assetModels=prepared.models;stage.assetSurfaces=prepared.surfaces;stage.assetWarnings=prepared.warnings;continue;}const assets=await prepareStoryAssets({...story,...stage,mission:undefined,seed:story.seed+index*104729});stage.assetModels=assets.models;stage.assetSurfaces=assets.surfaces;stage.assetWarnings=assets.warnings;}story.assetWarnings.push(...await prepareDirectorAudio(story));await writeFile(historyPath,JSON.stringify(history,null,2));const query=({program:'wooden crate slide', ...Object.fromEntries(Object.entries(activityCatalog).map(([name,value])=>[name,value.soundQuery])),mining:story.material==='sand'?'sand falling':story.material==='ice'?'ice crack':'rock impact',pullups:'metal creak',sprint:'footsteps',river:'water splash',lava:'fire crackle',dunes:'sand footsteps',climb:'gravel',bridge:'wood creak',cart:'wooden wheel creak',boulder:'stone scrape',delivery:'cardboard box',practice:'gym footsteps'})[story.arena];let sound=null,soundStatus='Freesound CC0';
  try{const sounds=await searchSounds(query);const short=sounds.filter(s=>s.duration<3);const selected=(short.length?short:sounds)[0];if(selected)sound=await cacheSound(selected.id,query);else soundStatus=story.directorSounds?.impact?'Bundled director CC0 effects':'No CC0 result; procedural impacts';}catch{soundStatus=story.directorSounds?.impact?'Bundled director CC0 effects':'Freesound unavailable; procedural impacts';}
  const music=await readJSON(path.join(DATA,'music','manifest.json'),{tracks:[]});const reference=music.tracks.find(m=>m.id===(story.arena==='pullups'?'reference-2':'reference-1'))||music.tracks[0];
  if(!reference)throw new Error('Reference soundtracks missing. Run node scripts/import-reference-audio.mjs');res.status(201).json({story,sound,soundStatus,music:reference});
 }finally{generationBusy=false;}
});
app.get('/api/roles',(req,res)=>res.json({roles:roleProfiles,count:roles.length}));
app.get('/api/motions',async(req,res)=>res.json(selectMotions(await motionCatalog(),{query:req.query.q,category:req.query.category,offset:req.query.offset,limit:req.query.limit,readyOnly:req.query.ready==='true'})));
app.get('/api/health',async(req,res)=>{const ff=await run(ffmpeg,['-version']).then(()=>true,()=>false);const assets=await readJSON(path.join(PUBLIC,'assets','manifest.json'),{assets:[]});res.json({ok:true,ffmpeg:ff,geminiConfigured:!!process.env.GEMINI_API_KEY,model:process.env.GEMINI_STORY_MODEL||process.env.GEMINI_MODEL,freesoundConfigured:!!process.env.FREESOUND_APIKEY,assets:assets.assets?.length||0,voice:'Procedural sound + Freesound; no paid TTS calls'});});
app.get('/api/stories',(req,res)=>res.json(history.slice(0,100)));
app.post('/api/stories/import',async(req,res)=>{const story=decorate(validateCaptures(storySchema.parse(req.body),await motionCatalog()),'edited');history=[story,...history];await writeFile(historyPath,JSON.stringify(history,null,2));res.status(201).json(story);});
app.post('/api/stories',async(req,res)=>{if(generationBusy)return res.status(409).json({error:'A storyboard is already being generated'});generationBusy=true;try{const input=requestSchema.parse(req.body);const story=await generateFresh(input,req.body.source==='gemini'?'gemini':'local');res.status(201).json(story);}finally{generationBusy=false;}});
app.get('/api/sounds',async(req,res)=>{const query=String(req.query.q||'rock impact').slice(0,100);res.json(await searchSounds(query));});
app.post('/api/sounds/cache',async(req,res)=>{if(!Number.isInteger(req.body.id)||typeof req.body.query!=='string')return res.status(400).json({error:'id and query required'});res.json(await cacheSound(req.body.id,req.body.query.slice(0,100)));});
app.get('/api/assets/catalog',async(req,res)=>{const library=await catalog();const q=String(req.query.q||'').toLowerCase().slice(0,100);const kind=String(req.query.kind||'');const matches=library.assets.filter(a=>(!kind||a.kind===kind)&&(!q||`${a.name} ${a.tags.join(' ')}`.toLowerCase().includes(q)));res.json({indexed:library.assets.length,matches:matches.length,assets:matches.slice(0,100)});});
app.get('/api/assets',async(req,res)=>res.json(await readJSON(path.join(PUBLIC,'assets','manifest.json'),{assets:[]})));
app.get('/api/exports',async(req,res)=>res.json(await readJSON(path.join(DATA,'exports.json'),[])));
const upload=multer({dest:path.join(DATA,'uploads'),limits:{fileSize:400*1024*1024,files:1,fields:2}});
app.use('/media/props',express.static(path.join(DATA,'props'),{setHeaders:res=>res.setHeader('Content-Type','image/png')}));
const pngUpload=multer({dest:path.join(DATA,'uploads'),limits:{fileSize:10*1024*1024,files:1,fields:1}});
async function savePNG(buffer,name,source,license){
 if(buffer.length<24||!buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw new Error('A valid PNG file is required');
 const w=buffer.readUInt32BE(16),h=buffer.readUInt32BE(20);if(w<1||h<1||w>8192||h>8192)throw new Error('PNG dimensions must be between 1 and 8192 pixels');
 const id=randomUUID();await mkdir(path.join(DATA,'props'),{recursive:true});await writeFile(path.join(DATA,'props',`${id}.png`),buffer);const prop={id,name:String(name||'Story object').slice(0,60),url:`/media/props/${id}.png`,source,license,x:2.8,y:-4,scale:1};await writeFile(path.join(DATA,'props',`${id}.json`),JSON.stringify(prop,null,2));return prop;
}
app.post('/api/props/upload',pngUpload.single('image'),async(req,res)=>{if(!req.file)return res.status(400).json({error:'PNG required'});try{res.status(201).json(await savePNG(await readFile(req.file.path),req.body.name,'User upload','User supplied — verify rights before publishing'));}finally{await unlink(req.file.path).catch(()=>{});}});
app.post('/api/props/pngimg',async(req,res)=>{
 const url=new URL(String(req.body.url));if(url.protocol!=='https:'||url.hostname!=='pngimg.com'||!/^\/uploads\/[a-zA-Z0-9_\-/]+\.png$/.test(url.pathname)||url.username||url.password||url.port||url.search)throw new Error('Use a direct https://pngimg.com/uploads/…/….png URL');
 const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(45000),headers:{'User-Agent':'AfterHoursStickmanStudio/1.0 (local creative workstation)'}});if(!response.ok)throw new Error(`PNGImg download HTTP ${response.status}`);if(Number(response.headers.get('content-length'))>10*1024*1024)throw new Error('PNG exceeds 10 MB');
 const chunks=[];let total=0;for await(const chunk of response.body){total+=chunk.length;if(total>10*1024*1024)throw new Error('PNG exceeds 10 MB');chunks.push(chunk);}res.status(201).json(await savePNG(Buffer.concat(chunks),req.body.name,url.href,'PNGImg: CC BY-NC 4.0 — attribution, non-commercial'));
});
app.post('/api/exports',upload.single('video'),async(req,res)=>{
 const file=req.file;if(!file)return res.status(400).json({error:'Video required'});
 if(encodingBusy){await unlink(file.path);return res.status(409).json({error:'Another recording is being encoded'});}
 let meta;try{meta=JSON.parse(req.body.metadata||'{}');storySchema.parse(meta.story);if(!Number.isFinite(meta.metrics?.averageFps))throw new Error();}catch{await unlink(file.path);return res.status(400).json({error:'Valid storyboard and capture metrics required'});}
 const id=randomUUID();encodingBusy=true;jobs.set(id,{id,status:'encoding'});res.status(202).json({id,status:'encoding'});
 const raw=path.join(ROOT,'exports',`${id}.webm`),output=path.join(ROOT,'exports',`${id}.mp4`);
 try{
  await rename(file.path,raw);
  const probe=JSON.parse(await run(ffprobe,['-v','error','-show_streams','-show_format','-of','json',raw]));const video=probe.streams.find(s=>s.codec_type==='video');if(!video||Number(probe.format.duration)>90)throw new Error('Invalid recording or duration exceeds 90 seconds');
  // Only transcode an already-recorded stream. No offline animation frame rendering.
  const captureLeadEstimate=meta.captureLeadSeconds;
  let openingMaxFrameGap=null;if(meta.captureCalibration==='corner-v1'){const opening=await inspectCaptureStart(raw,{ffmpeg,ffprobe});meta.captureLeadSeconds=opening.start;openingMaxFrameGap=opening.openingMaxFrameGap;}
  await run(ffmpeg,['-hide_banner','-y','-i',raw,...(Number.isFinite(meta.captureLeadSeconds)&&meta.captureLeadSeconds>0&&meta.captureLeadSeconds<10?['-ss',String(meta.captureLeadSeconds)]:[]),'-t',String(meta.story.duration),'-map','0:v:0','-map','0:a:0?','-c:v','libx264','-threads','2','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-r','60','-c:a','aac','-b:a','192k','-movflags','+faststart',output]);
  const finalProbe=JSON.parse(await run(ffprobe,['-v','error','-show_streams','-show_format','-of','json',output]));const v=finalProbe.streams.find(s=>s.codec_type==='video');
  await run(ffmpeg,['-hide_banner','-y','-ss','0','-i',output,'-frames:v','1','-q:v','3',path.join(ROOT,'exports',`${id}.jpg`)]);
  const result={id,status:'complete',createdAt:new Date().toISOString(),title:meta.story.title,url:`/exports/${id}.mp4`,poster:`/exports/${id}.jpg`,rawUrl:`/exports/${id}.webm`,story:meta.story,sound:meta.sound||null,music:meta.music||null,props:meta.props||[],metrics:meta.metrics,captureLeadSeconds:meta.captureLeadSeconds||0,captureLeadEstimate,musicSourceOffset:meta.musicSourceOffset||0,captureCalibration:meta.captureCalibration||'legacy-wall-clock',openingMaxFrameGap,width:v.width,height:v.height,fps:v.avg_frame_rate,duration:Number(finalProbe.format.duration),audio:finalProbe.streams.some(s=>s.codec_type==='audio'),bytes:(await stat(output)).size,warning:openingMaxFrameGap!==null&&openingMaxFrameGap>.15?'The recorded opening contains a frame hold. Close heavy applications and generate again.':meta.metrics.averageFps<58?'Capture ran below 58 FPS. The MP4 is 60 FPS with some repeated frames. Keep this tab visible and reduce other GPU load.':null};
  await writeFile(path.join(ROOT,'exports',`${id}.json`),JSON.stringify(result,null,2));const all=await readJSON(path.join(DATA,'exports.json'),[]);await writeFile(path.join(DATA,'exports.json'),JSON.stringify([result,...all],null,2));jobs.set(id,result);
 }catch(e){jobs.set(id,{id,status:'failed',error:e.message,rawUrl:`/exports/${id}.webm`});}finally{encodingBusy=false;}
});
app.get('/api/exports/:id',async(req,res)=>{const id=req.params.id;if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))return res.status(400).json({error:'Invalid export ID'});const job=jobs.get(id)||await readJSON(path.join(ROOT,'exports',id+'.json'),null);if(!job)return res.status(404).json({error:'Export job not found'});res.json(job);});
app.use(express.static(path.join(ROOT,'dist/studio/browser')));
app.use((err,req,res,next)=>{console.error(`${req.method} ${req.path}: ${err.name}`);res.status(err.name==='ZodError'?400:502).json({error:err.name==='ZodError'?'Storyboard validation failed. Check beat times and lane values.':err.message||'Request failed'});});
const server=app.listen(Number(process.env.PORT)||3001,'127.0.0.1',()=>console.log('Studio API: http://127.0.0.1:3001'));
server.requestTimeout=360000;
