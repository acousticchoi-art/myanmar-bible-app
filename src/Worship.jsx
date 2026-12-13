import { useEffect, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Search, Grid2X2 } from 'lucide-react'
import './worship.css'

function translations(ko) {
const labels = ko ? {
  title: '찬송가·교독문', return: '성경으로', hymns: '미얀마 찬송가', korean: '한국 찬송가', readings: '교독문',
  hymnNumber: '번호 또는 제목', readingPage: '쪽수 또는 성경 본문', open: '열기',
  previous: '이전 이미지', next: '다음 이미지', zoom: '이미지 확대',

  unavailable: '목록을 불러오지 못했습니다. 연결을 확인한 뒤 다시 열어 주세요.',
  noNumber: '이 번호의 스캔이 없습니다.', loading: '불러오는 중…',
  imageError: '이미지를 열지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.',
  extra: '추가 이미지', page: '페이지', sample: '예: 1',
} : {
  title: 'ဝတ်ပြုကိုးကွယ်ခြင်း', return: 'ကျမ်းစာသို့', hymns: 'မြန်မာဓမ္မသီချင်း', korean: 'ကိုရီးယားဓမ္မသီချင်း', readings: 'အပြန်အလှန်ဖတ်ရန်',
  hymnNumber: 'နံပါတ် သို့မဟုတ် ခေါင်းစဉ်', readingPage: 'စာမျက်နှာ သို့မဟုတ် ကျမ်းပိုဒ်', open: 'ဖွင့်ရန်',
  previous: 'ရှေ့ပုံ', next: 'နောက်ပုံ', zoom: 'ပုံကို ချဲ့ရန်',

  unavailable: 'စာရင်းဖွင့်၍မရပါ။ အင်တာနက်ကို စစ်ပြီး ပြန်ဖွင့်ပါ။',
  noNumber: 'ဤနံပါတ်အတွက် ပုံမရှိပါ။', loading: 'ဖွင့်နေသည်…',
  imageError: 'ပုံဖွင့်၍မရပါ။ အင်တာနက်ကို စစ်ပြီး ထပ်ကြိုးစားပါ။',
  extra: 'ထပ်ဆောင်းပုံ', page: 'စာမျက်နှာ', sample: 'ဥပမာ ၁',
}


  return labels
}

async function load(path, signal, cache='no-store') {
  const response=await fetch('/worship/'+path,{signal,cache})
  if(!response.ok) throw Error('Unavailable')
  return response
}

function Scan({item, label, t, zoom, encoded=false}) {
  const [url,setUrl]=useState('')
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
    const controller=new AbortController()
    let objectUrl
    const image=load(item.url,controller.signal,encoded?'default':'no-store').then(async res=>{
      if(!encoded)return res.blob()
      const {image}=await res.json()
      if(typeof image!=='string'||!image.startsWith('iVBORw0KGgo'))throw Error('Invalid score')
      return new Blob([Uint8Array.from(atob(image),char=>char.charCodeAt(0))],{type:'image/png'})
    })
    image.then(blob=>{
      if(controller.signal.aborted)return
      if(!blob.type.startsWith('image/'))throw Error('Image unavailable')
      objectUrl=URL.createObjectURL(blob)
      setUrl(objectUrl)
    }).catch(()=>{if(!controller.signal.aborted)setFailed(true)})
    return ()=>{
      controller.abort()
      if(objectUrl)URL.revokeObjectURL(objectUrl)
    }
  },[item.url,encoded])
  if(failed||!url)return <p role="status">{failed?t.imageError:t.loading}</p>
  return <div className="w-scan"><img src={url} alt={label} style={{width:zoom?'180%':'100%'}} onError={()=>setFailed(true)}/></div>
}

function normalizeTitle(value) {
  return String(value).normalize('NFKC').toLowerCase()
    .replace(/[၀-၉]/g, digit=>String(digit.charCodeAt(0)-0x1040))
    .replace(/[^\p{L}\p{M}\p{N}]/gu,'')
}

