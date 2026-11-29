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
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:430,height:932}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.__BGB_TEST__);
  async function start(){await page.evaluate(()=>{const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';t.ui.xs=t.newSess(['U-W-M0044','U-N-S0392'],'one');t.ui.mode='extra';t.enterStudy();});}
  await start();assert.equal(await page.locator('[data-objective-explanation]').count(),0);checks.push('Explanation remains hidden before answering');
  for(const i of [1,2,3])await page.locator('[data-opt="'+i+'"]').click();
  await page.locator('[data-confirm]').click();
  const panel=page.locator('[data-objective-explanation]');
  assert.match(await panel.innerText(),/漏选\/未选本题应选项 A。选了本题不应选的 D/);
  assert.match(await panel.locator('[data-objective-summary]').innerText(),/按原始Word题库答案选ABC/);checks.push('Reported BCD selection still grades against original ABC key');
  for(const i of [0,1,2,3]){
   const option=panel.locator('[data-objective-option="'+i+'"]');
   assert.equal(await option.getAttribute('data-explanation-status'),'verified_bank');
   assert.match(await option.innerText(),/U-W-F0012/);
   assert.doesNotMatch(await option.innerText(),/未找到该选项/);
  }checks.push('All four options have contextual same-article source explanations');
  const d=panel.locator('[data-objective-option="3"]');
  assert.match(await d.innerText(),/没有保留“重车”这一条件/);
  assert.match(await d.locator('[data-correction-text]').innerText(),/标记载重90t及以上的重车/);
  assert.match((await d.locator('[data-correction-change]').allTextContents()).join(''),/重/);checks.push('D explains cargo-vs-loaded condition and highlights the changed character');
  const c=panel.locator('[data-objective-option="2"]');assert.match(await c.innerText(),/多出的字母C在原始Word中已经存在/);
  assert.match(await c.locator('[data-correction-text]').innerText(),/胜利130型架桥机/);checks.push('Original C typo is explained without rewriting the original option');
  await start();for(const i of [0,1,2])await page.locator('[data-opt="'+i+'"]').click();await page.locator('[data-confirm]').click();
  assert.match(await page.locator('[data-objective-explanation]').innerText(),/本次选择与题库答案一致/);
  await page.locator('[data-objective-explanation] > details').evaluate(e=>e.open=true);
  assert.match(await page.locator('[data-objective-option="3"]').innerText(),/D不应选/);checks.push('ABC grades correct and D remains available under other-option comparison');
  assert.deepEqual(errors,[]);checks.push('No browser runtime errors');
  fs.writeFileSync(path.join(__dirname,'browser-result.json'),JSON.stringify({version:'shiguang-unified-20261129-v10-r33',passed:checks.length,checks},null,2)+'\n');
  console.log(JSON.stringify({passed:checks.length}));await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
