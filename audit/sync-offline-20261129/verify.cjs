const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..'),results=[];
const check=(name,details={})=>{results.push({name,...details});console.log('PASS '+name+' '+JSON.stringify(details));};
const privatePath=process.env.SHIGUANG_PROGRESS_FILE;
const server=http.createServer((req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 if(pathname==='/harness'){res.setHeader('Content-Type','text/html');return res.end('<!doctype html><title>Sync test</title>');}
 const file=path.join(root,pathname==='/'?'index.html':pathname);if(!file.startsWith(root)){res.writeHead(403);return res.end();}
 fs.readFile(file,(e,data)=>{if(e){res.writeHead(404);return res.end();}res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.json')?'application/json':'text/html');res.setHeader('Cache-Control','no-cache');res.end(data);});
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const context=await browser.newContext(),page=await context.newPage();await page.goto(base+'/harness');await page.addScriptTag({url:base+'/progress-sync.js'});
  const codec=await page.evaluate(async raw=>{
   const P=ShiguangProgress,old=await P.decode(raw),code=await P.encode(old),decoded=await P.decode(code),file=await P.makeFile(old),fromFile=await P.decode(await file.arrayBuffer());
   if(!P.same(old,decoded)||!P.same(old,fromFile))throw Error('round-trip mismatch');
   let rejected=0;for(const bad of ['JDBG2:broken','{"__proto__":{}}','JDBG1:{"recs":null}'])try{await P.decode(bad)}catch{rejected++}
   if(rejected!==3)throw Error('invalid data accepted');
   return {oldBytes:new TextEncoder().encode(raw).length,codeBytes:code.length,fileBytes:file.size,records:Object.keys(old.app.recs).length,clozes:Object.keys(old.app.cfg.clozes).length};
  },fs.readFileSync(privatePath,'utf8'));check('private progress lossless codec and malformed rejection',codec);
  await page.evaluate(()=>{
   const P=ShiguangProgress,a={cfg:{u:10,clozes:{x:{v:2,m:[[0,2]],x:'甲乙丙'}}},recs:{a:[9,2,1,0,1,100]},log:{d:[1,5,0,8]},sess:null},b={cfg:{u:20,clozes:{y:{v:1,m:[[1,3]]},x:{v:2,m:[[1,3]],x:'甲乙丙'}}},recs:{b:[10,3,2,1,2,200]},log:{d:[2,1,3,4]},sess:null};
   const merged=P.mergeApp(a,b);if(!P.same(merged,P.mergeApp(b,a))||Object.keys(merged.recs).length!==2||merged.log.d.join()!=[2,5,3,8].join()||merged.cfg.clozeSyncConflicts.x.length!==2)throw Error('merge loss');
   if(!P.same(merged,P.mergeApp(merged,b)))throw Error('non-idempotent');
   const reset=structuredClone(merged);delete reset.cfg.clozes.x;reset.cfg.clozeDeletedAt.x=30;const deleted=P.mergeApp(merged,reset);if(deleted.cfg.clozes.x)throw Error('reset resurrected');
  });check('record union, cloze conflicts, explicit reset, convergence');
  const makeDevice=async()=>{
   const c=await browser.newContext(),p=await c.newPage();await p.goto(base+'/harness');await p.addScriptTag({url:base+'/progress-sync.js'});
   await p.evaluate(()=>{const P=ShiguangProgress;window.fixture=P.envelope({cfg:{u:0,clozes:{}},recs:{},log:{},sess:null},null,false);P.attach({snapshot:()=>structuredClone(window.fixture),apply:v=>{fixture.app=P.mergeApp(fixture.app,v.app);fixture.desktop=P.mergeDesktop(fixture.desktop,v.desktop);}});});return {c,p};
  };
  const d1=await makeDevice(),d2=await makeDevice(),other=await makeDevice();
  const login=async(p,who)=>p.evaluate(async who=>{await ShiguangProgress.login('shiguang-sync-test-'+who+'-20261129@example.invalid','Shiguang-Disposable-4mQ8zV!2026');if(ShiguangProgress.status.mode!=='cloud')throw Error(ShiguangProgress.status.text);},who);
  await login(d1.p,'a');await login(d2.p,'a');await login(other.p,'b');
  await d1.p.evaluate(()=>{fixture.app.recs.one=[100,1,1,0,1,100];});await d2.p.evaluate(()=>{fixture.app.recs.two=[200,2,2,0,2,200];});
  await Promise.all([d1.p.evaluate(()=>ShiguangProgress.sync()),d2.p.evaluate(()=>ShiguangProgress.sync())]);
  for(const d of [d1,d2])await d.p.evaluate(()=>ShiguangProgress.sync());
  for(const d of [d1,d2])assert.equal(await d.p.evaluate(()=>Object.keys(fixture.app.recs).length),2);
  check('real cloud two-device concurrent merge');
  await d2.p.evaluate(()=>{const key='shiguang-cloud-session-v1',s=JSON.parse(localStorage.getItem(key));s.expires_at=0;localStorage.setItem(key,JSON.stringify(s));window.dispatchEvent(new StorageEvent('storage',{key}));});await d2.p.waitForFunction(()=>ShiguangProgress.status.mode==='cloud');check('expired session refresh restores sync');
  const security=await other.p.evaluate(async()=>{
   const url='https://gtkofsnajvctjrxpwpfy.supabase.co/rest/v1/shiguang_progress',apikey='sb_publishable_A6nO6DLydaA8yjsuIppXvg_akqV6Flh',session=JSON.parse(localStorage.getItem('shiguang-cloud-session-v1')),headers={apikey,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},a='3d5c829f-26cf-4940-a97e-f893196ac371';
   const anon=await fetch(url,{headers:{apikey}}),read=await fetch(url+'?user_id=eq.'+a,{headers}),rows=await read.json();
   const update=await fetch(url+'?user_id=eq.'+a,{method:'PATCH',headers,body:JSON.stringify({payload:'bad'})});
   const insert=await fetch(url,{method:'POST',headers,body:JSON.stringify({user_id:a,payload:'bad',revision:1})});
   const changeOwner=await fetch(url+'?user_id=eq.'+session.user.id,{method:'PATCH',headers,body:JSON.stringify({user_id:a})});
   if(anon.ok||rows.length||insert.ok||changeOwner.ok)throw Error('RLS failed');return {anon:anon.status,crossRead:rows.length,crossUpdate:update.status,crossInsert:insert.status,ownerChange:changeOwner.status};
  });check('real cloud account isolation',security);
  await d1.c.setOffline(true);await d1.p.evaluate(()=>{fixture.app.recs.offline=[300,3,3,0,3,300];ShiguangProgress.schedule();});
  assert.equal(await d1.p.evaluate(()=>ShiguangProgress.status.mode),'pending');await d1.c.setOffline(false);
  await d1.p.waitForFunction(()=>ShiguangProgress.status.mode==='cloud',{timeout:25000});await d2.p.evaluate(()=>ShiguangProgress.sync());assert.equal(await d2.p.evaluate(()=>Object.keys(fixture.app.recs).length),3);
  await d1.p.evaluate(()=>{const p=ShiguangProgress;localStorage.setItem(p.APP_KEY,JSON.stringify(fixture.app));p.logout();if(!localStorage.getItem(p.APP_KEY))throw Error('logout cleared data')});check('offline queue reconnect and logout retains progress');
  const appContext=await browser.newContext(),app=await appContext.newPage(),errors=[];app.on('pageerror',e=>errors.push(e.message));
  await appContext.route('**/icon-512-v3.png',r=>r.abort());await app.goto(base+'/?v=r37',{waitUntil:'load',timeout:60000});
  await app.waitForFunction(()=>typeof ShiguangProgress!=='undefined'&&document.body.innerText.includes('开始'),{timeout:30000});
  await app.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});
  const sw=await app.evaluate(async()=>{const c=new MessageChannel();const reply=new Promise(r=>c.port1.onmessage=e=>r(e.data));navigator.serviceWorker.controller.postMessage({type:'BGB_PREPARE'},[c.port2]);return reply;});assert(sw.ready&&sw.desktopReady);
  await app.evaluate(()=>localStorage.setItem('shiguang-test-preserve','kept'));
  await appContext.setOffline(true);await app.reload({waitUntil:'load',timeout:30000});assert.equal(await app.evaluate(()=>localStorage.getItem('shiguang-test-preserve')),'kept');
  await app.goto(base+'/desktop.html',{waitUntil:'load',timeout:30000});await app.waitForFunction(()=>window.__DICTATION_TEST__?.collection?.groups?.length>0,{timeout:30000});
  assert.equal(errors.length,0,errors.join(';'));check('offline PWA and desktop reload, optional failure tolerated, no JS errors',{groups:await app.evaluate(()=>__DICTATION_TEST__.collection.groups.length)});
  fs.writeFileSync(path.join(__dirname,'verification.json'),JSON.stringify({at:new Date().toISOString(),results},null,2));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e.stack);server.close();process.exitCode=1;});
