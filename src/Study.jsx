import {useState} from 'react'
import {books} from './data/bookMetadata.js'
import {overview,topics,pairs} from './data/study.js'
const lookup=Object.fromEntries(books.map(b=>[b.code,b]))
export default function Study({ko,name,book,chapter,go}){
 const t=(k,m)=>ko?k:m
 const [code,pick]=useState(book.code),[topic,change]=useState(0),[mode,set]=useState('book')
 const current=lookup[code]
 function link(id){
   const b=lookup[id.slice(0,3)]
   const [n,v]=id.slice(3).split(':').map(Number)
   return <button key={id} onClick={()=>go(b,n,v)}>{name(b)} {n}:{v}</button>
 }
 const here=r=>r.slice(0,2).some(id=>id.startsWith(book.code+chapter+':'))
 const list=pairs.filter(x=>mode!=='quote'||x[2]==='1').sort((a,b)=>Number(here(b))-Number(here(a)))
 return <section className="ky-tools">
 <div className="ky-wrap">{[['book','66권 개요','ကျမ်း ၆၆ အုပ်'],['related','관련 구절','ဆက်စပ်ကျမ်းပိုဒ်'],['quote','구약 인용','ဓမ္မဟောင်း ကိုးကားချက်'],['topic','주제별','အကြောင်းအရာ']].map(([id,k,m])=><button key={id} aria-pressed={mode===id} onClick={()=>set(id)}>{t(k,m)}</button>)}</div>
 {mode==='book'?<>
   <select aria-label={t('성경 선택','ကျမ်းစာအုပ် ရွေးရန်')} value={code} onChange={e=>pick(e.target.value)}>{books.map(b=><option key={b.code} value={b.code}>{name(b)}</option>)}</select>
   <strong>{name(current)} · {current.chapters}{t('장',' ခန်း')}</strong>
   <p>{overview[books.indexOf(current)][ko?0:1]}</p>
   <button onClick={()=>go(current,1,1)}>{t('첫 장 읽기','ပထမအခန်းကို ဖတ်ရန်')}</button>
 </>:mode==='topic'?<>
   <select aria-label={t('주제','အကြောင်းအရာ')} value={topic} onChange={e=>change(+e.target.value)}>{topics.map((row,i)=><option key={i} value={i}>{row[ko?0:1]}</option>)}</select>
   <div className="ky-wrap">{topics[topic][2].split(' ').map(link)}</div>
 </>:<>
   <small>{name(book)} {chapter} · {list.filter(here).length} {t('개 연결 · 전체 목록','ခု ဆက်စပ်သည် · စာရင်းအပြည့်')}</small>
   {list.map(([a,b,q])=><div key={a+b} className="ky-wrap">{link(a)}<small>{q==='1'?t('인용 →','ကိုးကား →'):'↔'}</small>{link(b)}</div>)}
 </>}</section>
}
