import { CATALOG } from '../data/catalog'
import type { BodyDef, Lang } from '../data/types'
import { normalize } from './format'

/** Noms normalisés de chaque corps (français, anglais, désignation) — le catalogue est figé. */
const NAMES = CATALOG.map((d) => [d, [d.name.fr, d.name.en, d.designation ?? ''].map(normalize).filter(Boolean)] as const)

/**
 * Corps dont un nom correspond à la saisie, insensible à la casse et aux accents : nom exact, puis début du nom,
 * puis début d'un mot (« halley » → comète de Halley), puis n'importe où ; à égalité, les corps importants d'abord.
 */
export function searchBodies(query: string, lang: Lang, limit = 8): BodyDef[] {
  const q = normalize(query.trim())
  if (!q) return []
  const scored: [number, BodyDef][] = []
  for (const [d, names] of NAMES) {
    let best = Infinity
    for (const n of names) {
      if (n === q) best = Math.min(best, 0)
      else if (n.startsWith(q)) best = Math.min(best, 1)
      else if (n.split(/[\s/-]+/).some((w) => w.startsWith(q))) best = Math.min(best, 2)
      else if (n.includes(q)) best = Math.min(best, 3)
    }
    if (best < Infinity) scored.push([best * 10 + d.priority, d])
  }
  scored.sort((a, b) => a[0] - b[0] || a[1].name[lang].localeCompare(b[1].name[lang]))
  return scored.slice(0, limit).map((s) => s[1])
}
