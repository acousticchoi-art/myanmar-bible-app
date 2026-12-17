// Separate from the versioned app shell so upgrades retain user-selected scores.
const cacheName='kyanza-saved-worship-v1'
const catalogPath='compact/catalog.json'
const cacheKey=path=>new URL('/worship/'+path,location.origin).href

async function cached(path){
  try{return await (await caches.open(cacheName)).match(cacheKey(path))}catch{return null}
}

async function request(path,signal){
  const response=await fetch(cacheKey(path),{signal,cache:'no-store'})
  if(!response.ok)throw Error('Unavailable')
  return response
}

// Render a saved catalog immediately. Refresh it for the next visit rather
// than moving a selected hymn underneath a user while the network responds.
const CATALOG_TTL=15*60*1000
const validCatalog=data=>['hymns','korean','readings'].every(key=>Array.isArray(data?.[key]))
async function refreshCatalog(signal){
  const data=await (await request(catalogPath,signal)).json()
  if(!validCatalog(data))throw Error('Invalid catalog')
  if(signal?.aborted)throw signal.reason
  try{
    const cache=await caches.open(cacheName)
    await cache.put(cacheKey(catalogPath),Response.json(data,{headers:{'x-kyanza-catalog-time':String(Date.now())}}))
  }catch{}
  return data
}
export async function loadCatalog(signal){
  const copy=await cached(catalogPath)
  if(signal?.aborted)throw signal.reason
  if(copy){
    let data
    try{data=await copy.json()}catch{}
    if(validCatalog(data)){
      const age=Date.now()-Number(copy.headers.get('x-kyanza-catalog-time')||0)
      if(navigator.onLine&&(age<0||age>=CATALOG_TTL))refreshCatalog(signal).catch(()=>{})
      return data
    }
  }
  if(!navigator.onLine)throw Error('Catalog not saved')
  return refreshCatalog(signal)
}

// Keep the same four-image memory limit across menu changes, not per mount.
// Explicit offline saves remain in the separate persistent cache.
export const recentScores=new Map()

export async function savedPaths(){
  try{
    const keys=await (await caches.open(cacheName)).keys()
    return new Set(keys.filter(r=>r.url!==cacheKey(catalogPath)).map(r=>r.url))
  }catch{return new Set()}
}

export function isSaved(paths,item){
  return paths.has(cacheKey(item.url))
}

export async function readScore(path,signal){
  const response=await cached(path)
  if(!response&&!navigator.onLine)throw Error('Not saved')
  return (response||await request(path,signal)).blob()
}

export async function saveScore(path,blob,catalog){
  const cache=await caches.open(cacheName)
  if(!blob) return cache.delete(cacheKey(path))
  // Require an offline catalog before marking a score as saved.
  if(!await cache.match(cacheKey(catalogPath))){
    await cache.put(cacheKey(catalogPath),new Response(JSON.stringify(catalog)))
  }
  await cache.put(cacheKey(path),new Response(blob))
}
