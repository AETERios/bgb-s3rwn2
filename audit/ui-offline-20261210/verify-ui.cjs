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
 for(const tab of ['today','bank','audio','settings']){await page.locator('[data-tab="'+tab+'"]').click();const d=await dimensions();check(tab+'页面无横向溢出',!d.overflow,d);check(tab+'可见按钮至少44px',!d.small.length,d.small);await page.screenshot({path:path.join(__dirname,'after-'+tab+'.png')});}
 await page.goto(base+'/guide.html');await page.waitForTimeout(200);let d=await dimensions();check('专题目录无溢出且按钮至少44px',!d.overflow&&!d.small.length,d);await page.screenshot({path:path.join(__dirname,'after-guide.png')});
 await page.goto(base);await ready();
 async function seed(kind,n=2){return page.evaluate(({kind,n})=>{const candidates=QS.filter(q=>q.k===kind&&practiceEligible(q.i)&&!q.answerPending&&!SourceExplanations.isConflict(q.i));const q=candidates[0],rest=QS.filter(q=>q.k==='c'&&practiceEligible(q.i)&&!SourceExplanations.isConflict(q.i)&&q.i!==candidates[0].i).slice(0,n-1);S.sess=newSess([q.i,...rest.map(q=>q.i)],'day');ui.mode='day';ui.studying=false;ui.pausedCard=null;enterStudy();ui.card.learnReady=true;render();saveLocal();return {id:q.i,kind:q.k,answer:q.a,options:q.o};},{kind,n});}
 async function resume(){await page.reload();await ready();await page.locator('[data-start="today"]').click();}
 async function afterTap(){await page.waitForTimeout(310);}
 let q=await seed('m');let opt=page.locator('[data-opt="0"]');await opt.scrollIntoViewIfNeeded();const before=await opt.boundingBox();await opt.tap();const after=await page.locator('[data-opt="0"]').boundingBox();check('多选立即选中且选项不发生布局位移',await page.locator('[data-opt="0"]').getAttribute('aria-pressed')==='true'&&Math.abs(before.y-after.y)<1&&Math.abs(before.height-after.height)<1);
 check('选择多选不自动提交或跳题',await page.evaluate(()=>!ui.card.answered&&curSess().pos===0));
 await resume();check('刷新恢复未提交多选草稿',await page.evaluate(()=>ui.card.sel.has(0)&&!ui.card.answered));
 await page.locator('[data-end]').tap();check('暂停返回首页',await page.evaluate(()=>!ui.studying));await page.locator('[data-start="today"]').tap();check('暂停后继续保留草稿',await page.evaluate(()=>ui.card.sel.has(0)));
 const bar=await page.locator('.study-actions').boundingBox();check('多选确认栏位于手机底部可触达区域',bar&&bar.y>650&&bar.y+bar.height<=845,bar);
 // Use the real option controls to answer correctly; read expected data without modifying it.
 for(const i of q.answer){if(i!==0)await page.locator('[data-opt="'+i+'"]').tap();}
 if(!q.answer.includes(0))await page.locator('[data-opt="0"]').tap();
 await page.locator('[data-confirm]').tap();check('多选提交后保持当前题并显示明确答案文字',await page.evaluate(()=>ui.card.answered&&ui.card.correct&&curSess().pos===0)&&await page.locator('.option-state').count()>0);
 const saved=await page.evaluate(id=>JSON.stringify(S.recs[id]),q.id);await resume();check('已提交结果刷新恢复且没有重复计分',await page.evaluate(({id,saved})=>ui.card.answered&&ui.card.correct&&JSON.stringify(S.recs[id])===saved,{id:q.id,saved}));
 await page.screenshot({path:path.join(__dirname,'after-multi-result.png')});
 await afterTap();await page.locator('[data-next="2"]').tap();check('下一题仅推进一次',await page.evaluate(()=>curSess().pos===1));check('提交到下一题不重复累计记录',await page.evaluate(({id,saved})=>JSON.stringify(S.recs[id])===saved,{id:q.id,saved}));
 await page.locator('[data-history-prev]').tap();check('上一题进入只读回看',await page.locator('[data-history-review]').count()===1&&await page.locator('.study-actions').count()===0);await page.locator('[data-history-return]').tap();check('回看返回当前题保留进度',await page.evaluate(()=>curSess().pos===1&&!ui.card.answered));
 q=await seed('c',3);await afterTap();await page.locator('[data-opt="'+q.answer+'"]').tap();check('单选提交后不自动跳题',await page.evaluate(()=>curSess().pos===0&&ui.card.answered&&ui.card.correct));await afterTap();const nextBox=await page.locator('[data-next="2"]').boundingBox();await page.mouse.click(nextBox.x+nextBox.width/2,nextBox.y+nextBox.height/2,{clickCount:2,delay:45});check('快速双击下一题不会误答下一题',await page.evaluate(()=>curSess().pos===1&&!ui.card.answered));
 q=await seed('j');await afterTap();await page.locator('[data-judge="'+q.answer+'"]').tap();check('判断题保留原评分并显示结果',await page.evaluate(()=>ui.card.answered&&ui.card.correct&&curSess().pos===0));
 q=await seed('f');check('手机进入填空题不自动弹键盘',await page.evaluate(()=>!document.activeElement.matches('input.fill')));const input=page.locator('input.fill').first();await input.fill('测试草稿');await input.blur();await resume();check('填空草稿刷新后保留',await page.locator('input.fill').first().inputValue()==='测试草稿');
 await page.locator('[data-giveup]').tap();check('填空核对后保留结果和下一题操作',await page.evaluate(()=>ui.card.checked)&&await page.locator('.study-actions [data-next]').count()>0);
 // Small screen, large text, dark mode and reduced motion use the same live page.
 await page.setViewportSize({width:320,height:700});await page.evaluate(()=>{document.documentElement.style.fontSize='24px';document.documentElement.dataset.theme='dark';render();});d=await dimensions();check('320px大字号答题不横向溢出',!d.overflow,d);await page.screenshot({path:path.join(__dirname,'after-small-dark.png')});
 await context.grantPermissions([]);await page.emulateMedia({reducedMotion:'reduce'});check('遵循系统减少动态效果',await page.evaluate(()=>getComputedStyle(document.querySelector('.btn')).transitionDuration.split(',').every(x=>parseFloat(x)===0)));
 await page.setViewportSize({width:1280,height:900});await page.evaluate(()=>{document.documentElement.style.fontSize='';render();});check('桌面端保持原位操作栏',await page.locator('.study-actions').count()===0);check('无浏览器运行错误',errors.length===0,errors);
 await browser.close();browser=null;await new Promise(r=>server.close(r));server=null;
}
run().catch(e=>{errors.push(e.stack);process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server)server.close();fs.writeFileSync(path.join(__dirname,'ui-verification.json'),JSON.stringify({checks,errors},null,2));console.log(JSON.stringify({checks:checks.length,passed:checks.filter(x=>x.pass).length,failed:checks.filter(x=>!x.pass).map(x=>x.name),errors:errors.map(x=>x.slice(0,180))}));});
