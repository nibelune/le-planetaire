import {
  AdditiveBlending,
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  ShaderMaterial,
  Vector2,
  type Blending,
  type PerspectiveCamera,
} from 'three'
import { LINE_FRAG, LINE_VERT } from '../shaders/lines'

export const LINE_MODE = { trail: 0, track: 1, plain: 2 } as const

/** Résolution partagée par toutes les lignes (pixels physiques). */
export const lineResolution = new Vector2(1, 1)

const _mvp = new Matrix4()
/** Segments par paquet pour le tri grossier de distanceTo (sphère englobante de chaque paquet). */
const CHUNK = 32

export interface FatLineOptions {
  color?: string | Color
  width?: number
  opacity?: number
  mode?: number
  /** exposant de l'estompage (orbites) ou durée de la traînée en jours (trajectoires) */
  trail?: number
  /** longueur de la traînée lumineuse, en fraction d'orbite (orbites fermées) */
  trailLength?: number
  minAlpha?: number
  blending?: Blending
  /** profil adouci : halo gaussien sur toute la largeur */
  soft?: boolean
}

/**
 * Polyligne épaisse en espace écran. Positions en Float32 relatives à l'objet,
 * `params` : paramètre scalaire par sommet (phase d'orbite ou date) pour l'estompage.
 */
export class FatLine extends Mesh<InstancedBufferGeometry, ShaderMaterial> {
  private capacity = 0
  /** sphères englobantes des paquets de segments (x, y, z, rayon), coordonnées de l'objet */
  private chunks = new Float32Array(0)

