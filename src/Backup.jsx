import {remindAt} from './data/release.js'
import {readInk,clean} from './data/enhance.js'
import {folderKey,courseKey,validFolders,validCourse,readExtra,mergeExtras} from './data/readerTools.js'
import { useState } from 'react'
import { readingOrders } from './data/readingProgress.js'
import { makeBackup, mergeBackup, parseBackup, writeRecords } from './data/backup.js'
import { readReadingSnapshot, withReadingStorageLock } from './data/readingStorage.js'
import { readBookmarkRecords } from './data/bookmarks.js'

export default function Backup({ko,records,allNotes,apply}){
  const [incoming,setIncoming]=useState(null)
  const [message,setMessage]=useState('')
  const [restoring,setRestoring]=useState(false)
  function download(){
    try{
      const latest=readReadingSnapshot(localStorage)
      const backup=makeBackup(allNotes(),readBookmarkRecords(localStorage),records.highlights,latest.annual,latest.goal,latest.order,latest.progress)
      backup.extra={ink:readInk(),folders:readExtra(folderKey),course:readExtra(courseKey)}
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}))
      link.download='kyanza-'+new Date().toISOString().slice(0,10)+'.json'
      link.click()
      // This indicates an export request, not confirmed file delivery.
      try{remindAt(localStorage,30)}catch{}
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
      setMessage(ko?'다운로드한 파일을 안전한 곳에 보관하세요.':'ဖိုင်ကို လုံခြုံသောနေရာတွင် သိမ်းပါ။')
    }catch{setMessage(ko?'백업 파일을 만들지 못했습니다.':'အရန်ဖိုင် ဖန်တီး၍မရပါ။')}
  }
  async function choose(event){
    const file=event.target.files[0]
    if(!file)return
    event.target.value=''
    setIncoming(null);setMessage('')
    try{
      if(file.size>32*1024*1024)throw Error()
      const raw=await file.text()
      const incoming=parseBackup(raw)
      const extra=JSON.parse(raw).extra
      if(extra!==undefined){
        if(!validFolders(extra?.folders)||(extra.course!==null&&!validCourse(extra.course)))throw Error()
        incoming.extra=extra
      }
      setIncoming(incoming)
    }catch{setMessage(ko?'올바른 Kyanza 백업 파일을 선택하세요.':'မှန်ကန်သော Kyanza ဖိုင်ကို ရွေးပါ။')}
  }
  async function restore(){
    if(restoring||!incoming)return
    setRestoring(true)
    try{
      await withReadingStorageLock(()=>{
        const latest=readReadingSnapshot(localStorage)
        const next=mergeBackup({...records,bookmarks:readBookmarkRecords(localStorage),readingProgress:latest.annual,readingGoal:latest.goal,readingOrder:latest.order,mcheyneProgress:latest.progress},incoming,allNotes())
        if(incoming.extra)Object.assign(next,mergeExtras(localStorage,incoming.extra))
        const oldInk=readInk()
        next.ink={...clean(incoming.extra?.ink),...oldInk}
        for(const k of records.highlights)next.ink[k]=oldInk[k]||'yellow'
        writeRecords(localStorage,next)
        apply(next);setIncoming(null)
      })
      setMessage(ko?'기존 기록을 유지하고 복원했습니다.':'မူလမှတ်တမ်းများကို ထိန်းထားပြီး ပြန်လည်ထည့်သွင်းပြီးပါပြီ။')
    }catch{setMessage(ko?'복원하지 못했습니다. 저장 공간을 확인하세요.':'ပြန်လည်ထည့်၍မရပါ။ စက်တွင် နေရာလွတ် ရှိမရှိ စစ်ဆေးပါ။')}
    finally{setRestoring(false)}
  }
  return <div className="options-group backup-panel">
    <div className="options-group-heading">{ko?'개인 기록 백업':'မှတ်တမ်းများ အရန်သိမ်းရန်'}</div>
    <div style={{padding:14,display:'grid',gap:10,fontSize:13,lineHeight:1.7}}>
      <span>{ko?'메모, 북마크, 형광펜, 설교 폴더, 기간별 계획, 통독 기록, 읽기 방식 및 목표를 JSON 파일로 저장합니다. 파일은 암호화되지 않습니다.':'တရားဟောချက်၊ ဖတ်ရှုမည့်အစီအစဉ်၊ မှတ်စု၊ မှတ်သားချက်၊ အရောင်ခြယ်ထားသော ကျမ်းပိုဒ်၊ ဖတ်ရှုမှုမှတ်တမ်း၊ ကျမ်းစာဖတ်စဉ်နှင့် ရည်မှန်းချက်များကို စကားဝှက်မပါသော JSON ဖိုင်အဖြစ် သိမ်းပါမည်။'}</span>
      <button className="menu-return-button" disabled={restoring} onClick={download}>{ko?'백업 파일 저장':'အရန်ဖိုင်ကို သိမ်းရန်'}</button>
      <label>{ko?'복원할 파일 선택':'ပြန်လည်ထည့်သွင်းမည့် အရန်ဖိုင်ကို ရွေးရန်'}<input type="file" disabled={restoring} accept=".json,application/json" style={{display:'block',maxWidth:'100%',marginTop:6}} onChange={choose}/></label>
      {incoming&&<>
        {incoming.extra&&<span>{ko?'설교 폴더':'တရားဟောချက်'} {incoming.extra.folders.length} · {ko?'기존 기간별 계획 우선':'လက်ရှိအစီအစဉ်ကို ဦးစားပေးမည်'}</span>}
        <span>{ko?'메모':'မှတ်စု'} {incoming.notes.length} · {ko?'북마크':'မှတ်သားချက်'} {incoming.bookmarks.length} · {ko?'형광펜':'အရောင်ခြယ်'} {incoming.highlights.length} · {ko?'통독':'ဖတ်ရှုမှု'} {Object.values(incoming.readingProgress||{}).reduce((n,year)=>n+Object.keys(year).length,0)} {ko?'장':'အခန်း'}{incoming.readingGoal!==undefined&&<> · {ko?'하루 목표':'နေ့စဉ် ရည်မှန်းချက်'} {incoming.readingGoal}{ko?'장':' အခန်း'}</>}{incoming.readingOrder!==undefined&&<> · {readingOrders.find(o=>o.id===incoming.readingOrder)?.[ko?'ko':'my']}</>}{incoming.mcheyneProgress!==undefined&&<> · {ko?'맥체인':'မက်ချိန်း'} {Object.values(incoming.mcheyneProgress).reduce((n,year)=>n+Object.keys(year).length,0)} {ko?'본문':'ကျမ်းပိုဒ်'}</>}</span>
        <button className="menu-return-button" disabled={restoring} onClick={restore}>{ko?'기존 기록에 합치기':'မူလမှတ်တမ်းများနှင့် ပေါင်းရန်'}</button>
        <button className="menu-return-button" disabled={restoring} onClick={()=>setIncoming(null)}>{ko?'취소':'ပယ်ဖျက်ရန်'}</button>
      </>}
      {message&&<span role="status">{message}</span>}
    </div>
  </div>
}
