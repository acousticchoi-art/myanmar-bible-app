import { getSavedBibleCodes, readOfflineBible } from './offlineBible.js'

export function normalizeSearch(value, version) {
  const clean = String(value || '').normalize('NFC').toLowerCase()
  if (version === 'my' || version === 'ko') return clean.replace(/[\s\u200b-\u200d]+/g, '')
  return clean.replace(/[\u200b-\u200d\ufeff]/g, '').trim().replace(/\s+/g, ' ')
}

export function searchVersions(query, primary, scope) {
  if (scope !== 'all' && scope !== 'auto') return [scope]
  const preferred = /[\u1000-\u109f\uaa60-\uaa7f\ua9e0-\ua9ff]/u.test(query) ? ['my']
    : /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/u.test(query) ? ['ko'] : ['kjv', 'niv']
  if (scope === 'auto') {
    if (preferred.length === 1) return preferred
    if (/\p{Script=Latin}/u.test(query)) return [primary === 'niv' ? 'niv' : 'kjv']
    return [primary]
  }
  return [...new Set([...preferred, primary, 'my', 'ko', 'kjv', 'niv'])]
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

export async function searchBible({ books, versions, loaders, query, signal, onUpdate, savedOnly=false }) {
  const completed = []
  let progress = 0
  for (const version of versions) {
    if (signal.aborted) return
    const needle = normalizeSearch(query, version)
    if (!needle) return
    const group = { version, matches: [], total: 0, checked: 0, missing: [] }
    // Only KJV has one shared source for every book.
    const local = savedOnly || globalThis.navigator?.onLine === false
    const saved = local ? await getSavedBibleCodes(version).catch(()=>new Set()) : null
    const load = (book,options) => {
      if (saved && !saved.has(book.code)) return null
      if (local || globalThis.navigator?.onLine === false) return readOfflineBible(version,book.code)
      return loaders[version](book,options)
    }
    const width = local || version === 'kjv' || globalThis.navigator?.deviceMemory <= 2 ? 1 : 3
    const options = { signal, failedSources: new Set() }
    let lastUpdate = performance.now()
    let shown = 0
    let publishedMatches = []
    for await (const { book, data } of orderedBooks(books, load, options, width)) {
      if (signal.aborted) return
      scanBook(group, book, data, needle)
      progress++
      if (group.checked + group.missing.length === books.length) break
      if ((!shown && group.total) || performance.now() - lastUpdate >= 120) {
        if (publishedMatches.length !== group.matches.length) publishedMatches = group.matches.slice()
        const partial = { ...group, matches: publishedMatches, missing: group.missing.slice() }
        onUpdate({ query, progress, completed: completed.length, groups: [...completed, partial] })
        shown = group.total
        await new Promise(resolve => setTimeout(resolve, 0))
        lastUpdate = performance.now()
      }
    }
    if (signal.aborted) return
    completed.push(group)
    onUpdate({ query, progress, completed: completed.length, groups: [...completed] })
  }
}
