import { books } from './burmeseBible.js'

export const readingProgressKey='kyanza-reading-progress-v2'
export const readingGoalKey='kyanza-reading-goal-v1'
export const readingOrderKey='kyanza-reading-order-v1'
export const readingOrders=[{id:'canonical',ko:'성경 순서',my:'ကျမ်းစာအစဉ်'},{id:'new-testament',ko:'신약 먼저',my:'ဓမ္မသစ် အရင်'},{id:'parallel',ko:'구약·신약 병행',my:'ဓမ္မဟောင်း/သစ် တွဲဖတ်'},{id:'mcheyne',ko:'맥체인 성경읽기',my:'မက်ချိန်း ကျမ်းစာဖတ်စဉ်'}]
export function normalizeReadingOrder(value,fallback='canonical'){return readingOrders.some(o=>o.id===value)?value:fallback}
export function loadReadingOrder(storage=localStorage){try{return normalizeReadingOrder(JSON.parse(storage.getItem(readingOrderKey)||'null'))}catch{return 'canonical'}}
export const defaultReadingGoal=4
const legacyReadingProgressKey='kyanza-reading-progress-v1'
// The undated v1 tracker was introduced in December 2026.
const legacyReadingYear=2026
export const bibleChapterTotal=books.reduce((total,b)=>total+b.chapters,0)
export const chapterKey=(book,chapter)=>book.code+':'+chapter
export const validReadingKeys=new Set(books.flatMap(b=>Array.from({length:b.chapters},(_,i)=>chapterKey(b,i+1))))
export const hasReadingRecord=(records,key)=>Object.prototype.hasOwnProperty.call(records,key)
export const localReadingYear=()=>new Date().getFullYear()
export const padReadingDate=n=>String(n).padStart(2,'0')
export const readingDateKey=date=>date.getFullYear()+'-'+padReadingDate(date.getMonth()+1)+'-'+padReadingDate(date.getDate())
export const readingTimestamp=date=>readingDateKey(date)+'T'+padReadingDate(date.getHours())+':'+padReadingDate(date.getMinutes())+':'+padReadingDate(date.getSeconds())

