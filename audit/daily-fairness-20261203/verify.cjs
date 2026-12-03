const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html; charset=utf-8');fs.createReadStream(file).pipe(res);});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
 const context=await browser.newContext(),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.__BGB_TEST__);
 const result=await page.evaluate(()=>{
  const api=__BGB_TEST__,S=api.state,ui=api.ui,checks=[],t=today(),realNow=Date.now;let now=realNow();Date.now=()=>now;
  S.cfg.bank='all';S.cfg.scope='all';S.cfg.objectiveOnly=0;S.cfg.exam=keyOf(t+10);S.cfg.start=keyOf(t-2);S.cfg.rev=2;
  const [mastered,weak,strong,waiting,fresh]=poolIds().slice(0,5);
  function check(ok,name){checks.push({name,ok:!!ok});}
  function clean(){S.recs={};S.log={};S.cfg.relearning={};S.cfg.rehearsals={};S.sess=null;ui.mode='day';ui.xs=null;ui.card=blankCard();}
  function set(id,{wrong=1,active=true,next=now-60000,g=0,step=0,streak=0}={}){S.recs[id]=[t+1,1,5,wrong,g,Math.floor((now-30*60000)/60000)];S.cfg.relearning[id]={v:1,base:wrong,counts:{},active,step,streak,next,at:now-30*60000,lastGrade:g};}
  clean();set(mastered,{active:false,g:2});set(weak);set(waiting,{next:now+60000});
  S.sess=newSess([mastered,weak,mastered,waiting],'day');S.sess.queue=[mastered+'|1',weak+'|1',mastered+'|1',waiting+'|1'];
  refreshRetryQueue(S.sess);
  check(!S.sess.queue.some(e=>qId(e)===mastered),'inactive mastered questions are removed from stale retry slots');
  check(!S.sess.queue.some(e=>qId(e)===waiting),'waiting retries respect their next time');
  check(S.sess.queue.filter(e=>qId(e)===weak).length===1,'ready weak question stays exactly once');
  clean();set(weak,{wrong:1,next:now-90*60000});set(strong,{wrong:20,next:now-60000,g:2,step:2,streak:2});
  S.sess=newSess([],'day');refreshRetryQueue(S.sess);
  check(qId(S.sess.queue[0])===weak,'long-overdue weak question is not starved by lifetime wrong counts');
  const order=poolIds().filter(id=>retryReady(id)).sort(retryPriority);check(order[0]===weak,'initial plan and live queue use the same fair priority');
  clean();set(mastered,{active:false,g:2});S.recs[mastered][0]=t;S.cfg.rehearsals[mastered]=[now,2];
  S.sess=newSess([mastered,fresh],'day');refreshRetryQueue(S.sess);
  check(!S.sess.queue.some(e=>qId(e)===mastered),'normal review already correct today is removed from stale queue');
  check(S.sess.queue.some(e=>qId(e)===fresh),'unseen questions remain available');
  clean();set(weak,{next:now+1000});S.sess=newSess([],'day');refreshRetryQueue(S.sess);check(!S.sess.queue.length,'not-yet-due weak question is not injected');
  now+=1001;refreshRetryQueue(S.sess);check(qId(S.sess.queue[0])===weak,'omitted weak question returns when due without restarting the day');
  clean();set(weak);S.sess=newSess([weak,fresh],'day');S.sess.queue[0]=weak+'|1';const dueBefore=S.recs[weak][0];answer(2,true);
  check(retryState(weak).active&&retryState(weak).step===1,'one eligible success advances reinforcement once');
  check(S.recs[weak][0]===dueBefore,'reinforcement preserves existing normal due date');
  check(!S.sess.queue.slice(S.sess.pos).some(e=>qId(e)===weak),'just-correct retry waits for its next interval');
  const stateBefore=JSON.stringify({recs:S.recs,relearning:S.cfg.relearning});plan();check(JSON.stringify({recs:S.recs,relearning:S.cfg.relearning})===stateBefore,'planning does not rewrite progress or dates');
  clean();set(mastered,{active:false,g:0});S.recs[mastered][0]=t;S.sess=newSess([],"day");S.sess.queue=[mastered+"|1",mastered+"|0"];refreshRetryQueue(S.sess);
  check(S.sess.queue.length===1&&qFlag(S.sess.queue[0])===0,'invalid duplicate does not suppress an eligible normal review');
  clean();S.sess=newSess([weak,fresh],"day");answer(0,false);
  const failedAt=now,next=retryState(weak).next;
  check(retryState(weak).active&&retryState(weak).lastGrade===0&&wrongCount(weak)===1,'a question failed today is recorded and enters reinforcement');
  check(next===failedAt+20*60000,'first failure receives the configured twenty minute delay');
  check(!S.sess.queue.slice(S.sess.pos).some(e=>qId(e)===weak),'today failure is not repeated before its delay');
  set(strong,{wrong:20,next:next+60000,g:2,step:2,streak:2});
  now=next+120000;S.sess.ans=3;refreshRetryQueue(S.sess);
  check(qId(S.sess.queue[S.sess.pos])===weak,'today failure appears at the next review turn ahead of a later-due high-count question');
  answer(2,true);S.sess.ans=7;refreshRetryQueue(S.sess);
  check(qId(S.sess.queue[S.sess.pos])===strong,'after a due weak question is answered the next due question gets its turn');
  answer(2,true);now=retryState(weak).next;S.sess.ans=11;refreshRetryQueue(S.sess);
  check(qId(S.sess.queue[S.sess.pos])===weak,'today failure returns again when its next reinforcement is due');
  Date.now=realNow;return checks;
 });
 const failed=result.filter(x=>!x.ok);const report={checks:result,errors,failed:failed.length};fs.writeFileSync(path.join(__dirname,process.env.REPRO?'baseline.json':'verification.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({checks:result.length,failed,errors}));if(failed.length||errors.length)process.exitCode=1;
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.message);server.close();process.exitCode=1;});
