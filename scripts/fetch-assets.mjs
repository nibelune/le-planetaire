#!/usr/bin/env node
// Télécharge les cartes de surface et le catalogue d'étoiles dans public/.
//   public/textures/<id>.jpg        version « lo » (≤ 2048 px de large), chargée au démarrage
//   public/textures/hi/<id>.jpg     version « hi » (4096–8192 px), chargée à la demande au focus
//   public/textures/manifest.json   ce qui est disponible + crédits (lu par l'application)
//   public/data/stars.json          Yale Bright Star Catalog compacté
//   public/data/constellations.json figures des principales constellations (scripts/constellations.mjs)
//   public/data/faint-stars.bin     étoiles faibles du catalogue Hipparcos (scripts/faint-stars.mjs)
// Idempotent : un fichier présent n'est pas re-téléchargé (sauf --refresh).
// Toute source en échec est ignorée : le corps sera rendu en procédural.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { writeConstellations } from './constellations.mjs'
import { writeFaintStars } from './faint-stars.mjs'
import { makeThumbs } from './make-thumbs.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'public/textures')
const OUT_HI = path.join(OUT, 'hi')
const CACHE = path.join(ROOT, '.cache/raw')
for (const d of [OUT, OUT_HI, CACHE, path.join(ROOT, 'public/data')]) fs.mkdirSync(d, { recursive: true })
const REFRESH = process.argv.includes('--refresh')
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36'

const SSS = 'https://www.solarsystemscope.com/textures/download/'
const ALB = 'https://stevealbers.net/albers/sos/'
const BJJ = 'https://bjj.mmedia.is/data/'
const THREE = 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/'

const CREDIT = {
  sss: 'Solar System Scope — CC BY 4.0 (données NASA)',
  sssArt: 'Solar System Scope — CC BY 4.0 (texture artistique)',
  albers: 'Steve Albers / NOAA SOS — d’après NASA/JPL/USGS',
  bjj: 'Björn Jónsson — d’après NASA/JPL (Voyager, Galileo)',
  three: 'three.js examples — MIT (d’après NASA)',
  eso: 'ESO / S. Brunier — CC BY 4.0 (panorama de la Voie lactée)',
  nasa: 'NASA/Goddard Space Flight Center Scientific Visualization Studio — Gaia DR2 : ESA/Gaia/DPAC (Deep Star Maps 2020)',
}

// Panorama de la Voie lactée : orientation et luminosité propres à chaque source (lues par Starfield).
//   southUp : carte en coordonnées galactiques retournée (sud en haut, longitude vers la droite)
//   gain    : luminosité de référence · warm : correction d'une dominante bleue
const NASA_SKY = { frame: 'galactic', southUp: false, gain: 0.45, warm: 0 }
const ESO_SKY = { frame: 'galactic', southUp: false, gain: 0.55, warm: 0 }
const SSS_SKY = { frame: 'galactic', southUp: true, gain: 2.5, warm: 1 }

