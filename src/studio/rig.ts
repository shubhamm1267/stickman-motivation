import {DirectorFace} from './director-face';
import {Mood,rollingFoot} from './director-performance';
import * as T from 'three';
import {miningStroke,pullLift,runningFoot,solveIK,mix,smooth,V2} from './motion';
import {clamp} from './timing';
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js';
import {MotionPose} from './motion-library';
const axis=new T.Vector3(0,1,0),a3=new T.Vector3(),b3=new T.Vector3(),direction=new T.Vector3();
const tube=new T.CylinderGeometry(1,1,1,12),ball=new T.SphereGeometry(1,18,12);
export interface PoseOptions{arena:string;cycle:number;rest:number;quit:number;fall:number;injury:number;t:number;fatigue:number;motionPose?:MotionPose;footHeight?:(x:number)=>number;mood?:Mood;gazeX?:number;gazeY?:number;faceOffset?:number}
export class CharacterRig{
 readonly group=new T.Group();readonly tool=new T.Group();readonly toolTip=new T.Vector3();
 private skin?:T.Group;private skinModel?:T.Object3D;private skinMixer?:T.AnimationMixer;private skinActions=new Map<string,T.AnimationAction>();private skinClip='';private skinPelvis?:T.Object3D;private skinFeet:T.Object3D[]=[];private limbs:T.InstancedMesh;private joints:T.InstancedMesh;private transform=new T.Object3D();private head:T.Mesh;private wristMark:T.Mesh;private white:T.MeshBasicMaterial;
 private face?:DirectorFace;private shirt?:T.Mesh;private shoes?:T.InstancedMesh;
 constructor(color='#f4f2e9',readonly design:{style:'studio'|'line';shirt:string}={style:'studio',shirt:'#648b96'},toolStyle:'pickaxe'|'hammer'='pickaxe'){
  this.white=new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(1.6),toneMapped:false});
  this.limbs=new T.InstancedMesh(tube,this.white,15);this.joints=new T.InstancedMesh(ball,this.white,15);this.limbs.instanceMatrix.setUsage(T.DynamicDrawUsage);this.joints.instanceMatrix.setUsage(T.DynamicDrawUsage);this.limbs.frustumCulled=this.joints.frustumCulled=false;this.group.add(this.limbs,this.joints);
  this.head=new T.Mesh(ball,this.white);this.head.scale.setScalar(.145);this.group.add(this.head);
  if(design.style==='studio'){this.face=new DirectorFace();this.head.add(this.face.group);this.head.scale.setScalar(.18);this.shirt=new T.Mesh(ball,new T.MeshStandardMaterial({color:design.shirt,roughness:.92}));this.group.add(this.shirt);this.shoes=new T.InstancedMesh(ball,this.white,2);this.shoes.frustumCulled=false;this.group.add(this.shoes);}
  const handle=new T.Mesh(new T.CylinderGeometry(.021,.026,.92,10),new T.MeshStandardMaterial({color:'#8c6240',roughness:.8}));handle.position.y=.12;this.tool.add(handle);
  const headPath=new T.CatmullRomCurve3([new T.Vector3(-.38,.49,0),new T.Vector3(-.22,.58,0),new T.Vector3(0,.61,0),new T.Vector3(.2,.56,0),new T.Vector3(.38,.42,0)]);
  const pickHead=new T.Mesh(toolStyle==='hammer'?new T.BoxGeometry(.58,.18,.18):new T.TubeGeometry(headPath,18,.023,8,false),new T.MeshStandardMaterial({color:'#d3dce0',metalness:.9,roughness:.27}));if(toolStyle==='hammer')pickHead.position.y=.53;this.tool.add(pickHead);this.group.add(this.tool);
  this.wristMark=new T.Mesh(ball,new T.MeshBasicMaterial({color:'#ad2834',transparent:true,opacity:0,depthWrite:false}));this.wristMark.scale.set(.06,.035,.045);this.group.add(this.wristMark);
 }
 setSkin(prototype:T.Object3D,clips:T.AnimationClip[]){
  this.skin=new T.Group();this.skinModel=cloneSkeleton(prototype);this.skin.add(this.skinModel);this.group.add(this.skin);this.skin.visible=false;
  this.skinModel.traverse(o=>{if((o as T.Mesh).isMesh){(o as T.Mesh).material=this.white;(o as T.Mesh).frustumCulled=false;}});
  this.skinMixer=new T.AnimationMixer(this.skinModel);for(const clip of clips){const action=this.skinMixer.clipAction(clip);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;this.skinActions.set(clip.name,action);}
  this.skinPelvis=this.skinModel.getObjectByName('pelvis');this.skinFeet=['foot_l','foot_r'].map(n=>this.skinModel!.getObjectByName(n)!);
 }
 worldBounds(){
  this.group.updateWorldMatrix(true,true);const bounds=new T.Box3();
  this.group.traverseVisible(o=>{const mesh=o as T.Mesh;if(!mesh.isMesh)return;
   if((mesh as T.InstancedMesh).isInstancedMesh){const instanced=mesh as T.InstancedMesh;instanced.computeBoundingBox();if(instanced.boundingBox)bounds.union(instanced.boundingBox.clone().applyMatrix4(mesh.matrixWorld));}
   else if((mesh as T.SkinnedMesh).isSkinnedMesh){const skin=mesh as T.SkinnedMesh;skin.computeBoundingBox();if(skin.boundingBox)bounds.union(skin.boundingBox.clone().applyMatrix4(mesh.matrixWorld));}
   else{if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();if(mesh.geometry.boundingBox)bounds.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld));}
  });return bounds;
 }
 handWorldPosition(){this.group.updateWorldMatrix(true,true);return this.wristMark.getWorldPosition(new T.Vector3());}
 private importedPose(pose:MotionPose){
  this.wristMark.position.fromArray(pose.points[8]);
  if(this.design.style==='line'&&this.skin&&this.skinModel&&this.skinMixer&&this.skinPelvis&&this.skinActions.has(pose.clip)){
   this.skin.visible=true;if(this.shirt)this.shirt.visible=false;if(this.shoes)this.shoes.visible=false;this.limbs.visible=this.joints.visible=this.head.visible=false;this.tool.visible=false;(this.wristMark.material as T.MeshBasicMaterial).opacity=0;this.group.rotation.z=0;
   if(this.skinClip!==pose.clip){this.skinMixer.stopAllAction();this.skinActions.get(pose.clip)!.reset().play();this.skinClip=pose.clip;}
   const action=this.skinActions.get(pose.clip)!;action.enabled=true;action.paused=false;this.skinMixer.setTime(pose.time);this.skin.rotation.y=pose.front?0:Math.PI/2;this.skinModel.position.set(0,0,0);this.group.updateMatrixWorld(true);
   const pelvis=this.skinModel.worldToLocal(this.skinPelvis.getWorldPosition(new T.Vector3()));
   const floor=Math.min(...this.skinFeet.map(f=>this.skinModel!.worldToLocal(f.getWorldPosition(new T.Vector3())).y));
   this.skinModel.position.set(-pelvis.x,pose.grounded?-floor:pose.points[0][1]-pelvis.y,-pelvis.z);return;
  }
  if(this.skin)this.skin.visible=false;this.limbs.visible=this.joints.visible=this.head.visible=true;

  this.group.rotation.z=0;this.tool.visible=false;(this.wristMark.material as T.MeshBasicMaterial).opacity=0;
  const points=pose.points,edges=[[0,1],[1,2],[1,3],[3,4],[4,5],[1,6],[6,7],[7,8],[0,9],[9,10],[10,11],[0,12],[12,13],[13,14]];
  this.limbs.count=this.joints.count=edges.length;
  edges.forEach(([a,b],i)=>{a3.fromArray(points[a]);b3.fromArray(points[b]);direction.subVectors(b3,a3);const length=direction.length(),m=this.transform;m.position.copy(a3).add(b3).multiplyScalar(.5);m.quaternion.setFromUnitVectors(axis,direction.multiplyScalar(1/Math.max(.0001,length)));m.scale.set(i===0?.035:.029,length,i===0?.035:.029);m.updateMatrix();this.limbs.setMatrixAt(i,m.matrix);m.position.copy(a3);m.quaternion.identity();m.scale.setScalar(.031);m.updateMatrix();this.joints.setMatrixAt(i,m.matrix);});
  this.head.position.fromArray(points[2]);this.limbs.instanceMatrix.needsUpdate=true;this.joints.instanceMatrix.needsUpdate=true;
 }
 private bone(i:number,a:V2,b:V2,r=.036,z=0){const m=this.transform;a3.set(a[0],a[1],z);b3.set(b[0],b[1],z);direction.subVectors(b3,a3);const length=direction.length();m.position.copy(a3).add(b3).multiplyScalar(.5);m.quaternion.setFromUnitVectors(axis,direction.multiplyScalar(1/Math.max(.0001,length)));m.scale.set(r,length,r);m.updateMatrix();this.limbs.setMatrixAt(i,m.matrix);m.position.copy(a3);m.quaternion.identity();m.scale.setScalar(.039);m.updateMatrix();this.joints.setMatrixAt(i,m.matrix);}
 private dress(hip:number[],neck:number[],feet:number[][],t:number,phase:number,rollFeet=true){
  if(!this.shirt||!this.shoes)return;this.shirt.visible=this.shoes.visible=true;
  a3.fromArray([hip[0],hip[1],hip[2]||0]);b3.fromArray([neck[0],neck[1],neck[2]||0]);direction.subVectors(b3,a3);this.shirt.position.copy(a3).lerp(b3,.53);this.shirt.quaternion.setFromUnitVectors(axis,direction.clone().normalize());this.shirt.scale.set(.105,direction.length()*.43,.08);
  feet.forEach((p,i)=>{const m=this.transform;m.position.set(p[0]+.025,p[1]+.012,p[2]||0);m.rotation.set(0,0,rollFeet?rollingFoot(phase*.64,i===1).angle:0);m.scale.set(.09,.026,.045);m.updateMatrix();this.shoes!.setMatrixAt(i,m.matrix);});this.shoes.instanceMatrix.needsUpdate=true;
 }
 pose(o:PoseOptions){
  const mood=o.mood||(o.injury>.1||o.fall>.1?'surprise':o.quit>.1?'sad':o.rest>.1?'relief':o.fatigue<.65?'strain':'focus');this.face?.update(o.t,mood,o.gazeX??.55,o.gazeY??0,1,o.faceOffset||0);

  if(o.motionPose&&(o.arena==='pullups'||o.arena==='climb'||o.fall<.01&&o.injury<.01)){this.importedPose(o.motionPose);const p=o.motionPose.points;if(this.design.style==='studio')this.dress(p[0],p[1],[p[11],p[14]],o.t,o.cycle,o.motionPose.clip!=='activity-contact');(this.wristMark.material as T.MeshBasicMaterial).opacity=o.injury*.85;return;}
  if(this.skin)this.skin.visible=false;this.limbs.visible=this.joints.visible=this.head.visible=true;
  this.limbs.count=this.joints.count=10;
  const phase=((o.cycle%1)+1)%1,strike=miningStroke(o.cycle);let hip:V2=[0,.77],neck:V2=[.04,1.36],head:V2=[.06,1.58],left:V2=[-.2,1.02],right:V2=[.28,1.05],lf:V2=[-.28,0],rf:V2=[.28,0];
  this.group.rotation.z=0;this.tool.visible=o.arena==='mining'&&o.quit<.4&&o.rest<.6;
  if(o.arena==='mining'){
   const lean=strike.lean;hip=[lean*.28,.75-.07*strike.swing];neck=[lean,1.34-.06*strike.swing];head=[lean+.015,1.58-.06*strike.swing];
   this.tool.position.set(.12+strike.swing*.1,1.35,.07);this.tool.rotation.z=strike.angle;
   const grip=(y:number):V2=>[this.tool.position.x-Math.sin(strike.angle)*y,this.tool.position.y+Math.cos(strike.angle)*y];left=grip(-.24);right=grip(-.04);
   // Tip comes from the same tool transform as the actual geometry.
   this.toolTip.set(.26,.53,.07).applyAxisAngle(new T.Vector3(0,0,1),strike.angle).add(this.tool.position);
   const step=smooth((phase-.73)/.22);lf=[-.3+.025*step,Math.sin(step*Math.PI)*.035];rf=[.3,0];
  }else if(o.arena==='cart'||o.arena==='boulder'){
   lf=runningFoot(phase,false,.45);rf=runningFoot(phase,true,.45);hip=[-.10,.72];neck=[.19,1.22];head=[.23,1.44];left=[o.arena==='cart'?.40:.49,.83];right=[o.arena==='cart'?.43:.51,.97];
  }else if(o.arena==='pullups'){
   const lift=pullLift(o.cycle)*.48;hip=[Math.sin(o.t*1.4)*.018,.72+lift];neck=[0,1.31+lift];head=[0,1.55+lift];left=[-.36,1.98];right=[.36,1.98];lf=[.08,.04+lift];rf=[-.06,.04+lift];
  }else if(o.arena==='climb'){
   const s=Math.sin(phase*Math.PI*2);hip=[.03,.79];neck=[.02,1.33];head=[.02,1.57];left=[-.27,1.50+.17*s];right=[.27,1.50-.17*s];lf=[-.18,.08+Math.max(0,s)*.28];rf=[.20,.08+Math.max(0,-s)*.28];
  }else{
   lf=runningFoot(phase,false,o.arena==='lava'?.52:.65);rf=runningFoot(phase,true,o.arena==='lava'?.52:.65);
   const bounce=Math.sin(phase*Math.PI*4)*.018;hip=[0,.76+bounce];neck=[o.arena==='sprint'?.17:.08,1.34+bounce];head=[neck[0]+.025,1.57+bounce];
   const arm=Math.sin(phase*Math.PI*2);left=[-.1-arm*.24,.84+arm*.13];right=[.14+arm*.24,.87-arm*.13];
   if(o.footHeight){lf[1]+=o.footHeight(lf[0]);rf[1]+=o.footHeight(rf[0]);}
  }
  const stop=clamp(Math.max(o.rest,o.quit));
  if(stop>0){const breathe=Math.sin(o.t*3)*.012;const seated=false;const restingHip:V2=[0,seated?.35:.68];hip=[mix(hip[0],restingHip[0],stop),mix(hip[1],restingHip[1],stop)];neck=[mix(neck[0],.14,stop),mix(neck[1],seated?.9:1.23+breathe,stop)];head=[mix(head[0],.21,stop),mix(head[1],seated?1.1:1.46+breathe,stop)];left=[mix(left[0],-.21,stop),mix(left[1],seated?.40:.75,stop)];right=[mix(right[0],.27,stop),mix(right[1],seated?.40:.76,stop)];lf=[mix(lf[0],-.42,stop),mix(lf[1],0,stop)];rf=[mix(rf[0],.42,stop),mix(rf[1],0,stop)];}
  if(o.fall>0){this.group.rotation.z=-o.fall*.82;hip[1]-=o.fall*.3;neck[0]+=.25*o.fall;left=[-.32,1.26];right=[.5,1.22];this.tool.visible=false;}
  const le=solveIK(neck,left,.40,.40,-1),re=solveIK(neck,right,.40,.40,['cart','boulder'].includes(o.arena)?-1:1);
  const lk=solveIK(hip,lf,.43,.43,1),rk=solveIK(hip,rf,.43,.43,-1);
  this.dress(hip,neck,[lf,rf],o.t,o.cycle);this.head.position.set(head[0],head[1],.035);this.bone(0,hip,neck,.041);this.bone(1,neck,le,.035,-.025);this.bone(2,le,left,.035,-.025);this.bone(3,neck,re,.035,.035);this.bone(4,re,right,.035,.035);this.bone(5,hip,lk,.037,-.025);this.bone(6,lk,lf,.035,-.025);this.bone(7,hip,rk,.037,.025);this.bone(8,rk,rf,.035,.025);
  this.bone(9,neck,[head[0],head[1]-.10],.025);
  this.limbs.instanceMatrix.needsUpdate=true;this.joints.instanceMatrix.needsUpdate=true;this.wristMark.position.set(right[0],right[1],.09);(this.wristMark.material as T.MeshBasicMaterial).opacity=o.injury*.75;
 }
}
