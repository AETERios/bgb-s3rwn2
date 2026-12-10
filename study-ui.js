/* UI-only drafts and mobile controls. Study records remain in the existing store. */
"use strict";
const StudyUI = (() => {
  const KEY = "shiguang-ui-draft-v1";
  let observer, blockedUntil = 0;
  const signature = s => s && JSON.stringify([s.type,s.day,s.scope,s.bank,s.pos,s.queue[s.pos],s.ans||0]);
  function restore(s) {
    try {
      const draft = JSON.parse(sessionStorage.getItem(KEY) || "null");
      if (!draft || draft.key !== signature(s) || Date.now()-draft.at > 86400000) return null;
      return {card:draft.card ? unpackStudyCard(draft.card) : null,scroll:draft.scroll||0};
    } catch { return null; }
  }
  function save() {
    if (!ui.studying || historyReview(curSess()) || !ui.card) return;
    const s=curSess();
    try {
      if (!s || s.pos>=s.queue.length) { sessionStorage.removeItem(KEY); return; }
      const c=ui.card;
      sessionStorage.setItem(KEY,JSON.stringify({key:signature(s),at:Date.now(),
        card:c.answered||c.checked ? null : packStudyCard(c),scroll:scrollY}));
    } catch { /* Storage restrictions must not interrupt answering. */ }
  }
  // Fold literal question restatements only. Substantive explanations stay visible.
  function compactAnswer() {
    if(!ui.studying || historyReview(curSess()))return;
    const q=studyQuestion(QMAP.get(qId(curSess()?.queue[curSess().pos]||"")));
    if(!q || !["c","m"].includes(q.k))return;
    const normalize=t=>String(t||"").replace(/[\s，,。；;：:、（）()“”‘’"·？?]/g,"");
    const stem=normalize(q.q);
    if(stem.length<80)return;
    for(const section of app.querySelectorAll('article>.source-explanation')){
      if(section.classList.contains('pending') || section.querySelector('.source-option-reasons'))continue;
      const facts=section.querySelectorAll('.source-facts>p');
      if(facts.length!==1 || section.querySelector(':scope>p,:scope>blockquote'))continue;
      const text=normalize(facts[0].textContent);
      let common=0;while(common<stem.length && stem[common]===text[common])common++;
      if(common<80 || common/stem.length<.7)continue;
      const fold=document.createElement('details');fold.className='full-answer';
      const title=document.createElement('summary');title.textContent='完整答案';
      section.before(fold);fold.append(title,section);
    }
  }
  function mount() {
    compactAnswer();
    observer?.disconnect();
    document.body.classList.remove("has-study-actions");
    if (!ui.studying || historyReview(curSess()) || !matchMedia("(max-width:600px)").matches) return;
    const first=app.querySelector('[data-confirm],[data-next],[data-source-next]');
    if (!first) return;
    const parent=first.parentElement;
    const target=parent.matches('.row,.grades') ? parent : first;
    const bar=document.createElement('div');
    bar.className='study-actions';bar.setAttribute('role','group');bar.setAttribute('aria-label','答题操作');
    const inner=document.createElement('div');inner.className='study-actions-inner';
    inner.append(target);bar.append(inner);app.append(bar);
    document.body.classList.add('has-study-actions');
    const size=()=>document.documentElement.style.setProperty('--study-actions-h',Math.ceil(bar.getBoundingClientRect().height)+'px');
    size();observer=new ResizeObserver(size);observer.observe(bar);
  }
  document.addEventListener('click',e=>{
    if (!e.isTrusted || !e.detail) return;
    try { if (!ui.studying || historyReview(curSess())) return; } catch { return; }
    const button=e.target.closest('[data-next],[data-source-next],[data-confirm],[data-judge],[data-check],[data-opt]');
    if (!button || button.disabled) return;
    const now=performance.now();
    if (now<blockedUntil) { e.preventDefault();e.stopImmediatePropagation();return; }
    if (!button.hasAttribute('data-opt') || studyQuestion(QMAP.get(qId(curSess()?.queue[curSess().pos]||'')))?.k!=='m') blockedUntil=now+280;
  },true);
  return {restore,save,mount};
})();
