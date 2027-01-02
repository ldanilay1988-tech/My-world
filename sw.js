const CACHE='putevoditel-1-1-51';
const FILES=['./','index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
/* каждый файл сохраняется отдельно: сбой одного не оставляет кэш пустым */
const fill=()=>caches.open(CACHE).then(c=>Promise.all(FILES.map(async f=>{
  if(!await c.match(f))await c.add(new Request(f,{cache:'reload'})).catch(()=>{});
})));
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(fill())});
self.addEventListener('message',e=>{
  if(!e.data)return;
  if(e.data.type==='SKIP_WAITING')self.skipWaiting();
  if(e.data.type==='PRECACHE')e.waitUntil(fill());
});
self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    await fill();
    /* старый кэш удаляем, только когда новый уже содержит приложение */
    if(await (await caches.open(CACHE)).match('index.html')){
      for(const k of await caches.keys())if(k!==CACHE)await caches.delete(k);
    }
    await self.clients.claim();
  })());
});
/* сначала сохранённая копия (мгновенный запуск при любой связи), обновление идёт в фоне */
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=='GET'||url.origin!==location.origin)return;
  if(url.searchParams.has('_nc'))return; /* проверка связи: только из сети */
  const page=e.request.mode==='navigate';
  const key=url.origin+url.pathname;
  const saved=(async()=>await caches.match(key)||(page?await caches.match('./')||await caches.match('index.html'):undefined))();
  const net=(async()=>{
    const r=await fetch(e.request,page?{cache:'no-store'}:undefined);
    if(r.ok){
      /* чужую страницу (например, вход в гостиничный Wi-Fi) не сохраняем */
      if(!page||(await r.clone().text()).includes('APP_VERSION')){
        const c=await caches.open(CACHE);
        await c.put(key,r.clone());
        if(page)await c.put(new URL('index.html',self.registration.scope).href,r.clone());
      }
    }
    return r;
  })();
  e.respondWith(saved.then(old=>old||net));
  e.waitUntil(net.then(()=>{}).catch(()=>{}));
});
