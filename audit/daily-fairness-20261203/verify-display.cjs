const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html; charset=utf-8');fs.createReadStream(file).pipe(res);});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}),checks=[],errors=[];
 const check=(ok,name)=>{checks.push({name,ok:!!ok});};
 try{
 const context=await browser.newContext({viewport:{width:430,height:932},serviceWorkers:'block'}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 const open=async()=>{await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.__BGB_TEST__);};await open();
 await page.evaluate(()=>{const a=__BGB_TEST__,S=a.state;S.cfg.bank='all';S.cfg.scope='all';S.cfg.objectiveOnly=0;S.recs={};S.log={};S.cfg.relearning={};S.cfg.rehearsals={};S.sess=a.newSess(['U-X-M0292','U-W-J0140'],'day');a.ui.mode='day';a.enterStudy();});
 for(const i of [0,2,3])await page.locator('[data-opt="'+i+'"]').click();await page.locator('[data-confirm]').click();
 check(await page.locator('[data-objective-explanation]').count()===1,'one objective explanation panel after submission');
 const panel=page.locator('[data-objective-explanation]'),txt=await panel.innerText();
 check(txt.includes('第十四条')&&txt.includes('第十五条')&&txt.includes('挤道岔'),'single panel explains C and D accident classifications');
 check(txt.includes('一般B类以上')&&txt.includes('一般C类以上'),'higher-severity conditions remain explicit');
 check(await panel.locator('a[href="https://source.nra.gov.cn/xxgk/gkml/ztjg/gfzd/bmgz/202206/t20220624_327440.shtml"]').count()===1,'one official source link shared by all four options');
 check(!txt.includes('订正待核对')&&!txt.includes('未核实'),'verified explanation has no pending-source warning');
 await page.screenshot({path:path.join(__dirname,'accident-light.png'),fullPage:true});
 await page.evaluate(()=>document.documentElement.setAttribute('data-theme','dark'));await page.screenshot({path:path.join(__dirname,'accident-dark.png'),fullPage:true});
 await open();await page.evaluate(()=>__BGB_TEST__.startDay());
 check(await page.locator('[data-objective-explanation]').count()===1,'reload restores one explanation and submitted answer');
 await page.locator('[data-next="2"]').click();await page.locator('[data-history-prev]').click();
 check(await page.locator('[data-objective-explanation]').count()===1,'history review retains exactly one explanation');
 const migration=await page.evaluate(()=>{const a=__BGB_TEST__,S=a.state,t=today(),now=Date.now(),[mastered,weak]=poolIds().slice(0,2);S.recs={};S.cfg.relearning={};S.cfg.rehearsals={};S.cfg.exam=keyOf(t+10);S.cfg.start=keyOf(t-2);S.recs[mastered]=[t+1,4,8,3,2,Math.floor(now/60000)];S.cfg.relearning[mastered]={v:1,base:3,counts:{},active:false,step:2,streak:3,next:0,at:now,lastGrade:2};S.cfg.rehearsals[mastered]=[now,2];S.recs[weak]=[t,0,1,1,0,Math.floor((now-3600000)/60000)];S.cfg.relearning[weak]={v:1,base:1,counts:{},active:true,step:0,streak:0,next:now-60000,at:now-3600000,lastGrade:0};S.sess=a.newSess([],'day');S.sess.planVersion=9;S.sess.queue=[mastered+'|1'];const before=JSON.stringify(S.recs);a.startDay();return {version:S.sess.planVersion,removed:!S.sess.queue.slice(S.sess.pos).some(e=>qId(e)===mastered),included:S.sess.queue.slice(S.sess.pos).some(e=>qId(e)===weak),preserved:JSON.stringify(S.recs)===before};});
 for(const [k,v] of Object.entries(migration))check(k==='version'?v===10:v,'old daily session migration: '+k);
 const failed=checks.filter(x=>!x.ok);fs.writeFileSync(path.join(__dirname,'display-verification.json'),JSON.stringify({checks,errors,failed:failed.length},null,2));console.log(JSON.stringify({checks:checks.length,failed,errors}));if(failed.length||errors.length)process.exitCode=1;
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.message);server.close();process.exitCode=1;});
