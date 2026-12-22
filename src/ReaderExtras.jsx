import {useReaderBook} from './useReaderBook.js'
import {useEffect,useState} from 'react'

export function useScreenHold(reading,automatic=false){
  const [enabled,set]=useState(()=>localStorage.getItem('reader-screen-hold')==='1')
  const [state,status]=useState('waiting')
  const supported=!!navigator.wakeLock?.request
  useEffect(()=>{
    if((!enabled&&!automatic)||!reading||!supported)return
    let generation=0, lock
    function stop(){
      generation++
      lock?.release().catch(()=>{})
      lock=null
    }
    async function sync(){
      stop()
      if(document.hidden)return
      const id=generation
      status('waiting')
      try{
        const current=await navigator.wakeLock.request('screen')
        if(id!==generation){await current.release();return}
        lock=current
        current.addEventListener('release',()=>{if(id===generation)status('failed')},{once:true})
        status(current.released?'failed':'active')
      }catch{if(id===generation)status('failed')}
    }
    sync()
    document.addEventListener('visibilitychange',sync)
    return ()=>{stop();document.removeEventListener('visibilitychange',sync)}
  },[enabled,reading,supported,automatic])
  return {enabled,supported,state,toggle(){set(!enabled);localStorage.setItem('reader-screen-hold',enabled?'0':'1')}}
}

async function renderCard({label,body,my,version,theme}){
  await document.fonts?.ready
  const canvas=document.createElement('canvas')
  canvas.width=1080
  const ctx=canvas.getContext('2d')
  const runs=[]
  let y=100
  {
    runs.push([label,y,30,'#f6cd7a'])
    y+=82
    const font='48px '+(my?'Padauk, "Myanmar Text", ':'')+'sans-serif'
    ctx.font=font
    const breaker=typeof Intl.Segmenter==='function'?new Intl.Segmenter(my?'my':'ko',{granularity:'grapheme'}):null
    let line=''
    const fits=value=>ctx.measureText(value).width<=910
    function flush(){
      if(y>3910)throw Error('length')
      runs.push([line.trim(),y,font,'#fff9ea'])
      line=''
      y+=my?96:78
    }
    for(const verse of body.split('\n')){
      for(const word of verse.trim().split(/\s+/)){
        if(line&&!fits(line+' '+word))flush()
        if(fits(word)){
          line+=(line?' ':'')+word
          continue
        }
        const units=breaker?Array.from(breaker.segment(word),part=>part.segment):Array.from(word)
        for(const unit of units){
          if(line&&!fits(line+unit))flush()
          line+=unit
        }
      }
      if(line)flush()
    }
    y+=55
  }
  if(y>3910)throw Error('length')
  const footer=version==='msb'?178:98
  canvas.height=Math.max(520,y+footer)
  const shift=Math.floor((canvas.height-y-footer)/2)
  const [bg,fg,accent]=[['#091d38','#fff9ea','#f6cd7a'],['#fff7e5','#36261a','#84551d'],['#103f38','#f0fff5','#adeacd']][theme]
  ctx.fillStyle=bg
  ctx.fillRect(0,0,1080,canvas.height)
  for(const [line,top,font,color] of runs){
    ctx.fillStyle=color==='#fff9ea'?fg:accent
    ctx.font=typeof font==='number'?'bold 30px sans-serif':font
    ctx.fillText(line,80,top+shift,920)
  }
  ctx.fillStyle=accent
  ctx.fillRect(80,canvas.height-footer,920,2)
  if(version==='msb'){
    ctx.font='20px sans-serif'
    ctx.fillText('Scripture taken from the MYANMAR STANDARD BIBLE, Copyright © 2012 by',80,canvas.height-134,920)
    ctx.fillText('Global Bible Initiative, LLC. Used by permission. All rights reserved worldwide.',80,canvas.height-102,920)
  }
  ctx.font='bold 26px sans-serif'
  ctx.fillText('KYANSAR',80,canvas.height-46)
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error()),'image/png'))
}

