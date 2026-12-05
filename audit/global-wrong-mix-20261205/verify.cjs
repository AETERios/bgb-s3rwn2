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
await start();let s=await state();check(s.groups.length===7,'all 35 pending questions are grouped');check(s.main===seed.baseline,'starting drill preserves main progress');
const original=s.groups.map(g=>g.ids.slice().sort().join('|')),seen=new Set(),first=s.ids.slice();
for(let group=0;group<7;group++){
 s=await state();check(s.ids.length===5,'full five-question group '+group);check(s.ids.every(id=>!seen.has(id)),'unseen questions enter before earlier repeats '+group);s.ids.forEach(id=>seen.add(id));
 if(group===1)check(s.ids.every(id=>!first.includes(id)),'failed questions have an intervening group');
 for(let i=0;i<5;i++)await answer(i!==0);
 if(group===0){check(await page.locator('.wrong-group-status strong').textContent()==='错题专练 · 第 2 组','group number advances after remix even without a pass');s=await state();await page.reload();await page.waitForFunction(()=>window.__BGB_TEST__);await start();const resumed=await state();check(JSON.stringify(resumed.ids)===JSON.stringify(s.ids)&&resumed.pos===s.pos,'reload resumes current newly mixed group');}
}
s=await state();check(seen.size===35,'every pending question appears without starvation');check(!original.includes(s.ids.slice().sort().join('|')),'second pass changes members instead of only question order');check(Object.keys(s.exposures).length===35&&Object.values(s.exposures).every(n=>n===1),'independent exposure count records completed groups');
check(s.groups.flatMap(g=>g.ids).length===35,'one wrong retains all five obligations');
const before=new Set(s.groups.flatMap(g=>g.ids));await start(true);s=await state();check(s.groups.flatMap(g=>g.ids).every(id=>before.has(id))&&s.groups.flatMap(g=>g.ids).length===35,'manual remix preserves all pending questions');
const passedIds=s.ids.slice();for(let i=0;i<5;i++)await answer();s=await state();check(s.groups.filter(g=>g.passed).length===1,'fully correct group passes');check(s.ids.every(id=>!passedIds.includes(id)),'passed questions leave current pending pool');
for(let g=0;g<6;g++)for(let i=0;i<5;i++)await answer();check(await page.locator('[data-wrong-groups-done]').count()===1,'all groups can finish without lost or duplicated questions');s=await state();check(s.main===seed.baseline,'errors, passes, regrouping and completion preserve all main records and daily session');
// Older saved groups are upgraded on entry, retaining their unfinished questions.
await page.evaluate(()=>{const a=__BGB_TEST__,id=a.questions.find(q=>q.k==='j'&&!a.state.recs[q.i]&&a.practiceEligible(q.i)).i,t=today();a.state.recs[id]=[t,0,1,1,0,0];a.saveLocal();const store=JSON.parse(localStorage.getItem('shiguang-wrong-groups-v1'));store.cleared={};for(const s of Object.values(store.sessions)){delete s.groupMixVersion;delete s.groupExposures;for(const g of s.groups)g.passed=false;}localStorage.setItem('shiguang-wrong-groups-v1',JSON.stringify(store));});
await page.reload();await page.waitForFunction(()=>window.__BGB_TEST__);await start();s=await state();check(s.groups.flatMap(g=>g.ids).length===36,'legacy grouping upgrade includes newly wrong question');check(s.groups.at(-1).ids.length===1,'partial final group retained');
async function resetPool(n){await page.evaluate(n=>{const a=__BGB_TEST__,S=a.state,t=today();S.recs={};S.cfg.relearning={};S.cfg.rehearsals={};for(const q of a.questions.filter(q=>q.k==='j'&&a.practiceEligible(q.i)).slice(0,n))S.recs[q.i]=[t,0,1,1,0,0];a.saveLocal();localStorage.removeItem('shiguang-wrong-groups-v1');},n);await page.reload();await page.waitForFunction(()=>window.__BGB_TEST__);await start();}
await resetPool(5);const onlyFive=(await state()).ids;await answer(true,true);for(let i=1;i<5;i++)await answer();s=await state();check(s.groups.every(g=>!g.passed)&&s.ids.length===5,'a guessed answer retains the whole five-question group');check(onlyFive.every(id=>s.ids.includes(id)),'five remaining questions stay available when no other partners exist');for(let i=0;i<5;i++)await answer();check(await page.locator('[data-wrong-groups-done]').count()===1,'single remaining group can pass');
await resetPool(6);const sixSeen=new Set((await state()).ids);for(let i=0;i<5;i++)await answer(i!==0);s=await state();s.ids.forEach(id=>sixSeen.add(id));check(sixSeen.size===6,'small pools introduce their untouched question before repeated questions');
check(errors.length===0,'no browser runtime errors');
fs.writeFileSync(path.join(__dirname,'verification.json'),JSON.stringify({passed:checks.length,checks,errors},null,2));console.log(JSON.stringify({passed:checks.length,errors}));
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close();});
