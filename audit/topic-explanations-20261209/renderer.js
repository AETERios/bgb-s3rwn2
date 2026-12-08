/* Reviewed explanations are an overlay; original questions and records stay intact. */
const SourceExplanations = (() => {
  "use strict";
  const data = /* REVIEW_DATA */;
  const get = q => data.entries[typeof q === "string" ? q : q?.i] || BankExplanations.get(q);
  const isConflict = q => get(q)?.status === "conflict";
  function html(q, displayOptions = {}) {
    const e = get(q);
    if (!e) return "";
    if (!data.entries[q.i]) return BankExplanations.html(q, displayOptions);
    const conflict = e.status === "conflict";
    const title = conflict ? "答案有冲突 · 暂不评分" : e.status === "pending" ? "错因待核实" : "解析";
    const options = e.options ? `<div class="source-option-reasons">${e.options.map((reason, i) => `<p><b>${String.fromCharCode(65 + i)}</b> ${esc(reason)}</p>`).join("")}</div>` : "";
    const refs = [...new Set(e.refs || [])].map(key => data.sources[key]).filter(Boolean);
    const source = refs.length ? `<details class="tiny"><summary>查看依据</summary>${refs.map(s => `<p><a href="${esc(s.url)}#page=${s.page}" target="_blank" rel="noopener">《${esc(s.title)}》${esc(s.edition)} · ${esc(s.section)} · PDF第${s.page}页</a></p>`).join("")}${e.note ? `<p>${esc(e.note)}</p>` : ""}</details>` : e.note ? `<details class="tiny"><summary>依据说明</summary><p>${esc(e.note)}</p></details>` : "";
    return `<section class="corr source-explanation${conflict || e.status === "pending" ? " pending ref" : ""}"><h3>${title}</h3><p>${esc(e.summary)}</p>${options}${source}</section>`;
  }
  return Object.freeze({ get, isConflict, html });
})();
