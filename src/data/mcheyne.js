import { books } from './burmeseBible.js'
import { mcheyneSchedule } from './mcheyneSchedule.js'
import { readingDateKey, readingTimestamp, readingProgressKey, validTimestamp, hasReadingRecord } from './readingProgress.js'

export const mcheyneProgressKey='kyanza-mcheyne-progress-v1'
export const mcheynePortionTotal=365*4
const metadata=new Map(books.map(b=>[b.code,b]))
// Only the split chapters need an explicit terminal verse. Complete chapter
// references use an open upper bound, independent of translation formatting.
const chapterEnds={'LUK:1':80,'EXO:12':50,'ISA:9':21,'ISA:10':34,'PSA:78':72,'DEU:28':68,'PSA:119':176,'2CH:6':42}
function parsePortion(raw){
  const [code,reference]=raw.split(' ')
  const book=metadata.get(code)
  if(!book)throw Error('Invalid plan book')
  const segments=[],starts=[]
  for(const part of reference.split(',')){
    const [a,b]=part.split('-')
    const [start,from]=a.split(':').map(Number)
    let end=start,last
    if(b){if(from&&!b.includes(':'))last=Number(b);else [end,last]=b.split(':').map(Number)}
    if(start<1||end<start||end>book.chapters)throw Error('Invalid plan chapter')
    starts.push({chapter:start,verse:from||1,part})
    for(let chapter=start;chapter<=end;chapter++){
      const key=code+':'+chapter
      segments.push({key,from:chapter===start?(from||1):1,to:chapter===end?(last??Infinity):Infinity})
    }
  }
  return {book,reference,segments,starts}
}
const parsed=Object.fromEntries(Object.entries(mcheyneSchedule).map(([day,refs])=>[day,refs.map(parsePortion)]))
export function mcheyneDay(date){return parsed[date.slice(5,10)]||[]}
export function normalizeMcheyneProgress(value,strict=false){
  const out={}
  const fail=()=>{if(strict)throw Error('Invalid Mcheyne record')}
  if(!value||typeof value!=='object'||Array.isArray(value)){fail();return out}
  for(const [year,records] of Object.entries(value)){
    if(!/^\d{4}$/.test(year)||Number(year)<1900||!records||typeof records!=='object'||Array.isArray(records)){fail();continue}
    const clean={}
    for(const [key,stamp] of Object.entries(records)){
      const match=key.match(/^(\d{2}-\d{2}):([0-3])$/)
      if(!match||!parsed[match[1]]||typeof stamp!=='string'||!validTimestamp(stamp,year)||stamp.slice(0,10)!==year+'-'+match[1]){fail();continue}
      clean[key]=stamp
    }
    if(Object.keys(clean).length)out[year]=clean
  }
  return out
}
export function loadMcheyneProgress(storage=localStorage){
  try{return normalizeMcheyneProgress(JSON.parse(storage.getItem(mcheyneProgressKey)||'{}'))}catch{return {}}
}
export function readStoredMcheyneProgress(storage){
  return normalizeMcheyneProgress(JSON.parse(storage.getItem(mcheyneProgressKey)??'{}'),true)
}
export function mergeMcheyneProgress(current,incoming){
  const out=normalizeMcheyneProgress(current||{})
  for(const [year,records] of Object.entries(normalizeMcheyneProgress(incoming||{}))){
    const target=out[year]||{}
    for(const [key,stamp] of Object.entries(records)){
      if(!target[key]||(stamp.length>10&&(target[key].length===10||stamp<target[key])))target[key]=stamp
    }
    out[year]=target
  }
  return out
}
function completionDateFor(segments,key){
  const needed=chapterEnds[key]??Infinity
  // A whole chapter or contiguous split portions are sufficient. Sort by date
  // to identify the earliest day on which the entire chapter was covered.
  const seen=[]
  for(const entry of segments.slice().sort((a,b)=>a.stamp.localeCompare(b.stamp))){
    seen.push(entry)
    let through=0
    for(const seg of seen.slice().sort((a,b)=>a.from-b.from)){
      if(seg.from>through+1)break
      through=Math.max(through,seg.to)
      if(through>=needed)return entry.stamp
    }
  }
  return null
}
export function toggleMcheynePortion(progress,annual,date,slot,now=new Date(),desired){
  const today=readingDateKey(now),year=today.slice(0,4),day=date.slice(5,10)
  const portion=parsed[day]?.[slot]
  if(!portion||!Number.isInteger(slot)||date.length!==10||!validTimestamp(date,year)||date>today)throw Error('Invalid plan date')
  const key=day+':'+slot,previous=progress[year]||{}
  const checked=hasReadingRecord(previous,key)
  if(typeof desired==='boolean'&&checked===desired)return {progress,annual}
  const records={...previous}
  if(checked){
    delete records[key]
    // The general chapter record may have been independently confirmed, or
    // read through another portion. Never delete it when unchecking the plan.
    return {progress:{...progress,[year]:records},annual}
  }
  records[key]=date===today?readingTimestamp(now):date
  const touched=new Set(portion.segments.map(s=>s.key)),coverage=new Map()
  for(const [id,stamp] of Object.entries(records)){
    const [scheduleDay,index]=id.split(':')
    for(const seg of parsed[scheduleDay]?.[Number(index)]?.segments||[]){
      if(!touched.has(seg.key))continue
      const list=coverage.get(seg.key)||[]
      list.push({...seg,stamp});coverage.set(seg.key,list)
    }
  }
  const annualYear={...(annual[year]||{})}
  for(const [chapter,list] of coverage){
    if(hasReadingRecord(annualYear,chapter))continue
    const stamp=completionDateFor(list,chapter)
    if(stamp)annualYear[chapter]=stamp
  }
  return {progress:{...progress,[year]:records},annual:{...annual,[year]:annualYear}}
}
export function saveMcheyneRecords(storage,{progress,annual}){
  const previous=storage.getItem(mcheyneProgressKey)
  storage.setItem(mcheyneProgressKey,JSON.stringify(progress))
  try{storage.setItem(readingProgressKey,JSON.stringify(annual))}
  catch(error){if(previous===null)storage.removeItem(mcheyneProgressKey);else storage.setItem(mcheyneProgressKey,previous);throw error}
}

