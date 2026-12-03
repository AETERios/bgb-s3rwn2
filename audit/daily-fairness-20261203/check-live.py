import urllib.request,subprocess,time,hashlib,json,concurrent.futures,sys
from pathlib import Path
R=Path(__file__).resolve().parents[2];BASE='https://aeterios.github.io/bgb-s3rwn2/';VERSION='shiguang-unified-20261203-v10-r59';STAMP=str(time.time_ns())
def fetch(name):
 req=urllib.request.Request(BASE+name+'?verify='+STAMP,headers={'Cache-Control':'no-cache','User-Agent':'Shiguang-release-verification'})
 with urllib.request.urlopen(req,timeout=110) as r:return r.read()
try:
 sw=fetch('sw.js')
 if VERSION.encode() not in sw:
  print(json.dumps(dict(deployed=False,reason='GitHub Pages has not served r59 yet')));sys.exit(3)
 def verify(name):
  b=sw if name=='sw.js' else fetch(name);head=subprocess.check_output(['git','show','HEAD:'+name],cwd=R)
  return dict(file=name,matchesHead=b==head,bytes=len(b),sha256=hashlib.sha256(b).hexdigest())
 with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:rows=list(pool.map(verify,['index.html','sw.js','progress-sync.js','desktop.html']))
 report=dict(commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=R,text=True).strip(),version=VERSION,files=rows)
 (Path(__file__).parent/'publish-verification.json').write_text(json.dumps(report,indent=2),'utf-8')
 print(json.dumps(dict(version=VERSION,files=[dict(file=x['file'],matchesHead=x['matchesHead']) for x in rows])))
 sys.exit(0 if all(x['matchesHead'] for x in rows) else 4)
except Exception as e:
 print(type(e).__name__+': '+str(e));sys.exit(1)
