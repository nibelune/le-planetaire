import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three'
import { AU_KM } from '../astro/constants'
import type { ScaleModel } from '../engine/ScaleModel'
import { COMA_FRAG, TAIL_FRAG, TAIL_VERT } from '../shaders/comet'
import { SPRITE_VERT } from '../shaders/common'

const SEG = 56
const RAD = 14

function tubeGeometry(): BufferGeometry {
  const g = new BufferGeometry()
  const n = (SEG + 1) * (RAD + 1)
  g.setAttribute('position', new Float32BufferAttribute(new Float32Array(n * 3), 3))
  g.setAttribute('normal', new Float32BufferAttribute(new Float32Array(n * 3), 3))
  const tail = new Float32Array(n * 2)
  const idx: number[] = []
  for (let i = 0; i <= SEG; i++) {
    for (let j = 0; j <= RAD; j++) {
      const k = i * (RAD + 1) + j
      tail[k * 2] = i / SEG
      tail[k * 2 + 1] = j / RAD
      if (i < SEG && j < RAD) {
        const a = k
        const b = k + RAD + 1
        idx.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
  }
  g.setAttribute('aTail', new Float32BufferAttribute(tail, 2))
  g.setIndex(idx)
  return g
}

const _a = new Vector3()
const _b = new Vector3()
const _u = new Vector3()
const _w = new Vector3()
const _dir = new Vector3()
const _p = new Vector3()
const _d = new Vector3()

interface Tail {
  mesh: Mesh<BufferGeometry, ShaderMaterial>
  centers: Vector3[]
  widths: number[]
}

/**
 * Activité d'une comète (0 = noyau inerte) selon sa distance au Soleil : la glace se sublime à l'approche
 * du Soleil (chevelure et queues), plus rien au-delà de 5 à 6 UA. `base` : activité propre de la comète.
 */
export function cometActivity(base: number, rAU: number): number {
  return base * Math.min(3, Math.pow(2.6 / Math.max(rAU, 0.25), 2)) * (1 - smooth(3.5, 6, rAU))
}

/** Seuils d'activité : comète active (chevelure et queues), faiblement active. */
export const COMET_ACTIVE = 0.3
export const COMET_WEAK = 0.03

/** Coma et queues (ionique et de poussières) d'une comète. */
export class CometView {
  readonly group = new Group()
  readonly coma: Mesh<PlaneGeometry, ShaderMaterial>
  private ion: Tail
  private dust: Tail
  activityNow = 0

  constructor(
    readonly activity: number,
    resolution: Vector2,
  ) {
    const make = (color: Color, streaks: boolean): Tail => {
      const mat = new ShaderMaterial({
        vertexShader: TAIL_VERT,
        fragmentShader: TAIL_FRAG,
        uniforms: { uColor: { value: color }, uIntensity: { value: 1 }, uTime: { value: 0 }, uStreaks: { value: streaks ? 1 : 0 } },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
      })
      const mesh = new Mesh(tubeGeometry(), mat)
      mesh.frustumCulled = false
      mesh.renderOrder = 6
      this.group.add(mesh)
      return { mesh, centers: Array.from({ length: SEG + 1 }, () => new Vector3()), widths: new Array(SEG + 1).fill(0) }
    }
    this.ion = make(new Color(0.35, 0.62, 1.0), true)
    this.dust = make(new Color(1.0, 0.9, 0.72), false)
    this.coma = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        vertexShader: SPRITE_VERT,
        fragmentShader: COMA_FRAG,
        uniforms: {
          uScale: { value: 1 },
          uMinPx: { value: 4 },
          uResolution: { value: resolution },
          uColor: { value: new Color(0.75, 0.88, 1.0) },
          uIntensity: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    )
    this.coma.frustumCulled = false
    this.coma.renderOrder = 7
    this.group.add(this.coma)
  }

  /**
   * helio : position héliocentrique (km) ; vel : vitesse (km/j) ; display : position affichée du noyau (u) ;
   * origin : origine flottante (u). Les queues sont calculées en km puis compressées comme le reste de la scène.
   */
  update(helio: Vector3, vel: Vector3, display: Vector3, origin: Vector3, scale: ScaleModel, time: number, opacity: number): void {
    const rAU = helio.length() / AU_KM
    const act = opacity > 0.003 ? cometActivity(this.activity, rAU) : 0
    this.activityNow = act
    this.group.visible = act > 0.01 && opacity > 0.003
    if (!this.group.visible) return
    this.group.position.copy(display).sub(origin)

    const antiSun = _a.copy(helio).normalize()
    const vHat = _b.copy(vel).normalize()
    const kmToDisplay = scale.helioDistance(helio.length()) / helio.length()
    // queue ionique : droite, anti-solaire
    const ionLen = 4.0e7 * act
    const dustLen = 2.0e7 * act
    this.buildTail(this.ion, helio, antiSun, vHat, ionLen, 0.0, 6e5 * Math.sqrt(act), 0.04, scale, display, kmToDisplay)
    this.buildTail(this.dust, helio, antiSun, vHat, dustLen, 0.7, 1.5e6 * Math.sqrt(act), 0.12, scale, display, kmToDisplay)
    this.ion.mesh.material.uniforms.uTime.value = time
    this.dust.mesh.material.uniforms.uTime.value = time
    this.ion.mesh.material.uniforms.uIntensity.value = Math.min(0.55, 0.12 + act * 0.18) * opacity
    this.dust.mesh.material.uniforms.uIntensity.value = Math.min(0.32, 0.06 + act * 0.1) * opacity
    const cu = this.coma.material.uniforms
    cu.uScale.value = 6e5 * Math.sqrt(act) * kmToDisplay
    cu.uIntensity.value = Math.min(2.5, 0.6 + act) * opacity
  }

  private buildTail(
    t: Tail,
    helio: Vector3,
    antiSun: Vector3,
    vHat: Vector3,
    length: number,
    curvature: number,
    maxWidth: number,
    flare: number,
    scale: ScaleModel,
    display: Vector3,
    kmToDisplay: number,
  ): void {
    const pos = t.mesh.geometry.getAttribute('position') as Float32BufferAttribute
    const nor = t.mesh.geometry.getAttribute('normal') as Float32BufferAttribute
    // ligne centrale en km, puis compression héliocentrique
    _p.copy(helio)
    for (let i = 0; i <= SEG; i++) {
      const s = i / SEG
      _dir.copy(antiSun).multiplyScalar(1 - curvature * s * 0.6).addScaledVector(vHat, -curvature * s).normalize()
      if (i > 0) _p.addScaledVector(_dir, length / SEG)
      scale.mapHelio(_p, t.centers[i]).sub(display)
      t.widths[i] = maxWidth * (flare + (1 - flare) * Math.pow(s, 0.7)) * kmToDisplay
    }
    for (let i = 0; i <= SEG; i++) {
      const c = t.centers[i]
      const nxt = t.centers[Math.min(SEG, i + 1)]
      const prv = t.centers[Math.max(0, i - 1)]
      _d.subVectors(nxt, prv).normalize()
      _u.set(0, 1, 0).cross(_d)
      if (_u.lengthSq() < 1e-8) _u.set(1, 0, 0).cross(_d)
      _u.normalize()
      _w.crossVectors(_d, _u)
      for (let j = 0; j <= RAD; j++) {
        const ang = (j / RAD) * Math.PI * 2
        const cx = Math.cos(ang)
        const sy = Math.sin(ang)
        const k = i * (RAD + 1) + j
        const nx = _u.x * cx + _w.x * sy
        const ny = _u.y * cx + _w.y * sy
        const nz = _u.z * cx + _w.z * sy
        pos.setXYZ(k, c.x + nx * t.widths[i], c.y + ny * t.widths[i], c.z + nz * t.widths[i])
        nor.setXYZ(k, nx, ny, nz)
      }
    }
    pos.needsUpdate = true
    nor.needsUpdate = true
  }
}

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
