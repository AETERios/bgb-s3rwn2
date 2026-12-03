from pathlib import Path
import subprocess,re,json,tempfile
ROOT=Path(__file__).resolve().parents[2]
s=(ROOT/'index.html').read_text(encoding='utf-8')
before=subprocess.check_output(['git','show','97e4151:index.html'],cwd=ROOT).decode('utf-8')
def datasets(text):
 result={}
 for attrs,code in re.findall(r'<script([^>]*)>(.*?)</script>',text,re.S):
  if 'application/json' not in attrs:continue
  key=re.search(r'id="([^"]+)"',attrs)
  if key:result[key[1]]=code
 return result
a=datasets(before);b=datasets(s);checks=[]
def check(ok,label):
 assert ok,label
 checks.append(label)
check(len(a)==len(b)==10,'all ten embedded JSON datasets present')
for key in a:
 if key!='objective-explanation-data':check(a[key]==b[key],key+' unchanged byte for byte')
x=json.loads(a['objective-explanation-data']);y=json.loads(b['objective-explanation-data'])
xm={e['id']:e for e in x['entries']};ym={e['id']:e for e in y['entries']}
check(xm is not None and ym is not None,'target objective explanation located')
check(xm.keys()==ym.keys(),'objective explanation IDs unchanged')
check(all(xm[k]==ym[k] for k in xm if k!='U-X-M0292'),'all other objective explanations unchanged')
check([v['shouldSelect'] for v in xm['U-X-M0292']['options']]==[v['shouldSelect'] for v in ym['U-X-M0292']['options']],'option answer polarity unchanged')
check(ym['U-X-M0292']['status']=='verified_web','official source status verified')
node='C:/Users/eilot/.workbuddy/binaries/node/versions/22.22.2-3/node.exe'
with tempfile.TemporaryDirectory(prefix='shiguang-syntax-') as tmp:
 for i,(attrs,code) in enumerate(re.findall(r'<script([^>]*)>(.*?)</script>',s,re.S)):
  if 'application/json' in attrs or 'src=' in attrs:continue
  f=Path(tmp)/('inline-'+str(i)+'.js');f.write_text(code,encoding='utf-8');subprocess.run([node,'--check',str(f)],check=True,capture_output=True)
for name in ['sw.js','progress-sync.js']:subprocess.run([node,'--check',str(ROOT/name)],check=True,capture_output=True)
check(True,'inline runtime, service worker and progress sync syntax valid')
(Path(__file__).parent/'data-verification.json').write_text(json.dumps({'checks':checks,'count':len(checks)},ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'checks':len(checks),'unchangedDatasets':9,'objectiveChangedOnly':'U-X-M0292'}))
