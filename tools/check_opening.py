import sys,subprocess,json,pathlib
file=sys.argv[1];seconds=float(sys.argv[2]) if len(sys.argv)>2 else 6;w,h=360,640
raw=subprocess.run(['ffmpeg','-v','error','-i',file,'-t',str(seconds),'-an','-vf',f'scale={w}:{h},format=gray','-f','rawvideo','-'],capture_output=True,check=True).stdout
frames=[raw[i:i+w*h] for i in range(0,len(raw),w*h) if len(raw[i:i+w*h])==w*h];indices=[y*w+x for y in range(184,516) for x in range(20,340)]
diffs=[];black=0;longest=0;run=0
for i,frame in enumerate(frames):
 if not any(frame[k]>185 for k in indices):black+=1
 if i:
  changed=sum(abs(frame[k]-frames[i-1][k]) for k in indices);diffs.append(changed);run=run+1 if changed<50 else 0;longest=max(longest,run)
result={'file':file,'windowSeconds':seconds,'openingFrames':len(frames),'darkActorRegionFrames':black,'longestNearStaticActorRegionSeconds':round(longest/60,3),'changingFramePairs':sum(v>=50 for v in diffs),'measuredFramePairs':len(diffs),'passesNoLongOpeningHold':longest/60<.25 and black==0,'note':'Pixel-change check in action area; supports but does not replace visual review.'}
print(json.dumps(result,indent=2));pathlib.Path('artifacts/opening-motion-check.json').write_text(json.dumps(result,indent=2))

if not result["passesNoLongOpeningHold"]: sys.exit(2)
