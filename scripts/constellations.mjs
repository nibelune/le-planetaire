#!/usr/bin/env node
// Figures des principales constellations, tracées entre étoiles du Yale Bright Star Catalog.
// Chaque figure est une liste de lignes brisées ; une étoile est désignée par sa lettre de Bayer (avec son
// exposant éventuel, « ζ¹ ») ou son numéro de Flamsteed, dans la constellation de la figure, ou dans une autre
// en précisant son abréviation (« α And » pour le coin de Pégase). Figures traditionnelles simplifiées.
// Sortie : public/data/constellations.json — [{ id, name, lines: [[[ra, dec], …]], label: [ra, dec] }] (radians).
// Usage : node scripts/constellations.mjs   (appelé aussi par fetch-assets.mjs)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const FIGURES = [
  // hémisphère nord
  { id: 'UMa', fr: 'Grande Ourse', en: 'Ursa Major', lines: [['η', 'ζ', 'ε', 'δ', 'α', 'β', 'γ', 'δ']] },
  { id: 'UMi', fr: 'Petite Ourse', en: 'Ursa Minor', lines: [['α', 'δ', 'ε', 'ζ', 'β', 'γ', 'η', 'ζ']] },
  { id: 'Cas', fr: 'Cassiopée', en: 'Cassiopeia', lines: [['ε', 'δ', 'γ', 'α', 'β']] },
  { id: 'Cep', fr: 'Céphée', en: 'Cepheus', lines: [['α', 'β', 'γ', 'ι', 'ζ', 'α'], ['ζ', 'δ']] },
  { id: 'Dra', fr: 'Dragon', en: 'Draco', lines: [['γ', 'β', 'ν', 'ξ', 'γ'], ['ξ', 'δ', 'ζ', 'η', 'θ', 'ι', 'α', 'κ', 'λ'], ['δ', 'ε']] },
  { id: 'Her', fr: 'Hercule', en: 'Hercules', lines: [['ζ', 'η', 'π', 'ε', 'ζ'], ['ζ', 'β', 'γ'], ['ε', 'δ', 'α'], ['π', 'θ', 'ι']] },
  { id: 'CrB', fr: 'Couronne boréale', en: 'Corona Borealis', lines: [['θ', 'β', 'α', 'γ', 'δ', 'ε', 'ι']] },
  { id: 'Boo', fr: 'Bouvier', en: 'Boötes', lines: [['α', 'ε', 'δ', 'β', 'γ', 'ρ', 'α'], ['α', 'η']] },
  { id: 'Lyr', fr: 'Lyre', en: 'Lyra', lines: [['α', 'ζ¹', 'β', 'γ', 'δ²', 'ζ¹']] },
  { id: 'Cyg', fr: 'Cygne', en: 'Cygnus', lines: [['α', 'γ', 'η', 'β'], ['δ', 'γ', 'ε', 'ζ']] },
  { id: 'Aql', fr: 'Aigle', en: 'Aquila', lines: [['γ', 'α', 'β'], ['α', 'δ', 'λ'], ['ζ', 'δ', 'θ']] },
  { id: 'Del', fr: 'Dauphin', en: 'Delphinus', lines: [['ε', 'β', 'δ', 'γ', 'α', 'β']] },
  { id: 'Peg', fr: 'Pégase', en: 'Pegasus', lines: [['α', 'β', 'α And', 'γ', 'α'], ['α', 'ζ', 'θ', 'ε'], ['β', 'η']] },
  { id: 'And', fr: 'Andromède', en: 'Andromeda', lines: [['α', 'δ', 'β', 'γ¹'], ['β', 'μ', 'ν']] },
  { id: 'Per', fr: 'Persée', en: 'Perseus', lines: [['η', 'γ', 'α', 'δ', 'ε', 'ζ'], ['α', 'κ', 'β', 'ρ']] },
  { id: 'Aur', fr: 'Cocher', en: 'Auriga', lines: [['α', 'β', 'θ', 'β Tau', 'ι', 'α']] },
  // zodiaque
  { id: 'Ari', fr: 'Bélier', en: 'Aries', lines: [['α', 'β', 'γ²']] },
  { id: 'Tau', fr: 'Taureau', en: 'Taurus', lines: [['ζ', 'α', 'θ²', 'γ', 'δ¹', 'ε', 'β']] },
  { id: 'Gem', fr: 'Gémeaux', en: 'Gemini', lines: [['α', 'τ', 'ε', 'μ', 'η'], ['β', 'κ', 'δ', 'ζ', 'γ']] },
  { id: 'Cnc', fr: 'Cancer', en: 'Cancer', lines: [['ι', 'γ', 'δ', 'β'], ['δ', 'α']] },
  { id: 'Leo', fr: 'Lion', en: 'Leo', lines: [['α', 'η', 'γ¹', 'ζ', 'μ', 'ε'], ['γ¹', 'δ', 'β', 'θ', 'α'], ['δ', 'θ']] },
  { id: 'Vir', fr: 'Vierge', en: 'Virgo', lines: [['ε', 'δ', 'γ', 'η', 'β'], ['γ', 'θ', 'α', 'ζ', 'δ']] },
  { id: 'Lib', fr: 'Balance', en: 'Libra', lines: [['σ', 'α²', 'β', 'γ', 'υ'], ['α²', 'γ']] },
  { id: 'Sco', fr: 'Scorpion', en: 'Scorpius', lines: [['β¹', 'δ', 'π'], ['δ', 'σ', 'α', 'τ', 'ε', 'μ¹', 'ζ²', 'η', 'θ', 'ι¹', 'κ', 'λ', 'υ']] },
  { id: 'Sgr', fr: 'Sagittaire', en: 'Sagittarius', lines: [['ε', 'γ²', 'δ', 'λ', 'φ', 'σ', 'τ', 'ζ', 'ε', 'δ', 'φ', 'ζ']] },
  { id: 'Cap', fr: 'Capricorne', en: 'Capricornus', lines: [['α²', 'β', 'ψ', 'ω', 'ζ', 'δ', 'γ', 'ι', 'θ', 'α²']] },
  { id: 'Aqr', fr: 'Verseau', en: 'Aquarius', lines: [['ε', 'β', 'α', 'γ', 'ζ', 'η'], ['ζ', 'π'], ['α', 'θ', 'λ', 'δ']] },
  // hémisphère sud et équateur
  { id: 'Ori', fr: 'Orion', en: 'Orion', lines: [['λ', 'α', 'ζ', 'ε', 'δ', 'γ', 'λ'], ['ζ', 'κ'], ['δ', 'β']] },
  { id: 'CMa', fr: 'Grand Chien', en: 'Canis Major', lines: [['β', 'α', 'ο²', 'δ', 'η'], ['δ', 'ε']] },
  { id: 'CMi', fr: 'Petit Chien', en: 'Canis Minor', lines: [['α', 'β']] },
  { id: 'Crv', fr: 'Corbeau', en: 'Corvus', lines: [['γ', 'δ', 'β', 'ε', 'γ'], ['ε', 'α']] },
  { id: 'Oph', fr: 'Ophiuchus', en: 'Ophiuchus', lines: [['α', 'κ', 'δ', 'ε', 'ζ', 'η', 'ν', 'β', 'α'], ['η', 'θ']] },
  { id: 'Cen', fr: 'Centaure', en: 'Centaurus', lines: [['α', 'β', 'ε', 'ζ', 'η'], ['ε', 'γ', 'δ']] },
  { id: 'Cru', fr: 'Croix du Sud', en: 'Crux', lines: [['α', 'γ'], ['β', 'δ']] },
]

