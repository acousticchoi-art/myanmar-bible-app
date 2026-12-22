import { isSaved, loadCatalog, readScore, savedPaths, saveScore, recentScores } from './data/savedWorship.js'
import { useEffect, useMemo, useState } from 'react'
import { Download, Check, Languages, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Search, Star, Grid2X2, List } from 'lucide-react'
import { findItems } from './data/worshipSearch.js'
import './worship.css'
import ResponsiveReadings from './ResponsiveReadings.jsx'

function translations(ko) {
const labels = ko ? {
  hymns: '미얀마 찬송가', korean: '한국 찬송가', readings: '교독문',
  hymnNumber: '번호 또는 제목', readingPage: '쪽수 또는 성경 본문', open: '열기',
  previous: '이전 이미지', next: '다음 이미지', zoom: '이미지 확대',

  unavailable: '목록을 불러오지 못했습니다. 연결을 확인한 뒤 다시 열어 주세요.',
  noNumber: '이 번호의 스캔이 없습니다.', loading: '불러오는 중…',
  imageError: '이미지를 열지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.',
  extra: '추가 이미지', page: '페이지', sample: '예: 1',
} : {
  hymns: 'မြန်မာဓမ္မသီချင်း', korean: 'ကိုရီးယားဓမ္မသီချင်း', readings: 'အပြန်အလှန်ဖတ်ရန်',
  hymnNumber: 'နံပါတ် သို့မဟုတ် ခေါင်းစဉ်', readingPage: 'စာမျက်နှာ သို့မဟုတ် ကျမ်းပိုဒ်', open: 'ဖွင့်ရန်',
  previous: 'ရှေ့ပုံ', next: 'နောက်ပုံ', zoom: 'ပုံကို ချဲ့ရန်',

  unavailable: 'စာရင်းဖွင့်၍မရပါ။ အင်တာနက်ကို စစ်ပြီး ပြန်ဖွင့်ပါ။',
  noNumber: 'ဤနံပါတ်အတွက် ပုံမရှိပါ။', loading: 'ဖွင့်နေသည်…',
  imageError: 'ပုံဖွင့်၍မရပါ။ အင်တာနက်ကို စစ်ပြီး ထပ်မံကြိုးစားပါ။',
  extra: 'ထပ်ဆောင်းပုံ', page: 'စာမျက်နှာ', sample: 'ဥပမာ ၁',
}


  return labels
}

function Scan({item, label, t, zoom, recent, saved, toggle, ko, children}) {
  const [saving,setSaving]=useState(false)
  const [saveError,setSaveError]=useState(false)
  const [ready,setReady]=useState(false)
  const [url,setUrl]=useState('')
  const [failed,setFailed]=useState(false)
  const [attempt,retry]=useState(0)
  const path=item.url
  useEffect(()=>{
    const controller=new AbortController()
    let objectUrl
    async function open(){
      const blob=recent.get(path) || await readScore(path,controller.signal)
      if(controller.signal.aborted)return
      if(!blob.type.startsWith('image/'))throw Error('Image unavailable')
      objectUrl=URL.createObjectURL(blob)
      recent.delete(path)
      recent.set(path,blob)
      if(recent.size>4)recent.delete(recent.keys().next().value)
      setUrl(objectUrl)
    }
    open().catch(()=>{if(!controller.signal.aborted)setFailed(true)})
    return ()=>{
      controller.abort()
      if(objectUrl)URL.revokeObjectURL(objectUrl)
    }
  },[path,recent,attempt])
  async function update(){
    setSaving(true);setSaveError(false)
    try{await toggle(item,saved?null:recent.get(path))}
    catch{setSaveError(true)}
    finally{setSaving(false)}
  }
  return <>
    <div className="w-actions">
      {children}
      <button type="button" className="save-score" disabled={!ready||saving||failed} aria-pressed={saved} onClick={update}>
        {saved?<Check size={16}/>:<Download size={16}/>}
        {saving?'…':saved?(ko?'저장 해제':'သိမ်းထားသည့်ဖိုင်ကို ဖယ်ရန်'):(ko?'오프라인 저장':'အော့ဖ်လိုင်း သိမ်းရန်')}
      </button>
    </div>
    {saveError&&<p role="alert">{ko?'저장 공간을 확인하고 다시 시도하세요.':'နေရာလွတ် စစ်ဆေးပြီး ထပ်မံကြိုးစားပါ။'}</p>}
    {failed?<div role="alert">
      <p>{navigator.onLine?t.imageError:ko?'저장되지 않은 페이지입니다. 온라인에서 열어 저장하세요.':'မသိမ်းရသေးပါ။ အင်တာနက်ချိတ်ဆက်ပြီး သိမ်းပါ။'}</p>
      <button className="menu-return-button" onClick={()=>{setFailed(false);setUrl('');retry(n=>n+1)}}>{ko?'다시 시도':'ထပ်မံကြိုးစားရန်'}</button>
    </div>:!url?<p role="status">{t.loading}</p>:<div className="w-scan"><img onLoad={()=>setReady(true)} src={url} alt={label} decoding="async" style={{width:zoom?'180%':'100%'}}
    onError={()=>{recent.delete(path);setFailed(true)}}/></div>}</>
}

