// Deduplicate a book request without coupling independent callers' cancellation.
export const abortError=signal=>signal?.reason||new DOMException('Aborted','AbortError')
const pending=new Map()
export function shareBookRequest(key,signal,load){
  if(signal?.aborted)return Promise.reject(abortError(signal))
  let entry=pending.get(key)
  if(!entry||entry.controller.signal.aborted){
    const controller=new AbortController()
    entry={controller,users:0,promise:null}
    const current=entry
    entry.promise=Promise.resolve().then(()=>load(controller.signal))
      .finally(()=>{if(pending.get(key)===current)pending.delete(key)})
    pending.set(key,entry)
  }
  entry.users++
  return new Promise((resolve,reject)=>{
    let done=false
    const finish=(fn,value)=>{
      if(done)return
      done=true
      signal?.removeEventListener('abort',cancel)
      entry.users--
      if(!entry.users&&pending.get(key)===entry){
        pending.delete(key)
        entry.controller.abort()
      }
      fn(value)
    }
    const cancel=()=>finish(reject,abortError(signal))
    signal?.addEventListener('abort',cancel,{once:true})
    entry.promise.then(data=>finish(resolve,data),error=>finish(reject,error))
    if(signal?.aborted)cancel()
  })
}
