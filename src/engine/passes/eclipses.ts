import { Vector3 } from 'three'
import type { BodyShading } from '../../objects/BodyView'
import type { BodyNode } from '../BodyNode'

const _v = new Vector3()
const _toSun = new Vector3()
// tableaux réutilisés d'une image à l'autre (appel pour chaque globe visible)
const candidates: BodyNode[] = []
const scored: [number, BodyNode][] = []

/**
 * Choisit jusqu'à 4 corps pouvant projeter une ombre sur `n` (planète, lunes sœurs, satellites)
 * et les inscrit dans `shading.occluders` (positions relatives à l'origine, rayons).
 */
export function pickEclipseOccluders(n: BodyNode, sunNode: BodyNode, origin: Vector3, shading: BodyShading): void {
  shading.occCount = 0
  // pas d'éclipses quand les corps sont gonflés (vue lointaine)
  if (n.displayRadius > n.baseRadius * 1.05) return
  candidates.length = 0
  scored.length = 0
  if (n.def.kind === 'moon' && n.parent) {
    candidates.push(n.parent)
    for (const sib of n.parent.children) if (sib !== n && sib.view && sib.fade > 0) candidates.push(sib)
  }
  for (const c of n.children) if (c.view) candidates.push(c)
  _toSun.copy(sunNode.display).sub(n.display).normalize()
  for (const c of candidates) {
    if (c.displayRadius > c.baseRadius * 1.05) continue
    _v.subVectors(c.display, n.display)
    const along = _v.dot(_toSun)
    if (along <= 0) continue
    // distance perpendiculaire à l'axe Soleil–corps relative à la taille de l'ombre
    const perp = Math.sqrt(Math.max(0, _v.lengthSq() - along * along))
    const score = perp - c.baseRadius - n.baseRadius * 1.2
    if (score < 0) scored.push([score, c])
  }
  scored.sort((a, b) => a[0] - b[0])
  for (let k = 0; k < Math.min(4, scored.length); k++) {
    const c = scored[k][1]
    _v.copy(c.display).sub(origin)
    shading.occluders[shading.occCount++].set(_v.x, _v.y, _v.z, c.baseRadius * (c.view?.eqFactor ?? 1))
  }
}
