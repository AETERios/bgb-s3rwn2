/* Dedicated five-question practice; ordinary schedules and progress stay separate. */
const WrongDrill=(()=>{
  function shuffled(ids){
    const a=[...new Set(ids)];
    for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
    return a;
  }
  function create(){return {v:1,groups:[],queue:[],seen:{},serial:0,turns:0,reviewedTurn:-1,current:null,round:null};}
  function add(s,ids){
    const g={key:++s.serial,ids:ids.slice(),attempts:0,passed:false};
    s.groups.push(g);s.queue.push(g.key);return g;
  }
  function sync(s,items,fillers=[]){
    const fresh=[];
    for(const x of items){
      if(!(x.id in s.seen))fresh.push(x.id);
      else if(s.seen[x.id]!==x.revision){
        for(const g of s.groups.filter(g=>g.ids.includes(x.id))){
          g.passed=false;
          if((s.current?.group!==g.key||s.current.done)&&!s.queue.includes(g.key))s.queue.unshift(g.key);
        }
      }
      s.seen[x.id]=x.revision;
    }
    // Fresh mistakes enter before older waiting groups; existing group membership stays fixed.
    const previous=s.queue.splice(0);
    for(let i=0;i<fresh.length;i+=5){
      const ids=fresh.slice(i,i+5);
      ids.push(...shuffled(fillers.filter(id=>!fresh.includes(id)&&!ids.includes(id))).slice(0,5-ids.length));
      add(s,ids);
    }
    s.queue.push(...previous);
    return s;
  }
  function pendingIds(s){return [...new Set(s.groups.filter(g=>!g.passed).flatMap(g=>g.ids))];}
  function next(s,reviewIds=[],fallbackIds=[]){
    if(s.current&&!s.current.done)return s.current;
    s.round=null;
    s.queue=s.queue.filter((key,i,a)=>a.indexOf(key)===i&&!s.groups.find(g=>g.key===key)?.passed);
    if(!s.queue.length){s.current=null;return null;}
    const pending=new Set(pendingIds(s)),last=new Set(s.current?.ids||[]);
    const eligible=ids=>shuffled(ids.filter(id=>!pending.has(id)&&!last.has(id)));
    let review=eligible(reviewIds);
    if(s.needsGap||review.length&&review.length<5){
      review.push(...eligible(fallbackIds).filter(id=>!review.includes(id)).slice(0,5-review.length));
    }
    const upcoming=s.groups.find(g=>g.key===s.queue[0]);
    if((s.needsGap||!upcoming.attempts&&s.turns>0&&s.turns%3===0&&s.reviewedTurn!==s.turns)&&review.length){
      s.needsGap=false;s.reviewedTurn=s.turns;
      return s.current={kind:'review',group:null,ids:review.slice(0,5),done:false};
    }
    s.needsGap=false;
    const key=s.queue.shift(),g=s.groups.find(g=>g.key===key);g.attempts++;s.turns++;
    return s.current={kind:'group',group:g.key,ids:g.ids.slice(),done:false};
  }
  function finish(s,results){
    const c=s.current;if(!c||c.done)return;
    c.done=true;c.passed=c.ids.every(id=>results[id]===true);
    if(c.kind==='group'){
      const g=s.groups.find(g=>g.key===c.group);g.passed=c.passed;
      if(!g.passed){
        s.queue.splice(Math.min(1,s.queue.length),0,g.key);
        if(s.queue.length===1)s.needsGap=true;
      }
    }else if(!c.passed){
      // A failed interleaved set becomes a full group too, including its correct answers.
      const g=add(s,c.ids);s.queue.pop();s.queue.splice(Math.min(1,s.queue.length),0,g.key);
    }
  }
  function stats(s){return {passed:s.groups.filter(g=>g.passed).length,total:s.groups.length,pending:s.groups.filter(g=>!g.passed).length};}
  return {create,sync,next,finish,stats,pendingIds,shuffled};
})();
