import { useState } from 'react'
import { ChevronLeft, ChevronRight, Grid2X2, Search, ZoomIn, ZoomOut } from 'lucide-react'
import readings from './readings.json'

const normalize = value => value.toLowerCase().trim().replace(/[၀-၉]/g, digit => digit.charCodeAt(0) - 0x1040)

export default function ResponsiveReadings({lang}) {
  const ko = lang === 'ko'
  const format = new Intl.NumberFormat(lang, {useGrouping:false})
  const [value,setValue] = useState('')
  const [index,setIndex] = useState(-1)
  const [large,setLarge] = useState(false)
  const entry = readings[index]
  const query = normalize(value)
  const results = readings.filter(item => {
    if (/^\d+$/.test(query)) return item.number === Number(query)
    return normalize([item.title,item.ko,item.en,...item.passages.map(p => p.label)].join(' ')).includes(query)
  })
  const prompt = ko?'교독문 번호 또는 제목':'နံပါတ် သို့မဟုတ် ခေါင်းစဉ်'
  function choose(i) {
    setIndex(i)
    setLarge(false)
    window.scrollTo(0,0)
  }
  if (!entry) return <>
    <form className="w-find" onSubmit={event=>{
      event.preventDefault()
      if (results.length===1) choose(readings.indexOf(results[0]))
    }}>
      <label><Search size={18}/><input type="search" aria-label={prompt} placeholder={prompt} value={value} onChange={event=>setValue(event.target.value)}/></label>
      {value&&<button disabled={results.length!==1}>{ko?'열기':'ဖွင့်ရန်'}</button>}
    </form>
    {results.length===0&&<p role="status">{Number(query)===37
      ? ko?'원본 책자는 36번 다음에 38번이 나옵니다.':'မူရင်းစာအုပ်တွင် နံပါတ် ၃၆ နောက်၌ ၃၈ ကို ဖော်ပြထားပါသည်။'
      : ko?'검색 결과가 없습니다.':'ရှာမတွေ့ပါ။'}</p>}
    <div className="w-results">{results.map(item=>
      <button key={item.number} onClick={()=>choose(readings.indexOf(item))}>
        <b>{format.format(item.number)}{ko?'번':''}</b>
        <span className="w-caption">{ko?item.ko:item.title}</span><ChevronRight size={16}/>
      </button>
    )}</div>
  </>
  let lineNumber = 0
  const passages = entry.passages.map(passage => ({
    ...passage,
    lines: passage.lines
      .filter(line => line.trim() && line.trim() !== '-')
      .map(text => ({text, response: lineNumber++ % 2 === 1}))
  }))
  return <>
    <div className="w-tools" style={{marginTop:16}}>
      <button aria-label={ko?'교독문 목록':'စာရင်း'} onClick={()=>choose(-1)}><Grid2X2 size={18}/></button>
      <button aria-label={ko?'이전 교독문':'ရှေ့ဖတ်စာ'} disabled={index===0} onClick={()=>choose(index-1)}><ChevronLeft size={20}/></button>
      <strong aria-live="polite">{ko?'교독문':'အပြန်အလှန်ဖတ်ရန်'} {format.format(entry.number)}{ko?'번':''}</strong>
      <button aria-label={ko?'다음 교독문':'နောက်ဖတ်စာ'} disabled={index===readings.length-1} onClick={()=>choose(index+1)}><ChevronRight size={20}/></button>
      <button aria-pressed={large} aria-label={ko?'글자 확대':'စာလုံးချဲ့ရန်'} onClick={()=>setLarge(!large)}>{large?<ZoomOut size={18}/>:<ZoomIn size={18}/>}</button>
    </div>
    <article lang="my" style={{lineHeight:1.95,overflowWrap:'anywhere',fontSize:large?'1.4rem':'1.08rem'}}>
      <h2 lang={ko?'ko':'my'}>{ko?entry.ko:entry.title}</h2>
      {passages.map(passage=><section key={passage.label}>
        <h3 style={{fontSize:'1em'}}>{passage.label}</h3>
        {passage.lines.map((line,i)=><div key={i} className={`w-reading-line${line.response?' w-reading-response':''}`}>
          <span className="w-reading-role" lang={ko?'ko':'my'}>
            {line.response ? (ko?'회중':'ပရိသတ်') : (ko?'인도자':'ဦးဆောင်သူ')}
          </span>
          <p>{line.text}</p>
        </div>)}
      </section>)}
    </article>
  </>
}

