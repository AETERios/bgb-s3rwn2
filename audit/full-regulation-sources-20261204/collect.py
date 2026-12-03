from pathlib import Path
import requests,json,hashlib,concurrent.futures,re,fitz
ROOT=Path(__file__).resolve().parents[2];OUT=Path(__file__).parent;OLD=ROOT/'audit/pending-source-review-20261202';DOCS=OUT/'sources';DOCS.mkdir(exist_ok=True)
links=json.loads((OUT/'archive-links.json').read_text(encoding='utf-8'));old=json.loads((OLD/'source-manifest.json').read_text(encoding='utf-8'))
keys=['tech-normal-2014','tech-high-2014','beijing-normal-2021','beijing-high-2021','beijing-driving-2013','beijing-operation-2016','accident-ordinance-2007','accident-rule-2007','statistics-2020','driving-2012','operation-2015','safety-2014','dispatch-2017']
def collect(pair):
 key,e=pair;url=e['url'];dest=DOCS/(key+'.pdf');existing=next((x for x in old if x['url']==url and not ('北京' in e['title'] and '北京' not in x['title'])),None)
 try:
  # Reuse only a URL-identical cached original; the old dispatch entry duplicated a wrong title.
  if existing and not key.startswith('beijing') and (OLD/(existing['key']+'.pdf')).exists():dest=OLD/(existing['key']+'.pdf')
  elif not dest.exists():
   r=requests.get(url,timeout=(15,110));r.raise_for_status();assert r.content.startswith(b'%PDF'),'not PDF';dest.write_bytes(r.content)
  doc=fitz.open(dest);pages=[{'page':i+1,'text':page.get_text()} for i,page in enumerate(doc)];txt='\n\f\n'.join(x['text'] for x in pages)
  expected=re.search(r'《([^》]+)》',e['title']);assert not expected or re.sub(r'\s+','',expected[1]) in re.sub(r'\s+','',txt[:9000]),'document identity mismatch'
  (DOCS/(key+'.pages.json')).write_text(json.dumps(pages,ensure_ascii=False),encoding='utf-8');(DOCS/(key+'.txt')).write_text(txt,encoding='utf-8')
  return dict(key=key,title=e['title'],url=url,path=str(dest.relative_to(ROOT)).replace('\\','/'),pages=len(pages),sha256=hashlib.sha256(dest.read_bytes()).hexdigest(),textChars=len(txt),scope='北京局，仅作异局对照' if key.startswith('beijing') else '全国规章；原版文号及本次考试版本需分别核对',status='full_text_collected')
 except Exception as e:return dict(key=key,url=url,status='download_failed',error=str(e)[:160])
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:rows=list(ex.map(collect,zip(keys,links)))
(OUT/'source-manifest.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps({'collected':sum(x['status']=='full_text_collected' for x in rows),'failed':[x for x in rows if x['status']!='full_text_collected']},ensure_ascii=False))
