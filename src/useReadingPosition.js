import { useLayoutEffect, useRef } from 'react'

const key = 'bible-last-reading'

// Keep the selected verse and the top visible verse separately. A verse anchor
// survives font changes and line wrapping better than an absolute scrollY.
export function useReadingPosition({book, chapter, selectedVerse, active, card, header, jumping}) {
  const initial = useRef(true)
  const latest = useRef(selectedVerse)
  const saveNow = useRef(null)
  useLayoutEffect(()=>{
    latest.current = selectedVerse
    saveNow.current?.()
  },[selectedVerse])

  useLayoutEffect(()=>{
    if (!active || !card.current) return
    const rows = card.current.querySelectorAll('.verse[id]')
    if (!rows.length) return
    const top = () => header.current?.getBoundingClientRect().bottom || 0
    let observer, timer
    const stopRestore = () => observer?.disconnect()
    if (initial.current && !jumping) {
      let saved
      try { saved=JSON.parse(localStorage.getItem(key)) } catch {}
      if (saved?.book===book && saved.chapter===chapter) {
        const number = parseInt(saved.anchor ?? saved.verse,10)
        const row = document.getElementById('verse-'+number)
        if (row && (number>1 || Number.isFinite(saved.offset))) {
          const place = () => {
            const offset = Number.isFinite(saved.offset) ? saved.offset : 20
            window.scrollBy({top:row.getBoundingClientRect().top-top()-offset,behavior:'instant'})
          }
          place()
          if (typeof ResizeObserver==='function') {
            observer=new ResizeObserver(place)
            observer.observe(card.current)
          }
        }
      }
    }
    initial.current=false
    let lastWritten
    function save() {
      if (!rows[0].isConnected) return
      const y=top()
      let lo=0, hi=rows.length-1
      while(lo<hi){
        const mid=(lo+hi)>>1
        if(rows[mid].getBoundingClientRect().bottom<=y)lo=mid+1
        else hi=mid
      }
      const row=rows[lo]
      const anchor=Number(row.id.slice(6))
      const offset=Math.round(row.getBoundingClientRect().top-y)
      try {
        const snapshot=JSON.stringify({book,chapter,verse:latest.current,anchor,offset})
        if(snapshot!==lastWritten){localStorage.setItem(key,snapshot);lastWritten=snapshot}
      } catch {}
    }
    function schedule(){
      clearTimeout(timer)
      timer=setTimeout(save,180)
    }
    saveNow.current=save
    save()
    const inputs=['wheel','touchstart','pointerdown','keydown']
    for(const event of inputs)window.addEventListener(event,stopRestore,{passive:true})
    window.addEventListener('scroll',schedule,{passive:true})
    window.addEventListener('pagehide',save)
    document.addEventListener('visibilitychange',save)
    return ()=>{
      saveNow.current=null
      clearTimeout(timer)
      stopRestore()
      for(const event of inputs)window.removeEventListener(event,stopRestore)
      window.removeEventListener('scroll',schedule)
      window.removeEventListener('pagehide',save)
      document.removeEventListener('visibilitychange',save)
    }
  },[active,book,chapter,card,header,jumping])
  return saveNow
}
