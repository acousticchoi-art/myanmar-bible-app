import {Today,QuickBooks,StorageNotice} from './ReadingHub.jsx'
import {useOverlayBack} from './useOverlayBack.js'
import {matchingComparisonEntries} from './data/inspectPassages.js'
import {refs as hymnLinks} from './data/hymnLinks.js'
import {Course,Years,Missed,OfflineReview} from './ReadingCourses.jsx'
import './readerTools.css'
import {About,Collection,Pens,Scroll,Settings,Usage} from './Enhance.jsx'
import {paint,readInk,read,slow,log} from './data/enhance.js'
import {useScreenHold,VerseImage} from './ReaderExtras.jsx'
import { filterNotes } from './data/filterNotes.js'
import { readingGoalKey, bibleChapterTotal, chapterKey, validReadingKeys, hasReadingRecord, loadReadingProgress, formatReadingDate, loadReadingGoal, normalizeReadingGoal, readingDateKey, monthReadingStats, remainingDailyChapters, planUnreadChapters, readingActivity, recordReadingRange, readingOrderKey, readingOrders, loadReadingOrder, normalizeReadingOrder, readingBookCounts, filterReadingBooks, currentReadingGoal, annualReadingStats, readingBookSummary, editReadingRecord, formatReadingSummary } from './data/readingProgress.js'
import { mcheyneDay, loadMcheyneProgress, mcheynePortionTotal, mcheyneMonthStats, firstPendingMcheyneDate, nextMcheyneSlot, mcheyneReaderEnd, containsMcheyneVerse } from './data/mcheyne.js'
import { withReadingStorageLock, readReadingSnapshot, isReadingStorageKey, setStoredChapterCompletion, setStoredMcheyneCompletion, updateStoredAnnualReading } from './data/readingStorage.js'
import { verseCounts } from './data/verseCounts.generated.js'
import { useReadingPosition } from './useReadingPosition.js'
import { bookLoaders, useReaderBook, useWarmBook } from './useReaderBook.js'
import { downloadBible, offlineDownloadStatus, navigatorSavedBookList, chooseSavedNavigatorBook, selectOfflineBooks } from './data/downloadBible.js'
import { normalizeReaderVersions, chooseReaderVersion, toggleReaderComparison } from './data/readerVersions.js'
import { hasCompleteOfflineShell } from './data/offlineShell.js'
import { alignVerses, indexChapterNotes } from './data/reader.js'
import { normalizeSearch, searchBible, searchVersions, getSearchAvailability, countSearchBooks } from './data/bibleSearch.js'
import { searchHistoryKey, searchHistoryId, loadSearchHistory, saveSearchHistory, rememberSearch, forgetSearch } from './data/searchHistory.js'
import { bookmarkStorageKey, bookmarkVersion, bookmarkTimestamp, resolveBookmarkVersion, readBookmarkRecords, readBookmarkView, toggleBookmarkRecord, removeBookmarkRecord, listBookmarks } from './data/bookmarks.js'
import { Component, Fragment, lazy, Suspense, memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { books } from './data/burmeseBible'
import { getSavedBibleCodes, getSavedBibleVersionsForBook } from './data/offlineBible'
import { FolderPlus, BookOpen, Bookmark, Headphones, Home, Search, Highlighter, NotebookPen, Share2, ChevronDown, ChevronLeft, ChevronRight, Type, Sun, Moon, X, Check, CalendarDays, Languages, Columns2, Copy, Music2, HardDrive } from 'lucide-react'

const Study=lazy(()=>import('./Study.jsx'))
const Ministry=lazy(()=>import('./Ministry.jsx'))
const Worship=lazy(()=>import('./Worship.jsx'))
const Backup=lazy(()=>import('./Backup.jsx'))
function DeferredLoading({ko}) {
  return <p role="status" style={{padding:14}}>{ko?'불러오는 중…':'ဖွင့်နေသည်…'}</p>
}
// A failed chunk (for example, an interrupted update) must not crash the reader.
class DeferredError extends Component {
  componentDidCatch(){log('screen')}
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){
    if(!this.state.failed)return this.props.children
    return <div role="alert" style={{padding:14}}><p>{this.props.ko?'화면을 불러오지 못했습니다. 인터넷 연결을 확인하고 앱을 다시 열어 주세요.':'စာမျက်နှာ ဖွင့်၍မရပါ။ အင်တာနက်ချိတ်ဆက်မှုကို စစ်ဆေးပြီး ပြန်ဖွင့်ပါ။'}</p><button className="menu-return-button" onClick={()=>location.reload()}>{this.props.ko?'다시 열기':'ပြန်ဖွင့်ရန်'}</button></div>
  }
}
const graphemes=typeof Intl.Segmenter==='function' ? new Intl.Segmenter(undefined,{granularity:'grapheme'}) : null
const SearchHighlight=memo(function SearchHighlight({value,rawQuery,version}){
  const original=String(value||'')
  const needle=normalizeSearch(rawQuery,version)
  if(!needle)return original
  const compact=version==='msb'||version==='my'||version==='ko'
  const chunks=graphemes
    ? Array.from(graphemes.segment(original),part=>({text:part.segment,start:part.index}))
    : Array.from(original.matchAll(/[\u1100-\u11ff]+|\P{M}\p{M}*|\p{M}+/gu),part=>({text:part[0],start:part.index}))
  let normalized='',pendingSpace=null
  const map=[]
  const append=(part,range)=>{
    normalized+=part
    for(let i=0;i<part.length;i++)map.push(range)
  }
  for(const chunk of chunks){
    const range=[chunk.start,chunk.start+chunk.text.length]
    const clean=(version==='my'||version==='msb'?normalizeSearch(chunk.text,version):chunk.text.normalize('NFC').toLowerCase()).replace(/[\u200b-\u200d\ufeff]/g,'')
    for(const char of clean){
      if(/\s/u.test(char)){
        if(!compact&&normalized)pendingSpace=pendingSpace?[pendingSpace[0],range[1]]:range
        continue
      }
      if(pendingSpace){append(' ',pendingSpace);pendingSpace=null}
      append(char,range)
    }
  }
  const ranges=[]
  for(let from=0;;){
    const index=normalized.indexOf(needle,from)
    if(index<0)break
    const start=map[index][0],end=map[index+needle.length-1][1]
    const previous=ranges[ranges.length-1]
    if(previous&&start<=previous[1])previous[1]=Math.max(previous[1],end)
    else ranges.push([start,end])
    from=index+needle.length
  }
  if(!ranges.length)return original
  const parts=[];let offset=0
  for(const [start,end] of ranges){
    if(start>offset)parts.push(original.slice(offset,start))
    parts.push(<mark key={start} style={{background:'#ffdb66',color:'#201600',fontWeight:800,borderRadius:3,boxDecorationBreak:'clone',WebkitBoxDecorationBreak:'clone'}}>{original.slice(start,end)}</mark>)
    offset=end
  }
  if(offset<original.length)parts.push(original.slice(offset))
  return parts
})

function formatVerseRanges(numbers) {
  const ranges = numbers.map(number => {
    const [start, end = start] = String(number).split(/[-~]/).map(Number)
    return [start, end]
  }).sort(([a], [b]) => a - b)
  const merged = []
  for (const [start, end] of ranges) {
    const previous = merged.at(-1)
    if (previous && start <= previous[1] + 1) {
      previous[1] = Math.max(previous[1], end)
    } else {
      merged.push([start, end])
    }
  }
  return merged.map(([start, end]) => start === end ? String(start) : `${start}~${end}`).join(', ')
}

const sampleVerses = [
  'အစအဦး၌ ဘုရားသခင်သည် ကောင်းကင်နှင့် မြေကြီးကို ဖန်ဆင်းတော်မူ၏။',
  'မြေကြီးသည် အဆင်းသဏ္ဌာန်မရှိ၊ လွတ်လပ်လဟာဖြစ်၏။ နက်နဲရာအရပ်ကို မှောင်မိုက်ဖုံးလွှမ်းလျက်ရှိ၏။',
  'ဘုရားသခင်၏ ဝိညာဉ်တော်သည် ရေမျက်နှာပြင်ပေါ်မှာ လှုပ်ရှားတော်မူ၏။',
  'ဘုရားသခင်က အလင်းဖြစ်စေဟု မိန့်တော်မူ၍ အလင်းဖြစ်လေ၏။',
  'ဘုရားသခင်သည် အလင်းကောင်းသည်ကို မြင်တော်မူ၍ အလင်းနှင့် မှောင်မိုက်ကို ပိုင်းခြားတော်မူ၏။'
]
const koSampleVerses = [
  '태초에 하나님이 하늘과 땅을 창조하셨습니다.',
  '땅은 아직 형태가 없고 비어 있었으며, 깊은 어둠이 덮여 있었습니다.',
  '하나님의 영은 물 위에 움직이고 계셨습니다.',
  '하나님이 말씀하시기를 “빛이 있으라” 하시니 빛이 생겼습니다.',
  '하나님은 빛이 좋은 것을 보시고 빛과 어둠을 나누셨습니다.'
]
const copy = {
  my: { brand:'သမ္မာကျမ်းစာ', tagline:'နေ့စဉ် နှုတ်ကပတ်တော်', search:'ရှာဖွေရန်', readEyebrow:'သမ္မာကျမ်းစာ ဖတ်ရှုရန်', readTitle:'ကျမ်းစာဖတ်ရန်', font:'စာလုံး', chapter:'အခန်းကြီး', sample:'နမူနာစာသား', notice:'ဤစာသားများသည် UI စမ်းသပ်ရန်အတွက်သာ ဖြစ်သည်။ တရားဝင်ကျမ်းစာမူကို ခွင့်ပြုချက်ရရှိပြီးမှ ထည့်သွင်းပါမည်။', save:'သိမ်းရန်', highlight:'အရောင်ခြယ်', note:'မှတ်စု', share:'မျှဝေရန်', today:'ယနေ့ ဖတ်ရှုမှု', minutes:'၅ / ၂၀ မိနစ်', searchTitle:'ကျမ်းစာရှာဖွေမှု', searchPlaceholder:'စကားလုံး သို့မဟုတ် စာပိုဒ် ရှာရန်...', library:'သင့်စာကြည့်တိုက်', soon:'မကြာမီ ရရှိနိုင်ပါမည်', soonText:'ဤအပိုင်းကို နောက်အဆင့်တွင် ဆက်လက်တည်ဆောက်ပါမည်။', choose:'ကျမ်းစာအုပ် ရွေးချယ်ရန်', personalNote:'ကိုယ်ပိုင်မှတ်စု', writeNote:'သင့်အတွေးအမြင်များကို ရေးပါ...', keep:'သိမ်းဆည်းရန်', tabs:['ကျမ်းစာ','မှတ်စုများ','မှတ်သားချက်','မှတ်တမ်း'] },
  ko: { brand:'미얀마 성경', tagline:'매일 만나는 하나님의 말씀', search:'검색', readEyebrow:'말씀 읽기', readTitle:'성경 읽기', font:'글자 크기', chapter:'장', sample:'샘플 본문', notice:'이 문구는 화면 테스트용 샘플입니다. 정식 성경 본문은 사용 허가를 받은 후 반영합니다.', save:'북마크', highlight:'하이라이트', note:'메모', share:'공유', today:'오늘의 읽기', minutes:'5 / 20분', searchTitle:'성경 검색', searchPlaceholder:'성경 본문 단어 또는 문구 검색...', library:'내 성경 보관함', soon:'곧 제공됩니다', soonText:'이 기능은 다음 개발 단계에서 추가할 예정입니다.', choose:'성경 선택', personalNote:'나의 묵상 메모', writeNote:'말씀을 읽으며 떠오른 생각을 적어보세요...', keep:'저장하기', tabs:['성경','메모 모음','북마크','히스토리'] }
}
const burmeseBookNames={GEN:'ကမ္ဘာဦး',EXO:'ထွက်မြောက်ရာ',LEV:'ဝတ်ပြုရာ',NUM:'တောလည်ရာ',DEU:'တရားဟောရာ',JOS:'ယောရှု',JDG:'တရားသူကြီး',RUT:'ရုသ', '1SA':'ဓမ္မရာဇဝင် ပထမ', '2SA':'ဓမ္မရာဇဝင် ဒုတိယ','1KI':'ဓမ္မရာဇဝင် တတိယ','2KI':'ဓမ္မရာဇဝင် စတုတ္ထ','1CH':'ရာဇဝင်ချုပ် ပထမ','2CH':'ရာဇဝင်ချုပ် ဒုတိယ',EZR:'ဧဇရ',NEH:'နေဟမိ',EST:'ဧသတာ',JOB:'ယောဘ',PSA:'ဆာလံ',PRO:'သုတ္တံ',ECC:'ဒေသနာ',SNG:'ရှောလမုန်သီချင်း',ISA:'ဟေရှာယ',JER:'ယေရမိ',LAM:'မြည်တမ်းစကား',EZK:'ယေဇကျေလ',DAN:'ဒံယေလ',HOS:'ဟောရှေ',JOL:'ယောလ',AMO:'အာမုတ်',OBA:'ဩဗဒိ',JON:'ယောန',MIC:'မိက္ခာ',NAM:'နာဟုံ',HAB:'ဟဗက္ကု',ZEP:'ဇေဖနိ',HAG:'ဟဂ္ဂဲ',ZEC:'ဇာခရိ',MAL:'မာလခိ',MAT:'မဿဲ',MRK:'မာကု',LUK:'လုကာ',JHN:'ယောဟန်',ACT:'တမန်တော်',ROM:'ရောမ', '1CO':'ကောရိန္သု ပထမ','2CO':'ကောရိန္သု ဒုတိယ',GAL:'ဂလာတိ',EPH:'ဧဖက်',PHP:'ဖိလိပ္ပိ',COL:'ကောလောသဲ', '1TH':'သက်သာလောနိတ် ပထမ','2TH':'သက်သာလောနိတ် ဒုတိယ','1TI':'တိမောသေ ပထမ','2TI':'တိမောသေ ဒုတိယ',TIT:'တိတု',PHM:'ဖိလေမုန်',HEB:'ဟေဗြဲ',JAS:'ယာကုပ်','1PE':'ပေတရု ပထမ','2PE':'ပေတရု ဒုတိယ','1JN':'ယောဟန် ပထမ','2JN':'ယောဟန် ဒုတိယ','3JN':'ယောဟန် တတိယ',JUD:'ယုဒ',REV:'ဗျာဒိတ်'}
const navIcons = [BookOpen, NotebookPen, Bookmark, CalendarDays]
const strongsBase='https://raw.githubusercontent.com/GabeBrPierce/bible-interlinear/master/'
const strongsCacheName='kyanza-original-language-v1'
async function getOriginalJson(path,valid){
  const url=strongsBase+path
  let cache
  try{
    if('caches' in window){
      cache=await caches.open(strongsCacheName)
      const cached=await cache.match(url)
      if(cached){const data=await cached.json();if(valid(data))return data}
    }
  }catch{}
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),18000)
  try{
    const response=await fetch(url,{signal:controller.signal})
    if(!response.ok)throw new Error('Original-language data unavailable')
    const copy=response.clone(),data=await response.json()
    if(!valid(data))throw new Error('Invalid original-language data')
    try{await cache?.put(url,copy)}catch{}
    return data
  }finally{clearTimeout(timeout)}
}
const strongsCodes=value=>[...new Set(String(value||'').match(/[HG]\d{1,5}[A-Z]?/g)||[])]
const baseStrongCode=value=>value.replace(/^([HG])0+(?=\d)/,'$1')
const originalComparisonEntries=(entries,verse)=>entries.filter(item=>{
  const [first,last]=String(item.number).split('-').map(Number)
  return Number.isFinite(first)&&verse>=first&&verse<=(last??first)
})
function OriginalLanguageDialog({target,lang,onClose}){
  const ko=lang==='ko'
  const [verse,setVerse]=useState(target.verses[0])
  const [data,setData]=useState(null)
  const [status,setStatus]=useState('loading')
  const [attempt,setAttempt]=useState(0)
  const [code,setCode]=useState('')
  const [entry,setEntry]=useState(null)
  const [entryStatus,setEntryStatus]=useState('')
  const [entryAttempt,setEntryAttempt]=useState(0)
  const analysisScroll=useRef(null)
  useLayoutEffect(()=>{if(analysisScroll.current)analysisScroll.current.scrollTop=0},[verse,code,entryAttempt])
  useEffect(()=>{
    let active=true
    setData(null);setStatus('loading');setCode('');setEntry(null);setEntryStatus('')
    getOriginalJson(target.code+'/'+target.chapter+'/'+verse+'.json',d=>d?.book===target.code&&Number(d.chapter)===target.chapter&&Number(d.verse)===verse&&Array.isArray(d.words)&&d.words.length>0)
      .then(d=>{if(active){setData(d);setStatus('ready')}})
      .catch(()=>{if(active)setStatus('error')})
    return()=>{active=false}
  },[target.code,target.chapter,verse,attempt])
  useEffect(()=>{
    if(!code)return
    let active=true
    setEntry(null);setEntryStatus('loading')
    getOriginalJson('lexicon/'+code+'.json',d=>d?.strongs===code&&typeof d.word==='string')
      .then(d=>{if(active){setEntry(d);setEntryStatus('ready')}})
      .catch(()=>{if(active)setEntryStatus('error')})
    return()=>{active=false}
  },[code,entryAttempt])
  const buttonStyle={border:'1px solid var(--line)',borderRadius:9,background:'var(--surface2)',color:'var(--text)',font:'inherit',padding:'9px 12px',cursor:'pointer'}
  return <div role="presentation" onClick={onClose} style={{position:'fixed',inset:0,zIndex:115,background:'rgba(20,24,30,.58)',display:'flex',alignItems:'center',justifyContent:'center',padding:12}}>
    <div role="dialog" aria-modal="true" aria-label={ko?'원어 분석':'မူရင်းကျမ်းစာ လေ့လာရန်'} onClick={e=>e.stopPropagation()} style={{width:'min(100%,620px)',height:card?'auto':'min(88dvh,820px)',maxHeight:'88dvh',minHeight:0,overflow:'hidden',background:'var(--surface)',color:'var(--text)',borderRadius:18,padding:14,display:'flex',flexDirection:'column',gap:10}}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,flexShrink:0}}><strong>{ko?'원어 분석':'မူရင်းကျမ်းစာ လေ့လာရန်'} · {target.name} {target.chapter}:{verse}</strong><button type="button" onClick={onClose} aria-label={ko?'닫기':'ပိတ်ရန်'} style={{...buttonStyle,padding:5}}><X size={20}/></button></div>
      {target.verses.length>1&&<label className="version-picker" style={{flexShrink:0}}><span>{ko?'분석할 절':'လေ့လာမည့် ကျမ်းပိုဒ်'}</span><select value={verse} onChange={e=>{setData(null);setCode('');setEntry(null);setVerse(Number(e.target.value))}}>{target.verses.map(v=><option key={v} value={v}>{v} {ko?'절':'ပိုဒ်'}</option>)}</select></label>}
      <section aria-label={ko?'성경 번역 본문':'ဘာသာပြန်ကျမ်းပိုဒ်'} style={{flexShrink:0,border:'1px solid var(--line)',borderRadius:12,background:'var(--surface2)',padding:11,maxHeight:'30dvh',overflowY:'auto',overscrollBehavior:'contain'}}>
        <strong style={{display:'block',fontSize:12,marginBottom:7}}>{ko?'성경 본문 비교':'ဘာသာပြန်ကျမ်းပိုဒ် နှိုင်းယှဉ်ရန်'} · {target.name} {target.chapter}:{verse}</strong>
        {target.translations.map((translation,i)=>{
          const entries=originalComparisonEntries(translation.entries,verse)
          return <div key={translation.version} style={{borderTop:i?'1px solid var(--line)':'none',paddingTop:i?8:0,marginTop:i?8:0}}>
            <span style={{fontSize:11,fontWeight:700,color:'var(--muted)'}}>{translation.label}</span>
            {entries.length?entries.map(item=><p key={String(item.number)} style={{fontSize:target.fontSize+'pt',lineHeight:1.75,margin:'4px 0 0',overflowWrap:'anywhere'}}><small style={{color:'var(--muted)',marginRight:6}}>{item.number}</small>{item.text}</p>):<p style={{fontSize:12,color:'var(--muted)',margin:'4px 0 0'}}>{ko?'이 역본의 해당 절을 불러오지 못했습니다.':'ဤဘာသာပြန်ကျမ်းပိုဒ်ကို ဖွင့်၍မရပါ။'}</p>}
          </div>
        })}
      </section>
      <div ref={analysisScroll} style={{flex:'1 1 0',minHeight:0,overflowY:'auto',overscrollBehavior:'contain',display:'flex',flexDirection:'column',gap:10}}>
      <strong style={{fontSize:13,flexShrink:0}}>{ko?(target.testament==='OT'?'히브리어·아람어 원문 분석':'헬라어 원문 분석'):'မူရင်းဘာသာစကား လေ့လာရန်'}</strong>
      <p style={{fontSize:11,lineHeight:1.65,margin:0,color:'var(--muted)'}}>{ko?'위 번역 본문과 원문을 비교해 보세요. 스트롱 코드를 누르면 사전이 열립니다. 원문과 번역본의 절 번호는 일부 다를 수 있으며 단어별 번역 대응을 뜻하지 않습니다.':'အပေါ်ရှိ ဘာသာပြန်ကျမ်းပိုဒ်နှင့် မူရင်းစကားလုံးများကို နှိုင်းယှဉ်ပါ။ Strong နံပါတ်ကို နှိပ်၍ အဘိဓာန်ကို ကြည့်ပါ။ အချို့ ကျမ်းပိုဒ်နံပါတ်များ ကွာခြားနိုင်ပြီး စကားလုံးချင်း တိုက်ရိုက် ကိုက်ညီမှုကို မဆိုလိုပါ။'}</p>
      {status==='loading'&&<p role="status">{ko?'원어 데이터를 불러오는 중…':'မူရင်းကျမ်းစာ ဖွင့်နေသည်…'}</p>}
      {status==='error'&&<div className="sample-notice"><p>{ko?'원어 자료를 불러오지 못했습니다. 인터넷 연결 또는 원문 자료의 제공 여부를 확인해 주세요.':'မူရင်းကျမ်းစာ ဖွင့်၍မရပါ။ အင်တာနက်နှင့် အချက်အလက်ကို စစ်ဆေးပါ။'}</p><button type="button" style={buttonStyle} onClick={()=>setAttempt(n=>n+1)}>{ko?'다시 시도':'ထပ်မံကြိုးစားရန်'}</button></div>}
      {entryStatus&&<div style={{border:'1px solid var(--line)',borderRadius:12,background:'var(--bg)',padding:12,display:'grid',gap:8}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><strong>{ko?'스트롱 사전':'Strong အဘိဓာန်'} · {baseStrongCode(code)}</strong><button type="button" aria-label={ko?'사전 닫기':'အဘိဓာန် ပိတ်ရန်'} onClick={()=>{setCode('');setEntry(null);setEntryStatus('')}} style={{...buttonStyle,padding:4}}><X size={16}/></button></div>
        {entryStatus==='loading'&&<span role="status">{ko?'사전 불러오는 중…':'အဘိဓာန် ဖွင့်နေသည်…'}</span>}
        {entryStatus==='error'&&<><p style={{margin:0,fontSize:13}}>{ko?'이 코드의 사전 자료를 불러오지 못했습니다.':'ဤနံပါတ်အတွက် အဘိဓာန် အချက်အလက် မရပါ။'}</p><button type="button" style={buttonStyle} onClick={()=>setEntryAttempt(n=>n+1)}>{ko?'다시 시도':'ထပ်မံကြိုးစားရန်'}</button></>}
        {entry&&<><strong dir="auto" style={{fontSize:22}}>{entry.word}</strong><span>{entry.translit}</span><span style={{fontSize:12,color:'var(--muted)'}}>{entry.morph}</span><strong>{entry.gloss}</strong><small style={{color:'var(--muted)'}}>{ko?'영어 원문 사전 정의':'အင်္ဂလိပ် အဘိဓာန် အဓိပ္ပာယ်'}</small><div style={{fontSize:13,whiteSpace:'pre-wrap',overflowWrap:'anywhere',lineHeight:1.65}}>{entry.definition}</div></>}
      </div>}
      {data&&<div style={{display:'grid',gap:7}}>{data.words.map((word,i)=><div key={i} style={{border:'1px solid var(--line)',borderRadius:10,padding:11,display:'grid',gap:5}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap'}}><strong dir="auto" style={{fontSize:20}}>{word.original}</strong><div style={{display:'flex',gap:5,flexWrap:'wrap'}}>{strongsCodes(word.strongs).map(id=><button key={id} type="button" onClick={()=>{setCode(id);setEntry(null);setEntryStatus('loading');setEntryAttempt(n=>n+1)}} style={{...buttonStyle,padding:'5px 8px',fontSize:12,color:'#377ac5',fontWeight:700}}>{baseStrongCode(id)}</button>)}</div></div>
        <span style={{fontSize:13,color:'var(--muted)'}}>{word.translit}</span><span style={{fontSize:14}}>{word.gloss}</span><small style={{fontSize:11,color:'var(--muted)'}}>{ko?'문법':'သဒ္ဒါ'}: {word.morph}</small>
      </div>)}</div>}
      <p style={{fontSize:11,color:'var(--muted)',lineHeight:1.6,margin:0}}>Source: <a href="https://www.STEPBible.org" target="_blank" rel="noreferrer">STEPBible.org</a>, Tyndale House, Cambridge (TAGNT / TAHOT, lexicon). <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. <a href="https://github.com/GabeBrPierce/bible-interlinear" target="_blank" rel="noreferrer">JSON conversion</a>; formatted for Kyansar. {ko?'조회한 자료는 기기에 임시 저장됩니다.':'ကြည့်ရှုထားသော အချက်အလက်များကို စက်တွင် ယာယီသိမ်းထားပါသည်။'}</p>
      </div>
    </div>
  </div>
}
const emptyChapter = []
const getLastReading = () => {
  try {
    const saved = JSON.parse(localStorage.getItem('bible-last-reading') || 'null')
    const savedBook = books.find(item => item.code === saved?.book) || books[0]
    const savedChapter = Math.min(savedBook.chapters, Math.max(1, Number(saved?.chapter) || 1))
    const savedVerse = Math.max(1, parseInt(saved?.verse,10) || 1)
    return { book: savedBook, chapter: savedChapter, verse: savedVerse }
  } catch {
    return { book: books[0], chapter: 1, verse: 1 }
  }
}
const setupNeeded=storage=>{
  try{
    return storage.getItem('kyanza-setup-complete')!=='1'&&!storage.getItem('bible-last-reading')&&!['my','ko'].includes(storage.getItem('bible-language'))&&!['my','msb','ko','kjv','niv'].includes(storage.getItem('bible-primary-version'))
  }catch{return false}
}
function useKoreanFont(enabled){
  useEffect(()=>{
    if(!enabled||document.getElementById('korean-font'))return
    const link=document.createElement('link')
    link.id='korean-font'
    link.rel='stylesheet'
    link.href='https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700&display=swap'
    link.onerror=()=>link.remove()
    document.head.append(link)
  },[enabled])
}

const translationGroups=[
  {ko:'미얀마어',my:'မြန်မာဘာသာ',ids:['my','msb']},
  {ko:'한국어',my:'ကိုရီးယားဘာသာ',ids:['ko']},
  {ko:'영어',my:'အင်္ဂလိပ်ဘာသာ',ids:['kjv','niv']}
]
const translationNames={my:'Judson Burmese',msb:'Myanmar Standard Bible (MSB)',ko:'개역개정',kjv:'King James Version (KJV)',niv:'New International Version (NIV)'}
const translationList=translationGroups.flatMap(g=>g.ids.map(id=>({id,label:id==='msb'?'မြန်မာ့စံမီသမ္မာကျမ်း · '+translationNames[id]:translationNames[id]})))
const selectedVerseNumbers=values=>[...new Set(values.flatMap(value=>{
  const [first,last=first]=String(value).split(/[-~]/).map(Number)
  if(!Number.isInteger(first)||first<1||!Number.isInteger(last)||last<first||last-first>200)return []
  return Array.from({length:last-first+1},(_,i)=>first+i)
}))].sort((a,b)=>a-b)



const comparisonButtonStyle={minWidth:0,minHeight:48,border:'1px solid var(--line)',borderRadius:10,background:'var(--surface2)',color:'var(--text)',font:'inherit',fontSize:11,fontWeight:650,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:3,padding:'5px 2px',lineHeight:1.35,textAlign:'center',overflowWrap:'anywhere'}

function VerseComparisonCard({target,version,lang}){
  const ko=lang==='ko'
  const [retry,setRetry]=useState(0)
  // Use the same shared book cache as the reader; release requests when the dialog closes.
  const result=useReaderBook(target.book,version,retry)
  const entries=result?.data?.bookCode===target.book.code?result.data.chapters?.[target.chapter]||[]:[]
  const {matches,missing}=matchingComparisonEntries(entries,target.verses)
  const label=translationNames[version]
  return <section aria-label={label} style={{background:'var(--surface)',border:'1px solid var(--line)',borderRadius:12,padding:'12px 14px',minWidth:0}}>
    <h3 style={{fontSize:13,fontWeight:750,color:'var(--accent)',lineHeight:1.5,margin:'0 0 9px'}}>{label}</h3>
    {!result?<p role="status" style={{fontSize:13,margin:0,color:'var(--muted)'}}>{ko?'불러오는 중…':'ဖွင့်နေသည်…'}</p>:result.error?<div>
      <p role="status" style={{fontSize:13,margin:'0 0 8px',color:'var(--muted)'}}>{ko?'본문을 불러오지 못했습니다.':'ကျမ်းစာကို ဖွင့်၍မရပါ။'}</p>
      <button type="button" onClick={()=>setRetry(n=>n+1)} style={{border:'1px solid var(--line)',background:'var(--surface2)',color:'var(--text)',borderRadius:8,font:'inherit',fontSize:12,minHeight:38,padding:'6px 12px'}}>{ko?'다시 시도':'ထပ်မံကြိုးစားရန်'}</button>
    </div>:<>
      {matches.length?matches.map(item=><div key={String(item.number)} style={{display:'grid',gridTemplateColumns:'auto minmax(0,1fr)',alignItems:'baseline',gap:9,margin:'5px 0',lineHeight:1.85}}>
        <span style={{color:'var(--muted)',fontWeight:650,fontSize:11}}>{item.number}</span>
        <p data-version={version} style={{margin:0,fontSize:target.fontSize+'pt',lineHeight:1.85,overflowWrap:'anywhere',wordBreak:'normal'}}>{item.text}</p>
      </div>):<p role="status" style={{fontSize:13,margin:0,color:'var(--muted)'}}>{ko?'이 역본에는 해당 절 번호가 없습니다.':'ဤဘာသာပြန်ကျမ်းတွင် ထိုအခန်းငယ်နံပါတ် မရှိပါ။'}</p>}
      {matches.length>0&&missing.length>0&&<p role="status" style={{fontSize:12,margin:'8px 0 0',color:'var(--muted)'}}>{ko?'없는 절 번호':'မရှိသော အခန်းငယ်နံပါတ်'}: {formatVerseRanges(missing)}</p>}
    </>}
    {version==='msb'&&matches.length>0&&<small style={{display:'block',fontSize:10,lineHeight:1.5,color:'var(--muted)',marginTop:9}}>Scripture taken from the MYANMAR STANDARD BIBLE, Copyright © 2012 by Global Bible Initiative, LLC. Used by permission. All rights reserved worldwide.</small>}
  </section>
}

function VerseComparisonDialog({target,lang,onClose}){
  const [card,setCard]=useState(target.cardOnly)
  const [version,choose]=useState(target.version)
  const ko=lang==='ko'
  const closeRef=useRef(null)
  const onCloseRef=useRef(onClose)
  onCloseRef.current=onClose
  useKoreanFont(true)
  useEffect(()=>{
    const previouslyFocused=document.activeElement
    const overflow=document.body.style.overflow
    document.body.style.overflow='hidden'
    closeRef.current?.focus({preventScroll:true})
    const onKey=event=>{
      if(event.key==='Escape'){event.preventDefault();onCloseRef.current();return}
      if(event.key!=='Tab')return
      const controls=closeRef.current?.closest('[role="dialog"]')?.querySelectorAll('button:not([disabled]),select,a[download]')
      if(!controls?.length)return
      const first=controls[0],last=controls[controls.length-1]
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
    }
    window.addEventListener('keydown',onKey)
    return ()=>{
      document.body.style.overflow=overflow
      window.removeEventListener('keydown',onKey)
      if(previouslyFocused?.isConnected)previouslyFocused.focus({preventScroll:true})
    }
  },[])
  return <div role="presentation" onClick={onClose} style={{position:'fixed',inset:0,zIndex:115,background:'rgba(20,24,30,.58)',display:'flex',alignItems:'center',justifyContent:'center',padding:12}}>
    <section role="dialog" aria-modal="true" aria-labelledby="verse-comparison-title" onClick={e=>e.stopPropagation()} style={{width:'min(100%,620px)',height:'min(88dvh,820px)',maxHeight:'88dvh',minHeight:0,overflow:'hidden',background:'var(--surface)',color:'var(--text)',borderRadius:18,display:'flex',flexDirection:'column',boxShadow:'0 16px 50px rgba(0,0,0,.22)'}}>
      <header style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,padding:'13px 16px',borderBottom:'1px solid var(--line)',flexShrink:0}}>
        <div style={{minWidth:0}}>
          <h2 id="verse-comparison-title" style={{fontSize:16,fontWeight:750,margin:'0 0 5px'}}>{card?(ko?'말씀 카드':'ကျမ်းပိုဒ်ပုံ'):(ko?'역본 비교':'ဘာသာပြန်ကျမ်းများ နှိုင်းယှဉ်ရန်')}</h2>
          <strong style={{fontSize:14,lineHeight:1.5,overflowWrap:'anywhere'}}>{target.name} {target.chapter}:{formatVerseRanges(target.verses)}</strong>
        </div>
        <button ref={closeRef} type="button" onClick={onClose} aria-label={ko?'닫기':'ပိတ်ရန်'} style={{flexShrink:0,border:0,background:'var(--surface2)',color:'var(--text)',borderRadius:10,width:42,height:42,display:'grid',placeItems:'center'}}><X size={21}/></button>
      </header>
      <div style={{flex:'1 1 auto',minHeight:0,overflowY:'auto',overscrollBehavior:'contain',WebkitOverflowScrolling:'touch',background:'var(--bg)',display:'flex',flexDirection:'column',gap:9,padding:12}}>
        {card?<><select aria-label={ko?'말씀 카드 역본':'ကျမ်းပိုဒ်ပုံ ဘာသာပြန်ကျမ်း'} value={version} onChange={event=>choose(event.target.value)} style={{width:'100%',flexShrink:0,minHeight:44,fontSize:16,padding:'5px 10px',color:'var(--text)',background:'var(--surface)',border:'1px solid var(--line)',borderRadius:10}}>
          {translationList.map(({id,label})=><option key={id} value={id}>{label}</option>)}
        </select>
        <VerseImage key={version} versionName={translationNames[version]} ko={ko} target={{...target,version}} match={matchingComparisonEntries} reference={target.chapter+':'+formatVerseRanges(target.verses)} myName={burmeseBookNames[target.book.code]||target.book.en}/>
        {!target.cardOnly&&<button type="button" className="menu-return-button" onClick={()=>setCard(false)}>{ko?'역본 비교로 돌아가기':'နှိုင်းယှဉ်သည့် စာမျက်နှာသို့ ပြန်သွားရန်'}</button>}</>:<>
        <button type="button" className="menu-return-button" onClick={()=>setCard(true)}>{ko?'말씀 카드 만들기':'ကျမ်းပိုဒ်ပုံ ဖန်တီးရန်'}</button>
        {translationList.map(({id})=><VerseComparisonCard key={id} target={target} version={id} lang={lang}/>)}
        <p style={{fontSize:11,color:'var(--muted)',lineHeight:1.6,margin:'2px 2px 5px'}}>{ko?'역본에 따라 절 번호 또는 합쳐진 절의 범위가 다를 수 있습니다.':'ဘာသာပြန်ကျမ်းအလိုက် အခန်းငယ်နံပါတ်နှင့် ပေါင်းထားသော အခန်းငယ်များ ကွာခြားနိုင်ပါသည်။'}</p></>}
      </div>
    </section>
  </div>
}

