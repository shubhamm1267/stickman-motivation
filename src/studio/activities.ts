import catalog from './activity-catalog.json';
import {joint3} from './contact-poses';
import {MotionPose} from './motion-library';
import {smooth} from './motion';
import {ropeAnchor} from './contact-poses';

export type Activity=keyof typeof catalog;
export interface Challenge{target:number;tempo:number;amplitude:number;variant:'controlled'|'paused'|'endurance'}
export const defaultChallenge:Challenge={target:10,tempo:1,amplitude:1,variant:'controlled'};
export const isActivity=(value:string):value is Activity=>Object.hasOwn(catalog,value);
export const activityColumns=(value:string)=>value==='wallclimb';
type P=[number,number,number];
const vec=(x:number,y:number,z=0):P=>[x,y,z];

/** Pelvis/shoulder offsets follow the torso, and all four limbs use the same IK solver. */
export function contactSkeleton(hip:P,neck:P,hands:P[],feet:P[],front=false):MotionPose{
 const length=Math.hypot(neck[0]-hip[0],neck[1]-hip[1])||1;
 const side:P=front?vec((neck[1]-hip[1])/length,-(neck[0]-hip[0])/length):vec(0,0,1);
 const offset=(p:P,s:number):P=>p.map((v,i)=>v+side[i]*s) as P;
 const shoulders=[offset(neck,-.14),offset(neck,.14)],hips=[offset(hip,-.075),offset(hip,.075)];
 const head=vec(neck[0]+(neck[0]-hip[0])/length*.24,neck[1]+(neck[1]-hip[1])/length*.24,neck[2]);
 const elbows=hands.map((p,i)=>joint3(shoulders[i],p,.40,.40,front?[i?1:-1,0,1]:[1,0,.35]));
 const knees=feet.map((p,i)=>joint3(hips[i],p,.43,.43,front?[0,0,1]:[1,0,.35]));
 return{clip:'activity-contact',time:0,front,grounded:false,points:[hip,neck,head,shoulders[0],elbows[0],hands[0],shoulders[1],elbows[1],hands[1],hips[0],knees[0],feet[0],hips[1],knees[1],feet[1]]};
}
export interface ActivityFrame{pose:MotionPose;cycle:number;travel:number;rise:number;impact:number;ropeAngle:number}
export function activityFrame(activity:Activity,cycle:number,progress:number,t:number,challenge:Challenge=defaultChallenge):ActivityFrame{
 const c=Math.max(0,Math.min(challenge.target,cycle*challenge.target/28*challenge.tempo)),p=c%1;
 // Slow lowering, controlled drive and an optional pause are continuous across loop boundaries.
 const u=challenge.variant==='paused'?(p<.35?smooth(p/.35):p<.55?1:1-smooth((p-.55)/.45)):challenge.variant==='endurance'?(p<.42?smooth(p/.42):1-smooth((p-.42)/.58)):(1-Math.cos(p*Math.PI*2))/2;
 const a=challenge.amplitude,feet=[vec(-.16,0,-.07),vec(.16,0,.07)];
 let hip=vec(0,.80),neck=vec(0,1.38),hands=[vec(.15,.88,-.14),vec(.15,.88,.14)],front=false,travel=0,rise=0,impact=0;
 if(activity==='pushups'||activity==='plank'){
  const lift=activity==='plank'?1:u*a;hip=vec(-.20,.31+.18*lift);neck=vec(.35,.31+.29*lift);
  hands=[vec(.52,0,-.16),vec(.52,0,.16)];feet[0]=vec(-.88,0,-.08);feet[1]=vec(-.88,0,.08);
 }else if(activity==='dips'){
  front=true;hip=vec(0,.58+.26*u*a);neck=vec(0,1.16+.26*u*a);
  hands=[vec(-.32,1.15),vec(.32,1.15)];feet[0]=vec(-.10,.03+.26*u*a,.14);feet[1]=vec(.10,.03+.26*u*a,.14);
 }else if(activity==='deadlift'){
  hip=vec(-.14,.49+.30*u*a);const angle=.62*(1-u*a);neck=vec(hip[0]+Math.sin(angle)*.58,hip[1]+Math.cos(angle)*.58);
  hands=[vec(.32,.20+.64*u*a,-.14),vec(.32,.20+.64*u*a,.14)];
 }else if(activity==='overheadpress'){
  front=true;hands=[vec(-.25,1.35+.64*u*a),vec(.25,1.35+.64*u*a)];
 }else if(activity==='squats'||activity==='lunges'){
  const lower=u*a*(activity==='squats'?.32:.25);hip=vec(-.12,.80-lower);neck=vec(.05,hip[1]+.555);
  hands=[vec(.48,neck[1]-.12,-.14),vec(.48,neck[1]-.12,.14)];
  if(activity==='lunges'){hip[1]=.70-lower;neck[1]=hip[1]+.555;hands=hands.map(p=>vec(p[0],neck[1]-.12,p[2]));feet[0]=vec(-.43,0,-.07);feet[1]=vec(.31,0,.07);}
 }else if(activity==='rowing'){
  const angle=-.25+.45*u*a;hip=vec(0,.37);neck=vec(Math.sin(angle)*.58,.37+Math.cos(angle)*.58);
  hands=[vec(.48-.32*u*a,.70,-.19),vec(.48-.32*u*a,.70,.19)];feet[0]=vec(.59,.20,-.08);feet[1]=vec(.59,.20,.08);travel=progress*5.8;
 }else if(activity==='cycling'){
  hip=vec(-.08,.78);neck=vec(.24,1.26);hands=[vec(.64,1.0,-.12),vec(.64,1.0,.12)];
  for(let i=0;i<2;i++){const q=c*Math.PI*2+i*Math.PI;feet[i]=vec(.12+Math.cos(q)*.18,.36+Math.sin(q)*.18,i?.08:-.08);}
 }else if(activity==='jumprope'){
  front=true;const hop=Math.pow(Math.max(0,Math.cos(c*Math.PI*2)),2)*.18*a;
  hip[1]+=hop;neck[1]+=hop;hands=[vec(-.38,.87+hop),vec(.38,.87+hop)];feet[0]=vec(-.10,hop);feet[1]=vec(.10,hop);
 }else if(activity==='hang'){
  front=true;hip=vec(Math.sin(t*1.3)*.014,.73);neck=vec(0,1.31);hands=[vec(-.36,1.98),vec(.36,1.98)];feet[0]=vec(-.10,.04);feet[1]=vec(.10,.04);
 }else if(activity==='wallclimb'){
  front=true;rise=progress*2.2;const ascent=rise;
  hands=[vec(-.30,ropeAnchor(ascent,0,1.98)),vec(.30,ropeAnchor(ascent,.5,1.98))];
  feet[0]=vec(-.12,Math.max(-ascent,ropeAnchor(ascent,.5,.32)));feet[1]=vec(.12,Math.max(-ascent,ropeAnchor(ascent,0,.32)));
 }else if(activity==='balancebeam'){
  front=true;travel=progress*5.8;rise=.14;const q=travel/.48;
  for(let i=0;i<2;i++){const f=(q+i*.5)%1;feet[i]=vec(f<.6?.15-.30*f/.6:-.15+.30*smooth((f-.6)/.4),f>.6?Math.sin((f-.6)/.4*Math.PI)*.10:0,i?.035:-.035);}
  hip[0]=Math.sin(q*Math.PI*2)*.015;neck[0]=hip[0];hands=[vec(-.65,1.19+Math.sin(t*1.7)*.025),vec(.65,1.19-Math.sin(t*1.7)*.025)];
 }else if(activity==='dance'){
  front=true;const q=c*Math.PI*2,shift=Math.sin(q)*.12;hip=vec(shift,.79+.025*Math.cos(q*2));neck=vec(shift*.7,hip[1]+.58);
  feet[0]=vec(-.21+Math.max(0,Math.sin(q))*.12,Math.max(0,-Math.sin(q))*.07);feet[1]=vec(.21-Math.max(0,-Math.sin(q))*.12,Math.max(0,Math.sin(q))*.07);
  hands=[vec(-.35-.18*u,1.15+.20*u),vec(.35+.18*u,1.35-.20*u)];
 }else if(activity==='kick'){
  const strike=p<.25?smooth(p/.25):p<.42?1:p<.75?1-smooth((p-.42)/.33):0;
  feet[0]=vec(-.12,0,-.07);feet[1]=vec(.15+.51*strike,.85*strike,.07);hands=[vec(.24,1.20,-.14),vec(.34,1.27,.14)];impact=p>=.25&&p<.42?Math.sin((p-.25)/.17*Math.PI):0;
 }else if(activity==='stepups'){
  const phase=p<.45?smooth(p/.45):p<.58?1:1-smooth((p-.58)/.42);
  hip=vec(.12*phase,.80+.20*phase);neck=vec(hip[0]+.04,hip[1]+.578);
  feet[0]=vec(.35,.20,-.07);feet[1]=vec(-.21+.48*phase,.20*phase,.07);hands=[vec(.16,1.04,-.14),vec(.28,1.05,.14)];
 }
 return{pose:contactSkeleton(hip,neck,hands,feet,front),cycle:c,travel,rise,impact,ropeAngle:c*Math.PI*2};
}
