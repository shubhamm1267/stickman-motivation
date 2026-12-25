"""Fetch only the CMU action clips the studio uses, then bake them with Three.js."""
from pathlib import Path
from urllib.request import urlopen
from concurrent.futures import ThreadPoolExecutor
import subprocess
import json
import hashlib

root = Path(__file__).resolve().parents[1]
dest = root/'tools/.vendor/references/cmu-mocap'
checksums = json.loads((root/'tools/cmu-source-lock.json').read_text())
files = ['READMEFIRST.txt'] + [f'data/{i.split("_")[0].zfill(3)}/{i}.bvh'
                            for i in ['13_26','49_18','02_06','02_05','10_01','13_14']]

def download(file):
    target = dest/file
    if not target.exists():
        with urlopen('https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/master/'+file, timeout=30) as response:
            data = response.read(16*1024*1024+1)
        if len(data) > 16*1024*1024:
            raise ValueError('Unexpectedly large motion file')
        if file in checksums and hashlib.sha256(data).hexdigest() != checksums[file]:
            raise ValueError('Motion source checksum changed: '+file)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    if file in checksums and hashlib.sha256(target.read_bytes()).hexdigest() != checksums[file]:
        raise ValueError('Cached motion checksum mismatch: '+file)
    return file

if __name__ == '__main__':
    for file in ThreadPoolExecutor(4).map(download, files):
        print(file)
    subprocess.run(['node','scripts/bake-cmu-motions.mjs'], cwd=root, check=True)
