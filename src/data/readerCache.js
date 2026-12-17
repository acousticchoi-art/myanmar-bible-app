// Reader-only cache. Bulk searches and offline downloads use their own loaders.
export function createReaderCache(loaders, limit=6) {
  const recent=new Map(), pending=new Map()
  const keyOf=(book,version)=>version+':'+book.code
  const peek=(book,version)=>recent.get(keyOf(book,version))
  function acquire(book,version){
    const key=keyOf(book,version)
    const hit=recent.get(key)
    if(hit){
      recent.delete(key)
      recent.set(key,hit)
      return {promise:Promise.resolve(hit),release(){}}
    }
    let task=pending.get(key)
    if(!task){
      const controller=new AbortController()
      const item={controller,users:0}
      item.promise=loaders[version](book,{signal:controller.signal,reader:true}).then(data=>{
        if(controller.signal.aborted)throw controller.signal.reason
        if(data?.bookCode!==book.code||!data.chapters?.[1]?.length)throw Error('Wrong reader book')
        recent.set(key,data)
        if(recent.size>limit)recent.delete(recent.keys().next().value)
        return data
      }).finally(()=>{if(pending.get(key)===item)pending.delete(key)})
      pending.set(key,item)
      task=item
    }
    task.users++
    let released=false
    return {promise:task.promise,release(){
      if(released)return
      released=true
      task.users--
      // Allow the visible reader to take over a navigation request in the same render.
      queueMicrotask(()=>{
        if(!task.users&&pending.get(key)===task){
          pending.delete(key)
          task.controller.abort()
        }
      })
    }}
  }
  return {peek,acquire}
}
