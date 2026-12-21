import { readFile, writeFile } from 'node:fs/promises'
import { books } from '../src/data/burmeseBible.js'
import { isCompleteBookData } from '../src/data/bookIntegrity.js'
import expectedKjv from './verse-counts/kjv.mjs'

// Derive local counts from the exact Bible files served by the app.
// English metadata was extracted from the existing KJV/NIV sources.
const niv = Object.assign({}, ...await Promise.all([1,2,3,4].map(async part =>
  JSON.parse(await readFile(new URL('./verse-counts/niv-'+part+'.json', import.meta.url), 'utf8'))
)))
const counts = { my:{}, msb:{}, ko:{}, kjv:{}, niv }
for (const book of books) {
  for (const version of ['my','msb','ko','kjv']) {
    const folder = version === 'ko' ? 'ko/books' : version
    const data = JSON.parse(await readFile(new URL('../public/bible/'+folder+'/'+book.code+'.json', import.meta.url),'utf8'))
    if (!isCompleteBookData(book,data)) throw Error('Incomplete Bible book: '+version+' '+book.code)
    counts[version][book.code] = Array.from({length:book.chapters},(_,i) =>
      Math.max(0,...(data.chapters[i+1]||[]).map(v=>Number(String(v.number).split('-').pop())||0))
    )
  }
  if (JSON.stringify(counts.kjv[book.code])!==JSON.stringify(expectedKjv[book.code])) throw Error('KJV verse index changed: '+book.code)
  for (const version of Object.keys(counts)) {
    const chapters = counts[version][book.code]
    if (!chapters || chapters.length !== book.chapters || chapters.some(n=>!Number.isInteger(n)||n<1))
      throw Error('Invalid verse index: '+version+' '+book.code)
  }
}
const content = '// Generated: chapter-ending verse numbers for all 66 books, no verse text.\nexport const verseCounts = '+JSON.stringify(counts)+'\n'
await writeFile(new URL('../src/data/verseCounts.generated.js',import.meta.url),content)
console.log('Verified verse index: 5 translations, '+books.length+' books each; '+Buffer.byteLength(content)+' bytes before compression')