function groupedVersions(lang,render){
  return translationGroups.map(g=><div className="translation-group" role="group" aria-label={g[lang]} key={g.ko}>
    <div className="translation-language">{g[lang]}</div>
    {translationList.filter(v=>g.ids.includes(v.id)).map(render)}
  </div>)
}
function translationOptions(lang,exclude,label=id=>translationNames[id]){
  return translationGroups.map(g=>{
    const ids=g.ids.filter(id=>id!==exclude)
    return ids.length?<optgroup key={g.ko} label={g[lang]}>{ids.map(id=><option key={id} value={id}>{label(id)}</option>)}</optgroup>:null
  })
}
function groupedBooks(lang,render){
  return books.flatMap(b=>{
    const title=b.code==='GEN'?(lang==='ko'?'구약':'ဓမ္မဟောင်း'):b.code==='MAT'?(lang==='ko'?'신약':'ဓမ္မသစ်'):null
    return title?[<div key={'section-'+b.code} className="testament-label" role="heading" aria-level="3">{title}</div>,render(b)]:[render(b)]
  })
}

const passageAliases={"GEN":["창","gen","gn"],"EXO":["출","exod","ex"],"LEV":["레","lev","lv"],"NUM":["민","num","nm"],"DEU":["신","deut","dt"],"JOS":["수","josh","jos"],"JDG":["삿","judg","jdg"],"RUT":["룻","ru","rth"],"1SA":["삼상","1sam","1sm"],"2SA":["삼하","2sam","2sm"],"1KI":["왕상","1kings","1kgs","1ki"],"2KI":["왕하","2kings","2kgs","2ki"],"1CH":["대상","1chr","1chron","1ch"],"2CH":["대하","2chr","2chron","2ch"],"EZR":["스","ezra","ezr"],"NEH":["느","neh","ne"],"EST":["에","esth","est"],"JOB":["욥","job","jb"],"PSA":["시","psalm","ps","psa"],"PRO":["잠","prov","pr"],"ECC":["전","eccl","ecc"],"SNG":["아","song","songofsongs","sos"],"ISA":["사","isa","is"],"JER":["렘","jer","je"],"LAM":["애","lam","la"],"EZK":["겔","ezek","eze"],"DAN":["단","dan","dn"],"HOS":["호","hos","ho"],"JOL":["욜","joel","jl"],"AMO":["암","amos","am"],"OBA":["옵","obad","ob"],"JON":["욘","jonah","jon"],"MIC":["미","mic","mi"],"NAM":["나","nah","na"],"HAB":["합","hab","hb"],"ZEP":["습","zeph","zep"],"HAG":["학","hag","hg"],"ZEC":["슥","zech","zec"],"MAL":["말","mal","ml"],"MAT":["마","matt","mt","마태","ရှင်မဿဲ","ရှင်မဿဲခရစ်ဝင်ကျမ်း","မဿဲခရစ်ဝင်ကျမ်း"],"MRK":["막","mark","mk","마가","ရှင်မာကု","ရှင်မာကုခရစ်ဝင်ကျမ်း","မာကုခရစ်ဝင်ကျမ်း"],"LUK":["눅","luke","lk","누가","ရှင်လုကာ","ရှင်လုကာခရစ်ဝင်ကျမ်း","လုကာခရစ်ဝင်ကျမ်း"],"JHN":["요","john","jn","요한","ရှင်ယောဟန်","ရှင်ယောဟန်ခရစ်ဝင်ကျမ်း","ယောဟန်ခရစ်ဝင်ကျမ်း"],"ACT":["행","acts","ac"],"ROM":["롬","rom","ro"],"1CO":["고전","1cor","1co"],"2CO":["고후","2cor","2co"],"GAL":["갈","gal","ga"],"EPH":["엡","eph","ep"],"PHP":["빌","phil","php"],"COL":["골","col","cl"],"1TH":["살전","1thess","1th"],"2TH":["살후","2thess","2th"],"1TI":["딤전","1tim","1ti"],"2TI":["딤후","2tim","2ti"],"TIT":["딛","tit","ti"],"PHM":["몬","philem","phlm","phm"],"HEB":["히","heb","he"],"JAS":["약","jas","jam"],"1PE":["벧전","1pet","1pe"],"2PE":["벧후","2pet","2pe"],"1JN":["요일","1jn","1jhn"],"2JN":["요이","2jn","2jhn"],"3JN":["요삼","3jn","3jhn"],"JUD":["유","jude","jud"],"REV":["계","rev","re","계시록","ဗျာဒိတ်ကျမ်း"]}
const normalizeBookAlias=value=>value.normalize('NFKC').toLowerCase().replace(/[\s.\u200b-\u200d\ufeff]/g,'')
const referenceBookIndex=new Map()
for(const b of books){
  const my=burmeseBookNames[b.code]
  for(const alias of [b.code,b.ko,b.en,my,my&&my+'ကျမ်း',...(passageAliases[b.code]||[])]){
    if(alias)referenceBookIndex.set(normalizeBookAlias(alias),b)
  }
}
function parsePassageReference(input,version){
  const value=input.normalize('NFKC').replace(/[၀-၉]/g,c=>String('၀၁၂၃၄၅၆၇၈၉'.indexOf(c)))
    .replace(/[\u200b-\u200d\ufeff]/g,'').trim()
    .replace(/အခန်းငယ်|အငယ်/g,':').replace(/အခန်းကြီး|အခန်း/g,' ')
    .replace(/장\s*(?=\d)/g,':').replace(/[장절]\s*$/g,'').trim()
  const match=value.match(/^(.+?)\s*(\d+)(?:\s*[:.]\s*(\d+)(?:\s*[-–—~]\s*(\d+))?)?\s*$/u)
  if(!match)return {error:'format'}
  const book=referenceBookIndex.get(normalizeBookAlias(match[1]))
  if(!book)return {error:'format'}
  const chapter=Number(match[2]),verse=match[3]?Number(match[3]):1,endVerse=match[4]?Number(match[4]):verse
  if(!Number.isInteger(chapter)||chapter<1||chapter>book.chapters)return {error:'chapter'}
  const count=verseCounts[version]?.[book.code]?.[chapter-1]||0
  if(!Number.isInteger(verse)||verse<1||verse>count||endVerse<verse||endVerse>count)return {error:'verse'}
  return {book,chapter,verse}
}
function passageError(error,lang){
  if(error==='chapter')return lang==='ko'?'해당 장이 없습니다.':'ထိုအခန်းကြီး မရှိပါ။'
  if(error==='verse')return lang==='ko'?'해당 절이 없습니다.':'ထိုအခန်းငယ် မရှိပါ။'
  return lang==='ko'?'성경 이름과 장·절을 입력해 주세요. (예: 요 3:16)':'ကျမ်းအမည်၊ အခန်းကြီးနှင့် အခန်းငယ်နံပါတ်များကို ရိုက်ထည့်ပါ။ (ဥပမာ ယောဟန် ၃:၁၆)'
}
function QuickPassageForm({lang,version,onNavigate}){
  const [input,setInput]=useState('')
  const [error,setError]=useState('')
  const ko=lang==='ko'
  return <form style={{padding:'8px 14px 0',flexShrink:0}} onSubmit={e=>{
    e.preventDefault()
    const result=parsePassageReference(input,version)
    if(result.error){setError(result.error);return}
    onNavigate(result.book,result.chapter,result.verse)
  }}>
    <div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) auto',gap:8}}>
      <input className="search-input" type="text" aria-label={ko?'구절 바로 이동':'ကျမ်းပိုဒ်သို့ တိုက်ရိုက်သွားရန်'} placeholder={ko?'구절 이동 · 요 3:16 / John 3:16':'ကျမ်းပိုဒ်သို့ သွားရန် · ယောဟန် ၃:၁၆'} value={input} maxLength={120} autoComplete="off" enterKeyHint="go" onChange={e=>{setInput(e.target.value);setError('')}} style={{minWidth:0,minHeight:44,fontSize:16,padding:'8px 12px',margin:0}}/>
      <button type="submit" disabled={!input.trim()} style={{minHeight:44,border:0,borderRadius:10,background:'#216fc5',color:'#fff',font:'inherit',fontSize:13,fontWeight:700,padding:'8px 16px',opacity:input.trim()?1:.45}}>{ko?'이동':'သွားရန်'}</button>
    </div>
    {error&&<p role="alert" style={{margin:'4px 0 0',fontSize:12,color:'#b42318'}}>{passageError(error,lang)}</p>}
  </form>
}
function RecentPassages({lang,history,book,chapter,localBookName,onNavigate}){
  const seen=new Set([book.code+':'+chapter])
  const items=[]
  for(const entry of history){
    const b=books.find(item=>item.code===entry.book)
    const c=Number(entry.chapter)
    const key=entry.book+':'+c
    if(!b||!Number.isInteger(c)||c<1||c>b.chapters||seen.has(key))continue
    seen.add(key);items.push({book:b,chapter:c,key})
    if(items.length===5)break
  }
  if(!items.length)return null
  return <div style={{display:'flex',alignItems:'center',gap:7,padding:'7px 14px 0',flexShrink:0,minWidth:0}}>
    <span style={{flexShrink:0,fontSize:12,color:'#65738a',fontWeight:650}}>{lang==='ko'?'최근':'မကြာမီက'}</span>
    <div style={{display:'flex',alignItems:'center',gap:6,overflowX:'auto',minWidth:0,scrollbarWidth:'none'}}>
      {items.map(item=><button key={item.key} type="button" onClick={()=>onNavigate(item.book,item.chapter,1)} style={{flexShrink:0,whiteSpace:'nowrap',minHeight:34,border:'1px solid #dce4ee',background:'#fff',borderRadius:8,color:'#465970',font:'inherit',fontSize:12,padding:'5px 9px'}}>{localBookName(item.book)} {item.chapter}{lang==='ko'?'장':''}</button>)}
    </div>
  </div>
}

const newTestamentStart=books.findIndex(b=>b.code==='MAT')
const testamentBooks={OT:books.slice(0,newTestamentStart),NT:books.slice(newTestamentStart)}
const testamentOf=book=>testamentBooks.NT.some(b=>b.code===book.code)?'NT':'OT'
function useReaderSavedVersions(book,enabled,refresh){
  const [result,setResult]=useState(null)
  useEffect(()=>{
    if(!enabled){setResult(null);return}
    const controller=new AbortController()
    setResult(null)
    getSavedBibleVersionsForBook(book.code,translationList.map(item=>item.id),{signal:controller.signal}).then(versions=>{
      if(!controller.signal.aborted)setResult({code:book.code,versions})
    },()=>{
      if(!controller.signal.aborted)setResult({code:book.code,versions:[],error:true})
    })
    return ()=>controller.abort()
  },[book.code,enabled,refresh])
  return enabled&&result?.code===book.code?result:null
}

function VersionPickerSavedStatus({lang,bookTitle,status}){
  const ko=lang==='ko'
  return <div className="version-saved-summary" role="status">
    <HardDrive size={15} aria-hidden="true"/>
    <strong>{bookTitle}</strong>
    <span> · {status?.error?(ko?'저장 상태 확인 불가':'သိမ်းဆည်းမှု မစစ်နိုင်ပါ'):status?(ko?`저장된 역본 ${status.versions.length}/${translationList.length}`:`သိမ်းပြီး ဘာသာပြန် ${status.versions.length}/${translationList.length}`):(ko?'저장 확인 중…':'သိမ်းဆည်းမှု စစ်ဆေးနေသည်…')}</span>
  </div>
}
function ReaderVersionOption({lang,item,chosen,duplicate=false,status,offline,onChoose}){
  const ko=lang==='ko',known=Boolean(status&&!status.error),stored=known&&status.versions.includes(item.id)
  const availability=known?(stored?(ko?' · 오프라인 저장됨':' · အော့ဖ်လိုင်း သိမ်းပြီး'):(ko?' · 오프라인 미저장':' · အော့ဖ်လိုင်း မသိမ်းရသေး')):''
  const unavailable=offline&&known&&!stored
  const duplicateLabel=duplicate?(ko?' · 기본 역본':' · အဓိက ဘာသာပြန်ကျမ်း'):''
  return <button type="button" className={'version-option'+(chosen?' chosen':'')+(duplicate?' duplicate-version':'')+(unavailable?' unsaved-version':'')} aria-pressed={chosen} aria-label={item.label+availability+duplicateLabel} disabled={duplicate} onClick={onChoose}>
    <span className="version-option-label">{item.label}{duplicate?<small>{ko?'기본 역본':'အဓိက ဘာသာပြန်ကျမ်း'}</small>:unavailable&&<small>{ko?'미저장':'မသိမ်းရသေး'}</small>}</span>
    <span className="version-option-icons">{stored&&<HardDrive size={15} className="version-saved-icon" aria-hidden="true"/>}{chosen&&<Check size={18} aria-hidden="true"/>}</span>
  </button>
}
function ReaderRecovery({lang,bookTitle,version,otherVersion,saved,offline,downloading,downloadError,onRetry,onSave,onPause,onChoose,onDisableCompare}){
  const ko=lang==='ko'
  const choices=(saved?.versions||[]).filter(id=>id!==version&&id!==otherVersion)
  const buttonStyle={minHeight:40,justifyContent:'center',padding:'7px 10px',fontSize:12,whiteSpace:'normal'}
  return <div className="sample-notice" style={{display:'grid',gap:10,lineHeight:1.65}}>
    <div role="alert"><strong>{translationNames[version]} · {bookTitle}</strong><br/>{offline?(ko?'인터넷 연결이 없어 이 본문을 열지 못했습니다.':'အင်တာနက် မချိတ်ဆက်ထားသဖြင့် ဤကျမ်းစာကို ဖွင့်၍မရပါ။'):(ko?'본문을 열지 못했습니다. 다시 시도해 주세요.':'ကျမ်းစာကို ဖွင့်၍မရပါ။ ထပ်မံကြိုးစားပါ။')}</div>
    {!saved&&<span role="status">{ko?'다른 저장된 번역본 확인 중…':'သိမ်းထားသော အခြားဘာသာပြန်ကျမ်းများကို စစ်ဆေးနေသည်…'}</span>}
    {saved?.error&&<span>{ko?'기기 저장 상태를 확인하지 못했습니다.':'စက်တွင် သိမ်းဆည်းထားမှုကို မစစ်ဆေးနိုင်ပါ။'}</span>}
    {choices.length>0&&<div style={{display:'grid',gap:5}}>
      <strong style={{fontSize:12}}>{ko?'이 책을 저장한 다른 번역본':'ဤကျမ်းစာအုပ်အတွက် သိမ်းထားသော အခြားဘာသာပြန်ကျမ်းများ'}</strong>
      {choices.map(id=><button key={id} type="button" className="menu-return-button" style={buttonStyle} onClick={()=>onChoose(id)}>{translationNames[id]} ›</button>)}
    </div>}
    {offline&&saved&&!saved.error&&choices.length===0&&!onDisableCompare&&<span>{ko?'이 책의 다른 저장된 번역본이 없습니다.':'ဤကျမ်းစာအုပ်အတွက် အခြားဘာသာပြန်ကျမ်းများကို သိမ်းမထားပါ။'}</span>}
    <div style={{display:'flex',flexWrap:'wrap',gap:7}}>
      <button type="button" className="menu-return-button" style={buttonStyle} onClick={onRetry}>{ko?'다시 시도':'ထပ်မံကြိုးစားရန်'}</button>
      {onPause?<button type="button" className="menu-return-button" style={buttonStyle} onClick={onPause}>{ko?'저장 일시정지':'ခေတ္တရပ်ရန်'}</button>:!offline&&<button type="button" className="menu-return-button" style={buttonStyle} disabled={Boolean(downloading)} onClick={onSave}>{downloading===version?(ko?'저장 중…':'သိမ်းဆည်းနေသည်…'):(ko?'이 책 저장 후 열기':'ဤကျမ်းစာအုပ် သိမ်းပြီး ဖွင့်ရန်')}</button>}
      {onDisableCompare&&<button type="button" className="menu-return-button" style={buttonStyle} onClick={onDisableCompare}>{ko?'한 번역본만 보기':'ဘာသာပြန်ကျမ်း တစ်မျိုးတည်း ဖတ်ရန်'}</button>}
    </div>
    {downloadError&&<span role="alert" style={{color:'#b34949',fontSize:12}}>{downloadError}</span>}
  </div>
}
const emptySavedBooks=new Set()
function OfflineDownloadCard({item,lang,savedCodes,target,onTargetChange,localBookName,checking,downloading,error,storageError,onDownload,onPause}){
  const ko=lang==='ko',active=downloading===item.id,locked=Boolean(downloading)
  const totalSaved=books.filter(book=>savedCodes.has(book.code)).length
  const {target:targetBooks,total,completed}=offlineDownloadStatus(books,savedCodes,target.scope,target.code)
  const selectedBook=books.find(b=>b.code===target.code)||books[0]
  const testament=testamentOf(selectedBook)
  const complete=total>0&&completed===total
  const disabled=!active&&(checking||locked||complete||!total||Boolean(storageError))
  const selectStyle={minHeight:42,minWidth:0,width:'100%',border:'1px solid var(--line)',borderRadius:9,background:'var(--surface2)',color:'var(--text)',font:'inherit',fontSize:16,padding:'7px 9px'}
  return <div style={{display:'grid',gap:8,padding:'12px 0',borderBottom:'1px solid var(--line)'}}>
    <strong style={{fontSize:13}}>{item.label}</strong>
    <div role="status" aria-live="polite" style={{fontSize:12,color:'var(--muted)',lineHeight:1.6}}>
      {checking?(ko?'저장 상태 확인 중…':'သိမ်းဆည်းမှု စစ်ဆေးနေသည်…'):totalSaved===books.length?(ko?'66권 저장 완료 · 오프라인 읽기 가능':'၆၆ အုပ် သိမ်းပြီး · အင်တာနက်မလိုဘဲ ဖတ်နိုင်သည်'):(ko?`저장된 성경 ${totalSaved}/66권`:`သိမ်းပြီး ${totalSaved}/၆၆ အုပ်`)}
    </div>
    <ReadingProgressBar value={totalSaved} total={books.length} label={item.label}/>
    <label style={{display:'grid',gap:5,fontSize:12,fontWeight:600}}>
      {ko?'저장 범위':'သိမ်းဆည်းမည့် အပိုင်း'}
      <select aria-label={item.label+' '+(ko?'저장 범위':'သိမ်းဆည်းမည့် အပိုင်း')} value={target.scope} disabled={locked} onChange={e=>onTargetChange({...target,scope:e.target.value})} style={selectStyle}>
        <option value="all">{ko?'성경 전체 (66권)':'ကျမ်းစာတစ်အုပ်လုံး (၆၆ အုပ်)'}</option>
        <option value="OT">{ko?'구약 (39권)':'ဓမ္မဟောင်း (၃၉ အုပ်)'}</option>
        <option value="NT">{ko?'신약 (27권)':'ဓမ္မသစ် (၂၇ အုပ်)'}</option>
        <option value="book">{ko?'개별 성경 선택':'ကျမ်းစာအုပ် တစ်အုပ် ရွေးရန်'}</option>
      </select>
    </label>
    {target.scope==='book'&&<div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(0,2fr)',gap:7}}>
      <select aria-label={ko?'구약·신약':'ဓမ္မဟောင်း၊ ဓမ္မသစ်'} value={testament} disabled={locked} onChange={e=>onTargetChange({...target,code:testamentBooks[e.target.value][0].code})} style={selectStyle}>
        <option value="OT">{ko?'구약':'ဓမ္မဟောင်း'}</option><option value="NT">{ko?'신약':'ဓမ္မသစ်'}</option>
      </select>
      <select aria-label={ko?'저장할 성경':'သိမ်းဆည်းမည့် ကျမ်းစာအုပ်'} value={selectedBook.code} disabled={locked} onChange={e=>onTargetChange({...target,code:e.target.value})} style={selectStyle}>
        {testamentBooks[testament].map(b=><option key={b.code} value={b.code}>{savedCodes.has(b.code)?'✓ ':''}{localBookName(b)}</option>)}
      </select>
    </div>}
    {target.scope!=='all'&&<div role="status" aria-live="polite" style={{display:'grid',gap:5,fontSize:12,color:'var(--muted)'}}>
      {checking?(ko?'선택 범위 확인 중…':'ရွေးချယ်ထားသော အပိုင်း စစ်ဆေးနေသည်…'):(ko?`선택 범위 ${completed}/${total}권 저장`:`ရွေးချယ်ထားသော အပိုင်း ${completed}/${total} အုပ် သိမ်းပြီး`)}
      <ReadingProgressBar value={completed} total={total} label={ko?'선택 범위 저장률':'ရွေးချယ်ထားသော အပိုင်း သိမ်းဆည်းမှု'}/>
    </div>}
    {error&&<p role="alert" style={{margin:0,fontSize:12,color:'#b34949',lineHeight:1.6}}>{error}</p>}
    <button type="button" disabled={disabled} onClick={()=>active?onPause():onDownload(item.id,targetBooks)} style={{minHeight:43,background:'#286fbd',border:0,borderRadius:10,color:'#fff',padding:'9px 13px',font:'inherit',fontSize:13,fontWeight:700,opacity:disabled?0.55:1}}>
      {active?(ko?'일시정지':'ခေတ္တရပ်ရန်'):complete?(ko?'저장 완료':'သိမ်းပြီးပါပြီ'):completed?(ko?'이어서 다운로드':'ဆက်လက် ဒေါင်းလုဒ်လုပ်ရန်'):(ko?'오프라인 저장':'အော့ဖ်လိုင်း သိမ်းရန်')}
    </button>
  </div>
}
function nextUnreadChapter(group,completed){
  for(const b of group)for(let chapter=1;chapter<=b.chapters;chapter++)if(!completed.has(chapterKey(b,chapter)))return {book:b,chapter}
  return null
}
function ReadingProgressBar({value,total,label}){
  const percent=total?Math.min(100,100*value/total):0
  return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={value} style={{height:7,borderRadius:6,background:'var(--surface2)',overflow:'hidden',minWidth:0}}>
    <div style={{height:'100%',width:percent+'%',background:'#3179c8',borderRadius:6}}/>
  </div>
}
function ChapterCompletion({lang,book,chapter,records,year,today,goal,order,localBookName,onNavigate,onToggle,onTracker,persistError}){
  const ko=lang==='ko'
  const key=chapterKey(book,chapter)
  const isComplete=hasReadingRecord(records,key)
  const stamp=records[key]
  const daily=useMemo(()=>currentReadingGoal(records,today,goal,order),[records,today,goal,order])
  return <div style={{padding:'12px 0 20px',display:'grid',gap:7}}>
    <div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) auto',gap:8}}>
      <button type="button" aria-pressed={isComplete} aria-label={isComplete?(ko?'이 장 통독 완료 취소':'ဤအခန်းကို ဖတ်ပြီးဟု မှတ်ထားခြင်းမှ ပယ်ဖျက်ရန်'):(ko?'이 장 통독 완료':'ဤအခန်းကို ဖတ်ပြီးဟု မှတ်ရန်')} onClick={()=>onToggle(book,chapter,!isComplete)} style={{display:'flex',alignItems:'center',justifyContent:'center',gap:7,minWidth:0,minHeight:46,border:'1px solid '+(isComplete?'#3179c8':'var(--line)'),borderRadius:11,background:isComplete?'var(--surface2)':'var(--surface)',color:isComplete?'var(--accent)':'var(--text)',font:'inherit',fontSize:13,fontWeight:700,padding:'8px 10px'}}>
        <span aria-hidden="true" style={{display:'grid',placeItems:'center',width:19,height:19,flexShrink:0,border:'1.5px solid '+(isComplete?'#3179c8':'var(--muted)'),borderRadius:5,background:isComplete?'#3179c8':'transparent',color:'#fff'}}>{isComplete&&<Check size={14}/>}</span><span style={{display:'grid',gap:3,lineHeight:1.45,textAlign:'start'}}><strong style={{fontSize:13}}>{isComplete?(ko?'이 장 통독 완료됨':'ဤအခန်းကို ဖတ်ပြီးပါပြီ'):(ko?'이 장 통독 완료':'ဤအခန်းကို ဖတ်ပြီးဟု မှတ်ရန်')}</strong><small style={{fontSize:11,fontWeight:500,color:'var(--muted)'}}>{isComplete?formatReadingDate(stamp,lang):(ko?year+'년 통독 기록에 추가':year+' ခုနှစ် ဖတ်ရှုမှုမှတ်တမ်း')}</small></span>
      </button>
      <button type="button" onClick={onTracker} style={{minHeight:46,border:'1px solid var(--line)',borderRadius:11,background:'var(--surface)',color:'var(--text)',font:'inherit',fontSize:13,fontWeight:650,padding:'8px 12px',display:'flex',alignItems:'center',gap:5}}><CalendarDays size={16}/>{ko?'통독표':'ဖတ်ရှုမှုစာရင်း'}</button>
    </div>
    {order!=='mcheyne'&&<div style={{display:'grid',gap:6,paddingTop:4}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8,fontSize:12}}><span style={{color:'var(--muted)'}}>{ko?'오늘 통독':'ယနေ့ ဖတ်ရှုမှု'}</span><strong style={{color:'var(--accent)'}}>{daily.count} / {daily.goal}{ko?'장':' အခန်း'}{daily.remaining===0?(ko?' · 목표 달성':' · ပြည့်မီ') : ''}</strong></div>
      <ReadingProgressBar label={ko?'오늘 통독 진행률':'ယနေ့ ဖတ်ရှုမှု ရာခိုင်နှုန်း'} value={Math.min(daily.count,daily.goal)} total={daily.goal}/>
      {isComplete&&daily.next&&<button type="button" className="menu-return-button" onClick={()=>onNavigate(daily.next.book,daily.next.start,1)} style={{width:'100%',minHeight:43,justifyContent:'space-between',gap:8,textAlign:'start'}}><span style={{display:'flex',alignItems:'center',gap:6,minWidth:0}}><BookOpen size={16} style={{flexShrink:0}}/><span>{daily.remaining===0?(ko?'더 읽기':'ဆက်ဖတ်ရန်'):(ko?'다음 미완료 장':'မဖတ်ရသေးသော အခန်း')} · {localBookName(daily.next.book)} {ko?daily.next.start+'장':'အခန်းကြီး '+daily.next.start}</span></span><ChevronRight size={16} style={{flexShrink:0}}/></button>}
    </div>}
    {persistError&&<p role="alert" style={{fontSize:12,color:'var(--muted)',margin:0}}>{ko?'기기 저장 공간을 확인해 주세요. 완료 기록 저장에 실패했습니다.':'မှတ်တမ်း သိမ်း၍မရပါ။ စက်၏ နေရာလွတ်ကို စစ်ဆေးပါ။'}</p>}
  </div>
}
function ReadingGoalCard({lang,annual,records,today,goal,order,onGoalChange,completed,localBookName,onNavigate}){
  const ko=lang==='ko'
  const date=new Date(today+'T12:00:00')
  const activity=readingActivity(annual,today)
  const count=activity.todayCount
  const remaining=Math.max(0,goal-count)
  const plan=planUnreadChapters(records,remaining,order,today)
  const plannedCount=plan.reduce((sum,range)=>sum+range.end-range.start+1,0)
  const next=remaining===0?planUnreadChapters(records,1,order,today)[0]:null
  const required=remainingDailyChapters(completed,date)
  return <section style={{display:'grid',gap:10,border:'1px solid var(--line)',borderRadius:14,background:'var(--surface)',padding:14}}>
    <label style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,fontSize:13,fontWeight:700}}>
      <span>{ko?'하루 통독 목표':'နေ့စဉ် ဖတ်ရှုမှု ရည်မှန်းချက်'}</span>
      <select aria-label={ko?'하루 통독 목표':'နေ့စဉ် ဖတ်ရှုမှု ရည်မှန်းချက်'} value={goal} onChange={e=>onGoalChange(Number(e.target.value))} style={{minHeight:42,border:'1px solid var(--line)',borderRadius:9,background:'var(--surface2)',color:'var(--text)',font:'inherit',fontSize:16,padding:'7px 11px'}}>{Array.from({length:30},(_,i)=>i+1).map(n=><option key={n} value={n}>{n}{ko?'장':' အခန်း'}</option>)}</select>
    </label>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:10,fontSize:13}}><span>{ko?'오늘 읽은 장':'ယနေ့ ဖတ်ပြီးသော အခန်း'}</span><strong style={{fontSize:16,color:'var(--accent)'}}>{count} / {goal}{ko?'장':' အခန်း'}</strong></div>
    {completed<bibleChapterTotal&&<small>{ko?'하루 목표 기준 완독 예상일':'နေ့စဉ် ရည်မှန်းချက်အရ ပြီးမည့်ရက်'} · {readingDateKey(new Date(date.getFullYear(),date.getMonth(),date.getDate()+Math.ceil(Math.max(0,bibleChapterTotal-completed-remaining)/goal)))}</small>}
    <ReadingProgressBar label={ko?'오늘 통독 목표':'ယနေ့ ဖတ်ရှုမှု ရည်မှန်းချက်'} value={Math.min(count,goal)} total={goal}/>
    {count>=goal&&<small role="status" style={{color:'var(--accent)',fontWeight:700}}>{ko?'오늘 목표를 달성했습니다!':'ယနေ့ ရည်မှန်းချက် ပြည့်မီပါပြီ။'}</small>}
    {plannedCount>0&&<div style={{display:'grid',gap:6,borderTop:'1px solid var(--line)',paddingTop:10}}>
      <div style={{display:'flex',alignItems:'baseline',justifyContent:'space-between',gap:8,fontSize:13}}>
        <strong>{ko?'오늘 남은 읽기':'ယနေ့ ဆက်ဖတ်ရန်'}</strong>
        <small style={{color:'var(--muted)',fontSize:12}}>{plannedCount}{ko?'장':' အခန်း'}</small>
      </div>
      {plan.map(({book,start,end})=><button type="button" key={chapterKey(book,start)} className="menu-return-button" onClick={()=>onNavigate(book,start,1)} style={{width:'100%',minHeight:43,justifyContent:'space-between',gap:6,textAlign:'start'}}><span style={{display:'flex',alignItems:'center',gap:6,minWidth:0}}><BookOpen size={16} style={{flexShrink:0}}/><span>{localBookName(book)} {ko?start+(end!==start?'~'+end:'')+'장':'အခန်းကြီး '+start+(end!==start?'–'+end:'')}</span></span><ChevronRight size={17} style={{flexShrink:0}}/></button>)}
    </div>}
    {next&&<button type="button" className="menu-return-button" onClick={()=>onNavigate(next.book,next.start,1)} style={{width:'100%',minHeight:43,justifyContent:'space-between',gap:6,textAlign:'start'}}><span>{ko?'더 읽기':'ဆက်ဖတ်ရန်'} · {localBookName(next.book)} {ko?next.start+'장':'အခန်းကြီး '+next.start}</span><ChevronRight size={17} style={{flexShrink:0}}/></button>}
    <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:7,borderTop:'1px solid var(--line)',paddingTop:11}}>
      <div style={{display:'grid',gap:4,overflowWrap:'anywhere',fontSize:12}} title={ko?'오늘 또는 어제까지 하루 이상 통독을 이어 온 날짜 수':'ယနေ့ သို့မဟုတ် မနေ့ကအထိ ဆက်တိုက် ဖတ်ခဲ့သော ရက်အရေအတွက်'}><span style={{color:'var(--muted)'}}>{ko?'연속 통독일':'ဆက်တိုက် ဖတ်ရှုမှု'}</span><strong style={{fontSize:17,color:'var(--accent)'}}>{activity.streak}{ko?'일':' ရက်'}</strong></div>
      <div style={{display:'grid',gap:4,overflowWrap:'anywhere',fontSize:12}} title={ko?'월요일부터 일요일까지':'တနင်္လာနေ့မှ တနင်္ဂနွေနေ့အထိ'}><span style={{color:'var(--muted)'}}>{ko?'이번 주 통독':'ယခုအပတ် ဖတ်ရှုမှု'}</span><strong style={{fontSize:15,color:'var(--text)'}}>{activity.weekDays}{ko?'일':' ရက်'} · {activity.weekChapters}{ko?'장':' အခန်း'}</strong></div>
    </div>
    <small style={{color:'var(--muted)',lineHeight:1.6}}>{required? (ko?'올해 완독하려면 남은 기간 하루 평균 '+required+'장 필요':'ယခုနှစ်အတွင်း အစအဆုံး ဖတ်ပြီးရန် တစ်နေ့လျှင် ပျမ်းမျှ '+required+' အခန်း ဖတ်ရန် လိုပါသည်။'):(ko?'올해 통독을 완료했습니다.':'ယခုနှစ် ဖတ်ရှုမှု ပြီးစီးပါပြီ။')}</small>
  </section>
}
function CalendarRecordEditor({lang,today,entry,label,onSave,onClose}){
  const ko=lang==='ko'
  const [date,setDate]=useState(entry.stamp.slice(0,10))
  const [confirmRemove,setConfirmRemove]=useState(false)
  const [error,setError]=useState(false)
  const [busy,setBusy]=useState(false)
  const inputStyle={width:'100%',boxSizing:'border-box',minWidth:0,minHeight:43,border:'1px solid var(--line)',borderRadius:9,background:'var(--surface2)',color:'var(--text)',font:'inherit',fontSize:16,padding:'6px 9px'}
  const buttonStyle={minHeight:42,justifyContent:'center',flex:1,padding:'8px 9px'}
  const save=async remove=>{
    if(busy)return
    setBusy(true)
    try{await onSave({key:entry.key,previousStamp:entry.stamp,date,remove})}
    catch{setError(true)}
    finally{setBusy(false)}
  }
  const valid=date&&date>=today.slice(0,4)+'-01-01'&&date<=today&&date!==entry.stamp.slice(0,10)
  return <div style={{display:'grid',gap:9,border:'1px solid var(--line)',borderRadius:10,background:'var(--surface2)',padding:10}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:6}}><strong style={{fontSize:13}}>{label}</strong><button type="button" aria-label={ko?'수정 닫기':'ပြင်ဆင်မှုကို ပိတ်ရန်'} disabled={busy} onClick={onClose} style={{display:'grid',placeItems:'center',width:42,minHeight:42,color:'var(--muted)',border:0,borderRadius:7,background:'transparent'}}><X size={17}/></button></div>
    {!confirmRemove?<form onSubmit={e=>{e.preventDefault();if(valid)save(false)}} style={{display:'grid',gap:8}}>
      <label style={{display:'grid',gap:5,fontSize:12,fontWeight:650}}>{ko?'통독 날짜 변경':'ဖတ်ခဲ့သည့် ရက်စွဲကို ပြင်ရန်'}<input type="date" aria-label={ko?'변경할 통독 날짜':'ဖတ်ခဲ့သည့် ရက်စွဲအသစ်'} min={today.slice(0,4)+'-01-01'} max={today} value={date} required disabled={busy} onChange={e=>{setDate(e.target.value);setError(false)}} style={inputStyle}/></label>
      <div style={{display:'flex',gap:7}}>
        <button type="button" className="menu-return-button" disabled={busy} onClick={()=>{setConfirmRemove(true);setError(false)}} style={{...buttonStyle,color:'var(--text)'}}>{ko?'완료 취소':'ဖတ်ရှုမှုမှတ်တမ်း ဖျက်ရန်'}</button>
        <button type="submit" disabled={busy||!valid} className="menu-return-button" style={{...buttonStyle,background:valid?'#216fc5':'var(--surface)',color:valid?'#fff':'var(--muted)',opacity:valid?1:.65}}>{ko?'날짜 저장':'ရက်စွဲ သိမ်းရန်'}</button>
      </div>
    </form>:<div style={{display:'grid',gap:8}}>
      <p style={{fontSize:13,lineHeight:1.5,margin:0}}>{ko?'이 장의 올해 통독 완료 기록을 취소할까요?': 'ဤအခန်းအတွက် ယခုနှစ် ဖတ်ရှုမှုမှတ်တမ်းကို ဖျက်မလား။'}</p>
      <div style={{display:'flex',gap:7}}><button type="button" className="menu-return-button" style={buttonStyle} disabled={busy} onClick={()=>{setConfirmRemove(false);setError(false)}}>{ko?'유지':'မပယ်ဖျက်ပါ'}</button><button type="button" className="menu-return-button" style={{...buttonStyle,background:'#a32d35',borderColor:'#a32d35',color:'#fff'}} disabled={busy} onClick={()=>save(true)}>{ko?'완료 기록 취소':'မှတ်တမ်းကို ဖျက်ရန်'}</button></div>
    </div>}
    {error&&<small role="alert" style={{color:'var(--muted)',lineHeight:1.5}}>{ko?'저장하지 못했습니다. 기록이 바뀌었거나 저장 공간이 부족할 수 있습니다.':'သိမ်း၍ မရပါ။ မှတ်တမ်း ပြောင်းသွားခြင်း သို့မဟုတ် နေရာလွတ် မလုံလောက်ခြင်း ဖြစ်နိုင်ပါသည်။'}</small>}
  </div>
}

