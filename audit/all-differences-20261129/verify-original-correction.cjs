const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 const file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':'text/html;charset=utf-8');
 res.end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:430,height:932}});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.waitForFunction(()=>window.__BGB_TEST__);
  for(const theme of ['light','dark']){
   await page.evaluate(theme=>{
    document.documentElement.dataset.theme=theme;
    const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';
    t.ui.xs=t.newSess(['U-N-J0252','U-N-S0392'],'one');t.ui.mode='extra';t.enterStudy();
   },theme);
   assert.equal(await page.locator('[data-correction-status]').count(),0);
   await page.locator('[data-judge="0"]').click();
   const panel=page.locator('[data-correction-status="original_correction"]');
   assert.match(await panel.innerText(),/错在“不包括”/);
   assert.match(await panel.innerText(),/判断表第389行E列/);
   assert.equal(await page.locator('[data-correction-status="pending"]').count(),0);
   assert.match(await panel.locator('[data-correction-text]').innerText(),/（包括单机牵引车辆）/);
   assert.ok((await panel.locator('[data-correction-change]').allTextContents()).some(text=>text.includes('包括')));
   assert.match(await page.locator('body').innerText(),/回答正确/);
   assert.equal(await page.evaluate(()=>window.__BGB_TEST__.QMAP.get('U-N-J0252').a),0);
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({passed:true,themes:['light','dark'],question:'U-N-J0252',answerUnchanged:true}));
  await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
