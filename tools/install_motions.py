from pathlib import Path
import hashlib,urllib.request,zipfile,subprocess
root=Path(__file__).resolve().parents[1]
base=root/'tools/.vendor/animations';base.mkdir(parents=True,exist_ok=True)
archive=base/'cc0-animations.zip'
url='https://github.com/Kinemiq/free-game-animations/releases/download/v1.0/KinemIQ_Free_Animations_CC0_GLB.zip'
if not archive.exists():
 with urllib.request.urlopen(url,timeout=90) as response: archive.write_bytes(response.read(10*1024*1024))
expected='64ca5ab4a92c9da079c5e88ca509391b0a58a24ccf2a1307b16e2f0fc6b23ffc'
if hashlib.sha256(archive.read_bytes()).hexdigest()!=expected: raise ValueError('Animation archive checksum mismatch')
with zipfile.ZipFile(archive) as z:
 for item in z.infolist():
  if not (base/item.filename).resolve().is_relative_to(base.resolve()): raise ValueError('Unsafe archive path')
 z.extractall(base)
for script in ['scripts/bake-motions.mjs','scripts/build-stickman.mjs']:
 subprocess.run(['node',script],cwd=root,check=True)
print('CC0 rigged stickman and 35 animation clips installed.')