function Titles({item,ko,compact=false}) {
  if(item.entries)return <span className="w-caption">{item.entries.map(([my,kr,en])=>
    <span key={en}>{ko?kr:my}</span>
  )}</span>
  return <span className="w-caption">
    <span lang="my">{item.title}</span>
    {item.en&&<small lang="en">{item.en}</small>}
    {item.kr&&<span className="w-korean" lang="ko">새찬송가 {item.kr[0]}장 · {item.kr[1]}{!compact&&item.krOld&&<small style={{display:"block"}}>{ko?"악보 필기 기준":"လက်ရေးမှတ်ချက်အရ"} · 통일찬송가 {item.krOld}장{item.krAlias&&" · "+item.krAlias}</small>}</span>}
    {!compact&&item.krCandidate&&<small>{ko?'영문 제목 기준 후보':'အင်္ဂလိပ်ခေါင်းစဉ်အရ ဖြစ်နိုင်သောသီချင်း'} · <span lang="ko">새찬송가 {item.krCandidate[0]}장 · {item.krCandidate[1]}</span></small>}
  </span>
}

function KoreanTitle({item}) {
  return <span className="w-caption" lang="ko">
    <span>{item.title}</span>
    {item.old&&<small>통일찬송가 {item.old}장</small>}
  </span>
}

function matchingMyanmar(hymns,item) {
  return hymns.flatMap((hymn,i)=>!hymn.additional&&hymn.kr?.[0]===item.number?[{hymn,i}]:[])
}

function KoreanLinks({item,hymns,onOpen,ko,format}) {
  const matches=matchingMyanmar(hymns,item)
  return <div className="w-korean-links">
    <a className="menu-return-button" href="https://www.hymnkorea.org/105" target="_blank" rel="noopener noreferrer">
      {ko?'한국찬송가공회 찬송가 듣기':'ကိုရီးယားဓမ္မသီချင်း နားထောင်ရန်'}<ChevronRight size={16}/>
    </a>
    {matches.map(({hymn,i})=><button key={hymn.url} type="button" className="menu-return-button" onClick={()=>onOpen(i)}>
      {ko?'미얀마 악보':'မြန်မာဓမ္မသီချင်း'} {format.format(hymn.number)}{ko?'장':''}<ChevronRight size={16}/>
    </button>)}
  </div>
}

const favoriteKey='kyanza-hymn-favorites-v1'
function readFavorites(){
  try {
    const ids=JSON.parse(localStorage.getItem(favoriteKey)||'[]')
    return new Set(Array.isArray(ids)?ids:[])
  } catch { return new Set() }
}

