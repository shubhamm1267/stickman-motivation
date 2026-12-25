"""Import a licensed HumanML3D new_joints .npy into the runtime pose bank.

This accepts positions (frames,22,3), not 263-dimensional new_joint_vecs features.
No AMASS/SMPL data or weights are downloaded. Supply your own permitted data.
"""
import argparse
import hashlib
import json
from pathlib import Path
import numpy as np
from third_party.humanml_param import t2m_kinematic_chain


def convert(positions, source_fps=20):
    x = np.asarray(positions, dtype=float)
    if x.ndim != 3 or x.shape[1:] != (22, 3) or not 2 <= len(x) <= 12000:
        raise ValueError('Expected 2..12000 frames of HumanML3D new_joints (22,3) positions')
    if not np.isfinite(x).all() or not 1 <= source_fps <= 240:
        raise ValueError('Nonfinite positions or invalid source FPS')
    # Skeleton topology is from HumanML3D paramUtil.py (MIT, Chuan Guo).
    lengths = [np.linalg.norm(x[:, b]-x[:, a], axis=1)
               for chain in t2m_kinematic_chain for a, b in zip(chain, chain[1:])]
    if min(float(np.median(v)) for v in lengths) < 1e-6:
        raise ValueError('Degenerate HumanML3D skeleton')
    # Studio order: pelvis, neck, head, L shoulder/elbow/hand, R..., L hip/knee/ankle, R...
    mapped = x[:, [0, 12, 15, 16, 18, 20, 17, 19, 21, 1, 4, 7, 2, 5, 8]].copy()
    height = np.median(x[:, 15, 1]-np.minimum(x[:, 7, 1], x[:, 8, 1]))
    if height <= 0:
        raise ValueError('Input must be Y-up with head above ankles')
    mapped *= 1.5/height
    mapped[:, :, 1] -= mapped[:, [11, 14], 1].min()
    duration = (len(x)-1)/source_fps
    source_times = np.arange(len(x))/source_fps
    target_times = np.linspace(0, duration, int(np.ceil(duration*60))+1)
    frames = np.empty((len(target_times), 15, 3))
    for j in range(15):
        for k in range(3):
            frames[:, j, k] = np.interp(target_times, source_times, mapped[:, j, k])
    return {'duration': duration, 'frames': frames.round(4).tolist()}


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('file', type=Path)
    p.add_argument('--motion', required=True, choices=['walk','jog','sprint','crouch','climb','sit','stand','getup','pickup','interact','dance','idle','rest','carry','dodge','hit','wave','balance','lift','punch','kick','laugh'])
    p.add_argument('--license', required=True, help='Your data licence/permission receipt; recorded with output')
    p.add_argument('--fps', type=float, default=20)
    p.add_argument('--out', type=Path, default=Path('public/assets/motions/user-library.json'))
    a = p.parse_args()
    clip = convert(np.load(a.file, allow_pickle=False), a.fps)
    clip.update(sourceFile=a.file.name, sha256=hashlib.sha256(a.file.read_bytes()).hexdigest(), license=a.license)
    data = json.loads(a.out.read_text()) if a.out.exists() else {'sampleRate':60,'clips':{}}
    data['clips']['USER_'+a.motion] = clip
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text(json.dumps(data), encoding='utf-8')
    print(json.dumps({'motion':a.motion,'frames':len(clip['frames']),'duration':clip['duration'],'out':str(a.out)}))
