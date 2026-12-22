import {useEffect,useRef} from 'react'

// Keep a single history entry for the visible layer, even when sheets nest.
export function useOverlayBack(close){
  const current=useRef(close)
  current.current=close
  const open=!!close
  useEffect(()=>{
    if(!open)return
    const restore=document.activeElement
    const key=e=>{
      if(e.key!=='Escape'||e.defaultPrevented||document.querySelector('.ky-stage,dialog[open]'))return
      e.preventDefault()
      e.stopPropagation()
      current.current?.()
    }
    let owned=false,frame
    const push=()=>{
      try{
        if(!window.history.state?.kySheet)window.history.pushState({...window.history.state,kySheet:true},'')
        owned=true
      }catch{}
    }
    const back=()=>{
      if(!owned)return
      owned=false
      current.current?.()
      frame=requestAnimationFrame(()=>{if(current.current)push()})
    }
    push()
    window.addEventListener('popstate',back)
    window.addEventListener('keydown',key,true)
    return ()=>{
      cancelAnimationFrame(frame)
      window.removeEventListener('popstate',back)
      window.removeEventListener('keydown',key,true)
      if(owned&&window.history.state?.kySheet)window.history.back()
      if(restore?.isConnected&&document.activeElement===document.body)restore.focus({preventScroll:true})
    }
  },[open])
}