// lo / hi : listes de sources candidates [url, crédit]. Si « hi » manque, il est dérivé de la meilleure source.
// alpha : conserver en PNG (canal alpha).
const MANIFEST = {
  sun: { lo: [[SSS + '2k_sun.jpg', 'sss']], hi: [[SSS + '8k_sun.jpg', 'sss']] },
  mercury: { lo: [[SSS + '2k_mercury.jpg', 'sss']], hi: [[SSS + '8k_mercury.jpg', 'sss']] },
  venus: { lo: [[SSS + '2k_venus_surface.jpg', 'sss']], hi: [[SSS + '8k_venus_surface.jpg', 'sss']] },
  venus_atmosphere: { lo: [[SSS + '2k_venus_atmosphere.jpg', 'sss']], hi: [[SSS + '4k_venus_atmosphere.jpg', 'sss']] },
  earth: { lo: [[SSS + '2k_earth_daymap.jpg', 'sss']], hi: [[SSS + '8k_earth_daymap.jpg', 'sss']] },
  earth_night: { lo: [[SSS + '2k_earth_nightmap.jpg', 'sss']], hi: [[SSS + '8k_earth_nightmap.jpg', 'sss']] },
  earth_clouds: { lo: [[SSS + '2k_earth_clouds.jpg', 'sss']], hi: [[SSS + '8k_earth_clouds.jpg', 'sss']] },
  earth_specular: { lo: [[THREE + 'earth_specular_2048.jpg', 'three']] },
  earth_normal: { lo: [[THREE + 'earth_normal_2048.jpg', 'three']] },
  moon: { lo: [[SSS + '2k_moon.jpg', 'sss']], hi: [[SSS + '8k_moon.jpg', 'sss'], [ALB + 'moon/moon_8k_color_brim16.jpg', 'albers']] },
  mars: { lo: [[SSS + '2k_mars.jpg', 'sss']], hi: [[SSS + '8k_mars.jpg', 'sss']] },
  jupiter: { lo: [[SSS + '2k_jupiter.jpg', 'sss']], hi: [[SSS + '8k_jupiter.jpg', 'sss'], [ALB + 'jupiter/jupiter/jupiter_rgb_cyl_www.jpg', 'albers']] },
  saturn: { lo: [[SSS + '2k_saturn.jpg', 'sss']], hi: [[SSS + '8k_saturn.jpg', 'sss']] },
  saturn_ring: { alpha: true, lo: [[SSS + '2k_saturn_ring_alpha.png', 'sss']], hi: [[SSS + '8k_saturn_ring_alpha.png', 'sss']] },
  uranus: { lo: [[SSS + '2k_uranus.jpg', 'sss']] },
  neptune: { lo: [[SSS + '2k_neptune.jpg', 'sss']] },
  // NASA/SVS en priorité : carte 8k calculée d'après Gaia DR2, sans les étoiles brillantes (dessinées à part) ;
  // l'EXR linéaire est converti en sRGB par nasa-milkyway.py. Repli : photographie ESO (S. Brunier, 6000 px),
  // débarrassée des planètes (clean-milkyway.py).
  milkyway: {
    hi: [
      ['https://svs.gsfc.nasa.gov/vis/a000000/a004800/a004851/milkyway_2020_8k_gal.exr', 'nasa', NASA_SKY, 'nasa-milkyway.py'],
      ['https://cdn.eso.org/images/large/eso0932a.jpg', 'eso', ESO_SKY, 'clean-milkyway.py'],
      [SSS + '8k_stars_milky_way.jpg', 'sss', SSS_SKY],
    ],
  },
  // Satellites
  io: { hi: [[ALB + 'jupiter/io/io_rgb_cyl.jpg', 'albers'], [BJJ + 'io/io.jpg', 'bjj']] },
  europa: { hi: [[ALB + 'jupiter/europa/europa_rgb_cyl_juno.png', 'albers'], [BJJ + 'europa/europa.jpg', 'bjj']] },
  ganymede: { hi: [[ALB + 'jupiter/ganymede/ganymede_4k.jpg', 'albers'], [BJJ + 'ganymede/ganymede.jpg', 'bjj']] },
  callisto: { hi: [[BJJ + 'callisto/callisto.jpg', 'bjj']] },
  mimas: { hi: [[ALB + 'saturn/mimas/mimas_rgb_cyl_www.jpg', 'albers']] },
  enceladus: { hi: [[ALB + 'saturn/enceladus/enceladus_rgb_cyl_www.jpg', 'albers']] },
  tethys: { hi: [[ALB + 'saturn/tethys/tethys_rgb_cyl_www.jpg', 'albers']] },
  dione: { hi: [[ALB + 'saturn/dione/dione_rgb_cyl_www.jpg', 'albers']] },
  rhea: { hi: [[ALB + 'saturn/rhea/rhea_rgb_cyl_www.jpg', 'albers']] },
  titan: { hi: [[ALB + 'saturn/titan/titan_rgb_cyl_www.jpg', 'albers']] },
  iapetus: { hi: [[ALB + 'saturn/iapetus/iapetus_rgb_cyl_www.jpg', 'albers']] },
  phoebe: { hi: [[ALB + 'saturn/phoebe/phoebe_rgb_cyl_www.jpg', 'albers']] },
  miranda: { hi: [[ALB + 'uranus/miranda/miranda_rgb_cyl_www.jpg', 'albers']] },
  ariel: { hi: [[ALB + 'uranus/ariel/ariel_rgb_cyl_www.jpg', 'albers']] },
  umbriel: { hi: [[ALB + 'uranus/umbriel/umbriel_rgb_cyl_www.jpg', 'albers']] },
  titania: { hi: [[ALB + 'uranus/titania/titania_rgb_cyl_www.jpg', 'albers']] },
  oberon: { hi: [[ALB + 'uranus/oberon/oberon_rgb_cyl_www.jpg', 'albers']] },
  triton: { hi: [[ALB + 'neptune/triton/triton_rgb_cyl_www.jpg', 'albers']] },
  pluto: { hi: [[ALB + 'pluto/pluto_rgb_cyl_www.jpg', 'albers'], [ALB + 'pluto/pluto_rgb_cyl_8k.png', 'albers']] },
  charon: { hi: [[ALB + 'pluto/charon/charon_rgb_cyl.jpg', 'albers']] },
  // Planètes naines et astéroïdes
  ceres: { hi: [[ALB + 'asteroids/ceres_rgb_cyl.png', 'albers'], [SSS + '4k_ceres_fictional.jpg', 'sssArt']] },
  vesta: { hi: [[ALB + 'asteroids/vesta.png', 'albers']] },
  eris: { lo: [[SSS + '2k_eris_fictional.jpg', 'sssArt']], hi: [[SSS + '4k_eris_fictional.jpg', 'sssArt']] },
  haumea: { lo: [[SSS + '2k_haumea_fictional.jpg', 'sssArt']], hi: [[SSS + '4k_haumea_fictional.jpg', 'sssArt']] },
  makemake: { lo: [[SSS + '2k_makemake_fictional.jpg', 'sssArt']], hi: [[SSS + '4k_makemake_fictional.jpg', 'sssArt']] },
}

