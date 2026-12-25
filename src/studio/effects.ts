import * as T from 'three';
import {random,clamp} from './timing';
export type BurstKind='rock'|'sand'|'ice'|'water'|'ember'|'dust'|'blood';
interface Grain{x:number;y:number;z:number;vx:number;vy:number;vz:number;at:number;life:number;floor:number;bounce:number;size:number;kind:BurstKind;active:boolean}
export function ballistic(y:number,vy:number,age:number,floor:number,bounce=.25){
 const flight=(vy+Math.sqrt(vy*vy+2*9.81*Math.max(0,y-floor)))/9.81;
 if(age<=flight)return{y:y+vy*age-4.905*age*age,settled:false};
 const impact=Math.abs(vy-9.81*flight)*bounce,after=age-flight,hop=2*impact/9.81;
 return after<hop?{y:floor+impact*after-4.905*after*after,settled:false}:{y:floor,settled:true};
}
const colors:Record<BurstKind,string>={rock:'#ac9072',sand:'#dec38d',ice:'#b5e4ff',water:'#8dcfe6',ember:'#ff6a16',dust:'#9e8b76',blood:'#b83742'};
export class ParticleField{
 private pool:Grain[]=Array.from({length:1600},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,at:0,life:1,floor:0,bounce:0,size:1,kind:'dust',active:false}));private cursor=0;
 private positions=new Float32Array(4800);private sizes=new Float32Array(1600);private alphas=new Float32Array(1600);private rgb=new Float32Array(4800);private points:T.Points;private chunks:T.InstancedMesh;private dummy=new T.Object3D();private disposed=false;private bank:{vx:number;vy:number;vz:number}[]=[];
 constructor(private scene:T.Scene){
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(this.positions,3));geometry.setAttribute('aSize',new T.BufferAttribute(this.sizes,1));geometry.setAttribute('aAlpha',new T.BufferAttribute(this.alphas,1));geometry.setAttribute('color',new T.BufferAttribute(this.rgb,3));
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexColors:true,uniforms:{},vertexShader:'attribute float aSize;attribute float aAlpha;varying float vAlpha;varying vec3 vColor;void main(){vAlpha=aAlpha;vColor=color;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*650.0/-mv.z,1.0,9.0);}',fragmentShader:'varying float vAlpha;varying vec3 vColor;void main(){float d=length(gl_PointCoord-.5);if(d>.5||vAlpha<.001)discard;gl_FragColor=vec4(vColor,vAlpha*(1.0-smoothstep(.28,.5,d)));}'});
  this.points=new T.Points(geometry,mat);this.points.frustumCulled=false;scene.add(this.points);
  this.chunks=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.92,vertexColors:false}),96);this.chunks.instanceMatrix.setUsage(T.DynamicDrawUsage);this.chunks.instanceColor=new T.InstancedBufferAttribute(new Float32Array(96*3).fill(1),3);this.chunks.frustumCulled=false;scene.add(this.chunks);this.chunks.count=0;
 }
 setBank(bank:{vx:number;vy:number;vz:number}[]){this.bank=bank;}
 emit(kind:BurstKind,x:number,y:number,z:number,floor:number,t:number,seed:number,strength=1){
  const rng=random(seed),amount=kind==='blood'?8:kind==='sand'?75:kind==='water'?48:kind==='rock'||kind==='ice'?46:24;const color=new T.Color(colors[kind]);
  for(let j=0;j<amount;j++){
   const i=this.cursor++%this.pool.length,p=this.pool[i],angle=rng()*Math.PI*2;
   Object.assign(p,{x:x+(rng()-.5)*.09,y:y+rng()*.03,z:z+(rng()-.5)*.08,vx:(kind==='sand'?(rng()-.5)*.5:-.25-Math.abs(Math.cos(angle))*(.4+rng())*strength),vy:kind==='sand'?-rng()*.8:(.3+rng()*1.8)*strength,vz:(rng()-.5)*.5,at:t,life:kind==='blood'?2.2:kind==='sand'?5:kind==='water'?1.5:kind==='ember'?1.8:3.8,floor,bounce:kind==='blood'?0:kind==='water'?.08:kind==='sand'?.1:.3,size:kind==='rock'&&j<7?.07+rng()*.07:.035+rng()*.04,kind,active:true});
   if(this.bank.length&&(kind==='rock'||kind==='ice')){const native=this.bank[(i+j)%this.bank.length];p.vx=-Math.abs(native.vx)*strength;p.vy=native.vy*strength;p.vz=native.vz;}
   this.rgb[i*3]=color.r;this.rgb[i*3+1]=color.g;this.rgb[i*3+2]=color.b;
  }
 }
 update(t:number){let count=0;for(let i=0;i<this.pool.length;i++){const p=this.pool[i],age=t-p.at;if(!p.active||age<0||age>p.life){this.alphas[i]=0;this.sizes[i]=0;continue;}const b=ballistic(p.y,p.vy,age,p.floor,p.bounce),drag=b.settled?.55:1;const x=p.x+p.vx*Math.min(age,1.2)*drag,z=p.z+p.vz*Math.min(age,.7);this.positions[i*3]=x;this.positions[i*3+1]=b.y;this.positions[i*3+2]=z;this.sizes[i]=p.size;this.alphas[i]=clamp((p.life-age)/.6)*(p.kind==='dust'?.35:p.kind==='water'?.8:1);
   if((p.kind==='rock'||p.kind==='ice')&&p.size>.07&&count<96){this.dummy.position.set(x,b.y+p.size*.25,z);this.dummy.rotation.set(age*4+i,age*3,age*2+i);this.dummy.scale.setScalar(p.size*clamp((p.life-age)*2));this.dummy.updateMatrix();this.chunks.setMatrixAt(count,this.dummy.matrix);this.chunks.setColorAt(count,new T.Color(colors[p.kind]));count++;}
  }this.chunks.count=count;this.chunks.instanceMatrix.needsUpdate=true;if(this.chunks.instanceColor)this.chunks.instanceColor.needsUpdate=true;for(const attr of Object.values(this.points.geometry.attributes))attr.needsUpdate=true;}
 clear(){for(const p of this.pool)p.active=false;this.chunks.count=0;}
 dispose(){if(this.disposed)return;this.disposed=true;this.points.geometry.dispose();(this.points.material as T.Material).dispose();this.chunks.geometry.dispose();(this.chunks.material as T.Material).dispose();this.scene.remove(this.points,this.chunks);}
}
export class LiquidSurface{
 readonly mesh:T.Mesh;private material:T.ShaderMaterial;
 constructor(scene:T.Scene,floor:number,lava=false){
  this.material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uTime:{value:0},uLava:{value:lava?1:0},uSplash:{value:new T.Vector3(-100,-100,0)}},vertexShader:'varying vec2 vUv;uniform float uTime;void main(){vUv=uv;vec3 p=position;p.y+=(sin(p.x*4.0+uTime*2.0)*.016+sin(p.x*8.0-uTime*2.4)*.009)*uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}',fragmentShader:`varying vec2 vUv;uniform float uTime;uniform float uLava;uniform vec3 uSplash;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 uv=vUv;float n=noise((uv-vec2(uTime*.075,0.))*vec2(30.,9.)+vec2(0.,sin(uTime*.35)*.3));float flow=sin((uv.x-uTime*.075)*88.+sin(uv.y*17.+uTime*.7)*2.);float foam=pow(max(0.,flow),15.)*.22+smoothstep(.95,1.,uv.y)*.45;vec3 water=mix(vec3(.018,.065,.10),vec3(.08,.28,.34),uv.y)+foam*vec3(.24,.50,.55);float crust=smoothstep(.45,.66,n);vec3 molten=mix(vec3(1.,.20,.015),vec3(.09,.018,.009),crust);molten+=pow(max(0.,sin(n*25.+uTime*.5)),14.)*vec3(.4,.1,.005);float ripple=sin(abs(uv.x-uSplash.x)*100.-max(0.,uTime-uSplash.y)*18.)*exp(-max(0.,uTime-uSplash.y)*2.)*step(uSplash.y,uTime);vec3 color=mix(water+vec3(.07)*ripple,molten,uLava);gl_FragColor=vec4(color,mix(.93,1.,uLava));}`});
  this.mesh=new T.Mesh(new T.PlaneGeometry(8.5,.52,100,4),this.material);this.mesh.position.set(0,floor-.29,-.02);scene.add(this.mesh);
 }
 splash(x:number,t:number){this.material.uniforms['uSplash'].value.set((x+4.25)/8.5,t,1);}
 update(t:number){this.material.uniforms['uTime'].value=t;}
}
