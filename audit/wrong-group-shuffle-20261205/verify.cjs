const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const {chromium}=require('C:/Users/eilot/.workbuddy/binaries/node/workspace/node_modules/playwright-core');
const root=path.resolve(__dirname,'../..'),checks=[],errors=[];
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+path.sep)||!fs.existsSync(f)){res.writeHead(404).end();return;}res.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':'text/html; charset=utf-8');fs.createReadStream(f).pipe(res);});
function check(ok,name){checks.push({name,ok:!!ok});assert(ok,name);}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{const context=await browser.newContext({viewport:{width:430,height:932},serviceWorkers:'block'}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));const url='http://127.0.0.1:'+server.address().port;
await page.goto(url);await page.waitForFunction(()=>window.__BGB_TEST__);
const seed=await page.evaluate(()=>{const a=__BGB_TEST__,S=a.state;S.cfg.bank='all';S.cfg.scope='all';S.cfg.objectiveOnly=0;S.recs={};S.log={};S.cfg.relearning={};S.cfg.rehearsals={};S.sess=null;const ids=a.questions.filter(q=>q.k==='j'&&a.practiceEligible(q.i)).slice(0,16).map(q=>q.i),t=today(),now=Date.now();
for(const [i,id] of ids.slice(0,13).entries()){S.recs[id]=[t+1,0,1,1,0,Math.floor((now-i*1000)/60000)];S.cfg.relearning[id]={v:1,base:0,counts:{test:1},active:true,step:0,streak:0,next:now+3600000,at:now-i*1000,lastGrade:0};}
const mastered=ids[12];S.recs[mastered][4]=2;S.cfg.relearning[mastered].active=false;
S.sess=a.newSess(ids.slice(13),'day');a.saveLocal();return {ids,baseline:JSON.stringify(S),mastered};});
async function state(){return page.evaluate(()=>{const a=__BGB_TEST__,s=a.ui.xs;return {main:JSON.stringify(a.state),pos:s.pos,roundStart:s.roundStart,ids:s.queue.slice(s.roundStart,s.roundEnd).map(e=>e.split('|')[0]),group:s.groupIndex,groups:s.groups,waiting:s.waiting,ans:s.ans,pending:s.pendingAnswer,card:a.ui.card};});}
async function start(){await page.evaluate(()=>__BGB_TEST__.startExtra('wrong'));}
async function select(right){const val=await page.evaluate(right=>{const a=__BGB_TEST__,s=a.ui.xs,id=s.queue[s.pos].split('|')[0],want=a.QMAP.get(id).a;return Number(right?want:!want);},right);await page.locator('[data-judge="'+val+'"]').click();}
async function next(right=true,guess=false){await page.locator('[data-next="'+(guess?1:right?2:0)+'"]').click();}
async function answer(right=true,guess=false){await select(right);await next(right,guess);}
await start();let s=await state();check(s.groups.length===3&&s.groups.map(g=>g.ids.length).join(',')==='5,5,2','groups contain five questions and retain a final partial group');
check(!s.groups.flatMap(g=>g.ids).includes(seed.mastered),'graduated historical wrong questions do not return automatically');
check(s.main===seed.baseline,'entering dedicated drills leaves all main state unchanged');
const A=s.ids.slice();check(await page.locator('[data-wrong-group="1"]').count()===1,'dedicated page explains current five-question group');
await answer();await select(false);s=await state();check(s.main===seed.baseline&&s.pending.right===false,'submitting a new error saves only the independent drill');
await page.reload();await page.waitForFunction(()=>window.__BGB_TEST__);await start();s=await state();check(s.pos===1&&s.card.answered&&!s.card.correct,'reload restores an already submitted wrong answer without regrading');
await next(false);await answer();await answer();await answer();s=await state();check(s.group===1&&s.groups[0].passed===false,'one wrong answer requires a full group retry after the next group');const B=s.ids.slice();
await answer();await select(true);await page.locator('[data-end]').click();await start();s=await state();check(s.group===1&&s.card.answered&&s.card.correct,'pause resumes the submitted answer');
await page.reload();await page.waitForFunction(()=>window.__BGB_TEST__);await start();s=await state();check(s.card.answered&&s.card.correct,'reload prioritizes the submitted card over an older pause snapshot');await next();await answer();await answer();await answer();
s=await state();check(s.group===0&&JSON.stringify(s.ids)===JSON.stringify(A),'A1-A5 all return after exactly one intervening B group');check(s.groups[1].passed,'all-correct B is marked passed');
await page.locator('[data-history-prev]').click();check(await page.locator('[data-history-return]').count()===1,'previous-question history remains available');await page.locator('[data-history-return]').click();check((await state()).group===0,'history review does not advance drill groups');
for(let i=0;i<5;i++)await answer();s=await state();check(s.group===2&&s.groups[0].passed,'passing a retry removes the entire group from rotation');
await answer();await answer(false);s=await state();check(s.group===2&&s.groups[2].rounds===2,'only remaining failed group repeats as a whole');
await answer(true,true);await answer();s=await state();check(s.groups[2].rounds===3&&!s.groups[2].passed,'a guessed correct answer cannot pass the group');
await answer();await answer();s=await state();check(s.groups.every(g=>g.passed),'all groups eventually pass only after one fully correct round');check(await page.locator('[data-wrong-groups-done]').count()===1,'completion page is specific to independent drills');
check(s.main===seed.baseline,'all right, wrong, guessed, repeated, paused and reloaded drill answers leave main counts, due dates, logs and daily queue unchanged');
await page.locator('[data-end]').first().click();const count=await page.locator('[data-start="wrong"]').innerText();check(count.includes('0 题待练'),'passed historical errors are not immediately offered again');
await page.evaluate(id=>{const a=__BGB_TEST__;a.state.cfg.relearning[id].counts.test++;a.state.cfg.relearning[id].active=true;a.state.cfg.relearning[id].lastGrade=0;a.state.recs[id][3]++;a.state.recs[id][4]=0;a.saveLocal();},A[1]);
await start();s=await state();check(s.group===0&&s.ids.length===1&&s.ids[0]===A[1],'a new round rebuilds from currently pending errors instead of fixed old partners');
const updated=s.main;await answer();check((await state()).main===updated,'reopened drills also leave main progress unchanged');
await page.evaluate(id=>{const a=__BGB_TEST__,t=today(),now=Date.now();a.state.recs[id]=[t+1,0,1,1,0,Math.floor(now/60000)];a.state.cfg.relearning[id]={v:1,base:0,counts:{test:1},active:true,step:0,streak:0,next:now+3600000,at:now,lastGrade:0};a.saveLocal();},seed.ids[13]);await start();s=await state();check(s.groups.length===1&&s.ids.length===1&&s.ids[0]===seed.ids[13],'newly wrong questions join even before their one-hour normal review time');
await answer();check((await state()).groups.every(g=>g.passed),'a final one-question group can pass');
await page.screenshot({path:path.join(__dirname,'completed-mobile.png'),fullPage:true});

