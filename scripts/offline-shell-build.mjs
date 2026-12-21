import { createHash } from 'node:crypto'

export function createOfflineBuild(template,bundleNames,entrySource=''){
  const assets=[...new Set(bundleNames.filter(name=>/^assets\/[^/]+-[\w-]+\.(js|css)$/.test(name)).map(name=>'/'+name))].sort()
  if(!assets.some(path=>path.endsWith('.js')))throw Error('Missing app JavaScript for offline build')
  const manifest=JSON.stringify(assets)
  const version='kyanza-shell-'+createHash('sha256').update(template).update(manifest).update(String(entrySource)).digest('hex').slice(0,16)
  if(!template.includes('__KYANZA_SHELL_VERSION__')||!template.includes('__KYANZA_REQUIRED_BUNDLES__'))throw Error('Invalid offline worker template')
  return {version,assets,manifest,worker:template.replace('__KYANZA_SHELL_VERSION__',version).replace('__KYANZA_REQUIRED_BUNDLES__',manifest)}
}
