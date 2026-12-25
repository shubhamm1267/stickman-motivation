import {rolePool} from './roles.mjs';
import {motionCatalog,validateCaptures} from './motion-bank.mjs';
import 'dotenv/config';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import path from 'node:path';
import {z} from 'zod';
import {storySchema} from './story.mjs';
import {storyAssetShortlist} from './asset-library.mjs';
import {directorPrompt} from './director-prompt.mjs';
export const ROOT=path.resolve(import.meta.dirname,'..');
export const DATA=path.join(ROOT,'data');
export const PUBLIC=path.join(ROOT,'public');
export async function readJSON(file,fallback){try{return JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code==='ENOENT')return fallback;throw e;}}
export async function fetchJSON(url,options={}){const r=await fetch(url,{signal:AbortSignal.timeout(30000),...options});if(!r.ok)throw new Error(`Service returned HTTP ${r.status}`);return r.json();}
export async function geminiRequest(url,options,timeout=300000){
 const deadline=Date.now()+Math.max(1000,Math.min(300000,timeout));let response;
 for(let attempt=0;attempt<3;attempt++){
  try{response=await fetch(url,{...options,signal:AbortSignal.timeout(Math.max(1,Math.min(90000,deadline-Date.now())))});}catch(e){if(attempt===2||Date.now()>=deadline)throw new Error('Gemini connection timed out. Please generate again.');await new Promise(r=>setTimeout(r,800*(attempt+1)));continue;}
  if(![429,500,502,503,504].includes(response.status)||attempt===2||Date.now()>=deadline)return response;
  await response.arrayBuffer();await new Promise(r=>setTimeout(r,800*(attempt+1)));
 }
 return response;
}
export async function geminiStory(input,history){
 input={...input,traits:input.traits||rolePool(history).slice(0,input.laneCount||(input.arena==='mining'?4:3))};
 if(!process.env.GEMINI_API_KEY)throw new Error('GEMINI_API_KEY missing in .env');
 const model=process.env.GEMINI_STORY_MODEL||process.env.GEMINI_MODEL||'gemini-3.5-flash-lite';
 const schema=z.toJSONSchema(storySchema,{unrepresentable:'any'});delete schema.$schema;
 // Gemini's grammar has a state budget. Keep transport shape/enums, validate numeric and length bounds locally with Zod.
 if(input.traits?.length)schema.properties.lanes.items.properties.trait.enum=input.traits;
 if(input.arena==='practice'){schema.properties.lanes.items.properties.captureId={type:'string',enum:input.captureIds};schema.properties.lanes.items.required.push('captureId');}else delete schema.properties.lanes.items.properties.captureId;
 delete schema.properties.taskProgram;if(schema.properties.mission?.properties?.stages?.items?.properties)delete schema.properties.mission.properties.stages.items.properties.taskProgram;
 const simplify=node=>{if(!node||typeof node!=='object')return;for(const key of ['minimum','maximum','minLength','maxLength','minItems','maxItems'])delete node[key];for(const value of Object.values(node)){if(Array.isArray(value))value.forEach(simplify);else simplify(value);}};simplify(schema);
 if(input.dynamicMission)schema.required=[...(schema.required||[]),'mission'];else delete schema.properties.mission;
 schema.required=[...new Set([...(schema.required||[]),'world','material','props','shots','events','motionCues','assetRequests','sceneDesign','soundCues','weatherCues','characterDesign','actingCues','cameraPath'])];
 const shortlist=await storyAssetShortlist(input.world||'quarry').catch(()=>[]);const prompt=directorPrompt(input,history)+`\nAvailable relevant CC0 model shortlist: ${JSON.stringify(shortlist)}. Asset request queries may use these names. For textures use short literal surface names. Do not treat set-dressing downloads as new actor abilities.`;
 const response=await geminiRequest(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json',responseJsonSchema:schema,temperature:1.15,maxOutputTokens:5000}})},Number(process.env.GEMINI_REQUEST_TIMEOUT_MS)||300000);
 if(!response.ok){const body=await response.json().catch(()=>({}));const status=body.error?.status||'request rejected';const detail=String(body.error?.message||'').split(process.env.GEMINI_API_KEY).join('[redacted]').slice(0,700);throw new Error(response.status>=500?`Gemini is temporarily busy (HTTP ${response.status}). Please generate again. ${detail}`:`Gemini HTTP ${response.status}: ${status}. ${detail}`);}
 const result=await response.json();const text=result.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('');if(!text)throw new Error('Gemini returned no storyboard');
 const parsed=JSON.parse(text);if(input.programPlans&&parsed.mission?.stages){for(const [i,stage]of parsed.mission.stages.entries()){const plan=input.programPlans[i];if(plan){stage.taskProgram=plan.taskProgram;stage.world=plan.world;stage.material=plan.material;}}}
 if(input.challenge&&parsed.mission?.stages?.[0])parsed.mission.stages[0].challenge=input.challenge;if(input.toolStyle&&parsed.mission?.stages?.[0])parsed.mission.stages[0].toolStyle=input.toolStyle;if(input.dynamicMission&&!parsed.mission)throw new z.ZodError([{code:'custom',path:['mission'],message:'Return a complete multi-stage mission'}]);const story=storySchema.parse({...parsed,taskProgram:input.taskProgram||parsed.taskProgram,toolStyle:input.toolStyle||parsed.toolStyle,challenge:input.challenge||parsed.challenge,...(input.dynamicMission?{exampleCount:input.exampleCount||1}:{}),outcome:input.outcome||parsed.outcome,world:input.world||parsed.world,material:input.material||parsed.material});if(input.traits&&JSON.stringify([...input.traits].sort())!==JSON.stringify(story.lanes.map(l=>l.trait).sort()))throw new z.ZodError([{code:"custom",path:["lanes"],message:"Use each requested trait exactly once: "+input.traits.join(", ")}]);if(input.laneCount&&story.lanes.length!==input.laneCount)throw new z.ZodError([{code:'custom',path:['lanes'],message:'Use exactly '+input.laneCount+' actors'}]);if(story.arena!==input.arena||story.duration!==input.duration)throw new Error('Gemini changed the requested arena or duration; generate again.');if(input.captureIds&&input.arena==='practice'&&story.lanes.some((l,i)=>l.captureId!==input.captureIds[i]))throw new z.ZodError([{code:'custom',path:['lanes'],message:'Use the assigned captureIds in order: '+input.captureIds.join(', ')}]);try{validateCaptures(story,await motionCatalog());}catch(e){throw new z.ZodError([{code:'custom',path:['lanes'],message:e.message}]);}story.narrativeBlueprint=input.narrativeBlueprint;story.lanes.forEach(l=>{l.label=l.trait.toUpperCase();});return story;
}
export async function searchSounds(query){
 if(!process.env.FREESOUND_APIKEY)throw new Error('FREESOUND_APIKEY missing in .env');
 const url=new URL('https://freesound.org/apiv2/search/text/');url.search=new URLSearchParams({query,filter:'license:"Creative Commons 0" duration:[0.1 TO 45]',fields:'id,name,username,license,previews,url,duration',page_size:'12',sort:'rating_desc'});
 const data=await fetchJSON(url,{headers:{Authorization:`Token ${process.env.FREESOUND_APIKEY}`}});
 return data.results.map(s=>({id:s.id,name:s.name,author:s.username,license:s.license,url:s.url,duration:s.duration,preview:s.previews?.['preview-hq-mp3']})).filter(s=>s.preview&&/creativecommons.org\/publicdomain\/zero/.test(s.license));
}
export async function cacheSound(id,query){
 const choices=await searchSounds(query);const sound=choices.find(s=>s.id===id);if(!sound)throw new Error('Sound not found in CC0 results. Search again.');
 const url=new URL(sound.preview);if(url.protocol!=='https:'||!['cdn.freesound.org','freesound.org'].includes(url.hostname))throw new Error('Unexpected sound host');
 const response=await fetch(url,{signal:AbortSignal.timeout(60000)});if(!response.ok)throw new Error(`Sound download HTTP ${response.status}`);
 const buffer=Buffer.from(await response.arrayBuffer());if(buffer.length>20*1024*1024)throw new Error('Sound too large');
 await mkdir(path.join(DATA,'sounds'),{recursive:true});await writeFile(path.join(DATA,'sounds',`${id}.mp3`),buffer);await writeFile(path.join(DATA,'sounds',`${id}.json`),JSON.stringify(sound,null,2));return {...sound,localUrl:`/media/sounds/${id}.mp3`};
}
