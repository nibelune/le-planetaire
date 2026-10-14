import { Vector3 } from 'three'
import { LANDER_BY_ID, type LanderMeta } from '../data/landers'
import { DEG, J2000 } from './constants'

/**
 * Engins posés sur un astre : coordonnées selon la date (tracé officiel, étapes datées ou engin suivi)
 * et position dans le repère du corps (X : méridien origine, Y : pôle nord, Z = X × Y, soit l'ouest).
 */

/** Durée d'un trajet (jours) : convention partagée avec scripts/build-data.mjs. */
export const DRIVE_D = 0.08

/** Tracé daté : temps (jours depuis J2000), longitude et latitude (degrés), distance cumulée (km). */
export interface SurfaceTrack {
  t: Float64Array
  lon: Float64Array
  lat: Float64Array
  km: Float64Array
}

export interface SurfaceState {
  lat: number
  lon: number
  /** distance parcourue (km) */
  km: number
}

const isoJd = (iso: string) => Date.parse(iso.length <= 10 ? `${iso}T12:00:00Z` : iso) / 86400000 + 2440587.5

/** Tracés officiels chargés après le démarrage ; `version` change à chaque chargement (vues à reconstruire). */
const official = new Map<string, SurfaceTrack>()
export let surfaceTracksVersion = 0

export function setOfficialTracks(json: { tracks: Record<string, { t: number[]; lon: number[]; lat: number[]; km: number[] }> }): void {
  for (const [id, tr] of Object.entries(json.tracks)) {
    const n = Math.min(tr.t.length, tr.lon.length, tr.lat.length, tr.km.length)
    if (n < 1) continue
    official.set(id, {
      t: Float64Array.from(tr.t.slice(0, n)),
      lon: Float64Array.from(tr.lon.slice(0, n)),
      lat: Float64Array.from(tr.lat.slice(0, n)),
      km: Float64Array.from(tr.km.slice(0, n)),
    })
  }
  surfaceTracksVersion++
}

/** Étapes datées d'un tracé simplifié, converties une fois ; distance répartie au prorata de la longueur. */
const waypointCache = new Map<string, SurfaceTrack>()
function waypointTrack(meta: LanderMeta, wps: [string, number, number][]): SurfaceTrack {
  let tr = waypointCache.get(meta.id)
  if (tr) return tr
  const n = wps.length
  const seg = [0]
  for (let k = 1; k < n; k++) {
    const [, la0, lo0] = wps[k - 1]
    const [, la1, lo1] = wps[k]
    seg.push(seg[k - 1] + Math.hypot((lo1 - lo0) * Math.cos(la1 * DEG), la1 - la0))
  }
  const total = seg[n - 1] || 1
  tr = {
    t: Float64Array.from(wps.map(([d]) => isoJd(d) - J2000)),
    lat: Float64Array.from(wps.map((w) => w[1])),
    lon: Float64Array.from(wps.map((w) => w[2])),
    km: Float64Array.from(seg.map((s) => ((meta.distanceKm ?? 0) * s) / total)),
  }
  waypointCache.set(meta.id, tr)
  return tr
}

/** Tracé d'un engin (officiel une fois chargé, sinon simplifié), ou null s'il est immobile. */
export function trackOf(meta: LanderMeta): SurfaceTrack | null {
  const t = meta.track
  if (!t) return null
  if ('nasa' in t) return official.get(meta.id) ?? null
  if ('waypoints' in t) return waypointTrack(meta, t.waypoints)
  return null
}

/** Indice k tel que t[k] ≤ d < t[k+1] (−1 avant le premier point). */
export function trackIndex(t: Float64Array, d: number): number {
  if (d < t[0]) return -1
  let lo = 0
  let hi = t.length - 1
  if (d >= t[hi]) return hi
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (t[mid] <= d) lo = mid
    else hi = mid
  }
  return lo
}

/**
 * Fraction parcourue entre les points k et k+1 à la date d : deux points éloignés de plus d'un trajet
 * correspondent à un arrêt puis à un trajet (le rover roule pendant les DRIVE_D derniers jours).
 */
export function segmentFraction(t: Float64Array, k: number, d: number): number {
  const t0 = t[k]
  const t1 = t[k + 1]
  const start = t1 - t0 > DRIVE_D ? t1 - DRIVE_D : t0
  return t1 > start ? Math.min(1, Math.max(0, (d - start) / (t1 - start))) : 1
}

/** Coordonnées et distance parcourue d'un engin à une date (JD). */
export function landerState(id: string, jd: number, out: SurfaceState = { lat: 0, lon: 0, km: 0 }): SurfaceState {
  const meta = LANDER_BY_ID.get(id)
  if (!meta) return out
  const t = meta.track
  if (t && 'follow' in t) return landerState(t.follow, Math.min(jd, isoJd(t.until)), out)
  const tr = trackOf(meta)
  if (!tr) {
    out.lat = meta.lat
    out.lon = meta.lon
    out.km = meta.distanceKm ?? 0
    return out
  }
  const d = jd - J2000
  const k = trackIndex(tr.t, d)
  if (k < 0 || k >= tr.t.length - 1) {
    const i = k < 0 ? 0 : tr.t.length - 1
    out.lat = tr.lat[i]
    out.lon = tr.lon[i]
    out.km = tr.km[i]
    return out
  }
  const u = segmentFraction(tr.t, k, d)
  out.lat = tr.lat[k] + (tr.lat[k + 1] - tr.lat[k]) * u
  // longitudes : chemin le plus court (passage éventuel par 0°/360°)
  let dl = tr.lon[k + 1] - tr.lon[k]
  if (dl > 180) dl -= 360
  else if (dl < -180) dl += 360
  out.lon = tr.lon[k] + dl * u
  out.km = tr.km[k] + (tr.km[k + 1] - tr.km[k]) * u
  return out
}

/** Point de la surface d'un ellipsoïde (demi-axes x, y polaire, z) à une latitude et longitude planétocentriques. */
export function surfaceVector(latDeg: number, lonDeg: number, radii: [number, number, number], out: Vector3): Vector3 {
  const la = latDeg * DEG
  const lo = lonDeg * DEG
  const x = Math.cos(la) * Math.cos(lo)
  const y = Math.sin(la)
  const z = -Math.cos(la) * Math.sin(lo)
  const r = 1 / Math.sqrt((x / radii[0]) ** 2 + (y / radii[1]) ** 2 + (z / radii[2]) ** 2)
  return out.set(x * r, y * r, z * r)
}

/** Date d'arrivée sur le sol (JD) : déploiement s'il y a lieu, sinon atterrissage. */
export function landerSince(meta: LanderMeta): number {
  return isoJd(meta.deploy ?? meta.landing)
}

/** Date de fin de mission (JD), ou Infinity si l'engin est en activité. */
export function landerEnd(meta: LanderMeta): number {
  return meta.end ? isoJd(meta.end) : Infinity
}
