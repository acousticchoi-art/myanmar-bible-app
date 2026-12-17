import { loadLocalBook } from './data/localBook.js'
import { useEffect, useState } from 'react'
import { loadBurmeseBook, loadKJVBook, loadNIVBook } from './data/burmeseBible.js'
import { loadKoreanBook } from './data/koreanBible.js'

export const bookLoaders = { msb:(book,options)=>loadLocalBook('msb',book,options), my:loadBurmeseBook, ko:loadKoreanBook, kjv:loadKJVBook, niv:loadNIVBook }

// Each visible column owns only its current book. Unused translations can be
// collected immediately, and a stale request cannot overwrite the next book.
export function useReaderBook(book, version, retryKey=0) {
  const [result,setResult] = useState(null)
  useEffect(() => {
    setResult(null)
    if (!version) return
    const controller = new AbortController()
    const { signal } = controller
    bookLoaders[version](book, { signal }).then(data => {
      if (!signal.aborted) setResult({book,version,data})
    }).catch(() => {
      if (!signal.aborted) setResult({book,version,error:true})
    })
    return () => controller.abort()
  }, [book,version,retryKey])
  return result?.book === book && result.version === version ? result : null
}
