/* Explanations are a read-only overlay, shared by every practice entry point. */
const BankExplanations = (() => {
  "use strict";
  let data = null, loading = null;
  const clean = text => String(text || "").replace(/^[正确错误对错]+[。．.：:]\s*/, "").trim();
  const body = text => clean(text).replace(/^[（(]?\s*《[^》]+》\s*第[\d一二三四五六七八九十百零〇\s]+条\s*[）)]?\s*(?:规定[:：]?)?/, "").trim();
  function get(q) {
    const id = typeof q === "string" ? q : q?.i;
    return data?.entries[id] || null;
  }
  async function load() {
    if (data) return true;
    if (!loading) loading = fetch("./explanation-evidence.json").then(async response => {
      if (!response.ok) throw new Error("explanation-data");
      const incoming = await response.json();
      if (incoming.v !== 1 || !incoming.entries || !incoming.sources) throw new Error("explanation-format");
      data = incoming;
      return true;
    }).catch(() => { loading = null; return false; });
    return loading;
  }
  function html(q, options = {}) {
    const e = get(q);
    if (!e) return "";
    const conflict = e.status === "conflict", pending = e.status === "pending";
    const title = conflict ? "答案有冲突 · 暂不评分" : pending ? "解析待核实" : e.detail === "answer_fact" ? "答案要点" : "解析";
    let facts = e.base === "x" ? [clean(q.x)] : e.base === "q" ? [body(q.q)] : e.facts || [];
    const normalize = text => body(text).replace(/[\s，,。；;：:、（）()“”‘’"·]/g, "");
    const shown = normalize(options.shownText || "");
    const paragraphs = [];
    if (e.summary) paragraphs.push(`<p>${esc(e.summary)}</p>`);
    if (e.points?.length) paragraphs.push(`<div class="source-option-reasons">${e.points.map(p => {
      const text = typeof p === "string" ? p : p.text;
      const label = typeof p === "object" && Number.isInteger(p.option) ? `<b>${String.fromCharCode(65 + p.option)}</b> ` : "";
      return `<p>${label}${esc(text)}</p>`;
    }).join("")}</div>`);
    if (e.clause && !(shown && shown.includes(normalize(e.clause.text)))) paragraphs.push(`<p class="tiny">${esc(e.clause.label)}</p><blockquote>${esc(e.clause.text)}</blockquote>`);
    const used = new Set();
    facts = facts.filter(f => {
      if (!f) return false;
      const key = normalize(f);
      if (used.has(key) || (shown && shown.includes(key))) return false;
      used.add(key); return true;
    });
    if (facts.length) paragraphs.push(`<div class="source-facts">${facts.map(f => `<p>${esc(f)}</p>`).join("")}</div>`);
    if (e.context?.length) paragraphs.push(`<details><summary>易混点</summary>${e.context.map(f => `<p>${esc(f)}</p>`).join("")}</details>`);
    const refs = (e.refs || []).map(key => data.sources[key]).filter(Boolean);
    if (refs.length) paragraphs.push(`<details class="tiny"><summary>查看依据</summary>${refs.map(s => {
      const page = s.page ? ` · PDF第${s.page}页` : "";
      const location = s.locator ? ` · ${s.locator}` : "";
      const label = `${s.title || "原题资料"}${page}${location}`;
      let url = /^https?:\/\//i.test(s.url || "") ? s.url : "";
      if (url && s.page && !url.includes("#")) url += `#page=${s.page}`;
      return `<p>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>` : esc(label)}${s.questionId ? ` · ${esc(s.questionId)}` : ""}</p>${s.quote ? `<blockquote>${esc(s.quote)}</blockquote>` : ""}${s.version || s.edition ? `<small>${esc(s.version || s.edition)}</small>` : ""}`;
    }).join("")}</details>`);
    if (e.related?.length) paragraphs.push(`<details class="tiny"><summary>冲突题号</summary><p>${e.related.map(esc).join("、")}</p></details>`);
    if (!paragraphs.length) return "";
    return `<section class="corr source-explanation${pending || conflict ? " pending ref" : ""}" data-bank-explanation><h3>${title}</h3>${paragraphs.join("")}</section>`;
  }
  return Object.freeze({load,get,html});
})();
