#!/usr/bin/env node
// Étoiles faibles : catalogue Hipparcos (ESA 1997, via VizieR) jusqu'à la magnitude 9, au-delà des étoiles du Yale
// Bright Star Catalog (public/data/stars.json, à écrire d'abord), dont les doublons sont retirés. Au-delà de la
// magnitude 9, Hipparcos devient incomplet et inégal d'une région du ciel à l'autre.
// Sortie : public/data/faint-stars.bin, n étoiles rangées par champ (6 octets par étoile) :
//   Uint16 ascension droite (tour / 65 536) · Int16 déclinaison (quart de tour / 32 767) ·
//   Uint8 magnitude V × 20 · Uint8 température / 100 K
// Usage : node scripts/faint-stars.mjs [--refresh]   (appelé aussi par fetch-assets.mjs)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = 'https://vizier.cds.unistra.fr/viz-bin/asu-tsv?-source=I/239/hip_main&-out=HIP,RAICRS,DEICRS,Vmag,B-V&-out.max=unlimited&Vmag=%3C9.05'
/** rayon (rad) sous lequel une étoile Hipparcos est celle du Yale (2′ : couples serrés compris, l'éclat combiné y est) */
const SAME_STAR = (2 / 60) * (Math.PI / 180)
/** maille de la grille de recherche des voisins (rad, sur la sphère unité) */
const CELL = 0.01

/** Température de couleur d'après l'indice B−V (Ballesteros 2012). */
const tempFromBV = (bv) => 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62))

const unit = (ra, dec) => [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)]
const cellKey = (v, di = 0, dj = 0, dk = 0) => `${Math.floor(v[0] / CELL) + di},${Math.floor(v[1] / CELL) + dj},${Math.floor(v[2] / CELL) + dk}`

export async function writeFaintStars(root = ROOT, refresh = false) {
  const cache = path.join(root, '.cache/raw/hipparcos-v9.tsv')
  if (refresh || !fs.existsSync(cache)) {
    fs.mkdirSync(path.dirname(cache), { recursive: true })
    const res = await fetch(SOURCE)
    if (!res.ok) throw new Error(`VizieR : HTTP ${res.status}`)
    fs.writeFileSync(cache, await res.text())
  }

  // étoiles du Yale, rangées par maille
  const yale = JSON.parse(fs.readFileSync(path.join(root, 'public/data/stars.json'), 'utf8')).stars
  const grid = new Map()
  for (const [ra, dec] of yale) {
    const v = unit(ra, dec)
    const k = cellKey(v)
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k).push(v)
  }
  const cosSame = Math.cos(SAME_STAR)
  const known = (v) => {
    for (let di = -1; di <= 1; di++)
      for (let dj = -1; dj <= 1; dj++)
        for (let dk = -1; dk <= 1; dk++)
          for (const w of grid.get(cellKey(v, di, dj, dk)) ?? []) if (v[0] * w[0] + v[1] * w[1] + v[2] * w[2] > cosSame) return true
    return false
  }

  // lignes de données : HIP, ra (deg), dec (deg), V, B−V (vide parfois)
  const rows = []
  for (const line of fs.readFileSync(cache, 'utf8').split('\n')) {
    const f = line.split('\t')
    // quelques entrées n'ont pas de position (pas de solution astrométrique) : ignorées
    if (f.length < 4 || !/^\s*\d+\s*$/.test(f[0]) || !f[1].trim() || !f[2].trim() || !f[3].trim()) continue
    const ra = (+f[1] * Math.PI) / 180
    const dec = (+f[2] * Math.PI) / 180
    if (!Number.isFinite(ra) || !Number.isFinite(dec) || known(unit(ra, dec))) continue
    const bv = f[4]?.trim() ? +f[4] : 0.65
    rows.push({ ra, dec, mag: +f[3], temp: tempFromBV(bv) })
  }
  if (rows.length < 10000) throw new Error(`catalogue Hipparcos incomplet (${rows.length} étoiles)`)

  const n = rows.length
  const buf = Buffer.alloc(n * 6)
  const raA = new Uint16Array(buf.buffer, buf.byteOffset, n)
  const decA = new Int16Array(buf.buffer, buf.byteOffset + 2 * n, n)
  rows.forEach((s, i) => {
    raA[i] = Math.round((s.ra / (2 * Math.PI)) * 65536) % 65536
    decA[i] = Math.round((s.dec / (Math.PI / 2)) * 32767)
    buf[4 * n + i] = Math.min(255, Math.max(0, Math.round(s.mag * 20)))
    buf[5 * n + i] = Math.min(255, Math.max(15, Math.round(s.temp / 100)))
  })
  fs.writeFileSync(path.join(root, 'public/data/faint-stars.bin'), buf)
  console.log(`✓ étoiles faibles : ${n} (Hipparcos, ${(buf.length / 1024).toFixed(0)} Ko)`)
  return n
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await writeFaintStars(ROOT, process.argv.includes('--refresh'))
