// All scripts and art stay in this arcade's scope. The original block puzzle
// uses a separate cache. A page must match its engine manifest before activation.
const version='cbed07c1e09a4791',prefix='wave-isle:',key=prefix+version,root=self.registration.scope;
const art=['lagoon.jpg','voyages.webp','cover.jpg','tiles.webp','shore.jpg','skies.jpg','icon-192.png','icon.png','manifest.webmanifest'];
const extras=["spa.mp3","comet.mp3","brass.mp3","isles.mp3","flight.mp3","night.mp3","glow.mp3","rain.mp3","puzzle.mp3","sweets.mp3","fire.mp3","drift.mp3","fin.webp","pearl.webp","whales.webp","costume.webp","food.webp","relics.webp","diving.webp"];
const chunks=["play-twins.js?v=5785a999ef7b","play-shells.js?v=29225b60bd59","play-port.js?v=3a2c7baa96f3","play-soda.js?v=3df1faa02f0c","play-jelly.js?v=27eede35b550","play-fruit.js?v=3f6c708113cf","play-tower.js?v=506d24893c09","play-bubbles.js?v=f5d61e61a188","play-jump.js?v=f91e83da327a","play-eel.js?v=aa9fa07a135e","play-bath.js?v=40ef339121c6","play-soup.js?v=6df65f978bac","play-reef.js?v=fa05c007d996","play-berth.js?v=9b0d83c82800","play-bloom.js?v=239861fa7033","play-koi.js?v=060dee3df364","play-cargo.js?v=dd379b961a7c","play-bolt.js?v=f0b7a151142c","play-lens.js?v=dfd2031a8ec9","play-orbit.js?v=c5cadc4d5cc3"];
const assets=art.concat(extras).map(n=>new URL(n,root).href);
const games=chunks.map(n=>new URL(n,root).href);
const ok=r=>r.status===200&&!r.redirected&&r.type==='basic';
async function install(){
 const store=await caches.open(key);
 for(const pass of [0,1]){
   const page=await fetch(pass?root+'?release='+version:root,{cache:pass?'reload':self.registration.active?'no-cache':'force-cache'});
   if(!ok(page)||!/text\/html/i.test(page.headers.get('content-type')||''))continue;
   const text=await page.clone().text();
   if(!text.includes('data-release="'+version+'"')||!text.includes('id="game"')||!text.includes('</html>'))continue;
   if(!chunks.every(tag=>text.includes(tag)))continue;
   await store.put(root,page);await self.skipWaiting();return;
 }
 throw Error('No complete matching edition')
}
self.addEventListener('install',event=>event.waitUntil(install()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==key)await caches.delete(k);
 await self.clients.claim()
})()));
const pending=new Map();
async function requestGame(url,retry=false){
 const cache=await caches.open(key);
 if(!retry){
   const match=await cache.match(url);if(match)return match;
   if(pending.has(url))return (await pending.get(url)).clone()
 }
 const work=(async()=>{
   const r=await fetch(url,{cache:retry?'reload':'force-cache'});
   if(!ok(r)||!/javascript/.test(r.headers.get('content-type')||''))return r;
   const s=await r.clone().text();
   if(s.includes(url.slice(root.length))&&s.trim().endsWith('();')){
     try{await cache.put(url,r.clone())}catch(e){}
   }
   return r
 })();
 pending.set(url,work);
 try{return await work}finally{if(pending.get(url)===work)pending.delete(url)}
}
let saving=null,artwork=null;
async function save(){
 const cache=await caches.open(key);
 const complete=async()=>!!(await cache.match(root))&&(await Promise.all(games.map(n=>cache.match(n)))).every(Boolean);
 const quiet=self.navigator.connection&&self.navigator.connection.saveData;
 if(quiet)return complete();
 const queue=games.slice();
 const next=async()=>{
   while(queue.length){
     const url=queue.shift();
     try{await requestGame(url)}catch(err){}
   }
 };
 await Promise.all([next(),next()]);
 return complete()
}
async function warmArt(){
 const cache=await caches.open(key);
 if(self.navigator.connection&&self.navigator.connection.saveData)return;
 for(const u of assets){
   if(await cache.match(u))continue;
   try{const res=await fetch(u,{cache:'force-cache'});if(ok(res))await cache.put(u,res)}catch(err){}
 }
}
self.addEventListener('message',event=>{
 if(event.data!=='save-art')return;
 event.waitUntil((async()=>{
   const owner=!saving;
   if(owner)saving=save();
   const batch=saving;
   try{
     const complete=await batch;
     if(complete&&event.source)event.source.postMessage('island-ready');
   }finally{if(owner&&saving===batch)saving=null}
   if(owner&&!artwork){
     artwork=warmArt();
     try{await artwork}finally{artwork=null}
   }
 })())
});
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET')return;
 const u=new URL(req.url),path=u.origin+u.pathname;
 if(u.pathname.endsWith('.js')){
   const forced=u.searchParams.has('reload');u.searchParams.delete('reload');
   if(games.includes(u.href))event.respondWith(requestGame(u.href,forced));
   return
 }
 const name=path===root+'index.html'?root:path;
 if(name!==root&&!assets.includes(name))return;
 event.respondWith((async()=>{
   let store;
   try{
     store=await caches.open(key);
     const saved=await store.match(name);if(saved)return saved
   }catch(err){}
   const r=await fetch(req);
   if(store&&name!==root&&ok(r))store.put(name,r.clone()).catch(()=>{});
   return r
 })())
});