export function VerseImage({ko,target,match,reference,myName,versionName}){
  const [theme,choose]=useState(0)
  const [preview,setPreview]=useState(null)
  const [message,say]=useState('')
  const [busy,working]=useState(false)
  const [retry,again]=useState(0)
  const {version,book}=target
  const my=version==='my'||version==='msb'
  const title=my?myName:version==='ko'?book.ko:book.en
  const label=title+' '+reference+'   ·   '+versionName
  const result=useReaderBook(book,version,retry)
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview.url)},[preview])
  const pick=(a,b)=>ko?a:b
  useEffect(()=>{
    if(!result?.data)return
    let cancelled=false
    prepare(()=>cancelled)
    return ()=>{cancelled=true}
  },[result?.data,retry,theme,label])
  async function prepare(cancelled=()=>false){
    if(result?.error){again(retry+1);say('');return}
    working(true)
    say('')
    try{
      const rows=result?.data?.bookCode===target.book.code?result.data.chapters?.[target.chapter]:null
      if(!rows)throw Error('load')
      const {matches,missing}=match(rows,target.verses)
      if(missing.length||!matches.length||matches.some(v=>!v.text?.trim()))throw Error('missing')
      const body=matches.map(v=>v.number+'  '+v.text.trim()).join('\n')
      const blob=await renderCard({label,body,my,version,theme})
      if(cancelled())return
      const file=new File([blob],'Kyansar-'+target.book.code+'-'+target.chapter+'-'+target.verses.join('_').slice(0,55)+'-'+version+'.png',{type:'image/png'})
      setPreview({url:URL.createObjectURL(blob),file})
    }catch(e){
      if(cancelled())return
      say(e.message==='length'?pick('절을 더 적게 선택해 주세요.','ကျမ်းပိုဒ် အနည်းငယ်သာ ရွေးပါ။'):pick('선택한 절을 이 역본에서 모두 찾을 수 없습니다.','ရွေးထားသော ကျမ်းပိုဒ်အားလုံးကို ဤဘာသာပြန်ကျမ်းတွင် မတွေ့ပါ။'))
    }finally{if(!cancelled())working(false)}
  }
  async function share(){
    try{await navigator.share({files:[preview.file]})}
    catch(e){if(e.name!=='AbortError')say(pick('이미지를 저장해서 공유해 주세요.','ပုံကို သိမ်းပြီး မျှဝေပါ။'))}
  }
  return <div style={{display:'grid',minWidth:0,gap:8,overflowAnchor:'none'}}>
    <div className="ky-quick">{(ko?['밤하늘','크림','숲']:['ညပြာ','နို့နှစ်','စိမ်းရင့်']).map((name,i)=><button key={i} disabled={busy} aria-pressed={theme===i} onClick={()=>{if(theme!==i){setPreview(null);choose(i)}}}>{name}</button>)}</div>
    {!preview?<button className="menu-return-button" disabled={busy||!result} onClick={()=>prepare()}>{result?.error?pick('카드 다시 불러오기','ထပ်မံကြိုးစားရန်'):busy||!result?pick('카드 만드는 중…','ပုံဖန်တီးနေသည်…'):pick('다시 시도','ထပ်မံကြိုးစားရန်')}</button>:<>
      <div style={{display:'flex',flexWrap:'wrap',gap:8,alignItems:'center'}}>
        {navigator.share&&navigator.canShare?.({files:[preview.file]})&&<button className="menu-return-button" onClick={share}>{pick('공유','မျှဝေရန်')}</button>}
        <a className="menu-return-button" href={preview.url} download={preview.file.name}>{pick('이미지 저장','ပုံသိမ်းရန်')}</a>
      </div>
      <img key={preview.url} onLoad={event=>{
        const panel=event.currentTarget.parentElement?.parentElement
        if(panel?.closest('[role="dialog"]'))panel.scrollTop=0
      }} style={{width:'100%',borderRadius:12}} alt={label} src={preview.url}/>
    </>}
    {message&&<small role="status">{message}</small>}
  </div>
}