function findItems(list,value,koreanCatalog=false) {
  const query=normalizeTitle(value)
  if(!query)return []
  const native=query.match(/^(\d+)(?:장|쪽)?$/)
  const korean=query.match(/^(?:한국(?:새)?찬송가|새찬송가|한국|새|kr)(\d+)장?$/)
  const legacy=query.match(/^(?:통일찬송가|통일|통|구찬송가|구|old)(\d+)장?$/)
  const results=[]
  list.forEach((item,i)=>{
    if(item.additional)return
    if(native){
      if(item.number===Number(native[1]))results.push(i)
      return
    }
    if(legacy){
      if((koreanCatalog?item.old:item.krOld)===Number(legacy[1]))results.push(i)
      return
    }
    if(korean){
      if((koreanCatalog?item.number:(item.kr||item.krCandidate)?.[0])===Number(korean[1]))results.push(i)
      return
    }
    const fields=item.entries?.flat()||[item.title,...(item.myAliases||[]),item.en,item.kr?.[1],item.krAlias,item.krCandidate?.[1]]
    if(fields.some(field=>{
      if(!field)return false
      const title=normalizeTitle(field)
      if(/\d$/.test(query))return title.replace(/[편장]$/,'')===query
      return title.includes(query)
    }))results.push(i)
  })
  return results
}

function Titles({item,ko}) {
  if(item.entries)return <span className="w-caption">{item.entries.map(([my,kr,en])=>
    <span key={en}>{ko?kr:my}</span>
  )}</span>
  return <span className="w-caption">
    <span lang="my">{item.title}</span>
    {item.en&&<small lang="en">{item.en}</small>}
    {item.kr&&<span className="w-korean" lang="ko">새찬송가 {item.kr[0]}장 · {item.kr[1]}{item.krOld&&<small style={{display:"block"}}>{ko?"악보 필기 기준":"လက်ရေးမှတ်ချက်အရ"} · 통일찬송가 {item.krOld}장{item.krAlias&&" · "+item.krAlias}</small>}</span>}
    {item.krCandidate&&<small>{ko?'영문 제목 기준 후보':'အင်္ဂလိပ်ခေါင်းစဉ်အရ ဖြစ်နိုင်သောသီချင်း'} · <span lang="ko">새찬송가 {item.krCandidate[0]}장 · {item.krCandidate[1]}</span></small>}
  </span>
}

function KoreanTitle({item}) {
  return <span className="w-caption" lang="ko">
    <span>{item.title}</span>
    {item.old&&<small>통일찬송가 {item.old}장</small>}
  </span>
}