export function validTimestamp(stamp,year){
  if(stamp===null)return true
  if(typeof stamp!=='string'||!/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2})?$/.test(stamp)||stamp.slice(0,4)!==year)return false
  const [y,m,d,h=0,min=0,s=0]=stamp.split(/[-T:]/).map(Number)
  const lastDay=new Date(y,m,0).getDate()
  return m>=1&&m<=12&&d>=1&&d<=lastDay&&h<=23&&min<=59&&s<=59
}
export function normalizeAnnualReading(value,strict=false){
  const clean={}
  const invalid=()=>{if(strict)throw Error('Invalid reading progress')}
  if(!value||typeof value!=='object'||Array.isArray(value)){invalid();return clean}
  for(const [year,records] of Object.entries(value)){
    if(!/^\d{4}$/.test(year)||Number(year)<1900||!records||typeof records!=='object'||Array.isArray(records)){invalid();continue}
    const valid={}
    for(const [key,stamp] of Object.entries(records)){
      if(!validReadingKeys.has(key)||!validTimestamp(stamp,year)){invalid();continue}
      valid[key]=stamp
    }
    if(Object.keys(valid).length)clean[year]=valid
  }
  return clean
}
export function migrateUndatedReading(value){
  if(!Array.isArray(value))return {}
  const entries=[...new Set(value.filter(key=>typeof key==='string'&&validReadingKeys.has(key)))].map(key=>[key,null])
  return entries.length?{[legacyReadingYear]:Object.fromEntries(entries)}:{}
}
export function loadReadingProgress(storage=localStorage){
  try{
    const annual=storage.getItem(readingProgressKey)
    if(annual!==null)return normalizeAnnualReading(JSON.parse(annual))
    return migrateUndatedReading(JSON.parse(storage.getItem(legacyReadingProgressKey)||'[]'))
  }catch{return {}}
}
// Storage mutations use strict reads. Never replace malformed stored records with an empty object.
export function readStoredAnnualReading(storage){
  const annual=storage.getItem(readingProgressKey)
  if(annual!==null)return normalizeAnnualReading(JSON.parse(annual),true)
  const legacy=JSON.parse(storage.getItem(legacyReadingProgressKey)??'[]')
  if(!Array.isArray(legacy))throw Error('Invalid legacy reading progress')
  return migrateUndatedReading(legacy)
}
export function setAnnualReadingCompletion(annual,key,date,desired){
  if(!validReadingKeys.has(key)||typeof desired!=='boolean')return annual
  const year=date.getFullYear(),previous=annual[year]||{}
  if(hasReadingRecord(previous,key)===desired)return annual
  const records={...previous}
  if(desired)records[key]=readingTimestamp(date)
  else delete records[key]
  return {...annual,[year]:records}
}
export function toggleAnnualReading(annual,key,date){
  return setAnnualReadingCompletion(annual,key,date,!hasReadingRecord(annual[date.getFullYear()]||{},key))
}
export function mergeAnnualReading(current,incoming){
  const merged=normalizeAnnualReading(current||{})
  for(const [year,entries] of Object.entries(normalizeAnnualReading(incoming||{}))){
    const records=merged[year]||{}
    for(const [key,stamp] of Object.entries(entries)){
      const previous=records[key]
      // Keep the earliest dated completion; for the same day prefer a known time.
      const prefer=stamp&&previous&&(stamp.slice(0,10)<previous.slice(0,10)||
        (stamp.slice(0,10)===previous.slice(0,10)&&stamp.length>10&&(previous.length===10||stamp<previous)))
      if(!hasReadingRecord(records,key)||(!previous&&stamp)||prefer)records[key]=stamp
    }
    merged[year]=records
  }
  return merged
}
export function normalizeReadingGoal(value,fallback=defaultReadingGoal){
  const n=Number(value)
  return Number.isInteger(n)&&n>=1&&n<=30?n:fallback
}
export function loadReadingGoal(storage=localStorage){
  try{return normalizeReadingGoal(storage.getItem(readingGoalKey))}catch{return defaultReadingGoal}
}
export function formatReadingDate(stamp,lang,short=false){
  if(!stamp)return short?'—':lang==='ko'?'날짜 미상 (기존 기록)':'ရက်စွဲ မသိပါ (မူလမှတ်တမ်း)'
  return short?stamp.slice(5,10).replace('-','.') : stamp.slice(0,10).replace(/-/g,'.')+(stamp.length>10?' '+stamp.slice(11,16):'')
}
export function indexReadingDates(records){
  const dates=new Map()
  let unknown=0
  for(const [key,stamp] of Object.entries(records||{})){
    if(!stamp){unknown++;continue}
    const day=stamp.slice(0,10)
    const entries=dates.get(day)||[]
    entries.push({key,stamp})
    dates.set(day,entries)
  }
  for(const entries of dates.values())entries.sort((a,b)=>a.stamp.localeCompare(b.stamp))
  return {dates,unknown}
}
export function monthReadingStats(records,year,month){
  const prefix=year+'-'+padReadingDate(month)+'-'
  const {dates,unknown}=indexReadingDates(records)
  const monthDates=new Map([...dates].filter(([date])=>date.startsWith(prefix)))
  return {dates:monthDates,unknown,days:monthDates.size,chapters:[...monthDates.values()].reduce((n,items)=>n+items.length,0),
    firstWeekday:new Date(year,month-1,1).getDay(),numDays:new Date(year,month,0).getDate()}
}
export function remainingDailyChapters(completed,date){
  const year=date.getFullYear()
  const days=Math.max(1,Math.round((Date.UTC(year+1,0,1)-Date.UTC(year,date.getMonth(),date.getDate()))/86400000))
  return Math.max(0,Math.ceil((bibleChapterTotal-completed)/days))
}

