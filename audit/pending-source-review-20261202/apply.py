"""Apply the reviewed overlay only; no question or progress migrations."""
import copy, difflib, json, re
from scan import ROOT, OUT, HTML, DATA, BANK, norm
from reviewed import ROWS

REV='pending-source-review-20261202-r52'
VERSION='shiguang-unified-20261202-v10-r52'
OLD='shiguang-unified-20261201-v10-r51'
TITLES={
 'dispatch-2017':('《铁路机车调度规则》铁总机辆〔2017〕323号','2017版'),
 'operation-2015':('《铁路机车运用管理规则》铁总运〔2015〕314号','2015版'),
 'safety-2014':('《机务行车安全管理规则》铁总运〔2014〕388号','2014版'),
 'driving-2012':('《铁路机车操作规则》铁运〔2012〕281号','2012版'),
 'tech-2014':('《铁路技术管理规程》（普速铁路部分）','封面标注2014年7月；公开镜像未注明完整修订节点'),
}

def quote_for(row, article):
    text=article['text'];id=row['id']
    if id=='U-W-J0145':return re.search(r'\(六\)(.*?)(?=\(七\))',text)[1]
    if id=='U-N-J0018':return '机车故障后10分钟内不能恢复运行时,司机应迅速请求救援。'
    if row['article']==440:
        n=1 if id in ['j2-1772','j2-1773'] else 2 if id in ['j2-1776','j2-1777','j2-1778','j2-1779'] else 3 if id in ['j2-1780','j2-1781'] else 4 if id in ['j2-1782','j2-1783'] else 5 if id in ['j2-1784','j2-1785'] else 6
        return re.search(r'(?<!\d)'+str(n)+r'\.(.*?)(?=(?<!\d)'+str(n+1)+r'\.|$)',text)[1]
    return text

def main():
    articles=json.loads((OUT/'source-articles.json').read_text('utf-8'))
    manifest={x['key']:x for x in json.loads((OUT/'source-manifest.json').read_text('utf-8')) if 'pages'in x}
    baseline={x['id']:x for x in DATA['judgment-explanation-data']['entries']}
    reviewed=[]
    for row in ROWS:
        id=row['id'];q=BANK[id];assert q['k']=='j' and q['a']==0
        assert baseline[id]['status'] in ('pending','conflict')
        article=next(x for x in articles if x['source']==row['source'] and x['article']==row['article'])
        c=row['corrected'] or q['q']
        if not row['corrected']:
            for old,new in row['changes']:
                assert old in c,(id,old)
                assert norm(new) in norm(article['text']),(id,new)
                c=c.replace(old,new)
        assert norm(c)!=norm(q['q']),id
        changes=[dict(wrong=a,right=b) for a,b in row['changes']]
        if not changes:
            for tag,i,j,k,l in difflib.SequenceMatcher(None,q['q'],c,autojunk=False).get_opcodes():
                if tag!='equal':changes.append(dict(wrong=q['q'][i:j],right=c[k:l]))
        title,edition=TITLES[row['source']];meta=manifest[row['source']]
        pages=str(article['page'])+('—'+str(article['endPage']) if article['endPage']!=article['page'] else '')
        quote=quote_for(row,article);assert norm(quote) in norm(article['text'])
        note='已按所引原件核对错因；原件为公开镜像，非发布机关网站。仅据所引资料版本学习，未认定为2026现行规定或本次考试审定版本。原题及给定答案保留。'
        if baseline[id]['status']=='conflict':note+='题库内另有冲突答案，本次以所引规章原件核对实质错误；不修改任何原始答案。'
        locator='第12条第（六）项；PDF第7页' if id=='U-W-J0145' else '第'+str(row['article'])+'条；PDF第'+pages+'页'
        update=dict(id=id,status='verified_web',explanation=row['explanation'],correctedText=c,changes=changes,sources=[dict(kind='web',title=title,url=meta['url']+'#page='+str(article['page']),locator=locator,version=edition+'；原件公开镜像',quote=quote)],note=note,reviewRevision=REV)
        reviewed.append(dict(**update,expectedStem=q['q'],previousStatus=baseline[id]['status']))
        for name in ['judgment-explanation-data','correction-data']:
            data=DATA[name];matches=[e for key in ['entries','verifiedEntries'] for e in data.get(key,[]) if e['id']==id]
            if not matches:data['entries'].append(copy.deepcopy(update))
            for e in matches:
                for stale in ['search','related','partialEvidence','comparisons','correctedText','changes','sources','note','auditConflict']:
                    e.pop(stale,None)
                e.update(copy.deepcopy(update))
    s=HTML
    for name in ['judgment-explanation-data','correction-data']:
        DATA[name]['revision']+='+'+REV
        payload=json.dumps(DATA[name],ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
        s=re.sub(r'(<script[^>]*id="'+name+r'"[^>]*>).*?(</script>)',lambda m:m[1]+payload+m[2],s,count=1,flags=re.S)
    assert OLD in s
    (ROOT/'index.html').write_text(s.replace(OLD,VERSION),'utf-8')
    changed=['index.html']
    for name in ['sw.js','desktop.html','progress-sync.js']:
        p=ROOT/name;t=p.read_text('utf-8')
        if OLD in t:p.write_text(t.replace(OLD,VERSION),'utf-8');changed.append(name)
    (OUT/'reviewed-overlay.json').write_text(json.dumps(dict(revision=REV,baseline='980b2aadb44f7520b01c0964bcef4d0b0c4fc320',resolved=len(reviewed),remaining=385-len(reviewed),entries=reviewed),ensure_ascii=False,indent=2),'utf-8')
    print(json.dumps(dict(resolved=len(reviewed),remaining=385-len(reviewed),changed=changed)))

if __name__=='__main__':main()
