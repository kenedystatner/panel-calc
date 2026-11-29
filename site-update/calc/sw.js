// Raven's Calculator offline cache
const CACHE='ravens-calc-0.9.1-Nov282026';
const FILES=['./','index.html','manifest.webmanifest','rc-icon-180.png','rc-icon-192.png','rc-icon-512.png','rc-fav-32.png','rc-fav-64.png','privacy.html','support.html'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()));});
// The page itself: newest version from the network when online (3 s limit), saved copy when offline.
// Everything else (icons, help pages): saved copy instantly, refreshed in the background.
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  const nav=e.request.mode==='navigate'||e.request.destination==='document';
  e.respondWith(caches.open(CACHE).then(c=>{
    const net=fetch(e.request,{cache:'no-cache'}).then(r=>{if(r&&r.ok)c.put(e.request,r.clone());return r;});
    if(nav){const timeout=new Promise(res=>setTimeout(res,3000));
      return Promise.race([net,timeout.then(()=>c.match(e.request,{ignoreSearch:true}))]).then(r=>r||net).catch(()=>c.match(e.request,{ignoreSearch:true}).then(h=>h||c.match('index.html')));}
    return c.match(e.request,{ignoreSearch:true}).then(hit=>{if(hit){e.waitUntil(net.catch(()=>{}));return hit;}return net.catch(()=>c.match('index.html'));});
  }));});
