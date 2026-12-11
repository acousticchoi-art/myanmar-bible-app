import { useEffect, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Search, Grid2X2 } from 'lucide-react'
import './worship.css'

function translations(ko) {
const labels = ko ? {
  title: '찬송가·교독문', return: '성경으로', hymns: '찬송가', readings: '교독문',
  hymnNumber: '찬송가 번호', readingPage: '교독문 쪽수', open: '열기',
  previous: '이전 이미지', next: '다음 이미지', zoom: '이미지 확대',

  unavailable: '목록을 불러오지 못했습니다. 연결을 확인한 뒤 다시 열어 주세요.',
  noNumber: '이 번호의 스캔이 없습니다.', loading: '불러오는 중…',
  imageError: '이미지를 열지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.',
  extra: '추가 이미지', page: '페이지', sample: '예: 1',
} : {
  title: 'ဝတ်ပြုကိုးကွယ်ခြင်း', return: 'ကျမ်းစာသို့', hymns: 'ဓမ္မသီချင်း', readings: 'အပြန်အလှန်ဖတ်ရန်',
  hymnNumber: 'သီချင်းနံပါတ်', readingPage: 'စာအုပ်စာမျက်နှာ', open: 'ဖွင့်ရန်',
  previous: 'ရှေ့ပုံ', next: 'နောက်ပုံ', zoom: 'ပုံကို ချဲ့ရန်',

  unavailable: 'စာရင်းဖွင့်၍မရပါ။ အင်တာနက်ကို စစ်ပြီး ပြန်ဖွင့်ပါ။',
  noNumber: 'ဤနံပါတ်အတွက် ပုံမရှိပါ။', loading: 'ဖွင့်နေသည်…',
  imageError: 'ပုံဖွင့်၍မရပါ။ အင်တာနက်ကို စစ်ပြီး ထပ်ကြိုးစားပါ။',
  extra: 'ထပ်ဆောင်းပုံ', page: 'စာမျက်နှာ', sample: 'ဥပမာ ၁',
}


  return labels
}

async function load(path, signal) {
  const response=await fetch('/worship/'+path,{signal,cache:'no-store'})
  if(!response.ok) throw Error('Unavailable')
  return response
}

function Scan({item, label, t, zoom}) {
  const [url,setUrl]=useState('')
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
    const controller=new AbortController()
    let objectUrl
    load(item.url,controller.signal).then(res=>res.blob()).then(blob=>{
      if(controller.signal.aborted)return
      if(!blob.type.startsWith('image/'))throw Error('Image unavailable')
      objectUrl=URL.createObjectURL(blob)
      setUrl(objectUrl)
    }).catch(()=>{if(!controller.signal.aborted)setFailed(true)})
    return ()=>{
      controller.abort()
      if(objectUrl)URL.revokeObjectURL(objectUrl)
    }
  },[item.url])
  if(failed||!url)return <p role="status">{failed?t.imageError:t.loading}</p>
  return <div className="w-scan"><img src={url} alt={label} style={{width:zoom?'180%':'100%'}} onError={()=>setFailed(true)}/></div>
}

export default function Worship({lang,onReturn}) {
  const ko=lang==='ko'
  const t=translations(ko)
  const [catalog,setCatalog]=useState(null)
  const [section,setSection]=useState('hymns')
  const [value,setValue]=useState('')
  const [index,setIndex]=useState(-1)
  const [zoom,setZoom]=useState(false)
  const [attempt,retry]=useState(0)
  const [imageAttempt,retryImage]=useState(0)
  const format=new Intl.NumberFormat(lang,{useGrouping:false})
  const list=catalog?.[section]||[]
  const current=list[index]
  const hymns=section==='hymns'
  const prompt=hymns?t.hymnNumber:t.readingPage
  const label=current && ((hymns?t.hymns:t.readings)+' '+format.format(current.number)+(ko?(hymns?'장':'쪽'):'')+(current.additional?' · '+t.extra:''))
  useEffect(()=>{
    const controller=new AbortController()
    load('catalog.json',controller.signal).then(res=>res.json()).then(data=>{
      if(!controller.signal.aborted)setCatalog(data)
    }).catch(()=>{if(!controller.signal.aborted)setCatalog(false)})
    return ()=>controller.abort()
  },[attempt])
  function choose(i){
    setIndex(i)
    setZoom(false)
    setValue(list[i]?format.format(list[i].number):'')
    window.scrollTo({top:0,behavior:'instant'})
  }
  function submit(event){
    event.preventDefault()
    const digits=value.trim().replace(/[၀-၉]/g,d=>String(d.charCodeAt(0)-0x1040))
    const i=/^[0-9]+$/.test(digits)?list.findIndex(item=>item.number===Number(digits)):-1
    if(i<0){setIndex(-2);return}
    event.currentTarget.querySelector('input').blur()
    if(i===index)retryImage(n=>n+1)
    choose(i)
  }
  return <section className="reader worship">
    <div className="menu-page-heading">
      <div><span className="menu-eyebrow">{ko?'예배':'ဝတ်ပြုကိုးကွယ်ခြင်း'}</span><h1>{t[section]}</h1></div>
      <button className="menu-return-button" onClick={onReturn}><BookOpen size={17}/>{t.return}</button>
    </div>
    <div className="w-switch">{['hymns','readings'].map(key=>
      <button key={key} aria-pressed={section===key} onClick={()=>{if(key!==section){setSection(key);choose(-1)}}}>{t[key]}</button>
    )}</div>
    <form onSubmit={submit} className="w-find">
      <label><Search size={18}/><input inputMode="numeric" maxLength={4} autoComplete="off" aria-label={prompt} placeholder={prompt} value={value} onChange={e=>setValue(e.target.value)}/></label>
      <button disabled={!list.length||!value.trim()}>{t.open}</button>
    </form>
    {catalog===null?<p role="status">{t.loading}</p>:catalog===false?<div role="alert">{t.unavailable} <button className="menu-return-button" onClick={()=>{setCatalog(null);retry(n=>n+1)}}>{ko?'다시 시도':'ထပ်ကြိုးစားရန်'}</button></div>:current?
      <>
        <div className="w-tools">
          <button aria-label={ko?'번호 목록':'စာရင်း'} onClick={()=>choose(-1)}><Grid2X2 size={18}/></button>
          <button aria-label={t.previous} disabled={!index} onClick={()=>choose(index-1)}><ChevronLeft size={20}/></button>
          <strong aria-live="polite">{label}</strong>
          <button aria-label={t.next} disabled={index===list.length-1} onClick={()=>choose(index+1)}><ChevronRight size={20}/></button>
          <button aria-label={t.zoom} aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>{zoom?<ZoomOut size={19}/>:<ZoomIn size={19}/>}</button>
        </div>
        <Scan key={current.url+imageAttempt} item={current} label={label} zoom={zoom} t={t}/>
      </>:<>
        {index===-2&&<p role="alert">{t.noNumber}</p>}
        <div className="w-grid" aria-label={prompt}>{list.map((item,i)=>item.additional?null:
          <button key={item.url} onClick={()=>choose(i)}>{format.format(item.number)}</button>
        )}</div>
      </>}
  </section>
}


