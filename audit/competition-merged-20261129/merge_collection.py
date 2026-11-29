"""Add the existing competition bank to the collection without mutating practice data."""
from pathlib import Path
import copy, datetime, hashlib, json, re, unicodedata
import openpyxl

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent
SOURCE = Path.home() / 'Desktop/杂项/080144757_2023年调度职业竞赛背规等参考试题（机车调度）/2023年全路机车调度员职业竞赛题库（20230613版）/客观试题汇总（不含计算题）.xlsx'
DATA = ROOT / 'audit/jidiao-merged-20261126/collection-data.json'
ALIASES = {'铁路机车调度规则':'机调规','铁路机车运用管理规则':'机运规','机车统计规则':'机统规',
 '铁路技术管理规程（普速铁路部分）':'技规','普速技规':'技规','铁路技术管理规程（高速铁路部分）':'高铁技规',
 '铁路运输调度规则（普速铁路部分）':'调规','普速运输调度规则':'调规',
 '铁路运输调度规则（高速铁路部分）':'高铁调规','铁路交通事故调查处理规则':'事规'}

def norm(v):
    return re.sub(r'\s+', '', unicodedata.normalize('NFKC', str(v)))

def number(v):
    if v.isdigit(): return str(int(v))
    digits = dict(zip('〇零一二三四五六七八九两', [0,0,1,2,3,4,5,6,7,8,9,2]))
    total = current = 0
    for c in v:
        if c in digits: current = digits[c]
        elif c in '十百千': total += (current or 1) * {'十':10,'百':100,'千':1000}[c]; current = 0
        else: return v
    return str(total + current)

def display(v):
    if v is None: return ''
    if isinstance(v, (datetime.datetime, datetime.time)): return v.strftime('%H:%M:%S')
    return str(v)

def bare(v):
    return re.sub(r'^\s*[（(]?\s*《[^》]+》\s*第[^条]+条\s*[）)]?\s*', '', v).strip()

