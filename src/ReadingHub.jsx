import {useEffect,useState,useMemo} from 'react'
import {frequent,missingDays,remindAt,reminderDue} from './data/release.js'
import {courseKey,readExtra,courseProgress,datePlus} from './data/readerTools.js'
import {currentReadingGoal} from './data/readingProgress.js'
import {mcheyneDay} from './data/mcheyne.js'
import {books} from './data/bookMetadata.js'

export function QuickBooks({ko,history,name,go}){
  const rows=frequent(history).map(x=>({...x,b:books.find(b=>b.code===x.book)})).filter(x=>x.b&&x.chapter>=1&&x.chapter<=x.b.chapters)
  if(!rows.length)return null
  return <div className="ky-quick"><small>{ko?'자주 읽는 성경':'မကြာခဏ ဖတ်သောကျမ်းများ'}</small>
    {rows.map(x=><button key={x.book} onClick={()=>go(x.b,x.chapter,1)}>{name(x.b)} {x.chapter}</button>)}</div>
}

export function Today({ko,annual,today,goal,order,progress,go,openDay,name}){
  const year=today.slice(0,4),mc=order==='mcheyne'
  const missed=useMemo(()=>mc?missingDays(today,progress[year]||{},mcheyneDay,datePlus):[],[mc,progress,year,today])
  const todayRow=missed.find(r=>r[0]===today)
  const backlog=missed.filter(r=>r[0]<today)
  const daily=mc?null:currentReadingGoal(annual[year]||{},today,goal,order)
  let plan
  try{const course=readExtra(courseKey);if(course)plan=courseProgress(course,annual,today)}catch{}
  function mcButton(row,label){
    if(!row)return null
    const [date,,slot]=row,part=mcheyneDay(date)[slot],start=part.starts[0]
    return <button onClick={()=>openDay(part.book,start.chapter,start.verse,date,slot)}>{label} · {name(part.book)} {start.chapter}</button>
  }
  const jump=(x,label)=>x&&<button onClick={()=>go(x.book,x.n||x.start,1)}>{label} · {name(x.book)} {x.n||x.start}</button>
  const next=ko?'이어 읽기':'ဆက်ဖတ်ရန်',late=ko?'어제까지 밀린 분량':'မနေ့အထိ ဖတ်ရန်ကျန်'
  return <section className="ky-summary">
    <strong>{ko?'오늘 남은 분량':'ယနေ့ ဖတ်ရန်ကျန်'} · {mc?(todayRow?.[1]||0)+(ko?'본문':' ပိုဒ်'):(daily.next?daily.remaining:0)+(ko?'장':' အခန်း')}</strong>
    {mc?<>{mcButton(todayRow,next)}{backlog.length>0&&mcButton(backlog[0],late+' '+backlog.reduce((n,r)=>n+r[1],0)+(ko?'본문':' ပိုဒ်'))}</>:daily.remaining>0?jump(daily.next,next):null}
    {plan&&<details><summary>{ko?'기간별 통독':'ရက်အလိုက် ဖတ်ရှုခြင်း'} · {ko?'오늘 ':'ယနေ့ '}{plan.todayList.length} · {late} {plan.arrears.length}</summary>
      {jump(plan.todayList[0],next)}{jump(plan.arrears[0],late)}</details>}
  </section>
}

export function StorageNotice({ko,personal,backup}){
  const [due,show]=useState(false),[low,warn]=useState(false)
  useEffect(()=>{
    let active=true
    try{if(personal)show(reminderDue(localStorage))}catch{warn(true)}
    navigator.storage?.estimate?.().then(({quota,usage})=>{
      if(active&&quota>0&&quota-usage<Math.min(52428800,quota*.1))warn(true)
    }).catch(()=>{})
    return ()=>{active=false}
  },[personal])
  if(!due&&!low)return null
  return <aside className="ky-summary" role="status">
    {low&&<span>{ko?'저장 공간이 부족하거나 저장소에 접근할 수 없습니다. 먼저 기록을 백업하고 기기 공간과 브라우저 설정을 확인하세요.':'မှတ်တမ်းများကို အရန်သိမ်းပြီး စက်တွင် နေရာလွတ်နှင့် ဘရောက်ဇာ ဆက်တင်များကို စစ်ဆေးပါ။'}</span>}
    {due&&<span>{ko?'이 기기에 저장된 기록을 파일로 백업해 두세요.':'ဤစက်ရှိ မှတ်တမ်းများကို ဖိုင်အဖြစ် အရန်သိမ်းပါ။'}</span>}
    <div className="ky-quick"><button onClick={backup}>{ko?'기록 백업':'အရန်သိမ်းရန်'}</button>
    {due&&<button onClick={()=>{try{remindAt(localStorage,7)}catch{}show(false)}}>{ko?'7일 뒤 알림':'၇ ရက်အကြာ သတိပေးရန်'}</button>}</div>
  </aside>
}
