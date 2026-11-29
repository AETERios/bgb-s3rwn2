from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
p = ROOT / 'index.html'
s = p.read_text(encoding='utf-8')


def replace(old, new):
    global s
    assert s.count(old) == 1, old[:100]
    s = s.replace(old, new)


history = '''// Transient answer snapshots never write to learning records or localStorage.
const studyHistoryCards = new WeakMap();
function historyEntries(s){
  return s.queue.slice(0,s.pos).map((entry,pos)=>({entry,pos})).filter(item=>qId(item.entry)!=="@station" && QMAP.has(qId(item.entry)));
}
function historyReview(s){ return ui.historyReview?.sess===s ? ui.historyReview : null; }
function saveHistoryCard(s){
  let cards=studyHistoryCards.get(s); if(!cards){cards=new Map();studyHistoryCards.set(s,cards);}
  const card=structuredClone({...ui.card,bank:null,pool:null,edit:null});
  cards.set(s.pos,card);
}
function showHistory(direction){
  const s=curSess(); if(!s || !ui.studying) return;
  const entries=historyEntries(s), review=historyReview(s);
  const current=review ? entries.findIndex(item=>item.pos===review.pos) : entries.length;
  const index=current+direction;
  if(index>=entries.length){ returnFromHistory(); return; }
  if(index<0 || !entries[index]) return;
  if(!review){readFills(ui.card);tickTime();ui.t0=0;}
  ui.historyReview={sess:s,pos:entries[index].pos};
  render();window.scrollTo(0,0);app.querySelector('[data-history-return]')?.focus({preventScroll:true});
}
function returnFromHistory(){
  if(!ui.historyReview) return;
  ui.historyReview=null;ui.t0=Date.now();render();window.scrollTo(0,0);
  if(ui.card?.answered) focusObjectiveContinue(ui.card);
  else if(ui.card?.checked) focusFillContinue(ui.card);
  else focusFirstFill();
  app.querySelector('[data-pass]')?.focus({preventScroll:true});
}
function viewHistory(){
  const s=curSess(), review=historyReview(s), entries=historyEntries(s);
  const index=entries.findIndex(item=>item.pos===review?.pos), item=entries[index];
  if(!item){ui.historyReview=null;return viewStudy();}
  const q=studyQuestion(QMAP.get(qId(item.entry))), snapshot=studyHistoryCards.get(s)?.get(item.pos);
  let body;
  if(snapshot){
    const template=document.createElement('template');template.innerHTML=viewStudy({...item,card:structuredClone(snapshot)});
    template.content.querySelector('.study-head')?.remove();
    template.content.querySelectorAll('button,input,select,textarea').forEach(el=>el.disabled=true);
    template.content.querySelectorAll('[data-next],[data-check],[data-giveup],[data-override],[data-edit-cloze],[data-learn-open],[data-learn-test],[data-feedback-online]').forEach(el=>el.remove());
    body=template.innerHTML;
  }else{
    body='<article class="sheet card"><p class="note">这道题之前的作答内容未保留，以下展示题库答案与解析，不代表你当时的选择。</p>'+learningCardHTML(q)+(q.k==='j'?corrHTML(q):['c','m'].includes(q.k)?objectiveExplanationHTML(q,{sel:new Set(),historyUnknown:true}):'')+'</article>';
  }
  return `<div class="topbar"><button class="btn" data-history-prev ${index===0?'disabled':''} title="Alt+←">上一题</button><span class="num">回看 ${index+1} / ${entries.length}</span><button class="btn" data-history-next title="Alt+→">${index+1<entries.length?'后一题':'返回当前题'}</button></div><div class="sheet"><p class="note">仅回看，不重复计分，也不改变复习时间。</p><button class="btn primary" data-history-return>${s.pos>=s.queue.length?'返回本轮结果':'返回当前题'}</button></div><div data-history-review>${body}</div>`;
}
'''
replace('function blankCard(){', history+'function blankCard(){')
replace('if(s && ui.studying && ui.t0){', 'if(s && ui.studying && !historyReview(s) && ui.t0){')
replace('function enterStudy(){ const active', 'function enterStudy(){ ui.historyReview=null; const active')
replace('const active = curSess(); if(active && ui.card){ readFills(ui.card); ui.pausedCard', 'const active = curSess(); if(active && ui.card){ if(!historyReview(active)) readFills(ui.card); ui.pausedCard')
replace('flush(); ui.studying = false;', 'flush(); ui.historyReview=null; ui.studying = false;')
replace('const s = curSess(); if(!s) return;\n  const e = s.queue[s.pos]', 'const s = curSess(); if(!s || historyReview(s)) return;\n  saveHistoryCard(s);\n  const e = s.queue[s.pos]')
replace('function passStation(){\n  const s = curSess(); s.pos++;', 'function passStation(){\n  const s = curSess(); if(!s || historyReview(s)) return; s.pos++;')
replace('<button class="btn" data-end>${ui.mode === "day" ? "暂停" : "结束"}</button>', '<button class="btn" data-end>${ui.mode === "day" ? "暂停" : "结束"}</button>\n      <button class="btn" data-history-prev ${historyEntries(s).length ? "" : "disabled"} title="回看上一题（Alt+←）">上一题</button>')
replace('<button class="btn" data-end>回到今日</button><div class="progress">', '<button class="btn" data-end>回到今日</button><button class="btn" data-history-prev ${historyEntries(s).length ? "" : "disabled"}>上一题</button><div class="progress">')
replace('function viewStudy(){', 'function viewStudy(review=null){')
replace('if(s.pos >= s.queue.length) return doneView(s);\n  const e = s.queue[s.pos], id = qId(e), flag = qFlag(e);', 'if(!review && s.pos >= s.queue.length) return doneView(s);\n  const e = review?.entry ?? s.queue[s.pos], id = qId(e), flag = qFlag(e);')
replace('baseQuestion(QMAP.get(id)) : studyQuestion(QMAP.get(id)), c = ui.card;', 'baseQuestion(QMAP.get(id)) : studyQuestion(QMAP.get(id)), c = review?.card ?? ui.card;')
replace('if(!q || !practiceEligible(id)){ s.pos++; return viewStudy(); }', 'if(!q || (!review && !practiceEligible(id))){ if(review) return \"\"; s.pos++; return viewStudy(); }')
replace('if(ui.studying) html = viewStudy();', 'if(ui.studying) html = historyReview(curSess()) ? viewHistory() : viewStudy();')
replace('const verdict = c.correct ? "本次选择与题库答案一致。"', 'const verdict = c.historyUnknown ? "历史作答选项未保留，仅展示题库答案与解析。" : c.correct ? "本次选择与题库答案一致。"')
replace('+(chosen.has(i)?"（已选）":"（未选）")+truthLabel;', '+(c.historyUnknown?"":chosen.has(i)?"（已选）":"（未选）")+truthLabel;')
replace('if(t.hasAttribute("data-end")){ pauseStudy(); return; }', '''if(t.hasAttribute("data-history-prev")){showHistory(-1);return;}
  if(t.hasAttribute("data-history-next")){showHistory(1);return;}
  if(t.hasAttribute("data-history-return")){returnFromHistory();return;}
  if(t.hasAttribute("data-end")){ pauseStudy(); return; }
  if(ui.studying && historyReview(curSess())) return;''')
replace('// Objective questions use an explicit keyboard cursor, separate from selected answers.', '''// Objective questions use an explicit keyboard cursor, separate from selected answers.
document.addEventListener("keydown", e=>{
  if(!ui.studying || e.defaultPrevented || e.isComposing || e.repeat || !e.altKey || e.ctrlKey || e.metaKey || !["ArrowLeft","ArrowRight"].includes(e.key)) return;
  e.preventDefault();showHistory(e.key==="ArrowLeft"?-1:1);
});''')
replace('if(!s || !c || c.answered || c.learning || c.edit || s.pos >= s.queue.length) return;', 'if(!s || !c || historyReview(s) || c.answered || c.learning || c.edit || s.pos >= s.queue.length) return;')
s=s.replace('shiguang-unified-20261129-v10-r33','shiguang-unified-20261129-v10-r34')
p.write_text(s,encoding='utf-8')
sw=ROOT/'sw.js';sw.write_text(sw.read_text(encoding='utf-8').replace('shiguang-unified-20261129-v10-r33','shiguang-unified-20261129-v10-r34'),encoding='utf-8')
print('Added session history navigation.')
