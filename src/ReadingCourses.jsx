import {useState,useEffect,useMemo} from 'react'
import {folderKey,courseKey,readExtra,courseProgress,validCourse,datePlus} from './data/readerTools.js'
export function Years({annual,years,ko,mc,total}){
  return <details className="ky-tools"><summary>{ko?'연도별 통독 비교':'နှစ်အလိုက် နှိုင်းယှဉ်ရန်'}</summary>
    <table><thead><tr><th>{ko?'연도':'နှစ်'}</th><th>{ko?'읽은 장':'ဖတ်ပြီး'}</th><th>%</th><th>{ko?'맥체인 본문':'မက်ချိန်း'}</th></tr></thead>
    <tbody>{years.map(y=>{const n=Object.keys(annual[y]||{}).length
      return <tr key={y}><td>{y}</td><td>{n}/{total}</td><td>{(100*n/total).toFixed(1)}</td><td>{Object.keys(mc[y]||{}).length}</td></tr>})}</tbody></table>
  </details>
}
export function Course({ko,today,annual,onNavigate,name}){
  const [course,set]=useState(()=>{try{return readExtra(courseKey)}catch{return null}})
  const [start,date]=useState(course?.start||today)
  const [days,duration]=useState(course?.days||365)
  const [error,fail]=useState(false)
  const [limit,more]=useState(20)
  const p=course&&courseProgress(course,annual,today)
  function save(next){
    try{
      if(next&&!validCourse(next))throw Error()
      if(next)localStorage.setItem(courseKey,JSON.stringify(next))
      else localStorage.removeItem(courseKey)
      set(next);fail(false);more(20)
    }catch{fail(true)}
  }
  const buttons=rows=><div className="ky-wrap">{rows.map(x=><button key={x.key} onClick={()=>onNavigate(x.book,x.n,1)}>{name(x.book)} {x.n}</button>)}</div>
  return <section className="ky-tools">
    <details><summary>{ko?'기간별 통독 계획':'ရက်အလိုက် ဖတ်ရှုမည့်အစီအစဉ်'} · {course?daysLabel(course.days):'90 / 180 / 365'}</summary>
      <p>{ko?'창세기부터 요한계시록까지 시작일 이후 읽은 장을 집계해요. 연도별 기록과 별도로 계산합니다.':'ကမ္ဘာဦးမှ ဗျာဒိတ်အထိ စတင်ရက်မှစ၍ ဖတ်ပြီးသော အခန်းများကို နှစ်အလိုက်မှတ်တမ်းနှင့် သီးခြားတွက်ပါသည်။'}</p>
      <div className="ky-wrap"><label>{ko?'시작일':'စတင်ရက်'} <input type="date" min="2000-01-01" max={today} value={start} onChange={e=>date(e.target.value)}/></label>
      <select aria-label={ko?'통독 기간':'ဖတ်မည့်ရက်'} value={days} onChange={e=>duration(+e.target.value)}>{[90,180,365].map(d=><option key={d} value={d}>{daysLabel(d)}</option>)}</select>
      <button disabled={!validCourse({start,days})||start>today} onClick={()=>save({start,days})}>{ko?'계획 적용':'သတ်မှတ်ရန်'}</button>
      {course&&<button onClick={()=>save(null)}>{ko?'계획만 해제':'အစီအစဉ် ပိတ်ရန်'}</button>}</div>
      {error&&<p role="alert">{ko?'저장 실패':'သိမ်း၍မရပါ'}</p>}
    </details>
    {p&&<><p>{course.start} → {p.end} · {p.count}/{p.total}</p>
    <progress max={p.total} value={p.count}/>
    <p>{!p.next?(ko?'완독':'ဖတ်ပြီးပါပြီ'):(ko?'현재 속도 기준 완독 예상일 ':'လက်ရှိနှုန်းဖြင့် ပြီးမည့်ရက် ')+(p.estimate||'—')}</p>
    <strong>{ko?'오늘 남은 분량':'ယနေ့ ဖတ်ရန်ကျန်'} · {p.todayList.length}</strong>{buttons(p.todayList)}
    {p.arrears.length>0&&<details><summary>{ko?'어제까지 놓친 분량':'မနေ့အထိ ဖတ်ရန်ကျန်'} · {p.arrears.length}</summary>{buttons(p.arrears.slice(0,limit))}
    {limit<p.arrears.length&&<button onClick={()=>more(limit+30)}>{ko?'더 보기':'ထပ်ကြည့်ရန်'}</button>}</details>}
    {p.next&&!p.todayList.length&&!p.arrears.length&&buttons([p.next])}</>}
  </section>
  function daysLabel(n){return n+(ko?'일':' ရက်')}
}
export function Missed({today,records,day,choose,ko}){
  const items=useMemo(()=>{
  const result=[]
  for(let d=today.slice(0,4)+'-01-01';d<=today;d=datePlus(d,1)){
    const n=day(d).filter((_,i)=>!Object.prototype.hasOwnProperty.call(records,d.slice(5)+':'+i)).length
    if(n)result.push([d,n])
  }
  return result
  },[records,today,day])
  const [limit,more]=useState(12)
  return <details className="ky-tools"><summary>{ko?'오늘까지 남은 맥체인 본문':'ယနေ့အထိ ဖတ်ရန်ကျန်'} · {items.reduce((n,r)=>n+r[1],0)}</summary>
    <div className="ky-wrap">{items.slice().reverse().slice(0,limit).map(([d,n])=><button key={d} onClick={e=>{choose(d);e.currentTarget.closest('details').open=false}}>{d.slice(5)} · {n}</button>)}</div>
    {items.length>limit&&<button onClick={()=>more(limit+30)}>{ko?'더 보기':'ထပ်ကြည့်ရန်'}</button>}
  </details>
}

