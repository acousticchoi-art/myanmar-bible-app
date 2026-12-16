import { getSavedBibleCodes } from './offlineBible.js'

// IndexedDB is the checkpoint, including after a reload or a storage failure.
export async function downloadBible({ version, books, load, signal, onProgress }) {
  const saved = await getSavedBibleCodes(version)
  let completed = books.filter(book => saved.has(book.code)).length
  onProgress(completed)
  for (const book of books) {
    if (signal.aborted) return
    if (saved.has(book.code)) continue
    const data = await load(book, { requireOfflineSave:true, signal })
    if (!data?.chapters?.[1]?.length) throw Error('Incomplete book: '+book.code)
    onProgress(++completed)
  }
}
