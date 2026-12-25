import type {TaskProgram} from './task-program-core.mjs';
import type {Activity,Challenge} from './activities';
import type {ActingCue,CameraKey} from './director-performance';
import type {Mission,MissionLayout} from './mission';
import roleCatalog from './role-catalog.json';
export type Role=keyof typeof roleCatalog;
import {MotionName} from './motion-library';
export type Arena='program'|Activity|'mining'|'pullups'|'sprint'|'river'|'lava'|'dunes'|'climb'|'bridge'|'cart'|'boulder'|'delivery'|'practice';
export interface Lane{captureId?:string;label:string;trait:Role;cadence:number;quitAt:number;effort:number}
export interface Beat{at:number;text:string;focus:number;day:number}
export type World='quarry'|'desert'|'glacier'|'volcano'|'river'|'forest'|'ruins'|'nightgym'|'city'|'workshop'|'coast'|'cavern';
export type Surface='rock'|'sand'|'ice'|'basalt'|'wood';
export interface Shot{at:number;duration:number;focus:number;zoom:number;kind:'wide'|'push'|'detail'|'follow'}
export interface StoryEvent{at:number;lane:number;kind:'stumble'|'fall'|'recover'|'injury'|'splash'|'collapse'|'breakthrough'|'light_on'|'light_off'|'flicker'|'ignite'|'extinguish'|'sparks'|'steam'|'impact'|'repair';strength:number}
export type WeatherKind='clear'|'dust'|'rain'|'snow'|'fog'|'storm';
export interface DirectorSample{url:string;id:string;author:string;license:string;source:string}
export interface Story{taskProgram?:TaskProgram;toolStyle?:'hammer'|'pickaxe';challenge?:Challenge;exampleCount?:1|2;directorSounds?:Record<string,DirectorSample>;cameraPath?:CameraKey[];actingCues?:ActingCue[];characterDesign?:{style:'studio'|'line';shirt:string};narrativeBlueprint?:string;mission?:Mission;objective?:string;layout?:MissionLayout;suppressEnding?:boolean;chapter?:{index:number;total:number};outcome?:'contrast'|'all_finish'|'comeback';title:string;hook:string;moral:string;arena:Arena;weather:WeatherKind;weatherCues?:{at:number;kind:WeatherKind;transition:number;wind:number}[];accent:'gold'|'red'|'ice';duration:number;lanes:Lane[];beats:Beat[];id:string;seed:number;source:string;createdAt:string;fingerprint:string;world?:World;material?:Surface;shots?:Shot[];events?:StoryEvent[];sceneDesign?:{style:'ridges'|'arcade'|'terraces'|'industrial'|'street';palette:'amber'|'teal'|'moonlight';lanterns:number};soundCues?:{at:number;kind:'whoosh'|'impact'|'chime'|'click'|'creak'|'splash';volume:number}[];motionCues?:{at:number;duration:number;lane:number;motion:MotionName}[];assetRequests?:{query:string;kind:'model'|'texture'}[];assetSurfaces?:Record<string,string>;assetModels?:string[];assetWarnings?:string[];props?:string[]}
export interface Sound{id:number;name:string;author:string;license:string;url:string;preview:string;localUrl?:string}
export interface Music{id:string;name:string;url:string;duration:number;source:string;kind:string;license:string}
export interface Prop{id:string;name:string;url:string;source:string;license:string;x:number;y:number;scale:number}
export interface Metrics{averageFps:number;slowFrames:number;frames:number;elapsed:number;p95FrameMs:number}
export interface ExportResult{id:string;status:string;url?:string;poster?:string;rawUrl?:string;error?:string;warning?:string;title?:string;duration?:number;fps?:string;metrics?:Metrics}
