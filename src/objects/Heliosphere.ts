import {
  AdditiveBlending,
  BufferAttribute,
  Color,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type PerspectiveCamera,
} from 'three'
import { fitShell, NORTH, NOSE, SHELL_COLORS, shellRadius, TAIL_AU, type ShellKind, type ShellModel } from '../astro/heliosphere'
import { HELIO_FRAG, HELIO_VERT } from '../shaders/heliosphere'

/**
 * Rendu de l'héliosphère (modèle des frontières : astro/heliosphere.ts) : deux voiles translucides, lumineux
 * par la tranche, recalculés à chaque changement d'échelle ; cliquables par leur liseré.
 */

const SHELLS: { kind: ShellKind; opacity: number; rimPow: number }[] = [
  // liserés fins et discrets ; le choc terminal, intérieur, plus ténu encore
  { kind: 'termination', opacity: 0.2, rimPow: 7 },
  { kind: 'heliopause', opacity: 0.5, rimPow: 5 },
]

/** Mise en évidence (survol, sélection) : éclat multiplié, en fondu. */
const GLOW_GAIN = 0.9
/** Tolérance (pixels CSS) du clic sur un liseré. */
const PICK_PX = 8

interface Shell {
  model: ShellModel
  mesh: Mesh<SphereGeometry, ShaderMaterial>
  /** directions unitaires (scène) et distances vraies (UA) des sommets */
  dirs: Float32Array
  radii: Float32Array
  /** effacement de la queue, par sommet */
  fade: Float32Array
  /** point d'ancrage de l'étiquette : flanc nord (UA, direction) */
  labelDir: Vector3
  labelAU: number
  /** mise en évidence animée (0 → 1) */
  glow: number
}

export class Heliosphere {
  readonly group = new Group()
  readonly shells: Shell[] = []
  private builtVersion = -1
  /** position des étiquettes (relative à l'origine), mise à jour à chaque image */
  readonly labels: { kind: ShellKind; pos: Vector3; opacity: number }[] = []

