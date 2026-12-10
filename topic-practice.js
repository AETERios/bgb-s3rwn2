"use strict";
const TopicTraining = (() => {
  const KEY = "jidiao-bgb-topic-practice-v1";
  let catalog, loading, storageWarned = false;
  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || "null");
      return value?.v === 1 && value.sessions && typeof value.sessions === "object" ? value : {v:1,sessions:{}};
    } catch { return {v:1,sessions:{}}; }
  }
  async function load() {
    if (catalog) return catalog;
    if (!loading) loading = (async () => {
      const response = await fetch("./topic-data.json");
      if (!response.ok) throw Error("载入失败");
      const value = await response.json();
      if (value.v !== 1 || !Array.isArray(value.topics) || !value.topics.length) throw Error("专题数据不完整");
      catalog = new Map(value.topics.map(t => [t.id, t]));
      return catalog;
    })().finally(() => { loading = null; });
    return loading;
  }
  const eligible = id => QMAP.has(id) && !QMAP.get(id).answerPending && !needsClozeReview(QMAP.get(id));
  function save(s, card) {
    if (s?.type !== "topic") return;
    if (card && !historyReview(s)) { readFills(card); s.topicCard = packStudyCard(card); }
    const value = read();
    const keys = ["type","topicId","topicTitle","topicCategory","queue","pos","ans","ok","bad","unsure","reviewed","combo","best","sec","segOk","segN","segSec","recent","results","pendingAnswer","topicCard","topicFirstPass","topicMastery","topicRound"];
    value.sessions[s.topicId] = Object.fromEntries(keys.filter(k => s[k] !== undefined).map(k => [k,s[k]]));
    value.sessions[s.topicId].u = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(value)); }
    catch { if (!storageWarned) { storageWarned = true; toast("训练进度未能保存"); } }
  }
  function restore(saved, t, ids, reviewing=false) {
    if (!saved || saved.type !== "topic" || saved.topicId !== t.id || !Array.isArray(saved.queue) || !Number.isInteger(saved.pos) || saved.pos < 0 || saved.pos > saved.queue.length) return null;
    const allowed = new Set(ids), used = new Set(), done = [], tail = [];
    for (let i=0; i<saved.queue.length; i++) {
      const id = qId(String(saved.queue[i]));
      if (!allowed.has(id) || used.has(id)) continue;
      used.add(id);
      (i < saved.pos ? done : tail).push(id);
    }
    if (!reviewing) tail.push(...ids.filter(id => !used.has(id)));
    const results = {};
    for (const id of done) {
      const result = saved.results?.[id];
      if (!Array.isArray(result) || !((result[0]===null && result[1]===null) || ([0,1,2].includes(result[0]) && typeof result[1] === "boolean"))) return null;
      results[id] = result;
    }
    const s = {...newSess([],"topic"), ...saved, queue:[...done,...tail].map(id => id+"|0"), pos:done.length, ans:done.length, results, topicTitle:t.title,topicCategory:t.category};
    const grades = Object.entries(results).filter(([id,[g]]) => g!==null && !SourceExplanations.isConflict(id)).map(([,result])=>result);
    s.ok = grades.filter(([g,right]) => g===2 && right).length;
    s.unsure = grades.filter(([g,right]) => g===1 && right).length;
    s.bad = grades.length - s.ok - s.unsure;
    s.reviewed = s.ans - grades.length;
    const oldCurrent = qId(saved.queue[saved.pos] || "");
    if (qId(s.queue[s.pos] || "") !== oldCurrent) { delete s.pendingAnswer; delete s.topicCard; }
    else if (s.pendingAnswer) s.pendingAnswer.pos = s.pos;
    if (!reviewing && saved.topicFirstPass) {
      const first = restore(saved.topicFirstPass,t,ids);
      if (!first) return null;
      // Newly added topic questions must be completed before another review.
      if (first.pos < first.queue.length) return first;
      const review = restore({...saved,topicFirstPass:undefined},t,ids,true);
      if (!review || !review.queue.length) return first;
      review.topicFirstPass = saved.topicFirstPass;
      review.topicRound = Math.max(1,Number(saved.topicRound)||1);
      review.topicMastery = {...first.results};
      for (const [id,result] of Object.entries(saved.topicMastery||{})) {
        if (allowed.has(id) && Array.isArray(result) && ((result[0]===null && result[1]===null) || ([0,1,2].includes(result[0]) && typeof result[1]==="boolean"))) review.topicMastery[id]=result;
      }
      Object.assign(review.topicMastery,review.results);
      return review;
    }
    return s;
  }
  async function open(id, restart=false) {
    try {
      const t = (await load()).get(id);
      if (!t || !Array.isArray(t.ids)) throw Error("没有找到这个专题");
      const ids = [...new Set(t.ids)].filter(eligible);
      if (!ids.length) throw Error("本专题暂无可练题目");
      if (ui.studying) {
        tickTime();
        if (curSess()?.type === "topic") save(curSess(),ui.card);
        else if (ui.mode === "day") markSess();
      }
      let s = !restart && restore(read().sessions[id],t,ids);
      if (!s) s = {...newSess([],"topic"),topicId:id,topicTitle:t.title,topicCategory:t.category,queue:mixQuestions(ids.map(id=>id+"|0")),results:{},unsure:0};
      ui.xs = s; ui.mode = "extra";
      const card = unpackStudyCard(s.pendingAnswer?.card || s.topicCard || "");
      ui.pausedCard = card ? {sess:s,pos:s.pos,card} : null;
      save(s); enterStudy();
    } catch (error) {
      ui.studying = false; document.body.classList.remove("studying");
      app.innerHTML = `<section class="sheet empty"><p>${esc(error.message)}</p><button class="btn" data-topic-retry="${esc(id)}">重试</button> <a class="btn" href="./guide.html">返回专题</a></section>`;
    }
  }
  function advance(s,id,g,right) {
    tickTime();
    s.results[id] = [g,right];
    if (s.topicMastery) s.topicMastery[id] = [g,right];
    s.ans++; s.segN++;
    if (g===null) { s.reviewed=(s.reviewed||0)+1; }
    else if (right && g===2) { s.ok++; s.combo++; s.best=Math.max(s.best,s.combo); }
    else { if (right && g===1) s.unsure++; else s.bad++; s.combo=0; }
    s.pos++; delete s.topicCard;
    save(s); ui.card=blankCard(); render(); window.scrollTo(0,0); focusFirstFill();
  }
  function header(s) {
    const total=s.queue.length, done=Math.min(s.pos,total);
    return `<div class="study-head"><div class="study-head-row"><button class="btn" data-end>返回专题</button><button class="btn" data-history-prev ${historyEntries(s).length?"":"disabled"}>上一题</button><div class="progress" role="progressbar" aria-label="${s.topicFirstPass?"错题再练":"专题训练"}进度" aria-valuemin="0" aria-valuenow="${done}" aria-valuemax="${total}"><i style="width:${done/total*100}%"></i></div><b class="num">${done} / ${total}</b></div></div><section class="sheet topic-training-status"><strong>${esc(s.topicTitle)}${s.topicFirstPass?" · 错题再练":""}</strong></section>`;
  }
  function shuffled(ids) {
    const result=[...ids];
    for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
    return result;
  }
  function reviewPlan(s) {
    const wrong=[],correct=[];
    for(const [id,[g,right]] of Object.entries(s.topicMastery||s.results||{})) {
      if (!eligible(id) || SourceExplanations.isConflict(id) || g===null) continue;
      (g===2 && right ? correct : wrong).push(id);
    }
    return {wrong,correct,count:wrong.length?wrong.length+Math.min(wrong.length,correct.length):Math.min(10,correct.length)};
  }
  function review() {
    const current=curSess();
    if(current?.type!=="topic" || current.pos<current.queue.length || historyReview(current))return;
    const plan=reviewPlan(current);
    if(!plan.count)return;
    tickTime();
    const first=current.topicFirstPass || Object.fromEntries(["type","topicId","topicTitle","topicCategory","queue","pos","ans","ok","bad","unsure","reviewed","results"].filter(k=>current[k]!==undefined).map(k=>[k,structuredClone(current[k])]));
    const correct=shuffled(plan.correct).slice(0,plan.wrong.length||10);
    const s={...newSess([],"topic"),topicId:current.topicId,topicTitle:current.topicTitle,topicCategory:current.topicCategory,
      queue:shuffled([...plan.wrong,...correct]).map(id=>id+"|0"),results:{},unsure:0,
      topicFirstPass:first,topicMastery:structuredClone(current.topicMastery||current.results),topicRound:(current.topicRound||0)+1};
    ui.xs=s;ui.mode="extra";ui.card=blankCard();ui.historyReview=null;ui.pausedCard=null;
    save(s);render();window.scrollTo(0,0);focusFirstFill();
  }
  function done(s) {
    const plan=reviewPlan(s);
    return `${header(s)}<section class="sheet done-card"><div class="celebrate"><span class="big">✓</span><strong>${s.topicFirstPass?"本轮再练完成":"本专题已完成"}</strong><span class="num">共 ${s.ans} 题 · 答对 ${s.ok} · 待巩固 ${s.bad+s.unsure}${s.reviewed?` · 未评分 ${s.reviewed}`:""}</span></div><div class="row">${plan.count?`<button class="btn primary" data-topic-review>${plan.wrong.length?"错题再练":"随机巩固"} · ${plan.count} 题</button>`:""}<button class="btn" data-topic-restart="${esc(s.topicId)}">重练全专题</button><button class="btn" data-end>返回专题</button></div></section>`;
  }
  function exit() {
    const s=curSess();
    pauseStudy();
    location.href="./guide.html?c="+encodeURIComponent(s.topicCategory)+"#"+encodeURIComponent(s.topicId);
  }
  return {open,save,advance,header,done,review,exit,eligible};
})();
