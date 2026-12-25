// Adapted from doorlessai/stickman-video-director (MIT), pinned in
// tools/director-reference/PROVENANCE.json. B6 spherical ink/blink and B-mode kf/seg.
export const moods=['calm','focus','strain','doubt','surprise','relief','smile','angry','sad','determined'] as const;
export type Mood=typeof moods[number];
export interface ActingCue{at:number;duration:number;lane:number;mood:Mood;gazeX:number;gazeY:number;intensity:number}
export interface CameraKey{at:number;x:number;y:number;distance:number}
const sat=(v:number)=>Math.max(0,Math.min(1,v));
export const ease=(v:number)=>{const p=sat(v);return p*p*(3-2*p);};
// B-mode kf/seg interpolation, restricted to data tracks instead of generated executable code.
export function cameraAt(keys:CameraKey[]|undefined,t:number):CameraKey{
 if(!keys?.length)return{at:t,x:0,y:0,distance:25};
 if(t<=keys[0].at)return keys[0];
 for(let i=1;i<keys.length;i++)if(t<keys[i].at){const a=keys[i-1],b=keys[i],w=ease((t-a.at)/(b.at-a.at));return{at:t,x:a.x+(b.x-a.x)*w,y:a.y+(b.y-a.y)*w,distance:a.distance+(b.distance-a.distance)*w};}
 return keys[keys.length-1];
}
export function blink(t:number,offset=0){const p=((t+offset)%4.37+4.37)%4.37;return ease((p-3.91)/.048)*(1-ease((p-4.021)/.049));}
export function actingAt(cues:ActingCue[]|undefined,lane:number,t:number,base:Mood='focus'){
 let mood=base,weight=0,gazeX=.55,gazeY=0;
 for(const c of cues||[]){if(c.lane!==lane||t<c.at||t>c.at+c.duration)continue;const w=ease((t-c.at)/.22)*ease((c.at+c.duration-t)/.28)*c.intensity;if(w>weight){mood=c.mood;weight=w;gazeX=.55+(c.gazeX-.55)*w;gazeY=c.gazeY*w;}}
 return{mood:weight>.25?mood:base,weight,gazeX,gazeY};
}
/** Project pen coordinates onto the face sphere, as B6's Expression.xy does. */
export function facePoint(x:number,y:number,depth=.012):[number,number,number]{
 const radius=1+depth,z=Math.sqrt(Math.max(.001,1-x*x-y*y));return[x*radius,y*radius,z*radius];
}
/** Heel/toe pivot and swing, adapted from the B10 window study. Units are metres. */
export function rollingFoot(distance:number,other=false,stride=.64):{point:[number,number];angle:number}{
 const p=((distance/stride+(other?.5:0))%1+1)%1;
 let x:number,y=0,angle=0;
 if(p<.58){x=stride/2-stride*p/.58;angle=p<.10?-.18*(1-ease(p/.10)):p>.48?.32*ease((p-.48)/.10):0;}
 else{const q=(p-.58)/.42;x=-stride/2+stride*ease(q);y=Math.sin(Math.PI*q)**2*.18+.025*Math.sin(Math.PI*q);angle=.32+(-.18-.32)*ease(q);}
 // The sole rolls around its grounded heel or toe rather than sinking through the floor.
 const pivot=angle>0?.065:-.035;
 return{point:[x+pivot-pivot*Math.cos(angle),y+Math.abs(pivot*Math.sin(angle))],angle};
}
