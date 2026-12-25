"""Match the actual reference waveform, rather than mistaking an early SFX for music."""
import json,pathlib,subprocess,sys
import numpy as np

file=pathlib.Path(sys.argv[1]).resolve()
meta=json.loads(file.with_suffix('.json').read_text(encoding='utf-8'))
root=pathlib.Path(__file__).resolve().parents[1]
reference=root/'data/music'/pathlib.Path(meta['music']['url']).name
rate=4000
def decode(path,seconds):
    return np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-t',str(seconds),'-ac','1','-ar',str(rate),'-f','f32le','-']),dtype='<f4').astype(np.float64)

audio=decode(file,8)
source=decode(reference,3)
reference_at=1.0
template=source[int(reference_at*rate):int((reference_at+1.2)*rate)]
template=template-template.mean()
n=len(template)
correlation=np.correlate(audio,template,mode='valid')
sums=np.r_[0,np.cumsum(audio)]
powers=np.r_[0,np.cumsum(audio*audio)]
energy=powers[n:]-powers[:-n]-(sums[n:]-sums[:-n])**2/n
scores=correlation/(np.linalg.norm(template)*np.sqrt(np.maximum(energy,1e-12)))
peak=int(np.argmax(scores))
delay=peak/rate-reference_at+meta.get('musicSourceOffset',0)
report={'file':str(file),'reference':str(reference),'referenceMatch':float(scores[peak]),'musicDelayFromFirstVideoFrameSeconds':round(delay,5),'note':'Correlation against the supplied reference mix. A sound effect at time zero alone cannot pass this check.'}
out=root/'artifacts/music-sync-check.json';out.write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps(report,indent=2))
assert scores[peak]>.65,'Could not identify the actual reference music in the opening'
assert abs(delay)<.15,'Reference music does not align with the first video frames'
