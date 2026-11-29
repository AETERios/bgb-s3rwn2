const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 const f=path.resolve(root,'.'+(name==='/'?'/index.html':name));
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html;charset=utf-8');res.end(fs.readFileSync(f));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const checks=[];
 try{
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:900}});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.__BGB_TEST__);
  const metadata=await page.evaluate(()=>{
   const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';
   const e=JSON.parse(document.getElementById('objective-explanation-data').textContent).entries;
   const em=new Map(e.map(x=>[x.id,x]));
   const all=t.questions.filter(q=>t.practiceEligible(q.i)).map(q=>t.studyQuestion(q));
   return {pending:all.find(q=>q.k==='c'&&!em.has(q.i)&&!q.x),multi:all.find(q=>q.k==='m'&&q.a.length>=2),reference:e.flatMap(e=>e.options.filter(o=>o.status==='reference'&&o.relation==='verbatim').map(o=>({id:e.id,index:o.index}))).find(r=>all.some(q=>q.i===r.id&&q.k==='c'))};
  });
  async function start(id){await page.evaluate(id=>{const t=window.__BGB_TEST__;t.ui.xs=t.newSess([id,'U-N-S0392'],'one');t.ui.mode='extra';t.enterStudy();},id);}
  const panel=()=>page.locator('[data-objective-explanation]');
  await start('U-N-S0392');assert.equal(await panel().count(),0);
  assert.deepEqual(await page.locator('[data-opt]').allTextContents(),[
   'A机车总走行公里：为沿线走行公里及换算走行公里之和',
   'B本务机走行公里：为牵引列车的本务机车走行公里',
   'C沿线走行公里：为本务、单机、重联和附挂走行公里之和',
   'D换算走行公里：为按机车台小时换算的走行公里']);
  await page.locator('[data-opt="3"]').click();
  assert.match(await panel().innerText(),/C把“补机”换成了“附挂”/);
  const c=panel().locator('[data-objective-option="2"]'),d=panel().locator('[data-objective-option="3"]');
  assert.ok(await c.isVisible());assert.ok(await d.isVisible());
  assert.match(await c.innerText(),/本题应选（未选）/);assert.match(await c.innerText(),/U-W-F0039/);assert.match(await c.innerText(),/单机（含有动力附挂）、重联和补机/);
  assert.match(await d.innerText(),/本题不应选（已选）/);assert.match(await d.innerText(),/D是符合题库原文的定义/);assert.match(await d.innerText(),/U-W-F0213/);
  assert.equal(await page.evaluate(()=>window.__BGB_TEST__.ui.card.correct),false);
  await page.setViewportSize({width:430,height:932});await panel().screenshot({path:path.join(__dirname,'mobile-review.png')});await page.setViewportSize({width:1440,height:900});
  assert.ok(await page.locator('[data-next]').first().evaluate(e=>e===document.activeElement));
  await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>window.__BGB_TEST__.ui.xs.bad),1);
  checks.push('Screenshot question explains both false C and true-but-not-asked D, cites original sources and preserves wrong grading');
  await start('U-N-S0392');await page.locator('[data-opt="2"]').click();
  assert.equal(await page.evaluate(()=>window.__BGB_TEST__.ui.card.correct),true);
  assert.match(await c.innerText(),/本题应选（已选）/);assert.match(await panel().innerText(),/C把“补机”换成了“附挂”/);
  checks.push('The explanation also appears after a correct answer to a negative-stem question');
  await start(metadata.pending.i);await page.locator('[data-opt="'+((metadata.pending.a+1)%metadata.pending.o.length)+'"]').click();
  assert.ok(await panel().locator('[data-explanation-status="pending"]').count());
  assert.match(await panel().innerText(),/错误原因待核对/);
  checks.push('Unsupported options explicitly remain pending without invented factual corrections');
  await start(metadata.reference.id);await page.locator('[data-opt="'+metadata.reference.index+'"]').click();
  assert.match(await panel().locator('[data-objective-option="'+metadata.reference.index+'"]').innerText(),/逐字对应的题库原文/);
  assert.equal(await panel().locator('[data-objective-option="'+metadata.reference.index+'"]').getAttribute('data-explanation-status'),'reference');
  checks.push('Automatic exact matches are labelled reference evidence, not verified semantic explanations');
  await start(metadata.multi.i);await page.locator('[data-opt="'+metadata.multi.a[0]+'"]').click();assert.equal(await panel().count(),0);
  await page.locator('[data-confirm]').click();assert.match(await panel().innerText(),/漏选\/未选本题应选项/);
  checks.push('Multiple choice explanations appear only on confirmation and distinguish missed selections');
  assert.deepEqual(errors,[]);checks.push('No browser errors');
  const result={version:'shiguang-unified-20261129-v10-r29',passed:checks.length,checks};
  fs.writeFileSync(path.join(__dirname,'browser-result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
  await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
