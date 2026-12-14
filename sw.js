const CACHE='misa1-79534f56c21df291';
const FILES=["./", "icon-180.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "index.html", "manifest.webmanifest"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('misa1-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url); if(u.origin!==location.origin) return;
  // La prueba tiene su propia portada y su propio servicio sin conexión.
  if(u.href.startsWith(new URL('react/',self.registration.scope).href)) return;
  // Los iconos instalados pueden pedir tanto la URL antigua como la versionada.
  if(/^arranque-\d+x\d+\.png$/.test(u.pathname.split('/').pop())){
    u.search='';
    e.respondWith((async()=>{
      const c=await caches.open(CACHE);
      const local=await c.match(u.href);
      if(local) return local;
      const res=await fetch(e.request,{cache:'reload'});
      if(res.ok) await c.put(u.href,res.clone()).catch(()=>{});
      return res;
    })());
    return;
  }
  if(u.pathname.endsWith('lecturas.json')){ e.respondWith(fetch(e.request).then(res=>{const cp=res.clone(); caches.open(CACHE).then(c=>c.put(e.request,cp)); return res;}).catch(()=>caches.match(e.request,{ignoreSearch:true}))); return; }
  if(e.request.mode==='navigate'||u.pathname.endsWith('/')||u.pathname.endsWith('index.html')){   // la app: primero la versión nueva de la red (hasta 2,5 s); si no llega, la guardada
    const red=fetch(e.request,{cache:'no-store'}).then(res=>{ if(res&&res.ok){ const cp=res.clone(); caches.open(CACHE).then(c=>c.put('./index.html',cp)); } return res; });
    e.respondWith(Promise.race([red.catch(()=>null),new Promise(r=>setTimeout(()=>r(null),2500))]).then(res=>(res&&res.ok)?res:caches.match('./index.html').then(r=>r||red)).catch(()=>caches.match('./index.html'))); return; }
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(res=>{const cp=res.clone(); caches.open(CACHE).then(c=>c.put(e.request,cp)); return res;}).catch(()=>caches.match('./index.html'))));});
