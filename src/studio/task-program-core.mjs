// A data-only action language. Never evaluates generated JavaScript or shell commands.
export const PROGRAM_COUNT=50000;
export const programWorlds=['quarry','desert','glacier','forest','ruins','nightgym','city','workshop','coast','cavern'];
const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=n=>{n=clamp(n);return n*n*(3-2*n);};
const mix=(a,b,u)=>a+(b-a)*u;
const round=n=>Math.round(n*10000)/10000;
const cloneObjects=p=>Object.fromEntries(p.objects.map(o=>[o.id,{...o}]));
export function programDuration(program){return program.steps.reduce((n,s)=>n+s.duration,0);}

/** Seekable simulation: object and actor states are reconstructed from commands, never accumulated per frame. */
export function programState(program,time){
 const objects=cloneObjects(program);let rootX=program.startX,facing=program.facing,held=null,clock=0,distance=0;
 let frame={rootX,facing,objects,held,mode:'idle',bend:0,phase:0,stepIndex:0,distance,grip:null,complete:false};
 for(let index=0;index<program.steps.length;index++){
  const step=program.steps[index],age=time-clock,u=smooth(age/step.duration),done=age>=step.duration;
  if(age<0)break;
  const object=objects[step.object],startX=rootX;let mode='idle',bend=0,grip=null;
  if(step.kind==='walk'||step.kind==='carry'){
   if(step.kind==='walk'&&step.toX!==rootX)facing=Math.sign(step.toX-rootX);
   rootX=mix(rootX,step.toX,u);distance+=Math.abs(rootX-startX);mode=held?'holdwalk':'walk';
   if(held){const o=objects[held];o.x=rootX+facing*(o.width/2+.4);o.y=.95;grip={x:o.x-facing*(o.width/2-.04),y:o.y,depth:o.depth};}
  }else if(step.kind==='lift'){
   const lift=smooth((age/step.duration-.25)/.60);object.y=mix(object.y,.95,lift);mode='contact';bend=(1-lift)*smooth(age/step.duration/.20);
   const reach=smooth(age/step.duration/.20);grip={x:object.x-facing*(object.width/2-.04),y:object.y,depth:object.depth,weight:reach};
   if(done)held=object.id;
  }else if(step.kind==='place'){
   const lower=smooth(age/step.duration/.65);object.y=mix(object.y,object.height/2,lower);mode='contact';bend=lower*(1-smooth((age/step.duration-.75)/.25));
   const release=smooth((age/step.duration-.75)/.25);grip={x:object.x-facing*(object.width/2-.04),y:object.y,depth:object.depth,weight:1-release};
   if(done){held=null;grip=null;mode='idle';}
  }else if(step.kind==='push'||step.kind==='pull'){
   const direction=Math.sign(step.toX-object.x);facing=step.kind==='pull'?-direction:direction;
   object.x=mix(object.x,step.toX,smooth((age/step.duration-.10)/.80));rootX=object.x-facing*(object.width/2+.4);distance+=Math.abs(rootX-startX);mode='push';bend=1;
   grip={x:object.x-facing*object.width/2,y:object.height*.65,depth:object.depth,weight:smooth(age/step.duration/.10)*(1-smooth((age/step.duration-.90)/.10))};
  }else if(held){const o=objects[held];mode='contact';grip={x:o.x-facing*(o.width/2-.04),y:o.y,depth:o.depth};}
  frame={rootX,facing,objects,held,mode,bend,phase:clamp(age/step.duration),stepIndex:index,distance,grip,complete:false};
  if(!done)return frame;
  clock+=step.duration;
 }
 return {...frame,mode:held?'contact':'idle',bend:0,complete:time>=clock};
}

