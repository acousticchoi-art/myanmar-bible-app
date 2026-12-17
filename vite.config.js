import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The service worker caches deferred UI modules as well as the initial reader.
// The manifest is generated from the build, not from a hard-coded chunk name.
const offlineAssets = {
  name:'kyanza-offline-assets',
  apply:'build',
  generateBundle(_,bundle){
    const paths=Object.keys(bundle).filter(name=>name.startsWith('assets/')&&/\.(js|css)$/.test(name)).map(name=>'/'+name)
    this.emitFile({type:'asset',fileName:'offline-assets.json',source:JSON.stringify(paths)})
  }
}
export default defineConfig({ plugins: [react(),offlineAssets] })
