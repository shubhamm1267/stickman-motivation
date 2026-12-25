"""Build the tiny C++ debris baker with a system compiler or local Zig toolchain."""
import pathlib, shutil, subprocess, sys, json, os
ROOT=pathlib.Path(__file__).resolve().parents[1]
out=ROOT/'native'/'build'; out.mkdir(parents=True,exist_ok=True)
exe=out/('particles.exe' if sys.platform=='win32' else 'particles')
compiler=shutil.which('clang++') or shutil.which('g++')
if compiler:
    command=[compiler,'-std=c++17','-O2',str(ROOT/'native/particles.cpp'),'-o',str(exe)]
else:
    zig=ROOT/'tools/.vendor/ziglang/zig.exe'
    if not zig.exists():
        raise SystemExit('Install a C++ compiler, or: python -m pip install --target tools/.vendor ziglang')
    command=[str(zig),'c++','-nostdlib++','-std=c++17','-O2',str(ROOT/'native/particles.cpp'),'-o',str(exe)]
env=dict(os.environ,ZIG_GLOBAL_CACHE_DIR=str(out/'zig-cache'),TEMP=str(ROOT/'tools/.tmp'),TMP=str(ROOT/'tools/.tmp'))
subprocess.run(command,check=True,cwd=ROOT,env=env)
result=subprocess.run([str(exe),'1729'],capture_output=True,text=True,check=True)
data=json.loads(result.stdout)
assert len(data['particles'])==64 and all(p['flight']>0 for p in data['particles'])
target=ROOT/'public/assets/particles.json';target.parent.mkdir(parents=True,exist_ok=True)
target.write_text(json.dumps(data,indent=2),encoding='utf-8')
print(f'Built C++ particle baker; {len(data["particles"])} trajectories installed.')
