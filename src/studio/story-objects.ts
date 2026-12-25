import * as T from 'three';
import {Story} from './types';
import {smooth,mix} from './motion';
export class StoryObject{
 readonly group=new T.Group();private wheels:T.Mesh[]=[];private round:T.Mesh[]=[];private cargo:T.Mesh[]=[];private deliveryCrates?:T.InstancedMesh;private deliveryTape?:T.InstancedMesh;private stone?:T.Mesh;private original?:T.BufferGeometry;
 constructor(private story:Story,private lane:number,material:T.MeshStandardMaterial){
  const wood=material,metal=new T.MeshStandardMaterial({color:'#555c60',roughness:.4,metalness:.7});
  const box=(x:number,y:number,w:number,h:number,d:number,m:T.Material)=>{const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),m);mesh.position.set(x,y,0);this.group.add(mesh);return mesh;};
  if(story.arena==='cart'){box(0,.35,1,.12,.45,wood);box(-.65,.58,.04,.65,.04,metal).rotation.z=.4;for(const x of [-.34,.34]){const square=box(x,.15,.26,.26,.14,metal);square.position.z=.31;this.wheels.push(square);const wheel=new T.Mesh(new T.CylinderGeometry(.15,.15,.14,16),metal);wheel.rotation.x=Math.PI/2;wheel.position.set(x,.15,.31);this.group.add(wheel);this.round.push(wheel);}for(let i=0;i<(story.layout?.cargoCount||3);i++)this.cargo.push(box((i%2)*.43-.2,.64+Math.floor(i/2)*.42,.4,.4,.4,wood));}
  if(story.arena==='boulder'){this.stone=box(0,.5,1,1,.5,material);this.stone.geometry.dispose();this.stone.geometry=new T.BoxGeometry(1,1,.5,6,6,3);this.original=this.stone.geometry.clone();}
  if(story.arena==='delivery'){
   this.deliveryCrates=new T.InstancedMesh(new T.BoxGeometry(.42,.22,.30),wood,6);this.deliveryTape=new T.InstancedMesh(new T.BoxGeometry(.06,.225,.305),new T.MeshStandardMaterial({color:'#e9d8a9'}),6);
   const matrix=new T.Matrix4();for(let i=0;i<6;i++){matrix.makeTranslation(.27,.99+i*.24,0);this.deliveryCrates.setMatrixAt(i,matrix);this.deliveryTape.setMatrixAt(i,matrix);}this.deliveryCrates.computeBoundingSphere();this.deliveryTape.computeBoundingSphere();this.group.add(this.deliveryCrates,this.deliveryTape);
  }
 }
 update(t:number,x:number,y:number,progress:number,cycle:number,recovery=0){const arena=this.story.arena,lane=this.story.lanes[this.lane];this.group.position.set(x+(arena==='delivery'?0:1),y,.42);
  if(arena==='cart'){const repair=this.story.events?.find(e=>e.lane===this.lane&&e.kind==='repair'),fixed=!!repair&&t>=repair.at+.7;this.wheels.forEach(w=>{w.visible=!fixed;w.rotation.z=-cycle*2;});this.round.forEach(w=>{w.visible=fixed;w.rotation.y=-cycle*3;});this.group.position.y+=fixed?0:Math.abs(Math.sin(cycle*6))*.035;}
  if(arena==='boulder'&&this.stone){const rounding=smooth(progress/.65);const geometry=this.stone.geometry,position=geometry.attributes['position'],original=this.original!.attributes['position'];for(let i=0;i<position.count;i++){const v=new T.Vector3().fromBufferAttribute(original,i),round=v.clone().normalize().multiplyScalar(.53);position.setXYZ(i,mix(v.x,round.x,rounding),mix(v.y,round.y,rounding),mix(v.z,round.z,rounding));}position.needsUpdate=true;geometry.computeVertexNormals();this.stone.rotation.z=-progress*Math.PI*5;this.stone.position.y=.57;}
  if(arena==='delivery'){const amount=Math.min(6,lane.trait==='obsession'?1+Math.floor(progress*6):lane.trait==='discipline'?1:this.story.layout?.cargoCount||2);this.deliveryCrates!.count=this.deliveryTape!.count=amount;const matrix=new T.Matrix4();for(let i=0;i<6;i++){matrix.makeTranslation(.27,.99+i*.24-recovery*.88,0);this.deliveryCrates!.setMatrixAt(i,matrix);this.deliveryTape!.setMatrixAt(i,matrix);}this.deliveryCrates!.instanceMatrix.needsUpdate=this.deliveryTape!.instanceMatrix.needsUpdate=true;this.group.rotation.z=Math.sin(cycle*Math.PI*2)*.018;}
 }
 dispose(){this.original?.dispose();this.group.traverse(o=>{const mesh=o as T.Mesh;mesh.geometry?.dispose();});}
}
