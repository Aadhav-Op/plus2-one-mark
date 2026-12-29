// Works offline: tries the network first so updates arrive, and falls back to the saved copy.
const CACHE="plus2-v5";
const FILES=["./","index.html","manifest.json","app/style.css","app/app.js","data/subjects.json","data/chemistry/originals.json","lib/pdf.min.js","lib/pdf.worker.min.js","data/chemistry/unit-01.json","data/chemistry/unit-02.json","data/chemistry/unit-03.json","data/chemistry/unit-04.json","data/chemistry/unit-05.json","data/chemistry/unit-06.json","data/chemistry/unit-07.json","data/chemistry/unit-08.json","data/chemistry/unit-09.json","data/chemistry/unit-10.json","data/chemistry/unit-11.json","data/chemistry/unit-12.json","data/chemistry/unit-13.json","data/chemistry/unit-14.json","data/chemistry/unit-15.json","data/chemistry/exams.json","data/computer-science/exams.json","data/computer-science/unit-01.json","data/computer-science/unit-02.json","data/computer-science/unit-03.json","data/computer-science/unit-04.json","data/computer-science/unit-05.json","data/computer-science/unit-06.json","data/computer-science/unit-07.json","data/computer-science/unit-08.json","data/computer-science/unit-09.json","data/computer-science/unit-10.json","data/computer-science/unit-11.json","data/computer-science/unit-12.json","data/computer-science/unit-13.json","data/computer-science/unit-14.json","data/computer-science/unit-15.json","data/computer-science/unit-16.json","fonts/outfit-latin-400-normal.woff2","fonts/outfit-latin-600-normal.woff2","fonts/zilla-slab-latin-600-normal.woff2","icons/icon-192.png","icons/icon-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("plus2-")&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET"||!e.request.url.startsWith(self.registration.scope))return;
  e.respondWith(caches.open(CACHE).then(async c=>{
    const saved=await c.match(e.request,{ignoreSearch:true});
    const net=fetch(e.request,{cache:"no-cache"}).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});
    if(!saved)return net;
    net.catch(()=>{});
    return Promise.race([net.catch(()=>saved),new Promise(r=>setTimeout(()=>r(saved),2500))]);
  }));
});
