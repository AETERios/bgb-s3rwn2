/* Public question-bank snapshot; original answers and analysis are preserved. */
"use strict";
const XingceBank=(()=>{
  let loaded=false,error="";
  async function load(){
    try{
      const response=await fetch("./xingce-data.json");if(!response.ok)throw Error("HTTP "+response.status);
      const payload=await response.json(),items=payload.questions;
      if(payload.v!==1||!Array.isArray(items)||items.length!==3827)throw Error("题库数据不完整");
      for(const q of items){if(q.xc&&!q.analysis&&q.x){q.analysis=q.x;delete q.x;}}
      const ids=new Set();
      for(const q of items){if(!q.i?.startsWith("XC-")||ids.has(q.i)||QMAP.has(q.i)||q.k!=="c"||!Array.isArray(q.o)||!Number.isInteger(q.a)||q.a<0||q.a>=q.o.length||!q.analysis||!["XP","XC"].includes(q.b))throw Error("题库格式有误");ids.add(q.i);}
      SCOPE_SUBJECTS.set("xingce-politics","行测·政治理论");SCOPE_SUBJECTS.set("xingce-common","行测·常识判断");
      for(const q of items){QS.push(q);ORDER.push(q.i);QMAP.set(q.i,q);SCOPE.set(q.i,{id:q.i,status:"related",subjects:["xingce-"+q.xc],publicKnowledge:true,reason:"成公有道公开题库，保留原站答案及解析"});}
      loaded=true;
    }catch(e){error="行测题库未载入，请联网刷新后重试";console.warn(error,String(e));}
  }
  function explanation(q){
    if(!q.xc)return "";
    const source="https://chenggongyoudao.com/gwy-exam/"+q.xc+".html";
    return `<div class="answer xingce-analysis">${String(q.analysis||q.x||"").split(/\n+/).map(p=>`<p>${esc(p)}</p>`).join("")}<details><summary>题目来源</summary><p>${q.origin?esc(q.origin)+" · ":""}<a href="${source}" target="_blank" rel="noopener noreferrer">成公有道</a> · 保留原站答案与解析，含历史试题。</p></details></div>`;
  }
  return {load,explanation,get loaded(){return loaded;},get error(){return error;}};
})();
