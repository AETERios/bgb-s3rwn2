const CACHE="jdbg-app-shiguang-unified-20261211-v10-r90";
const CORE=["./assets/companions/picturebook-r88.png","./companion-life.js?v=20261211-r88","./wrong-drill.js?v=20261211-r90","./learning-hub.js?v=20261211-r90","./learning-hub.css?v=20261211-r89","./xingce-bank.js?v=20261210-r81","./xingce-data.json","./mock-exam.js?v=20261211-r85","./mock-exam.css?v=20261211-r84","./index.html","./design-v3.css?v=20261211-r87","./interaction.css?v=20261211-r82","./study-ui.js?v=20261210-r77","./progress-sync.js?v=20261203-r57","./focus-companion.js?v=20261128-r23","./topic-practice.js?v=20261210-r74","./source-explanations.js?v=20261210-r74","./bank-explanations.js?v=20261210-r74","./topic-data.json","./explanation-evidence.json"];
const GUIDE=["./guide.html","./guide.css","./guide.js","./guide-data.json"];
const DESKTOP=["./desktop.html","./desktop.css?v=20261129-r43","./desktop.js?v=20261129-r43","./audit/jidiao-merged-20261126/collection-data.json?v=20261129-r38"];
const OPTIONAL=["./易混考点分类速查.md","./manifest.webmanifest","./icon-180-v3.png","./icon-192-v3.png","./icon-512-v3.png"];
const absolute=path=>new URL(path,self.location.href).href;
async function cacheOne(cache,path){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),path==="./index.html"?90000:20000);
 try{const response=await fetch(new Request(absolute(path),{cache:"no-cache",signal:controller.signal}));if(!response.ok||response.redirected)throw Error("缓存失败");await cache.put(absolute(path),response);}finally{clearTimeout(timer);}
}
async function cacheBatch(cache,paths){
 let cursor=0;
 return Promise.all(Array.from({length:Math.min(3,paths.length)},async()=>{while(cursor<paths.length){const path=paths[cursor++];try{await cacheOne(cache,path);}catch{}}}));
}
async function hasAll(cache,paths){return (await Promise.all(paths.map(p=>cache.match(absolute(p)).then(Boolean)))).every(Boolean);}
async function status(){const c=await caches.open(CACHE),ready=await hasAll(c,CORE);return{cache:CACHE,ready,guideReady:await hasAll(c,GUIDE),desktopReady:await hasAll(c,DESKTOP),error:ready?"":"离线下载未完成，请联网重试"};}
async function notifyReady(){for(const client of await self.clients.matchAll({type:'window'}))client.postMessage({type:'BGB_OFFLINE_UPDATED'});}
self.addEventListener("install",event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);await cacheBatch(cache,CORE);
 if(!(await hasAll(cache,CORE)))throw Error("核心题库缓存未完成");
 await self.skipWaiting();
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
 await self.clients.claim();await notifyReady();
 const cache=await caches.open(CACHE);await cacheBatch(cache,[...GUIDE,...DESKTOP,...OPTIONAL]);
 const old=(await caches.keys()).filter(k=>k.startsWith("jdbg-app-")&&k!==CACHE);
 await Promise.all(old.slice(0,-1).map(k=>caches.delete(k)));await notifyReady();
})()));
let preparing;
self.addEventListener("message",event=>{
 if(event.data?.type==="BGB_VERSION")event.ports[0]?.postMessage({cache:CACHE});
 if(event.data?.type==="BGB_STATUS")event.waitUntil(status().then(s=>event.ports[0]?.postMessage(s)));
 if(event.data?.type==="BGB_PREPARE")event.waitUntil((async()=>{
  preparing ||= (async()=>{const c=await caches.open(CACHE);await cacheBatch(c,[...CORE,...GUIDE,...DESKTOP,...OPTIONAL]);await notifyReady();})().finally(()=>{preparing=null;});
  await preparing;event.ports[0]?.postMessage(await status());
 })());
});
async function findCached(request){
 const url=new URL(request.url),pathname=url.pathname;
 const all=[CACHE,...(await caches.keys()).filter(k=>k.startsWith("jdbg-app-")&&k!==CACHE).reverse()];
 const isApp=pathname===new URL('./',self.location.href).pathname||pathname===new URL('./index.html',self.location.href).pathname;
 for(const name of all){const cache=await caches.open(name);const hit=await cache.match(request)||await cache.match(request,{ignoreSearch:true});if(hit)return hit;
  if(isApp){const index=await cache.match(absolute('./index.html'));if(index)return index;}
 }
 return null;
}
self.addEventListener("fetch",event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=="GET"||url.origin!==self.location.origin)return;
 if(url.pathname.endsWith('/sw.js')){event.respondWith(fetch(request,{cache:'no-store'}));return;}
 const known=[...CORE,...GUIDE,...DESKTOP,...OPTIONAL].find(p=>new URL(p,self.location.href).pathname===url.pathname);
 const network=async()=>{const response=await fetch(request,{cache:request.mode==='navigate'?'no-cache':'default'});if(request.mode==='navigate'&&!response.ok)throw Error('页面暂不可用');if(response.ok&&!response.redirected&&known){const c=await caches.open(CACHE);await c.put(request.url,response.clone());}return response;};
 if(request.mode==='navigate'){
  event.respondWith((async()=>{
   const cached=await findCached(request),pending=network();event.waitUntil(pending.catch(()=>{}));
   if(cached)return Promise.race([pending.catch(()=>cached),new Promise(resolve=>setTimeout(()=>resolve(cached),3500))]);
   try{return await pending}catch{return new Response('离线内容尚未下载，请联网打开 App 并完成离线准备。',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}})}
  })());
 }else if(known){const expected=new URL(known,self.location.href);event.respondWith((url.search!==expected.search?network().catch(()=>findCached(request)):findCached(request).then(hit=>hit||network())).then(response=>response||new Response('离线资源尚未下载',{status:503})));}
});
