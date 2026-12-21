// A failed shared download (KJV) should be retried
// on a new search, not once for every book in the same search.
export async function readSource(url, format, signal) {
  const controller=new AbortController()
  let timedOut=false
  const cancel=()=>controller.abort(signal?.reason)
  if(signal?.aborted)cancel()
  else signal?.addEventListener('abort',cancel,{once:true})
  const timeout=setTimeout(()=>{timedOut=true;controller.abort()},45000)
  try{
    const response=await fetch(url,{signal:controller.signal})
    if(!response.ok){const error=new Error('Bible source unavailable');error.status=response.status;throw error}
    return await response[format]()
  }catch(error){
    if(timedOut&&!signal?.aborted){const timeoutError=new Error('Bible source timeout');timeoutError.name='TimeoutError';throw timeoutError}
    throw error
  }finally{
    clearTimeout(timeout)
    signal?.removeEventListener('abort',cancel)
  }
}

export async function sharedSource(key, failedSources, load) {
  if (failedSources?.has(key)) throw new Error('Bible source unavailable')
  try {
    return await load()
  } catch (error) {
    failedSources?.add(key)
    throw error
  }
}
