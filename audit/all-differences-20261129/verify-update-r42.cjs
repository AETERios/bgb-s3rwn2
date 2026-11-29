const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(__dirname,'../..');let release='r42';
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 const file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html;charset=utf-8');
 res.setHeader('Cache-Control','no-store');let body=fs.readFileSync(file);
 if(name==='/'||name==='/index.html'||name==='/sw.js')body=Buffer.from(body.toString().replaceAll('shiguang-unified-20261129-v10-r42','shiguang-unified-20261129-v10-'+release));
 res.end(body);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const context=await browser.newContext({viewport:{width:430,height:932}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.waitForFunction(()=>window.__BGB_TEST__);
  await page.waitForFunction(()=>navigator.serviceWorker.controller);
  await page.evaluate(()=>checkAppUpdate(true));
  assert.equal(await page.locator('#app-update-notice').count(),0);
  for(const theme of ['light','dark']){
   await page.evaluate(theme=>{document.documentElement.dataset.theme=theme;const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';t.ui.xs=t.newSess(['U-N-J0252','U-N-S0392'],'one');t.ui.mode='extra';t.enterStudy();},theme);
   await page.locator('[data-judge="0"]').click();
   const panel=page.locator('[data-correction-status="original_correction"]');
   assert.match(await panel.innerText(),/错在“不包括”/);
   await page.locator('[data-next]').first().click();
   await page.locator('[data-history-prev]').click();
   assert.match(await panel.innerText(),/判断表第389行E列/);
   assert.match(await panel.locator('[data-correction-text]').innerText(),/（包括单机牵引车辆）/);
   assert.equal(await page.locator('[data-correction-status="pending"]').count(),0);
   await page.evaluate(()=>returnFromHistory());
  }
  const before=await page.evaluate(()=>{const t=window.__BGB_TEST__;t.state.cfg.mnemonics={...(t.state.cfg.mnemonics||{}),'update-test':'更新保留笔记'};t.saveLocal();return {cfg:t.state.cfg,recs:t.state.recs};});
  release='r43';
  await page.evaluate(()=>{UPDATE_CHECKED_AT=0;document.dispatchEvent(new Event('visibilitychange'));});
  await page.waitForFunction(()=>document.getElementById('app-update-notice'));
  assert.match(await page.locator('#app-update-notice').innerText(),/暂停本轮后/);
  assert.equal(await page.locator('[data-load-update]').count(),0);
  assert.equal(await page.evaluate(()=>window.__BGB_TEST__.ui.studying),true);
  await page.evaluate(()=>pauseStudy());
  await page.locator('[data-load-update]').click();
  await page.waitForURL(/app-version=shiguang-unified-20261129-v10-r43/,{timeout:65000});
  await page.waitForFunction(()=>window.__BGB_TEST__ && APP_VERSION.endsWith('r43'));
  const after=await page.evaluate(()=>({cfg:window.__BGB_TEST__.state.cfg,recs:window.__BGB_TEST__.state.recs}));
  assert.deepEqual(after.cfg,before.cfg);assert.deepEqual(after.recs,before.recs);assert.deepEqual(errors,[]);
  await context.setOffline(true);await page.reload();await page.waitForFunction(()=>window.__BGB_TEST__);
  assert.equal(await page.evaluate(()=>APP_VERSION),'shiguang-unified-20261129-v10-r43');
  const result={passed:true,historyThemes:2,foregroundUpdateDetected:true,noAutomaticReloadDuringStudy:true,updateNavigation:true,recordsAndSettingsPreserved:true,offlineReopen:true,runtimeErrors:errors};
  fs.writeFileSync(path.join(__dirname,'update-r42-result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
