"""Check cited excerpts against the saved full texts, independently of rendering."""
from pathlib import Path
import json,re
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(__file__).parent
SOURCE=ROOT/'audit/full-regulation-sources-20261204/sources'
data=json.loads((ROOT/'explanation-evidence.json').read_text('utf-8'))
def norm(t):
    t=t.translate(str.maketrans({'ꎬ':'，','ꎮ':'。','«':'《','»':'》'}))
    return re.sub(r'[\s，,。；;：:、（）()“”‘’"·]','',t)
books={};failed=[];checked=0
for id,ref in data['sources'].items():
    key=ref.get('sourceKey')
    if not key or not ref.get('quote'):continue
    if key not in books:
        p=SOURCE/(key+'.pages.json')
        pages=json.loads(p.read_text('utf-8')) if p.exists() else [{'text':(SOURCE/(key+'.txt')).read_text('utf-8')}]
        raw=''.join(p['text'] for p in pages)
        clean=''.join(re.sub(r'(?m)^\s*(?:[—-]\s*)?\d+\s*(?:[—-]\s*)?$','',p['text']) for p in pages)
        books[key]=(norm(raw),norm(clean))
    checked+=1
    fragments=[norm(x) for x in ref['quote'].split('……') if norm(x)]
    if not all(any(fragment in text for text in books[key]) for fragment in fragments):failed.append({'ref':id,'source':key})
report={'checked':checked,'sourceDocuments':len(books),'failed':failed}
(OUT/'evidence-verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf-8')
print(json.dumps({'checked':checked,'sourceDocuments':len(books),'failed':len(failed)}))
if failed:
    print(json.dumps(failed[:8]));raise SystemExit(1)