def main():
    html = (ROOT/'index.html').read_text(encoding='utf-8')
    blocks = {name: body for name,body in re.findall(r'<script id="([^"]+)" type="application/json">(.*?)</script>',html,re.S)}
    bank = json.loads(blocks['bank-data'])
    original = json.loads(blocks['jidiao-merged-data'])
    if any(s['sourceId'].startswith('JM-X-') for s in original['originals']):
        raise SystemExit('Competition source already merged; run verify.py instead of reimporting.')
    data = copy.deepcopy(original)
    questions = {q['i']:q for q in bank['q']}
    groups = {(g['book'],g['article']):g for g in data['groups'] if g['article']}
    sources = {s['sourceId']:s for s in data['originals']}
    counts = {}; reused_groups=set(); new_groups=set(); images=[]; rows=[]
    workbook = openpyxl.load_workbook(SOURCE,read_only=True,data_only=True)
    for sheet in workbook:
        code,kind = {'单选':('S','c'),'多选':('M','m'),'填空':('F','f'),'判断':('J','j')}[sheet.title]
        counts[sheet.title]=0
        for row_number,row in enumerate(sheet.iter_rows(min_row=3,values_only=True),3):
            if len(row)<10 or row[1]!=sheet.title or not row[2]: continue
            n=int(row[0]); counts[sheet.title]+=1
            old_id=f'U-X-{code}{n:04d}'; practice_id=bank['dup'].get(old_id,old_id)
            practice=questions[practice_id]; assert practice['k']==kind
            source_id=f'JM-X-{code}{n:04d}'
            if source_id in sources: continue
            q=copy.deepcopy(practice); q['i']=source_id
            if kind in ('c','m'):
                q['q']=display(row[2]); options=[display(v) for v in row[3:7]]
                letters=re.findall('[A-D]',norm(row[7]).upper())
                if not any(options):
                    options=['原图选项'+c+'（图片待补齐）' for c in 'ABCD'];images.append(old_id)
                q['o']=[v for v in options if v!='']
                q['a']=ord(letters[0])-65 if kind=='c' else [ord(c)-65 for c in letters]
                assert all(i<len(q['o']) for i in ([q['a']] if kind=='c' else q['a']))
            elif kind=='j':
                q['q']=display(row[2]);q['a']=1 if norm(row[3]) in ('对','正确','√','是') else 0
            source_book=display(row[8]).strip(); citation=display(row[9]).strip()
            book=ALIASES.get(source_book,source_book)
            cited=re.search(r'《([^》]+)》',citation)
            if source_book=='铁路规章' and cited:book=ALIASES.get(cited[1],cited[1])
            articles=re.findall(r'第\s*([0-9〇零一二三四五六七八九十百千两]+)\s*条',citation)
            article=number(articles[0]) if len(articles)==1 else ''
            # High speed rules remain separate from conventional rules even when article numbers match.
            if '高速' in source_book and book=='技规':book='高铁技规'
            if '高速' in source_book and book=='调规':book='高铁调规'
            key=(book,article) if article else (book,'question:'+practice_id)
            g=groups.get(key)
            if g:reused_groups.add(g['id'])
            else:
                gid='JM-XG-'+hashlib.sha256(repr(key).encode()).hexdigest()[:12]
                title=f'《{book}》第{article}条' if article else f'{book} · {bare(display(row[2]))[:65]}'
                g={'id':gid,'book':book,'article':article,'title':title,'passages':[],'originals':[]}
                groups[key]=g;data['groups'].append(g);new_groups.add(gid)
            raw='\n'.join(f'{label}：{display(row[i])}' for i,label in [(2,'题干'),(3,'选项A' if kind!='j' else '答案'),(4,'选项B' if kind!='j' else '正确答案'),(5,'选项C'),(6,'选项D'),(7,'答案'),(8,'出处'),(9,'具体条文')] if display(row[i])!='')
            source={'sourceId':source_id,'kind':kind,'number':n,'sheet':sheet.title,'row':row_number,
                    'source':SOURCE.name,'citation':citation,'raw':raw,'book':book,'article':article,
                    'q':q,'practiceId':practice_id}
            if old_id in images: source['note']='此题选项在原 Excel 中为图片，当前图片待补齐；请对照原表，勿将占位文字作为知识点。'
            if kind=='j' and row[4]:source['sourceCorrection']=display(row[4])
            sources[source_id]=source;data['originals'].append(source);g['originals'].append(source_id)
            if kind=='f' or kind=='j' and q['a']==1:
                text=bare(q.get('x',q['q'])); matched=next((p for p in g['passages'] if norm(text) in norm(p['text'])),None)
                if matched:matched['sources'].append(source_id)
                else:g['passages'].append({'kind':kind,'text':text,'sources':[source_id]})
            rows.append({'sourceId':source_id,'practiceId':practice_id,'groupId':g['id']})
    workbook.close()
    data['version']=2
    data['sources']=[{'name':original['source'],'sha256':original['sha256']},
                     {'name':SOURCE.name,'sha256':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),'edition':'20230613','counts':counts}]
    data['practiceIds']=list(dict.fromkeys(s['practiceId'] for s in data['originals']))
    assert len(rows)==3038 and len(data['originals'])==3842
    assert data['extra']==original['extra']
    assert len(set(g['id'] for g in data['groups']))==len(data['groups'])
    for previous in original['originals']:assert sources[previous['sourceId']]==previous
    old_groups={g['id']:g for g in original['groups']}
    for g in data['groups']:
        texts=[p['text'] for p in g['passages']]
        old=old_groups.get(g['id'])
        if old is None or texts!=[p['text'] for p in old['passages']]:
            g['contentVersion']=hashlib.sha256(json.dumps(texts,ensure_ascii=False).encode()).hexdigest()[:16]
    encoded=json.dumps(data,ensure_ascii=False,separators=(',',':'))
    html=html.replace(blocks['jidiao-merged-data'],encoded.replace('</','<\\/'),1)
    (ROOT/'index.html').write_text(html,encoding='utf-8');DATA.write_text(encoded,encoding='utf-8')
    report={'sourceCounts':counts,'addedSourceRows':len(rows),'groupsBefore':len(original['groups']),
            'groupsAfter':len(data['groups']),'newGroups':len(new_groups),'originals':len(data['originals']),
            'practiceBefore':len(original['practiceIds']),'practiceAfter':len(data['practiceIds']),
            'formalBankUnchanged':len(bank['q']),'imageQuestionsPending':images,'mappings':rows}
    (OUT/'coverage.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({k:v for k,v in report.items() if k!='mappings'},ensure_ascii=False))

if __name__=='__main__':main()
