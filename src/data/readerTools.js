import {books} from './bookMetadata.js'
export const folderKey='kyansar-sermons-v1'
export const courseKey='kyansar-course-v1'
const chapters=books.flatMap(book=>Array.from({length:book.chapters},(_,i)=>({book,n:i+1,key:book.code+':'+(i+1)})))
const day=86400000
export const datePlus=(s,n)=>new Date(Date.parse(s)+n*day).toISOString().slice(0,10)
export function validCourse(c){
  return !!c&&[90,180,365].includes(c.days)&&/^20\d\d-\d\d-\d\d$/.test(c.start)&&Number.isFinite(Date.parse(c.start))&&datePlus(c.start,0)===c.start
}
export function courseProgress(c,annual,today){
  const {start,days}=c
  const elapsed=Math.max(0,1+Math.round((Date.parse(today)-Date.parse(start))/day))
  const done=new Set()
  for(const data of Object.values(annual))for(const [key,stamp] of Object.entries(data)){
    const date=stamp?.slice(0,10)
    if(date>=start&&date<=today)done.add(key)
  }
  const total=chapters.length
  const cut=i=>Math.ceil(total*Math.min(days,Math.max(0,i))/days)
  const pending=(lo,hi)=>chapters.slice(lo,hi).filter(x=>!done.has(x.key))
  const left=pending(0,total)
  const count=total-left.length
  return {count,total,elapsed,end:datePlus(start,days-1),estimate:count&&left.length?datePlus(today,Math.ceil(elapsed*left.length/count)):null,
    arrears:pending(0,cut(elapsed-1)),todayList:pending(cut(elapsed-1),cut(elapsed)),next:left[0]}
}
export function validFolders(data){
  return Array.isArray(data)&&data.every(f=>typeof f?.title==='string'&&f.title.trim()&&f.title.length<=100&&Array.isArray(f.items)&&f.items.every(p=>{
    const b=books.find(x=>x.code===p?.code)
    return b&&(p.note===undefined||(typeof p.note==='string'&&p.note.length<=12000))&&Number.isInteger(p.chapter)&&p.chapter>=1&&p.chapter<=b.chapters&&Array.isArray(p.verses)&&p.verses.length>0&&p.verses.every(v=>Number.isInteger(v)&&v>0&&v<=200)
  }))
}
export function readExtra(key,storage=localStorage){
  const v=JSON.parse(storage.getItem(key)||'null')
  if(v===null)return key===folderKey?[]:null
  if(!(key===folderKey?validFolders(v):validCourse(v)))throw Error('invalid')
  return v
}
export function mergeExtras(storage,extra){
  const current=readExtra(folderKey,storage)
  const folders=current.slice()
  for(const f of extra.folders){
    if(!folders.some(o=>o.title===f.title&&JSON.stringify(o.items)===JSON.stringify(f.items)))folders.push(f)
  }
  return {folders,course:readExtra(courseKey,storage)||extra.course}
}
