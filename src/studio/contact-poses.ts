import {solveIK,pullLift,smooth,mix,V2} from './motion';
import {MotionPose} from './motion-library';

export function joint3(root:number[],target:number[],a:number,b:number,pole:number[]){const d=target.map((v,i)=>v-root[i]),raw=Math.hypot(...d),distance=Math.min(a+b-.0001,Math.max(.0001,raw)),axis=d.map(v=>v/(raw||1)),dot=pole.reduce((sum,v,i)=>sum+v*axis[i],0),side=pole.map((v,i)=>v-dot*axis[i]),norm=Math.hypot(...side)||1,along=(a*a-b*b+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,a*a-along*along));return root.map((v,i)=>v+axis[i]*along+side[i]/norm*height);}

function pose(hip:V2,neck:V2,head:V2,hands:V2[],feet:V2[],front=true):MotionPose{
 const shoulders:V2[]=[[neck[0]-.16,neck[1]-.025],[neck[0]+.16,neck[1]-.025]],hips:V2[]=[[-.085,hip[1]],[.085,hip[1]]];
 const p=(v:V2,z=0)=>[v[0],v[1],z];
 const elbows=hands.map((v,i)=>joint3(p(shoulders[i]),p(v,-.06),.40,.40,[i?1:-1,0,0]));
 const knees=feet.map((v,i)=>joint3(p(hips[i]),p(v,-.06),.43,.43,front?[0,0,1]:[1,0,0]));
 return{clip:'contact',time:0,front,grounded:false,points:[p(hip),p(neck),p(head),p(shoulders[0]),elbows[0],p(hands[0],-.06),p(shoulders[1]),elbows[1],p(hands[1],-.06),p(hips[0]),knees[0],p(feet[0],-.06),p(hips[1]),knees[1],p(feet[1],-.06)]};
}

export function pullupPose(cycle:number,rest:number,released:number,t:number):MotionPose{
 const lift=pullLift(cycle)*.46*(1-rest),release=smooth(released/.35),breathe=Math.sin(t*2.2)*.006;
 const hip:V2=[0,mix(.73+lift,.74,release)],neck:V2=[0,mix(1.31+lift,1.30+breathe,release)],head:V2=[0,mix(1.55+lift,1.55+breathe,release)];
 const hands:V2[]=[[-.36,1.98],[.36,1.98]].map((v,i)=>[mix(v[0],i?.24:-.24,release),mix(v[1],.88,release)] as V2);
 // Knees point slightly forward together rather than splaying into a diamond.
 const feet:V2[]=[[-.10,.04+lift],[.10,.04+lift]].map(v=>[v[0],mix(v[1],0,release)] as V2);
 return pose(hip,neck,head,hands,feet);
}

export function ropeAnchor(ascent:number,offset:number,base:number){
 const step=.27,q=ascent/step+offset,n=Math.floor(q),u=q-n;
 return base+(n-1-offset)*step+step*smooth(u/.30)-ascent;
}
export function climbingPose(ascent:number,t:number,recovery=0):MotionPose{
 const sway=Math.sin(ascent*6)*.018;
 const hands:V2[]=[[-.02,ropeAnchor(ascent,0,2.08)],[.02,ropeAnchor(ascent,.5,2.08)]];
 const feet:V2[]=[[-.09,Math.max(-ascent,ropeAnchor(ascent,.5,.32))],[.09,Math.max(-ascent,ropeAnchor(ascent,0,.32))]];
 const breathe=Math.sin(t*2.1)*.006;return pose([sway,.79+breathe],[0,1.33+breathe-recovery*.035],[.025,1.57+breathe-recovery*.055],hands,feet);
}

export function groundedRecovery(t:number,amount:number,front=false):MotionPose{
 const bend=amount*(.5+.025*Math.sin(t*2));
 const result=pose([0,.79-bend*.04],[bend*.35,1.34-bend*.22],[bend*.45,1.57-bend*.24],[[-.18,.83-bend*.40],[.25,.83-bend*.40]],[[-.23,0],[.23,0]],true);
 result.front=front;result.grounded=true;return result;
}
