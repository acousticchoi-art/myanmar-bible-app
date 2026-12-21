import { abortError } from './sharedBookRequest.js'

// Check every canonical chapter, without requiring identical verse counts
// across translations. Some versions intentionally join or omit verse numbers.
export function isCompleteBookData(book,data){
  if(!book||data?.bookCode!==book.code||!data.chapters||typeof data.chapters!=='object'||Array.isArray(data.chapters)||Object.keys(data.chapters).length!==book.chapters)return false
  for(let n=1;n<=book.chapters;n++){
    const entries=data.chapters[n]
    if(!Array.isArray(entries)||!entries.length||!entries.every(v=>v&&typeof v.text==='string'&&(typeof v.number==='string'?v.number.trim().length>0:typeof v.number==='number'&&Number.isFinite(v.number)))||!entries.some(v=>v.text.trim()))return false
  }
  return true
}
export const storedBibleKey=(version,code)=>version+':'+code
// Same IndexedDB store, different prefix: old app versions will ignore markers.
export const verifiedBibleKey=(version,code)=>'__verified_book_v1__:'+storedBibleKey(version,code)

export async function collectVerifiedBookCodes({version,books,keys,read,mark,unmark,forceVerify=false,signal}){
  const saved=new Set()
  for(const book of books){
    if(signal?.aborted)throw abortError(signal)
    const dataKey=storedBibleKey(version,book.code),marker=verifiedBibleKey(version,book.code)
    if(!keys.has(dataKey))continue
    if(!forceVerify&&keys.has(marker)){saved.add(book.code);continue}
    // A pre-marker download is verified once; no migration of the stored text.
    const entry=await read(dataKey)
    if(signal?.aborted)throw abortError(signal)
    if(isCompleteBookData(book,entry?.data)){
      saved.add(book.code)
      if(!keys.has(marker))try{await mark(marker)}catch{} // Optional metadata must not invalidate good Bible text.
    }else if(keys.has(marker)){
      try{await unmark(marker)}catch{}
    }
  }
  return saved
}

// Only inspect the requested book when a reader needs an alternative translation.
export async function collectVerifiedBookVersions({versions,book,keys,read,mark,unmark,signal}){
  if(!book)return []
  const found=[]
  for(const version of new Set(versions)){
    const saved=await collectVerifiedBookCodes({version,books:[book],keys,read,mark,unmark,signal})
    if(saved.has(book.code))found.push(version)
  }
  if(signal?.aborted)throw abortError(signal)
  return found
}
