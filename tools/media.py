"""Local media inspection. All commands use argument lists, never shell strings."""
import argparse, json, pathlib, subprocess, statistics, sys

def probe(file):
    result=subprocess.run(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(file)],capture_output=True,text=True,check=True)
    return json.loads(result.stdout)

def verify(file):
    data=probe(file);video=next(s for s in data['streams'] if s['codec_type']=='video')
    num,den=map(int,video['avg_frame_rate'].split('/'));fps=num/den
    info={'file':str(file),'width':video['width'],'height':video['height'],'fps':fps,'duration':float(data['format']['duration']),'audio':any(s['codec_type']=='audio' for s in data['streams'])}
    # Verify decoding, not just header metadata.
    subprocess.run(['ffmpeg','-v','error','-i',str(file),'-f','null','-'],check=True)
    if abs(fps-60)>.01:raise ValueError(f'Expected 60 FPS, found {fps}')
    if video['width']*16!=video['height']*9:raise ValueError('Expected portrait 9:16')
    if not info['audio']:raise ValueError('Expected an audio track')
    print(json.dumps(info,indent=2));return info

def analyze(file,out):
    """Decode EVERY frame and measure visual change. This does not replace visual review."""
    data=probe(file);v=next(s for s in data['streams'] if s['codec_type']=='video')
    p=subprocess.Popen(['ffmpeg','-v','error','-i',str(file),'-an','-vf','scale=72:128,format=gray','-f','rawvideo','-'],stdout=subprocess.PIPE)
    size=72*128;previous=None;diffs=[];count=0
    while True:
        frame=p.stdout.read(size)
        if not frame:break
        if len(frame)!=size:raise ValueError('Incomplete frame')
        if previous is not None:diffs.append(sum(abs(a-b) for a,b in zip(frame,previous))/size)
        previous=frame;count+=1
    if p.wait()!=0:raise ValueError('Reference decoding failed')
    numerator,denominator=map(int,v['avg_frame_rate'].split('/'));fps=numerator/denominator
    # Candidate visual cuts, retained as evidence, not an assertion of semantic scene boundaries.
    peaks=[{'time':round((i+1)/fps,3),'change':round(d,3)} for i,d in enumerate(diffs) if d>max(12,statistics.mean(diffs)*5)]
    report={'source':str(file),'duration':data['format']['duration'],'width':v['width'],'height':v['height'],'fps':fps,'decodedFrames':count,'meanFrameChange':statistics.mean(diffs) if diffs else 0,'possibleCuts':peaks,'reviewNote':'Every frame decoded computationally. Human-style visual review sampled full timelines and dense action windows; audio not audited.'}
    target=pathlib.Path(out);target.parent.mkdir(parents=True,exist_ok=True);target.write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(f'{pathlib.Path(file).name}: {count} frames decoded; report {out}')

def main():
    parser=argparse.ArgumentParser();sub=parser.add_subparsers(dest='cmd',required=True)
    ver=sub.add_parser('verify');ver.add_argument('file')
    ref=sub.add_parser('analyze');ref.add_argument('file');ref.add_argument('--out',required=True)
    args=parser.parse_args()
    if args.cmd=='verify':verify(args.file)
    elif args.cmd=='analyze':analyze(args.file,args.out)
if __name__=='__main__':main()
