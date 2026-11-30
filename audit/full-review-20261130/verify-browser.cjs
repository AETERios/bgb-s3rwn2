const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 const file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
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
  const sentinel={v:2,m:[[0,2]],x:'不可清除的自定义挖空'};
  await page.evaluate(sentinel=>{
    localStorage.setItem('review-r46-sentinel','preserve');
    const cfg=window.__BGB_TEST__.state.cfg;cfg.clozes||={};cfg.clozes['review-r46-sentinel']=sentinel;
  },sentinel);
  let checked=0;
  const cases=[
   {id:'j1-1515',text:/未越过/,kind:'j'},
   {id:'j1-0483',text:/15/,kind:'j'},
   {id:'U-W-J0028',text:/两台机车均按本务机车统计/,kind:'j'},
   {id:'U-W-J0261',text:/除事故车和返厂/,kind:'j'},
   {id:'U-W-J0128',text:/等待修理/,kind:'j'},
   {id:'j2-1097',text:/选项解析/,option:1,listFragment:true},
   {id:'E-D0229',text:/促改革/,option:2}
  ];
  for(const theme of ['light','dark'])for(const item of cases){
   await page.evaluate(({theme,id})=>{
    document.documentElement.dataset.theme=theme;const t=window.__BGB_TEST__;
    t.state.cfg.bank='all';t.state.cfg.scope='all';t.ui.xs=t.newSess([id,'U-N-S0392'],'one');
    t.ui.mode='extra';t.enterStudy();
   },{theme,id:item.id});
   assert.equal(await page.locator('[data-correction-status],[data-objective-explanation]').count(),0,'explanation hidden before answering');
   if(item.kind==='j')await page.locator('[data-judge="0"]').click();
   else{
    await page.locator('[data-opt="'+item.option+'"]').click();
    if(await page.locator('[data-confirm]').count())await page.locator('[data-confirm]').click();
   }
   for(const history of [false,true]){
    if(history){await page.locator('[data-next]').first().click();await page.locator('[data-history-prev]').click();}
    const panel=page.locator(item.kind==='j'?'[data-correction-status="bank_option_contrast"]':'[data-objective-explanation]');
    const body=await panel.innerText();assert.match(body,item.text);
    assert.ok(await panel.locator('.judgment-source').count()>0,'source visible');
    if(item.listFragment){
      const option=panel.locator('[data-objective-option="1"]');
      assert.doesNotMatch(await option.innerText(),/题库判该表述有误|漏了“接车线路空闲”/,'a correct list member is not a complete-condition error');
    }else assert.ok(await panel.locator('[data-correction-change]').count()>0,'differences colored');
    assert.doesNotMatch(body,/2026-11-28 已联网查找/);
    checked++;
   }
   await page.evaluate(()=>returnFromHistory());
  }
  assert.deepEqual(await page.evaluate(()=>window.__BGB_TEST__.state.cfg.clozes['review-r46-sentinel']),sentinel);
  assert.equal(await page.evaluate(()=>localStorage.getItem('review-r46-sentinel')),'preserve');
  assert.deepEqual(errors,[]);
  const result={passed:true,themeAnswerHistoryCases:checked,runtimeErrors:errors,customClozePreserved:true};
  fs.writeFileSync(path.join(__dirname,'browser-result.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