function ReadingCalendar({lang,year,currentYear,today,records,annual,viewBook,viewChapter,localBookName,onNavigate,onEditRecord,onRecord,initialMonth}){
  const ko=lang==='ko'
  const dated=Object.values(records).filter(Boolean).sort()
  const monthPrefix=initialMonth?year+'-'+String(initialMonth).padStart(2,'0')+'-':''
  const initial=monthPrefix?(today.startsWith(monthPrefix)?today:(dated.filter(stamp=>stamp.startsWith(monthPrefix)).at(-1)?.slice(0,10)||monthPrefix+'01')):year===currentYear?today:(dated.at(-1)?.slice(0,10)||year+'-01-01')
  const [month,setMonth]=useState(()=>Number(initial.slice(5,7)))
  const [selected,setSelected]=useState(initial)
  const [editing,setEditing]=useState(null)
  const [adding,setAdding]=useState(false)
  const [notice,setNotice]=useState('')
  const editable=year===currentYear&&selected<=today
  const chooseDate=value=>{setSelected(value);setEditing(null);setAdding(false);setNotice('')}
  const stats=monthReadingStats(records,year,month)
  const prefix=year+'-'+String(month).padStart(2,'0')+'-'
  const weekdays=ko?['일','월','화','수','목','금','토']:['နွေ','လာ','ဂါ','ဟူး','တေး','ကြာ','နေ']
  const moveMonth=delta=>{
    const next=month+delta
    if(next<1||next>12)return
    setMonth(next)
    chooseDate(year+'-'+String(next).padStart(2,'0')+'-01')
  }
  const picked=stats.dates.get(selected)||[]
  const saveEdit=async values=>{
    const result=await onEditRecord(values)
    setEditing(null)
    if(!result.removed&&result.changed){setMonth(Number(values.date.slice(5,7)));setSelected(values.date)}
    setNotice(result.removed?(ko?'통독 완료 기록을 취소했습니다.':'ဖတ်ရှုမှုမှတ်တမ်းကို ဖျက်ပြီးပါပြီ။'):(ko?'통독 날짜를 수정했습니다.':'ဖတ်ခဲ့သည့်ရက်စွဲကို ပြင်ပြီးပါပြီ။'))
  }
  return <section style={{display:'grid',gap:13,border:'1px solid var(--line)',borderRadius:14,background:'var(--surface)',padding:13}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
      <button type="button" disabled={month===1} aria-label={ko?'이전 달':'ယခင်လ'} onClick={()=>moveMonth(-1)} className="menu-return-button" style={{minWidth:40,minHeight:40,opacity:month===1?.4:1}}><ChevronLeft size={17}/></button>
      <strong style={{fontSize:16}}>{ko?year+'년 '+month+'월':year+' / '+month}</strong>
      <button type="button" disabled={month===12} aria-label={ko?'다음 달':'နောက်လ'} onClick={()=>moveMonth(1)} className="menu-return-button" style={{minWidth:40,minHeight:40,opacity:month===12?.4:1}}><ChevronRight size={17}/></button>
    </div>
    <div style={{display:'flex',justifyContent:'space-between',gap:8,fontSize:13,color:'var(--muted)'}}><span>{ko?'읽은 날':'ဖတ်ခဲ့သောရက်'} <strong>{stats.days}{ko?'일':' ရက်'}</strong></span><span>{ko?'완료한 장':'ဖတ်ပြီးသော အခန်း'} <strong>{stats.chapters}{ko?'장':' အခန်း'}</strong></span></div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(7,minmax(0,1fr))',gap:4}}>
      {weekdays.map((d,i)=><span key={i} style={{textAlign:'center',fontSize:11,color:'var(--muted)',padding:'4px 0'}}>{d}</span>)}
      {Array.from({length:stats.firstWeekday},(_,i)=><span key={'empty'+i}/>)}
      {Array.from({length:stats.numDays},(_,i)=>{
        const day=i+1,key=prefix+String(day).padStart(2,'0'),count=stats.dates.get(key)?.length||0,active=selected===key
        return <button type="button" key={key} aria-label={key+' · '+count+(ko?'장 완료':' အခန်း ဖတ်ပြီး')} aria-pressed={active} aria-current={key===today?'date':undefined} onClick={()=>chooseDate(key)} style={{minWidth:0,minHeight:45,padding:'3px 0',border:'1px solid '+(active?'var(--accent)':key===today?'var(--accent)':'var(--line)'),borderRadius:7,background:active?'#216fc5':count?'var(--surface2)':'var(--surface)',color:active?'#fff':count?'var(--accent)':'var(--text)',font:'inherit',fontSize:13,display:'grid',placeItems:'center',alignContent:'center',gap:1,fontWeight:count||active?700:400}}>
          <span>{day}</span><small style={{fontSize:10,minHeight:12}}>{count>0?count:''}</small>
        </button>
      })}
    </div>
    <div style={{borderTop:'1px solid var(--line)',paddingTop:11,display:'grid',gap:6}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:7,flexWrap:'wrap'}}>
        <strong style={{fontSize:13}}>{selected} · {picked.length}{ko?'장 완료':' အခန်း ဖတ်ပြီး'}</strong>
        {editable&&<button type="button" className="menu-return-button" aria-expanded={adding} onClick={()=>{setAdding(v=>!v);setEditing(null);setNotice('')}} style={{minHeight:40,fontSize:12}}>{adding?(ko?'추가 닫기':'ပိတ်ရန်'):(ko?'+ 기록 추가':'+ မှတ်တမ်း ထည့်ရန်')}</button>}
      </div>
      {notice&&<small role="status" style={{color:'var(--accent)',fontWeight:700}}>{notice}</small>}
      {adding&&editable&&<ReadingEntryForm key={selected} lang={lang} annual={annual} today={today} initialDate={selected} viewBook={viewBook} viewChapter={viewChapter} localBookName={localBookName} onSave={onRecord} onClose={()=>setAdding(false)}/>}
      {picked.length?picked.map(({key,stamp})=>{
        const [code,chapter]=key.split(':'),b=books.find(item=>item.code===code)
        if(!b)return null
        const label=localBookName(b)+' '+(ko?chapter+'장':'အခန်းကြီး '+chapter)
        const open=editing===key
        return <div key={key} style={{display:'grid',gap:6}}>
          <div style={{display:'grid',gridTemplateColumns:editable?'minmax(0,1fr) auto':'minmax(0,1fr)',alignItems:'stretch',gap:5}}>
            <button type="button" className="book-result" onClick={()=>onNavigate(b,Number(chapter),1)} style={{minHeight:43,minWidth:0,textAlign:'start'}}><BookOpen size={17}/><span>{label}{stamp.length>10&&<small style={{display:'block',color:'var(--muted)',fontSize:11}}>{stamp.slice(11,16)}</small>}</span><ChevronRight size={16}/></button>
            {editable&&<button type="button" aria-label={label+(ko?' 통독 기록 수정':' ဖတ်ရှုမှုမှတ်တမ်း ပြင်ရန်')} aria-expanded={open} onClick={()=>{setEditing(open?null:key);setAdding(false);setNotice('')}} style={{width:43,minHeight:43,border:'1px solid var(--line)',borderRadius:9,color:'var(--accent)',background:'var(--surface2)',display:'grid',placeItems:'center'}}><NotebookPen size={17}/></button>}
          </div>
          {open&&editable&&<CalendarRecordEditor key={key+'-'+stamp} lang={lang} today={today} entry={{key,stamp}} label={label} onSave={saveEdit} onClose={()=>setEditing(null)}/>}
        </div>
      }):<small style={{color:'var(--muted)'}}>{ko?'이 날짜의 통독 기록이 없습니다.':'ဤရက်တွင် ဖတ်ရှုမှုမှတ်တမ်း မရှိပါ။'}</small>}
    </div>
    {stats.unknown>0&&<small style={{color:'var(--muted)',lineHeight:1.6}}>{ko?'날짜 미상인 기존 '+stats.unknown+'장은 연간 통독률에만 포함됩니다.':'ရက်စွဲမသိသော '+stats.unknown+' အခန်းကို နှစ်အလိုက် ဖတ်ရှုမှုစာရင်းတွင်သာ ထည့်တွက်ထားပါသည်။'}</small>}
  </section>
}

function ReadingSummaryShare({lang,year,stats}){
  const ko=lang==='ko'
  const [open,setOpen]=useState(false)
  const [period,setPeriod]=useState('annual')
  const [message,setMessage]=useState('')
  const [failed,setFailed]=useState(false)
  const [busy,setBusy]=useState(false)
  const preview=useRef(null)
  const report=formatReadingSummary(stats,year,lang,period==='annual'?null:Number(period))
  const canShare=typeof navigator!=='undefined'&&typeof navigator.share==='function'
  useEffect(()=>{setMessage('');setFailed(false)},[year,period,lang,report.text])
  const choosePeriod=value=>{setPeriod(value);setMessage('');setFailed(false)}
  const copy=async()=>{
    if(busy)return
    setBusy(true)
    try{
      if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable')
      await navigator.clipboard.writeText(report.text)
      setMessage(ko?'통독 현황을 복사했습니다.':'ဖတ်ရှုမှုစာရင်းကို ကူးယူပြီးပါပြီ။')
      setFailed(false)
    }catch{
      preview.current?.focus()
      preview.current?.select()
      setMessage(ko?'자동 복사가 되지 않았습니다. 아래 선택된 내용을 직접 복사해 주세요.':'အလိုအလျောက် မကူးယူနိုင်ပါ။ ရွေးထားသော စာသားကို ကူးယူပါ။')
      setFailed(true)
    }finally{setBusy(false)}
  }
  const share=async()=>{
    if(busy||!canShare)return
    setBusy(true)
    try{
      await navigator.share({title:report.title,text:report.text})
      setMessage('')
      setFailed(false)
    }catch(error){
      if(error?.name!=='AbortError'){
        setMessage(ko?'공유 메뉴를 열 수 없습니다. 복사 버튼을 이용해 주세요.':'မျှဝေမှု မဖွင့်နိုင်ပါ။ ကူးယူရန် ခလုတ်ကို သုံးပါ။')
        setFailed(true)
      }
    }finally{setBusy(false)}
  }
  return <div style={{display:'grid',gap:9}}>
    <button type="button" className="menu-return-button" aria-expanded={open} aria-controls={open?'reading-share-panel':undefined} onClick={()=>{setOpen(v=>!v);setMessage('');setFailed(false)}} style={{width:'100%',minHeight:44,justifyContent:'space-between',gap:7,textAlign:'start'}}>
      <span style={{display:'flex',alignItems:'center',gap:7}}><Share2 size={17}/>{ko?'통독 현황 공유':'ဖတ်ရှုမှုစာရင်း မျှဝေရန်'}</span>{open?<ChevronDown size={17}/>:<ChevronRight size={17}/>}
    </button>
    {open&&<section id="reading-share-panel" style={{display:'grid',gap:9,border:'1px solid var(--line)',borderRadius:12,background:'var(--surface)',padding:12}}>
      <label style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,fontSize:13,fontWeight:650}}><span>{ko?'공유 기간':'မျှဝေမည့်ကာလ'}</span><select aria-label={ko?'공유 기간':'မျှဝေမည့်ကာလ'} value={period} onChange={e=>choosePeriod(e.target.value)} style={{minWidth:0,minHeight:42,border:'1px solid var(--line)',borderRadius:9,background:'var(--surface2)',color:'var(--text)',font:'inherit',fontSize:16,padding:'7px 9px'}}><option value="annual">{ko?'연간 전체':'တစ်နှစ်လုံး'}</option>{stats.months.map(({month})=><option key={month} value={month}>{ko?month+'월':month+' လ'}</option>)}</select></label>
      <textarea ref={preview} aria-label={ko?'통독 현황 공유 미리보기':'မျှဝေမည့်စာရင်း အကြိုကြည့်ရန်'} readOnly value={report.text} rows={period==='annual'?10:6} style={{width:'100%',boxSizing:'border-box',resize:'vertical',minWidth:0,border:'1px solid var(--line)',borderRadius:9,background:'var(--surface2)',color:'var(--text)',font:'inherit',fontSize:14,lineHeight:1.65,padding:10}}/>
      <div style={{display:'grid',gridTemplateColumns:canShare?'repeat(2,minmax(0,1fr))':'minmax(0,1fr)',gap:7}}>
        <button type="button" disabled={busy} className="menu-return-button" onClick={copy} style={{minHeight:44,justifyContent:'center',gap:6}}><Copy size={17}/>{ko?'복사':'ကူးယူရန်'}</button>
        {canShare&&<button type="button" disabled={busy} className="menu-return-button" onClick={share} style={{minHeight:44,justifyContent:'center',gap:6,background:'#216fc5',borderColor:'#216fc5',color:'#fff'}}><Share2 size={17}/>{ko?'공유':'မျှဝေရန်'}</button>}
      </div>
      {message&&<small role={failed?'alert':'status'} style={{lineHeight:1.5,color:failed?'var(--muted)':'var(--accent)'}}>{message}</small>}
    </section>}
  </div>
}

function ReadingStatistics({lang,year,records,onMonth}){
  const ko=lang==='ko'
  const stats=useMemo(()=>annualReadingStats(records,year),[records,year])
  const peak=Math.max(1,...stats.months.map(m=>m.chapters))
  const chapterUnit=ko?'장':' အခန်း',dayUnit=ko?'일':' ရက်'
  const testamentStats=[{id:'OT',label:ko?'구약':'ဓမ္မဟောင်း',data:stats.old},{id:'NT',label:ko?'신약':'ဓမ္မသစ်',data:stats.newer}]
  const metrics=[{label:ko?'통독한 날짜 수':'ဖတ်ခဲ့သောရက်',value:stats.days+dayUnit},{label:ko?'최장 연속 통독':'ဆက်တိုက်ဖတ်ခဲ့သည့် အများဆုံးရက်',value:stats.longest+dayUnit},{label:ko?'남은 장':'ဖတ်ရန်ကျန်သော အခန်း',value:stats.remaining.toLocaleString()+chapterUnit}]
  return <section aria-label={ko?'연간 통독 통계':'နှစ်အလိုက် ဖတ်ရှုမှုစာရင်းအင်း'} style={{display:'grid',gap:13}}>
    <div style={{display:'grid',gap:10,border:'1px solid var(--line)',borderRadius:14,background:'var(--surface)',padding:14}}>
      {testamentStats.map(({id,label,data})=><div key={id} style={{display:'grid',gap:6}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8,flexWrap:'wrap',fontSize:13}}><strong>{label}</strong><strong style={{color:'var(--accent)'}}>{data.chapters} / {data.total}{chapterUnit} · {(data.chapters*100/data.total).toFixed(1)}%</strong></div>
        <ReadingProgressBar label={label+(ko?' 통독률':' ဖတ်ရှုမှု ရာခိုင်နှုန်း')} value={data.chapters} total={data.total}/>
        <small style={{color:'var(--muted)',fontSize:11}}>{ko?'완독':'ဖတ်ပြီး'} {data.finished} / {data.books}{ko?'권':' အုပ်'}</small>
      </div>)}
      <div style={{borderTop:'1px solid var(--line)',paddingTop:12,display:'grid',gap:8}}>
        {metrics.map(({label,value})=><div key={label} style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8,fontSize:13}}><span style={{color:'var(--muted)'}}>{label}</span><strong style={{fontSize:16,textAlign:'end',flexShrink:0}}>{value}</strong></div>)}
      </div>
    </div>
    <ReadingSummaryShare key={year} lang={lang} year={year} stats={stats}/>
    <div style={{display:'grid',gap:7,border:'1px solid var(--line)',borderRadius:14,background:'var(--surface)',padding:14}}>
      <h2 style={{fontSize:15,margin:0}}>{ko?year+'년 월별 통독':year+' ခုနှစ် လအလိုက် ဖတ်ရှုမှု'}</h2>
      <small style={{color:'var(--muted)',lineHeight:1.5}}>{ko?'월을 선택하면 해당 달의 통독 달력을 볼 수 있습니다.':'လကို ရွေးလျှင် ထိုလ၏ ဖတ်ရှုမှု ပြက္ခဒိန်ကို ကြည့်နိုင်ပါသည်။'}</small>
      <div style={{display:'grid',gap:2}}>
        {stats.months.map(({month,days,chapters})=><button type="button" key={month} aria-label={(ko?month+'월':month+' လ')+' · '+chapters+chapterUnit+' · '+days+dayUnit+(ko?' 읽음, 달력 열기':' ဖတ်ခဲ့သည်၊ ပြက္ခဒိန်ဖွင့်ရန်')} onClick={()=>onMonth(month)} style={{display:'grid',gridTemplateColumns:'40px minmax(0,1fr) 72px 16px',alignItems:'center',gap:7,minHeight:43,border:0,background:'transparent',color:'var(--text)',font:'inherit',fontSize:12,textAlign:'start',padding:'4px 0'}}>
          <strong>{ko?month+'월':month+' လ'}</strong><div aria-hidden="true" style={{height:9,background:'var(--surface2)',borderRadius:5,overflow:'hidden'}}><div style={{width:chapters/peak*100+'%',height:'100%',background:'#3179c8',borderRadius:5}}/></div><span style={{textAlign:'end',fontVariantNumeric:'tabular-nums',fontWeight:chapters?700:400,color:chapters?'var(--text)':'var(--muted)'}}>{chapters}{chapterUnit}</span><ChevronRight size={15} style={{color:'var(--muted)'}}/>
        </button>)}
      </div>
      {stats.undated>0&&<small style={{color:'var(--muted)',lineHeight:1.6}}>{ko?'날짜 미상인 기존 '+stats.undated+'장은 월별 통계와 연속 통독일에서 제외됩니다.':'ရက်စွဲမသိသော '+stats.undated+' အခန်းကို လအလိုက်နှင့် ဆက်တိုက်ဖတ်ရှုမှု စာရင်းတွင် မထည့်တွက်ပါ။'}</small>}
    </div>
  </section>
}

