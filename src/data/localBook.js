import { restoreJudson } from './restoreJudson.js'
import { readOfflineBible, saveOfflineBible } from './offlineBible.js'
import { readSource } from './bibleSource.js'
import { shareBookRequest, abortError } from './sharedBookRequest.js'

export async function loadLocalBook(version, book, { requireOfflineSave=false, reader=false, signal }={}) {
  const complete = data => data?.bookCode === book.code &&
    Object.keys(data.chapters || {}).length === book.chapters &&
    Object.values(data.chapters).every(chapter => chapter?.length)
  const cached = await readOfflineBible(version,book.code).catch(()=>null)
  if (signal?.aborted) throw abortError(signal)
  if (complete(cached)) return cached
  const folder = version === 'ko' ? 'ko/books' : version
  const data=await shareBookRequest(version+':'+book.code,signal,async requestSignal=>{
    const result=await readSource(`/bible/${folder}/${book.code}.json`,'json',requestSignal)
    if(!complete(result))throw Error('Incomplete book: '+book.code)
    return version==='my'?restoreJudson(result):result
  })
  if(signal?.aborted)throw abortError(signal)
  const saving=saveOfflineBible(version,book.code,data)
  if(reader&&!requireOfflineSave){saving.catch(()=>{});return data}
  try { await saving }
  catch (error) { if (requireOfflineSave) throw error }
  return data
}
