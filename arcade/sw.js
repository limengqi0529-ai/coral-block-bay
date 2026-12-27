// A separate scope leaves the original puzzle's caches alone.
const version='f21f820afe2b8435', prefix='wave-isle:', key=prefix+version;
const root=self.registration.scope;
const art=['cover.jpg','tiles.webp','shore.jpg','icon-192.png','icon.png','manifest.webmanifest'];
const extras=["isles.mp3","flight.mp3","night.mp3","glow.mp3","rain.mp3","puzzle.mp3","sweets.mp3","fire.mp3","drift.mp3","fin.webp","pearl.webp"];
const known=art.concat(extras).map(n=>new URL(n,root).href);
const ok=r=>r.status===200&&!r.redirected&&r.type==='basic';
async function install(){
  const store=await caches.open(key);
  for(const pass of [0,1]){
    const page=await fetch(pass?root+'?release='+version:root,{cache:pass?'reload':self.registration.active?'no-cache':'force-cache'});
    if(!ok(page)||!/text\/html/i.test(page.headers.get('content-type')||''))continue;
    const text=await page.clone().text();
    if(!text.includes('data-release="'+version+'"')||!text.includes('id="game"')||!text.includes('</html>'))continue;
    await store.put(root,page);await self.skipWaiting();return;
  }
  throw Error('No complete matching edition');
}
self.addEventListener('install',e=>e.waitUntil(install()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==key)await caches.delete(k);
  await self.clients.claim()
})()));
self.addEventListener('message',e=>{
  if(e.data!=='save-art')return;
  e.waitUntil((async()=>{
    const cache=await caches.open(key);
    if(e.source&&await cache.match(root))e.source.postMessage('island-ready');
    // Warm these optional assets gradually. Game data and preview sprites
    // are embedded in the start page; gameplay doesn't wait for this queue.
    for(const u of known){
      if(await cache.match(u))continue;
      if(u.endsWith('.mp3')&&self.navigator.connection?.saveData)continue;
      try{const res=await fetch(u,{cache:'force-cache'});if(ok(res))await cache.put(u,res)}catch(err){}
    }
  })())
});
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  const u=new URL(req.url),path=u.origin+u.pathname;
  const name=path===root+'index.html'?root:path;
  if(name!==root&&!known.includes(name))return;
  e.respondWith((async()=>{
    let store;
    try{
      store=await caches.open(key);
      const saved=await store.match(name);if(saved)return saved
    }catch(err){}
    const r=await fetch(req);
    if(store&&name!==root&&ok(r))store.put(name,r.clone()).catch(()=>{});
    return r;
  })())
});
