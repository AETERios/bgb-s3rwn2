/* Remedial attempts use wall-clock spacing, independently of day-based review. */
function wrongCount(id){
 const r=S.cfg.relearning?.[id];
 return r ? (r.base||0)+Object.values(r.counts||{}).reduce((n,v)=>n+(+v||0),0) : (S.recs[id]?.[3]||0);
}
function retryGaps(id){
 const n=wrongCount(id),max=Math.max(60,+S.cfg.retryMaxMinutes||60);
 return [n>=4?10:n>=2?15:20,n>=4?20:n>=2?30:40,max].map(n=>n*60000);
}
function retryState(id){
 const saved=S.cfg.relearning?.[id];if(saved)return saved;
 const r=S.recs[id];if(!r||r[4]>=2)return null;
 return {v:1,base:r[3]||0,counts:{},active:true,step:0,streak:0,next:lastPractice(id).at+retryGaps(id)[0],at:0};
}
function retryReady(id,now=Date.now()){
 const r=retryState(id);return !!r?.active&&r.next<=now;
}
function retryPriority(a,b){
 return wrongCount(b)-wrongCount(a)||(retryState(a)?.next||0)-(retryState(b)?.next||0)||a.localeCompare(b);
}
function retryDevice(){
 const key="shiguang-retry-device-v1";
 let id=localStorage.getItem(key);
 if(!id){id=crypto.randomUUID();localStorage.setItem(key,id);}return id;
}
function recordRetryAttempt(id,g,right){
 const previous=retryState(id),now=Date.now(),failed=g===0||!right;
 if(!previous&&!failed&&g===2)return false;
 const r=previous?JSON.parse(JSON.stringify(previous)):{v:1,base:S.recs[id]?.[3]||0,counts:{},active:false,step:0,streak:0,next:0,at:0};
 const wasActive=r.active,eligible=wasActive&&now>=r.next;
 if(failed){const device=retryDevice();r.counts[device]=(r.counts[device]||0)+1;}
 (S.cfg.relearning||={})[id]=r;
 let graduated=false;
 if(failed||g===1){
  r.active=true;r.step=0;r.streak=0;r.next=now+retryGaps(id)[0];
 }else if(wasActive&&eligible){
  if(r.step<2){r.step++;r.streak=0;}
  else if(++r.streak>=3){r.active=false;graduated=true;}
  r.next=r.active?now+retryGaps(id)[r.step]:0;
 }
 // An early manual success is recorded but cannot advance spacing or the streak.
 r.at=Math.max(now,(r.at||0)+1);r.lastGrade=failed?0:g;
 (S.cfg.rehearsals||={})[id]=[now,r.lastGrade];markCfg();
 return graduated;
}
function retryStatusHTML(id){
 const r=retryState(id),n=wrongCount(id);
 if(!n&&!r?.active)return "";
 const gap=r?.active?Math.round(retryGaps(id)[r.step]/60000):0;
 return `<div class="note retry-status" data-wrong-count="${n}">累计答错 ${n} 次${r?.active?` · 错题强化：间隔 ${gap} 分钟${r.step===2?` · 最长间隔连续答对 ${r.streak}/3`:""}`: " · 按正常计划复习"}</div>`;
}
function refreshRetryQueue(s){
 if(!s||!["day","wrong"].includes(s.type))return;
 const prefix=s.queue.slice(0,s.pos);
 let tail=s.queue.slice(s.pos).filter(e=>qId(e)==="@station"||!retryState(qId(e))?.active||retryReady(qId(e)));
 const offset=qId(tail[0])==="@station"?1:0;
 const fresh=tail.findIndex((e,i)=>i>=offset&&qId(e)!=="@station"&&!S.recs[qId(e)]);
 const ordinary=tail.findIndex((e,i)=>i>=offset&&qId(e)!=="@station"&&S.recs[qId(e)]&&!retryState(qId(e))?.active);
 const reviewTurn=s.ans%4===3||fresh<0;
 if(reviewTurn){
  // Keep a normal old-question turn even when many weak questions are ready.
  const reserveOld=Math.floor(s.ans/4)%3===2&&ordinary>=0;
  const id=reserveOld?null:poolIds().filter(id=>practiceEligible(id)&&retryReady(id)).sort(retryPriority)[0];
  if(id){tail=tail.filter(e=>qId(e)!==id);tail.splice(offset,0,id+"|1");}
  else if(ordinary>=0)tail.splice(offset,0,tail.splice(ordinary,1)[0]);
 }else if(fresh>=0)tail.splice(offset,0,tail.splice(fresh,1)[0]);
 s.queue=[...prefix,...tail];
}
function retryWaitingHTML(){
 const active=poolIds().map(retryState).filter(r=>r?.active);
 if(!active.length)return "";
 const minutes=Math.max(0,Math.ceil((Math.min(...active.map(r=>r.next))-Date.now())/60000));
 return `<div class="note">${active.length} 道题处于强化阶段；${minutes?`最近一批还需约 ${minutes} 分钟` : "已有错题到强化时间，可继续答题"}。达到最长间隔后连续答对 3 次，再转入正常复习。</div>`;
}
