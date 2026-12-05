// Independent five-question drills. Never grade, log, or reschedule the main plan.
const WRONG_GROUP_KEY = "shiguang-wrong-groups-v1";
let wrongGroupData = null;
function wrongGroupStore(){
 if(!wrongGroupData){
  try{const x=JSON.parse(localStorage.getItem(WRONG_GROUP_KEY));if(x?.v===1&&x.cleared&&x.sessions)wrongGroupData=x;}catch{}
  wrongGroupData||={v:1,cleared:{},sessions:{}};
 }
 return wrongGroupData;
}
function wrongRevision(id){
 const r=S.cfg.relearning?.[id];
 const sorted=o=>Object.entries(o||{}).sort(([a],[b])=>a.localeCompare(b));
 return JSON.stringify([wrongCount(id),r?.base||0,sorted(r?.counts),sorted(r?.voidCounts)]);
}
function wrongGroupIds(pool=poolIds()){
 const cleared=wrongGroupStore().cleared;
 return pool.filter(id=>wrongCount(id)>0&&(retryState(id)?.active||S.recs[id]?.[4]===0)&&cleared[id]!==wrongRevision(id))
  .sort((a,b)=>(S.recs[a]?.[2]||0)-(S.recs[b]?.[2]||0)||(lastPractice(b).at-lastPractice(a).at)||a.localeCompare(b));
}
function mixWrongGroups(ids,previous=[]){
 const mixed=shuffle(ids.slice()),included=new Set(ids);
 const old=previous.filter(g=>g.ids.every(id=>included.has(id)));
 const signature=groups=>groups.map(ids=>ids.slice().sort().join("|" )).sort().join(";");
 const chunks=[];for(let i=0;i<mixed.length;i+=5)chunks.push(mixed.slice(i,i+5));
 // Avoid accidentally recreating every old group, even if the random draw repeats.
 if(mixed.length>5&&signature(chunks)===signature(old.map(g=>g.ids)))[mixed[0],mixed[5]]=[mixed[5],mixed[0]];
 else if(mixed.length>1&&mixed.join("|")===old.flatMap(g=>g.ids).join("|"))[mixed[0],mixed[1]]=[mixed[1],mixed[0]];
 return mixed;
}
function saveWrongGroups(s,card=null){
 if(!s||s.type!=="wrong-groups")return;
 if(card)s.resumeCard=packStudyCard(card);
 wrongGroupStore().sessions[s.groupKey]=s;
 try{localStorage.setItem(WRONG_GROUP_KEY,JSON.stringify(wrongGroupStore()));}
 catch{toast("错题专练暂未保存，请检查本机存储空间");}
}
function beginWrongRound(s,index){
 s.groupIndex=index;
 const group=s.groups[index];group.rounds++;
 s.roundStart=s.queue.length;s.queue.push(...group.ids.map(id=>id+"|0"));
 s.roundEnd=s.queue.length;s.roundFailed=false;
 s.pos=s.roundStart;delete s.pendingAnswer;delete s.resumeCard;
}
function startWrongGroups(regroup=false){
 const store=wrongGroupStore(),key=JSON.stringify([S.cfg.bank,studyScope(),!!S.cfg.objectiveOnly]);
 let s=store.sessions[key];
 const pool=new Set(poolIds());
 const valid=s&&s.type==="wrong-groups"&&Array.isArray(s.groups)&&Array.isArray(s.queue);
 const previousGroups=valid?s.groups:[];
 const unfinished=previousGroups.filter(g=>!g.passed).flatMap(g=>g.ids);
 let ids=wrongGroupIds();
 if(regroup||!valid||s.groups.every(g=>g.passed)||s.groups.some(g=>g.ids.some(id=>!pool.has(id)))){
  // A fresh batch mixes every outstanding question; failed groups keep all five obligations.
  ids=[...new Set([...unfinished.filter(id=>pool.has(id)),...ids])];
  s=newSess([],"wrong-groups");Object.assign(s,{groupKey:key,groups:[],waiting:[],groupIndex:-1,roundStart:0,roundEnd:0,roundFailed:false});
 }
 const known=new Set(s.groups.flatMap(g=>g.ids));
 for(let i=0;i<s.groups.length;i++){
  const group=s.groups[i],changed=group.ids.some(id=>ids.includes(id)&&group.revisions[id]!==wrongRevision(id));
  if(!changed)continue;
  group.revisions=Object.fromEntries(group.ids.map(id=>[id,wrongRevision(id)]));
  if(group.passed){group.passed=false;if(!s.waiting.includes(i))s.waiting.push(i);}
  else if(s.pos<s.roundEnd&&s.groupIndex===i&&s.pos>s.roundStart)s.roundFailed=true;
 }
 const added=mixWrongGroups(ids.filter(id=>!known.has(id)),previousGroups);
 for(let i=0;i<added.length;i+=5){
  const chunk=added.slice(i,i+5),index=s.groups.length;
  s.groups.push({ids:chunk,revisions:Object.fromEntries(chunk.map(id=>[id,wrongRevision(id)])),rounds:0,passed:false});s.waiting.push(index);
 }
 if(!s.groups.length){toast("当前范围暂无待练错题；刚答错的题会直接进入这里");return;}
 if(s.pos>=s.queue.length&&s.waiting.length)beginWrongRound(s,s.waiting.shift());
 ui.xs=s;ui.mode="extra";ui.pausedCard=null;
 if(s.resumeCard&&!pendingStudyResult(s)?.card)ui.pausedCard={sess:s,pos:s.pos,card:unpackStudyCard(s.resumeCard)};
 saveWrongGroups(s);enterStudy();
}
function advanceWrongGroup(s,id,g,right){
 if(!right||g!==2)s.roundFailed=true;
 s.ans++;s.segN++;
 if(right&&g===2){s.ok++;s.combo++;s.best=Math.max(s.best,s.combo);}else{s.bad++;s.combo=0;}
 s.recent.push(id+"|"+g);if(s.recent.length>400)s.recent.shift();
 tickTime();s.pos++;delete s.pendingAnswer;delete s.resumeCard;
 let message="";
 if(s.pos>=s.roundEnd){
  const index=s.groupIndex,group=s.groups[index];
  if(s.roundFailed){
   // Retry this entire group after exactly one other pending group, when available.
   s.waiting.splice(Math.min(1,s.waiting.length),0,index);
   message=`第 ${index+1} 组未全对，${s.waiting.length>1?"先隔一组，再整组重做":"只剩这一组，继续整组重做"}`;
  }else{
   group.passed=true;
   for(const qid of group.ids)wrongGroupStore().cleared[qid]=group.revisions[qid];
   message=`第 ${index+1} 组全部答对，已通过`;
  }
  if(s.waiting.length)beginWrongRound(s,s.waiting.shift());
 }
 saveWrongGroups(s);ui.card=blankCard();render();window.scrollTo(0,0);focusFirstFill();if(message)toast(message);
}
function wrongGroupTopbar(s){
 const group=s.groups[s.groupIndex],n=group.ids.length,done=Math.max(0,s.pos-s.roundStart),passed=s.groups.filter(g=>g.passed).length;
 return `<div class="study-head"><div class="study-head-row"><button class="btn" data-end>暂停</button><button class="btn" data-history-prev ${historyEntries(s).length?"":"disabled"}>上一题</button><div class="progress" role="progressbar" aria-label="本组进度" aria-valuemin="0" aria-valuenow="${done}" aria-valuemax="${n}"><i style="width:${done/n*100}%"></i></div><b class="num">${done+1} / ${n}</b></div></div><section class="sheet" data-wrong-group="${s.groupIndex+1}"><strong>错题专练 · 第 ${s.groupIndex+1} / ${s.groups.length} 组 · 第 ${group.rounds} 轮</strong><p class="note">已通过 ${passed} 组。${n<5?`本组剩余 ${n} 题。`:"每组 5 题。"}错一道，整组重新答；先隔一组再回来，直到一轮全对。蒙对或不熟也需重练。</p><p class="note">专练进度单独保存，不计入总进度，不改今日学习及复习日期。新一轮随机混编，未通过的题全部保留。</p><button class="btn" data-start="wrong-shuffle">重新随机分组</button>${s.roundFailed?'<p class="note">本组已有未掌握题，做完本组后将安排整组回练。</p>':""}</section>`;
}
function wrongGroupDone(s){
 return `<div class="topbar"><button class="btn" data-end>回到今日</button><button class="btn" data-history-prev ${historyEntries(s).length?"":"disabled"}>上一题</button></div><article class="sheet done-card" data-wrong-groups-done><h2>本轮 ${s.groups.length} 组全部通过</h2><p>每组都已一轮全对。本轮共练 ${s.ans} 次。</p><p class="note">专练结果已单独保存，总进度和正常复习日期保持不变。今日学习中新答错的题会再次进入专练。</p><button class="btn primary" data-start="wrong">查看新增错题</button><button class="btn" data-end>回到今日</button></article>`;
}
