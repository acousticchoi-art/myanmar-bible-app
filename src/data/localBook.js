import { readOfflineBible, saveOfflineBible } from './offlineBible.js'
import { readSource } from './bibleSource.js'

export async function loadLocalBook(version, book, { requireOfflineSave=false, signal }={}) {
  const complete = data => data?.bookCode === book.code &&
    Object.keys(data.chapters || {}).length === book.chapters &&
    Object.values(data.chapters).every(chapter => chapter?.length)
  const cached = await readOfflineBible(version,book.code).catch(()=>null)
  if (complete(cached)) return cached
  const folder = version === 'ko' ? 'ko/books' : version
  const data = await readSource(`/bible/${folder}/${book.code}.json`, 'json', signal)
  if (!complete(data)) throw Error('Incomplete book: '+book.code)
  try { await saveOfflineBible(version, book.code, data) }
  catch (error) { if (requireOfflineSave) throw error }
  return data
}
