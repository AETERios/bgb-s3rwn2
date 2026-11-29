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
  await page.evaluate(()=>{const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';t.ui.xs=t.newSess(['U-W-J0045','U-W-J0267'],'one');t.ui.mode='extra';t.enterStudy();});
  assert.equal(await page.locator('[data-correction-status]').count(),0);checks.push('No correction or answer exposed before answering');
  const before=await page.evaluate(()=>JSON.stringify(window.__BGB_TEST__.state.recs));
  await page.locator('[data-judge="1"]').click();
  const panel=page.locator('[data-correction-status="bank_option_contrast"]');
  assert.match(await panel.innerText(),/错在公式末尾多了“×2”/);
  assert.equal(await panel.locator('.judgment-difference del').innerText(),'×2');
  assert.match(await panel.locator('[data-correction-text]').innerText(),/机车全周转时间之和÷机车周转次数$/);
  assert.doesNotMatch(await panel.locator('[data-correction-text]').innerText(),/×2/);checks.push('Wrong true selection receives exact ×2 deletion and complete corrected formula');
  assert.match(await panel.innerText(),/U-X-F0397/);assert.match(await panel.innerText(),/U-N-S0587/);
  assert.doesNotMatch(await panel.innerText(),/尚未核实|待核对|未能完整覆盖/);
  await panel.locator('details').last().evaluate(e=>e.open=true);
  assert.match(await panel.innerText(),/平均全周转时间计算方法正确的是/);checks.push('Both source IDs and original correct choice can be inspected; stale pending text removed');
  assert.equal(await page.evaluate(()=>JSON.stringify(window.__BGB_TEST__.state.recs)),before);checks.push('Showing correction does not independently write learning records');
  await page.locator('[data-next]').click();await page.locator('[data-history-prev]').click();
  assert.match(await page.locator('[data-history-review]').innerText(),/错在公式末尾多了“×2”/);checks.push('Previous-question history displays the corrected explanation');
  assert.deepEqual(errors,[]);checks.push('No browser runtime errors');
  fs.writeFileSync(path.join(__dirname,'browser-result.json'),JSON.stringify({version:'shiguang-unified-20261129-v10-r35',passed:checks.length,checks},null,2)+'\n');console.log(JSON.stringify({passed:checks.length}));await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
