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
  const matches=await page.evaluate(()=>__BGB_TEST__.questions.filter(q=>[q.q,...(q.o||[])].join(' ').includes('单机率')).map(q=>({id:q.i,kind:q.k,stem:q.q,options:q.o,answer:q.a,originalCorrection:q.y})));
  fs.writeFileSync(path.join(__dirname,'bank-matches.json'),JSON.stringify(matches,null,2));check(matches.some(q=>q.id==='U-X-S0621'&&q.answer===2&&q.options[2]==='沿线'),'all-bank scan corroborates single-choice answer C');
  check(matches.some(q=>q.id==='U-X-M0386'&&JSON.stringify(q.answer)==='[0,2]'),'all-bank scan corroborates multiple-choice answer AC');
  check(matches.some(q=>q.id==='U-W-J0047'&&q.answer===0&&q.stem.includes('单机对数占列车对数')),'original reported stem and false answer preserved');
  for(const theme of ['light','dark']){
   await page.evaluate(theme=>{document.documentElement.dataset.theme=theme;const a=__BGB_TEST__,S=a.state;S.cfg.bank='all';S.cfg.scope='all';S.cfg.objectiveOnly=0;S.recs={};S.log={};S.cfg.relearning={};S.cfg.rehearsals={};S.sess=a.newSess(['U-W-J0047','U-W-J0140'],'day');a.ui.mode='day';a.enterStudy();},theme);
   check(await page.locator('[data-correction-status]').count()===0,theme+' answer hidden before submission');
   await page.locator('[data-judge="1"]').click();
   for(const mode of ['submitted','history','restored-history']){
    if(mode==='history'){await page.locator('[data-next="0"]').click();await page.locator('[data-history-prev]').click();}
    if(mode==='restored-history'){await open();await page.evaluate(theme=>{document.documentElement.dataset.theme=theme;const a=__BGB_TEST__;a.ui.mode='day';a.enterStudy();showHistory(-1);},theme);}
    const panel=page.locator('[data-correction-status]'),text=await panel.innerText();
    check(await panel.count()===1&&await panel.getAttribute('data-correction-status')==='verified_web',theme+' '+mode+' has exactly one verified explanation');
    check(text.includes('走行公里')&&text.includes('对数')&&text.includes('沿线')&&text.includes('不包补')&&text.includes('×100%'),theme+' '+mode+' displays the full correction and actual difference');
    check(text.includes('第40条')&&text.includes('第三十九条')&&text.includes('2020'),theme+' '+mode+' preserves edition and article caveat');
    check(await panel.locator('a[href$="#page=30"]').count()===1&&!text.includes('仍缺能直接解释')&&!text.includes('订正待核对'),theme+' '+mode+' links the primary PDF and removes stale pending wording');
    if(mode==='submitted')await page.screenshot({path:path.join(__dirname,'reported-'+theme+'.png'),fullPage:true});
   }
  }
  const pending=await page.evaluate(()=>{const a=__BGB_TEST__;a.ui.xs=a.newSess(['U-W-J0082','U-W-J0140'],'one');a.ui.mode='extra';a.enterStudy();return a.QMAP.get('U-W-J0082').a;});
  await page.locator('[data-judge="'+pending+'"]').click();check(await page.locator('[data-correction-status="pending"]').count()===1,'a genuinely unresolved question remains pending');
  check(errors.length===0,'no browser runtime errors');
  const report={release:'r57',checks:checks.length,passed:checks,bankMatches:matches.length,errors};fs.writeFileSync(path.join(__dirname,'browser-verification.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({checks:checks.length,bankMatches:matches.length,errors}));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
