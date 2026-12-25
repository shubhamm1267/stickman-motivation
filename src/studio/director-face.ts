import * as T from 'three';
import {facePoint,blink,Mood} from './director-performance';

/** B6-inspired spherical ink marks. Geometry is allocated once, updated in place. */
export class DirectorFace{
 readonly group=new T.Group();
 private geometry=new T.BufferGeometry();private ink=new Float32Array(10*24*2*3);
 private material=new T.LineBasicMaterial({color:'#28222d',toneMapped:false});
 constructor(){this.geometry.setAttribute('position',new T.BufferAttribute(this.ink,3).setUsage(T.DynamicDrawUsage));const lines=new T.LineSegments(this.geometry,this.material);lines.frustumCulled=false;this.group.add(lines);}
 update(t:number,mood:Mood,gazeX:number,gazeY:number,intensity=1,offset=0){
  let index=0;const shut=blink(t,offset),strain=mood==='strain',sad=mood==='sad',angry=mood==='angry'||mood==='determined';
  const wide=mood==='surprise'||mood==='doubt',happy=['smile','relief'].includes(mood);
  const path=(fn:(q:number)=>[number,number],count=24)=>{for(let j=0;j<count;j++){for(const q of [j/count,(j+1)/count]){const [x,y]=fn(q),p=facePoint(x,y);for(const v of p)this.ink[index++]=v;}}};
  for(const side of [-1,1]){
   const cx=side*.30,op=1-shut;
   if(strain||happy||op<.12){path(q=>[cx+(q-.5)*.30,.14+(strain?-.05:happy?.08:0)*Math.sin(q*Math.PI)]);}
   else{const rx=wide?.14:.065,ry=(wide?.19:.095)*op;path(q=>{const a=q*Math.PI*2;return[cx+Math.cos(a)*rx+gazeX*.035,.14+Math.sin(a)*ry+gazeY*.025];});if(wide)path(q=>{const a=q*Math.PI*2;return[cx+gazeX*.065+Math.cos(a)*.032,.14+gazeY*.05+Math.sin(a)*.05*op];});}
   path(q=>[cx+(q-.5)*.36,.40+(angry?side*.16:sad?-side*.12:wide?.08:0)*(q-.5)*2+Math.sin(q*Math.PI)*.025]);
  }
  if(mood==='surprise'){path(q=>[Math.cos(q*Math.PI*2)*.105,-.28+Math.sin(q*Math.PI*2)*.14]);}
  else path(q=>[(q-.5)*.48,-.28+(happy?-.11:sad?.10:strain?.035:0)*Math.sin(q*Math.PI)+(angry?.025:0)*(q-.5)]);
  this.geometry.setDrawRange(0,index/3);(this.geometry.attributes['position'] as T.BufferAttribute).needsUpdate=true;
  // Gaze leads the head by a small amount; this never changes hand/tool contact.
  this.group.rotation.y=gazeX*.28;this.group.rotation.x=-gazeY*.22;
 }
}
