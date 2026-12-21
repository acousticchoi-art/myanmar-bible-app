import { getSavedBibleCodes } from './offlineBible.js'
import { isCompleteBookData } from './bookIntegrity.js'

export function retryableDownloadError(error){
  return ['TypeError','NetworkError','TimeoutError'].includes(error?.name)||error?.status===408||error?.status===429||(Number.isInteger(error?.status)&&error.status>=500&&error.status<=599)
}
function pauseBeforeRetry(ms,signal){
  return new Promise(resolve=>{
    if(signal?.aborted){resolve();return}
    let timer
    const finish=()=>{clearTimeout(timer);signal?.removeEventListener('abort',finish);resolve()}
    timer=setTimeout(finish,ms)
    signal?.addEventListener('abort',finish,{once:true})
    if(signal?.aborted)finish()
  })
}

// Checkpoint only complete, verified books. Retry transient network failures,
// never retry bad data, missing files or quota errors automatically.
export async function downloadBible({version,books,load,signal,onProgress,getSavedCodes=getSavedBibleCodes,wait=pauseBeforeRetry}){
  const saved=await getSavedCodes(version,{signal})
  let completed=books.filter(book=>saved.has(book.code)).length
  onProgress(completed)
  for(const book of books){
    if(signal?.aborted)return
    if(saved.has(book.code))continue
    for(let attempt=0;;attempt++){
      try{
        const data=await load(book,{requireOfflineSave:true,signal})
        if(!isCompleteBookData(book,data))throw Error('Incomplete book: '+book.code)
        break
      }catch(error){
        if(signal?.aborted)return
        if(attempt>=2||!retryableDownloadError(error))throw error
        await wait(750*2**attempt,signal)
        if(signal?.aborted)return
      }
    }
    saved.add(book.code)
    onProgress(++completed)
  }
}
