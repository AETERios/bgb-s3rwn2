/* Dedicated practice: fixed membership, varied recall, independent review dates. */
const WrongDrill=(()=>{
  const gaps=[10*60e3,864e5,3*864e5,7*864e5,14*864e5,30*864e5];
  function shuffled(ids){
    const a=[...new Set(ids)];
    for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
    return a;
  }
  function create(){return {v:2,groups:[],queue:[],seen:{},serial:0,turns:0,completed:0,current:null,round:null,recent:[]};}
  function prepare(s,now=Date.now()){
    s.completed??=s.turns||0;s.recent??=[];s.v=2;
    for(const g of s.groups){
      if(g.held)continue;
      // Migrate passed sets without erasing the earlier pass.
      if(g.passed&&!g.dueAt){g.stage=1;g.dueAt=now+gaps[0];}
      if(g.passed&&g.dueAt<=now){g.passed=false;g.available=0;if(!s.queue.includes(g.key))s.queue.push(g.key);}
    }
    const groups=new Map(s.groups.map(g=>[g.key,g]));
    const active=s.current&&!s.current.done?s.current.group:null;
    s.queue=[...new Set([...s.queue,...s.groups.filter(g=>!g.passed&&!g.held).map(g=>g.key)])]
      .filter(key=>key!==active&&groups.has(key)&&!groups.get(key).passed&&!groups.get(key).held);
  }
  function add(s,ids){
    const g={key:++s.serial,ids:ids.slice(),attempts:0,passed:false,stage:0,available:0};
    s.groups.push(g);s.queue.push(g.key);return g;
  }
  function sync(s,items,fillers=[],now=Date.now()){
    const eligible=new Set(items.map(x=>x.id));
    for(const g of s.groups)if(g.held&&g.ids.some(id=>eligible.has(id))){g.held=false;g.available=0;}
    prepare(s,now);
    const fresh=[];
    for(const x of items){
      if(!(x.id in s.seen))fresh.push(x.id);
      else if(s.seen[x.id]!==x.revision){
        for(const g of s.groups.filter(g=>g.ids.includes(x.id))){
          g.passed=false;g.stage=0;g.dueAt=0;g.available=0;
          if((s.current?.group!==g.key||s.current.done)&&!s.queue.includes(g.key))s.queue.unshift(g.key);
        }
      }
      s.seen[x.id]=x.revision;
    }
    // Fresh mistakes enter before older waiting groups; existing group membership stays fixed.
    const previous=s.queue.splice(0),freshSet=new Set(fresh);
    for(let i=0;i<fresh.length;i+=5){
      const ids=fresh.slice(i,i+5);
      if(ids.length<5)ids.push(...shuffled(fillers.filter(id=>!freshSet.has(id))).slice(0,5-ids.length));
      add(s,ids);
    }
    s.queue.push(...previous);
    return s;
  }
  function pendingIds(s){return [...new Set(s.groups.filter(g=>!g.passed&&!g.held).flatMap(g=>g.ids))];}
  function next(s,reviewIds=[],fallbackIds=[],now=Date.now()){
    prepare(s,now);
    if(s.current&&!s.current.done)return s.current;
    s.round=null;
    if(!s.queue.length){s.current=null;return null;}
    const byKey=new Map(s.groups.map(g=>[g.key,g]));
    const groups=s.queue.map(key=>byKey.get(key));
    const ready=groups.filter(g=>(g.available||0)<=s.completed);
    const retries=ready.filter(g=>g.attempts>0);
    // Alternate coverage with retries. Neither a retry nor the queue's front
    // may monopolize selection while other groups still need practice.
    const lane=retries.length&&s.lastLane!=='retry'?'retry':'coverage';
    const candidates=lane==='retry'?retries:ready;
    const least=Math.min(...candidates.map(g=>lane==='retry'?(g.lastCompleted||0):(g.attempts||0)));
    const pool=candidates.filter(g=>(lane==='retry'?(g.lastCompleted||0):(g.attempts||0))===least);
    const pending=new Set(pendingIds(s)),last=new Set(s.current?.ids||[]),recent=new Set(s.recent.flat());
    const eligible=ids=>shuffled(ids.filter(id=>!pending.has(id)&&!last.has(id)));
    const prioritize=ids=>[...ids.filter(id=>!recent.has(id)),...ids.filter(id=>recent.has(id))];
    let review=prioritize(eligible(reviewIds));
    const gap=!ready.length;
    if(gap||review.length&&review.length<5){
      const used=new Set(review);review.push(...prioritize(eligible(fallbackIds)).filter(id=>!used.has(id)).slice(0,Math.max(0,5-review.length)));
    }
    if((gap||s.completed>=(s.reviewAfter??3))&&review.length>=5){
      s.reviewAfter=s.completed+3+Math.floor(Math.random()*3);
      return s.current={kind:'review',group:null,ids:review.slice(0,5),done:false};
    }
    // A bank with no alternative questions must still remain usable.
    const chosen=pool.length?pool:groups.slice().sort((a,b)=>(a.available||0)-(b.available||0)).slice(0,1);
    const g=chosen[Math.floor(Math.random()*chosen.length)];
    s.lastLane=lane;
    s.queue.splice(s.queue.indexOf(g.key),1);g.attempts++;s.turns++;
    const ids=shuffled(g.ids);
    if(ids.length>1&&g.lastOrder?.every((id,i)=>ids[i]===id))ids.push(ids.shift());
    g.lastOrder=ids.slice();
    return s.current={kind:'group',group:g.key,ids,done:false};
  }
  function finish(s,results,now=Date.now()){
    const c=s.current;if(!c||c.done)return;
    const judged=c.ids.filter(id=>results[id]!==null);
    c.skipped=c.ids.length-judged.length;
    c.done=true;c.passed=judged.length>0&&judged.every(id=>results[id]===true);s.completed=(s.completed||0)+1;
    s.recent=[...(s.recent||[]),c.ids.slice()].slice(-3);
    let g;
    if(c.kind==='group')g=s.groups.find(g=>g.key===c.group);
    else if(!c.passed)g=add(s,c.ids);
    if(!g)return;
      g.held=!judged.length;
      if(g.held)return;
    g.lastCompleted=s.completed;
    g.passed=c.passed;
    if(g.passed){g.stage=(g.stage||0)+1;g.dueAt=now+gaps[Math.min(g.stage-1,gaps.length-1)];}
    else{
      g.stage=0;g.dueAt=0;g.available=s.completed+2+Math.floor(Math.random()*3);
      if(!s.queue.includes(g.key))s.queue.push(g.key);
    }
  }
  function stats(s){const groups=s.groups.filter(g=>!g.held);return {passed:groups.filter(g=>g.passed).length,total:groups.length,pending:groups.filter(g=>!g.passed).length,nextDue:Math.min(...groups.filter(g=>g.passed&&g.dueAt).map(g=>g.dueAt))};}
  return {create,sync,next,finish,stats,pendingIds,shuffled};
})();
