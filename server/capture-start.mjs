import {spawn} from 'node:child_process';

function output(executable,args){return new Promise((resolve,reject)=>{
 const child=spawn(executable,args,{windowsHide:true}),chunks=[];let error='',size=0;
 child.stdout.on('data',data=>{size+=data.length;if(size>2e6){child.kill();reject(Error('Capture calibration output too large'));return;}chunks.push(data);});
 child.stderr.on('data',data=>error=(error+data).slice(-2000));child.on('error',reject);child.on('close',code=>code===0?resolve(Buffer.concat(chunks)):reject(Error('Capture calibration failed: '+error)));
});}

export function findCaptureBoundary(timestamps,pixels){
 if(pixels.length!==timestamps.length*3)throw Error('Capture calibration frame count mismatch');
 let marked=false,clean=0,first=0;
 for(let i=0;i<timestamps.length;i++){
  const [r,g,b]=pixels.subarray(i*3,i*3+3),marker=r>180&&g<100&&b>180;
  if(marker){marked=true;clean=0;continue;}
  if(!marked)continue;
  if(clean++===0)first=timestamps[i];
  // Confirm several consecutive clean frames; never infer start from encoder wall time.
  if(clean>=3&&Number.isFinite(first)&&first>=0&&first<10)return first;
 }
 throw Error('Could not locate the recorded story start. Original recording was preserved.');
}

export function openingFrameGap(timestamps,start,seconds=3){
 const frames=timestamps.filter(t=>Number.isFinite(t)&&t>=start&&t<=start+seconds);
 return frames.length<2?null:Math.max(...frames.slice(1).map((t,i)=>t-frames[i]));
}

export async function inspectCaptureStart(file,{ffmpeg='ffmpeg',ffprobe='ffprobe'}={}){
 const [pts,raw]=await Promise.all([
  output(ffprobe,['-v','error','-select_streams','v:0','-read_intervals','%+10','-show_frames','-show_entries','frame=best_effort_timestamp_time','-of','json',file]),
  output(ffmpeg,['-v','error','-i',file,'-t','10','-an','-vf','crop=8:8:8:8,scale=1:1,format=rgb24','-fps_mode','passthrough','-f','rawvideo','pipe:1'])
 ]);
 const timestamps=JSON.parse(pts.toString()).frames.map(f=>Number(f.best_effort_timestamp_time));
 // ffprobe read_intervals can include frames through the next packet boundary.
 const count=Math.min(timestamps.length,Math.floor(raw.length/3));
 const start=findCaptureBoundary(timestamps.slice(0,count),raw.subarray(0,count*3));
 return{start,openingMaxFrameGap:openingFrameGap(timestamps,start)};
}

export async function detectCaptureStart(file,options){return(await inspectCaptureStart(file,options)).start;}
