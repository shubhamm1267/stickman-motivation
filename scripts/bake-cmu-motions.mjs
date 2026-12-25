// CMU world-space BVH joints -> the studio's 15-joint pose bank.
// Source: una-dinosauria/cmu-mocap; usage rights and CMU credit ship beside the bank.
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {BVHLoader} from 'three/addons/loaders/BVHLoader.js';
const root='tools/.vendor/references/cmu-mocap',out='public/assets/motions';
const actions={wave:'13_26',balance:'49_18',lift:'02_06',punch:'02_05',kick:'10_01',laugh:'13_14'};
const cuts={wave:[5,10.5],balance:[2.2,7.7],lift:[7.5,13],punch:[9,14.5],kick:[2.4,6.4],laugh:[3,8.5]};
const joints=['Hips','Neck','Head','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot'];
await mkdir(out,{recursive:true});const clips={},report=[];
for(const [name,id] of Object.entries(actions)){
 const file=`data/${id.split('_')[0].padStart(3,'0')}/${id}.bvh`,bytes=await readFile(`${root}/${file}`),parsed=new BVHLoader().parse(bytes.toString());
 const bones=joints.map(j=>parsed.skeleton.bones.find(b=>b.name===j));if(bones.some(b=>!b))throw Error(`Missing BVH joints in ${id}`);
 const group=new T.Group();group.add(parsed.skeleton.bones[0]);const mixer=new T.AnimationMixer(group);mixer.clipAction(parsed.clip).setLoop(T.LoopOnce,1).play();
 // Frame zero is the conversion's synthetic T-pose. Never sample it into an action.
 const track=parsed.clip.tracks[0],sourceRate=1/(track.times[1]-track.times[0]),start=Math.max(2/sourceRate,cuts[name][0]),end=Math.min(parsed.clip.duration-1/sourceRate,cuts[name][1]),duration=end-start;
 mixer.setTime(0);group.updateMatrixWorld(true);const rest=bones.map(b=>b.getWorldPosition(new T.Vector3())),height=rest[2].y-Math.min(rest[11].y,rest[14].y),scale=1.5/height;
 const frames=[];for(let i=0;i<=Math.ceil(duration*60);i++){const t=start+Math.min(duration,i/60);mixer.setTime(t);group.updateMatrixWorld(true);frames.push(bones.map(b=>b.getWorldPosition(new T.Vector3()).multiplyScalar(scale).toArray().map(n=>Math.round(n*10000)/10000)));}
 const travel=frames.at(-1)[0].map((v,k)=>v-frames[0][0][k]),floor=Math.min(...frames.flatMap(f=>[f[11][1],f[14][1]]));for(const f of frames)for(const p of f)p[1]-=floor;
 const sha256=createHash('sha256').update(bytes).digest('hex');clips[`CMU_${name}`]={duration,frames,sourceFile:file,sha256};report.push({name,id,duration,frames:frames.length,sourceRate,skippedTPose:true,trim:[start,end],rootTravel:travel,pelvisRange:[Math.min(...frames.map(f=>f[0][1])),Math.max(...frames.map(f=>f[0][1]))],sha256,source:`https://github.com/una-dinosauria/cmu-mocap/blob/master/${file}`});mixer.uncacheRoot(group);
}
await writeFile(`${out}/cmu-library.json`,JSON.stringify({sampleRate:60,joints,clips,source:'https://github.com/una-dinosauria/cmu-mocap',license:'CMU unrestricted use; see CMU-READMEFIRST.txt'}));
await copyFile(`${root}/READMEFIRST.txt`,`${out}/CMU-READMEFIRST.txt`);
await writeFile(`${out}/CMU-SOURCES.json`,JSON.stringify({credit:'The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.',clips:report},null,2));
console.log(JSON.stringify(report,null,2));
