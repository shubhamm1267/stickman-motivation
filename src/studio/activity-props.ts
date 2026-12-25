import * as T from 'three';
import {Activity,ActivityFrame} from './activities';

/** Small procedural contact props: no network-dependent placeholder can replace a handhold. */
export class ActivityProps{
 readonly group=new T.Group();private bar?:T.Group;private wheels:T.Group[]=[];private rope?:T.Line;private paddles:T.Mesh[]=[];private cranks:T.Mesh[]=[];private pedals:T.Mesh[]=[];private bag?:T.Group;
 private materials:T.Material[]=[];private geometries:T.BufferGeometry[]=[];private direction=new T.Vector3();private from=new T.Vector3();private to=new T.Vector3();
 constructor(readonly activity:Activity){
  const material=(color:string,metalness=0)=>{const m=new T.MeshStandardMaterial({color,roughness:metalness?.35:.8,metalness});this.materials.push(m);return m;};
  const metal=material('#aebbc3',.75),dark=material('#34454e',.4),wood=material('#a38055'),rubber=material('#d39361'),mat=material('#415f66');
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material,parent:T.Group=this.group)=>{const g=new T.BoxGeometry(w,h,d);this.geometries.push(g);const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o;};
  const rod=(a:number[],b:number[],r=.025,m:T.Material=metal,parent:T.Group=this.group)=>{const g=new T.CylinderGeometry(r,r,1,10);this.geometries.push(g);const o=new T.Mesh(g,m);parent.add(o);this.segment(o,a,b);return o;};
  if(['pushups','plank','squats','lunges','dance','jumprope'].includes(activity))box(0,-.015,0,2.25,.025,.8,mat);
  if(activity==='dips')for(const x of [-.32,.32]){rod([x,1.15,-.30],[x,1.15,.40],.035);for(const z of [-.3,.4])rod([x,0,z],[x,1.15,z]);}
  if(activity==='hang'){rod([-.70,1.98,0],[.70,1.98,0],.035);for(const x of [-.70,.70])rod([x,0,0],[x,1.98,0]);}
  if(activity==='wallclimb'){
   box(0,2.05,-.25,1.6,4.1,.18,wood);
   for(let n=0;n<17;n++)for(const [x,offset]of [[-.30,1.98-.27],[.30,1.98-.405],[-.12,.32-.405],[.12,.32-.27]]){const y=offset+n*.27;if(y>=0&&y<4)box(x,y,-.01,.12,.06,.13,rubber);}
  }
  if(activity==='balancebeam'){box(0,.07,0,6.5,.14,.16,wood);for(const x of [-2.8,0,2.8])box(x,-.05,0,.20,.22,.6,dark);}
  if(activity==='stepups')box(.36,.10,0,.50,.20,.70,wood);
  if(activity==='deadlift'||activity==='overheadpress'){
   this.bar=new T.Group();this.group.add(this.bar);const front=activity==='overheadpress';
   rod(front?[-.62,0,0]:[0,0,-.62],front?[.62,0,0]:[0,0,.62],.024,metal,this.bar);
   for(const sign of [-1,1]){const g=new T.CylinderGeometry(.17,.17,.09,18);this.geometries.push(g);const plate=new T.Mesh(g,dark);if(front){plate.rotation.z=Math.PI/2;plate.position.x=sign*.51;}else{plate.rotation.x=Math.PI/2;plate.position.z=sign*.51;}this.bar.add(plate);}
   box(.1,-.012,0,1.4,.025,1.1,mat);
  }
  if(activity==='cycling'){
   for(const x of [-.57,.61]){const wheel=new T.Group(),g=new T.TorusGeometry(.33,.022,6,24);this.geometries.push(g);wheel.add(new T.Mesh(g,dark));for(let n=0;n<6;n++){const q=n*Math.PI/3;rod([0,0,0],[Math.cos(q)*.32,Math.sin(q)*.32,0],.006,metal,wheel);}wheel.position.set(x,.35,0);this.group.add(wheel);this.wheels.push(wheel);}
   for(const [a,b]of [[[ -.57,.35,0],[-.08,.78,0]],[[-.57,.35,0],[.12,.36,0]],[[.12,.36,0],[-.08,.78,0]],[[.12,.36,0],[.61,.35,0]],[[-.08,.78,0],[.50,.74,0]],[[.50,.74,0],[.61,.35,0]],[[.50,.74,0],[.64,1,0]],[[.64,1,-.18],[.64,1,.18]]])rod(a,b,.022,metal);
   box(-.08,.77,0,.26,.04,.24,dark);box(0,.02,0,1.6,.04,.8,dark);
   for(let i=0;i<2;i++){this.cranks.push(rod([.12,.36,0],[.30,.36,i?.08:-.08],.014));this.pedals.push(box(.30,.36,i?.08:-.08,.14,.025,.10,dark));}
  }
  if(activity==='rowing'){
   box(0,.06,0,1.95,.12,.80,wood);for(const z of [-.43,.43])box(0,.17,z,2.05,.23,.06,wood);for(const x of [-1,1])box(x,.17,0,.06,.23,.82,wood);box(0,.33,0,.43,.08,.75,wood);box(.59,.18,0,.25,.08,.5,wood);
   for(let i=0;i<2;i++)this.paddles.push(rod([0,0,0],[1,0,0],.025,wood));
  }
  if(activity==='jumprope'){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(49*3),3));this.geometries.push(g);const m=new T.LineBasicMaterial({color:'#f0bd71'});this.materials.push(m);this.rope=new T.Line(g,m);this.rope.frustumCulled=false;this.group.add(this.rope);
  }
  if(activity==='kick'){
   this.bag=new T.Group();this.bag.position.set(.81,1.15,0);this.group.add(this.bag);box(0,-.17,0,.30,.65,.38,rubber,this.bag);rod([.81,0,0],[.81,.65,0],.045,dark);box(.81,.04,0,.55,.08,.6,dark);
  }
 }
 private segment(mesh:T.Mesh,a:number[],b:number[]){this.from.fromArray(a);this.to.fromArray(b);this.direction.subVectors(this.to,this.from);const length=this.direction.length();mesh.position.copy(this.from).add(this.to).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP,this.direction.multiplyScalar(1/Math.max(.00001,length)));mesh.scale.y=length;}
 update(frame:ActivityFrame){
  const p=frame.pose.points;
  if(this.bar){this.bar.position.set((p[5][0]+p[8][0])/2,(p[5][1]+p[8][1])/2,(p[5][2]+p[8][2])/2);}
  this.wheels.forEach(w=>w.rotation.z=-frame.cycle*Math.PI*4);
  this.cranks.forEach((crank,i)=>{const foot=p[i?14:11];this.segment(crank,[.12,.36,i?.08:-.08],foot);this.pedals[i].position.fromArray(foot);});
  this.paddles.forEach((o,i)=>{const hand=p[i?8:5],side=i?1:-1;this.segment(o,hand,[hand[0]-.8+Math.sin(frame.ropeAngle)*.25,.0,side*.95]);});
  if(this.rope){const a=this.rope.geometry.attributes['position'];for(let i=0;i<a.count;i++){const u=i/(a.count-1),arc=Math.sin(u*Math.PI)*1.05;a.setXYZ(i,p[5][0]+(p[8][0]-p[5][0])*u,p[5][1]-arc*Math.cos(frame.ropeAngle),arc*Math.sin(frame.ropeAngle));}a.needsUpdate=true;}
  if(this.bag)this.bag.rotation.z=-frame.impact*.16;
 }
 dispose(){for(const g of this.geometries)g.dispose();for(const m of this.materials)m.dispose();this.group.removeFromParent();}
}
