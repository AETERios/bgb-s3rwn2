const fs=require('fs'),path=require('path'),http=require('http'),crypto=require('crypto'),vm=require('vm');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const repo=process.env.SHIGUANG_ROOT||'C:/Users/eilot/Documents/Codex/2026-11-02/wo/work/bgb-s3rwn2';
const dir=process.env.SHIGUANG_OVERLAY||__dirname;
const file=p=>fs.existsSync(path.join(dir,p))?path.join(dir,p):path.join(repo,p);
const read=p=>fs.readFileSync(file(p),'utf8');
const checks=[],errors=[];
function check(name,pass,detail){checks.push({name,pass:!!pass,...(detail===undefined?{}:{detail})});if(!pass)throw Error(name+' '+JSON.stringify(detail||''));}
let browser,server;
async function run(){
 const blocks=s=>[...s.matchAll(/<script\b[^>]*type=["']application\/json["'][^>]*>.*?<\/script>/gsi)].map(m=>crypto.createHash('sha256').update(m[0]).digest('hex'));
 const b=blocks(read('index.html')),old=blocks(fs.readFileSync(path.join(repo,'index.html'),'utf8'));
 check('10个题库数据块逐字节不变',b.length===10&&JSON.stringify(b)===JSON.stringify(old));
 for(const f of ['study-ui.js','sw.js'])new vm.Script(read(f),{filename:f});
 for(const m of read('index.html').matchAll(/<script\b([^>]*)>(.*?)<\/script>/gsi))if(!/application\/json|\bsrc=/.test(m[1]))new vm.Script(m[2]);
 check('脚本语法有效',true);
 server=http.createServer((req,res)=>{let p=decodeURIComponent(new URL(req.url,'http://local').pathname).slice(1)||'index.html';if(p.includes('..'))return res.writeHead(403).end();const f=file(p);if(!fs.existsSync(f))return res.writeHead(404).end();res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png'})[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
 await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const page=await context.newPage();page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
 const ready=()=>page.waitForFunction(()=>typeof QS!=='undefined'&&QS.length>0);
 await page.goto(base);await ready();
 const dimensions=()=>page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,small:[...document.querySelectorAll('button')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.height<43.5}).map(e=>e.innerText.trim()).slice(0,8)}));

 const seeded=await page.evaluate(()=>{
 const ids=poolIds().filter(id=>{const q=studyQuestion(QMAP.get(id));return q?.k==='c'&&!q.answerPending&&!SourceExplanations.isConflict(id);}).slice(0,5);
 for(const id of ids)grade(id,0);saveLocal();
 const day=JSON.stringify(S.sess),recs=JSON.stringify(S.recs);startExtra('wrong');ui.card.learnReady=true;render();return {ids,day,recs};
 });
 check('错题入口正常开始五题组',await page.evaluate(()=>curSess().type==='wrong-groups'&&curSess().queue.length>=5),seeded.ids);
 const expected=await page.evaluate(()=>{const q=studyQuestion(QMAP.get(curSess().queue[curSess().pos].split('|')[0]));return Array.isArray(q.a)?q.a[0]:q.a;});
 await page.locator('[data-opt="'+expected+'"]').tap();check('错题选择后保留结果及底部下一题',await page.evaluate(()=>ui.card.answered)&&await page.locator('.study-actions [data-next]').count()>0);
 const state=await page.evaluate(()=>({pos:curSess().pos,queue:curSess().queue,id:ui.card.forId}));await page.waitForTimeout(310);await page.locator('.study-actions [data-next="2"]').tap();check('错题下一题推进一次',await page.evaluate(p=>curSess().pos===p+1,state.pos));
 check('错题专练不改变今日计划及普通复习记录',await page.evaluate(s=>JSON.stringify(S.sess)===s.day&&JSON.stringify(S.recs)===s.recs,seeded));
 const selectedId=await page.evaluate(()=>curSess().queue[curSess().pos]);await page.locator('[data-end]').tap();await page.reload();await ready();await page.locator('[data-start="wrong"]').tap();check('错题暂停刷新后保留组队与题目位置',await page.evaluate(id=>curSess().queue[curSess().pos]===id,selectedId));
 check('错题流程无浏览器运行错误',errors.length===0,errors);
}
run().catch(e=>{errors.push(e.stack);process.exitCode=1;}).finally(async()=>{fs.writeFileSync(path.join(__dirname,'wrong-flow-verification.json'),JSON.stringify({checks,errors},null,2));console.log(JSON.stringify({checks:checks.length,passed:checks.filter(x=>x.pass).length,failed:checks.filter(x=>!x.pass),errors:errors.map(x=>x.slice(0,240))}));await browser?.close();await new Promise(r=>server?.close(r));});
