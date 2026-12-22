import {Timer,PrintSermon,SermonNote} from './SermonTools.jsx'
import {useEffect,useRef,useState} from 'react'
import {books} from './data/bookMetadata.js'
import {folderKey,readExtra,validFolders} from './data/readerTools.js'
import {useScreenHold} from './ReaderExtras.jsx'
import {readOfflineBible} from './data/offlineBible.js'
import {downloadBible} from './data/downloadBible.js'
import {inspectPassages} from './data/inspectPassages.js'
import {bookLoaders,useReaderBook} from './useReaderBook.js'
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
로마|ရောမ|ACT|28|16
가인|ကာဣန|GEN|4|1
아벨|အာဗေလ|GEN|4|2
에녹|ဧနောက်|GEN|5|24
롯|လောတ|GEN|12|4
리브가|ရေဗက္က|GEN|24|15
라헬|ရာခေလ|GEN|29|6
레아|လေအာ|GEN|29|16
갈렙|ကာလက်|NUM|13|6
기드온|ဂိဒေါင်|JDG|6|11
삼손|ရှံဆုန်|JDG|13|24
한나|ဟန္န|1SA|1|2
사울|ရှောလု|1SA|9|2
요나단|ယောနသန်|1SA|18|1
에스더|ဧသတာ|EST|2|7
에스라|ဧဇရ|EZR|7|1
느헤미야|နေဟမိ|NEH|1|1
욥|ယောဘ|JOB|1|1
막달라 마리아|မာဂဒလမာရိ|JHN|20|1
마르다|မာသ|JHN|11|5
삭개오|ဇက္ခဲ|LUK|19|2
니고데모|နိကောဒင်|JHN|3|1
스데반|သတေဖန်|ACT|6|5
빌립|ဖိလိပ္ပု|ACT|8|5
루디아|လုဒိ|ACT|16|14
아굴라|အာကုလ|ACT|18|2
브리스길라|ပြစ်ကိလ|ACT|18|2
아볼로|အာပေါလု|ACT|18|24
가나|ကာန|JHN|2|1
골고다|ဂေါလဂေါသ|JHN|19|17
겟세마네|ဂေသရှေမန်|MAT|26|36
니느웨|နိနေဝေ|JON|1|2
벧엘|ဗေသလ|GEN|28|19
헤브론|ဟေဗြုန်|GEN|13|18
브엘세바|ဗေရရှေဘ|GEN|21|31
엠마오|ဧမောက်|LUK|24|13
베뢰아|ဗေရိယ|ACT|17|10
아덴|အာသင်|ACT|17|16`.split('\n').map(x=>x.split('|'))
function SermonOffline({folder,ko,match,label,name}){
  const [report,update]=useState(null)
  const [progress,status]=useState('')
  const [playing,play]=useState(false)
  const [working,busy]=useState(false)
  const pending=useRef(null)
  const t=(a,b)=>ko?a:b
  const edition=v=>v==='ko'?'개역개정':'Judson'
  useEffect(()=>()=>pending.current?.abort(),[])
  async function check(save){
    if(pending.current)return
    const controller=new AbortController()
    pending.current=controller
    const {signal}=controller
    busy(true)
    status(t('기기 저장본 확인 중…','စက်တွင် သိမ်းထားသော ကျမ်းများကို စစ်ဆေးနေသည်…'))
    let failed=false
    try{
      const inspect=()=>inspectPassages(folder.items,readOfflineBible,signal)
      let next=await inspect()
      if(save&&next.missing.length){
        let count=0
        for(const {version,code} of next.missing){
          if(signal.aborted)throw signal.reason
          status(t('저장 중','သိမ်းနေသည်')+' '+(++count)+'/'+next.missing.length+' · '+edition(version)+' '+name(lookup[code]))
          try{
            await downloadBible({version,books:[lookup[code]],load:bookLoaders[version],signal,
              getSavedCodes:async()=>new Set(),onProgress:()=>{}})
          }catch{failed=true;break}
        }
        next=await inspect()
      }
      if(signal.aborted)throw signal.reason
      update(next)
      status(failed&&!next.ready?t('저장이 중단됐어요. 연결과 저장 공간을 확인한 뒤 이어받으세요.','အင်တာနက်နှင့် နေရာလွတ်ကို စစ်ပြီး ဆက်လက်သိမ်းပါ။'):'')
    }catch{
      update(null)
      status(signal.aborted?t('일시정지 · 다시 점검하면 이어받을 수 있어요.','ခေတ္တရပ်ထားသည်။ ပြန်စစ်ပြီး ဆက်သိမ်းနိုင်ပါသည်။'):t('기기 저장소를 확인할 수 없습니다.','စက်တွင် သိမ်းထားသော အချက်အလက်များကို စစ်ဆေး၍မရပါ။'))
    }finally{
      pending.current=null
      busy(false)
    }
  }
  return <div style={{display:'grid',gap:8}}>
    <div className="ky-wrap">
      {working?<button onClick={()=>pending.current?.abort()}>{t('일시정지','ခေတ္တရပ်ရန်')}</button>:<button onClick={()=>check(false)}>{t('오프라인 점검','အော့ဖ်လိုင်း စစ်ဆေးရန်')}</button>}
      {!working&&report?.ready&&<button onClick={()=>play(true)}>▶ {t('저장본으로 설교','သိမ်းထားသော ကျမ်းဖြင့် ဟောရန်')}</button>}
    </div>
    {progress&&<small role="status">{progress}</small>}
    {!working&&report&&<>
      <strong role="status">{report.ready?t('두 역본의 모든 선택 구절 확인 완료','ဘာသာပြန်ကျမ်းနှစ်မျိုးလုံးတွင် အခန်းငယ်အားလုံး ပါရှိပါသည်။'):t('저장된 책 · 역본별 집계','သိမ်းထားသော ကျမ်းစာအုပ်များ')} · {report.total-report.missing.length}/{report.total}</strong>
      {report.missing.length>0&&<>
        <small>{report.missing.map(x=>edition(x.version)+' '+name(lookup[x.code])).join(' · ')}</small>
        <button onClick={()=>check(true)}>{t('빠진 책만 저장','မရှိသေးသော ကျမ်းစာအုပ်များသာ သိမ်းရန်')} ({report.missing.length})</button>
      </>}
      {report.gaps.map(g=><small key={g.i+g.version}>{label(folder.items[g.i])} · {edition(g.version)} · {t('없는 절','မပါရှိသော အခန်းငယ်')} {g.verses.join(', ')}</small>)}
    </>}
    {!working&&report?.ready&&<PrintSermon folder={folder} rows={report.rows} ko={ko} label={label}/>}
    {playing&&<Present folder={folder} start={0} ko={ko} match={match} label={label} cached={report.rows} exit={()=>play(false)}/>}
  </div>
}

function Passage({entry,version,match,ko}){
  const [retry,set]=useState(0)
  const result=useReaderBook(lookup[entry.code],version,retry)
  if(!result)return <p role="status">…</p>
  if(result.error)return <button onClick={()=>set(retry+1)}>{version==='ko'?'개역개정':'Judson'} · {ko?'다시 시도':'ထပ်မံကြိုးစားရန်'}</button>
  const {matches,missing}=match(result.data.chapters[entry.chapter]||[],entry.verses)
  return <PassageText matches={matches} missing={missing} ko={ko} version={version}/>
}
function PassageText({matches,missing=[],ko,version}){
  return <article lang={version==='ko'?'ko':'my'}><small>{version==='ko'?'개역개정':'Judson'}</small>
    {matches.map(row=><p key={row.number}><sup>{row.number}</sup> {row.text}</p>)}
    {!!missing.length&&<small>{ko?'해당 역본에 없는 절':'မပါရှိသော အခန်းငယ်'} · {missing.join(', ')}</small>}
  </article>
}
function Present({folder,start,ko,match,label,exit,cached}){
  const [i,go]=useState(start)
  const [size,resize]=useState(21)
  const hold=useScreenHold(true,true)
  const scroller=useRef(null), touch=useRef(null)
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
    <Timer ko={ko}/>
    <div ref={scroller} onTouchStart={e=>{touch.current=e.touches.length===1?e.touches[0]:null}} onTouchCancel={()=>{touch.current=null}} onTouchEnd={e=>{
      const initial=touch.current;touch.current=null
      if(!initial||e.touches.length)return
      const dx=e.changedTouches[0].clientX-initial.clientX,dy=e.changedTouches[0].clientY-initial.clientY
      if(Math.abs(dx)>65&&Math.abs(dx)>2*Math.abs(dy))move(dx<0?1:-1)
    }} style={{overflowY:'auto',overscrollBehavior:'contain',fontSize:size,lineHeight:1.85,flex:1}}>
      {entry.note&&<aside style={{whiteSpace:'pre-wrap',background:'var(--surface2)',padding:14,borderRadius:12,marginBottom:16}}>{entry.note}</aside>}
      <strong>{label(entry)}</strong>{cached&&<small> · {ko?'기기 저장본':'စက်တွင် သိမ်းထားသော ကျမ်း'}</small>}
      {['ko','my'].map(v=>cached?<PassageText key={i+v} version={v} matches={cached[i][v]} ko={ko}/>:<Passage key={i+v} version={v} entry={entry} ko={ko} match={match}/>)}
    </div>
    {(!hold.supported||hold.state==='failed')&&<small>{ko?'화면 켜짐 유지 불가':'မျက်နှာပြင်ကို ဆက်ဖွင့်ထား၍ မရပါ'}</small>}
    <div className="ky-wrap"><button disabled={!i} onClick={()=>move(-1)}>‹ {ko?'이전':'ရှေ့'}</button><span>{i+1} / {folder.items.length}</span><button disabled={i===folder.items.length-1} onClick={()=>move(1)}>{ko?'다음':'နောက်'} ›</button></div>
  </div>
}
export default function Ministry({ko,selection,name,match,format,navigate,hymn,book,chapter}){
  const [folders,set]=useState(()=>{try{return readExtra(folderKey)}catch{return null}})
  const [idx,index]=useState(0)
  const [edit,editing]=useState('')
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
    <div className="ky-wrap">{[['folders','설교 모음','တရားဟောချက်'],['dictionary','인명·지명','လူအမည်နှင့် နေရာအမည်'],['songs','관련 찬송','ဆက်စပ်သော ဓမ္မသီချင်း']].map(([id,k,m])=><button key={id} aria-pressed={section===id} onClick={()=>view(id)}>{t(k,m)}</button>)}</div>
    {section==='folders'&&<>
      {selection&&<div className="ky-wrap"><strong>{label(selection)}</strong>
        <button onClick={()=>previewing(true)}>▶ {t('설교 미리보기','ကြိုတင်ကြည့်ရန်')}</button>
      </div>}
      {selection&&!folder?.items.length&&<SermonOffline key={'picked'+label(selection)} folder={{title:label(selection),items:[selection]}} ko={ko} match={match} label={label} name={name}/>}
      {preview&&selection&&<Present folder={{title:label(selection),items:[selection]}} start={0} ko={ko} match={match} label={label} exit={()=>previewing(false)}/>}
      <form className="ky-wrap" onSubmit={e=>{e.preventDefault();if(title.trim()&&save([...folders,{title:title.trim(),items:selection?[selection]:[]}])){index(folders.length);type('')}}}>
        <input maxLength={100} placeholder={t('설교 제목','တရားဟောချက် ခေါင်းစဉ်')} value={title} onChange={e=>type(e.target.value)}/>
        <button disabled={!folders||!title.trim()}>+ {selection?t('새 설교에 담기','အသစ်သိမ်းရန်'):t('폴더 만들기','ဖိုင်တွဲအသစ်')}</button>
      </form>
      {!folders&&<p role="alert">{t('저장된 자료를 읽을 수 없습니다.','မှတ်တမ်းကို ဖွင့်၍မရပါ။')}</p>}
      {folder&&<><select aria-label={t('설교 선택','တရားဟောချက် ရွေးရန်')} value={idx} onChange={e=>{index(+e.target.value);editing("");say('')}}>{folders.map((f,i)=><option value={i} key={i}>{f.title} ({f.items.length})</option>)}</select>
        <details><summary>{t('이름 변경 · 복제','အမည်ပြောင်း / မိတ္တူကူးရန်')}</summary>
          <div className="ky-wrap"><input aria-label={t('새 제목','ခေါင်းစဉ်အသစ်')} placeholder={folder.title} maxLength={100} value={edit} onChange={e=>editing(e.target.value)}/>
          <button disabled={!edit.trim()} onClick={()=>{if(save(folders.map((f,i)=>i===idx?{...f,title:edit.trim()}:f)))editing('')}}>{t('이름 변경','အမည်ပြောင်းရန်')}</button>
          <button onClick={()=>{const copy=edit.trim()||folder.title.slice(0,85)+t(' 사본',' မိတ္တူ');if(save([...folders,{title:copy,items:folder.items.map(x=>({...x}))}])){index(folders.length);editing('')}}}>{t('복제','မိတ္တူကူးရန်')}</button></div>
        </details>
        <div className="ky-wrap">{selection&&<button disabled={folder.items.some(x=>label(x)===label(selection))} onClick={()=>change([...folder.items,selection])}>+ {t('이 설교에 담기','ထည့်ရန်')}</button>}
        <button disabled={!folder.items.length} onClick={()=>show(0)}>▶ {t('설교 시작','စတင်ရန်')}</button>
        <button onClick={()=>{if(window.confirm(folder.title+' · '+t('폴더를 삭제할까요?','ဖျက်မလား။'))&&save(folders.filter((_,i)=>i!==idx)))index(0)}}>{t('폴더 삭제','ဖျက်ရန်')}</button></div>
      </>}
      {!!folder?.items.length&&<SermonOffline key={idx+':'+JSON.stringify(folder.items)} folder={folder} ko={ko} match={match} label={label} name={name}/>}
      <small role="status">{message}</small>
      {folder?.items.map((p,i)=><div className="ky-wrap" key={idx+label(p)}>
        <button style={{flex:1}} onClick={()=>show(i)}>{label(p)}</button>
        <button disabled={!i} onClick={()=>move(i,-1)}>↑</button><button disabled={i===folder.items.length-1} onClick={()=>move(i,1)}>↓</button>
        <button aria-label={t('본문 제거','ဖယ်ရှားရန်')} onClick={()=>{if(window.confirm(label(p)+' · '+t('제거할까요?','ဖယ်မလား။')))change(folder.items.filter((_,n)=>n!==i))}}>×</button>
        <SermonNote entry={p} ko={ko} label={label} onSave={note=>change(folder.items.map((x,j)=>j===i?{...x,note}:x))}/>
      </div>)}
      <p>{t('본문에서 절을 선택한 뒤 설교에 담으세요. 오프라인 점검 후 빠진 책만 저장할 수 있어요.','အခန်းငယ်များကို ရွေးပြီး တရားဟောချက်ထဲ ထည့်ပါ။ အော့ဖ်လိုင်း စစ်ဆေးပြီး လိုအပ်သော ကျမ်းစာအုပ်များကိုသာ သိမ်းနိုင်ပါသည်။')}</p>
      <button onClick={()=>navigate(book,chapter,selection?.verses[0]||1)}>{t('본문으로','ကျမ်းစာသို့')}</button>
      {start!==null&&folder&&<Present folder={folder} start={start} ko={ko} match={match} label={label} exit={()=>show(null)}/>}
    </>}
    {section==='dictionary'&&<>
      <input type="search" placeholder={t('한국어 또는 미얀마어 검색','ကိုရီးယားဘာသာ သို့မဟုတ် မြန်မာဘာသာဖြင့် ရှာရန်')} value={query} onChange={e=>search(e.target.value)}/>
      <small>{shown.length} / {words.length}</small>
      {shown.map(([k,m,c,n,v])=><button key={k} onClick={()=>navigate(lookup[c],+n,+v)}>{k} · {m} — {name(lookup[c])} {n}:{v}</button>)}
    </>}
    {section==='songs'&&<>
      <p>{t('주제별 연결 · 한국 새찬송가','အကြောင်းအရာအလိုက် · ကိုရီးယားဓမ္မသီချင်း')}</p>
      {[...related,...refs.filter(r=>!related.includes(r))].map(([c,n,v,h,title])=><div key={c+n} className="ky-wrap"><button aria-pressed={c===book.code&&n===chapter} onClick={()=>navigate(lookup[c],n,v)}>{name(lookup[c])} {n}:{v}</button><button style={{flex:1}} onClick={()=>hymn(h)}>♫ {h} · {title}</button></div>)}
    </>}
  </section>
}
