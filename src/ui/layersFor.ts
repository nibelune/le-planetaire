import { BODY_BY_ID } from '../data/catalog'
import type { BodyDef } from '../data/types'
import type { Layers } from '../engine/layers'

/**
 * Calques dont dépend l'affichage d'un corps : sélectionné alors qu'ils sont masqués, ils sont rallumés
 * (une sonde choisie dans la liste rallume les sondes, une petite lune les satellites et petits satellites…).
 */
export function layersFor(def: BodyDef): (keyof Layers)[] {
  switch (def.kind) {
    case 'spacecraft':
      return ['spacecraft']
    case 'satellite':
      return ['satellites']
    case 'lander':
      return ['landers']
    case 'region':
      return ['heliosphere']
    case 'comet':
      return ['comets']
    case 'dwarf':
    case 'asteroid':
    case 'kbo':
      return ['dwarfs']
    case 'moon': {
      const out: (keyof Layers)[] = def.major ? ['moons'] : ['moons', 'minorMoons']
      // satellites des planètes naines : leur calque aussi
      const parent = def.parent ? BODY_BY_ID.get(def.parent) : undefined
      if (parent && parent.kind !== 'planet') out.push('dwarfs')
      return out
    }
    default:
      return []
  }
}
