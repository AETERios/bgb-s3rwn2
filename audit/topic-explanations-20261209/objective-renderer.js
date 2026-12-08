function objectiveExplanationHTML(q,c){
  if(SourceExplanations.get(q)) return SourceExplanations.html(q);
  const entry=OBJECTIVE_EXPLANATIONS.get(q.i);
  const boilerplate=/^(按本题给定答案|本题给定答案|该选项为本题|题库答案|本题应选|原题只给|原题附有|当前未找到|错误原因待核对|暂不编造)/;
  const sources=[], seen=new Set();
  const addSources=items=>(items||[]).forEach(source=>{
    const key=JSON.stringify(source);if(!seen.has(key)){seen.add(key);sources.push(source);}
  });
  addSources(entry?.sources);
  let content=entry?.summary&&!boilerplate.test(entry.summary)?`<p>${esc(entry.summary)}</p>`:"";
  for(const detail of entry?.options||[]){
    const explanation=detail.explanation&&!boilerplate.test(detail.explanation)?detail.explanation:"";
    const corrected=detail.correctedText&&detail.statementTruth===false;
    if(!explanation&&!corrected) continue;
    content+=`<div class="objective-option-explanation"><b>${LETTERS[detail.index]}</b>${explanation?`<p>${esc(explanation)}</p>`:""}`;
    if(corrected){
      const slot=/\{\{blank(?::[^}]*)?\}\}|[（(]\s*[)）]|_{2,}/g,holes=[...q.q.matchAll(slot)];
      const wrong=detail.comparisonText??(holes.length===1?q.q.replace(slot,()=>q.o[detail.index]):q.o[detail.index]);
      content+=`<div class="objective-quote">${correctionTextHTML(wrong,detail.correctedText)}</div>`;
    }
    content+='</div>';addSources(detail.sources);
  }
  const title=content?"解析":"解析待补充";
  if(!content) content="<p>已保留题库答案，具体依据尚待核实。</p>";
  const evidence=sources.length?'<details><summary>查看依据</summary>'+sources.map(judgmentSourceHTML).join("")+'</details>':"";
  return '<section class="corr objective-explanation" data-objective-explanation><b>'+title+'</b>'+content+evidence+'</section>';
}
