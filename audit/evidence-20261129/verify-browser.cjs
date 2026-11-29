const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(__dirname,'../..'),checks=[];
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 const f=path.resolve(root,'.'+(name==='/'?'/index.html':name));
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html;charset=utf-8');res.end(fs.readFileSync(f));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:430,height:932}});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.__BGB_TEST__);
  await page.evaluate(()=>{const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';});
  async function start(id){await page.evaluate(id=>{const t=window.__BGB_TEST__;t.ui.xs=t.newSess([id,'U-N-S0392'],'one');t.ui.mode='extra';t.enterStudy();},id);}
  const panel=()=>page.locator('[data-objective-explanation]');
  const openSources=async locator=>locator.evaluate(e=>e.querySelectorAll('details').forEach(d=>d.open=true));
  await start('U-W-J0049');assert.equal(await page.locator('[data-correction-status]').count(),0);
  await page.locator('[data-judge="1"]').click();
  const correction=page.locator('[data-correction-status="bank_option_contrast"]');
  assert.equal(await correction.count(),1);await openSources(correction);
  const text=await correction.innerText();
  for(const needle of ['配属','支配','U-X-S0624','U-N-J0136','采用选项：B · 支配','该题给定答案：B','该题给定答案：正确'])assert.ok(text.includes(needle),needle);
  assert.ok(!text.includes('尚未核实')&&!text.includes('订正待核对'));
  await correction.screenshot({path:path.join(__dirname,'judgment-review.png')});
  assert.ok(await page.locator('[data-next]').first().evaluate(e=>e===document.activeElement));
  await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>window.__BGB_TEST__.ui.xs.pos),1);
  checks.push('Reported false judgment explains 配属→支配, shows original option/answer evidence only after grading, and Enter advances');
  await start('U-N-S0392');assert.equal(await panel().count(),0);
  await page.locator('[data-opt="3"]').click();await openSources(panel());
  const negativeText=await panel().innerText();
  assert.match(negativeText,/C把“补机”换成了“附挂”/);
  const a=panel().locator('[data-objective-option="0"]'),c=panel().locator('[data-objective-option="2"]'),d=panel().locator('[data-objective-option="3"]');
  assert.match(await a.innerText(),/本题不应选.*题库认可该表述/);
  assert.match(await a.innerText(),/该题要求选错误表述.*正确（非答案项）/);
  assert.match(await c.innerText(),/本题应选.*题库判该表述有误/);
  assert.match(await d.innerText(),/本题不应选.*题库认可该表述/);
  assert.equal(await page.evaluate(()=>window.__BGB_TEST__.ui.card.correct),false);
  await panel().screenshot({path:path.join(__dirname,'choice-review.png')});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  checks.push('Negative-stem question marks A/B/D true and C false; every option remains inspectable without mobile overflow');
  const samples=await page.evaluate(()=>{
   const t=window.__BGB_TEST__,entries=JSON.parse(document.getElementById('objective-explanation-data').textContent).entries,out={};
   for(const e of entries)if(t.practiceEligible(e.id))for(const o of e.options)if(!out[o.status])out[o.status]={id:e.id,index:o.index};
   return out;
  });
  for(const status of ['answer_reconstruction','bank_option_contrast','bank_supported','conflict','pending']){
   const sample=samples[status];assert.ok(sample,status);await start(sample.id);
   await page.locator('[data-opt="'+sample.index+'"]').click();await openSources(panel());
   const option=panel().locator('[data-objective-option="'+sample.index+'"]');assert.equal(await option.getAttribute('data-explanation-status'),status);
   const text=await option.innerText();
   if(status==='answer_reconstruction')assert.match(text,/尚缺独立原文/);
   if(status==='conflict')assert.match(text,/真伪有冲突|同时判真和判假/);
   if(status==='pending')assert.match(text,/待核对/);
   if(status==='bank_option_contrast')assert.match(text,/依据其他题给定答案交叉核对/);
   checks.push('Rendered evidence status: '+status);
  }
  assert.deepEqual(errors,[]);checks.push('No runtime browser errors with compact source-table loading');
  const result={version:'shiguang-unified-20261129-v10-r30',passed:checks.length,checks};
  fs.writeFileSync(path.join(__dirname,'browser-result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({passed:checks.length}));
  await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
