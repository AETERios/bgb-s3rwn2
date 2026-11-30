const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':'text/html;charset=utf-8');res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:430,height:932}});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.__BGB_TEST__);
  let checked=0;
  for(const theme of ['light','dark'])for(const id of ['U-W-J0128']){
   await page.evaluate(({theme,id})=>{
    document.documentElement.dataset.theme=theme;const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';
    t.ui.xs=t.newSess([id,'U-N-S0392'],'one');t.ui.mode='extra';t.enterStudy();
   },{theme,id});
   assert.equal(await page.locator('[data-correction-status]').count(),0,'hidden before answer');
   await page.locator('[data-judge="0"]').click();
   const status='bank_option_contrast';
   const panel=page.locator('[data-correction-status="'+status+'"]');
   for(const history of [false,true]){
    if(history){await page.locator('[data-next]').first().click();await page.locator('[data-history-prev]').click();}
    const body=await panel.innerText();
    assert.match(body,/错在“等待检修交车”，应为“等待修理”/);
    assert.match(body,/多选表第371行/);assert.match(body,/第十八条/);assert.match(body,/原Word题干标第19条/);
    assert.match(await panel.locator('[data-correction-text]').innerText(),/检修机车：为等待修理和修理中的机车。/);
    assert.equal(await panel.locator('.judgment-source').count(),3);
    assert.ok(await panel.locator('[data-correction-change]').count()>0,'colored differences');
    assert.doesNotMatch(body,/订正待核对|2026-11-28 已联网查找/);
    checked++;
   }
   await page.evaluate(()=>returnFromHistory());
  }
  assert.deepEqual(errors,[]);
  const result={passed:true,questionThemeHistoryCases:checked,runtimeErrors:errors};
  fs.writeFileSync(path.join(__dirname,'repair-r45-browser-result.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
