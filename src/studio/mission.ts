import type {TaskProgram} from './task-program-core.mjs';
import type {Challenge} from './activities';
import type {Story,Arena,World,Surface,StoryEvent,DirectorSample} from './types';
export interface MissionLayout{architecture?:'ridges'|'arcade'|'terraces'|'industrial'|'street';palette?:'amber'|'teal'|'moonlight';cargoCount:number;obstacleCount:number;terrainRelief:number;propScale:number;workload:number}
export interface MissionStage{taskProgram?:TaskProgram;toolStyle?:'hammer'|'pickaxe';challenge?:Challenge;directorSounds?:Record<string,DirectorSample>;at:number;duration:number;arena:Exclude<Arena,'practice'>;world:World;material:Surface;objective:string;obstacle:string;payoff:string;layout:MissionLayout;events:StoryEvent[];assetModels?:string[];assetSurfaces?:Record<string,string>;assetWarnings?:string[]}
export interface Mission{objective:string;stages:MissionStage[]}

export function stageAt(stages:{at:number;duration:number}[],t:number){let index=0;for(let i=1;i<stages.length;i++)if(t>=stages[i].at)index=i;return index;}

/** Convert a global film clock into physically separate scenes without resetting its audio clock. */
export function missionScenes(root:Story):{at:number;duration:number;story:Story}[]{
 if(!root.mission)return[{at:0,duration:root.duration,story:root}];
 return root.mission.stages.map((stage,index)=>{
  const final=index===root.mission!.stages.length-1,duration=stage.duration+(final?0:2.5),end=stage.at+stage.duration;
  const within=(at:number)=>at>=stage.at&&at<end;
  const beat=[...root.beats].reverse().find(b=>b.at<=stage.at)||root.beats[0];
  const previousWeather=[...(root.weatherCues||[])].reverse().find(c=>c.at+c.transition<=stage.at);
  const lanes=root.lanes.map(l=>{const stop=(root.duration-3)*l.quitAt;return{...l,effort:l.effort/stage.layout.workload,quitAt:l.quitAt===1?1:Math.max(.001,Math.min(1,(stop-stage.at)/(duration-3)))};});
  const events=[...(root.events||[]).filter(e=>within(e.at)).map(e=>({...e,at:e.at-stage.at})),...stage.events];
  return{at:stage.at,duration:stage.duration,story:{...root,directorSounds:stage.directorSounds||root.directorSounds,mission:undefined,objective:stage.objective,chapter:{index:index+1,total:root.mission!.stages.length},suppressEnding:!final,arena:stage.arena,taskProgram:stage.taskProgram||root.taskProgram,toolStyle:stage.toolStyle||root.toolStyle,challenge:stage.challenge||root.challenge,world:stage.world,material:stage.material,duration,layout:stage.layout,sceneDesign:{style:stage.layout.architecture||root.sceneDesign?.style||'ridges',palette:stage.layout.palette||root.sceneDesign?.palette||'amber',lanterns:root.sceneDesign?.lanterns||1},lanes,seed:(root.seed+index*104729)%2147483647,weather:previousWeather?.kind||root.weather,weatherCues:(root.weatherCues||[]).filter(c=>c.at+c.transition>stage.at&&c.at<end).map(c=>({...c,at:Math.max(0,c.at-stage.at),transition:Math.min(c.transition,end-Math.max(stage.at,c.at))})),actingCues:(root.actingCues||[]).filter(c=>c.at+c.duration>stage.at&&c.at<end).map(c=>({...c,at:Math.max(0,c.at-stage.at),duration:Math.min(c.at+c.duration,end)-Math.max(stage.at,c.at)})),beats:[{...beat,at:0,text:stage.objective},...root.beats.filter(b=>b.at>stage.at&&b.at<end).map(b=>({...b,at:b.at-stage.at}))],events,shots:(root.shots||[]).filter(s=>within(s.at)).map(s=>({...s,at:s.at-stage.at,duration:Math.min(s.duration,end-s.at)})),motionCues:[],assetModels:stage.assetModels||root.assetModels,assetSurfaces:stage.assetSurfaces||root.assetSurfaces,assetWarnings:stage.assetWarnings||[]}};
 });
}