const parseRA = (s) => {
  const m = s.match(/(\d+)h (\d+)m ([\d.]+)s/)
  return ((+m[1] + +m[2] / 60 + +m[3] / 3600) * 15 * Math.PI) / 180
}
const parseDec = (s) => {
  const m = s.match(/([+-])(\d+)° (\d+)′ (\d+)″/)
  const v = +m[2] + +m[3] / 60 + +m[4] / 3600
  return ((m[1] === '-' ? -v : v) * Math.PI) / 180
}

/** Construit les figures à partir des étoiles brutes du BSC ; retourne aussi les désignations introuvables. */
export function buildConstellations(stars) {
  // index : « α Ori », « ζ¹ Lyr », « 41 Ari » ; une lettre sans exposant désigne aussi la plus brillante
  // des étoiles qui la portent (« γ And » → γ¹ And)
  const index = new Map()
  const add = (key, s) => {
    const prev = index.get(key)
    if (!prev || +s.V < +prev.V) index.set(key, s)
  }
  for (const s of stars) {
    if (!s.C || !s.RA || !s.Dec) continue
    if (s.B) {
      add(`${s.B} ${s.C}`, s)
      add(`${s.B.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/u, '')} ${s.C}`, s)
    }
    if (s.F) add(`${s.F} ${s.C}`, s)
  }
  const out = []
  const missing = []
  for (const f of FIGURES) {
    const used = new Map()
    const lines = []
    for (const line of f.lines) {
      const pts = []
      for (const d of line) {
        const key = d.includes(' ') ? d : `${d} ${f.id}`
        const s = index.get(key)
        if (!s) {
          missing.push(key)
          continue
        }
        const p = [+parseRA(s.RA).toFixed(5), +parseDec(s.Dec).toFixed(5)]
        pts.push(p)
        used.set(key, p)
      }
      if (pts.length > 1) lines.push(pts)
    }
    // étiquette : direction moyenne des étoiles de la figure
    let x = 0
    let y = 0
    let z = 0
    for (const [ra, dec] of used.values()) {
      x += Math.cos(dec) * Math.cos(ra)
      y += Math.cos(dec) * Math.sin(ra)
      z += Math.sin(dec)
    }
    const r = Math.hypot(x, y, z) || 1
    const label = [+(((Math.atan2(y, x) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)).toFixed(5), +Math.asin(z / r).toFixed(5)]
    out.push({ id: f.id, name: { fr: f.fr, en: f.en }, lines, label })
  }
  return { figures: out, missing }
}

/** Écrit public/data/constellations.json à partir du BSC en cache. */
export function writeConstellations(root, stars) {
  const { figures, missing } = buildConstellations(stars)
  fs.writeFileSync(path.join(root, 'public/data/constellations.json'), JSON.stringify(figures))
  const segs = figures.reduce((n, f) => n + f.lines.reduce((m, l) => m + l.length - 1, 0), 0)
  console.log(`✓ constellations : ${figures.length} figures, ${segs} segments${missing.length ? ` — introuvables : ${missing.join(', ')}` : ''}`)
  return missing
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const raw = path.join(root, '.cache/raw/raw.githubusercontent.com_brettonw_YaleBrightStarCatalog_master_bsc5-short.json')
  const missing = writeConstellations(root, JSON.parse(fs.readFileSync(raw, 'utf8')))
  if (missing.length) process.exitCode = 1
}
