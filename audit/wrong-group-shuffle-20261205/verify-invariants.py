from pathlib import Path
import subprocess,re,json,tempfile,contextlib,io,shutil
ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).parent
old=subprocess.check_output(['git','show','9aca99f:index.html'],cwd=ROOT).decode('utf-8')
new=(ROOT/'index.html').read_text('utf-8')
checks=[]
def check(ok,name):
 checks.append({'name':name,'ok':bool(ok)})
 assert ok,name
pattern=r'<script\b[^>]*type="application/json"[^>]*>.*?</script>'
a=re.findall(pattern,old,re.S);b=re.findall(pattern,new,re.S)
check(len(a)==10 and a==b,'all ten embedded datasets remain byte-for-byte unchanged')
for name in ['plan','grade','recordRetryAttempt','refreshRetryQueue','startDay']:
 pattern_fn=r'^function '+name+r'\([^\n]*\{.*?^\}'
 x=re.search(pattern_fn,old,re.M|re.S);y=re.search(pattern_fn,new,re.M|re.S)
 check(x is not None and y is not None and x.group()==y.group(),'normal '+name+' logic unchanged')
for name in ['desktop.html','progress-sync.js']:
 check(subprocess.check_output(['git','show','9aca99f:'+name],cwd=ROOT).replace(b'\r\n',b'\n')==(ROOT/name).read_bytes().replace(b'\r\n',b'\n'),name+' unchanged')
check((HERE/'wrong-groups.js').read_text('utf-8') in new,'reviewable helper exactly matches installed runtime')
check('shiguang-unified-20261205-v10-r62' in new and 'shiguang-unified-20261205-v10-r62' in (ROOT/'sw.js').read_text('utf-8'),'page and service worker use r61')
# Validate the one-shot installer against its original base in an isolated directory.
with tempfile.TemporaryDirectory(prefix='shiguang-wrong-installer-') as tmp:
 target=Path(tmp);audit=target/'audit'/'wrong-groups-20261205';audit.mkdir(parents=True)
 (target/'index.html').write_text(old,'utf-8')
 (target/'sw.js').write_bytes(subprocess.check_output(['git','show','9aca99f:sw.js'],cwd=ROOT))
 shutil.copyfile(HERE/'wrong-groups.js',audit/'wrong-groups.js')
 with contextlib.redirect_stdout(io.StringIO()):exec(compile((HERE/'apply.py').read_text('utf-8'),str(audit/'apply.py'),'exec'),{'__file__':str(audit/'apply.py')})
 check((target/'index.html').read_text('utf-8')==new,'installer reproduces final page from r61 exactly')
 check((target/'sw.js').read_text('utf-8')==(ROOT/'sw.js').read_text('utf-8'),'installer reproduces service worker')
report={'passed':len(checks),'checks':checks}
(HERE/'invariants.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf-8')
print(json.dumps({'passed':len(checks),'datasetsUnchanged':10}))
