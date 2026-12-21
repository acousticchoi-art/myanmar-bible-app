import { books, getBookMetadata } from './bookMetadata.js'

export const bookmarkStorageKey='bible-bookmarks'
const versions=new Set(['my','msb','ko','kjv','niv'])
const positions=new Map(books.map((book,index)=>[book.code,index]))
const ntStart=positions.get('MAT')

export const bookmarkVersion=item=>versions.has(item?.version)?item.version:null
export const bookmarkTimestamp=item=>Number.isSafeInteger(item?.createdAt)&&item.createdAt>0&&item.createdAt<=8640000000000000?item.createdAt:null
export const resolveBookmarkVersion=(item,current)=>bookmarkVersion(item)||current

function validVerse(verse){
  if(!['string','number'].includes(typeof verse)||!(/^[1-9]\d{0,2}(-[1-9]\d{0,2})?$/.test(String(verse))))return false
  const [first,last=first]=String(verse).split('-').map(Number)
  return last>=first
}

// Strictly validate the known fields but retain existing local records as-is
// during mutation. Optional metadata was not present in older app versions.
export function normalizeBookmark(item){
  const book=getBookMetadata(item?.book)
  if(!book||!Number.isInteger(item.chapter)||item.chapter<1||item.chapter>book.chapters||
    !validVerse(item.verse)||item.key!==item.book+':'+item.chapter+':'+item.verse||typeof item.text!=='string')return null
  const version=bookmarkVersion(item),createdAt=bookmarkTimestamp(item)
  return {key:item.key,book:item.book,chapter:item.chapter,verse:item.verse,
    bookName:typeof item.bookName==='string'?item.bookName:item.book,text:item.text,
    ...(version?{version}:{}),...(createdAt?{createdAt}:{})}
}

export function readBookmarkRecords(storage){
  const records=JSON.parse(storage.getItem(bookmarkStorageKey)??'[]')
  if(!Array.isArray(records)||records.some(item=>!normalizeBookmark(item)))throw Error('Invalid saved bookmarks')
  return records
}

// A malformed record should not hide otherwise readable bookmarks. The
// writable snapshot remains strict so no corrupt record is silently removed.
export function readBookmarkView(storage){
  try{
    const parsed=JSON.parse(storage.getItem(bookmarkStorageKey)??'[]')
    if(!Array.isArray(parsed))return {records:[],error:true}
    const records=parsed.filter(item=>normalizeBookmark(item))
    return {records,error:records.length!==parsed.length}
  }catch{return {records:[],error:true}}
}

export function toggleBookmarkRecord(records,entry){
  const valid=normalizeBookmark(entry)
  if(!valid)throw Error('Invalid bookmark')
  if(records.some(item=>item.key===valid.key))return records.filter(item=>item.key!==valid.key)
  return [...records,valid]
}

export function removeBookmarkRecord(records,key){
  return records.filter(item=>item.key!==key)
}

// A confirmed duplicate may enrich an older entry, but never associate a
// translation or timestamp with text from another version.
export function mergeBookmarkRecords(current,incoming){
  const merged=new Map(current.map(item=>[item.key,item]))
  for(const item of incoming){
    const previous=merged.get(item.key)
    if(!previous){merged.set(item.key,item);continue}
    if(previous.text!==item.text)continue
    const oldVersion=bookmarkVersion(previous),newVersion=bookmarkVersion(item)
    if(oldVersion&&newVersion&&oldVersion!==newVersion)continue
    const date=bookmarkTimestamp(item)
    merged.set(item.key,{...previous,
      ...(!oldVersion&&newVersion?{version:newVersion}:{}),
      ...(!bookmarkTimestamp(previous)&&date?{createdAt:date}:{})})
  }
  return [...merged.values()]
}

function clean(value,compact=false){
  const normalized=String(value??'').normalize('NFC').toLowerCase().replace(/[၀-၉]/g,char=>String('၀၁၂၃၄၅၆၇၈၉'.indexOf(char))).replace(/[\u200b-\u200d\ufeff]/g,'')
  return (compact?normalized.replace(/\s/g,''):normalized.replace(/\s+/g,' ')).trim()
}
const compactLanguage=/[\u1000-\u109f\uaa60-\uaa7f\ua9e0-\ua9ff\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/u
function matches(item,query,names){
  const needle=clean(query,compactLanguage.test(query)),referenceNeedle=clean(query,true)
  if(!needle)return true
  if(clean(item.text,compactLanguage.test(query)).includes(needle))return true
  const book=getBookMetadata(item.book)
  return [item.bookName,book?.ko,book?.en,item.book,...(names?.(book,item)||[])].filter(Boolean).some(name=>
    clean(name+' '+item.chapter+':'+item.verse,true).includes(referenceNeedle))
}

export function listBookmarks(records,{query='',testament='all',order='recent',names}={}){
  const indexed=records.map((item,index)=>({item,index})).filter(({item})=>{
    const position=positions.get(item.book)
    if(position===undefined)return false
    if(testament==='OT'&&position>=ntStart||testament==='NT'&&position<ntStart)return false
    return matches(item,query,names)
  })
  if(order==='canonical')indexed.sort((a,b)=>positions.get(a.item.book)-positions.get(b.item.book)||
    a.item.chapter-b.item.chapter||Number.parseInt(a.item.verse,10)-Number.parseInt(b.item.verse,10)||
    String(a.item.verse).localeCompare(String(b.item.verse)))
  else indexed.sort((a,b)=>(bookmarkTimestamp(b.item)||0)-(bookmarkTimestamp(a.item)||0)||b.index-a.index)
  return indexed.map(({item})=>item)
}
