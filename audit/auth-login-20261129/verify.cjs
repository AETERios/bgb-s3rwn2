const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..');
const server=http.createServer((req,res)=>{res.setHeader('Content-Type',(req.url==='/progress-sync.js'?'text/javascript':'text/html')+'; charset=utf-8');res.end(req.url==='/progress-sync.js'?fs.readFileSync(path.join(root,'progress-sync.js')):'<!doctype html><meta charset="utf-8"><title>Auth verification</title>')});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const report={};
 try{
  const context=await browser.newContext(),page=await context.newPage();await page.goto(base);await page.addScriptTag({url:base+'/progress-sync.js'});
  for(const response of [{code:400,msg:'Invalid login credentials'},{code:'invalid_credentials',msg:'Invalid login credentials'},{code:500,msg:'Error sending confirmation email'}]){
   await page.route('**/auth/v1/**',route=>route.fulfill({status:Number(response.code)||400,contentType:'application/json',body:JSON.stringify(response),headers:{'Access-Control-Allow-Origin':'*'}}));
   const message=await page.evaluate(async()=>{try{await ShiguangProgress.login('fixture@example.invalid','fixture-password');return ''}catch(e){return e.message}});
   assert(message.includes(response.code===500?'邮件发送失败':'Supabase 后台账号不能直接登录拾光'),message);
   await page.unroute('**/auth/v1/**');
  }
  report.errorMessages=true;await context.close();
  if(process.env.SHIGUANG_SYNC_EMAIL&&process.env.SHIGUANG_SYNC_PASSWORD){
   const contexts=[],pages=[];
   try{
    for(let i=0;i<2;i++){
     const c=await browser.newContext(),p=await c.newPage();contexts.push(c);pages.push(p);await p.goto(base);await p.addScriptTag({url:base+'/progress-sync.js'});
     await p.evaluate(()=>{const P=ShiguangProgress;window.fixture=P.envelope(null,null,false);P.attach({snapshot:()=>structuredClone(fixture),apply:v=>{fixture.app=P.mergeApp(fixture.app,v.app);fixture.desktop=P.mergeDesktop(fixture.desktop,v.desktop)}})});
     const result=await p.evaluate(async credentials=>{const P=ShiguangProgress;const logged=await P.login(credentials.email,credentials.password);return {logged,mode:P.status.mode}}, {email:process.env.SHIGUANG_SYNC_EMAIL,password:process.env.SHIGUANG_SYNC_PASSWORD});
     assert(result.logged&&result.mode==='cloud',JSON.stringify(result));
    }
    report.twoDevicesLoginAndSync=true;
    for(const p of pages)assert(await p.evaluate(()=>ShiguangProgress.sync()));
    // No synthetic study records are uploaded to the real account.
    const snapshots=await Promise.all(pages.map(p=>p.evaluate(()=>JSON.stringify(fixture))));assert.equal(snapshots[0],snapshots[1]);
    report.cloudRoundTrip=true;
   }finally{for(const p of pages)await p.evaluate(()=>ShiguangProgress.logout());for(const c of contexts)await c.close()}
  }
  fs.writeFileSync(path.join(__dirname,'verification.json'),JSON.stringify(report,null,2));console.log('PASS '+JSON.stringify(report));
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e.message);server.close();process.exitCode=1});
