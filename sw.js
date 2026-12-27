// All keys are restricted to this game, even on a shared Pages origin.
const PREFIX='coral-block-bay:';
const CACHE=PREFIX+'a71d1ffcd2cc3364';
const root=self.registration.scope;
const files=['./','reef.jpg','lagoon.jpg','wordmark.png','icon.png','icon-192.png','scan.png','manifest.webmanifest'];
const urls=files.map(f=>new URL(f,root).href);
const index=new URL('index.html',root).href;
function cacheable(response){
  return response.status===200 && response.type==='basic' && !response.redirected;
}
async function remember(cache,url){
  const response=await fetch(url,{credentials:'same-origin',cache:url===root?'no-cache':'force-cache'});
  if(!cacheable(response))throw Error('Game file unavailable');
  if(url===root&&!/text\/html/i.test(response.headers.get('Content-Type')||''))throw Error('Unexpected content');
  await cache.put(url,response);
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await remember(cache,root);
  await self.skipWaiting();
})()));
self.addEventListener('message',event=>{
  const bg=event.data&&event.data.cacheArt;
  if(bg!=='reef.jpg'&&bg!=='lagoon.jpg')return;
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    const selected=[bg,'wordmark.png','manifest.webmanifest','icon-192.png'];
    await Promise.all(selected.map(async name=>{
      const url=new URL(name,root).href;
      if(!await cache.match(url))await remember(cache,url).catch(()=>{});
    }));
  })());
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.indexOf(PREFIX)===0&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const u=new URL(req.url);
  const path=u.origin+u.pathname;
  const key=path===index?root:path;
  if(!urls.includes(key))return;
  event.respondWith((async()=>{
    let cache;
    try{
      cache=await caches.open(CACHE);
      const cached=await cache.match(key);
      if(cached)return cached;
    }catch(e){}
    const response=await fetch(req);
    if(cache&&cacheable(response)){
      const copy=response.clone();
      try{await cache.put(key,copy);}catch(e){}
    }
    return response;
  })());
});
