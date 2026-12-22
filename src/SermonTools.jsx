import {useState,useEffect} from 'react'
import {createPortal} from 'react-dom'
export function Timer({ko}){
 const [elapsed,save]=useState(0),[since,start]=useState(()=>Date.now()),[now,tick]=useState(()=>Date.now())
 useEffect(()=>{if(!since)return;const id=setInterval(()=>tick(Date.now()),500);return ()=>clearInterval(id)},[since])
 const n=Math.floor(Math.max(0,elapsed+(since?now-since:0))/1000)
 return <div className="ky-wrap" style={{justifyContent:'center'}}><button onClick={()=>{const t=Date.now();if(since){save(elapsed+t-since);start(0)}else{tick(t);start(t)}}}>{since?'Ⅱ':'▶'} {String(Math.floor(n/60)).padStart(2,'0')}:{String(n%60).padStart(2,'0')}</button><button onClick={()=>{save(0);start(0)}}>{ko?'타이머 초기화':'အချိန် ပြန်စရန်'}</button></div>
}
export function PrintSermon({folder,rows,label,ko}){
 const [printing,set]=useState(false)
 useEffect(()=>{
   if(!printing)return
   const finish=()=>set(false)
   window.addEventListener('afterprint',finish)
   let live=true
   document.fonts.ready.then(()=>{if(live)window.print()})
   return ()=>{live=false;window.removeEventListener('afterprint',finish)}
 },[printing])
 return <><button onClick={()=>set(!printing)}>{printing?(ko?'닫기':'ပိတ်ရန်'):(ko?'인쇄 · PDF 저장':'ပုံနှိပ် / PDF သိမ်းရန်')}</button>
 {printing&&createPortal(<section className="ky-print"><h1>{folder.title}</h1>{folder.items.map((p,i)=><section key={i}><h2>{label(p)}</h2>
 {['ko','my'].map(v=><article key={v} lang={v}><small>{v==='ko'?'개역개정':'Judson'}</small>{rows[i][v].map(r=><p key={r.number}>{r.number} {r.text}</p>)}</article>)}
 {p.note&&<p style={{whiteSpace:'pre-wrap'}}>{p.note}</p>}</section>)}</section>,document.body)}</>
}
export function SermonNote({entry,ko,label,onSave}){
 const [note,write]=useState(entry.note||'')
 const dirty=note!==(entry.note||'')
 return <details style={{width:'100%'}}><summary>{label(entry)} · {ko?'설교 메모':'ဟောပြောရန် မှတ်စု'} {dirty?'●':entry.note?'✓':'+'}</summary>
 <textarea maxLength={12000} rows={4} aria-label={label(entry)} value={note} onChange={e=>write(e.target.value)}/>
 <button disabled={!dirty} onClick={()=>onSave(note)}>{ko?'메모 저장':'မှတ်စု သိမ်းရန်'}</button></details>
}