export default function Worship({lang,initialNumber}) {
  const ko=lang==='ko'
  const t=translations(ko)
  const [catalog,setCatalog]=useState(null)
  const [saved,setSaved]=useState(new Set())
  const [savedOnly,setSavedOnly]=useState(false)
  const [favorites,setFavorites]=useState(readFavorites)
  const [favoritesOnly,setFavoritesOnly]=useState(false)
  const [favoriteError,setFavoriteError]=useState(false)
  const favoriteLabel=ko?'즐겨찾기':'အကြိုက်ဆုံး'
  function toggleFavorite(item){
    const next=new Set(favorites)
    const id=section+':'+item.url
    if(!next.delete(id))next.add(id)
    try {
      localStorage.setItem(favoriteKey,JSON.stringify([...next]))
      setFavorites(next)
      setFavoriteError(false)
    } catch { setFavoriteError(true) }
  }
  async function toggle(item,blob){
    await saveScore(item.url,blob,catalog)
    setSaved(await savedPaths())
  }
  const [section,setSection]=useState(initialNumber?'korean':'hymns')
  const [value,setValue]=useState('')
  const [index,setIndex]=useState(-1)
  const [zoom,setZoom]=useState(false)
  const [attempt,retry]=useState(0)

  // Reuse the four most recent compressed scans even after leaving this tab.
  const recent=recentScores
  const format=useMemo(()=>new Intl.NumberFormat(lang,{useGrouping:false}),[lang])
  const [matchedOnly,setMatchedOnly]=useState(false)
  const [candidates,setCandidates]=useState(false)
  const matched=section==='hymns' && matchedOnly
  const source=catalog?.[section]||[]
  const field=candidates?'krCandidate':'kr'
  const list=useMemo(()=>matched
    ? source.filter(item=>item[field]).sort((a,b)=>a[field][0]-b[field][0]||a.number-b.number)
    : source,[source,matched,field])
  const current=list[index]
  const hymns=section==='hymns'
  const koreanCatalog=section==='korean'
  const hymnCatalog=hymns||koreanCatalog
  const prompt=hymnCatalog?t.hymnNumber:t.readingPage
  const searching=!!value.trim()
  const filtered=savedOnly||favoritesOnly
  const starred=item=>favorites.has(section+':'+item.url)
  const results=useMemo(()=>{
    if(filtered){
      const indices=searching?findItems(list,value,koreanCatalog):list.map((_,i)=>i)
      return indices.filter(i=>(!savedOnly||isSaved(saved,list[i]))&&(!favoritesOnly||starred(list[i])))
    }
    if(searching)return findItems(list,value,koreanCatalog)
    if(hymnCatalog)return list.flatMap((item,i)=>item.additional?[]:[i])
    return []
  },[list,value,searching,koreanCatalog,hymnCatalog,saved,savedOnly,filtered,favoritesOnly,favorites,section])
  const label=current && (t[section]+' '+format.format(current.number)+(ko?(hymnCatalog?'장':'쪽'):'')+(current.additional?' · '+t.extra:''))
  useEffect(()=>{
    const controller=new AbortController()
    savedPaths().then(paths=>{if(!controller.signal.aborted)setSaved(paths)})
    loadCatalog(controller.signal).then(data=>{
      if(!controller.signal.aborted){
        setCatalog(data)
        if(initialNumber){
          const n=data.korean?.findIndex(item=>Number(item.number)===initialNumber)??-1
          if(n>=0)setIndex(n)
          else setValue(String(initialNumber))
        }
      }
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
    setSection('hymns');setSavedOnly(false);setFavoritesOnly(false)
    setValue('')
    choose(i)
  }

  function submit(event){
    event.preventDefault()
    event.currentTarget.querySelector('input').blur()
    if(results.length===1)choose(results[0])
  }
  return <section className="reader worship">
    <div className="w-switch">{['hymns','korean','readings'].map(key=>
      <button key={key} aria-pressed={section===key} onClick={()=>{if(key!==section){setFavoritesOnly(false);setSavedOnly(false);setSection(key);choose(-1)}}}>{t[key]}</button>
    )}</div>
    {section==='readings'?<ResponsiveReadings lang={lang}/>:<>
    {!current&&<>
      <form onSubmit={submit} className="w-find">
        <label><Search size={19}/><input type="search" enterKeyHint="search" maxLength={128} autoComplete="off" aria-label={prompt} placeholder={prompt} value={value} onChange={e=>setValue(e.target.value)}/></label>
        {searching&&<button disabled={!list.length}>{results.length===1?t.open:ko?'검색':'ရှာရန်'}</button>}
      </form>
      <div className="w-filter" role="group" aria-label={ko?'목록 필터':'စစ်ထုတ်ရန်'}>
        {hymns&&<button type="button" aria-pressed={matched} onClick={()=>{setMatchedOnly(!matched);setCandidates(false)}}>
          <Languages size={16}/>{ko?'한국 찬송가 매칭':'ကိုရီးယားသီချင်းတွဲ'}
        </button>}
        {hymnCatalog&&<button type="button" aria-pressed={favoritesOnly} onClick={()=>setFavoritesOnly(!favoritesOnly)}>
          <Star size={15} fill={favoritesOnly?'currentColor':'none'}/>{favoriteLabel}
        </button>}
        <button type="button" aria-pressed={savedOnly} onClick={()=>setSavedOnly(!savedOnly)}>
          <Download size={15}/>{ko?'저장됨':'သိမ်းထားသည်'}
        </button>
      </div>
      {matched&&<label className="w-candidates">
        <input type="checkbox" checked={candidates} onChange={e=>setCandidates(e.target.checked)}/>
        {ko?'영문 제목으로 추정한 후보만 보기':'အင်္ဂလိပ်ခေါင်းစဉ်ဖြင့် ခန့်မှန်းထားသော သီချင်းများသာ ပြရန်'}
      </label>}
    </>}
    {catalog===null?<p role="status">{t.loading}</p>:catalog===false?<div role="alert">{t.unavailable} <button className="menu-return-button" onClick={()=>{setCatalog(null);retry(n=>n+1)}}>{ko?'다시 시도':'ထပ်မံကြိုးစားရန်'}</button></div>:current?
      <>
        <div className="w-tools">
          <button aria-label={ko?(hymnCatalog?'찬송가 목록':'번호 목록'):'စာရင်း'} onClick={()=>choose(-1)}>{hymnCatalog?<List size={19}/>:<Grid2X2 size={18}/>}</button>
          <button aria-label={koreanCatalog?(ko?'이전 곡':'ရှေ့သီချင်း'):t.previous} disabled={filtered?results.indexOf(index)<=0:!index} onClick={()=>choose(filtered?results[results.indexOf(index)-1]:index-1)}><ChevronLeft size={20}/></button>
          <strong aria-live="polite">{label}</strong>
          <button aria-label={koreanCatalog?(ko?'다음 곡':'နောက်သီချင်း'):t.next} disabled={filtered?results.indexOf(index)<0||results[results.length-1]===index:index===list.length-1} onClick={()=>choose(filtered?results[results.indexOf(index)+1]:index+1)}><ChevronRight size={20}/></button>
          <button aria-label={t.zoom} aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>{zoom?<ZoomOut size={19}/>:<ZoomIn size={19}/>}</button>
        </div>
        <div className="w-summary">{koreanCatalog?<KoreanTitle item={current}/>:<Titles item={current} ko={ko}/>}
          {favoriteError&&<p role="alert">{ko?'즐겨찾기를 저장하지 못했습니다.':'အကြိုက်ဆုံးစာရင်းကို မသိမ်းနိုင်ပါ။'}</p>}
        </div>
        <Scan ko={ko} saved={isSaved(saved,current)} toggle={toggle} recent={recent} key={current.url} item={current} label={koreanCatalog?`${label} ${current.title}`:label} zoom={zoom} t={t}>
          {hymnCatalog&&<button type="button" aria-pressed={starred(current)} onClick={()=>toggleFavorite(current)}>
            <Star size={17} fill={starred(current)?'currentColor':'none'}/>{favoriteLabel}
          </button>}
          {searching&&<button type="button" onClick={()=>{setIndex(-1);window.scrollTo(0,0)}}>{ko?'검색 결과로':'ရှာဖွေမှုရလဒ်များ'}</button>}
        </Scan>
        {koreanCatalog&&<KoreanLinks item={current} hymns={catalog.hymns} onOpen={openMyanmar} ko={ko} format={format}/>}
        {koreanCatalog&&<p className="w-score-credit">{ko?'악보·가사 제공 · 한국찬송가공회':'သံစဉ်နှင့် သီချင်းစာသား · 한국찬송가공회'}</p>}
      </>:(filtered||searching||hymnCatalog)?<div className="w-results">
        {hymns&&!matched&&!searching&&<p className="w-hint">{ko?'미얀마어·영어·한국어 제목 검색 · 새305, 통405':'မြန်မာ၊ အင်္ဂလိပ်၊ ကိုရီးယား ခေါင်းစဉ်ဖြင့် ရှာနိုင်သည်။'}</p>}
        {matched&&!searching&&<p className="w-hint">{ko?(candidates?'영문 제목이 비슷한 곡입니다. 곡조가 다를 수 있습니다.':'악보의 한글 필기 기준입니다. 검색 예시 475 · 새305 · 통405'):(candidates?'သံစဉ် ကွဲနိုင်ပါသည်။':'လက်ရေးမှတ်ချက်အရ စီထားသည်။ ၄၇၅ · KR305 · OLD405')}</p>}
        {koreanCatalog&&!searching&&<p className="w-hint">{ko?'검색 예시 · 305, 나 같은 죄인, 통405':'ကိုရီးယားဓမ္မသီချင်း ၁–၆၄၅ · ၃၀၅၊ ခေါင်းစဉ် သို့မဟုတ် OLD405 ဖြင့် ရှာနိုင်သည်။'}</p>}
        <p role="status">{favoritesOnly&&!results.length&&!searching&&!savedOnly&&!matched?(ko?'악보에서 ☆ 즐겨찾기를 눌러 곡을 추가하세요.':'သီချင်းကို ဖွင့်ပြီး ☆ အကြိုက်ဆုံး ခလုတ်ကို နှိပ်ပါ။'):hymnCatalog&&!searching?(ko?'총 '+results.length+'곡':format.format(results.length)+' ပုဒ်'):results.length?(ko?'검색 결과 '+results.length+'건':'ရလဒ် '+format.format(results.length)):(ko?'검색 결과가 없습니다.':'ရှာမတွေ့ပါ။')}</p>
        {results.map(i=><div className="w-result" key={list[i].url||list[i].number}>
          <button onClick={()=>choose(i)}>
            <b>{matched&&<small>{ko?'미얀마':'မြန်မာ'}<br/></small>}{format.format(list[i].number)}{ko?(hymnCatalog?'장':'쪽'):''}</b>
            {koreanCatalog?<KoreanTitle item={list[i]}/>:<Titles item={list[i]} ko={ko} compact={!matched&&!searching&&!filtered}/>}{starred(list[i])?<Star size={16} fill="currentColor" aria-label={favoriteLabel}/>:<ChevronRight size={16}/>}
          </button>
          {koreanCatalog&&matchingMyanmar(catalog.hymns,list[i]).map(({hymn, i:myanmarIndex})=>
            <button className="w-result-link" key={hymn.url} onClick={()=>openMyanmar(myanmarIndex)}>
              {ko?'미얀마 찬송가':'မြန်မာဓမ္မသီချင်း'} {format.format(hymn.number)}{ko?'장':''}<ChevronRight size={15}/>
            </button>
          )}
        </div>)}
      </div>:<>
        <p className="w-hint">{ko?'예) 시편 23편, 요한복음, 성탄절':'ဥပမာ ဆာလံကျမ်း ၂၃၊ ရှင်ယောဟန်၊ Christmas'}</p>
        <div className="w-grid" aria-label={prompt}>{list.map((item,i)=>item.additional?null:
          <button key={item.url} onClick={()=>choose(i)}>{format.format(item.number)}</button>
        )}</div>
      </>}
    </>}
  </section>
}