function ReadingEntryForm({lang,annual,today,initialDate=today,viewBook,viewChapter,localBookName,onSave,onClose}){
  const ko=lang==='ko'
  const [code,setCode]=useState(viewBook.code)
  const [start,setStart]=useState(String(viewChapter))
  const [end,setEnd]=useState(String(viewChapter))
  const [date,setDate]=useState(initialDate)
  const [updateExisting,setUpdateExisting]=useState(false)
  const [message,setMessage]=useState('')
  const [error,setError]=useState(false)
  const [busy,setBusy]=useState(false)
  const selectedBook=books.find(b=>b.code===code)||books[0]
  const minDate=today.slice(0,4)+'-01-01'
  const inputStyle={width:'100%',boxSizing:'border-box',minWidth:0,minHeight:43,border:'1px solid var(--line)',borderRadius:9,background:'var(--surface2)',color:'var(--text)',font:'inherit',fontSize:16,padding:'6px 9px'}
  const labelStyle={display:'grid',gap:5,fontSize:12,fontWeight:650,minWidth:0}
  const values={bookCode:code,start:Number(start),end:Number(end),date,updateExisting}
  let preview=null
  try{preview=recordReadingRange(annual,{...values,today})}catch{}
  const change=()=>{setMessage('');setError(false)}
  const chooseBook=e=>{setCode(e.target.value);setStart('1');setEnd('1');change()}
  const chooseStart=e=>{const value=e.target.value;setStart(value);if(value&&Number(value)>Number(end))setEnd(value);change()}
  const resultText=result=>ko?'새 기록 '+result.added+'장 · 날짜 수정 '+result.updated+'장 · 기존 유지 '+result.skipped+'장':'အသစ် '+result.added+' အခန်း · ရက်စွဲပြင် '+result.updated+' အခန်း · မူလအတိုင်း '+result.skipped+' အခန်း'
  async function save(e){
    e.preventDefault()
    if(busy||!preview||!(preview.added+preview.updated))return
    setBusy(true)
    try{
      const result=await onSave(values)
      setMessage((ko?'저장 완료 · ':'သိမ်းပြီး · ')+resultText(result))
      setError(false)
    }catch{setMessage(ko?'기록을 저장하지 못했습니다. 날짜와 기기 저장 공간을 확인해 주세요.':'မှတ်တမ်း သိမ်း၍မရပါ။ ရက်စွဲနှင့် စက်၏ နေရာလွတ်ကို စစ်ဆေးပါ။');setError(true)}
    finally{setBusy(false)}
  }
  return <form onSubmit={save} style={{display:'grid',gap:11,border:'1px solid var(--line)',borderRadius:13,background:'var(--surface)',padding:14}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8}}><strong style={{fontSize:14}}>{ko?'통독 기록 입력·수정':'ဖတ်ရှုမှုမှတ်တမ်း ထည့်ရန် / ပြင်ရန်'}</strong><button type="button" aria-label={ko?'기록 입력 닫기':'မှတ်တမ်း ထည့်သွင်းမှု ပိတ်ရန်'} disabled={busy} onClick={onClose} style={{minHeight:35,minWidth:35,display:'grid',placeItems:'center',border:0,background:'transparent',color:'var(--muted)'}}><X size={19}/></button></div>
    <label style={labelStyle}>{ko?'성경':'ကျမ်းစာအုပ်'}<select aria-label={ko?'기록할 성경':'မှတ်တမ်း ထည့်မည့် ကျမ်းစာအုပ်'} value={code} disabled={busy} onChange={chooseBook} style={inputStyle}>
      {['OT','NT'].map(id=><optgroup key={id} label={id==='OT'?(ko?'구약':'ဓမ္မဟောင်း'):(ko?'신약':'ဓမ္မသစ်')}>{testamentBooks[id].map(b=><option key={b.code} value={b.code}>{localBookName(b)}</option>)}</optgroup>)}
    </select></label>
    <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:9}}>
      <label style={labelStyle}>{ko?'시작 장':'အစပြုမည့် အခန်း'}<input aria-label={ko?'시작 장':'အစပြုမည့် အခန်း'} type="number" inputMode="numeric" min="1" max={selectedBook.chapters} step="1" required value={start} disabled={busy} onChange={chooseStart} style={inputStyle}/></label>
      <label style={labelStyle}>{ko?'마지막 장':'အဆုံးသတ်မည့် အခန်း'}<input aria-label={ko?'마지막 장':'အဆုံးသတ်မည့် အခန်း'} type="number" inputMode="numeric" min={Math.max(1,Number(start)||1)} max={selectedBook.chapters} step="1" required value={end} disabled={busy} onChange={e=>{setEnd(e.target.value);change()}} style={inputStyle}/></label>
    </div>
    <label style={labelStyle}>{ko?'읽은 날짜':'ဖတ်ခဲ့သည့် ရက်စွဲ'}<input aria-label={ko?'읽은 날짜':'ဖတ်ခဲ့သည့် ရက်စွဲ'} type="date" min={minDate} max={today} required value={date} disabled={busy} onChange={e=>{setDate(e.target.value);change()}} style={inputStyle}/></label>
    <label style={{display:'flex',alignItems:'flex-start',gap:8,fontSize:13,lineHeight:1.6}}><input type="checkbox" checked={updateExisting} disabled={busy} onChange={e=>{setUpdateExisting(e.target.checked);change()}} style={{width:17,height:17,flexShrink:0,margin:'3px 0 0',accentColor:'var(--accent)'}}/><span>{ko?'이미 완료한 장의 날짜도 변경':'ဖတ်ပြီးသည့် အခန်းများ၏ ရက်စွဲကိုလည်း ပြင်ရန်'}</span></label>
    {preview?<small style={{color:'var(--muted)',lineHeight:1.6}}>{resultText(preview)}</small>:<small style={{color:'var(--muted)',lineHeight:1.6}}>{ko?'올해의 날짜와 올바른 장 범위를 선택해 주세요.':'ယခုနှစ်အတွင်း ရက်စွဲနှင့် မှန်ကန်သော အခန်းအပိုင်းအခြားကို ရွေးပါ။'}</small>}
    <button type="submit" disabled={busy||!preview||!(preview.added+preview.updated)} className="menu-return-button" style={{minHeight:44,justifyContent:'center',opacity:preview&&(preview.added+preview.updated)>0?1:.5}}><Check size={17}/>{ko?'기록 저장':'မှတ်တမ်း သိမ်းရန်'}</button>
    {message&&<small role={error?'alert':'status'} style={{fontWeight:650,color:'var(--accent)',lineHeight:1.6}}>{message}</small>}
  </form>
}
function McheyneMonthCalendar({lang,year,date,today,records,onPick}){
  const ko=lang==='ko'
  const [month,setMonth]=useState(()=>Number(date.slice(5,7)))
  const stats=mcheyneMonthStats(records,year,month)
  const weekdays=ko?['일','월','화','수','목','금','토']:['နွေ','လာ','ဂါ','ဟူး','တေး','ကြာ','နေ']
  return <div style={{display:'grid',gap:9,border:'1px solid var(--line)',borderRadius:10,padding:10}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:5}}>
      <button type="button" disabled={month===1} onClick={()=>setMonth(m=>m-1)} aria-label={ko?'맥체인 이전 달':'မက်ချိန်း ယခင်လ'} className="menu-return-button" style={{minWidth:37,minHeight:37,padding:0,justifyContent:'center'}}><ChevronLeft size={17}/></button>
      <strong style={{fontSize:14}}>{ko?year+'년 '+month+'월':year+' / '+month}</strong>
      <button type="button" disabled={month===12} onClick={()=>setMonth(m=>m+1)} aria-label={ko?'맥체인 다음 달':'မက်ချိန်း နောက်လ'} className="menu-return-button" style={{minWidth:37,minHeight:37,padding:0,justifyContent:'center'}}><ChevronRight size={17}/></button>
    </div>
    <div style={{display:'flex',justifyContent:'space-between',flexWrap:'wrap',gap:6,fontSize:12,color:'var(--muted)'}}><span>{ko?'완료한 날':'ဖတ်ပြီးသောရက်'} · <strong>{stats.completeDays} / {stats.plannedDays}</strong></span><span>{ko?'본문':'ကျမ်းပိုဒ်'} · <strong>{stats.checked} / {stats.total}</strong></span></div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(7,minmax(0,1fr))',gap:3}}>
      {weekdays.map((d,i)=><span key={i} style={{textAlign:'center',fontSize:10,color:'var(--muted)',padding:'3px 0'}}>{d}</span>)}
      {Array.from({length:stats.firstWeekday},(_,i)=><span key={'blank'+i}/>)}
      {stats.days.map((d)=>{
        const full=d.total>0&&d.checked===d.total,selected=d.date===date
        return <button type="button" key={d.date} aria-label={d.date+' · '+d.checked+'/'+d.total+(ko?' 본문 완료':' ကျမ်းပိုဒ် ဖတ်ပြီး')} aria-pressed={selected} aria-current={d.date===today?'date':undefined} onClick={()=>onPick(d.date)} style={{minWidth:0,minHeight:43,padding:'3px 0',border:'1px solid '+(selected||d.date===today||full?'var(--accent)':'var(--line)'),borderRadius:7,background:full?'#216fc5':d.checked>0?'var(--surface2)':'var(--surface)',color:full?'#fff':d.checked>0||selected?'var(--accent)':'var(--text)',font:'inherit',fontSize:12,fontWeight:full||selected?700:500,display:'grid',alignContent:'center',justifyItems:'center',gap:1,opacity:d.date>today?.7:1}}>
          <span>{d.day}</span><small style={{fontSize:10,minHeight:13,lineHeight:1.3}}>{full?'✓':d.checked>0?d.checked+'/'+d.total:d.total===0?'—':''}</small>
        </button>
      })}
    </div>
  </div>
}
function McheyneReaderCompletion({lang,context,portion,checked,onToggle,onNext,hasNext}){
  const ko=lang==='ko'
  const [error,setError]=useState(false)
  return <div style={{display:'grid',gap:6,padding:'10px 0',borderTop:'1px solid var(--line)'}}>
    <small style={{color:'var(--muted)',fontSize:12}}>{ko?'맥체인':'မက်ချိန်း'} · {context.date.slice(5).replace('-','.')} · {portion.reference.replace(/-/g,'~')}</small>
    <div style={{display:'grid',gridTemplateColumns:checked?'minmax(0,1fr) auto':'minmax(0,1fr)',gap:7}}>
      <button type="button" aria-label={ko?'맥체인 본문 완료':'မက်ချိန်း ကျမ်းပိုဒ် ဖတ်ပြီး'} aria-pressed={checked} onClick={async()=>{try{await onToggle(context.date,context.slot,!checked);setError(false)}catch{setError(true)}}} style={{minHeight:44,border:'1px solid '+(checked?'var(--accent)':'var(--line)'),borderRadius:10,background:checked?'var(--surface2)':'var(--surface)',color:checked?'var(--accent)':'var(--text)',font:'inherit',fontSize:13,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',gap:6}}>{checked?<Check size={17}/>:<span style={{height:17,width:17,border:'1.5px solid currentColor',borderRadius:4}}/>}{checked?(ko?'맥체인 완료됨':'မက်ချိန်း ဖတ်ပြီးပါပြီ'):(ko?'맥체인 본문 완료':'မက်ချိန်း ကျမ်းပိုဒ် ဖတ်ပြီး')}</button>
      {checked&&<button type="button" className="menu-return-button" onClick={onNext} style={{minHeight:44,justifyContent:'center',gap:5,fontSize:12}}>{hasNext?(ko?'다음 본문':'နောက်ကျမ်းပိုဒ်'):(ko?'통독표':'ဖတ်ရှုမှုစာရင်း')}<ChevronRight size={16}/></button>}
    </div>
    {error&&<small role="alert" style={{fontSize:12,color:'var(--muted)'}}>{ko?'저장에 실패했습니다.':'သိမ်းဆည်း၍ မရပါ။'}</small>}
  </div>
}
function McheynePlan({lang,year,currentYear,today,selectedDate,onDateChange,records,localBookName,onNavigate,onToggle}){
  const ko=lang==='ko'
  const date=selectedDate.slice(0,4)===String(year)?selectedDate:(year===currentYear?today:year+'-01-01')
  const portions=mcheyneDay(date)
  const count=portions.filter((_,i)=>hasReadingRecord(records,date.slice(5)+':'+i)).length
  const total=Object.keys(records).length
  const editable=year===currentYear&&date<=today
  const min=year+'-01-01',max=year+'-12-31'
  const move=offset=>{
    const next=new Date(date+'T12:00:00')
    next.setDate(next.getDate()+offset)
    const day=readingDateKey(next)
    if(day>=min&&day<=max)onDateChange(day)
  }
  const [error,setError]=useState(false)
  const [calendarOpen,setCalendarOpen]=useState(false)
  const pending=year===currentYear?firstPendingMcheyneDate(records,year,today):null
  const chooseDate=value=>{onDateChange(value);setError(false);setCalendarOpen(false)}
  const toggle=async index=>{try{await onToggle(date,index,!hasReadingRecord(records,date.slice(5)+':'+index));setError(false)}catch{setError(true)}}
  return <section style={{display:'grid',gap:12,border:'1px solid var(--line)',borderRadius:14,background:'var(--surface)',padding:13}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}><strong style={{fontSize:15}}>{ko?'맥체인 성경읽기':'မက်ချိန်း ကျမ်းစာဖတ်စဉ်'}</strong><small style={{fontSize:12,color:'var(--accent)',fontWeight:700}}>{total} / {mcheynePortionTotal} {ko?'본문':' ကျမ်းပိုဒ်'}</small></div>
    <ReadingProgressBar label={ko?'맥체인 연간 완료율':'မက်ချိန်း နှစ်စဉ် ဖတ်ရှုပြီးမှု'} value={total} total={mcheynePortionTotal}/>
    {year===currentYear&&<Missed today={today} records={records} day={mcheyneDay} choose={chooseDate} ko={ko}/>} 
    <div style={{display:'grid',gridTemplateColumns:'40px minmax(0,1fr) 40px',gap:7,alignItems:'center'}}>
      <button type="button" disabled={date===min} onClick={()=>move(-1)} aria-label={ko?'이전 읽기 날짜':'ယခင် ဖတ်ရှုရက်'} className="menu-return-button" style={{minHeight:42,padding:0,justifyContent:'center'}}><ChevronLeft size={18}/></button>
      <input type="date" aria-label={ko?'맥체인 읽기 날짜':'မက်ချိန်း ဖတ်ရှုရက်'} value={date} min={min} max={max} onChange={e=>{if(e.target.value>=min&&e.target.value<=max){onDateChange(e.target.value);setError(false)}}} style={{font:'inherit',fontSize:16,padding:'7px 8px',minWidth:0,width:'100%',boxSizing:'border-box',minHeight:42,color:'var(--text)',background:'var(--surface2)',border:'1px solid var(--line)',borderRadius:9}}/>
      <button type="button" disabled={date===max} onClick={()=>move(1)} aria-label={ko?'다음 읽기 날짜':'နောက် ဖတ်ရှုရက်'} className="menu-return-button" style={{minHeight:42,padding:0,justifyContent:'center'}}><ChevronRight size={18}/></button>
    </div>
    <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
      <button type="button" className="menu-return-button" aria-expanded={calendarOpen} onClick={()=>setCalendarOpen(open=>!open)} style={{minHeight:38,flex:'1 1 auto',justifyContent:'center',gap:5,fontSize:12}}><CalendarDays size={16}/>{ko?'맥체인 달력':'မက်ချိန်း ပြက္ခဒိန်'}{calendarOpen?<ChevronDown size={15}/>:null}</button>
      {pending&&pending!==date&&<button type="button" className="menu-return-button" onClick={()=>chooseDate(pending)} style={{minHeight:38,flex:'1 1 auto',justifyContent:'center',gap:5,fontSize:12}}>{ko?'첫 미완료':'မဖတ်ပြီးသေးသည့် ပထမဆုံးရက်'} · {pending.slice(5).replace('-','.')}</button>}
    </div>
    {calendarOpen&&<McheyneMonthCalendar key={date.slice(0,7)} lang={lang} year={year} date={date} today={today} records={records} onPick={chooseDate}/>}
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8}}><strong style={{fontSize:13}}>{ko?'지정 본문':'သတ်မှတ်ထားသော ကျမ်းပိုဒ်'} · {count} / {portions.length}</strong>{year===currentYear&&date!==today&&<button type="button" className="menu-return-button" onClick={()=>onDateChange(today)} style={{minHeight:35,fontSize:12}}>{ko?'오늘':'ယနေ့'}</button>}</div>
    {!portions.length&&<p style={{margin:0,color:'var(--muted)',fontSize:13}}>{ko?'2월 29일은 보충 읽기 또는 묵상일입니다.':'ဖေဖော်ဝါရီ ၂၉ ရက်တွင် မဖတ်ရသေးသော ကျမ်းပိုဒ်များကို ဖတ်နိုင်ပါသည်။ ဖတ်ပြီးသော ကျမ်းပိုဒ်များကိုလည်း ပြန်လည်ဆင်ခြင်နိုင်ပါသည်။'}</p>}
    {portions.map(({book,reference,starts},i)=>{
      const id=date.slice(5)+':'+i,checked=hasReadingRecord(records,id)
      const name=localBookName(book),label=name+' '+reference.replace(/-/g,'~')
      return <div key={id} style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) 43px',alignItems:'center',gap:7,border:'1px solid '+(checked?'var(--accent)':'var(--line)'),borderRadius:10,padding:6,background:'var(--surface2)'}}>
        <div style={{minWidth:0,display:'grid',gap:3}}>
          {starts.map(({chapter,verse,part},n)=><button type="button" key={part} className="menu-return-button" onClick={()=>onNavigate(book,chapter,verse,date,i)} style={{minHeight:41,justifyContent:'space-between',textAlign:'start',background:'transparent',border:0,padding:'5px 7px',gap:5}}><span style={{display:'flex',gap:6,alignItems:'center',minWidth:0}}><BookOpen size={16} style={{flexShrink:0}}/><strong style={{fontSize:13,overflowWrap:'anywhere'}}>{name} {part.replace(/-/g,'~')}</strong></span><ChevronRight size={15} style={{flexShrink:0}}/></button>)}
        </div>
        <button type="button" aria-label={(ko?'맥체인 완료 ':'မက်ချိန်း ဖတ်ပြီး ')+label} aria-pressed={checked} disabled={!editable} onClick={()=>toggle(i)} style={{width:43,minHeight:43,border:'1px solid '+(checked?'var(--accent)':'var(--line)'),borderRadius:9,background:checked?'#216fc5':'var(--surface)',color:checked?'#fff':'var(--muted)',display:'grid',placeItems:'center',opacity:editable?1:.65}}>{checked?<Check size={21}/>:<span style={{width:18,height:18,border:'1.5px solid currentColor',borderRadius:4}}/>}</button>
      </div>
    })}
    {error&&<p role="alert" style={{margin:0,fontSize:12,color:'var(--muted)'}}>{ko?'기록 저장에 실패했습니다. 저장 공간을 확인해 주세요.':'မှတ်တမ်း သိမ်း၍မရပါ။ စက်တွင် နေရာလွတ် ရှိမရှိ စစ်ဆေးပါ။'}</p>}
    {editable&&portions.length>0&&count===portions.length&&<small role="status" style={{color:'var(--accent)',fontWeight:700}}>{ko?'이 날짜의 읽기를 완료했습니다!':'ဤရက်၏ ကျမ်းစာဖတ်ရှုမှု ပြီးပါပြီ။'}</small>}
    <small style={{fontSize:11,color:'var(--muted)',lineHeight:1.6}}>{ko?'날짜별 본문 완료는 중복 읽기도 별도로 기록합니다. 장 전체를 읽으면 연간 통독표에 추가되며, 맥체인 체크를 취소해도 기존 장 통독 기록은 유지됩니다.':'တူညီသော ကျမ်းပိုဒ်ကို ထပ်ဖတ်လျှင်လည်း တစ်ရက်ချင်းစီအတွက် သီးခြားမှတ်ထားပါသည်။ တစ်ခန်းလုံး ဖတ်ပြီးမှ နှစ်စဉ်စာရင်းတွင် ထည့်ပါသည်။ မက်ချိန်း အစီအစဉ်တွင် အမှန်ခြစ်ဖြုတ်လျှင်လည်း နှစ်စဉ်မှတ်တမ်း မပျက်ပါ။'}</small>
  </section>
}
function ReadingTracker({lang,annual,currentYear,today,goal,order,onOrderChange,onGoalChange,viewBook,viewChapter,localBookName,onToggle,onNavigate,onRecord,onEditRecord,persistError,mcheyneProgress,mcheyneDate,onMcheyneDate,onMcheyneToggle,onMcheyneNavigate}){
  const ko=lang==='ko'
  const [year,setYear]=useState(currentYear)
  const [trackerView,setTrackerView]=useState('books')
  const [calendarMonth,setCalendarMonth]=useState(null)
  const [entryOpen,setEntryOpen]=useState(false)
  useEffect(()=>{setYear(currentYear);setEntryOpen(false);setCalendarMonth(null)},[currentYear])
  const years=[...new Set([currentYear,...Object.keys(annual).map(Number).filter(Number.isInteger),...Object.keys(mcheyneProgress).map(Number).filter(Number.isInteger)])].sort((a,b)=>b-a)
  const records=annual[year]||{}
  const completed=new Set(Object.keys(records))
  const isCurrent=year===currentYear
  const [testament,setTestament]=useState(testamentOf(viewBook))
  const [expanded,setExpanded]=useState(viewBook.code)
  const [bookQuery,setBookQuery]=useState('')
  const [bookFilter,setBookFilter]=useState('all')
  const bookCounts=useMemo(()=>readingBookCounts(records),[records])
  const finishedBooks=books.filter(b=>bookCounts[b.code]===b.chapters).length
  const searchingBooks=bookQuery.trim().length>0
  const visibleBooks=filterReadingBooks(searchingBooks?books:testamentBooks[testament],bookCounts,bookFilter,bookQuery,b=>burmeseBookNames[b.code]||b.en)
  const filters=[{id:'all',label:ko?'전체':'အားလုံး'},{id:'unfinished',label:ko?'미완독':'မပြီးသေး'},{id:'finished',label:ko?'완독':'ဖတ်ပြီး'}]
  const groups=[{id:'OT',label:ko?'구약':'ဓမ္မဟောင်း'},{id:'NT',label:ko?'신약':'ဓမ္မသစ်'}]
  const percent=(completed.size*100/bibleChapterTotal).toFixed(1)
  return <div style={{display:'grid',gap:15,paddingBottom:12}}>
    <section style={{display:'grid',gap:11,border:'1px solid var(--line)',borderRadius:14,background:'var(--surface)',padding:16}}>
      <label style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,fontSize:13,fontWeight:700}}>
        <span>{ko?'통독 연도':'ဖတ်ရှုသည့်နှစ်'}</span>
        <select aria-label={ko?'통독 연도':'ဖတ်ရှုသည့်နှစ်'} value={year} onChange={e=>{setYear(Number(e.target.value));setEntryOpen(false);setCalendarMonth(null)}} style={{minHeight:40,minWidth:108,border:'1px solid var(--line)',borderRadius:9,background:'var(--surface2)',color:'var(--text)',font:'inherit',fontSize:16,padding:'7px 11px'}}>{years.map(y=><option key={y} value={y}>{y}{ko?'년':' ခုနှစ်'}{y===currentYear?(ko?' (올해)':' (ယခုနှစ်)'):''}</option>)}</select>
      </label>
      <div style={{display:'flex',alignItems:'baseline',justifyContent:'space-between',gap:8}}>
        <span style={{fontSize:13,fontWeight:700,color:'var(--muted)'}}>{ko?'전체 통독률':'ဖတ်ရှုပြီးမှု ရာခိုင်နှုန်း'}</span>
        <strong style={{fontSize:26,color:'var(--accent)',fontVariantNumeric:'tabular-nums'}}>{percent}%</strong>
      </div>
      <ReadingProgressBar label={ko?'전체 통독률':'ဖတ်ရှုပြီးမှု ရာခိုင်နှုန်း'} value={completed.size} total={bibleChapterTotal}/>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8,fontSize:13}}>
        <span>{ko?'읽은 장':'ဖတ်ပြီးသော အခန်း'}</span><strong>{completed.size.toLocaleString()} / {bibleChapterTotal.toLocaleString()}</strong>
      </div>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8,fontSize:13}}><span>{ko?'완독한 성경':'အဆုံးထိ ဖတ်ပြီးသော ကျမ်းစာအုပ်'}</span><strong>{finishedBooks} / {books.length}{ko?'권':' အုပ်'}</strong></div>
      {completed.size===bibleChapterTotal?<p role="status" style={{margin:0,fontWeight:700,color:'var(--accent)'}}>{ko?'성경 66권 통독을 완료했습니다!':'သမ္မာကျမ်းစာ ၆၆ အုပ် အစအဆုံး ဖတ်ပြီးပါပြီ။'}</p>:!isCurrent&&<small style={{color:'var(--muted)'}}>{ko?'지난 연도 기록 (보기 전용)':'ယခင်နှစ် မှတ်တမ်း (ကြည့်ရန်သာ)'}</small>}
      {isCurrent&&<label style={{display:'grid',gridTemplateColumns:'minmax(65px,1fr) minmax(0,2fr)',alignItems:'center',gap:7,fontSize:13,fontWeight:700}}><span>{ko?'통독 방식':'ကျမ်းစာဖတ်စဉ်'}</span><select aria-label={ko?'통독 방식':'ကျမ်းစာဖတ်စဉ်'} value={order} onChange={e=>onOrderChange(e.target.value)} style={{minHeight:42,minWidth:0,width:'100%',border:'1px solid var(--line)',borderRadius:9,background:'var(--surface2)',color:'var(--text)',font:'inherit',fontSize:15,padding:'7px 8px'}}>{readingOrders.map(o=><option key={o.id} value={o.id}>{ko?o.ko:o.my}</option>)}</select></label>}
      {isCurrent&&<button type="button" className="menu-return-button" aria-expanded={entryOpen} onClick={()=>setEntryOpen(open=>!open)} style={{minHeight:43,width:'100%',justifyContent:'space-between',gap:8,textAlign:'start'}}><span style={{display:'flex',alignItems:'center',gap:7}}><CalendarDays size={17}/>{ko?'여러 장 기록·날짜 수정':'အခန်းများ မှတ်ရန် / ရက်စွဲပြင်ရန်'}</span>{entryOpen?<ChevronDown size={17}/>:<ChevronRight size={17}/>}</button>}
      {persistError&&<p role="alert" style={{margin:0,fontSize:12}}>{ko?'완료 기록을 기기에 저장하지 못했습니다.':'ဖတ်ပြီးသော မှတ်တမ်းများ သိမ်း၍မရပါ။'}</p>}
    </section>
    {isCurrent&&entryOpen&&<ReadingEntryForm key={currentYear} lang={lang} annual={annual} today={today} viewBook={viewBook} viewChapter={viewChapter} localBookName={localBookName} onSave={onRecord} onClose={()=>setEntryOpen(false)}/>}
    {isCurrent&&<Course ko={ko} today={today} annual={annual} onNavigate={onNavigate} name={localBookName}/>}
    {trackerView==='stats'&&<Years ko={ko} years={years} annual={annual} mc={mcheyneProgress} total={bibleChapterTotal}/>}
    {order==='mcheyne'?<McheynePlan lang={lang} year={year} currentYear={currentYear} today={today} selectedDate={mcheyneDate} onDateChange={onMcheyneDate} records={mcheyneProgress[year]||{}} localBookName={localBookName} onNavigate={onMcheyneNavigate} onToggle={onMcheyneToggle}/>:isCurrent&&<ReadingGoalCard lang={lang} annual={annual} records={records} today={today} goal={goal} order={order} onGoalChange={onGoalChange} completed={completed.size} localBookName={localBookName} onNavigate={onNavigate}/>}
    <div className="option-language-picker" role="group" aria-label={ko?'통독 기록 보기':'ဖတ်ရှုမှုမှတ်တမ်း ကြည့်ရန်'} style={{padding:0,gridTemplateColumns:'repeat(3,minmax(0,1fr))'}}>
      <button type="button" className={trackerView==='books'?'active':''} aria-pressed={trackerView==='books'} onClick={()=>setTrackerView('books')}>{ko?'성경별 기록':'ကျမ်းစာအုပ်အလိုက်'}</button>
      <button type="button" className={trackerView==='calendar'?'active':''} aria-pressed={trackerView==='calendar'} onClick={()=>{setCalendarMonth(null);setTrackerView('calendar')}}>{ko?'통독 달력':'ပြက္ခဒိန်'}</button>
      <button type="button" className={trackerView==='stats'?'active':''} aria-pressed={trackerView==='stats'} onClick={()=>setTrackerView('stats')}>{ko?'통독 통계':'စာရင်းအင်း'}</button>
    </div>
    {trackerView==='stats'?<ReadingStatistics lang={lang} year={year} records={records} onMonth={month=>{setCalendarMonth(month);setTrackerView('calendar')}}/>:trackerView==='calendar'?<ReadingCalendar key={year+'-'+(calendarMonth||'default')} lang={lang} year={year} currentYear={currentYear} today={today} records={records} annual={annual} viewBook={viewBook} viewChapter={viewChapter} localBookName={localBookName} onNavigate={onNavigate} onRecord={onRecord} onEditRecord={onEditRecord} initialMonth={calendarMonth}/>:<>
    <div style={{display:'grid',gap:7}}>
      <div style={{display:'flex',alignItems:'center',gap:6,minHeight:44,border:'1px solid var(--line)',background:'var(--surface)',borderRadius:10,padding:'0 10px'}}>
        <Search size={17} style={{flexShrink:0,color:'var(--muted)'}}/>
        <input type="search" aria-label={ko?'통독 성경 검색':'ဖတ်ရှုမှုစာရင်းတွင် ကျမ်းစာအုပ် ရှာရန်'} placeholder={ko?'성경 이름 검색':'ကျမ်းစာအုပ် ရှာရန်'} value={bookQuery} onChange={e=>{setBookQuery(e.target.value);setExpanded(null)}} style={{flex:1,minWidth:0,minHeight:42,border:0,background:'transparent',color:'var(--text)',font:'inherit',fontSize:16}}/>
        {bookQuery&&<button type="button" aria-label={ko?'성경 검색 지우기':'ကျမ်းစာအုပ် ရှာဖွေမှု ရှင်းရန်'} onClick={()=>{setBookQuery('');setExpanded(null)}} style={{minHeight:35,minWidth:35,border:0,background:'transparent',color:'var(--muted)',display:'grid',placeItems:'center'}}><X size={16}/></button>}
      </div>
      <div className="option-language-picker" role="group" aria-label={ko?'성경 완독 필터':'ဖတ်ရှုမှုအလိုက် ကျမ်းစာအုပ်များ စစ်ထုတ်ရန်'} style={{padding:0,display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))'}}>
        {filters.map(({id,label})=><button key={id} type="button" className={bookFilter===id?'active':''} aria-pressed={bookFilter===id} onClick={()=>{setBookFilter(id);setExpanded(null)}}>{label}</button>)}
      </div>
    </div>
    {!searchingBooks&&<div role="group" aria-label={ko?'구약·신약 통독 기록':'ဓမ္မဟောင်းနှင့် ဓမ္မသစ် ဖတ်ရှုမှုမှတ်တမ်း'} className="option-language-picker" style={{padding:0}}>
      {groups.map(({id,label})=>{
        const group=testamentBooks[id],total=group.reduce((n,b)=>n+b.chapters,0),count=group.reduce((sum,b)=>sum+(bookCounts[b.code]||0),0)
        return <button type="button" key={id} className={testament===id?'active':''} aria-pressed={testament===id} onClick={()=>{if(id!==testament){setTestament(id);setExpanded(null)}}} style={{display:'grid',gap:7,padding:'10px 12px',textAlign:'start'}}>
          <span style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:5,flexWrap:'wrap'}}><strong>{label}</strong><small style={{fontWeight:650}}>{count} / {total}</small></span>
          <ReadingProgressBar label={label} value={count} total={total}/>
        </button>
      })}
    </div>}
    <section style={{border:'1px solid var(--line)',borderRadius:13,background:'var(--surface)',overflow:'hidden'}}>
      {!visibleBooks.length&&<p className="empty-state" role="status" style={{margin:0,padding:15}}>{ko?'조건에 맞는 성경이 없습니다.':'သတ်မှတ်ချက်နှင့် ကိုက်ညီသော ကျမ်းစာအုပ် မရှိပါ။'}</p>}
      {visibleBooks.map((b,i)=>{
        const read=bookCounts[b.code]||0,open=expanded===b.code,allRead=read===b.chapters
        const nextChapter=nextUnreadChapter([b],completed)
        return <div key={b.code} style={{borderTop:i?'1px solid var(--line)':'none'}}>
          <button type="button" aria-expanded={open} aria-controls={'read-chapters-'+b.code} onClick={()=>setExpanded(open?null:b.code)} style={{width:'100%',minHeight:58,border:0,background:'transparent',color:'var(--text)',font:'inherit',display:'grid',gridTemplateColumns:'minmax(0,1fr) minmax(55px,28%) auto',alignItems:'center',gap:12,textAlign:'start',padding:'11px 13px'}}>
            <strong style={{fontSize:14,overflowWrap:'anywhere'}}>{localBookName(b)}</strong>
            <div style={{display:'grid',gap:5,textAlign:'end'}}><small style={{fontSize:12,color:allRead?'var(--accent)':'var(--muted)',fontWeight:650}}>{read} / {b.chapters}</small><ReadingProgressBar label={localBookName(b)} value={read} total={b.chapters}/></div>
            {open?<ChevronDown size={17}/>:<ChevronRight size={17}/>}
          </button>
          {open&&<div id={'read-chapters-'+b.code} style={{padding:'3px 12px 13px',display:'grid',gap:9}}>
            <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:5,flexWrap:'wrap'}}>
              <small style={{color:'var(--muted)',fontSize:11}}>{isCurrent?(ko?'장 번호를 눌러 통독 완료 표시':'ဖတ်ပြီးဟု မှတ်ရန် အခန်းကြီးနံပါတ်ကို နှိပ်ပါ'):(ko?'지난 연도 통독 날짜':'ယခင်နှစ် ဖတ်ပြီးသော ရက်စွဲ')}</small>
              {isCurrent&&nextChapter&&<button type="button" onClick={()=>onNavigate(b,nextChapter.chapter,1)} style={{minHeight:35,border:0,background:'transparent',color:'var(--accent)',font:'inherit',fontSize:12,fontWeight:700,padding:'4px 0'}}>{ko?'이 책 이어 읽기':'ဤကျမ်းစာအုပ် ဆက်ဖတ်ရန်'} ›</button>}
            </div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(43px,1fr))',gap:6}}>
              {Array.from({length:b.chapters},(_,i)=>i+1).map(chapter=>{
                const key=chapterKey(b,chapter),isComplete=completed.has(key)
                const stamp=records[key]
                const dateLabel=isComplete?formatReadingDate(stamp,lang):''
                const label=ko?localBookName(b)+' '+chapter+'장 '+(isComplete?'완료됨 · '+dateLabel:'미완료'):localBookName(b)+' အခန်းကြီး '+chapter+' '+(isComplete?'ဖတ်ပြီး · '+dateLabel:'မဖတ်ရသေး')
                return <button key={chapter} type="button" disabled={!isCurrent} aria-pressed={isComplete} aria-label={label} title={dateLabel||undefined} onClick={()=>{if(isCurrent)onToggle(b,chapter,!isComplete)}} style={{minHeight:50,border:'1px solid '+(isComplete?'#3179c8':'var(--line)'),borderRadius:8,background:isComplete?'#216fc5':'var(--surface2)',color:isComplete?'#fff':'var(--text)',font:'inherit',fontSize:13,fontWeight:650,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:2,padding:'4px 2px',opacity:1}}>
                  <span style={{display:'flex',justifyContent:'center',alignItems:'center',gap:1}}>{chapter}{isComplete&&<Check size={11}/>}</span>{isComplete&&<small style={{fontSize:10,lineHeight:1.2,fontWeight:500}}>{formatReadingDate(stamp,lang,true)}</small>}
                </button>
              })}
            </div>
          </div>}
        </div>
      })}
    </section>
    </>}
    <p style={{fontSize:11,margin:'0 2px',color:'var(--muted)',lineHeight:1.6}}>{ko?'통독 기록은 현재 기기에 연도별로 저장됩니다. 매년 1월 1일에 새로운 통독 기록이 시작되며 지난 해 기록은 유지됩니다.':'ဖတ်ရှုမှုမှတ်တမ်းကို ဤစက်တွင် နှစ်အလိုက် သိမ်းထားပါသည်။ နှစ်စဉ် ဇန်နဝါရီ ၁ ရက်တွင် မှတ်တမ်းအသစ် စတင်ပြီး ယခင်နှစ်မှတ်တမ်းများကို ဆက်လက် ကြည့်နိုင်ပါသည်။'}</p>
  </div>
}

function useNavigatorSavedBooks(version,enabled,refresh){
  const [result,setResult]=useState(null)
  useEffect(()=>{
    if(!enabled){setResult(null);return}
    const controller=new AbortController()
    // No network requests and no delay to the normal book/chapter/verse picker.
    getSavedBibleCodes(version,{signal:controller.signal}).then(codes=>{
      if(!controller.signal.aborted)setResult({version,codes})
    },()=>{
      if(!controller.signal.aborted)setResult({version,codes:null,error:true})
    })
    return ()=>controller.abort()
  },[version,enabled,refresh])
  return enabled&&result?.version===version?result:null
}
const shortOfflineVersionNames={my:'Judson',msb:'MSB',ko:'개역개정',kjv:'KJV',niv:'NIV'}
function NavigatorOfflineTools({lang,version,status,onlySaved,onToggle}){
  const ko=lang==='ko',saved=status?.codes
  const versionLabel=shortOfflineVersionNames[version]||translationNames[version]
  return <div className="navigator-offline-tools">
    <div className="navigator-offline-summary" role="status">
      <HardDrive size={14} aria-hidden="true"/>
      <span>{versionLabel} · {status?.error?(ko?'저장 상태 확인 불가':'သိမ်းဆည်းမှု မစစ်နိုင်ပါ'):saved?(ko?`저장 ${saved.size}/66권`:`သိမ်းပြီး ${saved.size}/66 အုပ်`):(ko?'저장 확인 중…':'သိမ်းဆည်းမှု စစ်ဆေးနေသည်…')}</span>
    </div>
    <button type="button" className={'navigator-offline-filter'+(onlySaved?' active':'')} aria-pressed={onlySaved} disabled={!saved?.size} onClick={onToggle}>{ko?'저장된 책만':'သိမ်းထားသော ကျမ်းစာအုပ်များသာ'}</button>
  </div>
}
function TestamentTabs({lang,book,onChoose,savedCodes=null,onlySaved=false}){
  const current=testamentOf(book)
  return <div className="option-language-picker" role="group" aria-label={lang==='ko'?'구약 및 신약 선택':'ဓမ္မဟောင်းနှင့် ဓမ္မသစ် ရွေးချယ်ရန်'} style={{padding:'8px 14px 0',flexShrink:0}}>
    {['OT','NT'].map(id=>{
      const available=navigatorSavedBookList(books,id,savedCodes,onlySaved)
      const label=id==='OT'?(lang==='ko'?'구약':'ဓမ္မဟောင်း'):(lang==='ko'?'신약':'ဓမ္မသစ်')
      return <button type="button" key={id} className={current===id?'active':''} disabled={!available.length} aria-pressed={current===id} onClick={()=>{if(id!==current&&available[0])onChoose(available[0])}}>{label}{onlySaved&&<small style={{marginLeft:5,fontSize:11}}>({available.length})</small>}</button>
    })}
  </div>
}
function NavigatorBooks({lang,book,localBookName,onChoose,readingRecords=null,savedCodes=null,onlySaved=false}){
  const current=testamentOf(book)
  const counts=useMemo(()=>readingRecords?readingBookCounts(readingRecords):null,[readingRecords])
  const available=navigatorSavedBookList(books,current,savedCodes,onlySaved)
  const column=useRef(null)
  useLayoutEffect(()=>{
    const section=column.current
    const selected=section?.querySelector('.navigator-book.selected')
    if(!selected)return
    const bounds=section.getBoundingClientRect()
    const labelHeight=section.querySelector('.navigator-section-label')?.offsetHeight||0
    const selectedBounds=selected.getBoundingClientRect()
    if(selectedBounds.top<bounds.top+labelHeight||selectedBounds.bottom>bounds.bottom){
      section.scrollTop+=selectedBounds.top-bounds.top-labelHeight
    }
  },[book.code,onlySaved])
  return <section key={current} ref={column} className="navigator-books">
    <div className="navigator-section-label">{lang==='ko'?'성경':'ကျမ်းစာ'}</div>
    {available.map(b=>{
      const count=counts?.[b.code]||0,finished=count===b.chapters,saved=savedCodes?.has(b.code)
      const progressLabel=counts?(lang==='ko'?' · '+count+'/'+b.chapters+'장 통독 완료':' · '+count+'/'+b.chapters+' အခန်း ဖတ်ပြီး'):''
      const savedLabel=savedCodes?(saved?(lang==='ko'?' · 오프라인 저장됨':' · အော့ဖ်လိုင်း သိမ်းပြီး'):(lang==='ko'?' · 오프라인 미저장':' · အော့ဖ်လိုင်း မသိမ်းရသေး')):''
      return <button type="button" key={b.code} className={book.code===b.code?'navigator-book selected':'navigator-book'} aria-pressed={book.code===b.code} aria-label={localBookName(b)+' '+b.en+progressLabel+savedLabel} onClick={()=>onChoose(b)}>
        <div className="navigator-book-title"><span>{localBookName(b)}</span>{saved&&<HardDrive className="navigator-book-saved" size={13} aria-hidden="true"/>}</div>
        {counts?<div className="navigator-book-meta"><small className="navigator-book-en">{b.en}</small><small className={'navigator-book-count'+(finished?' complete':'')} aria-hidden="true">{finished&&<Check size={12}/>}{count}/{b.chapters}</small></div>:<small>{b.en}</small>}
      </button>
    })}
  </section>
}

function NavigatorReadingChapters({lang,book,chapter,records,onChoose}){
  const ko=lang==='ko'
  const column=useRef(null)
  useLayoutEffect(()=>{
    const list=column.current
    const active=list?.querySelector('.navigator-number.selected')
    if(!active)return
    const bounds=list.getBoundingClientRect(),selectedBounds=active.getBoundingClientRect()
    const header=list.querySelector('.navigator-section-label')?.offsetHeight||0
    if(selectedBounds.top<bounds.top+header||selectedBounds.bottom>bounds.bottom)list.scrollTop+=selectedBounds.top-bounds.top-header
  },[book.code,chapter])
  return <section key={book.code} ref={column} className="navigator-chapters">
    <div className="navigator-section-label">{ko?'장':'အခန်းကြီး'}</div>
    {Array.from({length:book.chapters},(_,i)=>i+1).map(n=>{
      const key=chapterKey(book,n),read=hasReadingRecord(records,key)
      const label=(ko?n+'장':'အခန်းကြီး '+n)+(read?(ko?' · 통독 완료':' · ဖတ်ပြီး'):(ko?' · 미완료':' · မဖတ်ရသေး'))
      return <button type="button" key={n} className={'navigator-number'+(chapter===n?' selected':'')+(read?' navigator-chapter-complete':'')} aria-label={label} aria-pressed={chapter===n} title={read?formatReadingDate(records[key],lang):undefined} onClick={()=>onChoose(n)}>
        <span>{n}{ko?' 장':''}</span>{read&&<Check aria-hidden="true" size={15} className="navigator-chapter-check"/>}
      </button>
    })}
  </section>
}
function NavigatorReadingFooter({lang,book,chapter,records,localBookName,onOpen,onContinue}){
  const ko=lang==='ko'
  const summary=readingBookSummary(book,records)
  const key=chapterKey(book,chapter),read=hasReadingRecord(records,key)
  const continueChapter=summary.count>0?summary.next:null
  return <div className="navigator-current navigator-reading-current">
    <div className="navigator-current-info">
      <strong>{localBookName(book)} {ko?chapter+'장':'အခန်းကြီး '+chapter}</strong>
      {read&&<small className="navigator-current-complete"><Check size={13} aria-hidden="true"/>{ko?'통독 완료':'ဖတ်ပြီး'} · {formatReadingDate(records[key],lang)}</small>}
      {continueChapter!==null&&continueChapter!==chapter&&<button className="navigator-continue" type="button" onClick={()=>onContinue(continueChapter)}>{ko?'이 책 이어 읽기 · '+continueChapter+'장':'ဤကျမ်းစာအုပ် ဆက်ဖတ်ရန် · '+continueChapter}<ChevronRight size={14}/></button>}
    </div>
    <button type="button" onClick={onOpen}>{ko?'이 장 열기':'အခန်းဖွင့်ရန်'}</button>
  </div>
}


