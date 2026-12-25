import activityCatalog from './activity-catalog.json';
import {activityColumns,isActivity,activityFrame,defaultChallenge} from './activities';
import {cameraAt} from './director-performance';
import {missionScenes,stageAt} from './mission';
import {safeSectionCrop} from './framing';
import roleCatalog from './role-catalog.json';
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {Story,Prop} from './types';
import {WorldStage} from './worlds';
import {impactShake,cameraDirection,defaultWorld,smooth,mix} from './motion';
import {clamp,currentBeat,laneScore,laneState} from './timing';

const accents={gold:'#eab76b',red:'#ff455e',ice:'#a2dcf1'};
const materials:Record<string,string>={rock:'SOLID ROCK',sand:'COMPACTED SAND',ice:'ICE WALL',basalt:'CRACKED BASALT',wood:'TIMBER'};
export class StudioEngine{
 readonly canvas:HTMLCanvasElement;readonly rootStory:Story;story:Story;warnings:string[]=[];onImpact?:(lane:number,strength:number)=>void;
 private timeline:{at:number;duration:number;story:Story;scene:T.Scene;stage:WorldStage}[]=[];private renderPass:RenderPass;private context:CanvasRenderingContext2D;private renderer:T.WebGLRenderer;private scene=new T.Scene();private camera:T.PerspectiveCamera;private composer:EffectComposer;private bloom:UnrealBloomPass;private stage:WorldStage;private sprites:T.Sprite[]=[];private disposed=false;private lastShadow=-1;private renderScale=1;
 constructor(canvas:HTMLCanvasElement,story:Story,width=720,readonly quality:'balanced'|'high'='balanced'){
  this.rootStory=story;const plans=missionScenes(story);story=plans[0].story;
  this.canvas=canvas;canvas.width=width;canvas.height=width*16/9;this.context=canvas.getContext('2d',{alpha:false})!;this.story=story;
  this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});this.renderer.setPixelRatio(1);this.renderer.setSize(canvas.width,canvas.height);this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.05;this.renderer.shadowMap.enabled=quality==='high';this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
  this.camera=new T.PerspectiveCamera(36,9/16,.1,80);this.camera.position.set(0,.25,25);this.camera.lookAt(0,.25,0);
  // Multisampling keeps thin limbs smooth; low-resolution scene rendering is no longer the default.
  const target=new T.WebGLRenderTarget(canvas.width,canvas.height,{type:T.UnsignedByteType,samples:quality==='high'?Math.min(4,this.renderer.capabilities.maxSamples):0});
  this.composer=new EffectComposer(this.renderer,target);this.renderPass=new RenderPass(this.scene,this.camera);this.composer.addPass(this.renderPass);this.bloom=new UnrealBloomPass(new T.Vector2(canvas.width,canvas.height),.10,.10,2.15);if(quality==='high')this.composer.addPass(this.bloom);this.composer.addPass(new OutputPass());this.stage=new WorldStage(this.scene,story,quality==='high');this.timeline=[{...plans[0],scene:this.scene,stage:this.stage},...plans.slice(1).map(plan=>{const scene=new T.Scene();return{...plan,scene,stage:new WorldStage(scene,plan.story,quality==='high')};})];
 }
 async loadAssets(){for(const item of this.timeline){await item.stage.loadAssets();this.warnings.push(...item.stage.warnings);await this.renderer.compileAsync(item.scene,this.camera);}}
 async warmup(){
  // Compile and measure before recording, so shader compilation cannot freeze the opening motion.
  const samples:number[]=[];
  for(const item of this.timeline)for(let i=0;i<14;i++){await new Promise<void>(r=>requestAnimationFrame(()=>r()));const before=performance.now();this.render(item.at+(i<8?i/60:Math.min(item.duration-.1,1+(i-8)*1.3)));samples.push(performance.now()-before);}
  const mean=samples.slice(4).reduce((a,b)=>a+b,0)/10;
  // Native resolution remains fixed: performance metrics report overload instead of silently blurring textures.
  this.render(0);
 }
 async setProps(props:Prop[]){for(const p of this.sprites){this.scene.remove(p);(p.material as T.SpriteMaterial).map?.dispose();p.material.dispose();}this.sprites=[];for(const p of props){const texture=await new T.TextureLoader().loadAsync(p.url);texture.colorSpace=T.SRGBColorSpace;const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,alphaTest:.02}));sprite.scale.set(p.scale*texture.image.width/texture.image.height,p.scale,1);sprite.position.set(p.x,p.y,.5);this.scene.add(sprite);this.sprites.push(sprite);}}
 render(t:number,emit=false){
  const item=this.timeline[stageAt(this.timeline,t)];if(item.stage!==this.stage){this.stage=item.stage;this.scene=item.scene;this.story=item.story;this.renderPass.scene=this.scene;this.lastShadow=-1;}t=Math.max(0,t-item.at);
  this.stage.update(t,emit,this.onImpact);
  const shot=cameraDirection(this.story,t);
  const shake=impactShake(this.story,t),travel=cameraAt(this.rootStory.cameraPath,t+item.at);this.camera.position.set(travel.x+shake.x,.25+travel.y+shake.y,travel.distance);this.camera.lookAt(shake.x,.25+shake.y,0);this.camera.rotateZ(shake.roll);this.camera.updateMatrixWorld();
  const shadow=Math.floor(t*(this.quality==='high'?30:12));if(shadow!==this.lastShadow){this.lastShadow=shadow;this.renderer.shadowMap.needsUpdate=true;}
  if(this.quality==='high')this.composer.render();else this.renderer.render(this.scene,this.camera);const c=this.context,w=this.canvas.width,h=this.canvas.height;c.globalAlpha=1;c.fillStyle='#14202a';c.fillRect(0,0,w,h);c.drawImage(this.renderer.domElement,0,0,w,h);this.sectionZoom(shot,t);c.save();c.scale(w/1080,h/1920);
  const vignette=c.createRadialGradient(540,1000,200,540,960,1120);vignette.addColorStop(0,'#00000000');vignette.addColorStop(1,'#00000060');c.fillStyle=vignette;c.fillRect(0,0,1080,1920);
  const header=c.createLinearGradient(0,0,0,350);header.addColorStop(0,'#020405fa');header.addColorStop(.75,'#020405d9');header.addColorStop(1,'#02040500');c.fillStyle=header;c.fillRect(0,0,1080,350);
  this.text(this.story.hook,540,142,49,'#eeeae2',970);this.text(this.story.title,540,208,23,accents[this.story.accent],930,2);
  if(this.story.objective)this.text((this.story.chapter?`${this.story.chapter.index}/${this.story.chapter.total} / `:'')+this.story.objective,540,252,24,'#becbd4',950);
  const columns=this.story.arena==='pullups'||this.story.arena==='climb'||activityColumns(this.story.arena),beat=currentBeat(this.story,t);
  if(columns){
   if(this.story.arena==='pullups')this.text(`DAY ${beat.day}`,540,345,96,'#eeeae2',900);
   else this.text(this.story.arena==='hang'?'HOLD STEADY':'THE NEXT HANDHOLD',540,345,60,'#eeeae2',900);
   this.story.lanes.forEach((l,i)=>{const x=540+(i-(this.story.lanes.length-1)/2)*320;this.text(l.label,x,465,32,roleCatalog[l.trait].color,300,1);this.text(this.story.arena==='pullups'?laneScore(l,this.story,t).toLocaleString():`${Math.round(laneState(l,t,this.story.duration).progress*100)}%`,x,530,58,'#eeeae3',280);});
  }else if(!columns){
   this.story.lanes.forEach((l,i)=>{const lane=this.stage.lanes[i],p=this.project(-4.05,lane.floor+2.1,0);if(p.y<330||p.y>1570)return;const y=p.y,color=roleCatalog[l.trait].color;c.fillStyle=color;c.beginPath();c.arc(72,y-3,4,0,Math.PI*2);c.fill();this.text(l.label,94,y,29,color,700,1,'left');const state=laneState(l,t,this.story.duration),status=state.quit?'STOPPED':state.resting?'REST. RETURN.':isActivity(this.story.arena)?(['hold','route'].includes(activityCatalog[this.story.arena].unit)?`${Math.round(state.progress*100)}%`:`${Math.floor(activityFrame(this.story.arena,state.cycle,state.progress,t,this.story.challenge||defaultChallenge).cycle)} / ${(this.story.challenge||defaultChallenge).target}`):this.story.arena==='practice'?'TRAINING':`${Math.round(state.progress*100)}%`;this.text(status,990,y,24,state.quit?'#727c82':'#a2adb0',260,0,'right');});
  }
  if(shot.focus>=0&&shot.weight>.45){const lane=this.stage.lanes[shot.focus];const label=columns?this.story.lanes[shot.focus].label:this.story.arena==='mining'?materials[this.story.material||'rock']:({river:'THE CURRENT',lava:'THE SAFE CROSSING',dunes:'THE LONG DUNE',bridge:'THE NEXT PLANK',sprint:'THE NEXT STEP'} as Record<string,string>)[this.story.arena];this.text(label||defaultWorld(this.story).toUpperCase(),540,297,24,accents[this.story.accent],900,2);}
  const next=this.story.beats.find(b=>b.at>beat.at)?.at||this.story.duration;const alpha=smooth((t-beat.at)/.22)*(1-smooth((t-next+.3)/.3));const line=beat.text.slice(0,Math.max(0,Math.floor((t-beat.at)*35)));
  c.globalAlpha=alpha;
  if(beat.focus>=0&&!columns&&shot.weight<.5){const lane=this.stage.lanes[beat.focus],p=this.project(lane.rootX,lane.rootY+1.93*lane.scale,.35);if(p.y>380&&p.y<1520)this.text(line,clamp(p.x,290,790),p.y-30,32,'#eeeae6',570);else this.text(line,540,1665,38,'#eeeae6',950);}
  else this.text(line,540,columns&&shot.weight<.3?720:1645,39,'#eeeae6',950);
  c.globalAlpha=1;this.corners();
  const end=this.story.suppressEnding?0:smooth((t-(this.story.duration-2.5))/.5);if(end>0){c.fillStyle=`rgba(2,4,5,${end*.98})`;c.fillRect(0,0,1080,1920);c.globalAlpha=end;this.text(this.story.title.toUpperCase(),540,805,23,accents[this.story.accent],950,3);this.wrap(this.story.moral,540,935,68,880);c.strokeStyle=accents[this.story.accent];c.lineWidth=2;c.beginPath();c.moveTo(475,1095);c.lineTo(605,1095);c.stroke();c.globalAlpha=1;}
  c.restore();
 }
 private sectionZoom(shot:{focus:number;zoom:number;weight:number},t:number){
  if(shot.focus<0||shot.zoom<=1.001)return;
  const columns=['pullups','climb'].includes(this.story.arena)||activityColumns(this.story.arena),lane=this.stage.lanes[shot.focus],w=this.canvas.width,h=this.canvas.height;
  // Each comparison lane owns its viewport. A close-up never covers another lane.
  const rect=columns?{x:(shot.focus/this.story.lanes.length)*w,y:h*.30,width:w/this.story.lanes.length,height:h*.51}:{x:0,y:Math.max(h*.18,this.project(0,lane.floor+2.04,0).y/1920*h),width:w,height:0};
  if(!columns)rect.height=Math.min(h*.84,this.project(0,lane.floor-.08,0).y/1920*h)-rect.y;
  if(rect.height<=0)return;
  const bounds=lane.figure.worldBounds();if(lane.object){lane.object.group.traverse(o=>{if((o as T.InstancedMesh).isInstancedMesh)(o as T.InstancedMesh).computeBoundingBox();});bounds.union(new T.Box3().setFromObject(lane.object.group));}if(lane.program)bounds.union(new T.Box3().setFromObject(lane.program.group));if(lane.activity)bounds.union(new T.Box3().setFromObject(lane.activity.group));if(bounds.isEmpty())return;
  const projected=[];for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){const p=this.project(x,y,z);projected.push({x:p.x/1080*w,y:p.y/1920*h});}
  const xs=projected.map(p=>p.x),ys=projected.map(p=>p.y),subject={x:Math.min(...xs),y:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)};
  const zoom=mix(1,Math.min(shot.zoom,columns?1.65:1.12),shot.weight),point=this.stage.focusPoint(shot.focus),focus=this.project(point.x,point.y,point.z);
  const crop=safeSectionCrop(rect,subject,zoom,{x:focus.x/1080*w,y:focus.y/1920*h},6*w/720);
  if(crop)this.context.drawImage(this.renderer.domElement,crop.x,crop.y,crop.width,crop.height,rect.x,rect.y,rect.width,rect.height);
 }

 private project(x:number,y:number,z:number){const v=new T.Vector3(x,y,z).project(this.camera);return{x:(v.x*.5+.5)*1080,y:(-v.y*.5+.5)*1920};}
 private text(text:string,x:number,y:number,size:number,color:string,max:number,spacing=0,align:CanvasTextAlign='center'){const c=this.context;c.font=`700 ${size}px "Studio Condensed", "Segoe UI", sans-serif`;c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.shadowColor=color;c.shadowBlur=2;if('letterSpacing'in c)(c as any).letterSpacing=`${spacing}px`;c.fillText(text,x,y,max);if('letterSpacing'in c)(c as any).letterSpacing='0px';c.shadowBlur=0;}
 private wrap(text:string,x:number,y:number,size:number,max:number){const c=this.context;c.font=`700 ${size}px "Studio Condensed",sans-serif`;const lines:string[]=[];let line='';for(const word of text.split(' ')){const next=line?`${line} ${word}`:word;if(c.measureText(next).width>max&&line){lines.push(line);line=word;}else line=next;}lines.push(line);lines.forEach((s,i)=>this.text(s,x,y+(i-(lines.length-1)/2)*size*1.15,size,'#eeeae3',max));}
 private corners(){const c=this.context;c.strokeStyle='#6a707733';c.lineWidth=1;for(const [x,y,sx,sy]of [[32,32,1,1],[1048,32,-1,1],[32,1888,1,-1],[1048,1888,-1,-1]]){c.beginPath();c.moveTo(x+sx*22,y);c.lineTo(x,y);c.lineTo(x,y+sy*22);c.stroke();}}
 dispose(){if(this.disposed)return;this.disposed=true;this.timeline.forEach(item=>item.stage.dispose());const geometry=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();this.timeline.forEach(item=>item.scene.traverse(o=>{const mesh=o as T.Mesh;if(mesh.geometry)geometry.add(mesh.geometry);if(mesh.material)(Array.isArray(mesh.material)?mesh.material:[mesh.material]).forEach(m=>{materials.add(m);for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v);});}));geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());this.composer.dispose();this.bloom.dispose();this.renderer.dispose();this.renderer.forceContextLoss();}
}
