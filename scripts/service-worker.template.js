// Generated at build time. The exact bundle list and shell version are immutable.
const SHELL = '__KYANZA_SHELL_VERSION__';
const REQUIRED_BUNDLES = __KYANZA_REQUIRED_BUNDLES__;
const RUNTIME = 'kyanza-static-v1';
const ASSET_MANIFEST = '/offline-assets.json';
const OFFLINE_ICONS = ['/manifest.webmanifest', '/kyansar-walnut-192.png', '/kyansar-walnut-180.png', '/kyansar-walnut-512.png'];

function entryAssets(html){
  return [...new Set([...html.matchAll(/(?:src|href)\s*=\s*["'](\/assets\/[^"']+)["']/g)].map(match=>match[1]).filter(path=>/\.(js|css)(?:\?|$)/.test(path)))];
}
function matchesBuild(paths){
  return paths.some(path=>/\.js(?:\?|$)/.test(path))&&paths.every(path=>REQUIRED_BUNDLES.includes(path));
}
async function fetchWithTimeout(request,options={},ms=45000){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),ms);
  try{return await fetch(request,{...options,signal:controller.signal})}
  finally{clearTimeout(timeout)}
}
async function installShell(){
  const cache=await caches.open(SHELL);
  // A failed download must not change the previously active shell.
  try{
    const page=await fetchWithTimeout(new Request('/',{cache:'reload',credentials:'same-origin'}));
    if(!page.ok||!matchesBuild(entryAssets(await page.clone().text())))throw Error('App entry does not match this build');
    // Bound concurrent requests so a weak mobile connection is not flooded.
    for(let i=0;i<REQUIRED_BUNDLES.length;i+=4){
      const batch=await Promise.allSettled(REQUIRED_BUNDLES.slice(i,i+4).map(async path=>{
        const response=await fetchWithTimeout(new Request(path,{cache:'reload',credentials:'same-origin'}));
        if(!response.ok)throw Error('Unable to cache '+path);
        await cache.put(path,response);
      }));
      if(batch.some(result=>result.status==='rejected'))throw Error('Incomplete offline bundle download');
    }
    // Save the matching manifest, then the entry page as the final completion marker.
    await cache.put(ASSET_MANIFEST,new Response(JSON.stringify(REQUIRED_BUNDLES),{headers:{'Content-Type':'application/json'}}));
    await cache.put('/',page);
    await Promise.all(OFFLINE_ICONS.map(async path=>{
      try{const response=await fetchWithTimeout(path,{cache:'reload'},4000);if(response.ok)await cache.put(path,response)}catch{}
    }));
  }catch(error){
    if(!await cache.match('/'))await caches.delete(SHELL);
    throw error;
  }
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{await installShell();await self.skipWaiting()})());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    // Keep the immediately previous shell as fallback. Do not touch IndexedDB,
    // localStorage, or the runtime assets/fonts cache.
    const names=await caches.keys();
    const previous=names.filter(name=>name.startsWith('kyanza-shell-')&&name!==SHELL);
    if(previous.length>1)await Promise.all(previous.slice(0,-1).map(name=>caches.delete(name)));
    await self.clients.claim();
  })());
});
async function usablePage(cache,page){
  if(!page)return null;
  try{
    const entries=entryAssets(await page.clone().text());
    if(!entries.some(path=>/\.js(?:\?|$)/.test(path)))return null;
    const results=await Promise.all(entries.map(path=>cache.match(path,{ignoreVary:true})));
    return results.every(Boolean)?page:null;
  }catch{return null}
}
async function shellFallback(){
  const names=(await caches.keys()).filter(name=>name.startsWith('kyanza-shell-'));
  for(const name of [SHELL,...names.filter(name=>name!==SHELL).reverse()]){
    if(!names.includes(name))continue;
    const cache=await caches.open(name),page=await usablePage(cache,await cache.match('/'));
    if(page)return page;
  }
  return Response.error();
}
async function navigate(request){
  const cache=await caches.open(SHELL),cached=await cache.match('/');
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),2000);
  try{
    const network=await fetch(request,{signal:controller.signal});
    if(network.ok){
      // If a new deployment has different entry bundles, never pair its HTML
      // with a partially downloaded shell. The new worker will activate only
      // when all of its bundles are cached.
      if(!cached||matchesBuild(entryAssets(await network.clone().text())))return network;
      return await usablePage(cache,cached)||network;
    }
  }catch{}finally{clearTimeout(timeout)}
  return await usablePage(cache,cached)||shellFallback();
}
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin===self.location.origin){
    // Hymn score files are streamed, not included in the small offline app shell.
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
    if(event.request.mode==='navigate'){event.respondWith(navigate(event.request));return}
    event.respondWith((async()=>{
      const bundle=/^\/assets\/[^/]+-[\w-]+\.(?:js|css)$/.test(url.pathname);
      const cached=bundle?await caches.match(event.request,{ignoreVary:true}):await caches.match(event.request);
      if(cached)return cached;
      try{
        const response=await fetch(event.request);
        if(response.ok&&url.pathname.startsWith('/assets/')&&!bundle){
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