function KoreanLinks({item,hymns,onOpen,ko,format}) {
  const matches=hymns.flatMap((hymn,i)=>!hymn.additional&&hymn.kr?.[0]===item.number?[{hymn,i}]:[])
  return <div className="w-korean-links">
    <a className="menu-return-button" href="https://www.hymnkorea.org/105" target="_blank" rel="noopener noreferrer">
      {ko?'한국찬송가공회 찬송가 듣기':'ကိုရီးယားဓမ္မသီချင်း နားထောင်ရန်'}<ChevronRight size={16}/>
    </a>
    {matches.map(({hymn,i})=><button key={hymn.url} type="button" className="menu-return-button" onClick={()=>onOpen(i)}>
      {ko?'미얀마 악보':'မြန်မာဓမ္မသီချင်း'} {format.format(hymn.number)}{ko?'장':''}<ChevronRight size={16}/>
    </button>)}
  </div>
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
  const [matchedOnly,setMatchedOnly]=useState(false)
  const [candidates,setCandidates]=useState(false)
  const matched=section==='hymns' && matchedOnly
  const source=catalog?.[section]||[]
  const field=candidates?'krCandidate':'kr'
  const list=matched ? source.filter(item=>item[field]).sort((a,b)=>a[field][0]-b[field][0]||a.number-b.number) : source
  const current=list[index]
  const koreanScore=current&&section==='korean'?{url:`korean-scores/${Math.floor((current.number-1)/12)}/${current.number}.json`}:null
  const hymns=section==='hymns'
  const koreanCatalog=section==='korean'
  const prompt=hymns||koreanCatalog?t.hymnNumber:t.readingPage
  const searching=!!value.trim()
  const results=searching?findItems(list,value,koreanCatalog):(matched||koreanCatalog)?list.flatMap((item,i)=>item.additional?[]:[i]):[]
  const label=current && (t[section]+' '+format.format(current.number)+(ko?(hymns||koreanCatalog?'장':'쪽'):'')+(current.additional?' · '+t.extra:''))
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
    if(i<0)setValue('')
    window.scrollTo({top:0,behavior:'instant'})
  }
  function openMyanmar(i) {
    setMatchedOnly(false)
    setCandidates(false)
    setSection('hymns')
    setValue('')
    choose(i)
  }

  function submit(event){
    event.preventDefault()
    event.currentTarget.querySelector('input').blur()
    if(results.length!==1){setIndex(-1);return}
    if(results[0]===index)retryImage(n=>n+1)
    choose(results[0])
  }
  return <section className="reader worship">
    <div className="menu-page-heading">
      <div><span className="menu-eyebrow">{ko?'예배':'ဝတ်ပြုကိုးကွယ်ခြင်း'}</span><h1>{t[section]}</h1></div>
      <button className="menu-return-button" onClick={onReturn}><BookOpen size={17}/>{t.return}</button>
    </div>
    <div className="w-switch">{['hymns','korean','readings'].map(key=>
      <button key={key} aria-pressed={section===key} onClick={()=>{if(key!==section){setSection(key);choose(-1)}}}>{t[key]}</button>
    )}</div>
    {hymns&&<div className="w-filter" role="group" aria-label={ko?'찬송가 목록':'သီချင်းစာရင်း'}>
      {[false,true].map(only=><button key={String(only)} type="button" aria-pressed={matched===only}
        onClick={()=>{if(matched!==only){setMatchedOnly(only);setCandidates(false);choose(-1)}}}>
        {only?(ko?'한국 찬송가 매칭':'ကိုရီးယားသီချင်းနှင့် တူသောအပုဒ်များ'):(ko?'전체':'အားလုံး')}
      </button>)}
    </div>}
    {matched&&!current&&<label className="w-hint" style={{display:'flex',alignItems:'center',gap:8,margin:'12px 0 0'}}>
      <input type="checkbox" checked={candidates} onChange={e=>{setCandidates(e.target.checked);choose(-1)}}/>
      {ko?'영문 제목으로 추정한 후보만 보기':'အင်္ဂလိပ်ခေါင်းစဉ်ဖြင့် ခန့်မှန်းထားသော သီချင်းများသာ ပြရန်'}
    </label>}
    <form onSubmit={submit} className="w-find">
      <label><Search size={18}/><input type="search" enterKeyHint="search" maxLength={128} autoComplete="off" aria-label={prompt} placeholder={prompt} value={value} onChange={e=>{setValue(e.target.value);setIndex(-1)}}/></label>
      <button disabled={!list.length||!value.trim()}>{results.length===1?t.open:ko?'검색':'ရှာရန်'}</button>
    </form>
    {catalog===null?<p role="status">{t.loading}</p>:catalog===false?<div role="alert">{t.unavailable} <button className="menu-return-button" onClick={()=>{setCatalog(null);retry(n=>n+1)}}>{ko?'다시 시도':'ထပ်ကြိုးစားရန်'}</button></div>:current?
      <>
        <div className="w-tools">
          <button aria-label={ko?'번호 목록':'စာရင်း'} onClick={()=>choose(-1)}><Grid2X2 size={18}/></button>
          <button aria-label={koreanCatalog?(ko?'이전 곡':'ရှေ့သီချင်း'):t.previous} disabled={!index} onClick={()=>choose(index-1)}><ChevronLeft size={20}/></button>
          <strong aria-live="polite">{label}</strong>
          <button aria-label={koreanCatalog?(ko?'다음 곡':'နောက်သီချင်း'):t.next} disabled={index===list.length-1} onClick={()=>choose(index+1)}><ChevronRight size={20}/></button>
          <button aria-label={t.zoom} aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>{zoom?<ZoomOut size={19}/>:<ZoomIn size={19}/>}</button>
        </div>
        <div className="w-summary">{koreanCatalog?<KoreanTitle item={current}/>:<Titles item={current} ko={ko}/>}
          {searching&&<button type="button" onClick={()=>setIndex(-1)}>{ko?'검색 결과로':'ရှာဖွေမှုရလဒ်များ'}</button>}
        </div>
        {koreanScore&&<KoreanLinks item={current} hymns={catalog.hymns} onOpen={openMyanmar} ko={ko} format={format}/>}
        <Scan key={(koreanScore||current).url+imageAttempt} item={koreanScore||current} label={koreanScore?`${label} ${current.title}`:label} zoom={zoom} t={t} encoded={!!koreanScore}/>
        {koreanScore&&<p className="w-score-credit">{ko?'악보·가사 제공 · 한국찬송가공회':'သံစဉ်နှင့် သီချင်းစာသား · 한국찬송가공회'}</p>}
      </>:(searching||matched||koreanCatalog)?<div className="w-results">
        {matched&&!searching&&<p className="w-hint">{ko?(candidates?'영문 제목이 비슷한 곡입니다. 곡조가 다를 수 있습니다.':'악보의 한글 필기 기준입니다. 검색 예시 475 · 새305 · 통405'):(candidates?'သံစဉ် ကွဲနိုင်ပါသည်။':'လက်ရေးမှတ်ချက်အရ စီထားသည်။ ၄၇၅ · KR305 · OLD405')}</p>}
        {koreanCatalog&&!searching&&<p className="w-hint">{ko?'새찬송가 1–645장 · 검색 예시 305, 나 같은 죄인, 통405':'ကိုရီးယားဓမ္မသီချင်း ၁–၆၄၅ · ၃၀၅၊ ခေါင်းစဉ် သို့မဟုတ် OLD405 ဖြင့် ရှာနိုင်သည်။'}</p>}
        <p role="status">{(matched||koreanCatalog)&&!searching?(ko?'총 '+results.length+'곡':format.format(results.length)+' ပုဒ်'):results.length?(ko?'검색 결과 '+results.length+'건':'ရလဒ် '+format.format(results.length)):(ko?'검색 결과가 없습니다.':'ရှာမတွေ့ပါ။')}</p>
        {results.map(i=><button key={list[i].url||list[i].number} onClick={()=>choose(i)}>
          <b>{matched&&<small>{ko?'미얀마':'မြန်မာ'}<br/></small>}{format.format(list[i].number)}{ko?(hymns||koreanCatalog?'장':'쪽'):''}</b>
          {koreanCatalog?<KoreanTitle item={list[i]}/>:<Titles item={list[i]} ko={ko}/>}<ChevronRight size={16}/>
        </button>)}
      </div>:<>
        <p className="w-hint">{hymns
          ? (ko?'미얀마어·영어·한국어 제목 또는 새찬송가 번호로 검색하세요. 예) 새305, 통405':'မြန်မာ၊ အင်္ဂလိပ်၊ ကိုရီးယား ခေါင်းစဉ်ဖြင့် ရှာနိုင်သည်။')
          : (ko?'예) 시편 23편, 요한복음, 성탄절':'ဥပမာ ဆာလံကျမ်း ၂၃၊ ရှင်ယောဟန်၊ Christmas')}</p>
        <div className="w-grid" aria-label={prompt}>{list.map((item,i)=>item.additional?null:
          <button key={item.url} onClick={()=>choose(i)}>{format.format(item.number)}</button>
        )}</div>
      </>}
  </section>
}


