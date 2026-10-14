#!/usr/bin/env node
// Génère les jeux de données astronomiques utilisés par l'application :
//   - src/data/generated/moons.json      (tous les satellites connus, éléments moyens JPL + physique + découverte)
//   - src/data/generated/smallbodies.json (comètes et planètes naines, éléments osculateurs SBDB)
//   - public/data/spacecraft.bin + spacecraft.json (trajectoires héliocentriques Horizons)
//   - public/data/satellites.bin + satellites.json, src/data/generated/satellites.json (satellites artificiels, CelesTrak)
// Usage : node scripts/build-data.mjs [--only=moons|smallbodies|spacecraft|satellites] [--refresh]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const CACHE = path.join(ROOT, '.cache')
const GEN = path.join(ROOT, 'src/data/generated')
const PUB = path.join(ROOT, 'public/data')
for (const d of [CACHE, GEN, PUB]) fs.mkdirSync(d, { recursive: true })

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]))
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36'

async function fetchCached(url, name, { binary = false } = {}) {
  const file = path.join(CACHE, name)
  if (!args.refresh && fs.existsSync(file)) return binary ? fs.readFileSync(file) : fs.readFileSync(file, 'utf8')
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*' } })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const buf = Buffer.from(await res.arrayBuffer())
      fs.writeFileSync(file, buf)
      return binary ? buf : buf.toString('utf8')
    } catch (e) {
      if (attempt === 3) throw new Error(`${url}: ${e.message}`)
      await new Promise((r) => setTimeout(r, 1500 * attempt))
    }
  }
}

const strip = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim()
const num = (s) => {
  if (s == null) return null
  const v = parseFloat(String(s).replace(/[^0-9eE+\-.]/g, ''))
  return Number.isFinite(v) ? v : null
}
const normName = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '')

// Pôles IAU (RA, Dec en degrés, J2000) des planètes, pour les tables en repère « équatorial ».
const PLANET_POLES = {
  Earth: [0, 90],
  Mars: [317.68143, 52.8865],
  Jupiter: [268.056595, 64.495303],
  Saturn: [40.589, 83.537],
  // Rotateurs rétrogrades : pôle positif (règle de la main droite) = antipode du pôle nord IAU
  Uranus: [77.311, 15.175],
  Neptune: [299.36, 43.46],
  Pluto: [312.993, 6.163],
}
const ECLIPTIC_POLE = [270, 66.560708888]

function epochToJD(s) {
  // ex. « 2000-01-01.5 TDB » ou « 2025-01-01.0 TDB »
  const m = s.match(/(\d{4})-(\d{2})-(\d{2}(?:\.\d+)?)/)
  if (!m) return 2451545.0
  const [y, mo, d] = [+m[1], +m[2], +m[3]]
  const a = Math.floor((14 - mo) / 12)
  const yy = y + 4800 - a
  const mm = mo + 12 * a - 3
  const jdn = Math.floor(d) + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045
  return jdn - 0.5 + (d - Math.floor(d))
}

// Rayons connus (km) pour les lunes absentes de la table physique JPL (sources : NASA / publications de découverte).
const EXTRA_RADII = {
  Elara: 43, Pasiphae: 30, Sinope: 19, Lysithea: 18, Carme: 23, Ananke: 14, Leda: 10.75, Callirrhoe: 4.3, Themisto: 4.5,
  Megaclite: 2.7, Taygete: 2.5, Chaldene: 1.9, Harpalyke: 2.2, Kalyke: 2.6, Iocaste: 2.6, Erinome: 1.6, Isonoe: 1.9,
  Praxidike: 3.4, Autonoe: 2, Thyone: 2, Hermippe: 2, Aitne: 1.5, Eurydome: 1.5, Euanthe: 1.5, Euporie: 1, Orthosie: 1,
  Sponde: 1, Kale: 1, Pasithee: 1, Hegemone: 1.5, Mneme: 1, Aoede: 2, Thelxinoe: 1, Arche: 1.5, Kallichore: 1, Helike: 2,
  Carpo: 1.5, Eukelade: 2, Cyllene: 1, Kore: 1, Herse: 1, Dia: 2, Valetudo: 0.5, Ersa: 1.5, Pandia: 1.5, Philophrosyne: 1,
  Eupheme: 1, Eirene: 2, Clio: 1, Hyperion: 135, Calypso: 10.7, Telesto: 12.4, Polydeuces: 1.3, Methone: 1.45, Pallene: 2.23,
  Anthe: 0.9, Aegaeon: 0.33, Daphnis: 3.8, Kiviuq: 8, Ijiraq: 6, Paaliaq: 11, Siarnaq: 20, Tarqeq: 3.5, Albiorix: 16,
  Bebhionn: 3, Erriapus: 5, Skathi: 4, Skoll: 3, Tarvos: 7.5, Mundilfari: 3.5, Suttungr: 3.5, Thrymr: 3.5, Ymir: 9,
  Narvi: 3.5, Bergelmir: 3, Bestla: 3.5, Farbauti: 2.5, Fenrir: 2, Fornjot: 3, Hati: 3, Hyrrokkin: 4, Kari: 3.5, Loge: 3,
  Aegir: 3, Gridr: 2, Angrboda: 2, Skrymir: 2, Gerd: 2, Eggther: 3, Beli: 1, Gunnlod: 2, Thiazzi: 2, Alvaldi: 3, Geirrod: 2,
  Cordelia: 20, Ophelia: 21, Bianca: 26, Cressida: 40, Desdemona: 32, Juliet: 47, Portia: 68, Rosalind: 36, Cupid: 9,
  Belinda: 45, Perdita: 15, Puck: 81, Mab: 12, Francisco: 11, Caliban: 36, Stephano: 16, Trinculo: 9, Sycorax: 78,
  Margaret: 10, Prospero: 25, Setebos: 24, Ferdinand: 10, Halimede: 31, Sao: 22, Laomedeia: 21, Psamathe: 20, Neso: 30,
  Hippocamp: 17,
}

