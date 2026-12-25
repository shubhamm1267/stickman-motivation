import {missionScenes,stageAt} from './mission';
import {weatherState} from './weather';
import {practicalState} from './practicals';
import {Sound,Story,Music} from './types';
export class Soundtrack{
 context!:AudioContext;destination!:MediaStreamAudioDestinationNode;master!:GainNode;
 private samples=new Map<string,AudioBuffer>();private currentSamples?:Story['directorSounds'];private currentStage=0;
 private starting?:Promise<number>;private musicStartTime?:number;private lastStoryTime=-Infinity;private primer?:AudioBufferSourceNode;
 private volume=.65;private musicOffset=0;private missionRoot?:Story;private missionTimeline:ReturnType<typeof missionScenes>=[];
 private weatherGain?:GainNode;private weatherSource?:AudioBufferSourceNode;private environmentGain?:GainNode;private environmentSource?:AudioBufferSourceNode;private playedEvents=new Set<string>();private playedCues=new Set<number>();private bank?:AudioBuffer;private nodes:AudioScheduledSourceNode[]=[];private lastNote=-1;private enabled=true;private musicBuffer?:AudioBuffer;private musicNode?:AudioBufferSourceNode;
 async init(sound?:Sound,volume=.65,music?:Music){
  this.context=new AudioContext({sampleRate:48000});await this.context.resume();this.destination=this.context.createMediaStreamDestination();this.master=this.context.createGain();this.volume=volume;this.master.gain.value=0;
  const limiter=this.context.createDynamicsCompressor();limiter.threshold.value=-12;limiter.ratio.value=8;this.master.connect(limiter);limiter.connect(this.destination);limiter.connect(this.context.destination);
  await this.loadSources(sound,music);
 }
 async loadSources(sound?:Sound,music?:Music){
  if(sound?.localUrl){const r=await fetch(sound.localUrl);if(!r.ok)throw new Error('Cached sound unavailable');this.bank=await this.context.decodeAudioData(await r.arrayBuffer());}
  if(music){const r=await fetch(music.url);if(!r.ok)throw new Error('Reference music unavailable. Run node scripts/import-reference-audio.mjs');this.musicBuffer=await this.context.decodeAudioData(await r.arrayBuffer());this.musicOffset=musicOnset(this.musicBuffer);}
 }
 setVolume(v:number){this.volume=v;if(this.master)this.master.gain.setTargetAtTime(v,this.context.currentTime,.05);}
 async prepare(story:Story){await this.context.resume();if(!this.primer){const primer=this.context.createBufferSource();primer.buffer=this.context.createBuffer(1,128,this.context.sampleRate);primer.loop=true;primer.connect(this.master);primer.start();this.primer=primer;this.nodes.push(primer);}const scenes=missionScenes(story);const urls=[...new Set([story,...scenes.map(s=>s.story)].flatMap(s=>Object.values(s.directorSounds||{}).map(v=>v.url)))];await Promise.all(urls.map(async url=>{try{const r=await fetch(url);if(r.ok)this.samples.set(url,await this.context.decodeAudioData(await r.arrayBuffer()));}catch{/* Existing synthesized/Freesound paths remain available. */}}));this.currentSamples=scenes[0].story.directorSounds;this.environment(0,scenes[0].story);}
 /** Schedule exactly once; the animation reads this same audio clock. */
 startStory(){if(!this.starting)this.starting=this.scheduleStory();return this.starting;}
 private async scheduleStory(){await this.context.resume();this.seek();const delay=.08,when=this.context.currentTime+delay;this.musicStartTime=when;this.lastStoryTime=-Infinity;this.master.gain.cancelScheduledValues?.(this.context.currentTime);this.master.gain.setValueAtTime(this.volume,when);this.startMusic(when,0);if(this.primer){this.primer.stop(when);this.primer=undefined;}return performance.now()+delay*1000;}
 storyTime(){if(this.musicStartTime===undefined)return -1;this.lastStoryTime=Math.max(this.lastStoryTime,this.context.currentTime-this.musicStartTime);return this.lastStoryTime;}
 get sourceOffset(){return this.musicOffset;}

