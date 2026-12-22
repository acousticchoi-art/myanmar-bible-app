import {log} from './data/enhance.js'
import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
// Don't block startup on remote stylesheets. Cached fonts may already be ready.
for (const link of document.querySelectorAll('link[data-webfont]')) {
  if (link.sheet) link.media = 'all'
  else link.addEventListener('load', () => { link.media = 'all' }, { once: true })
}

const category=e=>e?.name==='QuotaExceededError'?'storage':e?.name==='NetworkError'?'network':null
window.addEventListener('error',e=>log(category(e.error)||'script'))
window.addEventListener('unhandledrejection',e=>{if(e.reason?.name!=='AbortError')log(category(e.reason)||'async')})
createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>)

// Start the offline shell installation as soon as the app starts.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(registration=>{
    // Retry an interrupted update when connectivity returns.
    window.addEventListener('online',()=>registration.update().catch(()=>{}));
  }).catch(() => log('offline-shell'));
}