  constructor(opts: FatLineOptions = {}) {
    const geo = new InstancedBufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3))
    geo.setIndex([0, 1, 2, 2, 1, 3])
    const mat = new ShaderMaterial({
      vertexShader: LINE_VERT,
      fragmentShader: LINE_FRAG,
      uniforms: {
        uResolution: { value: lineResolution },
        uWidth: { value: opts.width ?? 1.4 },
        uDepthBias: { value: 0 },
        uColor: { value: new Color(opts.color ?? '#ffffff') },
        uOpacity: { value: opts.opacity ?? 1 },
        uHead: { value: 0 },
        uTrail: { value: opts.trail ?? 1.6 },
        uTrailLen: { value: opts.trailLength ?? 1 },
        uOrbitOn: { value: 1 },
        uTrailOn: { value: 1 },
        uMinAlpha: { value: opts.minAlpha ?? 0.12 },
        uMode: { value: opts.mode ?? LINE_MODE.trail },
        uSoft: { value: opts.soft ? 1 : 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: opts.blending ?? AdditiveBlending,
    })
    super(geo, mat)
    this.frustumCulled = false
    this.matrixAutoUpdate = true
  }

  get uniforms() {
    return this.material.uniforms
  }

  /** Affichage du tracé complet et de la traînée lumineuse (indépendants, 0 → 1 pour les fondus). */
  setParts(orbit: number, trail: number): void {
    this.material.uniforms.uOrbitOn.value = orbit
    this.material.uniforms.uTrailOn.value = trail
  }

  /**
   * Définit la polyligne. `pos` : n×3, `params` : n. Si `closed`, le dernier point est relié au premier.
   */
  setPoints(pos: Float32Array, params: Float32Array, closed: boolean, count = params.length): void {
    const segs = closed ? count : count - 1
    if (segs <= 0) {
      this.geometry.instanceCount = 0
      return
    }
    if (segs > this.capacity) {
      this.capacity = Math.ceil(segs * 1.25)
      this.geometry.setAttribute('instanceStart', new InstancedBufferAttribute(new Float32Array(this.capacity * 3), 3))
      this.geometry.setAttribute('instanceEnd', new InstancedBufferAttribute(new Float32Array(this.capacity * 3), 3))
      this.geometry.setAttribute('instanceParam', new InstancedBufferAttribute(new Float32Array(this.capacity * 2), 2))
    }
    const s = this.geometry.getAttribute('instanceStart') as InstancedBufferAttribute
    const e = this.geometry.getAttribute('instanceEnd') as InstancedBufferAttribute
    const p = this.geometry.getAttribute('instanceParam') as InstancedBufferAttribute
    const sa = s.array as Float32Array
    const ea = e.array as Float32Array
    const pa = p.array as Float32Array
    for (let k = 0; k < segs; k++) {
      const a = k
      const b = (k + 1) % count
      sa[k * 3] = pos[a * 3]
      sa[k * 3 + 1] = pos[a * 3 + 1]
      sa[k * 3 + 2] = pos[a * 3 + 2]
      ea[k * 3] = pos[b * 3]
      ea[k * 3 + 1] = pos[b * 3 + 1]
      ea[k * 3 + 2] = pos[b * 3 + 2]
      pa[k * 2] = params[a]
      // fermeture : le paramètre « suivant » du dernier segment boucle (phase + 1)
      pa[k * 2 + 1] = b === 0 && closed ? params[b] + 1 : params[b]
    }
    s.needsUpdate = true
    e.needsUpdate = true
    p.needsUpdate = true
    s.clearUpdateRanges()
    e.clearUpdateRanges()
    p.clearUpdateRanges()
    s.addUpdateRange(0, segs * 3)
    e.addUpdateRange(0, segs * 3)
    p.addUpdateRange(0, segs * 2)
    this.geometry.instanceCount = segs
    this.updateChunks(sa, ea, segs)
  }

  private updateChunks(sa: Float32Array, ea: Float32Array, segs: number): void {
    const count = Math.ceil(segs / CHUNK)
    if (this.chunks.length < count * 4) this.chunks = new Float32Array(count * 4)
    const c = this.chunks
    for (let j = 0; j < count; j++) {
      const k0 = j * CHUNK
      const k1 = Math.min(segs, k0 + CHUNK)
      let cx = 0
      let cy = 0
      let cz = 0
      for (let k = k0; k < k1; k++) {
        cx += sa[k * 3] + ea[k * 3]
        cy += sa[k * 3 + 1] + ea[k * 3 + 1]
        cz += sa[k * 3 + 2] + ea[k * 3 + 2]
      }
      const m = 2 * (k1 - k0)
      cx /= m
      cy /= m
      cz /= m
      let r2 = 0
      for (let k = k0; k < k1; k++) {
        r2 = Math.max(
          r2,
          (sa[k * 3] - cx) ** 2 + (sa[k * 3 + 1] - cy) ** 2 + (sa[k * 3 + 2] - cz) ** 2,
          (ea[k * 3] - cx) ** 2 + (ea[k * 3 + 1] - cy) ** 2 + (ea[k * 3 + 2] - cz) ** 2,
        )
      }
      c.set([cx, cy, cz, Math.sqrt(r2)], j * 4)
    }
  }

  /** Opacité du tracé au paramètre donné, comme dans LINE_FRAG (hors opacité globale et anticrénelage). */
  alphaAt(param: number): number {
    const u = this.material.uniforms
    const orbitOn = u.uOrbitOn.value as number
    const trailOn = u.uTrailOn.value as number
    const minA = u.uMinAlpha.value as number
    const mode = u.uMode.value as number
    if (mode === LINE_MODE.trail) {
      const behind = (((u.uHead.value - param) % 1) + 1) % 1
      const t = Math.min(1, behind / u.uTrailLen.value)
      const trail = Math.pow(1 - t, u.uTrail.value) * trailOn
      const base = orbitOn * (0.42 + (minA - 0.42) * trailOn)
      return base + (1 - base) * trail
    }
    if (mode === LINE_MODE.track) {
      const age = u.uHead.value - param
      const past = age >= 0 ? 1 : 0
      const lo = 0.22 + 0.2 * past
      const base = orbitOn * (lo + (minA * (1 + past) - lo) * trailOn)
      const trail = past * trailOn * (1 - Math.min(1, Math.max(0, age / u.uTrail.value)))
      return base + (1 - base) * trail
    }
    return orbitOn
  }

  /**
   * Distance écran (pixels CSS) entre le point (x, y) et la partie du tracé dont l'opacité dépasse `minAlpha`,
   * ou Infinity. Sert à rendre les orbites et les trajectoires cliquables. Les paquets de segments dont la sphère
   * englobante passe à plus de `maxPx` du point ne sont pas examinés.
   */
  distanceTo(
    x: number,
    y: number,
    camera: PerspectiveCamera,
    viewport: { w: number; h: number },
    minAlpha: number,
    maxPx = Infinity,
  ): number {
    const opacity = this.material.uniforms.uOpacity.value as number
    const n = this.geometry.instanceCount
    if (!this.visible || opacity < minAlpha || !n) return Infinity
    const sa = this.geometry.getAttribute('instanceStart')?.array as Float32Array | undefined
    const ea = this.geometry.getAttribute('instanceEnd')?.array as Float32Array | undefined
    const pa = this.geometry.getAttribute('instanceParam')?.array as Float32Array | undefined
    if (!sa || !ea) return Infinity
    this.updateWorldMatrix(true, false)
    _mvp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.matrixWorld)
    const m = _mvp.elements
    const near = camera.near
    const hw = viewport.w / 2
    const hh = viewport.h / 2
    // projection d'un sommet en pixels CSS ; w ≤ near : derrière la caméra
    let px = 0
    let py = 0
    let pw = 0
    const project = (arr: Float32Array, i: number): void => {
      const vx = arr[i]
      const vy = arr[i + 1]
      const vz = arr[i + 2]
      pw = m[3] * vx + m[7] * vy + m[11] * vz + m[15]
      px = ((m[0] * vx + m[4] * vy + m[8] * vz + m[12]) / pw + 1) * hw
      py = (1 - (m[1] * vx + m[5] * vy + m[9] * vz + m[13]) / pw) * hh
    }
    // rayon apparent d'une sphère : rayon × échelle de l'objet × focale (en pixels) / w
    const focal = camera.projectionMatrix.elements[5] * hh
    const we = this.matrixWorld.elements
    const ws = Math.max(Math.hypot(we[0], we[1], we[2]), Math.hypot(we[4], we[5], we[6]), Math.hypot(we[8], we[9], we[10]))
    const chunks = this.chunks
    const nChunks = Math.min(Math.ceil(n / CHUNK), chunks.length / 4)
    let best = Infinity
    // polyligne : le début d'un segment est la fin du précédent, projeté une seule fois
    let ex = 0
    let ey = 0
    let ew = 0
    for (let k = 0; k < n; k++) {
      const i = k * 3
      // début de paquet : écarté d'emblée s'il est loin du pointeur et entièrement devant la caméra
      if (k % CHUNK === 0 && k / CHUNK < nChunks && maxPx < Infinity) {
        const j = (k / CHUNK) * 4
        const r = chunks[j + 3] * ws
        const vx = chunks[j]
        const vy = chunks[j + 1]
        const vz = chunks[j + 2]
        const w = m[3] * vx + m[7] * vy + m[11] * vz + m[15]
        if (w > r + near) {
          const cx = ((m[0] * vx + m[4] * vy + m[8] * vz + m[12]) / w + 1) * hw
          const cy = (1 - (m[1] * vx + m[5] * vy + m[9] * vz + m[13]) / w) * hh
          if (Math.hypot(cx - x, cy - y) > (r * focal) / (w - r) + maxPx) {
            k += CHUNK - 1
            continue
          }
        }
      }
      let ax: number, ay: number, aw: number
      if (k % CHUNK !== 0 && sa[i] === ea[i - 3] && sa[i + 1] === ea[i - 2] && sa[i + 2] === ea[i - 1]) {
        ax = ex
        ay = ey
        aw = ew
      } else {
        project(sa, i)
        ax = px
        ay = py
        aw = pw
      }
      project(ea, i)
      ex = px
      ey = py
      ew = pw
      // segments traversant le plan de la caméra : ignorés
      if (aw <= near || ew <= near) continue
      const dx = ex - ax
      const dy = ey - ay
      const len2 = dx * dx + dy * dy
      const t = len2 > 0 ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / len2)) : 0
      const d = Math.hypot(ax + t * dx - x, ay + t * dy - y)
      // l'opacité le long du tracé n'est évaluée que pour un segment plus proche que les précédents
      if (d < best && (!pa || this.alphaAt(pa[k * 2]) * opacity >= minAlpha)) best = d
    }
    return best
  }

  /** Segments disjoints (paires de points). */
  setSegments(start: Float32Array, end: Float32Array, count: number): void {
    if (count > this.capacity) {
      this.capacity = count
      this.geometry.setAttribute('instanceStart', new InstancedBufferAttribute(new Float32Array(count * 3), 3))
      this.geometry.setAttribute('instanceEnd', new InstancedBufferAttribute(new Float32Array(count * 3), 3))
      this.geometry.setAttribute('instanceParam', new InstancedBufferAttribute(new Float32Array(count * 2), 2))
    }
    ;(this.geometry.getAttribute('instanceStart').array as Float32Array).set(start.subarray(0, count * 3))
    ;(this.geometry.getAttribute('instanceEnd').array as Float32Array).set(end.subarray(0, count * 3))
    this.geometry.getAttribute('instanceStart').needsUpdate = true
    this.geometry.getAttribute('instanceEnd').needsUpdate = true
    this.geometry.instanceCount = count
  }

  dispose(): void {
    this.geometry.dispose()
    this.material.dispose()
  }
}
