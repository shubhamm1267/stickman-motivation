"""Check actual encoded video timing, bright actor motion and audible onset."""
import json,sys,subprocess,math,pathlib
import numpy as np
role_profiles=json.loads((pathlib.Path(__file__).resolve().parents[1]/'src/studio/role-catalog.json').read_text())
file=pathlib.Path(sys.argv[1]);meta=json.loads(file.with_suffix('.json').read_text());story=meta['story'];seconds=6

def run(args):return subprocess.run(args,capture_output=True,check=True).stdout
raw=run(['ffmpeg','-v','error','-i',str(file),'-t',str(seconds),'-an','-vf','scale=360:640,format=gray','-f','rawvideo','-'])
frames=np.frombuffer(raw,dtype=np.uint8).reshape(-1,640,360);actors=[]
columns=story['arena'] in ['pullups','climb']
for i,lane in enumerate(story['lanes']):
    if columns:
        x0=int(180+(i-(len(story['lanes'])-1)/2)*2.8*39.4-40);x1=x0+80;y0,y1=255,525
    else:
        floor=2.85-i*2.65 if len(story['lanes'])==4 else (1.35-i*3.4 if len(story['lanes'])==2 else 2.2-i*2.85)
        y0=int(320+(.25-floor-1.8)*39.4);y1=int(320+(.25-floor+.06)*39.4);x0,x1=20,340
    region=frames[:,max(0,y0):min(640,y1),max(0,x0):min(360,x1)]
    # The cinematic vignette dims lower lanes; a fixed 185 threshold can erase an actor entirely.
    threshold=min(185,max(80,float(region[0].max())*.60))
    mask=region>threshold
    changes=np.count_nonzero(mask[1:]!=mask[:-1],axis=(1,2));hold=longest=0
    for index,value in enumerate(changes):
        t=(index+1)/60
        intentional=any(c['lane']==i and c['motion'] in ['rest','sit','idle'] and c['at']<=t<=c['at']+c['duration'] for c in story.get('motionCues',[]))
        profile=role_profiles.get(lane['trait'],{});period=profile.get('restPeriod',0);pause=profile.get('restDuration',0)
        intentional=intentional or bool(period and pause and t%period>period-pause and t<(story['duration']-3)*lane['quitAt'])
        hold=hold+1 if value<2 and not intentional else 0;longest=max(longest,hold)
    actors.append({'lane':i,'finishes':lane['quitAt']==1,'longestUnplannedHoldSeconds':longest/60,'whitePixelsAtStart':int(mask[0].sum())})
audio=np.frombuffer(run(['ffmpeg','-v','error','-i',str(file),'-t','2','-ac','1','-ar','8000','-f','f32le','-']),dtype='<f4');windows=[float(np.sqrt(np.mean(audio[i:i+160]**2))) for i in range(0,len(audio)-160,160)];onset=next((i*.02 for i,v in enumerate(windows) if v>.005),None)
raw_file=file.with_suffix('.webm');lead=meta['captureLeadSeconds'];probe=json.loads(run(['ffprobe','-v','error','-select_streams','v:0','-read_intervals','%+'+str(lead+seconds+.5),'-show_frames','-show_entries','frame=best_effort_timestamp_time','-of','json',str(raw_file)]));pts=[float(f['best_effort_timestamp_time']) for f in probe['frames']];pts=[t for t in pts if lead<=t<=lead+seconds];gap=max((b-a for a,b in zip(pts,pts[1:])),default=99)
report={'file':str(file),'firstAudibleAudioSeconds':onset,'rawOpeningMaximumFrameGapSeconds':gap,'actors':actors,'note':'Bright foreground masks supplement visual review; intentional declared rest/sit/idle cues are excluded.'}
pathlib.Path('artifacts/av-start-check.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2));assert onset is not None and onset<=.1,'Audio starts late';assert gap<.15,'Raw capture stalls';assert all(a['longestUnplannedHoldSeconds']<.35 for a in actors if a['finishes']),'Actor motion holds'
