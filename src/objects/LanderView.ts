import { Group, type Mesh, type PlaneGeometry, type ShaderMaterial, type Vector2, Vector3 } from 'three'
import { J2000 } from '../astro/constants'
import { segmentFraction, surfaceTracksVersion, surfaceVector, trackIndex, trackOf } from '../astro/surface'
import { LANDER_BY_ID, type LanderMeta } from '../data/landers'
import type { BodyDef } from '../data/types'
import { FatLine, LINE_MODE } from './FatLine'
import { createMarker } from './marker'

const _p = new Vector3()

/**
 * Engin posé sur un astre : point lumineux à sa position, et tracé parcouru jusqu'à la date affichée.
 * Le tracé est exprimé dans le repère du corps, en km : son groupe porte l'orientation de l'astre et l'échelle.
 * Il est posé sur la surface vraie, comme le point ; les facettes du globe passent sous lui (cordes de la
 * sphère, jusqu'à ≈ 1 km plus bas), et un léger biais de profondeur évite qu'il s'y mêle aux sommets.
 */
export class LanderView {
  readonly group = new Group()
  readonly marker: Mesh<PlaneGeometry, ShaderMaterial>
  /** groupe du tracé : orienté comme l'astre, centré sur lui */
  readonly trackGroup = new Group()
  readonly track: FatLine | null = null
  /** mise en évidence (survol, sélection, focus), animée de 0 à 1 */
  glow = 0
  private readonly meta: LanderMeta | undefined
  private builtVersion = -1
  private builtJd = NaN
  private pos = new Float32Array(0)
  private par = new Float32Array(0)

  constructor(def: BodyDef, resolution: Vector2) {
    this.meta = LANDER_BY_ID.get(def.id)
    this.marker = createMarker(def.color, resolution, { gain: 1.5, minPx: 3.5 })
    this.group.add(this.marker)
    // tracé propre seulement : un engin qui en suit un autre (Ingenuity) n'a pas de route connue
    const t = this.meta?.track
    if (t && !('follow' in t)) {
      this.track = new FatLine({ color: def.color, width: 1.4, opacity: 0.8, mode: LINE_MODE.track, trail: 30, minAlpha: 0.3 })
      this.trackGroup.add(this.track)
    }
  }

  /** Éclat du point : estompé par les calques ; plus discret une fois la mission terminée. */
  setMarker(opacity: number, ended: boolean): void {
    this.marker.material.uniforms.uIntensity.value = opacity * (ended ? 0.55 : 1) * (1 + 0.6 * this.glow)
  }

  /** Tracé parcouru jusqu'à jd : points passés, puis la position du moment. */
  updateTrack(jd: number, radii: [number, number, number]): void {
    const line = this.track
    if (!line || !this.meta) return
    if (this.builtVersion === surfaceTracksVersion && Math.abs(jd - this.builtJd) < 1e-3) return
    this.builtVersion = surfaceTracksVersion
    this.builtJd = jd
    const tr = trackOf(this.meta)
    const d = jd - J2000
    line.uniforms.uHead.value = d
    const k = tr ? trackIndex(tr.t, d) : -1
    if (!tr || k < 0) {
      line.setPoints(this.pos, this.par, false, 0)
      return
    }
    const last = k >= tr.t.length - 1
    const count = k + 1 + (last ? 0 : 1)
    if (this.par.length < count) {
      this.pos = new Float32Array(tr.t.length * 3)
      this.par = new Float32Array(tr.t.length)
    }
    for (let i = 0; i <= k; i++) {
      surfaceVector(tr.lat[i], tr.lon[i], radii, _p)
      this.pos.set([_p.x, _p.y, _p.z], i * 3)
      this.par[i] = tr.t[i]
    }
    if (!last) {
      // position du moment, interpolée sur le trajet en cours
      const u = segmentFraction(tr.t, k, d)
      let dl = tr.lon[k + 1] - tr.lon[k]
      if (dl > 180) dl -= 360
      else if (dl < -180) dl += 360
      surfaceVector(tr.lat[k] + (tr.lat[k + 1] - tr.lat[k]) * u, tr.lon[k] + dl * u, radii, _p)
      this.pos.set([_p.x, _p.y, _p.z], (k + 1) * 3)
      this.par[k + 1] = d
    }
    line.setPoints(this.pos, this.par, false, count)
  }

  dispose(): void {
    this.marker.geometry.dispose()
    this.marker.material.dispose()
    this.track?.dispose()
  }
}
