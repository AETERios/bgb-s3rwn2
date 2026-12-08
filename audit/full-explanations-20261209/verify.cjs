const fs=require('fs'),path=require('path'),http=require('http'),vm=require('vm'),crypto=require('crypto');
const {execFileSync}=require('child_process');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const evidence=JSON.parse(read('explanation-evidence.json')),coverage=JSON.parse(read('audit/full-explanations-20261209/coverage.json'));
const checks=[],errors=[],check=(name,pass)=>{checks.push({name,pass:!!pass});if(!pass)throw Error(name);};
let browser,server;
async function run(){
 const html=read('index.html'),baseline=JSON.parse(read('audit/topic-explanations-20261209/baseline.json'));
 const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
 const blocks=[...html.matchAll(/<script[^>]*type="application\/json"[^>]*>[\s\S]*?<\/script>/g)].map(m=>hash(m[0]));
 check('10个原始数据块逐字节保持不变',JSON.stringify(blocks)===JSON.stringify(baseline.blocks));
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g))if(!/application\/json|src=/.test(m[1]))new vm.Script(m[2]);
 for(const file of ['source-explanations.js','bank-explanations.js','sw.js'])new vm.Script(read(file));
 check('全部修改脚本语法有效',true);
 check('全库清单包含13391原题及77补充原题',coverage.questions===13468&&coverage.original===13391&&coverage.extra===77);
 check('每个引用均可解析',Object.values(evidence.entries).every(e=>(e.refs||[]).every(key=>evidence.sources[key])));
 check('近似检索结果未直接升级为核实答案',Object.values(evidence.entries).every(e=>!e.similarity));
 server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}
  const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png'};
  res.setHeader('Content-Type',(types[path.extname(file)]||'application/octet-stream')+';charset=utf-8');res.setHeader('Cache-Control','no-store');fs.createReadStream(file).pipe(res);
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 await ctx.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/index.html');await page.waitForFunction(()=>BankExplanations.get('j2-0270'));
 check('实际页面已加载全库解析',await page.evaluate(()=>BankExplanations.get('j2-0270').points[0].includes('未挂列尾装置')));
 const all=await page.evaluate(()=>{
  const before=JSON.stringify({cfg:S.cfg,recs:S.recs,log:S.log}),bad=[],missing=[],sizes=[];
  for(const q of QMAP.values()){
   if(!SourceExplanations.get(q)){missing.push(q.i);continue;}
   const h=SourceExplanations.html(q),doc=new DOMParser().parseFromString(h,'text/html');
   if(doc.querySelectorAll('.source-explanation').length!==1||h.includes('undefined')||doc.querySelector('[onerror],[onclick],script'))bad.push(q.i);
   sizes.push(h.length);
  }
  return {count:QMAP.size,bad,missing,unchanged:before===JSON.stringify({cfg:S.cfg,recs:S.recs,log:S.log})};
 });
 check('13468题逐题均有且仅有一个解析容器',all.count===13468&&!all.missing.length&&!all.bad.length);
 check('全库渲染不修改学习记录及配置',all.unchanged);
  check('学习卡完整原文不在解析中重复',await page.evaluate(()=>{
   const q=[...QMAP.values()].find(q=>q.k==='f'&&BankExplanations.get(q)?.base==='x'&&!BankExplanations.get(q)?.clause);
   const d=document.createElement('div');d.innerHTML=learningCardHTML(q);
   return !!d.querySelector('.learn-fulltext')&&!d.querySelector('.source-facts');
  }));
 await page.evaluate(()=>{window.forceBankQuestion=id=>{
  ui.xs={...newSess([],'topic'),queue:[id+'|0'],topicId:'three-axes',topicTitle:'解析复核',results:{},unsure:0};
  ui.mode='extra';ui.studying=true;document.body.classList.add('studying');ui.reviewing=false;ui.card=blankCard();render();
 };});
 for(const [id,terms] of [['j2-0270',['未挂列尾装置','故障']],['j2-0294',['试验','安装']],['dv-0056',['160','96']],['dv-0072',['20','12']]]){
  await page.evaluate(id=>{forceBankQuestion(id);ui.card.answered=true;ui.card.correct=false;render();},id);
  const panel=page.locator('.source-explanation');const text=await panel.innerText();
  check(id+'呈现具体错误差异且只出现一次',terms.every(t=>text.includes(t))&&await panel.count()===1&&!text.includes('原题只给了答案'));
 }
 await page.screenshot({path:path.join(__dirname,'correction-mobile.png'),fullPage:true});
  for(const [id,terms] of [['U-W-M0002',['电话闭塞法','代用闭塞法']],['U-W-M0001',['军用列车','路用列车','货物列车']],['U-W-S0002',['列检','软管','调车人员']],['U-X-M0001',['普速机车调度','动车司机调度']],['U-X-M0073',['日常、定期和专题','日常分析']],['E-D0101',['经济纪律','廉洁纪律','群众纪律']]]){
  await page.evaluate(id=>{forceBankQuestion(id);ui.card.answered=true;ui.card.correct=false;render();},id);
  const panel=page.locator('.source-explanation'),text=await panel.innerText();
  check(id+'显示分类或职责条文而非选项套话',await panel.count()===1&&terms.every(t=>text.includes(t))&&!text.includes('本题应选')&&!text.includes('“本务机”应为“调”'));
 }
 await page.screenshot({path:path.join(__dirname,'objective-mobile.png'),fullPage:true});
 for(const id of ['j1-1306','j1-1322','j1-1602','j1-1605','j1-1685','j1-1688','j1-1728','j1-1730','j2-0312']){
  await page.evaluate(id=>forceBankQuestion(id),id);
  check(id+'冲突不评分且普通出题池排除',await page.evaluate(id=>{
   const before=JSON.stringify({cfg:S.cfg,recs:S.recs,log:S.log});grade(id,0);commitStudyResult(curSess(),id,0,0,false);
   return SourceExplanations.isConflict(id)&&!practiceEligible(id)&&before===JSON.stringify({cfg:S.cfg,recs:S.recs,log:S.log});
  },id)&&await page.locator('[data-source-next]').count()===1&&await page.locator('[data-judge],[data-opt]').count()===0);
 }
 await page.screenshot({path:path.join(__dirname,'conflict-mobile.png'),fullPage:true});
 await page.keyboard.press('Enter');check('新增冲突题可以键盘继续且不记错',await page.evaluate(()=>curSess().pos===1&&curSess().bad===0&&curSess().results['j2-0312'][0]===null));
 check('保留114题逐题核对的解释',await page.evaluate(()=>SourceExplanations.get('U-N-S0659').status==='conflict'&&SourceExplanations.get('U-W-J0022').summary.includes('入助')));
 await ctx.close();
 // A separate service-worker context checks the newly required assets offline.
 const offlineCtx=await browser.newContext({viewport:{width:390,height:844}});const offline=await offlineCtx.newPage();
 await offline.goto(base+'/index.html');await offline.waitForFunction(()=>BankExplanations.get('j2-0270'));
 await offline.waitForFunction(async()=>{
  const c=await caches.open('jdbg-app-shiguang-unified-20261209-v10-r71');return !!await c.match('./explanation-evidence.json')&&!!await c.match('./bank-explanations.js')&&!!await c.match('./index.html');
 },null,{timeout:60000});
 await offline.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await offlineCtx.setOffline(true);await offline.reload();await offline.waitForFunction(()=>BankExplanations.get('j2-0270'));
 check('离线重开仍可加载新解析',await offline.evaluate(()=>SourceExplanations.html(QMAP.get('j2-0270')).includes('未挂列尾装置')));
 check('浏览器无运行错误',errors.length===0);
 await offlineCtx.close();
}
run().then(()=>{fs.writeFileSync(path.join(__dirname,'verification.json'),JSON.stringify({checks,errors,coverage},null,2));console.log(JSON.stringify({passed:checks.length,total:coverage.questions,unresolved:coverage.unresolved}));}).catch(e=>{console.error(e.stack);process.exitCode=1;}).finally(async()=>{await browser?.close();server?.close();});
