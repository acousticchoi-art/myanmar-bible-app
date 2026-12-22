import {slow,myClean} from './enhance.js'
import { getSavedBibleCodes, readOfflineBible } from './offlineBible.js'

export function normalizeSearch(value, version) {
  const clean = String(value || '').normalize('NFC').toLowerCase()
  if(version==='my'||version==='msb')return myClean(clean)
  if (version === 'ko') return clean.replace(/[\s\u200b-\u200d]+/g, '')
  return clean.replace(/[\u200b-\u200d\ufeff]/g, '').trim().replace(/\s+/g, ' ')
}

export function searchVersions(query, primary, scope) {
  if (scope !== 'all' && scope !== 'auto') return [scope]
  const preferred = /[\u1000-\u109f\uaa60-\uaa7f\ua9e0-\ua9ff]/u.test(query) ? [primary === 'msb' ? 'msb' : 'my']
    : /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/u.test(query) ? ['ko'] : ['kjv', 'niv']
  if (scope === 'auto') {
    if (preferred.length === 1) return preferred
    if (/\p{Script=Latin}/u.test(query)) return [primary === 'niv' ? 'niv' : 'kjv']
    return [primary]
  }
  return [...new Set([...preferred, primary, 'my', 'msb', 'ko', 'kjv', 'niv'])]
}

// Fetch a small window ahead, but consume in canonical order so results
// already on screen never move when another book finishes downloading.
async function* orderedBooks(books, load, options, width) {
  const pending = []
  let next = 0
  for (const book of books) {
    if (options.signal.aborted) return
    while (next < books.length && pending.length < width) {
      const item = books[next++]
      // Handle rejection immediately, even when an earlier book is still loading.
      pending.push(Promise.resolve().then(() => load(item, options)).catch(() => null))
    }
    const data = await pending.shift()
    if (options.signal.aborted) return
    yield { book, data }
  }
}

function scanBook(group, book, data, query) {
  if (!data?.chapters?.[1]?.length) {
    group.missing.push(book.code)
    return
  }
  let chapters = 0
  for (const [chapter, entries] of Object.entries(data.chapters)) {
    if (!entries?.length) continue
    chapters++
    for (const verse of entries) {
      if (!normalizeSearch(verse.text, group.version).includes(query)) continue
      group.total++
      if (group.matches.length < 500) {
        group.matches.push({ book, chapter: Number(chapter), verse: verse.number, text: verse.text })
      }
    }
  }
  if (chapters < book.chapters) group.missing.push(book.code)
  else group.checked++
}

// Read saved-library metadata without network requests. Keep storage failures
// separate from confirmed empty libraries, and verify older saves sequentially.
export async function getSearchAvailability(versions,{signal,getSavedCodes=getSavedBibleCodes}={}) {
  const saved={}, errors=[]
  for(const version of new Set(versions)){
    if(signal?.aborted)break
    try {
      const codes=await getSavedCodes(version,{signal})
      if(!signal?.aborted)saved[version]=codes
    } catch {
      if(!signal?.aborted)errors.push(version)
    }
  }
  return {saved,errors}
}

export function countSearchBooks(books,versions,saved){
  return versions.reduce((sum,version)=>sum+books.filter(book=>saved[version]?.has(book.code)).length,0)
}

export async function searchBible({ books, versions, loaders, query, signal, onUpdate, savedOnly=false, getSavedCodes=getSavedBibleCodes, readStored=readOfflineBible }) {
  const completed = []
  let progress = 0
  const localOnly = savedOnly || globalThis.navigator?.onLine === false
  const availability = localOnly ? await getSearchAvailability(versions,{signal,getSavedCodes}) : null
  if(signal.aborted)return
  const totalBooks=availability?countSearchBooks(books,versions,availability.saved):books.length*versions.length
  const publish=(groups,finished)=>onUpdate({query,progress,completed:finished,groups,totalBooks,localOnly,requestedBooks:books.length,versionCount:versions.length})
  if(localOnly)publish([],0)
  for (const version of versions) {
    if (signal.aborted) return
    const needle = normalizeSearch(query, version)
    if (!needle) return
    const saved=availability?.saved[version]
    const target=localOnly?books.filter(book=>saved?.has(book.code)):books
    const skipped=localOnly?books.filter(book=>!saved?.has(book.code)).map(book=>book.code):[]
    const group = { version, matches: [], total: 0, checked: 0, missing: [], skipped, storageError:Boolean(availability?.errors.includes(version)) }
    const load = (book,options) => {
      if (localOnly || globalThis.navigator?.onLine === false) return readStored(version,book.code)
      return loaders[version](book,options)
    }
    const width = localOnly || slow() || globalThis.navigator?.deviceMemory <= 2 ? 1 : 3
    const options = { signal, failedSources: new Set() }
    let lastUpdate = performance.now()
    let shown = 0
    let publishedMatches = []
    for await (const { book, data } of orderedBooks(target, load, options, width)) {
      if (signal.aborted) return
      scanBook(group, book, data, needle)
      progress++
      if (group.checked + group.missing.length === target.length) break
      if ((!shown && group.total) || performance.now() - lastUpdate >= 120) {
        if (publishedMatches.length !== group.matches.length) publishedMatches = group.matches.slice()
        const partial = { ...group, matches: publishedMatches, missing: group.missing.slice() }
        publish([...completed, partial],completed.length)
        shown = group.total
        await new Promise(resolve => setTimeout(resolve, 0))
        lastUpdate = performance.now()
      }
    }
    if (signal.aborted) return
    // Keep missing codes in canonical order, including intentionally skipped books.
    const missing=new Set([...group.missing,...skipped])
    group.missing=books.filter(book=>missing.has(book.code)).map(book=>book.code)
    completed.push(group)
    publish([...completed],completed.length)
  }
}
