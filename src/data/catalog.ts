import moonsJson from './generated/moons.json'
import smallJson from './generated/smallbodies.json'
import satsJson from './generated/satellites.json'
import { AU_KM, EARTH_EQ_RADIUS_KM, EARTH_J2, GM_SUN_KM3_D2 } from '../astro/constants'
import { eclipticToScene, eqjToSceneMatrix, referencePlaneToScene } from '../astro/frames'
import { orbitFromMeanElements, type Orbit } from '../astro/kepler'
import { COMETS } from './comets'
import { EXTRA_MOONS, FRENCH_NAMES, MAJOR_MOONS } from './moons'
import { DWARFS_AND_MINOR, PLANETS, SUN } from './planets'
import { SHELL_COLORS } from '../astro/heliosphere'
import { landerSince } from '../astro/surface'
import { LANDERS } from './landers'
import { SATELLITES } from './satellites'
import { SPACECRAFT } from './spacecraft'
import type { BodyDef, SurfaceDef } from './types'

interface JplMoon {
  id: string
  code: number
  name: string
  parent: string
  frame: string
  pole: [number, number]
  epoch: number
  a: number
  e: number
  w: number
  M: number
  i: number
  node: number
  P: number
  Pw: number
  Pn: number
  radius: number
  gm: number | null
  density: number | null
  discovery: { year: number | null; by: string | null; provisional?: string | null } | null
  group: string
  retrograde: boolean
  radiusEstimated?: boolean
}

interface SmallBody {
  id: string
  kind: string
  fullname: string
  epoch: number
  a: number
  e: number
  i: number
  node: number
  w: number
  M: number | null
  tp: number | null
  q: number
  n: number | null
  diameter: number | null
  rotPeriod: number | null
}

interface NotableSatellite {
  id: string
  norad: number
  name: string
  objectId: string
  /** époque des éléments (JD, TT) */
  epoch: number
  a: number
  e: number
  i: number
  node: number
  w: number
  M: number
  revPerDay: number
}

const G_KM = 6.6743e-20 // km³/(kg·s²)
const ECL = eclipticToScene()
const EQJ = eqjToSceneMatrix()
/** durée de validité accordée aux éléments orbitaux des satellites artificiels (jours) */
const SATELLITE_HORIZON_D = 5 * 365.25

const jdFromIso = (iso: string) => Date.parse(iso + 'T00:00:00Z') / 86400000 + 2440587.5

/**
 * Orbite d'un satellite artificiel : éléments moyens GP (équateur J2000) et dérives séculaires
 * dues à l'aplatissement terrestre (J2) — régression des nœuds, rotation de la ligne des apsides.
 */
export function satelliteOrbit(s: Pick<NotableSatellite, 'a' | 'e' | 'i' | 'node' | 'w' | 'M' | 'revPerDay' | 'epoch'>): Orbit {
  const DEG = Math.PI / 180
  const n = s.revPerDay * 2 * Math.PI
  const i = s.i * DEG
  const p = s.a * (1 - s.e * s.e)
  const k = n * EARTH_J2 * (EARTH_EQ_RADIUS_KM / p) ** 2
  const cosI = Math.cos(i)
  return {
    q: s.a * (1 - s.e),
    e: s.e,
    i,
    node: s.node * DEG,
    w: s.w * DEG,
    tp: s.epoch - (s.M * DEG) / n,
    mu: n * n * s.a ** 3,
    n,
    nodeDot: -1.5 * k * cosI,
    wDot: 0.75 * k * (5 * cosI * cosI - 1),
    epoch: s.epoch,
  }
}

function physFromGm(gm: number | null, radius: number) {
  if (!gm) return {}
  return {
    massKg: gm / G_KM,
    gravity: (gm / (radius * radius)) * 1000,
    escapeKmS: Math.sqrt((2 * gm) / radius),
  }
}

function heliocentricOrbit(sb: SmallBody): Orbit {
  const DEG = Math.PI / 180
  const q = sb.q * AU_KM
  let tp = sb.tp
  if (tp == null && sb.M != null && sb.n) tp = sb.epoch - sb.M / sb.n
  return {
    q,
    e: sb.e,
    i: sb.i * DEG,
    node: sb.node * DEG,
    w: sb.w * DEG,
    tp: tp ?? sb.epoch,
    mu: GM_SUN_KM3_D2,
  }
}