 private startMusic(when:number,t:number){if(!this.musicBuffer||!this.enabled||this.musicNode)return;this.musicNode=this.context.createBufferSource();this.musicNode.buffer=this.musicBuffer;this.musicNode.loop=true;this.musicNode.connect(this.master);this.musicNode.start(when,(this.musicOffset+t)%this.musicBuffer.duration);}
 setEnabled(on:boolean){this.enabled=on;if(!on)this.seek();}
 seek(){if(this.musicNode){try{this.musicNode.stop();}catch{}this.musicNode.disconnect();this.musicNode=undefined;}}
 private tone(freq:number,length:number,level:number,type:OscillatorType='sine'){
  if(!this.enabled||!this.context)return;const now=this.context.currentTime;const osc=this.context.createOscillator(),gain=this.context.createGain();osc.type=type;osc.frequency.value=freq;gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(level,now+.015);gain.gain.exponentialRampToValueAtTime(.0001,now+length);osc.connect(gain);gain.connect(this.master);osc.start(now);osc.stop(now+length+.02);this.nodes.push(osc);osc.onended=()=>{osc.disconnect();gain.disconnect();this.nodes=this.nodes.filter(n=>n!==osc);};
 }
 private environment(t:number,story:Story){
  const weather=weatherState(story,t),weatherLevel=Math.min(.09,weather.rain*.045+Math.abs(weather.wind)*.012);
  if(weatherLevel>.001&&!this.weatherSource){const ctx=this.context,buffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();src.buffer=buffer;src.loop=true;filter.type='lowpass';filter.frequency.value=2400;gain.gain.value=0;src.connect(filter);filter.connect(gain);gain.connect(this.master);src.start();this.weatherSource=src;this.weatherGain=gain;this.nodes.push(src);}
  this.weatherGain?.gain.setTargetAtTime(weatherLevel,this.context.currentTime,.2);
  const fire=story.lanes.reduce((sum,_,i)=>sum+practicalState(story,i,t).fire,0)/story.lanes.length;
  if(fire>.01&&!this.environmentSource){const ctx=this.context,buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=buffer.getChannelData(0);let previous=0;for(let i=0;i<data.length;i++){const pop=Math.random()<.0008?Math.random()*.5:0;previous=(previous+(Math.random()*2-1)*.08)/1.03;data[i]=previous+pop;}const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();src.buffer=buffer;src.loop=true;filter.type='lowpass';filter.frequency.value=1700;gain.gain.value=0;src.connect(filter);filter.connect(gain);gain.connect(this.master);src.start();this.environmentSource=src;this.environmentGain=gain;this.nodes.push(src);}
  this.environmentGain?.gain.setTargetAtTime(fire*.12,this.context.currentTime,.12);
  (story.events||[]).forEach((event,i)=>{if(t<event.at||this.playedEvents.has(`${story.chapter?.index||0}:${i}`))return;this.playedEvents.add(`${story.chapter?.index||0}:${i}`);if(['light_on','light_off','flicker'].includes(event.kind))this.tone(220,.045,.025,'square');if(event.kind==='ignite'&&!this.sample('fire',.09))this.tone(80,.22,.04,'triangle');});
 }
 private sample(kind:string,level:number,pan=0){const item=this.currentSamples?.[kind],buffer=item?this.samples.get(item.url):undefined;if(!buffer)return false;const src=this.context.createBufferSource(),gain=this.context.createGain(),stereo=this.context.createStereoPanner();src.buffer=buffer;gain.gain.value=level;stereo.pan.value=pan;src.connect(gain);gain.connect(stereo);stereo.connect(this.master);src.start();src.stop(this.context.currentTime+Math.min(buffer.duration,3.5));this.nodes.push(src);src.onended=()=>{src.disconnect();gain.disconnect();stereo.disconnect();this.nodes=this.nodes.filter(n=>n!==src);};return true;}
 private cue(kind:string,level:number){
  if(this.sample(kind,level*.25))return;
  if(kind==='chime'){this.tone(660,.35,level*.13);this.tone(990,.5,level*.08);return;}if(kind==='click'){this.tone(330,.04,level*.12,'square');return;}if(kind==='creak'){this.tone(85,.4,level*.09,'sawtooth');return;}
  const ctx=this.context,length=kind==='whoosh'?.32:kind==='splash'?.24:.12,buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*length),ctx.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++){const p=i/data.length;data[i]=(Math.random()*2-1)*(kind==='whoosh'?Math.sin(p*Math.PI):Math.exp(-p*9));}const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();source.buffer=buffer;filter.type=kind==='whoosh'?'bandpass':'lowpass';filter.frequency.value=kind==='splash'?2600:kind==='whoosh'?900:550;gain.gain.value=level*.20;source.connect(filter);filter.connect(gain);gain.connect(this.master);source.start();source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};if(kind==='impact')this.tone(65,.19,level*.2);
 }
 tick(t:number,story:Story){if(this.missionRoot!==story){this.missionRoot=story;this.missionTimeline=missionScenes(story);}this.currentStage=stageAt(this.missionTimeline,t);const scene=this.missionTimeline[this.currentStage];this.currentSamples=scene.story.directorSounds;this.environment(t-scene.at,scene.story);(story.soundCues||[]).forEach((cue,i)=>{if(t>=cue.at&&!this.playedCues.has(i)){this.playedCues.add(i);this.cue(cue.kind,cue.volume);}});if(this.musicBuffer){this.startMusic(this.context.currentTime,t);return;}const note=Math.floor(t/2);if(note!==this.lastNote){this.lastNote=note;const notes=[55,65.406,73.416,49];const root=notes[note%4];this.tone(root,2.2,.11);this.tone(root*4,1.4,.055);this.tone(root*6,1.8,.025);if(t>story.duration-3)this.tone(440,1.4,.04);}}
 impact(strength=1,pan=0){
  if(!this.enabled||!this.context)return;
  if((!this.bank||this.currentStage>0)&&this.sample('impact',.18*strength,pan))return;
  if(this.bank){const src=this.context.createBufferSource();src.buffer=this.bank;src.playbackRate.value=.92+strength*.09;const g=this.context.createGain();g.gain.value=.22*strength;const p=this.context.createStereoPanner();p.pan.value=pan;src.connect(g);g.connect(p);p.connect(this.master);src.start();src.stop(this.context.currentTime+Math.min(this.bank.duration,1.2));this.nodes.push(src);src.onended=()=>{src.disconnect();g.disconnect();p.disconnect();this.nodes=this.nodes.filter(n=>n!==src);};}
  else{const ctx=this.context;const len=Math.floor(ctx.sampleRate*.12),buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/(len*.12));const src=ctx.createBufferSource();src.buffer=buf;const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1500;const g=ctx.createGain();g.gain.value=.14*strength;src.connect(filter);filter.connect(g);g.connect(this.master);src.start();this.nodes.push(src);src.onended=()=>{src.disconnect();filter.disconnect();g.disconnect();this.nodes=this.nodes.filter(n=>n!==src);};this.tone(95,.16,.09*strength);}
 }
 async close(){this.seek();for(const n of this.nodes)try{n.stop();}catch{}this.nodes=[];if(this.context&&this.context.state!=='closed')await this.context.close();}
}

// Skip only the quiet leading edge, never a later pause inside the reference music.
export function musicOnset(buffer:Pick<AudioBuffer,'length'|'sampleRate'|'getChannelData'>&Partial<Pick<AudioBuffer,'numberOfChannels'>>){
 const channels=Array.from({length:buffer.numberOfChannels||1},(_,i)=>buffer.getChannelData(i)),window=Math.max(1,Math.floor(buffer.sampleRate*.01)),limit=Math.min(buffer.length,Math.floor(buffer.sampleRate*8));
 for(let i=0;i+window<=limit;i+=window){let power=0;for(const data of channels)for(let j=i;j<i+window;j++)power+=data[j]*data[j];if(Math.sqrt(power/(window*channels.length))>.01)return i/buffer.sampleRate;}return 0;
}
