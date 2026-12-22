import {inkKey} from './enhance.js'
import {folderKey,courseKey} from './readerTools.js'
import { books } from './burmeseBible.js'
import { normalizeBookmark, mergeBookmarkRecords } from './bookmarks.js'
import { readingProgressKey, readingGoalKey, normalizeAnnualReading, mergeAnnualReading, normalizeReadingGoal, readingOrderKey, normalizeReadingOrder } from './readingProgress.js'
import { mcheyneProgressKey, normalizeMcheyneProgress, mergeMcheyneProgress } from './mcheyne.js'

const keys={notes:'bible-verse-notes-v2',bookmarks:'bible-bookmarks',highlights:'bible-highlights'}
const format='kyanza-personal-v1'
const chapters=new Map(books.map(b=>[b.code,b.chapters]))
const validChapter=(book,chapter)=>chapters.has(book)&&Number.isInteger(chapter)&&chapter>0&&chapter<=chapters.get(book)
const validVerse=v=>/^[1-9]\d{0,2}(-[1-9]\d{0,2})?$/.test(String(v)) && ['string','number'].includes(typeof v)
function check(value){
  if(!value)throw Error('Invalid Kyanza backup')
}
function clean(data){
  check(data?.format===format && Object.keys(keys).every(k=>Array.isArray(data[k])))
  const highlights=data.highlights.map(key=>{
    check(typeof key==='string')
    const [book,chapter,verse]=key.split(':')
    check(validChapter(book,Number(chapter))&&validVerse(verse)&&key===book+':'+Number(chapter)+':'+verse)
    return key
  })
  const bookmarks=data.bookmarks.map(item=>{
    const bookmark=normalizeBookmark(item)
    check(bookmark)
    return bookmark
  })
  const notes=data.notes.map(({id,book,chapter,verses,text,createdAt,updatedAt})=>{
    check(typeof id==='string'&&id.length>0&&validChapter(book,Number(chapter))&&typeof text==='string'&&text.trim())
    check(Array.isArray(verses)&&verses.length&&verses.every(validVerse))
    return {id,book,chapter:Number(chapter),verses:verses.map(String),text,
      createdAt:Number.isFinite(createdAt)?createdAt:0,updatedAt:Number.isFinite(updatedAt)?updatedAt:0}
  })
  const readingProgress=data.readingProgress===undefined?{}:normalizeAnnualReading(data.readingProgress,true)
  const readingGoal=data.readingGoal
  if(readingGoal!==undefined)check(Number.isInteger(readingGoal)&&normalizeReadingGoal(readingGoal,0)===readingGoal)
  const readingOrder=data.readingOrder
  if(readingOrder!==undefined)check(typeof readingOrder==='string'&&normalizeReadingOrder(readingOrder,null)===readingOrder)
  const mcheyneProgress=data.mcheyneProgress===undefined?undefined:normalizeMcheyneProgress(data.mcheyneProgress,true)
  return {format,bookmarks,highlights,notes,readingProgress,...(readingGoal===undefined?{}:{readingGoal}),...(readingOrder===undefined?{}:{readingOrder}),...(mcheyneProgress===undefined?{}:{mcheyneProgress})}
}

export function makeBackup(notes,bookmarks,highlights,readingProgress={},readingGoal,readingOrder,mcheyneProgress){
  return clean({format,notes,bookmarks,highlights,readingProgress,readingGoal,readingOrder,mcheyneProgress})
}

export function parseBackup(text){
  return clean(JSON.parse(text))
}

// Keep both versions of edited notes. Legacy keys are exported but imported
// as ordinary editable notes, without writing arbitrary keys from a file.
export function mergeBackup(current, incoming, allNotes){
  const highlights=[...new Set([...current.highlights,...incoming.highlights])]
  const bookmarks=mergeBookmarkRecords(current.bookmarks,incoming.bookmarks)
  const notes=[...current.notes]
  const ids=new Set(allNotes.map(n=>n.id))
  const signature=n=>JSON.stringify([n.book,Number(n.chapter),n.verses.map(String),n.text])
  const existing=new Set(allNotes.map(signature))
  for(const note of incoming.notes){
    if(existing.has(signature(note)))continue
    let id=note.id.startsWith('legacy:')?'import:'+note.id:note.id
    while(ids.has(id))id+='-copy'
    notes.push({...note,id})
    ids.add(id)
    existing.add(signature(note))
  }
  const readingProgress=mergeAnnualReading(current.readingProgress,incoming.readingProgress)
  const readingGoal=incoming.readingGoal??current.readingGoal
  const readingOrder=incoming.readingOrder??current.readingOrder
  const mcheyneProgress=current.mcheyneProgress!==undefined||incoming.mcheyneProgress!==undefined?mergeMcheyneProgress(current.mcheyneProgress,incoming.mcheyneProgress):undefined
  return {notes,bookmarks,highlights,readingProgress,...(readingGoal===undefined?{}:{readingGoal}),...(readingOrder===undefined?{}:{readingOrder}),...(mcheyneProgress===undefined?{}:{mcheyneProgress})}
}

export function writeRecords(storage,records){
  const previous=new Map()
  try {
    const recordKeys={...keys,...(records.ink?{ink:inkKey}:{}),...(records.folders!==undefined?{folders:folderKey}:{}),...(records.course?{course:courseKey}:{}),...(records.readingProgress!==undefined?{readingProgress:readingProgressKey}:{}),...(records.readingGoal!==undefined?{readingGoal:readingGoalKey}:{}),...(records.readingOrder!==undefined?{readingOrder:readingOrderKey}:{}),...(records.mcheyneProgress!==undefined?{mcheyneProgress:mcheyneProgressKey}:{})}
    for(const [field,key] of Object.entries(recordKeys)){
      const old=storage.getItem(key)
      storage.setItem(key,JSON.stringify(records[field]))
      previous.set(key,old)
    }
  }catch(error){
    for(const [key,value] of previous) {
      if(value===null)storage.removeItem(key)
      else storage.setItem(key,value)
    }
    throw error
  }
}
