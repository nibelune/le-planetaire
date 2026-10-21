import { Vector3, type Group } from 'three'
import { relativePosition } from '../../astro/ephemeris'
import { FatLine, LINE_MODE } from '../../objects/FatLine'
import type { BodyNode } from '../BodyNode'
import type { FrameContext } from '../frame'
import { smoothstep } from '../ScaleModel'

const _v = new Vector3()

/** Constantes de temps (s) des fondus de mise en évidence : apparition vive, extinction plus lente. */
const FADE_IN_S = 0.1
const FADE_OUT_S = 0.25

/** Rapproche une valeur animée de sa cible (lissage exponentiel indépendant de la cadence). */
export function approach(value: number, target: number, dt: number): number {
  return target + (value - target) * Math.exp(-dt / (target > value ? FADE_IN_S : FADE_OUT_S))
}

/** Estompe les orbites héliocentriques en gros plan sur un corps (elles traverseraient l'écran). */
export function helioFadeFor(focus: BodyNode | undefined, camPos: Vector3): number {
  if (!focus || focus.kind === 'star' || focus.kind === 'spacecraft') return 1
  // autour d'un satellite artificiel : même contexte que sa planète
  if (focus.kind === 'satellite' && focus.parent) return helioFadeFor(focus.parent, camPos)
  return smoothstep(0.05, 0.3, camPos.length() / Math.max(focus.display.length(), 1e-9))
}

interface Yarn {
  line: FatLine
  version: number
  jd: number
  /** rayon moyen des orbites (u), pour le fondu selon la distance de la caméra */
  radius: number
}

/** Orbites tracées des corps, et « écheveau » des orbites des petites lunes du système actif. */
export class OrbitPass {
  private yarns = new Map<string, Yarn>()

  constructor(private group: Group) {}

  /** Écheveau des petites lunes d'une planète (orbites irrégulières, rétrogrades, inclinées). */
  addYarn(parentId: string, color: string): void {
    const line = new FatLine({ color, width: 0.7, opacity: 0.08, mode: LINE_MODE.plain })
    this.yarns.set(parentId, { line, version: -1, jd: NaN, radius: 1 })
    this.group.add(line)
  }

  update(nodes: BodyNode[], byId: Map<string, BodyNode>, ctx: FrameContext, systemWeight: (id: string) => number): void {
    const { layers, camera, origin, scale, jd, pixelRatio } = ctx
    const camPos = camera.position
    // en gros plan sur un corps, les orbites héliocentriques s'effacent
    const focusNode = ctx.focus ?? ctx.sunNode
    const camToFocus = camPos.length()
    const focusOrbitR = focusNode.kind === 'star' ? 1e9 : Math.max(focusNode.display.length(), 1e-9)
    const helioFade = focusNode.kind === 'star' ? 1 : smoothstep(0.05, 0.3, camToFocus / focusOrbitR)
    for (const n of nodes) {
      const o = n.orbit
      if (!o) continue
      const line = o.line
      const parentFade = n.fade
      const isHl = n.id === ctx.selectedId || n.id === ctx.hoveredId || n.id === ctx.focusId
      // comètes : orbite affichée seulement si active (près du Soleil) ou mise en avant
      const cometOk = n.def.kind !== 'comet' || isHl || (n.comet?.activityNow ?? 0) > 0.05
      o.show = approach(o.show, cometOk ? 1 : 0, ctx.dt)
      // survol et sélection : éclat et épaisseur en fondu
      o.glow = approach(o.glow, (n.id === ctx.selectedId && n.id !== ctx.focusId) || n.id === ctx.hoveredId ? 1 : 0, ctx.dt)
      const vis = layers.orbits + layers.trails > 0.003 && parentFade > 0.003 && o.show > 0.003
      line.visible = vis
      line.setParts(layers.orbits, layers.trails)
      if (!vis) continue
      o.update(jd, scale, n.system)
      const parent = n.parent ?? ctx.sunNode
      line.position.copy(parent.display).sub(origin)
      // estompe l'orbite du corps observé de très près (elle traverserait l'écran)
      const orbitR = Math.max(n.display.distanceTo(parent.display), 1e-9)
      const near = smoothstep(0.004, 0.04, n.camDist / orbitR)
      const hl = 1 + 0.8 * o.glow
      const kind = n.def.kind
      // orbites des planètes au-dessus des figures des constellations (Constellations : 0,11), quelle que soit la
      // richesse du ciel étoilé derrière
      const baseOp = kind === 'planet' ? 0.6 : kind === 'comet' ? 0.3 : kind === 'moon' ? (n.def.major ? 0.55 : 0.42) : kind === 'satellite' ? 0.4 : kind === 'dwarf' ? 0.32 : 0.22
      const context = kind === 'moon' || kind === 'satellite' ? 1 : helioFade
      line.uniforms.uOpacity.value = Math.min(1, baseOp * hl) * parentFade * near * context * o.show
      line.uniforms.uWidth.value = (kind === 'planet' ? 1.5 : 1.2) * (1 + 0.5 * o.glow) * pixelRatio
    }
    this.updateYarns(byId, ctx, systemWeight)
  }

