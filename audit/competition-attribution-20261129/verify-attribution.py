from pathlib import Path
import re,json,zipfile,xml.etree.ElementTree as E,subprocess,hashlib
ROOT=Path(__file__).resolve().parents[2]
SOURCE=Path('C:/Users/eilot/Desktop/杂项/080144757_2023年调度职业竞赛背规等参考试题（机车调度）/2023年全路机车调度员职业竞赛题库（20230613版）/客观试题汇总（不含计算题）.xlsx')
html=(ROOT/'index.html').read_text('utf-8');before=subprocess.check_output(['git','show','85fc18d:index.html'],cwd=ROOT).decode('utf-8')
def datasets(text):
 return {re.search(r'id="([^"]+)"',tag)[1]:json.loads(body) for tag,body in re.findall(r'<script([^>]*type="application/json"[^>]*)>(.*?)</script>',text,re.S)}
after=datasets(html);assert after==datasets(before)
collection=after['jidiao-merged-data'] if 'jidiao-merged-data' in after else next(d for d in after.values() if isinstance(d,dict) and 'originals' in d)
originals={o['sourceId']:o for o in collection['originals'] if o['sourceId'].startswith('JM-X-')}
ns={'m':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'};checked=0;nonempty=0;empty=0;counts={};practice=set()
with zipfile.ZipFile(SOURCE) as z:
 strings=[''.join(e.itertext()) for e in E.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si',ns)]
 for sheet,kind in [(1,'S'),(2,'M'),(3,'F'),(4,'J')]:
  count=0
  for row in E.fromstring(z.read(f'xl/worksheets/sheet{sheet}.xml')).findall('m:sheetData/m:row',ns)[2:]:
   values={re.sub(r'\d','',c.get('r')):(strings[int(c.find('m:v',ns).text)] if c.get('t')=='s' else ''.join(c.itertext())) for c in row.findall('m:c',ns)}
   if not values.get('A','').isdigit():continue
   sid=f"JM-X-{kind}{int(values['A']):04d}";source=originals[sid]
   assert source['row']==int(row.get('r'))
   for column,label in [('I','出处'),('J','具体条文')]:
    pattern=r'(?:^|\n)出处：([\s\S]*?)(?=\n具体条文：|$)' if label=='出处' else r'(?:^|\n)具体条文：([\s\S]*)$'
    match=re.search(pattern,source['raw']);actual=match[1].strip() if match else ''
    assert actual==values.get(column,'').strip(),(sid,column,actual,values.get(column,''))
   nonempty+=bool(values.get('I') or values.get('J'));empty+=not bool(values.get('I') or values.get('J'));checked+=1;count+=1;practice.add(source['practiceId'])
  counts[kind]=count
assert checked==len(originals)==3038
result={'passed':True,'sourceSHA256':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),'sourceRowsChecked':checked,'byType':counts,'withAttribution':nonempty,'withoutAttribution':empty,'uniquePracticeQuestions':len(practice),'all10JSONDatasetsPreserved':True}
Path(__file__).with_name('verification.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n','utf-8');print(json.dumps(result,ensure_ascii=False))
