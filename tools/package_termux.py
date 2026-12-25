"""Create a private portable project ZIP; never edits or deletes source assets."""
from pathlib import Path, PurePosixPath
import json,zipfile,hashlib,posixpath

root=Path(__file__).resolve().parents[1]
out=root/'release';out.mkdir(exist_ok=True)
archive=out/'stickman-motivation-termux.zip'
prefix='stickman-motivation/'
manifest=json.loads((root/'public/assets/manifest.json').read_text())
models=set();excluded=[];assets=[]
for asset in manifest['assets']:
    if asset['role']=='model':
        file=root/'public'/asset['localUrl'].lstrip('/')
        gltf=json.loads(file.read_text())
        vertices=sum(gltf.get('accessors',[])[p['attributes']['POSITION']]['count'] for m in gltf.get('meshes',[]) for p in m.get('primitives',[]))
        if vertices>22000:
            excluded.append({'id':asset['id'],'vertices':vertices});continue
        models.add(asset['id'])
    assets.append(asset)
manifest['assets']=assets
files=[]
for file in root.iterdir():
    if file.is_file() and file.suffix.lower() not in ['.cmd','.bat','.exe','.zip','.log']:
        files.append(file)
for directory in ['src','server','remotion','scripts','tests','native','tools','public','data/music','data/sounds','dist/studio']:
    for file in (root/directory).rglob('*'):
        if not file.is_file() or file.is_symlink():continue
        rel=file.relative_to(root);parts=rel.parts
        if any(p in ['.vendor','.tmp','__pycache__','node_modules','.angular'] for p in parts):continue
        if parts[0]=='native' and 'build' in parts:continue
        if file.suffix.lower() in ['.exe','.dll','.pdb','.pyc','.log']:continue
        if parts[:2]==('tools','director-reference') and file.suffix.lower() in ['.mp4','.webm','.m4a','.mp3','.wav','.ogg','.flac']:continue
        if parts[:2]==('dist','studio') and 'assets' in parts:continue
        if parts[:3]==('public','assets','models') and len(parts)>3 and parts[3] not in models:continue
        files.append(file)
files=sorted(set(files),key=lambda p:p.as_posix())
with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6,allowZip64=True) as z:
    for file in files:
        rel=file.relative_to(root).as_posix();name=prefix+rel
        data=json.dumps(manifest,indent=2).encode() if rel=='public/assets/manifest.json' else file.read_bytes()
        info=zipfile.ZipInfo(name);info.create_system=3;info.compress_type=zipfile.ZIP_DEFLATED
        info.external_attr=(0o100600 if rel=='.env' else 0o100755 if rel.endswith('.sh') else 0o100644)<<16
        z.writestr(info,data)
with zipfile.ZipFile(archive) as z:
    names=set(z.namelist());assert z.testzip() is None
    assert z.read(prefix+'.env')==(root/'.env').read_bytes()
    for required in ['server/index.mjs','dist/studio/browser/index.html','public/assets/motions/library.json','public/assets/motions/cmu-library.json','data/music/manifest.json','start-termux.sh','package-lock.json']:
        assert prefix+required in names,required
    for asset in assets:
        name=prefix+'public/'+asset['localUrl'].lstrip('/');assert name in names,name
        if asset['role']=='model':
            g=json.loads(z.read(name))
            for item in g.get('buffers',[])+g.get('images',[]):
                uri=item.get('uri','')
                if uri and not uri.startswith('data:'):
                    path=posixpath.normpath(posixpath.dirname(name)+'/'+uri);assert path in names,path
    assert not any('/node_modules/' in name or '/.vendor/' in name or name.endswith('.exe') for name in names)
sha=hashlib.sha256(archive.read_bytes()).hexdigest()
(archive.with_suffix('.zip.sha256')).write_text(sha+'  '+archive.name+'\n')
report={'archive':str(archive),'sizeMiB':round(archive.stat().st_size/1048576,2),'files':len(files),'cachedModelsIncluded':len(models),'unusedHeavyModelsOmitted':excluded,'envIncludedUnchanged':True,'crcCheck':'pass','assetDependencyCheck':'pass','androidDeviceTested':False,'sha256':sha}
(out/'termux-package-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
