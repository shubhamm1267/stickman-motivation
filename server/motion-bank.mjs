import {readFile} from 'node:fs/promises';

export async function motionCatalog(){
 try{return JSON.parse(await readFile(new URL('../public/assets/motions/cmu/catalog.json',import.meta.url),'utf8'));}
 catch(e){if(e.code==='ENOENT')return{total:0,ready:0,clips:[]};throw e;}
}

export function selectMotions(catalog,{query='',category='',offset=0,limit=50,readyOnly=false}={}){
 const q=String(query).toLowerCase().slice(0,100);
 const matches=catalog.clips.filter(c=>(!readyOnly||c.status==='ready')&&(!category||c.category===category)&&(!q||`${c.id} ${c.label} ${c.subject}`.toLowerCase().includes(q)));
 const start=Math.max(0,Number(offset)||0),size=Math.max(1,Math.min(100,Number(limit)||50));
 return{indexed:catalog.total,ready:catalog.ready,matches:matches.length,offset:start,clips:matches.slice(start,start+size)};
}

export function practiceCandidates(catalog){
 return catalog.clips.filter(c=>c.status==='ready'&&c.category==='exercise'&&c.automaticCandidate&&!c.requiresContact&&c.duration>=25&&c.bounds[0]>-1&&c.bounds[1]<3);
}
export function validateCaptures(story,catalog){
 const byId=new Map(catalog.clips.map(c=>[c.id,c]));
 for(const lane of story.lanes){
  if(story.arena!=='practice'){if(lane.captureId)throw Error('Capture choreography is only supported in practice');continue;}
  const capture=byId.get(lane.captureId);
  if(!capture||!practiceCandidates({clips:[capture]}).length||capture.duration<story.duration)throw Error('Practice requires a ready contact-free exercise capture longer than the film');
 }
 return story;
}
