"""One-time r52 patch: distinguish found rule text from an unproved grading reason."""
import json,re,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(__file__).parent
baseline='bc53b3f'
target='U-W-J0304'
path=ROOT/'index.html';text=path.read_text('utf-8')
assert 'shiguang-unified-20261202-v10-r52' in text
manifest=json.loads((ROOT/'audit/pending-source-review-20261202/source-manifest.json').read_text('utf-8'))
source=next(x for x in manifest if x['key']=='statistics-2020')
quote='（4）进行整修及机务段自定（报铁路局集团公司备案）的加装改造项目的机车，自实际开始时起至完成交出时止。'
proof={'kind':'web','title':'《铁路机车统计规则》（公开PDF标注2020版）','url':source['url']+'#page=16',
 'locator':'第18条（二）3“其他检修机车”第（4）项；PDF第16页；第18条起于PDF第12页',
 'quote':'3．其他检修机车：\n'+quote,
 'version':'公开镜像文件标注铁发改〔2020〕203号。题目前注为第19条，与该PDF条号不一致；未确认原题指定版本，不能据此认定2026考试适用版本。'}
explanation='已找到规章原文：这类机车列入“其他检修机车”，起止时间为“自实际开始时起至完成交出时止”，与本题主要表述一致。可核实的文字差异是，本题未写机务段自定加装改造项目须“报铁路局集团公司备案”。目前未取得原题的判错说明，不能仅凭省略这一括注就认定已核实全部错因，也不能把“其他检修”改成“其他机车”。'
note='原文已找到，原题标错依据仍待核对。所见PDF为第18条（二）3（4），题目前注却为第19条，需结合原题版本复核。保留原资料的“错误”答案；本条未计入已解决订正。'
updated={}
for name in ['judgment-explanation-data','correction-data']:
    pattern=r'(<script[^>]*id="'+name+r'"[^>]*>)(.*?)(</script>)'
    match=re.search(pattern,text,re.S);data=json.loads(match[2]);entry=next(e for e in data['entries'] if e['id']==target)
    assert entry['status']=='pending'
    entry.update(status='pending',sourceFound=True,partialEvidence=True,explanation=explanation,note=note,sources=[proof],
      comparisons=[{'label':'已核实的原文差异；尚未认定为出题人的判错理由','question':'机务段自定的加装改造项目','source':'机务段自定（报铁路局集团公司备案）的加装改造项目'}])
    entry.pop('search',None)
    if name=='correction-data':entry['reason']='rule-source-found-grading-unresolved'
    data['revision']+='+reported-statistics-20261202-r53'
    updated[name]=entry
    text=text[:match.start(2)]+json.dumps(data,ensure_ascii=False,separators=(',',':'))+text[match.end(2):]
old='const title=pending?(e.partialEvidence?'
new='const title=pending?(e.sourceFound?"已找到规章原文 · 标错依据待核对":e.partialEvidence?'
assert text.count(old)==1;text=text.replace(old,new)
text=text.replace('shiguang-unified-20261202-v10-r52','shiguang-unified-20261202-v10-r53')
path.write_text(text,encoding='utf-8',newline='')
sw=ROOT/'sw.js';sw.write_text(sw.read_text('utf-8').replace('shiguang-unified-20261202-v10-r52','shiguang-unified-20261202-v10-r53'),encoding='utf-8',newline='')
(OUT/'evidence.json').write_text(json.dumps({'baseline':baseline,'id':target,'source':source,'entries':updated,'resolved':False},ensure_ascii=False,indent=2),'utf-8')
print('Updated U-W-J0304: primary rule text found, grading basis unresolved; r53.')
