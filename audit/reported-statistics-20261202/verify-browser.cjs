const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname,p=path.resolve(root,'.'+(name==='/'?'/index.html':name));if(!p.startsWith(root+path.sep)||!fs.existsSync(p)){res.writeHead(404).end();return;}res.setHeader('Content-Type',p.endsWith('.js')?'text/javascript':'text/html;charset=utf-8');res.end(fs.readFileSync(p));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{const context=await browser.newContext({serviceWorkers:'block',viewport:{width:430,height:932}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.__BGB_TEST__);let checks=0;
for(const theme of ['light','dark'])for(const id of ['U-W-J0304','U-W-J0082','U-W-J0145']){
 await page.evaluate(({theme,id})=>{document.documentElement.dataset.theme=theme;const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';t.ui.xs=t.newSess([id,'U-N-S0392'],'one');t.ui.mode='extra';t.enterStudy();},{theme,id});assert.equal(await page.locator('[data-correction-status]').count(),0,id+' hidden before answer');await page.locator('[data-judge="0"]').click();
 for(const history of [false,true]){if(history){await page.locator('[data-next]').first().click();await page.locator('[data-history-prev]').click();}const panel=page.locator('[data-correction-status]');assert.equal(await panel.count(),1);const text=await panel.innerText();
 if(id==='U-W-J0304'){assert.equal(await panel.getAttribute('data-correction-status'),'pending');assert(text.includes('已找到规章原文 · 标错依据待核对'));assert(text.includes('报铁路局集团公司备案'));assert(text.includes('不能仅凭省略这一括注'));assert(!text.includes('尚未核实与本题版本'));assert.equal(await panel.locator('[data-correction-text]').count(),0);assert.equal(await panel.locator('[data-source-comparison]').count(),1);assert((await panel.locator('.judgment-source a').first().getAttribute('href')).endsWith('#page=16'));if(!history)await page.screenshot({path:path.join(__dirname,'reported-'+theme+'.png'),fullPage:true});}
 else if(id==='U-W-J0145'){assert.equal(await panel.getAttribute('data-correction-status'),'verified_web');assert(text.includes('为什么错 · 联网原文核对'));assert(!text.includes('已找到规章原文 · 标错依据待核对'));}
 else {assert.equal(await panel.getAttribute('data-correction-status'),'pending');assert(!text.includes('已找到规章原文 · 标错依据待核对'));}
 checks++;
 }await page.evaluate(()=>returnFromHistory());
}
assert.deepEqual(errors,[]);const result={passed:true,themeAnswerHistoryCases:checks,runtimeErrors:errors};fs.writeFileSync(path.join(__dirname,'browser-verification.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e.message);server.close();process.exitCode=1;});