/** cartes conservées en 8k : le ciel, la Terre, Mars (vues rapprochées des engins posés) */
const HI_8K = new Set(['milkyway', 'earth', 'earth_night', 'mars'])

async function download(url, { anyType = false } = {}) {
  const name = url.replace(/^https?:\/\//, '').replace(/[^\w.-]/g, '_')
  const file = path.join(CACHE, name)
  if (!REFRESH && fs.existsSync(file) && fs.statSync(file).size > 1000) return file
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'image/*,*/*;q=0.8' } })
  const type = res.headers.get('content-type') || ''
  if (!res.ok || (!anyType && !/image|octet-stream/.test(type))) throw new Error(`HTTP ${res.status} ${type}`)
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()))
  return file
}

function imageWidth(file) {
  const out = execFileSync('sips', ['-g', 'pixelWidth', file], { encoding: 'utf8' })
  return +(out.match(/pixelWidth: (\d+)/) || [])[1] || 0
}

// Convertit/redimensionne via sips (macOS). Le format de sortie est déduit de l'extension.
function convert(src, dst, maxWidth) {
  const w = imageWidth(src)
  const isPng = dst.endsWith('.png')
  const argsList = ['-s', 'format', isPng ? 'png' : 'jpeg']
  if (!isPng) argsList.push('-s', 'formatOptions', '88')
  if (w > maxWidth) argsList.push('--resampleWidth', String(maxWidth))
  execFileSync('sips', [...argsList, src, '--out', dst], { stdio: 'ignore' })
  return Math.min(w, maxWidth)
}

/**
 * Pré-traitement Python (ex. retrait des planètes du panorama). En cas d'échec, l'image brute est utilisée,
 * sauf pour un EXR (illisible tel quel) : la source suivante est alors essayée.
 */
function preprocess(file, script) {
  const exr = file.endsWith('.exr')
  const out = file.replace(/(\.\w+)$/, exr ? '.clean.png' : '.clean$1')
  if (!REFRESH && fs.existsSync(out)) return out
  try {
    execFileSync('python3', [path.join(ROOT, 'scripts', script), file, out], { stdio: 'inherit' })
    return out
  } catch (e) {
    if (exr) throw new Error(`pré-traitement ${script} impossible`)
    console.warn(`    pré-traitement ${script} indisponible (${e.message}) : image brute utilisée`)
    return file
  }
}

