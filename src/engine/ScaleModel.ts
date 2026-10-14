import { Vector3 } from 'three'
import { AU_KM, KM_PER_UNIT } from '../astro/constants'

/**
 * Modèle d'échelle de l'atlas.
 *
 * - Distances héliocentriques : d(r) = A·(r / 1 UA)^p  (unités de scène « u »)
 * - Systèmes planétaires : proportions vraies (facteur X uniforme) jusqu'au rayon `linKm`
 *   (lunes régulières), puis compression en loi de puissance jusqu'à la sphère de Hill,
 *   qui est ramenée au rayon alloué `alloc` (sans chevauchement avec les orbites voisines).
 * - Mode réel : A = 149,6, p = 1, X = 1 (1 u = 10⁶ km), aucune compression.
 *
 * Les paramètres sont interpolés en espace logarithmique pour une transition fluide.
 */
export interface ScaleParams {
  A: number
  p: number
  X: number
}

export const ATLAS: ScaleParams = { A: 100, p: 0.5, X: 8 }
export const REAL: ScaleParams = { A: AU_KM / KM_PER_UNIT, p: 1, X: 1 }

export interface LocalSystem {
  id: string
  /** demi-grand axe héliocentrique moyen (km) — pour l'allocation */
  aKm: number
  /** rayon de la zone en proportions vraies (km) */
  linKm: number
  /** sphère d'influence (km) */
  soiKm: number
  /** rayon alloué en mode atlas (u) — calculé */
  allocAtlas: number
}

