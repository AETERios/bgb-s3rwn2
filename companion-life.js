/* Additive companion state. Only active study earns care; opening this page never does. */
const CompanionLife=(()=>{
  const STEP=15*60,HATCH=12,DAYS=3;
  const ANIMALS={fox:{name:"小狐狸",cell:1},cat:{name:"小猫",cell:2},rabbit:{name:"小兔",cell:3},bear:{name:"小熊",cell:4}};
  const NEEDS={warm:["暖一暖","蛋壳有点凉，想要一点温暖。"],turn:["轻轻翻身","里面动了一下，帮它换个姿势吧。"],listen:["陪一会儿","安静陪着，听见里面轻轻的心跳。"]};
  const MOODS={curious:"竖起耳朵，等你讲今天的小故事。",playful:"带着小球来找你，想一起玩。",sleepy:"打了个小哈欠，想在你身边歇歇。",hungry:"小肚子咕噜了一声，想吃点东西。"};
  const pick=xs=>xs[Math.min(xs.length-1,Math.floor(Math.random()*xs.length))];
  const nextEvent=now=>now+(180+Math.floor(Math.random()*181))*60000;
  const studyDays=p=>Object.values(p.bond.days).filter(s=>s>=STEP).length;
  const stage=p=>!p.species?"孵化中":p.bond.stageFloor===2||p.xp>=36&&studyDays(p)>=21?"成年":p.bond.stageFloor>=1||p.xp>=12&&studyDays(p)>=7?"少年":"幼年";
  function model(st,now=Date.now()){
    let changed=false;
    if(!st.pet){
      const old=Math.max(0,Number(st.fed)||0);
      st.pet={v:2,createdAt:now,species:null,incubation:Math.min(3,old),xp:old,careCount:old,need:pick(Object.keys(NEEDS)),mood:"curious",sick:false,recovery:0,readyAt:0,eventAt:nextEvent(now),bornAt:0,message:""};changed=true;
    }
    const p=st.pet;
    if(!p.bond){
      // Start once; preserve the historical study ledger and existing growth stage.
      p.bond={v:1,startedAt:now,seconds:0,spent:0,days:{},stageFloor:p.species?(p.xp>=20?2:p.xp>=8?1:0):0};
      p.v=2;p.readyAt=0;p.eventAt=nextEvent(now);changed=true;
    }
    if(!NEEDS[p.need]){p.need="warm";changed=true;}
    if(!MOODS[p.mood]){p.mood="curious";changed=true;}
    if(now>=p.eventAt){
      if(!p.species){p.need=pick(Object.keys(NEEDS));p.message="";}
      else if(!p.sick){
        if(Math.random()<.08){p.sick=true;p.recovery=0;p.message="有一点不舒服，想让你陪着照顾。";}
        else {p.mood=pick(Object.keys(MOODS));p.message="";}
      }
      p.eventAt=nextEvent(now);changed=true;
    }
    if(changed)markCfg();
    return p;
  }
  function recordStudy(st,seconds,date,now=Date.now()){
    if(!Number.isFinite(seconds)||seconds<=0)return;
    const p=model(st,now),b=p.bond;
    b.seconds+=seconds;b.days[date]=(b.days[date]||0)+seconds;
  }
  function opportunities(p){return Math.max(0,Math.floor(p.bond.seconds/STEP)-p.bond.spent);}
  function canHatch(p){return p.incubation>=HATCH&&studyDays(p)>=DAYS;}
  function hatch(p,now){p.species=pick(Object.keys(ANIMALS));p.bornAt=now;p.xp=0;p.mood="curious";p.message=`蛋壳轻轻裂开，是${ANIMALS[p.species].name}。以后一起长大吧。`;}
  function portrait(st){
    const p=model(st),cell=p.species?ANIMALS[p.species].cell:p.incubation>=8?5:0,label=p.species?ANIMALS[p.species].name+"，"+stage(p)+(p.sick?"，身体不适":""):"叶子小窝里的蛋";
    return `<div class="hub-pet ${p.species?"hub-animal":"hub-egg"} ${p.sick?"hub-pet-unwell":""}" data-pet-stage="${stage(p)}" data-pet-mood="${p.mood}" role="img" aria-label="${label}"><span class="hub-pet-art" style="--pet-x:${cell%3*50}%;--pet-y:${Math.floor(cell/3)*100}%"></span></div>`;
  }
  const icons={warm:'<path d="M8 15c-3-3 3-4 0-8m5 8c-3-3 3-4 0-8m5 8c-3-3 3-4 0-8M5 19h15"/>',turn:'<path d="M7 7a7 7 0 1 1-2 9M3 7h5v5"/>',listen:'<path d="M7 12a5 5 0 0 1 10 0c0 4-4 3-4 6a2 2 0 0 1-4 0m1-6a2 2 0 0 1 4 0"/>',feed:'<path d="M4 13h16c-1 5-3 7-8 7s-7-2-8-7Zm5-4c-2-3 1-3 0-6m6 6c-2-3 1-3 0-6"/>',play:'<circle cx="12" cy="12" r="8"/><path d="m9 5 6 3-1 7-7 1-3-5m10 4 4 3"/>',rest:'<path d="M18 5A8 8 0 1 0 21 16 8 8 0 0 1 18 5Z"/>',care:'<path d="M12 20S3 15 3 9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6-9 11-9 11Z"/>'};
  function view(st,m){
    const p=model(st),egg=!p.species,n=opportunities(p),days=studyDays(p),waiting=p.readyAt>Date.now(),done=egg&&p.incubation>=HATCH;
    const title=egg?"等一场小小的相遇":ANIMALS[p.species].name+"的小窝",hint=p.message||(egg?NEEDS[p.need][1]:p.sick?"有点不舒服，需要温柔照顾。":MOODS[p.mood]);
    const actions=egg?[[p.need,NEEDS[p.need][0]]]:p.sick?[["care","照顾它"]]:[["feed","喂食"],["play","玩耍"],["rest","休息"]];
    const buttons=actions.map(([k,t])=>`<button class="hub-care-button" data-hub-care="${k}" ${waiting||!n||done&&days<DAYS||k==="feed"&&!m.food?"disabled":""}><svg viewBox="0 0 24 24" aria-hidden="true">${icons[k]}</svg><span>${t}</span></button>`).join("");
    const next=Math.ceil((STEP-p.bond.seconds%STEP)/60),progress=egg?Math.min(HATCH,p.incubation):Math.min(36,p.xp),max=egg?HATCH:36;
    const status=done&&days<DAYS?`再坚持 ${DAYS-days} 个学习日，等它准备好`:`再学 ${next} 分钟，获得下次照顾`;
    return `<section class="hub-companion hub-nest"><div class="hub-nest-heading"><span>${egg?"我们的第一颗蛋":stage(p)+" · 陪伴中"}</span><span class="hub-care-balance">照顾机会 <strong data-hub-chances>${n}</strong></span></div><div class="hub-pet-scene"><div class="hub-meadow" aria-hidden="true"></div>${portrait(st)}<span class="hub-scene-prop" aria-hidden="true">${p.sick?"♡":p.mood==="sleepy"&&p.species?"z Z":""}</span></div><h2>${title}</h2><p class="hub-pet-event" role="status">${hint}</p><div class="hub-care-actions">${buttons}</div><p class="hub-opportunity-hint" data-hub-care-status>${waiting?"刚刚陪过它，让它歇一小会儿":status}</p><div class="hub-bond-footer"><div class="hub-bond-progress" role="progressbar" aria-label="${egg?"孵化进度":"伙伴成长"}" aria-valuenow="${progress}" aria-valuemin="0" aria-valuemax="${max}">${Array.from({length:12},(_,i)=>`<i class="${progress/max*12>i?"filled":""}"></i>`).join("")}</div><div class="hub-bond-caption"><span>${egg?`照顾 ${Math.min(HATCH,p.incubation)} / ${HATCH} · 学习日 ${Math.min(DAYS,days)} / ${DAYS}`:`${stage(p)} · 已照顾 ${p.careCount} 次`}</span><span>食物 <b data-hub-food>${m.food}</b></span></div></div></section>`;
  }
  function act(st,m,action,now=Date.now()){
    const p=model(st,now),egg=!p.species;
    if(now<p.readyAt)return {ok:false,message:"让它歇一小会儿吧"};
    if(!opportunities(p))return {ok:false,message:"每学习 15 分钟，可以照顾一次"};
    if(egg&&p.incubation>=HATCH&&studyDays(p)<DAYS)return {ok:false,message:"小家伙还需要几天，继续一起学习吧"};
    if(egg&&action!==p.need||!egg&&p.sick&&action!=="care"||!egg&&!p.sick&&!["feed","play","rest"].includes(action))return {ok:false,message:"它现在需要另一种照顾"};
    if(action==="feed"&&m.food<1)return {ok:false,message:"先做一小轮题，攒一点食物吧"};
    p.bond.spent++;p.careCount++;p.readyAt=now+60000;p.eventAt=nextEvent(now);
    let animation=action==="rest"?"hub-resting":action==="turn"?"hub-turning":"hub-fed";
    if(egg){
      p.incubation++;
      if(canHatch(p)){hatch(p,now);animation="hub-hatched";}
      else {p.need=pick(Object.keys(NEEDS).filter(k=>k!==action));p.message=p.incubation>=8?"蛋壳有了细细的纹路，它在慢慢准备见你。":"蛋轻轻动了一下，记住了你的温度。";}
    }else if(p.sick){
      p.recovery++;p.xp++;
      if(p.recovery>=2){p.sick=false;p.recovery=0;p.mood="curious";p.message="精神好起来了，又想和你一起玩啦。";}
      else p.message="舒服了一点，休息后再来陪它吧。";
    }else{
      const oldStage=stage(p);p.xp++;
      if(action==="feed"){st.fed++;p.mood="curious";p.message=pick(["吃饱后，轻轻蹭了蹭你的手。","把最后一点也吃光了，满足地眯起眼睛。"]);}
      if(action==="play"){p.mood="playful";p.message=pick(["追着小球跑了一圈，又把球推回你脚边。","扑住了一片小叶子，得意地回头看你。"]);animation="hub-playing";}
      if(action==="rest"){p.mood="sleepy";p.message="在你身边蜷成一小团，安静睡着了。";}
      if(stage(p)!==oldStage)p.message+=" 它又长大了一点。";
    }
    markCfg();return {ok:true,animation,message:p.message};
  }
  function mount(st){
    const p=st.pet;if(!p)return;
    const n=opportunities(p),waiting=Date.now()<p.readyAt,days=studyDays(p);
    document.querySelectorAll('[data-hub-care]').forEach(b=>{b.disabled=waiting||!n||!p.species&&p.incubation>=HATCH&&days<DAYS||b.dataset.hubCare==="feed"&&LearningHub.metrics().food<1;});
    const el=document.querySelector('[data-hub-care-status]');
    if(el&&!waiting)el.textContent=!p.species&&p.incubation>=HATCH&&days<DAYS?`再坚持 ${DAYS-days} 个学习日，等它准备好`:`再学 ${Math.ceil((STEP-p.bond.seconds%STEP)/60)} 分钟，获得下次照顾`;
  }
  // A ready egg hatches on the third earned study day without spending another chance.
  function settle(st,now=Date.now()){
    const p=model(st,now);if(!p.species&&canHatch(p)){hatch(p,now);markCfg();return true;}return false;
  }
  return {model,portrait,view,act,mount,recordStudy,opportunities,settle};
})();
