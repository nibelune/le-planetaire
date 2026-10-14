#!/usr/bin/env node
// Vignettes des cartes de surface (128 px de large) : chargées au démarrage à la place des cartes 2k,
// qui ne sont demandées qu'à l'approche d'un corps. Met à jour public/textures/manifest.json (champ « thumb »).
// Usage : node scripts/make-thumbs.mjs   (appelé aussi à la fin de fetch-assets.mjs)
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PUB = path.join(ROOT, 'public')
/** textures chargées en entier dès le démarrage (voir src/engine/textures.ts) : pas de vignette */
const EAGER = new Set(['sun', 'milkyway', 'saturn_ring'])
const WIDTH = 128

export function makeThumbs() {
  const manifestPath = path.join(PUB, 'textures/manifest.json')
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  fs.mkdirSync(path.join(PUB, 'textures/thumb'), { recursive: true })
  let bytes = 0
  for (const [id, entry] of Object.entries(manifest)) {
    delete entry.thumb
    if (EAGER.has(id) || !entry.lo) continue
    const src = path.join(PUB, entry.lo)
    const rel = entry.lo.replace(/^textures\//, 'textures/thumb/')
    const dst = path.join(PUB, rel)
    const png = dst.endsWith('.png')
    execFileSync('sips', ['-s', 'format', png ? 'png' : 'jpeg', ...(png ? [] : ['-s', 'formatOptions', '82']), '--resampleWidth', String(WIDTH), src, '--out', dst], { stdio: 'ignore' })
    entry.thumb = rel
    bytes += fs.statSync(dst).size
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 1))
  console.log(`✓ vignettes : ${Object.values(manifest).filter((e) => e.thumb).length} fichiers, ${(bytes / 1024).toFixed(0)} Ko`)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) makeThumbs()
