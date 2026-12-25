import activityCatalog from './activity-catalog.json';
import {isActivity} from './activities';
import {rollingFoot} from './director-performance';
import {hitEnvelope} from './action-envelope';
import {clamp,laneState} from './timing';
import {Lane,Story,StoryEvent} from './types';
export const smooth=(x:number)=>{const s=clamp(x);return s*s*(3-2*s);};
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export type V2=[number,number];
// Equal-length IK with a fixed bend side; limb length stays constant at every pose.
export function solveIK(root:V2,target:V2,a:number,b:number,bend=1):V2{
 const dx=target[0]-root[0],dy=target[1]-root[1],raw=Math.hypot(dx,dy),d=Math.min(a+b-.0001,Math.max(Math.abs(a-b)+.0001,raw));
 const ux=raw?dx/raw:0,uy=raw?dy/raw:1,along=(a*a-b*b+d*d)/(2*d),height=Math.sqrt(Math.max(0,a*a-along*along));
 return[root[0]+ux*along-uy*height*bend,root[1]+uy*along+ux*height*bend];
}
export function miningStroke(cycle:number){
 const p=((cycle%1)+1)%1;let swing;
 if(p<.40)swing=.10-.35*Math.sin(p/.40*Math.PI);
 else if(p<.62)swing=.10+.90*Math.pow((p-.40)/.22,2.5);
 else if(p<.69)swing=1-.08*Math.sin((p-.62)/.07*Math.PI);
 else swing=.92*(1-smooth((p-.69)/.31));
 return{phase:p,angle:mix(.88,-1.32,swing),lean:mix(-.12,.18,swing),impact:smooth((p-.60)/.025)*(1-smooth((p-.66)/.08)),hit:Math.max(0,Math.floor(cycle-.62)+1),swing};
}
export function runningFoot(phase:number,other=false,stride=.64):V2{
 return rollingFoot(phase*stride,other,stride).point;
}
export function pullLift(cycle:number){const p=((cycle%1)+1)%1;return p<.32?smooth(p/.32):p<.43?1:1-smooth((p-.43)/.53);}
export function eventEnvelope(event:StoryEvent,t:number){const age=t-event.at;if(age<0)return 0;const length=event.kind==='injury'?2.4:event.kind==='collapse'?3:1.8;return smooth(age/.22)*(1-smooth((age-length*.55)/(length*.45)));}
export function actorEvent(story:Story,lane:number,t:number){let fall=0,injury=0,recovery=0;for(const e of story.events||[]){if(e.lane!==lane)continue;const amount=eventEnvelope(e,t)*e.strength;if(e.kind==='fall'||e.kind==='stumble')fall=Math.max(fall,amount);if(e.kind==='injury')injury=Math.max(injury,amount);if(e.kind==='recover')recovery=Math.max(recovery,amount);}return{fall,injury,recovery};}
export function quitBlend(lane:Lane,t:number,duration:number){const at=(duration-3)*lane.quitAt;return lane.quitAt<1?smooth((t-at)/.8):0;}
export function defaultWorld(story:Story){return story.world||(isActivity(story.arena)?activityCatalog[story.arena].worlds[0] as import('./types').World:({program:'workshop',mining:'quarry',pullups:'nightgym',sprint:'forest',river:'river',lava:'volcano',dunes:'desert',climb:'glacier',bridge:'river',cart:'workshop',boulder:'quarry',delivery:'city',practice:'nightgym'} as const)[story.arena]);}
export function groundHeight(arena:string,x:number,relief=1){return arena==='dunes'?relief*(.15+.18*Math.sin(x*.85)+.10*Math.sin(x*1.9)):arena==='climb'?0:0;}
export function cameraDirection(story:Story,t:number){
 let focus=-1,zoom=1,weight=0;
 const shots=story.shots||story.beats.filter(b=>b.focus>=0&&b.at>3).slice(0,3).map(b=>({at:b.at+.3,duration:2.8,focus:b.focus,zoom:1.7,kind:'push' as const}));
 for(const shot of shots){if(shot.focus<0||shot.kind==='wide')continue;const local=t-shot.at;if(local<0||local>shot.duration)continue;const w=smooth(local/.65)*(1-smooth((local-shot.duration+.7)/.7));if(w>weight){weight=w;focus=shot.focus;zoom=mix(1,clamp(shot.zoom,1,2.25),w);}}
 if(t>story.duration-3.5){zoom=1;weight=0;focus=-1;}
 return{focus,zoom,weight};
}
export function progressFor(lane:Lane,t:number,duration:number){const state=laneState(lane,t,duration);return{...state,hit:miningStroke(state.cycle).hit};}

// Short deterministic impulses; quiet scenes have exactly zero shake.
export function impactShake(story:Story,t:number){let energy=0;for(const e of story.events||[]){if(!['collapse','fall','stumble','breakthrough','impact'].includes(e.kind))continue;const age=t-e.at;if(age>=0&&age<.55)energy+=e.strength*hitEnvelope(age,.55);}
 if(story.arena==='mining')for(const l of story.lanes){const state=laneState(l,t,story.duration),stroke=miningStroke(state.cycle),age=(stroke.phase-.62)/l.cadence;if(state.active&&age>=0&&age<.16)energy+=l.effort*.35*Math.exp(-age*18);}
 energy=Math.min(1,energy);return{x:Math.sin(t*97)*energy*.075,y:Math.sin(t*131+.7)*energy*.045,roll:Math.sin(t*83)*energy*.002};}
