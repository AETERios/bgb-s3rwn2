"use strict";
(() => {
  const main = document.getElementById("topics");
  const search = document.getElementById("guide-search");
  const filters = document.getElementById("categories");
  const count = document.getElementById("result-count");
  const params = new URLSearchParams(location.search);
  let category = params.get("c") || "all", data, timer, printState, practice = new Map(), progress = {};
  function readProgress() {
    try { progress = JSON.parse(localStorage.getItem("jidiao-bgb-topic-practice-v1") || "null")?.sessions || {}; }
    catch { progress = {}; }
  }
  const firstPass = id => progress[id]?.topicFirstPass || progress[id];
  search.value = (params.get("s") || "").slice(0, 180);
  const escape = value => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const normalize = value => String(value).normalize("NFKC").toLowerCase();
  const tokens = () => normalize(search.value.trim()).split(/\s+/).filter(Boolean);
  function highlight(value) {
    const text = String(value), parts = tokens();
    if (!parts.length) return escape(text);
    // Match on original text, preserving full-width source notation.
    const re = new RegExp(parts.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "gi");
    let last = 0, output = "";
    for (const m of text.matchAll(re)) {
      output += escape(text.slice(last, m.index)) + "<mark>" + escape(m[0]) + "</mark>";
      last = m.index + m[0].length;
    }
    return output + escape(text.slice(last));
  }
  function card(topic, open) {
    const references = topic.refs.map(r => {
      const s = data.sources[r.source];
      return `<li><a href="${escape(s.url)}#page=${r.page}" target="_blank" rel="noopener noreferrer">${escape(s.title)} · ${escape(s.edition)} · ${escape(r.section)} · PDF第${r.page}页</a></li>`;
    }).join("");
    const matchingIds = tokens().length ? (practice.get(topic.id)?.ids || []).filter(id => tokens().every(p => normalize(id).includes(p))) : [];
    const related = [...new Set([...topic.related.map(q=>q.id),...matchingIds])].map(id => `<li><span class="question-id">${highlight(id)}</span></li>`).join("");
    const onlyRelated = open && !tokens().every(p => topic.core.includes(p));
    const status = topic.status === "原文对照" ? "" : `<span class="badge">${escape(topic.status)}</span>`;
    return `<details class="topic" id="${escape(topic.id)}" ${open ? "open" : ""}>
      <summary><span class="topic-title">${highlight(topic.title)}</span>${status}</summary>
      <div class="topic-body"><div class="topic-training"><a class="training-link" data-topic-start="${escape(topic.id)}" href="./index.html?topic=${encodeURIComponent(topic.id)}">${progress[topic.id]?.topicFirstPass && progress[topic.id].pos < progress[topic.id].queue.length ? "继续再练" : firstPass(topic.id)?.pos > 0 && firstPass(topic.id).pos < (practice.get(topic.id)?.ids.length || 0) ? "继续训练" : "专项训练"}${practice.has(topic.id) ? ` · ${practice.get(topic.id).ids.length} 题` : ""}</a>${firstPass(topic.id)?.pos > 0 ? `<span class="training-progress">已完成 ${Math.min(Number(firstPass(topic.id).pos)||0,practice.get(topic.id)?.ids.length || 0)} / ${practice.get(topic.id)?.ids.length || 0}</span>` : ""}</div><dl>${topic.rows.map(r => `<div class="comparison-row"><dt>${highlight(r.term)}</dt><dd>${highlight(r.detail)}</dd></div>`).join("")}</dl>
      <p class="cue"><strong>易混点</strong>　${highlight(topic.cue)}</p>
      <details class="evidence" ${onlyRelated ? "open" : ""}><summary>依据与相关题</summary>
      ${references ? `<ul>${references}</ul>` : ""}${related ? `<ul class="related-list">${related}</ul>` : ""}</details></div></details>`;
  }
  function render(updateURL = true) {
    const query = tokens();
    const found = data.topics.filter(t => query.every(p => t.blob.includes(p)));
    const shown = found.filter(t => category === "all" || t.category === category);
    filters.innerHTML = [{id:"all", title:"全部"}, ...data.categories].map(c => `<button type="button" data-category="${c.id}" aria-pressed="${category === c.id}">${escape(c.title)}</button>`).join("");
    const selected = filters.querySelector('[aria-pressed="true"]');
    if (selected) filters.scrollLeft = selected.offsetLeft - filters.firstElementChild.offsetLeft;
    count.textContent = `${shown.length} 个专题`;
    main.innerHTML = data.categories.map(c => {
      const list = shown.filter(t => t.category === c.id);
      return list.length ? `<section class="category-section" aria-labelledby="cat-${c.id}"><h2 id="cat-${c.id}">${escape(c.title)}</h2>${list.map(t => card(t, query.length > 0)).join("")}</section>` : "";
    }).join("") || '<p class="empty">没有找到相关考点</p>';
    main.setAttribute("aria-busy", "false");
    if (updateURL) {
      const url = new URL(location.href);
      if (search.value.trim()) url.searchParams.set("s", search.value.trim()); else url.searchParams.delete("s");
      if (category !== "all") url.searchParams.set("c", category); else url.searchParams.delete("c");
      history.replaceState(null, "", url);
    }
  }
  filters.addEventListener("click", event => {
    const button = event.target.closest("[data-category]");
    if (!button || !data) return;
    category = button.dataset.category;
    render();
    filters.querySelector(`[data-category="${category}"]`)?.focus({preventScroll:true});
  });
  search.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => { if (data) render(); }, 120); });
  document.getElementById("print-guide").addEventListener("click", () => { if (data) window.print(); });
  window.addEventListener("beforeprint", () => {
    printState = [...main.querySelectorAll("details")].map(el => [el, el.open]);
    printState.forEach(([el]) => { el.open = true; });
  });
  window.addEventListener("afterprint", () => { printState?.forEach(([el, open]) => { el.open = open; }); printState = null; });
  async function load() {
    count.textContent = "正在载入…";
    try {
      const [response, topicResponse] = await Promise.all([fetch("./guide-data.json"),fetch("./topic-data.json").catch(()=>null)]);
      if (!response.ok) throw Error("load");
      data = await response.json();
      if (topicResponse?.ok) {
        const value = await topicResponse.json().catch(()=>null);
        if (value?.v === 1 && Array.isArray(value.topics)) practice = new Map(value.topics.map(t=>[t.id,t]));
      }
      readProgress();
      if (!data.topics?.length || !data.categories?.length || !data.sources) throw Error("data");
      if (!data.categories.some(c => c.id === category)) category = "all";
      data.topics.forEach(t => {
        t.core = normalize([t.title, t.cue, ...t.tags, ...t.rows.flatMap(r => [r.term, r.detail])].join(" "));
        t.blob = t.core + " " + normalize([...t.related.map(q => q.id),...(practice.get(t.id)?.ids || [])].join(" "));
      });
      document.getElementById("updated").textContent = `更新于 ${data.updated}`;
      render(false);
      focusTopic();
    } catch {
      data = null;
      count.textContent = "速查暂未载入";
      main.setAttribute("aria-busy", "false");
      main.innerHTML = '<button type="button" id="retry">重新载入</button>';
      document.getElementById("retry").addEventListener("click", load);
    }
  }
  function focusTopic() {
    let id; try { id=decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target=document.getElementById(id);
    if (target?.classList.contains("topic")) { target.open=true; target.scrollIntoView({block:"start"}); }
  }
  function refreshProgress() {
    if (!data) return;
    const opened=[...main.querySelectorAll("details.topic[open]")].map(el=>el.id);
    readProgress(); render(false);
    opened.forEach(id=>{const el=document.getElementById(id);if(el)el.open=true;});
    focusTopic();
  }
  load();
  window.addEventListener("pageshow", refreshProgress);
  window.addEventListener("storage", event => { if (event.key === "jidiao-bgb-topic-practice-v1") refreshProgress(); });
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register("./sw.js", {updateViaCache:"none"}).catch(() => {});
  }
})();
