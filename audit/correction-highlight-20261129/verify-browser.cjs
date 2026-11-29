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
  page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.__BGB_TEST__);
  await page.evaluate(()=>{const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';});
  async function start(id){await page.evaluate(id=>{const t=window.__BGB_TEST__;t.ui.xs=t.newSess([id,'U-N-S0392'],'one');t.ui.mode='extra';t.enterStudy();},id);}
  for(const theme of ['light','dark']){
   await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
   await start('U-W-J0267');assert.equal(await page.locator('[data-correction-text]').count(),0);
   await page.locator('[data-judge="0"]').click();
   const panel=page.locator('[data-correction-status="verified_word"]'),key=panel.locator('.correction-key'),full=panel.locator('[data-correction-text]');
   assert.match(await key.innerText(),/订正要点.*6小时/);
   assert.ok((await key.locator('[data-correction-change]').allTextContents()).some(text=>text.includes('6')));
   assert.ok((await full.locator('[data-correction-change]').allTextContents()).some(text=>text.includes('6')));
   const expected=await page.evaluate(()=>window.__BGB_TEST__.corrections.get('U-W-J0267').correctedText);
   assert.equal(await full.textContent(),expected);
   const style=await key.evaluate(e=>{const mark=e.querySelector('mark');return {size:parseFloat(getComputedStyle(e).fontSize),normal:getComputedStyle(e).color,changed:getComputedStyle(mark).color,weight:Number(getComputedStyle(mark).fontWeight)};});
   assert.ok(style.size>=16,JSON.stringify(style));assert.notEqual(style.normal,style.changed);assert.ok(style.weight>=700);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await panel.screenshot({path:path.join(__dirname,'reported-'+theme+'.png')});
   assert.ok(await page.locator('[data-next]').first().evaluate(e=>e===document.activeElement));
   await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>window.__BGB_TEST__.ui.xs.pos),1);
   checks.push(theme+': reported 5→6 correction is normal-size, colored/bold in summary and full source, text unchanged, no overflow, Enter works');
  }
  await start('U-W-J0049');await page.locator('[data-judge="0"]').click();
  const full=page.locator('[data-correction-text]');
  assert.ok((await full.locator('[data-correction-change]').allTextContents()).some(text=>text.includes('支配')));
  checks.push('Cross-question judgment highlights the whole changed term 支配');
  await start('U-N-S0392');await page.locator('[data-opt="3"]').click();
  const choice=page.locator('[data-objective-option="2"] [data-correction-text]');
  assert.ok((await choice.locator('[data-correction-change]').allTextContents()).some(text=>text.includes('补机')));
  checks.push('Choice explanation highlights changed 补机 in the corrected definition');
  await start('U-W-J0007');await page.locator('[data-judge="0"]').click();
  assert.equal(await page.locator('[data-correction-status="pending"] [data-correction-change]').count(),0);
  assert.deepEqual(errors,[]);checks.push('Pending corrections retain pending status with no asserted highlights; no runtime errors');
  const result={version:'shiguang-unified-20261129-v10-r32',passed:checks.length,checks};
  fs.writeFileSync(path.join(__dirname,'browser-result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({passed:checks.length}));await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
