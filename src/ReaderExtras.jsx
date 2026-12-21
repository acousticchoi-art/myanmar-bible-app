import {useReaderBook} from './useReaderBook.js'
import {useEffect,useState} from 'react'

export function useScreenHold(reading){
  const [enabled,set]=useState(()=>localStorage.getItem('reader-screen-hold')==='1')
  const [state,status]=useState('waiting')
  const supported=!!navigator.wakeLock?.request
  useEffect(()=>{
    if(!enabled||!reading||!supported)return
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
  },[enabled,reading,supported])
  return {enabled,supported,state,toggle(){set(!enabled);localStorage.setItem('reader-screen-hold',enabled?'0':'1')}}
}

async function renderCard(groups){
  await document.fonts?.ready
  const canvas=document.createElement('canvas')
  canvas.width=1080
  const ctx=canvas.getContext('2d')
  const runs=[]
  let y=100
  for(const {label,body,my} of groups){
    runs.push([label,y,30,'#f6cd7a'])
    y+=82
    const font='42px '+(my?'Padauk, "Myanmar Text", ':'')+'sans-serif'
    ctx.font=font
    const breaker=typeof Intl.Segmenter==='function'?new Intl.Segmenter(my?'my':'ko',{granularity:'grapheme'}):null
    let line=''
    const fits=value=>ctx.measureText(value).width<=910
    function flush(){
      if(y>3910)throw Error('length')
      runs.push([line.trim(),y,font,'#fff9ea'])
      line=''
      y+=my?85:69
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
  canvas.height=Math.max(760,y+90)
  ctx.fillStyle='#091d38'
  ctx.fillRect(0,0,1080,canvas.height)
  for(const [line,top,font,color] of runs){
    ctx.fillStyle=color
    ctx.font=typeof font==='number'?'bold 30px sans-serif':font
    ctx.fillText(line,80,top,920)
  }
  ctx.fillStyle='#d7af65'
  ctx.fillRect(80,canvas.height-102,920,2)
  ctx.font='bold 26px sans-serif'
  ctx.fillText('KYANSAR   ·   ကျမ်းစာ',80,canvas.height-46)
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error()),'image/png'))
}

export function VerseImage({ko,target,match,reference,myName}){
  const [preview,setPreview]=useState(null)
  const [message,say]=useState('')
  const [busy,working]=useState(false)
  const [retry,again]=useState(0)
  const korean=useReaderBook(target.book,'ko',retry)
  const judson=useReaderBook(target.book,'my',retry)
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview.url)},[preview])
  const pick=(a,b)=>ko?a:b
  async function prepare(myFirst=!ko){
    if(korean?.error||judson?.error){again(retry+1);say('');return}
    working(true)
    say('')
    try{
      const groups=[korean,judson].map((result,i)=>{
        const rows=result?.data?.bookCode===target.book.code?result.data.chapters?.[target.chapter]:null
        if(!rows)throw Error('load')
        const {matches,missing}=match(rows,target.verses)
        if(missing.length||!matches.length||matches.some(v=>!v.text?.trim()))throw Error('missing')
        return {my:i===1,label:(i?myName:target.book.ko)+' '+reference+(i?'   ·   Judson Burmese':'   ·   개역개정'),body:matches.map(v=>v.number+'  '+v.text.trim()).join('\n')}
      })
      const blob=await renderCard(myFirst?groups.reverse():groups)
      const file=new File([blob],'Kyansar-'+target.book.code+'-'+target.chapter+'-'+target.verses.join('_').slice(0,55)+(myFirst?'-my-ko':'-ko-my')+'.png',{type:'image/png'})
      setPreview({myFirst,url:URL.createObjectURL(blob),file})
    }catch(e){
      say(e.message==='length'?pick('절을 더 적게 선택해 주세요.','ကျမ်းပိုဒ် အနည်းငယ်သာ ရွေးပါ။'):pick('두 역본의 선택 구절을 모두 불러온 뒤 다시 시도해 주세요.','ကျမ်းနှစ်မျိုးလုံးမှ အငယ်များ ဖွင့်ပြီးမှ ထပ်ကြိုးစားပါ။'))
    }finally{working(false)}
  }
  async function share(){
    try{await navigator.share({files:[preview.file]})}
    catch(e){if(e.name!=='AbortError')say(pick('이미지를 저장해서 공유해 주세요.','ပုံကို သိမ်းပြီး မျှဝေပါ။'))}
  }
  return <div style={{display:'grid',minWidth:0,gap:8,overflowAnchor:'none'}}>
    {!preview?<button className="menu-return-button" disabled={busy||!korean||!judson} onClick={()=>prepare()}>{korean?.error||judson?.error?pick('카드 다시 불러오기','ထပ်ကြိုးစားရန်'):busy||!korean||!judson?'…':pick('한·미얀마 말씀 카드 만들기','ကိုရီးယားနှင့် မြန်မာ ကျမ်းပိုဒ်ပုံ ဖန်တီးရန်')}</button>:<>
      <div style={{display:'flex',flexWrap:'wrap',gap:8,alignItems:'center'}}>
        <button className="menu-return-button" disabled={busy} onClick={()=>prepare(!preview.myFirst)}>{busy?'…':preview.myFirst?pick('한국어 먼저','ကိုရီးယားစာ အပေါ်တင်ရန်'):pick('미얀마어 먼저','မြန်မာစာ အပေါ်တင်ရန်')}</button>
        {navigator.share&&navigator.canShare?.({files:[preview.file]})&&<button className="menu-return-button" onClick={share}>{pick('공유','မျှဝေရန်')}</button>}
        <a className="menu-return-button" href={preview.url} download={preview.file.name}>{pick('이미지 저장','ပုံသိမ်းရန်')}</a>
        <button className="menu-return-button" disabled={busy} onClick={()=>{setPreview(null);say('')}}>{pick('접기','ခေါက်ရန်')}</button>
      </div>
      <img key={preview.url} onLoad={event=>{
        const panel=event.currentTarget.parentElement?.parentElement
        if(panel?.closest('[role="dialog"]'))panel.scrollTop=0
      }} style={{width:'100%',borderRadius:12}} alt={target.book.ko+' · '+myName+' '+reference} src={preview.url}/>
    </>}
    {message&&<small role="status">{message}</small>}
  </div>
}
