const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404).end();return;}res.setHeader('Content-Type',p.endsWith('.js')?'text/javascript':'text/html;charset=utf-8');res.end(fs.readFileSync(p));});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}),errors=[],checks=[];
 const check=(v,label)=>{assert(v,label);checks.push(label);};
 try{
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1000,height:900}}),page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  const open=async()=>{await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');await page.waitForFunction(()=>window.__BGB_TEST__);};await open();
  const decisions=JSON.parse(fs.readFileSync(path.join(__dirname,'decisions.json'),'utf8'));
  const cases=[...decisions.map(d=>({id:d.id,status:'verified_web',correction:true})),{id:'U-W-J0047',status:'verified_web',correction:true},{id:'U-W-J0105',status:'pending',correction:false},{id:'U-W-J0082',status:'pending',correction:false}];
  for(const theme of ['light','dark'])for(const item of cases){
   await page.evaluate(({theme,id})=>{document.documentElement.dataset.theme=theme;const a=__BGB_TEST__,S=a.state;S.cfg.bank='all';S.cfg.scope='all';S.cfg.objectiveOnly=0;S.recs={};S.log={};S.cfg.relearning={};S.cfg.rehearsals={};S.sess=a.newSess([id,'U-W-J0140'],'day');a.ui.mode='day';a.enterStudy();},{theme,id:item.id});
   await page.locator('[data-judge="1"]').click();
   for(const mode of ['submitted','history']){
    if(mode==='history'){await page.locator('[data-next="0"]').click();await page.locator('[data-history-prev]').click();}
    const panel=page.locator('[data-correction-status]');
    check(await panel.count()===1&&await panel.getAttribute('data-correction-status')===item.status,theme+' '+item.id+' '+mode+' one panel with correct evidence status');
    check(await panel.locator('[data-correction-text]').count()===(item.correction?1:0),theme+' '+item.id+' '+mode+' single full correction');
    check(await panel.locator('.judgment-difference:not([data-source-comparison])').count()===0,theme+' '+item.id+' '+mode+' no duplicated difference box');
    if(item.correction)check(await panel.locator('a[href*="#page="]').count()>=1,theme+' '+item.id+' '+mode+' primary source reachable');
   }
   if(item.id==='U-W-J0047'){
    await open();await page.evaluate(theme=>{document.documentElement.dataset.theme=theme;__BGB_TEST__.ui.mode='day';__BGB_TEST__.enterStudy();showHistory(-1);},theme);
    check(await page.locator('[data-correction-text]').count()===1&&await page.locator('.judgment-difference').count()===0,theme+' restored history has one correction');
    await page.screenshot({path:path.join(__dirname,'reported-'+theme+'.png'),fullPage:true});
   }
  }
  check(errors.length===0,'no browser runtime errors');
  fs.writeFileSync(path.join(__dirname,'browser-verification.json'),JSON.stringify({release:'r58',checks:checks.length,passed:checks,errors},null,2));console.log(JSON.stringify({checks:checks.length,errors}));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
