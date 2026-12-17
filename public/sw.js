// Offline app-shell cache. A completed installation contains index.html plus its JS/CSS bundles.
const SHELL = 'kyanza-shell-v15';
const RUNTIME = 'kyanza-static-v1';
const OFFLINE_ICONS = ['/manifest.webmanifest', '/kyanza-icon.svg', '/kyanza-home-icon.png'];

async function installShell(){
  const cache = await caches.open(SHELL);
  // Do not use cache.addAll: one failed optional icon must not abort the whole installation.
  const page = await fetch(new Request('/', { cache:'reload', credentials:'same-origin' }));
  if (!page.ok) throw new Error('App entry unavailable');
  const html = await page.clone().text();
  const assetPaths = [...html.matchAll(/(?:src|href)\s*=\s*["'](\/assets\/[^"']+)["']/g)].map(match => match[1]);
  const scripts = [...new Set(assetPaths.filter(path=>/\.js(?:\?|$)/.test(path)))];
  const styles = [...new Set(assetPaths.filter(path=>/\.css(?:\?|$)/.test(path)))];
  if (!scripts.length) throw new Error('Missing required application JavaScript');
  // Cache all built JS/CSS, including the on-demand worship and backup modules.
  // If an update is interrupted, leave the previous complete shell active.
  const manifest = await fetch('/offline-assets.json',{cache:'reload'});
  if (!manifest.ok) throw Error('Missing offline asset manifest');
  const deferred = await manifest.json();
  if(!Array.isArray(deferred)||!deferred.length||deferred.some(path=>typeof path!=='string'||!/^\/assets\/[^/]+-[\w-]+\.(js|css)$/.test(path)))throw Error('Invalid offline asset manifest');
  await Promise.all([...new Set([...scripts, ...styles, ...deferred])].map(async path => {
    const response = await fetch(new Request(path, {credentials:'same-origin'}));
    if(!response.ok) throw new Error('Unable to cache '+path);
    await cache.put(path,response);
  }));
  await cache.put('/',page);
  // Icons and manifest are helpful but noncritical for opening the app offline.
  await Promise.all(OFFLINE_ICONS.map(async path=>{
    try {
      const response=await fetch(path,{cache:'reload'});
      if(response.ok)await cache.put(path,response);
    }catch{}
  }));
}

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{await installShell();await self.skipWaiting()})());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    // Preserve the previous working cache if an update was interrupted.
    const names=await caches.keys();
    const shells=names.filter(name=>name.startsWith('kyanza-shell-')&&name!==SHELL);
    if(shells.length>1)await Promise.all(shells.slice(0,-1).map(name=>caches.delete(name)));
    await self.clients.claim();
  })());
});
async function shellFallback(){
  const latest=await caches.open(SHELL);
  return await latest.match('/') || await caches.match('/') || Response.error();
}
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin===self.location.origin){
    if(url.pathname==='/worship'||url.pathname.startsWith('/worship/')){
      event.respondWith(fetch(event.request,{cache:'no-store'}));
      return;
    }
    if(url.pathname==='/manifest.webmanifest'){
      event.respondWith((async()=>{
        try{
          const response=await fetch(event.request,{cache:'no-cache'});
          if(response.ok){
            const cache=await caches.open(SHELL);
            await cache.put(event.request,response.clone()).catch(()=>{});
            return response;
          }
        }catch{}
        const cache=await caches.open(SHELL);
        return await cache.match(event.request)||await caches.match(event.request)||Response.error();
      })());
      return;
    }
    if(event.request.mode==='navigate'){
      event.respondWith((async()=>{
        // A stalled mobile connection should not block an already installed reader.
        const controller=new AbortController();
        const timeout=setTimeout(()=>controller.abort(),2000);
        try{
          const network=await fetch(event.request,{signal:controller.signal});
          if(network.ok)return network;
        }catch{}finally{clearTimeout(timeout)}
        return shellFallback();
      })());
      return;
    }
    event.respondWith((async()=>{
      // Module and stylesheet requests may send a different Origin than
      // installShell. Only ignore Vary for same-origin, hashed build assets.
      const bundle=/^\/assets\/[^/]+-[\w-]+\.(?:js|css)$/.test(url.pathname);
      const cached=bundle
        ? await caches.match(event.request,{ignoreVary:true})
        : await caches.match(event.request);
      if(cached)return cached;
      try{
        const response=await fetch(event.request);
        if(response.ok&&url.pathname.startsWith('/assets/')){
          (await caches.open(RUNTIME)).put(event.request,response.clone()).catch(()=>{});
        }
        return response;
      }catch{return Response.error()}
    })());
  }else if(url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com'){
    event.respondWith((async()=>{
      const cached=await caches.match(event.request);
      if(cached)return cached;
      try{
        const response=await fetch(event.request);
        (await caches.open(RUNTIME)).put(event.request,response.clone()).catch(()=>{});
        return response;
      }catch{return Response.error()}
    })());
  }
});
