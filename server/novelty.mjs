import {programSignature} from '../src/studio/task-program-core.mjs';
const words=text=>(text||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean);
const grams=text=>{const w=words(text);return new Set(w.slice(0,-2).map((_,i)=>w.slice(i,i+3).join(' ')));};
const text=s=>[s.hook,s.moral,s.mission?.objective,...(s.mission?.stages||[]).flatMap(v=>[v.objective,v.obstacle,v.payoff]),...(s.beats||[]).map(b=>b.text)].join(' ');
export function repetitionReason(story,history){
 if(/sustainable discipline|quiet persistence|measured pacing/i.test(story.moral||''))return 'Replace the overused generic moral with a concrete lesson from this particular action and payoff';
 const a=grams(text(story));
 for(const prior of history.slice(0,24)){
  if(story.mission&&prior.mission){
   const signature=s=>JSON.stringify(s.mission.stages.map(v=>({arena:v.arena,program:v.taskProgram&&programSignature(v.taskProgram),challenge:v.challenge,world:v.world,material:v.material,cargo:v.layout.cargoCount,obstacles:v.layout.obstacleCount,relief:Math.round(v.layout.terrainRelief*4),workload:Math.round(v.layout.workload*4),events:v.events.map(e=>e.kind)})));
   if(signature(story)===signature(prior))return 'Mission repeats the same action order, geometry and obstacle events; invent a different causal task sequence';
  }
  if(story.title?.toLowerCase()===prior.title?.toLowerCase())return 'The title was already used';
  const b=grams(text(prior)),common=[...a].filter(w=>b.has(w)).length,similarity=common/Math.max(1,Math.min(a.size,b.size));
  if(similarity>.48)return 'Too many phrases and beats repeat a recent story; change the conflict, sequence and payoff';
  if(!story.mission&&!prior.mission&&story.arena===prior.arena&&story.world===prior.world&&story.lanes.length===prior.lanes?.length){
   const signature=s=>JSON.stringify({quit:s.lanes.map(l=>Math.round(l.quitAt*4)),events:(s.events||[]).map(e=>e.kind),weather:(s.weatherCues||[]).map(c=>c.kind)});
   if(signature(story)===signature(prior))return 'Same scene, quitting pattern, event order and weather as a recent video';
  }
 }
 return '';
}
