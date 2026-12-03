/* Shared by the PWA and desktop dictation. No question-bank or storage resets. */
(()=>{
'use strict';
const APP_KEY='jidiao-bgb-app-v1', DESKTOP_KEY='shiguang-desktop-dictation-v1';
const AUTH_KEY='shiguang-cloud-session-v1', MAX_BYTES=16*1024*1024;
const CLOUD={url:'https://gtkofsnajvctjrxpwpfy.supabase.co',key:'sb_publishable_A6nO6DLydaA8yjsuIppXvg_akqV6Flh'};
const clone=o=>JSON.parse(JSON.stringify(o));
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const read=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}};
function cleanParse(text){
 return JSON.parse(text,(k,v)=>{if(['__proto__','prototype','constructor'].includes(k))throw Error('文件含不支持的字段');return v});
}
function validate(envelope){
 if(!plain(envelope)||envelope.format!=='shiguang-progress'||envelope.version!==2)throw Error('不是拾光进度文件');
 const s=envelope.app;
 if(s!==null){
  if(!plain(s)||!plain(s.cfg)||!plain(s.recs)||!plain(s.log)||!(s.sess===null||plain(s.sess)))throw Error('进度结构不完整');
  for(const r of Object.values(s.recs))if(!Array.isArray(r)||r.length!==6||r.some(n=>typeof n!=='number'||!Number.isFinite(n)))throw Error('做题记录格式有误');
  for(const r of Object.values(s.log))if(!Array.isArray(r)||r.some(n=>typeof n!=='number'||!Number.isFinite(n)))throw Error('学习时间记录格式有误');
  if(s.sess&&(!Array.isArray(s.sess.queue)||s.sess.queue.some(id=>typeof id!=='string')))throw Error('练习队列格式有误');
  for(const c of Object.values(s.cfg.clozes||{})){
   if(!plain(c)||!Array.isArray(c.m)||c.m.some(m=>!Array.isArray(m)||m.length!==2||!m.every(Number.isInteger)||m[0]<0||m[1]<=m[0]))throw Error('挖空标注格式有误');
  }
  if(s.cfg.relearning!==undefined){
   if(!plain(s.cfg.relearning))throw Error('错题强化记录格式有误');
   for(const r of Object.values(s.cfg.relearning)){
    if(!plain(r)||r.v!==1||!plain(r.counts)||typeof r.active!=='boolean'||![r.base,r.step,r.streak,r.next,r.at].every(n=>Number.isSafeInteger(n)&&n>=0)||r.step>2||r.streak>3||Object.values(r.counts).some(n=>!Number.isSafeInteger(n)||n<0))throw Error('错题强化记录格式有误');
     for(const key of ['correctCounts','guessCounts','voidCounts','voidCorrectCounts','voidGuessCounts'])if(r[key]!==undefined&&(!plain(r[key])||Object.values(r[key]).some(n=>!Number.isSafeInteger(n)||n<0)))throw Error('答题次数记录格式有误');
   }
  }
 }
 const d=envelope.desktop;
 if(d!==null&&(!plain(d)||!plain(d.entries||{})||!plain(d.days||{})))throw Error('默写进度格式有误');
 return envelope;
}
function envelope(app=read(APP_KEY),desktop=read(DESKTOP_KEY),dated=true){
 return validate({format:'shiguang-progress',version:2,...(dated?{exportedAt:new Date().toISOString()}:{}),app:app?clone(app):null,desktop:desktop?clone(desktop):null});
}
async function transform(bytes,kind){
 const Type=kind==='zip'?globalThis.CompressionStream:globalThis.DecompressionStream;
 if(!Type)throw Error('这个浏览器不支持压缩进度，请使用新版 Safari、Chrome 或未压缩文件');
 const stream=new Blob([bytes]).stream().pipeThrough(new Type('gzip')),reader=stream.getReader();
 const chunks=[];let size=0;
 try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>MAX_BYTES)throw Error('进度文件过大，已停止读取');chunks.push(value)}}catch(e){await reader.cancel().catch(()=>{});throw e}
 const result=new Uint8Array(size);let offset=0;for(const c of chunks){result.set(c,offset);offset+=c.length}return result;
}
function b64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function unb64(s){if(!/^[A-Za-z0-9_\-+/=\s]+$/.test(s))throw Error('进度码含无效字符');const raw=atob(s.replace(/\s/g,'').replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
async function encode(data){return 'JDBG2:'+b64(await transform(new TextEncoder().encode(JSON.stringify(validate(data))),'zip'))}
async function decode(input){
 let bytes;
 if(typeof input==='string'){
  const raw=input.replace(/^\uFEFF/,'').trim();if(raw.length>MAX_BYTES)throw Error('进度码过大');
  if(raw.startsWith('JDBG1:')){const old=cleanParse(raw.slice(6));return validate({format:'shiguang-progress',version:2,app:old,desktop:null})}
  if(raw.startsWith('JDBG2:'))bytes=await transform(unb64(raw.slice(6)),'unzip');
  else return validate(cleanParse(raw));
 }else{
  bytes=new Uint8Array(input);if(bytes.length>MAX_BYTES)throw Error('进度文件过大');
  if(new TextDecoder().decode(bytes.subarray(0,5))==='SGP2\n')bytes=await transform(bytes.subarray(5),'unzip');
  else return decode(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 }
 return validate(cleanParse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
}
async function makeFile(data){
 const text=JSON.stringify(validate(data));let contents,name;
 if(globalThis.CompressionStream){const zipped=await transform(new TextEncoder().encode(text),'zip');contents=[new TextEncoder().encode('SGP2\n'),zipped];name='拾光进度-'+new Date().toISOString().slice(0,10)+'.sgprogress'}
 else{contents=[text];name='拾光进度-'+new Date().toISOString().slice(0,10)+'.json'}
 return new File(contents,name,{type:'application/octet-stream'});
}
function download(file){const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}
function mergeDesktop(local,incoming){
 if(!incoming)return local;
 if(!local)return clone(incoming);
 const next={...local,entries:{...(local.entries||{})},days:clone(local.days||{})};
 for(const [id,e] of Object.entries(incoming.entries||{}))if(!next.entries[id]||(e.updatedAt||0)>(next.entries[id].updatedAt||0))next.entries[id]=clone(e);
 for(const [day,e] of Object.entries(incoming.days||{})){
  if(!next.days[day])next.days[day]=clone(e);
  else for(const k of ['ms','rounds'])next.days[day][k]=Math.max(+next.days[day][k]||0,+e[k]||0);
 }
 return next;
}
function canonical(o){if(Array.isArray(o))return o.map(canonical);if(plain(o))return Object.fromEntries(Object.keys(o).sort().map(k=>[k,canonical(o[k])]));return o}
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function mergeApp(local,incoming){
 if(!incoming)return clone(local);if(!local)return clone(incoming);
 const a=local.cfg||{},b=incoming.cfg||{},next=clone(local);
 next.cfg={...a,...((b.u||0)>(a.u||0)?b:{})};
 // Minute stamps are retained in recs; use matching attempt metadata to order rapid answers.
 const resultAt=(app,id)=>{const r=app.recs?.[id],practice=app.cfg?.rehearsals?.[id];return Math.max((r?.[5]||0)*60000,practice?.[1]===r?.[4]?practice[0]||0:0);};
 for(const [id,r] of Object.entries(incoming.recs||{}))if(!next.recs[id]||resultAt(incoming,id)>resultAt(local,id))next.recs[id]=clone(r);
 for(const [day,v] of Object.entries(incoming.log||{})){const mine=next.log[day]||[];next.log[day]=Array.from({length:Math.max(mine.length,v.length)},(_,i)=>Math.max(mine[i]||0,v[i]||0));}
 if(incoming.sess&&(incoming.sess.u||0)>(next.sess?.u||0))next.sess=clone(incoming.sess);
 const marks={},times={},deleted={},history={};
 const add=(id,v)=>{if(!v)return;const list=history[id]||=[];if(!list.some(x=>same(x,v)))list.push(clone(v));};
 for(const cfg of [a,b])for(const [id,versions] of Object.entries(cfg.clozeSyncConflicts||{}))for(const v of versions)add(id,v);
 for(const id of new Set([...Object.keys(a.clozes||{}),...Object.keys(b.clozes||{}),...Object.keys(a.clozeDeletedAt||{}),...Object.keys(b.clozeDeletedAt||{})])){
  const x=a.clozes?.[id],y=b.clozes?.[id],ta=+(a.clozeEditedAt?.[id]??(x?a.u:0)??0),tb=+(b.clozeEditedAt?.[id]??(y?b.u:0)??0),td=Math.max(a.clozeDeletedAt?.[id]||0,b.clozeDeletedAt?.[id]||0);
  if(x&&y&&!same(x,y)){add(id,x);add(id,y);}times[id]=Math.max(ta,tb);
  const chosen=!x?y:!y?x:tb>ta?y:ta>tb?x:JSON.stringify(canonical(x))>JSON.stringify(canonical(y))?x:y;
  if(td){deleted[id]=td;if(chosen&&td>=times[id])add(id,chosen);}
  if(chosen&&(!td||times[id]>td))marks[id]=clone(chosen);
 }
 for(const list of Object.values(history))list.sort((x,y)=>JSON.stringify(canonical(x)).localeCompare(JSON.stringify(canonical(y))));
 next.cfg.clozes=marks;next.cfg.clozeEditedAt=times;next.cfg.clozeDeletedAt=deleted;next.cfg.clozeSyncConflicts=history;
 next.cfg.mnemonics=clone(a.mnemonics||{});for(const [id,v] of Object.entries(b.mnemonics||{}))if(!next.cfg.mnemonics[id]||(v.at||0)>(next.cfg.mnemonics[id].at||0))next.cfg.mnemonics[id]=clone(v);
 // Supplementary retrievals merge per question, independently of config edits.
 if(a.rehearsals||b.rehearsals){
  next.cfg.rehearsals=clone(a.rehearsals||{});
  for(const [id,v] of Object.entries(b.rehearsals||{})){
   const mine=next.cfg.rehearsals[id];
   if(!mine||v[0]>mine[0]||(v[0]===mine[0]&&v[1]<mine[1]))next.cfg.rehearsals[id]=clone(v);
  }
 }
 // Per-device monotone counters retain mistakes made offline on either device.
 if(a.relearning||b.relearning){
  next.cfg.relearning={};
  for(const id of new Set([...Object.keys(a.relearning||{}),...Object.keys(b.relearning||{})])){
   const x=a.relearning?.[id],y=b.relearning?.[id];
   if(!x||!y){next.cfg.relearning[id]=clone(x||y);continue;}
   const chosen=x.at>y.at?x:y.at>x.at?y:(x.lastGrade??2)<(y.lastGrade??2)?x:(y.lastGrade??2)<(x.lastGrade??2)?y:JSON.stringify(x)<JSON.stringify(y)?x:y;
    const r=clone(chosen);r.base=Math.max(x.base||0,y.base||0);
    for(const key of ['counts','correctCounts','guessCounts','voidCounts','voidCorrectCounts','voidGuessCounts']){
     if(key!=='counts'&&!x[key]&&!y[key])continue;
     r[key]={};
     for(const device of new Set([...Object.keys(x[key]||{}),...Object.keys(y[key]||{})]))r[key][device]=Math.max(x[key]?.[device]||0,y[key]?.[device]||0);
    }
    if(r.base>(chosen.base||0)||Object.entries(r.counts).some(([device,n])=>Math.max(0,n-(r.voidCounts?.[device]||0))>Math.max(0,(chosen.counts?.[device]||0)-(chosen.voidCounts?.[device]||0)))){
    // A previously unseen offline mistake invalidates a success streak.
     const mistakes=r.base+Object.entries(r.counts).reduce((sum,[device,n])=>sum+Math.max(0,n-(r.voidCounts?.[device]||0)),0);
    r.active=true;r.step=0;r.streak=0;r.lastGrade=0;r.next=r.at+(mistakes>=4?10:mistakes>=2?15:20)*60000;
   }
   next.cfg.relearning[id]=r;
  }
 }
 return next;
}
let adapter=null,timer=null,busy=false,again=false,auth=read(AUTH_KEY),status={mode:'local',text:'未登录云同步，进度保存在本机'},failures=0;
function notify(mode,text){status={mode,text};globalThis.dispatchEvent(new CustomEvent('shiguang-sync-status',{detail:status}))}
function saveAuth(s){auth=s;if(s)localStorage.setItem(AUTH_KEY,JSON.stringify(s));else localStorage.removeItem(AUTH_KEY)}
async function request(path,{method='GET',body,token}={}){
 const response=await fetch(CLOUD.url+path,{method,headers:{apikey:CLOUD.key,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});
 const text=await response.text();let data;try{data=text?JSON.parse(text):null}catch{data=null}
 if(!response.ok){const messages={email_address_not_authorized:'当前邮件服务仅支持 Supabase 项目关联邮箱，请用创建项目时的邮箱注册。',over_email_send_rate_limit:'确认邮件发送过于频繁，请稍后再试（当前免费邮件服务每小时最多两封）。',email_not_confirmed:'请先打开邮箱中的确认邮件，再返回登录。',invalid_credentials:'同步账号邮箱或密码不正确。Supabase 后台账号不能直接登录拾光；首次使用请先注册拾光同步账号。'};const raw=data?.msg||data?.message||data?.error_description||'',code=data?.error_code||data?.code;const message=messages[code]||(/invalid login credentials/i.test(raw)?messages.invalid_credentials:/error sending confirmation email/i.test(raw)?'同步账号确认邮件发送失败，请联系项目管理员开通账号后再登录；本机进度保留。':raw);const error=Error(message||'云同步暂时无法连接（'+response.status+'）');error.status=response.status;throw error}return data;
}
async function session(){
 if(!auth?.access_token)return null;
 if((auth.expires_at||0)*1000>Date.now()+60000)return auth;
 try{const fresh=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:auth.refresh_token}});saveAuth(fresh);return auth}
 catch(e){if(auth===previous&&(e.status===400||e.status===401)){saveAuth(null);notify('login','登录已过期，请重新登录；本机进度仍保留')}throw e}
}
function schedule(){if(!auth||!adapter)return;clearTimeout(timer);notify('pending',navigator.onLine?'本机已保存，等待同步…':'已保存在本机，联网后自动同步');timer=setTimeout(()=>sync(),1500)}
async function sync(){
 if(!adapter||!auth)return false;
 if(busy){again=true;return false}
 if(!navigator.onLine){notify('pending','已保存在本机，联网后自动同步');return false}
 busy=true;clearTimeout(timer);notify('connecting','正在合并手机和电脑进度…');
 try{
  const s=await session();if(!s)return false;
  const path='/rest/v1/shiguang_progress',filter='?user_id=eq.'+encodeURIComponent(s.user.id);
  for(let attempt=0;attempt<4;attempt++){
   const rows=await request(path+filter+'&select=payload,revision',{token:s.access_token});const row=rows?.[0];
   if(!auth||auth.user.id!==s.user.id)return false;
   if(row){const incoming=await decode(row.payload);await adapter.apply(incoming,'cloud')}
   const snapshot=adapter.snapshot(false);
   if(row&&same(await decode(row.payload),snapshot)){notify('cloud','进度已同步 · '+new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}));failures=0;return true}
   const payload=await encode(snapshot);if(!auth||auth.user.id!==s.user.id)return false;
   try{
    if(row){const updated=await request(path+filter+'&revision=eq.'+row.revision+'&select=revision',{method:'PATCH',body:{payload,revision:row.revision+1},token:s.access_token});
     // REST defaults to a minimal response. Fetching the row verifies the compare-and-swap.
     const check=await request(path+filter+'&select=revision,payload',{token:s.access_token});if(check?.[0]?.payload!==payload)continue;
    }else await request(path,{method:'POST',body:{user_id:s.user.id,payload,revision:1},token:s.access_token});
   }catch(e){if(e.status===409)continue;throw e}
   if(!auth||auth.user.id!==s.user.id)return false;
   failures=0;if(!same(snapshot,adapter.snapshot(false))){again=true;notify('pending','本机新进度已保存，继续同步…')}else notify('cloud','进度已同步 · '+new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}));return true;
  }
  throw Error('另一台设备正在更新，稍后自动重试');
 }catch(e){if(!auth)return false;failures++;notify('pending',(auth?'云同步未完成：':'')+e.message+'；本机进度保留');return false}
 finally{busy=false;if(again){again=false;schedule()}else if(failures&&auth){clearTimeout(timer);timer=setTimeout(()=>sync(),Math.min(120000,5000*2**Math.min(failures,4)))}}
}
async function login(email,password,signup=false){
 if(!email||!password)throw Error('请输入邮箱和密码');
 const path=signup?'/auth/v1/signup?redirect_to='+encodeURIComponent('https://aeterios.github.io/bgb-s3rwn2/'):'/auth/v1/token?grant_type=password';
 const data=await request(path,{method:'POST',body:{email,password}});
 if(!data?.access_token){notify('login','请先在邮箱中确认注册，然后用同一邮箱登录');return false}
 saveAuth(data);await sync();return true;
}
function logout(){clearTimeout(timer);const token=auth?.access_token;saveAuth(null);notify('local','已退出云同步，本机进度保留');if(token)request('/auth/v1/logout?scope=local',{method:'POST',token}).catch(()=>{})}
async function acceptConfirmation(){
 const hash=new URLSearchParams(location.hash.slice(1));if(!hash.has('access_token'))return false;
 const token=hash.get('access_token'),refresh=hash.get('refresh_token');history.replaceState(null,'',location.pathname+location.search);
 if(!refresh)return false;
 const user=await request('/auth/v1/user',{token});saveAuth({access_token:token,refresh_token:refresh,user,expires_at:Math.floor(Date.now()/1000)+Number(hash.get('expires_in')||3600)});return true;
}
function attach(a){adapter=a;notify(auth?'pending':'local',auth?'本机已保存，正在恢复云同步…':'未登录云同步，进度保存在本机');acceptConfirmation().then(()=>{if(auth)sync()}).catch(()=>notify('login','邮箱确认完成后，请返回设置登录同步'));}
globalThis.addEventListener('online',()=>{if(auth)sync()});
globalThis.addEventListener('storage',e=>{if(e.key===AUTH_KEY){auth=read(AUTH_KEY);if(auth)sync();else notify('local','未登录云同步，进度保存在本机')}else if([APP_KEY,DESKTOP_KEY].includes(e.key)&&adapter){adapter.external?.(e);if(auth)schedule()}});
setInterval(()=>{if(auth&&!document.hidden)sync()},30000);
globalThis.ShiguangProgress={APP_KEY,DESKTOP_KEY,envelope,validate,encode,decode,makeFile,download,mergeDesktop,mergeApp,same,read,attach,schedule,sync,login,logout,get status(){return status},get user(){return auth?.user?.email||null}};
})();
