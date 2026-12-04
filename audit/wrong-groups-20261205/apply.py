from pathlib import Path
R=Path(__file__).resolve().parents[2];P=Path(__file__).parent
p=R/'index.html';s=p.read_text('utf-8')
def sub(old,new):
 global s
 assert s.count(old)==1,(old[:90],s.count(old));s=s.replace(old,new)
sub('function startExtra(type){','(WRONG_GROUP_HELPER)\nfunction startExtra(type){\n  if(type === "wrong"){ startWrongGroups(); return; }')
s=s.replace('(WRONG_GROUP_HELPER)',(P/'wrong-groups.js').read_text('utf-8'))
sub('  else if(type === "wrong"){ ids = p.pool.filter(id=>retryReady(id)).sort(retryPriority); if(!ids.length){ toast("暂无到时间的错题，请按间隔稍后再练"); return; } }\n','')
sub('  let pending=pendingStudyResult(s);','  if(s.type === "wrong-groups"){\n    s.pendingAnswer={...pendingStudyResult(s),id,pos:s.pos,g,right};saveWrongGroups(s);return;\n  }\n  let pending=pendingStudyResult(s);')
sub("if(pending.card!==card){pending.card=card;if(ui.mode==='day')markSess();else saveLocal();}","if(pending.card!==card){pending.card=card;if(s.type==='wrong-groups')saveWrongGroups(s);else if(ui.mode==='day')markSess();else saveLocal();}")
sub('  if(g===2&&right)s.queue=s.queue.filter', '  if(s.type === "wrong-groups"){ advanceWrongGroup(s,id,g,right); return; }\n  if(g===2&&right)s.queue=s.queue.filter')
sub('function topbar(s){','function topbar(s){\n  if(s.type === "wrong-groups")return wrongGroupTopbar(s);')
sub('function doneView(s){','function doneView(s){\n  if(s.type === "wrong-groups")return wrongGroupDone(s);')
sub('  tickTime();\n  if(ui.mode === \"day\") markSess();\n  flush();', '  tickTime();\n  if(active?.type === \"wrong-groups\")saveWrongGroups(active,ui.card);\n  if(ui.mode === \"day\") markSess();\n  flush();')
sub('  const tag = wasRetry ? "错题强化 · " : wasLearned ? "复习 · " : "新题 · ";','  const tag = s.type === "wrong-groups" ? "错题专练 · " : wasRetry ? "错题强化 · " : wasLearned ? "复习 · " : "新题 · ";')
sub('${competitionAttributionHTML(q)}${retryStatusHTML(id)}`;','${competitionAttributionHTML(q)}${s.type === "wrong-groups" ? "" : retryStatusHTML(id)}`;')
sub('data-start="wrong">错题 ${p.wrong}</button>','data-start="wrong">错题专练 · 5 题一组（${wrongGroupIds(p.pool).length} 题待练）</button>')
sub('  refreshRetryQueue(s);\n  if(ui.mode === "day") markSess();\n  ui.card = blankCard(); render();','  refreshRetryQueue(s);\n  if(ui.mode === "day") markSess();\n  ui.card = blankCard(); render();') # anchor guard; normal queue unchanged
# Preserve embedded source and question datasets byte-for-byte.
import re
json_pattern=r'<script\b[^>]*type="application/json"[^>]*>.*?</script>'
json_blocks=iter(re.findall(json_pattern,s,re.S))
s=s.replace('shiguang-unified-20261204-v10-r60','shiguang-unified-20261205-v10-r61')
s=re.sub(json_pattern,lambda m:next(json_blocks),s,flags=re.S)
p.write_text(s,'utf-8')
p=R/'sw.js';p.write_text(p.read_text('utf-8').replace('shiguang-unified-20261204-v10-r60','shiguang-unified-20261205-v10-r61'),'utf-8')
print('Installed independent five-question wrong drills (r61).')
