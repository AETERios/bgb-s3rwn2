const fs=require('fs'),path=require('path'),http=require('http'),crypto=require('crypto');
const {execFileSync}=require('child_process');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const baseCommit='aae5d09',qid='U-W-J0096',checks=[],errors=[];
const old=f=>execFileSync('git',['show',`${baseCommit}:${f}`],{cwd:root,maxBuffer:80*1024*1024}).toString('utf8');
const check=(name,pass)=>{checks.push({name,pass:!!pass});if(!pass)throw Error(name);};
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const norm=s=>s.replace(/\s/g,'');
let server,browser;
async function run(){
 const html=read('index.html'),beforeHtml=old('index.html');
 const blocks=s=>[...s.matchAll(/<script[^>]*type="application\/json"[^>]*>[\s\S]*?<\/script>/g)].map(m=>hash(m[0]));
 check('10个内嵌题库数据块逐字节不变',blocks(html).length===10&&JSON.stringify(blocks(html))===JSON.stringify(blocks(beforeHtml)));
 check('学习与排程代码完全不变',html===beforeHtml.replace('shiguang-unified-20261209-v10-r72','shiguang-unified-20261209-v10-r73'));
 const evidence=JSON.parse(read('explanation-evidence.json')),before=JSON.parse(old('explanation-evidence.json'));
 const ids=Object.keys(evidence.entries);
 check('只修改截图这一题的解析',ids.length===Object.keys(before.entries).length&&ids.filter(id=>JSON.stringify(evidence.entries[id])!==JSON.stringify(before.entries[id])).join()===qid);
 check('既有来源引用保持不变',Object.keys(before.sources).every(id=>JSON.stringify(before.sources[id])===JSON.stringify(evidence.sources[id])));
 const entry=evidence.entries[qid],review=JSON.parse(read('audit/return-explanation-20261209/review.json'))[qid];
 check('原文对照没有伪称同版行规已核实',entry.status==='source_compared'&&entry.context.some(s=>s.includes('同版《行规》第34条全文尚未取得')));
 check('指出跨交路条件及正确的末句',entry.summary.includes('跨交路区段回送')&&entry.summary.includes('末句')&&!entry.summary.includes('具体错因尚待核实'));
 for(const ref of review.refs){
  const page=JSON.parse(read(`audit/full-regulation-sources-20261204/sources/${ref.key}.pages.json`)).find(x=>x.page===ref.page);
  check(ref.key+'逐字引用存在于所引PDF页',norm(page.text).includes(norm(ref.quote)));
  check(ref.key+'独立来源已接入解析',entry.refs.some(id=>{const s=evidence.sources[id];return s.sourceKey===ref.key&&s.page===ref.page&&s.quote===ref.quote;}));
 }
 const decisions=JSON.parse(read('audit/full-explanations-20261209/decisions.json'));
 check('核对结果写入可重建的人工决策',JSON.stringify(decisions[qid])===JSON.stringify(review));
 const cov=JSON.parse(read('audit/full-explanations-20261209/coverage.json'));
 const unresolved=JSON.parse(read('audit/full-explanations-20261209/unresolved.json'));
 // The 114 curated entries live in SourceExplanations, outside evidence.entries.
 check('待核对清单及覆盖统计一致',!unresolved.some(x=>x.id===qid)&&cov.unresolved===unresolved.length&&cov.sources===Object.keys(evidence.sources).length&&Object.entries(cov.coverage).every(([k,n])=>k==='curated'?n===JSON.parse(old('audit/full-explanations-20261209/coverage.json')).coverage.curated:ids.filter(id=>evidence.entries[id].status===k).length===n));
 check('页面与离线缓存版本一致',html.includes('shiguang-unified-20261209-v10-r73')&&read('sw.js').includes('shiguang-unified-20261209-v10-r73'));
 server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/index.html');await page.waitForFunction(id=>BankExplanations.get(id),qid);
 await page.evaluate(()=>{
  window.forceReturnQuestion=(type)=>{
   const s={...newSess([],type),queue:['U-W-J0096|0','U-W-J0022|0'],groups:[{ids:['U-W-J0096','U-W-J0022'],passed:false}],groupIndex:0,roundStart:0,topicId:'three-axes',topicTitle:'机车回送',results:{},unsure:0};
   ui.mode=type==='day'?'day':'extra';if(type==='day')S.sess=s;else ui.xs=s;
   ui.studying=true;ui.reviewing=false;ui.historyReview=null;ui.card=blankCard();ui.card.answered=true;ui.card.correct=false;document.body.classList.add('studying');render();
  };
 });
 for(const type of ['day','wrong-groups','topic']){
  await page.evaluate(type=>forceReturnQuestion(type),type);
  const panel=page.locator('.source-explanation'),text=await panel.innerText();
  check(type+'显示一次实质解析',await panel.count()===1&&text.includes('限定条件删掉')&&text.includes('跨交路区段回送')&&!text.includes('具体错因尚待核实'));
 }
 await page.screenshot({path:path.join(__dirname,'return-topic-mobile.png'),fullPage:true});
 await page.evaluate(()=>{forceReturnQuestion('day');ui.card=blankCard();ui.card.learning=true;render();});
 check('知识卡只有一份同样的解析',await page.locator('.source-explanation').count()===1&&(await page.locator('.source-explanation').innerText()).includes('限定条件删掉'));
 await page.evaluate(()=>{forceReturnQuestion('day');saveHistoryCard(S.sess);S.sess.pos=1;ui.card=blankCard();showHistory(-1);});
 check('上一题回看保留具体错因',await page.locator('.source-explanation').count()===1&&(await page.locator('.source-explanation').innerText()).includes('限定条件删掉'));
 check('解析函数不改变学习记录配置及自定义挖空',await page.evaluate(()=>{
  const before=JSON.stringify({cfg:S.cfg,recs:S.recs,log:S.log}),q=QMAP.get('U-W-J0096');
  SourceExplanations.html(q);BankExplanations.html(q);learningCardHTML(q);
  return before===JSON.stringify({cfg:S.cfg,recs:S.recs,log:S.log});
 }));
 check('浏览器无运行错误',errors.length===0);
}
run().then(()=>{fs.writeFileSync(path.join(__dirname,'verification.json'),JSON.stringify({baseCommit,checks,errors},null,2));console.log(JSON.stringify({passed:checks.length,question:qid}));}).catch(e=>{console.error(e.stack);process.exitCode=1;}).finally(async()=>{await browser?.close();server?.close();});
