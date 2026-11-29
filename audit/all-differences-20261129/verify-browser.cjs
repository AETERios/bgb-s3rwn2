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
  const base='http://127.0.0.1:'+server.address().port;
  async function answer(id){await page.evaluate(id=>{const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';t.ui.xs=t.newSess([id,'U-N-S0392'],'one');t.ui.mode='extra';t.enterStudy();},id);assert.equal(await page.locator('[data-correction-status]').count(),0);await page.locator('[data-judge="1"]').click();}
  await answer('U-N-J0071');
  const panel=page.locator('[data-correction-status="bank_option_contrast"]');
  assert.match(await panel.innerText(),/时间/);assert.ok(await panel.locator('[data-correction-change]').count());checks.push('Newly reviewed judgment shows exact colored differences only after answering');
  await answer('U-W-J0045');assert.match(await page.locator('[data-correction-status]').innerText(),/×2/);checks.push('Previous formula correction remains visible');
  await answer('U-W-J0009');assert.match(await page.locator('[data-correction-status="conflict"]').innerText(),/冲突/);checks.push('Conflicting source is visibly flagged instead of asserted as a verified correction');
  await page.evaluate(()=>localStorage.setItem('audit-preservation-sentinel','unchanged'));
  const stored=await page.evaluate(()=>JSON.stringify({...localStorage}));
  await page.goto(base+'/audit/all-differences-20261129/report.html');
  await page.waitForFunction(()=>document.getElementById('load').textContent.includes('审计数据已加载'));
  assert.equal(await page.locator('#stats strong').first().innerText(),'13,391');
  assert.match(await page.locator('#coverage').innerText(),/382.*530.*38/);checks.push('Report loads complete coverage and explicitly counts unresolved and conflicting evidence');
  await page.selectOption('#state','all');await page.fill('#search','U-N-J0071');
  await page.locator('#rows button').first().click();assert.match(await page.locator('#detail').innerText(),/时间/);checks.push('Question search opens original question, comparison and source details');
  await page.fill('#search','sg-0078');await page.locator('#rows button').first().click();assert.match(await page.locator('#detail').innerText(),/缺|未|隔离|排除/);checks.push('Quarantined incomplete source is included in the audit');
  await page.fill('#search','U-W-J0009');await page.locator('#rows button').first().click();assert.match(await page.locator('#detail').innerText(),/冲突/);checks.push('Report exposes conflicting evidence');
  await page.selectOption('#state','conflict');await page.fill('#search','');assert.ok(await page.locator('#rows tr').count()>0);checks.push('Conflict filter returns audit rows');
  assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage})),stored);assert.equal(await page.evaluate(()=>typeof window.__BGB_TEST__),'undefined');checks.push('Report is read-only and never runs application code or changes stored progress');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));checks.push('Mobile report fits viewport');
  await page.setViewportSize({width:1440,height:960});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));checks.push('Desktop report fits viewport');
  assert.deepEqual(errors,[]);checks.push('No browser runtime errors');
  fs.writeFileSync(path.join(__dirname,'browser-result.json'),JSON.stringify({version:'shiguang-unified-20261129-v10-r36',passed:checks.length,checks},null,2)+'\n');console.log(JSON.stringify({passed:checks.length}));
  await context.close();
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
