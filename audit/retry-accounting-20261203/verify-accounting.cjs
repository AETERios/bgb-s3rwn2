const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404).end();return;}res.setHeader('Content-Type',p.endsWith('.js')?'text/javascript':'text/html;charset=utf-8');res.end(fs.readFileSync(p));});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}),errors=[];
 try{
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:430,height:932}}),page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  const open=async()=>{await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');await page.waitForFunction(()=>window.__BGB_TEST__);};await open();
  const checks=await page.evaluate(()=>{
   const api=__BGB_TEST__,S=api.state,id='U-W-J0050',other='U-W-J0140',checks=[];
   const check=(v,label)=>{if(!v)throw Error(label);checks.push(label);};
   const clone=x=>JSON.parse(JSON.stringify(x));
   const setup=()=>{S.cfg.bank='all';S.cfg.scope='all';S.cfg.objectiveOnly=0;S.recs={};S.log={};S.cfg.relearning={};S.cfg.rehearsals={};S.sess=api.newSess([id,other],'day');return S.sess;};
   const total=(key,voidKey)=>retryCount(retryState(id),key,voidKey);
   const correct=()=>total('correctCounts','voidCorrectCounts'),guessed=()=>total('guessCounts','voidGuessCounts');
   const app=r=>({recs:{},cfg:{relearning:{[id]:clone(r)}},log:{},sess:null});
   const realNow=Date.now;let now=realNow();Date.now=()=>now;
   try{
    let s=setup();commitStudyResult(s,id,0,2,true);
    check(correct()===1&&wrongCount(id)===0&&!retryState(id).active,'first normal success is counted without activating reinforcement');
    commitStudyResult(s,id,0,2,true);check(correct()===1&&S.recs[id][2]===1,'re-rendering the same submission cannot double-count success');
    const staleSuccess=app(retryState(id));commitStudyResult(s,id,0,1,true);
    check(correct()===0&&guessed()===1&&wrongCount(id)===0,'changing a correct submission to guessed replaces its outcome');
    let merged=ShiguangProgress.mergeApp(app(retryState(id)),staleSuccess).cfg.relearning[id];
    check(retryCount(merged,'correctCounts','voidCorrectCounts')===0&&retryCount(merged,'guessCounts','voidGuessCounts')===1,'stale sync cannot resurrect an honestly-correct grade revised to guessed');

    s=setup();commitStudyResult(s,id,0,2,true);delete S.cfg.relearning[id];s.pendingAnswer.afterRetry=null;s.pendingAnswer.before.retry=null;
    commitStudyResult(s,id,0,1,true);
    ShiguangProgress.validate({format:'shiguang-progress',version:2,app:app(retryState(id)),desktop:null});
    check(guessed()===1&&wrongCount(id)===0,'a submitted r55 normal-success card can be revised after upgrading without corrupting sync');

    s=setup();commitStudyResult(s,id,0,0,false);const staleWrong=app(retryState(id));
    commitStudyResult(s,id,0,1,true);const revised=app(retryState(id));
    check(wrongCount(id)===0&&guessed()===1,'wrong-to-guessed revision cancels one mistake');
    for(const [a,b] of [[revised,staleWrong],[staleWrong,revised]]){
     merged=ShiguangProgress.mergeApp(a,b);const r=merged.cfg.relearning[id];
     check(retryCount(r,'counts','voidCounts')===0&&r.lastGrade===1,'wrong-to-guessed cancellation survives sync in both directions');
     check(JSON.stringify(ShiguangProgress.mergeApp(merged,staleWrong))===JSON.stringify(merged),'repeated stale sync is idempotent after revision');
    }
    const at=retryState(id).next;now=at;recordRetryAttempt(id,2,true);now=retryState(id).next;recordRetryAttempt(id,2,true);
    const later=app(retryState(id));merged=ShiguangProgress.mergeApp(later,staleWrong).cfg.relearning[id];
    check(merged.step===2&&merged.lastGrade===2,'stale canceled mistake cannot reset subsequent spaced progress');

    s=setup();commitStudyResult(s,id,0,0,false);const giveup=app(retryState(id));commitStudyResult(s,id,0,2,true);
    merged=ShiguangProgress.mergeApp(app(retryState(id)),giveup).cfg.relearning[id];
    check(wrongCount(id)===0&&correct()===1&&!retryState(id).active,'accepting a cloze corrects one attempt without leaving an artificial reinforcement cycle');
    check(!merged.active&&retryCount(merged,'counts','voidCounts')===0&&merged.lastGrade===2,'cloud sync cannot reactivate a canceled cloze mistake');
    check(retryCount({counts:{pc:3},voidCounts:{phone:1}},'counts','voidCounts')===3,'one device cancellation can never subtract another device mistakes');
    const ranked=clone(retryState(id));ranked.counts={phone:4};ranked.voidCounts={phone:4};ranked.active=true;
    S.cfg.relearning[id]=ranked;S.cfg.relearning[other]={...clone(ranked),counts:{pc:2},voidCounts:{}};
    check(retryPriority(other,id)<0,'canceled mistakes no longer inflate daily retry priority');
    check(retryGaps(id)[0]===20*60000,'canceled mistakes cannot shorten a retry interval');
    delete S.cfg.relearning[other];

    s=setup();S.recs[id]=[today()+1,0,10,4,0,Math.floor(now/60000)];
    check(wrongCount(id)===4,'legacy lifetime mistakes remain intact');
    recordRetryAttempt(id,0,false);check(wrongCount(id)===5,'new mistake adds to the protected legacy baseline');
    const firstDue=retryState(id).next;recordRetryAttempt(id,2,true);
    check(correct()===1&&retryState(id).step===0&&retryState(id).next===firstDue,'early success counts but cannot shorten the agreed interval');
    check(retryStatusHTML(id).includes('到期答对进度 0/5')&&retryStatusHTML(id).includes('答对 1 次'),'UI separates total successes from eligible progress');
    const states=[];
    for(let i=0;i<5;i++){now=retryState(id).next;recordRetryAttempt(id,2,true);states.push(clone(retryState(id)));}
    check(states[0].step===1&&states[1].step===2,'first two spaced successes advance the two preparatory stages');
    check(states[2].streak===1&&states[3].streak===2&&states[4].streak===3,'three final-hour successes are recorded separately');
    check(states.every((r,i)=>!i||r.at-states[i-1].at>=(i===1?20:60)*60000),'later successes cannot skip their configured spacing');
    check(!retryState(id).active&&correct()===6&&wrongCount(id)===5,'graduation retains history and all successes while disabling reinforcement');
    now+=7*86400000;check(!retryReady(id),'lifetime mistakes alone never reactivate a graduated question');
    s.queue=[other+'|0'];s.pos=0;s.ans=3;refreshRetryQueue(s);
    check(!s.queue.some(e=>qId(e)===id),'daily queue cannot reinsert a graduated question solely for its old mistakes');
    check(retryStatusHTML(id).includes('按正常计划复习'),'graduation UI explains that lifetime errors no longer trigger reinforcement');
    const graduated=app(retryState(id));recordRetryAttempt(id,0,false);
    check(retryState(id).active&&retryState(id).step===0&&wrongCount(id)===6&&correct()===6,'a genuine later failure starts a new cycle without deleting prior successes');

    const raw=clone(graduated.cfg.relearning[id]);raw.counts.offline=2;raw.at-=1;raw.lastGrade=0;
    merged=ShiguangProgress.mergeApp(graduated,app(raw)).cfg.relearning[id];
    check(merged.active&&merged.step===0&&merged.streak===0,'a genuine unseen offline mistake still invalidates graduation');
    const phone=clone(graduated.cfg.relearning[id]),pc=clone(phone);phone.correctCounts={phone:4};pc.correctCounts={pc:7};phone.guessCounts={phone:1};pc.guessCounts={pc:2};
    const a=ShiguangProgress.mergeApp(app(phone),app(pc)),b=ShiguangProgress.mergeApp(app(pc),app(phone));
    check(retryCount(a.cfg.relearning[id],'correctCounts','voidCorrectCounts')===11,'offline successes on different devices are added');
    check(retryCount(a.cfg.relearning[id],'guessCounts','voidGuessCounts')===3,'offline guesses stay separate from successes');
    check(['counts','correctCounts','guessCounts','voidCounts','voidCorrectCounts','voidGuessCounts'].every(key=>Object.keys({...a.cfg.relearning[id][key],...b.cfg.relearning[id][key]}).every(device=>(a.cfg.relearning[id][key]?.[device]||0)===(b.cfg.relearning[id][key]?.[device]||0))),'counter merge is direction independent');
    check(JSON.stringify(ShiguangProgress.mergeApp(a,app(pc)))===JSON.stringify(a),'offline success merge is idempotent');
    ShiguangProgress.validate({format:'shiguang-progress',version:2,app:a,desktop:null});check(true,'export/import accepts all new counter fields');
    for(const key of ['correctCounts','guessCounts','voidCounts','voidCorrectCounts','voidGuessCounts']){
     const bad=clone(a);bad.cfg.relearning[id][key]={broken:-1};let rejected=false;
     try{ShiguangProgress.validate({format:'shiguang-progress',version:2,app:bad,desktop:null});}catch(e){rejected=true;}
     check(rejected,'import rejects invalid '+key);
    }
   }finally{Date.now=realNow;}
   const s=setup();api.ui.mode='day';api.enterStudy();return checks;
  });
  const q=await page.evaluate(()=>__BGB_TEST__.QMAP.get('U-W-J0050'));
  await page.locator('[data-judge="'+q.a+'"]').click();
  let result=await page.evaluate(()=>({count:retryCount(retryState('U-W-J0050'),'correctCounts','voidCorrectCounts'),text:document.querySelector('.retry-status')?.textContent}));
  assert.equal(result.count,1);assert(result.text?.includes('答对 1 次'));checks.push('real daily-study submission immediately displays one success');
  await open();await page.evaluate(()=>__BGB_TEST__.startDay());
  result=await page.evaluate(()=>retryCount(retryState('U-W-J0050'),'correctCounts','voidCorrectCounts'));assert.equal(result,1);checks.push('success count survives reload and restoring the submitted card');
  await page.locator('[data-next="2"]').click();assert.equal(await page.evaluate(()=>retryCount(retryState('U-W-J0050'),'correctCounts','voidCorrectCounts')),1);checks.push('Next after reload never adds a second success');
  assert.equal(errors.length,0);checks.push('no browser runtime errors');
  fs.writeFileSync(path.join(__dirname,'accounting-verification.json'),JSON.stringify({release:'r56',checks:checks.length,passed:checks,errors},null,2));console.log(JSON.stringify({checks:checks.length,errors}));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