  constructor() {
    // sphère dont l'axe des pôles est l'axe nez–queue : anneaux à ψ constant, sommets serrés près de l'axe
    const toScene = new Matrix4().makeBasis(NOSE.clone().cross(NORTH).normalize(), NOSE, NORTH)
    for (const s of SHELLS) {
      const model = fitShell(s.kind)
      const geo = new SphereGeometry(1, 128, 96)
      const n = geo.attributes.position.count
      const dirs = new Float32Array(n * 3)
      const radii = new Float32Array(n)
      const fade = new Float32Array(n)
      const v = new Vector3()
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(geo.attributes.position, i).applyMatrix4(toScene).normalize()
        dirs.set([v.x, v.y, v.z], i * 3)
        radii[i] = shellRadius(model, v)
        // la queue s'efface bien avant son extrémité tracée (sommets de plus en plus espacés vers l'axe)
        fade[i] = (1 - smooth(model.nose * 1.5, TAIL_AU * 0.6, radii[i])) ** 2
      }
      geo.setAttribute('aFade', new BufferAttribute(fade, 1))
      const mat = new ShaderMaterial({
        vertexShader: HELIO_VERT,
        fragmentShader: HELIO_FRAG,
        uniforms: { uColor: { value: new Color(SHELL_COLORS[s.kind]) }, uOpacity: { value: 0 }, uRimPow: { value: s.rimPow } },
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: AdditiveBlending,
      })
      const mesh = new Mesh(geo, mat)
      mesh.frustumCulled = false
      mesh.renderOrder = -10
      this.group.add(mesh)
      const labelDir = NORTH.clone()
      this.shells.push({ model, mesh, dirs, radii, fade, labelDir, labelAU: shellRadius(model, labelDir), glow: 0 })
      this.labels.push({ kind: s.kind, pos: new Vector3(), opacity: 0 })
    }
    this.baseOpacity = SHELLS.map((s) => s.opacity)
  }

  private baseOpacity: number[]

  /** Distance affichée (u) d'une distance héliocentrique en UA : A·r^p (compression de l'atlas). */
  private static display(A: number, p: number, rAU: number): number {
    return A * Math.pow(rAU, p)
  }

  /**
   * sunOffset : position du Soleil relative à l'origine ; camToSun : distance caméra–Soleil (u) ;
   * weight : poids du calque. La bulle n'apparaît que de loin (de l'intérieur, elle voilerait le ciel).
   */
  update(
    sunOffset: Vector3,
    camPos: Vector3,
    A: number,
    p: number,
    scaleVersion: number,
    weight: number,
    highlight: { selected: string | null; hovered: string | null },
    dt: number,
  ): void {
    const camToSun = camPos.distanceTo(sunOffset)
    const noseDisplay = Heliosphere.display(A, p, this.shells[0].model.nose)
    // à peine esquissée en vue d'ensemble, entière quand on s'éloigne
    const far = smooth(1.3, 2.6, camToSun / noseDisplay)
    const vis = weight * far
    _dir.subVectors(camPos, sunOffset).normalize()
    this.group.visible = vis > 0.003
    this.group.position.copy(sunOffset)
    if (scaleVersion !== this.builtVersion && this.group.visible) {
      this.builtVersion = scaleVersion
      for (const sh of this.shells) {
        const pos = sh.mesh.geometry.attributes.position as BufferAttribute
        const arr = pos.array as Float32Array
        for (let i = 0; i < sh.radii.length; i++) {
          const d = Heliosphere.display(A, p, sh.radii[i])
          arr[i * 3] = sh.dirs[i * 3] * d
          arr[i * 3 + 1] = sh.dirs[i * 3 + 1] * d
          arr[i * 3 + 2] = sh.dirs[i * 3 + 2] * d
        }
        pos.needsUpdate = true
        sh.mesh.geometry.computeVertexNormals()
      }
    }
    this.shells.forEach((sh, k) => {
      // vue de l'intérieur, l'enveloppe voilerait tout le ciel : elle ne se dessine que vue du dehors
      const inside = camToSun / Heliosphere.display(A, p, shellRadius(sh.model, _dir))
      const outside = smooth(0.85, 1.4, inside)
      const target = highlight.selected === sh.model.kind || highlight.hovered === sh.model.kind ? 1 : 0
      sh.glow = target + (sh.glow - target) * Math.exp(-dt / (target > sh.glow ? 0.12 : 0.3))
      sh.mesh.material.uniforms.uOpacity.value = this.baseOpacity[k] * vis * (0.1 + 0.9 * outside) * (1 + GLOW_GAIN * sh.glow)
      const l = this.labels[k]
      l.pos.copy(sh.labelDir).multiplyScalar(Heliosphere.display(A, p, sh.labelAU)).add(sunOffset)
      l.opacity = vis * outside
    })
  }

  /** Distance (u) du Soleil à la frontière dans la direction `dir` (unitaire) : cadrage des vols. */
  static displayRadius(kind: ShellKind, dir: Vector3, A: number, p: number): number {
    return Heliosphere.display(A, p, shellRadius(fitShell(kind), dir))
  }

  /**
   * Frontière dont le liseré passe sous le pointeur (pixels CSS), à quelques pixels près : sommets vus par la
   * tranche (les seuls lumineux), hors de la queue effacée. Le calcul est réutilisé tant que rien n'a bougé.
   */
  pick(x: number, y: number, camera: PerspectiveCamera, viewport: { w: number; h: number }): ShellKind | null {
    if (!this.group.visible) return null
    const c = this.pickCache
    const key = camera.matrixWorld.elements.reduce((s, v) => s + v, 0) + this.builtVersion
    if (Math.abs(x - c.x) + Math.abs(y - c.y) < 1 && key === c.key) return c.kind
    let best: ShellKind | null = null
    let bestD = PICK_PX
    const camPos = camera.position
    for (const sh of this.shells) {
      if (sh.mesh.material.uniforms.uOpacity.value < 0.08) continue
      const pos = sh.mesh.geometry.attributes.position.array as Float32Array
      const nrm = sh.mesh.geometry.attributes.normal.array as Float32Array
      for (let i = 0; i < sh.radii.length; i++) {
        if (sh.fade[i] < 0.3) continue
        _w.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).add(this.group.position)
        _v.subVectors(camPos, _w)
        const len = _v.length()
        const facing = Math.abs(nrm[i * 3] * _v.x + nrm[i * 3 + 1] * _v.y + nrm[i * 3 + 2] * _v.z) / Math.max(len, 1e-30)
        if (facing > 0.18) continue
        _w.project(camera)
        if (_w.z > 1) continue
        const d = Math.hypot(((_w.x + 1) / 2) * viewport.w - x, ((1 - _w.y) / 2) * viewport.h - y)
        if (d < bestD) {
          bestD = d
          best = sh.model.kind
        }
      }
    }
    Object.assign(c, { x, y, key, kind: best })
    return best
  }
  private pickCache = { x: NaN, y: NaN, key: NaN, kind: null as ShellKind | null }

  dispose(): void {
    for (const sh of this.shells) {
      sh.mesh.geometry.dispose()
      sh.mesh.material.dispose()
    }
  }
}

const _dir = new Vector3()
const _v = new Vector3()
const _w = new Vector3()

function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