const SYSTEMS: Omit<LocalSystem, 'allocAtlas'>[] = [
  { id: 'mercury', aKm: 0.387 * AU_KM, linKm: 2e4, soiKm: 1.75e5 },
  { id: 'venus', aKm: 0.723 * AU_KM, linKm: 4e4, soiKm: 1.0e6 },
  { id: 'earth', aKm: 1.0 * AU_KM, linKm: 4.3e5, soiKm: 1.5e6 },
  { id: 'mars', aKm: 1.524 * AU_KM, linKm: 2.5e4, soiKm: 1.08e6 },
  { id: 'jupiter', aKm: 5.203 * AU_KM, linKm: 2.0e6, soiKm: 5.3e7 },
  { id: 'saturn', aKm: 9.537 * AU_KM, linKm: 1.35e6, soiKm: 6.5e7 },
  { id: 'uranus', aKm: 19.19 * AU_KM, linKm: 6.1e5, soiKm: 7.0e7 },
  { id: 'neptune', aKm: 30.07 * AU_KM, linKm: 3.6e5, soiKm: 1.16e8 },
  { id: 'pluto', aKm: 39.48 * AU_KM, linKm: 6.6e4, soiKm: 6.0e6 },
  { id: 'eris', aKm: 67.9 * AU_KM, linKm: 4.0e4, soiKm: 8.0e6 },
  { id: 'haumea', aKm: 43.1 * AU_KM, linKm: 5.5e4, soiKm: 7.0e6 },
  { id: 'makemake', aKm: 45.4 * AU_KM, linKm: 2.5e4, soiKm: 7.0e6 },
]
const PLANET_SEQUENCE = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto']

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const logLerp = (a: number, b: number, t: number) => Math.exp(lerp(Math.log(a), Math.log(b), t))
export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export class ScaleModel {
  /** 0 = atlas, 1 = réel */
  t = 0
  target = 0
  readonly params: ScaleParams = { ...ATLAS }
  readonly systems = new Map<string, LocalSystem>()
  /** version incrémentée à chaque changement de paramètres (pour invalider les caches) */
  version = 0

  constructor() {
    const dAtlas = (aKm: number) => ATLAS.A * Math.pow(aKm / AU_KM, ATLAS.p)
    for (const s of SYSTEMS) {
      const i = PLANET_SEQUENCE.indexOf(s.id)
      let alloc = 8 * ATLAS.X * (s.linKm / KM_PER_UNIT)
      if (i >= 0) {
        const d = dAtlas(s.aKm)
        const gaps: number[] = []
        if (i > 0) gaps.push(d - dAtlas(SYSTEMS.find((x) => x.id === PLANET_SEQUENCE[i - 1])!.aKm))
        if (i < PLANET_SEQUENCE.length - 1) gaps.push(dAtlas(SYSTEMS.find((x) => x.id === PLANET_SEQUENCE[i + 1])!.aKm) - d)
        alloc = Math.min(alloc, 0.42 * Math.min(...gaps))
      }
      alloc = Math.max(alloc, 1.25 * ATLAS.X * (s.linKm / KM_PER_UNIT))
      this.systems.set(s.id, { ...s, allocAtlas: alloc })
    }
  }

  get mode(): 'atlas' | 'real' {
    return this.target < 0.5 ? 'atlas' : 'real'
  }

  setMode(mode: 'atlas' | 'real'): void {
    this.target = mode === 'atlas' ? 0 : 1
  }

  /** Avance la transition ; retourne vrai si les paramètres ont changé. */
  update(dt: number): boolean {
    if (this.t === this.target) return false
    const speed = dt / 2.4
    this.t = this.target > this.t ? Math.min(this.target, this.t + speed) : Math.max(this.target, this.t - speed)
    const e = this.t * this.t * (3 - 2 * this.t)
    this.params.A = logLerp(ATLAS.A, REAL.A, e)
    this.params.p = lerp(ATLAS.p, REAL.p, e)
    this.params.X = logLerp(ATLAS.X, REAL.X, e)
    this.version++
    return true
  }

  /** Facteur d'interpolation lissé courant (0 atlas → 1 réel). */
  get blend(): number {
    return this.t * this.t * (3 - 2 * this.t)
  }

  /** Distance héliocentrique affichée (u) pour r en km. */
  helioDistance(rKm: number): number {
    return this.params.A * Math.pow(rKm / AU_KM, this.params.p)
  }

  /** Inverse de helioDistance. */
  helioDistanceInverse(d: number): number {
    return AU_KM * Math.pow(d / this.params.A, 1 / this.params.p)
  }

  /** Position héliocentrique (km) → position affichée (u), direction conservée. */
  mapHelio(v: Vector3, out: Vector3): Vector3 {
    const r = v.length()
    if (r === 0) return out.set(0, 0, 0)
    return out.copy(v).multiplyScalar(this.helioDistance(r) / r)
  }

  /** Rayon affiché (u) d'un corps de rayon R (km). */
  radius(rKm: number): number {
    return (rKm / KM_PER_UNIT) * this.params.X
  }

  /** Rayon affiché du Soleil (cohérent avec la compression héliocentrique). */
  sunRadius(rKm: number): number {
    return this.helioDistance(rKm)
  }

  private localParams(sys: LocalSystem): { lin: number; s: number } {
    const X = this.params.X
    const lin = X * (sys.linKm / KM_PER_UNIT)
    const alloc = logLerp(sys.allocAtlas, sys.soiKm / KM_PER_UNIT, this.blend)
    let s = Math.log(alloc / lin) / Math.log(sys.soiKm / sys.linKm)
    s = Math.min(1, Math.max(0.06, s))
    return { lin, s }
  }

  /** Distance planétocentrique affichée (u) pour une distance ρ (km) dans le système `id`. */
  localDistance(id: string, rhoKm: number): number {
    const sys = this.systems.get(id)
    if (!sys) return this.params.X * (rhoKm / KM_PER_UNIT)
    if (rhoKm <= sys.linKm) return this.params.X * (rhoKm / KM_PER_UNIT)
    const { lin, s } = this.localParams(sys)
    return lin * Math.pow(rhoKm / sys.linKm, s)
  }

  /** Vecteur planétocentrique (km) → décalage affiché (u). */
  mapLocal(id: string, rel: Vector3, out: Vector3): Vector3 {
    const rho = rel.length()
    if (rho === 0) return out.set(0, 0, 0)
    return out.copy(rel).multiplyScalar(this.localDistance(id, rho) / rho)
  }

  /** Paramètres locaux exposés aux shaders : [X/10⁶, lin(u), linKm, s] */
  localUniform(id: string, out: number[]): number[] {
    const sys = this.systems.get(id)
    if (!sys) {
      out[0] = this.params.X / KM_PER_UNIT
      out[1] = 1e30
      out[2] = 1e30
      out[3] = 1
      return out
    }
    const { lin, s } = this.localParams(sys)
    out[0] = this.params.X / KM_PER_UNIT
    out[1] = lin
    out[2] = sys.linKm
    out[3] = s
    return out
  }
}
