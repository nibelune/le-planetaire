import { CROSSINGS } from '../../astro/heliosphere'
import type { BodyNode } from '../BodyNode'
import type { LayerWeights } from '../layers'
import { smoothstep } from '../ScaleModel'

/**
 * Visibilité (0 → 1) de chaque corps : calques en fondu, lunes et satellites noyés dans le disque grossi
 * de leur planète, petites lunes limitées au système actif (`systemWeight` : présence du système, en fondu).
 * Le corps suivi ou sélectionné reste toujours visible.
 */
/** Sondes ayant franchi chaque frontière de l'héliosphère. */
const CROSSERS = new Map(Object.entries(CROSSINGS).map(([kind, cs]) => [kind, new Set<string>(cs.map((c) => c.probe))]))

export function computeVisibility(
  nodes: BodyNode[],
  layers: LayerWeights,
  ids: { focusId: string; selectedId: string | null },
  systemWeight: (id: string) => number,
): void {
  // frontière de l'héliosphère sélectionnée ou suivie : les sondes qui l'ont franchie restent visibles
  const crossers = CROSSERS.get(ids.selectedId ?? '') ?? CROSSERS.get(ids.focusId)
  for (const n of nodes) {
    const d = n.def
    let f = n.valid ? 1 : 0
    if ((d.kind === 'moon' || d.kind === 'satellite') && n.parent) {
      const p = n.parent
      const sep = n.display.distanceTo(p.display) * p.pxPerUnit
      const parentPx = p.displayRadius * p.pxPerUnit
      const minSep = d.major || d.kind === 'satellite' ? 7 : 14
      // planète grossie (vue lointaine) : les lunes noyées dans son disque sont masquées ;
      // à taille vraie, une lune en transit devant la planète reste visible
      const boosted = p.displayRadius > p.baseRadius * 1.05
      f *= boosted ? smoothstep(parentPx * 1.15 + minSep * 0.5, parentPx * 1.15 + minSep, sep) : smoothstep(minSep * 0.5, minSep, sep + (n.depth < p.depth ? parentPx : 0))
      f *= d.kind === 'satellite' ? layers.satellites : layers.moons
      // petites lunes : système actif, et planète assez grande à l'écran (sinon un semis de points autour d'elle,
      // par exemple après la simple sélection d'une de ses lunes en vue d'ensemble)
      if (d.kind === 'moon' && !d.major) f *= systemWeight(p.id) * layers.minorMoons * smoothstep(5, 18, parentPx)
      if (p.def.kind === 'dwarf') f *= layers.dwarfs
    } else if (d.kind === 'dwarf' || d.kind === 'kbo' || d.kind === 'asteroid') {
      f *= layers.dwarfs
    } else if (d.kind === 'lander' && n.parent) {
      // engins posés : seulement quand l'astre est assez grand à l'écran pour les situer
      const parentPx = n.parent.displayRadius * n.parent.pxPerUnit
      f *= layers.landers * smoothstep(45, 110, parentPx)
    } else if (d.kind === 'region') {
      f *= layers.heliosphere
    } else if (d.kind === 'comet') {
      f *= layers.comets
    } else if (d.kind === 'spacecraft') {
      f *= crossers?.has(d.id) ? 1 : layers.spacecraft
    }
    if (n.id === ids.focusId || n.id === ids.selectedId) f = Math.max(f, n.valid ? 1 : 0)
    // un engin posé de l'autre côté de l'astre reste caché, même suivi ou sélectionné
    if (d.kind === 'lander') f *= n.horizon
    n.fade = f
  }
}
