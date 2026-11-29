const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname,file=path.resolve(root,'.'+(name==='/'?'/index.html':name));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.json')?'application/json':'text/html;charset=utf-8');res.end(fs.readFileSync(file));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:430,height:932}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));const base='http://127.0.0.1:'+server.address().port;
 await page.goto(base);await page.waitForFunction(()=>window.__BGB_TEST__);
 const coverage=await page.evaluate(()=>{const originals=JIDIAO.originals.filter(s=>s.sourceId.startsWith('JM-X-'));let linked=0;for(const source of originals){const html=competitionAttributionHTML({i:source.practiceId});if(!html.includes('data-competition-attribution="'+source.sourceId+'"'))throw Error(source.sourceId);linked++;}return linked;});assert.equal(coverage,3038);
 for(const kind of ['c','m','f','j']){
  await page.evaluate(kind=>{const t=window.__BGB_TEST__,source=JIDIAO.originals.find(s=>s.sourceId.startsWith('JM-X-')&&s.kind===kind);t.state.cfg.bank='all';t.state.cfg.scope='all';t.ui.xs=t.newSess([source.practiceId,'U-N-S0392'],'one');t.ui.mode='extra';t.enterStudy();},kind);
  assert.match(await page.locator('[data-competition-attribution]').innerText(),/原题出处：.*铁路机车调度规则/s);assert.match(await page.locator('[data-competition-attribution]').innerText(),/具体条文：/);
  assert.equal(await page.locator('[data-correction-status]').count(),0);
 }
 await page.evaluate(()=>{const t=window.__BGB_TEST__;t.ui.xs=t.newSess(['U-N-J0252','U-N-S0392'],'one');t.ui.mode='extra';t.enterStudy();});await page.locator('[data-judge="0"]').click();await page.locator('[data-next]').first().click();await page.locator('[data-history-prev]').click();
 assert.match(await page.locator('[data-competition-attribution]').innerText(),/第三十七条/);assert.match(await page.locator('[data-competition-attribution]').innerText(),/203号/);assert.match(await page.locator('[data-correction-status]').innerText(),/错在“不包括”/);
 const merged=await page.evaluate(()=>jmOriginalHTML(JM_ORIGINALS.get('JM-X-S0180')));assert.match(merged,/106号/);assert.match(merged,/原题出处/);
 const bank=await page.evaluate(()=>{pauseStudy();ui.tab='bank';ui.sBank='all';ui.sScope='all';ui.search='机务段所在地设机车调度室';render();return true;});await page.locator('[data-open="U-X-S0001"]').click();assert.match(await page.locator('#app').innerText(),/原题出处：/);
 const desktop=await context.newPage();desktop.on('pageerror',e=>errors.push(e.message));await desktop.goto(base+'/desktop.html');await desktop.waitForFunction(()=>typeof sourceMap!=='undefined'&&sourceMap.has('JM-X-S0180'));
 await desktop.evaluate(()=>{const source=sourceMap.get('JM-X-S0180'),group=[...groupMap.values()].find(g=>g.originals.includes(source.sourceId));openGroup(group.id);});
 // Verify the original-question header helper used by the desktop pane, regardless of its group's primary type.
 const desktopHTML=await desktop.evaluate(()=>questionHTML(sourceMap.get('JM-X-S0180')));assert.match(desktopHTML,/106号/);assert.match(desktopHTML,/原题出处/);
 assert.deepEqual(errors,[]);const result={passed:true,sourceRowsLinked:coverage,practiceTypes:4,historyAttribution:true,multilineArticlePreserved:true,expandedBank:true,mergedOriginals:true,desktop:true,runtimeErrors:errors};fs.writeFileSync(path.join(__dirname,'browser-verification.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));await context.close();
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
