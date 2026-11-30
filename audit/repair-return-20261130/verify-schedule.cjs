// Exercise the actual scheduling functions, with time and rendering isolated.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
function source(name){const start=html.indexOf('function '+name+'(');assert.ok(start>=0);return html.slice(start,html.indexOf('\nfunction ',start+1));}
const code=['grade','pickRecaps','answer'].map(source).join('\n');
const context=vm.createContext({console});
vm.runInContext(`
const S={recs:{},log:{}},QMAP=new Map(),ui={mode:'extra'},STATION=10;
let s;
const today=()=>100,needsClozeReview=()=>false,markDirty=()=>{},toast=()=>{},curSess=()=>s,
historyReview=()=>false,saveHistoryCard=()=>{},tickTime=()=>{},markSess=()=>{},
blankCard=()=>({}),render=()=>{},focusFirstFill=()=>{},window={scrollTo(){}},
practiceEligible=()=>true,shuffle=a=>a,qId=e=>String(e).split('|')[0],qFlag=e=>+String(e).split('|')[1]||0;
function reset(flag=0){S.recs={};S.log={};s={queue:Array.from({length:50},(_,i)=>'Q'+i+'|'+(i===0?flag:0)),pos:0,ans:0,ok:0,bad:0,combo:0,best:0,segN:0,segOk:0,recent:[]};}
`+code,context);
function run(code){return JSON.parse(vm.runInContext('JSON.stringify((()=>{'+code+'})())',context));}
const intervals=run(`reset();let a=[];for(let i=0;i<9;i++){grade('Q0',2);a.push(S.recs.Q0[1]);}return a;`);
assert.deepEqual(intervals,[1,2,4,7,15,30,60,120,240]);
assert.deepEqual(run(`grade('Q0',0);return S.recs.Q0.slice(0,2);`),[101,0]);
assert.deepEqual(run(`reset();S.recs.Q0=[107,7,1,0,2,0];grade('Q0',1);return S.recs.Q0.slice(0,2);`),[103,3]);
const retry=run(`reset();answer(0,false);let first=s.queue.indexOf('Q0|1');s.pos=first;let record=S.recs.Q0.slice();answer(0,false);let second=s.queue.lastIndexOf('Q0|1');s.pos=second;answer(0,false);return {first,second,count:s.queue.filter(x=>x==='Q0|1').length,recordUnchanged:JSON.stringify(record)===JSON.stringify(S.recs.Q0)};`);
assert.deepEqual(retry,{first:7,second:23,count:2,recordUnchanged:true});
assert.equal(run(`reset();answer(1,false);return s.queue.indexOf('Q0|1');`),26);
assert.deepEqual(run(`reset(2);S.recs.Q0=[107,7,1,0,2,0];answer(2,true);return S.recs.Q0;`),[107,7,1,0,2,0]);
assert.deepEqual(run(`reset(2);S.recs.Q0=[107,7,1,0,2,0];answer(0,false);return S.recs.Q0.slice(0,2);`),[101,0]);
const recap=run(`reset();s.ans=9;s.recent=['weak|0','good|2','other|2'];answer(2,true);return {station:s.queue[1].startsWith('@station|10|'),recaps:s.queue.slice(2,4)};`);
// The just-answered card is among recent cards and may be chosen as a recap.
assert.deepEqual(recap,{station:true,recaps:['weak|2','Q0|2']});
const result={passed:true,intervalDays:intervals,wrongRetryGaps:[6,15],uncertainRetryGap:25,
  maxImmediateRetries:2,stationEveryAnswers:10,stationRecaps:2,
  earlyRecapCorrectPreservesDue:true,earlyRecapWrongResetsDue:true};
fs.writeFileSync(path.join(__dirname,'schedule-result.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));
