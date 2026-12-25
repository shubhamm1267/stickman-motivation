import {TaskProgramStage,programPose} from './task-program';
import {programDuration} from './task-program-core.mjs';
import {ActivityProps} from './activity-props';
import {isActivity,activityColumns,activityFrame,defaultChallenge} from './activities';
import {actingAt} from './director-performance';
import {pullupPose,climbingPose,groundedRecovery} from './contact-poses';
import {WeatherEffects} from './weather';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {StoryObject} from './story-objects';
import {PracticalEffects} from './practicals';
import {MotionLibrary,MotionName,blendMotion,motionTravelTime} from './motion-library';
import {CharacterRig} from './rig';
import {ParticleField,LiquidSurface,BurstKind} from './effects';
import {Story,Surface} from './types';
import {random,laneState,clamp} from './timing';
import {actorEvent,defaultWorld,groundHeight,miningStroke,quitBlend,smooth,mix} from './motion';

const accents={gold:'#eab76b',red:'#ff455e',ice:'#a2dcf1'};
const propIDs:Record<string,string>={boulder:'boulder_01',crate:'wooden_crate_01',barrel:'wine_barrel_01',stump:'tree_stump_01',lantern:'wooden_lantern_01',mossrock:'rock_moss_set_01'};
const surfaceColor:Record<Surface,string>={rock:'#9c8060',sand:'#bfa373',ice:'#7b9daa',basalt:'#433732',wood:'#847058'};
export class CutawayWall{
 mesh:T.Mesh;front=-1.1;private hit=-1;private rng:()=>number;
 constructor(private scene:T.Scene,private floor:number,private material:T.MeshStandardMaterial,seed:number){this.rng=random(seed);this.mesh=new T.Mesh(new T.BufferGeometry(),material);this.mesh.position.z=-.22;this.mesh.receiveShadow=true;scene.add(this.mesh);this.carve(0,0);}
 carve(hit:number,progress:number){if(hit===this.hit)return;this.hit=hit;this.front=-1.1+clamp(progress)*4.35;const shape=new T.Shape();shape.moveTo(4.25,this.floor-.03);shape.lineTo(4.25,this.floor+1.95);shape.lineTo(this.front+.07,this.floor+1.95);for(let i=11;i>=0;i--){const y=this.floor+i/12*1.95;const jag=Math.sin(i*7.1+hit*.9)*.07+Math.sin(i*2.8)*.035;shape.lineTo(this.front+jag,y);}shape.closePath();const geometry=new T.ExtrudeGeometry(shape,{depth:.3,bevelEnabled:false,curveSegments:1});const position=geometry.attributes['position'],uv=geometry.attributes['uv'];for(let j=0;j<position.count;j++)uv.setXY(j,position.getX(j)*.55,(position.getY(j)-this.floor)*.55);uv.needsUpdate=true;this.mesh.geometry.dispose();this.mesh.geometry=geometry;}
}
export interface WorldLane{
 program?:TaskProgramStage;activity?:ActivityProps;object?:StoryObject;figure:CharacterRig;floor:number;baseX:number;scale:number;wall?:CutawayWall;liquid?:LiquidSurface;gems?:T.Group;dropped?:T.Group;planks:T.Mesh[];lastHit:number;lastStep:number;lastSand:number;lastEvent:number;lastDrop:boolean;rootX:number;rootY:number;
}
export class WorldStage{
 private seas:LiquidSurface[]=[];private practicals:PracticalEffects;private motions?:MotionLibrary;lanes:WorldLane[]=[];particles:ParticleField;warnings:string[]=[];private rng:()=>number;private materials=new Map<string,T.MeshStandardMaterial>();private lineMaterials=new Map<string,T.LineBasicMaterial>();private ownedTextures:T.Texture[]=[];private loadedModels:T.Object3D[]=[];private environment?:T.Texture;private lastT=0;private world:string;private surface:Surface;private weather:WeatherEffects;private usedEvents=new Set<number>();
 constructor(readonly scene:T.Scene,readonly story:Story,readonly useSkinnedMesh=false){
  this.rng=random(story.seed);this.world=defaultWorld(story);this.surface=story.material||(this.world==='desert'?'sand':this.world==='glacier'?'ice':this.world==='volcano'?'basalt':story.arena==='bridge'?'wood':'rock');
  scene.background=new T.Color('#172530');scene.fog=new T.FogExp2('#172530',.009);
  scene.add(new T.HemisphereLight('#b8cadd','#59636a',1.0));const moon=new T.DirectionalLight('#d3e3f3',1.6);moon.position.set(-3,7,5);moon.castShadow=true;moon.shadow.mapSize.set(1024,1024);moon.shadow.camera.left=-7;moon.shadow.camera.right=7;moon.shadow.camera.top=8;moon.shadow.camera.bottom=-8;moon.shadow.bias=-.001;scene.add(moon);
  const warm=new T.PointLight(this.world==='volcano'?'#ff5010':'#e5ad65',this.world==='volcano'?14:3,16,2);warm.position.set(3,-.5,2);scene.add(warm);
  this.particles=new ParticleField(scene);this.practicals=new PracticalEffects(scene,story);
  const metal=this.mat('metal','#505a64',.34,.8),earth=this.mat(this.world==='forest'?'earth':this.surface,this.world==='forest'?'#48544a':surfaceColor[this.surface],.95),wood=this.mat('wood','#796346',.85),dark=this.mat('back','#293a46',1);
  const columns=story.arena==='pullups'||story.arena==='climb'||activityColumns(story.arena);
  story.lanes.forEach((lane,i)=>{
   const floor=columns?-4.8:story.lanes.length===4?2.85-i*2.65:story.lanes.length===2?1.35-i*3.4:2.2-i*2.85,baseX=columns?(i-(story.lanes.length-1)/2)*2.8:-3.05,scale=columns?1.45:isActivity(story.arena)||story.arena==='program'?1:story.lanes.length===2?1.10:.93;
   const figure=new CharacterRig('#f4f2e9',story.characterDesign,story.toolStyle);figure.group.scale.setScalar(scale);scene.add(figure.group);
   const row:WorldLane={figure,floor,baseX,scale,planks:[],lastHit:0,lastStep:0,lastSand:-10,lastEvent:-1,lastDrop:false,rootX:baseX,rootY:floor};this.lanes.push(row);
   if(columns){
    if(activityColumns(story.arena)){this.box(baseX,floor-.08,-.3,2.8,.13,2.5,earth);}
    else if(story.arena==='pullups'){this.box(baseX,1,0,2.65,.055,.075,metal);this.box(baseX-1.3,-1.9,-.1,.05,5.8,.07,metal);this.box(baseX+1.3,-1.9,-.1,.05,5.8,.07,metal);}
    else{this.box(baseX,-1.75,-.3,2.25,6.1,.25,earth);const rope=new T.Mesh(new T.CylinderGeometry(.035,.035,6.2,12),this.mat('climbing-rope','#bd9b68',.95));rope.position.set(baseX,-1.8,.25);scene.add(rope);for(let j=0;j<9;j++){const hold=new T.Mesh(new T.DodecahedronGeometry(.10),this.mat('hold','#ada797',.8));hold.position.set(baseX+(j%2?-.35:.35),-4.4+j*.59,.3);scene.add(hold);}if(story.props?.includes('flag'))this.flag(baseX,1.3,accents[story.accent]);}
    this.box(baseX,floor-.08,-.3,2.8,.13,2.5,earth);this.lamp(baseX-1.1,.2,-1.3,i);
   }else{
    this.box(0,floor+1,-1.35,8.5,2.13,.08,dark);
    if(story.arena==='mining'){
     row.wall=new CutawayWall(scene,floor,earth,story.seed+i);this.box(0,floor-.08,-.3,8.5,.13,1.7,earth);this.line([[-4.25,floor+2.05,.05],[-4.25,floor-.02,.05],[4.25,floor-.02,.05],[4.25,floor+2.05,.05]],'#444a4d',.3);
     const jewel=new T.Group(),gemMat=new T.MeshStandardMaterial({color:'#c6edfa',metalness:.55,roughness:.10,emissive:'#72bed8',emissiveIntensity:.6,transparent:true,opacity:.25});
     for(let j=0;j<11;j++){const gem=new T.Mesh(new T.OctahedronGeometry(.09+this.rng()*.05),gemMat);gem.position.set(3.25+this.rng()*.58,floor+.25+this.rng()*1.22,.14);gem.rotation.set(.4,this.rng()*2,.2);jewel.add(gem);}scene.add(jewel);row.gems=jewel;this.lamp(-3.9,floor+1.7,-.35,i);
    }else if(['river','lava','bridge'].includes(story.arena)){
     row.liquid=new LiquidSurface(scene,floor,story.arena==='lava');this.box(-3.7,floor-.08,-.2,1.25,.18,2,earth);this.box(3.65,floor-.08,-.2,1.35,.18,2,earth);
     if(story.arena==='bridge'){
      const plankCount=story.layout?.obstacleCount||20;for(let j=0;j<plankCount;j++){const x=-3.05+j*6.08/(plankCount-1),y=floor-.06-Math.sin(j/(plankCount-1)*Math.PI)*.075;row.planks.push(this.box(x,y,.04,6.08/plankCount*.87,.08,.75,wood));}
      for(const z of [-.24,.40]){const points=[];for(let j=0;j<=20;j++){const x=-3.25+j*.325,y=floor+.64-Math.sin(j/20*Math.PI)*.14;points.push([x,y,z]);if(j%2===0)this.line([[x,y,z],[x,floor-.05,z]],'#78694e',.7);}this.line(points,'#9f8866',.8);}
     }else{
      const stone=new T.DodecahedronGeometry(1,0);const stoneCount=story.layout?.obstacleCount||16;for(let j=0;j<stoneCount;j++){const x=-3.15+j*6.3/(stoneCount-1),m=new T.Mesh(stone,earth);m.position.set(x,floor-.08,-.1);m.scale.set(.27,.13+this.rng()*.035,.38);scene.add(m);}
     }
     if(story.props?.includes('flag'))this.flag(3.8,floor+.05,accents[story.accent]);
    }else{
     if(story.arena==='rowing'){this.box(-4.0,floor-.1,-.2,.5,.2,1.5,earth);this.box(4.0,floor-.1,-.2,.5,.2,1.5,earth);}
     else if(story.arena==='dunes'){const s=new T.Shape();s.moveTo(-4.25,floor-.24);for(let j=0;j<=64;j++){const x=-4.25+j/64*8.5;s.lineTo(x,floor+groundHeight('dunes',x,story.layout?.terrainRelief));}s.lineTo(4.25,floor-.3);s.closePath();const terrain=new T.Mesh(new T.ExtrudeGeometry(s,{depth:1.5,bevelEnabled:false}),earth);terrain.position.z=-1.1;scene.add(terrain);}
     else{this.box(0,floor-.06,-.1,8.5,.12,1.7,earth);for(let j=0;j<13;j++)this.box(-4+j*.65,floor+.006,.6,.27,.01,.02,this.mat('line','#797b70',.9));}
     if(story.props?.includes('flag'))this.flag(3.8,floor+.08,accents[story.accent]);
    }
    if(story.arena!=='mining'&&(this.world!=='volcano'||story.events?.some(e=>e.lane===i&&['light_on','light_off','flicker'].includes(e.kind))))this.lamp(-2.75,floor+2,-.15,i);
    this.backdrop(floor);
    if(['cart','boulder','delivery'].includes(story.arena)){row.object=new StoryObject(story,i,story.arena==='boulder'?earth:wood);scene.add(row.object.group);}
    if(['delivery','sprint','dunes'].includes(story.arena))this.door(3.65,floor);
    this.architecture(floor,i);
   }
   if(story.arena==='program'&&story.taskProgram){row.program=new TaskProgramStage(story.taskProgram);row.program.group.position.set(0,floor,.35);scene.add(row.program.group);}
   if(isActivity(story.arena)){row.activity=new ActivityProps(story.arena);row.activity.group.scale.setScalar(scale);row.activity.group.position.set(story.arena==='balancebeam'?0:columns?baseX:0,floor,.35);scene.add(row.activity.group);if(story.arena==='rowing')row.liquid=new LiquidSurface(scene,floor-.08);}
  });
  this.lanes.forEach((lane,i)=>{if(this.world==='volcano'||story.props?.some(p=>p==='campfire'||p==='torch')||story.events?.some(e=>e.lane===i&&['ignite','extinguish'].includes(e.kind))){const x=columns?lane.baseX+.9:-3.8;this.practicals.fire(i,x,lane.floor,.3);this.box(x,lane.floor+.025,.05,.45,.06,.24,wood);}});
  this.weather=new WeatherEffects(scene,story,this.rng);
 }
 private mat(key:string,color:string,roughness=.8,metalness=0){let m=this.materials.get(key);if(!m){m=new T.MeshStandardMaterial({color,roughness,metalness});this.materials.set(key,m);}return m;}
 private box(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material){const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);mesh.receiveShadow=true;this.scene.add(mesh);return mesh;}
 private line(points:number[][],color:string,opacity=1){const geo=new T.BufferGeometry().setFromPoints(points.map(p=>new T.Vector3(p[0],p[1],p[2])));const key=`${color}-${opacity}`;let mat=this.lineMaterials.get(key);if(!mat){mat=new T.LineBasicMaterial({color,transparent:true,opacity});this.lineMaterials.set(key,mat);}const line=new T.Line(geo,mat);this.scene.add(line);return line;}
 private lamp(x:number,y:number,z:number,lane:number){this.box(x,y-.15,z,.025,.35,.025,this.mat('pole','#303a40',.5,.5));this.box(x+.07,y+.025,z,.18,.035,.12,this.mat('lampshade','#534735',.7,.4));this.practicals.lamp(lane,x+.07,y,z,this.lanes[lane]?.floor??y-2);}
 private flag(x:number,y:number,color:string){this.box(x,y+.42,0,.018,.84,.018,this.mat('flagpole','#92958f',.6,.4));const flag=new T.Mesh(new T.PlaneGeometry(.24,.16),new T.MeshBasicMaterial({color,side:T.DoubleSide}));flag.position.set(x+.12,y+.76,.02);this.scene.add(flag);}
 private door(x:number,floor:number){const frame=this.mat('doorframe','#6d6b61',.6);this.box(x-.38,floor+.8,-.3,.05,1.6,.12,frame);this.box(x+.38,floor+.8,-.3,.05,1.6,.12,frame);this.box(x,floor+1.6,-.3,.8,.05,.12,frame);this.box(x,floor+.8,-.5,.73,1.55,.04,new T.MeshBasicMaterial({color:'#e8c78a'}));}
 private architecture(floor:number,lane:number){const design=this.story.sceneDesign,style=design?.style||'ridges',palette=design?.palette||'amber';const material=this.mat('architecture',palette==='teal'?'#183033':palette==='moonlight'?'#202c40':'#30271b',1);
  if(style==='arcade')for(let j=0;j<3;j++){const x=-2.7+j*2.7;this.box(x-.6,floor+.65,-1.1,.1,1.3,.12,material);this.box(x+.6,floor+.65,-1.1,.1,1.3,.12,material);const arch=new T.Mesh(new T.TorusGeometry(.6,.055,5,14,Math.PI),material);arch.position.set(x,floor+1.3,-1.1);this.scene.add(arch);}
  if(style==='terraces')for(let j=0;j<7;j++)this.box(-3.8+j*1.2,floor+.1+j%3*.15,-1.15,1.1,.2+j%3*.3,.15,material);
  if(style==='industrial'||this.world==='workshop'){for(let j=0;j<5;j++){const x=-4+j*2;this.box(x,floor+.95,-1,.05,1.9,.06,material);this.line([[x,floor,-1],[x+1.9,floor+1.9,-1]],'#344047',.6);}this.box(0,floor+1.9,-1,8.5,.06,.08,material);}
  if(style==='street'||this.world==='city')for(let j=0;j<5;j++){const x=-3.6+j*1.8;this.box(x,floor+.9,-1.15,1.65,1.8,.08,material);this.box(x+.2,floor+1.1,-1.05,.37,.62,.03,new T.MeshBasicMaterial({color:palette==='teal'?'#8cbaa9':'#c68a44'}));}
  const count=design?.lanterns||1;for(let i=1;i<count;i++)this.lamp(-2.75+i*2.4,floor+2,-.15,lane);
 }
 private backdrop(floor:number){
  if(this.world==='coast'){const sea=new LiquidSurface(this.scene,floor+.8);sea.mesh.position.z=-1.15;sea.mesh.scale.y=1.45;this.seas.push(sea);this.line([[-4.2,floor+.76,-1.2],[4.2,floor+.76,-1.2]],'#36545d',.35);}
  if(this.world==='cavern'){const rock=this.mat('cave','#202725',1);this.box(0,floor+2,-1.1,8.5,.16,.2,rock);for(let j=0;j<11;j++){const length=.15+this.rng()*.4,spike=new T.Mesh(new T.ConeGeometry(.11+this.rng()*.13,length,5),rock);spike.rotation.z=Math.PI;spike.position.set(-4+j*.8,floor+1.92-length/2,-1.05);this.scene.add(spike);}}
  if(this.world==='forest'){for(let j=0;j<8;j++){const x=-4+j*1.1;this.box(x,floor+.8,-1.05,.035,1.6,.04,this.mat('trunk','#202b2a',1));const tree=new T.Mesh(new T.ConeGeometry(.36,1.2,7),this.mat('pine','#111f20',1));tree.position.set(x,floor+1.25,-1.1);this.scene.add(tree);}}
  if(['quarry','glacier','desert','volcano','ruins'].includes(this.world)){const shape=new T.Shape();shape.moveTo(-4.3,floor);for(let j=0;j<24;j++)shape.lineTo(-4.3+j*.38,floor+.2+this.rng()*.48);shape.lineTo(4.4,floor);shape.closePath();const hill=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshBasicMaterial({color:this.world==='volcano'?'#2b1512':this.world==='glacier'?'#16242a':'#1a1b1c'}));hill.position.z=-1.12;this.scene.add(hill);}
 }
 async loadAssets(){
  try{this.motions=await MotionLibrary.load(this.story.lanes.flatMap(l=>l.captureId?[l.captureId]:[]));if(this.useSkinnedMesh){const rig=await new GLTFLoader().loadAsync('/assets/motions/rigged-stickman.glb');this.loadedModels.push(rig.scene);for(const lane of this.lanes)lane.figure.setSkin(rig.scene,rig.animations);}}catch(e){if(this.story.arena==='practice')throw e;this.warnings.push('CC0 motion library unavailable; procedural IK used');}
  try{const native=await fetch('/assets/particles.json');if(native.ok)this.particles.setBank((await native.json()).particles);}catch{}
  const response=await fetch('/assets/manifest.json');if(!response.ok){this.warnings.push('Poly Haven asset manifest missing');return;}const manifest=await response.json(),loader=new T.TextureLoader();
  const surfaces=new Set([this.surface,this.world==='forest'?'earth':this.surface,'wood']);
  await Promise.all(manifest.assets.filter((a:any)=>a.role==='hdri'||((!this.story.assetSurfaces?.[a.surface==='snow'?'ice':a.surface]||this.story.assetSurfaces[a.surface==='snow'?'ice':a.surface]===a.id)&&surfaces.has(a.surface==='snow'?'ice':a.surface)&&this.materials.has(a.surface==='snow'?'ice':a.surface))).map(async(a:any)=>{
   try{if(a.role==='hdri'){this.environment=await new RGBELoader().loadAsync(a.localUrl);this.environment.mapping=T.EquirectangularReflectionMapping;this.scene.environment=this.environment;this.scene.environmentIntensity=.45;return;}const tex=await loader.loadAsync(a.localUrl);this.ownedTextures.push(tex);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(1.2,1.2);tex.anisotropy=8;const mat=this.materials.get(a.surface==='snow'?'ice':a.surface)!;if(a.role==='diffuse'){tex.colorSpace=T.SRGBColorSpace;mat.map=tex;}else if(a.role==='normal'){mat.normalMap=tex;mat.normalScale.set(.45,.45);}else if(a.role==='roughness')mat.roughnessMap=tex;mat.needsUpdate=true;}catch{this.warnings.push(`Could not load ${a.id} ${a.role}`);}
  }));
  const requested=[...(this.story.assetModels||[]),...(this.story.props||(['forest','river'].includes(this.world)?['stump','mossrock']:['boulder','crate'])).map(p=>propIDs[p]).filter(Boolean)].filter((id,i,all)=>all.indexOf(id)===i).slice(0,4);
  let propVertices=0;
  for(const [slot,id] of requested.entries()){const item=manifest.assets.find((a:any)=>a.role==='model'&&a.id===id);if(!item)continue;try{const gltf=await new GLTFLoader().loadAsync(item.localUrl);this.loadedModels.push(gltf.scene);let vertices=0;gltf.scene.traverse(o=>{const m=o as T.Mesh;if(m.isMesh)vertices+=m.geometry.attributes['position']?.count||0;});if(vertices>22000||propVertices+vertices>26000){this.warnings.push(`Skipped heavy prop: ${id} (${vertices} vertices)`);continue;}propVertices+=vertices;const bounds=new T.Box3().setFromObject(gltf.scene),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());for(let i=0;i<this.lanes.length;i++){const model=gltf.scene.clone(true),height=(.43+(i%2)*.16)*(this.story.layout?.propScale||1),scale=Math.min(height/Math.max(.001,size.y),1.15/Math.max(.001,size.x,size.z));model.scale.setScalar(scale);const lane=this.lanes[i];model.position.set((this.story.arena==='pullups'||this.story.arena==='climb'?lane.baseX+(slot%2?1:-1):(slot%2?3.8:-3.8)+(slot>1?(slot%2?-.55:.55):0))-center.x*scale,lane.floor-bounds.min.y*scale,-.65-center.z*scale);model.traverse(o=>{if((o as T.Mesh).isMesh)(o as T.Mesh).receiveShadow=true;});this.scene.add(model);}}catch{this.warnings.push(`3D prop unavailable: ${id}`);}}
  this.batchStaticScenery();
 }
 private batchStaticScenery(){
  const moving=new Set<T.Object3D>(this.practicals.dynamic);for(const [index,lane]of this.lanes.entries()){lane.figure.group.traverse(o=>moving.add(o));lane.object?.group.traverse(o=>moving.add(o));lane.gems?.traverse(o=>moving.add(o));if(lane.wall)moving.add(lane.wall.mesh);if(lane.liquid)moving.add(lane.liquid.mesh);if(this.story.events?.some(e=>e.lane===index&&e.kind==='collapse'))lane.planks.forEach((p,j)=>{if(Math.abs(j-Math.floor(lane.planks.length/2))<=1)moving.add(p);});}
  this.scene.updateMatrixWorld(true);const groups=new Map<T.Material,T.Mesh[]>();
  this.scene.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh||(m as T.InstancedMesh).isInstancedMesh||moving.has(o)||Array.isArray(m.material)||!(m.material instanceof T.MeshStandardMaterial||m.material instanceof T.MeshBasicMaterial))return;const group=groups.get(m.material)||[];group.push(m);groups.set(m.material,group);});
  for(const [material,meshes]of groups){if(meshes.length<3)continue;const parts=meshes.map(m=>{const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(m.matrixWorld);for(const key of Object.keys(g.attributes))if(!['position','normal','uv'].includes(key))g.deleteAttribute(key);if(!g.attributes['normal'])g.computeVertexNormals();if(!g.attributes['uv'])g.setAttribute('uv',new T.BufferAttribute(new Float32Array(g.attributes['position'].count*2),2));return g;});const merged=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());if(!merged)continue;const batch=new T.Mesh(merged,material);batch.receiveShadow=true;this.scene.add(batch);meshes.forEach(m=>m.removeFromParent());}
  // Rope segments share materials but are independent lines. Batch them into one draw per material.
  const lines=new Map<T.Material,T.Line[]>();this.scene.traverse(o=>{if(o.type!=='Line')return;const l=o as T.Line;if(Array.isArray(l.material))return;const group=lines.get(l.material)||[];group.push(l);lines.set(l.material,group);});
  for(const [material,items]of lines){if(items.length<3)continue;const vertices:number[]=[];for(const l of items){const p=l.geometry.attributes['position'];for(let j=1;j<p.count;j++){const a=new T.Vector3().fromBufferAttribute(p,j-1).applyMatrix4(l.matrixWorld),b=new T.Vector3().fromBufferAttribute(p,j).applyMatrix4(l.matrixWorld);vertices.push(a.x,a.y,a.z,b.x,b.y,b.z);}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));this.scene.add(new T.LineSegments(g,material));items.forEach(l=>l.removeFromParent());}
 }
 update(t:number,emit:boolean,onImpact?:(lane:number,strength:number)=>void){
  if(t<this.lastT){this.particles.clear();this.usedEvents.clear();for(const l of this.lanes){l.lastHit=0;l.lastStep=0;l.lastSand=-10;l.lastDrop=false;}}this.lastT=t;
  const safeCues=this.story.motionCues?.filter(c=>['walk','jog','sprint','crouch','jump','getup','carry','dodge','hit'].includes(c.motion));
  const story=this.story,columns=['pullups','climb'].includes(story.arena)||activityColumns(story.arena);
  this.lanes.forEach((lane,i)=>{
   const config=story.lanes[i],state=laneState(config,t,story.duration),stroke=miningStroke(state.cycle),event=actorEvent(story,i,t),quit=quitBlend(config,t,story.duration);let x=lane.baseX,y=lane.floor,rest=state.restAmount;
   let progress=clamp(state.progress);
   const repair=story.arena==='cart'?story.events?.find(e=>e.lane===i&&e.kind==='repair'):undefined;const repairAge=repair?t-repair.at:-1;if(repair&&repairAge>=0){const delayed=laneState(config,Math.max(repair.at,t-1.1),story.duration);progress=clamp(delayed.progress+Math.max(0,repairAge-1.1)*.018);if(repairAge<1.1)rest=1;}
   const travel=motionTravelTime(safeCues,i,t);if(!['mining','pullups','cart','boulder'].includes(story.arena)&&travel.total)progress=laneState(config,travel.time,Math.max(5,story.duration-travel.total)).progress;
   if(story.arena==='mining'){
    const hit=stroke.hit,expected=Math.max(1,(story.duration-4)*config.cadence);const carved=clamp(hit/expected*config.effort),step=4.35/expected*config.effort,front=-1.1+carved*4.35;
    const advance=smooth((stroke.phase-.70)/.25);x=front-.68*lane.scale-(hit>0?step*(1-advance):0);lane.wall!.carve(hit,carved);lane.wall!.mesh.position.x=Math.sin(t*87)*stroke.impact*.025*config.effort;
    if(hit>lane.lastHit&&state.active){const rate=config.cadence*(config.trait==='obsession'?1-.3*clamp(t/story.duration):1),lastTime=t-Math.max(0,state.cycle-(hit-1+.62))/Math.max(.2,rate);if(emit)onImpact?.(i,config.effort);this.particles.emit(this.surface==='sand'?'sand':this.surface==='ice'?'ice':'rock',front-.07,lane.floor+1.25,.3,lane.floor+.015,lastTime,story.seed+hit*731+i*43,config.effort);this.particles.emit('dust',front-.08,lane.floor+1.3,.25,lane.floor,lastTime,story.seed+hit*53+i,.5);lane.lastHit=hit;}
    if(this.surface==='sand'&&state.active&&stroke.phase>.60&&stroke.phase<.90&&t-lane.lastSand>.11){lane.lastSand=t;this.particles.emit('sand',front-.05,lane.floor+1.8,.22,lane.floor,t,story.seed+Math.floor(t*20)+i,1);}
    if(lane.gems)lane.gems.children.forEach((gem,j)=>{gem.rotation.y=t*.3+j;const mat=(gem as T.Mesh).material as T.MeshStandardMaterial;mat.opacity=carved>.87?1:.24;});
    if(quit>.5){const elapsed=Math.max(0,t-((story.duration-3)*config.quitAt)-.6);x-=Math.min(2.2,elapsed*.25);}
   }else if(story.arena==='pullups'){
    const hang=1-1.98*lane.scale,age=Math.max(0,t-(story.duration-3)*config.quitAt);rest=state.restAmount;y=quit>0?Math.max(lane.floor,hang-.5*9.8*age*age):hang;
   }else if(story.arena==='climb'){y=lane.floor+progress*3.8;}
   else if(story.arena==='practice'||story.arena==='program'||isActivity(story.arena)){x=columns?lane.baseX:0;}
   else{x=-3.05+progress*(['cart','boulder'].includes(story.arena)?5.3:6.35);y+=groundHeight(story.arena,x,story.layout?.terrainRelief);if(story.arena==='lava')y+=Math.max(0,Math.sin(state.phase))*0.12;}
   const activity=isActivity(story.arena)?activityFrame(story.arena,state.cycle,progress,t,story.challenge||defaultChallenge):undefined;
   if(activity){x=story.arena==='balancebeam'||story.arena==='rowing'?-2.9+activity.travel:x;y+=activity.rise*lane.scale;if(lane.activity){if(story.arena==='rowing')lane.activity.group.position.x=x;lane.activity.update(activity);}}
   const program=lane.program?.update(Math.min(progress*1.18,t/Math.max(1,story.duration-5))*programDuration(story.taskProgram!));if(program)x=program.rootX;
   lane.rootX=x;lane.rootY=y;lane.figure.group.position.set(x,y,.35);
   const walkingAway=story.arena==='mining'&&quit>.5;
   const cue=['mining','pullups','climb','cart','boulder'].includes(story.arena)?undefined:safeCues?.find(c=>c.lane===i&&t>=c.at&&t<c.at+c.duration);
   const baseMovement:MotionName=(quit>.1||rest>.1?'idle':story.arena==='sprint'?'sprint':story.arena==='climb'?'climb':story.arena==='delivery'?'carry':'walk');
   const imported=cue||walkingAway||!['mining','pullups','climb','cart','boulder'].includes(story.arena);
   const basePose=imported?this.motions?.sample(baseMovement,quit>.1||rest>.1?t*.2:walkingAway?Math.abs(x-lane.baseX)/(.75*lane.scale):(x+3.05)/((baseMovement==='sprint'?1.15:baseMovement==='carry'?.70:.80)*lane.scale),columns,quit<=.1):undefined;
   const actionPose=cue?this.motions?.sample(cue.motion,(t-cue.at)/cue.duration,columns||['wave','balance','laugh'].includes(cue.motion),false):undefined;
   const weight=cue?smooth((t-cue.at)/.18)*smooth((cue.at+cue.duration-t)/.18):0;
   let motionPose=blendMotion(basePose,actionPose,weight);
   if(activity)motionPose=activity.pose;if(program)motionPose=programPose(program);
   if(program){/* Actor and cargo are sampled from one command clock. */}
   else if(activity){/* Pose and prop contacts share one phase, including recovery pauses. */}
   else if(story.arena==='practice'&&config.captureId)motionPose=blendMotion(this.motions?.sampleCapture(config.captureId,state.cycle/Math.max(.4,config.cadence)),groundedRecovery(t,Math.max(quit,rest),true),Math.max(quit,rest));
   else if(story.arena==='pullups')motionPose=pullupPose(state.cycle,rest,quit,t);
   else if(story.arena==='climb')motionPose=climbingPose((y-lane.floor)/lane.scale,t,Math.max(quit,rest));
   else if(!walkingAway&&(quit>.01||rest>.01))motionPose=groundedRecovery(t,Math.max(quit,rest));
   if(activity&&state.active&&['deadlift','jumprope'].includes(story.arena)){const contact=Math.floor(activity.cycle-(story.arena==='jumprope'?.25:0));if(contact>lane.lastHit){if(emit)onImpact?.(i,.22);lane.lastHit=contact;}}
   if(activity&&state.active&&story.arena==='kick'){const hit=Math.floor(activity.cycle-.25)+1;if(hit>lane.lastHit){if(emit)onImpact?.(i,.4);lane.lastHit=hit;}}
   if(activity&&story.arena==='rowing'&&state.active){const stroke=Math.floor(activity.cycle);if(stroke>lane.lastStep){lane.liquid?.splash(x,t);if(emit)onImpact?.(i,.2);lane.lastStep=stroke;}}
   lane.object?.update(t,x,y,progress,state.cycle,Math.max(quit,rest));
   const acting=actingAt(story.actingCues,i,t,event.injury>.1||event.fall>.1?'surprise':quit>.1?'sad':rest>.1?'relief':state.fatigue<.65?'strain':'focus');
   lane.figure.pose({mood:acting.mood,gazeX:acting.gazeX,gazeY:acting.gazeY,faceOffset:i*.731,motionPose,arena:walkingAway?'sprint':story.arena,cycle:walkingAway?-t*.65:state.cycle,rest:walkingAway?0:rest,quit:walkingAway?0:quit,fall:event.fall,injury:event.injury,t,fatigue:state.fatigue,footHeight:offset=>groundHeight(story.arena,x+offset*lane.scale,story.layout?.terrainRelief)-groundHeight(story.arena,x,story.layout?.terrainRelief)});
   if(walkingAway)lane.figure.group.scale.x=-lane.scale;else lane.figure.group.scale.x=lane.scale*(program?.facing||1);
   if(quit>.15&&story.arena==='mining'){
    if(!lane.dropped){lane.dropped=lane.figure.tool.clone(true);this.scene.add(lane.dropped);}const age=Math.max(0,t-((story.duration-3)*config.quitAt));lane.dropped.visible=true;lane.dropped.position.set(lane.wall!.front-.25,lane.floor+Math.max(.035,.95-age*age*2.5),.5);lane.dropped.rotation.z=mix(-.7,-Math.PI/2,smooth(age/.7));lane.dropped.scale.setScalar(lane.scale);
   }else if(lane.dropped)lane.dropped.visible=false;
   const step=Math.floor(state.cycle*2);if(step>lane.lastStep&&state.active&&!columns&&!isActivity(story.arena)&&story.arena!=='program'&&story.arena!=='mining'&&story.arena!=='practice'&&!(cue&&!['walk','jog','sprint','carry','climb','jump','dodge'].includes(cue.motion))){
    const kind:BurstKind=story.arena==='river'||story.arena==='bridge'?'water':story.arena==='lava'?'ember':this.surface==='sand'?'sand':'dust';this.particles.emit(kind,x,y+.03,.4,lane.floor-.07,t,story.seed+step*97+i,.32);lane.liquid?.splash(x,t);if(emit)onImpact?.(i,.35);lane.lastStep=step;
   }
   lane.liquid?.update(t);
  });
  (story.events||[]).forEach((e,index)=>{if(t<e.at||this.usedEvents.has(index))return;this.usedEvents.add(index);const l=this.lanes[e.lane];if(!l||['light_on','light_off','flicker','ignite','extinguish','repair'].includes(e.kind))return;const kind:BurstKind=e.kind==='injury'?'blood':e.kind==='splash'?'water':e.kind==='sparks'?'ember':e.kind==='steam'?'dust':e.kind==='collapse'?'rock':this.surface==='sand'?'sand':'dust';const hand=l.figure.handWorldPosition();this.particles.emit(kind,e.kind==='injury'?hand.x:l.rootX+.1,e.kind==='injury'?hand.y:l.rootY+.08,.45,l.floor,t,story.seed+index*1223,e.strength);if(e.kind==='splash')l.liquid?.splash(l.rootX,t);});
  this.lanes.forEach((l,i)=>{l.planks.forEach((plank,j)=>{const event=(story.events||[]).find(e=>e.lane===i&&e.kind==='collapse');if(!event||t<event.at||Math.abs(j-Math.floor(l.planks.length/2))>1)return;const age=t-event.at;plank.position.y=l.floor-.08-Math.min(.9,age*age*2);plank.rotation.z=Math.sin(j)*Math.min(1.2,age);});});
  this.weather.update(t);this.seas.forEach(sea=>sea.update(t));this.particles.update(t);this.practicals.update(t);
 }
 focusPoint(index:number){const lane=this.lanes[index];return lane?new T.Vector3(lane.rootX+(this.story.arena==='mining'?.4:0),lane.rootY+.85*lane.scale,0):new T.Vector3(0,0,0);}
 dispose(){this.weather.dispose();this.lanes.forEach(l=>{l.object?.dispose();l.activity?.dispose();l.program?.dispose();});this.practicals.dispose();this.particles.dispose();this.ownedTextures.forEach(t=>t.dispose());this.environment?.dispose();for(const model of this.loadedModels)model.traverse(o=>{const m=(o as T.Mesh).material;if(m)(Array.isArray(m)?m:[m]).forEach(mat=>{for(const value of Object.values(mat))if(value instanceof T.Texture)value.dispose();});});}
}
