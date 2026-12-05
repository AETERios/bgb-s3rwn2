const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..'),checks=[],errors=[];
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+path.sep)||!fs.existsSync(f)){res.writeHead(404).end();return;}res.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':'text/html; charset=utf-8');fs.createReadStream(f).pipe(res);});
function check(ok,name){checks.push({name,ok:!!ok});assert(ok,name);}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{const context=await browser.newContext({viewport:{width:430,height:932},serviceWorkers:'block'}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));const url='http://127.0.0.1:'+server.address().port;
await page.goto(url);await page.waitForFunction(()=>window.__BGB_TEST__);
const seed=await page.evaluate(()=>{const a=__BGB_TEST__,S=a.state;S.cfg.bank='all';S.cfg.scope='all';S.cfg.objectiveOnly=0;S.recs={};S.log={};S.cfg.relearning={};S.cfg.rehearsals={};S.sess=null;
const ids=a.questions.filter(q=>q.k==='j'&&a.practiceEligible(q.i)).slice(0,36).map(q=>q.i),t=today(),now=Date.now();
for(const id of ids.slice(0,35)){S.recs[id]=[t+1,0,1,1,0,Math.floor(now/60000)];S.cfg.relearning[id]={v:1,base:0,counts:{test:1},active:true,step:0,streak:0,next:now+3600000,at:now,lastGrade:0};}
a.saveLocal();return {ids,baseline:JSON.stringify(S)};});
async function state(){return page.evaluate(()=>{const a=__BGB_TEST__,s=a.ui.xs;return {main:JSON.stringify(a.state),pos:s.pos,ids:s.queue.slice(s.roundStart,s.roundEnd).map(e=>e.split('|')[0]),groups:s.groups,ans:s.ans,exposures:s.groupExposures};});}
async function start(regroup=false){await page.evaluate(regroup=>__BGB_TEST__.startExtra(regroup?'wrong-shuffle':'wrong'),regroup);}
async function answer(right=true,guess=false){const val=await page.evaluate(right=>{const a=__BGB_TEST__,s=a.ui.xs,id=s.queue[s.pos].split('|')[0],want=a.QMAP.get(id).a;return Number(right?want:!want);},right);await page.locator('[data-judge="'+val+'"]').click();await page.locator('[data-next="'+(guess?1:right?2:0)+'"]').click();}
await start();let s=await state();check(s.groups.length===7,'all 35 pending questions remain grouped');const A=s.ids.slice(),missed=[A[0],A[2]],correct=A.filter(id=>!missed.includes(id));
for(let i=0;i<5;i++)await answer(i!==0&&i!==2);
s=await state();check(missed.every((id,i)=>s.ids.slice(0,2).includes(id)),'both just-wrong questions lead the very next group');check(correct.every(id=>!s.ids.includes(id)),'correct answers from a failed group move behind unseen questions');check(s.groups.flatMap(g=>g.ids).length===35,'all five obligations of the failed group remain');
const B=s.ids.slice();await page.reload();await page.waitForFunction(()=>window.__BGB_TEST__);await start();s=await state();check(JSON.stringify(s.ids)===JSON.stringify(B),'reload retains wrong-first order');
const Cwrong=B[3];for(let i=0;i<5;i++)await answer(i!==3);
s=await state();check(s.ids[0]===Cwrong,'the newest wrong answer leads the next group');check(missed.every(id=>!s.ids.includes(id)),'previously wrong questions now answered correctly are postponed');check(correct.every(id=>!s.ids.includes(id)),'earlier correct questions stay behind unseen questions');
await start(true);s=await state();check(s.ids[0]===Cwrong,'manual regroup retains wrong-answer priority');
// A guessed answer is still unmastered and comes first, even with a correct bank match.
await answer(true,true);for(let i=1;i<5;i++)await answer();s=await state();check(s.ids[0]===Cwrong,'guessed correct answer remains first for strengthening');
for(let i=0;i<5;i++)await answer();s=await state();check(s.groups.some(g=>g.passed&&g.ids.includes(Cwrong)),'correctly completing a group releases the strengthened question');check(!s.ids.includes(Cwrong),'passed question leaves the pending pool');
const seen=new Set([...A,...B]);let guard=0;
while(await page.locator('[data-wrong-groups-done]').count()===0&&guard++<20){s=await state();s.ids.forEach(id=>seen.add(id));for(let i=0;i<s.ids.length;i++)await answer();}
s=await state();check(guard<20,'remaining pending questions can all finish');check(s.groups.every(g=>g.passed),'no wrong or postponed question is lost');check(s.groups.flatMap(g=>g.ids).length===35,'final cleared groups contain exactly the original 35 questions');check(s.main===seed.baseline,'errors, guesses, passes, reloading and regrouping leave main progress unchanged');
// Upgrade an r64 saved session using its per-answer recent history.
await page.evaluate(()=>{const a=__BGB_TEST__,t=today(),ids=a.questions.filter(q=>q.k==='j'&&a.practiceEligible(q.i)).slice(0,12).map(q=>q.i);a.state.recs={};a.state.cfg.relearning={};for(const id of ids)a.state.recs[id]=[t,0,1,1,0,0];a.saveLocal();localStorage.removeItem('shiguang-wrong-groups-v1');});
await page.reload();await page.waitForFunction(()=>window.__BGB_TEST__);await start();const legacy=(await state()).ids.slice();for(let i=0;i<5;i++)await answer(i!==0);
await page.evaluate(()=>{const store=JSON.parse(localStorage.getItem('shiguang-wrong-groups-v1'));for(const s of Object.values(store.sessions))delete s.groupResults;localStorage.setItem('shiguang-wrong-groups-v1',JSON.stringify(store));});
await page.reload();await page.waitForFunction(()=>window.__BGB_TEST__);await start(true);s=await state();check(s.ids[0]===legacy[0],'r64 recent answer history restores individual wrong priority');check(legacy.slice(1).every(id=>!s.ids.includes(id)),'r64 correct answers stay postponed after upgrade');check(s.groups.at(-1).ids.length===2,'partial final group remains supported');
// All five wrong may repeat immediately: correctness priority overrides the old cooldown.
for(let i=0;i<5;i++)await answer(false);const five=(await state()).ids.slice();check(five.length===5,'five simultaneous wrong answers form a full next group');for(let i=0;i<5;i++)await answer(false);s=await state();check(five.every(id=>s.ids.includes(id)),'all five wrong questions remain first instead of being delayed as an old group');
check(errors.length===0,'no browser errors');
fs.writeFileSync(path.join(__dirname,'verification.json'),JSON.stringify({passed:checks.length,checks,errors},null,2));console.log(JSON.stringify({passed:checks.length,errors}));
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
