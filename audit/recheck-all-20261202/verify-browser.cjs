const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname,p=path.resolve(root,'.'+(name==='/'?'/index.html':name));if(!p.startsWith(root+path.sep)||!fs.existsSync(p)){res.writeHead(404).end();return;}res.setHeader('Content-Type',p.endsWith('.js')?'text/javascript':p.endsWith('.json')?'application/json':'text/html;charset=utf-8');res.end(fs.readFileSync(p));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{const context=await browser.newContext({serviceWorkers:'block',viewport:{width:430,height:932}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.__BGB_TEST__);let checks=0;
const cases=[
 ['U-W-J0304','pending','不能仅凭省略这一括注'],
 ['U-W-J0082','pending','不能把本题的“最低”猜改为“最高”'],
 ['U-W-J0340','pending','措辞变化'],
 ['U-N-J0190','verified_web','分子、分母颠倒'],
 ['j2-1220','verified_web','应接入规定线路'],
 ['j1-1322','conflict','两题文字相同而答案相反'],
 ['j2-0312','conflict','与2014版《技规》第256条一致'],
 ['dv-0231','verified_calculation','705.1'],
 ['dv-0336','verified_calculation','274.9'],
 ['dv-0361','pending','原始简答题'],
 ['U-G-J0001','pending','运营企业'],
];
// Select a real unresolved enterprise item instead of relying on sequential IDs.
const ledger=JSON.parse(fs.readFileSync(path.join(__dirname,'review.json'),'utf8'));cases[10][0]=ledger.entries.find(e=>e.reason.includes('运营企业')&&e.after==='pending').id;
for(const theme of ['light','dark'])for(const [id,status,expected] of cases){
 await page.evaluate(({theme,id})=>{document.documentElement.dataset.theme=theme;const t=window.__BGB_TEST__;t.state.cfg.bank='all';t.state.cfg.scope='all';t.ui.xs=t.newSess([id,'U-N-S0392'],'one');t.ui.mode='extra';t.enterStudy();},{theme,id});assert.equal(await page.locator('[data-correction-status]').count(),0,id+' hidden before answer');await page.locator('[data-judge="0"]').click();
 for(const history of [false,true]){if(history){await page.locator('[data-next]').first().click();await page.locator('[data-history-prev]').click();}const panel=page.locator('[data-correction-status]');assert.equal(await panel.count(),1,id);assert.equal(await panel.getAttribute('data-correction-status'),status,id);const text=await panel.innerText();assert(text.includes(expected),id+': '+expected);
 if(status==='pending'||status==='conflict'){assert.equal(await panel.locator('[data-correction-text]').count(),0,id);assert(!text.includes('完整订正原文'),id);}
 if(status==='verified_calculation'){assert(text.includes('为什么错 · 计算复核'));assert(!text.includes('完整订正原文'));}
 if(id==='U-W-J0304'){assert.equal(await panel.locator('[data-source-comparison]').count(),1);assert(text.includes('报铁路局集团公司备案'));}
 if(id==='U-N-J0190'){assert(text.includes('对应条文（所引版本）'));assert(await panel.locator('a[href*="#page="]').count());}
 checks++;
 }await page.evaluate(()=>returnFromHistory());
}
const saved=await page.evaluate(()=>localStorage.getItem('jidiao-bgb-app-v1'));assert(saved&&JSON.parse(saved).cfg,'learning storage preserved');
await page.goto('http://127.0.0.1:'+server.address().port+'/audit/recheck-all-20261202/report.html');assert.equal(await page.locator('tbody tr').count(),490);await page.locator('#q').fill('dv-0231');assert.equal(await page.locator('tbody tr:visible').count(),1);assert((await page.locator('tbody').innerText()).includes('981.6'));await page.locator('#q').fill('');await page.locator('#s').selectOption('verified_calculation');assert.equal(await page.locator('tbody tr:visible').count(),26);
assert.deepEqual(errors,[]);const result={passed:true,themeAnswerHistoryCases:checks,reportFilteringChecks:3,learningStoragePreserved:true,runtimeErrors:errors};fs.writeFileSync(path.join(__dirname,'browser-verification.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e.stack);server.close();process.exitCode=1;});
