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

export async function loadCatalog(signal){
  const copy=await cached(catalogPath)
  if(navigator.onLine || !copy){
    try {
      const data=await (await request(catalogPath,signal)).json()
      if(!['hymns','korean','readings'].every(key=>Array.isArray(data[key])))throw Error('Invalid catalog')
      try{
        const cache=await caches.open(cacheName)
        await cache.put(cacheKey(catalogPath),Response.json(data))
      }catch{}
      return data
    }catch(error){
      if(!copy||signal.aborted)throw error
    }
  }
  return copy.json()
}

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
