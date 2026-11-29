const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(__dirname,'../..'),checks=[];
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(name==='/'?'/index.html':name));
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html;charset=utf-8');res.end(fs.readFileSync(f));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.__BGB_TEST__);
  async function start(ids,type='one'){await page.evaluate(({ids,type})=>{const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';t.ui.xs=t.newSess(ids,type);t.ui.mode='extra';t.enterStudy();},{ids,type});}
  const state=()=>page.evaluate(()=>{const t=window.__BGB_TEST__,s=t.ui.mode==='day'?t.state.sess:t.ui.xs;return JSON.stringify({recs:t.state.recs,log:t.state.log,pos:s.pos,queue:s.queue,ans:s.ans,ok:s.ok,bad:s.bad,combo:s.combo,segN:s.segN,sec:s.sec});});
  await start(['U-W-M0044','U-W-F0012','U-W-J0267']);assert.equal(await page.locator('[data-history-prev]').isDisabled(),true);checks.push('First question has disabled previous control');
  for(const i of [1,2,3])await page.locator('[data-opt="'+i+'"]').click();await page.locator('[data-confirm]').click();await page.locator('[data-next]').click();
  await page.locator('input.fill').first().fill('暂存文字');
  await page.locator('[data-history-prev]').click();
  assert.match(await page.locator('[data-history-review]').innerText(),/选了本题不应选的 D/);
  assert.match(await page.locator('[data-history-review]').innerText(),/没有保留“重车”这一条件/);
  assert.equal(await page.locator('[data-history-review] [data-next]').count(),0);checks.push('Previous question preserves BCD selection and source explanation with no regrade button');
  const before=await state();
  await page.keyboard.press('Enter');assert.equal(await page.locator('input.fill').first().inputValue(),'暂存文字');checks.push('Enter returns to current question and preserves unfinished fill input');
  await page.locator('[data-giveup]').click();await page.locator('[data-next]').click();
  await page.keyboard.press('Alt+ArrowLeft');assert.match(await page.locator('[data-history-review]').innerText(),/非牵引/);
  assert.match(await page.locator('[data-history-review]').innerText(),/暂存文字/);checks.push('Fill history preserves submitted content and displays correct answers');
  const beforeBrowse=await state();
  await page.keyboard.press('Alt+ArrowLeft');assert.match(await page.locator('[data-history-review]').innerText(),/同条填空原文/);
  await page.keyboard.press('Alt+ArrowRight');await page.keyboard.press('Alt+ArrowRight');
  assert.equal(await page.locator('[data-history-review]').count(),0);assert.equal(await state(),beforeBrowse);checks.push('Keyboard history browsing does not change records, queue, position, counters or learning time');
  await page.locator('[data-judge="0"]').click();await page.locator('[data-history-prev]').click();await page.locator('[data-history-return]').click();
  assert.ok(await page.locator('[data-next]').count());assert.equal(await page.locator('[data-correction-status="verified_word"]').count(),1);checks.push('Current graded judgment and correction survive returning from history');
  await page.setViewportSize({width:320,height:740});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));checks.push('Previous control fits narrow mobile viewport');
  await start(['U-W-J0267']);await page.locator('[data-judge="0"]').click();await page.locator('[data-next="2"]').click();
  assert.match(await page.locator('.done-card').innerText(),/题做完了/);await page.locator('[data-history-prev]').click();assert.match(await page.locator('[data-history-review]').innerText(),/6小时/);
  await page.locator('[data-history-return]').click();assert.equal(await page.locator('.done-card').count(),1);checks.push('Final question remains accessible from completed session');
  await start(Array(12).fill('U-W-J0267'));
  for(let i=0;i<10;i++){await page.locator('[data-judge="0"]').click();await page.locator('[data-next="2"]').click();}
  assert.equal(await page.locator('[data-pass]').count(),1);const atStation=await state();
  await page.locator('[data-history-prev]').click();assert.equal(await page.locator('[data-history-review]').count(),1);await page.locator('[data-history-return]').click();
  assert.equal(await page.locator('[data-pass]').count(),1);assert.equal(await state(),atStation);checks.push('History crosses stage boundary without advancing or regrading');
  await page.evaluate(()=>{const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';t.state.sess=t.newSess(['U-W-M0044','U-W-J0267'],'day');t.state.sess.pos=1;t.state.sess.ans=1;t.ui.mode='day';t.enterStudy();});
  const restored=await state();await page.locator('[data-history-prev]').click();
  assert.match(await page.locator('[data-history-review]').innerText(),/不代表你当时的选择/);
  assert.doesNotMatch(await page.locator('[data-history-review]').innerText(),/漏选\/未选/);
  await page.locator('[data-history-return]').click();assert.equal(await state(),restored);checks.push('Older/resumed sessions show answer-only fallback without inventing earlier user selections');
  assert.doesNotMatch((await page.locator('body').innerText()),/历史作答选项未保留/);
  await start(['U-W-J0267','U-W-M0044']);await page.locator('[data-judge="0"]').click();await page.locator('[data-next="2"]').click();
  await page.locator('[data-opt="1"]').click();const pendingMulti=await state();
  await page.locator('[data-history-prev]').click();await page.locator('[data-history-return]').click();
  assert.deepEqual(await page.evaluate(()=>[...window.__BGB_TEST__.ui.card.sel]),[1]);
  assert.equal(await page.evaluate(()=>window.__BGB_TEST__.ui.card.answered),false);assert.equal(await state(),pendingMulti);checks.push('Unsubmitted multi-choice selections survive history navigation');
  assert.deepEqual(errors,[]);checks.push('No browser runtime errors');
  fs.writeFileSync(path.join(__dirname,'browser-result.json'),JSON.stringify({version:'shiguang-unified-20261129-v10-r34',passed:checks.length,checks},null,2)+'\n');console.log(JSON.stringify({passed:checks.length}));await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