async function firstAvailable(candidates) {
  for (const [url, credit, sky, script] of candidates || []) {
    try {
      const raw = await download(url)
      return { file: script ? preprocess(raw, script) : raw, url, credit, sky }
    } catch (e) {
      console.warn(`    ✗ ${url} (${e.message})`)
    }
  }
  return null
}

const manifest = {}
for (const [id, spec] of Object.entries(MANIFEST)) {
  const ext = spec.alpha ? 'png' : 'jpg'
  const loPath = path.join(OUT, `${id}.${ext}`)
  const hiPath = path.join(OUT_HI, `${id}.${ext}`)
  const entry = { credits: [] }
  try {
    const hiSrc = await firstAvailable(spec.hi)
    const loSrc = (await firstAvailable(spec.lo)) || hiSrc
    if (!loSrc) {
      console.warn(`✗ ${id} : aucune source, rendu procédural`)
      continue
    }
    if (REFRESH || !fs.existsSync(loPath)) convert(loSrc.file, loPath, 2048)
    entry.lo = `textures/${id}.${ext}`
    entry.credits.push(CREDIT[loSrc.credit])
    if (hiSrc && imageWidth(hiSrc.file) > 2048) {
      if (REFRESH || !fs.existsSync(hiPath)) convert(hiSrc.file, hiPath, HI_8K.has(id) ? 8192 : 4096)
      entry.hi = `textures/hi/${id}.${ext}`
      entry.credits.push(CREDIT[hiSrc.credit])
    }
    entry.credits = [...new Set(entry.credits)]
    const sky = (hiSrc ?? loSrc).sky
    if (sky) entry.sky = sky
    manifest[id] = entry
    console.log(`✓ ${id}${entry.hi ? ' (+hi)' : ''}`)
  } catch (e) {
    console.warn(`✗ ${id} : ${e.message}`)
  }
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1))
// vignettes de démarrage (les cartes 2k sont chargées à l'approche des corps)
makeThumbs()

// --- Catalogue d'étoiles : [ra(rad), dec(rad), magV, tempK] + noms des plus brillantes
try {
  const raw = await download('https://raw.githubusercontent.com/brettonw/YaleBrightStarCatalog/master/bsc5-short.json', { anyType: true })
  const stars = JSON.parse(fs.readFileSync(raw, 'utf8'))
  const parseRA = (s) => {
    const m = s.match(/(\d+)h (\d+)m ([\d.]+)s/)
    return ((+m[1] + +m[2] / 60 + +m[3] / 3600) * 15 * Math.PI) / 180
  }
  const parseDec = (s) => {
    const m = s.match(/([+-])(\d+)° (\d+)′ (\d+)″/)
    const v = +m[2] + +m[3] / 60 + +m[4] / 3600
    return ((m[1] === '-' ? -v : v) * Math.PI) / 180
  }
  const data = []
  const names = []
  for (const s of stars) {
    if (!s.RA || !s.Dec || s.V == null) continue
    const row = [+parseRA(s.RA).toFixed(5), +parseDec(s.Dec).toFixed(5), +(+s.V).toFixed(2), +(s.K || 6000)]
    if (s.N && +s.V < 2.2) names.push([data.length, s.N])
    data.push(row)
  }
  fs.writeFileSync(path.join(ROOT, 'public/data/stars.json'), JSON.stringify({ stars: data, names }))
  console.log(`✓ étoiles : ${data.length}`)
  // figures des constellations, tracées entre ces étoiles
  writeConstellations(ROOT, stars)
} catch (e) {
  console.warn(`✗ étoiles : ${e.message}`)
}
// étoiles faibles (Hipparcos), sans les doublons du catalogue précédent
try {
  await writeFaintStars(ROOT, REFRESH)
} catch (e) {
  console.warn(`✗ étoiles faibles : ${e.message}`)
}
console.log('Terminé.')
