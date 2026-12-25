import {nextProgram} from './task-program.mjs';
import activityCatalog from '../src/studio/activity-catalog.json' with {type:'json'};
export const automaticArenas=['mining','pullups','sprint','river','lava','dunes','climb','bridge','cart','boulder','delivery',...Object.keys(activityCatalog)];
import {nextBlueprint} from './director-library.mjs';
import {rolePool} from './roles.mjs';
import {randomInt} from 'node:crypto';
import {requestSchema} from './story.mjs';
export function nextBrief(history,{exampleCount=1}={}){
 const used=history.flatMap(s=>s.mission?.stages?.map(v=>v.arena)||[s.arena]),recent=history.slice(0,10).flatMap(s=>s.mission?.stages?.map(v=>v.arena)||[s.arena]),all=automaticArenas;const unseen=all.filter(a=>!used.includes(a));let choices=unseen.length?unseen:all.filter(a=>!recent.includes(a));if(!choices.length)choices=all.filter(a=>a!==history[0]?.arena);const arena=choices[randomInt(choices.length)];
 const worlds={...Object.fromEntries(Object.entries(activityCatalog).map(([name,value])=>[name,value.worlds])),practice:['nightgym','forest','coast'],cart:['workshop','city','ruins'],boulder:['quarry','coast','cavern'],delivery:['city','forest','workshop'],mining:['quarry','desert','glacier','volcano'],pullups:['nightgym','ruins'],sprint:['forest','desert','ruins'],river:['river','forest'],lava:['volcano'],dunes:['desert'],climb:['glacier','quarry'],bridge:['river','forest','ruins']};const options=worlds[arena],recentWorlds=history.filter(s=>s.arena===arena).slice(0,options.length-1).map(s=>s.world),pool=options.filter(w=>!recentWorlds.includes(w)),world=(pool.length?pool:options)[randomInt((pool.length?pool:options).length)],material=world==='desert'?'sand':world==='glacier'?'ice':world==='volcano'?'basalt':arena==='bridge'?'wood':'rock';

 const outcomes=['contrast','all_finish','comeback'].filter(v=>v!==history[0]?.outcome),outcome=outcomes[randomInt(outcomes.length)],laneCount=history[0]?.lanes?.length===2?3:2;
 const traits=rolePool(history).slice(0,laneCount),blueprint=nextBlueprint(history);
 const challenge=activityCatalog[arena]?{target:randomInt(6,17),tempo:randomInt(75,126)/100,amplitude:randomInt(80,101)/100,variant:['controlled','paused','endurance'][randomInt(3)]}:undefined;
 return requestSchema.parse({toolStyle:arena==='mining'?['hammer','pickaxe'][randomInt(2)]:undefined,challenge,dynamicMission:true,exampleCount,narrativeBlueprint:blueprint.id,traits,laneCount,outcome,arena,world,material,duration:32,language:'en',prompt:`Invent a new coherent mission about ${blueprint.title}; use it as a fictional physical parable, not a factual explainer, comparing ${traits.join(' versus ')}. Begin with ${arena} in ${world} using ${material}. ${activityCatalog[arena]?'The physical task is '+activityCatalog[arena].goal+'.':''} ${exampleCount===2?'Invent exactly TWO linked physical examples, one in each half of the film. Change the actual task for the second example.':'Invent exactly ONE physical example that develops for the entire film. Keep the same task, world and actors from start to result. Do not switch to a second task or reset progress halfway.'} Invent the objective, obstacle, adaptation and visible payoff. Vary the actual physical parameters and events, not just captions. Vary task order, environments, layout, cargo, terrain and outcome based on the story. Keep all actors visible during close-ups. Use readable scenery and natural light. Avoid recent mission structures, conflicts, hooks and endings. Roles need not be motivation/discipline and no role must always win. Respect implemented interactions and avoid claiming objects or results that cannot be rendered.`});
}

export function nextProgramBrief(history,{exampleCount=1}={}){
 const base=nextBrief(history,{exampleCount}),programPlans=[];
 for(let i=0;i<exampleCount;i++){
  const recipe=nextProgram(history,programPlans.map(p=>p.taskProgram.id)),duration=exampleCount===2?16:32;
  const taskProgram=structuredClone(recipe.program);for(const step of taskProgram.steps)step.duration*=((duration-5)/27);
  programPlans.push({world:recipe.world,material:recipe.material,taskProgram});
 }
 const first=programPlans[0];
 return requestSchema.parse({...base,arena:'program',challenge:undefined,toolStyle:undefined,taskProgram:first.taskProgram,programPlans,world:first.world,material:first.material,prompt:`Invent a new physical parable about ${base.traits.join(' versus ')} around the supplied executable object-handling plan. Use ${exampleCount} example(s). Make the goal, setback and payoff concrete and visibly consistent with the command sequence. The five supported chains include delivery, pushing to a marker, pulling clear, a relay carry, and pushing then carrying. Do not invent additional exercise or physical machinery. Same cast, one continuously developing goal within each example. Compare choices through pacing and recovery, not unrelated dance or random clips. No automatic finish flag. Keep every actor and all handled cargo visible.`});
}

export function nextVideoBrief(history,options={}){return history[0]?.arena==='program'?nextBrief(history,options):nextProgramBrief(history,options);}
