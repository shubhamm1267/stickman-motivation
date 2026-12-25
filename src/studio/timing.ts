import roleCatalog from './role-catalog.json';
import {interpolate,Easing} from 'remotion';
import {Lane,Story} from './types';
export const clamp=(n:number,a=0,b=1)=>Math.min(b,Math.max(a,n));
export function random(seed:number){let a=seed>>>0;return()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
// Remotion's timing functions drive the live canvas too; frame is a clock value, never a rendered PNG.
export function fade(t:number,start:number,end:number){return interpolate(t*60,[start*60,(start+.4)*60,(end-.4)*60,end*60],[0,1,1,0],{extrapolateLeft:'clamp',extrapolateRight:'clamp',easing:Easing.inOut(Easing.quad)});}
export function laneState(l:Lane,t:number,duration:number){
 const work=Math.max(0,t),end=(duration-3)*l.quitAt;
 const profile=roleCatalog[l.trait],period=profile.restPeriod||9,pause=profile.restDuration,restClock=work%period,restStart=period-pause;
 const resting=pause>0&&restClock>restStart&&work<end;
 const restAmount=resting?Math.min(1,(restClock-restStart)/.25,(period-restClock)/.3):0;
 const quit=work>=end&&l.quitAt<1;
 const fatigue=1-clamp(work/duration)*profile.fatigue;
 const frozenWork=Math.min(work,end);const restTime=pause>0?Math.floor(frozenWork/period)*pause+Math.max(0,frozenWork%period-restStart):0;
 const activeTime=Math.max(0,Math.min(work,end)-restTime);
 const cycle=activeTime*l.cadence*profile.pace*(1-profile.fatigue*.5*clamp(activeTime/duration));
 const progress=clamp(activeTime/(duration-4)*l.effort);
 return {resting,restAmount,quit,cycle,phase:(cycle%1)*Math.PI*2,progress,fatigue,active:!resting&&!quit&&t>=0&&t<duration-2.4};
}
export function currentBeat(story:Story,t:number){return [...story.beats].reverse().find(b=>t>=b.at)||story.beats[0];}
export function laneScore(lane:Lane,story:Story,t:number){
 const stop=lane.quitAt<1?(story.duration-3)*lane.quitAt:story.duration;
 const effective=Math.min(t,stop),day=currentBeat(story,effective).day,state=laneState(lane,effective,story.duration);
 const base=day===1?0:Math.floor(day*lane.cadence*lane.effort*14);
 return Math.floor(state.cycle)+base;
}