// A failed group returns after exactly one other group, even when that group also fails.
async function resetDrill(kinds){return page.evaluate(kinds=>{window._drillRandom ||= Math.random;Math.random=()=>0.999999;const a=__BGB_TEST__,S=a.state;wrongGroupData=null;localStorage.removeItem('shiguang-wrong-groups-v1');S.recs={};S.log={};S.cfg.relearning={};S.cfg.rehearsals={};S.sess=null;const pool=a.poolIds(),used=new Set(),ids=kinds.map(k=>{const id=pool.find(id=>!used.has(id)&&a.QMAP.get(id).k===k);if(!id)throw Error('missing eligible '+k);used.add(id);return id;});const now=Date.now();ids.forEach((id,i)=>{S.recs[id]=[today()+1,0,i+1,1,0,Math.floor(now/60000)];S.cfg.relearning[id]={v:1,base:0,counts:{test:1},active:true,step:0,streak:0,next:now+3600000,at:now,lastGrade:0};});a.saveLocal();return {ids,baseline:JSON.stringify(S)};},kinds);}
let extraSeed=await resetDrill(Array(15).fill('j'));await start();const originalA=(await state()).ids;
for(let i=0;i<5;i++)await answer(i!==0);for(let i=0;i<5;i++)await answer(i!==0);
s=await state();check(s.group===0&&s.ids.join()===originalA.join(),'both groups failing alternates A B A before an untouched C group');
for(let i=0;i<5;i++)await answer();check((await state()).group===1,'passing A returns to failed B');
for(let i=0;i<5;i++)await answer();check((await state()).group===2,'passing B releases the following group');
check((await state()).main===extraSeed.baseline,'alternating two failed groups leaves the normal plan unchanged');
// Exercise real objective and fill submissions, rather than calling the grading helper directly.
extraSeed=await resetDrill(['c','m','f','j','j']);await start();
async function objective(right){const q=await page.evaluate(()=>{const a=__BGB_TEST__;return a.QMAP.get(a.ui.xs.queue[a.ui.xs.pos].split('|')[0]);});
 const opts=q.k==='m'?q.a:[q.a];for(const n of (right?opts:[q.o.findIndex((_,i)=>!opts.includes(i))]))await page.locator('[data-opt="'+n+'"]').click();
 if(q.k==='m')await page.locator('[data-confirm]').click();await next(right);}
