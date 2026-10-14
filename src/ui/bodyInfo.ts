import { BODY_BY_ID } from '../data/catalog'
import { DESCRIPTIONS } from '../data/descriptions'
import type { BodyDef, Lang } from '../data/types'
import { tr } from '../i18n'

const TERRESTRIAL = new Set(['mercury', 'venus', 'earth', 'mars'])
const ICE_GIANTS = new Set(['uranus', 'neptune'])

/** Catégorie lisible d'un corps (« Géante gazeuse », « Satellite irrégulier rétrograde de Saturne »…). */
export function category(def: BodyDef, lang: Lang): string {
  const t = tr.value
  switch (def.kind) {
    case 'star':
      return `${t.kinds.star} · G2V`
    case 'planet':
      return TERRESTRIAL.has(def.id) ? t.kinds.terrestrial : ICE_GIANTS.has(def.id) ? t.kinds.ice : t.kinds.gas
    case 'dwarf':
      return t.kinds.dwarf
    case 'asteroid':
      return t.kinds.asteroid
    case 'kbo':
      return t.kinds.kbo
    case 'comet':
      return t.kinds.comet
    case 'spacecraft':
      if (def.role) return def.anchor === 'earth' ? `${t.roles[def.role]} · ${t.kinds.l2}` : t.roles[def.role]
      return t.kinds.spacecraft
    case 'satellite':
      return def.role ? `${t.kinds.satellite} · ${t.roles[def.role]}` : t.kinds.satellite
    case 'lander':
      return def.landerRole ? t.landerKinds[def.landerRole] : t.kinds.spacecraft
    case 'region':
      return t.kinds.region
    case 'moon': {
      const parent = BODY_BY_ID.get(def.parent!)
      let s = t.kinds.moonOf(parent?.name[lang] ?? '')
      const tags: string[] = []
      if (def.group === 'inner') tags.push(t.kinds.inner)
      if (def.group && !['regular', 'inner'].includes(def.group)) tags.push(t.kinds.irregular)
      if (def.retrograde) tags.push(t.kinds.retrograde)
      if (tags.length) s += ` · ${tags.join(', ')}`
      if (def.group && t.groups[def.group]) s += ` · ${t.groups[def.group]}`
      return s
    }
  }
}

export function description(def: BodyDef, lang: Lang): string | null {
  return DESCRIPTIONS[def.id]?.[lang] ?? null
}
