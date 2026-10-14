import {
  AdditiveBlending,
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector2,
  type Blending,
} from 'three'
import { LINE_FRAG, LINE_VERT } from '../shaders/lines'

export const LINE_MODE = { trail: 0, track: 1, plain: 2 } as const

/** Résolution partagée par toutes les lignes (pixels physiques). */
export const lineResolution = new Vector2(1, 1)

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
}

/**
 * Polyligne épaisse en espace écran. Positions en Float32 relatives à l'objet,
 * `params` : paramètre scalaire par sommet (phase d'orbite ou date) pour l'estompage.
 */
export class FatLine extends Mesh<InstancedBufferGeometry, ShaderMaterial> {
  private capacity = 0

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
        uColor: { value: new Color(opts.color ?? '#ffffff') },
        uOpacity: { value: opts.opacity ?? 1 },
        uHead: { value: 0 },
        uTrail: { value: opts.trail ?? 1.6 },
        uTrailLen: { value: opts.trailLength ?? 1 },
        uOrbitOn: { value: 1 },
        uTrailOn: { value: 1 },
        uMinAlpha: { value: opts.minAlpha ?? 0.12 },
        uMode: { value: opts.mode ?? LINE_MODE.trail },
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