function FirstLaunchSetup({onStart}){
  const [language,setLanguage]=useState('my')
  const [primary,setPrimary]=useState('my')
  const [secondary,setSecondary]=useState('')
  const [primaryTouched,setPrimaryTouched]=useState(false)
  const [error,setError]=useState(false)
  const ko=language==='ko'
  useKoreanFont(ko||primary==='ko'||secondary==='ko')
  const chooseLanguage=value=>{
    setLanguage(value)
    if(!primaryTouched){setPrimary(value);if(secondary===value)setSecondary('')}
  }
  const choosePrimary=value=>{setPrimaryTouched(true);setPrimary(value);if(secondary===value)setSecondary('')}
  const buttonStyle=active=>({minHeight:43,width:'100%',border:'1px solid '+(active?'#527caa':'var(--line)'),borderRadius:10,background:active?'#e9f1fb':'var(--surface)',color:active?'#28527f':'var(--text)',font:'inherit',fontWeight:active?700:500,padding:'9px 11px',display:'flex',justifyContent:'space-between',alignItems:'center',gap:6,textAlign:'start'})
  return <main className="first-launch-setup" lang={language} style={{'--bg':'#fff','--surface':'#fff','--line':'#e5e7eb','--text':'#30343a','--muted':'#7a8492',fontFamily:language==='my'?'Padauk,Inter,system-ui,sans-serif':'Inter,system-ui,sans-serif',color:'var(--text)',position:'fixed',inset:0,zIndex:10000,overflow:'auto',background:'var(--bg)',padding:0}}>
    <div style={{minHeight:'100dvh',padding:'max(18px,env(safe-area-inset-top)) 18px max(20px,env(safe-area-inset-bottom))',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center'}}>
      <form onSubmit={event=>{event.preventDefault();try{onStart(language,primary,secondary)}catch{setError(true)}}} style={{width:'min(100%,440px)',display:'grid',gap:14}}>
        <div style={{display:'grid',justifyItems:'center',gap:5,textAlign:'center'}}>
          <img src="/kyansar-walnut-192.png" alt="" style={{borderRadius:"22%",width:48,height:48}}/>
          <strong style={{fontSize:20}}>Kyansar Bible</strong>
          <h1 style={{fontSize:21,margin:'3px 0'}}>{ko?'성경 앱 시작하기':'ကျမ်းစာအက်ပ် စတင်ရန်'}</h1>
          <p style={{fontSize:12,color:'var(--muted)',margin:0,lineHeight:1.5}}>{ko?'처음 한 번만 읽기 환경을 설정합니다.':'မဖတ်မီ ဘာသာစကားနှင့် ဘာသာပြန်ကျမ်းကို ရွေးပါ။'}</p>
        </div>
        <section style={{display:'grid',gap:7}}>
          <strong style={{fontSize:14}}>1. {ko?'앱 언어':'အက်ပ်၏ ဘာသာစကား'} · Language</strong>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
            {[['my','မြန်မာ'],['ko','한국어']].map(([id,label])=><button type="button" key={id} aria-pressed={language===id} onClick={()=>chooseLanguage(id)} style={buttonStyle(language===id)}>{label}{language===id&&<Check size={17}/>}</button>)}
          </div>
        </section>
        <section style={{display:'grid',gap:6}}>
          <strong style={{fontSize:14}}>2. {ko?'기본 성경 번역본':'အဓိက ဘာသာပြန်ကျမ်း'}</strong>
          {groupedVersions(language,({id,label})=><button type="button" key={id} aria-pressed={primary===id} onClick={()=>choosePrimary(id)} style={buttonStyle(primary===id)}>{label}{primary===id&&<Check size={17}/>}</button>)}
        </section>
        <label style={{display:'grid',gap:7,fontSize:14,fontWeight:700}}>
          <span>3. {ko?'두 번째 번역본 (선택 사항)':'ဒုတိယ ဘာသာပြန်ကျမ်း (ရွေးချယ်နိုင်သည်)'}</span>
          <select value={secondary} onChange={e=>setSecondary(e.target.value)} style={{minHeight:44,border:'1px solid var(--line)',borderRadius:10,background:'var(--surface)',color:'var(--text)',padding:'9px 10px',font:'inherit',width:'100%'}}>
            <option value="">{ko?'선택 안 함':'မရွေးချယ်ပါ'}</option>
            {translationOptions(language,primary)}
          </select>
        </label>
        {error&&<p role="alert" style={{color:'#b34949',fontSize:12,margin:0}}>{ko?'설정을 저장하지 못했습니다. 다시 시도해 주세요.':'ဆက်တင်များ သိမ်း၍မရပါ။ ထပ်မံကြိုးစားပါ။'}</p>}
        <button type="submit" style={{minHeight:46,border:0,borderRadius:11,background:'#435d7c',color:'#fff',font:'inherit',fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',gap:8}}><BookOpen size={18}/>{ko?'성경 읽기 시작':'ကျမ်းစာ စတင်ဖတ်ရန်'}</button>
        <p style={{margin:0,textAlign:'center',fontSize:11,color:'var(--muted)',lineHeight:1.5}}>{ko?'나중에 설정에서 언제든 변경할 수 있습니다.':'နောက်မှ ဆက်တင်များတွင် ပြောင်းနိုင်ပါသည်။'}</p>
      </form>
    </div>
  </main>
}
export default function App() {
  const [showSetup,setShowSetup]=useState(()=>setupNeeded(localStorage))
  const [lang,setLang]=useState(()=>localStorage.getItem('bible-language')==='ko'?'ko':'my')
  const [showBrandSplash,setShowBrandSplash]=useState(()=>{try{return !sessionStorage.getItem('kyanza-splash-seen')}catch{return false}})
  const [installed,setInstalled]=useState(()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true)
  const [installPrompt,setInstallPrompt]=useState(null)
  const [showInstall,setShowInstall]=useState(false)
  const [installHelp,setInstallHelp]=useState(false)
  const ios=/iPad|iPhone|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
  const mobile=ios||/Android/i.test(navigator.userAgent)
  useEffect(()=>{
    const mode=window.matchMedia('(display-mode: standalone)')
    const sync=()=>setInstalled(mode.matches||navigator.standalone===true)
    const capture=event=>{event.preventDefault();setInstallPrompt(event)}
    const complete=()=>{setInstalled(true);setInstallPrompt(null);setShowInstall(false);try{localStorage.setItem('kyanza-install-guide-seen','1')}catch{}}
    window.addEventListener('beforeinstallprompt',capture)
    window.addEventListener('appinstalled',complete)
    mode.addEventListener?.('change',sync)
    return()=>{window.removeEventListener('beforeinstallprompt',capture);window.removeEventListener('appinstalled',complete);mode.removeEventListener?.('change',sync)}
  },[])
  useEffect(()=>{
    if(showSetup||showBrandSplash||installed||!mobile)return
    try{if(localStorage.getItem('kyanza-install-guide-seen')==='1')return}catch{}
    setShowInstall(true)
  },[showSetup,showBrandSplash,installed,mobile])
  const dismissInstall=()=>{
    setShowInstall(false);setInstallHelp(false)
    try{localStorage.setItem('kyanza-install-guide-seen','1')}catch{}
  }
  const requestInstall=async()=>{
    if(!installPrompt){setInstallHelp(true);return}
    const prompt=installPrompt
    setInstallPrompt(null)
    try{
      await prompt.prompt()
      const result=await prompt.userChoice
      if(result.outcome==='accepted')dismissInstall()
      else setInstallHelp(true)
    }catch{setInstallHelp(true)}
  }

  const downloadController=useRef(null)
  useEffect(()=>()=>downloadController.current?.abort(),[])
  const [offlineSavedBooks,setOfflineSavedBooks]=useState({})
  const [offlineTargets,setOfflineTargets]=useState({})
  const [offlineChecking,setOfflineChecking]=useState({})
  const [offlineVerifyRequest,setOfflineVerifyRequest]=useState(0)
  const forceOfflineVerify=useRef(false)
  const downloadVersionRef=useRef(null)
  const [offlineDownloading,setOfflineDownloading]=useState(null)
  const [offlineError,setOfflineError]=useState({})
  const [offlineAppReady,setOfflineAppReady]=useState(false)
  const [appUpdateReady,setAppUpdateReady]=useState(false)
  const [compare,setCompare]=useState(()=>normalizeReaderVersions({primary:localStorage.getItem('bible-primary-version'),secondary:localStorage.getItem('bible-secondary-version'),compare:localStorage.getItem('bible-compare')==='true'}).compare)
  const [primaryVersion,setPrimaryVersion]=useState(()=>['my','msb','kjv','niv','ko'].includes(localStorage.getItem('bible-primary-version'))?localStorage.getItem('bible-primary-version'):'my')
  const [secondaryVersion,setSecondaryVersion]=useState(()=>['my','msb','kjv','niv','ko'].includes(localStorage.getItem('bible-secondary-version'))?localStorage.getItem('bible-secondary-version'):'niv')
  const t=copy[lang]
  const [tab,setActiveTab]=useState(()=>window.location.hash==='#worship'?'worship':'read'), [book,setBook]=useState(()=>getLastReading().book), [chapter,setChapter]=useState(()=>getLastReading().chapter), [fontSize,setFontSize]=useState(()=>Math.min(32,Math.max(9,Number(localStorage.getItem('bible-font-size')||11)||11))), [dark,setDark]=useState(()=>read('ky-dark',false)===true), [marked,setMarked]=useState(()=>JSON.parse(localStorage.getItem('bible-highlights')||'[]')), [selectedVerse,setSelectedVerse]=useState(()=>getLastReading().verse), [hasSelectedVerse,setHasSelectedVerse]=useState(false), [showScrollTop,setShowScrollTop]=useState(false), [saved,setSaved]=useState(false), [note,setNote]=useState(''), [showNote,setShowNote]=useState(false), [noteVerses,setNoteVerses]=useState([]), [noteEditVerses,setNoteEditVerses]=useState([]), [noteMode,setNoteMode]=useState('list'), [noteTarget,setNoteTarget]=useState(null), [verseNotes,setVerseNotes]=useState(()=>{try{const value=JSON.parse(localStorage.getItem('bible-verse-notes-v2')||'[]');return Array.isArray(value)?value:[]}catch{return []}}), [showBooks,setShowBooks]=useState(false), [showVersions,setShowVersions]=useState(false), [showNavigator,setShowNavigator]=useState(false), [navChapter,setNavChapter]=useState(1), [search,setSearch]=useState(''), [copyMode,setCopyMode]=useState(false), [copySelection,setCopySelection]=useState([]), [showCopyModal,setShowCopyModal]=useState(false), [copyVersions,setCopyVersions]=useState(['my','niv']), [copyToast,setCopyToast]=useState(''), [bookmarks,setBookmarks]=useState(()=>{try{return readBookmarkView(localStorage).records}catch{return []}}), [history,setHistory]=useState(()=>read('bible-history',[]))
  const hold=useScreenHold(tab==='read')
  const [ink,setInk]=useState(()=>readInk())
  const [auto,scrollAuto]=useState(false)
  const [sty,updateStyle]=useState(()=>({line:1.9,gap:0,speed:24,paper:'white',...read('ky-style',{})}))
  const [limited,limitData]=useState(()=>slow())
  const [palette,openPalette]=useState(false)
  const [inkWarning,warn]=useState(false)
  useEffect(()=>{
    const update=()=>limitData(slow())
    const net=navigator.connection
    net?.addEventListener?.('change',update)
    return ()=>net?.removeEventListener?.('change',update)
  },[])
  useEffect(()=>{openPalette(false);warn(false)},[copySelection,book,chapter,tab])
  useEffect(()=>{scrollAuto(false)},[book,chapter])
  useEffect(()=>{if(tab!=='read'||hasSelectedVerse)scrollAuto(false)},[tab,hasSelectedVerse])
  const changeStyle=next=>{
    updateStyle(next)
    try{localStorage.setItem('ky-style',JSON.stringify(next))}catch{}
  }
  const [numberSize,resizeNumber]=useState(()=>Math.min(20,Math.max(9,Number(localStorage.getItem('ky-number-size'))||11)))
  const [sermonSelection,selectSermon]=useState(null)
  const [hymnNumber,chooseHymn]=useState(null)
  const [immersive,focusReader]=useState(false)
  useEffect(()=>{
    if(!immersive)return
    const escape=e=>{if(e.key==='Escape')focusReader(false)}
    const changed=()=>{if(!document.fullscreenElement)focusReader(false)}
    document.addEventListener('keydown',escape)
    document.addEventListener('fullscreenchange',changed)
    return ()=>{
      document.removeEventListener('keydown',escape)
      document.removeEventListener('fullscreenchange',changed)
      if(document.fullscreenElement===document.documentElement)document.exitFullscreen().catch(()=>{})
    }
  },[immersive])
  const [bookmarkQuery,setBookmarkQuery]=useState('')
  const [bookmarkTestament,setBookmarkTestament]=useState('all')
  const [bookmarkOrder,setBookmarkOrder]=useState('recent')
  const [bookmarkStorageError,setBookmarkStorageError]=useState(false)
  useEffect(()=>{
    const sync=()=>{
      try{const view=readBookmarkView(localStorage);setBookmarks(view.records);setBookmarkStorageError(view.error)}
      catch{setBookmarkStorageError(true)}
    }
    sync()
    const onStorage=event=>{if(event.key===bookmarkStorageKey||event.key===null)sync()}
    window.addEventListener('storage',onStorage)
    return ()=>window.removeEventListener('storage',onStorage)
  },[])
  const [navBook,setNavBook]=useState(book)
  const [navSavedOnly,setNavSavedOnly]=useState(false)
  const [annualReading,setAnnualReading]=useState(loadReadingProgress)
  const [todayReadingDate,setTodayReadingDate]=useState(()=>readingDateKey(new Date()))
  const currentReadingYear=Number(todayReadingDate.slice(0,4))
  const [dailyReadingGoal,setDailyReadingGoal]=useState(loadReadingGoal)
  const [readingOrder,setReadingOrder]=useState(loadReadingOrder)
  const [mcheyneProgress,setMcheyneProgress]=useState(loadMcheyneProgress)
  const [mcheyneDate,setMcheyneDate]=useState(()=>readingDateKey(new Date()))
  const [activeMcheyne,setActiveMcheyne]=useState(null)
  const [historyView,setHistoryView]=useState('recent')
  const [readingProgressError,setReadingProgressError]=useState(false)
  const currentReadingRecords=annualReading[currentReadingYear]||{}
  const changeReadingOrder=async value=>{
    try{await withReadingStorageLock(()=>{
      const order=normalizeReadingOrder(value)
      localStorage.setItem(readingOrderKey,JSON.stringify(order))
      setReadingOrder(order);setActiveMcheyne(null);setReadingProgressError(false)
    })}catch{setReadingProgressError(true)}
  }
  const changeReadingGoal=async value=>{
    try{await withReadingStorageLock(()=>{
      const goal=normalizeReadingGoal(value)
      localStorage.setItem(readingGoalKey,String(goal))
      setDailyReadingGoal(goal);setReadingProgressError(false)
    })}catch{setReadingProgressError(true)}
  }
  const toggleMcheyneReading=async(date,slot,desired)=>{
    try{return await withReadingStorageLock(()=>{
      const now=new Date()
      const next=setStoredMcheyneCompletion(localStorage,date,slot,now,desired)
      setMcheyneProgress(next.progress);setAnnualReading(next.annual)
      setTodayReadingDate(readingDateKey(now));setReadingProgressError(false)
      return next
    })}catch(error){setReadingProgressError(true);throw error}
  }
  useEffect(()=>{
    let active=true
    const syncYear=()=>setTodayReadingDate(readingDateKey(new Date()))
    const sync=()=>{
      syncYear()
      withReadingStorageLock(()=>{
        if(!active)return
        const next=readReadingSnapshot(localStorage)
        setAnnualReading(next.annual);setMcheyneProgress(next.progress)
        setDailyReadingGoal(next.goal);setReadingOrder(next.order)
        if(next.order!=='mcheyne')setActiveMcheyne(null)
        setReadingProgressError(false)
      }).catch(()=>{if(active)setReadingProgressError(true)})
    }
    const onStorage=event=>{if(event.storageArea===localStorage&&isReadingStorageKey(event.key))sync()}
    const timer=setInterval(syncYear,60000)
    window.addEventListener('focus',sync)
    window.addEventListener('storage',onStorage)
    document.addEventListener('visibilitychange',sync)
    sync()
    return ()=>{active=false;clearInterval(timer);window.removeEventListener('focus',sync);window.removeEventListener('storage',onStorage);document.removeEventListener('visibilitychange',sync)}
  },[])
  // UI updates follow successful writes only; never write a stale render back on mount/sync.
  const toggleReadingChapter=async(targetBook,targetChapter,desired)=>{
    const key=chapterKey(targetBook,targetChapter)
    if(!validReadingKeys.has(key)||typeof desired!=='boolean')return
    try{await withReadingStorageLock(()=>{
      const now=new Date()
      const result=setStoredChapterCompletion(localStorage,key,now,desired)
      setAnnualReading(result.annual);setTodayReadingDate(readingDateKey(now));setReadingProgressError(false)
    })}catch{setReadingProgressError(true)}
  }
  const saveReadingRange=async values=>{
    try{return await withReadingStorageLock(()=>{
      const today=readingDateKey(new Date())
      const result=updateStoredAnnualReading(localStorage,annual=>recordReadingRange(annual,{...values,today}))
      setTodayReadingDate(today);setAnnualReading(result.annual);setReadingProgressError(false)
      return result
    })}catch(error){setReadingProgressError(true);throw error}
  }
  const saveReadingEdit=async values=>{
    try{return await withReadingStorageLock(()=>{
      const today=readingDateKey(new Date())
      const result=updateStoredAnnualReading(localStorage,annual=>editReadingRecord(annual,{...values,today}))
      setTodayReadingDate(today);setAnnualReading(result.annual);setReadingProgressError(false)
      return result
    })}catch(error){setReadingProgressError(true);throw error}
  }
  // A direct #worship visit should not download Bible text or change reading history.
  const [readerStarted,setReaderStarted]=useState(tab==='read')
  const readerEnabled=readerStarted&&!showSetup
  const [searchBusy,setSearchBusy]=useState(false)
  const [searchReferenceError,setSearchReferenceError]=useState('')
  const [searchScope,setSearchScope]=useState('auto')
  const [recentSearches,setRecentSearches]=useState(()=>loadSearchHistory())
  const [searchHistoryError,setSearchHistoryError]=useState(false)
  useEffect(()=>{
    const sync=event=>{
      if(event.key===searchHistoryKey||event.key===null){setRecentSearches(loadSearchHistory());setSearchHistoryError(false)}
    }
    window.addEventListener('storage',sync)
    return ()=>window.removeEventListener('storage',sync)
  },[])
  const updateRecentSearches=change=>{
    // Re-read persistent data before a new edit unless storage already failed
    // in this session; in that case keep the usable in-memory list.
    const next=change(searchHistoryError?recentSearches:loadSearchHistory())
    setRecentSearches(next)
    setSearchHistoryError(!saveSearchHistory(next))
  }
  const [saveData,setSaveData]=useState(()=>localStorage.getItem('kyanza-search-saved')==='1')
  const changeSaving=value=>{
    setSaveData(value)
    setSearchReport(null)
    try{localStorage.setItem('kyanza-search-saved',value?'1':'0')}catch{}
  }
  const [offline,setOffline]=useState(()=>!navigator.onLine)
  useEffect(()=>{
    const sync=()=>setOffline(!navigator.onLine)
    window.addEventListener('online',sync)
    window.addEventListener('offline',sync)
    return ()=>{window.removeEventListener('online',sync);window.removeEventListener('offline',sync)}
  },[])
  const [searchBookScope,setSearchBookScope]=useState('all')
  const [searchBookCode,setSearchBookCode]=useState(null)
  const searchTargetBook=books.find(item=>item.code===searchBookCode)||book
  const searchTargetBooks=selectOfflineBooks(books,searchBookScope,searchTargetBook.code)
  const selectedSearchVersions=searchVersions(search,primaryVersion,searchScope)
  const searchVersionCount=selectedSearchVersions.length
  const searchSavedOnly=saveData||offline
  const [searchAvailability,setSearchAvailability]=useState(null)
  useEffect(()=>{
    if(tab!=='search'||!searchSavedOnly){setSearchAvailability(null);return}
    const controller=new AbortController()
    setSearchAvailability(null)
    getSearchAvailability(translationList.map(item=>item.id),{signal:controller.signal}).then(status=>{
      if(!controller.signal.aborted)setSearchAvailability(status)
    })
    return ()=>controller.abort()
  },[tab,searchSavedOnly,offlineDownloading])
  const searchBookCount=searchTargetBooks.length*searchVersionCount
  const storedSearchBookCount=searchAvailability?countSearchBooks(searchTargetBooks,selectedSearchVersions,searchAvailability.saved):null
  const searchStorageError=searchAvailability?.errors.some(id=>selectedSearchVersions.includes(id))
  const [searchReport,setSearchReport]=useState(null)
  const reportVersionCount=searchReport?.versionCount??searchVersionCount
  const searchCoverage=searchReport?.totalBooks??(searchSavedOnly?storedSearchBookCount:searchBookCount)
  const [searchOffsets,setSearchOffsets]=useState({})
  const [pendingSearchJump,setPendingSearchJump]=useState(null)
  const searchController=useRef(null)
  const noteInputRef=useRef(null)
  const quoteRange=useRef({start:0,end:0})
  const readerTouch=useRef(null)
  const readerSwipeClick=useRef(0)
  const readerCard=useRef(null)
  const readerMotion=useRef(null)
  const swipeArrival=useRef(null)
  const reduceReaderMotion=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true
  const resetReaderDrag=(animate=false)=>{
    const card=readerCard.current
    if(!card)return
    const transform=card.style.transform
    readerMotion.current?.cancel()
    readerMotion.current=null
    card.style.transform=''
    if(animate&&transform&&card.animate&&!reduceReaderMotion()){
      readerMotion.current=card.animate([{transform},{transform:'translateX(0)'}],{duration:160,easing:'ease-out'})
    }
  }
  useLayoutEffect(()=>()=>{readerTouch.current=null;swipeArrival.current=null;readerMotion.current?.cancel();readerMotion.current=null},[tab])
  const headerRef=useRef(null)
  useLayoutEffect(()=>{
    const header=headerRef.current
    const app=header?.closest('.app')
    if(!header||!app)return
    const syncHeaderHeight=()=>app.style.setProperty('--reader-header-height',header.offsetHeight+'px')
    syncHeaderHeight()
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(syncHeaderHeight):null
    observer?.observe(header)
    window.addEventListener('resize',syncHeaderHeight)
    return()=>{observer?.disconnect();window.removeEventListener('resize',syncHeaderHeight)}
  },[book,chapter,lang,showSetup,tab])
  const readingScroll=useRef(null)
  const readingKey=book.code+':'+chapter+':'+primaryVersion+':'+(compare?secondaryVersion:'single')
  const [optionPage,setOptionPage]=useState(null)
  const optionShortcuts=[
    ['ink',Highlighter,'형광펜','အရောင်ခြယ်ထားသည်'],
    ['study',BookOpen,'성경 공부','ကျမ်းစာလေ့လာမှု'],
    ['ministry',NotebookPen,'설교 도구','တရားဟောရန်']
  ]
  const optionGroups=[
    {pages:['font','reading'],Icon:Type,title:lang==='ko'?'글자와 읽기':'စာလုံးနှင့် ဖတ်ရှုပုံ',
      labels:lang==='ko'?{font:'글자 크기',reading:'읽기 환경'}:{font:'စာလုံးအရွယ်အစား',reading:'ဖတ်ရှုပုံ'}},
    {pages:['offline','backup'],Icon:Share2,title:lang==='ko'?'오프라인 성경과 백업':'အော့ဖ်လိုင်းနှင့် အရန်သိမ်းခြင်း',
      labels:lang==='ko'?{offline:'오프라인 성경',backup:'기록 백업'}:{offline:'အော့ဖ်လိုင်း ကျမ်းစာ',backup:'အရန်သိမ်းရန်'}},
    {pages:['language','about'],Icon:Languages,title:lang==='ko'?'언어와 앱 정보':'ဘာသာစကားနှင့် အက်ပ်အကြောင်း',
      labels:lang==='ko'?{language:'앱 언어',about:'앱 정보 및 의견'}:{language:'ဘာသာစကား',about:'အက်ပ်အကြောင်း'}}
  ]
  const optionGroup=optionGroups.find(group=>group.pages.includes(optionPage))
  const activeOption=optionGroup?.title||optionShortcuts.find(([id])=>id===optionPage)?.[lang==='ko'?2:3]
  const optionTitle=lang==='ko'?'옵션':'ဆက်တင်များ'
  const toggleVersions=()=>{setShowNavigator(false);setShowVersions(open=>!open)}
  const closeVersionsOutside=event=>{
    if(!showVersions||event.target.closest('#translation-panel,[data-version-toggle]'))return
    setShowVersions(false)
    if(!event.target.closest('button,a,input,select,textarea,label,[role="button"]'))event.stopPropagation()
  }
  useEffect(()=>{
    if(!showVersions&&!optionPage)return
    const escape=e=>{
      if(e.key!=='Escape'||e.defaultPrevented||document.querySelector('.ky-stage'))return
      if(showVersions)setShowVersions(false)
      else if(!showInstall&&!showNavigator)setOptionPage(null)
    }
    document.addEventListener('keydown',escape)
    return ()=>document.removeEventListener('keydown',escape)
  },[showVersions,optionPage,showInstall,showNavigator])
  const setTab=(next,resetReading=false)=>{
    setShowVersions(false)
    setOptionPage(null)
    if(next!=='worship')chooseHymn(null)
    if(next!=='settings')selectSermon(null)
    if(next===tab)return
    if(tab==='read'){
    focusReader(false)
      saveReading.current?.()
      readingScroll.current={key:readingKey,top:window.scrollY}
      setPendingSearchJump(null)
    }
    if(next==='read'&&resetReading)readingScroll.current=null
    if(next==='worship'||tab==='worship'){
      const url=new URL(window.location.href)
      url.hash=next==='worship'?'worship':''
      window.history.replaceState(window.history.state,'',url)
    }
    if(next==='read')setReaderStarted(true)
    setActiveTab(next)
  }
  // Each menu opens at the top. Only a return to the same passage restores reading position.
  useLayoutEffect(()=>{
    const saved=readingScroll.current
    const top=tab==='read'&&!pendingSearchJump&&saved?.key===readingKey?saved.top:0
    window.scrollTo({top:immersive&&top>84?top-84:top,behavior:'instant'})
    setShowScrollTop(window.scrollY>420)
  },[tab,optionPage])
  const [quotePicker,setQuotePicker]=useState(null)
  const [quoteData,setQuoteData]=useState(null)
  const [quoteLoading,setQuoteLoading]=useState(false)
  const [quoteError,setQuoteError]=useState(false)
  const [originalTarget,setOriginalTarget]=useState(null)
  const [comparisonTarget,setComparisonTarget]=useState(null)
  const versionNames=translationNames
  useEffect(()=>{
    if(!('serviceWorker' in navigator)||!('caches' in window))return
    let active=true
    let previous=navigator.serviceWorker.controller
    const controller=()=>{
      const next=navigator.serviceWorker.controller
      if(previous&&next&&previous!==next)setAppUpdateReady(true)
      previous=next
    }
    navigator.serviceWorker.addEventListener('controllerchange',controller)

    return()=>{active=false;navigator.serviceWorker.removeEventListener('controllerchange',controller)}
  },[])
  useEffect(()=>{
    if(tab!=='settings'||optionPage!=='offline'||!('caches' in window))return
    let active=true
    setOfflineAppReady(false)
    const refresh=()=>hasCompleteOfflineShell(caches).then(ready=>{if(active)setOfflineAppReady(ready)}).catch(()=>{if(active)setOfflineAppReady(false)})
    refresh()
    navigator.serviceWorker?.addEventListener('controllerchange',refresh)
    return()=>{active=false;navigator.serviceWorker?.removeEventListener('controllerchange',refresh)}
  },[tab,optionPage])
  const offlineVersions=translationList
  useEffect(()=>{
    if(tab!=='settings'||optionPage!=='offline')return
    let active=true
    const controller=new AbortController()
    const forceVerify=forceOfflineVerify.current
    forceOfflineVerify.current=false
    const checking=offlineVersions.filter(item=>item.id!==downloadVersionRef.current)
    setOfflineError(old=>({...old,storage:''}))
    setOfflineChecking(Object.fromEntries(checking.map(item=>[item.id,true])))
    // Check one version at a time on low-memory phones and publish each
    // result immediately. A manual recheck can validate even marked books.
    ;(async()=>{
      for(const item of checking){
        if(!active)break
        try{
          const saved=await getSavedBibleCodes(item.id,{forceVerify,signal:controller.signal})
          if(active&&downloadVersionRef.current!==item.id)setOfflineSavedBooks(old=>({...old,[item.id]:saved}))
        }catch{
          if(active)setOfflineError(old=>({...old,storage:lang==='ko'?'오프라인 저장 상태를 확인하지 못했습니다. 다시 확인해 주세요.':'အော့ဖ်လိုင်း သိမ်းဆည်းမှု မစစ်ဆေးနိုင်ပါ။ ထပ်စစ်ဆေးပါ။'}))
        }finally{
          if(active)setOfflineChecking(old=>({...old,[item.id]:false}))
        }
      }
    })()
    return ()=>{active=false;controller.abort()}
  },[tab,optionPage,offlineVerifyRequest,lang])
  const downloadOffline=async (version,targetBooks,requestedTarget)=>{
    if(downloadController.current||!targetBooks.length)return false
    setOfflineTargets(old=>requestedTarget?{...old,[version]:requestedTarget}:old[version]?old:{...old,[version]:{scope:'all',code:book.code}})
    const controller=new AbortController()
    downloadController.current=controller
    downloadVersionRef.current=version
    setOfflineDownloading(version)
    setOfflineError(old=>({...old,[version]:''}))
    try{
      await navigator.storage?.persist?.().catch(()=>false)
      await downloadBible({
        version,books:targetBooks,load:bookLoaders[version],signal:controller.signal,
        onProgress:(_count,saved)=>setOfflineSavedBooks(old=>({...old,[version]:saved}))
      })
      return !controller.signal.aborted
    }catch(error){
      if(!controller.signal.aborted){
        setOfflineError(old=>({...old,[version]:lang==='ko'?'다운로드가 중단되었습니다. 네트워크·저장 공간 확인 후 다시 누르면 이어받습니다.':'ဒေါင်းလုဒ် ရပ်သွားပါသည်။ အင်တာနက်ချိတ်ဆက်မှုနှင့် စက်တွင် နေရာလွတ် ရှိမရှိ စစ်ဆေးပြီး ဆက်လက်ဒေါင်းလုဒ်လုပ်ပါ။'}))
      }
      return false
    }finally{
      downloadController.current=null
      downloadVersionRef.current=null
      setOfflineDownloading(null)
    }
  }
  useEffect(()=>{if(!showBrandSplash)return;const timer=setTimeout(()=>{setShowBrandSplash(false);try{sessionStorage.setItem('kyanza-splash-seen','1')}catch{}},450);return()=>clearTimeout(timer)},[showBrandSplash])
  const previousChapter=useRef({book,chapter})
  useEffect(()=>{
    if(previousChapter.current.book===book&&previousChapter.current.chapter===chapter)return
    previousChapter.current={book,chapter}
    setSelectedVerse(1);setHasSelectedVerse(false)
  },[book,chapter])
  useEffect(()=>{const onScroll=()=>setShowScrollTop(window.scrollY>420);window.addEventListener('scroll',onScroll,{passive:true});onScroll();return()=>window.removeEventListener('scroll',onScroll)},[])
  useKoreanFont(optionPage==='ministry'||lang==='ko'||primaryVersion==='ko'||(compare&&secondaryVersion==='ko')||
    searchReport?.groups.some(group=>group.version==='ko'&&group.total>0))
  const [primaryRetry,setPrimaryRetry]=useState(0)
  const primary=useReaderBook(book,readerEnabled?primaryVersion:null,primaryRetry)
  const [secondaryRetry,setSecondaryRetry]=useState(0)
  const secondary=useReaderBook(book,readerEnabled&&compare&&secondaryVersion!==primaryVersion?secondaryVersion:null,secondaryRetry)
  // Start while the user picks a chapter, or just before the next book boundary.
  const pickingBook=showNavigator&&navBook.code!==book.code
  const upcoming=pickingBook?navBook:
    (!showNavigator&&primary?.data&&chapter===book.chapters?books[books.findIndex(b=>b.code===book.code)+1]:
      null)
  useWarmBook(tab==='read'&&!limited&&!saveData&&!offline&&readerEnabled?upcoming:null,
    primaryVersion,compare?secondaryVersion:null,pickingBook?75:400)
  const readerBookData=primary?.data
  const secondaryData=compare&&secondaryVersion===primaryVersion?readerBookData:secondary?.data
  const bibleLoading=readerEnabled&&!primary
  const bibleError=primary?.error?(lang==='ko'?'본문을 열 수 없습니다. 인터넷 연결을 확인해 주세요.':'ကျမ်းစာကို ဖွင့်၍မရပါ။ အင်တာနက်ကို စစ်ဆေးပါ။'):''
  const localBookName=b=>lang==='ko'?b.ko:(burmeseBookNames[b.code]||b.en)
  const bookTitle=localBookName(book)
  const listedBookmarks=useMemo(()=>tab==='saved'?listBookmarks(bookmarks,{
    query:bookmarkQuery,testament:bookmarkTestament,order:bookmarkOrder,
    names:target=>[burmeseBookNames[target?.code],...(passageAliases[target?.code]||[])]
  }):[],[tab,bookmarks,bookmarkQuery,bookmarkTestament,bookmarkOrder])
  const recoveryNeeded=tab==='read'&&Boolean(primary?.error||secondary?.error)
  const readerSavedVersions=useReaderSavedVersions(book,recoveryNeeded||showVersions,offlineDownloading)
  const previousOffline=useRef(offline)
  useEffect(()=>{
    const reconnected=previousOffline.current&&!offline
    previousOffline.current=offline
    if(reconnected&&tab==='read'){
      if(primary?.error)setPrimaryRetry(n=>n+1)
      if(secondary?.error)setSecondaryRetry(n=>n+1)
    }
  },[offline,tab,primary?.error,secondary?.error])
  const saveReaderBook=async (version,retry)=>{
    const ok=await downloadOffline(version,[book],{scope:'book',code:book.code})
    if(ok)retry(n=>n+1)
  }
  const chapterVerses=readerBookData?.bookCode===book.code ? readerBookData.chapters[chapter]||emptyChapter : emptyChapter
  useLayoutEffect(()=>{
    const arrival=swipeArrival.current
    if(!arrival||tab!=='read')return
    if(arrival.code!==book.code||arrival.chapter!==chapter||arrival.version!==primaryVersion){swipeArrival.current=null;return}
    if(bibleLoading||readerBookData?.bookCode!==book.code)return
    swipeArrival.current=null
    const card=readerCard.current
    if(!card?.animate||reduceReaderMotion())return
    readerMotion.current?.cancel()
    card.style.transform=''
    readerMotion.current=card.animate([{transform:'translateX('+(arrival.direction*12)+'%)',opacity:.72},{transform:'translateX(0)',opacity:1}],{duration:135,easing:'cubic-bezier(.2,.75,.25,1)'})
  },[tab,book.code,chapter,primaryVersion,bibleLoading,readerBookData])
  const verses=useMemo(()=>chapterVerses.map(v=>v.text),[chapterVerses])
  const verseNumbers=useMemo(()=>chapterVerses.map(v=>v.number),[chapterVerses])
  const findVerseEntry=(n)=>chapterVerses.find(v=>{const [start,endRaw]=String(v.number).split('-').map(Number);const end=endRaw??start;const target=Number(n);return String(v.number)===String(n)||(Number.isFinite(target)&&target>=start&&target<=end)})
  const getVerseText=(n)=>findVerseEntry(n)?.text||''
  const canonicalVerseNumber=(n)=>findVerseEntry(n)?.number??n
  const openVerseComparison=(cardOnly=false)=>{
    const selected=selectedVerseNumbers(copySelection.length?copySelection:[selectedVerse])
    if(selected.length)setComparisonTarget({book,cardOnly,version:primaryVersion,name:bookTitle,chapter,verses:selected,fontSize})
  }
  const openOriginalLanguage=()=>{
    const picked=copySelection.length?copySelection:[selectedVerse]
    const verses=[...new Set(picked.flatMap(value=>{
      const [first,last]=String(value).split('-').map(Number)
      if(!Number.isInteger(first)||first<1)return []
      const end=Number.isInteger(last)&&last>=first&&last-first<200?last:first
      return Array.from({length:end-first+1},(_,i)=>first+i)
    }))].sort((a,b)=>a-b)
    if(verses.length){
      const translations=[{version:primaryVersion,label:versionNames[primaryVersion],entries:readerBookData?.bookCode===book.code?chapterVerses:[]}]
      if(compare&&secondaryVersion!==primaryVersion){
        translations.push({version:secondaryVersion,label:versionNames[secondaryVersion],entries:secondaryChapterVerses})
      }
      setOriginalTarget({code:book.code,name:bookTitle,chapter,verses,translations,fontSize,testament:books.findIndex(b=>b.code===book.code)<books.findIndex(b=>b.code==='MAT')?'OT':'NT'})
    }
  }
  const isVerseSelected=(n)=>hasSelectedVerse&&copySelection.includes(String(n))
  const secondaryChapterVerses=secondaryData?.bookCode===book.code ? secondaryData.chapters[chapter]||emptyChapter : emptyChapter
  const secondaryLoading=compare&&secondaryVersion!==primaryVersion&&!secondary
  const secondaryUnavailable=compare&&secondaryVersion!==primaryVersion&&!secondaryLoading&&!secondaryChapterVerses.length
  // All five translations have a compact local index; opening the navigator never waits for Bible text.
  const navigatorSavedStatus=useNavigatorSavedBooks(primaryVersion,showNavigator,offlineDownloading)
  const navigatorSavedCodes=navigatorSavedStatus?.codes||null
  const navigatorSavedFilter=navSavedOnly&&Boolean(navigatorSavedCodes?.size)
  const chooseNavBook=b=>{setNavBook(b);setNavChapter(1)}
  const toggleNavigatorSavedFilter=()=>{
    if(navigatorSavedFilter){setNavSavedOnly(false);return}
    const next=chooseSavedNavigatorBook(books,navigatorSavedCodes,navBook.code)
    if(!next)return
    setNavSavedOnly(true)
    if(next.code!==navBook.code)chooseNavBook(next)
  }
  // If newly verified storage no longer includes the selected book, keep the
  // selected passage consistent with the filtered list.
  useEffect(()=>{
    if(!showNavigator||!navSavedOnly||!navigatorSavedStatus)return
    if(!navigatorSavedCodes?.size){setNavSavedOnly(false);return}
    if(!navigatorSavedCodes.has(navBook.code)){
      const next=chooseSavedNavigatorBook(books,navigatorSavedCodes,navBook.code)
      if(next){setNavBook(next);setNavChapter(1)}
    }
  },[showNavigator,navSavedOnly,navigatorSavedStatus,navBook.code,navigatorSavedCodes])
  const navigatorVerseCount=verseCounts[primaryVersion]?.[navBook.code]?.[navChapter-1]||0
  const navigateToPassage=(targetBook,targetChapter,verse,version=primaryVersion,mcheyneContext=null)=>{
    setActiveMcheyne(mcheyneContext)
    setCopySelection([]);setCopyMode(false);setHasSelectedVerse(false)
    if(version!==primaryVersion)setVersion('primary',version)
    setPendingSearchJump({code:targetBook.code,chapter:targetChapter,verse,version})
    setBook(targetBook);setChapter(targetChapter);setTab('read',true);setShowNavigator(false)
  }
  const openMcheynePassage=(targetBook,targetChapter,verse,date,slot)=>{
    setMcheyneDate(date)
    navigateToPassage(targetBook,targetChapter,verse,primaryVersion,{date,slot})
  }
  const mcheyneEnd=readingOrder==='mcheyne'?mcheyneReaderEnd(activeMcheyne,book.code,chapter,todayReadingDate):null
  const mcheyneInlineIndex=mcheyneEnd?verseNumbers.findIndex(n=>containsMcheyneVerse(n,mcheyneEnd.endVerse)):-1
  const mcheyneReaderRecords=activeMcheyne?mcheyneProgress[activeMcheyne.date.slice(0,4)]||{}:{}
  const readerMcheyneChecked=activeMcheyne?hasReadingRecord(mcheyneReaderRecords,activeMcheyne.date.slice(5)+':'+activeMcheyne.slot):false
  const readerMcheyneNext=mcheyneEnd?nextMcheyneSlot(mcheyneReaderRecords,activeMcheyne.date,activeMcheyne.slot):null
  const continueMcheyne=()=>{
    if(readerMcheyneNext===null){setHistoryView('tracker');setTab('history');return}
    const next=mcheyneDay(activeMcheyne.date)[readerMcheyneNext],start=next.starts[0]
    openMcheynePassage(next.book,start.chapter,start.verse,activeMcheyne.date,readerMcheyneNext)
  }
  const mcheyneReaderCompletion=mcheyneEnd&&!bibleLoading&&!bibleError&&chapterVerses.length>0?<McheyneReaderCompletion key={activeMcheyne.date+':'+activeMcheyne.slot} lang={lang} context={activeMcheyne} portion={mcheyneEnd.portion} checked={readerMcheyneChecked} onToggle={toggleMcheyneReading} onNext={continueMcheyne} hasNext={readerMcheyneNext!==null}/>:null
  const openNavigatorVerse=n=>navigateToPassage(navBook,navChapter,n)
  const secondaryTexts=useMemo(
    ()=>compare ? alignVerses(chapterVerses,secondaryChapterVerses,primaryVersion==='msb'||secondaryVersion==='msb') : [],
    [compare,chapterVerses,secondaryChapterVerses,primaryVersion,secondaryVersion]
  )
  const bookmarkKeys=useMemo(()=>new Set(bookmarks.map(item=>item.key)),[bookmarks])
  const markedKeys=useMemo(()=>new Set(marked),[marked])
  const currentVersionSelection={primary:primaryVersion,secondary:secondaryVersion,compare}
  const applyVersionSelection=next=>{
    setPrimaryVersion(next.primary);setSecondaryVersion(next.secondary);setCompare(next.compare)
    try{
      localStorage.setItem('bible-primary-version',next.primary)
      localStorage.setItem('bible-secondary-version',next.secondary)
      localStorage.setItem('bible-compare',String(next.compare))
    }catch{}
  }
  const setVersion=(which,value)=>applyVersionSelection(chooseReaderVersion(currentVersionSelection,which,value))
  const toggleCompare=()=>applyVersionSelection(toggleReaderComparison(currentVersionSelection))
  const toggleMark=(n)=>setMarked(v=>{const key=book.code+':'+chapter+':'+canonicalVerseNumber(n);const next=v.includes(key)?v.filter(x=>x!==key):[...v,key];localStorage.setItem('bible-highlights',JSON.stringify(next));return next})
  const markKeys=(numbers,color)=>{
    const keys=numbers.map(n=>book.code+':'+chapter+':'+canonicalVerseNumber(n))
    try{
      const next=paint(localStorage,keys,color)
      setMarked(next.marked);setInk(next.ink);openPalette(false);warn(false)
    }catch{warn(true)}
  }
  const toggleSelectedHighlights=()=>openPalette(!palette)
  const passageKey=(n)=>book.code+':'+chapter+':'+n

  // Independent notes may share a verse; group notes retain all referenced verses.
  // Keep both existing v2 grouped notes and legacy per-verse localStorage keys.
  const normalizeNoteVerses=values=>[...new Set(values.map(v=>String(canonicalVerseNumber(v))))].sort((a,b)=>Number.parseInt(a,10)-Number.parseInt(b,10))
  const chapterNotes=useMemo(
    ()=>indexChapterNotes(verseNotes,book.code,chapter,chapterVerses,localStorage),
    [verseNotes,book.code,chapter,chapterVerses]
  )
  const notesForVerses=values=>{
    const notes=normalizeNoteVerses(values).flatMap(number=>chapterNotes.get(number)||[])
    return [...new Set(notes)].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0))
  }
  const formatNoteTime=timestamp=>timestamp&&Number.isFinite(Number(timestamp))?new Date(Number(timestamp)).toLocaleString(lang==='ko'?'ko-KR':'my-MM',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}):null
  const openNotesFor=values=>{
    const verses=normalizeNoteVerses(values)
    setNoteVerses(verses);setNoteEditVerses(verses);setNoteTarget(null);setNote('')
    setNoteMode(notesForVerses(verses).length?'list':'edit');setShowNote(true)
  }
  const openNote=()=>openNotesFor(copySelection.length?copySelection:[selectedVerse])
  const beginNewNote=()=>{setNoteTarget(null);setNoteEditVerses(noteVerses);setNote('');setNoteMode('edit')}
  const editSavedNote=item=>{setNoteTarget(item.id);setNoteEditVerses(item.verses);setNote(item.text);setNoteMode('edit')}
  const openQuotePicker=(start,end)=>{
    quoteRange.current={start,end}
    setQuoteData(null);setQuoteLoading(true);setQuoteError(false)
    setQuotePicker({book,chapter,version:primaryVersion,verses:[]})
  }
  const changeNoteText=e=>{
    const value=e.target.value,caret=e.target.selectionStart??value.length
    setNote(value)
    if(!e.nativeEvent?.isComposing&&value!==note&&value[caret-1]==='@'&&value.length>=note.length){
      openQuotePicker(caret-1,caret)
    }
  }
  const openQuoteAtCursor=()=>{
    const input=noteInputRef.current
    const start=input?.selectionStart??note.length,end=input?.selectionEnd??start
    openQuotePicker(start,end)
  }
  useEffect(()=>{
    if(!showNote){setQuotePicker(null);return}
    if(!quotePicker)return
    let active=true
    setQuoteData(null);setQuoteLoading(true);setQuoteError(false)
    const loader=bookLoaders[quotePicker.version]
    loader(quotePicker.book).then(data=>{
      if(active){setQuoteData(data);setQuoteError(!data?.chapters?.[1]?.length)}
    }).catch(()=>{if(active)setQuoteError(true)}).finally(()=>{if(active)setQuoteLoading(false)})
    return()=>{active=false}
  },[showNote,quotePicker?.book.code,quotePicker?.version])
  const quoteEntries=quoteData?.bookCode===quotePicker?.book.code?(quoteData?.chapters?.[quotePicker?.chapter]||[]):[]
  const chosenQuoteEntries=quoteEntries.filter(entry=>quotePicker?.verses.includes(String(entry.number)))
  const insertQuote=()=>{
    if(!quotePicker||quoteLoading||!chosenQuoteEntries.length)return
    const address=localBookName(quotePicker.book)+' '+quotePicker.chapter+':'+formatVerseRanges(chosenQuoteEntries.map(v=>v.number))
    const citation='['+address+' · '+versionNames[quotePicker.version]+']\n'+chosenQuoteEntries.map(v=>v.number+' '+v.text).join('\n')
    const {start,end}=quoteRange.current
    const before=note.slice(0,start),after=note.slice(end)
    const left=before&&!before.endsWith('\n')?'\n':''
    const insertion=left+citation+'\n'
    setNote(before+insertion+after);setQuotePicker(null)
    requestAnimationFrame(()=>{const input=noteInputRef.current;if(input){input.focus();input.setSelectionRange(start+insertion.length,start+insertion.length)}})
  }
  const [citation,setCitation]=useState(null)
  const citationDialog=useRef(null)
  useEffect(()=>{
    if(citation && !citationDialog.current.open) citationDialog.current.showModal()
  },[citation])
  const openCitation=async (target,chapter,numbers,version)=>{
    const request={title:localBookName(target)+' '+chapter+':'+numbers+' · '+versionNames[version]}
    setCitation(request)
    try{
      const loader=bookLoaders[version]
      const ranges=numbers.split(',').map(part=>part.trim().split(/[-~]/).map(Number))
      const data=await loader(target)
      const entries=(data?.chapters?.[chapter]||[]).filter(entry=>{
        const [first,last=first]=String(entry.number).split('-').map(Number)
        return ranges.some(([start,end=start])=>first<=end&&last>=start)
      })
      setCitation(current=>current===request?{...request,entries}:current)
    }catch{
      setCitation(current=>current===request?{...request,entries:[]}:current)
    }
  }
  const renderNoteText=value=>String(value||'').split('\n').map((line,index)=>{
    const match=line.match(/^\[(.+?) (\d+):([\d,\s~-]+) · (.+)\]$/)
    const target=match&&books.find(b=>[b.ko,b.en,burmeseBookNames[b.code]].includes(match[1]))
    const version=match&&Object.keys(versionNames).find(id=>versionNames[id]===match[4])
    const targetChapter=match?Number(match[2]):0
    const verse=match?Number.parseInt(match[3],10):0
    return <span key={index}>{index>0?'\n':''}{target&&version&&targetChapter>0&&targetChapter<=target.chapters&&verse>0?<button type="button" aria-haspopup="dialog" onClick={()=>openCitation(target,targetChapter,match[3],version)} style={{border:0,background:'transparent',color:'#377ac5',font:'inherit',fontWeight:700,padding:0,textAlign:'start',textDecoration:'underline'}}>{localBookName(target)} {targetChapter}:{match[3]} · {versionNames[version]}</button>:line}</span>
  })
  const saveNote=()=>{
    const value=note.trim()
    if(!value)return
    if(noteTarget?.startsWith('legacy:')){
      localStorage.setItem('bible-note-'+noteTarget.slice(7),value)
      localStorage.setItem('bible-note-updated-'+noteTarget.slice(7),String(Date.now()))
      setVerseNotes(items=>[...items])
    }else{
      const id=noteTarget||'note:'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)
      const existing=verseNotes.find(item=>item.id===id)
      const next=[...verseNotes.filter(item=>item.id!==id),{id,book:book.code,chapter,verses:noteEditVerses,text:value,createdAt:existing?.createdAt||Date.now(),...(existing?{updatedAt:Date.now()}:{})}]
      localStorage.setItem('bible-verse-notes-v2',JSON.stringify(next))
      setVerseNotes(next)
    }
    setNoteTarget(null);setNote('');setNoteMode('list')
  }
  const deleteNote=item=>{
    if(!window.confirm(lang==='ko'?'이 메모를 삭제하시겠습니까?':'ဤမှတ်စုကို ဖျက်မလား။'))return
    if(item.id.startsWith('legacy:')){
      localStorage.removeItem('bible-note-'+item.id.slice(7))
      setVerseNotes(items=>[...items])
    }else{
      const next=verseNotes.filter(saved=>saved.id!==item.id)
      localStorage.setItem('bible-verse-notes-v2',JSON.stringify(next))
      setVerseNotes(next)
    }
    setNoteTarget(null);setNote('');setNoteMode('list')
  }
  const shareVerse=async()=>{const text=bookTitle+' '+chapter+':'+selectedVerse+' '+getVerseText(selectedVerse);try{if(navigator.share)await navigator.share({text});else if(navigator.clipboard)await navigator.clipboard.writeText(text)}catch(e){}}
  const updateBookmarks=change=>{
    try{
      const latest=readBookmarkRecords(localStorage)
      const next=change(latest)
      localStorage.setItem(bookmarkStorageKey,JSON.stringify(next))
      setBookmarks(next);setBookmarkStorageError(false)
    }catch{setBookmarkStorageError(true)}
  }
  const toggleBookmark=n=>{
    const verse=canonicalVerseNumber(n),key=passageKey(verse)
    updateBookmarks(items=>toggleBookmarkRecord(items,{key,book:book.code,bookName:bookTitle,chapter,verse,text:getVerseText(n),version:primaryVersion,createdAt:Date.now()}))
  }
  const removeBookmark=item=>{
    if(window.confirm(lang==='ko'?'이 북마크를 삭제하시겠습니까?':'ဤမှတ်သားချက်ကို ဖျက်မလား။'))updateBookmarks(items=>removeBookmarkRecord(items,item.key))
  }
  const changeFont=(n)=>{setFontSize(n);localStorage.setItem('bible-font-size',String(n))}
  useEffect(()=>{
    if(tab!=='search')setSearchBusy(false)
    return ()=>searchController.current?.abort()
  },[tab])
  const cancelSearch=()=>{
    searchController.current?.abort()
    setSearchBusy(false)
    setSearchReport(report=>report?.groups.length?report:null)
  }
  const clearSearchInput=()=>{
    setSearch('');setSearchReport(null);setSearchReferenceError('');setSearchOffsets({})
  }
  const recallSearch=entry=>{
    setSearch(entry.query);setSearchScope(entry.version);setSearchBookScope(entry.range);setSearchBookCode(entry.code)
    setSearchReport(null);setSearchReferenceError('');setSearchOffsets({})
  }
  const rememberRecentSearch=entry=>updateRecentSearches(items=>rememberSearch(items,entry))
  const runBibleSearch=async event=>{
    event.preventDefault()
    const query=search.trim()
    if(!normalizeSearch(query,'ko')||searchBusy)return
    const referenceVersion=searchScope==='auto'||searchScope==='all'?primaryVersion:searchScope
    const reference=parsePassageReference(query,referenceVersion)
    setSearchReferenceError('')
    if(!reference.error){
      rememberRecentSearch({query,kind:'reference',version:referenceVersion,range:'all'})
      setSearchReport(null);navigateToPassage(reference.book,reference.chapter,reference.verse,referenceVersion);return
    }
    if(reference.error!=='format'){setSearchReport(null);setSearchReferenceError(reference.error);return}
    rememberRecentSearch({query,kind:'text',version:searchScope==='all'?'all':selectedSearchVersions[0],range:searchBookScope,code:searchTargetBook.code})
    const controller=new AbortController()
    searchController.current=controller
    setSearchBusy(true);setSearchReport(null);setSearchOffsets({})
    try{
      await searchBible({
        books:searchTargetBooks,query,signal:controller.signal,
        versions:selectedSearchVersions,
        loaders:bookLoaders,savedOnly:searchSavedOnly,
        onUpdate:report=>{if(!controller.signal.aborted)setSearchReport(report)}
      })
    }finally{
      if(!controller.signal.aborted)setSearchBusy(false)
    }
  }
  const openSearchResult=(result,version)=>{
    setPendingSearchJump({code:result.book.code,chapter:result.chapter,verse:result.verse,version})
    setCopySelection([]);setCopyMode(false);setHasSelectedVerse(false)
    setVersion('primary',version);setBook(result.book);setChapter(result.chapter);setTab('read',true)
  }
  // Add just enough scroll range to reach the last verse.
  const verseTail=useRef(null)
  const stopVerseAlignment=useRef(null)
  useLayoutEffect(()=>()=>{
    stopVerseAlignment.current?.()
    if(verseTail.current)verseTail.current.style.height='0px'
  },[tab,readingKey])
  const alignVerseAtTop=row=>{
    stopVerseAlignment.current?.()
    const card=readerCard.current, header=headerRef.current, tail=verseTail.current
    if(!row||!card||!header||!tail)return
    const place=()=>{
      if(!row.isConnected)return
      const delta=row.getBoundingClientRect().top-header.getBoundingClientRect().bottom-4
      const target=window.scrollY+delta
      const pageHeight=window.scrollY+tail.getBoundingClientRect().top+parseFloat(getComputedStyle(tail.parentElement).paddingBottom)
      const extra=Math.max(0,Math.ceil(target+document.documentElement.clientHeight-pageHeight))
      if(tail.offsetHeight!==extra)tail.style.height=extra+'px'
      if(Math.abs(delta)>.5)window.scrollTo({top:target,behavior:'instant'})
    }
    // Follow late comparison text and font changes until the next user input.
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(place):null
    const events=['pointerdown','touchstart','wheel','keydown']
    const stop=()=>{
      observer?.disconnect()
      events.forEach(name=>window.removeEventListener(name,stop,true))
      window.removeEventListener('resize',place)
      stopVerseAlignment.current=null
    }
    stopVerseAlignment.current=stop
    events.forEach(name=>window.addEventListener(name,stop,{capture:true,passive:true}))
    window.addEventListener('resize',place)
    observer?.observe(card)
    observer?.observe(header)
    place()
  }
  useLayoutEffect(()=>{
    if(!pendingSearchJump||tab!=='read'||bibleLoading||primaryVersion!==pendingSearchJump.version||book.code!==pendingSearchJump.code||chapter!==pendingSearchJump.chapter)return
    const data=readerBookData
    if(data?.bookCode!==book.code)return
    const verse=Number.parseInt(pendingSearchJump.verse,10)
    const entry=data.chapters?.[chapter]?.find(v=>{
      const [first,last]=String(v.number).split('-').map(Number)
      return verse>=first&&verse<=(last??first)
    })
    const id='verse-'+String(entry?.number??pendingSearchJump.verse).split('-')[0]
    const element=document.getElementById(id)
    if(element){
      setSelectedVerse(pendingSearchJump.verse)
      alignVerseAtTop(element)
    }
    setPendingSearchJump(null)
  },[pendingSearchJump,tab,bibleLoading,primaryVersion,book,chapter,readerBookData])
  const moveReaderChapter=(direction)=>{
    const index=books.findIndex(item=>item.code===book.code)
    if(index<0)return false
    let nextBook=book
    let nextChapter=chapter+direction
    if(nextChapter>book.chapters){
      if(index===books.length-1)return false
      nextBook=books[index+1];nextChapter=1
    }else if(nextChapter<1){
      if(index===0)return false
      nextBook=books[index-1];nextChapter=nextBook.chapters
    }
    swipeArrival.current={code:nextBook.code,chapter:nextChapter,version:primaryVersion,direction}
    setPendingSearchJump(null)
    setCopySelection([]);setCopyMode(false);setHasSelectedVerse(false);setSelectedVerse(1)
    if(nextBook.code!==book.code)setBook(nextBook)
    setChapter(nextChapter)
    window.scrollTo({top:0,behavior:'instant'})
    return true
  }
  const startReaderTouch=(event)=>{
    readerSwipeClick.current=0
    resetReaderDrag()
    if(bibleLoading||event.touches.length!==1||event.target.closest('button,input,select,textarea,a')){
      readerTouch.current=null;return
    }
    const point=event.touches[0]
    readerTouch.current={id:point.identifier,x:point.clientX,y:point.clientY}
  }
  const trackReaderTouch=(event)=>{
    const start=readerTouch.current
    if(!start)return
    if(event.touches.length!==1){readerTouch.current=null;resetReaderDrag(true);return}
    const point=event.touches[0]
    if(point.identifier!==start.id){readerTouch.current=null;resetReaderDrag(true);return}
    const distance=point.clientX-start.x
    const dx=Math.abs(distance),dy=Math.abs(point.clientY-start.y)
    if(dy>24&&dy>=dx){readerTouch.current=null;resetReaderDrag(true);return}
    const card=readerCard.current
    if(card&&dx>12&&dx>dy*1.5&&!reduceReaderMotion()){
      const limit=Math.min(100,card.clientWidth*.24)
      card.style.transform='translateX('+Math.max(-limit,Math.min(limit,distance*.55))+'px)'
    }
  }
  const finishReaderTouch=(event)=>{
    const start=readerTouch.current
    readerTouch.current=null
    if(!start||event.touches.length!==0){resetReaderDrag(true);return}
    const point=Array.from(event.changedTouches).find(touch=>touch.identifier===start.id)
    if(!point||window.getSelection()?.toString()){resetReaderDrag(true);return}
    const dx=point.clientX-start.x,dy=point.clientY-start.y
    if(Math.abs(dx)<60||Math.abs(dx)<Math.abs(dy)*1.5){resetReaderDrag(true);return}
    readerSwipeClick.current=Date.now()+400
    const moved=moveReaderChapter(dx<0?1:-1)
    resetReaderDrag(!moved)
  }
  const suppressReaderSwipeClick=(event)=>{
    if(Date.now()<readerSwipeClick.current){event.preventDefault();event.stopPropagation();readerSwipeClick.current=0}
  }
  const changeLang=(value)=>{setLang(value);localStorage.setItem('bible-language',value)}
  const saveReading=useReadingPosition({
    book:book.code,chapter,selectedVerse,card:readerCard,header:headerRef,
    active:tab==='read'&&readerEnabled&&chapterVerses.length>0,
    jumping:Boolean(pendingSearchJump)
  })
  useEffect(()=>{if(!readerEnabled||bibleLoading||bibleError)return;const item={book:book.code,bookName:bookTitle,chapter};setHistory(v=>{const next=[item,...v.filter(x=>x.book!==item.book||x.chapter!==item.chapter)].slice(0,40);try{localStorage.setItem('bible-history',JSON.stringify(next))}catch{log('storage')}return next})},[book,chapter,readerEnabled,bibleLoading,bibleError])
  const collectNotes=()=>{
    const validNote=item=>{
      const target=books.find(b=>b.code===item?.book)
      return target&&Number.isInteger(Number(item.chapter))&&Number(item.chapter)>=1&&Number(item.chapter)<=target.chapters&&Array.isArray(item.verses)&&item.verses.length>0&&item.verses.every(v=>/^\d+(?:-\d+)?$/.test(String(v))&&Number.parseInt(v,10)>0)&&typeof item.text==='string'&&item.text.trim()
    }
    const list=verseNotes.filter(validNote)
    try{
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i)
        const match=key?.match(/^bible-note-([^:]+):(\d+):(\d+(?:-\d+)?)$/)
        if(!match)continue
        const item={id:'legacy:'+match[1]+':'+match[2]+':'+match[3],book:match[1],chapter:Number(match[2]),verses:[match[3]],text:localStorage.getItem(key),updatedAt:Number(localStorage.getItem('bible-note-updated-'+match[1]+':'+match[2]+':'+match[3])||0)}
        if(validNote(item))list.push(item)
      }
    }catch{}
    return list.sort((a,b)=>(Number(b.updatedAt||b.createdAt)||0)-(Number(a.updatedAt||a.createdAt)||0))
  }
  const [noteQuery,setNoteQuery]=useState('')
  const [noteScope,setNoteScope]=useState('all')
  const allNotes=useMemo(()=>tab==='notes'?collectNotes():[],[tab,verseNotes])
  const visibleNotes=filterNotes(allNotes,noteQuery,noteScope,b=>[burmeseBookNames[b.code],...(passageAliases[b.code]||[])])
  const closeLayer=citation?()=>citationDialog.current?.close():quotePicker?()=>setQuotePicker(null):showInstall&&!installed?dismissInstall:originalTarget?()=>setOriginalTarget(null):comparisonTarget?()=>setComparisonTarget(null):showNote?()=>setShowNote(false):showCopyModal?()=>setShowCopyModal(false):showBooks?()=>setShowBooks(false):showNavigator?()=>setShowNavigator(false):showVersions?()=>setShowVersions(false):null
  useOverlayBack(closeLayer)
  const safety=(tab==='history'||tab==='settings'&&!activeOption)?<StorageNotice ko={lang==='ko'} personal={Boolean(verseNotes.length||marked.length||bookmarks.length||Object.keys(annualReading).length||Object.keys(mcheyneProgress).length||read('kyansar-sermons-v1',[])?.length)} backup={()=>{setTab('settings');setOptionPage('backup')}}/>:null
  const tabIds=['read','notes','saved','history']
  const finishSetup=(language,primary,secondary)=>{
    localStorage.setItem('bible-language',language)
    localStorage.setItem('bible-primary-version',primary)
    localStorage.setItem('bible-secondary-version',secondary||'niv')
    localStorage.setItem('bible-compare',String(Boolean(secondary)))
    localStorage.setItem('kyanza-setup-complete','1')
    setLang(language);setPrimaryVersion(primary);setSecondaryVersion(secondary||'niv');setCompare(Boolean(secondary))
    setShowBrandSplash(false);setShowSetup(false)
    try{sessionStorage.setItem('kyanza-splash-seen','1')}catch{}
  }
  if(showSetup)return <FirstLaunchSetup onStart={finishSetup}/>
  return <main data-paper={tab==='read'?sty.paper:undefined} style={{'--ky-line':sty.line,'--ky-gap':sty.gap/100+'em'}} onClickCapture={closeVersionsOutside} className={(dark?'app dark':'app')+(immersive?' immersive':'')} lang={lang==='ko'?'ko':'my'}>{showBrandSplash&&<div className="kyanza-splash" aria-label="Kyansar Bible"><img src="/kyansar-walnut-192.png" alt="" style={{borderRadius:"22%"}}/><div className="kyanza-splash-name">Kyansar</div><div className="kyanza-splash-myanmar">ကျမ်းစာ</div><div className="kyanza-splash-tagline">THE WORD OF GOD</div></div>}
    {immersive&&<><style>{'.app.immersive{padding-top:calc(48px + env(safe-area-inset-top))!important;padding-bottom:0!important}.app.immersive>.reader-topbar,.app.immersive>.bottom-nav{display:none!important}'}</style>
      <button type="button" onClick={()=>focusReader(false)} style={{position:'fixed',top:'calc(4px + env(safe-area-inset-top))',right:14,zIndex:45,borderRadius:20,padding:'0 14px',minHeight:40,background:'var(--surface)',color:'var(--text)',border:'1px solid var(--line)'}}>{lang==='ko'?'전체 화면 종료':'မျက်နှာပြင်အပြည့်မှ ထွက်ရန်'} ×</button></>}
    {tab==='read'&&hold.enabled&&hold.supported&&hold.state==='failed'&&<button onClick={hold.toggle} style={{display:'block',margin:'6px auto',color:'var(--text)',background:'var(--surface)',border:'1px solid var(--line)'}}>{lang==='ko'?'화면 켜짐 유지 실패 · 끄기':'မျက်နှာပြင်ကို ဆက်ဖွင့်ထား၍ မရပါ · ပိတ်ရန်'}</button>}
    <header ref={headerRef} className="topbar reader-topbar">
      {tab==='worship'?<>
        <div className="topbar-title worship-heading">
          <span className="topbar-eyebrow">{lang==='ko'?'예배':'ဝတ်ပြုကိုးကွယ်ခြင်း'}</span>
          <h1 className="worship-title">{lang==='ko'?'찬송가·교독문':'ဓမ္မသီချင်းနှင့် အပြန်အလှန်ဖတ်ရန်'}</h1>
        </div>
        <button className="worship-return" onClick={()=>setTab('read')}><BookOpen size={17}/>{lang==='ko'?'성경으로':'ကျမ်းစာသို့'}</button>
      </>:<>
        <div className="topbar-title"><span className="topbar-eyebrow">{lang==='ko'?'성경 읽기':'ကျမ်းစာဖတ်ရှုခြင်း'}</span><button className="scripture-title-button" onClick={()=>{if(showNavigator){setShowNavigator(false)}else{if(tab!=='read')setTab('read');setNavBook(book);setNavChapter(chapter);setNavSavedOnly(false);setShowNavigator(true)}}} aria-label={lang==='ko'?'목차 및 구절 이동':'ကျမ်းစာအုပ်နှင့် အခန်းကြီး ရွေးရန်'}>{bookTitle} <span>{lang==='ko'?chapter+' 장':'အခန်းကြီး '+chapter}</span></button></div>
        <div className="top-actions"><button className="icon-btn" data-version-toggle="true" aria-expanded={showVersions} aria-controls={showVersions?"translation-panel":undefined} onClick={toggleVersions} aria-label={lang==='ko'?'역본 선택':'ဘာသာပြန်ကျမ်း ရွေးရန်'}><BookOpen/></button><button className="icon-btn" onClick={()=>setTab('search')} aria-label={t.search}><Search/></button><button className="icon-btn" onClick={()=>setTab('settings')} aria-label={lang==='ko'?'설정':'ဆက်တင်များ ဖွင့်ရန်'}><span className="more-dots">⋮</span></button></div>
      </>}
    </header>
    {tab==='worship' ? <DeferredError ko={lang==='ko'}><Suspense fallback={<DeferredLoading ko={lang==='ko'}/>}><Worship lang={lang} initialNumber={hymnNumber}/></Suspense></DeferredError> : tab==='read' ? <section className="reader">
      <div className="reader-heading reader-heading-hidden"><div><span className="eyebrow">{t.readEyebrow}</span><h1>{t.readTitle}</h1></div><div className="reader-actions"><button className={compare?'soft-btn compare-on':'soft-btn'} onClick={toggleCompare}><Columns2 size={16}/> {compare?(lang==='ko'?'함께 보기 중':'တွဲဖတ်နေသည်'): (lang==='ko'?'두 성경 함께 보기':'နှစ်မျိုးတွဲဖတ်ရန်')}</button></div></div>
      <div className="version-selectors"><label className="version-picker"><span>{lang==='ko'?'첫 번째 번역본':'ပထမ ဘာသာပြန်ကျမ်း'}</span><select value={primaryVersion} onChange={e=>setVersion('primary',e.target.value)}>{translationOptions(lang)}</select></label>{compare&&<label className="version-picker"><span>{lang==='ko'?'두 번째 번역본':'ဒုတိယ ဘာသာပြန်ကျမ်း'}</span><select value={secondaryVersion} onChange={e=>setVersion('secondary',e.target.value)}>{translationOptions(lang,primaryVersion)}</select></label>}</div><div className="selector-row"><button className="select-pill book-select" onClick={()=>setShowBooks(true)}>{bookTitle}<ChevronDown size={16}/></button><button className="select-pill" onClick={()=>setChapter(c=>Math.max(1,c-1))}><ChevronLeft size={15}/></button><span className="chapter-label">{lang==='ko'?<>{chapter} <small>{t.chapter}</small></>:<>အခန်းကြီး {chapter}</>}</span><button className="select-pill" onClick={()=>setChapter(c=>Math.min(book.chapters,c+1))}><ChevronRight size={15}/></button></div>
      {bookmarkStorageError&&<p className="sample-notice" role="alert">{lang==='ko'?'북마크 저장소를 확인하지 못했습니다. 기존 기록은 덮어쓰지 않았습니다.':'မှတ်သားချက်များကို မသိမ်းနိုင်ပါ။ မူလမှတ်တမ်းများကို မပြောင်းထားပါ။'}</p>}
      {auto&&<Scroll ko={lang==='ko'} speed={sty.speed} change={speed=>changeStyle({...sty,speed})} stop={()=>scrollAuto(false)} card={readerCard}/>}
      <div className="scripture-card" ref={readerCard} onTouchStart={startReaderTouch} onTouchMove={trackReaderTouch} onTouchEnd={finishReaderTouch} onTouchCancel={()=>{readerTouch.current=null;resetReaderDrag(true)}} onClickCapture={suppressReaderSwipeClick} style={{touchAction:'pan-y','--bible-font-size':`${fontSize}pt`,'--bible-secondary-font-size':`${Math.max(9,fontSize-1)}pt`}}><div className="scripture-meta"><span>{bookTitle} · {chapter}</span><span className="version-tag">{versionNames[primaryVersion]}</span></div>{secondaryLoading&&<div className="sample-notice" role="status">{versionNames[secondaryVersion]} · {lang==='ko'?'불러오는 중…':'ဖွင့်နေသည်…'}</div>}{secondaryUnavailable&&!bibleError&&<ReaderRecovery lang={lang} bookTitle={bookTitle} version={secondaryVersion} otherVersion={primaryVersion} saved={readerSavedVersions} offline={offline} downloading={offlineDownloading} downloadError={offlineTargets[secondaryVersion]?.code===book.code?offlineError[secondaryVersion]:''} onRetry={()=>setSecondaryRetry(n=>n+1)} onSave={()=>saveReaderBook(secondaryVersion,setSecondaryRetry)} onPause={offlineDownloading===secondaryVersion&&offlineTargets[secondaryVersion]?.scope==='book'&&offlineTargets[secondaryVersion]?.code===book.code?()=>downloadController.current?.abort():null} onChoose={id=>setVersion('secondary',id)} onDisableCompare={toggleCompare}/>}{(bibleLoading?[]:verses).map((v,i)=>{const verseNo=verseNumbers[i]??i+1;const rowNotes=chapterNotes.get(String(verseNo))||[];return <Fragment key={i}><div id={`verse-${String(verseNo).split('-')[0]}`} className={`verse ${isVerseSelected(verseNo)?'verse-selected':''} ${copySelection.includes(String(verseNo))?'verse-copy-selected':''} ${compare?'verse-comparison':''}`} onClick={()=>{if(copyMode){setCopySelection(s=>s.includes(String(verseNo))?s.filter(x=>x!==String(verseNo)):[...s,String(verseNo)]);return}const next=copySelection.includes(String(verseNo))?copySelection.filter(x=>x!==String(verseNo)):[...copySelection,String(verseNo)];setCopySelection(next);setHasSelectedVerse(next.length>0);setSelectedVerse(next.length?next[next.length-1]:verseNo)}}><span className="verse-num" style={{fontSize:numberSize+"pt",flexBasis:Math.max(20,numberSize*1.95),overflowWrap:"anywhere"}}>{verseNo}</span><div className="verse-texts"><p data-version={primaryVersion} className={compare?'verse-primary':''} style={{fontSize:`${fontSize}pt`}}><span data-pen={ink[passageKey(verseNo)]||'yellow'} className={markedKeys.has(passageKey(verseNo))?'verse-ink-highlight':''}>{v}</span></p>{compare&&secondaryChapterVerses.length>0&&<p data-version={secondaryVersion} className="verse-secondary" style={{fontSize:`${Math.max(9,fontSize-1)}pt`}}><span data-pen={ink[passageKey(verseNo)]||'yellow'} className={markedKeys.has(passageKey(verseNo))?'verse-ink-highlight':''}>{secondaryTexts[i]}</span></p>}{rowNotes.length>0&&<button type="button" className="verse-note-indicator" title={lang==='ko'?'메모 목록':'မှတ်စုများ'} onClick={e=>{e.stopPropagation();openNotesFor([verseNo])}}><NotebookPen size={13}/><span>{lang==='ko'?'메모':'မှတ်စု'} {rowNotes.length}{rowNotes.length===1&&rowNotes[0].verses.length>1?` · ${formatVerseRanges(rowNotes[0].verses)}`:''}</span></button>}</div><button className={bookmarkKeys.has(passageKey(verseNo))?'verse-bookmark active':'verse-bookmark'} onClick={e=>{e.stopPropagation();toggleBookmark(verseNo)}} aria-pressed={bookmarkKeys.has(passageKey(verseNo))} aria-label={lang==='ko'?'북마크':'မှတ်သားရန်'}><Bookmark size={16} fill={bookmarkKeys.has(passageKey(verseNo))?'currentColor':'none'}/></button></div>{i===mcheyneInlineIndex&&mcheyneReaderCompletion}</Fragment>})}{bibleLoading&&<div className="sample-notice">{lang==='ko'?'성경을 불러오는 중입니다…':'ကျမ်းစာကို ဖွင့်နေသည်…'}</div>}{bibleError&&<ReaderRecovery lang={lang} bookTitle={bookTitle} version={primaryVersion} saved={readerSavedVersions} offline={offline} downloading={offlineDownloading} downloadError={offlineTargets[primaryVersion]?.code===book.code?offlineError[primaryVersion]:''} onRetry={()=>setPrimaryRetry(n=>n+1)} onSave={()=>saveReaderBook(primaryVersion,setPrimaryRetry)} onPause={offlineDownloading===primaryVersion&&offlineTargets[primaryVersion]?.scope==='book'&&offlineTargets[primaryVersion]?.code===book.code?()=>downloadController.current?.abort():null} onChoose={id=>{if(compare&&secondaryVersion===id){applyVersionSelection({primary:id,secondary:primaryVersion,compare:false})}else setVersion('primary',id)}}/>}{(primaryVersion==='msb'||(compare&&secondaryVersion==='msb'))&&<small style={{display:'block',marginTop:18,fontSize:11,lineHeight:1.5}}>Scripture taken from the MYANMAR STANDARD BIBLE, Copyright © 2012 by Global Bible Initiative, LLC. Used by permission. All rights reserved worldwide.</small>}</div>
      {mcheyneInlineIndex<0&&mcheyneReaderCompletion}
      {!bibleLoading&&!bibleError&&chapterVerses.length>0&&<ChapterCompletion lang={lang} book={book} chapter={chapter} records={currentReadingRecords} year={currentReadingYear} today={todayReadingDate} goal={dailyReadingGoal} order={readingOrder} localBookName={localBookName} onNavigate={navigateToPassage} onToggle={toggleReadingChapter} onTracker={()=>{setHistoryView('tracker');setTab('history')}} persistError={readingProgressError}/>}
      {!bibleLoading&&!bibleError&&hymnLinks.filter(([c,n])=>c===book.code&&n===chapter).map(([c,n,v,h,title])=><button key={c+n} type="button" className="menu-return-button" style={{margin:'8px 0',maxWidth:'100%',whiteSpace:'normal',height:'auto',padding:10}} onClick={()=>{chooseHymn(h);setTab('worship')}}>
        <Music2 size={17}/>{lang==='ko'?v+'절 관련 찬송 · '+h+'장 '+title:'အခန်းငယ် '+v+' နှင့် ဆက်စပ်သော ကိုရီးယားဓမ္မသီချင်း · '+h}
      </button>)}
      <div ref={verseTail} aria-hidden="true" style={{height:0,overflowAnchor:'none',pointerEvents:'none'}}/>
      {copyMode&&<div className="copy-selection-bar"><span>{lang==='ko'?`${copySelection.length}절 선택됨`:`${copySelection.length} ပိုဒ် ရွေးထားသည်`}</span><button onClick={()=>setCopySelection(verseNumbers.map(n=>String(n)))}>{lang==='ko'?'전체 선택':'အားလုံး ရွေးရန်'}</button><button onClick={()=>setCopySelection([])}>{lang==='ko'?'선택 해제':'ရွေးချယ်မှု ဖြုတ်ရန်'}</button><button className="copy-selection-primary" disabled={!copySelection.length} onClick={()=>{setCopyVersions(compare&&primaryVersion!==secondaryVersion?[primaryVersion,secondaryVersion]:[primaryVersion]);setShowCopyModal(true)}}>{lang==='ko'?'복사':'ကူးယူရန်'}</button><button className="copy-selection-close" onClick={()=>{setCopyMode(false);setCopySelection([])}} aria-label="close">×</button></div>}{hasSelectedVerse&&!copyMode&&<div className="selected-verse-action" style={{flexDirection:'column',alignItems:'stretch',gap:7,padding:'9px 12px',bottom:'calc(62px + env(safe-area-inset-bottom) + 10px)'}}>
        <div className="selected-verse-label" style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}><strong style={{minWidth:0,flex:1,overflow:'hidden',textOverflow:'ellipsis'}}>{bookTitle} {chapter}:{formatVerseRanges(copySelection.length?copySelection:[selectedVerse])}</strong><button type="button" className="menu-return-button" aria-label={lang==="ko"?"설교에 담기":"တရားဟောချက်ထဲ ထည့်ရန်"} style={{minWidth:36,padding:6,flexShrink:0}} onClick={()=>{selectSermon({code:book.code,chapter,verses:selectedVerseNumbers(copySelection.length?copySelection:[selectedVerse])});setTab("settings");setOptionPage("ministry")}}><FolderPlus size={18}/></button><button type="button" className="menu-return-button" style={{display:'flex',alignItems:'center',gap:5,flexShrink:0,minHeight:34,padding:'0 10px'}} onClick={()=>openVerseComparison(true)}><Share2 size={15}/>{lang==='ko'?'말씀 카드':'ကျမ်းပိုဒ်ပုံ'}</button><button type="button" aria-label={lang==='ko'?'모든 절 선택 해제':'ရွေးချယ်ထားသော ကျမ်းပိုဒ်အားလုံး ဖြုတ်ရန်'} onClick={()=>{setCopySelection([]);setHasSelectedVerse(false);setCopyMode(false)}} style={{flexShrink:0,width:32,height:32,border:0,borderRadius:8,background:'transparent',color:'var(--text)',display:'grid',placeItems:'center',padding:0,cursor:'pointer'}}><X size={20}/></button></div>
        {palette&&<Pens ko={lang==='ko'} apply={color=>markKeys(copySelection,color)} list={()=>{setTab('settings');setOptionPage('ink')}}/>}
        {inkWarning&&<small role="alert">{lang==='ko'?'저장 공간을 확인하세요.':'နေရာလွတ်ကို စစ်ပါ။'}</small>}
        <div style={{display:'grid',gridTemplateColumns:'repeat(5,minmax(0,1fr))',gap:5}}>
          <button type="button" onClick={toggleSelectedHighlights} aria-label={lang==='ko'?'형광펜':'အရောင်ခြယ်'} style={{...comparisonButtonStyle,background:copySelection.every(n=>marked.includes(book.code+':'+chapter+':'+canonicalVerseNumber(n)))?'#fff1b8':'var(--surface2)'}}><Highlighter size={16}/><span>{lang==='ko'?'형광펜':'အရောင်ခြယ်'}</span></button>
          <button type="button" onClick={openNote} aria-label={lang==='ko'?'메모':'မှတ်စု'} style={comparisonButtonStyle}><NotebookPen size={16}/><span>{lang==='ko'?'메모':'မှတ်စု'}</span></button>
          <button type="button" onClick={openOriginalLanguage} aria-label={lang==='ko'?'원어 분석':'မူရင်းကျမ်းစာ လေ့လာရန်'} style={comparisonButtonStyle}><Languages size={16}/><span>{lang==='ko'?'원어':'မူရင်း'}</span></button>
          <button type="button" onClick={()=>openVerseComparison()} aria-label={lang==='ko'?'역본 비교':'ဘာသာပြန်ကျမ်းများ နှိုင်းယှဉ်ရန်'} style={comparisonButtonStyle}><Columns2 size={16}/><span>{lang==='ko'?'비교':'နှိုင်းယှဉ်'}</span></button>
          <button type="button" onClick={()=>{setCopyVersions(compare&&primaryVersion!==secondaryVersion?[primaryVersion,secondaryVersion]:[primaryVersion]);setShowCopyModal(true)}} aria-label={lang==='ko'?'복사':'ကူးယူရန်'} style={{...comparisonButtonStyle,border:0,background:'#435d7c',color:'#fff',fontWeight:700}}><Copy size={16}/><span>{lang==='ko'?'복사':'ကူးယူရန်'}</span></button>
        </div>
      </div>}{tab==='read'&&showScrollTop&&!hasSelectedVerse&&!copyMode&&<button className="scroll-to-top" onClick={()=>window.scrollTo({top:0,behavior:'smooth'})} aria-label={lang==='ko'?'맨 위로 이동':'အပေါ်ဆုံးသို့ သွားရန်'} title={lang==='ko'?'맨 위로':'အပေါ်ဆုံး'}><ChevronDown size={20}/></button>}
      <div className="tools-row"><button onClick={()=>setSaved(!saved)} className={saved?'tool active':'tool'}><Bookmark/><span>{t.save}</span></button><button onClick={()=>toggleMark(selectedVerse)} className="tool"><Highlighter/><span>{t.highlight}</span></button><button onClick={openNote} className="tool"><NotebookPen/><span>{t.note}</span></button><button onClick={shareVerse} className="tool"><Share2/><span>{t.share}</span></button></div>
      <div className="reading-progress"><div><span>{t.today}</span><strong>{t.minutes}</strong></div><div className="progress"><i/></div></div>
    </section> : tab==='search' ? <section className="reader">
      <div className="reader-heading search-page-heading"><div><span className="eyebrow">{t.search}</span><h1>{t.searchTitle}</h1></div><button className="menu-return-button" onClick={()=>setTab('read')}><BookOpen size={17}/><span>{lang==='ko'?'성경으로 돌아가기':'ကျမ်းစာသို့ ပြန်သွားရန်'}</span></button></div>
      <form onSubmit={runBibleSearch} style={{display:'grid',gap:10,marginBottom:16}}>
        <div className="search-query-field">
          <input className="search-input" aria-label={lang==='ko'?'성경 검색어':'ကျမ်းစာ ရှာဖွေမည့် စကားလုံး'} placeholder={lang==='ko'?'본문 검색 또는 요 3:16':'စကားလုံး သို့မဟုတ် ယောဟန် ၃:၁၆'} value={search} disabled={searchBusy} autoComplete="off" enterKeyHint="search" onChange={e=>{setSearch(e.target.value);setSearchReport(null);setSearchReferenceError('')}}/>
          {search&&!searchBusy&&<button type="button" onClick={clearSearchInput} aria-label={lang==='ko'?'검색어 지우기':'ရှာဖွေထားသည့် စကားလုံးကို ရှင်းရန်'} className="search-query-clear"><X size={18}/></button>}
        </div>
        {searchReferenceError&&<p role="alert" style={{margin:0,fontSize:13,color:'#b42318'}}>{passageError(searchReferenceError,lang)}</p>}
        <label className="version-picker">
          <span>{lang==='ko'?'검색할 역본':'ရှာဖွေမည့် ဘာသာပြန်ကျမ်း'}</span>
          <select disabled={searchBusy} value={searchScope} onChange={e=>{setSearchScope(e.target.value);setSearchReport(null)}} style={{fontSize:14}}>
            <option value="auto">{lang==='ko'?'자동':'အလိုအလျောက်'} · {versionNames[searchVersions(search,primaryVersion,'auto')[0]]}</option>
            <option value="all">{lang==='ko'?'전체 역본':'ဘာသာပြန်ကျမ်းအားလုံး'}</option>
            {translationOptions(lang,undefined,id=>searchSavedOnly&&searchAvailability&&!searchAvailability.errors.includes(id)?`${versionNames[id]} · ${countSearchBooks(searchTargetBooks,[id],searchAvailability.saved)}/${searchTargetBooks.length}`:versionNames[id])}
          </select>
        </label>
        <label className="version-picker">
          <span>{lang==='ko'?'본문 검색 범위':'ကျမ်းစာ ရှာဖွေမည့် အပိုင်း'}</span>
          <select disabled={searchBusy} value={searchBookScope} onChange={e=>{setSearchBookScope(e.target.value);setSearchBookCode(null);setSearchReport(null)}} style={{fontSize:14}}>
            <option value="all">{lang==='ko'?'성경 전체':'ကျမ်းစာ အားလုံး'}</option>
            <option value="OT">{lang==='ko'?'구약':'ဓမ္မဟောင်း'}</option>
            <option value="NT">{lang==='ko'?'신약':'ဓမ္မသစ်'}</option>
            <option value="book">{lang==='ko'?'한 권 선택':'ကျမ်းတစ်အုပ် ရွေးရန်'}</option>
          </select>
        </label>
        {searchBookScope==='book'&&<label className="version-picker">
          <span>{lang==='ko'?'검색할 성경책':'ရှာဖွေမည့် ကျမ်းအုပ်'}</span>
          <select disabled={searchBusy} value={searchTargetBook.code} onChange={e=>{setSearchBookCode(e.target.value);setSearchReport(null)}} style={{fontSize:14}}>
            {['OT','NT'].map(id=><optgroup key={id} label={id==='OT'?(lang==='ko'?'구약':'ဓမ္မဟောင်း'):(lang==='ko'?'신약':'ဓမ္မသစ်')}>{testamentBooks[id].map(item=><option key={item.code} value={item.code}>{localBookName(item)}</option>)}</optgroup>)}
          </select>
        </label>}
        <label style={{display:'flex',gap:8,alignItems:'center',fontSize:14,minHeight:36}}>
          <input type="checkbox" checked={saveData||offline} disabled={searchBusy||offline} onChange={e=>changeSaving(e.target.checked)}/>
          {offline?(lang==='ko'?'오프라인 · 저장된 책만 검색':'အော့ဖ်လိုင်း · သိမ်းထားသော ကျမ်းများကိုသာ ရှာမည်'):(lang==='ko'?'데이터 절약 · 저장된 책만 검색':'ဒေတာချွေတာရန် · သိမ်းထားသော ကျမ်းများကိုသာ ရှာမည်')}
        </label>
        {searchSavedOnly&&<div className="sample-notice" style={{margin:0,display:'grid',gap:6}}>
          <strong style={{display:'flex',alignItems:'center',gap:7,fontSize:13}}><HardDrive size={16}/>{lang==='ko'?'오프라인 검색 가능 범위':'အော့ဖ်လိုင်း ရှာနိုင်သည့် ကျမ်းများ'}</strong>
          {searchAvailability?<div role="status" style={{display:'grid',gap:5,fontSize:12}}>
            {selectedSearchVersions.map(id=><div key={id} style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',gap:8}}><span style={{minWidth:0,overflowWrap:'anywhere'}}>{versionNames[id]}</span><strong style={{flexShrink:0}}>{searchAvailability.errors.includes(id)?(lang==='ko'?'확인 불가':'မစစ်နိုင်ပါ'):`${countSearchBooks(searchTargetBooks,[id],searchAvailability.saved)}/${searchTargetBooks.length}`}</strong></div>)}
            {searchStorageError&&<span>{lang==='ko'?'기기 저장소를 확인할 수 없습니다.':'စက်၏ သိမ်းဆည်းထားမှုကို မစစ်နိုင်ပါ။'}</span>}
            {!searchStorageError&&storedSearchBookCount===0&&<span>{lang==='ko'?'선택한 범위에 저장된 책이 없습니다.':'ရွေးထားသော အပိုင်းတွင် သိမ်းထားသည့် ကျမ်း မရှိပါ။'}</span>}
          </div>:<span role="status" style={{fontSize:12}}>{lang==='ko'?'저장 상태 확인 중…':'သိမ်းဆည်းမှု စစ်ဆေးနေသည်…'}</span>}
          {!offline&&<button type="button" className="menu-return-button" disabled={searchBusy} onClick={()=>{setTab('settings');setOptionPage('offline')}} style={{justifyContent:'center',minHeight:36}}>{lang==='ko'?'성경 다운로드 관리':'ကျမ်းစာ ဒေါင်းလုဒ် စီမံရန်'}</button>}
        </div>}
        <button className="menu-return-button" type="submit" disabled={searchBusy||!search.trim()} style={{justifyContent:'center',minHeight:44}}><Search size={18}/>{t.search}</button>
      </form>
      {searchHistoryError&&<p role="status" className="sample-notice">{lang==='ko'?'검색 기록을 기기에 저장하거나 삭제하지 못했습니다.':'ရှာဖွေမှုမှတ်တမ်းကို စက်တွင် သိမ်းရန် သို့မဟုတ် ဖျက်ရန် မအောင်မြင်ပါ။'}</p>}
      {!searchBusy&&!searchReport&&recentSearches.length>0&&<section className="search-history" aria-label={lang==='ko'?'최근 검색':'မကြာသေးမီက ရှာဖွေမှုများ'}>
        <div className="search-history-head">
          <h2>{lang==='ko'?'최근 검색':'မကြာသေးမီက ရှာဖွေမှုများ'}</h2>
          <button type="button" onClick={()=>{if(window.confirm(lang==='ko'?'최근 검색 기록을 모두 지울까요?':'ရှာဖွေမှုမှတ်တမ်း အားလုံး ဖျက်မလား။'))updateRecentSearches(()=>[])}}>{lang==='ko'?'전체 삭제':'အားလုံး ဖျက်ရန်'}</button>
        </div>
        <div className="search-history-list">{recentSearches.map(entry=>{
          const id=searchHistoryId(entry)
          const version=entry.version==='all'?(lang==='ko'?'전체 역본':'ဘာသာပြန်ကျမ်းအားလုံး'):versionNames[entry.version]
          const range=entry.kind==='reference'?(lang==='ko'?'구절 이동':'ကျမ်းပိုဒ်သို့ သွားရန်'):entry.range==='book'?localBookName(books.find(item=>item.code===entry.code)):entry.range==='OT'?(lang==='ko'?'구약':'ဓမ္မဟောင်း'):entry.range==='NT'?(lang==='ko'?'신약':'ဓမ္မသစ်'):(lang==='ko'?'성경 전체':'ကျမ်းစာ အားလုံး')
          return <div key={id} className="search-history-row">
            <button type="button" className="search-history-recall" onClick={()=>recallSearch(entry)} aria-label={(lang==='ko'?'검색 조건 불러오기: ':'ရှာဖွေမှု ပြန်ရွေးရန်: ')+entry.query+' · '+version+' · '+range}>
              <Search size={17} aria-hidden="true"/><span><strong>{entry.query}</strong><small>{version} · {range}</small></span>
            </button>
            <button type="button" className="search-history-remove" onClick={()=>updateRecentSearches(items=>forgetSearch(items,id))} aria-label={(lang==='ko'?'검색 기록 삭제: ':'ရှာဖွေမှုမှတ်တမ်း ဖျက်ရန်: ')+entry.query+' · '+version+' · '+range}><X size={17}/></button>
          </div>
        })}</div>
      </section>}
      {searchBusy&&<div className="sample-notice" role="status"><p>{lang==='ko'?'성경 본문 검색 중':'ကျမ်းစာတွင် ရှာဖွေနေသည်'}{searchCoverage!=null?` · ${searchReport?.progress||0}/${searchCoverage}`:''}</p><progress {...(searchCoverage!=null?{value:searchReport?.progress||0,max:Math.max(1,searchCoverage)}:{})} style={{width:'100%'}}/><button type="button" className="menu-return-button" onClick={cancelSearch}>{lang==='ko'?'취소':'ပယ်ဖျက်ရန်'}</button></div>}
      {searchReport&&<div>
        <p role="status" style={{fontWeight:650}}>{lang==='ko'?'검색 결과':'ရှာဖွေမှုရလဒ်'} · {searchReport.groups.reduce((n,g)=>n+g.total,0).toLocaleString()} {lang==='ko'?'건':'ခု'} <small style={{color:'var(--muted)'}}>({searchReport.completed}/{reportVersionCount} {lang==='ko'?'역본 검색':'ဘာသာပြန် ရှာပြီး'})</small></p>
        {searchReport.groups.slice(0,searchReport.completed).filter(g=>g.missing.length>0||searchReport.localOnly).map(g=><p key={g.version} className="sample-notice">{versionNames[g.version]} · {g.storageError?(lang==='ko'?'저장소를 확인하지 못했습니다.':'သိမ်းဆည်းမှု မစစ်နိုင်ပါ။'):(lang==='ko'?`${searchReport.requestedBooks}권 중 ${g.checked}권 검색 완료`:`${searchReport.requestedBooks} အုပ်အနက် ${g.checked} အုပ် ရှာပြီးပါပြီ`)}{!g.storageError&&g.missing.length>0&&(lang==='ko'?` · ${g.missing.length}권 제외`:` · ${g.missing.length} အုပ် မပါဝင်ပါ`)}</p>)}
        {!searchBusy&&searchReport.completed<reportVersionCount&&<p role="status">{lang==='ko'?'중단된 검색의 일부 결과입니다.':'ရပ်ထားသော ရှာဖွေမှု၏ ရလဒ်အချို့ ဖြစ်သည်။'}</p>}
        {!searchBusy&&searchReport.completed===reportVersionCount&&searchReport.groups.every(g=>g.total===0)&&<p className="empty-state">{searchReport.groups.every(g=>g.checked===0)
          ?(searchReport.groups.some(g=>g.storageError)?(lang==='ko'?'저장소를 확인하지 못해 검색할 수 없습니다.':'သိမ်းဆည်းမှု မစစ်နိုင်၍ ရှာမရပါ။'):(lang==='ko'?'검색한 책이 없습니다. 범위를 바꾸거나 성경을 저장해 주세요.':'ရှာဖွေနိုင်သော ကျမ်းစာအုပ် မရှိပါ။ အခြားအပိုင်းကို ရွေးပါ သို့မဟုတ် ကျမ်းစာကို ဒေါင်းလုဒ်လုပ်ပါ။'))
          :(lang==='ko'?'검색한 책에서 일치하는 구절이 없습니다.':'ရှာဖွေခဲ့သော ကျမ်းများတွင် ကိုက်ညီသော ကျမ်းပိုဒ် မတွေ့ပါ။')}</p>}
        {searchReport.groups.filter(g=>g.total>0).map(group=><section key={group.version} style={{marginBottom:20,scrollMarginTop:90}}>
          <h2 style={{fontSize:15,margin:'12px 0',lineHeight:1.5}}>{versionNames[group.version]} <small style={{color:'var(--muted)',fontWeight:400}}>· {group.total.toLocaleString()} {lang==='ko'?'구절':'ပိုဒ်'}</small></h2>
          {group.matches.slice(searchOffsets[group.version]||0,(searchOffsets[group.version]||0)+20).map(result=><button type="button" className="book-result" key={group.version+':'+result.book.code+':'+result.chapter+':'+result.verse} onClick={()=>openSearchResult(result,group.version)} style={{alignItems:'flex-start',textAlign:'start'}}><BookOpen size={18} style={{flexShrink:0}}/><span style={{minWidth:0,flex:1}}><strong>{localBookName(result.book)} {result.chapter}:{result.verse}</strong><small style={{display:'block',whiteSpace:'normal',overflow:'visible',textOverflow:'clip',lineHeight:1.7,marginTop:6}}><SearchHighlight value={result.text} rawQuery={searchReport.query} version={group.version}/></small></span><ChevronRight size={18} style={{flexShrink:0}}/></button>)}
          {group.matches.length>20&&<div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:6}}>
            {[-1,1].map(direction=>{
              const offset=searchOffsets[group.version]||0
              const next=offset+direction*20
              return <button key={direction} type="button" style={{order:direction}} className="menu-return-button" disabled={next<0||next>=group.matches.length} onClick={e=>{
                setSearchOffsets(prev=>({...prev,[group.version]:next}))
                e.currentTarget.closest('section').scrollIntoView({block:'start'})
              }}>{direction<0?(lang==='ko'?'이전':'ရှေ့သို့'):(lang==='ko'?'다음':'နောက်သို့')}</button>
            })}
            <small>{(searchOffsets[group.version]||0)+1}–{Math.min((searchOffsets[group.version]||0)+20,group.matches.length)} / {group.matches.length}</small>
          </div>}
          {group.total>group.matches.length&&<p className="sample-notice">{lang==='ko'?'이 역본은 최대 500개 결과를 표시합니다. 더 구체적인 문구로 검색하세요.':'ဤဘာသာပြန်အတွက် ရလဒ် ၅၀၀ အထိ ပြသထားသည်။ ပိုတိကျသော စကားလုံးဖြင့် ထပ်ရှာပါ။'}</p>}
        </section>)}
      </div>}
    </section> : tab==='notes' ? <section className="reader">
      <div className="menu-page-heading"><div><span className="menu-eyebrow">{lang==='ko'?'내 말씀':'ကျွန်ုပ်၏ကျမ်းစာ'}</span><h1>{lang==='ko'?'메모 모음':'မှတ်စုများ'}</h1></div><button className="menu-return-button" onClick={()=>setTab('read')}><BookOpen size={17}/><span>{lang==='ko'?'성경으로 돌아가기':'ကျမ်းစာသို့ ပြန်သွားရန်'}</span></button></div>
      {allNotes.length===0?<p className="empty-state">{lang==='ko'?'아직 작성한 메모가 없습니다. 말씀에서 구절을 선택하고 메모를 작성해 보세요.':'ရေးထားသော မှတ်စု မရှိသေးပါ။ ကျမ်းပိုဒ်ကို ရွေးပြီး မှတ်စု ရေးပါ။'}</p>:<div style={{display:'grid',gap:12}}>
        <div className="bookmark-controls">
          <div className="search-query-field">
            <input type="text" className="search-input" value={noteQuery} autoComplete="off" aria-label={lang==='ko'?'메모 검색':'မှတ်စု ရှာရန်'} placeholder={lang==='ko'?'메모 내용 또는 요 3:16':'မှတ်စု သို့မဟုတ် ယောဟန် ၃:၁၆'} onChange={e=>setNoteQuery(e.target.value)}/>
            {noteQuery&&<button className="search-query-clear" type="button" onClick={()=>setNoteQuery('')} aria-label={lang==='ko'?'검색어 지우기':'ရှာဖွေထားသည့် စကားလုံးကို ရှင်းရန်'}><X size={18}/></button>}
          </div>
          <div className="bookmark-testament-tabs" role="group" aria-label={lang==='ko'?'메모 범위':'မှတ်စု ရှာဖွေမည့် အပိုင်း'}>
            {['all','OT','NT'].map((id,i)=><button type="button" key={id} className={noteScope===id?'active':''} aria-pressed={noteScope===id} onClick={()=>setNoteScope(id)}>{(lang==='ko'?['전체','구약','신약']:['အားလုံး','ဓမ္မဟောင်း','ဓမ္မသစ်'])[i]}</button>)}
          </div>
          <small role="status">{visibleNotes.length} / {allNotes.length} {lang==='ko'?'개':'ခု'}</small>
          {!visibleNotes.length&&<p className="empty-state">{lang==='ko'?'조건에 맞는 메모가 없습니다.':'ကိုက်ညီသော မှတ်စု မရှိပါ။'}</p>}
        </div>
        {visibleNotes.map(item=>{const target=books.find(b=>b.code===item.book);return <article key={item.id} style={{minWidth:0,border:'1px solid var(--line)',borderRadius:12,padding:14,background:'var(--surface)',color:'var(--text)'}}>
          <button type="button" onClick={()=>openSearchResult({book:target,chapter:Number(item.chapter),verse:Number.parseInt(item.verses[0],10)},primaryVersion)} style={{display:'flex',alignItems:'center',gap:8,width:'100%',padding:0,border:0,background:'transparent',color:'var(--text)',font:'inherit',fontWeight:700,textAlign:'start'}}><NotebookPen size={17} style={{flexShrink:0}}/><span style={{flex:1,minWidth:0,overflowWrap:'anywhere'}}>{localBookName(target)} {item.chapter}:{formatVerseRanges(item.verses)}</span><ChevronRight size={17} style={{flexShrink:0}}/></button>
          {(item.updatedAt||item.createdAt)>0&&<div style={{fontSize:11,color:'var(--muted)',marginTop:7}}>{formatNoteTime(item.updatedAt||item.createdAt)}</div>}
          <p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',margin:'10px 0 0',fontSize:13,lineHeight:1.75}}>{renderNoteText(item.text)}</p>
        </article>})}
      </div>}
    </section> : tab==='saved' ? <section className="reader">
      <div className="menu-page-heading"><div><span className="menu-eyebrow">{lang==='ko'?'내 말씀':'ကျွန်ုပ်၏ကျမ်းစာ'}</span><h1>{lang==='ko'?'저장한 구절':'သိမ်းထားသော ကျမ်းပိုဒ်'}</h1></div><button className="menu-return-button" onClick={()=>setTab('read')}><BookOpen size={17}/><span>{lang==='ko'?'성경으로 돌아가기':'ကျမ်းစာသို့ ပြန်သွားရန်'}</span></button></div>
      {bookmarkStorageError&&<p role="alert" className="sample-notice">{lang==='ko'?'북마크를 저장하거나 불러오지 못했습니다. 기존 기록은 덮어쓰지 않았습니다.':'မှတ်သားချက်များကို ဖွင့်ရန် သို့မဟုတ် သိမ်းရန် မအောင်မြင်ပါ။ မူလမှတ်တမ်းများကို မပြောင်းထားပါ။'}</p>}
      {bookmarks.length===0?(!bookmarkStorageError&&<p className="empty-state">{lang==='ko'?'아직 저장한 구절이 없습니다. 본문 오른쪽 북마크를 눌러 저장하세요.':'သိမ်းထားသော ကျမ်းပိုဒ် မရှိသေးပါ။ ကျမ်းပိုဒ်ဘေးရှိ မှတ်သားရန် ခလုတ်ကို နှိပ်ပါ။'}</p>):<>
        <div className="bookmark-controls">
          <div className="search-query-field">
            <input className="search-input" type="text" aria-label={lang==='ko'?'저장한 구절 검색':'မှတ်သားထားသော ကျမ်းပိုဒ် ရှာရန်'} placeholder={lang==='ko'?'성경 이름 또는 본문 검색':'ကျမ်းအမည် သို့မဟုတ် စကားလုံး ရှာရန်'} value={bookmarkQuery} onChange={e=>setBookmarkQuery(e.target.value)} autoComplete="off"/>
            {bookmarkQuery&&<button className="search-query-clear" type="button" onClick={()=>setBookmarkQuery('')} aria-label={lang==='ko'?'검색어 지우기':'ရှာဖွေထားသည့် စကားလုံးကို ရှင်းရန်'}><X size={18}/></button>}
          </div>
          <div className="bookmark-testament-tabs" role="group" aria-label={lang==='ko'?'북마크 성경 범위':'မှတ်သားထားသော ကျမ်းစာအပိုင်း'}>
            {['all','OT','NT'].map(id=><button key={id} type="button" className={bookmarkTestament===id?'active':''} aria-pressed={bookmarkTestament===id} onClick={()=>setBookmarkTestament(id)}>{id==='all'?(lang==='ko'?'전체':'အားလုံး'):id==='OT'?(lang==='ko'?'구약':'ဓမ္မဟောင်း'):(lang==='ko'?'신약':'ဓမ္မသစ်')}</button>)}
          </div>
          <div className="bookmark-sort-row">
            <span role="status">{lang==='ko'?`${listedBookmarks.length}/${bookmarks.length}개`:`${listedBookmarks.length}/${bookmarks.length} ပိုဒ်`}</span>
            <select aria-label={lang==='ko'?'북마크 정렬':'မှတ်သားထားသော ကျမ်းပိုဒ်များ စီရန်'} value={bookmarkOrder} onChange={e=>setBookmarkOrder(e.target.value)}><option value="recent">{lang==='ko'?'최근 저장순':'နောက်ဆုံး သိမ်းထားသည်ကို အရင်ပြရန်'}</option><option value="canonical">{lang==='ko'?'성경 순서':'ကျမ်းစာအစဉ်'}</option></select>
          </div>
        </div>
        {listedBookmarks.length===0?<p className="empty-state">{lang==='ko'?'조건에 맞는 북마크가 없습니다.':'ကိုက်ညီသော မှတ်သားချက် မရှိပါ။'}</p>:<div className="bookmark-list">
          {listedBookmarks.map(item=>{
            const target=books.find(b=>b.code===item.book),version=bookmarkVersion(item),date=bookmarkTimestamp(item),address=localBookName(target)+' '+item.chapter+':'+item.verse
            return <article key={item.key} className="bookmark-entry">
              <button type="button" className="bookmark-entry-open" onClick={()=>openSearchResult({...item,book:target},resolveBookmarkVersion(item,primaryVersion))} aria-label={address+' · '+(version?versionNames[version]:(lang==='ko'?'현재 역본으로 열기':'လက်ရှိဘာသာပြန်ဖြင့် ဖွင့်ရန်'))}>
                <Bookmark size={18} aria-hidden="true"/>
                <span className="bookmark-entry-content"><strong>{address}</strong><small className="bookmark-entry-meta">{version?versionNames[version]:(lang==='ko'?'역본 미기록':'ဘာသာပြန် မှတ်တမ်းမရှိ')} · {date?formatNoteTime(date):(lang==='ko'?'저장 날짜 미기록':'သိမ်းထားသည့်ရက် မရှိ')}</small><span className="bookmark-entry-text">{item.text}</span></span>
                <ChevronRight size={16} aria-hidden="true"/>
              </button>
              <button type="button" className="bookmark-entry-remove" onClick={()=>removeBookmark(item)} aria-label={(lang==='ko'?'북마크 삭제: ':'မှတ်သားချက် ဖျက်ရန်: ')+address}><X size={17}/></button>
            </article>
          })}
        </div>}
      </>}
    </section> : tab==='history' ? <section className="reader">
      <div className="menu-page-heading"><h1>{lang==='ko'?'읽기 기록':'ဖတ်ရှုမှုမှတ်တမ်း'}</h1><button className="menu-return-button" onClick={()=>setTab('read')}><BookOpen size={17}/><span>{lang==='ko'?'성경으로 돌아가기':'ကျမ်းစာသို့ ပြန်သွားရန်'}</span></button></div>
      <div role="group" aria-label={lang==='ko'?'읽기 기록 보기':'ဖတ်ရှုမှုမှတ်တမ်း ကြည့်ရန်'} className="option-language-picker" style={{padding:'0 0 14px'}}>
        <button type="button" className={historyView==='recent'?'active':''} aria-pressed={historyView==='recent'} onClick={()=>{setHistoryView('recent');window.scrollTo({top:0,behavior:'instant'})}}>{lang==='ko'?'최근 읽기':'နောက်ဆုံးဖတ်ရှုမှု'}</button>
        <button type="button" className={historyView==='tracker'?'active':''} aria-pressed={historyView==='tracker'} onClick={()=>{setHistoryView('tracker');window.scrollTo({top:0,behavior:'instant'})}}>{lang==='ko'?'성경 통독':'ကျမ်းစာကို အစအဆုံး ဖတ်ရှုခြင်း'}</button>
      </div>
      {safety}
      {historyView==='recent'&&<><Today ko={lang==='ko'} annual={annualReading} today={todayReadingDate} goal={dailyReadingGoal} order={readingOrder} progress={mcheyneProgress} go={navigateToPassage} openDay={openMcheynePassage} name={localBookName}/>
      <QuickBooks ko={lang==='ko'} history={history} name={localBookName} go={navigateToPassage}/></>}
      {historyView==='tracker'?<ReadingTracker lang={lang} annual={annualReading} currentYear={currentReadingYear} today={todayReadingDate} goal={dailyReadingGoal} order={readingOrder} onOrderChange={changeReadingOrder} onGoalChange={changeReadingGoal} mcheyneProgress={mcheyneProgress} mcheyneDate={mcheyneDate} onMcheyneDate={setMcheyneDate} onMcheyneToggle={toggleMcheyneReading} onMcheyneNavigate={openMcheynePassage} viewBook={book} viewChapter={chapter} localBookName={localBookName} onToggle={toggleReadingChapter} onNavigate={navigateToPassage} onRecord={saveReadingRange} onEditRecord={saveReadingEdit} persistError={readingProgressError}/>:history.length===0?<p className="empty-state">{lang==='ko'?'읽은 기록이 없습니다.':'မှတ်တမ်းမရှိသေးပါ။'}</p>:history.map(x=><button className="book-result" key={x.book+':'+x.chapter} onClick={()=>{const b=books.find(y=>y.code===x.book);if(b){setBook(b);setChapter(x.chapter);setTab('read',true)}}}><CalendarDays/><span>{books.find(b=>b.code===x.book)?localBookName(books.find(b=>b.code===x.book)):x.bookName} {lang==='ko'?x.chapter+'장':'အခန်းကြီး '+x.chapter}</span><ChevronRight/></button>)}
    </section> : <section className="reader options-page">
      <div className="menu-page-heading options-page-title">
        <h1>{activeOption||optionTitle}</h1>
        <button className="menu-return-button" onClick={()=>activeOption?setOptionPage(null):setTab('read')}>
          {activeOption?<ChevronLeft size={17}/>:<BookOpen size={17}/>}
          <span>{activeOption?optionTitle:(lang==='ko'?'성경으로 돌아가기':'ကျမ်းစာသို့ ပြန်သွားရန်')}</span>
        </button>
      </div>
      {safety}
      {!activeOption&&<>
        <div className="option-shortcuts">
          {optionShortcuts.map(([id,Icon,ko,my])=><button key={id} type="button" onClick={()=>{if(id==='ministry')selectSermon(null);setOptionPage(id)}}>
            <Icon size={21} aria-hidden="true"/><span>{lang==='ko'?ko:my}</span>
          </button>)}
        </div>
        <div className="options-group option-index">
          {optionGroups.map(({pages,Icon,title})=><button key={pages[0]} type="button" className="option-row" onClick={()=>setOptionPage(pages[0])}>
            <span className="option-row-icon"><Icon size={18}/></span>
            <span className="option-title">{title}</span><ChevronRight size={17} aria-hidden="true"/>
          </button>)}
        </div>
      </>}
      {optionGroup&&<div className="option-switch" role="group" aria-label={optionGroup.title}>
        {optionGroup.pages.map(id=><button key={id} type="button" aria-pressed={optionPage===id} onClick={()=>setOptionPage(id)}>{optionGroup.labels[id]}</button>)}
      </div>}
      {optionPage==='ink'&&<Collection ko={lang==='ko'} marked={marked} ink={ink} version={primaryVersion} name={localBookName} go={navigateToPassage}/>}
      {optionPage==='study'&&<DeferredError ko={lang==='ko'}><Suspense fallback={<DeferredLoading ko={lang==='ko'}/>}><Study ko={lang==='ko'} name={localBookName} book={book} chapter={chapter} go={navigateToPassage}/></Suspense></DeferredError>}
      {optionPage==='about'&&<About ko={lang==='ko'}/>}
      {optionPage==='reading'&&<Settings ko={lang==='ko'} s={sty} set={changeStyle} start={()=>{setCopySelection([]);setHasSelectedVerse(false);setCopyMode(false);setTab('read');scrollAuto(true)}}/>}
      {optionPage==='ministry'&&<DeferredError ko={lang==='ko'}><Suspense fallback={<DeferredLoading ko={lang==='ko'}/>}><Ministry ko={lang==='ko'} selection={sermonSelection} book={book} chapter={chapter} name={localBookName} match={matchingComparisonEntries} format={formatVerseRanges} navigate={navigateToPassage} hymn={n=>{chooseHymn(n);setTab('worship')}}/></Suspense></DeferredError>}
      {optionPage==='font'&&<label className="ky-tools">{lang==='ko'?'절 번호 크기':'အခန်းငယ်နံပါတ် အရွယ်အစား'} · {numberSize} pt
        <input type="range" min="9" max="20" value={numberSize} onChange={e=>{resizeNumber(+e.target.value);try{localStorage.setItem('ky-number-size',e.target.value)}catch{}}}/>
        <span style={{fontSize:numberSize+'pt'}}>1 · 12 · 119</span></label>}
      {optionPage==='font'&&<div className="options-card"><div className="options-card-top"><div className="options-icon"><Type size={20}/></div><div><div className="options-section-title">{lang==='ko'?'본문 글자 크기':'ကျမ်းစာ စာလုံးအရွယ်အစား'}</div><p>{lang==='ko'?'눈에 편한 크기로 조절하세요.':'သက်တောင့်သက်သာ ဖတ်နိုင်သော အရွယ်ကို ရွေးပါ။'}</p></div></div><div className="font-size-controls"><button aria-label="글자 작게" onClick={()=>changeFont(Math.max(9,fontSize-1))}>A−</button><div className="font-size-current"><strong>{fontSize}</strong><small>pt</small></div><button aria-label="글자 크게" onClick={()=>changeFont(Math.min(32,fontSize+1))}>A+</button><button className="font-reset" onClick={()=>changeFont(11)}>{lang==='ko'?'기본값':'ပုံမှန်'}</button></div><div className="font-preview-label">{lang==='ko'?'글자 크기 미리보기':'စာလုံးအရွယ် နမူနာ'}</div><div className="font-preview" style={{fontSize:`${fontSize}pt`}}><span className="font-preview-verse">1</span>{lang==='ko'?'태초에 하나님이 천지를 창조하시니라.':'အစအဦး၌ ဘုရားသခင်သည် ကောင်းကင်နှင့် မြေကြီးကို ဖန်ဆင်းတော်မူ၏။'}</div><p className="font-preview-caption">{lang==='ko'?'실제 성경 본문에 적용되는 크기입니다.':'ကျမ်းစာဖတ်ရှုရာတွင် ဤအရွယ်အစားကို အသုံးပြုမည်။'}</p></div>}
      {optionPage==='offline'&&<div className="options-group"><div className="options-group-heading">{lang==='ko'?'오프라인 성경':'အင်တာနက်မလိုသော ကျမ်းစာ'}</div>
  <div style={{padding:'11px 15px 16px',display:'grid',gap:13}}>
    <Usage ko={lang==='ko'} saved={offlineSavedBooks} limited={limited} busy={Object.values(offlineChecking).some(Boolean)}/>
    <OfflineReview ko={lang==='ko'} saved={offlineSavedBooks} checking={Object.values(offlineChecking).some(Boolean)} ready={offlineAppReady}/>
    <div role="status" style={{fontSize:12,lineHeight:1.65,fontWeight:650,color:offlineAppReady?'#237847':'#a45c21'}}>{offlineAppReady?(lang==='ko'?'앱 첫 화면 오프라인 준비 완료':'အင်တာနက်မရှိဘဲ အက်ပ်ကို သုံးနိုင်ပါပြီ'):(lang==='ko'?'앱 오프라인 실행 파일 확인 중 · 인터넷 연결 후 앱을 다시 열어 주세요.':'အင်တာနက်ချိတ်ဆက်ပြီး အက်ပ်ကို ပြန်ဖွင့်ပါ။')}</div>
    <p style={{margin:0,fontSize:12,color:'var(--muted)',lineHeight:1.6}}>{lang==='ko'?'원하는 역본을 기기에 저장하면 인터넷 없이 읽을 수 있습니다. Wi-Fi에서 처음 다운로드하는 것을 권장합니다.':'လိုချင်သော ကျမ်းစာဘာသာပြန်ကို ဖုန်းတွင် သိမ်းထားပြီး အင်တာနက်မရှိဘဲ ဖတ်နိုင်ပါသည်။ Wi-Fi ဖြင့် ဒေါင်းလုဒ်လုပ်ရန် အကြံပြုပါသည်။'}</p>
    <label style={{display:'flex',alignItems:'center',gap:8,fontSize:13}}>
      <input type="checkbox" checked={saveData} onChange={e=>changeSaving(e.target.checked)}/>
      {lang==='ko'?'검색 데이터 절약 · 저장된 책만 검색':'ဒေတာချွေတာရန် · သိမ်းထားသော ကျမ်းများကိုသာ ရှာမည်'}
    </label>
    <button type="button" className="menu-return-button" disabled={Boolean(offlineDownloading)||Object.values(offlineChecking).some(Boolean)} onClick={()=>{forceOfflineVerify.current=true;setOfflineVerifyRequest(v=>v+1)}} style={{minHeight:43,justifyContent:'center',gap:6}}>{lang==='ko'?'저장된 모든 역본 무결성 검사':'သိမ်းထားသော ကျမ်းအားလုံး စစ်ဆေးရန်'}</button>
    {offlineError.storage&&<p role="alert" style={{fontSize:12,color:'#b34949',margin:0}}>{offlineError.storage}</p>}
    {groupedVersions(lang,item=><OfflineDownloadCard key={item.id} item={item} lang={lang} savedCodes={offlineSavedBooks[item.id]||emptySavedBooks} target={offlineTargets[item.id]||{scope:'all',code:book.code}} onTargetChange={target=>setOfflineTargets(old=>({...old,[item.id]:target}))} localBookName={localBookName} checking={offlineChecking[item.id]} downloading={offlineDownloading} error={offlineError[item.id]} storageError={offlineError.storage} onDownload={downloadOffline} onPause={()=>downloadController.current?.abort()}/>)}
    <p style={{margin:0,fontSize:11,color:'var(--muted)',lineHeight:1.6}}>{lang==='ko'?'저장된 성경과 메모는 이 기기에 보관됩니다. 저장 공간을 확보하고 홈 화면에 앱을 추가하면 오프라인 실행이 더 편리합니다.':'ကျမ်းစာနှင့် မှတ်စုများကို ဤစက်တွင် သိမ်းထားပါသည်။ နေရာလွတ်ရှိရန် စစ်ဆေးပါ။'}</p>
  </div></div>}
      {optionPage==='backup'&&<DeferredError ko={lang==='ko'}><Suspense fallback={<DeferredLoading ko={lang==='ko'}/>}><Backup ko={lang==='ko'} records={{notes:verseNotes,bookmarks,highlights:marked,readingProgress:annualReading,readingGoal:dailyReadingGoal,readingOrder,mcheyneProgress}} allNotes={collectNotes}
    apply={next=>{setVerseNotes(next.notes);setBookmarks(next.bookmarks);setBookmarkStorageError(false);setMarked(next.highlights);setInk(readInk());setAnnualReading(next.readingProgress);setDailyReadingGoal(next.readingGoal??dailyReadingGoal);setReadingOrder(next.readingOrder??readingOrder);setMcheyneProgress(next.mcheyneProgress??mcheyneProgress);setActiveMcheyne(null);setReadingProgressError(false)}}/></Suspense></DeferredError>}
      {optionPage==='language'&&<div className="options-group"><div className="options-group-heading">{lang==='ko'?'앱 언어':'အက်ပ်၏ ဘာသာစကား'}</div><div className="option-language-picker"><button className={lang==='ko'?'active':''} onClick={()=>changeLang('ko')} aria-pressed={lang==='ko'}>한국어</button><button className={lang==='my'?'active':''} onClick={()=>changeLang('my')} aria-pressed={lang==='my'}>မြန်မာ</button></div></div>}
      {optionPage==='reading'&&<div className="options-group"><div className="options-group-heading">{lang==='ko'?'읽기 환경':'ဖတ်ရှုမှုအပြင်အဆင်'}</div><button className="option-row" onClick={()=>{
        setTab('read')
        focusReader(true)
        document.documentElement.requestFullscreen?.().catch(()=>{})
      }}><span className="option-row-icon"><BookOpen size={18}/></span><span className="option-row-copy"><strong>{lang==='ko'?'전체 화면 읽기':'မျက်နှာပြင်အပြည့် ဖတ်ရန်'}</strong><small>{lang==='ko'?'위아래 메뉴 숨기기':'အပေါ်နှင့် အောက်ရှိ မီနူးများကို ဖျောက်ရန်'}</small></span><span>›</span></button>
      <button className="option-row" role="switch" aria-checked={hold.enabled&&hold.supported} disabled={!hold.supported} onClick={hold.toggle}><span className="option-row-icon"><Sun size={18}/></span><span className="option-row-copy"><strong>{lang==='ko'?'화면 켜짐 유지':'မျက်နှာပြင် မပိတ်စေရန်'}</strong><small>{lang==='ko'?'성경을 읽는 동안만 적용':'ကျမ်းစာဖတ်နေစဉ်သာ'}</small></span><span className="option-status">{!hold.supported?(lang==='ko'?'지원 안 됨':'မရပါ'):hold.enabled?(lang==='ko'?'켜짐':'ဖွင့်'):(lang==='ko'?'꺼짐':'ပိတ်')}</span></button>{!installed&&<button className="option-row" onClick={()=>{setInstallHelp(false);setShowInstall(true)}}><span className="option-row-icon"><BookOpen size={18}/></span><span className="option-row-copy"><strong>{lang==='ko'?'앱 설치':'အက်ပ် ထည့်သွင်းရန်'}</strong><small>{lang==='ko'?'홈 화면에 Kyansar 추가':'ပင်မမျက်နှာပြင်တွင် Kyansar ထည့်ရန်'}</small></span><span className="option-chevron">›</span></button>}<button className="option-row" onClick={()=>{setDark(!dark);try{localStorage.setItem('ky-dark',JSON.stringify(!dark))}catch{log('storage')}}}><span className="option-row-icon">{dark?<Moon size={18}/>:<Sun size={18}/>}</span><span className="option-row-copy"><strong>{lang==='ko'?'화면 테마':'မျက်နှာပြင်ပုံစံ'}</strong><small>{lang==='ko'?'밝게 또는 어둡게':'အလင်း သို့မဟုတ် အမှောင်'}</small></span><span className="option-status">{dark?(lang==='ko'?'다크':'အမှောင်'):(lang==='ko'?'라이트':'အလင်း')}</span></button><button className="option-row" data-version-toggle="true" aria-expanded={showVersions} aria-controls={showVersions?"translation-panel":undefined} onClick={toggleVersions}><span className="option-row-icon"><BookOpen size={18}/></span><span className="option-row-copy"><strong>{lang==='ko'?'성경 번역본':'ကျမ်းစာဘာသာပြန်'}</strong><small>{lang==='ko'?'읽을 역본과 함께 보기 설정':'ဖတ်မည့် ဘာသာပြန်ကျမ်းကို ရွေးပါ'}</small></span><span className="option-chevron">›</span></button></div>}
    </section>}
