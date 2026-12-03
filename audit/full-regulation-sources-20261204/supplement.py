from pathlib import Path
import requests,json,hashlib,concurrent.futures,re,fitz
from bs4 import BeautifulSoup
OUT=Path(__file__).parent; DOCS=OUT/'sources'
queue=[
 ('charter-2022','中国共产党章程（2022年）','https://www.12371.cn/special/zggcdzc/zggcdzcqw/'),
 ('labor-law','中华人民共和国劳动法','https://www.samr.gov.cn/zw/zfxxgk/fdzdgknr/bgt/art/2023/art_d9aa750028b14b99a776cb93726a360d.html'),
 ('civil-code','中华人民共和国民法典','https://fgw.sh.gov.cn/cmsres/c5/c5a58ca002d6457b876b1eb7cf48b25b/68190f121f0594096543923249591a4b.pdf'),
 ('dispatch-high-catalog','铁路运输调度规则（高速铁路部分）目录','https://source.nra.gov.cn/xxgk/gkml/ztjg/gfzd/gfxw/zuti/other/201802/t20180222_327741.shtml'),
]
def get(e):
 key,title,url=e
 try:
  r=requests.get(url,timeout=(12,50));r.raise_for_status();b=r.content
  if b.startswith(b'%PDF'):
   (DOCS/(key+'.pdf')).write_bytes(b);doc=fitz.open(stream=b,filetype='pdf');pages=[{'page':i+1,'text':p.get_text()} for i,p in enumerate(doc)];text='\n\f\n'.join(p['text'] for p in pages);(DOCS/(key+'.pages.json')).write_text(json.dumps(pages,ensure_ascii=False),'utf-8')
  else:
   r.encoding=r.apparent_encoding;s=BeautifulSoup(r.text,'html.parser');(DOCS/(key+'.html')).write_text(r.text,'utf-8')
   for t in s(['script','style','nav','header','footer']):t.decompose()
   text=s.get_text('\n',strip=True)
  (DOCS/(key+'.txt')).write_text(text,'utf-8')
  return dict(key=key,title=title,url=url,status='text_collected' if len(text)>800 else 'catalog_only',textChars=len(text),sha256=hashlib.sha256(b).hexdigest())
 except Exception as x:return dict(key=key,title=title,url=url,status='fetch_failed',error=str(x)[:120])
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:a=list(pool.map(get,queue))
(OUT/'supplement-manifest.json').write_text(json.dumps(a,ensure_ascii=False,indent=2),'utf-8');print(json.dumps([{k:v for k,v in x.items() if k in ['key','status','textChars']} for x in a]))
