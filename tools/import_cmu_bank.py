"""Import every CMU BVH with verified Git blob hashes and bounded, lazy-load pose files.

FK channel order follows studioigor's MIT bvh_probe.py (notice ships in motions/licenses).
Raw sources remain outside the app; the browser loads only story-selected compact clips.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.request import urlopen, Request
import argparse, hashlib, json, re, time, threading
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'tools/.vendor/references/cmu-mocap'
OUT=ROOT/'public/assets/motions/cmu'
JOINTS=['Hips','Neck','Head','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot']

def classify(description):
    d=description.lower()
    rules=[('dance',r'danc|ballet|salsa|waltz|samba|tango|jazz|swing dance'),('climb',r'climb|ladder|hang|playground'),('exercise',r'push.?up|sit.?up|squat|lunge|jumping.?jack|calisthen|exercise|workout'),('stretch',r'stretch|yoga|tai.?chi|warm.?up'),('crawl',r'crawl|creep'),('roll',r'roll|somersault|cartwheel|flip|tumble'),('jump',r'jump|hop|leap|skip'),('run',r'run|jog|sprint'),('walk',r'walk|stair|step|stroll'),('combat',r'punch|kick|box|karate|martial|fight|sword'),('sport',r'basket|soccer|football|golf|tennis|baseball|swim|ball|sport'),('work',r'carry|lift|pick|shovel|hammer|sweep|wash|dig|push|pull'),('balance',r'balanc|stand on one|one.?leg'),('gesture',r'wave|laugh|talk|gestur|point|signal|salute|shrug'),('recovery',r'sit|kneel|bend|crouch|stand up|lie|lay|reclin')]
    category=next((name for name,pat in rules if re.search(pat,d)),'other')
    contact=bool(re.search(r'ball|bat\b|golf|tennis|racket|sword|object|box\b|chair|stool|seat|table|ladder|climb|playground|shovel|hammer|carry|lift|pick|push|pull|partner|person|another|handshake|hug|grab|reach for',d))
    # Full bank is available for playback/review. Automatic empty-hand drills need
    # a literal supported description and must not silently substitute prop contacts.
    auto=category in ['exercise','stretch','crawl','roll','jump','balance','recovery'] and not contact and not re.search(r'danc|unknown|suicid|drunk|injur|dying|death|seizure',d)
    return category,contact,auto

def parse_header(text):
    header,motion=text.split('MOTION',1);tokens=iter(header.split());names=[];parents=[];offset=[];channels=[];stack=[];end=False
    for token in tokens:
        if token in ('ROOT','JOINT'):
            names.append(next(tokens));parents.append(stack[-1] if stack else -1);offset.append(None);channels.append([]);stack.append(len(names)-1)
        elif token=='End': next(tokens);end=True
        elif token=='OFFSET':
            v=[float(next(tokens)) for _ in range(3)]
            if not end: offset[stack[-1]]=v
        elif token=='CHANNELS': channels[stack[-1]]=[next(tokens) for _ in range(int(next(tokens)))]
        elif token=='}':
            if end:end=False
            else:stack.pop()
    match=re.match(r'\s*Frames:\s*(\d+)\s*Frame Time:\s*([\d.eE+-]+)\s*',motion)
    if not match:raise ValueError('Invalid BVH motion header')
    width=sum(map(len,channels));values=np.fromstring(motion[match.end():],sep=' ',dtype=np.float32)
    if len(values)!=int(match[1])*width:raise ValueError('Truncated BVH channel data')
    return names,parents,offset,channels,values.reshape(-1,width),float(match[2])

def bake(data):
    names,parents,offset,channels,source,dt=parse_header(data.decode('latin-1'))
    if len(source)<3 or not np.isfinite(source).all():raise ValueError('Empty or nonfinite capture')
    duration=(len(source)-2)*dt
    indices=np.minimum(len(source)-1,1+np.rint(np.linspace(0,len(source)-2,max(2,int(np.ceil(duration*30))+1))).astype(int))
    # Include source T-pose only for body scale calibration; never publish it as animation.
    frames=source[np.concatenate(([0],indices))];n=len(frames);glob=[];col=0
    for j,chans in enumerate(channels):
        transform=np.tile(np.eye(4,dtype=np.float32),(n,1,1));transform[:,:3,3]=offset[j]
        rotation=np.tile(np.eye(3,dtype=np.float32),(n,1,1))
        for ch in chans:
            values=frames[:,col];col+=1;axis='XYZ'.index(ch[0].upper())
            if ch.lower().endswith('position'):transform[:,axis,3]+=values
            else:
                angle=np.deg2rad(values);c=np.cos(angle);s=np.sin(angle);r=np.tile(np.eye(3,dtype=np.float32),(n,1,1));a,b=[(1,2),(2,0),(0,1)][axis];r[:,a,a]=r[:,b,b]=c;r[:,a,b]=-s;r[:,b,a]=s;rotation=rotation@r
        transform[:,:3,:3]=rotation;glob.append(transform if parents[j]<0 else glob[parents[j]]@transform)
    points=np.stack([glob[names.index(name)][:,:3,3] for name in JOINTS],axis=1)
    height=points[0,2,1]-min(points[0,11,1],points[0,14,1])
    if not .1<height<1000:raise ValueError('Invalid calibrated skeleton height')
    points=points[1:]*1.5/height;travel=(points[-1,0]-points[0,0]).tolist()
    points[:,:,0]-=points[:,0:1,0];points[:,:,2]-=points[:,0:1,2]
    floor=float(np.percentile(points[:,[11,14],1],1));points[:,:,1]-=floor
    if not np.isfinite(points).all():raise ValueError('Nonfinite joint positions')
    quant=max(float(np.abs(points).max())/32760,1/10000)
    packed=np.rint(points/quant).astype('<i2').tobytes()
    return packed,{'duration':round(duration,6),'frames':len(points),'sampleRate':round((len(points)-1)/duration,5),'sourceRate':round(1/dt,3),'quantization':quant,'rootTravel':travel,'skippedTPose':True,'codec':'i16le-15x3','bounds':[round(float(points.min()),4),round(float(points.max()),4)]}

def build_catalog(tree):
    rows={};subject=''
    for line in (SOURCE/'cmu-mocap-index-text.txt').read_text(encoding='utf-8',errors='replace').splitlines():
        m=re.match(r'Subject #\d+ \((.*)\)',line.strip())
        if m:subject=m[1]
        m=re.match(r'(\d+_\d+)\s+(.*)',line.strip())
        if m:rows[m[1]]=(m[2],subject)
    result=[]
    for item in tree['tree']:
        if not item['path'].endswith('.bvh'):continue
        id=Path(item['path']).stem;description,subject=rows.get(id,('Unlabelled capture',''));category,contact,auto=classify(description)
        result.append({'id':'cmu:'+id,'label':description,'subject':subject,'category':category,'requiresContact':contact,'automaticCandidate':auto,'path':item['path'],'gitBlobSha':item['sha'],'sourceBytes':item['size'],'url':'/assets/motions/cmu/'+id+'.bin','status':'indexed'})
    return result

def import_one(item):
    file=SOURCE/item['path'];id=item['id'].split(':')[1];meta=OUT/(id+'.json');binary=OUT/(id+'.bin')
    if meta.exists() and binary.exists():
        try:
            cached=json.loads(meta.read_text())
            if cached.get('gitBlobSha')==item['gitBlobSha'] and binary.stat().st_size==cached['frames']*90 and hashlib.sha256(binary.read_bytes()).hexdigest()==cached.get('binarySha256'):return {**item,**cached,'status':'ready'}
        except (ValueError,KeyError):pass
    data=None
    if file.exists():data=file.read_bytes()
    def valid(b):return len(b)==item['sourceBytes'] and hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==item['gitBlobSha']
    if data is None or not valid(data):
        for attempt in range(4):
            try:
                with urlopen(Request('https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/master/'+item['path'],headers={'User-Agent':'stickman-motion-importer'}),timeout=90) as r:data=r.read(item['sourceBytes']+1)
                if not valid(data):raise ValueError('Source Git blob hash mismatch')
                file.parent.mkdir(parents=True,exist_ok=True);file.write_bytes(data);break
            except Exception:
                if attempt==3:raise
                time.sleep(attempt+1)
    packed,stats=bake(data);metadata={**stats,'gitBlobSha':item['gitBlobSha'],'sha256':hashlib.sha256(data).hexdigest(),'binarySha256':hashlib.sha256(packed).hexdigest()}
    tmp=binary.with_suffix('.bin.tmp');tmp.write_bytes(packed);tmp.replace(binary)
    tmp=meta.with_suffix('.json.tmp');tmp.write_text(json.dumps(metadata));tmp.replace(meta);return {**item,**metadata,'status':'ready'}

def main():
    p=argparse.ArgumentParser();p.add_argument('--workers',type=int,default=8);p.add_argument('--limit',type=int);args=p.parse_args();OUT.mkdir(parents=True,exist_ok=True)
    tree=json.loads((ROOT/'tools/.vendor/references/cmu-tree.json').read_text());catalog=build_catalog(tree)
    def save():
        doc={'source':'https://github.com/una-dinosauria/cmu-mocap','credit':'CMU Graphics Lab; NSF EIA-0196217; BVH conversion Bruce Hahne','license':'See ../CMU-READMEFIRST.txt','joints':JOINTS,'total':len(catalog),'ready':sum(v['status']=='ready' for v in catalog),'clips':catalog}
        target=OUT/'catalog.json';tmp=target.with_suffix('.tmp');tmp.write_text(json.dumps(doc));tmp.replace(target)
    save();items=catalog[:args.limit] if args.limit else catalog;indices={v['id']:i for i,v in enumerate(catalog)};done=0;errors=[];start=time.time()
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures={pool.submit(import_one,item):item for item in items}
        for future in as_completed(futures):
            item=futures[future];done+=1
            try:catalog[indices[item['id']]]=future.result()
            except Exception as e:catalog[indices[item['id']]]={**item,'status':'error','error':str(e)[:200]};errors.append(item['id'])
            if done%25==0 or done==len(items):save();print(json.dumps({'processed':done,'total':len(items),'ready':sum(v['status']=='ready' for v in catalog),'errors':len(errors),'elapsedSeconds':round(time.time()-start)}),flush=True)
    save();print(json.dumps({'finished':True,'errors':errors}),flush=True)

if __name__=='__main__':main()
