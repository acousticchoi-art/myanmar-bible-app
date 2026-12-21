import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { createOfflineBuild } from './scripts/offline-shell-build.mjs'

// Every production build gets its own app shell, including deferred UI modules.
const offlineAssets = {
  name:'kyanza-offline-assets',
  apply:'build',
  enforce:'post',
  generateBundle(_,bundle){
    const template=readFileSync(new URL('./scripts/service-worker.template.js',import.meta.url),'utf8')
    const entrySource=bundle['index.html']?.source??readFileSync(new URL('./index.html',import.meta.url),'utf8')
    const offline=createOfflineBuild(template,Object.keys(bundle),entrySource)
    this.emitFile({type:'asset',fileName:'offline-assets.json',source:offline.manifest})
    this.emitFile({type:'asset',fileName:'sw.js',source:offline.worker})
  }
}
export default defineConfig({ plugins: [react(),offlineAssets] })