<nav className="bottom-nav">{tabIds.map((id,i)=>{const Icon=navIcons[i];return <button key={id} className={tab===id?'nav-item selected':'nav-item'} onClick={()=>setTab(id)}><Icon size={20}/><span>{t.tabs[i]}</span></button>})}<button className={tab==='worship'?'nav-item selected':'nav-item'} aria-current={tab==='worship'?'page':undefined} onClick={()=>setTab('worship')}><Music2 size={20}/><span>{lang==='ko'?'찬송가':'သီချင်း'}</span></button></nav>
    {showNavigator&&<div className="overlay navigator-overlay" onClick={()=>setShowNavigator(false)}><div className="navigator-modal" onClick={e=>e.stopPropagation()}><div className="navigator-head"><h2>{lang==='ko'?'성경 위치 선택':'ကျမ်းစာအုပ်၊ အခန်းကြီးနှင့် အခန်းငယ် ရွေးရန်'}</h2><button aria-label={lang==='ko'?'닫기':'ပိတ်ရန်'} onClick={()=>setShowNavigator(false)}><X/></button></div><QuickPassageForm lang={lang} version={primaryVersion} onNavigate={navigateToPassage}/><QuickBooks ko={lang==='ko'} history={history} name={localBookName} go={navigateToPassage}/><RecentPassages lang={lang} history={history} book={book} chapter={chapter} localBookName={localBookName} onNavigate={navigateToPassage}/><NavigatorOfflineTools lang={lang} version={primaryVersion} status={navigatorSavedStatus} onlySaved={navigatorSavedFilter} onToggle={toggleNavigatorSavedFilter}/><TestamentTabs lang={lang} book={navBook} savedCodes={navigatorSavedCodes} onlySaved={navigatorSavedFilter} onChoose={chooseNavBook}/><div className="navigator-columns"><NavigatorBooks lang={lang} book={navBook} localBookName={localBookName} readingRecords={currentReadingRecords} savedCodes={navigatorSavedCodes} onlySaved={navigatorSavedFilter} onChoose={chooseNavBook}/><NavigatorReadingChapters lang={lang} book={navBook} chapter={navChapter} records={currentReadingRecords} onChoose={setNavChapter}/><section key={navBook.code+'-'+navChapter} className="navigator-verses"><div className="navigator-section-label">{lang==='ko'?'절':'အခန်းငယ်'}</div>{!navigatorVerseCount&&<p role="status" style={{padding:10,fontSize:12}}>{lang==='ko'?'절 정보를 확인할 수 없습니다.':'အခန်းငယ်စာရင်းကို ဖွင့်၍မရပါ။'}</p>}{Array.from({length:navigatorVerseCount},(_,i)=>i+1).map(n=><button key={n} className={navBook.code===book.code&&navChapter===chapter&&Number.parseInt(selectedVerse,10)===n?"navigator-number selected":"navigator-number"} onClick={()=>openNavigatorVerse(n)}>{n}{lang==='ko'?' 절':''}</button>)}</section></div><NavigatorReadingFooter lang={lang} book={navBook} chapter={navChapter} records={currentReadingRecords} localBookName={localBookName} onOpen={()=>openNavigatorVerse(1)} onContinue={n=>navigateToPassage(navBook,n,1)}/></div></div>}
    {showVersions&&<div className="overlay version-overlay" onClick={()=>setShowVersions(false)}><div id="translation-panel" role="dialog" aria-label={lang==='ko'?'성경 역본 선택':'ကျမ်းစာဘာသာပြန် ရွေးချယ်ရန်'} className="version-modal" onClick={e=>e.stopPropagation()}>
      <div className="version-modal-head"><h2>{lang==='ko'?'성경 역본 선택':'ကျမ်းစာဘာသာပြန် ရွေးချယ်ရန်'}</h2><button onClick={()=>setShowVersions(false)} aria-label={lang==='ko'?'닫기':'ပိတ်ရန်'}><X/></button></div>
      <VersionPickerSavedStatus lang={lang} bookTitle={bookTitle} status={readerSavedVersions}/>
      {compare&&primaryVersion!==secondaryVersion&&<button type="button" className="menu-return-button" onClick={()=>applyVersionSelection({primary:secondaryVersion,secondary:primaryVersion,compare:true})}>⇅ {lang==='ko'?'두 역본 순서 바꾸기':'ဘာသာပြန်ကျမ်းနှစ်မျိုး နေရာလဲရန်'}</button>}
      <div className="version-columns">
        <section className="version-column"><h3>{lang==='ko'?'기본 역본':'အဓိက ဘာသာပြန်ကျမ်း'}</h3>
          {groupedVersions(lang,v=><ReaderVersionOption key={v.id} lang={lang} item={v} chosen={primaryVersion===v.id} status={readerSavedVersions} offline={offline} onChoose={()=>{setVersion('primary',v.id);setShowVersions(false);if(tab!=='read')setTab('read')}}/>)}
        </section>
        <section className="version-column"><h3>{lang==='ko'?'두 번째 역본':'ဒုတိယ ဘာသာပြန်ကျမ်း'}</h3>
          <button type="button" className={!compare?'version-option chosen':'version-option'} aria-pressed={!compare} onClick={()=>{applyVersionSelection({...currentVersionSelection,compare:false});setShowVersions(false)}}><span>{lang==='ko'?'선택 안 함':'မရွေးချယ်ပါ'}</span>{!compare&&<Check size={20} aria-hidden="true"/>}</button>
          {groupedVersions(lang,v=><ReaderVersionOption key={v.id} lang={lang} item={v} chosen={compare&&secondaryVersion===v.id} duplicate={primaryVersion===v.id} status={readerSavedVersions} offline={offline} onChoose={()=>{setVersion('secondary',v.id);setSecondaryRetry(n=>n+1);setShowVersions(false);if(tab!=='read')setTab('read')}}/>)}
        </section>
      </div>
    </div></div>}
    {showBooks&&<div className="overlay" onClick={()=>setShowBooks(false)}><div className="sheet" onClick={e=>e.stopPropagation()}><div className="sheet-head"><h2>{t.choose}</h2><button className="icon-btn" onClick={()=>setShowBooks(false)}><X/></button></div>{groupedBooks(lang,b=><button className="book-result" key={b.en} onClick={()=>{setBook(b);setChapter(1);setShowBooks(false)}}><BookOpen/><span>{localBookName(b)}{lang==='my'&&<small>{b.en}</small>}</span><ChevronRight/></button>)}</div></div>}
    {showCopyModal&&<div className="overlay copy-overlay" onClick={()=>setShowCopyModal(false)}><div className="copy-modal" onClick={e=>e.stopPropagation()}><div className="copy-modal-head"><h2>{lang==='ko'?'복사할 역본 선택 (최대 2개)':'ကူးယူမည့် ဘာသာပြန်ကျမ်း ရွေးရန် (၂ ခုအထိ)'}</h2><button onClick={()=>setShowCopyModal(false)} aria-label="close"><X/></button></div><p className="copy-version-hint">{lang==='ko'?'두 역본을 선택하면 각각 구절 번호와 함께 한 번에 복사됩니다.':'ဘာသာပြန်ကျမ်းနှစ်မျိုးကို ရွေးပြီး တစ်ကြိမ်တည်း ကူးယူနိုင်ပါသည်။'}</p><div className="copy-version-list">{groupedVersions(lang,v=><button key={v.id} className={copyVersions.includes(v.id)?'copy-version-option selected':'copy-version-option'} onClick={()=>setCopyVersions(current=>current.includes(v.id)?current.filter(x=>x!==v.id):current.length<2?[...current,v.id]:current)}><span>{v.label}</span>{copyVersions.includes(v.id)&&<Check size={18}/>}</button>)}</div><div className="copy-modal-actions"><button className="copy-cancel" onClick={()=>setShowCopyModal(false)}>{lang==='ko'?'취소':'ပယ်ဖျက်ရန်'}</button><button className="copy-confirm" disabled={copyVersions.length===0} onClick={async()=>{try{const blocks=await Promise.all(copyVersions.map(async id=>{const loader=bookLoaders[id];const data=await loader(book);const entries=data?.chapters?.[chapter]||[];const chosen=entries.filter(v=>copySelection.some(n=>{const [a,b=a]=String(n).split('-').map(Number);const [c,d=c]=String(v.number).split('-').map(Number);return c<=b&&d>=a}));if(!chosen.length)throw Error('Unavailable verse');const ref=bookTitle+' '+chapter+':'+formatVerseRanges(chosen.map(v=>v.number));return ref+' ('+versionNames[id]+')\n'+chosen.map(v=>v.number+' '+v.text).join('\n')}));await navigator.clipboard.writeText(blocks.join('\n\n────────────────────\n\n'));setShowCopyModal(false);setCopyMode(false);setCopySelection([]);setCopyToast(lang==='ko'?'선택한 본문을 복사했습니다':'ကူးယူပြီးပါပြီ');setTimeout(()=>setCopyToast(''),2500)}catch(e){setCopyToast(lang==='ko'?'복사에 실패했습니다.':'ကူးယူ၍ မရပါ');setTimeout(()=>setCopyToast(''),2200)}}}>{lang==='ko'?'선택한 역본 복사':'ကူးယူရန်'}</button></div></div></div>}{showNote&&<div role="presentation" onClick={()=>setShowNote(false)} style={{position:'fixed',inset:0,touchAction:'pan-y',zIndex:110,background:'rgba(20,24,30,.58)',display:'flex',alignItems:'center',justifyContent:'center',padding:16}}>
      <div role="dialog" aria-modal="true" aria-label={t.personalNote} onClick={e=>e.stopPropagation()} style={{width:'min(100%,440px)',maxHeight:'min(85dvh,690px)',overflowY:'auto',touchAction:'pan-y',background:'var(--surface)',color:'var(--text)',borderRadius:18,padding:18,boxShadow:'0 16px 50px rgba(0,0,0,.22)',display:'flex',flexDirection:'column',gap:13}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8}}><strong>{t.personalNote} · {bookTitle} {chapter}:{formatVerseRanges(noteMode==='edit'?noteEditVerses:noteVerses)}</strong><button aria-label={lang==='ko'?'닫기':'ပိတ်ရန်'} onClick={()=>setShowNote(false)} style={{border:0,background:'transparent',color:'var(--text)',padding:6}}><X size={20}/></button></div>
        {noteMode==='list'?<>
          <div style={{display:'flex',flexDirection:'column',gap:9}}>
            {notesForVerses(noteVerses).length===0&&<p style={{fontSize:13,color:'var(--muted)'}}>{lang==='ko'?'작성된 메모가 없습니다.':'မှတ်စု မရှိသေးပါ။'}</p>}
            {notesForVerses(noteVerses).map((item,index)=><div key={item.id} style={{border:'1px solid var(--line)',borderRadius:12,padding:12,background:'var(--bg)'}}>
              <div style={{fontSize:11,color:'var(--muted)',marginBottom:6}}>{lang==='ko'?'메모':'မှတ်စု'} {index+1} · {bookTitle} {chapter}:{formatVerseRanges(item.verses)}</div>
              <div style={{fontSize:11,color:'var(--muted)',marginBottom:8,lineHeight:1.55}}>{item.createdAt?(lang==='ko'?'작성: ':'ရေးသားချိန်: ')+formatNoteTime(item.createdAt):item.updatedAt?(lang==='ko'?'수정: ':'ပြင်ဆင်ချိန်: ')+formatNoteTime(item.updatedAt):(lang==='ko'?'이전 메모 · 작성 날짜 기록 없음':'မှတ်စုဟောင်း · ရက်စွဲမရှိ')}{item.createdAt&&item.updatedAt&&<span style={{display:'block'}}>{(lang==='ko'?'수정: ':'ပြင်ဆင်ချိန်: ')+formatNoteTime(item.updatedAt)}</span>}</div>
              <p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',margin:'0 0 12px',fontSize:13,lineHeight:1.7}}>{renderNoteText(item.text)}</p>
              <div style={{display:'flex',justifyContent:'flex-end',gap:8}}>
                <button onClick={()=>editSavedNote(item)} style={{border:'1px solid var(--line)',borderRadius:8,background:'var(--surface)',color:'var(--text)',padding:'7px 12px',font:'inherit',fontSize:12}}>{lang==='ko'?'수정':'ပြင်ဆင်ရန်'}</button>
                <button onClick={()=>deleteNote(item)} style={{border:'1px solid #efb5b5',borderRadius:8,background:'transparent',color:'#b14343',padding:'7px 12px',font:'inherit',fontSize:12}}>{lang==='ko'?'삭제':'ဖျက်ရန်'}</button>
              </div>
            </div>)}
          </div>
          <button onClick={beginNewNote} style={{width:'100%',border:0,borderRadius:10,background:'#435d7c',color:'#fff',padding:'12px 15px',font:'inherit',fontWeight:700}}>{lang==='ko'?'+ 새 메모 추가':'+ မှတ်စုအသစ် ရေးရန်'}</button>
        </>:<>
          <button type="button" className="menu-return-button" onClick={openQuoteAtCursor} style={{alignSelf:'flex-start'}}><span style={{fontWeight:700}}>@</span> {lang==='ko'?'성경 인용':'ကျမ်းပိုဒ် ကိုးကားရန်'}</button>
          <textarea ref={noteInputRef} aria-label={t.personalNote} placeholder={t.writeNote} value={note} onChange={changeNoteText} rows={6} style={{width:'100%',minHeight:150,resize:'vertical',border:'1px solid var(--line)',borderRadius:10,background:'var(--bg)',color:'var(--text)',padding:12,font:'inherit',fontSize:16,lineHeight:1.7,touchAction:'pan-y'}}/>
          <div style={{display:'flex',justifyContent:'flex-end',flexWrap:'wrap',gap:8}}>
            {noteTarget&&<button onClick={()=>deleteNote({id:noteTarget})} style={{border:'1px solid #efb5b5',background:'transparent',color:'#b14343',borderRadius:9,padding:'10px 13px',font:'inherit'}}>{lang==='ko'?'삭제':'ဖျက်ရန်'}</button>}
            <button onClick={()=>{setNoteMode('list');setNoteTarget(null);setNote('')}} style={{border:'1px solid var(--line)',background:'var(--surface2)',color:'var(--text)',borderRadius:9,padding:'10px 13px',font:'inherit'}}>{lang==='ko'?'목록':'စာရင်း'}</button>
            <button onClick={saveNote} disabled={!note.trim()} style={{border:0,background:'#435d7c',opacity:note.trim()?1:0.45,color:'#fff',borderRadius:9,padding:'10px 17px',font:'inherit',fontWeight:700}}>{t.keep}</button>
          </div>
        </>}
      </div>
    </div>}
    <dialog ref={citationDialog} aria-label={citation?.title} onClose={()=>setCitation(null)}
      onClick={event=>{if(event.target===event.currentTarget)event.currentTarget.close()}}
      style={{width:'min(calc(100% - 32px),440px)',maxHeight:'85dvh',padding:0,border:'1px solid var(--line)',borderRadius:18,background:'var(--surface)',color:'var(--text)',overflowY:'auto',overscrollBehavior:'contain',touchAction:'pan-y'}}>
      {citation&&<div style={{padding:18}}>
        <header style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12}}>
          <h2 style={{fontSize:16,margin:0}}>{citation.title}</h2>
          <form method="dialog">
            <button type="submit" aria-label={lang==='ko'?'닫기':'ပိတ်ရန်'} style={{display:'grid',placeItems:'center',width:44,height:44,border:0,borderRadius:9,background:'var(--surface2)',color:'var(--text)'}}><X size={20}/></button>
          </form>
        </header>
        {citation.entries?.length?citation.entries.map(entry=><p key={entry.number} style={{margin:'10px 0 0',fontSize:fontSize+'pt',lineHeight:1.75}}><strong>{entry.number}</strong> {entry.text}</p>):
          <p role="status">{citation.entries?(lang==='ko'?'본문을 불러오지 못했습니다.':'ကျမ်းစာ ဖွင့်၍မရပါ။'):(lang==='ko'?'불러오는 중…':'ဖွင့်နေသည်…')}</p>}
      </div>}
    </dialog>
    {showNote&&quotePicker&&<div className="overlay navigator-overlay" style={{zIndex:120}} onClick={()=>setQuotePicker(null)}>
      <div className="navigator-modal" role="dialog" aria-modal="true" aria-label={lang==='ko'?'성경 인용':'ကျမ်းပိုဒ် ကိုးကားရန်'} onClick={e=>e.stopPropagation()}>
        <div className="navigator-head"><h2>{lang==='ko'?'성경 인용':'ကျမ်းပိုဒ် ကိုးကားရန်'}</h2><button type="button" onClick={()=>setQuotePicker(null)} aria-label={lang==='ko'?'닫기':'ပိတ်ရန်'}><X/></button></div>
        <div style={{padding:'8px 14px'}}><label className="version-picker"><span>{lang==='ko'?'인용할 역본':'ကိုးကားမည့် ကျမ်းစာဘာသာပြန်'}</span><select value={quotePicker.version} onChange={e=>{setQuoteData(null);setQuoteLoading(true);setQuotePicker(p=>({...p,version:e.target.value,verses:[]}))}}>{translationOptions(lang)}</select></label></div>
        <TestamentTabs lang={lang} book={quotePicker.book} onChoose={b=>{if(b.code!==quotePicker.book.code){setQuoteData(null);setQuoteLoading(true)}setQuotePicker(p=>({...p,book:b,chapter:1,verses:[]}))}}/>
        <div className="navigator-columns">
          <NavigatorBooks lang={lang} book={quotePicker.book} localBookName={localBookName} onChoose={b=>{if(b.code!==quotePicker.book.code){setQuoteData(null);setQuoteLoading(true)}setQuotePicker(p=>({...p,book:b,chapter:1,verses:[]}))}}/>
          <section key={quotePicker.book.code} className="navigator-chapters"><div className="navigator-section-label">{lang==='ko'?'장':'အခန်းကြီး'}</div>{Array.from({length:quotePicker.book.chapters},(_,i)=>i+1).map(n=><button type="button" key={n} className={quotePicker.chapter===n?'navigator-number selected':'navigator-number'} onClick={()=>setQuotePicker(p=>({...p,chapter:n,verses:[]}))}>{n}{lang==='ko'?' 장':''}</button>)}</section>
          <section key={quotePicker.book.code+'-'+quotePicker.chapter} className="navigator-verses"><div className="navigator-section-label">{lang==='ko'?'절':'အခန်းငယ်'}</div>{quoteLoading?<small style={{padding:8}}>{lang==='ko'?'불러오는 중':'ဖွင့်နေသည်'}</small>:quoteError||!quoteEntries.length?<small style={{padding:8}}>{lang==='ko'?'본문을 불러오지 못했습니다.':'ကျမ်းစာ ဖွင့်၍မရပါ။'}</small>:quoteEntries.map(v=><button type="button" key={v.number} className={quotePicker.verses.includes(String(v.number))?'navigator-number selected':'navigator-number'} onClick={()=>setQuotePicker(p=>({...p,verses:p.verses.includes(String(v.number))?p.verses.filter(n=>n!==String(v.number)):[...p.verses,String(v.number)]}))}>{v.number}{lang==='ko'?' 절':''}</button>)}</section>
        </div>
        <div className="navigator-current"><strong>{localBookName(quotePicker.book)} {chosenQuoteEntries.length?quotePicker.chapter+':'+formatVerseRanges(chosenQuoteEntries.map(v=>v.number)):lang==='ko'?quotePicker.chapter+'장':'အခန်းကြီး '+quotePicker.chapter}</strong><button type="button" disabled={quoteLoading||!chosenQuoteEntries.length} style={{opacity:(quoteLoading||!chosenQuoteEntries.length)?0.45:1}} onClick={insertQuote}>{lang==='ko'?'구절 삽입':'ကျမ်းပိုဒ် ထည့်ရန်'}</button></div>
      </div>
    </div>}{originalTarget&&<OriginalLanguageDialog target={originalTarget} lang={lang} onClose={()=>setOriginalTarget(null)}/>}{comparisonTarget&&<VerseComparisonDialog target={comparisonTarget} lang={lang} onClose={()=>setComparisonTarget(null)}/>}{showInstall&&!installed&&<div role="presentation" onClick={dismissInstall} style={{position:'fixed',inset:0,zIndex:120,background:'rgba(20,24,30,.58)',display:'flex',alignItems:'center',justifyContent:'center',padding:16}}>
      <section role="dialog" aria-modal="true" aria-label={lang==='ko'?'앱 설치':'အက်ပ် ထည့်သွင်းရန်'} onClick={e=>e.stopPropagation()} style={{width:'min(100%,420px)',maxHeight:'85dvh',overflowY:'auto',borderRadius:18,background:'var(--surface)',color:'var(--text)',padding:18,display:'grid',gap:12}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8}}><strong>{lang==='ko'?'홈 화면에 Kyansar 설치':'ပင်မမျက်နှာပြင်တွင် Kyansar ထည့်ရန်'}</strong><button type="button" onClick={dismissInstall} aria-label={lang==='ko'?'닫기':'ပိတ်ရန်'} style={{border:0,background:'transparent',color:'var(--text)',padding:5}}><X size={20}/></button></div>
        <img src="/kyansar-walnut-192.png" alt="" style={{borderRadius:"22%",width:60,height:60,justifySelf:'center'}}/>
        <p style={{margin:0,fontSize:13,lineHeight:1.7}}>{lang==='ko'?'홈 화면에서 Kyansar 아이콘을 눌러 성경 앱을 바로 열 수 있습니다.':'ပင်မမျက်နှာပြင်ရှိ Kyansar အိုင်ကွန်ကို နှိပ်၍ ကျမ်းစာကို တိုက်ရိုက် ဖွင့်နိုင်ပါသည်။'}</p>
        {(ios||installHelp)&&<div style={{border:'1px solid var(--line)',borderRadius:10,padding:12,fontSize:13,lineHeight:1.7,background:'var(--surface2)'}}>
          <strong>{ios?(lang==='ko'?'iPhone / iPad 설치 방법':'iPhone / iPad ထည့်သွင်းနည်း'):(lang==='ko'?'브라우저에서 설치하기':'ဘရောက်ဇာမှ ထည့်သွင်းနည်း')}</strong>
          <ol style={{paddingLeft:22,margin:'8px 0 0'}}>
            {(ios?(lang==='ko'?['Safari에서 이 페이지 열기','공유 버튼 누르기','홈 화면에 추가 → 추가 (웹 앱으로 열기 옵션이 있으면 켜기)']:['Safari တွင် ဤစာမျက်နှာကို ဖွင့်ပါ။','Share ခလုတ်ကို နှိပ်ပါ။','Add to Home Screen → Add ကို နှိပ်ပါ။ Open as Web App ရှိပါက ဖွင့်ပါ။']):(lang==='ko'?['Chrome에서 이 페이지 열기','오른쪽 위 메뉴(⋮) 누르기','앱 설치 또는 홈 화면에 추가 선택']:['Chrome တွင် ဤစာမျက်နှာကို ဖွင့်ပါ။','ညာဘက်အပေါ် မီနူး (⋮) ကို နှိပ်ပါ။','Install app သို့မဟုတ် Add to Home screen ကို ရွေးပါ။'])).map(step=><li key={step}>{step}</li>)}
          </ol>
        </div>}
        {!ios&&<button type="button" onClick={requestInstall} style={{minHeight:44,border:0,borderRadius:10,background:'#435d7c',color:'#fff',font:'inherit',fontWeight:700}}>{lang==='ko'?'앱 설치':'အက်ပ် ထည့်သွင်းရန်'}</button>}
        <button type="button" onClick={dismissInstall} style={{minHeight:42,border:'1px solid var(--line)',borderRadius:10,background:'var(--surface)',color:'var(--text)',font:'inherit'}}>{lang==='ko'?'나중에':'နောက်မှ'}</button>
      </section>
    </div>}{copyToast&&<div className="copy-toast">{copyToast}</div>}
    {appUpdateReady&&<aside role="status" style={{position:'fixed',zIndex:70,bottom:'calc(78px + env(safe-area-inset-bottom))',left:'50%',transform:'translateX(-50%)',width:'min(calc(100% - 24px),480px)',boxSizing:'border-box',display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,padding:'9px 10px',border:'1px solid var(--line)',borderRadius:12,background:'var(--surface)',color:'var(--text)',boxShadow:'0 5px 22px rgba(0,0,0,.12)'}}><span style={{fontSize:12,fontWeight:650}}>{lang==='ko'?'새 버전 준비 완료':'ဗားရှင်းအသစ် အသင့်ဖြစ်ပါပြီ'}</span><button type="button" className="menu-return-button" style={{minHeight:39,flexShrink:0,fontSize:12}} onClick={()=>window.location.reload()}>{lang==='ko'?'새로 열기':'ပြန်ဖွင့်ရန်'}</button><button type="button" aria-label={lang==='ko'?'업데이트 안내 닫기':'ပိတ်ရန်'} style={{display:'grid',placeItems:'center',width:35,height:39,background:'transparent',color:'var(--muted)',border:0,flexShrink:0}} onClick={()=>setAppUpdateReady(false)}><X size={17}/></button></aside>}
  </main>
}
