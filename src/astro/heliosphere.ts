import { Vector3 } from 'three'
import { DEG } from './constants'
import { eclipticToScene } from './frames'

/**
 * Héliosphère : la bulle que le vent solaire creuse dans le milieu interstellaire.
 *
 * - Choc terminal : le vent solaire, supersonique, y ralentit brusquement.
 * - Héliopause : frontière entre le vent solaire et le gaz interstellaire ; en forme de comète,
 *   son nez fait face au vent interstellaire et sa queue s'étire à l'opposé.
 *
 * Formes : héliopause en « demi-corps de Rankine » (source dans un écoulement uniforme, r = a·ψ / sin ψ,
 * ψ : angle au nez), choc terminal légèrement allongé (r = b·(1 + k·(1 − cos ψ))). Chacune porte une
 * asymétrie nord-sud (1 + α·s, s : composante vers le nord écliptique perpendiculaire à l'axe), et leurs
 * deux paramètres sont ajustés sur les traversées de Voyager 1 et 2 (distances et directions mesurées sur
 * leurs trajectoires Horizons) : les sondes franchissent les frontières aux dates réelles.
 */

/** Direction d'où vient le vent interstellaire (écliptique J2000, IBEX) : le nez de l'héliosphère. */
const NOSE_LON = 255.7
const NOSE_LAT = 5.1
/** Allongement du choc terminal vers la queue. */
const TS_K = 0.45
/** Longueur de queue tracée (UA) : au-delà, la frontière ouverte s'efface. */
export const TAIL_AU = 900

export interface Crossing {
  probe: 'voyager1' | 'voyager2'
  /** date de la traversée (UTC) */
  date: string
  /** direction (longitude, latitude écliptiques, °) et distance (UA) de la sonde ce jour-là */
  lon: number
  lat: number
  au: number
}

/** Traversées des frontières par les sondes Voyager (positions lues sur leurs trajectoires Horizons). */
export const CROSSINGS: Record<ShellKind, [Crossing, Crossing]> = {
  termination: [
    { probe: 'voyager1', date: '2004-12-16', lon: 253.0, lat: 34.71, au: 94.03 },
    { probe: 'voyager2', date: '2007-08-30', lon: 288.65, lat: -31.61, au: 83.66 },
  ],
  heliopause: [
    { probe: 'voyager1', date: '2012-08-25', lon: 254.88, lat: 34.95, au: 121.61 },
    { probe: 'voyager2', date: '2018-11-05', lon: 290.08, lat: -36.5, au: 119.02 },
  ],
}

const ECL = eclipticToScene()
function eclDir(lonDeg: number, latDeg: number, out = new Vector3()): Vector3 {
  const l = lonDeg * DEG
  const b = latDeg * DEG
  return out.set(Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)).applyMatrix3(ECL).normalize()
}

/** Axe du nez et direction « nord » perpendiculaire (axes de la scène). */
export const NOSE = eclDir(NOSE_LON, NOSE_LAT)
export const NORTH = new Vector3(0, 1, 0).addScaledVector(NOSE, -NOSE.y).normalize()

export type ShellKind = 'termination' | 'heliopause'

/** Profil sans asymétrie, relatif au nez (ψ en radians). */
function profile(kind: ShellKind, psi: number): number {
  if (kind === 'heliopause') return psi < 1e-6 ? 1 : psi / Math.sin(psi)
  return 1 + TS_K * (1 - Math.cos(psi))
}

export interface ShellModel {
  kind: ShellKind
  /** distance au nez (UA) */
  nose: number
  /** asymétrie nord-sud */
  alpha: number
}

/** Ajuste nez et asymétrie pour que les deux traversées soient sur la surface (système 2 × 2). */
export function fitShell(kind: ShellKind): ShellModel {
  const [c1, c2] = CROSSINGS[kind]
  const r1 = c1.au
  const r2 = c2.au
  const d1 = eclDir(c1.lon, c1.lat)
  const d2 = eclDir(c2.lon, c2.lat)
  const f1 = profile(kind, Math.acos(d1.dot(NOSE)))
  const f2 = profile(kind, Math.acos(d2.dot(NOSE)))
  const s1 = d1.dot(NORTH)
  const s2 = d2.dot(NORTH)
  // r1 = nose·f1·(1 + α·s1), r2 = nose·f2·(1 + α·s2)
  const q = (r1 * f2) / (r2 * f1)
  const alpha = (1 - q) / (q * s2 - s1)
  return { kind, nose: r1 / (f1 * (1 + alpha * s1)), alpha }
}

/** Distance (UA) de la frontière dans la direction unitaire `dir` (axes de la scène), plafonnée en queue. */
export function shellRadius(m: ShellModel, dir: Vector3): number {
  const psi = Math.acos(Math.min(1, Math.max(-1, dir.dot(NOSE))))
  return Math.min(TAIL_AU, m.nose * profile(m.kind, psi) * (1 + m.alpha * dir.dot(NORTH)))
}

/** Couleurs des frontières (partagées avec le catalogue : pastilles, fiches). */
export const SHELL_COLORS: Record<ShellKind, string> = { termination: '#e3ad6e', heliopause: '#86a6ff' }
