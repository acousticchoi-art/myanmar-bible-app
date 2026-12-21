import {useEffect,useRef,useState} from 'react'
import {books} from './data/bookMetadata.js'
import {folderKey,readExtra,validFolders} from './data/readerTools.js'
import {useScreenHold} from './ReaderExtras.jsx'
import {useReaderBook} from './useReaderBook.js'
import {refs} from './data/hymnLinks.js'
const lookup=Object.fromEntries(books.map(b=>[b.code,b]))
const words=`아담|အာဒံ|GEN|2|19
하와|ဧဝ|GEN|3|20
노아|နောဧ|GEN|6|9
아브라함|အာဗြဟံ|GEN|17|5
사라|စာရာ|GEN|17|15
이삭|ဣဇာက်|GEN|21|3
야곱|ယာကုပ်|GEN|25|26
에서|ဧသော|GEN|25|25
요셉|ယောသပ်|GEN|37|3
모세|မောရှေ|EXO|2|10
아론|အာရုန်|EXO|4|14
여호수아|ယောရှု|JOS|1|1
룻|ရုသ|RUT|1|4
사무엘|ရှမွေလ|1SA|3|4
다윗|ဒါဝိဒ်|1SA|16|13
솔로몬|ရှောလမုန်|1KI|3|5
엘리야|ဧလိယ|1KI|17|1
엘리사|ဧလိရှဲ|1KI|19|19
이사야|ဟေရှာယ|ISA|1|1
예레미야|ယေရမိ|JER|1|1
다니엘|ဒံယေလ|DAN|1|6
요나|ယောန|JON|1|1
예수|ယေရှု|MAT|1|21
마리아|မာရိ|LUK|1|27
베드로|ပေတရု|MAT|4|18
안드레|အန္ဒြေ|MAT|4|18
요한|ယောဟန်|MAT|4|21
마태|မဿဲ|MAT|9|9
도마|သောမ|JHN|20|24
나사로|လာဇရု|JHN|11|1
바울|ပေါလု|ACT|13|9
바나바|ဗာနဗ|ACT|13|2
디모데|တိမောသေ|ACT|16|1
실라|သိလ|ACT|16|25
에덴|ဧဒင်|GEN|2|8
가나안|ခါနာန်|GEN|12|5
애굽|အဲဂုတ္တု|GEN|12|10
시내산|သိနာတောင်|EXO|19|20
요단강|ယော်ဒန်မြစ်|JOS|3|17
여리고|ယေရိခေါ|JOS|6|1
예루살렘|ယေရုရှလင်|MAT|2|1
베들레헴|ဗက်လင်|MAT|2|1
나사렛|နာဇရက်|MAT|2|23
갈릴리|ဂါလိလဲ|MAT|4|18
가버나움|ကပေရနောင်|MAT|4|13
사마리아|ရှမာရိ|JHN|4|4
베다니|ဗေသနိ|JHN|11|1
다메섹|ဒမာသက်|ACT|9|3
안디옥|အန္တိအုတ်|ACT|11|26
빌립보|ဖိလိပ္ပိ|ACT|16|12
고린도|ကောရိန္သု|ACT|18|1
에베소|ဧဖက်|ACT|19|1
로마|ရောမ|ACT|28|16`.split('\n').map(x=>x.split('|'))
function Passage({entry,version,match,ko}){
  const [retry,set]=useState(0)
  const result=useReaderBook(lookup[entry.code],version,retry)
  if(!result)return <p role="status">…</p>
  if(result.error)return <button onClick={()=>set(retry+1)}>{version==='ko'?'개역개정':'Judson'} · {ko?'다시 시도':'ထပ်ကြိုးစားရန်'}</button>
  const {matches,missing}=match(result.data.chapters[entry.chapter]||[],entry.verses)
  return <article lang={version==='ko'?'ko':'my'}><small>{version==='ko'?'개역개정':'Judson'}</small>
    {matches.map(row=><p key={row.number}><sup>{row.number}</sup> {row.text}</p>)}
    {!!missing.length&&<small>{ko?'해당 역본에 없는 절':'မရှိသော အငယ်'} · {missing.join(', ')}</small>}
  </article>
}
function Present({folder,start,ko,match,label,exit}){
  const [i,go]=useState(start)
  const [size,resize]=useState(21)
  const hold=useScreenHold(true,true)
  const scroller=useRef(null)
  const entry=folder.items[i]
  const move=n=>go(x=>Math.min(folder.items.length-1,Math.max(0,x+n)))
  useEffect(()=>{scroller.current.scrollTop=0},[i])
  useEffect(()=>{
    const key=e=>{if(e.key==='ArrowRight')move(1);if(e.key==='ArrowLeft')move(-1);if(e.key==='Escape')exit()}
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[])
  return <div role="dialog" aria-modal="true" aria-label={folder.title} className="ky-stage" onKeyDown={e=>{if(e.key==="Escape"){e.stopPropagation();exit()}}}>
    <div className="ky-wrap"><button autoFocus onClick={exit}>{ko?'종료':'ပိတ်ရန်'} ×</button><strong>{folder.title}</strong>
      <button onClick={()=>resize(Math.max(15,size-2))}>A−</button><button onClick={()=>resize(Math.min(42,size+2))}>A+</button></div>
    <div ref={scroller} style={{overflowY:'auto',overscrollBehavior:'contain',fontSize:size,lineHeight:1.85,flex:1}}>
      <strong>{label(entry)}</strong>
      {['ko','my'].map(v=><Passage key={i+v} version={v} entry={entry} ko={ko} match={match}/>)}
    </div>
    {(!hold.supported||hold.state==='failed')&&<small>{ko?'화면 켜짐 유지 불가':'မျက်နှာပြင် ဆက်ဖွင့်မရပါ'}</small>}
    <div className="ky-wrap"><button disabled={!i} onClick={()=>move(-1)}>‹ {ko?'이전':'ရှေ့'}</button><span>{i+1} / {folder.items.length}</span><button disabled={i===folder.items.length-1} onClick={()=>move(1)}>{ko?'다음':'နောက်'} ›</button></div>
  </div>
}
export default function Ministry({ko,selection,name,match,format,navigate,hymn,book,chapter}){
  const [folders,set]=useState(()=>{try{return readExtra(folderKey)}catch{return null}})
  const [idx,index]=useState(0)
  const [title,type]=useState('')
  const [start,show]=useState(null)
  const [preview,previewing]=useState(false)
  const [message,say]=useState('')
  const [query,search]=useState('')
  const [section,view]=useState('folders')
  const folder=folders?.[idx]
  const label=p=>name(lookup[p.code])+' '+p.chapter+':'+format(p.verses)
  const t=(a,b)=>ko?a:b
  function save(next){
    try{
      if(!validFolders(next)||JSON.stringify(readExtra(folderKey))!==JSON.stringify(folders))throw Error()
      localStorage.setItem(folderKey,JSON.stringify(next))
      set(next);say(t('저장됨','သိမ်းပြီးပါပြီ'));return true
    }catch{say(t('저장 실패 · 창을 다시 열고 저장 공간을 확인하세요.','မသိမ်းနိုင်ပါ။ ပြန်ဖွင့်ပြီး နေရာလွတ် စစ်ပါ။'));return false}
  }
  function change(items){save(folders.map((f,i)=>idx===i?{...f,items}:f))}
  function move(i,n){const a=folder.items.slice();a.splice(i+n,0,a.splice(i,1)[0]);change(a)}
  const related=refs.filter(r=>r[0]===book.code&&r[1]===chapter)
  const shown=words.filter(r=>r.slice(0,2).some(s=>s.normalize().includes(query.trim().normalize())))
  return <section className="ky-tools">
    <div className="ky-wrap">{[['folders','설교 모음','တရားဟောချက်'],['dictionary','인명·지명','လူအမည်နှင့် နေရာအမည်'],['songs','관련 찬송','ဆက်စပ်ဓမ္မသီချင်း']].map(([id,k,m])=><button key={id} aria-pressed={section===id} onClick={()=>view(id)}>{t(k,m)}</button>)}</div>
    {section==='folders'&&<>
      {selection&&<div className="ky-wrap"><strong>{label(selection)}</strong>
        <button onClick={()=>previewing(true)}>▶ {t('설교 미리보기','ကြိုတင်ကြည့်ရန်')}</button>
      </div>}
      {preview&&selection&&<Present folder={{title:label(selection),items:[selection]}} start={0} ko={ko} match={match} label={label} exit={()=>previewing(false)}/>}
      <form className="ky-wrap" onSubmit={e=>{e.preventDefault();if(title.trim()&&save([...folders,{title:title.trim(),items:selection?[selection]:[]}])){index(folders.length);type('')}}}>
        <input maxLength={100} placeholder={t('설교 제목','တရားဟောချက် ခေါင်းစဉ်')} value={title} onChange={e=>type(e.target.value)}/>
        <button disabled={!folders||!title.trim()}>+ {selection?t('새 설교에 담기','အသစ်သိမ်းရန်'):t('폴더 만들기','ဖိုင်တွဲအသစ်')}</button>
      </form>
      {!folders&&<p role="alert">{t('저장된 자료를 읽을 수 없습니다.','မှတ်တမ်းကို ဖွင့်၍မရပါ။')}</p>}
      {folder&&<><select aria-label={t('설교 선택','တရားဟောချက် ရွေးရန်')} value={idx} onChange={e=>{index(+e.target.value);say('')}}>{folders.map((f,i)=><option value={i} key={i}>{f.title} ({f.items.length})</option>)}</select>
        <div className="ky-wrap">{selection&&<button disabled={folder.items.some(x=>label(x)===label(selection))} onClick={()=>change([...folder.items,selection])}>+ {t('이 설교에 담기','ထည့်ရန်')}</button>}
        <button disabled={!folder.items.length} onClick={()=>show(0)}>▶ {t('설교 시작','စတင်ရန်')}</button>
        <button onClick={()=>{if(window.confirm(folder.title+' · '+t('폴더를 삭제할까요?','ဖျက်မလား။'))&&save(folders.filter((_,i)=>i!==idx)))index(0)}}>{t('폴더 삭제','ဖျက်ရန်')}</button></div>
      </>}
      <small role="status">{message}</small>
      {folder?.items.map((p,i)=><div className="ky-wrap" key={i}>
        <button style={{flex:1}} onClick={()=>show(i)}>{label(p)}</button>
        <button disabled={!i} onClick={()=>move(i,-1)}>↑</button><button disabled={i===folder.items.length-1} onClick={()=>move(i,1)}>↓</button>
        <button aria-label={t('본문 제거','ဖယ်ရှားရန်')} onClick={()=>{if(window.confirm(label(p)+' · '+t('제거할까요?','ဖယ်မလား။')))change(folder.items.filter((_,n)=>n!==i))}}>×</button>
      </div>)}
      <p>{t('본문에서 절을 선택한 뒤 설교에 담으세요. 오프라인 설교 전에는 개역개정과 저드슨을 저장하세요.','အခန်းငယ်များကို ရွေးပြီး တရားဟောချက်ထဲ ထည့်ပါ။ အင်တာနက်မရှိချိန်အတွက် ကိုရီးယားနှင့် ယုဒသန်ကျမ်းကို ကြိုသိမ်းပါ။')}</p>
      <button onClick={()=>navigate(book,chapter,selection?.verses[0]||1)}>{t('본문으로','ကျမ်းစာသို့')}</button>
      {start!==null&&folder&&<Present folder={folder} start={start} ko={ko} match={match} label={label} exit={()=>show(null)}/>}
    </>}
    {section==='dictionary'&&<>
      <input type="search" placeholder={t('한국어 또는 미얀마어 검색','ကိုရီးယား သို့မဟုတ် မြန်မာလို ရှာရန်')} value={query} onChange={e=>search(e.target.value)}/>
      <small>{shown.length} / {words.length}</small>
      {shown.map(([k,m,c,n,v])=><button key={k} onClick={()=>navigate(lookup[c],+n,+v)}>{k} · {m} — {name(lookup[c])} {n}:{v}</button>)}
    </>}
    {section==='songs'&&<>
      <p>{t('주제별 연결 · 한국 새찬송가','အကြောင်းအရာအလိုက် · ကိုရီးယားဓမ္မသီချင်း')}</p>
      {[...related,...refs.filter(r=>!related.includes(r))].map(([c,n,v,h,title])=><div key={c+n} className="ky-wrap"><button aria-pressed={c===book.code&&n===chapter} onClick={()=>navigate(lookup[c],n,v)}>{name(lookup[c])} {n}:{v}</button><button style={{flex:1}} onClick={()=>hymn(h)}>♫ {h} · {title}</button></div>)}
    </>}
  </section>
}
