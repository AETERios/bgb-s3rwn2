const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict'),cp=require('child_process'),os=require('os');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const baseline=cp.execFileSync('git',['show','66952d9:index.html'],{cwd:root,maxBuffer:40e6}).toString('utf8');
const scripts=s=>[...s.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
const datasets=s=>Object.fromEntries(scripts(s).filter(m=>/id="[^"]+-data"/.test(m[1])).map(m=>[m[1].match(/id="([^"]+)"/)[1],JSON.parse(m[2])]));
const actual=datasets(html),original=datasets(baseline);
for(const key of new Set([...Object.keys(actual),...Object.keys(original)]))assert(JSON.stringify(actual[key])===JSON.stringify(original[key]),'embedded dataset changed: '+key);
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'shiguang-r55-'));
for(const [i,m] of scripts(html).entries())if(!/application\/json|\bsrc=/.test(m[1])){const f=path.join(tmp,i+'.js');fs.writeFileSync(f,m[2]);cp.execFileSync(process.execPath,['--check',f]);}
for(const f of ['progress-sync.js','sw.js'])cp.execFileSync(process.execPath,['--check',path.join(root,f)]);
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html; charset=utf-8');fs.createReadStream(file).pipe(res);});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:430,height:932}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.__BGB_TEST__);
  const result=await page.evaluate(()=>{
   const checks=[];function check(ok,label){if(!ok)throw Error(label);checks.push(label);}
   const api=window.__BGB_TEST__,S=api.state,ui=api.ui,t=today();
   S.cfg.bank='all';S.cfg.scope='all';S.cfg.objectiveOnly=0;S.cfg.start=keyOf(t-2);S.cfg.exam=keyOf(t+9);S.cfg.rev=2;
   const ids=poolIds(),id=ids[0],other=ids[1],third=ids[2];
   const realNow=Date.now;let now=realNow();Date.now=()=>now;
   function clean(){S.recs={};S.log={};S.cfg.relearning={};S.cfg.rehearsals={};S.sess=null;ui.xs=null;ui.studying=false;}
   function attempt(g,flag=1,right=g>0){ui.mode='extra';ui.xs=newSess([id,other,third],'one');ui.xs.queue[0]=id+'|'+flag;ui.card=blankCard();answer(g,right);}
   clean();S.recs[id]=[t+6,6,9,3,0,Math.floor(now/60000)];
   const oldRecord=JSON.stringify(S.recs[id]);
   check(wrongCount(id)===3,'historical wrong-count baseline retained');
   check(!retryReady(id),'historical recent failure respects minimum delay');
   plan();check(JSON.stringify(S.recs[id])===oldRecord,'planning does not rewrite existing due dates');
   attempt(0);check(wrongCount(id)===4,'flag1 mistakes counted above historical baseline');
   check(retryGaps(id)[0]===10*60000,'frequent mistakes shorten initial delay to ten minutes');
   let r=retryState(id);check(r.active&&r.next===now+10*60000,'failure starts actual-clock cooldown');
   attempt(0,2);check(wrongCount(id)===5,'flag2 mistakes counted');
   attempt(0,0);check(wrongCount(id)===6,'normal mistakes counted');
   attempt(2);check(retryState(id).step===0&&retryState(id).streak===0,'rapid manual correct answer cannot advance mastery');
   now=retryState(id).next;attempt(2);check(retryState(id).step===1&&retryState(id).next===now+20*60000,'first spaced success advances to longer interval');
   now=retryState(id).next;attempt(2);check(retryState(id).step===2&&retryState(id).next===now+60*60000,'second success enters one-hour interval');
   for(let i=1;i<=2;i++){now=retryState(id).next;attempt(2);check(retryState(id).active&&retryState(id).streak===i,'one-hour streak '+i+' does not graduate');}
   attempt(2);check(retryState(id).streak===2,'extra early success does not count as third longest-interval retrieval');
   now=retryState(id).next;attempt(2);check(!retryState(id).active&&retryState(id).streak===3,'three spaced one-hour successes graduate');
   check(S.recs[id][0]>t&&S.recs[id][4]===2,'graduation returns to normal future review');
   check(wrongCount(id)===6,'successes preserve cumulative mistake count');
   attempt(0);check(retryState(id).active&&retryState(id).step===0&&retryState(id).streak===0,'new mistake reopens strengthening');
   now=retryState(id).next;attempt(2);now=retryState(id).next;attempt(2);now=retryState(id).next;attempt(2);attempt(1);
   check(retryState(id).step===0&&retryState(id).streak===0,'guessed correct resets streak without falsely increasing mistakes');
   check(wrongCount(id)===7,'guessed correct does not count as wrong');
   check(retryStatusHTML(id).includes('累计答错 7 次'),'question displays cumulative mistake count');
   ui.mode='day';S.sess=newSess([other,id,third],'day');S.sess.queue[1]=id+'|1';S.sess.pos=1;S.sess.ans=1;
   refreshRetryQueue(S.sess);check(S.sess.queue.every((e,i)=>i<S.sess.pos||qId(e)!==id),'old queued retry removed during cooldown');
   let p=plan();check(!p.due.includes(id)&&!p.reinforce.includes(id)&&!p.retries.includes(id),'all automatic review sources honor cooldown');
   now=retryState(id).next;S.sess.ans=3;refreshRetryQueue(S.sess);
   check(qId(S.sess.queue[S.sess.pos])===id&&qFlag(S.sess.queue[S.sess.pos])===1,'mid-session clock-due mistake interleaved after three attempts');
   p=plan();check(p.retries.includes(id),'ready mistakes included after restart');
   S.cfg.relearning[other]={...JSON.parse(JSON.stringify(retryState(id))),base:20,next:now-1};
   check(plan().retries[0]===other,'more mistakes receive higher remedial priority');
   const originalNext=nextNew;nextNew=()=>ids.slice(100,200);
   const q=dailyQueue({due:ids.slice(200,220),reinforce:ids.slice(220,240),unseen:100,retries:[id,other]});
   check(new Set(q.map(qId)).size===142,'mixed plan retains each new, normal review, remedial question once');
   check(q.slice(0,40).filter(e=>ids.slice(100,200).includes(qId(e))).length===30,'new and old questions retain three-to-one interleaving');nextNew=originalNext;
   clean();attempt(0,0);const introduced=Object.values(S.log).reduce((n,v)=>n+v[0],0);now=retryState(id).next;attempt(0,1);now=retryState(id).next;attempt(2,1);
   check(Object.values(S.log).reduce((n,v)=>n+v[0],0)===introduced&&introduced===1,'repeated strengthening does not inflate learned-new count');
   ui.mode='extra';ui.xs=newSess([id,other],'one');ui.xs.history=[{index:0,entry:id+'|1',card:{}}];ui.xs.pos=1;ui.xs.reviewPos=0;
   // Use the production history guard, not a duplicated counter implementation.
   const beforeHistory=wrongCount(id),savedHistory=historyReview;
   historyReview=()=>true;answer(0,false);historyReview=savedHistory;check(wrongCount(id)===beforeHistory,'history viewing cannot count another wrong attempt');
   const progress=ShiguangProgress;
   function app(r,u){return {cfg:{u,relearning:{[id]:r},clozes:{},exam:S.cfg.exam},recs:{[id]:S.recs[id]},log:{},sess:null};}
   const x={v:1,base:3,counts:{phone:2},active:true,step:0,streak:0,next:now+600000,at:now,lastGrade:0};
   const y={...x,counts:{pc:4},at:now+1};
   const merged=progress.mergeApp(app(x,1),app(y,2)),rmerged=merged.cfg.relearning[id];
   check(rmerged.base+Object.values(rmerged.counts).reduce((a,b)=>a+b,0)===9,'offline mistake counts from both devices add without loss');
   check(JSON.stringify(progress.mergeApp(merged,app(y,2)))===JSON.stringify(merged),'sync counter merge idempotent');
   const reverse=progress.mergeApp(app(y,2),app(x,1));check(reverse.cfg.relearning[id].counts.pc===4&&reverse.cfg.relearning[id].counts.phone===2,'sync counts independent of direction');
   const older=app(x,99);delete older.cfg.relearning;check(progress.mergeApp(merged,older).cfg.relearning[id].counts.pc===4,'older client cannot erase new mistake statistics');
   progress.validate({format:'shiguang-progress',version:2,app:merged,desktop:null});check(true,'new statistics accepted by progress export/import');
   let rejected=false;try{progress.validate({format:'shiguang-progress',version:2,app:app({...x,counts:{pc:-1}},1),desktop:null});}catch(e){rejected=true;}check(rejected,'corrupt mistake counter rejected');
   const graduatedRemote=app({...y,active:false,step:2,streak:3,lastGrade:2},3);
   const conflict=progress.mergeApp(app(x,1),graduatedRemote).cfg.relearning[id];
   check(conflict.active&&conflict.step===0&&conflict.streak===0,'previously unseen offline mistake invalidates graduation');
   clean();const historyId=ids[10],currentId=ids[11];S.recs[historyId]=[t+1,1,1,0,2,Math.floor(now/60000)];
   S.recs[id]=[t+1,0,1,2,0,Math.floor(now/60000)];S.cfg.relearning[id]={...x,base:2,counts:{},next:now+600000};
   const session=S.sess=newSess([],'day');Object.assign(session,{planVersion:7,queue:[historyId+'|2',currentId+'|0','@station|0',id+'|1'],pos:1,ans:7,ok:5,sec:123});
   const paused=blankCard();paused.sentinel='pending typed answer';ui.pausedCard={sess:session,pos:1,card:paused};
   const dates=JSON.stringify(S.recs);startDay();
   check(S.sess===session&&session.pos===1&&session.queue[0]===historyId+'|2','legacy session retains answered prefix and position');
   check(qId(session.queue[1])===currentId&&ui.card.sentinel==='pending typed answer','paused current answer survives scheduler upgrade');
   check(session.ans===7&&session.ok===5&&session.sec===123&&session.planVersion===9,'legacy statistics preserved and version upgraded');
   check(!session.queue.slice(session.pos).some(e=>qId(e)===id),'legacy short-distance retry deferred until clock ready');
   check(JSON.stringify(S.recs)===dates,'session upgrade preserves existing due dates and answers');
   const tail=JSON.stringify(session.queue);startDay();check(JSON.stringify(session.queue)===tail,'repeated resume does not reshuffle the upgraded queue');
   clean();const freshIds=ids.slice(100,160),oldIds=ids.slice(200,220);
   for(const qid of oldIds)S.recs[qid]=[t,1,2,0,2,Math.floor((now-2*86400000)/60000)];
   S.cfg.relearning[oldIds[0]]={...x,base:9,counts:{},next:now-1};
   const getNew=nextNew;nextNew=()=>freshIds.slice();const mixed=dailyQueue({due:oldIds.slice(1),reinforce:[],unseen:freshIds.length,retries:[oldIds[0]]});nextNew=getNew;
   S.sess=newSess([],'day');S.sess.queue=mixed;ui.mode='day';let newAttempts=0,oldAttempts=0;
   for(let i=0;i<20;i++){
    if(qId(S.sess.queue[S.sess.pos])==='@station')passStation();
    const qid=qId(S.sess.queue[S.sess.pos]);if(S.recs[qid])oldAttempts++;else newAttempts++;
    ui.card=blankCard();answer(2,true);
   }
   check(newAttempts===15&&oldAttempts===5,'actual advancing session retains 3 new to 1 review with dynamic weak-card injection');
   check(S.sess.queue.slice(0,S.sess.pos).filter(e=>qId(e)===oldIds[0]).length===1,'spaced success not immediately repeated by another queue source');
   recordRetryAttempt(id,0,false);check(wrongCount(id)>0,'reload fixture contains a real nonzero mistake count');
   S.cfg.clozes={preserved:{v:2,m:[[0,2]],x:'原始文字'}};S.cfg.exam=keyOf(t+9);S.sess=null;api.saveLocal();
   const saved=JSON.parse(localStorage.getItem('jidiao-bgb-app-v1'));
   check(saved.cfg.clozes.preserved.x==='原始文字','custom clozes and app storage retained');
   const savedCount=wrongCount(id);Date.now=realNow;
   return {checks,savedCount,id};
  });
  await page.reload();await page.waitForFunction(()=>window.__BGB_TEST__);
  const count=await page.evaluate(id=>wrongCount(id),result.id);assert.equal(count,result.savedCount,'mistake count persists after reload');
  const roundTrip=await page.evaluate(async()=>{const data=progressSnapshot(),code=await ShiguangProgress.encode(data),decoded=await ShiguangProgress.decode(code);return ShiguangProgress.same(data.app.cfg.relearning,decoded.app.cfg.relearning);});assert.ok(roundTrip,'compressed progress round trip retains reinforcement data');
  for(const width of [430,1440]){
   await page.setViewportSize({width,height:932});
   await page.evaluate(()=>{const api=__BGB_TEST__,id='U-W-J0055';api.state.cfg.relearning[id]={v:1,base:7,counts:{},active:true,step:2,streak:1,next:Date.now()+3600000,at:Date.now(),lastGrade:2};api.ui.mode='extra';api.ui.xs=api.newSess([id,'U-N-S0392'],'one');api.enterStudy();});
   assert.ok((await page.locator('.retry-status').innerText()).includes('累计答错 7 次'));
   assert.ok((await page.locator('.retry-status').innerText()).includes('最长间隔连续答对 1/3'));
   await page.locator('[data-judge="1"]').click();await page.keyboard.press('Enter');
   assert.equal(await page.evaluate(()=>wrongCount('U-W-J0055')),8,'Enter after incorrect answer commits mistake and advances');
   await page.locator('[data-history-prev]').click();assert.ok((await page.locator('.retry-status').innerText()).includes('累计答错 8 次'));
   await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>wrongCount('U-W-J0055')),8,'history Enter does not grade twice');
  }
  assert.deepEqual(errors,[],'no browser runtime errors');
   const report={version:'r56',checks:result.checks.length+15,datasetsUnchanged:10,reloadPersisted:true,browserErrors:errors,labels:result.checks};
  fs.writeFileSync(path.join(__dirname,'verification.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({...report,labels:undefined}));
 }finally{await browser.close();server.close();fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e.stack);server.close();process.exitCode=1;});
