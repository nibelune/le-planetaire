import * as Astronomy from 'astronomy-engine'
import { Matrix4, Quaternion, Vector3 } from 'three'
import type { BodyDef } from '../data/types'
import { AU_KM, DEG, J2000 } from './constants'
import { eqjToScene } from './frames'
import { orbitPosition } from './kepler'
import type { SpacecraftTracks } from './spacecraft'
import { landerState, surfaceVector, type SurfaceState } from './surface'

/** Cache des objets astronomy-engine pour une date donnée (une seule évaluation par image). */
class AeFrame {
  jd = NaN
  time!: Astronomy.AstroTime
  jupiterMoons: Astronomy.JupiterMoonsInfo | null = null
  set(jd: number): void {
    if (jd === this.jd) return
    this.jd = jd
    this.time = new Astronomy.AstroTime(jd - J2000)
    this.jupiterMoons = null
  }
  jupiter(): Astronomy.JupiterMoonsInfo {
    return (this.jupiterMoons ??= Astronomy.JupiterMoons(this.time))
  }
}

const ae = new AeFrame()
const _st: SurfaceState = { lat: 0, lon: 0, km: 0 }
const _sq = new Quaternion()
const _zero = new Vector3()

/** Position héliocentrique (axes scène, km) d'une planète. */
export function planetHelio(body: Astronomy.Body, jd: number, out: Vector3): Vector3 {
  ae.set(jd)
  const v = Astronomy.HelioVector(body, ae.time)
  return eqjToScene(v.x * AU_KM, v.y * AU_KM, v.z * AU_KM, out)
}

/**
 * Position d'un corps relativement à son parent (axes scène, km).
 * Pour un corps héliocentrique, le parent est le Soleil (position = héliocentrique).
 */
export function relativePosition(def: BodyDef, jd: number, out: Vector3, tracks?: SpacecraftTracks | null): boolean {
  const e = def.ephem
  switch (e.type) {
    case 'sun':
      out.set(0, 0, 0)
      return true
    case 'ae-planet':
      planetHelio(e.body as Astronomy.Body, jd, out)
      return true
    case 'ae-moon': {
      ae.set(jd)
      const v = Astronomy.GeoMoon(ae.time)
      eqjToScene(v.x * AU_KM, v.y * AU_KM, v.z * AU_KM, out)
      return true
    }
    case 'ae-jupiter-moon': {
      ae.set(jd)
      const info = ae.jupiter()
      const s = [info.io, info.europa, info.ganymede, info.callisto][e.index]
      eqjToScene(s.x * AU_KM, s.y * AU_KM, s.z * AU_KM, out)
      return true
    }
    case 'kepler':
      orbitPosition(e.orbit, jd, out)
      out.applyMatrix3(e.frame)
      return true
    case 'spacecraft':
      return tracks ? tracks.position(e.id, jd, out) : false
    case 'region':
      out.set(0, 0, 0)
      return true
    case 'surface': {
      // point de l'ellipsoïde du parent, tourné avec lui
      const b = e.body
      const r = b.radiusKm
      landerState(e.id, jd, _st)
      surfaceVector(_st.lat, _st.lon, b.radii ?? [r, r, r], out)
      out.applyQuaternion(bodyOrientation(b, jd, _zero, _sq))
      return true
    }
  }
}

// ----------------------------------------------------------------------------------------------
// Orientation des corps

const _n = new Vector3()
const _pm = new Vector3()
const _z = new Vector3()
const _m = new Matrix4()

/** Construit l'orientation à partir du pôle N et de la direction du méridien origine PM (axes scène). */
function basisQuat(north: Vector3, pm: Vector3, out: Quaternion): Quaternion {
  _z.crossVectors(pm, north).normalize()
  _m.makeBasis(pm, north, _z)
  return out.setFromRotationMatrix(_m)
}

/** Orientation IAU : pôle en EQJ (RA/Dec degrés), angle du méridien W (degrés). */
function iauQuat(raDeg: number, decDeg: number, Wdeg: number, out: Quaternion): Quaternion {
  const ra = raDeg * DEG
  const dec = decDeg * DEG
  const nx = Math.cos(dec) * Math.cos(ra)
  const ny = Math.cos(dec) * Math.sin(ra)
  const nz = Math.sin(dec)
  // nœud Q = ẑ × N (dans EQJ), puis méridien = Q·cosW + (N × Q)·sinW
  let qx = -ny
  let qy = nx
  const ql = Math.hypot(qx, qy) || 1
  qx /= ql
  qy /= ql
  const qz = 0
  const W = Wdeg * DEG
  const c = Math.cos(W)
  const s = Math.sin(W)
  const cx = ny * qz - nz * qy
  const cy = nz * qx - nx * qz
  const cz = nx * qy - ny * qx
  eqjToScene(nx, ny, nz, _n)
  eqjToScene(qx * c + cx * s, qy * c + cy * s, qz * c + cz * s, _pm)
  return basisQuat(_n, _pm, out)
}

const _r0 = new Vector3()
const _r1 = new Vector3()

/** Calcule l'orientation d'un corps (axes scène). `rel` : position relative au parent à jd (pour la synchronisation). */
export function bodyOrientation(def: BodyDef, jd: number, rel: Vector3, out: Quaternion): Quaternion {
  const r = def.rotation
  switch (r.type) {
    case 'ae': {
      ae.set(jd)
      const info = Astronomy.RotationAxis(r.body as Astronomy.Body, ae.time)
      return iauQuat(info.ra * 15, info.dec, info.spin, out)
    }
    case 'iau':
      return iauQuat(r.ra, r.dec, r.W0 + r.Wd * (jd - J2000), out)
    case 'synchronous': {
      // normale orbitale via différence finie ; méridien origine vers le parent
      const dt = Math.max(1e-4, (def.info.orbitalPeriodD ?? 1) * 1e-3)
      _r0.copy(rel)
      relativePosition(def, jd - dt, _r1)
      _n.crossVectors(_r1, _r0).normalize()
      if (_n.lengthSq() < 0.5) _n.set(0, 1, 0)
      // convention IAU : le pôle nord est du côté nord du plan invariable (≈ écliptique)
      if (_n.y < 0) _n.negate()
      _pm.copy(_r0).negate().normalize()
      _pm.addScaledVector(_n, -_pm.dot(_n)).normalize()
      return basisQuat(_n, _pm, out)
    }
    case 'none':
      return out.identity()
  }
}

/** Direction du pôle nord (axes scène) d'une orientation. */
export function poleOf(q: Quaternion, out: Vector3): Vector3 {
  return out.set(0, 1, 0).applyQuaternion(q)
}
