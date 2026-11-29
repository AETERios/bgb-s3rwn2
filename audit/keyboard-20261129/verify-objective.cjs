const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 const f=path.resolve(root,'.'+(name==='/'?'/index.html':name));
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html;charset=utf-8');res.end(fs.readFileSync(f));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const checks=[];
 try{
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:900}});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.__BGB_TEST__);
  const samples=await page.evaluate(()=>{
   const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';
   const qs=t.questions.filter(q=>t.practiceEligible(q.i)).map(q=>t.studyQuestion(q));
   return {c:qs.find(q=>q.k==='c'&&q.o.length>1),m:qs.find(q=>q.k==='m'&&q.a.length>=2&&q.o.length>q.a.length),j:qs.find(q=>q.k==='j')};
  });
  assert.ok(samples.c&&samples.m&&samples.j);
  const state=()=>page.evaluate(()=>{const t=window.__BGB_TEST__,c=t.ui.card;return {pos:t.ui.xs.pos,ans:t.ui.xs.ans,answered:c.answered,correct:c.correct,sel:[...c.sel].sort()};});
  const focused=()=>page.evaluate(()=>{const e=document.activeElement;return e?.dataset.opt??e?.dataset.judge??null;});
  const press=k=>page.keyboard.press(k);
  async function start(q){await page.evaluate(ids=>{const t=window.__BGB_TEST__;t.ui.xs=t.newSess(ids,'one');t.ui.mode='extra';t.enterStudy();document.activeElement?.blur();},[q.i,samples.c.i,samples.j.i]);}
  async function moveTo(i){while(Number(await focused())!==i)await press('ArrowDown');}
  await start(samples.c);
  const records=await page.evaluate(()=>JSON.stringify(window.__BGB_TEST__.state.recs));
  await page.keyboard.down('Enter');await page.keyboard.down('Enter');await page.keyboard.up('Enter');
  assert.equal(await focused(),'0');assert.equal((await state()).answered,false);
  await press('ArrowDown');assert.equal(await focused(),'1');assert.equal((await state()).answered,false);
  assert.equal(await page.evaluate(()=>JSON.stringify(window.__BGB_TEST__.state.recs)),records);
  checks.push('First Enter only focuses choices; arrows and held Enter do not answer or change records');
  await moveTo(samples.c.a);await page.keyboard.down('Enter');
  assert.equal((await state()).correct,true);assert.equal((await state()).ans,0);
  assert.ok(await page.locator('[data-next]').first().evaluate(e=>e===document.activeElement));
  await page.keyboard.down('Enter');await page.keyboard.up('Enter');assert.equal((await state()).pos,0);
  await press('Enter');assert.equal((await state()).pos,1);assert.equal((await state()).ans,1);
  assert.equal((await state()).answered,false);await press('Enter');assert.equal((await state()).answered,false);
  checks.push('Single choice Enter checks once, holding cannot skip, separate Enter advances once');
  await start(samples.c);await press('Enter');await moveTo((samples.c.a+1)%samples.c.o.length);await press('Enter');
  assert.equal((await state()).correct,false);await press('Enter');assert.equal((await state()).ans,1);
  checks.push('Wrong single choice retains result and advances through normal grading');
  await start(samples.m);await press('Enter');
  for(const i of samples.m.a){await moveTo(i);await press('Enter');assert.equal((await state()).answered,false);assert.equal(await focused(),String(i));}
  assert.deepEqual((await state()).sel,samples.m.a.slice().sort());
  await page.keyboard.down('Enter');assert.equal((await state()).correct,true);
  await page.keyboard.down('Enter');await page.keyboard.up('Enter');assert.equal((await state()).pos,0);
  await press('Enter');assert.equal((await state()).ans,1);
  checks.push('Multi choice preserves selections and focus; another Enter on the same option submits exactly once');
  await start(samples.m);await press('Enter');await press('Space');assert.deepEqual((await state()).sel,[0]);
  await press('Space');assert.deepEqual((await state()).sel,[]);
  await press('Enter');await press('ArrowDown');await press('ArrowUp');await press('Enter');
  assert.deepEqual((await state()).sel,[]);assert.equal((await state()).answered,false);
  await press('Enter');assert.deepEqual((await state()).sel,[0]);assert.equal((await state()).answered,false);
  checks.push('Space cancels selections; moving resets consecutive confirmation; empty multi choice is never submitted');
  await start(samples.j);await press('Enter');assert.equal(await focused(),'1');
  await press('ArrowLeft');assert.equal(await focused(),'0');await press('ArrowRight');assert.equal(await focused(),'1');
  if(!samples.j.a)await press('ArrowRight');
  assert.equal((await state()).answered,false);await press('Enter');assert.equal((await state()).correct,true);
  await press('Enter');assert.equal((await state()).ans,1);
  checks.push('Judgment uses left/right without selecting, Enter checks and separate Enter advances');
  await start(samples.c);
  await page.evaluate(()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',isComposing:true,bubbles:true,cancelable:true})));
  assert.equal(await focused(),null);assert.equal((await state()).answered,false);
  const textarea=page.locator('[data-feedback-note]').first();assert.equal(await textarea.count(),1);
  await textarea.evaluate(e=>{e.closest('details').open=true;e.focus();});await press('Enter');
  assert.equal((await state()).answered,false);assert.ok(await textarea.evaluate(e=>e===document.activeElement));
  checks.push('IME and feedback text entry do not activate the objective question shortcut');
  assert.deepEqual(errors,[]);checks.push('No browser errors');
  const result={version:'shiguang-unified-20261129-v10-r28',passed:checks.length,checks};
  fs.writeFileSync(path.join(__dirname,'objective-result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
  await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