/** Canonical order, skipping every completed chapter, with adjacent ranges grouped. */
const ntStart=books.findIndex(book=>book.code==='MAT')
const oldTestament=books.slice(0,ntStart),newTestament=books.slice(ntStart)
const ntCodes=new Set(newTestament.map(b=>b.code))
function unreadEntries(group,records,limit){
  const out=[]
  for(const book of group){
    for(let chapter=1;chapter<=book.chapters&&out.length<limit;chapter++){
      if(!hasReadingRecord(records,chapterKey(book,chapter)))out.push({book,chapter})
    }
    if(out.length>=limit)break
  }
  return out
}
function groupUnread(entries){
  const ranges=[]
  for(const {book,chapter} of entries){
    const last=ranges.at(-1)
    if(last?.book.code===book.code&&last.end+1===chapter)last.end=chapter
    else ranges.push({book,start:chapter,end:chapter})
  }
  return ranges
}
export function planUnreadChapters(records,limit,order='canonical',today=''){
  const remaining=Math.min(30,Math.max(0,Math.trunc(Number(limit)||0)))
  if(!remaining)return []
  if(order!=='parallel')return groupUnread(unreadEntries(order==='new-testament'?[...newTestament,...oldTestament]:books,records,remaining))
  const queues=[unreadEntries(oldTestament,records,remaining),unreadEntries(newTestament,records,remaining)]
  const counts=[0,0],selected=[[],[]]
  if(today)for(const [key,stamp] of Object.entries(records))if(stamp?.slice(0,10)===today)counts[ntCodes.has(key.split(':')[0])?1:0]++
  // When a single chapter is planned, alternate the preferred testament by date.
  const tie=today?Math.floor(Date.parse(today)/86400000)%2:0
  let first=-1
  for(let n=0;n<remaining;n++){
    let side=counts[0]===counts[1]?tie:counts[0]<counts[1]?0:1
    if(!queues[side].length)side=1-side
    if(!queues[side].length)break
    if(first<0)first=side
    selected[side].push(queues[side].shift());counts[side]++
  }
  return first<0?[]:[...groupUnread(selected[first]),...groupUnread(selected[1-first])]
}
function offsetReadingDate(day,offset){
  const date=new Date(day+'T12:00:00')
  date.setDate(date.getDate()+offset)
  return readingDateKey(date)
}
/** One completion date per chapter/year. Undated and future entries cannot count. */
export function readingActivity(annual,today){
  const counts=new Map()
  for(const records of Object.values(annual||{})){
    for(const stamp of Object.values(records||{})){
      const day=stamp?.slice(0,10)
      if(!day||day>today)continue
      counts.set(day,(counts.get(day)||0)+1)
    }
  }
  const todayCount=counts.get(today)||0
  let cursor=todayCount?today:offsetReadingDate(today,-1)
  let streak=0
  while(counts.has(cursor)){
    streak++
    cursor=offsetReadingDate(cursor,-1)
  }
  const weekday=new Date(today+'T12:00:00').getDay()
  const weekStart=offsetReadingDate(today,-((weekday+6)%7))
  const week=Array.from({length:7},(_,i)=>{
    const day=offsetReadingDate(weekStart,i)
    return {day,count:counts.get(day)||0}
  })
  const weekDays=week.filter(d=>d.count>0).length
  const weekChapters=week.reduce((sum,d)=>sum+d.count,0)
  return {todayCount,streak,weekDays,weekChapters,week}
}

/** Manually add a contiguous range for the current year, or explicitly correct dates.
 * Store a date-only value rather than inventing a completion time. */
export function recordReadingRange(annual,{bookCode,start,end,date,today,updateExisting=false}){
  const book=books.find(b=>b.code===bookCode)
  const year=typeof today==='string'?today.slice(0,4):''
  if(Number(year)<1900||!book||!Number.isInteger(start)||!Number.isInteger(end)||start<1||end<start||end>book.chapters||
     typeof today!=='string'||today.length!==10||!validTimestamp(today,year)||
     typeof date!=='string'||date.length!==10||!validTimestamp(date,year)||date>today)
    throw Error('Invalid reading range or date')
  const records={...(annual[year]||{})}
  let added=0,updated=0,skipped=0
  for(let chapter=start;chapter<=end;chapter++){
    const key=chapterKey(book,chapter)
    if(!hasReadingRecord(records,key)){records[key]=date;added++}
    else if(updateExisting&&records[key]?.slice(0,10)!==date){records[key]=date;updated++}
    else skipped++
  }
  return {annual:added+updated?{...annual,[year]:records}:annual,added,updated,skipped}
}

export function readingBookCounts(records){
  const counts={}
  for(const key of Object.keys(records||{})){
    if(!validReadingKeys.has(key))continue
    const code=key.split(':')[0]
    counts[code]=(counts[code]||0)+1
  }
  return counts
}
const normalizedBookQuery=value=>String(value||'').normalize('NFC').toLowerCase().replace(/[\s\u200b-\u200d\ufeff._-]/gu,'')
export function filterReadingBooks(group,counts,status='all',query='',otherName=()=> ''){
  const needle=normalizedBookQuery(query)
  return group.filter(book=>{
    const read=counts[book.code]||0,finished=read===book.chapters
    if((status==='finished'&&!finished)||(status==='unfinished'&&finished))return false
    return !needle||[book.code,book.ko,book.en,otherName(book)].some(name=>normalizedBookQuery(name).includes(needle))
  })
}
export function currentReadingGoal(records,today,goal,order='canonical'){
  const count=Object.values(records||{}).filter(stamp=>stamp?.slice(0,10)===today).length
  return {count,goal,remaining:Math.max(0,goal-count),next:order==='mcheyne'?null:planUnreadChapters(records||{},1,order,today)[0]||null}
}

/** Annual statistics use the selected year's unique chapter completion records.
 * Undated legacy entries count toward Bible progress, not dated activity. */
