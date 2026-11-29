const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(__dirname,'../..');
const reviewed=JSON.parse(fs.readFileSync(path.join(__dirname,'source-review-r41.json'),'utf8'));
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
  let checked=0;
  for(const theme of ['light','dark'])for(const row of reviewed){
   await page.evaluate(({theme,id})=>{
    document.documentElement.dataset.theme=theme;
    const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';
    t.ui.xs=t.newSess([id,'U-N-S0392'],'one');t.ui.mode='extra';t.enterStudy();
   },{theme,id:row.id});
   assert.equal(await page.locator('[data-correction-status]').count(),0,row.id+' answer hidden');
   await page.locator('[data-judge="0"]').click();
   const panel=page.locator('[data-correction-status="'+row.status+'"]');
   assert.equal(await panel.count(),1,row.id+' status');
   assert.ok((await panel.innerText()).includes(row.explanation),row.id+' explanation');
   assert.equal(await panel.locator('.judgment-source').count(),row.status==='conflict'?2:1,row.id+' provenance');
   if(row.correctedText){
    assert.equal(await panel.locator('[data-correction-text]').innerText(),row.correctedText,row.id+' full correction');
    assert.ok(await panel.locator('[data-correction-change]').count(),row.id+' color difference');
   }else assert.equal(await panel.locator('[data-correction-text]').count(),0,row.id+' no asserted correction');
   assert.match(await page.locator('body').innerText(),/回答正确/,row.id+' original answer');
   checked++;
  }
  assert.deepEqual(errors,[]);
  const result={passed:true,questionThemeCases:checked,questions:reviewed.length,originalAnswersUnchanged:true,runtimeErrors:errors};
  fs.writeFileSync(path.join(__dirname,'source-review-r41-browser-result.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));await context.close();
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
