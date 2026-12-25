import * as T from 'three';
import {TaskProgram,ProgramFrame,programState} from './task-program-core.mjs';
import {contactSkeleton} from './activities';
import {smooth} from './motion';
import {rollingFoot} from './director-performance';
type P=[number,number,number];

export function programPose(frame:ProgramFrame){
 const walking=['walk','holdwalk','push'].includes(frame.mode),phase=frame.distance/.48*Math.PI*2;
 let hip:P=[0,.80,0],neck:P=[.06,1.377,0],hands:P[]=[[.15,.95,-.14],[.15,.95,.14]];
 const feet:P[]=[[-.16,0,-.075],[.16,0,.075]];
 if(walking){const weight=smooth(frame.phase/.10)*(1-smooth((frame.phase-.90)/.10));for(let i=0;i<2;i++){const foot=rollingFoot(frame.distance,i===1,.48).point;feet[i]=[feet[i][0]+(foot[0]-feet[i][0])*weight,foot[1]*weight,i?.075:-.075];}if(frame.mode==='walk')hands=[[.15+Math.sin(phase)*.18*weight,.95,-.14],[.15-Math.sin(phase)*.18*weight,.95,.14]];}
 if(frame.grip){
  const grip=frame.grip,weight=grip.weight??1,localX=(grip.x-frame.rootX)*frame.facing;
  const crouch=frame.mode==='push'?Math.max(0,.80-(grip.y+.14))*weight:frame.bend*.55;
  hip=[-.07*crouch,.80-crouch,0];neck=[.06+crouch*.38,hip[1]+.577,0];
  hands=hands.map((hand,i)=>[hand[0]+(localX-hand[0])*weight,hand[1]+(grip.y-hand[1])*weight,hand[2]+((i?1:-1)*grip.depth/2-hand[2])*weight] as P);
 }
 return contactSkeleton(hip,neck,hands,feet);
}
export class TaskProgramStage{
 readonly group=new T.Group();private objects=new Map<string,T.Group>();private geometry:T.BufferGeometry[]=[];private materials:T.Material[]=[];
 constructor(readonly program:TaskProgram){
  const material=(color:string,roughness=.8,metalness=0)=>{const m=new T.MeshStandardMaterial({color,roughness,metalness});this.materials.push(m);return m;};
  const wood=material('#ad8252'),stone=material('#88989d'),parcel=material('#d0aa70'),metal=material('#677d87',.35,.7),goal=material('#80cbb3');
  for(const o of program.objects){
   const group=new T.Group();this.objects.set(o.id,group);this.group.add(group);
   const g=o.shape==='stone'?new T.SphereGeometry(.5,16,10):o.shape==='barrel'?new T.CylinderGeometry(.5,.5,1,16):new T.BoxGeometry(1,1,1);this.geometry.push(g);
   const mesh=new T.Mesh(g,o.shape==='marker'?goal:o.shape==='stone'?stone:o.shape==='parcel'?parcel:wood);mesh.scale.set(o.width,o.height,o.depth);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
   if(o.shape==='barrel')for(const y of [-o.height*.30,o.height*.30]){const band=new T.TorusGeometry(o.width*.51,.012,5,18);this.geometry.push(band);const ring=new T.Mesh(band,metal);ring.rotation.x=Math.PI/2;ring.scale.y=o.depth/o.width;ring.position.y=y;group.add(ring);}
   if(o.shape==='parcel'){const tape=new T.BoxGeometry(.045,o.height+.005,o.depth+.005);this.geometry.push(tape);group.add(new T.Mesh(tape,goal));}
  }
  this.update(0);
 }
 update(time:number){const frame=programState(this.program,time);for(const [id,o]of Object.entries(frame.objects))this.objects.get(id)!.position.set(o.x,o.y,0);return frame;}
 dispose(){this.geometry.forEach(g=>g.dispose());this.materials.forEach(m=>m.dispose());this.group.removeFromParent();}
}