/** Validate preconditions before recording, including reach, transport ownership and floor-object collisions. */
export function validateProgram(p,duration=32){
 const errors=[];
 if(!p||p.version!==1||!Number.isFinite(p.startX)||![-1,1].includes(p.facing)||!Array.isArray(p.objects)||!Array.isArray(p.steps))return['Invalid task program structure'];
 if(p.objects.length<1||p.objects.length>8||p.steps.length<2||p.steps.length>16)return['Use 1-8 props and 2-16 commands'];
 const ids=new Set();
 for(const o of p.objects){if(!/^[a-z][a-z0-9_-]{0,23}$/.test(o.id)||ids.has(o.id))errors.push('Object IDs must be unique');ids.add(o.id);
  if(!['crate','barrel','stone','parcel','beam','marker'].includes(o.shape)||![o.x,o.y,o.width,o.height,o.depth].every(Number.isFinite)||o.width<.15||o.width>1.2||o.height<(o.shape==='marker'?.03:.08)||o.height>1||o.depth<.12||o.depth>.7||Math.abs(o.x)+o.width/2>3.95||Math.abs(o.y-o.height/2)>.001)errors.push('Props must fit the scene and start supported on the floor');
 }
 const length=programDuration(p);if(length>duration-3||length<duration-7)errors.push('Commands must fill the film except the closing card and a short result hold');
 if(Math.abs(p.startX)>3.6)errors.push('Actor starts outside the scene');
 let clock=0;
 for(const [index,step]of p.steps.entries()){
  if(!['walk','lift','carry','place','push','pull','wait'].includes(step.kind)||!Number.isFinite(step.duration)||step.duration<.8||step.duration>20){errors.push('Invalid command or duration');continue;}
  const before=programState({...p,steps:p.steps.slice(0,index)},clock),object=before.objects[step.object];
  const needsObject=['lift','place','push','pull'].includes(step.kind);
  if(needsObject&&(!object||object.shape==='marker')){return ['Interaction refers to a missing or decorative object'];}
  if(['walk','carry','push','pull'].includes(step.kind)&&(!Number.isFinite(step.toX)||Math.abs(step.toX)>3.4))errors.push('Travel needs a bounded destination');
  if(step.kind==='carry'&&!before.held)errors.push('Lift an object before carrying it');
  if(step.kind==='walk'&&before.held)errors.push('Use carry while holding cargo');
  if(step.kind==='lift'&&before.held)errors.push('Put down the held cargo before lifting another object');
  if(step.kind==='place'&&before.held!==step.object)errors.push('Place only the held object');
  if(['lift','push','pull'].includes(step.kind)&&object){
   let face=before.facing;
   if(step.kind==='push'||step.kind==='pull')face=(step.kind==='pull'?-1:1)*Math.sign(step.toX-object.x);
   const anchor=object.x-face*(object.width/2+.4);
   if(Math.abs(before.rootX-anchor)>.035)errors.push('Approach the correct side of the object before interacting');
  }
  if(['push','pull'].includes(step.kind)&&before.held)errors.push('Put down cargo before pushing or pulling');
  const after=programState({...p,steps:p.steps.slice(0,index+1)},clock+step.duration);
  if(Math.abs(after.rootX)>3.6)errors.push('Interaction would move the actor outside the scene');
  for(const o of Object.values(after.objects))if(Math.abs(o.x)+o.width/2>3.95)errors.push('Object would leave the visible scene');
  if(step.kind==='walk'||step.kind==='carry'){
   if(Math.abs(step.toX-before.rootX)/step.duration>.8)errors.push('Walking speed exceeds supported natural gait');
   for(const o of Object.values(before.objects))if(o.shape!=='marker'&&o.id!==before.held){const a=Math.min(before.rootX,step.toX),b=Math.max(before.rootX,step.toX);if(a<o.x+o.width/2+.18&&b>o.x-o.width/2-.18)errors.push('Walking route intersects floor cargo; route around it or move it first');}
  }
  clock+=step.duration;
 }
 if(programState(p,length+.01).held)errors.push('Finish by placing the cargo so the result is visible');
 return [...new Set(errors)];
}

/** Mixed-radix catalog: each index changes real geometry, route, action order or environment. */
export function programRecipe(id){
 if(!Number.isInteger(id)||id<0||id>=PROGRAM_COUNT)throw Error('Task configuration ID must be 0..49999');
 let n=id;const take=radix=>{const v=n%radix;n=Math.floor(n/radix);return v;};
 const chain=take(5),world=programWorlds[take(10)],shape=['crate','barrel','stone','parcel','beam'][take(5)],layout=take(10),load=take(5),route=take(4);
 const facing=layout%2?-1:1,shift=(Math.floor(layout/2)-2)*.12,size=.32+load*.035;
 const width=shape==='beam'?size*2:shape==='parcel'?size*1.25:size,height=shape==='beam'?.14+load*.015:shape==='barrel'?size*1.3:shape==='parcel'?size*.7:size,depth=shape==='beam'?.22:size*.75;
 const objectX=(chain===2?.75:-1.35)+shift,anchor=objectX-width/2-.4,distance=1.2+route*.28;
 const steps=[],add=(kind,duration,toX,object)=>steps.push({kind,duration,...(toX===undefined?{}:{toX:round(toX*facing)}),...(object?{object}:{})});
 const start=anchor-.75;add('walk',3,anchor);
 let goal;
 if(chain===1){goal=objectX+distance;add('push',18,goal,'cargo');add('wait',6);}
 else if(chain===2){goal=objectX-distance;add('pull',18,goal,'cargo');add('wait',6);}
 else if(chain===4){const moved=objectX+.48;add('push',5,moved,'cargo');add('lift',3,undefined,'cargo');add('carry',10,anchor+.48+distance);add('place',3,undefined,'cargo');add('wait',3);goal=moved+distance;}
 else if(chain===3){add('lift',3,undefined,'cargo');add('carry',6,anchor+distance*.45);add('place',3,undefined,'cargo');add('lift',3,undefined,'cargo');add('carry',6,anchor+distance);add('place',3,undefined,'cargo');goal=objectX+distance;}
 else{add('lift',4,undefined,'cargo');add('carry',13,anchor+distance);add('place',4,undefined,'cargo');add('wait',3);goal=objectX+distance;}
 const program={version:1,id,startX:round(start*facing),facing,objects:[{id:'cargo',shape,x:round(objectX*facing),y:round(height/2),width:round(width),height:round(height),depth:round(depth)},{id:'goal',shape:'marker',x:round(goal*facing),y:.015,width:round(width+.25),height:.03,depth:.55}],steps};
 return{world,material:world==='desert'?'sand':world==='glacier'?'ice':world==='workshop'?'wood':'rock',program};
}
export function programSignature(program){return JSON.stringify({startX:program.startX,facing:program.facing,objects:program.objects,steps:program.steps});}
