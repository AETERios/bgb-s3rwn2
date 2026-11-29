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
  const count=async()=>Number(await page.locator('[data-learned-total]').innerText());
  const home=async()=>page.evaluate(()=>{const t=window.__BGB_TEST__;t.ui.studying=false;t.ui.annotating=false;t.ui.tab='today';t.render();});
  await page.evaluate(()=>{const t=window.__BGB_TEST__;t.state.recs={};t.state.cfg.bank='all';t.state.cfg.scope='all';t.render();});
  assert.equal(await count(),0);checks.push('No learning records displays zero');
  const fixture=await page.evaluate(()=>{
   const t=window.__BGB_TEST__,d=JSON.parse(document.getElementById('bank-data').textContent).dup;
   const pair=Object.entries(d).find(([from,to])=>!d[to]),aliases=new Set([...Object.keys(d),...Object.values(d)]);
   const ids=['U-W-J0049','U-N-S0392',t.questions.find(q=>q.k==='f'&&!aliases.has(q.i)).i].filter(id=>!aliases.has(id));
   const rec=[99999,4,1,0,2,12345678];
   for(const id of ids)t.state.recs[id]=rec.slice();
   t.state.recs[pair[0]]=rec.slice();t.state.recs[pair[1]]=rec.slice();t.state.recs['historic-retained-question']=rec.slice();
   const before=JSON.stringify(t.state);t.render();
   return {expected:ids.length+2,reviewId:'U-N-S0392',unchanged:before===JSON.stringify(t.state)};
  });
  assert.equal(await count(),fixture.expected);assert.ok(fixture.unchanged);
  checks.push('All-bank historical records counted once; migrated duplicate aliases deduplicated without mutating records');
  for(const bank of ['key','operations','misc','jidiao','all']){await page.selectOption('#s-bank-plan',bank);assert.equal(await count(),fixture.expected);}
  checks.push('Global count remains stable across all five bank filters');
  async function answer(id){
   const answer=await page.evaluate(id=>{const t=window.__BGB_TEST__;t.ui.xs=t.newSess([id,'U-N-S0392'],'one');t.ui.mode='extra';t.enterStudy();return t.studyQuestion(t.QMAP.get(id)).a;},id);
   await page.locator('[data-opt="'+answer+'"]').click();await page.keyboard.press('Enter');await home();
  }
  await answer(fixture.reviewId);assert.equal(await count(),fixture.expected);
  const newId=await page.evaluate(()=>{const t=window.__BGB_TEST__,d=JSON.parse(document.getElementById('bank-data').textContent).dup,aliases=new Set([...Object.keys(d),...Object.values(d)]);return t.questions.find(q=>q.k==='c'&&Number.isInteger(q.a)&&!t.state.recs[q.i]&&!aliases.has(q.i)&&t.practiceEligible(q.i)).i;});
  await answer(newId);assert.equal(await count(),fixture.expected+1);
  checks.push('Completing a new question increases the count; reviewing an existing question does not');
  await page.evaluate(()=>window.__BGB_TEST__.saveLocal());await page.reload();await page.waitForFunction(()=>window.__BGB_TEST__);await home();assert.equal(await count(),fixture.expected+1);
  checks.push('Accumulated progress survives reload through existing storage');
  for(const viewport of [{width:430,height:932},{width:1440,height:900}]){
   await page.setViewportSize(viewport);assert.ok(await page.locator('[data-home-learned]').isVisible());
   assert.ok(await page.locator('[data-home-learned]').evaluate(e=>e.getBoundingClientRect().bottom<innerHeight));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await page.setViewportSize({width:430,height:932});await page.screenshot({path:path.join(__dirname,'home-mobile.png')});
  assert.deepEqual(errors,[]);checks.push('Count is visible without scrolling on desktop/mobile; no overflow or runtime errors');
  const result={version:'shiguang-unified-20261129-v10-r31',passed:checks.length,checks};
  fs.writeFileSync(path.join(__dirname,'browser-result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({passed:checks.length}));await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
