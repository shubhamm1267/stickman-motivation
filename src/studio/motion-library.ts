export const motionNames=['walk','jog','sprint','crouch','jump','climb','sit','stand','getup','pickup','interact','dance','idle','rest','carry','dodge','hit','wave','balance','lift','punch','kick','laugh'] as const;
export type MotionName=typeof motionNames[number];
export const motionFiles:Record<MotionName,string>={walk:'Walk_forwards',jog:'Run_jog_forwards',sprint:'Run_sprint',crouch:'Walk_crouched_forwards',jump:'Jump_take_off',climb:'Move_climb_up_1_m',sit:'Action_sit_down',stand:'Action_stand_up_from_sitting',getup:'Move_get_up_from_the_ground',pickup:'Action_pick_up_from_a_table',interact:'Action_interact',dance:'Action_dance',idle:'Idle_relaxed',rest:'Idle_arms_folded_waiting',carry:'Walk_carrying',dodge:'Dodge_roll',hit:'Hit_knockback',wave:'CMU_wave',balance:'CMU_balance',lift:'CMU_lift',punch:'CMU_punch',kick:'CMU_kick',laugh:'CMU_laugh'};
interface Clip{duration:number;frames:number[][][]}
export interface MotionPose{points:number[][];clip:string;time:number;front:boolean;grounded:boolean}
export function blendMotion(base:MotionPose|undefined,action:MotionPose|undefined,weight:number){
 if(!base)return action;if(!action)return base;if(weight>=1)return action;if(weight<=0)return base;
 return{...action,clip:'blend:'+action.clip,points:action.points.map((p,j)=>p.map((v,k)=>base.points[j][k]+(v-base.points[j][k])*weight))};
}
const travelling=new Set(['walk','jog','sprint','carry','climb','jump','dodge']);
export function motionTravelTime(cues:{at:number;duration:number;lane:number;motion:MotionName}[]|undefined,lane:number,t:number){let paused=0,total=0;for(const c of cues||[]){if(c.lane!==lane||travelling.has(c.motion))continue;total+=c.duration;paused+=Math.max(0,Math.min(c.duration,t-c.at));}return{time:t-paused,paused,total};}
export class MotionLibrary{
 private constructor(readonly clips:Record<string,Clip>){}
 static async load(captureIds:string[]=[]){const r=await fetch('/assets/motions/library.json');if(!r.ok)throw Error('CC0 motion library missing');const library=await r.json();for(const file of ['cmu-library.json','user-library.json']){const extra=await fetch('/assets/motions/'+file);if(extra.ok)Object.assign(library.clips,(await extra.json()).clips);}const result=new MotionLibrary(library.clips);await Promise.all([...new Set(captureIds)].map(id=>result.loadCapture(id)));return result;}
 private captures=new Map<string,{duration:number;frames:number;quantization:number;data:Int16Array}>();
 private async loadCapture(id:string){
  if(!/^cmu:\d+_\d+$/.test(id))throw Error('Invalid capture ID');
  const base='/assets/motions/cmu/'+id.slice(4);const [meta,binary]=await Promise.all([fetch(base+'.json'),fetch(base+'.bin')]);
  if(!meta.ok||!binary.ok)throw Error('Capture missing: '+id);
  const info=await meta.json(),buffer=await binary.arrayBuffer();
  if(info.codec!=='i16le-15x3'||buffer.byteLength!==info.frames*90||info.frames<2||!(info.duration>0)||!(info.quantization>0))throw Error('Invalid capture data');
  // Explicit little-endian decode also supports hosts whose native byte order differs.
  const view=new DataView(buffer),data=new Int16Array(buffer.byteLength/2);for(let i=0;i<data.length;i++)data[i]=view.getInt16(i*2,true);
  this.captures.set(id,{...info,data});
 }
 sampleCapture(id:string,seconds:number):MotionPose|undefined{
  const c=this.captures.get(id);if(!c)return;
  const f=Math.max(0,Math.min(1,seconds/c.duration))*(c.frames-1),a=Math.floor(f),b=Math.min(a+1,c.frames-1),weight=f-a;
  const points=Array.from({length:15},(_,j)=>Array.from({length:3},(_,k)=>{const index=j*3+k;return(c.data[a*45+index]*(1-weight)+c.data[b*45+index]*weight)*c.quantization;}));
  return{points,clip:id,time:Math.min(seconds,c.duration),front:true,grounded:false};
 }
 sample(name:MotionName,phase:number,front=false,loop=true):MotionPose|undefined{
  let position=loop?((phase%1)+1)%1:Math.max(0,Math.min(.9999,phase));let file=this.clips['USER_'+name]?'USER_'+name:motionFiles[name];if(name==='jump'){file=position<.25?'Jump_take_off':position<.70?'Jump_in_the_air':'Jump_landing';position=position<.25?position/.25:position<.70?(position-.25)/.45:(position-.70)/.30;}const clip=this.clips[file];if(!clip)return;const p=position,f=p*(loop?clip.frames.length:clip.frames.length-1),a=Math.floor(f),b=loop?(a+1)%clip.frames.length:Math.min(a+1,clip.frames.length-1),blend=f-a;
  const raw=clip.frames[a].map((v,j)=>v.map((n,k)=>n+(clip.frames[b][j][k]-n)*blend)),hip=raw[0];
  // Imported humanoid skeleton drives a slim stickman. Remove root travel because the stage owns locomotion.
  const first=clip.frames[0][0],last=clip.frames[clip.frames.length-1][0],drift=Math.abs(last[1]-first[1])>.3?(last[1]-first[1])*p:0;
  const yShift=(name==='climb'?.79:Math.max(.55,Math.min(.88,hip[1]-drift-.10)))-hip[1];
  const points=raw.map(v=>front?[v[0]-hip[0],v[1]+yShift,v[2]-hip[2]]:[v[2]-hip[2],v[1]+yShift,-(v[0]-hip[0])*.45]);
  // Keep a planted foot on the floor for locomotion; never flatten jumps or climbing.
  if(['walk','jog','sprint','crouch','carry','idle','rest','wave','balance','lift','punch','kick','laugh'].includes(name)){const floor=Math.min(points[11][1],points[14][1]);for(const point of points)point[1]-=floor;}
  points[2][1]+=.08;return{points,clip:file,time:p*clip.duration,front,grounded:['walk','jog','sprint','crouch','carry','idle','rest','sit','stand','getup','wave','balance','lift','punch','kick','laugh'].includes(name)};
 }
}
