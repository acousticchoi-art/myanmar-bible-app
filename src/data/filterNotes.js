import {books} from './bookMetadata.js'
const index=new Map(books.map((b,i)=>[b.code,i]))
const clean=s=>String(s).normalize('NFC').toLowerCase().replace(/[၀-၉]/g,c=>'၀၁၂၃၄၅၆၇၈၉'.indexOf(c)).replace(/[\u200b-\u200d\ufeff]/g,'').trim()
const compact=s=>clean(s).replace(/\s+/g,'')
export function filterNotes(items,query,scope,names=()=>[]){
  const needle=clean(query)
  const address=compact(query)
  const ref=address.match(/^(.+?)(\d+)(?::(\d+))?$/)
  return items.filter(item=>{
    const i=index.get(item.book)
    if(i===undefined||scope==='NT'&&i<index.get('MAT')||scope==='OT'&&i>=index.get('MAT'))return false
    if(!needle)return true
    const b=books[i]
    const labels=[b.code,b.ko,b.en,...names(b)].filter(Boolean).map(compact)
    if(ref&&labels.includes(ref[1])){
      if(+ref[2]!==+item.chapter)return false
      return !ref[3]||item.verses.some(v=>{
        const [start,end=start]=String(v).split('-').map(Number)
        return start<=+ref[3]&&+ref[3]<=end
      })
    }
    return labels.some(label=>label.includes(address))||
      (/[가-힣က-႟]/u.test(needle)?compact(item.text).includes(address):clean(item.text).includes(needle))
  })
}