export function mcheyneMonthStats(records,year,month){
  const numDays=new Date(year,month,0).getDate()
  const days=Array.from({length:numDays},(_,i)=>{
    const day=String(month).padStart(2,'0')+'-'+String(i+1).padStart(2,'0')
    const total=parsed[day]?.length||0
    let checked=0
    for(let slot=0;slot<total;slot++)if(hasReadingRecord(records,day+':'+slot))checked++
    return {date:year+'-'+day,day:i+1,checked,total}
  })
  return {days,firstWeekday:new Date(year,month-1,1).getDay(),completeDays:days.filter(d=>d.total&&d.checked===d.total).length,
    plannedDays:days.filter(d=>d.total).length,checked:days.reduce((n,d)=>n+d.checked,0),total:days.reduce((n,d)=>n+d.total,0)}
}
export function firstPendingMcheyneDate(records,year,today){
  for(const day of Object.keys(parsed).sort()){
    const date=year+'-'+day
    if(date>today)break
    if(parsed[day].some((_,slot)=>!hasReadingRecord(records,day+':'+slot)))return date
  }
  return null
}
export function nextMcheyneSlot(records,date,slot){
  const portions=mcheyneDay(date),day=date.slice(5,10)
  for(let offset=1;offset<portions.length;offset++){
    const candidate=(slot+offset)%portions.length
    if(!hasReadingRecord(records,day+':'+candidate))return candidate
  }
  return null
}
export function mcheyneReaderEnd(context,bookCode,chapter,today){
  if(!context||context.date>today||context.date.slice(0,4)!==today.slice(0,4))return null
  const portion=mcheyneDay(context.date)[context.slot]
  if(!portion||portion.book.code!==bookCode)return null
  const last=portion.segments.at(-1)
  if(last?.key!==bookCode+':'+chapter)return null
  return {portion,endVerse:last.to}
}
export function containsMcheyneVerse(number,target){
  if(!Number.isFinite(target))return false
  const [start,end=start]=String(number).split(/[-–]/).map(Number)
  return Number.isFinite(start)&&Number.isFinite(end)&&start<=target&&target<=end
}