export function OfflineReview({ko,saved,checking,ready}){
  const [status,report]=useState(null)
  useEffect(()=>{
    let live=true
    async function inspect(){
      try{
        const folders=readExtra(folderKey)
        const passages=folders.flatMap(f=>f.items)
        const cache=await caches.open('kyanza-saved-worship-v1')
        const keys=await cache.keys()
        const catalog=keys.some(r=>r.url.endsWith('/compact/catalog.json'))
        if(live)report({passages,catalog,scores:keys.filter(r=>!r.url.endsWith('.json')).length})
      }catch{if(live)report(false)}
    }
    inspect()
    return ()=>{live=false}
  },[])
  const t=(a,b)=>ko?a:b
  const missing=status?[...new Set(status.passages.map(x=>x.code).filter(code=>!saved.ko?.has(code)||!saved.my?.has(code)))]:[]
  return <details className="ky-tools">
    <summary>{t('오프라인 사용 점검','အင်တာနက်မရှိဘဲ သုံးနိုင်မနိုင် စစ်ဆေးရန်')}</summary>
    <p>{t('앱 · 메모 · 통독표 · 말씀 카드 도구','အက်ပ်၊ မှတ်စု၊ ဖတ်ရှုမှု၊ ကျမ်းပိုဒ်ပုံ')} · {ready?'✓':'—'}</p>
    <p>{t('말씀 카드와 검색은 저장한 역본과 책에 한해 사용할 수 있어요.','ပုံဖန်တီးရန်နှင့် ရှာရန် သိမ်းထားသည့် ကျမ်းများကိုသာ သုံးနိုင်ပါသည်။')}</p>
    {status===false?<p>{t('저장소 확인 실패','မှတ်တမ်းကို စစ်ဆေး၍မရပါ')}</p>:!status?'…':<>
      <p>{t('설교에 필요한 역본이 빠진 책','တရားဟောရန် ဘာသာပြန်ကျမ်းနှစ်မျိုး မစုံသေးသော ကျမ်းစာအုပ်များ')} · {checking?'…':missing.join(', ')||'0'}</p>
      <p>{t('찬송가 목록','သီချင်းစာရင်း')} {status.catalog?'✓':'—'} · {t('저장 악보 파일','သိမ်းထားသော သီချင်းဖိုင်')} {status.scores}</p>
    </>}
  </details>
}
