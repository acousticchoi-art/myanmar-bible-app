function bounds(number) {
  const [start, end = start] = String(number).split('-').map(Number)
  return [start, end]
}

// A merged secondary verse is shown only on its first row. A merged
// primary verse can instead need several separate secondary verses.
export function alignVerses(primary, secondary, strict=false) {
  if (strict) {
    // Keep MSB's original verse ranges. Never substitute the next verse for a gap.
    let cursor=0
    return primary.map(row=>{
      const [first,last]=bounds(row.number)
      const matches=[]
      while(cursor<secondary.length){
        const other=secondary[cursor]
        const [start,end]=bounds(other.number)
        if(start>last)break
        cursor++
        if(end>=first)matches.push(other.text)
      }
      return matches.join(' ')
    })
  }
  const byNumber = new Map()
  secondary.forEach((verse, index) => {
    const [start, end] = bounds(verse.number)
    for (let n = start; n <= end; n++) {
      if (!byNumber.has(n)) byNumber.set(n, [])
      byNumber.get(n).push({ start, end, index })
    }
  })
  return primary.map((verse, index) => {
    const [start, end] = bounds(verse.number)
    const merged = byNumber.get(start)?.find(item => item.end > item.start)
    if (merged) return start === merged.start ? secondary[merged.index].text : ''
    const matches = new Set()
    for (let n = start; n <= end; n++) {
      for (const item of byNumber.get(n) || []) matches.add(item.index)
    }
    if (!matches.size) return secondary[index]?.text || ''
    return Array.from(matches, i => secondary[i].text).join(' ')
  })
}

export function indexChapterNotes(notes, book, chapter, verses, storage) {
  const byVerse = new Map()
  for (const note of notes) {
    if (note.book !== book || Number(note.chapter) !== chapter || !Array.isArray(note.verses)) continue
    for (const number of new Set(note.verses.map(String))) {
      if (!byVerse.has(number)) byVerse.set(number, [])
      byVerse.get(number).push(note)
    }
  }
  for (const verse of verses) {
    const number = String(verse.number)
    const key = book + ':' + chapter + ':' + number
    const text = storage.getItem('bible-note-' + key)
    if (!text?.trim()) continue
    if (!byVerse.has(number)) byVerse.set(number, [])
    byVerse.get(number).push({
      id: 'legacy:' + key, book, chapter, verses: [number], text, legacy: true,
      updatedAt: Number(storage.getItem('bible-note-updated-' + key) || 0)
    })
  }
  return byVerse
}
