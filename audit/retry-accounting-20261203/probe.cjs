const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404).end();return;}res.setHeader('Content-Type',p.endsWith('.js')?'text/javascript':'text/html;charset=utf-8');res.end(fs.readFileSync(p));});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}),checks=[],errors=[];
 const check=(v,label)=>{assert(v,label);checks.push(label);};
 try{
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:430,height:932}}),page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  const open=async()=>{await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');await page.waitForFunction(()=>window.__BGB_TEST__);};await open();
 const result=await page.evaluate(()=>{
 const api=__BGB_TEST__,S=api.state,id='U-W-J0050';S.recs={};S.cfg.relearning={};S.cfg.rehearsals={};let now=Date.now();const real=Date.now;Date.now=()=>now;
 recordRetryAttempt(id,0,false);const stages=[];
 for(let n=0;n<5;n++){now=retryState(id).next;recordRetryAttempt(id,2,true);stages.push({step:retryState(id).step,streak:retryState(id).streak,active:retryState(id).active});}
 const graduated=!retryState(id).active,retained=wrongCount(id);
 const app=(r)=>({recs:{},cfg:{relearning:{[id]:r}},log:{}});
 const old={v:1,base:0,counts:{phone:1},active:true,step:0,streak:0,next:now+1200000,at:now,lastGrade:0};
 const revised={...old,counts:{phone:0},lastGrade:1,at:now+1};
 const merged=ShiguangProgress.mergeApp(app(revised),app(old)).cfg.relearning[id];Date.now=real;
 return {graduated,retained,stages,afterRevisingWrongToGuess:{before:0,afterSync:Object.values(merged.counts).reduce((a,b)=>a+b,0),lastGrade:merged.lastGrade}};
 });fs.writeFileSync(path.join(__dirname,'baseline.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