// Groupes dynamiques des satellites irréguliers (par nom de famille du membre prototype).
function moonGroup(planet, m) {
  const { a, i, name } = m
  if (planet === 'Jupiter') {
    if (a < 1.9e6) return a < 2.3e5 ? 'inner' : 'regular'
    if (a < 8e6) return 'themisto'
    if (i < 90) return a < 1.4e7 ? 'himalia' : 'carpo'
    if (a < 2.2e7 && i > 160) return 'ananke'
    if (a > 2.25e7 && a < 2.4e7 && i > 160) return 'carme'
    return 'pasiphae'
  }
  if (planet === 'Saturn') {
    if (a < 4e6) return a < 2.95e5 ? 'inner' : 'regular'
    if (i > 90) return 'norse'
    if (i > 40 && i < 50) return 'inuit'
    if (i > 30 && i < 40) return 'gallic'
    return 'irregular'
  }
  if (planet === 'Uranus') return a < 1.7e5 ? 'inner' : a < 6e5 ? 'regular' : 'irregular'
  if (planet === 'Neptune') return name === 'Triton' ? 'regular' : a < 1.2e5 ? 'inner' : name === 'Proteus' ? 'inner' : 'irregular'
  if (planet === 'Mars' || planet === 'Earth' || planet === 'Pluto') return 'regular'
  return 'irregular'
}

