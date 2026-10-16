import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { BOOT_DATA, bootTextureUrl, type BootManifestEntry } from './src/engine/bootAssets'

/** Octets des données attendues au démarrage (cartes de démarrage, catalogue d'étoiles), lus dans `public/`. */
function bootAssetBytes(): number {
  const size = (rel: string) => {
    try {
      return fs.statSync(path.resolve('public', rel)).size
    } catch {
      return 0
    }
  }
  let bytes = size(BOOT_DATA.stars)
  try {
    const manifest = JSON.parse(fs.readFileSync(path.resolve('public/textures/manifest.json'), 'utf8')) as Record<string, BootManifestEntry>
    for (const [id, e] of Object.entries(manifest)) {
      const url = bootTextureUrl(id, e)
      if (url) bytes += size(url)
    }
  } catch {
    /* pas de catalogue des cartes : rendu procédural, rien à télécharger */
  }
  return bytes
}

/**
 * Écran de chargement d'index.html : au build, les balises de script et de style injectées par Vite sont
 * remplacées par un manifeste (fichiers et tailles en octets) que le script de démarrage télécharge en
 * mesurant la progression, avant de lancer le module d'entrée. Le manifeste donne aussi le poids des données de
 * démarrage, pour que la barre partage son avancée entre code et données selon leurs octets. La police du titre
 * est préchargée.
 */
function bootLoader(): Plugin {
  let base = './'
  const DEV_FONT = '/node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2'
  const fontTags = (url: string) => [
    { tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: url }, injectTo: 'head' as const },
    {
      tag: 'style',
      children: `@font-face{font-family:'Nunito Boot';font-style:normal;font-weight:200 1000;font-display:swap;src:url(${url}) format('woff2-variations'),url(${url}) format('woff2')}`,
      injectTo: 'head' as const,
    },
  ]
  return {
    name: 'planetaire-boot-loader',
    configResolved(config) {
      base = config.base
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle
        const entry = ctx.chunk
        if (!bundle || !entry) return { html, tags: fontTags(DEV_FONT) }
        const files: { url: string; size: number; css?: boolean }[] = []
        const seen = new Set<string>()
        const visit = (name: string) => {
          if (seen.has(name)) return
          seen.add(name)
          const c = bundle[name]
          if (!c || c.type !== 'chunk') return
          files.push({ url: base + c.fileName, size: Buffer.byteLength(c.code) })
          for (const css of c.viteMetadata?.importedCss ?? []) {
            if (seen.has(css)) continue
            seen.add(css)
            const a = bundle[css]
            if (a?.type === 'asset') files.push({ url: base + css, size: typeof a.source === 'string' ? Buffer.byteLength(a.source) : a.source.byteLength, css: true })
          }
          for (const dep of c.imports) visit(dep)
        }
        visit(entry.fileName)
        const font = Object.keys(bundle).find((f) => /nunito-latin-wght-normal-[\w-]+\.woff2$/.test(f))
        const stripped = html
          .replace(/<script type="module" crossorigin src="[^"]*"><\/script>\s*/g, '')
          .replace(/<link rel="modulepreload" crossorigin href="[^"]*">\s*/g, '')
          .replace(/<link rel="stylesheet" crossorigin href="[^"]*">\s*/g, '')
        return {
          html: stripped,
          tags: [
            ...(font ? fontTags(base + font) : []),
            { tag: 'script', children: `window.__BOOT__=${JSON.stringify({ entry: base + entry.fileName, files, assets: bootAssetBytes() })}`, injectTo: 'head' },
          ],
        }
      },
    },
  }
}

export default defineConfig({
  plugins: [vue(), bootLoader()],
  base: './',
  assetsInclude: ['**/*.glsl'],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
    rolldownOptions: {
      output: {
        // bibliothèques séparées : téléchargées en parallèle et conservées en cache d'une version à l'autre
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/ },
            { name: 'postprocessing', test: /node_modules[\\/]postprocessing[\\/]/ },
            { name: 'vue', test: /node_modules[\\/]@?vue[\\/]/ },
            { name: 'astronomy', test: /node_modules[\\/]astronomy-engine[\\/]/ },
            { name: 'data', test: /src[\\/]data[\\/]generated[\\/]/ },
          ],
        },
      },
    },
  },
})
