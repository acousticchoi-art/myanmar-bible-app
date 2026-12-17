export function parseChapter(html,key) {
  if(!html.includes('data-usfm="'+key+'"') || !html.includes('MSBU'))throw Error('source mismatch '+key)
  const parts = new Map(), stack=[]
  const decode = s=>s.replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi,(_,v)=>v.startsWith('#')?String.fromCodePoint(v[1]==='x'?parseInt(v.slice(2),16):Number(v.slice(1))):({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:'\u00a0'})[v])
  for(const [tag] of html.matchAll(/<\/?span\b[^>]*>|<[^>]*>|[^<]+/g)){
    if(tag.startsWith('</span')){stack.pop(); continue}
    const parent=stack.at(-1)
    if(tag.startsWith('<span')){
      const cls=(tag.match(/class="([^"]+)"/)?.[1]||'').split(/\s+/).map(c=>c.split('_').pop())
      const state={...parent}
      if(cls.includes('verse')){
        const ref=tag.match(/data-usfm="([^"]+)"/)?.[1]||''
        if(!ref.startsWith(key+'.'))throw Error('verse id '+ref)
        const ids=ref.split('+').map(x=>Number(x.split('.').at(-1)))
        if(ids.some(n=>!Number.isInteger(n)||n<1))throw Error('invalid verse '+ref)
        state.id=ids.length>1?ids[0]+'-'+ids.at(-1):ids[0]
        state.blocked=false; state.content=false
      }
      if(cls.some(c=>['note','label','heading','xref','footnote','x','f','s1','s2','r'].includes(c)))state.blocked=true
      if(cls.includes('content'))state.content=true
      stack.push(state)
    } else if(!tag.startsWith('<') && parent?.id && parent.content && !parent.blocked){
      const {id}=parent
      parts.set(id,(parts.get(id)||'')+decode(tag))
    }
  }
  const rows=Array.from(parts,([number,s])=>({number,text:s.trim()})).filter(v=>v.text)
  if(!rows.length||!rows.some(v=>/[\u1000-\u109f]/.test(v.text)))throw Error('no Myanmar text '+key)
  return rows
}