export function annualReadingStats(records,year){
  const counts=readingBookCounts(records)
  const groupStats=group=>({
    chapters:group.reduce((n,b)=>n+(counts[b.code]||0),0),
    total:group.reduce((n,b)=>n+b.chapters,0),
    finished:group.filter(b=>counts[b.code]===b.chapters).length,
    books:group.length
  })
  const old=groupStats(oldTestament),newer=groupStats(newTestament)
  const months=Array.from({length:12},(_,i)=>({month:i+1,days:0,chapters:0}))
  const dated=Object.entries(records||{}).filter(([key,stamp])=>validReadingKeys.has(key)&&stamp&&validTimestamp(stamp,String(year)))
  const {dates}=indexReadingDates(Object.fromEntries(dated))
  const days=[...dates.keys()].sort()
  let longest=0,streak=0,previous=''
  for(const day of days){
    const month=months[Number(day.slice(5,7))-1]
    month.days++
    month.chapters+=dates.get(day).length
    streak=previous&&offsetReadingDate(previous,1)===day?streak+1:1
    longest=Math.max(longest,streak)
    previous=day
  }
  const completed=old.chapters+newer.chapters
  return {old,newer,months,completed,remaining:bibleChapterTotal-completed,days:days.length,longest,undated:completed-dated.length}
}

/** Selected book progress and earliest unfinished chapter, including legacy records. */
export function readingBookSummary(book,records){
  let count=0,next=null
  for(let chapter=1;chapter<=book.chapters;chapter++){
    if(hasReadingRecord(records||{},chapterKey(book,chapter)))count++
    else if(next===null)next=chapter
  }
  return {count,total:book.chapters,next,finished:count===book.chapters}
}

/** Edit only a known existing current-year completion. A stale editor may not
 * recreate or remove another record. Moving a date does not invent a time. */
export function editReadingRecord(annual,{key,previousStamp,date,today,remove=false}){
  const year=typeof today==='string'?today.slice(0,4):''
  if(Number(year)<1900||typeof today!=='string'||today.length!==10||!validTimestamp(today,year)||!validReadingKeys.has(key))throw Error('Invalid reading record')
  const source=annual[year]||{}
  if(!hasReadingRecord(source,key)||source[key]!==previousStamp)throw Error('Reading record changed')
  if(!remove&&(typeof date!=='string'||date.length!==10||!validTimestamp(date,year)||date>today))throw Error('Invalid reading date')
  if(!remove&&source[key]?.slice(0,10)===date)return {annual,removed:false,changed:false}
  const records={...source}
  if(remove)delete records[key]
  else records[key]=date
  return {annual:{...annual,[year]:records},removed:remove,changed:true}
}

/** Portable summary: disclose only aggregate counts (no book/chapter dates or notes). */
export function formatReadingSummary(stats,year,lang='ko',month=null){
  const ko=lang==='ko'
  const chapterUnit=ko?'장':' အခန်း',dayUnit=ko?'일':' ရက်',bookUnit=ko?'권':' အုပ်'
  const number=n=>Number(n).toLocaleString('en-US')
  const range=Number.isInteger(month)&&month>=1&&month<=12?stats.months[month-1]:null
  const title=ko?year+'년 '+(range?month+'월 ':'')+'성경 통독 현황':year+' ခုနှစ် '+(range?month+' လ ':'')+'သမ္မာကျမ်းစာ ဖတ်ရှုမှု'
  const lines=[title]
  if(range){
    lines.push((ko?'읽은 장: ':'ဖတ်ပြီးသော အခန်း: ')+number(range.chapters)+chapterUnit,(ko?'읽은 날: ':'ဖတ်ခဲ့သောရက်: ')+number(range.days)+dayUnit)
  }else{
    const total=stats.old.total+stats.newer.total
    lines.push((ko?'전체: ':'စုစုပေါင်း: ')+number(stats.completed)+' / '+number(total)+chapterUnit+' ('+(stats.completed*100/total).toFixed(1)+'%)',
      (ko?'구약: ':'ဓမ္မဟောင်း: ')+number(stats.old.chapters)+' / '+number(stats.old.total)+chapterUnit,
      (ko?'신약: ':'ဓမ္မသစ်: ')+number(stats.newer.chapters)+' / '+number(stats.newer.total)+chapterUnit,
      (ko?'완독한 성경: ':'အဆုံးထိ ဖတ်ပြီးသော ကျမ်းစာအုပ်: ')+number(stats.old.finished+stats.newer.finished)+' / '+number(stats.old.books+stats.newer.books)+bookUnit,
      (ko?'읽은 날: ':'ဖတ်ခဲ့သောရက်: ')+number(stats.days)+dayUnit,
      (ko?'최장 연속 통독: ':'ဆက်တိုက်ဖတ်ခဲ့သည့် အများဆုံးရက်: ')+number(stats.longest)+dayUnit)
    if(stats.undated)lines.push(ko?'※ 날짜 미상 '+number(stats.undated)+'장은 읽은 날 및 연속 통독일에서 제외':'※ ရက်စွဲမသိသော '+number(stats.undated)+' အခန်းကို ရက်အလိုက် စာရင်းတွင် မထည့်တွက်ပါ။')
  }
  lines.push('','Kyansar Bible','https://myanmar-bible-app.vercel.app/')
  return {title,text:lines.join('\n')}
}