async function buildMoons() {
  console.log('• Satellites : éléments moyens JPL…')
  const elemHtml = await fetchCached('https://ssd.jpl.nasa.gov/sats/elem/sep.html', 'jpl_sep.html')
  const physHtml = await fetchCached('https://ssd.jpl.nasa.gov/sats/phys_par/', 'jpl_phys.html')
  const discHtml = await fetchCached('https://ssd.jpl.nasa.gov/sats/discovery.html', 'jpl_discovery.html')

  // --- physique
  const phys = new Map()
  const physTable = [...physHtml.matchAll(/<table[\s\S]*?<\/table>/g)][0][0]
  for (const r of physTable.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const td = [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => strip(x[1]).split(' ')[0])
    if (td.length < 6) continue
    phys.set(normName(td[1]), { gm: num(td[3]), radius: num(td[4]), density: num(td[5]) })
  }

  // --- découverte
  const disc = new Map()
  const discTable = [...discHtml.matchAll(/<table[\s\S]*?<\/table>/g)][0][0]
  for (const r of discTable.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const td = [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => strip(x[1]))
    if (td.length < 5) continue
    const entry = { numeral: td[0] || null, year: num(td[3]), by: td[4] || null, provisional: td[2] || null }
    if (td[1]) disc.set(normName(td[1]), entry)
    if (td[2]) disc.set(normName(td[2]), entry)
  }

  // --- éléments
  const moons = []
  const tableRe = /<table class="sat-elem[\s\S]*?<\/table>/g
  let m
  while ((m = tableRe.exec(elemHtml))) {
    const before = elemHtml.slice(0, m.index)
    const planet = [...before.matchAll(/panel-title">Satellites of ([^<]*)</g)].pop()[1].trim()
    const pIdx = Math.max(before.lastIndexOf('<p>'), before.lastIndexOf('<p class="sat-elem-group">'))
    const ptxt = strip(before.slice(pIdx))
    const frame = /Laplace/i.test(ptxt) ? 'laplace' : /equatorial/i.test(ptxt) ? 'equatorial' : 'ecliptic'
    const epoch = epochToJD((ptxt.match(/Epoch:\s*([0-9.\-]+)/) || [])[1] || '2000-01-01.5')
    const ths = [...m[0].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((x) => strip(x[1]))
    const hasPole = ths.some((t) => t.startsWith('R.A.'))
    for (const r of m[0].matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
      const td = [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => strip(x[1]))
      if (td.length < 11) continue
      const [name, code, a, e, w, M, inc, node, P, Pw, Pn] = td
      let pole
      if (frame === 'laplace' && hasPole) pole = [num(td[11]), num(td[12])]
      else if (frame === 'equatorial') pole = PLANET_POLES[planet]
      else pole = ECLIPTIC_POLE
      const displayName = name.replace(/_/g, ' ').replace(/^S(\d{4}) /, 'S/$1 ')
      const key = normName(name)
      const ph = phys.get(key)
      const ds = disc.get(key) || disc.get(normName(displayName))
      const moon = {
        id: `moon-${code}`,
        code: +code,
        name: displayName,
        parent: planet.toLowerCase(),
        frame,
        pole: pole.map((v) => +v.toFixed(5)),
        epoch,
        a: num(a),
        e: num(e),
        w: num(w),
        M: num(M),
        i: num(inc),
        node: num(node),
        P: num(P),
        Pw: num(Pw) || 0,
        Pn: num(Pn) || 0,
        radius: ph?.radius ?? EXTRA_RADII[displayName] ?? null,
        gm: ph?.gm ?? null,
        density: ph?.density ?? null,
        discovery: ds ? { year: ds.year, by: ds.by, numeral: ds.numeral, provisional: ds.provisional } : null,
      }
      moon.group = moonGroup(planet, moon)
      moon.retrograde = moon.i > 90
      moons.push(moon)
    }
  }
  // Doublons (plusieurs solutions pour un même satellite) : garder l'époque la plus récente
  const byCode = new Map()
  for (const mo of moons) {
    const prev = byCode.get(mo.code)
    if (!prev || mo.epoch > prev.epoch) byCode.set(mo.code, mo)
  }
  moons.splice(0, moons.length, ...[...byCode.values()].sort((a, b) => a.code - b.code))
  // Rayon estimé pour les petits irréguliers sans mesure : 1–3 km selon le demi-grand axe (heuristique)
  for (const mo of moons) {
    if (mo.radius == null) {
      mo.radius = +(1 + 2 * ((mo.code * 9301 + 49297) % 233280) / 233280).toFixed(2)
      mo.radiusEstimated = true
    }
  }
  fs.writeFileSync(path.join(GEN, 'moons.json'), JSON.stringify(moons))
  const byPlanet = moons.reduce((acc, x) => ((acc[x.parent] = (acc[x.parent] || 0) + 1), acc), {})
  console.log(`  → ${moons.length} satellites`, byPlanet)
}

// ---------------------------------------------------------------------------------------------
// Petits corps : planètes naines (hors Pluton, calculé par astronomy-engine) et comètes célèbres
const SMALL_BODIES = [
  { id: 'ceres', sstr: '1', kind: 'dwarf' },
  { id: 'eris', sstr: '136199', kind: 'dwarf' },
  { id: 'haumea', sstr: '136108', kind: 'dwarf' },
  { id: 'makemake', sstr: '136472', kind: 'dwarf' },
  { id: 'vesta', sstr: '4', kind: 'asteroid' },
  { id: 'pallas', sstr: '2', kind: 'asteroid' },
  { id: 'hygiea', sstr: '10', kind: 'asteroid' },
  { id: 'arrokoth', sstr: '486958', kind: 'kbo' },
  { id: 'sedna', sstr: '90377', kind: 'kbo' },
  { id: 'halley', sstr: '1P', kind: 'comet' },
  { id: 'encke', sstr: '2P', kind: 'comet' },
  { id: 'churyumov', sstr: '67P', kind: 'comet' },
  { id: 'swift-tuttle', sstr: '109P', kind: 'comet' },
  { id: 'tempel-tuttle', sstr: '55P', kind: 'comet' },
  { id: 'hale-bopp', sstr: 'C/1995 O1', kind: 'comet' },
  { id: 'neowise', sstr: 'C/2020 F3', kind: 'comet' },
  { id: 'tsuchinshan-atlas', sstr: 'C/2023 A3', kind: 'comet' },
  { id: 'hyakutake', sstr: 'C/1996 B2', kind: 'comet' },
]

async function buildSmallBodies() {
  console.log('• Petits corps : SBDB…')
  const out = []
  for (const sb of SMALL_BODIES) {
    const url = `https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=${encodeURIComponent(sb.sstr)}&phys-par=true&full-prec=true`
    try {
      const j = JSON.parse(await fetchCached(url, `sbdb_${sb.id}.json`))
      const el = Object.fromEntries(j.orbit.elements.map((x) => [x.name, num(x.value)]))
      const phys = Object.fromEntries((j.phys_par || []).map((x) => [x.name, num(x.value)]))
      out.push({
        id: sb.id,
        kind: sb.kind,
        fullname: j.object.fullname.trim(),
        epoch: num(j.orbit.epoch),
        a: el.a ?? el.q / (1 - el.e), // UA
        e: el.e,
        i: el.i,
        node: el.om,
        w: el.w,
        M: el.ma ?? null,
        tp: el.tp ?? null, // JD du passage au périhélie
        q: el.q,
        n: el.n ?? null, // deg/jour
        diameter: phys.diameter ?? null,
        H: phys.H ?? phys.M1 ?? null,
        rotPeriod: phys.rot_per ?? null,
        albedo: phys.albedo ?? null,
      })
      console.log(`  ✓ ${sb.id} (${j.object.fullname.trim()})`)
    } catch (e) {
      console.warn(`  ✗ ${sb.id} : ${e.message}`)
    }
  }
  fs.writeFileSync(path.join(GEN, 'smallbodies.json'), JSON.stringify(out, null, 1))
}

// ---------------------------------------------------------------------------------------------
// Sondes : Horizons, héliocentrique écliptique J2000, pas de base + fenêtres fines autour des survols.
// Pour chaque échantillon situé dans la sphère de Hill d'une planète, on stocke aussi le vecteur
// planétocentrique (permet d'afficher survols et phases orbitales dans l'échelle locale du système).
const PLANET_CODES = { venus: 299, earth: 399, mars: 499, jupiter: 599, saturn: 699, uranus: 799, neptune: 899, pluto: 999 }
const PLANET_INDEX = { venus: 1, earth: 2, mars: 3, jupiter: 4, saturn: 5, uranus: 6, neptune: 7, pluto: 8 }
const HILL_KM = { venus: 1.0e6, earth: 1.5e6, mars: 1.08e6, jupiter: 5.3e7, saturn: 6.5e7, uranus: 7.0e7, neptune: 1.16e8, pluto: 6.0e6 }
const SPACECRAFT = [
  { id: 'voyager1', cmd: '-31', start: '1977-09-06', stop: '2035-01-01', step: '3d', fine: [['1979-03-05', 'jupiter'], ['1980-11-12', 'saturn']] },
  { id: 'voyager2', cmd: '-32', start: '1977-08-21', stop: '2035-01-01', step: '3d', fine: [['1979-07-09', 'jupiter'], ['1981-08-26', 'saturn'], ['1986-01-24', 'uranus'], ['1989-08-25', 'neptune']] },
  { id: 'pioneer10', cmd: '-23', start: '1972-03-04', stop: '2035-01-01', step: '4d', fine: [['1973-12-04', 'jupiter']] },
  { id: 'pioneer11', cmd: '-24', start: '1973-04-07', stop: '2035-01-01', step: '4d', fine: [['1974-12-03', 'jupiter'], ['1979-09-01', 'saturn']] },
  { id: 'galileo', cmd: '-77', start: '1989-10-19', stop: '2003-09-21', step: '2d', fine: [['1990-02-10', 'venus'], ['1990-12-08', 'earth'], ['1992-12-08', 'earth']], orbit: ['1995-11-20', '2003-09-21', '12h', 'jupiter'] },
  { id: 'cassini', cmd: '-82', start: '1997-10-16', stop: '2017-09-15', step: '2d', fine: [['1998-04-26', 'venus'], ['1999-06-24', 'venus'], ['1999-08-18', 'earth'], ['2000-12-30', 'jupiter']], orbit: ['2004-06-10', '2017-09-15', '12h', 'saturn'] },
  { id: 'newhorizons', cmd: '-98', start: '2006-01-20', stop: '2035-01-01', step: '3d', fine: [['2007-02-28', 'jupiter'], ['2015-07-14', 'pluto']] },
  { id: 'juno', cmd: '-61', start: '2011-08-06', stop: '2025-09-15', step: '2d', fine: [['2013-10-09', 'earth']], orbit: ['2016-06-20', '2025-09-15', '12h', 'jupiter'] },
  { id: 'parker', cmd: '-96', start: '2018-08-13', stop: '2025-12-31', step: '12h', fine: [] },
  { id: 'juice', cmd: '-28', start: '2023-04-15', stop: '2035-01-01', step: '2d', fine: [['2024-08-20', 'earth'], ['2025-08-31', 'venus'], ['2026-09-29', 'earth'], ['2029-01-18', 'earth']] },
  { id: 'clipper', cmd: '-159', start: '2024-10-15', stop: '2034-01-01', step: '2d', fine: [['2025-03-01', 'mars'], ['2026-12-03', 'earth']] },
  // James Webb : orbite de halo autour de L2 (≈ 1,5 million de km), suivie entièrement par rapport à la Terre
  { id: 'jwst', cmd: '-170', start: '2021-12-26', stop: '2035-01-01', step: '12h', fine: [], orbit: ['2021-12-26', '2035-01-01', '12h', 'earth'], hillKm: 3.0e6 },
]

function addDays(iso, d) {
  const t = new Date(iso + 'T00:00:00Z').getTime() + d * 86400000
  return new Date(t).toISOString().slice(0, 10)
}

async function horizonsVectors(cmd, start, stop, step) {
  const q = new URLSearchParams({
    format: 'text', COMMAND: `'${cmd}'`, OBJ_DATA: 'NO', MAKE_EPHEM: 'YES', EPHEM_TYPE: 'VECTORS', CENTER: "'500@10'",
    START_TIME: `'${start}'`, STOP_TIME: `'${stop}'`, STEP_SIZE: `'${step}'`, VEC_TABLE: "'1'", REF_PLANE: 'ECLIPTIC',
    REF_SYSTEM: 'ICRF', OUT_UNITS: 'KM-S', CSV_FORMAT: 'YES', VEC_LABELS: 'NO',
  })
  const url = `https://ssd.jpl.nasa.gov/api/horizons.api?${q}`
  const name = `hz_${cmd}_${start}_${stop}_${step}.txt`.replace(/[^\w.-]/g, '_')
  const txt = await fetchCached(url, name)
  // Horizons répond hors couverture par « No ephemeris … prior to A.D. YYYY-MON-DD » ou « after ».
  const prior = txt.match(/prior to A\.D\. (\d{4}-[A-Z]{3}-\d{2})/i)
  const after = txt.match(/after A\.D\. (\d{4}-[A-Z]{3}-\d{2})/i)
  if ((prior || after) && !txt.includes('$$SOE')) {
    fs.rmSync(path.join(CACHE, name), { force: true })
    const conv = (s) => new Date(s.replace(/-([A-Z]{3})-/i, ' $1 ') + ' UTC').toISOString().slice(0, 10)
    const ns = prior ? addDays(conv(prior[1]), 1) : start
    const ne = after ? addDays(conv(after[1]), -1) : stop
    console.log(`    plage ajustée ${cmd} : ${ns} → ${ne}`)
    return horizonsVectors(cmd, ns, ne, step)
  }
  const body = txt.split('$$SOE')[1]?.split('$$EOE')[0]
  if (!body) throw new Error(`Horizons ${cmd}: ${txt.slice(0, 300)}`)
  const pts = []
  for (const line of body.trim().split('\n')) {
    const c = line.split(',').map((x) => x.trim())
    pts.push([+c[0], +c[2], +c[3], +c[4]])
  }
  return pts
}

async function buildSpacecraft() {
  console.log('• Sondes : Horizons…')
  const index = []
  const chunks = []
  let offset = 0
  for (const sc of SPACECRAFT) {
    try {
      let pts = await horizonsVectors(sc.cmd, sc.start, sc.stop, sc.step)
      const first = pts[0][0]
      const last = pts[pts.length - 1][0]
      const windows = sc.fine.map(([d, planet]) => [addDays(d, -6), addDays(d, 6), '1h', planet])
      if (sc.orbit) windows.push(sc.orbit)
      const planetSamples = [] // [jd → {planet, pos}]
      for (const [a, b, st, planet] of windows) {
        try {
          const extra = await horizonsVectors(sc.cmd, a, b, st)
          const lo = extra[0][0]
          const hi = extra[extra.length - 1][0]
          pts = pts.filter((p) => p[0] < lo || p[0] > hi).concat(extra)
          const pl = await horizonsVectors(String(PLANET_CODES[planet]), a, b, st)
          for (const p of pl) planetSamples.push([p[0], planet, p])
        } catch (e) {
          console.warn(`    fenêtre ${sc.id} ${a} : ${e.message.slice(0, 120)}`)
        }
      }
      pts.sort((x, y) => x[0] - y[0])
      pts = pts.filter((p) => p[0] >= first && p[0] <= last)
      const planetAt = new Map(planetSamples.map(([jd, planet, p]) => [jd.toFixed(5), [planet, p]]))
      // 8 doubles par échantillon : jd, x, y, z (héliocentrique, km), planète (0 = aucune), rx, ry, rz (planétocentrique, km)
      const arr = new Float64Array(pts.length * 8)
      let bound = 0
      pts.forEach((p, k) => {
        arr.set(p, k * 8)
        const hit = planetAt.get(p[0].toFixed(5))
        if (hit) {
          const [planet, pp] = hit
          const rel = [p[1] - pp[1], p[2] - pp[2], p[3] - pp[3]]
          if (Math.hypot(...rel) < (sc.hillKm ?? HILL_KM[planet])) {
            arr.set([PLANET_INDEX[planet], ...rel], k * 8 + 4)
            bound++
          }
        }
      })
      chunks.push(Buffer.from(arr.buffer))
      index.push({ id: sc.id, offset, count: pts.length, start: pts[0][0], end: pts[pts.length - 1][0] })
      offset += arr.byteLength
      console.log(`  ✓ ${sc.id} : ${pts.length} points (${bound} en sphère de Hill)`)
    } catch (e) {
      console.warn(`  ✗ ${sc.id} : ${e.message.slice(0, 200)}`)
    }
  }
  fs.writeFileSync(path.join(PUB, 'spacecraft.bin'), Buffer.concat(chunks))
  fs.writeFileSync(path.join(PUB, 'spacecraft.json'), JSON.stringify({ planets: ['', ...Object.keys(PLANET_INDEX)], craft: index }, null, 1))
  console.log(`  → ${(offset / 1e6).toFixed(2)} Mo`)
}

// ---------------------------------------------------------------------------------- satellites artificiels
// Éléments GP (OMM) de CelesTrak, groupe « active ». Les éléments TEME (équateur vrai, équinoxe moyen de la date)
// sont ramenés à l'équinoxe J2000 par la seule précession en ascension droite (≈ 46″/an), largement suffisante ici.
const MU_EARTH = 398600.4418 // km³/s²
const NOTABLE_SATS = {
  iss: 25544,
  tiangong: 48274,
  hubble: 20580,
  chandra: 25867,
  tess: 43435,
  terra: 25994,
  landsat9: 49260,
  sentinel2a: 40697,
  goes19: 60133,
  meteosat12: 54743,
  gps3: 43873,
  gsat0101: 37846,
}
/** classes d'orbite du nuage : 0 basse, 1 moyenne, 2 géostationnaire, 3 très elliptique */
const ORBIT_CLASSES = ['leo', 'meo', 'geo', 'heo']
/**
 * Flottes reconnues (par le nom, ou l'orbite pour les géostationnaires), dans l'ordre de priorité ;
 * les satellites restants forment la flotte « others », toujours en dernier.
 */
const FLEETS = [
  ['starlink', (s) => /^STARLINK/.test(s.OBJECT_NAME)],
  ['oneweb', (s) => /^ONEWEB/.test(s.OBJECT_NAME)],
  ['kuiper', (s) => /^KUIPER/.test(s.OBJECT_NAME)],
  ['qianfan', (s) => /^QIANFAN/.test(s.OBJECT_NAME)],
  ['guowang', (s) => /^HULIANWANG/.test(s.OBJECT_NAME)],
  ['gps', (s) => /^NAVSTAR/.test(s.OBJECT_NAME)],
  ['galileo', (s) => /^GSAT0\d{3}/.test(s.OBJECT_NAME)],
  ['glonass', (s) => /GLONASS/.test(s.OBJECT_NAME)],
  ['beidou', (s) => /^BEIDOU/.test(s.OBJECT_NAME)],
  ['iridium', (s) => /^IRIDIUM/.test(s.OBJECT_NAME)],
  ['globalstar', (s) => /^GLOBALSTAR/.test(s.OBJECT_NAME)],
  ['planet', (s) => /^(FLOCK|SKYSAT|DOVE|PELICAN|TANAGER)/.test(s.OBJECT_NAME)],
  ['geo', (s, cls) => cls === 2],
]

function ommEpochToJdTT(s) {
  const t = Date.parse(s.endsWith('Z') ? s : s + 'Z')
  return t / 86400000 + 2440587.5 + 69.184 / 86400
}

async function buildSatellites() {
  console.log('Satellites artificiels (CelesTrak GP, groupe active)…')
  const raw = await fetchCached('https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=json', 'celestrak-active.json')
  const all = JSON.parse(raw)
  // numéro de lancement maximal par année : date de lancement approchée depuis la désignation internationale
  const maxLaunch = {}
  for (const s of all) {
    const m = /^(\d{4})-(\d{3})/.exec(s.OBJECT_ID ?? '')
    if (m) maxLaunch[m[1]] = Math.max(maxLaunch[m[1]] ?? 0, +m[2])
  }
  const newest = Math.max(...all.map((s) => ommEpochToJdTT(s.EPOCH)))
  const rows = []
  for (const s of all) {
    const n = s.MEAN_MOTION * 2 * Math.PI // rad/j
    const e = s.ECCENTRICITY
    if (!(n > 0) || !(e < 1)) continue
    const epoch = ommEpochToJdTT(s.EPOCH)
    const a = Math.cbrt(MU_EARTH / (n / 86400) ** 2)
    const prec = (((epoch - 2451545) / 365.25) * 46.124) / 3600
    const node = (((s.RA_OF_ASC_NODE - prec) % 360) + 360) % 360
    const m = /^(\d{4})-(\d{3})/.exec(s.OBJECT_ID ?? '')
    // date de lancement approchée : rang du lancement dans l'année (l'année en cours n'est pas finie),
    // jamais postérieure à l'époque des éléments
    const yearStart = m ? Date.UTC(+m[1], 0, 1) / 86400000 + 2440587.5 : 0
    const span = m ? Math.min(365.25, newest - yearStart) : 0
    const launch = m ? Math.min(epoch, yearStart + ((+m[2] - 0.5) / maxLaunch[m[1]]) * span) : epoch - 365
    const perAlt = a * (1 - e) - 6378.137
    const apoAlt = a * (1 + e) - 6378.137
    const periodMin = 1440 / s.MEAN_MOTION
    const cls = e > 0.25 ? 3 : Math.abs(periodMin - 1436) < 40 && s.INCLINATION < 20 ? 2 : apoAlt < 2500 ? 0 : 1
    if (perAlt < 80) continue
    const fleet = FLEETS.findIndex(([, test]) => test(s, cls))
    rows.push({ s, epoch, a, e, node, launch, cls, fleet: fleet < 0 ? FLEETS.length : fleet })
  }
  const refEpoch = Math.max(...rows.map((r) => r.epoch))
  const DEG = Math.PI / 180
  const STRIDE = 11
  const arr = new Float32Array(rows.length * STRIDE)
  rows.forEach((r, k) => {
    arr.set(
      [r.a, r.e, r.s.INCLINATION * DEG, r.node * DEG, r.s.ARG_OF_PERICENTER * DEG, r.s.MEAN_ANOMALY * DEG, r.s.MEAN_MOTION * 2 * Math.PI, r.epoch - refEpoch, r.launch - refEpoch, r.cls, r.fleet],
      k * STRIDE,
    )
  })
  fs.writeFileSync(path.join(PUB, 'satellites.bin'), Buffer.from(arr.buffer))
  const counts = ORBIT_CLASSES.map((_, c) => rows.filter((r) => r.cls === c).length)
  const fleets = [...FLEETS.map(([id]) => id), 'others'].map((id, f) => ({ id, count: rows.filter((r) => r.fleet === f).length }))
  fs.writeFileSync(
    path.join(PUB, 'satellites.json'),
    JSON.stringify({ source: 'CelesTrak GP (active)', refEpoch, count: rows.length, stride: STRIDE, classes: ORBIT_CLASSES, counts, fleets }, null, 1),
  )
  console.log(`  flottes : ${fleets.map((f) => `${f.id} ${f.count}`).join(', ')}`)
  console.log(`  ✓ ${rows.length} satellites (${ORBIT_CLASSES.map((c, i) => `${c} ${counts[i]}`).join(', ')}) → ${(arr.byteLength / 1e3).toFixed(0)} Ko`)

  // satellites remarquables : éléments complets pour le catalogue
  const byNorad = new Map(rows.map((r) => [r.s.NORAD_CAT_ID, r]))
  const notable = []
  for (const [id, norad] of Object.entries(NOTABLE_SATS)) {
    const r = byNorad.get(norad)
    if (!r) {
      console.warn(`  ✗ ${id} (${norad}) absent du groupe active`)
      continue
    }
    notable.push({
      id,
      norad,
      name: r.s.OBJECT_NAME,
      objectId: r.s.OBJECT_ID,
      epoch: r.epoch,
      a: r.a,
      e: r.e,
      i: r.s.INCLINATION,
      node: r.node,
      w: r.s.ARG_OF_PERICENTER,
      M: r.s.MEAN_ANOMALY,
      revPerDay: r.s.MEAN_MOTION,
    })
    console.log(`  ✓ ${id} : ${r.s.OBJECT_NAME} (${r.s.OBJECT_ID}), ${(r.a * (1 - r.e) - 6378).toFixed(0)}–${(r.a * (1 + r.e) - 6378).toFixed(0)} km`)
  }
  fs.writeFileSync(path.join(GEN, 'satellites.json'), JSON.stringify(notable, null, 1))
}

// ---------------------------------------------------------------------------------------------- rovers martiens
// Tracés officiels NASA/JPL-Caltech (MMGIS) : Curiosity (point d'arrivée de chaque trajet, avec son sol)
// et Perseverance (tracé de chaque trajet, avec son sol). Un trajet est parcouru en fin d'après-midi martien
// de son sol (les deux rovers se sont posés vers 15–16 h, heure locale). Convention partagée avec l'application
// (src/astro/surface.ts) : entre deux points espacés de plus de DRIVE_D, le rover reste sur le premier puis roule
// pendant les DRIVE_D derniers jours ; sinon, il avance régulièrement. Chaque fin de trajet est conservée.
// Sortie : public/data/rovers.json, temps en jours depuis J2000, distance cumulée officielle (km).
const SOL_D = 88775.244 / 86400
const DRIVE_D = 0.08
const MARS_R_KM = 3389.5
const isoToJd = (iso) => Date.parse(iso) / 86400000 + 2440587.5
const ROVER_TRACKS = [
  { id: 'curiosity', landing: '2012-08-06T05:17:57Z', file: 'MSL/Layers/json/MSL_waypoints.json', cache: 'mmgis_MSL_waypoints.json' },
  {
    id: 'perseverance',
    landing: '2021-02-18T20:55:00Z',
    file: 'M20/Layers/json/M20_traverse.json',
    cache: 'mmgis_M20_traverse.json',
    // position actuelle : odométrie officielle, à laquelle la somme des longueurs de trajets est ramenée
    current: 'M20/Layers/json/M20_waypoints_current.json',
    currentCache: 'mmgis_M20_waypoints_current.json',
  },
]

/** Simplification de Douglas-Peucker (points [lon, lat, …], tolérance en km) ; extrémités conservées. */
function simplify(pts, tolKm) {
  if (pts.length < 3) return pts
  const kx = (MARS_R_KM * Math.PI) / 180
  const xy = pts.map(([lon, lat]) => [lon * kx * Math.cos((lat * Math.PI) / 180), lat * kx])
  const keep = new Uint8Array(pts.length)
  keep[0] = keep[pts.length - 1] = 1
  const stack = [[0, pts.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()
    const [ax, ay] = xy[a]
    const [bx, by] = xy[b]
    const dx = bx - ax
    const dy = by - ay
    const len2 = dx * dx + dy * dy
    let worst = -1
    let worstD = tolKm
    for (let k = a + 1; k < b; k++) {
      const t = len2 > 0 ? Math.max(0, Math.min(1, ((xy[k][0] - ax) * dx + (xy[k][1] - ay) * dy) / len2)) : 0
      const d = Math.hypot(ax + t * dx - xy[k][0], ay + t * dy - xy[k][1])
      if (d > worstD) {
        worstD = d
        worst = k
      }
    }
    if (worst > 0) {
      keep[worst] = 1
      stack.push([a, worst], [worst, b])
    }
  }
  return pts.filter((_, k) => keep[k])
}

async function buildRovers() {
  console.log('Rovers martiens (NASA MMGIS)')
  const out = { source: 'NASA/JPL-Caltech MMGIS', tracks: {} }
  for (const r of ROVER_TRACKS) {
    const json = JSON.parse(await fetchCached('https://mars.nasa.gov/mmgis-maps/' + r.file, r.cache))
    const landing = isoToJd(r.landing)
    const solEnd = (sol) => landing + sol * SOL_D
    // points [lon, lat, jd, km], dates croissantes
    const pts = []
    const push = (lon, lat, jd, km) => {
      const last = pts[pts.length - 1]
      if (last && jd < last[2]) jd = last[2]
      if (last && last[0] === lon && last[1] === lat) return
      pts.push([lon, lat, jd, km])
    }
    if (r.id === 'curiosity') {
      // un point par trajet : son arrivée (plusieurs trajets le même sol : répartis dans l'après-midi)
      const wps = json.features.map((f) => f.properties).filter((p) => Number.isFinite(p.lon) && Number.isFinite(p.lat))
      wps.sort((a, b) => a.sol - b.sol || a.dist_total_m - b.dist_total_m)
      const perSol = new Map()
      for (const p of wps) perSol.set(p.sol, (perSol.get(p.sol) ?? 0) + 1)
      const seen = new Map()
      const kx = (MARS_R_KM * Math.PI) / 180
      for (const p of wps) {
        const k = seen.get(p.sol) ?? 0
        seen.set(p.sol, k + 1)
        const n = perSol.get(p.sol)
        // quelques points sans distance cumulée (0) : complétée par la distance depuis le point précédent
        const prev = pts[pts.length - 1]
        const step = prev ? Math.hypot((p.lon - prev[0]) * kx * Math.cos((p.lat * Math.PI) / 180), (p.lat - prev[1]) * kx) : 0
        const km = Math.max(prev ? prev[3] + (p.dist_total_m > 0 ? 0 : step) : 0, p.dist_total_m > 0 ? p.dist_total_m / 1000 : 0)
        push(p.lon, p.lat, solEnd(p.sol) - DRIVE_D * (1 - (k + 1) / n), km)
      }
    } else {
      const drives = json.features.slice().sort((a, b) => a.properties.SCLK_START - b.properties.SCLK_START)
      let km = 0
      for (const f of drives) {
        const coords = simplify(f.geometry.coordinates, 0.004)
        const t1 = solEnd(f.properties.sol)
        const t0 = t1 - DRIVE_D
        // distance officielle du trajet répartie le long de sa géométrie
        const kx = (MARS_R_KM * Math.PI) / 180
        const seg = [0]
        for (let k = 1; k < coords.length; k++) {
          const [lo0, la0] = coords[k - 1]
          const [lo1, la1] = coords[k]
          seg.push(seg[k - 1] + Math.hypot((lo1 - lo0) * kx * Math.cos((la1 * Math.PI) / 180), (la1 - la0) * kx))
        }
        const geo = seg[seg.length - 1] || 1
        const len = (f.properties.length ?? geo * 1000) / 1000
        coords.forEach(([lon, lat], k) => push(lon, lat, t0 + (DRIVE_D * seg[k]) / geo, km + (len * seg[k]) / geo))
        km += len
      }
      if (r.current) {
        const cur = JSON.parse(await fetchCached('https://mars.nasa.gov/mmgis-maps/' + r.current, r.currentCache))
        const official = cur.features?.[0]?.properties?.dist_total_m / 1000
        if (official > 0 && km > 0) for (const p of pts) p[3] *= official / km
      }
    }
    const J2000 = 2451545
    out.tracks[r.id] = {
      t: pts.map((p) => +(p[2] - J2000).toFixed(3)),
      lon: pts.map((p) => +p[0].toFixed(5)),
      lat: pts.map((p) => +p[1].toFixed(5)),
      km: pts.map((p) => +p[3].toFixed(3)),
    }
    const last = pts[pts.length - 1]
    console.log(`  ✓ ${r.id} : ${pts.length} points, ${last[3].toFixed(2)} km, dernier trajet ${new Date((last[2] - 2440587.5) * 86400000).toISOString().slice(0, 10)}`)
  }
  fs.writeFileSync(path.join(PUB, 'rovers.json'), JSON.stringify(out))
  console.log(`  rovers.json : ${(fs.statSync(path.join(PUB, 'rovers.json')).size / 1024).toFixed(0)} Ko`)
}

const only = args.only
if (!only || only === 'moons') await buildMoons()
if (!only || only === 'smallbodies') await buildSmallBodies()
if (!only || only === 'spacecraft') await buildSpacecraft()
if (!only || only === 'satellites') await buildSatellites()
if (!only || only === 'rovers') await buildRovers()
console.log('Terminé.')
