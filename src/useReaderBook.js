import { createReaderCache } from './data/readerCache.js'
import { loadLocalBook } from './data/localBook.js'
import { useEffect, useState } from 'react'
import { loadBurmeseBook, loadKJVBook, loadNIVBook } from './data/burmeseBible.js'
import { loadKoreanBook } from './data/koreanBible.js'

export const bookLoaders = { msb:(book,options)=>loadLocalBook('msb',book,options), my:loadBurmeseBook, ko:loadKoreanBook, kjv:loadKJVBook, niv:loadNIVBook }

const cache=createReaderCache(bookLoaders)
export function useReaderBook(book, version, retryKey=0) {
  const [result,setResult]=useState(null)
  useEffect(()=>{
    if(!version){setResult(null);return}
    let live=true
    const request=cache.acquire(book,version)
    request.promise.then(data=>{
      if(live)setResult({book,version,data,retryKey})
    },()=>{
      if(live)setResult({book,version,error:true,retryKey})
    })
    return ()=>{live=false;request.release()}
  },[book,version,retryKey])
  if(!version)return null
  if(result?.book.code===book.code&&result.version===version&&result.retryKey===retryKey)return result
  const data=cache.peek(book,version)
  return data?{book,version,data}:null
}

export function useWarmBook(book,primary,secondary,delay){
  useEffect(()=>{
    if(!book||!primary||navigator.connection?.saveData||navigator.onLine===false)return
    const requests=[]
    const timer=setTimeout(()=>{
      for(const version of new Set([primary,secondary].filter(Boolean))){
        if(cache.peek(book,version))continue
        const request=cache.acquire(book,version)
        requests.push(request)
        request.promise.catch(()=>{}) // Opening the book retries a failed speculative read.
      }
    },delay)
    return ()=>{clearTimeout(timer);requests.forEach(request=>request.release())}
  },[book,primary,secondary,delay])
}
