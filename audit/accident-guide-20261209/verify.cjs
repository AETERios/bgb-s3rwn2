const fs=require('fs'),path=require('path'),http=require('http'),crypto=require('crypto');
const {execFileSync}=require('child_process');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..'),checks=[],errors=[];
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const parse=f=>JSON.parse(read(f));
const baseline=parse('audit/accident-guide-20261209/baseline.json');
const prior=f=>execFileSync('git',['show',baseline.head+':'+f],{cwd:root,maxBuffer:64*1024*1024}).toString('utf8');
const norm=s=>s.normalize('NFKC').replace(/\s+/g,'');
const check=(name,value)=>{checks.push({name,pass:!!value});if(!value)throw Error(name);};
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
let server,browser;
async function run(){
  const guide=parse('guide-data.json'),topics=parse('topic-data.json').topics;
  const accident=guide.topics.filter(t=>t.category==='accident');
  const training=topics.filter(t=>t.category==='accident');
  const oldGuide=JSON.parse(prior('guide-data.json')),oldTopics=JSON.parse(prior('topic-data.json')).topics;
  const blocks=s=>[...s.matchAll(/<script\b[^>]*type=["']application\/json["'][^>]*>.*?<\/script>/gsi)].map(m=>m[0]);
  check('10个内嵌数据块逐字节保留',blocks(read('index.html')).length===10&&JSON.stringify(blocks(read('index.html')))===JSON.stringify(blocks(prior('index.html'))));
  check('原有38个速查知识点内容完整保留',oldGuide.topics.length===38&&JSON.stringify(guide.topics.filter(t=>t.category!=='accident'))===JSON.stringify(oldGuide.topics));
  check('原有38个专题训练题目与顺序完整保留',JSON.stringify(topics.filter(t=>t.category!=='accident'))===JSON.stringify(oldTopics));
  check('只新增一个事故分类',JSON.stringify(guide.categories.filter(c=>c.id!=='accident'))===JSON.stringify(oldGuide.categories)&&guide.categories.filter(c=>c.id==='accident').length===1);
  check('新增10个事故知识点及对应非空训练',accident.length===10&&training.length===10&&accident.every(t=>training.some(p=>p.id===t.id&&p.ids.length>0)));
  const allIds=new Set(training.flatMap(t=>t.ids));
  check('事故专题共覆盖332道相关题',allIds.size===332);
  const previousIds=new Set(oldTopics.flatMap(t=>t.ids));
  check('22道题兼属既有专题，新增独立题310道',[...allIds].filter(id=>previousIds.has(id)).length===22);
  const oldDoc=prior('易混考点分类速查.md').replace(/\r\n/g,'\n'),newDoc=read('易混考点分类速查.md').replace(/\r\n/g,'\n');
  const footer=oldDoc.lastIndexOf('\n---\n');
  check('复习文档原有章节及文末备注保留',newDoc.slice(0,newDoc.indexOf('\n## 事故分类与处理')).trimEnd()===oldDoc.slice(0,footer).trimEnd()&&newDoc.endsWith(oldDoc.slice(footer)));
  check('复习文档包含全部新增事故知识点',accident.every(t=>newDoc.includes('### '+t.title)));
  const pages=parse('audit/full-regulation-sources-20261204/sources/accident-rule-2007.pages.json');
  const full=norm(read('audit/full-regulation-sources-20261204/sources/accident-rule-2007.txt').replace(/\n\s*\f?\s*\d+\s*\n/g,'\n').replace(/\f/g,''));
  for(const [id,letter,count] of [['accident-c','C',25],['accident-d','D',21]]){
    const rows=accident.find(t=>t.id===id).rows;
    check(letter+'类项目完整连续且逐项对应独立原文',rows.length===count&&rows.every((r,i)=>r.term===letter+(i+1)&&full.includes(norm(r.term+'.'+r.detail))));
  }
  check('事故来源明确标注所引2007版本',guide.sources.accident.edition==='2007 · 铁道部令第30号');
  check('全部来源页码均有效',accident.every(t=>t.refs.length&&t.refs.every(r=>r.source==='accident'&&pages.some(p=>p.page===r.page))));
  const find=id=>accident.find(t=>t.id===id);
  check('人数分级保留特别重大到一般B五档及边界',find('accident-levels').rows.length===6&&find('accident-levels').rows.some(r=>r.detail.includes('以上')&&r.detail.includes('本数')));
  check('A/B后果指标保留事故类型前提',find('accident-ab').cue.includes('冲突')&&find('accident-ab').cue.includes('爆炸'));
  check('C/D易混点区分列车、调车及挤道岔',find('accident-cd').rows.some(r=>r.detail.includes('C1')&&r.detail.includes('D1'))&&find('accident-d').rows.find(r=>r.term==='D3').detail.includes('挤道岔'));
  check('来源资料不进入产品训练数据',allIds.size>0&&[...allIds].every(id=>!id.includes('accident-rule-2007')));
  const mime={'.html':'text/html','.json':'application/json','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'};
  server=http.createServer((req,res)=>{
    let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400).end();return;}
    const file=path.resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''));
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
    res.setHeader('Content-Type',(mime[path.extname(file)]||'application/octet-stream')+';charset=utf-8');
    res.setHeader('Cache-Control','no-store');fs.createReadStream(file).pipe(res);
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base=`http://127.0.0.1:${server.address().port}`;
  browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/guide.html?c=accident');
  await page.waitForSelector('details.topic',{state:'attached'});
  check('事故分类入口仅显示10个新增知识点',await page.locator('details.topic').count()===10);
  check('事故筛选按钮为选中状态',await page.locator('[data-category="accident"]').getAttribute('aria-pressed')==='true');
  check('手机直接显示已选事故分类，无需横向寻找',await page.locator('[data-category="accident"]').evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1;}));
  await page.locator('#accident-levels > summary').click();
  check('事故等级训练入口显示完整213题',await page.locator('#accident-levels [data-topic-start]').innerText()==='专项训练 · 213 题');
  check('依据默认收起',await page.locator('#accident-levels .topic-body details[open]').count()===0);
  await page.screenshot({path:path.join(__dirname,'accident-mobile.png'),fullPage:false});
  for(const width of [320,390,768]){
    await page.setViewportSize({width,height:844});
    check(width+'px事故分类无横向溢出',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await page.setViewportSize({width:390,height:844});
  await page.locator('#guide-search').fill('挤道岔');
  await page.waitForFunction(()=>document.querySelectorAll('details.topic').length<10);
  const found=await page.locator('details.topic').evaluateAll(nodes=>nodes.map(n=>n.id));
  check('事故分类可检索挤道岔并找到C/D对照及D类',found.includes('accident-cd')&&found.includes('accident-d'));
  await page.goto(base+'/guide.html?c=accident#accident-c');
  await page.waitForSelector('#accident-c[open]',{state:'attached'});
  await page.locator('#accident-c [data-topic-start]').click();
  await page.waitForFunction(()=>window.__BGB_TEST__&&ui.studying&&curSess()?.type==='topic');
  check('C类入口实际载入本专题全部49题',await page.evaluate(ids=>{const actual=curSess().queue.map(qId);return actual.length===ids.length&&ids.every(id=>actual.includes(id))&&curSess().topicId==='accident-c';},training.find(t=>t.id==='accident-c').ids));
  await page.screenshot({path:path.join(__dirname,'accident-training-mobile.png'),fullPage:false});
  check('事故训练手机无横向溢出',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  check('浏览器无运行错误',errors.length===0);
  console.log(JSON.stringify({passed:checks.length,accidentTopics:accident.length,accidentQuestions:allIds.size,memberships:training.reduce((n,t)=>n+t.ids.length,0)}));
}
run().catch(e=>{checks.push({name:'执行异常',pass:false,message:e.stack});console.error(e.stack);process.exitCode=1;}).finally(async()=>{
  fs.writeFileSync(path.join(__dirname,'verification.json'),JSON.stringify({at:new Date().toISOString(),checks,errors,files:Object.fromEntries(['index.html','sw.js','guide.js','guide-data.json','topic-data.json','易混考点分类速查.md'].map(f=>[f,hash(read(f))]))},null,2)+'\n');
  await browser?.close();await new Promise(r=>server?server.close(r):r());
});
