/* Independent 100-question mock papers. Never grade or reschedule daily study. */
"use strict";
const MockExam = (() => {
  const KEY="shiguang-mock-exam-v1", RULES={professional:60,quality:40,total:100,minutes:60};
  function sources(){return {professional:"专业（各项规章）",quality:"素质（公共＋党口）",jidiao:"机调合并背诵",operations:"运用专业资料",...BANK_NAMES};}
  const DEFAULT_ROWS=[{source:"professional",weight:60},{source:"quality",weight:40}];
  function config(){const d=data();d.schemes ||= [];return d.config ||= {name:"",rows:clone(DEFAULT_ROWS),selected:"default"};}
  const sourceLabel=source=>sources()[source]||source;
  function validRows(rows){return Array.isArray(rows)&&rows.length>0&&rows.every(r=>sources()[r.source]&&Number.isInteger(r.weight)&&r.weight>=0&&r.weight<=100)&&rows.reduce((n,r)=>n+r.weight,0)===100&&new Set(rows.map(r=>r.source)).size===rows.length;}
  const KINDS={c:"单选",m:"多选",j:"判断",f:"填空"};
  const REGULATIONS=new Set(["technical","operation","transport-dispatch","loco-dispatch","accident","rescue"]);
  let store, reviewing=null, reviewPos=0, wrongOnly=false, submitting=false, timer=null, lastFocus=0;
  const clone=value=>JSON.parse(JSON.stringify(value));
  function data(){
    if(store)return store;
    try{const value=JSON.parse(localStorage.getItem(KEY)||"null");if(value?.v===1&&Array.isArray(value.history)){store=value;}}
    catch{}
    return store ||= {v:1,types:["c","m","j"],current:null,history:[]};
  }
  function save(){
    try{localStorage.setItem(KEY,JSON.stringify(data()));return true;}
    catch{toast("试卷未能保存，请保持页面打开");return false;}
  }
  function category(q){
    if(q.xc)return null;
    const scope=questionScope(q.i),subjects=scope.subjects||[];
    if(q.b==="P"||scope.publicKnowledge||subjects.some(s=>s==="party"||s==="current-affairs"))return "quality";
    if(q.g!=="misc"&&(subjects.some(s=>REGULATIONS.has(s))||/《[^》]*(?:规程|规则|细则|办法|行规|技规|机统规|机调规|运规)[^》]*》/.test(q.q+" "+(q.t||""))))return "professional";
    return null;
  }
  function validQuestion(q){
    if(!q||!KINDS[q.k]||!practiceEligible(q.i,"all","all")||q.g==="misc")return false;
    if(q.k==="c")return Array.isArray(q.o)&&Number.isInteger(q.a)&&q.a>=0&&q.a<q.o.length;
    if(q.k==="m")return Array.isArray(q.o)&&Array.isArray(q.a)&&q.a.length>0&&q.a.every(i=>Number.isInteger(i)&&i>=0&&i<q.o.length);
    if(q.k==="j")return q.a===0||q.a===1;
    const d=clozeData(q);return d.spans.length>0&&d.spans.every(s=>s.a.trim());
  }
  const normalize=text=>String(text||"").replace(/[\s，,。.!！?？；;：:（）()“”"'《》]/g,"").toLowerCase();
  function fingerprint(q){
    return q.k+"|"+normalize(q.k==="f"?clozeData(q).text:q.q)+"|"+(q.o||[]).map(normalize).sort().join("|");
  }
  function pools(types=data().types){
    const pool={professional:[],quality:[]},seen=new Set();
    for(const original of QS){
      if(!types.includes(original.k)||!validQuestion(original))continue;
      const group=category(original);if(!group)continue;
      const q=studyQuestion(original),key=fingerprint(q);if(seen.has(key))continue;
      seen.add(key);pool[group].push(q);
    }
    return pool;
  }
  function shuffle(items){
    const result=items.slice();for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;
  }
  function snapshot(q,group){
    const item={i:q.i,k:q.k,q:q.q,a:clone(q.a),group};
    if(q.o)item.o=q.o.slice();if(q._ask)item.ask=q._ask;if(q.x)item.x=q.x;
    if(q.y)item.y=clone(q.y);
    if(q.xc){item.xc=q.xc;item.origin=q.origin;item.analysis=q.analysis||q.x;}
    if(q.k==="f")item.cloze=clone(clozeData(q));
    return item;
  }
  function sourcePool(source,types){
    const originals=source==="jidiao"?JIDIAO.practiceIds.map(id=>QMAP.get(id)):QS;
    const seen=new Set(),result=[];
    for(const original of originals){
      if(!original||!types.includes(original.k)||!validQuestion(original))continue;
      const matches=source==="professional"||source==="quality"?category(original)===source:source==="jidiao"?true:source==="operations"?operationsMaterial(original):original.b===source;
      if(!matches)continue;
      const q=studyQuestion(original),key=fingerprint(q);if(seen.has(key))continue;seen.add(key);result.push({key,q});
    }
    return result;
  }
  function build(types=data().types,now=Date.now(),rows=config().rows){
    if(!validRows(rows))throw Error("请设置题库比例，合计须为 100%");
    if(!types.length)throw Error("请至少选择一种题型");
    const active=rows.filter(r=>r.weight>0),candidates=active.map(r=>shuffle(sourcePool(r.source,types)));
    active.forEach((r,i)=>{if(candidates[i].length<r.weight)throw Error(`${sourceLabel(r.source)}可用题 ${candidates[i].length} 道，不足 ${r.weight} 道，请调整比例或题型`);});
    // Match 100 slots to unique question fingerprints; reassignment handles overlapping banks.
    const slots=active.flatMap((r,row)=>Array.from({length:r.weight},()=>row)),owners=new Map(),chosen=[];
    function assign(slot,seen){
      for(const candidate of candidates[slots[slot]]){
        if(seen.has(candidate.key))continue;seen.add(candidate.key);
        const previous=owners.get(candidate.key);
        if(previous===undefined||assign(previous,seen)){owners.set(candidate.key,slot);chosen[slot]=candidate.q;return true;}
      }
      return false;
    }
    const order=slots.map((_,i)=>i).sort((a,b)=>candidates[slots[a]].length/active[slots[a]].weight-candidates[slots[b]].length/active[slots[b]].weight);
    for(const slot of order)if(!assign(slot,new Set()))throw Error("题库间有重复题，去重后不足 100 道，请调整比例或题型");
    const questions=chosen.map((q,i)=>snapshot(q,active[slots[i]].source));
    return {id:"exam-"+now+"-"+Math.random().toString(36).slice(2,8),startedAt:now,deadline:now+RULES.minutes*60000,status:"running",pos:0,questions,answers:{},rules:{...RULES,distribution:clone(active)},schemeName:config().selected==="default"?"专业 60 / 素质 40":config().name||"自定义试卷",types:types.slice()};
  }
  function hasAnswer(q,value){
    if(q.k==="f")return Array.isArray(value)&&q.cloze.spans.every((_,i)=>String(value[i]||"").trim());
    if(q.k==="m")return Array.isArray(value)&&value.length>0;
    return Number.isInteger(value);
  }
  function isCorrect(q,value){
    if(!hasAnswer(q,value))return false;
    if(q.k==="c"||q.k==="j")return value===q.a;
    if(q.k==="m")return [...new Set(value)].sort((a,b)=>a-b).join(",")===q.a.slice().sort((a,b)=>a-b).join(",");
    const want=q.cloze.spans.map(s=>normAns(s.a)),got=q.cloze.spans.map((_,i)=>normAns(value[i]));
    return want.every((v,i)=>v===got[i])||want.length>1&&want.slice().sort().join("|")===got.slice().sort().join("|");
  }
  function finish(automatic=false){
    const paper=data().current;if(!paper||paper.status!=="running")return;
    paper.results=paper.questions.map((q,i)=>isCorrect(q,paper.answers[i]));paper.score=paper.results.filter(Boolean).length;
    paper.finishedAt=Math.min(Date.now(),paper.deadline);paper.elapsed=Math.max(0,paper.finishedAt-paper.startedAt);paper.status="submitted";paper.automatic=automatic;
    data().history.unshift(paper);data().current=null;save();reviewing=paper;reviewPos=-1;wrongOnly=false;submitting=false;
  }
  function expire(){const paper=data().current;if(paper?.status==="running"&&Date.now()>=paper.deadline){finish(true);return true;}return false;}
  function selectedPaper(){return reviewing||data().current;}
  function answeredCount(paper){return paper.questions.filter((q,i)=>hasAnswer(q,paper.answers[i])).length;}
  function remaining(paper){return Math.max(0,Math.ceil((paper.deadline-Date.now())/1000));}
  const time=seconds=>Math.floor(seconds/60).toString().padStart(2,"0")+":"+(seconds%60).toString().padStart(2,"0");
  const date=ms=>new Intl.DateTimeFormat("zh-CN",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false}).format(ms);
  function open(){if(ui.studying)pauseStudy();ui.annotating=false;ui.tab="exam";reviewing=null;submitting=false;if(data().current)data().current.opened=false;expire();render();window.scrollTo(0,0);}
  function settingsHTML(){
    const c=config(),sum=c.rows.reduce((n,r)=>n+r.weight,0);
    return `<div class="exam-scheme"><label for="exam-scheme">考试方案</label><select id="exam-scheme" data-exam-scheme><option value="" ${!c.selected?"selected":""}>当前设置</option><option value="default" ${c.selected==="default"?"selected":""}>专业 60 / 素质 40</option>${data().schemes.map(p=>`<option value="${esc(p.id)}" ${c.selected===p.id?"selected":""}>${esc(p.name)}</option>`).join("")}</select></div>
    <fieldset class="exam-allocation"><legend>题库比例</legend>${c.rows.map((r,i)=>`<div class="exam-allocation-row"><select data-exam-source="${i}" aria-label="第 ${i+1} 项题库">${Object.entries(sources()).map(([key,label])=>`<option value="${key}" ${r.source===key?"selected":""}>${esc(label)}</option>`).join("")}</select><label><input type="number" min="0" max="100" step="1" inputmode="numeric" data-exam-weight="${i}" aria-label="${esc(sourceLabel(r.source))}百分比" value="${r.weight}"><span>%</span></label><button class="btn" data-exam-remove="${i}" aria-label="移除第 ${i+1} 项题库" ${c.rows.length===1?"disabled":""}>×</button></div>`).join("")}<div class="exam-allocation-footer"><button class="btn" data-exam-add ${c.rows.length>=Object.keys(sources()).length?"disabled":""}>＋ 添加题库</button><span data-exam-total role="status">合计 ${sum}% · ${sum} 道</span></div></fieldset>
    <details class="exam-save-scheme"><summary>保存为考试方案</summary><div><input maxlength="32" data-exam-name aria-label="考试方案名称" placeholder="考试名称" value="${esc(c.name)}"><button class="btn" data-exam-save>保存</button>${data().schemes.some(p=>p.id===c.selected)?'<button class="btn" data-exam-delete>删除</button>':""}</div></details>`;
  }
  function home(){
    const current=data().current;
    return `<section class="exam-setup"><div class="exam-heading"><h1>模拟试卷</h1><button class="btn" data-exam-home>返回</button></div>
      <div class="exam-format" aria-label="100 道，100 分，60 分钟"><span><strong>100</strong> 道</span><span><strong>100</strong> 分</span><span><strong>60</strong> 分钟</span></div>
      ${current?`<div class="exam-resume"><p>已答 ${answeredCount(current)} / 100 · 剩余 <span data-exam-countdown>${time(remaining(current))}</span></p><button class="btn primary" data-exam-resume>继续考试</button><p class="note">离开页面仍计时</p></div>`:`${settingsHTML()}<fieldset class="exam-types"><legend>题型</legend>${Object.entries(KINDS).map(([k,label])=>`<label><input type="checkbox" data-exam-type="${k}" ${data().types.includes(k)?"checked":""}>${label}</label>`).join("")}</fieldset><button class="btn primary" data-exam-start ${!validRows(config().rows)?"disabled":""}>开始考试</button><p class="note">每题 1 分；多选题全部选对得分。离开页面仍计时。</p>`}
      ${XingceBank.error?`<p class="note">${esc(XingceBank.error)}</p>`:""}
      ${data().history.length?`<section class="exam-history"><h2>考试记录</h2>${data().history.map(p=>`<button class="exam-history-item" data-exam-record="${esc(p.id)}"><span>${date(p.startedAt)}${p.schemeName?`<small>${esc(p.schemeName)}</small>`:""}</span><strong>${p.score} 分</strong><span>查看</span></button>`).join("")}</section>`:""}</section>`;
  }
  function answerText(q,value){
    if(!hasAnswer(q,value)){
      if(q.k==="f"&&Array.isArray(value)&&value.some(v=>String(v||"").trim()))return value.map(v=>v||"未填").join("、");
      return "未作答";
    }
    if(q.k==="j")return value===1?"正确":"错误";
    if(q.k==="f")return value.join("、");
    return (Array.isArray(value)?value:[value]).slice().sort((a,b)=>a-b).map(i=>LETTERS[i]).join("、");
  }
  function correctText(q){return q.k==="f"?q.cloze.spans.map(s=>s.a).join("、"):answerText(q,q.a);}
  function explanation(q,paper,pos){
    let html="";
    if(SourceExplanations.get(q))html=SourceExplanations.html(q);
    else if(q.k==="c"||q.k==="m")html=objectiveExplanationHTML(q,{sel:new Set(Array.isArray(paper.answers[pos])?paper.answers[pos]:[paper.answers[pos]]),answered:true,correct:paper.results[pos]});
    else if(q.k==="j"&&q.a===0)html=corrHTML(q);
    if(!html&&q.x&&normalize(q.x)!==normalize(q.q))html=`<div class="answer">${esc(q.x)}</div>`;
    return html;
  }
  function navigation(paper,pos,review){
    const indexes=paper.questions.map((_,i)=>i).filter(i=>!review||!wrongOnly||!paper.results[i]);
    const at=indexes.indexOf(pos),prev=indexes[at-1],next=indexes[at+1];
    const blanks=!review&&paper.questions[pos].k==="f"?`<div class="exam-fill-nav"><button class="btn" data-exam-blank="-1">上一空</button><span data-exam-blank-status>1 / ${paper.questions[pos].cloze.spans.length}</span><button class="btn" data-exam-blank="1">下一空</button></div>`:"";
    return `<div class="exam-actions">${blanks}<div><button class="btn" data-exam-goto="${prev??pos}" ${prev===undefined?"disabled":""}>上一题</button><button class="btn primary" data-exam-goto="${next??pos}" ${next===undefined?"disabled":""}>下一题</button></div></div>`;
  }
  function sheet(paper,pos,review=false){
    const q=paper.questions[pos],value=paper.answers[pos];
    const options=q.k==="j"?["正确","错误"]:q.o||[];
    let content;
    if(q.k==="f"){
      let text="",at=0;q.cloze.spans.forEach((sp,i)=>{text+=esc(q.cloze.text.slice(at,sp.s));text+=review?`<span class="blank shown">${esc(sp.a)}</span>`:`<input class="exam-fill" data-exam-fill="${i}" value="${esc(value?.[i]||"")}" style="width:${Math.min(18,Math.max(3,sp.a.length+1))}em" aria-label="第 ${i+1} 空" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="${i===q.cloze.spans.length-1?"done":"next"}">`;at=sp.e;});text+=esc(q.cloze.text.slice(at));content=`${q.ask?`<div class="exam-stem">${esc(q.ask)}</div>`:""}<div class="exam-stem">${text}</div>`;
    }else{
      content=`<div class="exam-stem">${esc(q.q)}</div><div class="opts">${options.map((o,i)=>{
        const index=q.k==="j"?1-i:i,chosen=Array.isArray(value)?value.includes(index):value===index,right=review&&(q.k==="m"?q.a.includes(index):q.a===index);
        const missed=right&&!chosen&&q.k==="m",wrong=review&&chosen&&!right;
        const state=review?(wrong?"wrong":missed?"missed":right?"correct":""):"";
        const label=wrong?"× 错选":missed?"! 漏选":right?(chosen?"✓ 答对":"✓ 正确答案"):"";
        const indicator=review?(state?`<span class="option-indicator exam-option-state">${label}</span>`:""):`<span class="option-indicator ${q.k==="m"?"multi":"single"}" aria-hidden="true">${chosen?"✓":""}</span>`;
        return `<button class="opt${chosen?" sel":""}${right?" right":wrong?" wrong":""}${state?` exam-choice-${state}`:""}" data-exam-option="${index}" aria-pressed="${chosen}" ${review?"disabled":""}>${q.k!=="j"?`<b>${LETTERS[i]}</b>`:""}<span>${esc(o)}</span>${indicator}</button>`;
      }).join("")}</div>`;
    }
    const status=review?`<section class="exam-answer ${paper.results[pos]?"exam-result-correct":"exam-result-wrong"}"><strong>${paper.results[pos]?"回答正确 · 1 分":"回答错误 · 0 分"}</strong><p>你的答案：${esc(answerText(q,value))}</p><p>正确答案：${esc(correctText(q))}</p></section>${explanation(q,paper,pos)}`:"";
    const filled=answeredCount(paper);
    return `<div class="exam-running"><header class="exam-top"><button class="btn" ${review?"data-exam-summary":"data-exam-leave"}>${review?"成绩":"暂离"}</button>${review?`<span>试卷复盘</span>`:`<time data-exam-countdown aria-label="考试剩余时间">${time(remaining(paper))}</time>`}<button class="btn" ${review?"data-exam-index":"data-exam-submit"}>${review?"答题卡":"交卷"}</button></header>
      <div class="exam-progress" role="progressbar" aria-label="已答题数" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${filled}" style="--exam-progress:${filled}%"><span></span></div>
      ${submitting?`<section class="exam-submit"><p>${filled<100?`还有 ${100-filled} 道未答完，`:""}确认交卷？</p><div class="row"><button class="btn" data-exam-cancel-submit>继续作答</button><button class="btn primary" data-exam-finish>确认交卷</button></div></section>`:""}
      <article class="exam-question" tabindex="-1"><p class="exam-question-label">${esc(sourceLabel(q.group))} · ${KINDS[q.k]} <span>${pos+1} / 100</span></p>${content}${status}</article>
      <details class="exam-card"><summary>答题卡 · ${review?`答对 ${paper.score}`:`已答 ${filled}`} / 100</summary><div class="exam-grid">${paper.questions.map((item,i)=>`<button class="${i===pos?"current ":""}${review?(paper.results[i]?"correct":"incorrect"):hasAnswer(item,paper.answers[i])?"answered":""}" data-exam-goto="${i}" aria-label="第 ${i+1} 题，${review?(paper.results[i]?"正确":"错误"):hasAnswer(item,paper.answers[i])?"已答":"未答"}" ${i===pos?'aria-current="step"':""}>${i+1}</button>`).join("")}</div></details>${navigation(paper,pos,review)}</div>`;
  }
  function summary(paper){
    const distribution=paper.rules.distribution||DEFAULT_ROWS.map(r=>({...r}));
    const scores=distribution.map(r=>{const right=paper.questions.reduce((n,q,i)=>n+(q.group===r.source&&paper.results[i]?1:0),0);return `<span>${esc(sourceLabel(r.source))} ${right} / ${r.weight}</span>`;}).join("");
    return `<section class="exam-summary"><div class="exam-heading"><h1>考试成绩</h1><button class="btn" data-exam-setup>返回</button></div><p class="exam-score"><strong>${paper.score}</strong><span> / 100 分</span></p><div class="exam-group-scores">${scores}</div><p class="note">${date(paper.startedAt)} · 用时 ${Math.ceil(paper.elapsed/60000)} 分钟${paper.automatic?" · 时间到，已自动交卷":""}</p><div class="row"><button class="btn primary" data-exam-review="all">查看试卷</button>${paper.score<100?`<button class="btn" data-exam-review="wrong">只看错题 · ${100-paper.score}</button>`:""}</div></section>`;
  }
  function view(){
    expire();
    if(reviewing)return reviewPos<0?summary(reviewing):sheet(reviewing,reviewPos,true);
    const current=data().current;return current?.opened?sheet(current,current.pos):home();
  }
  function focusQuestion(){
    const first=app.querySelector('.exam-fill');first?.focus({preventScroll:true});
    if(!first)app.querySelector('.exam-question')?.focus({preventScroll:true});
  }
  function redraw(focus=false){render();window.scrollTo(0,0);if(focus)focusQuestion();}
  function handleClick(e){
    const button=e.target.closest('button');if(!button)return false;
    const key=Object.keys(button.dataset).find(k=>k.startsWith("exam"));if(!key)return false;
    e.preventDefault();if(button.disabled)return true;
    if(key==="examOpen"){open();return true;}
    if(ui.tab!=="exam")return false;
    if(expire()){redraw();return true;}
    const current=data().current,paper=selectedPaper();
    if(key==="examHome"||key==="examLeave"){submitting=false;if(current){current.opened=false;save();}ui.tab="today";redraw();return true;}
    if(key==="examSetup"){reviewing=null;submitting=false;if(current){current.opened=false;save();}redraw();return true;}
    if(["examAdd","examRemove","examSave","examDelete"].includes(key)){
      if(current)return true;
      const c=config();
      if(key==="examAdd"){const source=Object.keys(sources()).find(k=>!c.rows.some(r=>r.source===k));if(source)c.rows.push({source,weight:0});c.selected="";}
      if(key==="examRemove"&&c.rows.length>1){c.rows.splice(Number(button.dataset.examRemove),1);c.selected="";}
      if(key==="examSave"){
        if(!validRows(c.rows)){toast("题库比例须合计 100%");return true;}
        const name=c.name.trim();if(!name){toast("请填写考试名称");app.querySelector('[data-exam-name]')?.focus();return true;}
        let scheme=data().schemes.find(p=>p.id===c.selected)||data().schemes.find(p=>p.name===name);
        if(!scheme){scheme={id:"scheme-"+Date.now()+"-"+Math.random().toString(36).slice(2,6)};data().schemes.push(scheme);}
        Object.assign(scheme,{name,rows:clone(c.rows)});c.name=name;c.selected=scheme.id;toast("方案已保存");
      }
      if(key==="examDelete"){data().schemes=data().schemes.filter(p=>p.id!==c.selected);c.selected="";}
      save();redraw();return true;
    }
    if(key==="examStart"){
      if(current)return true;
      try{const next=build();data().current=next;next.opened=true;reviewing=null;save();redraw(true);}catch(error){toast(error.message);}return true;
    }
    if(key==="examResume"){if(current){current.opened=true;reviewing=null;save();redraw(true);}return true;}
    if(key==="examRecord"){reviewing=data().history.find(p=>p.id===button.dataset.examRecord)||null;reviewPos=-1;wrongOnly=false;redraw();return true;}
    if(key==="examSummary"){reviewPos=-1;redraw();return true;}
    if(key==="examReview"){wrongOnly=button.dataset.examReview==="wrong";reviewPos=wrongOnly?paper.results.findIndex(v=>!v):0;redraw();return true;}
    if(key==="examIndex"){const card=app.querySelector('.exam-card');card.open=true;card.scrollIntoView({block:"start"});return true;}
    if(key==="examGoto"){
      const pos=Number(button.dataset.examGoto);if(!paper||!Number.isInteger(pos)||pos<0||pos>=paper.questions.length)return true;
      if(reviewing){if(wrongOnly&&paper.results[pos])wrongOnly=false;reviewPos=pos;}else{current.pos=pos;save();}submitting=false;redraw(!reviewing);return true;
    }
    if(key==="examBlank"){
      const fills=[...app.querySelectorAll('.exam-fill')],active=fills.findIndex(el=>el.dataset.active==="1"),next=Math.max(0,Math.min(fills.length-1,(active<0?0:active)+Number(button.dataset.examBlank)));
      fills[next]?.focus();return true;
    }
    if(key==="examSubmit"){submitting=true;redraw();app.querySelector('.exam-submit')?.scrollIntoView({block:"start"});return true;}
    if(key==="examCancelSubmit"){submitting=false;redraw();return true;}
    if(key==="examFinish"){finish();redraw();return true;}
    if(key==="examOption"&&current&&!reviewing){
      const q=current.questions[current.pos],option=Number(button.dataset.examOption);
      if(q.k==="m"){const values=new Set(current.answers[current.pos]||[]);values.has(option)?values.delete(option):values.add(option);current.answers[current.pos]=[...values].sort((a,b)=>a-b);}else current.answers[current.pos]=option;
      save();const scroll=scrollY;render();window.scrollTo(0,scroll);app.querySelector(`[data-exam-option="${option}"]`)?.focus({preventScroll:true});return true;
    }
    return true;
  }
  function tick(){
    if(!store?.current)return;
    if(expire()){if(ui.tab==="exam")redraw();return;}
    if(ui.tab==="exam")app.querySelectorAll('[data-exam-countdown]').forEach(el=>el.textContent=time(remaining(store.current)));
  }
  function mount(){
    const on=ui.tab==="exam"&&!ui.studying;document.body.classList.toggle('exam-open',on);
    document.body.classList.toggle('exam-in-paper',on&&!!app.querySelector('.exam-running'));
    if(on)document.getElementById('tabs').hidden=true;
    if(!timer)timer=setInterval(tick,1000);
  }
  function revealFill(){
    const input=document.activeElement;if(!input?.matches('.exam-fill'))return;
    const box=input.getBoundingClientRect(),top=(app.querySelector('.exam-top')?.getBoundingClientRect().bottom||0)+12;
    const bottom=(app.querySelector('.exam-actions')?.getBoundingClientRect().top||innerHeight)-14;
    if(box.bottom>bottom)window.scrollBy(0,box.bottom-bottom);
    else if(box.top<top)window.scrollBy(0,box.top-top);
  }
  document.addEventListener('focusin',e=>{
    if(!e.target.matches('.exam-fill'))return;
    const fills=[...app.querySelectorAll('.exam-fill')],i=fills.indexOf(e.target);
    fills.forEach((el,n)=>el.dataset.active=n===i?"1":"0");
    const label=app.querySelector('[data-exam-blank-status]');if(label)label.textContent=`${i+1} / ${fills.length}`;
    requestAnimationFrame(revealFill);
  });
  document.addEventListener('pointerdown',e=>{
    if(e.target.closest('[data-exam-blank]')&&document.activeElement?.matches('.exam-fill'))e.preventDefault();
  });
  window.visualViewport?.addEventListener('resize',()=>requestAnimationFrame(revealFill));
  document.addEventListener('change',e=>{
    if(ui.tab==="exam"&&!data().current){
      const c=config();
      if(e.target.matches('[data-exam-scheme]')){const id=e.target.value,p=data().schemes.find(p=>p.id===id);if(id==="default"){c.rows=clone(DEFAULT_ROWS);c.name="";}else if(p){c.rows=clone(p.rows);c.name=p.name;}c.selected=id;save();redraw();return;}
      if(e.target.matches('[data-exam-source]')){const i=Number(e.target.dataset.examSource),source=e.target.value;if(c.rows.some((r,n)=>n!==i&&r.source===source)){toast("该题库已添加");redraw();return;}c.rows[i].source=source;c.selected="";save();redraw();return;}
    }
    const type=e.target.dataset.examType;if(!type||ui.tab!=="exam")return;
    const types=new Set(data().types);e.target.checked?types.add(type):types.delete(type);data().types=[...types];save();
  });
  document.addEventListener('input',e=>{
    if(ui.tab==="exam"&&!data().current){
      if(e.target.matches('[data-exam-name]')){config().name=e.target.value;save();return;}
      if(e.target.matches('[data-exam-weight]')){
        const c=config(),i=Number(e.target.dataset.examWeight);c.rows[i].weight=e.target.value===""?0:Number(e.target.value);c.selected="";
        const sum=c.rows.reduce((n,r)=>n+r.weight,0),label=app.querySelector('[data-exam-total]');if(label)label.textContent=`合计 ${sum}% · ${sum} 道`;
        const start=app.querySelector('[data-exam-start]');if(start)start.disabled=!validRows(c.rows);const select=app.querySelector('[data-exam-scheme]');if(select)select.value="";save();return;
      }
    }
    if(!e.target.matches('.exam-fill')||ui.tab!=="exam"||reviewing)return;
    if(expire()){redraw();return;}const paper=data().current;if(!paper)return;
    const values=paper.answers[paper.pos]||[];values[Number(e.target.dataset.examFill)]=e.target.value;paper.answers[paper.pos]=values;save();const progress=app.querySelector('.exam-progress');if(progress){progress.style.setProperty('--exam-progress',answeredCount(paper)+'%');progress.setAttribute('aria-valuenow',answeredCount(paper));}const count=app.querySelector('.exam-card summary');if(count)count.textContent=`答题卡 · 已答 ${answeredCount(paper)} / 100`;const tile=app.querySelector(`.exam-grid [data-exam-goto="${paper.pos}"]`);if(tile){const done=hasAnswer(paper.questions[paper.pos],values);tile.classList.toggle('answered',done);tile.setAttribute('aria-label',`第 ${paper.pos+1} 题，${done?'已答':'未答'}`);}
  });
  document.addEventListener('compositionstart',e=>{if(e.target.matches('.exam-fill'))e.target.dataset.composing="1";});
  document.addEventListener('compositionend',e=>{if(e.target.matches('.exam-fill')){delete e.target.dataset.composing;lastFocus=performance.now();}});
  document.addEventListener('keydown',e=>{
    if(ui.tab!=="exam"||e.defaultPrevented||e.isComposing||e.keyCode===229||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.target.matches('.exam-fill')){
      if(e.key!=="Enter"||e.target.dataset.composing||performance.now()-lastFocus<100)return;
      e.preventDefault();const fills=[...app.querySelectorAll('.exam-fill')],i=fills.indexOf(e.target);
      if(i<fills.length-1)fills[i+1].focus();else app.querySelector('.exam-actions [data-exam-goto]:not(:disabled):last-child')?.click();return;
    }
    if(e.target.matches('input,textarea,select'))return;
    if(e.key==="ArrowRight"||e.key==="ArrowLeft"){
      const buttons=app.querySelectorAll('.exam-actions [data-exam-goto]'),button=buttons[e.key==="ArrowRight"?1:0];if(button&&!button.disabled){e.preventDefault();button.click();}
    }else if(["ArrowDown","ArrowUp"].includes(e.key)){
      const options=[...app.querySelectorAll('[data-exam-option]:not(:disabled)')];if(!options.length)return;
      e.preventDefault();const index=options.indexOf(document.activeElement),next=index<0?0:(index+(e.key==="ArrowDown"?1:-1)+options.length)%options.length;options[next].focus({preventScroll:true});
    }
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&store?.current)tick();});
  window.addEventListener('storage',e=>{if(e.key===KEY){store=null;reviewing=null;if(typeof ui!=="undefined"&&ui.tab==="exam")redraw();}});
  return {open,view,mount,handleClick,category,pools,build,hasAnswer,isCorrect,sourcePool,validRows,history:()=>data().history.slice(),active:()=>!reviewing&&!!data().current?.opened&&data().current.status==="running"};
})();
