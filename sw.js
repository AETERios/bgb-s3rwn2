const CACHE = "jdbg-app-shiguang-unified-20261210-v10-r74";
const GUIDE=["./guide.html","./guide.css","./guide.js","./guide-data.json","./易混考点分类速查.md","./topic-data.json","./topic-practice.js?v=20261210-r74","./source-explanations.js?v=20261210-r74","./bank-explanations.js?v=20261210-r74","./explanation-evidence.json"];
const CORE=[...GUIDE,"./index.html","./design-v3.css","./progress-sync.js?v=20261203-r57","./focus-companion.js?v=20261128-r23"];
const DESKTOP=["./desktop.html","./desktop.css?v=20261129-r43","./desktop.js?v=20261129-r43","./audit/jidiao-merged-20261126/collection-data.json?v=20261129-r38"];
const OPTIONAL=["./manifest.webmanifest","./icon-180-v3.png","./icon-192-v3.png","./icon-512-v3.png"];
const absolute=path=>new URL(path,self.location.href).href;
async function cacheOne(cache,path){const response=await fetch(new Request(absolute(path),{cache:"reload"}));if(!response.ok||response.redirected)throw Error("缓存失败 "+path);await cache.put(absolute(path),response);}
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  // Cache the large bank once. Only required resources gate installation.
  for(const path of CORE)await cacheOne(cache,path);
  await self.skipWaiting();
 })());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{
  await self.clients.claim();
  const cache=await caches.open(CACHE);
  await Promise.allSettled([...DESKTOP,...OPTIONAL].map(path=>cacheOne(cache,path)));
  // Keep the previous cache as fallback; study storage is never touched.
  const old=(await caches.keys()).filter(k=>k.startsWith("jdbg-app-")&&k!==CACHE);
  await Promise.all(old.slice(0,-1).map(k=>caches.delete(k)));
 })());
});
async function status(){const cache=await caches.open(CACHE);const core=await Promise.all(CORE.map(p=>cache.match(absolute(p))));const desktop=await Promise.all(DESKTOP.map(p=>cache.match(absolute(p))));return{cache:CACHE,ready:core.every(Boolean),desktopReady:desktop.every(Boolean),error:core.every(Boolean)?"":"题库资源尚未全部下载"};}
self.addEventListener("message",event=>{
 if(event.data?.type==="BGB_VERSION")event.ports[0]?.postMessage({cache:CACHE});
 if(event.data?.type==="BGB_STATUS")event.waitUntil(status().then(s=>event.ports[0]?.postMessage(s)));
 if(event.data?.type==="BGB_PREPARE")event.waitUntil((async()=>{const c=await caches.open(CACHE);await Promise.allSettled([...CORE,...DESKTOP,...OPTIONAL].map(p=>cacheOne(c,p)));event.ports[0]?.postMessage(await status())})());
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
 const known=[...CORE,...DESKTOP,...OPTIONAL].find(p=>new URL(p,self.location.href).pathname===url.pathname);
 const network=async()=>{const response=await fetch(request,{cache:request.mode==='navigate'?'no-cache':'default'});if(request.mode==='navigate'&&!response.ok)throw Error('页面暂不可用');if(response.ok&&!response.redirected&&known){const c=await caches.open(CACHE);await c.put(request.url,response.clone());}return response;};
 if(request.mode==='navigate'){
  event.respondWith((async()=>{
   const cached=await findCached(request),pending=network();event.waitUntil(pending.catch(()=>{}));
   if(cached)return Promise.race([pending.catch(()=>cached),new Promise(resolve=>setTimeout(()=>resolve(cached),3500))]);
   try{return await pending}catch{return new Response('离线题库还未下载完成，请联网打开一次并等待“离线题库已就绪”。',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}})}
  })());
 }else if(known){const expected=new URL(known,self.location.href);event.respondWith(url.search!==expected.search?network().catch(()=>findCached(request)):findCached(request).then(hit=>hit||network()));}
});
