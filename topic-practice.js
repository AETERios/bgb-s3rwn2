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
    const keys = ["type","topicId","topicTitle","topicCategory","queue","pos","ans","ok","bad","unsure","reviewed","combo","best","sec","segOk","segN","segSec","recent","results","pendingAnswer","topicCard"];
    value.sessions[s.topicId] = Object.fromEntries(keys.filter(k => s[k] !== undefined).map(k => [k,s[k]]));
    value.sessions[s.topicId].u = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(value)); }
    catch { if (!storageWarned) { storageWarned = true; toast("训练进度未能保存"); } }
  }
  function restore(saved, t, ids) {
    if (!saved || saved.type !== "topic" || saved.topicId !== t.id || !Array.isArray(saved.queue) || !Number.isInteger(saved.pos) || saved.pos < 0 || saved.pos > saved.queue.length) return null;
    const allowed = new Set(ids), used = new Set(), done = [], tail = [];
    for (let i=0; i<saved.queue.length; i++) {
      const id = qId(String(saved.queue[i]));
      if (!allowed.has(id) || used.has(id)) continue;
      used.add(id);
      (i < saved.pos ? done : tail).push(id);
    }
    tail.push(...ids.filter(id => !used.has(id)));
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
    s.ans++; s.segN++;
    if (g===null) { s.reviewed=(s.reviewed||0)+1; }
    else if (right && g===2) { s.ok++; s.combo++; s.best=Math.max(s.best,s.combo); }
    else { if (right && g===1) s.unsure++; else s.bad++; s.combo=0; }
    s.pos++; delete s.topicCard;
    save(s); ui.card=blankCard(); render(); window.scrollTo(0,0); focusFirstFill();
  }
  function header(s) {
    const total=s.queue.length, done=Math.min(s.pos,total);
    return `<div class="study-head"><div class="study-head-row"><button class="btn" data-end>返回专题</button><button class="btn" data-history-prev ${historyEntries(s).length?"":"disabled"}>上一题</button><div class="progress" role="progressbar" aria-label="专题训练进度" aria-valuemin="0" aria-valuenow="${done}" aria-valuemax="${total}"><i style="width:${done/total*100}%"></i></div><b class="num">${done} / ${total}</b></div></div><section class="sheet topic-training-status"><strong>${esc(s.topicTitle)}</strong></section>`;
  }
  function done(s) {
    return `${header(s)}<section class="sheet done-card"><div class="celebrate"><span class="big">✓</span><strong>本专题已完成</strong><span class="num">共 ${s.ans} 题 · 答对 ${s.ok} · 待巩固 ${s.bad+s.unsure}${s.reviewed?` · 未评分 ${s.reviewed}`:""}</span></div><div class="row"><button class="btn primary" data-topic-restart="${esc(s.topicId)}">再练一遍</button><button class="btn" data-end>返回专题</button></div></section>`;
  }
  function exit() {
    const s=curSess();
    pauseStudy();
    location.href="./guide.html?c="+encodeURIComponent(s.topicCategory)+"#"+encodeURIComponent(s.topicId);
  }
  return {open,save,advance,header,done,exit,eligible};
})();
