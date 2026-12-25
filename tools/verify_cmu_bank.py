"""Check the whole compact bank; this is numerical QA, not contact/acting approval."""
from pathlib import Path
import hashlib,json
import numpy as np

root=Path(__file__).resolve().parents[1]
bank=root/'public/assets/motions/cmu'
catalog=json.loads((bank/'catalog.json').read_text())
errors=[];largest_drift=0;total_bytes=0
for entry in catalog['clips']:
    if entry['status']!='ready':
        errors.append({'id':entry['id'],'error':entry.get('error',entry['status'])});continue
    try:
        data=(bank/(entry['id'][4:]+'.bin')).read_bytes();total_bytes+=len(data)
        assert hashlib.sha256(data).hexdigest()==entry['binarySha256'],'Binary checksum mismatch'
        assert len(data)==entry['frames']*90,'Truncated capture'
        assert entry['frames']>=2 and entry['duration']>0 and entry['skippedTPose'],'Invalid timeline'
        poses=np.frombuffer(data,dtype='<i2').reshape(-1,15,3)[::max(1,entry['frames']//64)].astype(np.float32)*entry['quantization']
        assert np.isfinite(poses).all(),'Nonfinite joint positions'
        assert np.abs(poses[:,0,[0,2]]).max()<.001,'Root travel was not removed'
        for a,b in [(3,4),(4,5),(6,7),(7,8),(9,10),(10,11),(12,13),(13,14)]:
            lengths=np.linalg.norm(poses[:,a]-poses[:,b],axis=1)
            drift=float(np.max(np.abs(lengths-np.median(lengths))))
            largest_drift=max(largest_drift,drift)
            assert drift<max(.005,entry['quantization']*8),f'Changing limb length {a}-{b}: {drift}'
    except Exception as e:errors.append({'id':entry['id'],'error':str(e)})
report={'indexed':catalog['total'],'ready':catalog['ready'],'checked':catalog['total'],'binaryMiB':round(total_bytes/1048576,2),'largestLimbDrift':largest_drift,'errors':errors,'visualContactApproval':False}
(root/'artifacts/cmu-bank-verification.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report))
if errors:raise SystemExit(1)
