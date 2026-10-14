import { Vector3 } from 'three'
import { GM_SUN_KM3_D2, TAU } from '../astro/constants'
import { relativePosition } from '../astro/ephemeris'
import { eclipticToScene } from '../astro/frames'
import { meanMotion, orbitFromState, orientationAt, perifocal, rotateToReference, solveKepler, type Orbit } from '../astro/kepler'
import type { BodyDef } from '../data/types'
import type { ScaleModel } from '../engine/ScaleModel'
import { FatLine, LINE_MODE } from './FatLine'

const D2 = 86400 * 86400
/** GM (km³/j²) des corps centraux pour les orbites osculatrices. */
const GM_CENTRAL: Record<string, number> = {
  sun: GM_SUN_KM3_D2,
  earth: (398600.436 + 4902.8) * D2,
  jupiter: 126686534 * D2,
}
const ECL_TO_SCENE = eclipticToScene()

const _r = new Vector3()
const _r0 = new Vector3()
const _r1 = new Vector3()
const _p = new Vector3()

function sceneToEcl(v: Vector3): Vector3 {
  return v.set(v.x, -v.z, v.y)
}

/**
 * Orbite tracée d'un corps : ellipse képlérienne (ou osculatrice) échantillonnée en anomalie excentrique,
 * compressée par le modèle d'échelle, avec traînée estompée derrière le corps.
 */
export class OrbitTrack {
  readonly line: FatLine
  private orbit: Orbit | null = null
  private frame = ECL_TO_SCENE
  private builtJd = NaN
  private builtVersion = -1
  private builtAngles = { node: 0, w: 0 }
  private samples: Float64Array
  private params: Float32Array
  private pos: Float32Array
  private closed = true
  private count = 0
  private readonly N: number
  private nuMax = Math.PI
  /** période (jours), pour les critères de reconstruction */
  period = Infinity
  /** mise en évidence (survol, sélection), animée de 0 à 1 */
  glow = 0
  /** présence du tracé (comètes : seulement actives ou mises en avant), animée de 0 à 1 */
  show = 1

  constructor(
    readonly def: BodyDef,
    color: string,
    opts: { width?: number; opacity?: number; segments?: number; trail?: number; trailLength?: number } = {},
  ) {
    this.N = opts.segments ?? 360
    this.samples = new Float64Array(this.N * 3)
    this.params = new Float32Array(this.N)
    this.pos = new Float32Array(this.N * 3)
    this.line = new FatLine({ color, width: opts.width ?? 1.3, opacity: opts.opacity ?? 0.6, mode: LINE_MODE.trail, trail: opts.trail ?? 1.4, trailLength: opts.trailLength ?? 0.15, minAlpha: 0.14 })
  }

  /** Recalcule les éléments si nécessaire ; retourne vrai si la géométrie a été reconstruite. */
  update(jd: number, scale: ScaleModel, system: string | null): boolean {
    const e = this.def.ephem
    let rebuild = scale.version !== this.builtVersion || !this.orbit
    if (e.type === 'kepler') {
      if (!this.orbit) {
        this.orbit = e.orbit
        this.frame = e.frame
        this.period = this.orbit.e < 1 ? TAU / meanMotion(this.orbit) : Infinity
      }
      const ang = orientationAt(this.orbit, jd)
      if (Math.abs(ang.node - this.builtAngles.node) + Math.abs(ang.w - this.builtAngles.w) > 0.004) rebuild = true
    } else {
      // orbite osculatrice depuis l'état courant (planètes, Lune, Galiléens)
      const stale = !this.orbit || Math.abs(jd - this.builtJd) > Math.max(0.02, this.period / 720)
      if (stale) {
        const dt = Math.max(1e-3, Math.min(1, (this.period === Infinity ? 365 : this.period) / 2000))
        relativePosition(this.def, jd, _r)
        relativePosition(this.def, jd - dt, _r0)
        relativePosition(this.def, jd + dt, _r1)
        const v = _r1.sub(_r0).divideScalar(2 * dt)
        const mu = GM_CENTRAL[this.def.parent ?? 'sun'] ?? GM_SUN_KM3_D2
        this.orbit = orbitFromState(sceneToEcl(_r.clone()), sceneToEcl(v.clone()), mu, jd)
        this.frame = ECL_TO_SCENE
        this.period = this.orbit.e < 1 ? TAU / meanMotion(this.orbit) : Infinity
        this.builtJd = jd
        rebuild = true
      }
    }
    if (rebuild) this.build(jd, scale, system)
    this.line.uniforms.uHead.value = this.headParam(jd)
    return rebuild
  }

  private build(jd: number, scale: ScaleModel, system: string | null): void {
    const o = this.orbit!
    const { node, w } = orientationAt(o, jd)
    this.builtAngles = { node, w }
    this.builtVersion = scale.version
    const N = this.N
    if (o.e < 1) {
      const a = o.q / (1 - o.e)
      const b = a * Math.sqrt(1 - o.e * o.e)
      for (let k = 0; k < N; k++) {
        const E = (k / N) * TAU
        _p.set(a * (Math.cos(E) - o.e), b * Math.sin(E), 0)
        rotateToReference(_p, o.i, node, w).applyMatrix3(this.frame)
        this.samples[k * 3] = _p.x
        this.samples[k * 3 + 1] = _p.y
        this.samples[k * 3 + 2] = _p.z
        this.params[k] = k / N
      }
      this.closed = true
      this.count = N
    } else {
      // hyperbolique : branche visible jusqu'à ~40 UA
      const p = o.q * (1 + o.e)
      const nuMax = Math.min(Math.acos(-1 / o.e) - 0.02, Math.acos(Math.min(1, (p / 6e9 - 1) / o.e)))
      this.nuMax = nuMax
      for (let k = 0; k < N; k++) {
        const nu = -nuMax + (2 * nuMax * k) / (N - 1)
        const r = p / (1 + o.e * Math.cos(nu))
        _p.set(r * Math.cos(nu), r * Math.sin(nu), 0)
        rotateToReference(_p, o.i, node, w).applyMatrix3(this.frame)
        this.samples.set([_p.x, _p.y, _p.z], k * 3)
        this.params[k] = k / (N - 1)
      }
      this.closed = false
      this.count = N
    }
    this.remap(scale, system)
  }

  /** Applique la compression (locale ou héliocentrique) aux échantillons. */
  remap(scale: ScaleModel, system: string | null): void {
    for (let k = 0; k < this.count; k++) {
      _p.set(this.samples[k * 3], this.samples[k * 3 + 1], this.samples[k * 3 + 2])
      if (system) scale.mapLocal(system, _p, _p)
      else scale.mapHelio(_p, _p)
      this.pos[k * 3] = _p.x
      this.pos[k * 3 + 1] = _p.y
      this.pos[k * 3 + 2] = _p.z
    }
    this.line.setPoints(this.pos, this.params, this.closed, this.count)
  }

  /** Position du corps sur le tracé (fraction d'anomalie excentrique). */
  private headParam(jd: number): number {
    const o = this.orbit!
    if (o.e >= 1) {
      const nu = perifocal(o, jd, _p)
      return Math.min(1, Math.max(0, (nu + this.nuMax) / (2 * this.nuMax)))
    }
    const M = meanMotion(o) * (jd - o.tp)
    const E = solveKepler(M, o.e)
    return (((E % TAU) + TAU) % TAU) / TAU
  }

  dispose(): void {
    this.line.dispose()
  }
}
