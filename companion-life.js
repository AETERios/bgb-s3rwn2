/* Persistent, additive companion life. Study records and reward accounting stay in LearningHub. */
const CompanionLife=(()=>{
  const ANIMALS={fox:{name:"小狐狸",body:"#ca9674",light:"#fff0da"},cat:{name:"小猫",body:"#a7aca3",light:"#f6eedf"},rabbit:{name:"小兔",body:"#e1cdbd",light:"#fff7ed"},bear:{name:"小熊",body:"#ae8c72",light:"#efddc4"}};
  const NEEDS={warm:["暖一暖","蛋壳有点凉，想要一点温暖。"],turn:["轻轻翻身","里面动了一下，帮它换个姿势吧。"],listen:["陪一会儿","它安静地等着，想听听你的声音。"]};
  const MOODS={curious:"正好奇地四处张望。",playful:"精神满满，想和你玩一会儿。",sleepy:"打了个小哈欠，想歇一歇。",hungry:"摸摸小肚子，想吃一点东西。"};
  const pick=xs=>xs[Math.min(xs.length-1,Math.floor(Math.random()*xs.length))];
  const nextEvent=now=>now+(20+Math.floor(Math.random()*41))*60000;
  const stage=p=>!p.species?"孵化中":p.xp>=20?"成年":p.xp>=8?"少年":"幼年";
  function model(st,now=Date.now()){
    let changed=false;
    if(!st.pet){
      const old=Math.max(0,Number(st.fed)||0);
      st.pet={v:1,createdAt:now,species:null,incubation:Math.min(3,old),xp:old,careCount:old,need:pick(Object.keys(NEEDS)),mood:"curious",sick:false,recovery:0,readyAt:0,eventAt:nextEvent(now),bornAt:0,message:""};changed=true;
    }
    const p=st.pet;
    if(now>=p.eventAt){
      if(!p.species){p.need=pick(Object.keys(NEEDS));p.message="";}
      else if(!p.sick){
        if(Math.random()<.12){p.sick=true;p.recovery=0;p.message="有点不舒服，今天需要你温柔照顾。";}
        else {p.mood=pick(Object.keys(MOODS));p.message="";}
      }
      p.eventAt=nextEvent(now);changed=true;
    }
    if(changed)markCfg();
    return p;
  }
  function portrait(st){
    const p=model(st),label=!p.species?"等待孵化的蛋":ANIMALS[p.species].name+"，"+stage(p)+(p.sick?"，身体不适":""),base='<ellipse cx="120" cy="179" rx="59" ry="8" fill="currentColor" opacity=".07"/>';
    if(!p.species)return `<svg class="hub-pet hub-egg" viewBox="0 0 240 200" role="img" aria-label="${label}">${base}<path d="M67 139C58 108 89 33 120 29C151 33 182 108 173 139C162 186 78 186 67 139Z" fill="#e9dbc0" stroke="#b7a27a" stroke-width="2"/><path d="M91 68Q105 45 120 43" fill="none" stroke="#fff9ec" stroke-width="8" stroke-linecap="round"/><ellipse cx="98" cy="109" rx="8" ry="11" fill="#c4b591" opacity=".6"/><ellipse cx="145" cy="136" rx="12" ry="8" fill="#c4b591" opacity=".5"/>${p.incubation>=3?'<path d="M116 84l-9 16 15 10-9 14 17 10" fill="none" stroke="#9d8965" stroke-width="2.5" stroke-linejoin="round"/>':""}<path d="M67 165Q119 190 173 165" fill="none" stroke="#a1ad8b" stroke-width="6" stroke-linecap="round"/></svg>`;
    const a=ANIMALS[p.species],grown=p.xp>=8,ears=p.species==="rabbit"?`<ellipse cx="88" cy="49" rx="15" ry="38" fill="${a.body}"/><ellipse cx="151" cy="49" rx="15" ry="38" fill="${a.body}"/><path d="M88 24v41m63-41v41" stroke="#c89c94" stroke-width="9" stroke-linecap="round"/>`:p.species==="bear"?`<circle cx="70" cy="64" r="24" fill="${a.body}"/><circle cx="170" cy="64" r="24" fill="${a.body}"/><circle cx="70" cy="64" r="13" fill="${a.light}"/><circle cx="170" cy="64" r="13" fill="${a.light}"/>`:`<path d="M64 89L61 27L107 58M133 58L179 27L176 89" fill="${a.body}"/><path d="M72 64l-2-20 25 20m50 0 25-20-2 22" fill="#a77c72"/>`;
    const eyes=p.sick?'<path d="M88 98l12 7-12 7m64-14-12 7 12 7"/>':p.mood==="sleepy"?'<path d="M85 104h16m38 0h16"/>':'<path d="M86 105q8-8 16 0m36 0q8-8 16 0"/>';
    return `<svg class="hub-pet ${p.sick?"hub-pet-unwell":""}" viewBox="0 0 240 200" role="img" aria-label="${label}">${base}<g transform="${grown?"translate(-6,-9) scale(1.05)":"translate(10,17) scale(.92)"}">${p.species==="fox"?`<path d="M157 153Q213 181 210 113Q184 137 163 128" fill="${a.body}"/><path d="M190 148Q213 142 210 113l-21 17" fill="${a.light}"/>`:""}<path d="M82 132Q68 177 99 178h42q32-1 17-46" fill="${a.body}"/><ellipse cx="120" cy="151" rx="24" ry="24" fill="${a.light}"/>${ears}<path d="M65 88Q66 55 120 54Q174 55 175 88Q190 144 139 153Q120 160 101 153Q51 144 65 88Z" fill="${a.body}"/><path d="M72 115Q93 107 120 130Q147 107 168 115Q164 145 120 150Q76 145 72 115Z" fill="${a.light}"/><g stroke="#493f38" stroke-width="3.5" stroke-linecap="round" fill="none">${eyes}<path d="M120 125v10m-8-1q8 8 16 0"/></g><path d="M113 122q7-4 14 0l-7 7Z" fill="#493f38"/>${p.species==="cat"?'<path d="M67 116l-19-5m21 15-22 4m126-14 19-5m-21 15 22 4" stroke="#685e54" stroke-width="2" stroke-linecap="round"/>':""}${grown?'<path d="M96 153l24 9 24-9v13l-24-4-24 4z" fill="#6d8370"/>':""}${p.xp>=20?'<path d="M127 164v16l12-3-5-17" fill="#6d8370"/>':""}${p.sick?'<path d="M154 71q11-12 11-20q-15 10-11 20" fill="#8fa8ad"/>':""}</g></svg>`;
  }
  function view(st,m){
    const p=model(st),egg=!p.species,title=egg?"未知的蛋":ANIMALS[p.species].name,progress=egg?p.incubation:p.xp>=20?20:p.xp>=8?p.xp-8:p.xp,max=egg?6:p.xp>=20?20:p.xp>=8?12:8;
    const waiting=p.readyAt>Date.now(),hint=p.message||(egg?NEEDS[p.need][1]:p.sick?"有点不舒服，需要照顾。":MOODS[p.mood]);
    const actions=egg?`<button class="btn primary" data-hub-care="${p.need}" ${waiting?"disabled":""}>${NEEDS[p.need][0]}</button>`:p.sick?`<button class="btn primary" data-hub-care="care" ${waiting?"disabled":""}>照顾它${p.recovery?" · 1/2":""}</button>`:`<button class="btn primary" data-hub-care="feed" ${waiting||!m.food?"disabled":""}>喂一份</button><button class="btn" data-hub-care="play" ${waiting?"disabled":""}>一起玩</button><button class="btn" data-hub-care="rest" ${waiting?"disabled":""}>陪它休息</button>`;
    return `<section class="sheet hub-companion"><div class="hub-pet-stage">${portrait(st)}<div class="hub-pet-name"><h2>${title}</h2><span>${stage(p)}${p.sick?" · 身体不适":""}</span></div></div><p class="hub-pet-event" role="status">${hint}</p><div class="hub-care-actions">${actions}</div><div class="hub-row hub-pet-resources"><span>食物 <strong data-hub-food>${m.food}</strong> 份</span><small class="muted" data-hub-care-status>${waiting?"歇一小会儿，再来陪它":""}</small></div><div class="hub-growth" role="progressbar" aria-label="${egg?"孵化进度":"伙伴成长"}" aria-valuenow="${progress}" aria-valuemin="0" aria-valuemax="${max}"><i style="width:${Math.min(100,progress/max*100)}%"></i></div><small class="muted">${egg?`孵化 ${p.incubation} / 6`:`${stage(p)} · 已照顾 ${p.careCount} 次`}</small></section>`;
  }
  function act(st,m,action,now=Date.now()){
    const p=model(st,now),egg=!p.species;
    if(now<p.readyAt)return {ok:false,message:"让它歇一小会儿吧"};
    if(egg&&action!==p.need||!egg&&p.sick&&action!=="care"||!egg&&!p.sick&&!["feed","play","rest"].includes(action))return {ok:false,message:"它现在需要另一种照顾"};
    if(action==="feed"&&m.food<1)return {ok:false,message:"先做一小轮题，攒一点食物吧"};
    p.careCount++;p.readyAt=now+60000;p.eventAt=nextEvent(now);
    let animation="hub-fed";
    if(egg){
      p.incubation++;
      if(p.incubation>=6){p.species=pick(Object.keys(ANIMALS));p.bornAt=now;p.mood="curious";p.message=`蛋壳裂开了，是${ANIMALS[p.species].name}！`;animation="hub-hatched";}
      else {p.need=pick(Object.keys(NEEDS).filter(k=>k!==action));p.message=p.incubation>=3?"听见了轻轻的啄壳声，快见面啦。":"蛋轻轻晃了晃，里面的小家伙回应了你。";}
    }else if(p.sick){
      p.recovery++;p.xp++;
      if(p.recovery>=2){p.sick=false;p.recovery=0;p.mood="curious";p.message="精神好起来了，又想和你一起玩啦。";}
      else p.message="舒服了一点，休息后再来看看它吧。";
    }else{
      const oldStage=stage(p);p.xp+=Math.random()<.25?2:1;
      if(action==="feed"){st.fed++;p.mood=pick(["curious","sleepy"]);p.message=pick(["吃得很满足，轻轻蹭了蹭你的手。","把最后一点也吃光了，开心地摇了摇身子。"]);}
      if(action==="play"){p.mood="playful";p.message=pick(["追着一片小叶子跑了好几圈。","把小球推给你，等你再抛一次。","打了个滚，又蹦蹦跳跳地跑回来。"]);animation="hub-playing";}
      if(action==="rest"){p.mood="sleepy";p.message=pick(["在你身边蜷成一小团，安静睡着了。","伸了个懒腰，靠着你慢慢打起盹。"]);}
      if(stage(p)!==oldStage)p.message+=" 它又长大了一点！";
    }
    markCfg();return {ok:true,animation,message:p.message};
  }
  function mount(st){
    const p=st.pet;if(!p||Date.now()<p.readyAt)return;
    document.querySelectorAll('[data-hub-care]').forEach(b=>{if(b.dataset.hubCare!=="feed"||LearningHub.metrics().food>0)b.disabled=false;});
    const el=document.querySelector('[data-hub-care-status]');if(el)el.textContent="";
  }
  return {model,portrait,view,act,mount};
})();
