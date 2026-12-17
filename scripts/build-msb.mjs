// Licensed Myanmar Standard Bible (MSBU, source 1391). Keep chapter text verbatim.
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { books } from '../src/data/burmeseBible.js'

const data=JSON.parse(gunzipSync(await readFile(new URL('./msb/1391.json.gz',import.meta.url))).toString('utf8'))
const output=new URL('../public/bible/msb/',import.meta.url)
await mkdir(output,{recursive:true})
let total=0, verses=0
const seen=new Map()
for(const book of books){
  const chapters={}
  for(let c=1;c<=book.chapters;c++){
    const key=book.code+'.'+c
    const rows=data[key]
    if(!Array.isArray(rows)||!rows.length)throw Error('Missing MSB '+key)
    const fingerprint=rows.map(v=>v.text).join('\n')
    if(seen.has(fingerprint))throw Error('Duplicate chapters '+key+' and '+seen.get(fingerprint))
    seen.set(fingerprint,key)
    let prev=0
    for(const row of rows){
      const [first,last=first]=String(row.number).split('-').map(Number)
      if(!Number.isInteger(first)||first<=prev||!Number.isInteger(last)||last<first||!row.text?.trim()||/[<>\uFFFD]/u.test(row.text))
        throw Error('Invalid MSB passage '+key+'.'+row.number)
      prev=last
      verses++
    }
    chapters[c]=rows
    total++
  }
  await writeFile(new URL(book.code+'.json',output), JSON.stringify({bookCode:book.code,bookName:book.en,chapters}))
}
if(total!==1189||Object.keys(data).length!==total||verses<30000)throw Error('Incomplete MSB source')
console.log('MSB verified:',books.length,'books,',total,'chapters,',verses,'verse entries')
