/* Additive study range, consolidated mistakes and companion activities. */
const LearningHub=(()=>{
  const KINDS={c:"单选",m:"多选",j:"判断",f:"填空",r:"问答"};
  let rangeDetails=[false,false],draft=null,filter="all",round=null,lastTick=Date.now(),lastAction=Date.now(),dirtyHub=false,flushAt=0,lastVisible=document.visibilityState==="visible";
  const clone=x=>JSON.parse(JSON.stringify(x));
  const unique=xs=>[...new Set(xs)];
  const shuffle=xs=>{const a=xs.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  const sourceList=()=>[["jidiao","机调合并背诵"],["operations","运用资料"],...Object.entries(BANK_NAMES)];
  function range(){return S.cfg.customRange||{sources:["jidiao"],topics:[],kinds:[]};}
  function matches(q,r=range()){
    return !!q&&r.sources.some(b=>b==="jidiao"?JM_IDS.has(q.i):b==="operations"?operationsMaterial(q):!q.sourceOnly&&q.b===b)
      &&(!r.topics.length||r.topics.includes(q.t||"未分类"))&&(!r.kinds.length||r.kinds.includes(q.k));
  }
  const universe=()=>unique([...ORDER,...JIDIAO.practiceIds]);
  function state(){
    if(!S.cfg.learningHub){S.cfg.learningHub={v:1,started:Date.now(),days:{},fed:0,reviews:{},baseline:{[today()]:ordinary(today())}};dirtyHub=true;}
    return S.cfg.learningHub;
  }
  function ordinary(d){const a=S.log[d]||[];return (a[0]||0)+(a[1]||0);}
  function day(d=today()){const st=state();return st.days[d]||(st.days[d]={seconds:0,ids:[],correct:0});}
  function persist(){if(dirtyHub){dirtyHub=false;markCfg();}flushAt=Date.now();}
  function papers(){return MockExam.history();}
  function wrongItems(){
    const map=new Map();
    for(const id of universe())if(wrongCount(id)>0){const q=QMAP.get(id);if(q)map.set(id,{id,q,normal:true,exam:false,revision:wrongRevision(id)});}
    for(const p of papers())(p.questions||[]).forEach((q,i)=>{
      if(p.results?.[i]===false){const item=map.get(q.i)||{id:q.i,q:QMAP.get(q.i)||q,normal:false,exam:false,revision:""};item.exam=true;item.revision+="|"+p.id+":"+(p.finishedAt||0);map.set(q.i,item);}
    });
    for(const [id,r] of Object.entries(state().reviews))if(r.failAt){
      const q=QMAP.get(id);if(!q)continue;
      const item=map.get(id)||{id,q,normal:false,exam:false,revision:""};
      item.practice=true;item.revision+="|practice:"+r.failAt;map.set(id,item);
    }
    return [...map.values()];
  }
  function needsRescue(item){const r=state().reviews[item.id];return !r?.right||r.groupPending||r.revision!==item.revision||r.nextAt>0&&r.nextAt<=Date.now();}
  function selectedWrong(){return wrongItems().filter(x=>filter==="exam"?x.exam:filter==="range"?matchesCurrent(x.q):filter==="pending"?needsRescue(x):true);}
  function matchesCurrent(q){return QMAP.has(q.i)&&practiceEligible(q.i);}
  function snapshot(original,allowConflict=false){
    if(!original)return null;
    if((!allowConflict&&SourceExplanations.isConflict(original))||original.answerPending||needsClozeReview(original))return null;
    const q=QMAP.has(original.i)?studyQuestion(original):original;
    if(!["c","m","j","f"].includes(q.k))return null;
    const copy={...q};
    if(q.k==="f"){copy.cloze=q.cloze||clozeData(q);if(!copy.cloze?.spans?.length)return null;}
    if(q.k==="c"&&(!Array.isArray(q.o)||!Number.isInteger(q.a)||!q.o[q.a]))return null;
    if(q.k==="m"&&(!Array.isArray(q.o)||!Array.isArray(q.a)||!q.a.length||q.a.some(i=>!q.o[i])))return null;
    if(q.k==="j"&&![0,1].includes(q.a))return null;
    return copy;
  }
  function open(tab){if(ui.studying)pauseStudy();ui.annotating=false;ui.tab=tab;render();window.scrollTo(0,0);}
  function head(title,back="today"){return `<header class="hub-head"><button class="btn ghost" data-hub-back="${back}">‹ 返回</button><h1>${title}</h1></header>`;}
  function rangeView(){
    if(!draft)draft=clone(range());
    const base={...draft,topics:[]},topics=new Map();
    for(const id of universe()){const q=QMAP.get(id);if(matches(q,base)&&practiceEligible(id,studyScope(),"all"))topics.set(q.t||"未分类",(topics.get(q.t||"未分类")||0)+1);}
    for(const t of draft.topics)if(!topics.has(t))topics.set(t,0);
    const count=universe().filter(id=>matches(QMAP.get(id),draft)&&practiceEligible(id,studyScope(),"all")).length;
    return head("自选学习范围")+`<section class="sheet hub-range"><h2>题库</h2><div class="hub-checks">${sourceList().map(([id,label])=>`<label><input id="hub-source-${id}" type="checkbox" data-hub-source="${id}" ${draft.sources.includes(id)?"checked":""}>${esc(label)}</label>`).join("")}</div><details ${rangeDetails[0]?"open":""}><summary>分类${draft.topics.length?` · 已选 ${draft.topics.length} 类`:" · 全部"}</summary><div class="hub-checks hub-topics">${[...topics].sort((a,b)=>a[0].localeCompare(b[0],"zh")).map(([t,n])=>`<label><input id="hub-topic-${hashSeed(t)}" type="checkbox" data-hub-topic="${esc(t)}" ${draft.topics.includes(t)?"checked":""}>${esc(t)}<small>${n}</small></label>`).join("")||"先选择题库"}</div></details><details ${rangeDetails[1]?"open":""}><summary>题型${draft.kinds.length?` · 已选 ${draft.kinds.length} 种`:" · 全部"}</summary><div class="hub-checks">${Object.entries(KINDS).map(([k,v])=>`<label><input id="hub-kind-${k}" type="checkbox" data-hub-kind="${k}" ${draft.kinds.includes(k)?"checked":""}>${v}</label>`).join("")}</div></details><div class="hub-range-foot"><strong>${count} 道可练</strong><button class="btn primary" data-hub-apply ${count?"":"disabled"}>使用这个范围</button></div></section>`;
  }
  function wrongView(){
    if(round?.drillKey)return practiceView();
    const all=wrongItems(),items=selectedWrong(),ready=items.filter(x=>snapshot(x.q));
    return head("全部错题")+`<div class="hub-filters" role="group" aria-label="错题范围">${[["all","全部错题"],["range","当前学习范围"],["exam","模拟卷错题"],["pending","待巩固"]].map(([k,v])=>`<button data-hub-filter="${k}" aria-pressed="${filter===k}">${v}</button>`).join("")}</div><section class="sheet"><div class="hub-row"><strong>${items.length} 道</strong><button class="btn primary" data-hub-start="wrong" ${ready.length?"":"disabled"}>${drills()[drillKey()]?.round?"继续分组练习":"五题分组练习"}</button></div><p class="muted">轮换练习全部错题，错组穿插重练。</p>${!items.length?`<p class="muted">${all.length?"这个范围暂无错题":"还没有错题，继续保持"}</p>`:""}<div class="hub-wrong-list">${items.slice(0,40).map(x=>`<button data-hub-one="${esc(x.id)}"><span>${esc((x.q.k==="f"?originalStem(x.q):x.q.q).slice(0,110))}</span><small>${x.normal?"日常练习":x.practice?"专项练习":""}${(x.normal||x.practice)&&x.exam?" · ":""}${x.exam?"模拟试卷":""}${!needsRescue(x)?" · 已练对":""}${!snapshot(x.q)?" · 待核对":""}</small></button>`).join("")}</div>${items.length>40?`<p class="muted">先列出 40 道，分组练习覆盖全部 ${ready.length} 道。</p>`:""}</section><details><summary>练习说明</summary><p>五题一组，错一题整组重练。重练与其他错题轮换，覆盖全部待练组，并打乱题序。整组全对后，约 10 分钟、1 天、3 天、7 天后再复习；再错就缩短间隔。已答对题也会随机穿插。独立保存练习进度，不改变今日计划和原复习时间。</p></details>`;
  }
  function metrics(){
    const st=state(),logs=new Set(Object.keys(S.log).filter(d=>ordinary(d)>0).map(Number));
    for(const [d,a]of Object.entries(st.days))if(a.ids.length||a.seconds>=60)logs.add(+d);
    for(const p of papers())if(p.finishedAt&&Object.keys(p.answers||{}).length)logs.add(dayNum(dayKey(new Date(p.finishedAt))));
    let streak=0,d=logs.has(today())?today():today()-1;while(logs.has(d)){streak++;d--;}
    let work=Object.values(st.days).reduce((n,a)=>n+a.ids.length,0);
    const startDay=dayNum(dayKey(new Date(st.started)));
    for(const [d,a]of Object.entries(S.log))if(+d>=startDay)work+=Math.max(0,(a[0]||0)+(a[1]||0)-(st.baseline[d]||0));
    for(const p of papers())if(p.finishedAt>=st.started)work+=Object.keys(p.answers||{}).length;
    return {streak,food:Math.max(0,Math.floor(work/5)-st.fed),fed:st.fed,totalSeconds:Object.values(st.days).reduce((n,a)=>n+a.seconds,0),seconds:day().seconds,newCount:S.log[today()]?.[0]||0,work};
  }
  function funView(){
    if(round&&!round.drillKey)return practiceView();
    const m=metrics(),available=poolIds().map(id=>snapshot(QMAP.get(id))).filter(Boolean);
    return `<header class="hub-title"><div><p class="muted">把每一次练习，变成一点成长</p><h1>学习伙伴</h1></div><button class="btn ghost" data-hub-range>选范围 ›</button></header>${CompanionLife.view(state(),m)}<div class="hub-stats"><div><strong>${Math.floor(m.totalSeconds/60)}</strong><span>累计分钟</span></div><div><strong data-hub-minutes>${Math.floor(m.seconds/60)}</strong><span>今日分钟</span></div><div><strong>${m.streak}</strong><span>坚持天数</span></div><div><strong>${m.newCount}</strong><span>今日新题</span></div></div><section class="hub-games"><h2>来一小轮</h2><p class="muted hub-scope-name">${esc(BANK_LABEL[S.cfg.bank]||"自选范围")} · ${available.length} 道可练</p>${[["quest","01","知识闯关","五题一关，先想再答"],["words","02","关键词拼答","点选词块，还原知识点"],["rescue","03","错题救援","把薄弱知识再记牢"]].map(([k,n,t,d])=>`<button class="hub-game" data-hub-start="${k}"><span class="hub-game-no">${n}</span><span><strong>${t}</strong><small>${d}</small></span><span aria-hidden="true">›</span></button>`).join("")}</section>${historyView()}<details class="hub-help"><summary>奖励与记录</summary><p>每累计 15 分钟有效学习获得 1 次照顾机会，可留到以后使用。蛋需要 12 次照顾，并跨至少 3 个学习日才孵化；每天学满 15 分钟计 1 个学习日。伙伴随机孵成狐狸、猫、兔或熊，随学习和照顾慢慢长大，也会想玩、想睡或偶尔生病。少年需 12 次成长及 7 个学习日，成年需 36 次及 21 个学习日。已有伙伴与喂养记录保留，新机会从更新后累计。每完成 5 道练习可得一份食物。同一道娱乐题每天只计一次。日常学习、娱乐练习和模拟考试都可积累；娱乐练习不改动原复习时间。</p><p>用时只记录更新后的前台学习；停止操作一分钟后暂停。新题数沿用日常学习记录，旧日期没有用时记录的显示“—”。</p><button class="btn ghost" data-tab-go="audio">音频资料 ›</button></details>`;
  }
  function historyView(){
    const st=state(),days=unique([...Object.keys(S.log),...Object.keys(st.days),...papers().filter(p=>p.finishedAt).map(p=>String(dayNum(dayKey(new Date(p.finishedAt)))))]).map(Number).sort((a,b)=>b-a);
    const row=d=>`<div class="hub-day"><time>${esc(keyOf(d).slice(5))}</time><span>${st.days[d]?Math.floor(st.days[d].seconds/60)+" 分钟":"—"}</span><span>新题 ${S.log[d]?.[0]||0}</span><span>练习 ${ordinary(d)+(st.days[d]?.ids.length||0)+papers().filter(p=>p.finishedAt&&dayNum(dayKey(new Date(p.finishedAt)))===d).reduce((n,p)=>n+Object.keys(p.answers||{}).length,0)}</span></div>`;
    return `<section class="sheet hub-history"><h2>学习足迹</h2>${days.slice(0,7).map(row).join("")||'<p class="muted">完成第一轮，留下今天的足迹。</p>'}${days.length>7?`<details><summary>更早记录</summary>${days.slice(7).map(row).join("")}</details>`:""}</section>`;
  }
  function start(mode,id){
    if(mode==="wrong"||mode==="rescue"){startDrill(mode,id);return;}
    let items;
    if(mode==="wrong"||mode==="rescue")items=(id?wrongItems().filter(x=>x.id===id):mode==="wrong"?selectedWrong():wrongItems().filter(needsRescue)).map(x=>snapshot(x.q)).filter(Boolean);
    else items=poolIds().map(i=>snapshot(QMAP.get(i))).filter(Boolean).filter(q=>mode==="words"?q.k==="f":true);
    if(!items.length){toast(mode==="words"?"当前范围暂无可拼答的填空题":mode==="rescue"?"暂无待救援错题，可到全部错题再练":"当前范围暂无可练题目");return;}
    round={mode,items:shuffle(items).slice(0,5),pos:0,answers:{},checked:false,right:0,finished:false,returnTab:ui.tab==="wrong"?"wrong":"fun"};
    open("fun");document.querySelector("[data-hub-fill]")?.focus({preventScroll:true});lastAction=Date.now();
  }
  function drillKey(mode="wrong"){return mode==="rescue"?"rescue":filter==="range"?JSON.stringify([filter,S.cfg.bank,range(),studyScope()]):filter;}
  function drills(){return state().wrongDrills||(state().wrongDrills={});}
  function drill(){return round?.drillKey?drills()[round.drillKey]:null;}
  function saveDrill(){if(round?.drillKey){drills()[round.drillKey].round=round;dirtyHub=true;persist();}}
  function reviewPool(){
    const ids=universe().filter(id=>S.recs[id]?.[4]>=2||state().reviews[id]?.right);
    for(const p of papers())(p.questions||[]).forEach((q,i)=>{if(p.results?.[i]===true)ids.push(q.i);});
    return unique(ids);
  }
  function sampleReady(ids,limit){
    const ready=[];
    for(const id of shuffle(ids))if(snapshot(QMAP.get(id))){ready.push(id);if(ready.length>=limit)break;}
    return ready;
  }
  function drillPools(){
    const correct=sampleReady(reviewPool(),80),fallback=sampleReady(universe(),120);
    return {correct,fallback};
  }
  function loadDrillRound(s,key,pools=drillPools()){
    const active=WrongDrill.next(s,pools.correct,pools.fallback);
    if(!active)return false;
    round={mode:"wrong",drillKey:key,items:active.ids.map(id=>snapshot(QMAP.get(id),true)),pos:0,answers:{},results:{},checked:false,right:0,finished:false,returnTab:"wrong"};
    // Keep original option indices/letters so rule explanations remain accurate.
    round.optionOrders=round.items.map(q=>Array.isArray(q.o)?(q.o.some(o=>/以上|上述|下述|[A-FＡ-Ｆ]\s*[、和与及+＋]/.test(o))?q.o.map((_,i)=>i):WrongDrill.shuffled(q.o.map((_,i)=>i))):null);
    if(active.kind==="group")for(const id of active.ids){const old=state().reviews[id]||{};state().reviews[id]={...old,groupPending:true};}
    saveDrill();return true;
  }
  function startDrill(mode,id){
    const key=drillKey(mode),items=(mode==="rescue"?wrongItems().filter(needsRescue):selectedWrong()).filter(x=>snapshot(x.q));
    const saved=drills()[key];
    if(!items.length&&!saved?.queue?.length){toast("这个范围暂无可练错题");return;}
    const pools=drillPools(),s=drills()[key]||(drills()[key]=WrongDrill.create());
    const candidates=[...shuffle(items.filter(needsRescue)),...shuffle(items.filter(x=>!needsRescue(x)))];
    if(id){const at=candidates.findIndex(x=>x.id===id);if(at>0)candidates.unshift(...candidates.splice(at,1));}
    WrongDrill.sync(s,candidates,[...pools.correct,...pools.fallback]);
    if(s.round&&(!s.round.finished||!s.queue.length)){round=s.round;}
    else if(!loadDrillRound(s,key,pools)){toast("这一轮已全部通过");return;}
    open("wrong");document.querySelector("[data-hub-fill]")?.focus({preventScroll:true});lastAction=Date.now();saveDrill();
  }
  function finishDrillGroup(){
    const s=drill();WrongDrill.finish(s,round.results);
    const pending=new Set(WrongDrill.pendingIds(s));
    for(const q of round.items){if(SourceExplanations.isConflict(q))continue;const r=state().reviews[q.i];if(r){r.groupPending=pending.has(q.i);const due=Math.min(...s.groups.filter(g=>g.passed&&g.ids.includes(q.i)).map(g=>g.dueAt));r.nextAt=Number.isFinite(due)?due:0;}}
    saveDrill();
  }
  function drillFinishView(){
    const s=drill(),stats=WrongDrill.stats(s),passed=s.current.passed,done=!stats.pending,skipped=Object.values(round.results||{}).filter(v=>v===null).length;
    const due=Number.isFinite(stats.nextDue)?new Date(stats.nextDue).toLocaleString("zh-CN",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false}):"";
    return head("错题分组练习","round")+`<section class="sheet hub-finish"><h2>${skipped?"本组练习结束":done?"本轮全部通过":passed?"本组全对":"本组还要再练"}</h2><p>${round.right} / ${round.items.length-skipped} 答对${skipped?` · ${skipped} 题待核，未计对错`:""} · 已通过 ${stats.passed} / ${stats.total} 组</p>${!passed&&round.items.length>skipped?'<p class="muted">先练几组其他题，再回来重答整组。</p>':""}${done?`<p class="muted">下次复习：${esc(due)}</p>`:'<button class="btn primary" data-hub-drill-next>继续练习</button>'}<button class="btn ${done?"primary":"ghost"}" data-hub-end>回到错题页</button></section>`;
  }
  function current(){return round?.items[round.pos];}
  function isRight(q,v){return q.k==="f"?q.cloze.spans.every((sp,i)=>normAns(v?.[i]||"")===normAns(sp.a)):MockExam.isCorrect(q,v);}
  function value(){return round.answers[round.pos];}
  function expected(q,i){return q.k==="j"?q.a===i:q.k==="m"?q.a.includes(i):q.a===i;}
  function practiceView(){
    if(round.drillKey&&round.finished)return drillFinishView();
    if(round.finished)return head("这一轮完成",round.returnTab)+`<section class="sheet hub-finish">${CompanionLife.portrait(state())}<h2>${round.right} / ${round.items.length} 答对</h2><p>先回想，再核对。每一次提取都在加深记忆。</p><button class="btn primary" data-hub-end>回到${round.returnTab==="wrong"?"错题":"伙伴"}页</button></section>`;
    const q=current(),v=value(),checked=round.checked,correct=checked&&isRight(q,v),isWords=round.mode==="words";
    if(SourceExplanations.isConflict(q))return head("题目待核",round.returnTab)+`<section class="sheet"><div class="stem">${esc(q.q)}</div>${q.o?`<div class="muted">${q.o.map((o,i)=>`<p>${String.fromCharCode(65+i)}　${esc(o)}</p>`).join("")}</div>`:""}${SourceExplanations.html(q)}<button class="btn primary" data-hub-next>跳过此题</button></section>`;
    let content="";
    if(q.k==="f"){
      let at=0;content=q.cloze.spans.map((sp,i)=>{
        let html=esc(q.cloze.text.slice(at,sp.s));at=sp.e;
        const got=v?.[i]||"",right=normAns(got)===normAns(sp.a),status=!got?"未填":right?"答对":"填错";
        if(checked)html+=`<span class="hub-blank-result ${right?"hub-right":"hub-wrong"}"><small>${status}</small>${got?esc(got):"—"}${right?"":`<b>${esc(sp.a)}</b>`}</span>`;
        else if(isWords)html+=`<button class="hub-word-blank" data-hub-blank="${i}" aria-label="第 ${i+1} 空${got?"，点按撤回":""}">${esc(got)||`第${i+1}空`}</button>`;
        else html+=`<input class="hub-fill" data-hub-fill="${i}" value="${esc(got)}" aria-label="第 ${i+1} 空" autocomplete="off" enterkeyhint="${i===q.cloze.spans.length-1?"done":"next"}" style="width:${Math.min(13,Math.max(3,sp.a.length+1))}em">`;
        return html;
      }).join("")+esc(q.cloze.text.slice(at));
      content=`${q._ask||q.ask?`<p>${esc(q._ask||q.ask)}</p>`:""}<div class="hub-stem">${content}</div>`;
      if(isWords&&!checked){
        if(!round.tokens)round.tokens=shuffle(q.cloze.spans.map((s,i)=>({text:s.a,id:i})));
        const used=round.used||[];
        content+=`<div class="hub-tokens">${round.tokens.map(t=>`<button data-hub-token="${t.id}" ${used.includes(t.id)?"disabled":""}>${esc(t.text)}</button>`).join("")}</div><button class="btn ghost" data-hub-clear>清空重拼</button>`;
      }
    }else{
      const order=round.optionOrders?.[round.pos]||q.o?.map((_,i)=>i);
      const opts=q.k==="j"?[[1,"正确"],[0,"错误"]]:order.map(i=>[i,q.o[i]]);
      content=`<div class="hub-stem">${esc(q.q)}</div><div class="hub-options">${opts.map(([i,o])=>{
        const chosen=Array.isArray(v)?v.includes(i):v===i,right=expected(q,i),miss=checked&&right&&!chosen;
        const cls=checked?(chosen&&!right?"hub-wrong":right?"hub-right":""):chosen?"hub-selected":"";
        const label=checked?(chosen&&!right?"× 错选":right?chosen?"✓ 答对":q.k==="m"?"! 漏选":"✓ 正确答案":""):"";
        return `<button class="hub-option ${cls} ${miss&&q.k==="m"?"hub-missed":""}" data-hub-option="${i}" aria-pressed="${chosen}" ${checked?"disabled":""}><span>${q.k==="j"?"":String.fromCharCode(65+i)}</span><span>${esc(o)}</span>${label?`<strong>${label}</strong>`:""}</button>`;
      }).join("")}</div>`;
    }
    const explanation=checked?objectiveExplanationHTML(q,{answered:true,sel:new Set(Array.isArray(v)?v:Number.isInteger(v)?[v]:[]),correct}):"";
    return head((round.drillKey?(drill().current.kind==="review"?"穿插复习":`第 ${drill().current.group} 组·第 ${drill().groups.find(g=>g.key===drill().current.group).attempts} 次`):({quest:"知识闯关",words:"关键词拼答",rescue:"错题救援",wrong:"错题再练"})[round.mode]),"round")+`<div class="hub-round-progress"><progress max="${round.items.length}" value="${round.pos+(checked?1:0)}"></progress><span>${round.pos+1} / ${round.items.length}</span></div><section class="hub-practice"><small class="muted">${esc(KINDS[q.k])} · ${esc(q.i)}</small>${content}${checked?`<div class="hub-feedback ${correct?"hub-right":"hub-wrong"}"><strong>${correct?"✓ 回答正确":"× 再记一遍"}</strong>${!correct&&q.k!=="f"?`<p>正确答案：${q.k==="j"?(q.a?"正确":"错误"):(Array.isArray(q.a)?q.a:[q.a]).map(i=>String.fromCharCode(65+i)).join("、")}</p>`:""}${explanation?(q.k==="f"?`<details class="hub-explanation"><summary>解析与依据</summary>${explanation}</details>`:`<div class="hub-explanation">${explanation}</div>`):""}</div><button class="btn primary hub-main-action" data-hub-next>${round.pos===round.items.length-1?(round.drillKey?"完成本组":"完成这一轮"):"下一题"}</button>`:`<div class="hub-answer-actions"><button class="btn" data-hub-check>不会，看答案</button>${q.k==="m"?'<button class="btn primary" data-hub-check>确定</button>':q.k==="f"?'<button class="btn primary" data-hub-check>核对</button>':""}</div>`}</section>`;
  }
  function checkAnswer(){if(!round||round.checked||SourceExplanations.isConflict(current()))return;readFills();const right=isRight(current(),value());round.checked=true;(round.results||(round.results={}))[current().i]=right;if(right)round.right++;record(current(),right);saveDrill();}
  function record(q,right){
    const a=day();if(!a.ids.includes(q.i)){a.ids.push(q.i);if(right)a.correct++;}
    const old=state().reviews[q.i]||{},at=Date.now();
    state().reviews[q.i]={...old,right,at,failAt:right?old.failAt:at};
    state().reviews[q.i].revision=wrongItems().find(x=>x.id===q.i)?.revision||"";
    if(round?.drillKey)drill().seen[q.i]=state().reviews[q.i].revision;
    dirtyHub=true;persist();
  }
  function handleClick(e){
    const b=e.target.closest("button");if(!b)return false;const d=b.dataset;
    if(!Object.keys(d).some(k=>k.startsWith("hub")))return false;
    lastAction=Date.now();
    if(d.hubRange!==undefined){draft=clone(range());open("range");}
    else if(d.hubWrong!==undefined){filter="all";open("wrong");}
    else if(d.hubBack){if(d.hubBack==="round"){saveDrill();const tab=round.returnTab;round=null;open(tab);}else {if(round?.finished){saveDrill();round=null;}open(d.hubBack);}}
    else if(d.hubApply!==undefined){
      if(!draft?.sources.length)return true;
      S.cfg.customRange=clone(draft);S.cfg.bank="custom";for(const k of Object.keys(POOL_CACHE))delete POOL_CACHE[k];prepareScope();markCfg();draft=null;open("today");toast("学习范围已更新");
    }
    else if(d.hubFilter){filter=d.hubFilter;render();}
    else if(d.hubOne)start("wrong",d.hubOne);
    else if(d.hubStart)start(d.hubStart);
    else if(d.hubCare){const result=CompanionLife.act(state(),metrics(),d.hubCare);if(result.ok){render();document.querySelector(".hub-pet")?.classList.add(result.animation);}else toast(result.message);}
    else if(d.hubOption!==undefined&&round&&!round.checked){const q=current(),n=+d.hubOption;if(q.k==="m"){const v=value()||[];round.answers[round.pos]=v.includes(n)?v.filter(x=>x!==n):[...v,n];saveDrill();}else {round.answers[round.pos]=n;checkAnswer();}render();}
    else if(d.hubToken!==undefined&&round&&!round.checked){const used=round.used||(round.used=[]),id=+d.hubToken;if(!used.includes(id)){const v=value()||[],index=current().cloze.spans.findIndex((_,i)=>!v[i]);if(index>=0){v[index]=round.tokens.find(t=>t.id===id).text;round.answers[round.pos]=v;used.push(id);(round.tokenSlots||(round.tokenSlots={}))[index]=id;render();}}}
    else if(d.hubBlank!==undefined&&round&&!round.checked){const i=+d.hubBlank;if(round.tokenSlots?.[i]!==undefined){round.used=round.used.filter(x=>x!==round.tokenSlots[i]);delete round.tokenSlots[i];round.answers[round.pos][i]="";render();}}
    else if(d.hubClear!==undefined&&round&&!round.checked){round.answers[round.pos]=[];round.used=[];round.tokenSlots={};render();}
    else if(d.hubCheck!==undefined&&round&&!round.checked){checkAnswer();render();}
    else if(d.hubNext!==undefined&&round&&(round.checked||SourceExplanations.isConflict(current()))){if(SourceExplanations.isConflict(current())){(round.results||(round.results={}))[current().i]=null;round.right=Object.values(round.results).filter(v=>v===true).length;}round.pos++;round.checked=false;round.tokens=null;round.used=[];round.tokenSlots={};if(round.pos>=round.items.length){round.finished=true;if(round.drillKey)finishDrillGroup();}saveDrill();render();if(round.drillKey)window.scrollTo(0,0);document.querySelector("[data-hub-fill]")?.focus({preventScroll:true});}
    else if(d.hubDrillNext!==undefined&&round?.drillKey){const key=round.drillKey;if(loadDrillRound(drill(),key)){open("wrong");document.querySelector("[data-hub-fill]")?.focus({preventScroll:true});}}
    else if(d.hubRemix!==undefined&&round?.drillKey){const key=round.drillKey,old=drill(),ids=WrongDrill.shuffled(old.groups.flatMap(g=>g.ids)),revisions=old.seen,s=drills()[key]=WrongDrill.create();WrongDrill.sync(s,ids.map(id=>({id,revision:revisions[id]||""})));loadDrillRound(s,key);open("wrong");}
    else if(d.hubEnd!==undefined&&round){saveDrill();const tab=round.returnTab;round=null;open(tab);}
    return true;
  }
  function readFills(){if(round&&current()?.k==="f"&&round.mode!=="words"){round.answers[round.pos]=[...document.querySelectorAll("[data-hub-fill]")].map(x=>x.value);if(round.drillKey)dirtyHub=true;}}
  function handleChange(e){
    const d=e.target.dataset;
    if(d.hubFill!==undefined){readFills();return true;}
    rangeDetails=[...document.querySelectorAll(".hub-range details")].map(x=>x.open);
    const key=d.hubSource!==undefined?"sources":d.hubTopic!==undefined?"topics":d.hubKind!==undefined?"kinds":null;
    if(!key||!draft)return false;
    const value=d.hubSource??d.hubTopic??d.hubKind;
    draft[key]=e.target.checked?unique([...draft[key],value]):draft[key].filter(x=>x!==value);
    if(key==="sources")draft.topics=draft.topics.filter(t=>universe().some(id=>{const q=QMAP.get(id);return matches(q,{...draft,topics:[],kinds:[]})&&(q.t||"未分类")===t;}));
    render();return true;
  }
  function tick(now=Date.now()){
    const delta=Math.max(0,Math.min(5000,now-lastTick));lastTick=now;
    const active=ui.studying&&!historyReview(curSess())||(ui.tab==="fun"&&!round?.drillKey||ui.tab==="wrong"&&round?.drillKey)&&round&&!round.finished||ui.tab==="exam"&&MockExam.active();
    const visible=document.visibilityState==="visible";
    if(visible&&lastVisible&&active&&now-lastAction<60000){day().seconds+=delta/1000;CompanionLife.recordStudy(state(),delta/1000,today(),now);CompanionLife.settle(state(),now);dirtyHub=true;}
    lastVisible=visible;
    if(ui.tab==="fun"&&!round){const st=state();if(st.pet&&now>=st.pet.eventAt){CompanionLife.model(st,now);render();}CompanionLife.mount(st);}
    if(dirtyHub&&now-flushAt>=30000)persist();
  }
  function mount(){state();tick();}
  for(const event of ["pointerdown","keydown","input"])document.addEventListener(event,()=>{tick();lastAction=Date.now();},{passive:true});
  document.addEventListener("visibilitychange",()=>{tick();persist();lastAction=Date.now();lastTick=Date.now();});
  window.addEventListener("pagehide",()=>{tick();persist();});
  document.addEventListener("input",e=>{if(e.target.matches("[data-hub-fill]"))readFills();});
  document.addEventListener("keydown",e=>{if(!round||!["fun","wrong"].includes(ui.tab)||e.target.closest("details")||e.isComposing||e.keyCode===229||e.repeat)return;if(e.key==="Enter"&&e.target.matches("[data-hub-fill]")){e.preventDefault();const fields=[...document.querySelectorAll("[data-hub-fill]")],i=fields.indexOf(e.target);if(i<fields.length-1)focusFillInput(fields[i+1]);else document.querySelector("[data-hub-check]")?.click();}});
  setInterval(()=>{if(typeof S!=="undefined"&&QS.length)tick();},1000);
  return {matches,universe,view:()=>`<div class="learning-hub">${ui.tab==="range"?rangeView():ui.tab==="wrong"?wrongView():funView()}</div>`,mount,handleClick,handleChange,wrongItems,metrics,tick};
})();
