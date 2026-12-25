import * as T from 'three';
import type {Story,WeatherKind} from './types';

const profiles:Record<WeatherKind,number[]>={clear:[0,0,0,.009,1],dust:[0,0,1,.012,.88],rain:[1,0,0,.015,.7],snow:[0,1,0,.014,.85],fog:[0,0,0,.023,.65],storm:[1.6,0,.15,.020,.48]};
export function weatherState(story:Pick<Story,'weather'|'weatherCues'>,t:number){
 let values=[...profiles[story.weather]],wind=.15;
 for(const cue of story.weatherCues||[]){if(t<cue.at)break;const p=Math.min(1,Math.max(0,(t-cue.at)/cue.transition)),blend=p*p*(3-2*p);values=values.map((v,i)=>v+(profiles[cue.kind][i]-v)*blend);wind+=(cue.wind-wind)*blend;}
 return{rain:values[0],snow:values[1],dust:values[2],fog:values[3],light:values[4],wind};
}

/** Small fixed particle pools; transitions and seeking depend only on story time. */
export class WeatherEffects{
 private layers:{mesh:T.Points|T.LineSegments;kind:'rain'|'snow'|'dust';seeds:Float32Array}[]=[];
 private lights:{light:T.HemisphereLight|T.DirectionalLight;base:number}[]=[];
 constructor(private scene:T.Scene,private story:Story,rng:()=>number){
  scene.traverse(o=>{if(o instanceof T.HemisphereLight||o instanceof T.DirectionalLight)this.lights.push({light:o,base:o.intensity});});
  for(const kind of ['rain','snow','dust'] as const){const count=kind==='rain'?180:100,seeds=new Float32Array(count*3);for(let i=0;i<seeds.length;i+=3){seeds[i]=rng()*12-6;seeds[i+1]=rng()*18;seeds[i+2]=rng()*2;}
   const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(count*(kind==='rain'?6:3)),3));
   const mesh=kind==='rain'?new T.LineSegments(geometry,new T.LineBasicMaterial({color:'#9bc9e2',transparent:true,opacity:0,depthWrite:false})):new T.Points(geometry,new T.PointsMaterial({color:kind==='snow'?'#e9f4ff':'#d7b68b',transparent:true,opacity:0,size:kind==='snow'?.045:.014,depthWrite:false}));
   mesh.frustumCulled=false;scene.add(mesh);this.layers.push({mesh,kind,seeds});
  }
 }
 update(t:number){const state=weatherState(this.story,t);
  for(const {mesh,kind,seeds} of this.layers){const amount=state[kind];mesh.visible=amount>.001;(mesh.material as T.Material).opacity=Math.min(.65,amount*(kind==='rain'?.32:.5));if(!mesh.visible)continue;const pos=mesh.geometry.attributes['position'] as T.BufferAttribute,speed=kind==='rain'?6:kind==='snow'?.7:.2;
   for(let i=0;i<seeds.length/3;i++){const x=((seeds[i*3]+t*state.wind*.22+Math.sin(t*.4+i)*.07+60)%12)-6,y=((seeds[i*3+1]-t*speed+10000)%18)-9,z=seeds[i*3+2];if(kind==='rain'){pos.setXYZ(i*2,x,y,z);pos.setXYZ(i*2+1,x+state.wind*.07,y-.27,z);}else pos.setXYZ(i,x,y,z);}pos.needsUpdate=true;
  }
  if(this.scene.fog instanceof T.FogExp2)this.scene.fog.density=state.fog;
  for(const {light,base} of this.lights)light.intensity=base*state.light;
 }
 dispose(){for(const {mesh} of this.layers){this.scene.remove(mesh);mesh.geometry.dispose();(mesh.material as T.Material).dispose();}}
}
