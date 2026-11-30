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
  for(const theme of ['light','dark'])for(const id of ['U-W-J0178','U-W-J0358','U-N-J0252']){
   await page.evaluate(({theme,id})=>{
    document.documentElement.dataset.theme=theme;const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';
    t.ui.xs=t.newSess([id,'U-N-S0392'],'one');t.ui.mode='extra';t.enterStudy();
   },{theme,id});
   assert.equal(await page.locator('[data-correction-status]').count(),0,'hidden before answer');
   await page.locator('[data-judge="0"]').click();
   const status=id==='U-N-J0252'?'original_correction':'pending';
   const panel=page.locator('[data-correction-status="'+status+'"]');
   for(const history of [false,true]){
    if(history){await page.locator('[data-next]').first().click();await page.locator('[data-history-prev]').click();}
    const body=await panel.innerText();
    if(id==='U-N-J0252'){
     assert.match(body,/错在“不包括”/);assert.match(body,/判断表第389行E列/);
     assert.match(await panel.locator('[data-correction-text]').innerText(),/（包括单机牵引车辆）/);
    }else{
     assert.match(body,/已找到题库对照 · 原条款待核对/);
     assert.equal(await panel.locator('[data-correction-text]').count(),0,'no invented full correction');
     assert.equal(await panel.locator('[data-source-comparison]').count(),id==='U-W-J0178'?2:1);
     assert.equal(await panel.locator('.judgment-source').count(),1);
     assert.doesNotMatch(body,/2026-11-28 已联网查找/);
     if(id==='U-W-J0178'){assert.match(body,/零下10℃/);assert.match(body,/72小时/);assert.match(body,/第86条/);}
     else{assert.match(body,/三日内检修计划交路/);assert.match(body,/第73条、第71条/);}
    }
    checked++;
   }
   await page.evaluate(()=>returnFromHistory());
  }
  assert.deepEqual(errors,[]);
  const result={passed:true,questionThemeHistoryCases:checked,runtimeErrors:errors};
  fs.writeFileSync(path.join(__dirname,'reported-r44-browser-result.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
