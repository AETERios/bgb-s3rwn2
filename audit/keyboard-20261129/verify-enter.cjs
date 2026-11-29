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
  const ids=await page.evaluate(()=>{const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';return ['d-0916',...t.questions.filter(q=>q.i!=='d-0916'&&q.k==='f'&&t.practiceEligible(q.i)&&t.clozeData(q).spans.length).slice(0,2).map(q=>q.i)];});
  async function start(){await page.evaluate(ids=>{const t=window.__BGB_TEST__;t.ui.xs=t.newSess(ids,'one');t.ui.mode='extra';t.enterStudy();},ids);}
  async function fill(wrong=false){
   const answers=await page.evaluate(()=>{const c=window.__BGB_TEST__.ui.card;return c.shown.map(i=>c.data.spans[i].a);});
   const inputs=page.locator('input.fill');assert.ok(answers.length>1);
   for(let i=0;i<answers.length;i++)await inputs.nth(i).fill(wrong&&i===answers.length-1?'故意答错以验证不跳题':answers[i]);
   return inputs;
  }
  const state=()=>page.evaluate(()=>{const t=window.__BGB_TEST__;return {pos:t.ui.xs.pos,ans:t.ui.xs.ans,checked:t.ui.card.checked,ok:t.ui.card.allOk};});
  await start();let inputs=await fill();await inputs.first().focus();await page.keyboard.press('Enter');
  assert.equal(await inputs.nth(1).evaluate(e=>e===document.activeElement),true);assert.equal((await state()).checked,false);
  checks.push('Enter moves between blanks without submitting early');
  await inputs.last().focus();await page.keyboard.down('Enter');
  assert.deepEqual(await state(),{pos:0,ans:0,checked:true,ok:true});
  assert.equal(await page.locator('[data-next="2"][data-ok="1"]').evaluate(e=>e===document.activeElement),true);
  await page.keyboard.down('Enter');await page.keyboard.down('Enter');await page.keyboard.up('Enter');
  assert.equal((await state()).pos,0);assert.equal((await state()).ans,0);
  checks.push('First Enter checks answers; holding Enter cannot skip the result');
  await page.keyboard.press('Enter');assert.equal((await state()).pos,1);assert.equal((await state()).ans,1);
  assert.ok(await page.evaluate(()=>document.activeElement?.matches('input.fill')));
  checks.push('A separate second Enter grades once and focuses the next question');
  inputs=await fill();await inputs.last().press('Enter');assert.equal((await state()).ok,true);
  await page.keyboard.press('Enter');assert.equal((await state()).pos,2);assert.equal((await state()).ans,2);
  checks.push('The Enter workflow works on consecutive questions');
  await start();inputs=await fill(true);await inputs.last().press('Enter');
  assert.equal((await state()).ok,false);await page.keyboard.press('Enter');
  assert.equal((await state()).pos,0);assert.equal((await state()).ans,0);
  checks.push('Wrong or missing answers do not advance on another Enter');
  await start();inputs=await fill();await inputs.last().focus();
  await page.evaluate(()=>{const e=document.activeElement;e.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));e.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',isComposing:true,keyCode:229,bubbles:true,cancelable:true}));e.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}));e.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));});
  assert.equal((await state()).checked,false);
  await page.waitForTimeout(130);await page.keyboard.press('Enter');assert.equal((await state()).ok,true);
  checks.push('Chinese IME confirmation is not treated as answer submission');
  await start();await page.evaluate(()=>{const s=window.__BGB_TEST__.ui.xs;s.ans=9;s.ok=9;s.segN=9;s.segOk=9;});
  inputs=await fill();await inputs.last().press('Enter');
  await page.keyboard.down('Enter');
  const pass=page.locator('[data-pass]');await pass.waitFor();
  assert.equal(await pass.evaluate(e=>e===document.activeElement),true);
  assert.equal((await state()).ans,10);
  await page.keyboard.down('Enter');await page.keyboard.up('Enter');
  assert.equal(await pass.count(),1);
  checks.push('Stage completion focuses Continue and holding Enter does not skip the stage');
  const atStage=await state();
  const records=await page.evaluate(()=>JSON.stringify(window.__BGB_TEST__.state.recs));
  await page.keyboard.press('Enter');
  assert.equal(await pass.count(),0);assert.equal((await state()).pos,atStage.pos+1);
  assert.equal((await state()).ans,10);
  assert.equal(await page.evaluate(()=>JSON.stringify(window.__BGB_TEST__.state.recs)),records);
  assert.ok(await page.evaluate(()=>document.activeElement?.matches('input.fill')));
  checks.push('A separate Enter continues the stage without grading and focuses the next blank');
  assert.deepEqual(errors,[]);checks.push('No browser errors');
  const result={version:'shiguang-unified-20261129-v10-r27',passed:checks.length,checks};
  fs.writeFileSync(path.join(__dirname,'test-result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
  await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
