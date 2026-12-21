// Expose readiness only for a shell with its required JavaScript and CSS cached.
function entryAssets(html){
  return [...new Set([...html.matchAll(/(?:src|href)\s*=\s*["'](\/assets\/[^"']+)["']/g)].map(match=>match[1]).filter(path=>/\.(js|css)(?:\?|$)/.test(path)))]
}
export async function hasCompleteOfflineShell(cacheStorage){
  const names=(await cacheStorage.keys()).filter(name=>name.startsWith('kyanza-shell-')).reverse()
  for(const name of names){
    const cache=await cacheStorage.open(name),page=await cache.match('/')
    if(!page)continue
    try{
      const entry=entryAssets(await page.clone().text()),manifest=await cache.match('/offline-assets.json')
      const required=manifest?await manifest.json():entry
      if(!entry.some(path=>/\.js(?:\?|$)/.test(path))||!Array.isArray(required)||!required.length||!entry.every(path=>required.includes(path))||required.some(path=>typeof path!=='string'||!/^\/assets\/[^/]+-[\w-]+\.(js|css)$/.test(path)))continue
      const results=await Promise.all(required.map(path=>cache.match(path,{ignoreVary:true})))
      if(results.every(Boolean))return true
    }catch{}
  }
  return false
}