await objective(false);await objective(true);
let fillAnswers=await page.evaluate(()=>{const c=__BGB_TEST__.ui.card;return c.shown.map(i=>c.data.spans[i].a);});
await page.locator('input.fill[data-fi="0"]').fill(fillAnswers[0]);await page.locator('[data-end]').click();await page.reload();await page.waitForFunction(()=>window.__BGB_TEST__);await start();check(await page.locator('input.fill[data-fi="0"]').inputValue()===fillAnswers[0],'unsubmitted fill input survives pause and reload');
for(let i=0;i<fillAnswers.length;i++)await page.locator('input.fill[data-fi="'+i+'"]').fill(fillAnswers[i]);
await page.locator('[data-check]').click();check(await page.evaluate(()=>__BGB_TEST__.ui.card.allOk),'fill-in answers are checked normally within independent practice');await next();await answer();await answer();
s=await state();check(!s.groups[0].passed&&s.groups[0].rounds===2&&s.pos===s.roundStart,'a wrong single choice repeats the entire mixed-type group');
await objective(true);await objective(true);
await page.locator('[data-giveup]').click();await next(false);await answer();await answer();
check(!(await state()).groups[0].passed,'a failed fill-in answer also prevents whole-group completion');
await objective(true);await objective(true);
fillAnswers=await page.evaluate(()=>{const c=__BGB_TEST__.ui.card;return c.shown.map(i=>c.data.spans[i].a);});
for(let i=0;i<fillAnswers.length;i++)await page.locator('input.fill[data-fi="'+i+'"]').fill(fillAnswers[i]);await page.locator('[data-check]').click();await next();await answer();await answer();
check((await state()).groups.every(g=>g.passed),'single choice, multiple choice, fill-in and judgment can pass one mixed group');
check((await state()).main===extraSeed.baseline,'all question types preserve main answer counts, due dates and daily progress');


// Controlled randomness makes mixing checks deterministic without depending on chance.
extraSeed=await resetDrill(Array(31).fill('j'));
await page.evaluate(()=>{Math.random=()=>0;});await start();s=await state();
check(s.groups.map(g=>g.ids.length).join(',')==='5,5,5,5,5,5,1','all pending questions are grouped, with no five-group limit');
check(s.groups.flatMap(g=>g.ids).join()!==extraSeed.ids.join(),'initial grouping shuffles question order');
const firstLayout=s.groups.map(g=>g.ids.slice());
for(let i=0;i<5;i++)await answer(i!==0);
for(let i=0;i<5;i++)await answer(); // B passes, A is back for its whole-group retry.
s=await state();const pendingIds=s.groups.filter(g=>!g.passed).flatMap(g=>g.ids).sort();
check(s.ids.join()===firstLayout[0].join(),'randomized groups still repeat the original full failed group after one group');
await select(false);const beforeRemix=(await state()).main;
await page.evaluate(()=>{Math.random=()=>0.999999;});await page.locator('[data-start="wrong-shuffle"]').click();s=await state();
check(s.groups.flatMap(g=>g.ids).sort().join()===pendingIds.join(),'regroup retains every question from failed or untouched groups, including their correct partners');
check(!s.groups.flatMap(g=>g.ids).some(id=>firstLayout[1].includes(id)),'already passed groups are excluded from fresh mixing');
const oldSets=firstLayout.filter((_,i)=>i!==1).map(g=>g.slice().sort().join()).sort().join('|');
const newSets=s.groups.map(g=>g.ids.slice().sort().join()).sort().join('|');
check(newSets!==oldSets,'fresh mixing changes group membership, not just the order of groups');
check(s.main===beforeRemix&&s.main===extraSeed.baseline,'regroup preserves all normal-study statistics and schedules');
const remixLayout=s.groups.map(g=>g.ids.slice());await page.locator('[data-end]').click();await page.reload();await page.waitForFunction(()=>window.__BGB_TEST__);await start();s=await state();
check(JSON.stringify(s.groups.map(g=>g.ids))===JSON.stringify(remixLayout),'pause and reload resume current randomized groups without reshuffling');
// A fully passed batch must not preserve old fixed partners in a later batch.
while(!(await state()).groups.every(g=>g.passed))await answer();
await page.evaluate(ids=>{const a=__BGB_TEST__;for(const id of ids){a.state.cfg.relearning[id].counts.test++;a.state.recs[id][3]++;a.state.recs[id][4]=0;}a.saveLocal();Math.random=()=>0;},extraSeed.ids.slice(0,8));
await start();s=await state();check(s.groups.length===2&&s.groups.flatMap(g=>g.ids).sort().join()===extraSeed.ids.slice(0,8).sort().join(),'next batch randomly groups all newly pending errors and drops fixed old groups');
check(s.groups.flatMap(g=>g.ids).join()!==extraSeed.ids.slice(0,8).join(),'the next batch is shuffled again');

check(errors.length===0,'no browser errors');fs.writeFileSync(path.join(__dirname,'verification.json'),JSON.stringify({passed:checks.length,checks,errors},null,2));console.log(JSON.stringify({passed:checks.length,errors}));await context.close();
}finally{await browser.close();server.close();}})().catch(e=>{console.error(String(e));process.exitCode=1;server.close();});
