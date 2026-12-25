import {Metrics} from './types';
export class LiveRecorder{
 private recorder?:MediaRecorder;private chunks:Blob[]=[];private stream?:MediaStream;private times:number[]=[];private startTime=0;private last=0;private resolve?:(b:Blob)=>void;private reject?:(e:Error)=>void;private completed?:Promise<Blob>;
 private videoTrack?:CanvasCaptureMediaStreamTrack;
 captureLeadSeconds=0;active=false;
 async start(canvas:HTMLCanvasElement,audio?:MediaStream,prime?:(t:number)=>void){
  const mime=['video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));if(!mime)throw Error('This browser cannot record WebM. Use Chrome or Edge.');
  prime?.(0);
  this.stream=canvas.captureStream(0);this.videoTrack=this.stream.getVideoTracks?.()[0] as CanvasCaptureMediaStreamTrack|undefined;if(typeof this.videoTrack?.requestFrame!=='function'){this.stream.getTracks().forEach(t=>t.stop());this.stream=canvas.captureStream(60);this.videoTrack=undefined;}if(audio)audio.getAudioTracks().forEach(t=>this.stream!.addTrack(t.clone()));this.chunks=[];this.times=[];this.last=0;this.startTime=performance.now();
  this.completed=new Promise<Blob>((resolve,reject)=>{this.resolve=resolve;this.reject=reject;});
  this.recorder=new MediaRecorder(this.stream,{mimeType:mime,videoBitsPerSecond:canvas.width>=1080?24000000:16000000,audioBitsPerSecond:192000});this.recorder.ondataavailable=e=>{if(e.data.size)this.chunks.push(e.data);};this.recorder.onerror=()=>{this.active=false;this.reject?.(new Error('Browser recording failed'));this.release();};this.recorder.onstop=()=>{this.active=false;this.resolve?.(new Blob(this.chunks,{type:mime}));this.release();};const epoch=this.startTime;
  await new Promise<void>((resolve,reject)=>{let frame=0,started=false,hasData=false,ready=false,finished=false,stableChunks=0,lastChunk=0;const timeout=setTimeout(()=>{cancelAnimationFrame(frame);reject(new Error('Recorder did not stabilize within 12 seconds. Close heavy applications and try again.'));},12000);
   const finish=()=>{if(finished||!started||!hasData||!ready)return;finished=true;clearTimeout(timeout);cancelAnimationFrame(frame);this.captureLeadSeconds=(performance.now()-epoch)/1000;this.startTime=performance.now();this.active=true;resolve();};
   const pump=()=>{if(this.recorder?.state!=='recording')return;prime?.((performance.now()-epoch)/1000);this.videoTrack?.requestFrame();frame=requestAnimationFrame(pump);};
   this.recorder!.onstart=()=>{started=true;setTimeout(()=>{ready=true;finish();},600);};this.recorder!.addEventListener('dataavailable',event=>{if(event.data.size){const now=performance.now();stableChunks=lastChunk&&now-lastChunk<450?stableChunks+1:1;lastChunk=now;hasData=stableChunks>=3;finish();}});
   this.recorder!.addEventListener('error',()=>{clearTimeout(timeout);cancelAnimationFrame(frame);reject(new Error('Recorder failed to start'));},{once:true});this.recorder!.start(200);pump();
  });
  return this.startTime;
 }
 beginStory(startTime:number){this.startTime=startTime;this.times=[];this.last=0;}
 frame(){if(!this.active)return;this.videoTrack?.requestFrame();const now=performance.now();if(this.last)this.times.push(now-this.last);this.last=now;}
 metrics():Metrics{const sorted=[...this.times].sort((a,b)=>a-b),sum=this.times.reduce((a,b)=>a+b,0);return{averageFps:sum?this.times.length/(sum/1000):0,slowFrames:this.times.filter(t=>t>25).length,frames:this.times.length+1,elapsed:(performance.now()-this.startTime)/1000,p95FrameMs:sorted[Math.floor(sorted.length*.95)]||0};}
 async stop(){if(this.recorder?.state==='recording')this.recorder.stop();if(!this.completed)throw Error('No recording started');return this.completed;}
 cancel(){if(this.recorder?.state==='recording')this.recorder.stop();this.active=false;this.release();}
 private release(){this.stream?.getTracks().forEach(t=>t.stop());this.stream=undefined;this.videoTrack=undefined;}
}