  private updateYarns(byId: Map<string, BodyNode>, ctx: FrameContext, systemWeight: (id: string) => number): void {
    const { layers, scale, jd, origin, pixelRatio } = ctx
    const camPos = ctx.camera.position
    for (const [parentId, yarn] of this.yarns) {
      const parent = byId.get(parentId)!
      // l'écheveau apparaît et s'efface en fondu avec le système
      const weight = layers.orbits * layers.minorMoons * layers.moons * systemWeight(parentId)
      const active = weight > 0.003
      yarn.line.visible = active
      if (!active) continue
      yarn.line.position.copy(parent.display).sub(origin)
      // l'écheveau n'apparaît que lorsque la caméra embrasse le système entier
      const camToParent = _v.copy(parent.display).sub(origin).distanceTo(camPos)
      // … et seulement s'il est assez grand à l'écran (système actif vu de loin, après la simple sélection
      // d'une de ses lunes : il ferait une tache)
      const onScreen = smoothstep(40, 160, yarn.radius * parent.pxPerUnit)
      yarn.line.uniforms.uOpacity.value = 0.035 * smoothstep(0.25, 1.1, camToParent / yarn.radius) * weight * onScreen
      yarn.line.uniforms.uWidth.value = 0.8 * pixelRatio
      if (yarn.version === scale.version && Math.abs(jd - yarn.jd) < 20) continue
      yarn.version = scale.version
      yarn.jd = jd
      // petites lunes sans orbite propre (les irrégulières ; les intérieures ont leur tracé)
      const kids = parent.children.filter((c) => c.minor && !c.orbit && c.def.ephem.type === 'kepler')
      const SEG = 96
      const start = new Float32Array(kids.length * SEG * 3)
      const end = new Float32Array(kids.length * SEG * 3)
      let k = 0
      let rSum = 0
      const pts: Vector3[] = Array.from({ length: SEG }, () => new Vector3())
      for (const c of kids) {
        const e = c.def.ephem
        if (e.type !== 'kepler') continue
        const o = e.orbit
        const P = o.n ? (2 * Math.PI) / o.n : 1
        for (let i = 0; i < SEG; i++) {
          relativePosition(c.def, jd + (i / SEG) * P, pts[i])
          scale.mapLocal(parentId, pts[i], pts[i])
        }
        rSum += pts[0].length()
        for (let i = 0; i < SEG; i++) {
          const a = pts[i]
          const b = pts[(i + 1) % SEG]
          start.set([a.x, a.y, a.z], k * 3)
          end.set([b.x, b.y, b.z], k * 3)
          k++
        }
      }
      yarn.line.setSegments(start, end, k)
      yarn.radius = Math.max(1e-9, rSum / Math.max(1, kids.length))
    }
  }
}
