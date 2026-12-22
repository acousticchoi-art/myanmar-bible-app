import {version} from './data/release.js'
import {useState,useEffect,useRef} from 'react'
import {palette,read,logKey} from './data/enhance.js'
import {books} from './data/bookMetadata.js'
import {useReaderBook} from './useReaderBook.js'
const colors=ko=>ko?['노랑','초록','파랑','분홍','보라']:['အဝါ','အစိမ်း','အပြာ','ပန်းရောင်','ခရမ်း']
export function Pens({ko,apply,list}){
 return <div className="pen-row">{palette.map((c,i)=><button aria-label={colors(ko)[i]} key={c} data-pen={c} onClick={()=>apply(c)}/>)}<button onClick={()=>apply(null)}>{ko?'지우기':'ဖျက်ရန်'}</button><button onClick={list}>{ko?'모아보기':'စာရင်း'}</button></div>
}
function Line({id,version,name,go,color}){
 const [code,c,v]=id.split(':'),book=books.find(b=>b.code===code)
 const ref=useRef(null),[visible,show]=useState(false)
 useEffect(()=>{
   if(!ref.current)return
   if(!window.IntersectionObserver){show(true);return}
   const ob=new IntersectionObserver(entries=>{if(entries[0].isIntersecting){show(true);ob.disconnect()}})
   ob.observe(ref.current)
   return ()=>ob.disconnect()
 },[])
 const result=useReaderBook(book,visible?version:null,0)
 if(!book)return null
 const row=result?.data?.chapters?.[c]?.find(r=>{const [a,b=a]=String(r.number).split(/[-~]/).map(Number);return a<=parseInt(v)&&parseInt(v)<=b})
 return <button ref={ref} data-pen={color} style={{borderLeft:'6px solid var(--ink)',textAlign:'left'}} onClick={()=>go(book,+c,parseInt(v))}>{name(book)} {c}:{v}<div style={{fontWeight:400}}>{row?.text}</div></button>
}
export function Collection({ko,marked,ink,version,name,go}){
 const [color,pick]=useState(''),[count,more]=useState(10)
 const ids=marked.slice().reverse().filter(k=>!color||(ink[k]||'yellow')===color)
 return <div className="ky-tools"><select aria-label={ko?'색상':'အရောင်'} value={color} onChange={e=>{pick(e.target.value);more(10)}}><option value="">{ko?'모든 색상':'အရောင်အားလုံး'}</option>{palette.map((c,i)=><option key={c} value={c}>{colors(ko)[i]}</option>)}</select>
 <small>{ko?'표시한 구절':'အရောင်ခြယ်ထားသော ကျမ်းပိုဒ်'} · {ids.length}</small>
 {ids.slice(0,count).map(id=><Line key={id} id={id} name={name} go={go} color={ink[id]||'yellow'} version={version}/>)}
 {ids.length>count&&<button onClick={()=>more(count+10)}>{ko?'더 보기':'ထပ်ကြည့်ရန်'}</button>}</div>
}
export function Settings({ko,s,set,start}){
 return <section className="ky-tools">
 {[[ko?'줄 간격':'စာကြောင်းအကွာ','line',1.6,2.6,.1],[ko?'자간':'စာလုံးအကွာ','gap',0,10,1],[ko?'자동 스크롤 속도':'အလိုအလျောက် ရွှေ့နှုန်း','speed',8,80,2]].map(([l,k,min,max,step])=><label key={k}>{l} · {s[k]}{k==='gap'?'%':k==='speed'?' px/s':''}<input type="range" value={s[k]} min={min} max={max} step={step} onChange={e=>set({...s,[k]:+e.target.value})}/></label>)}
 <div className="ky-wrap">{[['white','흰색','အဖြူ'],['cream','미색','နို့နှစ်ရောင်'],['mint','민트','အစိမ်းနု']].map(([paper,k,m])=><button key={paper} aria-pressed={paper===s.paper} onClick={()=>set({...s,paper})}>{ko?k:m}</button>)}</div>
 <button onClick={start}>▶ {ko?'자동 스크롤 시작':'အလိုအလျောက် ရွှေ့ရန်'}</button></section>
}
export function Scroll({speed,change,stop,ko,card}){
 const [paused,pause]=useState(false)
 useEffect(()=>{
   if(paused)return
   let last=performance.now(),id,carry=0
   function frame(now){
     if(document.hidden||document.querySelector('.overlay,[role=dialog]')||!card.current||card.current.getBoundingClientRect().bottom<=innerHeight-90||scrollY+innerHeight>=document.documentElement.scrollHeight-1){pause(true);return}
     carry+=Math.min(now-last,80)*speed/1000
     last=now
     if(carry>=1){window.scrollBy({top:Math.floor(carry),behavior:'instant'});carry%=1}
     id=requestAnimationFrame(frame)
   }
   const halt=e=>{if(!e.target?.closest?.('.ky-scroll'))pause(true)}
   const events=['pointerdown','keydown','wheel','visibilitychange']
   events.forEach(e=>document.addEventListener(e,halt,true))
   id=requestAnimationFrame(frame)
   return ()=>{cancelAnimationFrame(id);events.forEach(e=>document.removeEventListener(e,halt,true))}
 },[paused,speed,card])
 return <div className="ky-scroll pen-row"><button onClick={()=>change(Math.max(8,speed-4))}>−</button><button onClick={()=>pause(!paused)}>{paused?'▶':'Ⅱ'} {speed} px/s</button><button onClick={()=>change(Math.min(80,speed+4))}>+</button><button aria-label={ko?'자동 스크롤 종료':'ပိတ်ရန်'} onClick={stop}>×</button></div>
}
export function Usage({ko,saved,limited,busy}){
 const [info,set]=useState(null)
 useEffect(()=>{let active=true;navigator.storage?.estimate?.().then(r=>{if(active)set(r)}).catch(()=>{});return()=>{active=false}},[saved,busy])
 const mb=n=>(n/1048576).toFixed(1)+' MB'
 return <div style={{fontSize:13,lineHeight:1.9}}>
 {ko?'사이트 저장 공간 추정치':'ဝဘ်ဆိုက် သိုလှောင်မှု'} · {info?.quota?mb(info.usage)+' / '+mb(info.quota):'—'}
 {info?.quota>0&&<progress style={{width:'100%'}} max={info.quota} value={info.usage}/>}
 <div>{busy?(ko?'검사 중…':'စစ်ဆေးနေသည်…'):(ko?'역본별 저장 확인 합계':'သိမ်းထားသော ကျမ်း အရေအတွက်')+' · '+Object.values(saved).reduce((n,v)=>n+v.size,0)}</div>
 {limited&&<small>{ko?'저속 연결 · 미리 읽기 중지, 한 권씩 검색':'လိုင်းနှေးသဖြင့် တစ်အုပ်စီ ရှာဖွေသည်။'}</small>}</div>
}
export function About({ko}){
 const [rows,update]=useState(()=>read(logKey,[])),[value,write]=useState(''),[message,say]=useState('')
 async function send(share){
   const text='Kyansar '+version+'\n'+value.trim()
   try{if(share)await navigator.share({text});else{await navigator.clipboard.writeText(text);say(ko?'복사됨':'ကူးယူပြီး')}}catch(e){if(e.name!=='AbortError')say(ko?'직접 복사해 주세요.':'ကိုယ်တိုင် ကူးယူပါ။')}
 }
 return <section className="ky-tools"><strong>Kyansar · {version}</strong>
 <details><summary>{ko?'업데이트 내역':'ပြောင်းလဲချက်များ'}</summary><p><b>{version}</b> · {ko?'오늘 읽기, 자주 읽는 성경, 백업 알림, 말씀 이미지 세 가지 색상, 다크 모드 개선':'ယနေ့ဖတ်ရန်၊ မကြာခဏ ဖတ်သောကျမ်းများ၊ အရန်သိမ်းရန် သတိပေးချက်၊ ကျမ်းပိုဒ်ပုံ အရောင်သုံးမျိုးနှင့် အမှောင်မုဒ် ပြင်ဆင်မှု'}</p><p><b>1.1.0</b> · {ko?'다섯 색 형광펜, 자동 스크롤, 설교 메모·타이머·인쇄, 66권 개요와 주제별 말씀을 추가했습니다.':'အရောင်ငါးမျိုး၊ အလိုအလျောက်ရွှေ့ခြင်း၊ တရားဟောမှတ်စု၊ အချိန်မှတ်ခြင်း၊ ပုံနှိပ်ခြင်းနှင့် ကျမ်း ၆၆ အုပ်အကျဉ်းချုပ် ထည့်ထားသည်။'}</p></details>
 <a href="/privacy.html" target="_blank" rel="noopener" style={{color:'var(--accent)'}}>{ko?'개인정보 처리방침':'ကိုယ်ရေးအချက်အလက် မူဝါဒ'} ↗</a>
 <details><summary>{ko?'기기 오류 기록':'စက်ပေါ်ရှိ အမှားမှတ်တမ်း'} · {rows.length}/30</summary>
 {rows.map(([time,kind,build,network],i)=><p key={i}>{new Date(time).toLocaleString()} · {kind} {build} {network}</p>)}
 <button disabled={!rows.length} onClick={()=>{localStorage.removeItem(logKey);update([])}}>{ko?'오류 기록 지우기':'အမှားမှတ်တမ်း ဖျက်ရန်'}</button></details>
 <label>{ko?'의견 작성':'အကြံပြုချက်'}<textarea rows={4} maxLength={3000} value={value} onChange={e=>{write(e.target.value);say('')}}/></label>
 <small>{ko?'앱 버전과 작성한 내용만 공유합니다. 수신자는 직접 선택하세요.':'ဗားရှင်းနှင့် ရေးထားသောစာကိုသာ မျှဝေသည်။ လက်ခံသူကို ရွေးပါ။'}</small>
 {navigator.share&&<button disabled={!value.trim()} onClick={()=>send(true)}>{ko?'공유':'မျှဝေရန်'}</button>}<button disabled={!value.trim()} onClick={()=>send(false)}>{ko?'복사':'ကူးယူရန်'}</button><small role="status">{message}</small></section>
}