/**
 * Surface procédurale d'une petite lune sans carte, d'après sa famille (couleurs et albédos mesurés) : petites lunes
 * intérieures de Saturne glacées et claires, celles d'Uranus et de Neptune très sombres (albédo ~0,07 à 0,1, comme
 * leurs anneaux) ; groupe gaulois de Saturne et irréguliers d'Uranus rougeâtres, groupe inuit rouge clair, groupe
 * nordique sombre comme Phœbé, groupe de Carmé légèrement rouge ; ailleurs roche grise, sombre si l'orbite est
 * rétrograde.
 */
function minorSurface(m: JplMoon): Pick<SurfaceDef, 'procedural' | 'tint'> {
  if (m.parent === 'saturn' && (m.group === 'inner' || m.group === 'regular')) return { procedural: 'ice-dirty' }
  if (m.group === 'inner' && (m.parent === 'uranus' || m.parent === 'neptune')) return { procedural: 'rock-dark', tint: [1.4, 1.4, 1.4] }
  if (m.group === 'gallic' || (m.parent === 'uranus' && m.group === 'irregular')) return { procedural: 'rock-red' }
  if (m.group === 'inuit') return { procedural: 'rock-red', tint: [1.3, 1.15, 1.05] }
  if (m.group === 'norse') return { procedural: 'rock-dark' }
  if (m.group === 'carme') return { procedural: 'rock-red', tint: [0.85, 0.85, 0.85] }
  return { procedural: m.retrograde ? 'rock-dark' : 'rock' }
}

