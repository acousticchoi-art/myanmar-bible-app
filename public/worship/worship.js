const get = id => document.getElementById(id)

const directory = new URL('/worship/', location.href)
const catalogUrl = new URL('catalog.json', directory)
const ko = localStorage.getItem('bible-language') === 'ko'
const labels = ko ? {
  title: '찬송가·교독문', return: '성경으로', hymns: '찬송가', readings: '교독문',
  hymnNumber: '찬송가 번호', readingPage: '교독문 책자 페이지', open: '열기',
  previous: '이전 이미지', next: '다음 이미지', zoom: '악보 확대',

  unavailable: '목록을 불러오지 못했습니다. 연결을 확인한 뒤 다시 열어 주세요.',
  noNumber: '이 번호의 스캔이 없습니다.', loading: '불러오는 중…',
  imageError: '이미지를 열지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.',
  extra: '추가 이미지', page: '페이지', sample: '예: 1',
} : {
  title: 'ဝတ်ပြုကိုးကွယ်ခြင်း', return: 'ကျမ်းစာသို့', hymns: 'ဓမ္မသီချင်း', readings: 'အပြန်အလှန်ဖတ်ရန်',
  hymnNumber: 'သီချင်းနံပါတ်', readingPage: 'စာအုပ်စာမျက်နှာ', open: 'ဖွင့်ရန်',
  previous: 'ရှေ့ပုံ', next: 'နောက်ပုံ', zoom: 'ပုံကို ချဲ့ရန်',

  unavailable: 'စာရင်းဖွင့်၍မရပါ။ အင်တာနက်ကို စစ်ပြီး ပြန်ဖွင့်ပါ။',
  noNumber: 'ဤနံပါတ်အတွက် ပုံမရှိပါ။', loading: 'ဖွင့်နေသည်…',
  imageError: 'ပုံဖွင့်၍မရပါ။ အင်တာနက်ကို စစ်ပြီး ထပ်ကြိုးစားပါ။',
  extra: 'ထပ်ဆောင်းပုံ', page: 'စာမျက်နှာ', sample: 'ဥပမာ ၁',
}

document.documentElement.lang = ko ? 'ko' : 'my'
document.title = labels.title + ' · Kyanza'
for (const id of ['title', 'return', 'hymns', 'readings', 'open']) {
  get(id).textContent = labels[id]
}

get('number').placeholder = labels.sample
for (const id of ['previous', 'next', 'zoom']) get(id).setAttribute('aria-label', labels[id])

let catalog = { hymns: [], readings: [] }
let section = 'hymns'
let index = -1
let imageRequest
let imageUrl

const numberFormat = new Intl.NumberFormat(ko ? 'ko' : 'my', { useGrouping: false })

function scans() { return catalog[section] }
function description() { return labels[section === 'hymns' ? 'hymnNumber' : 'readingPage'] }

async function read(url, signal) {
  const response = await fetch(url, { signal, cache: 'no-store' })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return response
}

function resetImage() {
  imageRequest?.abort()
  if (imageUrl) URL.revokeObjectURL(imageUrl)
  imageUrl = undefined
  get('scan').hidden = true
  get('scan').removeAttribute('src')
  get('image-frame').classList.remove('enlarged')
  get('zoom').setAttribute('aria-pressed', 'false')
  get('zoom').textContent = '+'
}

async function showImage(position) {
  const scan = scans()[position]
  if (!scan) return
  index = position
  resetImage()
  const request = new AbortController()
  imageRequest = request
  const title = description() + ' ' + numberFormat.format(scan.number) + (scan.additional ? ' · ' + labels.extra : '')
  get('number').value = numberFormat.format(scan.number)
  get('page').textContent = title
  get('viewer').hidden = false
  get('previous').disabled = index === 0
  get('next').disabled = index === scans().length - 1
  get('zoom').disabled = true
  get('notice').textContent = labels.loading
  try {
    const response = await read(new URL(scan.url, directory), request.signal)
    if (!response.headers.get('Content-Type')?.startsWith('image/')) throw new Error('Invalid image')
    const blob = await response.blob()
    if (request.signal.aborted) return
    imageUrl = URL.createObjectURL(blob)
    const image = get('scan')
    image.alt = title
    image.src = imageUrl
    await image.decode()
    if (request.signal.aborted) return
    image.hidden = false
    get('zoom').disabled = false
    get('notice').textContent = ''
  } catch {
    if (!request.signal.aborted) get('notice').textContent = labels.imageError
  }
}

function selectSection(next) {
  section = next
  index = -1
  resetImage()
  get('viewer').hidden = true
  get('hymns').setAttribute('aria-pressed', String(section === 'hymns'))
  get('readings').setAttribute('aria-pressed', String(section === 'readings'))
  get('number-label').textContent = description()
  get('number').value = ''
  get('notice').textContent = scans().length ? '' : labels.unavailable
  get('open').disabled = !scans().length

}

get('hymns').addEventListener('click', () => selectSection('hymns'))
get('readings').addEventListener('click', () => selectSection('readings'))
get('find').addEventListener('submit', event => {
  event.preventDefault()
  const entered = get('number').value.trim().replace(/[၀-၉]/g, digit => digit.charCodeAt(0) - 0x1040)
  const position = /^\d+$/.test(entered) ? scans().findIndex(item => item.number === Number(entered)) : -1
  if (position >= 0) void showImage(position)
  else {
    index = -1
    resetImage()
    get('viewer').hidden = true
    get('notice').textContent = labels.noNumber
  }
})
get('previous').addEventListener('click', () => void showImage(index - 1))
get('next').addEventListener('click', () => void showImage(index + 1))
get('zoom').addEventListener('click', () => {
  const enlarged = get('image-frame').classList.toggle('enlarged')
  get('zoom').setAttribute('aria-pressed', String(enlarged))
  get('zoom').textContent = enlarged ? '−' : '+'
})

try {
  const response = await read(catalogUrl)
  catalog = await response.json()
} catch {}
selectSection(section)
