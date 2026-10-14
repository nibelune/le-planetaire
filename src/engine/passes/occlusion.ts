import { SATELLITES } from '../../data/satellites'
import { SPACECRAFT } from '../../data/spacecraft'
import type { BodyNode } from '../BodyNode'
import { smoothstep } from '../ScaleModel'

/** Rapport entre le disque opaque d'un corps et son rayon affiché (sondes, satellites : corps sans perches ni ailes). */
const CRAFT_SOLID = new Map([...SPACECRAFT, ...SATELLITES].map((s) => [s.id, (0.6 * s.frameM) / s.radiusM]))

export function occluderFactor(d: BodyNode): number {
  if (d.kind === 'spacecraft' || d.kind === 'satellite') return CRAFT_SOLID.get(d.id) ?? 0.2
  return d.view?.eqFactor ?? 1
}

const occluders: BodyNode[] = []

/**
 * Occultation écran progressive. Un corps n'est masqué que par un globe opaque plus proche
 * de la caméra ET plus grand que lui à l'écran (une lune devant Saturne ne cache pas Saturne).
 * La part masquée croît continûment à mesure que son disque passe derrière le limbe.
 */
export function computeOcclusion(nodes: BodyNode[]): void {
  occluders.length = 0
  for (const n of nodes) {
    const solid = !!(n.view || n.sun || n.minor || n.craft?.model?.root.visible || n.sat?.model?.root.visible)
    n.occluder = n.inFront && n.fade > 0.2 && n.sr > 2 && solid
    if (n.occluder) occluders.push(n)
  }
  for (const n of nodes) {
    let occ = 0
    if (n.inFront) {
      for (const d of occluders) {
        if (d === n || d.depth >= n.depth) continue
        const r = d.sr * occluderFactor(d)
        if (n.sr >= r * 0.85) continue
        const dist = Math.hypot(n.sx - d.sx, n.sy - d.sy)
        // 0 quand le disque touche le limbe de l'extérieur, 1 une fois entièrement passé derrière
        const o = smoothstep(0, 2 * n.sr + 12, r - dist + n.sr)
        if (o > occ) occ = o
        if (occ >= 1) break
      }
    }
    n.occlusion = occ
    n.occluded = occ > 0.5
  }
}

/** Part masquée d'un point du ciel (étoile à l'infini) par les globes, de 0 à 1. */
export function skyOcclusion(nodes: BodyNode[], x: number, y: number): number {
  let occ = 0
  for (const d of nodes) {
    if (!d.occluder) continue
    const r = d.sr * occluderFactor(d)
    occ = Math.max(occ, smoothstep(-2, 10, r - Math.hypot(x - d.sx, y - d.sy)))
    if (occ >= 1) break
  }
  return occ
}

/** Corps sous le curseur (pixels CSS), par proximité écran : disque survolé le plus proche, sinon le plus près. */
export function pickNode(nodes: BodyNode[], x: number, y: number): BodyNode | null {
  let best: BodyNode | null = null
  let bestScore = Infinity
  for (const n of nodes) {
    // régions (héliosphère) : centrées sur le Soleil, désignées par leur liseré ou leur nom
    if (!n.onScreen || n.fade < 0.3 || n.occluded || n.def.kind === 'region') continue
    const d = Math.hypot(n.sx - x, n.sy - y)
    const radius = Math.max(n.sr, 0) + 10
    if (d > radius) continue
    const inside = d <= n.sr
    const score = inside ? n.depth * 1e-9 : 1 + d / radius + n.def.priority * 0.05
    if (score < bestScore) {
      bestScore = score
      best = n
    }
  }
  return best
}