function buildCatalog(): BodyDef[] {
  const defs: BodyDef[] = [SUN, ...PLANETS]
  const small = smallJson as SmallBody[]
  const smallById = new Map(small.map((s) => [s.id, s]))

  // Planètes naines / astéroïdes / objets transneptuniens
  for (const d of DWARFS_AND_MINOR) {
    if (d.id === 'pluto') {
      defs.push({ ...d, ephem: { type: 'ae-planet', body: 'Pluto' } } as BodyDef)
      continue
    }
    const sb = smallById.get(d.id)
    if (!sb) continue
    const orbit = heliocentricOrbit(sb)
    defs.push({
      ...d,
      ephem: { type: 'kepler', orbit, frame: ECL },
      info: {
        ...d.info,
        semiMajorKm: sb.a * AU_KM,
        eccentricity: sb.e,
        inclinationDeg: sb.i,
        orbitalPeriodD: sb.e < 1 ? 360 / (sb.n ?? 1) : undefined,
      },
    } as BodyDef)
  }

  // Comètes
  for (const c of COMETS) {
    const sb = smallById.get(c.id)
    if (!sb) continue
    defs.push({
      id: c.id,
      kind: 'comet',
      name: c.name,
      parent: 'sun',
      radiusKm: c.radiusKm,
      radii: c.radii,
      major: true,
      priority: 3,
      color: c.color,
      ephem: { type: 'kepler', orbit: heliocentricOrbit(sb), frame: ECL },
      rotation: { type: 'iau', ra: 40, dec: 30, W0: 0, Wd: 360 / 2.2 },
      surface: { model: 'rock', procedural: 'nucleus', shape: 'potato', seed: c.id.length * 97 },
      activity: c.activity,
      designation: sb.fullname,
      info: {
        semiMajorKm: sb.e < 1 ? sb.a * AU_KM : undefined,
        eccentricity: sb.e,
        inclinationDeg: sb.i,
        orbitalPeriodD: sb.e < 1 && sb.n ? 360 / sb.n : undefined,
        discovery: c.discovery,
      },
    })
  }

  // Satellites (JPL)
  for (const m of moonsJson as JplMoon[]) {
    const cfg = MAJOR_MOONS[m.code]
    const ephem: BodyDef['ephem'] =
      m.code === 301
        ? { type: 'ae-moon' }
        : m.code >= 501 && m.code <= 504
          ? { type: 'ae-jupiter-moon', index: (m.code - 501) as 0 | 1 | 2 | 3 }
          : {
              type: 'kepler',
              orbit: orbitFromMeanElements({
                a: m.a,
                e: m.e,
                iDeg: m.i,
                nodeDeg: m.node,
                wDeg: m.w,
                MDeg: m.M,
                epoch: m.epoch,
                periodDays: m.P,
                wPeriodDays: m.Pw ? m.Pw * 365.25 : undefined,
                nodePeriodDays: m.Pn ? m.Pn * 365.25 : undefined,
                nodeRegresses: m.i < 90,
              }),
              frame: referencePlaneToScene(m.pole[0], m.pole[1]),
            }
    const isMajor = !!cfg
    const priority = cfg?.priority ?? (isMajor ? 3 : m.radius > 30 ? 4 : 5)
    const regular = m.group === 'regular' || m.group === 'inner'
    defs.push({
      id: m.code === 301 ? 'moon' : m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      kind: 'moon',
      name: { fr: cfg?.fr ?? FRENCH_NAMES[m.name] ?? m.name, en: m.name },
      parent: m.parent,
      radiusKm: m.radius,
      radii: cfg?.radii,
      major: isMajor,
      priority,
      color: '#c9c3b8',
      ephem,
      rotation: cfg?.spinH
        ? { type: 'iau', ra: 0, dec: 90, W0: m.code * 37, Wd: (360 * 24) / cfg.spinH }
        : regular
          ? { type: 'synchronous' }
          : { type: 'iau', ra: (m.code * 53) % 360, dec: ((m.code * 29) % 160) - 80, W0: m.code, Wd: 360 / (0.2 + ((m.code * 7) % 30) / 24) },
      surface: cfg?.surface ?? { model: 'rock', ...minorSurface(m), shape: 'potato', seed: m.code },
      atmosphere: cfg?.atmosphere,
      group: m.group,
      retrograde: m.retrograde,
      radiusEstimated: m.radiusEstimated,
      designation: m.discovery?.provisional ?? undefined,
      info: {
        ...physFromGm(m.gm, m.radius),
        density: m.density ?? undefined,
        orbitalPeriodD: m.P,
        semiMajorKm: m.a,
        eccentricity: m.e,
        inclinationDeg: m.i,
        discovery: m.discovery ? { year: m.discovery.year ?? undefined, by: m.discovery.by ?? undefined } : undefined,
      },
    })
  }

  // Satellites des planètes naines (hors Pluton)
  for (const x of EXTRA_MOONS) {
    defs.push({
      id: x.id,
      kind: 'moon',
      name: x.name,
      parent: x.parent,
      radiusKm: x.radius,
      major: true,
      priority: 3,
      color: '#c9c3b8',
      ephem: {
        type: 'kepler',
        orbit: orbitFromMeanElements({ a: x.a, e: x.e, iDeg: x.i, nodeDeg: x.node, wDeg: x.w, MDeg: x.M, epoch: 2451545, periodDays: x.P }),
        frame: ECL,
      },
      rotation: { type: 'synchronous' },
      surface: x.surface,
      group: 'regular',
      retrograde: x.i > 90,
      info: { orbitalPeriodD: x.P, semiMajorKm: x.a, eccentricity: x.e, inclinationDeg: x.i, discovery: x.discovery },
    })
  }

  // Sondes
  for (const s of SPACECRAFT) {
    defs.push({
      id: s.id,
      kind: 'spacecraft',
      name: s.name,
      parent: 'sun',
      // taille réelle du modèle 3D (rayon englobant)
      radiusKm: s.radiusM / 1000,
      major: false,
      priority: 3,
      color: s.color,
      ephem: { type: 'spacecraft', id: s.id },
      rotation: { type: 'none' },
      surface: { model: 'rock' },
      role: s.role,
      anchor: s.anchor,
      info: { launch: s.launch, agency: s.agency },
    })
  }

  // Satellites artificiels remarquables (autour de la Terre)
  const notable = new Map((satsJson as NotableSatellite[]).map((s) => [s.id, s]))
  for (const m of SATELLITES) {
    const s = notable.get(m.id)
    if (!s) continue
    defs.push({
      id: m.id,
      kind: 'satellite',
      name: m.name,
      parent: 'earth',
      radiusKm: m.radiusM / 1000,
      major: false,
      priority: 4,
      color: m.color,
      ephem: { type: 'kepler', orbit: satelliteOrbit(s), frame: EQJ },
      rotation: { type: 'none' },
      surface: { model: 'rock' },
      role: m.role,
      designation: `NORAD ${m.norad} · ${s.objectId}`,
      validFrom: jdFromIso(m.launch),
      validUntil: s.epoch + SATELLITE_HORIZON_D,
      info: {
        massKg: m.massKg,
        orbitalPeriodD: 1 / s.revPerDay,
        semiMajorKm: s.a,
        eccentricity: s.e,
        inclinationDeg: s.i,
        launch: m.launch,
        agency: m.agency,
      },
    })
  }

  // Engins posés sur Mars (rovers, atterrisseurs, hélicoptère), visibles à partir de leur arrivée sur le sol
  const mars = defs.find((d) => d.id === 'mars')
  if (mars) {
    for (const l of LANDERS) {
      defs.push({
        id: l.id,
        kind: 'lander',
        name: l.name,
        parent: 'mars',
        radiusKm: l.role === 'helicopter' ? 0.0006 : 0.0015,
        major: false,
        // engins en activité d'abord (étiquettes)
        priority: l.end ? 5 : 4,
        color: l.color,
        ephem: { type: 'surface', id: l.id, body: mars },
        rotation: { type: 'none' },
        surface: { model: 'rock' },
        landerRole: l.role,
        designation: l.mission,
        validFrom: landerSince(l),
        info: { massKg: l.massKg, launch: l.launch, agency: l.agency },
      })
    }
  }

  // Frontières de l'héliosphère : régions centrées sur le Soleil (forme et rendu : astro/heliosphere.ts)
  const regions: [string, { fr: string; en: string }][] = [
    ['termination', { fr: 'Choc terminal', en: 'Termination shock' }],
    ['heliopause', { fr: 'Héliopause', en: 'Heliopause' }],
  ]
  for (const [id, name] of regions) {
    defs.push({
      id,
      kind: 'region',
      name,
      parent: 'sun',
      radiusKm: 0,
      major: false,
      priority: 2,
      color: SHELL_COLORS[id as keyof typeof SHELL_COLORS],
      ephem: { type: 'region' },
      rotation: { type: 'none' },
      surface: { model: 'rock' },
      info: {},
    })
  }

  // Corps dont le parent manque (données générées incomplètes : une naine absente de smallbodies.json garde ses
  // lunes) : écartés avec un avertissement, leurs propres satellites aussi
  const byId = new Map(defs.map((d) => [d.id, d]))
  for (let removed = true; removed; ) {
    removed = false
    for (let i = defs.length - 1; i >= 0; i--) {
      const d = defs[i]
      if (!d.parent || byId.has(d.parent)) continue
      console.warn(`Le planétaire : « ${d.id} » écarté, son parent « ${d.parent} » manque au catalogue`)
      byId.delete(d.id)
      defs.splice(i, 1)
      removed = true
    }
  }

  // Couleur des satellites héritée du parent, liens parent → enfants
  for (const d of defs) {
    if (d.kind === 'moon' && d.parent) {
      const p = byId.get(d.parent)
      if (p) {
        d.color = p.color
        p.children ??= []
        p.children.push(d.id)
      }
    }
  }
  for (const d of defs) {
    const p = d.parent ? byId.get(d.parent) : undefined
    if (!p) continue
    if (d.kind === 'satellite') (p.artificial ??= []).push(d.id)
    else if (d.kind === 'lander') (p.landed ??= []).push(d.id)
  }
  for (const d of defs) if (d.children) d.moonCount = d.children.length
  return defs
}

export const CATALOG: BodyDef[] = buildCatalog()
export const BODY_BY_ID: Map<string, BodyDef> = new Map(CATALOG.map((d) => [d.id, d]))
