const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404).end();return;}res.setHeader('Content-Type',p.endsWith('.js')?'text/javascript':'text/html;charset=utf-8');res.end(fs.readFileSync(p));});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}),checks=[],errors=[];
 const check=(v,label)=>{assert(v,label);checks.push(label);};
 try{
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:430,height:932}}),page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  const open=async()=>{await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');await page.waitForFunction(()=>window.__BGB_TEST__);};await open();
  async function setup(kind='j',correct=true){return page.evaluate(({kind,correct})=>{
   const a=window.__BGB_TEST__,S=a.state;S.cfg.bank='all';S.cfg.scope='all';S.cfg.objectiveOnly=0;S.recs={};S.log={};S.cfg.relearning={};S.cfg.rehearsals={};
   const q=kind==='j'?a.QMAP.get('U-W-J0050'):a.questions.find(q=>q.k===kind&&practiceEligible(q.i));
   S.sess=a.newSess([q.i,'U-W-J0140'],'day');a.ui.mode='day';a.enterStudy();return {id:q.i,a:q.a,click:correct?q.a:1-q.a};
  },{kind,correct});}
  let q=await setup();await page.locator('[data-judge="0"]').click();
  let x=await page.evaluate(()=>{const S=window.__BGB_TEST__.state,P=JSON.parse(localStorage.getItem('jidiao-bgb-app-v1'));return {rec:S.recs['U-W-J0050'],saved:P.recs['U-W-J0050'],pos:S.sess.pos,pending:!!P.sess.pendingAnswer,log:Object.values(S.log)[0]};});
  check(x.rec?.[4]===2&&JSON.stringify(x.rec)===JSON.stringify(x.saved),'judgment correct saved immediately before Next');check(x.pos===0&&x.pending,'submitted card persisted without advancing');check(x.log[0]===1&&x.log[2]===1,'initial answer counted once');
  for(const theme of ['light','dark']){
   await page.evaluate(theme=>{document.documentElement.dataset.theme=theme;render();},theme);
   check(await page.locator('[data-correction-status]').count()===1,theme+' answered card has one explanation');
  }
  let text=await page.locator('[data-correction-status]').innerText();check(text.includes('规定的定数')&&text.includes('双倍定数')&&!text.includes('“3”→“2”'),'screenshot explains weight rule rather than citation-digit difference');
  await open();await page.evaluate(()=>window.__BGB_TEST__.startDay());
  check(await page.locator('[data-next]').count()===2,'reload restores submitted result');check(await page.locator('[data-correction-status]').count()===1,'reload retains one explanation');
  await page.locator('[data-next="2"]').click();x=await page.evaluate(()=>{const S=window.__BGB_TEST__.state;return {rec:S.recs['U-W-J0050'],log:Object.values(S.log)[0],ans:S.sess.ans,pos:S.sess.pos};});check(x.rec[2]===1&&x.log[0]===1&&x.ans===1,'Next advances once without duplicate grading');
  await page.locator('[data-history-prev]').click();check(await page.locator('[data-correction-status]').count()===1,'retained history has one explanation');
  await open();await page.evaluate(()=>{const a=window.__BGB_TEST__;a.ui.mode='day';a.enterStudy();showHistory(-1);});
  check(await page.locator('[data-correction-status]').count()===1,'history without in-memory snapshot has one explanation');
  q=await setup('j',false);await page.locator('[data-judge="1"]').click();x=await page.evaluate(()=>{const S=window.__BGB_TEST__.state;return {rec:S.recs['U-W-J0050'],r:S.cfg.relearning['U-W-J0050']};});check(x.rec[4]===0&&Object.values(x.r.counts).reduce((a,b)=>a+b,0)===1,'wrong answer and cumulative mistake saved before Next');
  await open();await page.evaluate(()=>window.__BGB_TEST__.startDay());check(await page.locator('[data-next="0"]').count()===1,'wrong submitted card survives cooldown filtering on restart');
  await page.locator('[data-next="0"]').click();x=await page.evaluate(()=>window.__BGB_TEST__.state.cfg.relearning['U-W-J0050']);check(Object.values(x.counts).reduce((a,b)=>a+b,0)===1,'wrong answer not counted twice on Next');
  // A recent manual success records the latest outcome but keeps the spacing deadline.
  const retry=await page.evaluate(()=>{const a=window.__BGB_TEST__,S=a.state,id='U-W-J0050',r=S.cfg.relearning[id];const next=r.next,due=S.recs[id][0];S.sess=a.newSess([id,'U-W-J0140'],'day');a.ui.mode='day';a.enterStudy();return {next,due};});
  await page.locator('[data-judge="0"]').click();x=await page.evaluate(()=>{const S=window.__BGB_TEST__.state,id='U-W-J0050';return {rec:S.recs[id],r:S.cfg.relearning[id],status:stateOf(id).text};});
  check(x.rec[4]===2&&x.r.lastGrade===2&&x.status.includes('上次答对'),'successful reinforcement updates latest result everywhere');check(x.r.active&&x.r.step===0&&x.r.next===retry.next&&x.rec[0]===retry.due,'early success preserves reinforcement and normal due dates');
  check((await page.locator('.retry-status').innerText()).includes('上次答对'),'reinforcement UI distinguishes success from graduation');
  await page.locator('[data-next="1"]').click();x=await page.evaluate(()=>{const S=window.__BGB_TEST__.state,id='U-W-J0050';return {rec:S.recs[id],r:S.cfg.relearning[id],log:Object.values(S.log)[0]};});check(x.rec[4]===1&&x.r.lastGrade===1&&Object.values(x.r.counts).reduce((a,b)=>a+b,0)===1,'guessed correct revises same attempt without increasing mistakes');check(x.rec[2]===2&&x.log[0]===1&&x.log[1]===1,'guessed correct does not add a second repetition or learning count');
  // Single-choice and multiple-choice submission use the same immediate transaction.
  q=await setup('c');await page.locator('[data-opt="'+q.a+'"]').click();check(await page.evaluate(id=>window.__BGB_TEST__.state.recs[id]?.[4]===2,q.id),'single choice saved on option selection');
  q=await setup('m');for(const i of q.a)await page.locator('[data-opt="'+i+'"]').click();check(await page.evaluate(id=>!window.__BGB_TEST__.state.recs[id],q.id),'multi choice selection is not graded before confirmation');await page.locator('[data-confirm]').click();check(await page.evaluate(id=>window.__BGB_TEST__.state.recs[id]?.[4]===2,q.id),'multi choice saved on confirmation');
  // Replay a daily queue through real submission and Next calls.
  const mixed=await page.evaluate(()=>{
   const a=window.__BGB_TEST__,S=a.state;S.recs={};S.log={};S.cfg.relearning={};S.cfg.rehearsals={};S.cfg.bank='all';S.cfg.scope='all';
   const ids=a.questions.filter(q=>q.k==='j'&&practiceEligible(q.i)).slice(0,100).map(q=>q.i),old=ids.slice(0,30),fresh=ids.slice(30,100),t=today();
   for(const id of old)S.recs[id]=[t,2,2,0,2,Math.floor((Date.now()-3*864e5)/6e4)];
   const next=nextNew;nextNew=()=>fresh.slice();const q=dailyQueue({retries:[],due:old,reinforce:[],unseen:fresh.length});nextNew=next;
   S.sess=a.newSess([],'day');S.sess.queue=q;a.ui.mode='day';a.enterStudy();const seq=[],odd=[];
   for(let i=0;i<40;i++){
    while(qId(S.sess.queue[S.sess.pos])==='@station')passStation();
    const id=qId(S.sess.queue[S.sess.pos]),question=a.QMAP.get(id);seq.push(old.includes(id)?'old':'new');if(!old.includes(id)&&S.recs[id])odd.push({i,id,rec:S.recs[id]});
    a.ui.card.answered=true;a.ui.card.correct=true;render();answer(2,true);
   }
   return {seq,odd,newCount:Object.values(S.log).reduce((n,l)=>n+l[0],0),oldCount:Object.values(S.log).reduce((n,l)=>n+l[1],0)};
  });check(mixed.seq.join(',')===Array(10).fill('new,new,new,old').join(','),'40 actual answers maintain three-new one-old pattern');check(mixed.newCount===30&&mixed.oldCount===10,'new and old learning counts match actual queue '+JSON.stringify({newCount:mixed.newCount,oldCount:mixed.oldCount,odd:mixed.odd}));
  const sync=await page.evaluate(()=>{
   const id='U-W-J0050',minute=Math.floor(Date.now()/6e4),base={cfg:{u:0},recs:{},log:{},sess:null};
   const wrong=structuredClone(base),right=structuredClone(base);
   wrong.recs[id]=[today()+1,0,1,1,0,minute];right.recs[id]=[today()+1,0,2,1,2,minute];
   wrong.cfg.rehearsals={[id]:[minute*6e4+100,0]};right.cfg.rehearsals={[id]:[minute*6e4+200,2]};
   const forward=ShiguangProgress.mergeApp(wrong,right),reverse=ShiguangProgress.mergeApp(right,wrong);
   const stale=ShiguangProgress.mergeApp(forward,wrong);
   const legacy=structuredClone(wrong);delete legacy.cfg.rehearsals;
   const legacyMerge=ShiguangProgress.mergeApp(legacy,right);
   return {forward:forward.recs[id][4],reverse:reverse.recs[id][4],stale:stale.recs[id][4],legacy:legacyMerge.recs[id][4],due:forward.recs[id][0]===right.recs[id][0]};
  });check(sync.forward===2&&sync.reverse===2,'same-minute correct result wins in both sync directions');check(sync.stale===2,'older wrong result cannot overwrite later success');check(sync.legacy===2&&sync.due,'precise sync works with legacy records without changing due dates');
  q=await setup();await page.locator('[data-judge="0"]').click();
  await page.evaluate(()=>{const S=window.__BGB_TEST__.state,id='U-W-J0050';S.cfg.relearning[id]={v:1,base:0,counts:{anotherDevice:3},active:true,step:0,streak:0,next:Date.now()+1200000,at:Date.now()+10,lastGrade:0};});
  await page.locator('[data-next="1"]').click();x=await page.evaluate(()=>wrongCount('U-W-J0050'));check(x===3,'revising to guessed correct preserves concurrently merged device mistakes');
  // Cloze checking is also a submission; manually accepting it revises the same attempt.
  q=await setup('f');await page.locator('input.fill').first().fill('近似说法');await page.locator('[data-giveup]').click();
  x=await page.evaluate(id=>window.__BGB_TEST__.state.recs[id]?.[4],q.id);check(x===0,'cloze give-up is recorded before Next');
  await page.locator('[data-override]').click();
  x=await page.evaluate(id=>{const S=window.__BGB_TEST__.state;return {r:S.recs[id],wrong:wrongCount(id),log:Object.values(S.log)[0]};},q.id);
  check(x.r[4]===2&&x.r[2]===1&&x.wrong===0&&x.log[0]===1&&x.log[3]===0,'manual cloze acceptance corrects one attempt without duplicate counts');
  q=await setup('o');for(const i of q.a)await page.locator('[data-order-add="'+i+'"]').click();await page.locator('[data-order-check]').click();
  check(await page.evaluate(id=>window.__BGB_TEST__.state.recs[id]?.[4]===2,q.id),'ordering question saved on checking');
  await open();await page.evaluate(()=>window.__BGB_TEST__.startDay());
  check(await page.locator('[data-next="2"]').count()===1,'ordering result and option order restored after reload');
  await page.locator('[data-next="2"]').click();check(await page.evaluate(id=>window.__BGB_TEST__.state.recs[id]?.[2]===1,q.id),'ordering result not graded twice after reload');
  check(errors.length===0,'no browser runtime errors');
  const report={release:'r55',checks:checks.length,passed:checks,errors};fs.writeFileSync(path.join(__dirname,'accounting-verification.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({checks:checks.length,errors}));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
