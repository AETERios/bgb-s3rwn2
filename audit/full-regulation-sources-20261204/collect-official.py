from pathlib import Path
import requests,json,hashlib,re,concurrent.futures,fitz
from bs4 import BeautifulSoup
OUT=Path(__file__).parent;DOCS=OUT/'sources';DOCS.mkdir(exist_ok=True)
queue=json.loads((OUT/'official-queue.json').read_text(encoding='utf-8'))
def get(e):
 try:
  r=requests.get(e['url'],timeout=(12,45));r.raise_for_status();b=r.content
  if b.startswith(b'%PDF'):
   file=DOCS/(e['key']+'.pdf');file.write_bytes(b);doc=fitz.open(file);pages=[dict(page=i+1,text=p.get_text()) for i,p in enumerate(doc)];text='\n\f\n'.join(x['text'] for x in pages);attachments=[]
   (DOCS/(e['key']+'.pages.json')).write_text(json.dumps(pages,ensure_ascii=False),encoding='utf-8')
  else:
   r.encoding=r.apparent_encoding;html=r.text;(DOCS/(e['key']+'.html')).write_text(html,encoding='utf-8');s=BeautifulSoup(html,'html.parser')
   attachments=[dict(title=a.get_text(' ',strip=True),url=requests.compat.urljoin(r.url,a['href'])) for a in s.select('a[href]') if re.search(r'\.(pdf|docx?)(?:[?#]|$)',a['href'],re.I)]
   candidates=[]
   for sel in ['.TRS_Editor','.TRS_UEDITOR','#UCAP-CONTENT','#UCAP_CONTENT','#zoom','#Zoom','.article-content','.article_content','.content', 'article']:
    for tag in s.select(sel):
     candidates.append(tag.get_text('\n',strip=True))
   for tag in s(['script','style','nav','header','footer']):tag.decompose()
   text=max(candidates,key=len) if candidates else s.get_text('\n',strip=True)
  (DOCS/(e['key']+'.txt')).write_text(text,encoding='utf-8')
  return dict(**e,status='text_collected' if len(text)>800 else 'attachment_or_catalog_only',textChars=len(text),sha256=hashlib.sha256(b).hexdigest(),attachments=attachments)
 except Exception as x:return dict(**e,status='fetch_failed',error=str(x)[:170])
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:rows=list(pool.map(get,queue))
(OUT/'official-manifest.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps([dict(key=x['key'],title=x['title'],status=x['status'],chars=x.get('textChars'),attachments=len(x.get('attachments',[]))) for x in rows],ensure_ascii=False))
