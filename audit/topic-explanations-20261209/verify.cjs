const fs=require('fs'),path=require('path'),http=require('http'),vm=require('vm'),crypto=require('crypto');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const review=JSON.parse(read('audit/topic-explanations-20261209/review.json')),checks=[],errors=[];
const check=(name,ok)=>{checks.push({name,pass:!!ok});if(!ok)throw Error(name);};
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
let server,browser;
async function run(){
  const index=read('index.html'),baseline=JSON.parse(read('audit/topic-explanations-20261209/baseline.json'));
  const blocks=[...index.matchAll(/<script[^>]*type="application\/json"[^>]*>[\s\S]*?<\/script>/g)].map(m=>hash(m[0]));
  check('10个原始数据块逐字节保留',blocks.length===10&&JSON.stringify(blocks)===JSON.stringify(baseline.blocks));
  for(const m of index.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g))if(!/application\/json|src=/.test(m[1]))new vm.Script(m[2]);
  for(const f of ['source-explanations.js','topic-practice.js','sw.js'])new vm.Script(read(f));
  check('内嵌及修改脚本语法有效',true);
  const ids=JSON.parse(read('topic-data.json')).topics.find(t=>t.id==='three-axes').ids;
  check('114题均已逐题列入复核表',ids.length===114&&ids.every(id=>review.entries[id]));
  check('已确认3题冲突及2题仍缺独立错因',Object.values(review.entries).filter(e=>e.status==='conflict').length===3&&Object.values(review.entries).filter(e=>e.status==='pending').length===2);
  check('所有引用均有准确页码和链接',Object.values(review.entries).every(e=>e.refs.every(r=>review.sources[r]?.page>0&&/^https:/.test(review.sources[r].url))));
  server=http.createServer((req,res)=>{
    const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}
    const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png'};
    res.setHeader('Content-Type',(types[path.extname(file)]||'application/octet-stream')+';charset=utf-8');res.setHeader('Cache-Control','no-store');fs.createReadStream(file).pipe(res);
  });await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base=`http://127.0.0.1:${server.address().port}`;
  browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/index.html?topic=three-axes');await page.waitForFunction(()=>curSess()?.type==='topic');
  check('专题仍有完整114题',await page.evaluate(()=>curSess().queue.length===114));
  const before=await page.evaluate(()=>JSON.stringify({recs:S.recs,cfg:S.cfg}));
  const installFixture=()=>{window.forceSourceQuestion=id=>{
    ui.xs={...newSess([],'topic'),queue:[id+'|0'],topicId:'three-axes',topicTitle:'配属、支配、运用：三种分类',topicCategory:'class',results:{},unsure:0};
    ui.mode='extra';ui.studying=true;ui.card=blankCard();render();
  };};
  await page.addInitScript(installFixture);await page.evaluate(installFixture);
  const rendering=await page.evaluate(ids=>ids.map(id=>{try{forceSourceQuestion(id);return [id,!!document.querySelector('.stem')];}catch(e){return [id,e.message];}}),ids);
  if(rendering.some(([,v])=>v!==true))console.log(JSON.stringify(rendering.filter(([,v])=>v!==true)).slice(0,1700));
  check('114题原题型均可渲染',rendering.every(([,v])=>v===true));
  for(const [id,terms] of [['U-X-M0356',['长期备用','非支配','封存']],['U-X-M0355',['非运用','检修']],['U-N-S0626',['出租','短期备用']]]){
    await page.evaluate(id=>{forceSourceQuestion(id);ui.card.answered=true;ui.card.correct=false;render();},id);
    const text=await page.locator('.source-explanation').innerText();
    check(id+'说明分类依据而非重复应选标签',terms.every(t=>text.includes(t))&&!text.includes('本题应选')&&!text.includes('原题只给了答案'));
    check(id+'仅一处解析',await page.locator('.source-explanation').count()===1);
  }
  await page.screenshot({path:path.join(__dirname,'classification-mobile.png'),fullPage:true});
  await page.evaluate(()=>{forceSourceQuestion('U-W-J0022');ui.card.answered=true;ui.card.correct=false;render();});
  check('正确判断也解释非配属与支配的范围',await page.locator('.source-explanation').innerText().then(t=>t.includes('入助')&&t.includes('路过')));
  await page.evaluate(()=>{forceSourceQuestion('U-W-J0114');ui.card.answered=true;ui.card.correct=false;render();});
  check('错误判断指出一定错误及反例',await page.locator('.source-explanation').innerText().then(t=>t.includes('错在“一定”')&&t.includes('入助')));
  await page.evaluate(()=>forceSourceQuestion('U-W-F0084'));await page.locator('[data-giveup]').click();
  check('填空核对后有同源解析',await page.locator('.source-explanation').count()===1);
  for(const id of ['U-N-S0659','U-N-S0287','U-N-S0356']){
    await page.evaluate(id=>forceSourceQuestion(id),id);
    check(id+'以不评分资料展示并无答题按钮',await page.locator('[data-source-next]').count()===1&&await page.locator('[data-opt],[data-judge],[data-confirm]').count()===0);
    const protectedState=await page.evaluate(id=>{const before=JSON.stringify({recs:S.recs,cfg:S.cfg});grade(id,0);commitStudyResult(curSess(),id,0,0,false);return before===JSON.stringify({recs:S.recs,cfg:S.cfg})&&!practiceEligible(id);},id);
    check(id+'评分入口保护且不进普通出题池',protectedState);
    await page.keyboard.press('Enter');
    check(id+'可用键盘继续且不计错',await page.evaluate(id=>curSess().pos===1&&curSess().bad===0&&curSess().reviewed===1&&curSess().results[id][0]===null,id));
  }
  await page.evaluate(()=>forceSourceQuestion('U-N-S0659'));await page.screenshot({path:path.join(__dirname,'conflict-mobile.png'),fullPage:true});
  await page.locator('[data-source-next]').click();await page.reload();await page.waitForFunction(()=>curSess()?.type==='topic');
  check('未评分结果刷新可恢复且不回到起点',await page.evaluate(()=>curSess().pos===1&&curSess().reviewed===1&&curSess().bad===0));
  await page.evaluate(()=>{
    ui.studying=false; // Prevent pagehide from overwriting the seeded legacy session.
    const key='jidiao-bgb-topic-practice-v1',v=JSON.parse(localStorage.getItem(key));
    v.sessions['three-axes']={...v.sessions['three-axes'],queue:['U-N-S0659|0','U-N-S0626|0','U-W-J0022|0'],pos:2,results:{'U-N-S0659':[0,false],'U-N-S0626':[2,true]}};
    localStorage.setItem(key,JSON.stringify(v));
  });await page.reload();await page.waitForFunction(()=>curSess()?.type==='topic');
  check('旧专题已做顺序与进度保留且旧冲突不再算错',await page.evaluate(()=>curSess().pos===2&&qId(curSess().queue[0])==='U-N-S0659'&&qId(curSess().queue[2])==='U-W-J0022'&&curSess().ok===1&&curSess().bad===0&&curSess().reviewed===1));
  check('专项训练和冲突阅读未改变总学习记录及挖空',before===await page.evaluate(()=>JSON.stringify({recs:S.recs,cfg:S.cfg})));
  await page.evaluate(()=>forceSourceQuestion('U-X-M0356'));
  for(const width of [320,390]){await page.setViewportSize({width,height:844});await page.evaluate(()=>{ui.card.answered=true;render();});check(width+'像素解析无横向溢出',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
  const generic=await page.evaluate(()=>objectiveExplanationHTML({i:'test-pending',q:'测试',k:'m',o:['一','二','三','四'],a:[0,1]}, {...blankCard(),sel:new Set([0])}));
  check('其他待补题只显示一次简短提示',(generic.match(/解析待补充/g)||[]).length===1&&!generic.includes('本题应选'));
  const retained=await page.evaluate(()=>{const id='test-keep-correction';OBJECTIVE_EXPLANATIONS.set(id,{options:[{index:0,explanation:'按本题给定答案，这句表述成立。',statementTruth:false,correctedText:'短期备用属于非运用机车。'}]});const html=objectiveExplanationHTML({i:id,q:'短期备用属于（）机车。',k:'s',o:['非支配'],a:0},blankCard());OBJECTIVE_EXPLANATIONS.delete(id);return html;});
  check('去掉套话后仍保留已有实质订正',retained.includes('objective-quote')&&retained.replace(/<[^>]*>/g,'').includes('短期备用属于非运用机车。')&&!retained.includes('按本题给定答案'));
  check('新解析列入离线缓存',read('sw.js').includes('"./source-explanations.js"'));
  check('浏览器无运行错误',errors.length===0);
  console.log(JSON.stringify({passed:checks.length,reviewed:ids.length,conflicts:3,pending:2}));
}
run().catch(e=>{checks.push({name:'执行异常',pass:false,error:e.message});console.error(e.stack);process.exitCode=1;}).finally(async()=>{
  fs.writeFileSync(path.join(__dirname,'verification.json'),JSON.stringify({checks,errors},null,2));
  await browser?.close();await new Promise(r=>server?server.close(r):r());
});
